import unittest
from range_trial import measure, controls, LENGTH, RETURN
from range_report import usable, pair, report
from range_sample import JOBS, PRIOR
from range_audio import payload


def row(text):
    return dict(text=text,finish='stop')


class Range(unittest.TestCase):
    def test_unchanged_by_wrap(self):
        phrase='Now it is time '
        self.assertEqual(measure(phrase*5),measure((phrase+'\n')*5))
        self.assertEqual(measure(phrase*5),(20,1/17))
        self.assertEqual(measure(''),(0,0))

    def test_boundaries(self):
        for n,k in [(179,0),(180,1),(269,1),(270,2)]:
            self.assertEqual(controls(' '.join(map(str,range(n)))),(LENGTH[k],RETURN[0]))

    def test_pairs(self):
        verse=' '.join(map(str,range(32)))
        low=row(verse)
        high=row((verse+'\n')*4)
        self.assertTrue(pair(low,high,0)['pass_both'])
        self.assertFalse(pair(high,low,0)['pass_both'])
        self.assertFalse(pair(low,high,1)['pass_both'])
        self.assertFalse(pair(low,dict(high,finish='length'),0)['pass_both'])
        self.assertFalse(usable(row('I am here again\n'*8)))
        self.assertFalse(usable(row('oh '*100)))
        self.assertFalse(usable(row('')))
        with self.assertRaises(ValueError):
            report([low],set())

    def test_controlled_payloads(self):
        self.assertEqual(JOBS[64:],PRIOR[24:])
        self.assertEqual(len(set(JOBS)),76)
        for i in range(0,64,2):
            self.assertEqual(JOBS[i][1],JOBS[i+1][1])
        def take(i):
            note,seed=JOBS[i]
            return payload(dict(row('Good morning'),arm='guided',digest='x',prompt=note,seed=seed),'guided',i,'x')
        self.assertEqual(take(0),take(1))
        self.assertNotEqual(take(0)['tags'],take(4)['tags'])
        with self.assertRaises(ValueError):
            take(2)

    def test_followup_keeps_seed_and_subject(self):
        from range_concrete import INDICES, REQUESTS, SUBJECTS, outcomes
        self.assertEqual(len(set(INDICES)),24)
        for index,(prompt,seed) in zip(INDICES,REQUESTS,strict=True):
            self.assertTrue(prompt.startswith(SUBJECTS[index//4]+' '))
            self.assertEqual(seed,JOBS[index][1])
            self.assertNotEqual(prompt,JOBS[index][0])
        with self.assertRaises(ValueError):
            outcomes([row('partial')])

    def test_followup_recordings_keep_original_settings(self):
        from range_concrete import REQUESTS
        from range_singles import payload as explicit
        for i in (0,1):
            r=dict(row('one two three'),arm='prior',digest='abc',seed=JOBS[i][1],prompt=JOBS[i][0])
            self.assertEqual(payload(r,'prior',i,'abc'),explicit(dict(r,prompt=REQUESTS[i][0]),'prior',i,'abc'))
            with self.assertRaises(ValueError):
                explicit(r,'prior',i,'abc')
