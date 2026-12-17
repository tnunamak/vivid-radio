import unittest

from concise_audit import classify, match, structure


class ConciseAudit(unittest.TestCase):
    def test_pair_eligibility_and_no_artist_reuse(self):
        def item(group, artist, n, year=2000, reach='low'):
            return dict(group=group,artist=artist,words=n,year=year,reach=reach)
        pool = {1:item('kept','a',40),2:item('below','a',40),
                3:item('below','b',41),4:item('kept','c',43),
                5:item('below','b',43),6:item('below','d',40,2006),
                7:item('below','e',40,reach='high'),8:item('below','f',29)}
        self.assertEqual(match(pool),[[4,5]])
        pool[9] = item('below','g',30,2005)
        self.assertEqual(match(pool),[[4,5],[1,9]])

    def test_invalid_is_missing_and_free_text_is_dropped(self):
        for response in ('invalid','{}','[]','{"damage":"invented"}'):
            self.assertIsNone(classify(response))
        self.assertEqual(classify('{"damage":"none","form":"chant","economy":"unclear","text":"secret"}'),
                         dict(damage='none',form='chant',economy='unclear'))

    def test_source_and_form(self):
        text = 'go now\ncome back\ngo now\ncome back'
        synced = '\n'.join(f'[00:{10*i:02}.00]{s}' for i,s in enumerate(text.splitlines()))
        flags = structure(text,text+'\nextra words',synced,40)
        self.assertTrue(all(flags[k] for k in ('wideSpan','returnCouplet','closingReturn',
                                               'halfRepeated','plainExtraTail')))
        self.assertFalse(flags['plainSame'])
        with self.assertRaises(ValueError):
            structure(text+'\nextra',text,synced,40)
