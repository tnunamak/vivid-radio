from pathlib import Path
import tempfile
import unittest

from screen_trial import PROMPTS, VARIANTS, pairs, transform, jobs, load, save, parse, tally


class ScreenTrial(unittest.TestCase):
    def test_matching(self):
        rows = {i:dict(artist='A', recording=True, listeners=10, year=2000) for i in range(8)}
        texts = {i:'word ' * n for i,n in enumerate([99,100,224,225,300,330,310,350])}
        rows[3]['year'] += 5
        rows[4]['listeners'] = 21
        rows[5]['year'] += 6
        rows[6]['artist'] = 'B'
        rows[7]['recording'] = False
        self.assertEqual(pairs(rows,texts), [[0,3]])
        rows[3]['listeners'] = 20
        self.assertEqual(pairs(rows,texts), [[0,3]])

    def test_control(self):
        text = 'one two three\n\nfour five six seven'
        bad = transform(text,'scramble',5)
        self.assertNotEqual(text,bad)
        self.assertEqual(sorted(text.split()), sorted(bad.split()))
        self.assertEqual([len(x.split()) for x in bad.splitlines()], [3,0,4])
        self.assertEqual(transform(text,'repeat',5),text)
        self.assertEqual(transform(text,'double',5),text+'\n\n'+text)
        self.assertIsNone(parse('malformed')['score'])

    def test_verified_prefix(self):
        work = jobs([[0,1]],{0:'one',1:'two'})
        self.assertEqual(len(work),16)
        with tempfile.TemporaryDirectory(dir=Path.home()/'.tmp') as d:
            folder = Path(d)
            vote = folder/'0000.vote'
            save(vote,dict(job=work[0],engine='A'))
            with self.assertRaises(FileExistsError):
                save(vote,{})
            self.assertEqual(len(load(folder,work)[0]),1)
            with self.assertRaises(ValueError):
                load(folder,work[::-1])
            save(folder/'0001.vote',dict(job=work[1],engine='B'))
            with self.assertRaises(ValueError):
                load(folder,work)

    def test_common_support(self):
        r = {(i,a,v):dict(score=4+i,broken=False) for i in range(2)
             for a in PROMPTS for v in VARIANTS}
        r[0,'original','double']['score'] = 5
        r[1,'economy','repeat']['score'] = 0
        counts = tally([[0,1]],r)
        self.assertEqual(counts['original']['doubleUp'],1)
        self.assertEqual(counts['economy']['repeatDown'],1)
        self.assertEqual(counts['original']['longOnly'],1)
        r[1,'economy','repeat']['score'] = None
        counts = tally([[0,1]],r)
        for c in counts.values():
            self.assertEqual((c['complete'],c['pairs']),(1,0))
