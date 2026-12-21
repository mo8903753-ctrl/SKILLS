"""Evidence checks for page projects. No network, browser or generation side effects."""
import hashlib
import json
import shutil
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

IMAGES = {'.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'}
VIDEOS = {'.mp4', '.webm', '.mov'}
ROLES = ('visual', 'product', 'motion', 'conversion')


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def describe(row, names, scope):
    for key in names.split():
        value = row.get(key)
        require(isinstance(value, str) and value.strip().lower() not in
                ('', '-', 'ok', 'pass', 'true', '待补', '待定', 'n/a', 'todo'), f'{scope} 缺 {key}')


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def file_hash(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1048576), b''):
            h.update(chunk)
    return h.hexdigest()


def project_file(name):
    p = Path(name)
    require(not p.is_absolute() and p.resolve().is_relative_to(Path.cwd())
            and p.is_file() and p.stat().st_size, '缺项目内文件 ' + str(p))
    return p


def data(name):
    return json.loads(project_file(name).read_text(encoding='utf8'))


def inspect_media(name, files, video=False, code=False):
    p = project_file(name)
    ext = p.suffix.lower()
    if name in files:
        require(ext in IMAGES or video and ext in VIDEOS or code and ext in ('.js','.mjs','.html'),
                '不支持该证据类型 ' + name)
        return files[name]
    if ext in IMAGES:
        from PIL import Image
        with Image.open(p) as im:
            im.load()
            require(min(im.size) >= 48, '不可用缩略占位图 ' + name)
            # Compare decoded pixels too, so metadata-only copies cannot fill multiple slots.
            rgb = im.convert('RGBA')
            key = str(im.size) + hashlib.sha256(rgb.tobytes()).hexdigest()
    elif video and ext in VIDEOS:
        exe = shutil.which('ffmpeg')
        if not exe:
            import imageio_ffmpeg
            exe = imageio_ffmpeg.get_ffmpeg_exe()
        r = subprocess.run([exe, '-nostdin', '-v', 'error', '-xerror', '-protocol_whitelist','file',
                            '-f','mov' if ext!='.webm' else 'matroska','-i',str(p.resolve()),'-map','0:v:0',
                            '-vf','scale=48:48','-f','framemd5','-'], capture_output=True)
        frames = {line.split(b',')[-1] for line in r.stdout.splitlines() if line and not line.startswith(b'#')}
        require(not r.returncode and len(frames)>1, '视频解码失败或无变化 ' + name)
        key = file_hash(p)
    elif code and ext in ('.js','.mjs','.html'):
        require(p.read_text(encoding='utf8').strip(), '缺实现文件 ' + name)
        key = file_hash(p)
    else:
        raise SystemExit('需要可核验的画面 ' + name)
    files[name] = key
    return key


def unique_frames(names, count, files, used, scope):
    require(isinstance(names, list) and len(names)>=count, scope+' 缺独立关键帧')
    keys = {inspect_media(f, files) for f in names}
    require(len(keys)==len(names) and not keys.intersection(used), scope+' 重复或跨卖点复用画面')
    used.update(keys)


