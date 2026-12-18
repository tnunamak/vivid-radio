import json
import math
import unittest
from runtime_parity import distance, probabilities, require_headroom, prefix_length


class Parity(unittest.TestCase):
    def test_partial_support(self):
        self.assertAlmostEqual(distance({'a':.9},{'b':.85}),.75)
        self.assertAlmostEqual(distance({'a':.9},{'a':.3}),.6)
        self.assertEqual(distance({'a':.1},{'b':.1}),0)

    def test_raw_logprobs(self):
        rows=[dict(id=i,logprob=math.log(.01)) for i in range(64)]
        result=dict(completion_probabilities=[dict(top_logprobs=rows)])
        self.assertAlmostEqual(sum(probabilities(result).values()),.64)
        rows[1]['id']=0
        with self.assertRaises(ValueError):
            probabilities(result)

    def test_refuse_uncapped_or_contended_runs(self):
        gib=1024**2
        require_headroom(50*gib,.1,True)
        for available,pressure,capped in [(50,.1,False),(25,.1,True),(50,2,True)]:
            with self.assertRaises(RuntimeError):
                require_headroom(available*gib,pressure,capped)

    def test_partial_receipts_are_never_appended_to(self):
        line=json.dumps({i:.01 for i in range(64)})+'\n'
        self.assertEqual(prefix_length([line],2),1)
        for rows in [[line.strip()],[line,line],['{}\n']]:
            with self.assertRaises(ValueError):
                prefix_length(rows,1)
