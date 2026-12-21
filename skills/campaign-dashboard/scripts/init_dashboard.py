#!/usr/bin/env python3
"""Create a new dashboard from reviewed, credential-free assets."""
import argparse,json,re,shutil
from pathlib import Path
from html import escape

def initialize(config,destination):
 required={'slug','name','chineseName','since','accounts','campaigns'}
 def validate_fields(data):
  if isinstance(data,dict):
   for field,value in data.items():
    if re.search(r"secret|password|token|apikey|privatekey|credential",re.sub(r"[^a-z]","",field.lower())):
     raise ValueError("Credentials belong only in your own server environment")
    validate_fields(value)
  elif isinstance(data,list):
   for value in data:validate_fields(value)
 validate_fields(config)
 if not required<=config.keys():raise ValueError('Missing project fields: '+', '.join(sorted(required-config.keys())))
 if not re.fullmatch(r'[a-z][a-z0-9-]{1,48}',config['slug']):raise ValueError('slug must be lowercase letters, digits and hyphens')
 for field in ['name','chineseName']:
  if not isinstance(config[field],str) or not config[field].strip() or any(c in config[field] for c in ['<','>','&','"',"'",'`','\\','\n','\r','$']):raise ValueError('Use plain display text for '+field)
 from datetime import date
 date.fromisoformat(config['since'])
 if not config['accounts'] or not all(isinstance(a,str) and re.fullmatch(r'act_\d+',a) for a in config['accounts']):raise ValueError('Provide verified Meta account IDs')
 if not config['campaigns']:raise ValueError('Provide verified campaign mapping')
 for key,m in config['campaigns'].items():
  if not re.fullmatch(r'\d+',key) or m.get('objective') not in ['email','deposit','follower','purchase'] or m.get('stage') not in ['pre','live'] or not isinstance(m.get('event'),str) or not m['event']:raise ValueError('Invalid campaign mapping')
  if (m['objective']=='purchase') != (m['stage']=='live'):raise ValueError('Purchase is live; email/deposit/follower are prelaunch')
 config={k:config[k] for k in required}|{'currency':'USD','timezone':'Asia/Shanghai'}
 destination=Path(destination)
 if destination.exists():raise ValueError('Destination must not exist; existing projects are never overwritten')
 source=Path(__file__).resolve().parents[1]/'assets/dashboard-template'
 example=source/'.env.example'
 if not all(not line.strip() or line.startswith('#') or re.fullmatch(r'[A-Z_]+=',line) for line in example.read_text().splitlines()):
  raise ValueError("The example environment must contain only empty values")
 def ignore_local(folder,entries):
  return [n for n in entries if n in ('node_modules','.vercel','.git','.DS_Store') or (n.startswith('.env') and n!='.env.example') or n.endswith(('.pem','.key','.log'))]
 shutil.copytree(source,destination,ignore=ignore_local)
 for p in destination.rglob('*'):
  if p.is_file() and p.suffix in ['.js','.html','.css','.json']:
   s=p.read_text().replace('campaign_access',config['slug']+'_access').replace('campaign/dashboard.json',config['slug']+'/dashboard.json')
   if p.parent.name=='public':s=s.replace('Campaign',config['name']).replace('项目 · 项目数据报表',config['chineseName']+' · 项目数据报表').replace('<span>项目</span>','<span>'+escape(config['chineseName'])+'</span>')
   p.write_text(s)
 (destination/'project.json').write_text(json.dumps(config,ensure_ascii=False,indent=2)+'\n')
 for file in ['package.json','package-lock.json']:
  p=destination/file;data=json.loads(p.read_text());data['name']=config['slug']+'-dashboard'
  if file=='package-lock.json':data['packages']['']['name']=data['name']
  p.write_text(json.dumps(data,indent=2)+'\n')
 # The auth test mutates the cookie prefix to verify signature rejection.
 p=destination/'tests/access.test.js';p.write_text(p.read_text().replace('campaign_access',config['slug']+'_access'))
 return destination

if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--config',required=True);parser.add_argument('--output',required=True);args=parser.parse_args()
 try:
  print(initialize(json.loads(Path(args.config).read_text()),args.output))
 except (ValueError,KeyError,TypeError) as e:parser.error(str(e))
