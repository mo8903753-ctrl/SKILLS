#!/usr/bin/env python3
"""Offline delivery pack and browser audit checklist. Never deploys or contacts a host."""
import argparse
import hashlib
import json
import os
import re
import shutil
import tempfile
import time
import zipfile
from pathlib import Path
from urllib.parse import quote, urlsplit

ROOT = {"index.html","presenter.html","演讲稿.md","package.json","package-lock.json",
        "vercel.json","robots.txt"}
RESEARCH = {"research/market.html","research/economics.html"}
REQUIRED = ROOT | RESEARCH | {"src/data.js","tools/site.mjs","tools/build.mjs",
                            "assets/static/site.js","assets/static/site.css"}
IGNORE = {"node_modules","__pycache__","__macosx","coverage","dist","build","tmp",
          "logs","cache","private","secrets","credentials","backup","backups"}
EXCLUDED = {".log",".bak",".tmp",".swp",".old",".zip",".tar",".gz",".map",".pyc",
            ".p12",".pfx",".pem",".key",".crt",".ovpn",".sqlite",".db",".har"}
SENSITIVE = re.compile(r"(?i)(?:^|[._-])(?:credentials?|secret|password|token|api[_-]?key|id_rsa|id_ed25519|auth)(?:$|[._-])")
MEDIA = {"photo":{".png",".jpg",".jpeg",".webp",".avif"},"film":{".mp4",".webm"}}
PUBLIC = {"index.html","presenter.html","robots.txt"} | RESEARCH
ASSET_DIRS = {"photo","cases","media","model","film","type","static"}


def need(ok,msg):
    if not ok:
        raise ValueError(msg)


def digest(stream):
    h=hashlib.sha256()
    for chunk in iter(lambda:stream.read(1024*1024),b""):
        h.update(chunk)
    return h.hexdigest()


def sha(path):
    with path.open("rb") as f:
        return digest(f)


def contents(site):
    need(site.is_dir(),"SITE 应为项目根目录")
    files={}
    for top in [site/name for name in sorted(ROOT)] + [site/name for name in sorted(RESEARCH)]:
        need(not top.is_symlink() and top.resolve()==top and top.is_file(),"缺少项目根文件或研究附录，或存在软链")
        files[top.relative_to(site).as_posix()]=top
    for folder in ("src","tools","assets"):
        root=site/folder
        need(root.is_dir() and not root.is_symlink(),"需要本地 src、tools、assets 目录")
        for current,dirs,names in os.walk(root,onerror=raise_io):
            dirs[:]=sorted(d for d in dirs if not d.startswith(".") and d.lower() not in IGNORE)
            need(not any((Path(current)/d).is_symlink() for d in dirs),"目录中存在软链")
            for name in sorted(names):
                p=Path(current)/name
                if (name.startswith(".") or p.suffix.lower() in EXCLUDED or
                    name.endswith("~") or SENSITIVE.search(name) or ".env" in name.lower()):
                    continue
                key=p.relative_to(site).as_posix()
                need(not re.search(r"[\\\x00-\x1f]",key),"文件名包含不安全字符")
                need(not p.is_symlink() and p.is_file() and p.resolve()==p,"源码中存在软链或非常规文件")
                files[key]=p
    need(REQUIRED<=files.keys() and all(files[k].stat().st_size for k in REQUIRED),"缺少必要文件或构建结果为空")
    need(len({k.casefold() for k in files})==len(files),"文件名存在大小写冲突")
    raw=files["src/data.js"].read_text(encoding="utf-8").strip()
    prefix="export const data="
    need(raw.startswith(prefix) and "\n" not in raw,"data.js 必须为单行 JSON 导出")
    data=json.loads(raw[len(prefix):])
    need(isinstance(data,dict) and data.get("demo",False) is False,"演示项目不能打包或发布")
    wall=data.get("wall")
    need(isinstance(wall,list) and len(wall)==48,"必须正好有 48 个创意位置")
    ads={}
    ids=set()
    for i,item in enumerate(wall,1):
        need(isinstance(item,dict),"素材记录格式错误")
        ident=item.get("id")
        need(isinstance(ident,str) and ident.strip() and ident not in ids,"素材 ID 为空或重复")
        ids.add(ident)
        for role,exts in MEDIA.items():
            path=item.get(role)
            if role=="film" and path is None:
                continue
            need(isinstance(path,str) and path.startswith("assets/") and path in files and
                 Path(path).suffix.lower() in exts and files[path].stat().st_size,
                 "第 %d 个位置的素材路径、格式或大小异常"%i)
            ads["%02d/%s%s"%(i,role,Path(path).suffix.lower())]=path
    hashes={k:sha(p) for k,p in sorted(files.items())}
    need(len(set(hashes[k] for k in ads.values()))==len(ads),"存在重复素材文件")
    return files,ads,hashes


def raise_io(error):
    raise error


