"""Prepare local variable fonts with the glyphs actually used by the report."""
from pathlib import Path
import re, shutil
from fontTools.ttLib import TTFont
from fontTools import subset
from hashlib import sha256
p=Path(__file__).resolve().parent.parent
out=p/'assets'/'type'
out.mkdir(exist_ok=True,parents=True)
n=p/'node_modules'
fonts=[('inter','sans'),('inter-tight','tight'),('newsreader','editorial','italic'),('dm-sans','grotesk'),('geist','geist'),('ibm-plex-mono','mono','normal',500),('pinyon-script','script','normal',400)]
licenses=[('noto-sans-sc',n/'@fontsource-variable'/'noto-sans-sc'/'LICENSE')]
for row in fonts:
 name,file,*args=row
 style=args[0] if args else 'normal'
 weight=args[1] if len(args)>1 else 'wght'
 src=n/('@fontsource-variable' if weight=='wght' else '@fontsource')/name
 woff=src/'files'/f'{name}-latin-{weight}-{style}.woff2'
 shutil.copy(woff,out/f'{file}.woff2')
 licenses.append((name,src/'LICENSE'))
def sources():
 for f in sorted((p/'src').rglob('*')):
  if f.suffix in ('.js','.css','.tmpl'):yield f.read_text()
letters=set(map(ord,''.join(sources())+(p/'tools'/'research.mjs').read_text()))
letters={v for v in letters if 0x2e80<=v<=0x9fff or 0xF900<=v<=0xFAFF or 0xFF00<=v<0xFFEF}
flags=out/'sc.woff2'
key=sha256(('f2'+str(sorted(letters))).encode()).hexdigest()
cache=p/'node_modules'/'.cache'/'cjk'
cache.parent.mkdir(parents=True,exist_ok=True)
if flags.exists() and cache.exists() and cache.read_text()==key:quit()
fontdir=n/'@fontsource-variable'/'noto-sans-sc'/'files'
for family,stub in (('chinese-simplified','sc'),('extra','aux')):
 f=TTFont(fontdir/f'noto-sans-sc-{family}-wght-normal.woff2', recalcTimestamp=False)
 want=letters.intersection(f.getBestCmap().keys())
 if not want:continue
 letters.difference_update(want)
 opts=subset.Options()
 opts.layout_features=['ccmp','locl','kern']
 opts.hinting=False
 opts.drop_tables.extend(['vhea','vmtx','VORG','BASE','DSIG'])
 cutter=subset.Subsetter(options=opts);cutter.populate(unicodes=want)
 cutter.subset(f);f.flavor='woff2';f.save(out/(stub+'.woff2'))
 print('CJK coverage',len(want),stub)
if letters:print('Native fallback glyphs', ''.join(map(chr,sorted(letters))))
cache.write_text(key)
(out/'LICENSES.txt').write_text('\n\n'.join(f'{name}\n'+path.read_text() for name,path in licenses))
