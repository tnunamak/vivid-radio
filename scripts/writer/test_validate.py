from pathlib import Path
import unittest
from validate import pairs, swap_prompt


class Validation(unittest.TestCase):
    def setUp(self):
        self.a = dict(artist='a', split='validation', brief='one',
                      input_ids=[10,11,12,13], labels=[-100,-100,12,13])
        self.b = dict(artist='b', split='validation', brief='two',
                      input_ids=[5,6,7], labels=[-100,6,7])

    def test_only_the_masked_prefix_changes(self):
        sample = pairs([self.a, self.a, self.b], {'other'}, 2)
        self.assertEqual(sample[0][1],dict(input_ids=[5,12,13],labels=[-100,12,13]))
        self.assertEqual(sample[1][1],dict(input_ids=[10,11,6,7],labels=[-100,-100,6,7]))
        self.assertEqual(self.a['input_ids'], [10,11,12,13])

    def test_reject_leaks_even_after_the_sample(self):
        for row in [dict(self.b,split='test'),dict(self.a,artist='train')]:
            with self.assertRaises(ValueError):
                pairs([self.a,self.b,row], {'train'}, 2)

    def test_reject_ties_and_malformed_masks(self):
        with self.assertRaises(ValueError):
            pairs([self.a,dict(self.b,brief='one')],set(),2)
        with self.assertRaises(ValueError):
            swap_prompt(dict(self.a,labels=[-100,11,-100,13]),self.b)
