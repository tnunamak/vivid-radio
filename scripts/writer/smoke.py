"""Exercise the optimizer and serialized adapter on CPU, without loading the 35B."""
from pathlib import Path
from tempfile import TemporaryDirectory
import torch
from peft import LoraConfig, get_peft_model, PeftModel
from transformers import LlamaConfig,LlamaForCausalLM
from train import optimize

torch.manual_seed(3407)
torch.set_num_threads(2)
cfg=LlamaConfig(vocab_size=64,hidden_size=32,intermediate_size=64,num_hidden_layers=1,num_attention_heads=2)
base=LlamaForCausalLM(cfg)
initial={k:v.clone() for k,v in base.state_dict().items()}
model=get_peft_model(base,LoraConfig(target_modules=['q_proj','v_proj'],r=4,lora_alpha=4))
row={'input_ids':[1,3,6,7,8,9,4,10],'labels':[-100,-100,-100,7,8,9,4,10]}
with TemporaryDirectory() as tmp:
    out=Path(tmp)
    optimize(model,[row]*4,out,'cpu',checkpoint=2)
    other=LlamaForCausalLM(cfg)
    other.load_state_dict(initial)
    again=PeftModel.from_pretrained(other,out/'step-4')
    x=torch.tensor([row['input_ids']])
    torch.testing.assert_close(model.eval()(x).logits,again.eval()(x).logits)
    with again.disable_adapter():
        assert not torch.equal(model(x).logits,again(x).logits)
print('Adapter changed logits and reload reproduced them.')
