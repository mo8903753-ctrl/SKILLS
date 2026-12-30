"""Isolated QA assets only. Set demo=true in the consuming site. Never publish these files."""
import argparse
import colorsys
import json
import math
from pathlib import Path
import shutil
import struct
import subprocess

from PIL import Image, ImageDraw, ImageFont


def _glb():
    """A faceted calibration sphere, with no product-specific geometry."""
    def unit(v):
        length = math.sqrt(sum(x*x for x in v))
        return tuple(x/length for x in v)

    def mid(a,b):
        return unit(tuple(x+y for x,y in zip(a,b)))

    ring = [(1,0,0),(0,0,1),(-1,0,0),(0,0,-1)]
    faces = []
    for i,a in enumerate(ring):
        b = ring[(i+1)%4]
        for x,y,z in [((0,1,0),b,a), ((0,-1,0),a,b)]:
            xy,yz,zx = mid(x,y),mid(y,z),mid(z,x)
            faces.extend([(x,xy,zx),(y,yz,xy),(z,zx,yz),(xy,yz,zx)])
    vertices, normals = [], []
    for a,b,c in faces:
        u = [x-y for x,y in zip(b,a)]
        v = [x-y for x,y in zip(c,a)]
        normal = unit(tuple(u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3] for i in range(3)))
        vertices.extend([a,b,c])
        normals.extend([normal]*3)
    n = len(vertices)
    raw = b''.join(struct.pack('<3f', *v) for v in vertices+normals)
    raw += struct.pack('<%dH'%n, *range(n))
    doc = {
        'asset':{'version':'2.0','generator':'QA geometry only'},
        'extras':{'demo':True},'scene':0,'scenes':[{'nodes':[0]}],
        'nodes':[{'mesh':0,'name':'QA test sphere'}],
        'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1},'indices':2,'material':0}]}],
        'materials':[{'name':'QA blue','pbrMetallicRoughness':{
            'baseColorFactor':[0.035,0.24,0.91,1],'metallicFactor':0.15,'roughnessFactor':0.42}}],
        'buffers':[{'byteLength':len(raw)}],
        'bufferViews':[{'buffer':0,'byteOffset':i*12*n,'byteLength':size*n,'target':target}
                       for i,(size,target) in enumerate([(12,34962),(12,34962),(2,34963)])],
        'accessors':[
            {'bufferView':0,'componentType':5126,'type':'VEC3','count':n,'min':[-1]*3,'max':[1]*3},
            {'bufferView':1,'componentType':5126,'type':'VEC3','count':n},
            {'bufferView':2,'componentType':5123,'type':'SCALAR','count':n}]
    }
    data = json.dumps(doc,separators=(',',':')).encode()
    data += b' '*(-len(data)%4)
    return (struct.pack('<4sIII4s',b'glTF',2,28+len(data)+len(raw),len(data),b'JSON') +
            data + struct.pack('<I4s',len(raw),b'BIN\0') + raw)


def _card(index, label, phase=0):
    hue = (index*.61803398875)%1
    def rgb(offset, value):
        return tuple(round(x*255) for x in colorsys.hsv_to_rgb((hue+offset)%1,.75,value))
    im = Image.new('RGB',(512,512),rgb(0,.29))
    draw = ImageDraw.Draw(im)
    for k in range(8):
        angle = index*.19 + k*(.05+index%5*.07) + phase
        radius = 198-k*20
        sides = 3+index%8
        points = [(256+radius*math.cos(angle+math.tau*j/sides),
                   256+radius*math.sin(angle+math.tau*j/sides)) for j in range(sides)]
        draw.polygon(points,fill=rgb(k*.06,.95 if k%2==0 else .45))
    # Enlarge the bundled bitmap font on older Pillow versions too.
    mask = Image.new('L',(180,18))
    ImageDraw.Draw(mask).text((1,1),'QA TEST  /  '+label,font=ImageFont.load_default(),fill=255)
    mask = mask.resize((450,45),Image.Resampling.NEAREST)
    im.paste('white',(18,8,468,53),mask)
    draw.line((22,477,490,477),fill='white',width=2)
    draw.rectangle((22,468,22+int(468*(index+1)/53),485),fill='white')
    return im


def assets(root: Path, videos=0):
    """Create the demo media tree under an absent or empty root. No overwrite."""
    root = Path(root)
    if root.is_symlink() or (root.exists() and (not root.is_dir() or any(root.iterdir()))):
        raise ValueError('测试素材只能写入空目录或新目录')
    if type(videos) is not int or videos not in (0,4):
        raise ValueError('videos 仅可取 0 或 4')
    if videos:
        ffmpeg = shutil.which('ffmpeg')
        if not ffmpeg:
            import imageio_ffmpeg
            ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    root.mkdir(parents=True,exist_ok=True)
    for name in ('photo','model','film'):
        (root/name).mkdir()
    with (root/'model/product.glb').open('xb') as f:
        f.write(_glb())
    names = ['ad%02d'%i for i in range(48)]+['feature%d'%i for i in range(4)]+['hero-view']
    for i,name in enumerate(names):
        with (root/'photo'/(name+'.webp')).open('xb') as f:
            _card(i,name.upper()).save(f,'WEBP',quality=88)
    for i in range(videos):
        target = root/'film'/('spot%d.mp4'%i)
        command = [ffmpeg,'-v','error','-n','-f','rawvideo','-s','512x512','-pix_fmt','rgb24',
                   '-r','15','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast',
                   '-pix_fmt','yuv420p','-movflags','+faststart',str(target)]
        with subprocess.Popen(command,stdin=subprocess.PIPE) as process:
            for frame in range(30):
                process.stdin.write(_card(i,'SPOT %d'%i,frame*math.tau/30/(3+i)).tobytes())
            process.stdin.close()
            if process.wait(timeout=60):
                raise RuntimeError('测试视频生成失败')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root',type=Path)
    parser.add_argument('--videos',type=int,choices=(0,4),default=0)
    args=parser.parse_args()
    assets(args.root,args.videos)
