import {data} from './data.js'
export {data}
export const goals=data.variants[0].scenarios.map(s=>s.target)
export const options=data.variants.map(v=>v.value)
export const optionName=v=>data.variants.find(x=>x.value===v)?.label||''
