"""Offline synthetic regression. Never use the fixtures as real production evidence."""
import copy,json,sys,subprocess,tempfile,shutil
from pathlib import Path
from PIL import Image
S=Path(__file__).resolve().parents[1]
def write(p,d): Path(p).write_text(json.dumps(d,ensure_ascii=False),encoding='utf8')
def read(p):return json.loads(Path(p).read_text(encoding='utf8'))
def run(tool,*args,fail=False):
    p=subprocess.run([sys.executable,'-B',S/'scripts'/f'{tool}.py',*args],capture_output=True,text=True)
    assert (p.returncode!=0)==fail,(tool,args,p.stdout[-300:],p.stderr[-400:])
    return p.stdout.strip() if not fail else p.stderr
def suite(site=False):
    page=(S/'scripts/wix').exists()
    def flow(*args,**kw):return run('flow',*args,**kw)
    def studio(*args,**kw):return run('studio',*args,**kw)
    if site:flow('init','assets','bad','--single-product',fail=True)
    flow('init','pages' if page else 'assets','fixture','--slots','2','--triple',*(['--single-product'] if site else []))
    flow('dispatch')
    assert [o['batch'] for o in read('orders.json')]==[1,1,2,2]
    flow('packet','A',fail=True)
    b=read('brief.json')
    if site:
        assert b['page_type']=='single-product'
        assert b['directions']['A']['preview']=='A/index.html'
        assert Path('A/index.html').exists() and not Path('A/project.json').exists()
        b['purchase']=dict(market='fixture',target='local options',stage='prototype')
    elif page:
        assert 'page_type' not in b and b['directions']['A']['preview']=='A/preview/index.html'
        assert len(read('A/project.json')['target']['forms'])==3
    hosts=[f'https://site{n}.test/' for n in range(14)]
    b.update(grade='D',hardware='fixture only',channels=['offline'],direct=hosts[:8],cross=hosts[8:],motion=hosts[:1],
        sites=[dict(url=h,why='example',risk='demo',media=['desktop.png']) for h in hosts[:6]],
        points=[dict(id='P1',claim='pull',action='pull knob',result='open',evidence='fixture')])
    for name,color in [('desktop','navy'),('mobile','green')]:Image.new('RGB',(80,60),color).save(name+'.png')
    for i,(k,d) in enumerate(b['directions'].items()):
        d.update(main=hosts[i],style='test'+k,preview=f'{k}/index.html',tests=[],
                 scenes={'P1':dict(method='image_generation',generated='gallery/landing-plan.json',source='fixture',
                           start='start',action='pull',end='open',mobile='center',transition='cut',media=['desktop.png'])})
        for n in range(3):
            f=f'{k}/test{n}.html'
            Path(f).write_text(f'<button>Fixture {n}</button>')
            d['tests'].append(f)
        Path(k,'index.html').write_text('<h1>Fixture '+k+'</h1>')
        if page and not site:write(Path(k,'project.json'),{'demo':False})
    write('brief.json',b)
    Path('gallery').mkdir()
    import os
    os.chdir('gallery')
    brands={str(n):dict(group='direct' if n<8 else 'cross',site=h,why='test') for n,h in enumerate(hosts)}
    write('project.json',dict(product='fixture',photos={'front':'14.png'},brands=brands))
    for n in range(23):Image.new('RGB',(64,64),(n*10,90,80)).save(f'{n}.png')
    write('raw.json',[dict(file=f'{n}.png',brand=str(n),page=h,url=h+'a.png',type='image') for n,h in enumerate(hosts)])
    studio('import','raw.json')
    refs=list(read('refs.json'))
    write('tags.json',{r:dict(category='功能演示' if i!=13 else '仅风格',note='fixture') for i,r in enumerate(refs)})
    studio('tag','tags.json')
    match=dict(fit='same',action='pull',result='open',ref_action='pull',ref_result='open',why='fixture',
        need='release',required_text=[],no_text_reason='physical')
    pool=[dict(original=str(i),match_brief=match,ref=r) for i,r in enumerate(refs[:8])]
    shots=[dict(ref=r,mode='A',product='front',type='功能演示',borrow='angle',idea='view'+str(i),
                direction='AABBCC'[i],match_brief=match) for i,r in enumerate(refs[:6])]
    sel=dict(profile='portfolio',product='fixture',points=[dict(id='P1',name='release',evidence='sample',pool=pool,shots=shots)])
    for change in ('family','size','balance','source'):
        trial=copy.deepcopy(sel)
        pt=trial['points'][0]
        if change=='family':pt['pool'][7]['original']='0'
        if change=='size':pt['pool'].pop()
        if change=='balance':pt['shots'][0]['direction']='B'
        if change=='source':pt['pool'][7]['ref']=refs[-1]
        write('bad.json',trial)
        studio('plan','bad.json',fail=True)
    write('good.json',sel)
    studio('plan','good.json')
    jobs=read('jobs.json')
    assert len(jobs)==6
    spec=dict(product='fixture',shots={k:dict(roles={},no_faces=True,visible_faces=0,framing='wide',background='studio') for k in jobs})
    bad=copy.deepcopy(spec)
    bad['shots'][next(iter(jobs))]['scene']=dict(file='13.png',source='test')
    write('bad.json',bad)
    assert '仅风格' in studio('cast','bad.json',fail=True)
    write('cast.json',spec)
    studio('cast','cast.json')
    studio('check',fail=True)
    winners={}
    for i,(key,job) in enumerate(jobs.items()):
        winners[job['route']]=key
        f=json.loads(studio('preflight',key))
        a=dict(tool='synthetic-fixture',qa='fixture',status='pass',primary=job['ref'],product='front',inputs=f['inputs'],
               files=[f'{15+i}.png'],method='image_generation',mixed=False,visual_check=True,
               match={m:True for m in ['framing','background','light','identity','contact','product']},
               functional_review=dict(visible_result='fixture',note='fixture',items=[]))
        if not i:
            write('bad.json',dict(a,functional_review={}))
            studio('record',key,'bad.json',fail=True)
        write('attempt.json',a)
        studio('record',key,'attempt.json')
    studio('check')
    os.chdir('..')
    print('PASS reference families, style exclusion including auxiliary scene, 6 preflights, synthetic ledger')
    def frame(name,color):
        f=name+'.png'
        Image.new('RGB',(90,60),(color,50,60)).save(f)
        return f
    if page:
        flow('dispatch')
        assert read('orders.json')[0]['role']=='competitors'
        for cmd in [('plan',),('produce',),('packet','B'),('ready',),('finish',),('choose','A','--user-selected')]:
            assert 'research' in flow(*cmd,fail=True)
        b['sites'].append(dict(url=hosts[8],why='contrast',risk='study',media=['mobile.png']))
        pt=b['points'][0]
        for n,site_row in enumerate(b['sites']):
            site_row['media']=[frame('site'+str(n),200+n)]
        pt.update(productFrames=['gallery/14.png'],benefit='opens with one hand',refs=[])
        for i in range(8):
            pt['refs'].append(dict(id=str(i),url=hosts[i],locator='hardware clip',action='tilt',
                result='open',borrow='side light',frames=[f'gallery/{i}.png',frame(f'mid{i}',2*i),frame(f'end{i}',2*i+1)],
                trigger='scroll',timing='one viewport'))
        for i,(k,d) in enumerate(b['directions'].items()):
            x=d['scenes']['P1']
            anchor=str(refs.index(jobs[winners[k]]['ref']))
            x.update(ref=anchor,motionRef=anchor,adapt='move hinge',framing='side',
                     media=[],winner=winners[k],comparison='different hinge',made='test generation')
        def bad(cmd,mutate):
            trial=copy.deepcopy(b)
            mutate(trial)
            write('brief.json',trial)
            flow(cmd,fail=True)
            write('brief.json',b)
        bad('research',lambda t:t['sites'][1].update(media=t['sites'][0]['media']))
        bad('research',lambda t:t['points'][0].update(productFrames=['gallery/0.png']))
        bad('research',lambda t:t['points'][0].update(refs=pt['refs'][:2]))
        bad('research',lambda t:t['points'][0]['refs'][1].update(frames=pt['refs'][0]['frames']))
        bad('research',lambda t:t['directions']['A']['scenes']['P1'].update(ref='unbound'))
        bad('research',lambda t:t['points'][0].update(refs=[dict(a,frames=a['frames'][:1]) for a in pt['refs']]))
        flow('research')
        flow('dispatch')
        assert read('orders.json')[0]['role']=='produce-A'
        assert 'produce' in flow('packet','A',fail=True)
        flow('produce',fail=True)
        for k,d in b['directions'].items():
            n=list(jobs).index(winners[k])
            d['scenes']['P1']['media']=[f'gallery/{15+n}.png']
        bad('produce',lambda t:t['directions']['A']['scenes']['P1'].update(media=['gallery/0.png']))
        bad('produce',lambda t:t['directions']['A']['scenes']['P1'].update(media=['desktop.png']))
        bad('produce',lambda t:t['directions']['B']['scenes']['P1'].update(media=['A/test1.html']))
        bad('produce',lambda t:t['points'][0].update(benefit='changed'))
        flow('produce')
        bad('plan',lambda t:t['directions']['A']['scenes']['P1'].update(comparison='changed'))
        print('PASS compulsory research, production, binding, stale and duplicate rejection')
    flow('plan')
    flow('dispatch')
    assert [o['output'] for o in read('orders.json')]==['A/','B/','C/']
    flow('board')
    for k in 'ABC':
        flow('packet',k)
        assert read('packet-'+k+'.json')['direction']==b['directions'][k]
    keys='reference product physics function craft rights motion mobile narrative conversion performance comparison'.split()
    r=dict(maker='worker',progress=False,reviewers={x:'judge-'+x for x in ['visual','product','motion','conversion']},
           note='offline fixture',checks={x:True for x in keys},blockers=['test'],proof=dict(P1=dict(visible='fixture',
                desktop='desktop.png',mobile='mobile.png',motion='A/test1.html',compare='mobile.png',pair='desktop.png')))
    if site:
        r['checks'].update(sticky=True,no_signup=True,purchase_path=True,footer=True)
        r['purchase_audit']='audit.json'
        clicks={key:'fixture options' for key in ('bar','hero','middle','end')}
        audit=dict(route='A',purchase=b['purchase'],desktop=clicks,mobile=clicks,
            samples=[dict(width=w,height=800,demo=False,errors=[]) for w in (390,1440)])
        write('audit.json',audit)
    def review(k,fail=False):
        write('review.json',r)
        return flow('review',k,'review.json',fail=fail)
    def evidence(k):
        route='B' if k=='final' else k
        i=['A','B','C','final'].index(k)
        trace=dict(point='P1',route=k,trigger='scroll',rollback='restored')
        for n,device in enumerate(('desktop','mobile')):
            trace[device]={str(t*25):frame(k+device+str(t),30+20*i+5*n+t) for t in range(5)}
        write(k+'-motion.json',trace)
        r['proof']['P1'].update(winner=winners[route],ref=b['directions'][route]['scenes']['P1']['ref'],blind='lid lifted',
            difference='contrast improved',motion=k+'-motion.json',desktop=trace['desktop']['50'],
            mobile=trace['mobile']['50'],compare=frame(k+'-pair',160+i))
    assert review('A')=='revise'
    review('A',True)
    Path('A/change').write_text('v2')
    assert review('A')=='replace'
    Path('A/change').write_text('v3')
    review('A',True)
    r.update(maker='new',blockers=[])
    flow('ready',fail=True)
    flow('choose','B','--user-selected',fail=True)
    for k in 'ABC':
        r['proof']['P1']['winner']=winners[k]
        if page:
            evidence(k)
            if k=='A':
                clean=copy.deepcopy(r)
                r['reviewers']['product']=r['reviewers']['visual']
                assert '独立' in review(k,True)
                r=copy.deepcopy(clean)
                for change in [dict(motion='desktop.png'),dict(ref='wrong'),dict(blind=''),dict(compare=r['proof']['P1']['mobile'])]:
                    r['proof']['P1'].update(**change)
                    review(k,True)
                    r=copy.deepcopy(clean)
        if site and k=='A':
            for invalid in (dict(route='B'),dict(samples=audit['samples'][:1]),dict(mobile={}),dict(purchase={}),
                            dict(samples=[dict(x,errors=['sticky']) for x in audit['samples']])):
                write('audit.json',dict(audit,**invalid))
                review(k,True)
            write('audit.json',audit)
            Path('A/index.html').write_text('<html data-site-demo>')
            review(k,True)
            Path('A/index.html').write_text('<h1>Fixture A</h1>')
        if site:
            r['purchase_audit']=k+'-audit.json'
            write(r['purchase_audit'],dict(audit,route=k))
        assert review(k)=='verify'
    flow('ready')
    if page:
        for f in ['mid0.png','Adesktop0.png',b['directions']['A']['scenes']['P1']['media'][0]]:
            file=Path(f)
            keep=file.read_bytes()
            file.write_bytes(b'broken')
            flow('ready',fail=True)
            flow('choose','B','--user-selected',fail=True)
            file.write_bytes(keep)
        flow('ready')
        flow('choose','B',fail=True)
        flow('choose','B','--user-selected')
        flow('packet','final')
        r.update(preview='final/index.html',locks=dict(language=True,order=True,structure=True))
        evidence('final')
        Path('final/index.html').write_text('refined')
        if site:
            review('final',True)
            r['purchase_audit']='final-audit.json'
            audit['route']='final'
            write('final-audit.json',audit)
        assert review('final')=='verify'
        flow('finish')
        if site:
            write('final-audit.json',{})
            flow('finish',fail=True)
            write('final-audit.json',audit)
            print('PASS single product, mobile + desktop gates, demo rejection and purchase evidence')
        Path('selected-original/index.html').write_text('tampered')
        flow('finish',fail=True)
    else:
        flow('finish')
        Path('A/change').write_text('tampered')
        flow('finish',fail=True)
    print('PASS isolated handoff, duplicate rejection, fresh reviewer cycle, hash guards', 'selection + refinement' if page else 'assets')
if __name__=='__main__':
    import os
    old=Path.cwd()
    with tempfile.TemporaryDirectory() as tmp:
        try:
            os.chdir(tmp)
            suite()
            if (S/'templates/single-product').exists():
                with tempfile.TemporaryDirectory() as tmp2:
                    os.chdir(tmp2)
                    suite(True)
                    os.chdir(tmp)
        finally:os.chdir(old)
