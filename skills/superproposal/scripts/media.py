#!/usr/bin/env python3
"""Read-only technical audit. Product identity and licensing need visual/source review."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import shutil
import struct
import subprocess
import sys

IMAGES = {'.png', '.jpg', '.jpeg', '.webp', '.avif'}
VIDEOS = {'.mp4', '.webm'}
GROUPS = {'offer', 'feature', 'scene', 'detail', 'film'}


def need(ok, reason):
    if not ok:
        raise ValueError(reason)


def local(site, value):
    need(isinstance(value, str) and value.startswith('assets/') and
         not re.search(r"""[\\%?#:"'<>\x00-\x1f]""", value) and
         all(part and not part.startswith('.') for part in value.split('/')), '素材路径不安全')
    p = site / value
    need(p.resolve() == p and p.is_file() and p.stat().st_size > 0, '素材缺失、为空或使用链接')
    return p


def digest(p):
    h = hashlib.sha256()
    with p.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.digest()


def photo(p):
    from PIL import Image, ImageOps
    with Image.open(p) as im:
        need(im.format in ('WEBP','PNG','JPEG','AVIF') and not getattr(im, 'is_animated', False),
             '需要静态位图')
        im.load()
        im = ImageOps.exif_transpose(im).convert('RGBA')
        need(im.getbbox() is not None and any(a != b for a,b in im.getextrema()), '空白或纯色图')
        return hashlib.sha256(struct.pack('<II', *im.size) + im.tobytes()).digest()


def video(p):
    exe = shutil.which('ffmpeg')
    if not exe:
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
    fmt = 'mov' if p.suffix.lower() == '.mp4' else 'matroska'
    cmd = [exe, '-nostdin', '-hide_banner', '-v', 'error', '-xerror', '-protocol_whitelist',
           'file', '-f', fmt, '-i', str(p), '-map', '0:V:0', '-map', '0:a?', '-progress',
           'pipe:1', '-nostats', '-f', 'null', '-']
    r = subprocess.run(cmd, capture_output=True, timeout=600)
    frames = re.findall(rb'(?m)^frame=\s*(\d+)', r.stdout)
    need(r.returncode == 0 and frames and int(frames[-1]) >= 2 and b'progress=end' in r.stdout,
         '视频解码失败或无有效视频轨')
    return int(frames[-1])


def model(p):
    """Check a self-contained, uncompressed glTF 2 binary and actual position data."""
    blob = p.read_bytes()
    need(struct.unpack_from('<4sII', blob) == (b'glTF', 2, len(blob)), 'GLB 文件头或长度不符')
    size, kind = struct.unpack_from('<I4s', blob, 12)
    need(kind == b'JSON' and size % 4 == 0, 'GLB 缺少 JSON 段')
    doc = json.loads(blob[20:20+size])
    n, kind = struct.unpack_from('<I4s', blob, 20+size)
    binary = memoryview(blob)[28+size:]
    need(kind == b'BIN\0' and len(binary) == n and n % 4 == 0 and doc['asset']['version']=='2.0',
         'GLB 二进制段无效')
    need(len(doc['buffers'])==1 and 0 <= n-doc['buffers'][0]['byteLength'] <= 3 and
         all('uri' not in x for x in doc['buffers']+doc.get('images',[])), 'GLB 必须内嵌数据和纹理')
    views = doc['bufferViews']
    for v in views:
        off = v.get('byteOffset',0)
        need(v['buffer']==0 and off>=0 and v['byteLength']>0 and
             off+v['byteLength']<=doc['buffers'][0]['byteLength'], 'GLB 缓冲区越界')

    def values(index, kind):
        need(0<=index<len(doc['accessors']), 'GLB 属性索引越界')
        a = doc['accessors'][index]
        need(a['type']==kind and 0<=a['bufferView']<len(views), 'GLB 属性类型错误')
        v = views[a['bufferView']]
        code = ({5126:'<fff'} if kind=='VEC3' else {5121:'<B',5123:'<H',5125:'<I'}).get(a['componentType'])
        need(code and 'sparse' not in a, '请导出普通未压缩 GLB')
        fmt = struct.Struct(code)
        step, start, count = v.get('byteStride',fmt.size),a.get('byteOffset',0),a['count']
        need(count>=3 and step>=fmt.size and start>=0 and
             start+(count-1)*step+fmt.size<=v['byteLength'], 'GLB 顶点或索引数据越界')
        return count, (fmt.unpack_from(binary,v.get('byteOffset',0)+start+i*step) for i in range(count))

    active = list(doc['scenes'][doc.get('scene',0)]['nodes'])
    seen, meshes = set(), set()
    while active:
        i = active.pop()
        need(0<=i<len(doc['nodes']) and i not in seen, 'GLB 场景节点无效')
        seen.add(i)
        node = doc['nodes'][i]
        active.extend(node.get('children',[]))
        if 'mesh' in node:
            meshes.add(node['mesh'])
    total, volume = 0, False
    for i in meshes:
        need(0<=i<len(doc['meshes']), 'GLB 网格越界')
        for prim in doc['meshes'][i]['primitives']:
            if prim.get('mode',4)!=4:
                continue
            nv, coords = values(prim['attributes']['POSITION'], 'VEC3')
            lo, hi = [math.inf]*3, [-math.inf]*3
            for pt in coords:
                for axis, val in enumerate(pt):
                    need(math.isfinite(val), 'GLB 顶点数值无效')
                    lo[axis] = min(lo[axis],val)
                    hi[axis] = max(hi[axis],val)
            volume |= all(a<b for a,b in zip(lo,hi))
            count = nv
            if 'indices' in prim:
                count, indices = values(prim['indices'],'SCALAR')
                need(all(j<nv for j, in indices), 'GLB 三角面索引越界')
            need(count%3==0, 'GLB 三角面不完整')
            total += count//3
    need(total>12 and volume, '缺少立体网格或疑似占位几何体')
    return total


