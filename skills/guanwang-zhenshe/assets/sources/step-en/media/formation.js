window.initFormation=el=>t=>{
  el.style.setProperty('--night',1);el.style.setProperty('--intro',t)
  el.classList.toggle('art',t<.18)
  if(t<1.85)window.press3D?.(el,'home',t)
}
