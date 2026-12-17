import random
import unittest
from workshop import REQUESTS, freeze
from workshop_review import blind, check, pair, tally


class Workshop(unittest.TestCase):
    def setUp(self):
        self.rows = [dict(id=2*i,request=q,pitch=dict(pitches=[
            dict(premise='a',hook='b',voice='c',rhythm='d',arrangement='e',private='no')
            for _ in range(3)])) for i,q in enumerate(REQUESTS)]
        self.jobs = freeze(self.rows)
        self.drafts = [dict(seed=j['seed'],scale=s,text=('sung line '*40)+str(s)) for j in self.jobs for s in (0,1)]
        self.pairs = pair(self.jobs,self.drafts)
        self.cases,self.key = blind(self.pairs,random.Random(1))
        self.votes = {k:'right' if v['right'] else 'left' for k,v in self.key.items()}

    def test_input(self):
        self.assertEqual(freeze(self.rows[::-1]),self.jobs)
        self.assertNotIn('private',str(self.jobs))
        with self.assertRaises(ValueError):
            freeze(self.rows+self.rows[:1])
        self.rows[0]['request']='different'
        with self.assertRaises(ValueError):
            freeze(self.rows)
        for bad in (self.drafts[:-1],self.drafts+self.drafts[:1]):
            with self.assertRaises(ValueError):
                pair(self.jobs,bad)

    def test_blind(self):
        self.assertEqual(len(self.cases),30)
        for c in self.cases:
            self.assertEqual(set(c),{'id','request','left','right'})
        self.assertEqual(sum(k['right'] for k in self.key.values() if k['kind']=='main'),12)
        self.assertEqual(set(check(self.key,self.votes).values()),{1})
        for k,v in self.key.items():
            if v['kind']=='repeat':
                original = next(c for c in self.cases if self.key[c['id']]['kind']=='main' and
                                self.key[c['id']]['index']==v['index'])
                self.assertEqual(original['left'],next(c['right'] for c in self.cases if c['id']==k))

    def test_unreliable(self):
        with self.assertRaises(ValueError):
            check(self.key,{})
        for kind in ('damage','repeat'):
            with self.assertRaises(ValueError):
                check(self.key,{k:'tie' if v['kind']==kind else self.votes[k] for k,v in self.key.items()})

    def test_abstain(self):
        _,k2 = blind(self.pairs,random.Random(9))
        def votes(key,choice):
            return {k:choice if v['kind']!='damage' else 'right' if v['right'] else 'left' for k,v in key.items()}
        for choice in ('tie','neither'):
            b = votes(k2,choice)
            self.assertEqual(tally([self.key,k2],[votes(self.key,choice),b])['requests'],{choice:24})
            self.assertEqual(tally([self.key,k2],[self.votes,b])['requests'],{'disagree':24})