def strings(obj):
    if isinstance(obj, dict):
        for v in obj.values():
            yield from strings(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from strings(v)
    elif isinstance(obj, str):
        yield obj


def verify(site):
    site = Path(site).resolve(strict=True)
    f = site / 'src/data.js'
    need(f.resolve()==f and f.is_file(), '缺少本地 src/data.js')
    prefix = 'export const data='
    raw = f.read_text(encoding='utf-8').strip()
    need(raw.startswith(prefix), 'data.js 必须为纯 JSON 导出')
    data = json.loads(raw[len(prefix):])
    wall = data['wall']
    need(isinstance(wall,list) and len(wall)==48, '素材墙需要 48 个位置')
    used, ids, pics, films = set(), set(), set(), set()
    frames = 0
    for i, a in enumerate(wall,1):
        try:
            for key in ('id','title','source','note','position','color','group'):
                need(isinstance(a[key],str) and a[key].strip(), '缺少素材字段 '+key)
            need(a['id'] not in ids and a['group'] in GROUPS, '重复 ID 或未知分组')
            ids.add(a['id'])
            need(re.fullmatch(r'#[a-fA-F0-9]{3,4}|#[a-fA-F0-9]{6}(?:[a-fA-F0-9]{2})?',a['color']) and
                 re.fullmatch(r'\d+(?:\.\d+)?% +\d+(?:\.\d+)?%',a['position']) and
                 all(float(v[:-1])<=100 for v in a['position'].split()), '底色或裁切位置不合法')
            p = local(site,a['photo'])
            need(p.suffix.lower() in IMAGES and p not in used, '图片路径重复或格式错误')
            used.add(p)
            key = photo(p)
            need(key not in pics, '图像像素重复')
            pics.add(key)
            need((a['film'] is not None)==(a['group']=='film'), '视频与分组不一致')
            if a['film'] is not None:
                v = local(site,a['film'])
                need(v.suffix.lower() in VIDEOS and v not in used, '视频路径重复或格式错误')
                used.add(v)
                key = digest(v)
                need(key not in films, '视频文件重复')
                films.add(key)
                frames += video(v)
        except (ValueError, OSError, KeyError) as exc:
            raise ValueError('素材位 %d 失败，%s'%(i,exc if type(exc)==ValueError else type(exc).__name__)) from None
    poster = local(site,'assets/photo/hero-view.webp')
    glb = local(site,'assets/model/product.glb')
    photo(poster)
    triangles = model(glb)
    used.update((poster,glb))
    if data.get('secondProduct'):
        second = local(site,'assets/photo/second.webp')
        photo(second)
        used.add(second)
    for val in strings(data):
        if val.startswith('assets/'):
            used.add(local(site,val))
    for folder in ('model','film','photo'):
        base = site / 'assets' / folder
        need(base.resolve()==base, '素材目录不能为软链接')
        for p in base.rglob('*'):
            need(not p.is_symlink() and not p.name.startswith('._'), '存在链接或 AppleDouble 文件')
            if p.is_file() and p.suffix.lower() in IMAGES | VIDEOS | {'.glb'}:
                need(p in used or p==site/'assets/photo/madspace.png',
                     '发现未引用素材，请对照项目清单检查 '+folder+' 目录')
    return dict(images=len(pics),videos=len(films),frames=frames,triangles=triangles,
                technical_check=True,visual_and_license_review='required')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command',choices=['verify'])
    parser.add_argument('site',metavar='SITE')
    options = parser.parse_args()
    try:
        print(json.dumps(verify(options.site),ensure_ascii=False))
    except Exception as exc:
        reason = str(exc) if type(exc)==ValueError else type(exc).__name__
        print('素材检查未通过，'+reason,file=sys.stderr)
        sys.exit(1)
