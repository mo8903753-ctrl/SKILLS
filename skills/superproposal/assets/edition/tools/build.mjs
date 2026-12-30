import fs from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {build,transform} from 'esbuild'
import {packedWorld} from './pack-map.mjs'
import {graphics} from './gpu-bundle.mjs'
import {product} from '../src/product/identity.js'
import {data,optionName,goals,options} from '../src/settings.js'
import {research} from './research.mjs'
import {plans} from '../src/model/finance.js'
import {getReport,markupFor} from '../src/report.js'
import {notesFor} from '../src/notes.js'
import {pagesIndex} from '../src/core/ui.js'
import {mastHTML} from '../src/core/mast.js'
import {transcript} from './transcript.mjs'
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'))
const plan=plans[0],pages=getReport(plan),items=pagesIndex(pages),notes=notesFor(items,plan)
const text=path=>fs.readFile(path,'utf8'),write=(path,s)=>fs.writeFile(path,s)
const hash=b=>createHash('sha256').update(b).digest('hex').slice(0,10)
const target=['safari16','chrome105','firefox110']
const scripts=async (name,kind='core')=>{let r=await build({plugins:[packedWorld],entryPoints:['src/'+kind+'/'+name+'.js'],target,bundle:true,metafile:true,format:'iife',legalComments:'inline',minify:true,write:false,charset:'utf8'});if(Object.keys(r.metafile.inputs).some(k=>k.includes('node_modules/three/')))throw Error('Three leaked into the first view')
 return {code:r.outputFiles[0].text,imports:Object.keys(r.metafile.inputs)}}
let files=['core/foundation.css','core/mast.css']
for(let dir of ['art','chapters','cinema'])files.push(...(await fs.readdir('src/'+dir)).filter(n=>n.endsWith('.css')&&!['sheets.css','stress.css','media.css','budget.css','atlas.css','volume.css','portal.css','dispatch.css','prism.css','editions.css','vault.css','vortex.css','dive.css','audience.css','pairing.css','weave.css'].includes(n)).sort().map(n=>dir+'/'+n))
files.push('core/transitions.css','core/adapt.css','core/refine.css','core/opening.css','core/reading-type.css')
// Keep the 1920 × 1080 composition when one browser pixel equals one projector pixel.
// Layout lengths scale against the shorter axis. Media queries, hairlines and physical
// gallery projections must keep their original pixel coordinates.
function displaySizes(sheet){
  return sheet.replace(/([^{}]+)\{([^{}]*)\}/g,(rule,selector,body)=>{
    if(/@font-face|\.room (?:\[data-art\]|\.room-plaque|\.near-side)|\.room-plaque/.test(selector))return rule
    if(selector.trim().endsWith('html:root'))return rule
    const declarations=body.replace(/url\([^)]*\)|"[^"]*"|'[^']*'|(?:\d*\.)?\d+px\b/g,value=>{
      const pixels=Number(value.slice(0,-2))
      if(!Number.isFinite(pixels)||pixels<=8)return value
      return (pixels/16)+'rem'
    })
    return selector+'{'+declarations+'}'
  })
}
let css=(await Promise.all(files.map(n=>text('src/'+n)))).map(displaySizes).join('\n')
const minspace=async s=>(await transform(s,{loader:'css',charset:'utf8',minifyWhitespace:true,legalComments:'inline'})).code
const [app,pres,theme,job]=await Promise.all([scripts('engine'),scripts('presenter'),text('src/core/presenter.css'),scripts('pilot','cinema')])
const js=app.code,speaker=pres.code,worker=job.code
const gpu=await graphics(target,new Set([...app.imports,...job.imports]))
css=await minspace(css)
const pat=(html,values)=>html.replace(/%%([A-Z]+)%%/g,(m,k)=>values[k]??m)
const coverSet=product.posters?.map((src,i)=>src+' '+[888,1215,1818][i]+'w').join(', ')
const critical=await minspace((await Promise.all(['core/foundation.css','core/mast.css','cinema/flight.css','core/opening.css'].map(n=>text('src/'+n)))).map(displaySizes).join('\n').replaceAll('url(../type/','url(assets/type/'))
const textEdition=notes.map((n,i)=>`<article id="read-${n.id}"><h2>${String(i+1).padStart(2,'0')}　${n.title}</h2><p>${n.text}</p></article>`).join('')
const fallback=`<noscript><style>#mast,.flight-base,.flight-copy a,.flight-track,.flight-rotate,.flight-math{display:none!important}#cover{height:100svh}#overview{display:none}article[id^=read-]{font:18px/1.65 system-ui;max-width:48em;margin:2em auto;padding:0 6vw}article[id^=read-] h2{font-size:1.35em}</style>${textEdition}</noscript>`
const full=pat(await text('src/index.tmpl'),{
 TITLE:data.product+' '+data.heading,
 WORKER:'assets/static/pilot.js?v='+hash(worker),
 GRAPHICS:'assets/static/stage.js?v='+hash(gpu),
 PRELOAD:'',
 COVERPRELOAD:`<link rel="preload" href="${product.poster}" as="image" ${coverSet?'imagesrcset="'+coverSet+'" imagesizes="'+product.posterSizes+'"':''} fetchpriority="high">`,
 CSS:`<style id="report-theme">${critical}</style>\n<link id="report-style" rel="stylesheet" media="print" href="assets/static/site.css?v=${hash(css)}" onload="this.media='all'">`,
 MAST:mastHTML(items),REPORT:markupFor(pages.slice(0,2),plan),FALLBACK:fallback,JS:`<script async fetchpriority="low" src="assets/static/site.js?v=${hash(js)}"></script>`})
const speakerFonts=(await text('src/core/foundation.css')).split('\n')
  .filter(line=>/^@font-face\{font-family:(Book|Hans|Grotesk);/.test(line))
  .join('\n').replaceAll('url(../type/','url(assets/type/')
const presenter=pat(await text('src/core/presenter.tmpl'),{BRAND:data.product,GOALS:goals.map(v=>`<option value="${v}">${v.toLocaleString('en-US')}</option>`).join(''),HIDE:options.length===1?'hidden':'',VARIABLE:data.variable,OPTIONS:options.map(v=>`<option value="${v}">${optionName(v)}</option>`).join(''),CSS:speakerFonts+theme,SCRIPT:speaker})
await fs.mkdir('assets/static',{recursive:true})
await Promise.all([write('index.html',full),write('presenter.html',presenter),write('assets/static/site.css',css),write('assets/static/stage.js',gpu),write('assets/static/pilot.js',worker),write('assets/static/site.js',js),write('演讲稿.md',transcript(notes,plan.target,plan.days))])
console.log('Compiled',pages.length,'sections,',items.length,'topics,',Math.round(js.length/1024),'kB script,',Math.round(css.length/1024),'kB CSS.')


await research(data)
