// HTML image and canvas uploads may force a long GPU readback. Prepare
// full-resolution RGBA on a worker. Share one worker across concurrent jobs
// and release it after the last transfer. A missing worker is not fatal.
let worker,sequence=0
const jobs=new Map()
function copy(){
 self.onmessage=({data:{id,image,flip}})=>{
   try{
     const w=image.width,h=image.height
     const canvas=new OffscreenCanvas(w,h)
     const ctx=canvas.getContext('2d',{willReadFrequently:true})
     if(flip){ctx.translate(0,h);ctx.scale(1,-1)}
     ctx.drawImage(image,0,0)
     const bytes=ctx.getImageData(0,0,w,h).data.buffer
     self.postMessage({id,w,h,bytes},[bytes])
   }catch{self.postMessage({id})}
   finally{image.close()}
 }
}
function finish(id,data){
 const job=jobs.get(id)
 if(!job)return
 clearTimeout(job.timer)
 jobs.delete(id)
 job.done(data)
 if(!jobs.size){worker?.terminate();worker=null}
}
function start(){
 if(worker)return
 const url=URL.createObjectURL(new Blob(['('+copy.toString()+')()'],{type:'text/javascript'}))
 try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
 worker.onmessage=({data:{id,w,h,bytes}})=>{
   finish(id,bytes?{width:w,height:h,data:new Uint8Array(bytes)}:null)
 }
 worker.onerror=event=>{
   event.preventDefault()
   for(const id of jobs.keys())finish(id,null)
 }
}
export async function preparePixels(image,flip=true){
 if(!globalThis.OffscreenCanvas||!globalThis.Worker||!globalThis.createImageBitmap)return null
 let bitmap
 try{
   bitmap=await createImageBitmap(image)
   start()
   return new Promise(done=>{
     const id=++sequence
     jobs.set(id,{done,timer:setTimeout(()=>finish(id,null),4500)})
     try{worker.postMessage({id,image:bitmap,flip},[bitmap])}
     catch{bitmap.close();finish(id,null)}
   })
 }catch{bitmap?.close();return null}
}
export function pixelsForTexture(texture,pixels){
 if(!pixels)return
 texture.image=pixels
 texture.flipY=false
 texture.isDataTexture=true
}
