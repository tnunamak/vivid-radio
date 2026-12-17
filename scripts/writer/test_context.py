from unittest import TestCase
from context_report import compare, paired_interval, reuse
from context_trial import mask


class Context(TestCase):
    def test_both_assignments_lose_both_sets_of_clues(self):
        union = {'storm','girl','the','secret','returns'}
        self.assertEqual(mask('The storm returns, softly.',union),'the softly')
        self.assertEqual(mask('A girl hides the secret.',union),'a hides the')

    def test_bootstrap_preserves_swaps(self):
        self.assertEqual(paired_interval([2,-2,4,-4]), (0,0,0))
        with self.assertRaises(ValueError):
            paired_interval([1,2,3])

    def test_no_win_from_raw_clues_seed_noise_or_short_regression(self):
        def arm(margin):
            return [dict(raw=margin,masked=margin,blank=2,short=2) for _ in range(24)]
        data = dict(base=arm(0),D3407=arm(0),D7229=arm(0),C3407=arm(.2),C7229=arm(.2))
        def passes():
            return all(r['passed'] for r in compare(data) if r['metric']!='raw')
        self.assertTrue(passes())
        for item in data['C7229']:
            item['masked']=.01
        self.assertFalse(passes())
        data['C7229']=arm(.2)
        data['C7229'][0]['short']+=.01
        self.assertFalse(passes())
        for name in ('C3407','C7229'):
            data[name]=arm(0)
            for item in data[name]:
                item['raw']=1
        self.assertFalse(passes())

    def test_reuse_ignores_same_note_chants_and_late_matches(self):
        a = 'three green glass doors'.split()
        self.assertEqual(reuse({0:a,1:a,2:a*2},4),(2,2))
        self.assertEqual(reuse({0:a,2:['late']*64+a},4),(0,1))
        self.assertEqual(reuse({0:['oh']*8,2:['oh']*9},4),(0,1))

    def test_missing_or_swapped_receipt_cannot_be_scored(self):
        from context_report import values, FIELDS, sha
        from pathlib import Path
        import json
        from tempfile import TemporaryDirectory
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            cases = [dict(index=i,rows=[dict(labels=[-100,i])]*6) for i in range(24)]
            source = folder/'cases.json'
            source.write_text(json.dumps(dict(cases=cases)))
            with self.assertRaises(FileNotFoundError):
                values(folder)
            row = dict(source=sha(source),index=1,arm='base',loss=dict.fromkeys(FIELDS,1))
            (folder/'base-00.json').write_text(json.dumps(row))
            with self.assertRaisesRegex(ValueError,'Unmatched receipt'):
                values(folder)
            cases[0]['rows'][1]=dict(labels=[-100,2])
            source.write_text(json.dumps(dict(cases=cases)))
            with self.assertRaisesRegex(ValueError,'Different lyrics'):
                values(folder)
