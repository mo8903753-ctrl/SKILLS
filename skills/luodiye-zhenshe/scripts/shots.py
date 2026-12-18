"""Detect candidate cuts and render a silent preview from approved clip ranges."""
import argparse,subprocess,shutil,re,json,hashlib
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('source',type=Path)
p.add_argument('dest',type=Path)
p.add_argument('--threshold',type=float,default=.30)
p.add_argument('--edit',action='store_true')
a=p.parse_args()
ff=shutil.which('ffmpeg')
if not ff:
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        ff=get_ffmpeg_exe()
    except ImportError:raise SystemExit('缺视频解码器，改用宿主视频工具手工记录起止帧')
def run(*args):
    r=subprocess.run([ff,'-nostdin','-hide_banner','-nostats','-n',*map(str,args)],capture_output=True,text=True)
    if r.returncode:raise SystemExit('解码失败或目标已存在，请检查素材与编码器')
    return r.stderr
def valid(f):
    if not f.is_file():raise SystemExit('需要本地文件')
    return f.resolve()
src=valid(a.source)
if a.edit:
    args=[];filters=[];clips=json.loads(src.read_text(encoding='utf8'))
    if not clips:raise SystemExit('缺剪辑范围')
    for i,c in enumerate(clips):
        start,end=c['start'],c['end']
        if not 0<=start<end or not c.get('point'):raise SystemExit('检查时间范围与卖点')
        video=valid(src.parent/c['file'])
        info=run('-i',video,'-t','0','-f','null','-')
        m=re.search(r'Duration: (\d+):(\d+):([\d.]+)',info)
        if not m or end>int(m[1])*3600+int(m[2])*60+float(m[3])+.02:raise SystemExit('超出片长')
        args+=['-ss',start,'-t',end-start,'-i',video]
        filters.append(f'[{i}:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p,setpts=PTS-STARTPTS[v{i}]')
    filters.append(''.join(f'[v{i}]' for i in range(len(clips)))+f'concat=n={len(clips)}:v=1:a=0[out]')
    run(*args,'-filter_complex',';'.join(filters),'-map','[out]','-an','-c:v','libx264','-crf','18','-movflags','+faststart',a.dest)
    run('-v','error','-i',a.dest,'-f','null','-')
    print('已解码静音预剪',len(clips))
else:
    if not 0<a.threshold<1:raise SystemExit('threshold 在 0 与 1 之间')
    log=run('-i',src,'-an','-vf',f"setpts=PTS-STARTPTS,scale=320:-2,select='eq(n,0)+gt(scene,{a.threshold})',showinfo",'-f','null','-')
    m=re.search(r'Duration: (\d+):(\d+):([\d.]+)',log)
    if not m:raise SystemExit('无法确认片长')
    duration=int(m[1])*3600+int(m[2])*60+float(m[3])
    cuts=sorted({0.,duration}|{float(t) for t in re.findall(r'pts_time:\s*([\d.]+)',log) if 0<float(t)<duration})
    a.dest.mkdir(parents=True,exist_ok=False)
    shots=[]
    for i,(start,end) in enumerate(zip(cuts,cuts[1:])):
        times=[start,(start+end)/2,max(start,end-min(.1,(end-start)/4))]
        frames=[]
        for j,t in enumerate(times):
            out=a.dest/f'{i:04}-{j}.jpg'
            run('-ss',t,'-i',src,'-frames:v',1,'-vf','scale=min(720\\,iw):-2',out)
            frames.append(out.name if out.is_file() and out.stat().st_size else None)
        shots.append(dict(start=start,end=end,times=times,frames=frames,point='',action='',result='',camera='',quality='',crop='',loop='',slow='',scrub='',watched=False))
    h=hashlib.sha256()
    with src.open('rb') as f:
        for chunk in iter(lambda:f.read(1048576),b''):h.update(chunk)
    (a.dest/'shots.json').write_text(json.dumps(dict(file=src.name,sha256=h.hexdigest(),duration=duration,shots=shots),indent=2))
    print('候选镜头',len(shots),'缺帧',sum(f is None for r in shots for f in r['frames']))
