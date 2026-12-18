import unittest
from principal_check import assemble, groups, ORDERS, analyze, pilot


class Principal(unittest.TestCase):
    def test_fixed(self):
        self.assertEqual(assemble(['A','B','C'],ORDERS[3]),'A\n\nB\n\nA\n\nC\n\nA')

    def test_change_final(self):
        self.assertEqual(groups(assemble(['A','B','C','D'],ORDERS[4])),list('ABACD'))

    def test_fail_closed(self):
        for parts,order in [(['A','B'],ORDERS[3]),(['A','B','A!'],ORDERS[3]),
                            (['A','B','C'],(0,2,1)),(['A','','C'],ORDERS[3])]:
            with self.assertRaises(ValueError):
                assemble(parts,order)

    def test_design(self):
        jobs=pilot()
        self.assertEqual(len(jobs),32)
        for a,b in zip(jobs[::2],jobs[1::2]):
            self.assertNotEqual(a['arm'],b['arm'])
            self.assertEqual(a,dict(b,arm=a['arm']))

    def test_independent_failure(self):
        r=dict(job=pilot()[4],text='Rent!',finish='stop',usage=dict(total_tokens=12),seconds=1)
        self.assertEqual(analyze(r,set())['issues'],['forbidden'])
        self.assertFalse(analyze(dict(r,text='Parents'),set())['issues'])


if __name__=='__main__':
    unittest.main()
