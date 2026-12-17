import unittest
from scaling import balanced, schedule


class Scaling(unittest.TestCase):
    def test_comparisons(self):
        rows = [dict(id=i,artist=i//3,liked=i<93,score=5+i%2,labels=[0]*(i%30)) for i in range(1495)]
        a,b = balanced(rows)
        self.assertEqual((len(a),len(b)),(700,700))
        self.assertEqual(balanced(rows[::-1]),(a,b))
        ids = lambda data: {r['id'] for r in data}
        self.assertFalse(ids(a) & ids(b))
        self.assertTrue(set(range(93)) <= ids(a+b))
        for seed in (3407,7229):
            order = schedule(a,b,seed)
            self.assertEqual(ids(order['first']),ids(order['repeat']))
            self.assertNotEqual(order['first'],order['repeat'])
            self.assertEqual(ids(order['fresh']),ids(b))
            for offset in (0,1400):
                self.assertEqual(ids(order['extra'][offset:offset+1400]),ids(a+b))
        self.assertNotEqual(schedule(a,b,3407),schedule(a,b,7229))
        with self.assertRaises(ValueError):
            balanced(rows+[rows[0]])
        with self.assertRaises(ValueError):
            balanced(rows[:1399])

    def test_fork_restores_the_next_update(self):
        import copy
        import io
        import tempfile
        from pathlib import Path
        try:
            import torch
        except ImportError:
            self.skipTest('Requires pilot environment')
        from train import optimize
        class Tiny(torch.nn.Module):
            def __init__(self):
                super().__init__()
                self.w = torch.nn.Parameter(torch.tensor(0.5))
            def forward(self, input_ids, **kw):
                return type('Prediction',(),dict(loss=(self.w-input_ids.float().mean())**2))
        model = Tiny()
        opt = torch.optim.AdamW(model.parameters(),lr=1e-4,foreach=False)
        def step(n):
            with tempfile.TemporaryDirectory() as d:
                optimize(model,[dict(input_ids=[n],labels=[n])],Path(d),'cpu',optimizer=opt,marks=set())
            return model.w.item()
        step(2)
        weights = copy.deepcopy(model.state_dict())
        state = io.BytesIO()
        torch.save(opt.state_dict(),state)
        uninterrupted = step(0)
        step(9)
        model.load_state_dict(weights)
        state.seek(0)
        opt.load_state_dict(torch.load(state,map_location='cpu',weights_only=True))
        self.assertEqual(step(0),uninterrupted)
        model.load_state_dict(weights)
        opt.state.clear()
        self.assertNotEqual(step(0),uninterrupted)

    def test_blind_votes_are_paired_and_clustered(self):
        from ballots import blind, tally, spans, REQUESTS, SEEDS
        import random
        drafts = {(arm,18000+i*2+j):dict(prompt=q,text=arm) for i,q in enumerate(REQUESTS)
                  for j in range(2) for arm in ['base']+[f'{s}-{a}' for s in SEEDS for a in 'ABCDE']}
        cases,key = blind(drafts,random.Random(10))
        self.assertEqual(len(cases),len(key))
        win = {c['id']:'left' if c['left'].endswith('C') else 'right' for c in cases}
        ties = {k:'neither' for k in key}
        report = tally(key,[win,ties])['CB']
        self.assertEqual(report['requests'],{'win':24})
        self.assertEqual(report['disagreements'],96)
        self.assertEqual(tally(key,[ties,ties])['CB']['requests'],{'tie':24})
        with self.assertRaises(ValueError):
            tally(key,[win,{}])
        self.assertEqual(len(spans('a b c d e f g h i j k')),2)
        self.assertFalse(spans('a b c d e f g h i'))
        drafts['base',18000]['prompt']='changed'
        with self.assertRaises(ValueError):
            blind(drafts,random.Random(10))
