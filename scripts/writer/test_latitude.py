import unittest
from latitude import view, leaks


class TestView(unittest.TestCase):
    text='I took a bus\nKeep it\nCall me later\nKeep it'
    def test_control(self):
        self.assertEqual(view(self.text,'A story. Add bite.','title',1,False),'A story.')
        self.assertEqual(view(self.text,'A story. Add bite.','title',0,True),'Start with the exact line: I took a bus')
        self.assertEqual(view(self.text,'A story. Add bite.','title',2,False),'A story. Add bite.')

    def test_clues(self):
        for clue in ['KEEP it','Call me, later','the TITLE']:
            self.assertTrue(leaks(clue,'title',self.text))
            self.assertEqual(view(self.text,clue,'title',2,False),'')
        self.assertFalse(leaks('A road trip','title',self.text))

class TestComparison(unittest.TestCase):
    def test_forward(self):
        from latitude_sample import selected, metrics
        jobs=selected()
        scores=[metrics(dict(text='This is only a fixture',job=j,seconds=None,finish='stop'),set()) for j in jobs]
        self.assertEqual([m['pass_all'] is None for m in scores],[True]*12+[False]*36)

    def test_controls(self):
        from latitude_sample import decision,LABELS
        data={a:[dict(pass_all=i>=12 and i<20,opening=(str(i),),valid=True,overlap=False)
                 for i in range(48)] for a in ['base']+LABELS}
        for a in ['mixed-3407','mixed-7229']:
            for i in range(20,24):
                data[a][i]['pass_all']=True
        self.assertTrue(decision(data)[1])
        data['mixed-7229'][0]['overlap']=True
        self.assertFalse(decision(data)[1])
        data['mixed-7229'][0]['overlap']=False
        data['mixed-7229'][23]['pass_all']=False
        self.assertFalse(decision(data)[1])
