import unittest
from breadth import split, order
from breadth_report import audit_order, interval, checks
from breadth_sample import JOBS, TAKES


class Breadth(unittest.TestCase):
    def test_partition(self):
        rows = [dict(id=i,labels=[1]*i,split='train',listeners=i) for i in range(60)]
        groups = split(rows,16)
        self.assertEqual(groups,split(rows,16))
        flat = [r for g in groups for r in g]
        self.assertEqual(len(set(r['id'] for r in flat)),48)
        with self.assertRaises(ValueError):
            split(rows+[rows[0]],16)
        with self.assertRaises(ValueError):
            split(rows+[dict(rows[0],id=80,split='validation')],16)
        orders = dict(first=[r['id'] for r in flat[::3]],
                      repeat=[groups[i][0]['id'] for p in order(16) for i in p],
                      fresh=[groups[i][k]['id'] for k,p in enumerate(order(16),1) for i in p])
        audit_order(flat,orders,16)
        orders['fresh'][0]=orders['repeat'][0]
        with self.assertRaises(ValueError):
            audit_order(flat,orders,16)

    def test_intervals(self):
        self.assertEqual(interval([-1]*10)['hi'],-1)
        self.assertGreater(interval([-1,1])['hi'],0)
        with self.assertRaises(ValueError):
            interval([0,float('nan')])

    def test_literal(self):
        self.assertEqual(len(set(q for q,s in JOBS)),36)
        self.assertEqual(sorted(i//12 for i in TAKES),[0,1,2])
        fixtures = [
            ('Both sides, my needle','sides needle vinyl'),
            ('Check the pockets!','First check the pockets'),
            ('Left foot first!\n'*4,'Left foot first now\n'*4),
            ('let myself in','let myself in now'),
            ('Weekend refund','weekend refund love'),
            ('Ticket ticket','ticket tickets'),
            ('Nobody told the dog','Hey nobody told the dog'),
            ('Call me back\n'*3,'call me back\n'*2),
            ('treadmill','burn treadmill'),
            ('nothing up my sleeve','nothing up my sleeve again'),
            ('Barber, hat','barber hair hat'),
            ('a bridge','a bridge bridge'),
        ]
        for i,(good,bad) in enumerate(fixtures,24):
            self.assertTrue(checks(i,good))
            self.assertFalse(checks(i,bad))
            self.assertFalse(checks(i,''))

    def test_recording_preserves_words(self):
        from breadth_audio import payload
        import re
        text = 'All I wanted\nIs here\n\nNo more\n\nNo more'
        row = dict(text=text,prompt=JOBS[0][0],seed=JOBS[0][1],digest='p',arm='base',finish='stop')
        data = payload(row,'base',0,'p')
        self.assertEqual(re.sub(r'^\[\w+\]\n','',data['lyrics'],flags=re.M),text)
        self.assertEqual(data['lyrics'].count('[Chorus]'),2)
        self.assertIsNone(payload(dict(row,finish='length'),'base',0,'p'))
        with self.assertRaises(ValueError):
            payload(row,'first',0,'p')
        with self.assertRaises(ValueError):
            payload(row,'base',0,'changed')

    def test_consecutive_repeats(self):
        from breadth_report import longest_run
        self.assertEqual(longest_run(None),0)
        self.assertEqual(longest_run('Oh you\nOH YOU!\n\nOh, you.\nAway\nOh you'),3)
        self.assertEqual(longest_run('Oh you\nAway\n'*15),1)
