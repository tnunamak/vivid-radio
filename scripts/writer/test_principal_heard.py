import unittest
from principal_heard import find
from principal_live_take import schema, decode
import json


class Heard(unittest.TestCase):
    def test_nonoverlap(self):
        self.assertEqual(find('aba','ababa',0),1)
        self.assertEqual(find('aba','abaXaba',0),2)
        self.assertEqual(find('abab','abab',.30),1)

    def test_edits(self):
        for w in ['abde','abcde','abfde','abcxde']:
            self.assertEqual(find('abcde',w,.2),1)
        self.assertEqual(find('abcde','abxyde',.2),0)
        self.assertEqual(find('abcde','fghijk',.3),0)

    def test_deployment_format(self):
        parts={s:[s,'two','three','four'] for s in schema(3)['json_schema']['schema']['required']}
        self.assertTrue(decode(json.dumps(parts),3).startswith('[Chorus]'))
        parts['Verse 2'].pop()
        with self.assertRaises(ValueError):
            decode(json.dumps(parts),3)


if __name__=='__main__':
    unittest.main()
