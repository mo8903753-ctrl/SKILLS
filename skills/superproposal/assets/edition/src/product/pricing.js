import {data} from '../settings.js'
const list=data.competitors.map((c,i)=>[c.name,c.price,c.terms,c.url,c.label||c.name,'rival-'+i])
const split=Math.max(1,list.length-2)
export const pricing={coverage:data.market+' · 同类产品',sameTerm:list.slice(0,split),other:list.slice(split),reason:data.priceNote,audit:data.asOf,captions:data.captions}
