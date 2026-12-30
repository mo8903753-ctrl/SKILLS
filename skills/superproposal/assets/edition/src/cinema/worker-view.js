// Keep the same resolution and features on platforms without OffscreenCanvas.
import {projection} from './projection.js'
import {mediaPath} from '../core/ui.js'
export function previewRig(source,api,make,model,inputs){
 let canvas=source,worker=null,renderer=null,buffer=null,order=0,inflight=false,warmed=false,destroyed=false,handle=0
 const allowed=!!globalThis.Worker&&!!globalThis.OffscreenCanvas&&!!source.transferControlToOffscreen&&location.protocol!=='file:'&&document.documentElement.dataset.worker
 function stop(){
   const w=worker
   if(w){w.onmessage=w.onerror=null;w.terminate();worker=null}
   inflight=warmed=false
 }
 function recover(){
   if(destroyed||renderer)return
   stop()
   const copy=source.cloneNode(false)
   copy.removeAttribute('width');copy.removeAttribute('height')
   copy.classList.remove('is-rendered')
   if(canvas.isConnected)canvas.replaceWith(copy)
   canvas=copy
   renderer=projection(copy,api,make)
   if(buffer?.view)renderer.frame(buffer)
 }
 function start(){
   if(!allowed){renderer=projection(canvas,api,make);return}
   try{
    const workerURL=new URL(document.documentElement.dataset.worker,document.baseURI)
    const library=new URL(document.documentElement.dataset.graphics,document.baseURI).href
    const modelURL=new URL(mediaPath(model),document.baseURI).href
    worker=new Worker(workerURL,{name:'Product studio'})
    const off=canvas.transferControlToOffscreen()
    worker.onmessage=e=>{
      if(destroyed)return
      if(e.data.retry){recover();return}
      if(e.data.init)warmed=true
      inflight=false
      if(e.data.rendered&&!canvas.classList.contains('is-rendered')){
         canvas.classList.add('is-rendered')
         canvas.dataset.renderer='offscreen'
      }
      if(e.data.order!==order)transmit()
    }
    worker.onerror=e=>{e.preventDefault();recover()}
    worker.postMessage({type:'open',canvas:off,modelURL,library},[off])
   }catch{recover()}
 }
 function transmit(){
    if(!worker||!warmed||inflight||!buffer?.view)return
    const dpr=Math.min(window.devicePixelRatio||1,2,Math.sqrt(4147200/(buffer.w*buffer.h)))
    inflight=true
    worker.postMessage({type:'frame',state:buffer,order,inputs,dpr})
 }
 function frame(s){
   if(destroyed)return
   buffer=s
   if(renderer){renderer.frame(s);return}
   if(!s.view){
     if(worker&&!handle)handle=setTimeout(()=>{
       handle=0
       if(!destroyed&&!buffer?.view&&worker){
          stop()
          const fresh=canvas.cloneNode(false)
          fresh.classList.remove('is-rendered')
          fresh.removeAttribute('data-renderer')
          canvas.replaceWith(fresh)
          canvas=fresh
       }
     },30000)
     return
   }
   if(handle){clearTimeout(handle);handle=0}
   if(!worker)start()
   order++;transmit()
 }
 function dispose(){
   if(destroyed)return
   destroyed=true;clearTimeout(handle)
   stop();renderer?.dispose();buffer=null
 }
 api.signal.addEventListener('abort',dispose,{once:true})
 return {frame,dispose,resize(){renderer?.resize()}}
}
