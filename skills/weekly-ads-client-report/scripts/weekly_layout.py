"""Fixed prelaunch layout. Data are supplied by the caller; canvases and roles are fixed."""
from decimal import Decimal, ROUND_HALF_UP

from PIL import Image, ImageDraw
from comparison_chart import INK, MUTED, PALETTE, font

HEADER_BLUE = '#0D3ACD'
HEADER_WHITE = '#FFFFFF'
GRID = '#E1E5EC'

def comparison_cell(display, current, previous, places=1):
    """display is the formatted current value. Never infer prior from a rounded change."""
    if current is None or previous is None or Decimal(str(previous)) == 0:
        return display
    diff = (Decimal(str(current)) / Decimal(str(previous)) - 1) * 100
    rounded = diff.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP)
    return f'{display}\n({(rounded if rounded else abs(rounded)):+.{places}f}%)'

def centered(draw, x, y, s, size, color, bold=False):
    draw.text((round(x),y),s,font=font(size,bold),fill=color,anchor='mm')

def total_progress(path, cards):
    """cards: normalized ratio, label, amount, amount_label, cost, color (palette key).
    A postlaunch KPI can use value in place of ratio; no target counters are needed.
    """
    if not cards:
        raise ValueError('At least one active metric is required.')
    im=Image.new('RGB',(1600,550),'white')
    draw=ImageDraw.Draw(im)
    col=1472/len(cards)
    for i,card in enumerate(cards):
        left=64+i*col
        mid=left+col/2
        if i:
            draw.line((round(left),44,round(left),500), fill='#E4E4E4',width=2)
        fixed_colors = {'budget': 'green', 'leads': 'blue', 'deposit': 'yellow', 'subscription': 'orange'}
        color = PALETTE[fixed_colors.get(card.get('role'), card['color'])][0]
        ratio=card.get('ratio')
        big=card.get('value') if ratio is None else f'{ratio:.0%}'
        if big is None:
            raise ValueError('Progress requires a ratio or a display value.')
        size=min(109,round(col/3))
        while font(size,True).getlength(big)>col-24 and size>34:
            size-=1
        centered(draw,mid,96,big,size,color,True)
        centered(draw,mid,212,card['label'],34,'#202124',True)
        if ratio is not None:
            x=round(left+40);end=round(left+col-40)
            draw.rectangle((x,254,end-1,274),fill='#EEEEEE')
            fill=round((end-x)*max(0,min(ratio,1)))
            if fill:draw.rectangle((x,254,x+fill-1,274),fill=color)
        for key,y,size,color_key,bold in [('amount',334,35 if card.get('role')=='budget' or card['label']=='预算使用' else 40,'#202124',True),('amount_label',387,26,'#5F6368',False),('cost',464,35,color,True)]:
            if card.get(key):
                s=card[key]
                while font(size,bold).getlength(s)>col-22 and size>20:size-=1
                centered(draw,mid,y,s,size,color_key,bold)
    im.save(path)

def weekly_progress(path, metrics):
    """Each column has label, now, prev (optional), color. No date or period column."""
    if not metrics:raise ValueError('At least one active metric is required.')
    im=Image.new('RGB',(1640,257),'white');draw=ImageDraw.Draw(im)
    def label(x,y,s,size,bold=False,color=INK):
        draw.text((round(x),y),s,font=font(size,bold),fill=color,anchor='lm')
    label(15,110,'本周',26,True)
    if any(m.get('prev') is not None for m in metrics):label(15,190,'上周',26,color=MUTED)
    step=1500/len(metrics)
    for i,m in enumerate(metrics):
        x=170+i*step
        if i:draw.line((round(x-40),20,round(x-40),235),fill=GRID,width=2)
        label(x,41,m['label'],29,True)
        label(x,111,m['now'],54,True,PALETTE[('blue', 'green', 'orange', 'yellow')[i % 4]][0])
        if m.get('prev') is not None:label(x,192,m['prev'],40,color=MUTED)
    im.save(path)

def lead_components(path, categories):
    """Exactly two categories, each with label, now, prev (optional), color."""
    if len(categories)!=2:raise ValueError('Expected email and LINE.')
    values=[c.get(p) for c in categories for p in ('now','prev')]
    limit=max([v for v in values if v is not None]+[0])
    im=Image.new('RGB',(810,216),'white');draw=ImageDraw.Draw(im)
    for i,c in enumerate(categories):
        x=10+400*i
        draw.text((x,27),c['label'],font=font(28,True),fill=INK,anchor='lm')
        for n,p in enumerate(('now','prev')):
            v=c.get(p)
            if v is None:continue
            y=90+n*73
            draw.text((x,y),('本周','上周')[n],font=font(20),fill=MUTED,anchor='lm')
            if v>0:draw.rounded_rectangle((x+60,y-7,x+60+round(240*v/limit),y+7),radius=5,fill=PALETTE[('blue','green')[i]][n])
            draw.text((x+370,y),f'{v:,}',font=font(24,n==0),fill=INK if not n else MUTED,anchor='rm')
    im.save(path)
