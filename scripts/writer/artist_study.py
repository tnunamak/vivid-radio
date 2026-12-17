"""Prepare private evidence and input prototypes only. No training entries."""
import json
from pathlib import Path
import sys

from curate import digest
from lyric_evidence import audit, excerpt, load, summarize
from screen_trial import save
from select_songs import RUBRIC
from train import sha


def prototype(song,assessment,measurement):
    # A target-derived direction is an interpretation, never a listener quote.
    if assessment['key']!=digest(RUBRIC+song['text']+song['brief']):
        raise ValueError('Changed reverse prompt')
    context=dict(listener=f"Something like {song['credit']}’s {song['title']}",
                 requestedSound=assessment['assessment']['brief'])
    if measurement and measurement.get('bpm'):
        context['production']=f"Reference tempo estimate {measurement['bpm']:.1f} BPM"
    return context


def build(root):
    from select_songs import read
    folder=root/'artist-01'
    songs={s['id']:s for s in load(root)}
    results=audit(root)
    summarize(results)
    reviews=json.loads((folder/'review.json').read_text())
    briefs={r['id']:r['brief'] for name in ('pool','extra') for r in read(root/(name+'.jsonl'))}
    for r in results:
        i=r['id']
        s=songs[i]
        if r['liked']:
            screen=json.loads((root/'screen'/f'{i}.json').read_text())
            r['prototype']=prototype(dict(s,brief=briefs[i]),screen,r['acoustic'])
        if r['status']=='opening':
            ref,old=excerpt(s,reviews[str(i)])
            r['opening']={'stored':old,'published':ref,'remainder':'unverified'}
    output=dict(frozen=sha(root/'frozen/batch.jsonl'),catalog=sha(root/'source/recordings.csv'),
                review=sha(folder/'review.json'),purpose='Audit only. No approved training targets.',
                provenance=dict(listener='synthetic reference lookup, never an actual request',
                    requestedSound='reverse-engineered from the unverified original transcript',
                    production='optional AcousticBrainz estimate from the recording catalog'),songs=results)
    path=folder/'evidence.json'
    if not path.exists():
        save(path,output)
    if json.loads(path.read_text())!=output:
        raise ValueError('Changed evidence')


if __name__=='__main__':
    build(Path(sys.argv[1]))
