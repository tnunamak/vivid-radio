"""Attach private audit fields to the existing training partition, never the holdouts."""
from pathlib import Path
import sys, json, os
from select_songs import read


def build(root):
    import duckdb
    con=duckdb.connect(config={'threads':2})
    source=root/'source'
    rows=con.read_csv(str(source/'recordings.csv'),header=True)
    names={i:(t,a,p,w) for i,t,a,p,w in rows.select(
        'recording_mbid,title,artist_credit_name,oct_listen_count,w47_listener_count').fetchall()}
    with (root/'pool.jsonl').open('w') as out:
        for row in read(root/'pilot-2/train.jsonl'):
            title,credit,plays,week=names[row['recording']]
            print(json.dumps(dict(**row,title=title,credit=credit,plays=plays,week=week)),file=out)


if __name__=='__main__':
    os.umask(0o077)
    build(Path(sys.argv[1]))
