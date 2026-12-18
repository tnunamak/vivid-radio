"""Read-only check of Qwen4 GGUF LoRA deltas in the training loader's coordinates."""
from collections import Counter
from pathlib import Path
import sys

import gguf
import numpy as np
from safetensors.numpy import load_file
from transformers.integrations.gguf.gguf_conversion_mapping import TiledToGroupedInputs, TiledToGroupedRows


def check(path, export=None):
    source = {key.split('layers.')[1]: value.astype('d')
              for key, value in load_file(path/'adapter_model.safetensors').items()}
    reader = gguf.GGUFReader(str(export or path/'audition.gguf'))
    scale = float(reader.fields['adapter.lora.alpha'].contents())
    saved = {t.name: t.data.astype('d') for t in reader.tensors}
    # Fixed to the 35B A3B pilot. Compare on-disk GGUF factors after
    # translating inputs or outputs through the installed trainer's mapping.
    group = TiledToGroupedRows(16, 2, 128).permutation.numpy()
    tile = TiledToGroupedInputs(16, 2, 128).input_permutation.numpy()
    assert np.array_equal(group[tile], np.arange(4096))
    rng = np.random.default_rng(3407)
    failures = Counter()
    for key in list(saved):
        if key.endswith('_b'):
            continue
        _, layer, name, *_ = key.split('.')
        a, b = [saved.pop(key[:-1]+c) for c in 'ab']
        x = rng.normal(size=(a.shape[1], 3))
        modules = {'ssm_out': ['linear_attn.out_proj'],
                   'attn_qkv_gate': ['linear_attn.in_proj_qkv', 'linear_attn.in_proj_z']}
        expected = []
        for module in modules.get(name, ['self_attn.'+name[5]+'_proj']):
            u, v = [source.pop(f'{layer}.{module}.lora_{c}.weight') for c in 'AB']
            expected.append(v @ (u @ x))
        target = np.vstack(expected)
        inputs = x[tile] if name == 'ssm_out' else x
        if name == 'attn_qkv_gate':
            b = b[np.r_[0:4096, 4096+group, 8192+group]]
        actual = b @ (a @ inputs) * (scale / a.shape[0])
        if not np.allclose(actual, target, atol=1e-9, rtol=1e-9):
            failures[name] += 1
    assert not source and not saved
    return failures


if __name__ == '__main__':
    for arg in sys.argv[1:]:
        print(arg, dict(check(Path(arg))))
