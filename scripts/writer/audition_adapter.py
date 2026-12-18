"""Convert this pilot's private PEFT snapshot for audition on its exact llama.cpp base."""
import json
from pathlib import Path
import sys

from train import SHARDS, sha


def fuse(qkv, gate):
    # llama.cpp scales the result by alpha/rank. Combining two rank-16
    # projections doubles rank, so double B to preserve both original updates.
    import numpy as np
    a, b = qkv
    c, d = gate
    if a.shape[0] != 16 or c.shape[0] != 16:
        raise ValueError("Expected two rank-16 factors")
    joined = np.zeros((len(b)+len(d), 32), dtype=np.float32)
    joined[:len(b), :16] = 2*b
    joined[len(b):, 16:] = 2*d
    stack = np.vstack([a,c])
    x = np.random.default_rng(3407).normal(size=stack.shape[1])
    np.testing.assert_allclose(joined @ (stack @ x) / 2, np.r_[b @ (a @ x), d @ (c @ x)], atol=1e-6)
    return stack, joined


def convert(root, step):
    convert_snapshot(root, root/'run-01'/f'step-{step}')


def tile_values(values):
    """Qwen4 35B A3B stores the two sets of 16 value heads consecutively."""
    if values.shape[0] != 4096:
        raise ValueError('Expected 32 value heads of width 128')
    return values.reshape(16, 2, 128, -1).swapaxes(0, 1).reshape(values.shape)


def tile_qkv(b):
    import numpy as np
    if b.shape[0] != 8192:
        raise ValueError('Unexpected QKV height')
    return np.vstack((b[:4096], tile_values(b[4096:])))


def convert_snapshot(root, snapshot, *, output=None):
    import numpy as np
    import gguf
    from safetensors import safe_open
    out = output if output is not None else snapshot/'audition.gguf'
    if out.exists():
        raise FileExistsError(out)
    cfg = json.loads((snapshot/'adapter_config.json').read_text())
    if cfg['r'] != 16 or cfg['lora_alpha'] != 16 or cfg.get('use_rslora'):
        raise ValueError('Unexpected adapter scaling')
    shapes = {}
    for name,digest in SHARDS.items():
        shard = root/'base'/'UD-Q4_K_XL'/name
        if sha(shard) != digest:
            raise ValueError('Base changed')
        shapes.update((t.name,tuple(t.shape)) for t in gguf.GGUFReader(str(shard)).tensors)
    with safe_open(snapshot/'adapter_model.safetensors', framework='np') as f:
        params = {k.split('layers.')[1]:f.get_tensor(k) for k in f.keys()}
        if len(params) != len(f.keys()):
            raise ValueError('Ambiguous layer names')
    writer = gguf.GGUFWriter(str(out),'qwen4exp')
    writer.add_string('general.type','adapter')
    writer.add_string('adapter.type','lora')
    writer.add_float32('adapter.lora.alpha',16)

    def get(i,name):
        return [params.pop(f'{i}.{name}.lora_{x}.weight') for x in 'AB']

    def add(i,name,a,b):
        key = f'blk.{i}.{name}.weight'
        if (a.shape[1],b.shape[0]) != shapes[key] or a.shape[0] != b.shape[1]:
            raise ValueError('Incompatible shape for '+key)
        for suffix,tensor in zip('ab',[a,b]):
            writer.add_tensor(key+'.lora_'+suffix,np.ascontiguousarray(tensor.astype(np.float32)))

    for i in range(40):
        if f'{i}.linear_attn.in_proj_z.lora_A.weight' in params:
            q, qb = get(i,'linear_attn.in_proj_qkv')
            z, zb = get(i,'linear_attn.in_proj_z')
            add(i,'attn_qkv_gate',*fuse((q, tile_qkv(qb)), (z, tile_values(zb))))
            a, b = get(i,'linear_attn.out_proj')
            add(i,'ssm_out',tile_values(a.T).T,b)
        else:
            for p in 'qkvo':
                add(i,'attn_'+('output' if p=='o' else p),*get(i,'self_attn.'+p+'_proj'))
    if params:
        raise ValueError('Unmapped adapter tensors')
    writer.write_header_to_file()
    writer.write_kv_data_to_file()
    writer.write_tensors_to_file()
    writer.close()


if __name__ == '__main__':
    import os
    os.umask(0o077)
    convert(Path(sys.argv[1]),int(sys.argv[2]))
