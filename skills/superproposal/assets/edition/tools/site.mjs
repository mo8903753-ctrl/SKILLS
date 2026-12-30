import {mkdir,copyFile,readdir,stat} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const target=path.resolve(process.cwd(),process.argv[2]||'public')
if(target===root||root.startsWith(target+path.sep))throw Error('Set the export to an empty output directory')
await mkdir(target,{recursive:true})
const entries=['index.html','presenter.html','robots.txt','research/market.html','research/economics.html']
for(const sub of ['photo','cases','media','model','film','type','static']){
  const parent='assets/'+sub
  const list=await readdir(path.join(root,parent),{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT')return [];throw e})
  for(let item of list){
    if(item.name.startsWith('.')||!item.isFile())continue
    if(!/\.(?:webp|png|mp4|jpe?g|glb|woff2|svg|css|js|txt)$/i.test(item.name))throw Error('Unexpected asset '+item.name)
    const key=parent+'/'+item.name
    entries.push(key)
  }
}

let bytes=0
await Promise.all(entries.map(async name=>{
   const from=path.join(root,name),to=path.join(target,name)
   await mkdir(path.dirname(to),{recursive:true})
   const v=await stat(from)
   if(v.size===0)throw Error('Empty file '+name)
   await copyFile(from,to)
   bytes+=v.size
}))
console.log('Superproposal',entries.length,'files',Math.round(bytes/1048576*10)/10,'MiB')
