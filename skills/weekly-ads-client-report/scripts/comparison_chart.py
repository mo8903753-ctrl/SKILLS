"""Render a single objective in the approved two-week, three-column format."""
from decimal import Decimal, ROUND_HALF_UP
from functools import lru_cache
from math import ceil
from pathlib import Path
import os
from PIL import Image, ImageDraw, ImageFont

PALETTE = {
    'blue': ('#0d3acd', '#aabdf6'),
    'green': ('#1fa85b', '#a8dfbe'),
    'yellow': ('#f0c417', '#f9e99a'),
    'orange': ('#e77b16', '#f6cc9e'),
}
RESULTS = {'Leads', '平台 Leads', '实收 Leads', '订金', '订金数', 'KS 订阅', 'KS 订阅数', '订单数', '转化金额'}
COSTS = {'CPL', 'CPA', 'ROI'}
INK, MUTED = '#182337', '#58667a'

def integer(value, prefix=''):
    if value is None:
        return '—'
    rounded = Decimal(str(value)).quantize(Decimal('1'), rounding=ROUND_HALF_UP)
    return prefix + format(rounded, ',.0f')

def efficiency_label(value, metric, currency='$'):
    if metric not in COSTS:
        raise ValueError('Expected CPL, CPA or ROI.')
    if value is None:
        return '—'
    rounded = Decimal(str(value)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    return ('' if metric == 'ROI' else currency) + format(rounded, ',.2f')

@lru_cache(None)
def font(size, bold=False):
    files = [os.getenv('WEEKLY_FONT_BOLD' if bold else 'WEEKLY_FONT'),
             'C:/Windows/Fonts/msyhbd.ttc' if bold else 'C:/Windows/Fonts/msyh.ttc',
             '/System/Library/Fonts/PingFang.ttc',
             '/System/Library/Fonts/STHeiti Medium.ttc' if bold else '/System/Library/Fonts/STHeiti Light.ttc',
             '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']
    for path in files:
        if path and Path(path).is_file():
            return ImageFont.truetype(path, size)
    raise ValueError('Set WEEKLY_FONT and WEEKLY_FONT_BOLD to CJK fonts.')

def audience_lines(name, width=228):
    measure = font(26, True).getlength
    if measure(name) <= width:
        return [name]
    choices = []
    for i in range(1, len(name)):
        left, right = name[:i].rstrip(), name[i:].lstrip()
        if not left or not right:
            continue
        widest = max(measure(left), measure(right))
        natural = name[i-1] in ' ｜|／/、' or name[i] in ' ｜|／/、'
        # Expand the gutter only if two lines cannot fit at the normal font size.
        choices.append((max(0, widest-width), not natural, widest, left, right))
    return list(min(choices)[3:]) if choices else [name]

def audience_layout(names):
    measure = font(26, True).getlength
    # Reserve room for common names while keeping three readable metric columns.
    width = max(228, min(520, ceil(max(map(measure, names)))))
    for name in names:
        width_needed = max(measure(line) for line in audience_lines(name, width))
        width = max(width, ceil(width_needed))
    # All rows use the final shared width, including those measured before it grew.
    return width, [audience_lines(name, width) for name in names]

def comparison(path, result, efficiency, rows, currency='$', per_metric=False, wrap_names=False):
    """Rows have name, color, now and prev. Each period holds spend, result, efficiency."""
    if result not in RESULTS or efficiency not in COSTS or not rows:
        raise ValueError('A comparison requires one supported result and its efficiency.')
    for row in rows:
        label = row['name'].lower().strip()
        if any(k in label for k in ('总计','合计','汇总','总结','小计','全部平台','总和','整体','全平台','total','subtotal','overall','summary')):
            raise ValueError('Aggregate series are excluded from comparison charts.')
        if row.get('color') not in PALETTE or any(len(row[p]) != 3 for p in ('now','prev')):
            raise ValueError('Each series needs a palette color and three values per period.')
    limits = [max([float(row[p][j]) for row in rows for p in ('now','prev') if row[p][j] is not None]+[0]) for j in range(3)]
    width, wrapped = audience_layout([row['name'] for row in rows]) if wrap_names else (228, [])
    gutter = width - 228
    column = max(245, 433-gutter//3)
    starts = [330+gutter+j*column for j in range(3)]
    canvas_width = starts[-1]+column+11
    image = Image.new('RGB',(canvas_width,95+92*len(rows)),'white')
    draw = ImageDraw.Draw(image)
    def label(x,y,s,size=26,bold=False,color=INK,anchor='lm'):
        draw.text((x,y),s,font=font(size,bold),fill=color,anchor=anchor)
    for x,heading in zip(starts,('花费',result,efficiency)):
        label(x,39,heading,32,True)
    for i,row in enumerate(rows):
        y=85+i*92
        draw.line((14,y-5,canvas_width-15,y-5),fill='#e1e5ec',width=2)
        name=row['name']
        if wrap_names:
            lines = wrapped[i]
            centers = (38,) if len(lines) == 1 else (20, 56)
            for line, center in zip(lines, centers):
                label(15, y+center, line, 26, True)
        else:
            size=26
            while size>13 and draw.textlength(name,font=font(size,True))>228:
                size-=1
            if draw.textlength(name,font=font(size,True))>228:
                raise ValueError('Provide a shorter identifiable display name for this row.')
            label(15,y+38,name,size,True)
        for n,(period,legend) in enumerate((('now','本周'),('prev','上周'))):
            if all(value is None for value in row[period]):
                continue
            center=y+20+36*n
            label(249+gutter,center,legend,20,color=MUTED)
            for j,v in enumerate(row[period]):
                x=starts[j]
                tone=('blue','green','orange')[j] if per_metric else row['color']
                if v is not None and v>0 and limits[j]:
                    length=max(2,round((column-172)*float(v)/limits[j]))
                    draw.rounded_rectangle((x,center-7,x+length,center+7),radius=5,fill=PALETTE[tone][n])
                if j == 2:
                    display = efficiency_label(v, efficiency, currency)
                else:
                    display = integer(v, currency if j == 0 or result == '转化金额' else '')
                label(x+column-39,center,display,27,n==0,INK if n==0 else MUTED,'rm')
    image.save(path)
