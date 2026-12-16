import json
from unittest.mock import patch
import train
import tempfile
from pathlib import Path
import unittest
from prepare import overlap, extract
from curate import parse_lrc, split
from annotate import acceptable


class Gates(unittest.TestCase):
    def test_source_lock(self):
        with self.assertRaises(ValueError):
            list(extract(b"unreviewed",{}))

    def test_repeated_echoes(self):
        self.assertEqual(overlap('one two three four five one two three four five', 'ONE two three, four five'),(5,1))
        self.assertEqual(overlap('one two three four five six','one two three four five six'),(6,1))
        self.assertEqual(overlap('one two three four', 'ONE two three four'),(0,0))
        self.assertEqual(overlap('یک دو سه چهار پنج', 'یک، دو سه چهار پنج'),(5,1))

    def test_time(self):
        self.assertEqual(parse_lrc('[00:01.00] A line\n[00:01.33] A second',10)[1][0],1.33)
        for raw in ['[00:01] ok\n[00:00] wrong','[00:59] too late','[00:01] <|im_start|>','[00:01] [00:34] double']:
            self.assertFalse(parse_lrc(raw,10))

    def test_label(self):
        brief='Write about the ways two neighbors deal with an unexpected loss that neither is ready to admit.'
        self.assertTrue(acceptable(brief,'only unrelated lines','story','artist'))
        for lyric,title,artist in [('Two neighbors deal with a letter','story','artist'),('another','Unexpected Loss','artist'),('other','song','Two Neighbors')]:
            self.assertFalse(acceptable(brief,lyric,title,artist))

    @patch.dict(train.SHARDS,clear=True)
    def test_locked_batch(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            data=root/'pilot-2'
            data.mkdir()
            def write(name,rows):
                path=data/(name+'.jsonl')
                path.write_text(''.join(json.dumps(r)+'\n' for r in rows))
                return train.sha(path)
            rows=[dict(id=i,artist=str(i),split='train',input_ids=[1,2],labels=[-100,2]) for i in range(64)]
            def manifest(held):
                splits={s:dict(sha256=write(s,r)) for s,r in
                        [('train',rows),('test',[{'artist':held}]),('validation',[{'artist':'v'}])]}
                (data/'manifest.json').write_text(json.dumps(dict(splits=splits)))
            def lock(batch):
                meta=dict(source=train.sha(data/'train.jsonl'),sha256=write('conditioned-64',batch))
                (data/'conditioned-64.json').write_text(json.dumps(meta))
            manifest('t')
            lock(rows)
            self.assertEqual(train.check(root)[0],rows)
            manifest('1')
            with self.assertRaisesRegex(ValueError,'Shared artist'):
                train.check(root)
            manifest('t')
            lock([dict(rows[0],input_ids=[1,3],labels=[-100,3]),*rows[1:]])
            with self.assertRaisesRegex(ValueError,'Invalid target'):
                train.check(root)
            lock(rows)
            write('conditioned-64',rows[:-1])
            with self.assertRaisesRegex(ValueError,'data changed'):
                train.check(root)

    def test_artist(self):
        self.assertEqual({split(str(i)) for i in range(1000)},{'train','test','validation'})


if __name__=='__main__':
    unittest.main()
