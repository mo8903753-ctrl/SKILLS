#!/usr/bin/env python3
"""Install into a client skills directory, without overwriting a prior version."""
import argparse,shutil,sys,subprocess
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('--skills-dir',type=Path,default=Path.home()/'.agents/skills')
a=p.parse_args();root=Path(__file__).resolve().parents[1]
dest=a.skills_dir.expanduser().resolve()/'superproposal'
if dest.exists() or dest.is_symlink():p.error('目标已存在。为保护固定版本，请先核对当前安装，不自动覆盖。')
if root in dest.parents:p.error('不能安装到包内')
if any(f.is_symlink() for f in root.rglob('*')):p.error('安装包不允许软链')
shutil.copytree(root,dest,ignore=shutil.ignore_patterns('.git','__pycache__','.DS_Store','.venv','node_modules','*.pyc'))
print('已安装 superproposal。重新打开客户端会话后可调用。')
sys.exit(subprocess.run([sys.executable,'-B',str(dest/'scripts/doctor.py')]).returncode)
