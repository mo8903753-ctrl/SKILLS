"""Offline weekly report calculations. No credentials, network or platform writes."""
import json
import sys
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

BASE = ('spend', 'impressions', 'clicks', 'atc', 'purchase')
RATIOS = {'ctr': ('clicks', 'impressions'), 'cpc': ('spend', 'clicks'),
          'atc_rate': ('atc', 'clicks'), 'atc_cost': ('spend', 'atc'),
          'cvr': ('purchase', 'clicks'), 'purchase_cost': ('spend', 'purchase')}
RATES = {'ctr', 'atc_rate', 'cvr'}
COSTS = {'spend', 'cpc', 'atc_cost', 'purchase_cost'}


def number(value):
    if value is None:
        return None
    result = Decimal(str(value))
    if not result.is_finite() or result < 0:
        raise ValueError('Metrics must be finite and nonnegative; missing is null')
    return result


def metric(row, key):
    if key in BASE:
        return number(row.get(key))
    top, bottom = RATIOS[key]
    a, b = number(row.get(top)), number(row.get(bottom))
    return None if a is None or b is None or b == 0 else a / b


def change(current, previous):
    if current is None or previous is None:
        return '不可比'
    if previous == 0:
        return '持平' if current == 0 else '上周为0'
    delta = (current / previous - 1) * 100
    q = delta.quantize(Decimal('.1'), rounding=ROUND_HALF_UP)
    return '0.0%' if q == 0 else f'{q:+.1f}%'


def low_sample(current, previous, key):
    event = 'atc' if key in ('atc', 'atc_rate', 'atc_cost') else 'purchase' if key in ('purchase', 'cvr', 'purchase_cost') else None
    if event is None:
        return False
    values = [number(r.get(event)) for r in (current, previous)]
    return all(v is not None for v in values) and min(values) < (10 if event == 'atc' else 3)


def display(value, key):
    if value is None:
        return '—'
    if key in RATES:
        return f'{(value * 100).quantize(Decimal(".01"), rounding=ROUND_HALF_UP):.2f}%'
    if key in BASE and key != 'spend' and value == value.to_integral_value():
        return f'{value:,.0f}'
    return f'{value.quantize(Decimal(".01"), rounding=ROUND_HALF_UP):,.2f}'


def cells(current, previous):
    result = {}
    for key in (*BASE, *RATIOS):
        n, o = metric(current, key), metric(previous, key)
        delta = change(n, o)
        if n is not None and o is not None and low_sample(current, previous, key):
            delta = '样本少'
        result[key] = {'value': display(n, key), 'wow': delta,
                       'cell': f'{display(n, key)}\n({delta})',
                       'normal_fluctuation': n is not None and o is not None and o > 0 and abs(n/o-1) <= Decimal('.10')}
    return result


def rank_creatives(rows):
    seen = set()
    for row in rows:
        key = (row['audience'], row['id'])
        if key in seen:
            raise ValueError('Duplicate audience/creative identity; aggregate verified source rows first')
        seen.add(key)
        for field in BASE:
            number(row.get(field))
    result = []
    for audience in sorted({r['audience'] for r in rows}):
        for key, label in [('ctr', '点击率'), ('atc_rate', '加购率')]:
            candidates = [r for r in rows if r['audience'] == audience and
                          number(r.get('spend')) is not None and number(r['spend']) > 0 and
                          metric(r, key) is not None and
                          (key != 'atc_rate' or number(r.get('atc')) > 0)]
            candidates.sort(key=lambda r: (-metric(r, key), -number(r['clicks']), -number(r['spend']), str(r['id'])))
            for index, row in enumerate(candidates[:5], 1):
                count = number(row.get('atc'))
                result.append({**row, 'rank': index, 'ranking': label,
                               'ctr': float(metric(row, 'ctr')) if metric(row, 'ctr') is not None else None,
                               'atc_rate': float(metric(row, 'atc_rate')) if metric(row, 'atc_rate') is not None else None,
                               'sample': '待核实' if count is None else '暂无加购' if count == 0 else '样本少' if count < 10 else ''})
    return result


def main():
    if len(sys.argv) != 3:
        raise SystemExit('Usage: report_math.py input.json output.json')
    source = Path(sys.argv[1]).resolve()
    destination = Path(sys.argv[2]).resolve()
    if source == destination:
        raise ValueError('Never overwrite input source')
    data = json.loads(source.read_text(encoding='utf-8-sig'))
    output = {'groups': [cells(g['current'], g['previous']) for g in data.get('groups', [])],
              'ranked_rows': rank_creatives(data.get('creatives', []))}
    destination.write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