def archive(path,mapping,files,hashes):
    dirs={"assets/"+k+"/" for k in ASSET_DIRS} if path.name=="source.zip" else set()
    with zipfile.ZipFile(path,"x",compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for folder in sorted(dirs):
            z.writestr(folder,b"")
        for key,src in sorted(mapping.items()):
            z.write(files[src],key)
    with zipfile.ZipFile(path) as z:
        need(set(z.namelist())==set(mapping)|dirs and len(z.namelist())==len(mapping)+len(dirs),"压缩包目录不一致")
        for key,src in mapping.items():
            with z.open(key) as f:
                need(digest(f)==hashes[src],"归档后 SHA-256 不一致")


def write(path,content):
    path.write_text(content,encoding="utf-8")


def pack(out,files,ads,hashes):
    archive(out/"source.zip",{k:k for k in files},files,hashes)
    archive(out/"ads-48.zip",ads,files,hashes)
    shutil.copyfile(files["演讲稿.md"],out/"演讲稿.md")
    need(sha(out/"演讲稿.md")==hashes["演讲稿.md"],"演讲稿发生变化")
    write(out/"manifest.json",json.dumps({"source.zip":hashes,
          "ads-48.zip":{k:{"source":v,"sha256":hashes[v]} for k,v in ads.items()}},
          ensure_ascii=False,indent=2)+"\n")
    write(out/"delivery.md",f"""# 九项交付状态

| 交付项 | 当前核验结果 |
|---|---|
| 1. 线上互动站 | index.html 本地已归档，线上待核验 |
| 2. 演讲窗口 | presenter.html 本地已归档，联动待实测 |
| 3. 演讲稿.md | 已导出并核对文件哈希，逐章内容待核 |
| 4. 营销测算附录 | research/economics.html 本地已归档，切档待实测 |
| 5. 市场研究附录 | research/market.html 本地已归档，来源待核 |
| 6. 广告素材包 | ads-48.zip 已逐文件校验，48 张图片、{len(ads)-48} 条配套视频，内容与授权待核 |
| 7. 完整源码 | source.zip 已逐文件校验，共 {len(files)} 个文件，解包重建待核 |
| 8. GitHub 独立私仓 | 未查询，待核对可见性、授权及分支提交 |
| 9. Vercel | 未查询，待核对项目、部署状态、域名与提交 |

本表记录打包时状态。发布后另附实际核验记录。文件一致性检查不代表画面、交互或数据已验收。
""")


def checklist(out,files,hashes,url):
    u=urlsplit(url)
    need(u.scheme=="https" and u.hostname and not u.username and not u.password and
         u.path in ("","/") and not u.query and not u.fragment and
         re.fullmatch(r"[A-Za-z0-9.-]+(?::[0-9]+)?",u.netloc),"仅接受无凭据、无路径参数的 HTTPS 站点根地址")
    stamp=str(time.time_ns())
    entries=[]
    for k,h in hashes.items():
        parts=k.split("/")
        if k not in PUBLIC and not (len(parts)==3 and parts[0]=="assets" and parts[1] in ASSET_DIRS):
            continue
        need(files[k].stat().st_size,"存在空的站点文件")
        entries.append(dict(path=k,url=url.rstrip("/")+"/"+quote(k)+"?v="+stamp,
                            bytes=files[k].stat().st_size,sha256=h))
    write(out/"expected-live.json",json.dumps(entries,ensure_ascii=False,indent=2)+"\n")
    write(out/"live-check.md",f"""# 线上核验记录

计划检查 {len(entries)} 个公开文件。当前仅生成清单，尚未连接网站。

- [ ] 核对独立私仓的生产分支提交、Vercel Ready 部署对应提交与域名归属。
- [ ] 按宿主浏览器规则打开 {url.rstrip('/')}/?v={stamp}，核对最终域名与项目。
- [ ] 逐条比对 expected-live.json 的缓存穿透请求、状态、响应字节数与 SHA-256。记录全部差异和重试结果。
- [ ] 桌面及手机实际滚动，检查首屏、产品转场、导航、金额切换、48 位素材、视频和控制台错误。
- [ ] 从主站打开演讲窗口，双向切换并核对演讲稿。检查两份附录跳转、来源和返回参数。
- [ ] 写明日期、域名、提交、部署、浏览器、视口、差异、截图和未通过项。仅在全部对应证据齐备时标为线上通过。
""")


def run():
    cli=argparse.ArgumentParser(description=__doc__)
    sub=cli.add_subparsers(dest="cmd",required=True)
    for cmd in ("pack","verify-live"):
        p=sub.add_parser(cmd)
        p.add_argument("site",type=Path)
        p.add_argument("--out",type=Path,required=True)
        if cmd=="verify-live":
            p.add_argument("--url",required=True)
    args=cli.parse_args()
    try:
        site=args.site.resolve(strict=True)
        out=args.out.resolve()
        need(out!=site and site not in out.parents,"交付目录须位于站点外")
        need(not out.exists() or (out.is_dir() and not any(out.iterdir())),"请使用新的或空的交付目录")
        files,ads,hashes=contents(site)
        out.parent.mkdir(parents=True,exist_ok=True)
        with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
            stage=Path(tmp)/"result"
            stage.mkdir()
            if args.cmd=="pack":
                pack(stage,files,ads,hashes)
            else:
                checklist(stage,files,hashes,args.url)
            write(stage/"SHA256SUMS","".join(sha(p)+"  "+p.name+"\n" for p in sorted(stage.iterdir())))
            stage.replace(out)
        print("本地归档完成，未发布" if args.cmd=="pack" else "已生成核验清单，未访问线上")
    except ValueError as e:
        cli.error("数据格式异常" if isinstance(e,(json.JSONDecodeError,UnicodeError)) else str(e))
    except (OSError,zipfile.BadZipFile,RuntimeError) as e:
        cli.error("文件读取、归档或校验失败 "+type(e).__name__)


if __name__=="__main__":
    run()
