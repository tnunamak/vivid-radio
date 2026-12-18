import unittest
import numpy as np
from score_compare import similarity
from score_session import EXT, render_request
from score_rewrite import excerpt, replace


class ScoreTests(unittest.TestCase):
    def test_pin_score_without_reapplying_inactive_options(self):
        request={'tags':'jazz', 'extensions':{EXT:{'music_seed':0,'plan_top_k':20,'abc_temperature':1.2}}}
        preview={'inputs':{'plan':'bpm: 112','abc':'K:G'},'duration':23,'seed':6}
        payload=render_request(request,preview)
        self.assertEqual(payload,dict(tags='jazz',seed=6,duration=23,extensions={EXT:{
            'music_seed':0,'plan':'bpm: 112','abc':'K:G'}}))
        self.assertEqual(request['extensions'][EXT]['plan_top_k'],20)
        with self.assertRaises(ValueError):
            render_request(request,dict(preview,inputs={'plan':'bpm: 112','abc':' '}))

    def test_single_line_only(self):
        src,pos=excerpt('[Verse]\na\nb\nc\nd\n\n[Chorus]\ne\nf\ng\nh\ni')
        self.assertEqual(src[-1],'h')
        edited=replace(src,pos,dict(number=5,line='other'))
        self.assertEqual(edited[pos[4]],'other')
        self.assertEqual(sum(a!=b for a,b in zip(src,edited)),1)
        for line in ('','[End]','new\nsection','e'):
            with self.assertRaises(ValueError):
                replace(src,pos,dict(number=5,line=line))

    def test_time_shuffle_breaks_similarity(self):
        a=np.eye(48)
        self.assertEqual(similarity(a,a),1)
        self.assertEqual(similarity(a,np.roll(a,23,axis=0)),0)
