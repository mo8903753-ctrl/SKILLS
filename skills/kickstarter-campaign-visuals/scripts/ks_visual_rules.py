"""Kickstarter product, photography and text acceptance checks. No image generation."""
import re
from collections import Counter
from pathlib import Path
from PIL import Image
from hashlib import sha256
SIZES=dict(number=144,title=96,sub=72,icon=48,bubble=48,label=48,parameter=48,status=48,action=48,ui=48,minor_ui=36)
CHECKS=('reference','lighting','identity','product','physics','function','copy','protected')
def require(x,message):
    if not x:raise ValueError(message)
def digest(p):
    h=sha256()
    with open(p,'rb') as f:
        for block in iter(lambda:f.read(1048576),b''):h.update(block)
    return h.hexdigest()
def visual(p):
    with Image.open(p) as im:
        ext={'PNG':'png','JPEG':'jpg','WEBP':'webp','AVIF':'avif','GIF':'gif','TIFF':'tiff','BMP':'bmp'}.get(im.format)
        require(ext and im.width*im.height<=100000000,'无效格式或尺寸')
        im.load()
        return dict(sha=digest(p),width=im.width,height=im.height,ext=ext,frames=getattr(im,'n_frames',1))
def clean(x):
    if isinstance(x,dict):
        return {k:clean(v) for k,v in x.items() if not re.search('prompt|提示词|指令全文',k,re.I)}
    if isinstance(x,list):return [clean(v) for v in x]
    return x
def words(rows):
    require(isinstance(rows,list),'需提供图内文字清单')
    for i in rows:
        require(isinstance(i,dict) and i.get('role') in SIZES and all(isinstance(i.get(k),str) and i[k].strip() for k in ('anchor','text')),'短字须有 role、图内位置和准确内容')
    return Counter((r['role'],r['anchor'],r['text']) for r in rows)
def validate(b):
    require(b.get('fit') in ('same','analogous'),'仅风格相近的图不可作主参考')
    for k in ('action','result','reference','why','framing','light','angle','locks'):
        require(isinstance(b.get(k),str) and b[k].strip() not in ('','待核','待补','同上','是','-'), '缺少具体观察 '+k)
    require(b['action']!=b['result'],'分开写动作与可见结果')
    require(b.get('shot') in ['macro','product','worn','wide','graphic'],'需按景别核验')
    require(type(b.get('visible_faces')) is int and b['visible_faces']>=0,'需标出可辨角色数')
    require(words(b.get('words')) or str(b.get('no_text','')).strip(),'无字需说明画面如何自明')
def inspect(b,qa,width):
    validate(b)
    require(qa.get('reviewed') is True and qa.get('note','').strip(),'需要实际看图结论')
    require(all(qa.get('checks',{}).get(k) is True for k in CHECKS),'未通过的验收项 '+','.join(k for k in CHECKS if not qa.get('checks',{}).get(k)))
    require(words(b['words'])==words(qa.get('readback')),'功能文字、数字、位置或单位不符')
    for row in qa['readback']:
        require(row.get('basis') in ('estimate','measured'),'需要说明字号依据')
        require(float(row['px'])*1360>=width*SIZES[row['role']],'字号不足 '+row['anchor'])
    require(qa.get('parts_unchanged') is True,'部件增删或相对位置错误')
    if b['shot'] in ('macro','product'):require(qa.get('detail_checked') is True,'需核对接口、孔位、标识、螺丝与材质')
