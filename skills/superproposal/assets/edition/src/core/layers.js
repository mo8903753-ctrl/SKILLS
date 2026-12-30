// Back closes one layer of an open original, or its zoom, before leaving a topic.
// Keep the URL shareable: the history metadata only stores local presentation state.
export function makeLayers(root,settle){
  const old=new Map()
  let depth=0,serial=0,key=0,turning=false,popping=0,lastInteraction=null,needsSync=false
  const tracked='dialog.goal-detail,dialog.pw-view,dialog.atl-modal,dialog.ca-modal,dialog.price-notes,dialog.room-zoom,dialog.plan-compare,dialog.kbc-view'
  const enlarged=d=>d.matches('.ca-zoom,.atl-full')
  const level=()=>{
    const dialog=root.querySelector('dialog[open]')
    return dialog?.matches(tracked)?(enlarged(dialog)?2:1):0
  }
  const cancel=d=>d.dispatchEvent(new Event('cancel',{cancelable:true}))
  const observer=new MutationObserver(sync)
  function bind(){
    for(const [k,v] of old)if(!v.view?.isConnected)old.delete(k)
    if(!lastInteraction?.isConnected)lastInteraction=null
    observer.disconnect()
    for(const d of root.querySelectorAll(tracked)){
      observer.observe(d,{attributes:true,attributeFilter:['open','class']})
    }
    sync()
  }
  window.addEventListener('click',e=>{
    if(turning||depth||!root.contains(e.target))return
    lastInteraction=e.target.closest('button,a')
  },true)
  function sync(){
    if(turning||popping){needsSync=true;return}
    const d=level()
    if(d===depth)return
    const view=root.querySelector('dialog[open]')
    if(d>depth){
      if(!depth){
        settle()
        key=++serial
        old.set(key,{view,trigger:lastInteraction})
        if(old.size>14)old.delete(old.keys().next().value)
      }
      try{
        while(depth<d){
          history.pushState({reportLayer:key,level:depth+1},'',location.href)
          depth++
        }
      }catch{depth=0}
      return
    }
    const by=depth-d
    depth=d
    if(history.state?.reportLayer===key&&by>0){
      popping=by
      try{history.go(-by)}catch{popping=0}
    }
  }
  function back(event){
    if(popping){
      popping=0
      if(!depth)settle()
      if(needsSync){needsSync=false;queueMicrotask(sync)}
      return true
    }
    const target=event.state?.level||0, next=event.state?.reportLayer
    if(!depth&&!target)return false
    turning=true
    try{
      if(target&&old.has(next)){
        key=next
        const {view,trigger}=old.get(next)
        if(!view?.open&&view?.isConnected&&trigger?.isConnected)trigger.click()
        if(view?.open){
          if(target===1&&enlarged(view))cancel(view)
          if(target===2&&!enlarged(view))view.querySelector('[data-expand],.ca-size')?.click()
        }
      }else if(depth){
        const d=root.querySelector('dialog[open]')
        if(d){cancel(d);if(d.open)cancel(d)}
      }
      depth=level()
    }finally{turning=false}
    return true
  }
  return {bind,back}
}
