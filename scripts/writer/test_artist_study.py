import json
import random
import unittest

from artist_study import prototype
from curate import digest
from lyric_evidence import compare,excerpt
from refrain_review import ballot,score,validate
from select_songs import RUBRIC


class Lyrics(unittest.TestCase):
    def test_separate_words_from_boundaries(self):
        r=compare("Don't wait\nfor me", "Don’t wait for me")
        self.assertEqual((r['edits'],r['comparable'],r['merged'],r['extra']),(0,1,1,0))
        r=compare('stay here\nwith me','stay home with me')
        self.assertEqual((r['edits'],r['comparable'],r['merged']),(1,0,0))
        self.assertEqual(compare('stay here','stay\nhere')['extra'],1)
        with self.assertRaises(ValueError):
            compare('','hi')

    def test_edited_source_and_different_cut_are_rejected(self):
        body='promotional text\n[Verse 1]\nhello\nfriend'
        song=dict(text='hello friend\nrepeat',seconds=142,found=[dict(videoId='x',
                  shortDescription=body,lengthSeconds='142')])
        decision=dict(video='x',range=[1,4],cueEnd=1,description=digest(body),target=digest(song['text']))
        self.assertEqual(excerpt(song,decision),('hello\nfriend','hello friend'))
        for key,value in [('description','changed'),('target','changed'),('cueEnd',3),('range',[-1,2])]:
            with self.assertRaises(ValueError):
                excerpt(song,dict(decision,**{key:value}))
        with self.assertRaises(ValueError):
            excerpt(dict(song,seconds=148),decision)

    def test_no_display_derived_instructions(self):
        song=dict(text='something',brief='70 lines',credit='artist',title='title')
        screen=dict(key=digest(RUBRIC+'something70 lines'),assessment=dict(brief='missing someone'))
        p=prototype(song,screen,None)
        self.assertEqual(p,dict(listener='Something like artist’s title',requestedSound='missing someone'))
        self.assertEqual(prototype(song,screen,dict(bpm=84))['production'],'Reference tempo estimate 84.0 BPM')
        with self.assertRaises(ValueError):
            prototype(dict(song,text='corrected'),screen,None)


class Refrains(unittest.TestCase):
    def test_comparison_and_controls(self):
        rows=[]
        for i in range(24):
            for d in range(2):
                for kind in ('supplied','bare'):
                    pitch={'hook':'hook'} if kind=='supplied' else {}
                    job=dict(id=i,draw=d,kind=kind,seed=100*i+d,input=dict(listener=str(i),pitches=[pitch]))
                    rows.append(dict(job=job,text=kind))
        cases,key=ballot(validate(rows),random.Random(0))
        self.assertEqual(sum(c['a']==c['b'] for c in cases),4)
        votes={c['id']:'tie' if c['a']==c['b'] else 'a' for c in cases}
        self.assertEqual(score(key,votes)['supplied'],10)
        self.assertEqual(score(key,dict.fromkeys(key,'a'))['status'],'inconclusive')
        with self.assertRaises(ValueError):
            score(key,{})
        rows[0]['job']['seed']+=1
        with self.assertRaises(ValueError):
            validate(rows)
