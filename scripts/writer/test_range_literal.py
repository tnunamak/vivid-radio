import unittest

from range_literal import count_fit


class LiteralForm(unittest.TestCase):
    def test_four_unique_groups(self):
        self.assertTrue(count_fit("one\n\ntwo\n\nthree\n\nfour", 0))
        self.assertFalse(count_fit("one\n\ntwo\n\nthree\n\nOne!", 0))

    def test_returns_need_intervening_lines(self):
        chorus = "one\ntwo\nthree\nfour"
        self.assertTrue(count_fit("\nverse\n".join([chorus]*4), 1))
        self.assertFalse(count_fit("\n".join([chorus]*4), 1))
        self.assertFalse(count_fit("\nverse\n".join([chorus]*3), 1))

    def test_headers_and_space_are_silent(self):
        self.assertTrue(count_fit("[Verse]\n" + "hi\n"*12, 2))
        self.assertFalse(count_fit("[Verse]\n" + "hi\n"*11, 2))

    def test_48_lines_alone_do_not_make_six_verses(self):
        self.assertTrue(count_fit("\n".join(["hi\n"*8]*6), 3))
        self.assertFalse(count_fit("hi\n"*48, 3))


if __name__ == '__main__':
    unittest.main()
