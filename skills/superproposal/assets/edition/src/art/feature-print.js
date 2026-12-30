import {data} from '../settings.js'
import {asset,clamp,fade,lerp,mediaPath,ns,on,ringArrow} from '../core/ui.js'
const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const vertex=`attribute vec2 point;
varying vec2 uv;
void main(){gl_Position=vec4(point,0.,1.);uv=vec2(point.x,-point.y)*.5+.5;}`
// A two-pass photographic print: the moving insets sample a second exposure in register.
const fragment=`precision highp float;
varying vec2 uv;
uniform float clock, ratio, mixValue, mouse, roll;
uniform vec2 aim, imageRatios;
uniform sampler2D primaryImage, secondaryImage;
uniform vec4 pane[4];
float grain(vec2 q){return fract(52.982196*fract(dot(q,vec2(.06711056,.00583715))));}
float luma(vec3 c){return dot(c,vec3(.249,.65,.101));}
vec3 inks(float x) {
 vec3 a=vec3(.016,.034,.142), b=vec3(.018,.154,.728), c=vec3(.258,.416,.96);
 vec3 d=vec3(.750,.728,1.), e=vec3(1.,.718,.565), f=vec3(.985,.972,1.);
 vec3 v=mix(a,b,smoothstep(.055,.285,x));
 v=mix(v,c,smoothstep(.235,.525,x));
 v=mix(v,d,smoothstep(.475,.765,x));
 v=mix(v,e,smoothstep(.729,.902,x));
 return mix(v,f,smoothstep(.876,1.,x));
}
vec3 secondPrint(vec2 q,float lod){
 vec3 c=texture2D(secondaryImage,q,lod).rgb;
 float lum=luma(c);
 float mask=clamp((c.b-c.r)*3.4+.29,0.,1.);
 vec3 violet=mix(vec3(.13,.23,.92),vec3(.875,.77,1.),smoothstep(.1,.72,lum));
 vec3 peach=mix(vec3(.96,.28,.085),vec3(1.,.86,.73),smoothstep(.56,.89,lum));
 vec3 print=mix(peach,violet,mask);
 print=mix(vec3(.04,.094,.19),print,smoothstep(.13,.32,lum));
 return mix(print,c,.2);
}
vec2 cover(vec2 v,float sc,float ar){
 return (v-.5)*vec2(min(1.,ratio/ar),min(1.,ar/ratio))*sc+.5;
}
void main(){
 vec2 v=uv;
 float cr=clock*.18;
 vec2 pointer=vec2(aim.x*.045,aim.y*.043);
 vec2 base=cover(v,.96-.036*sin(cr)-roll*.14,imageRatios.x);
 base.x+=.014*sin(cr*.85)+pointer.x*(ratio>1.75?.3:1.)+.003;
 base.y+=.012*cos(.7*cr)+pointer.y*.24+roll*.03;
 vec2 fbase=cover(v,.9+.048*cos(.8*cr),imageRatios.y);
 fbase+=vec2(.018*sin(cr),.037*cos(cr*.94))+pointer*.52;
 vec3 nev=texture2D(primaryImage,base).rgb;
 float luminance=luma(nev);
 vec3 negative=inks(luminance);
 vec3 normal=mix(nev,negative,.65);
 vec2 dist=vec2((v.x-aim.x*.5-.5)*ratio,v.y-aim.y*.5-.5);
 float spot=(1.-smoothstep(.015,.585,length(dist)))*mouse;
 normal=mix(normal,mix(nev,vec3(luminance),.2),spot*.76);
 vec3 bloom=secondPrint(fbase,0.);
 float mot=clamp(mixValue*1.35-.16+.23*(fbase.x-.5),0.,1.);
 float changes=smoothstep(0.,1.,mot);
 vec3 finalColor=mix(normal,bloom,changes);
 float flt=0.;
 for(int i=0;i<4;i++){
   vec4 b=pane[i];
   vec2 l=v-b.xy;
   if(l.x>0.&&l.y>0.&&l.x<b.z&&l.y<b.w){
    vec2 c=b.xy+.5*b.zw;
    vec2 q=cover(c+(v-c)*.66,.88,imageRatios.y);
    q+=vec2(.077*cos(cr+float(i)*.74),.104*sin(cr+float(i)))+pointer*.38;
    vec3 veil=secondPrint(q,2.9);
    vec3 sil=texture2D(primaryImage,cover(c+(v-c)*.66,.88,imageRatios.x),2.3).rgb;
    float tonal=luma(sil);
    if (i==0) veil=mix(veil,vec3(.18,.40,.51)+tonal*.48,.88);
    if (i==1) veil=vec3(.115+.825*tonal);
    if (i==2) veil=mix(veil,mix(vec3(.92,.255,.075),vec3(1.,.9,.81),luma(veil)),.77);
    if (i==3) veil=mix(veil,vec3(.86,.81,.99)*(.5+tonal),.74);
    finalColor=mix(finalColor,mix(veil,mix(vec3(tonal),sil,.2),changes),.85);
    flt=1.;
   }
 }
 float n=grain(gl_FragCoord.xy+vec2(mod(floor(clock*13.),9.),.25*floor(clock*11.)));
 finalColor+=(n-.5)*(.105+flt*.095);
 gl_FragColor=vec4(finalColor,1.);
}`
function print(canvas){
 const gl=canvas.getContext('webgl',{antialias:false,alpha:false,depth:false,powerPreference:'low-power'})
 if(!gl)return
 const program=gl.createProgram()
 const shader=(t,s)=>{
   const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh)
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
   gl.attachShader(program,sh);gl.deleteShader(sh)
 }
 shader(gl.VERTEX_SHADER,vertex);shader(gl.FRAGMENT_SHADER,fragment);gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const buf=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const point=gl.getAttribLocation(program,'point')
 gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0)
 const loc=Object.fromEntries(['ratio','clock','mixValue','aim','mouse','roll','pane[0]','primaryImage','secondaryImage','imageRatios'].map(x=>[x,gl.getUniformLocation(program,x)]))
 const tex=[],ratios=[1,1]
 let dead=false,ready=0
 function upload(image,slot,bitmap){
   if(dead)return
   ratios[slot]=image.naturalWidth/image.naturalHeight||1
   let t=gl.createTexture();tex[slot]=t
   gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,t)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   const m=bitmap||document.createElement('canvas')
   if(!bitmap){
     m.width=2048;m.height=1024
     m.getContext('2d').drawImage(image,0,0,m.width,m.height)
   }
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m)
   gl.generateMipmap(gl.TEXTURE_2D)
   gl.uniform1i(loc[slot?'secondaryImage':'primaryImage'],slot)
   if(!bitmap)m.width=m.height=0
   ready++
 }
 let uploads=Promise.resolve()
 ;[data.features[0].photo,data.features[1].photo].forEach((name,i)=>{
   const poster=canvas.parentElement.querySelector('.printing-poster')
   let im=i===0&&poster?.getAttribute('src')?poster:new Image()
   im.decoding='async'
   if(!im.hasAttribute('src'))im.src=mediaPath(name)
   im.decode().then(async()=>{
     if(dead)return
     let bitmap
     try{
       bitmap=await createImageBitmap(im,{resizeWidth:2048,resizeHeight:1024,resizeQuality:'high'})
     }catch{}
     uploads=uploads.then(()=>new Promise(done=>requestAnimationFrame(()=>{
       try{if(!dead&&!gl.isContextLost())upload(im,i,bitmap)}
       finally{bitmap?.close();done()}
     })))
   }).catch(()=>{})
 })
 const draw=(r,tm,x,y,over,roll,mix,boxes)=>{
   if(ready<2||dead||gl.isContextLost())return
   gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(program)
   gl.uniform2fv(loc.imageRatios,ratios);gl.uniform1f(loc.ratio,r);gl.uniform1f(loc.clock,tm);gl.uniform1f(loc.mixValue,mix)
   gl.uniform1f(loc.mouse,over);gl.uniform1f(loc.roll,roll)
   gl.uniform2f(loc.aim,x,y);gl.uniform4fv(loc['pane[0]'],boxes)
   gl.drawArrays(gl.TRIANGLES,0,3)
   canvas.style.opacity=1
 }
 return {draw,close(){dead=true;tex.forEach(t=>gl.deleteTexture(t));gl.deleteBuffer(buf);gl.deleteProgram(program)}}
}
export function plates(){
 return `<div class="printing">
   ${asset(safe(data.features[0].photo),safe(data.product),'printing-poster','loading="lazy" fetchpriority="low"')}
   <canvas aria-hidden="true"></canvas>
   <div class="focus-plates" aria-hidden="true">${data.features.map((f,i)=>ns(i+1)).map((label,i)=>`<div class="glass glass-${i}"><span>${label}</span></div>`).join('')}</div>
 </div>`
}
export function setupPrinting(root,signal){
 let r=root.querySelector('.printing'),el=r.querySelector('canvas'),blocks=[...r.querySelectorAll('.glass')]
 let shader,box=new Float32Array(16),bounds=[],w,h,clock=0,over=0,rx=0,ry=0,mo=0
 try{shader=print(el)}catch(e){console.error(e)}
 el.addEventListener('webglcontextlost',e=>{e.preventDefault();el.style.opacity=0},{signal})
 el.addEventListener('webglcontextrestored',()=>{shader=print(el)},{signal})
 let edge=false,px=0,py=0
 r.addEventListener('pointermove',e=>{
   const b=r.getBoundingClientRect()
   px=(e.clientX-b.left)/b.width*2-1;py=(e.clientY-b.top)/b.height*2-1;edge=true
 },{passive:true,signal})
 r.addEventListener('pointerleave',()=>{edge=false},{signal})
 function resize(){
   w=Math.max(1,r.clientWidth);h=Math.max(1,r.clientHeight)
   bounds=blocks.map(el=>[Math.ceil(el.firstElementChild.offsetWidth+8)/w,Math.ceil(el.firstElementChild.offsetHeight+8)/h])
   let d=Math.min(devicePixelRatio,1.5,Math.sqrt(1650000/(w*h)))
   el.width=Math.round(w*d);el.height=Math.round(h*d)
 }
 resize()
 return {resize,frame({x,y,dt,mobile,reduced,view},scroll){
   if(!view)return
   clock+=reduced?0:Math.min(.045,dt)
   const a=1-Math.exp(-dt*5)
   over=lerp(over,edge&&!reduced?1:0,a)
   rx=lerp(rx,edge?px:x,a);ry=lerp(ry,edge?py:y,a)
   const q=clock*.54,mix=fade(4.2,5.65,clock%12.5)*(1-fade(9.2,10.65,clock%12.5))
   const drift=(i,rate)=>Math.sin(q*rate+i)
   const coords=mobile?[
      [-.18,.55,.4,.29],[.18,-.08,.35,.31],[.59,.66,.33,.28],[.767,.09,.29,.33]
   ]:[
      [-.066,.46,.19,.75],[.255,-.26,.157,.5],[.524,.61,.19,.48],[.803,-.22,.218,.52]
   ]
   for(let i=0;i<4;i++){
     let [u,v,bx,by]=coords[i],d=(i%2===0?1:-1)
     let reveal=fade(.04,.94,clamp((clock+.68-i*.045)*1.55))
     bx+=.027*(drift(i,.86)+1)*.5;by+=.12*drift(i*3,.73)
     u+=drift(i,.83)*.055+rx*.065*d+mix*.044+scroll*(i-1.4)*.06
     v+=drift(i+3,.49)*.11+ry*.125*d+scroll*d*.36
     if(i===2&&!mobile){u+=mix*.1;v-=mix*.42}
     if(i===1&&!mobile){v+=mix*.12}
     if(i===0&&!mobile){u+=.048*mix}
     if(i===3&&!mobile){v+=mix*.23}
     u+=d*(1-reveal)*.21
     // Let the photographs bleed off the edges, while keeping the words on screen.
     const [labelW,labelH]=bounds[i]
     if(i===0||i===1)u=clamp(u,labelW-bx,1-bx-.008)
     else u=clamp(u,.008,1-labelW)
     if(i===1||i===3)v=clamp(v,labelH-by,1-by-.008)
     else v=clamp(v,.008,1-labelH)
     if(mobile&&i===2)v=Math.max(.59,v)
     if(mobile&&i===3)v=Math.min(.554-by,v)
     box.set([u,v,bx,by],i*4)
     const b=blocks[i]
     b.style.transform=`translate3d(${u*w}px,${v*h}px,0)`
     b.style.width=(bx*w)+'px';b.style.height=(by*h)+'px'
   }
   shader?.draw(w/h,clock,rx,ry,over,scroll,mix,box)
 },dispose(){shader?.close()}}
}
