import unittest
from order_report import analyze, match, tasks, INSTRUCTION


class Order(unittest.TestCase):
    def setUp(self):
        self.jobs = [dict(seed=i,pitches=[dict(hook=f'hold my {word}') for word in ('hand','coat','place')]) for i in range(4)]
        self.rows = [dict(model='m',seed=j['seed'],order=o,finish='stop',prompt=INSTRUCTION,
                          choice='1',text='Hold my hand!') for j,o in tasks(self.jobs)]

    def test_controls(self):
        fixed = analyze(self.jobs,self.rows,False)
        self.assertEqual(fixed['results']['stable_idea'],4)
        self.assertEqual(fixed['slots'],{1:4,2:4,3:4})
        first = analyze(self.jobs,self.rows,True)
        self.assertEqual(first['results']['stable_slot'],4)
        self.assertEqual(first['results']['observed_switch'],4)
        self.assertEqual(first['results']['majority'],0)
        self.assertEqual(first['ideas'],{1:4,2:4,3:4})

    def test_uncertain(self):
        for text in ('', 'Another song entirely','hold my hand\nhold my place','hold my'):
            self.assertIsNone(match(self.jobs[0],text))
        for row in self.rows:
            row.update(choice='0')
        self.assertEqual(analyze(self.jobs,self.rows,True)['results']['abstained'],12)
        self.rows[0].update(finish='length')
        self.assertEqual(analyze(self.jobs,self.rows,False)['results']['stable_idea'],3)

    def test_reject_unmatched(self):
        for rows in (self.rows[:-1],self.rows[::-1],self.rows+[self.rows[0]]):
            with self.assertRaises(ValueError):
                analyze(self.jobs,rows,False)
        self.rows[0].update(model='other')
        with self.assertRaises(ValueError):
            analyze(self.jobs,self.rows,False)

    def test_duels_require_both_orders(self):
        from duel_trial import cases, evaluate, parse_choice, QUESTION
        trials = cases(self.jobs)
        rows = [dict(seed=j['seed'],order=p,prompt=QUESTION,model='m',finish='stop',
                     choice='A' if p[0]<p[1] else 'B') for j,p in trials]
        self.assertEqual(evaluate(self.jobs,rows)['winners'],dict.fromkeys(range(4),0))
        for row in rows:
            row['choice']='A'
        self.assertEqual(evaluate(self.jobs,rows)['confirmed'],0)
        rows[0]['finish']='length'
        self.assertEqual(evaluate(self.jobs,rows)['calls']['invalid'],1)
        with self.assertRaises(ValueError):
            evaluate(self.jobs,rows[:-1])
        for bad in ('A','{"choice":"C"}','{"choice":"A","extra":1}',None):
            self.assertEqual(parse_choice(bad),'')
        self.assertEqual(parse_choice('{"choice":"X"}'),'X')

    def test_screening_frame(self):
        from coverage import partition
        rows=[dict(id=i,split='train') for i in range(300)]
        old=set(range(200))
        plan=partition(rows,old)
        self.assertEqual(plan,partition(rows[::-1],old))
        self.assertEqual(set(plan['missing']),set(range(200,300)))
        self.assertEqual(len(set(plan['order'])),220)
        self.assertTrue(set(plan['repeat'])<=old)
        for bad in (rows+rows[:1],rows[1:],rows+[dict(id=301,split='test')]):
            with self.assertRaises(ValueError):
                partition(bad,old)

    def test_repeated_phrase_is_not_any_phrase(self):
        from brief_audit import overlap
        counts=overlap('a windy day at the beach','at the beach\na windy day\nA windy day!')
        self.assertEqual(counts['repeated_line_3'],1)
        self.assertFalse(overlap('at the beach','at the beach\na lake\na lake')['repeated_line_3'])

    def test_selected_review(self):
        import random
        from workshop_review import blind, tally
        pairs=[('request','left '*42,'right '*42)]*17
        keys=[blind(pairs,random.Random(i))[1] for i in (1,2)]
        votes=[{k:'right' if v['right'] else 'left' for k,v in key.items()} for key in keys]
        self.assertEqual(tally(keys,votes)['requests'],{'adapter':17})
        with self.assertRaises(ValueError):
            blind(pairs[:-1],random.Random(3))

    def test_incomplete_reader(self):
        from local_reader import parse
        for finish,content in [('length','{"vote":"left","reason":"ok"}'),('stop','{"vote":"both"}'),
                               ('stop','{"vote":"tie","reason":" "}')] :
            with self.assertRaises(ValueError):
                parse(dict(finish_reason=finish,message=dict(content=content)))

    def test_length_counts_skip_controls(self):
        import random
        from workshop_review import blind, preference_bias
        cases,key=blind([('q','short '*41,'long '*80)]*24,random.Random(12))
        votes={k:'right' if v['right'] else 'left' for k,v in key.items()}
        self.assertEqual(preference_bias(cases,key,votes),{'longer':24,'left':12,'right':12})
        with self.assertRaises(ValueError):
            preference_bias(cases[:-1],key,votes)

    def test_reach_is_recorded_not_inferred(self):
        from coverage import reach_tag, artist_pairs
        missing=dict(artist='same',id=0,listeners=0)
        self.assertEqual(reach_tag(missing),'reach_unknown')
        tracks=[dict(id=i,artist='same',recording=str(i),listeners=i,plays=i*2,week=i if i>1 else None)
                for i in (1,2,3)]
        grades={1:6,2:2,3:5}
        out=artist_pairs([missing]+tracks,grades)
        self.assertEqual(out['grade'],dict(artists=1,lower=1))
        self.assertEqual(out['week'],dict(artists=1,missing=1))
        self.assertEqual(out['plays'],dict(artists=1,higher=1))
        del grades[1]
        self.assertEqual(artist_pairs(tracks,grades)['grade']['missing'],1)
