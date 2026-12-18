"""Private side-by-side exports, preserving the original Latitude samples."""
import json
import os
from pathlib import Path
import sys
from audition_adapter import convert_snapshot
from latitude_sample import selected, checkpoint, LABELS, SYSTEM
from sample_scaling import sample, sha

CASES = [16, 12, 0, 5, 32, 33, 23, 8]


def run(root):
    out = root/'head-order-01'
    out.mkdir(mode=0o700, exist_ok=True)
    old = root/'latitude-01/samples'
    baseline = json.loads((old/'plan.json').read_text())
    jobs = selected()
    if jobs != baseline['requests'] or SYSTEM != baseline['system']:
        raise ValueError('Evaluation changed')
    paths = {k:checkpoint(root,k).parent for k in LABELS}
    paths['contributor'] = root/'breadth-01/fresh/step-2800'
    receipt = out/'plan.json'
    verified = json.loads(receipt.read_text())['exports'] if receipt.exists() else {}
    manifest = {}
    for k, path in paths.items():
        previous = sha(path/'audition.gguf')
        if k in LABELS and previous != baseline['adapters'][k]:
            raise ValueError('Original export changed')
        export = out/(k+'.gguf')
        if k in verified:
            if [previous,sha(export)] != verified[k]:
                raise ValueError('Verified export changed')
            manifest[k] = verified[k]
            continue
        from check_head_order import check
        if not export.exists():
            tmp = export.with_suffix('.gguf.partial')
            convert_snapshot(root,path,output=tmp)
            if check(path,tmp):
                raise ValueError('Conversion mismatch')
            tmp.rename(export)
        if check(path,export):
            raise ValueError('Invalid export')
        manifest[k] = [previous, sha(export)]
        print(k,'verified',flush=True)
    plan = dict(exports=manifest, cases=CASES, system=SYSTEM, jobs=jobs)
    if not receipt.exists():
        with receipt.open('x') as f:
            json.dump(plan,f)
    if json.loads(receipt.read_text()) != plan:
        raise ValueError('Run changed')
    for label in ['mixed-3407','mixed-7229','prior-3407','prior-7229']:
        prompts = [(jobs[i]['prompt'],jobs[i]['seed']) for i in CASES]
        sample(root,out,label,out/(label+'.gguf'),prompts=prompts,system=SYSTEM)
        from head_report import report
        report(root)


if __name__ == '__main__':
    os.umask(0o077)
    run(Path(sys.argv[1]).resolve())
