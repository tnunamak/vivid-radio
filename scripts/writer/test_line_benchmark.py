import unittest

from line_benchmark import report


class LineBenchmark(unittest.TestCase):
    def test_overlap_and_display_wrap_are_independent_of_words(self):
        revised={'track':dict(lines=[dict(text='I sing',start=0,end=1.5),
                                     dict(text='you answer',start=1,end=3)])}
        original={'track':dict(lines=[dict(text='I sing you answer',start=0,end=3)])}
        stats=report(revised,original)
        self.assertEqual(stats['revisedOverlaps'],1)
        self.assertEqual(stats['changedWords'],0)
        self.assertEqual(stats['changedBreaks'],1)
        self.assertEqual(stats['merged'],1)
        with self.assertRaises(ValueError):
            report(revised,{'other':original['track']})
