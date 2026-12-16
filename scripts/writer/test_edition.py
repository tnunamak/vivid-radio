import unittest
from budget import stop_reason, save_step
from edition import priority
from liked import key


class Edition(unittest.TestCase):
    def test_admission(self):
        reach=dict(listeners=2000,week=10,plays=6000,id=1)
        rare=dict(listeners=0,id=2)
        good=dict(payoff=2,voice=2,musicality=1,broken=False,evidence='A question returns with changed meaning')
        self.assertLess(priority(rare,dict(good,musicality=2),False),priority(reach,good,False))
        self.assertLess(priority(rare,good,True),priority(reach,good,False))
        self.assertIsNone(priority(reach,dict(good,broken=True),True))
        self.assertIsNone(priority(reach,dict(good,voice=0),True))
        self.assertIsNone(priority(reach,dict(good,voice=1),False))
        with self.assertRaises(ValueError):
            priority(reach,dict(good,musicality=True),True)

    def test_versions(self):
        self.assertEqual(key('Name - Topic'),key('NAME'))
        self.assertEqual(key('Song (Official Music Video)'),key('Song'))
        self.assertNotEqual(key('Song (Live)'),key('Song'))
        self.assertNotEqual(key('Song (Remix)'),key('Song'))

    def test_limits(self):
        disk=12*2**30
        self.assertEqual(stop_reason(100,400,disk,[]),'time')
        self.assertEqual(stop_reason(100,500,disk,[120]),'time')
        self.assertIsNone(stop_reason(100,500,disk,[120]+[1]*16))
        self.assertEqual(stop_reason(100,500,disk-1,[1]),'disk')
        with self.assertRaises(ValueError):
            stop_reason(100,float('nan'),disk,[])
        self.assertEqual([i for i in range(1,521) if save_step(i,520)],[16,32,64,256,512,520])

    def test_album_reissues(self):
        from liked import resolve
        def timed(word):
            return '\n'.join(f'[00:{i*3:02}] {word} {i}' for i in range(12))
        options=[(2,51,False),(3,50,False)]
        same={2:timed('alpha'),3:timed('alpha')}
        self.assertEqual(resolve(options,same,50),[options[1]])
        self.assertEqual(resolve(options,{**same,3:timed('beta')},50),options)

    def test_only_count_actual_steps(self):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from status import status
        from train import sha
        import json
        with TemporaryDirectory() as tmp:
            root=Path(tmp)
            (root/'screen').mkdir()
            (root/'frozen').mkdir()
            (root/'run-01').mkdir()
            (root/'favorites.jsonl').write_text(''.join(json.dumps(dict(group='playlist',status='eligible',id=i))+'\n' for i in (1,2)))
            batch=root/'frozen/batch.jsonl'
            batch.write_text('{"id":1}\n{"id":2}\n')
            meta={'sha256':sha(batch),'tokens':8}
            (root/'frozen/manifest.json').write_text(json.dumps(meta))
            (root/'run-01/run.json').write_text(json.dumps({'data':meta}))
            (root/'run-01/steps.jsonl').write_text('{"step":1,"tokens":4,"peak_bytes":3}\n{"step":')
            report=status(root)
            self.assertEqual(report['playlist']['trained'],1)
            self.assertEqual(report['playlist']['frozen'],2)
            batch.write_text('')
            with self.assertRaisesRegex(ValueError,'differs'):
                status(root)
