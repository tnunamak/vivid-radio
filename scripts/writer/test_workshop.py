import random
import unittest
from workshop import REQUESTS, TOPLINE_SHA, freeze, without_hooks
from workshop_review import against_specialist, blind, check, pair, tally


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

    def test_withheld(self):
        pitch = self.jobs[0]['pitches'][0]
        pitch.update(hook="we're not wrong",arrangement="Stop on 'we're not wrong' then rest")
        stripped = without_hooks(self.jobs)
        self.assertEqual(stripped[0]['pitches'][0]['arrangement'],'Stop on the hook then rest')
        self.assertTrue(all('hook' not in p for j in stripped for p in j['pitches']))
        self.assertIn('hook',pitch)
        pitch['rhythm'] = "Chant we're not wrong in time"
        with self.assertRaises(ValueError):
            without_hooks(self.jobs)

    def test_specialist_pairing(self):
        plan = dict(jobs=without_hooks(self.jobs), source='trial',system='write')
        other = dict(plan, instructions='write',weights=TOPLINE_SHA)
        rows = [dict(seed=j['seed'],scale='topline',text='other') for j in self.jobs]
        result = against_specialist(plan,self.drafts,other,rows[::-1])
        self.assertEqual(pair(plan['jobs'],result)[0][1:],(self.drafts[0]['text'],'other'))
        for broken in [dict(other,weights='wrong'),dict(other,jobs=self.jobs),dict(other,instructions='other')]:
            with self.assertRaises(ValueError):
                against_specialist(plan,self.drafts,broken,rows)
        with self.assertRaises(ValueError):
            against_specialist(plan,self.drafts,other,rows[:-1])

    def test_line_reuse(self):
        from hook_audit import audit
        self.jobs[0]['pitches'][0]['hook'] = 'One two three!\nshort'
        rows = [dict(seed=27000,scale=0,text='one TWO three\nOne, two three.\nshort'),
                dict(seed=27001,scale=0,text='one two three')]
        c = audit(self.jobs,without_hooks(self.jobs),rows)['0']
        self.assertEqual((c['any_match'],c['matched_occurrences'],c['repeated_match']),(1,2,1))
        self.assertEqual((c['unrelated_hits'],c['unrelated_comparisons']),(1,46))
        with self.assertRaises(ValueError):
            audit(self.jobs,self.jobs,rows+rows)
