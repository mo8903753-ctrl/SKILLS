// A single, non-blocking Three.js bundle shared by desktop, mobile and the offline build.
let pending
const resolveStage=()=>globalThis.AtlasStage
export function ready3d(){
  const stage=resolveStage()
  if(!stage)throw Error('Projection library unavailable')
  return stage
}
export function loadStage(){
  const live=resolveStage()
  if(live)return Promise.resolve(live)
  if(pending)return pending
  pending=new Promise((resolve,reject)=>{
    let inline=document.getElementById('atlas-stage-source')
    const script=document.createElement('script')
    const finish=()=>{
      const kit=resolveStage()
      if(kit)resolve(kit)
      else reject(new Error('Could not read the 3D library'))
    }
    if(inline){
      script.text=inline.textContent
      document.head.append(script)
      finish()
      if(resolveStage())inline.textContent=''
      script.remove()
    }else{
      script.async=true
      script.src=document.documentElement.dataset.graphics||'assets/static/stage.js'
      script.onload=finish
      script.onerror=()=>reject(new Error('3D library unavailable'))
      document.head.append(script)
    }
  }).catch(err=>{pending=null;throw err})
  return pending
}
// A generation guard prevents a late download mounting into a slide replaced by a plan change.
export function mountWhenReady(prepare,signal){
  let inner=null,dead=false,args=null,attempts=0,loading=false,failed=0
  const start=()=>{
    if(dead||signal.aborted||inner||loading)return
    loading=true
    loadStage().then(()=>{
      if(dead||signal.aborted)return
      inner=prepare()||{}
      inner.resize?.()
      if(args)inner.frame?.(...args)
    }).catch(err=>{
      failed=performance.now();attempts++
      if(attempts===2)console.warn(err.message)
    }).finally(()=>{loading=false})
  }
  function dispose(){
    if(dead)return
    dead=true
    inner?.dispose?.();inner=null;args=null
  }
  signal.addEventListener('abort',dispose,{once:true})
  if(resolveStage()){try{inner=prepare()||{}}catch{start()}}
  else start()
  return {dispose,resize(){inner?.resize?.()},frame(...state){
    if(inner){inner.frame?.(...state);return}
    args=state
    if(!loading&&attempts<3&&performance.now()-failed>1500)start()
  }}
}
const contexts=new Set()
export function projection(canvas,api,make){
  let disposed=false,resource=null,renderer=null,kit=null,broken=false,init=false,tries=0
  let dirty=true,latest=null,shown=false,highTimer=0,watcher,asleep=false
  const flag=state=>{
    if(shown===state)return
    shown=state
    canvas.classList.toggle('is-rendered',state)
  }
  function size(){
    if(!renderer||!dirty)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(w<1||h<1)return
    dirty=false
    const unit=Math.min(window.devicePixelRatio||1,2,Math.sqrt(4147200/(w*h)))
    renderer.setDrawingBufferSize(w,h,unit)
    resource?.resize?.(w,h,unit)
  }
  function wake(){
    if(!kit||broken||renderer||disposed||api.signal.aborted||!canvas.isConnected)return
    let gl
    try{
      gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,powerPreference:'high-performance'})
      if(!gl){broken=true;canvas.dataset.fallback='true';return}
      if(gl.isContextLost()){gl.getExtension('WEBGL_lose_context')?.restoreContext();return}
      renderer=new kit.T.WebGLRenderer({canvas,context:gl,alpha:true,premultipliedAlpha:true,antialias:true,powerPreference:'high-performance'})
      renderer.setClearColor(0,0)
      size()
      resource=make({...kit,renderer,canvas})||{}
      contexts.add(canvas)
      canvas.dataset.stage='ready'
      dirty=true;asleep=false
      if(latest?.view)render(latest)
    }catch(err){
      broken=true
      canvas.dataset.fallback='true'
      console.error('Stage setup',err.message)
      release()
    }
  }
  function begin(){
    if(disposed||init||broken)return
    init=true
    loadStage().then(k=>{
      kit=k
      if(!disposed&&!asleep)wake()
    }).catch(()=>{if(++tries<3&&!disposed)setTimeout(()=>{init=false;begin()},1400)})
  }
  function release(){
    clearTimeout(highTimer);highTimer=0
    if(!renderer)return
    resource?.dispose?.();resource=null
    renderer.dispose();renderer=null;dirty=true
    contexts.delete(canvas)
    flag(false)
  }
  function render(state){
    if(!resource||!renderer||broken)return
    size()
    if(!dirty){
      const ok=resource.render?.(state)
      if(ok!==false)flag(true)
    }
  }
  function frame(state){
    if(disposed||broken)return
    latest=state
    if(!state.view){
      if(renderer&&!highTimer)highTimer=setTimeout(()=>{
        highTimer=0
        if(!latest?.view&&!disposed){asleep=true;release()}
      },14000)
      return
    }
    if(highTimer){clearTimeout(highTimer);highTimer=0}
    if(!renderer&&kit){wake();return}
    render(state)
  }
  function resize(){dirty=true}
  function dispose(){
    if(disposed)return
    disposed=true;watcher?.disconnect()
    release();latest=null
  }
  if(typeof ResizeObserver==='function'){
    watcher=new ResizeObserver(resize)
    watcher.observe(canvas)
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();release();asleep=true},{signal:api.signal})
  canvas.addEventListener('webglcontextrestored',()=>{if(latest?.view)wake()},{signal:api.signal})
  api.signal.addEventListener('abort',dispose,{once:true})
  begin()
  return {frame,resize,dispose}
}
