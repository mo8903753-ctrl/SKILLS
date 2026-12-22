window.createProductGrip=el=>t=>{
  el.style.setProperty('--shift',Math.min(1,t*1.2));
  window.press3D?.(el,'inside',t);
}
