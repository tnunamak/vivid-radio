import unittest

from refrain_pairs import paired
from workshop import without_hooks


class RefrainPairs(unittest.TestCase):
    def test_only_hook_changes(self):
        pitch = dict(premise='news', voice='quiet', hook='one two three',
                     rhythm="repeat 'one two three'", arrangement='solo')
        source = [dict(seed=17, note='test', pitches=[pitch]*3)]
        clean = without_hooks(source)
        pairs = list(paired(source,clean))
        self.assertEqual([k for k,_,_ in pairs],[(17,0),(17,1),(17,2)])
        for _,bare,supplied in pairs:
            self.assertEqual(len(bare['pitches']),1)
            self.assertNotIn(pitch['hook'],str(bare))
            self.assertEqual(supplied['pitches'][0].pop('hook'),pitch['hook'])
            self.assertEqual(bare,supplied)
        clean[0]['pitches'][0]['voice']='loud'
        with self.assertRaises(ValueError):
            list(paired(source,clean))
