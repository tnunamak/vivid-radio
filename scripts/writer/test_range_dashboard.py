import unittest
from range_dashboard import batches


class Dashboard(unittest.TestCase):
    def test_disjoint_means(self):
        rows = [dict(step=i, loss=float(i)) for i in range(1,5)]
        self.assertEqual(batches(rows,2),[1.5,3.5])

    def test_reject_incomplete_or_corrupt_logs(self):
        first = dict(step=1,loss=2)
        for bad in [[],[first],[first,first],[first,dict(step=2,loss=float('nan'))]]:
            with self.assertRaises(ValueError):
                batches(bad,2)
