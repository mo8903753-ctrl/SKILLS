"""Synthetic regression cases; never customer data."""
import unittest
from decimal import Decimal
from report_math import cells, metric, rank_creatives, change


def row(identity='a', audience='甲', **overrides):
    return {'id': identity, 'name': '示例素材', 'audience': audience, 'spend': 40,
            'impressions': 1000, 'clicks': 100, 'atc': 20, 'purchase': 4, **overrides}


class WeeklyTests(unittest.TestCase):
    def test_relative_rate_not_percentage_points(self):
        self.assertEqual(cells(row(clicks=200), row())['ctr']['wow'], '+100.0%')

    def test_small_samples_not_growth_claim(self):
        self.assertEqual(cells(row(atc=2), row(atc=1))['atc_rate']['wow'], '样本少')

    def test_missing_does_not_become_zero(self):
        self.assertEqual(cells(row(atc=None), row())['atc_cost']['value'], '—')
        self.assertEqual(cells(row(atc=None), row())['atc']['wow'], '不可比')

    def test_zero_denominator(self):
        self.assertIsNone(metric(row(clicks=0), 'cpc'))
        self.assertEqual(change(Decimal(2), Decimal(0)), '上周为0')

    def test_normal_boundary(self):
        self.assertTrue(cells(row(spend=44), row())['cpc']['normal_fluctuation'])
        self.assertFalse(cells(row(spend=45), row())['cpc']['normal_fluctuation'])

    def test_ranks_separate_interest_and_intent(self):
        ranks = rank_creatives([row('a', clicks=200, atc=1), row('b', clicks=50, atc=20)])
        self.assertEqual(next(r['id'] for r in ranks if r['ranking']=='点击率'), 'a')
        self.assertEqual(next(r['id'] for r in ranks if r['ranking']=='加购率'), 'b')

    def test_zero_spend_excluded_and_zero_atc_not_winner(self):
        ranks = rank_creatives([row('a', spend=0), row('b', atc=0)])
        self.assertEqual([(r['id'],r['ranking']) for r in ranks], [('b','点击率')])

    def test_audiences_independent_and_top_five(self):
        ranks = rank_creatives([row(str(i), clicks=100+i) for i in range(8)] + [row('a','乙')])
        self.assertEqual(len([r for r in ranks if r['audience']=='甲' and r['ranking']=='点击率']), 5)
        self.assertEqual([r['rank'] for r in ranks if r['audience']=='乙'], [1,1])

    def test_duplicate_identity_rejected(self):
        with self.assertRaises(ValueError):
            rank_creatives([row(), row()])

    def test_same_name_different_ids_not_merged(self):
        self.assertEqual(len(rank_creatives([row('a'),row('b')])),4)

    def test_invalid_values_rejected(self):
        for value in [-1, 'NaN', 'Infinity']:
            with self.assertRaises(ValueError):
                metric(row(spend=value),'cpc')


if __name__ == '__main__':
    unittest.main()