def research(b):
    files, used, choices = {}, set(), {}
    require(b['points'] and b['direct'] and b['cross'] and b['motion'], '先研究直接竞品、跨品类与交互')
    require(b['channels'] and b['hardware'].strip() and b['grade'] in list('SABCD'), '先核对素材和产品')
    require(set(b['directions'])=={'A','B','C'}, '完整制作需保留三稿')
    for p in b['points']:
        pid = p['id']
        describe(p, 'id claim evidence action result benefit', pid)
        require(pid not in choices and p['action'] != p['result'], '卖点重复或缺结果 '+pid)
        require(p.get('productFrames') and isinstance(p['productFrames'],list),pid+' 需绑定产品真源')
        for frame in p['productFrames']:
            key = inspect_media(frame,files)
            require(key not in used,pid+' 产品与竞品不可混用')
        refs = p.get('refs', [])
        require(isinstance(refs,list) and len(refs)>=3, pid+' 至少三个具体表达参考')
        lookup, locations = {}, set()
        for ref in refs:
            describe(ref, 'id url locator action result borrow', pid)
            u = urlsplit(ref['url'])
            require(u.scheme in ('http','https') and u.hostname and not
                    (u.username or u.password or u.query or u.fragment), pid+' 需脱敏原站地址')
            location = (ref['url'].rstrip('/'),ref['locator'].strip())
            require(location not in locations and ref['id'] not in lookup, pid+' 重复来源或编号')
            locations.add(location)
            require(ref['action'] != ref['result'], pid+' 拆开参考动作和结果')
            unique_frames(ref.get('frames'), 1, files, used, pid+'/'+ref['id'])
            lookup[ref['id']] = ref
        choices[pid] = lookup
    require(not used.intersection(files[f] for p in b['points'] for f in p['productFrames']),
            '竞品与产品真源不可相同')
    for group in ('direct','cross','motion'):
        for address in b[group]:
            u=urlsplit(address)
            require(u.scheme in ('http','https') and u.hostname and not
                    (u.username or u.password or u.query or u.fragment),'请用脱敏公开网址')
    sites = {site['url']:site for site in b['sites']}
    captures = set()
    for group in ('direct','cross'):
        require(any(u in sites and sites[u].get('media') for u in b[group]), '缺实看原站 '+group)
        for u in b[group]:
            if u in sites:
                describe(sites[u],'why risk',u)
                keys = {inspect_media(f,files,video=True) for f in sites[u]['media']}
                require(keys-captures,'不同站点不能只交相同总览 '+u)
                captures.update(keys)
    mains = set()
    plans = {}
    for k,d in b['directions'].items():
        describe(d,'main style', k)
        host = urlsplit(d['main']).hostname
        require(host and host.removeprefix('www.') not in mains and d['main'] in sites, '需三个独立实看主站')
        mains.add(host.removeprefix('www.'))
        site = sites[d['main']]
        require(site.get('media'), '缺主站实看画面 '+k)
        for f in site['media']:
            inspect_media(f, files, video=True)
        require(set(d['scenes'])==set(choices), '先完成全部卖点分镜 '+k)
        plans[k] = [d['main'],d['style'],{}]
        for pid,x in d['scenes'].items():
            scope = k+'/'+pid
            describe(x,'ref adapt framing source method start action end mobile transition',scope)
            require(x['ref'] in choices[pid], scope+' 缺本卖点参考')
            require(x.get('motionRef') in choices[pid] or x.get('staticReason','').strip(),scope+' 缺动效参考或静态依据')
            if x.get('motionRef'):
                ref = choices[pid][x['motionRef']]
                require(len(ref['frames'])>=3,scope+' 动效参考缺起中尾帧')
                describe(ref,'trigger timing',scope)
            plans[k][2][pid] = {key:x.get(key) for key in
                'ref adapt framing source method start action end mobile transition motionRef staticReason'.split()}
        require(any(x.get('motionRef') for x in d['scenes'].values()), k+' 缺实际交互研究')
    common = {key:b[key] for key in ('product','channels','hardware','grade','direct','cross','motion','sites','points')}
    return digest([common,plans,files]),files


