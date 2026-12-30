// Independent render thread. Its output has the same lights and camera as the main-thread renderer.
import {flyModel} from './flight.js'
let renderer,subject,canvas,T,gl
const control={yaw:0,pitch:0,cut:0}
function setup(job){
  importScripts(job.library)
  const graphics=self.AtlasStage
  T=graphics.T
  canvas=job.canvas
  const params={alpha:true,premultipliedAlpha:true,antialias:true,powerPreference:'high-performance'}
  gl=canvas.getContext('webgl2',params)
  if(!gl)throw Error('WebGL2')
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();self.postMessage({retry:true})})
  renderer=new T.WebGLRenderer({...params,context:gl,canvas})
  renderer.setClearColor(0,0)
  subject=flyModel({...graphics,renderer,canvas,modelURL:job.modelURL,onFault:()=>self.postMessage({retry:true})},control)
}
let last=''
self.onmessage=e=>{
 const job=e.data
 try{
   if(job.type==='open'){setup(job);self.postMessage({init:true});return}
   if(job.type==='close'){subject?.dispose();renderer?.dispose();self.close();return}
   if(job.type==='frame'&&subject){
      const {state,inputs,dpr}=job
      const key=state.w+':'+state.h+':'+dpr
      if(key!==last){last=key;renderer.setDrawingBufferSize(state.w,state.h,dpr)}
      Object.assign(control,inputs)
      const seen=subject.render(state)
      self.postMessage({rendered:seen,clock:state.t,order:job.order})
   }
 }catch(err){
   self.postMessage({retry:true,reason:String(err.name||'Worker')})
 }
}
