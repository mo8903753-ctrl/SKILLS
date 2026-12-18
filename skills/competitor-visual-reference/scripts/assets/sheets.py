"""Generate 42-cell contact sheets from the current manifest, plus exact filename index."""
import json,os
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
t=Path(os.getenv('KS_THUMBS','work/thumbs')).resolve()
o=Path(os.getenv('KS_SHEETS','work/sheets')).resolve()
if o.is_relative_to(Path(os.getenv('KS_RAW','raw')).resolve()):
    raise SystemExit('Keep contact sheets outside raw')
o.mkdir(parents=True,exist_ok=True)
rows=json.loads((t/'meta.json').read_text())
items=[(r['path'],f) for r in rows if r['status']=='ok' for f in r['frames']]
for name in ('/System/Library/Fonts/PingFang.ttc','DejaVuSans.ttf'):
    try:
        font=ImageFont.truetype(name,14)
        break
    except OSError:
        font=ImageFont.load_default()
index={}
for i in range(0,len(items),42):
    group=items[i:i+42]
    sheet=Image.new('RGB',(7*288,((len(group)+6)//7)*220),'#181818')
    draw=ImageDraw.Draw(sheet)
    file=f'contact-{i//42+1:04}.jpg'
    index[file]=[]
    for j,(path,f) in enumerate(group):
        x,y=j%7*288,j//7*220
        with Image.open(t/f['file']) as im:
            im.thumbnail((284,192))
            sheet.paste(im,(x+(288-im.width)//2,y+(194-im.height)//2))
        stamp=f" {f['time']:g}s" if 'time' in f else ''
        label=Path(path).name
        while label and draw.textlength(f'{i+j+1} {label}{stamp}',font=font)>280:
            label=label[1:]
        draw.text((x+3,y+196),f'{i+j+1} {label}{stamp}',font=font,fill='white')
        index[file].append(dict(id=i+j+1,path=path,**f))
    sheet.save(o/file,quality=90)
(o/'index.json').write_text(json.dumps(index,ensure_ascii=False,indent=2))
print(len(items),'frames',len(index),'sheets. Review only files listed in index.json.')
