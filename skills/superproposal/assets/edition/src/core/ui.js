import {data,options,optionName} from '../settings.js'
import {plans, money} from '../model/finance.js'
export const chapters=['方案概览','首发策略','定价与组合','目标与预算','传播与获客','执行与资源']
export const mainIDs=['cover','product','pricing','targets','reach','execution']
export const tones=['#0d3acd','#a7c7fc','#cdc0fb','#0d3acd','#ff7949','#bfcdc9']
export const ns=n=>String(n).padStart(2,'0')
export const ringArrow=(angle=0)=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" style="--turn:${angle}deg" class="dir"><path d="M3 12h17m-7-7 7 7-7 7" stroke="currentColor" stroke-width="2.15" stroke-linecap="square" stroke-linejoin="miter"/></svg>`
export const plus='<svg class="plus" aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M2 10H18M10 2V18" stroke="currentColor" stroke-width="2"/></svg>'
export const asset=(file,alt='',cls='',more='')=>`<img class="${cls}" src="${file.startsWith('assets/')?file:'assets/'+file}" decoding="async" alt="${alt}" ${more}>`
export const photo=(file,alt='',cls='',more='loading="lazy"')=>asset('photo/'+file+'.webp',alt,cls,more)
export const wordmark=()=>asset('photo/madspace.png','MadSpace','mad-logo')
export const film=(name,alt='',cls='')=>`<video muted loop playsinline preload="none" data-film="assets/film/${name}.mp4" data-poster="assets/photo/${name}.webp" class="${cls}" aria-label="${alt}"></video>`
export const source=(href,copy)=>`<a class="source-link" href="${href}" target="_blank" rel="noopener noreferrer">${copy} <span>↗</span></a>`
export const tag=(ch,copy)=>`<div class="strap"><span>${ns(ch)}&nbsp;&nbsp; / &nbsp;&nbsp;${chapters[ch]}</span>${copy?`<span>${copy}</span>`:''}</div>`
export const chapterTag=(ch)=>`<span class="chapter-label">${ns(ch)}. &nbsp;${chapters[ch]}</span>`
export const targetButtons=p=>`<div class="tier-switch" role="group" aria-label="选择销售目标">${plans.map(r=>`<button type="button" data-target="${r.target}" aria-pressed="${p.target===r.target}"><b>目标 ${money(r.target)}</b><span>营销预算 ${money(r.marketing)}</span></button>`).join('')}</div>`
export const daysButtons=p=>options.length<2?'':`<div class="span-switch" role="group" aria-label="${data.variable}">${options.map(d=>`<button type="button" data-days="${d}" aria-pressed="${d===p.days}">${optionName(d)}</button>`).join('')}</div>`
export const clip=(s)=>`<span class="flip-copy"><span>${s}</span><span aria-hidden="true">${s}</span></span>`
export const nextButton=(id,title)=>`<a class="next-button" href="#${id}">${clip(title)}${ringArrow()}</a>`
export const hero=(id,ch,name,art,length,opts={})=>({id,ch,name,art,length, ...opts})
export const spread=(id,ch,name,html,cls='',options={})=>({id,ch,name,html,cls,...options})
export function pagesIndex(pages){
  return pages.flatMap(page=>[{id:page.id,ch:page.ch,name:page.name,section:page.id,spot:page.spot||0},...(page.parts||[]).map(([id,name,spot])=>({id,name,spot,ch:page.ch,section:page.id}))])
}
export const story=(heading,intro,body,eyebrow='',extra='')=>`<div class="story-side">${eyebrow?`<div class="chapter-label">${eyebrow}</div>`:''}<h2>${heading}</h2><p>${intro}</p>${extra}</div><div class="story-main">${body}</div>`
export const collapsible=(name,content)=>`<details class="fold"><summary>${name}${plus}</summary><div class="fold-body">${content}</div></details>`
export function rows(head,data,cls=''){
  return `<div class="table-wrap ${cls}" tabindex="0" role="region" aria-label="${head[0]}明细" data-lenis-prevent-horizontal><table class="report-table"><thead><tr>${head.map(n=>`<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${data.map(row=>`<tr${row.className?' class="'+row.className+'"':''}>${(row.cells||row).map((v,i)=>i===0?`<th scope="row">${v}</th>`:`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}
export const known={
 product:'research/market.html',price:'research/market.html',press:'research/market.html',fees:'research/economics.html'
}
export const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n))
export const fade=(a,b,p)=>{const t=clamp((p-a)/(b-a));return t*t*(3-2*t)}
export const lerp=(a,b,t)=>a+(b-a)*t
export const bell=(a,b,c,d,p)=>fade(a,b,p)*(1-fade(c,d,p))
export const cycle=(n,m)=>((n%m)+m)%m
export const ease=t=>1-Math.pow(1-clamp(t),3)
export function on(el,topic,fn,signal,settings={}){el?.addEventListener(topic,fn,{signal,...settings})}
export function set(el,props){for(const [k,v] of Object.entries(props))if(el.style[k]!==v)el.style[k]=v}
let composing=0
export function duringMarkup(fn){
  composing++
  try{return fn()}finally{composing--}
}
export function mediaPath(url){return (!composing&&globalThis.__MEDIA__?.[url]) || url}
export function materialize(view,cover=false){
  const src=cover?'img[data-asset].flight-poster':'img[data-asset]'
  for(const item of view.querySelectorAll(src)){
    const path=item.dataset.asset
    if(!path)continue
    item.loading='eager'
    item.decoding='async'
    item.src=mediaPath(path)
    item.removeAttribute('data-asset')
  }
}
export const framePath=(name)=>mediaPath('assets/photo/'+name+'.webp')
export function mix(id,list,attr){return list.map((e,i)=>`<button type="button" ${attr}="${i}" aria-pressed="${i===0}">${e}</button>`).join('')}
