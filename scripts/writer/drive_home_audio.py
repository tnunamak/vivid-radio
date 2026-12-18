"""Private audition of one complete station request, first takes only."""
import os
import sys
from pathlib import Path
from urllib.parse import urlparse
from score_session import call
from score_rewrite import read, save
from principal_heard import recognize


def record(folder):
    if urlparse(os.environ['AZIZAM_BASE_URL']).hostname != '127.0.0.1':
        raise ValueError('Only the local studio')
    rows = [read(p) for p in sorted(folder.glob('attempt*.json'))]
    accepted = [r for r in rows if 'song' in r]
    if [r['index'] for r in accepted] != [1, 2, 3]:
        raise ValueError('Need three consecutive accepted songs')
    for row in accepted:
        song, i = row['song'], row['index']
        data = dict(model='ace-music-v1-flash', seed=51170+i, duration=song['duration'],
                    tags=song['caption'], lyrics=song['lyrics'])
        request = folder/f'{i}.json'
        if not request.exists():
            save(request, data)
        if read(request) != data:
            raise ValueError('Song changed')
        track = folder/f'{i}.flac'
        if not track.exists():
            save(track, call(data))
        print(i, song['title'], track.stat().st_size, flush=True)
    for i in range(1, 4):
        text = folder/f'{i}.asr'
        if not text.exists():
            save(text, recognize(folder/f'{i}.flac').encode())


if __name__ == '__main__':
    os.umask(0o077)
    record(Path(sys.argv[1])/('drive-home-04' if sys.argv[2:]==['--context'] else 'drive-home-03'))
