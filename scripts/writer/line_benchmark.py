"""Check two editions of the same 79 songs. Uses annotation files only."""
from collections import Counter
import json
from pathlib import Path
import sys
from urllib.request import urlopen

from lyric_evidence import compare
from train import sha

FILES={
    'jam-alt':('28302224954ef050fe752d1628dd9bac4fc8c02b','16b6a4922f5d3f3c0951b63297b883f4f525bce1abb964ff957b521bf38d21d6'),
    'jamendolyrics':('de188c963fd4539bc769b3feb83582e5a9595e36','a214dbc7ca88fee4e41effa559502777365f5798e28ef585812e8413330be73b')
}


def edition(folder,name):
    revision,digest=FILES[name]
    path=folder/(name+'.jsonl')
    if not path.exists():
        from hashlib import sha256
        url=f'https://huggingface.co/datasets/jamendolyrics/{name}/resolve/{revision}/metadata.jsonl'
        with urlopen(url,timeout=30) as response:
            body=response.read()
        if sha256(body).hexdigest()!=digest:
            raise ValueError('Unexpected download')
        with path.open('xb') as f:
            f.write(body)
    if sha(path)!=digest:
        raise ValueError('Modified annotations')
    result={}
    for row in map(json.loads,path.read_text().splitlines()):
        key=(row['name'],row['language'],row['artist'],row['title'])
        if key in result:
            raise ValueError('Ambiguous track')
        result[key]=row
    return result


def report(a,b):
    if a.keys()!=b.keys() or not a:
        raise ValueError('Unmatched recordings')
    counts=Counter()
    for k in a:
        x,y=a[k]['lines'],b[k]['lines']
        stats=compare(*['\n'.join(l['text'] for l in ls) for ls in (x,y)])
        counts.update(stats)
        counts.update(songs=1,changedWords=int(stats['edits']>0),
                      changedBreaks=int(stats['merged']+stats['extra']>0))
        for label,ls in [('revised',x),('original',y)]:
            overlap=sum(p['end']>q['start'] for p,q in zip(ls,ls[1:]))
            counts[label+'Lines']+=len(ls)
            counts[label+'Overlaps']+=overlap
            counts[label+'SongsWithOverlap']+=bool(overlap)
    return counts


if __name__=='__main__':
    folder=Path(sys.argv[1])/'benchmark-lines'
    folder.mkdir(exist_ok=True,mode=0o700)
    print(json.dumps(report(edition(folder,'jam-alt'),edition(folder,'jamendolyrics'))))
