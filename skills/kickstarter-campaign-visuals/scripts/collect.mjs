// Scan an inspected Story or product section. No videos, player artwork or sidebars.
import {mkdir,writeFile,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const id=s=>createHash('sha256').update(s).digest('hex').slice(0,20)
function clean(raw){
  try{
    const u=new URL(raw)
    if(!/^https?:$/.test(u.protocol)||u.username||u.password) return
    u.hash=''
    for(const k of [...u.searchParams.keys()]) if(!/^(w|h|width|height|quality|q|fit|format|fm|dpr|auto|crop|v|version)$/i.test(k))u.searchParams.delete(k)
    if(/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}/i.test(u.href))return
    return u.href
  }catch{}
}
export async function collect(page,{root,brand,scope,section,hosts=[],limit=60,offset=0}){
  if(!root?.startsWith('/')||!brand||!scope?.trim()||!section)throw Error('须指定项目绝对路径、品牌、正文选择器和章节')
  if(!Number.isInteger(offset)||offset<0||!Number.isInteger(limit)||limit<1)throw Error('检查分页')
  const source=clean(await page.url())
  if(!source)throw Error('仅使用公开规范页')
  const items=await page.evaluate(selector=>{
    const roots=document.querySelectorAll(selector)
    if(roots.length!==1||[document.body,document.documentElement].includes(roots[0]))throw Error('请定位唯一的正文容器')
    const found=new Map()
    function add(raw,type){
      if(!raw)return
      try{const u=new URL(raw,document.baseURI)
        if(/^https?:$/.test(u.protocol)&&!found.has(u.href)&&!/[.](mp4|webm|mov|m3u8|m4v)$|(?:video[-_]?poster|ytimg[.]com|vimeocdn[.]com|video[-_]?thumb)/i.test(u.host+u.pathname))found.set(u.href,type)
      }catch{}
    }
    for(const el of [roots[0],...roots[0].querySelectorAll('*')]){
      if(el.closest('video,audio,iframe,aside,nav,[role="complementary"],[data-video-id],[class*="video-player"],[class*="video_player"],[class*="recommendation"],[class*="video-poster"]'))continue
      if(el.matches('img,picture source,image')){
        for(const s of [el.currentSrc,el.getAttribute('src'),el.dataset.src,el.dataset.original,el.getAttribute('href')])add(s,'image')
        for(const s of [el.srcset,el.dataset.srcset])if(s&&!s.startsWith('data:'))
          for(const p of s.split(/,\s+(?=\S)/))add(p.trim().split(/\s+/)[0],'image')
      }
      for(const m of getComputedStyle(el).backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g))add(m[1],'background')
    }
    return [...found]
  },scope)
  const dir=root+'/raw'
  await mkdir(dir,{recursive:true})
  const rows=[]
  for(const [raw,type] of items.slice(offset,offset+limit)){
    const url=clean(raw),key=id(raw)
    const row={brand,section,position:offset+rows.length+1,page:source,url:url||'',type,at:new Date().toISOString(),key}
    rows.push(row)
    if(!url||!hosts.includes(new URL(raw).host)){row.status='review';continue}
    const file='raw/'+key+'.bin'
    try{
      const out=root+'/'+file
      if(!await stat(out).then(x=>x.size>0).catch(()=>false)){
        const res=await page.fetch(raw,{credentials:'omit',redirect:'error',timeout:30000,saveAs:out})
        if(!res.ok)throw Error()
      }
      row.file=file;row.status='verify'
    }catch{row.status='failed'}
  }
  await writeFile(dir+'/'+id(brand+source+section)+'-'+offset+'-'+Date.now()+'.json',JSON.stringify(rows,null,2))
  return {total:items.length,examined:rows.length,hosts:[...new Set(rows.map(x=>x.url&&new URL(x.url).host))],saved:rows.filter(x=>x.file).length}
}
