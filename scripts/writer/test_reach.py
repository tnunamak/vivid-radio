import unittest
from reach_trial import choose
from reach_sample import JOBS
from reach_report import distance, features, meets, verify


class Reach(unittest.TestCase):
    def test_artist_pairing(self):
        rows = [dict(artist=str(i),id=3*i+j,listeners=j,split='train')
                for i in range(50) for j in range(3)]
        picked = choose(rows,50)
        self.assertEqual(picked,choose(rows[::-1],50))
        self.assertEqual(len({a['artist'] for a,b in picked}),50)
        self.assertTrue(all(a['artist']==b['artist'] and b['listeners']==2 for a,b in picked))
        self.assertTrue(any(a==b for a,b in picked))
        self.assertTrue(any(a!=b for a,b in picked))
        with self.assertRaises(ValueError):
            choose([dict(r,listeners=0) for r in rows],1)
        with self.assertRaises(ValueError):
            choose(rows+[dict(rows[0],split='test')],1)

    def test_loss_of_pairing(self):
        rows = [dict(prompt=q,seed=s,arm='reach',digest='hash') for q,s in JOBS]
        verify(rows,'reach','hash')
        for bad in [rows[:-1],rows[::-1],rows+[rows[0]]]:
            with self.assertRaises(ValueError):
                verify(bad,'reach','hash')
        with self.assertRaises(ValueError):
            verify(rows,'random','hash')

    def test_recurrence(self):
        for gap,count in [(15,0),(16,1)]:
            seq = ['a','b','c']+list(range(gap-3))+['a','b','c']
            self.assertEqual(features(seq),(gap,count))
        self.assertEqual(distance([(1,2),(3,2)],[(2,2)]),[1,0])
        self.assertEqual(distance([(1,2)]*4,[(1,2)]),[0,0])
        with self.assertRaises(ValueError):
            distance([],[(1,1)])

    def test_literal_requirements(self):
        for i,(ok,bad) in enumerate([
            ('Umbrella rainy','umbrella rain'),
            ('sneeze, sneeze','sneeze sneezes'),
            ('I heard you!','I heard you once'),
            ('silk scissors','silk suit scissors'),
            ('Hold still!','Hold still camera'),
            ('Pass the plate\n'*3,'Pass the plate now\n'*3),
            ('October June','June October forever'),
            ('by tomorrow','tomorrow then')],16):
            self.assertTrue(meets(i,ok))
            self.assertFalse(meets(i,bad))
            self.assertFalse(meets(i,''))
        with self.assertRaises(ValueError):
            meets(1,'words')
