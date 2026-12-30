// Keep the speaker's bookmarks usable when adjoining business topics share a scene.
const aliases=new Map(Object.entries({
  receipts:'operations',market:'pricing','market-dive':'pricing',rewards:'pricing',prism:'pricing',
  weave:'orders',volume:'expenses',portal:'gantt',window:'gantt',demo:'creative',family:'album',pairing:'audiences','matrix-table':'matrix',dispatch:'shipment',
  editions:'creators',vault:'case-list',cases:'case-list','wearable-cases':'case-list',
  'motion-cases':'case-list',vortex:'brief'
}))
export const topic=id=>aliases.get(id)||id
export const routeHash=()=>location.hash.slice(1).split('?')[0]
export function caseChoice(query,id=routeHash()){
  const n=Number(query.get('case'))
  if(Number.isInteger(n)&&n>=1&&n<=8)return n-1
  if(id==='wearable-cases')return 3
  if(id==='motion-cases')return 6
  return null
}
export function updateLinks(html){
  return html.replace(/href="#([a-z-]+)"/g,(match,id)=>aliases.has(id)?'href="#'+topic(id)+'"':match)
}
