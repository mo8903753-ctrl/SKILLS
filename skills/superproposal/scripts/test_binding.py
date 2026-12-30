"""Exercise public, non-demo data binding without packaging fixture assets."""
import json, sys, importlib.util
from pathlib import Path
def load_script():
    spec=importlib.util.spec_from_file_location('builder',Path(__file__).with_name('site.py'))
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);return module
def test():
    m=load_script()
    for mode in m.MODES:
        b,c=m.examples(mode,0)
        b.update(product='QA',market='US' if mode not in ('green','makuake') else 'JP',markets={'US':{'Meta':{'cpc':3.7}}})
        c=json.loads(json.dumps(c,ensure_ascii=False).replace('DEMO','样本').replace('测试人群','对照人群').replace('example.org','qa.invalid').replace('校准图','图组'))
        c.update(demo=False,notes={str(i):'绑定测试' for i in range(15)})
        d,private=m.generate(b,c,None)
        m.validate_input(d,False)
        if mode in m.MODES[:2]:assert d['variants'][0]['scenarios'][0]['funnel'][0]['cpc']==3.7
        c.update(internal={'private':'SHOULD_NOT_LEAVE_WORKSPACE'})
        public,_=m.generate(b,c,None)
        assert 'SHOULD_NOT_LEAVE_WORKSPACE' not in json.dumps(public)
        for v in d['variants']:
            for s in v['scenarios']:
                assert 'internal' not in s
                assert sum(x['orders']for x in s['chartSources'])==s['orders']
                assert abs(sum(x['spend']for x in s['weeks'])-s['adTotal'])<.01
                denom=s['liveAds'] if d['crowd'] else s['adTotal']
                assert abs(s['paidSales']/denom-s['roas'])<.0051
    print('Six modes: validation, market inputs, privacy, allocation and ROAS passed')
if __name__=='__main__':test()