def outputs(b, files, check_gallery=False):
    used = set(files.values())
    renders = {}
    galleries = set()
    for k,d in b['directions'].items():
        renders[k] = {}
        for pid,x in d['scenes'].items():
            scope = k+'/'+pid
            describe(x,'made comparison',scope)
            media = x.get('media')
            require(isinstance(media,list) and media,scope+' 缺自制成品')
            own = {}
            for f in media:
                key = inspect_media(f,own,video=True,code=True)
                require(key not in used,scope+' 不能以参考原图或重复作品充当独立成品')
            used.update(own.values())
            if any(Path(f).suffix.lower() in ('.js','.mjs','.html') for f in media):
                unique_frames(x.get('renders'),3 if x.get('motionRef') else 1,own,used,scope+' 程序渲染')
            if any(term in x['method'].lower() for term in ('生图','image_generation','生成图片','ai图')):
                describe(x,'generated',scope)
            if x.get('generated'):
                gallery = project_file(x['generated']).parent
                if check_gallery and gallery not in galleries:
                    import sys
                    checked = subprocess.run([sys.executable,'-B',Path(__file__).resolve().with_name('studio.py'),'check'],
                                             cwd=gallery,capture_output=True)
                    require(checked.returncode==0,scope+' 先完成图库并通过 studio.py check')
                    galleries.add(gallery)
                describe(x,'winner',scope)
                job = data(gallery/'jobs.json').get(x['winner'])
                require(job and job['point']==pid and job['route']==k and not job.get('paused'),scope+' 错误生图任务')
                refs = data(gallery/'refs.json')
                point = next(p for p in b['points'] if p['id']==pid)
                ref = next(r for r in point['refs'] if r['id']==x['ref'])
                require(refs[job['ref']]['sha256'] in {file_hash(project_file(f)) for f in ref['frames']},
                        scope+' 生图主参考未绑定到本屏参考原图')
                trials = [data(gallery/f) for f in data(gallery/'ledger.json')
                          if Path(f).parts[:2]==('trials',x['winner'])]
                wins = {a['outputs'][a.get('winner',0)]['sha256'] for a in trials if a['status']=='pass'}
                require(wins.intersection(file_hash(project_file(f)) for f in media),scope+' 缺实际入选原图')
            renders[k][pid] = [own,x['made'],x['comparison'],x.get('winner')]
    return digest(renders),used


def confirm_research(s,b):
    stamp,files = research(b)
    require(s.get('research')==stamp,'研究或分镜已变，请重新执行 research、produce')
    return files


def verify(s,b,stage=None):
    if s['kind']!='pages':
        require(stage is None, '仅完整页面使用两阶段验收')
        return set()
    if stage!='research':
        require(s.get('research'), '先执行 research，核对逐卖点参考及分镜')
    if stage=='research':
        stamp,files = research(b)
        if s.get('research')!=stamp:
            s.pop('produce',None)
        s['research']=stamp
        return
    files=confirm_research(s,b)
    if stage!='produce':
        require(s.get('produce'), '先执行 produce，核对三稿素材')
    result,used = outputs(b,files,stage=='produce')
    stamp = digest([s['research'],result])
    if stage=='produce':
        s['produce']=stamp
        return
    require(s['produce']==stamp, '素材已变，请重新执行 produce 并复审')
    return used


def audit(s,b,k,r,proofs,used):
    direction = s['selected'] if k=='final' else k
    if s['workers']:
        judges = {r['reviewers'][key].strip().casefold() for key in ROLES}
        require(len(judges)==len(ROLES) and 'self-check' not in judges and
                r['maker'].strip().casefold() not in judges,'四项专业评审须独立，不能一人代填')
    files = {}
    for pid,row in r['proof'].items():
        x = b['directions'][direction]['scenes'][pid]
        describe(row,'blind difference',pid)
        require(row.get('ref')==x['ref'],pid+' 对照对象与采用的参考不符')
        if x.get('generated'):
            require(row.get('winner')==x['winner'],pid+' 评审和素材入选任务不符')
        unique_frames([row['desktop'],row['mobile'],row['compare']],3,files,used,pid)
        if x.get('motionRef'):
            name = row['motion']
            require(Path(name).suffix.lower()=='.json',pid+' 需要双端实测帧清单')
            trace = data(name)
            require(trace['point']==pid and trace['route']==k,pid+' 动效证据错位')
            describe(trace,'trigger rollback',pid)
            for device in ('desktop','mobile'):
                seq = trace[device]
                require(set(seq)=={'0','25','50','75','100'}, pid+' 缺五档进度')
                keys = {inspect_media(f,files) for f in seq.values()}
                require(len(keys)>=3 and not keys.intersection(used-{files[row[device]]}),pid+' 动效缺变化或复用了其他画面')
                used.update(keys)
        else:
            require(row['motion']==row['desktop'],pid+' 静态画面沿用本屏桌面图并标明静态原因')
    for name in files:
        proofs[name] = file_hash(project_file(name))
