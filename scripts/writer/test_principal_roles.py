import unittest
from principal_roles import strip_roles, roles, role_jobs
from principal_main import jobs,score


class Roles(unittest.TestCase):
    def test_order_and_omissions(self):
        parts=[f'[{s}]\n{n}\na\nb\nc' for n,s in enumerate(roles(4,True))]
        self.assertIn('3\na',strip_roles('\n\n'.join(parts),4,True))
        for p in [parts[::-1],parts[1:],parts+parts[:1],parts[:3]+parts[:1]]:
            with self.assertRaises(ValueError):
                strip_roles('\n\n'.join(p),4,True)

    def test_hidden(self):
        self.assertFalse(score('A\nB\nC\nD\n\nverse\nA\nB\nC\nD\n\nlast',[0,1,0,2,0],True))

    def test_arms(self):
        self.assertEqual(len(role_jobs()),12)
        rows=[j for j in jobs() if 'grammar' in j]
        self.assertEqual(len(rows),24)
        self.assertTrue(all(j['planned'] and j['case']>=42 for j in rows))


if __name__=='__main__':
    unittest.main()
