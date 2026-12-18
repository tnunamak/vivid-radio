"""Audition a sparse request and a specific request without rewriting a line."""
import json
import os
from pathlib import Path
import sys
from urllib.parse import urlparse
from breadth_audio import tagged
from latitude_sample import selected, read, sha, target, spans, checked, jobs, metrics
from score_session import call
from score_rewrite import save
from principal_heard import recognize

DIRECTIONS = {
    0: 'Tender, quietly buoyant English soul. Warm low female vocal close to the mic, acoustic piano, upright bass, a spare brushed kit with a lilting pulse, harmonies opening out into a light swing, 88 BPM.',
    27: 'Melodic bittersweet wedding disco at 117 BPM. English male lead, a dry conspiratorial speaking voice sliding into a high sweet sung hook. Live bass, tight hi-hats, electric piano and clipped funk guitar. Warm close backing harmonies.'
}


def main(root):
    from tokenizers import Tokenizer
    if urlparse(os.environ['AZIZAM_BASE_URL']).hostname!='127.0.0.1':
        raise ValueError('Local only')
    d=root/'latitude-01'
    out=d/'audition'
    out.mkdir(mode=0o700,exist_ok=True)
    spec=selected()
    parent=checked(root/'principal-main-01',jobs())
    base={r['job']['case']:r for r in parent if r['job'] in spec}
    mixed=list(map(json.loads,(d/'samples/mixed-3407.jsonl').read_text().splitlines()))
    plan=read(d/'samples/plan.json')
    if sha(d/'prior.json')!=read(d/'plan.json')['prior'] or spec!=plan['requests']:
        raise ValueError('Inputs changed')
    tok=Tokenizer.from_file(str(root/'tokenizer/tokenizer.json'))
    corpus=set()
    for r in read(d/'prior.json'):
        corpus.update(spans(tok.decode(target(r),skip_special_tokens=True)))
    for i,tags in DIRECTIONS.items():
        j=spec[i]
        row=mixed[i]
        if (row['prompt'],row['seed'],row['digest'])!=(j['prompt'],j['seed'],plan['adapters']['mixed-3407']):
            raise ValueError('Unmatched pair')
        pair=[base[i],dict(row,job=j,seconds=None)]
        checks=[metrics(r,corpus) for r in pair]
        if any(not m['valid'] or m['overlap'] for m in checks):
            print('Omit',i)
            continue
        for arm,r in zip(['base','mixed'],pair):
            file=out/f'{i}-{arm}'
            data=dict(seed=72200+i,model='ace-music-v1-flash',duration=180,
                      tags=tags,lyrics=tagged(r['text']))
            receipt=dict(request=data,note=j['prompt'],text=r['text'])
            if not file.with_suffix('.json').exists():
                save(file.with_suffix('.json'),receipt)
            if read(file.with_suffix('.json'))!=receipt:
                raise ValueError('Changed song')
            track=file.with_suffix('.flac')
            if not track.exists():
                save(track,call(data))
            print(i,arm,track.stat().st_size,flush=True)
    for f in sorted(out.glob('*.flac')):
        if not f.with_suffix('.asr').exists():
            save(f.with_suffix('.asr'),recognize(f).encode())


if __name__=='__main__':
    os.umask(0o077)
    main(Path(sys.argv[1]).resolve())
