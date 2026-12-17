import random
import unittest

from calibration import blind, check, examples, REQUESTS, SEEDS


class Calibration(unittest.TestCase):
    def test_position_and_false_preferences(self):
        drafts={a:[{'text':f'{a} {i} some more words to scramble here'} for i in range(2*len(REQUESTS))]
                for a in ['base']+[f'{s}-{n}' for s in SEEDS for n in 'BC']}
        pairs=list(examples(drafts))
        cases,key=blind(pairs,random.Random(2))
        self.assertEqual(len(cases),30)
        self.assertTrue(all(set(c)=={'left','right','request','id'} for c in cases))
        votes={t:'tie' if k=='same' else ('right' if f else 'left') for t,(k,i,f) in key.items()}
        self.assertTrue(check(key,votes)[0]['passed'])
        self.assertEqual(check(key,dict.fromkeys(key,'left'))[0]['consistent'],0)
        token=next(t for t in votes if votes[t]=='tie')
        votes[token]='right'
        self.assertFalse(check(key,votes)[0]['passed'])
        del votes[token]
        with self.assertRaises(ValueError):
            check(key,votes)
