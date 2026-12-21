"""Regression cases for published charts, headers and signed in-cell week changes."""
import copy
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from PIL import Image

from locked_report import has_metric_values, render, signed_cell, validate_tables, verify
from comparison_chart import audience_layout, font
from weekly_layout import comparison_cell


class WeeklyReportTests(unittest.TestCase):
    def setUp(self):
        fixture = Path(__file__).resolve().parents[1] / 'assets' / 'locked-weekly-example.json'
        self.plan = json.loads(fixture.read_text(encoding='utf8'))

    def test_change_from_raw_numbers(self):
        self.assertEqual(comparison_cell('2.50%', 2.5, 3.14), '2.50%\n(-20.4%)')
        self.assertEqual(comparison_cell('101', 101, 100), '101\n(+1.0%)')
        self.assertEqual(comparison_cell('100', 100, 100), '100\n(+0.0%)')
        self.assertEqual(comparison_cell('100', 100, 0), '100')
        self.assertEqual(comparison_cell('100', 100, None), '100')
        self.assertEqual(comparison_cell('0', 0, 4), '0\n(-100.0%)')
        for bad in ['100\n3%', '100\n-3%', '100\n(3%)', '100 (+3%)', '100\n（+3%）']:
            self.assertFalse(signed_cell(bad, True))
        self.assertFalse(signed_cell('100\n(+3.0%)', False))

    def test_every_header_cell(self):
        for field, bad in [('fill', '#EEEEEE'), ('foreground', '#000000')]:
            tables = copy.deepcopy(self.plan['observed_tables'])
            wrong = dict(tables[0]['headers'][0])
            wrong[field] = bad
            tables[0]['headers'].append(wrong)
            with self.assertRaisesRegex(ValueError, 'header style'):
                validate_tables(tables)

    def test_audience_wrapping_uses_final_shared_width(self):
        names = ['Outdoor Activities', 'Health and fitness | Smart devices',
                 'Outdoor activities | ' * 7 + 'Fitness']
        width, wrapped = audience_layout(names)
        measure = font(26, True).getlength
        for name, lines in zip(names, wrapped):
            self.assertEqual(len(lines), 1 if measure(name) <= width else 2)
            self.assertTrue(all(measure(line) <= width for line in lines))
        self.assertEqual(len(wrapped[1]), 1)
        self.assertEqual(len(wrapped[-1]), 2)

    def test_displayed_metric_rows(self):
        self.assertFalse(has_metric_values([None, '', '  ', '—']))
        for zero in (0, 0.0, '0.00%', '$0.00'):
            self.assertTrue(has_metric_values([None, zero]))
        table = self.plan['observed_tables'][0]
        table['metric_rows'] = [[None, 0], ['', ' ']]
        with self.assertRaisesRegex(ValueError, 'row 3'):
            validate_tables([table])

    def test_first_week(self):
        for item in self.plan['figures'][1]['metrics']:
            item['prev'] = None
        for row in self.plan['figures'][2]['rows']:
            row['prev'] = [None, None, None]
        for item in self.plan['figures'][3]['categories']:
            item['prev'] = None
        with TemporaryDirectory() as output:
            render(self.plan, output)
            with Image.open(Path(output) / '02-weekly.png') as image:
                self.assertEqual(image.crop((0,155,100,245)).getextrema(), ((255,255),)*3)

    def test_actual_images_and_complete_inventory(self):
        with TemporaryDirectory() as output:
            render(self.plan, output)
            verify(self.plan, output)
            for field in ['observed_tables','observed_figures']:
                partial = dict(self.plan)
                partial[field] = []
                with self.assertRaises(ValueError):
                    verify(partial, output)
            path = Path(output) / '01-total.png'
            with Image.open(path) as image:
                self.assertEqual(image.size, (1600,550))
                image.putpixel((2,2), (0,0,0))
                image.save(path)
            with self.assertRaisesRegex(ValueError, 'Published figure'):
                verify(self.plan, output)


if __name__ == '__main__':
    unittest.main()
