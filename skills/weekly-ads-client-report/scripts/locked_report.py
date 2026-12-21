"""Render and verify the general weekly report. Run from the skill's scripts directory.

python locked_report.py render layout.json output/
python locked_report.py verify layout.json downloaded/
The verification directory contains actual downloaded report PNGs, not local previews.
"""
import argparse
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory

from PIL import Image, ImageChops

from comparison_chart import comparison, PALETTE
from weekly_layout import total_progress, weekly_progress, lead_components, HEADER_BLUE, HEADER_WHITE

def signed_cell(value, prior_applicable):
    lines=str(value).splitlines()
    if prior_applicable:
        return len(lines)==2 and bool(lines[0]) and bool(re.fullmatch(r'\([+-]\d+(?:\.\d+)?%\)',lines[1]))
    return len(lines) <= 1 and not re.fullmatch(r'\([+-]\d+(?:\.\d+)?%\)', str(value))

def has_metric_values(values):
    """Use the displayed metric cells only. Real zeros are reportable values."""
    return any(v is not None and str(v).strip() not in ('', '—', '–', '-')
               for v in values)

def validate_tables(tables):
    """Readback adapter supplies rendered cells plus observed whole-cell fill/text colours."""
    for table in tables:
        if not table['headers']:
            raise ValueError('Empty table header')
        for index, values in enumerate(table.get('metric_rows', []), start=2):
            if not has_metric_values(values):
                raise ValueError(f"Empty metric row in {table['name']}, row {index}")
        for h in table['headers']:
            if not h['text'] or h['fill'].upper()!=HEADER_BLUE or h['foreground'].upper()!=HEADER_WHITE:
                raise ValueError(f"Wrong header style in {table['name']}: {h['text']}")
        for cell in table['weekly_cells']:
            if not signed_cell(cell['display'],cell['comparable']):
                raise ValueError(f"Wrong comparison format in {table['name']}: {cell['display']!r}")

def render(manifest, target):
    figures=manifest['figures']
    if [f['kind'] for f in figures[:2]]!=['total','weekly']:
        raise ValueError('The first two figures must be total and weekly progress.')
    dest=Path(target);dest.mkdir(parents=True,exist_ok=True);seen=set()
    for fig in figures:
        name=fig['file']
        if not re.fullmatch(r'[\w.-]+\.png',name) or name in seen:
            raise ValueError('Each figure needs a unique local PNG filename.')
        seen.add(name);path=dest/name;kind=fig['kind']
        if kind=='total':total_progress(path,fig['cards'])
        elif kind=='weekly':weekly_progress(path,fig['metrics'])
        elif kind=='components':lead_components(path,fig['categories'])
        elif kind=='comparison':
            group=fig['group'];rows=[dict(row) for row in fig['rows']]
            if group not in ('media','placement','audience','age','gender','objective'):
                raise ValueError(f'Unknown chart grouping: {group}')
            for i,row in enumerate(rows):
                if group in ('media','objective') and row['name'] in ('Meta','Google'):
                    row['color']={'Meta':'blue','Google':'green'}[row['name']]
                else:
                    row['color'] = list(PALETTE)[i % len(PALETTE)]
            comparison(path,fig['result'],fig['efficiency'],rows,currency=fig.get('currency','$'),
                       per_metric=group in ('audience','age','gender'),wrap_names=group=='audience')
        else:raise ValueError(f'Unknown figure kind: {kind}')

def verify(manifest, observed):
    expected_figures = [figure['file'] for figure in manifest['figures']]
    if manifest.get('observed_figures') != expected_figures:
        raise ValueError('Read back every figure in document order.')
    expected_tables = manifest.get('expected_tables', [])
    observed_tables = [table['name'] for table in manifest.get('observed_tables', [])]
    if not expected_tables or len(set(expected_tables)) != len(expected_tables) or observed_tables != expected_tables:
        raise ValueError('Read back every planned table in document order.')
    with TemporaryDirectory() as tmp:
        render(manifest,tmp)
        for fig in manifest['figures']:
            name=fig['file']
            with Image.open(Path(tmp)/name) as exp, Image.open(Path(observed)/name) as actual:
                if exp.size!=actual.size or ImageChops.difference(exp.convert('RGB'),actual.convert('RGB')).getbbox():
                    raise ValueError(f'Published figure does not match the template: {name}')
    if not manifest.get('observed_tables'):raise ValueError('Provide readback from each table, including creative tables.')
    validate_tables(manifest['observed_tables'])

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('command',choices=['render','verify'])
    p.add_argument('manifest',type=Path);p.add_argument('directory',type=Path);args=p.parse_args()
    data=json.loads(args.manifest.read_text('utf8'))
    (render if args.command=='render' else verify)(data,args.directory)
