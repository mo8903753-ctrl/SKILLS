"""Offline regression suite. --browser runs Chrome on temporary localhost fixtures."""
import json,os,shutil,sys,subprocess,tempfile,threading
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from PIL import Image

S=Path(__file__).resolve().parents[1]
def run(*cmd,ok=True,**env):
    r=subprocess.run(cmd,capture_output=True,text=True,cwd=root,env={**os.environ,**env})
    assert (r.returncode==0)==ok,(cmd,r.stdout,r.stderr)
    return r.stdout
def write(file,data):
    file.write_text(json.dumps(data))

with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    raw=root/'raw'
    (raw/'sub'/'nested').mkdir(parents=True)
    for file in ('one.jpg','sub/x.jpg','sub/x.png','sub/s.jpg','sub/nested/p.jpg'):
        Image.new('RGB',(24,24),'orange').save(raw/file)
    def inventory():
        env=dict(KS_RAW=str(raw),KS_THUMBS=str(root/'thumbs'),KS_SHEETS=str(root/'sheets'))
        for name in ('thumbs','sheets'):
            run(sys.executable,S/f'scripts/assets/{name}.py',**env)
        return {r['path']:r for r in json.loads((root/'thumbs/meta.json').read_text())}
    first=inventory()
    assert len(first)==len({r['frames'][0]['file'] for r in first.values()})==5 and first==inventory()
    Image.new('RGB',(24,24),'blue').save(raw/'one.jpg')
    assert [k for k,v in inventory().items() if v!=first[k]]==['one.jpg']
    sample=S/'examples/sweetmyo-gen2-v4'
    keys=json.loads(run('node',sample/'scripts/manifest.mjs'))
    assert len(keys)==33 and keys==(sample/'assets-manifest.txt').read_text().splitlines()[1:]
    print('PASS inventory + incremental refresh + 33 rendered media')
    project=root/'project'
    shutil.copytree(S/'templates/starter',project)
    build=[sys.executable,S/'scripts/wix/build_wix.py',project]
    run(*build)
    assert not (project/'release/plan.json').exists()
    run(*build,'--production',ok=False)
    cfgfile=project/'project.json'
    cfg=json.loads(cfgfile.read_text())
    cfg.update(tag='test-landing',demo=False,reviewed=True)
    cfg['target'].update(site='test',page='p1',table='signups',popup='thanks',components=list('abcd'))
    scenes=cfg['scenes']
    for m in ['iris','window','diagonal']:
        scenes.insert(-1,dict(part='c',id=m,title=m,alt=m,file='study.svg',motion=m))
    scenes[1]['accent']='underline'
    scenes[-2]['accent']='tracking'
    scenes[0]['evidence']='PRIVATE_DO_NOT_INCLUDE'
    for s in scenes:
        if s.get('file'):
            s['file']=s['id']+'.png'
            Image.new('RGB',(80,80),'orange').save(project/'assets'/s['file'])
    write(cfgfile,cfg)
    run(*build)
    mapping=json.loads((project/'media-map.template.json').read_text())
    for k,v in mapping.items():
        v['url']='https://example.org/'+k
    mapfile=project/'media-map.production.json'
    deploy=['node',S/'scripts/wix/deploy.mjs',project,'test','p1']
    for key in mapping:
        write(mapfile,{k:v for k,v in mapping.items() if k!=key})
        run(*build,'--production',ok=False)
    write(mapfile,mapping)
    run(*build,'--production')
    run(*deploy)
    run(*deploy[:-1],'wrong',ok=False)
    release=project/'release/test-landing.js'
    before=release.read_text()
    assert 'PRIVATE_DO_NOT_INCLUDE' not in before
    adjusted=json.loads(json.dumps(cfg))
    adjusted['scenes'][1].pop('motion')
    write(cfgfile,adjusted)
    run(*build,'--production',ok=False)
    adjusted['motionPlan']=dict(pins=[s['id'] for s in adjusted['scenes'] if s.get('motion')],
                                reason='PRIVATE_RHYTHM',still={})
    write(cfgfile,adjusted)
    run(*build,ok=False)
    adjusted['motionPlan']['still']={s['id']:'static detail' for s in adjusted['scenes'] if 'slot' not in s and not s.get('motion')}
    write(cfgfile,adjusted)
    run(*build)
    assert 'data-planned-pins="5"' in (project/'preview/index.html').read_text()
    run(*build,'--production')
    assert 'PRIVATE_RHYTHM' not in release.read_text()
    write(cfgfile,cfg)
    run(*build)
    run(*build,'--production')
    print('PASS optional rhythm coverage and privacy')
    scenes[0]['title']='New title'
    write(cfgfile,cfg)
    run(*deploy,ok=False)
    assert before==release.read_text()
    print('PASS demo block + incomplete maps + private data + target and stale build checks')
    if '--browser' in sys.argv:
        (root/'blank.html').write_text('<meta name="viewport" content="width=device-width">'+6*'<section style="height:240vh"><video></video></section>'+3*'<div class="wix-form-placeholder"></div>')
        class Quiet(SimpleHTTPRequestHandler):
            def log_message(self,*args): pass
        with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=tmp)) as server:
            threading.Thread(target=server.serve_forever,daemon=True).start()
            base='http://127.0.0.1:'+str(server.server_port)
            qa=['node',S/'scripts/qa/page-metrics.mjs']
            try:
                assert 'GATE: FAIL' in run(*qa,base+'/blank.html',ok=False)
                for page in ['index','host','host-split']:
                    assert 'GATE: PASS' in run(*qa,base+'/project/preview/'+page+'.html')
                    print('PASS Chrome',page)
            finally:
                server.shutdown()
