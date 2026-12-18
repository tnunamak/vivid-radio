import unittest
from principal_main import cases, jobs, score, authorize


class Design(unittest.TestCase):
    def test_matched(self):
        rows=jobs()
        self.assertEqual(len(rows),384)
        self.assertEqual(len(set(q for q,_,_ in cases())),48)
        for n in range(0,len(rows),4):
            block=rows[n:n+4]
            self.assertEqual(len({j['seed'] for j in block}),1)
            self.assertEqual(len({(j['arm'],j['planned']) for j in block}),4)
            self.assertEqual(len({j['prompt'] for j in block}),2)
            self.assertTrue(all(j['prompt'].startswith(cases()[j['case']][0]) for j in block))

    def test_requirements(self):
        self.assertIsNone(score('hi',None,True))
        for rule in ['^hold on','$my dear','dear','!deer',2]:
            self.assertTrue(score('Hold on,\nmy dear.',rule,False))
            self.assertFalse(score('Hold my deer',rule,True))
        a='one\ntwo\nthree\nfour'
        rule=[0,1,0,2,0]
        self.assertTrue(score(a+'\n\nb\n\nc',rule,True))
        self.assertFalse(score(a+'\n\nb\n\nc',rule,False))
        self.assertTrue(score('\n\n'.join([a,'b',a,'c',a]),rule,False))
        self.assertFalse(score(a+'\n\nb\n\nb',rule,True))

    def test_hold(self):
        rows=[dict(arm=a,issues=[],context=800,case=i,seconds=30)
              for a in ['base','breadth'] for i in range(8) for _ in range(2)]
        self.assertTrue(authorize(rows))
        for r in rows[:2]:
            r['seconds']=91
        self.assertFalse(authorize(rows))
        for r in rows:
            r.update(seconds=10,issues=['groups'])
        self.assertFalse(authorize(rows))


if __name__=='__main__':
    unittest.main()
