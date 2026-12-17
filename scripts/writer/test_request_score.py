import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from request_score import check, choices, load, review, trial


class Requests(unittest.TestCase):
    def test_constraints(self):
        cases = {
            'precise': [
                ('go\n'*12, 'go\n'*13), ('a b c d','a b c d e'),
                ('a\nx\n\nb\nx\n\nc\nx','a\nx\n\nb\nx\n\nc\ny'),
                ('I left the light on\nx\nI left the light on!', 'I left the light on\nx'),
                (('a\nb\nc\nd\n\n')*3, 'a\n'*12), ('again, again again!', 'again again against'),
                ('Splash!\nsplash now','Splash!\nsplashes now'),
                ('We go where we go\nwe go where we go','we go where we go now\nwe go where we go'),
                ('go\n'*7+'home','go\n'*7+'homes'), ('a\nb\n\n'*6,'a\nb\n'*6),
                ('go\n'*16, 'go\n'*15+'a b c d e f'),
                ('A cup for one\na cup for two','A cup for two\na cup for one')],
            'story': [
                ('every other Sunday','every Sunday'),('I pull too hard','I pull too hard now'),
                ('gloves cake','gloves cakes'), ('can you hear me '*2,'can you hear me'),
                ('tickets please now','my tickets please'),('you keep the stairs','you keep the stairs now'),
                ('ghostly','ghost'), ('flour\nflowers','flowers\nflour'), ('mine '*3,'mine '*2),
                ('milk soap','milk soapy'),('taking out the trash','taking out trash'),('now try again','try again now')],
            'conflict': [
                ('wed','bride'),('trucks','boots'),('Tuesday Tuesday','Tuesday Tuesday love'),
                ('let me out','let me out\nparty'),('we we','we we your'),('shh','shh!'),
                ('wet shoes','wet shoes raining'),('stay up '*3,'stay up '*3+'sleep'),
                ('why?\nhow?','why?\nhow'),('July December','July December snow'),
                ('go\n'*10,'go\n'*9+'go go'),('we lost','won we lost')]
        }
        for group, pairs in cases.items():
            self.assertEqual(len(pairs),len(trial.NOTES[group]))
            for i,(yes,no) in enumerate(pairs):
                with self.subTest(group=group,i=i):
                    self.assertTrue(check(group,i,yes))
                    self.assertFalse(check(group,i,no))
                    self.assertFalse(check(group,i,''))
        with self.assertRaises(ValueError):
            check('open',0,'one')

    def test_pairs_and_receipts(self):
        jobs = trial.jobs()
        self.assertEqual(len(jobs),96)
        self.assertEqual(len({(j['group'],j['i'],j['arm']) for j in jobs}),96)
        for group, notes in trial.NOTES.items():
            for i,note in enumerate(notes):
                pair = [j for j in jobs if j['group']==group and j['i']==i]
                self.assertEqual(len({j['seed'] for j in pair}),1)
                self.assertEqual(len({j['body']['listener'] for j in pair}),1)
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            plan = dict(code=trial.sha(Path(trial.__file__)), jobs=jobs, system=trial.SYSTEM,
                        model='Qwen4-35B-A3B-UD-IQ4_XS',settings=dict(temperature=.85,top_p=.93,
                        reasoning_effort='none',max_tokens=1024,cache_prompt=False))
            trial.save(folder/'plan.json',plan)
            with self.assertRaises(FileNotFoundError):
                load(folder)
            for n,j in enumerate(jobs):
                trial.save(folder/f'{n:03}.json',dict(job=j,finish='stop',text='</script>test'))
            review(folder,load(folder))
            key = json.loads((folder/'private-key.json').read_text())
            self.assertEqual(choices(key,dict.fromkeys(key,'a')),{'unstable':12})
            self.assertEqual(choices(key,dict.fromkeys(key,'neither')),{'neither':12})
            votes = {t:'a' if k['left']=='note' else 'b' for t,k in key.items()}
            self.assertEqual(choices(key,votes),{'note':12})
            with self.assertRaises(ValueError):
                choices(key,{})
            doc = (folder/'read.html').read_text()
            for forbidden in ['</script>test','explicitRequests','/*CASES*/','refrain returns']:
                self.assertNotIn(forbidden,doc)
            with self.assertRaises(FileExistsError):
                review(folder,load(folder))
            (folder/'000.json').write_text(json.dumps(dict(job=jobs[1])))
            with self.assertRaises(ValueError):
                load(folder)
