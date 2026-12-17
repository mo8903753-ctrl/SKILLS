// Load in ego-browser nodejs. Scan only the active, already inspected page.
import {mkdir,writeFile,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const id=s=>createHash('sha256').update(s).digest('hex').slice(0,20)
function clean(raw){
  try{
    const u=new URL(raw)
    if(!/^https?:$/.test(u.protocol)||u.username||u.password) return
    u.hash=''
    for(const k of [...u.searchParams.keys()]) if(!/^(w|h|width|height|quality|q|fit|format|fm|dpr|auto|crop|v|version)$/i.test(k))u.searchParams.delete(k)
    if(/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}|token=|signature=/i.test(u.href))return
    return u.href
  }catch{}
}
export async function collect(page,{root,brand,hosts=[],videos=false,limit=100,offset=0}){
  if(!root.startsWith('/')||!brand) throw Error("absolute root and brand required")
  const source=clean(await page.url())
  if(!source)throw Error("use a public canonical page")
  const items=await page.evaluate(()=>{
    const found=new Map()
    function add(raw,type){
      if(!raw)return
      try{const u=new URL(raw,document.baseURI)
        if(/^https?:$/.test(u.protocol)) found.set(u.href,type)
      }catch{}
    }
    for(const el of document.querySelectorAll('img,picture source,video,video source,image')){
      const type=el.closest('video')?'video':'image'
      for(const s of [el.currentSrc,el.getAttribute('src'),el.dataset.src,el.dataset.original,el.getAttribute('href')])add(s,type)
      add(el.poster,'poster')
      for(const s of [el.srcset,el.dataset.srcset])if(s&&!s.startsWith('data:'))
        for(const p of s.split(/,\s+(?=\S)/))add(p.trim().split(/\s+/)[0],'image')
    }
    for(const el of document.querySelectorAll('body,body *'))
      for(const m of getComputedStyle(el).backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g))add(m[1],'background')
    return [...found]
  })
  const dir=root+'/raw'
  await mkdir(dir,{recursive:true})
  const rows=[]
  for(const [raw,type] of items.slice(offset,offset+limit)){
    const url=clean(raw)
    const key=id(raw)
    const row={brand,page:source,url:url||'',type,at:new Date().toISOString(),key}
    rows.push(row)
    if(!url||!hosts.includes(new URL(raw).host)||type==='video'&&!videos){row.status='review';continue}
    const file='raw/'+key+(type==='video'?'.mp4':'.bin')
    try{
      const out=root+'/'+file
      if(!await stat(out).then(x=>x.size>0).catch(()=>false)){
        const res=await page.fetch(raw,{credentials:'omit',redirect:'error',timeout:30000,saveAs:out})
        if(!res.ok)throw Error()
      }
      row.file=file; row.status='verify'
    }catch{row.status='failed'}
  }
  await writeFile(dir+'/'+id(brand+source)+'-'+offset+'-'+Date.now()+'.json',JSON.stringify(rows,null,2))
  return {total:items.length,examined:rows.length,hosts:[...new Set(rows.map(x=>x.url&&new URL(x.url).host))],saved:rows.filter(x=>x.file).length}
}
