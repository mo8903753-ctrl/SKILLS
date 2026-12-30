import {preparePixels} from '../core/pixels.js'
import {mediaPath} from '../core/ui.js'
const shots = [
  ['待填', '待填'],
  ['待填', '待填'],
  ['待填', '待填'],
  ['待填', '待填']
]
const tiles = [
  'forest','featureSlot','golden','mediaSlot',
  'orange','paper','home','trail',
  'rest','park','senior','mediaSlot',
  'blue','red','walk','work'
]
const posters = {
  blue:['featureSlot','#0d3acd','#fff8e8'],
  red:['待填','#970f18','#ffac68'],
  paper:['待填','#f4ead7','#111113'],
  orange:['待填','#ff6424','#120f10']
}
const focus = { forest:.46, featureSlot:.56, golden:.62, mediaSlotA:.62, senior:.65, mediaSlotB:.30, walk:.55, work:.65 }
const url = name => mediaPath('assets/photo/' + name + '.webp')
const wrap = n => (n % 4 + 4) % 4
const smooth = (a,b,n) => {
  const u = Math.max(0,Math.min(1,(n-a)/(b-a)))
  return u*u*(3-2*u)
}

export function markup(plan) {
  return `<div class="ks-warp">
    <div class="ks-warp-wall" aria-hidden="true"></div>
    <canvas aria-hidden="true"></canvas>
    <div class="ks-warp-copy"><h2>待填</h2></div>
    <div class="ks-warp-foot">
      <div class="ks-warp-switch" role="group" aria-label="待填">
        ${shots.map(([label],i)=>`<button type="button" aria-pressed="${i===0}">${label}</button>`).join('')}
      </div>
      <p aria-live="polite" aria-atomic="true">${shots[0][1]}</p>
    </div>
  </div>`
}

const vertex = `
attribute vec2 aPosition;
varying vec2 screenPos;
void main(){
  screenPos=vec2(aPosition.x,-aPosition.y);
  gl_Position=vec4(aPosition,0.,1.);
}`
const fragment = `
precision highp float;
varying vec2 screenPos;
uniform sampler2D sheet;
uniform vec4 camera; // centre in tile space, scale
uniform vec4 lens;   // radial coefficient, curvature, yaw, roll
uniform vec4 optics; // focal point, dispersion, squeeze
uniform vec2 metric;
vec3 wall(vec2 uv){
  vec2 tile=floor(uv+.5);
  vec2 local=uv-tile;
  vec2 inner=vec2(.474,.463);
  vec2 d=abs(local)-inner;
  float edge=1.-smoothstep(-.0025,.0025,max(d.x,d.y));
  vec2 st=(mod(tile,4.)+.5+clamp(local/inner,-.994,.994)*.5)*.25;
  return texture2D(sheet,st).rgb*edge;
}
void main(){
  vec2 p=screenPos-optics.xy;
  vec2 mp=p*metric;
  float r2=dot(mp,mp);
  vec2 ray=vec2(p.x-lens.w*p.y,p.y+lens.w*p.x);
  float depth=max(.48,1.+lens.z*p.x);
  float k=(1.+lens.x*r2)*inversesqrt(1.+lens.y*r2);
  ray*=k/depth;
  // At the transition the field collapses onto a narrow angular band.
  ray=mix(ray,p*inversesqrt(.0018+r2)*.345,optics.w);
  ray*=camera.zw;
  vec2 uv=camera.xy+ray;
  float radius=sqrt(r2);
  vec2 spread=ray*(optics.z*min(1.45,r2)+.00055);
  vec3 base=wall(uv);
  vec3 lo=wall(uv-spread);
  vec3 hi=wall(uv+spread);
  vec3 rgb=vec3(hi.r,base.g,lo.b);
  if(optics.z>.025){
    vec3 l=wall(uv-spread*.52);
    vec3 h=wall(uv+spread*.52);
    rgb=mix(rgb,vec3(h.r,(h.g+l.g)*.5,l.b),.42);
  }
  if(optics.w>.05){
    // Integrate along the optical radius to soften high-frequency streaks.
    vec3 streak=vec3(0.);
    vec3 weight=vec3(0.);
    for(int i=0;i<9;i++){
      float a=float(i)*.25-1.;
      vec3 tint=max(vec3(0.),1.-abs(vec3(a)-vec3(.55,0.,-.55))*1.32);
      streak+=wall(uv+ray*a*.36*optics.w)*tint;
      weight+=tint;
    }
    rgb=mix(rgb,streak/weight,optics.w*.88);
  }
  float light=1.-.19*smoothstep(.42,1.55,radius);
  gl_FragColor=vec4(rgb*light,1.);
}`

function paint(ctx,name,img,product) {
  const {width:w,height:h}=ctx.canvas
  const poster=posters[name]
  if (poster) {
    const [title,paper,ink]=poster
    ctx.fillStyle=paper
    ctx.fillRect(0,0,w,h)
    ctx.fillStyle=ink
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    if(name==='blue') {
      ctx.font='bold '+w*.225+'px Arial'
      for(let i=-1;i<=1;i++){
        ctx.save()
        ctx.translate(w*.5,h*.51+i*h*.265)
        ctx.rotate(-.125)
        ctx.fillText(title,0,0,w*1.08)
        ctx.restore()
      }
    } else if(name==='paper') {
      ctx.fillRect(0,h*.58,w,h*.42)
      ctx.font='italic '+w*.36+'px Georgia'
      ctx.fillText(title,w*.49,h*.31,w*.94)
      ctx.fillStyle=paper
      ctx.font='bold '+w*.16+'px Arial'
      ctx.fillText(product.name,w*.50,h*.805,w*.89)
    } else {
      ctx.font='bold '+w*.42+'px Arial'
      ctx.save()
      ctx.translate(w*.5,h*.525)
      ctx.scale(1,h/w*2.72)
      ctx.fillText(title,0,0,w*.95)
      ctx.restore()
    }
  } else if (img) {
    const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight)
    const dw=img.naturalWidth*scale, dh=img.naturalHeight*scale
    ctx.drawImage(img,(w-dw)*(focus[name]??.5),(h-dh)*.5,dw,dh)
  } else {
    ctx.fillStyle=['#17271b','#261a14','#41321d','#47352d'][tiles.indexOf(name)%4]
    ctx.fillRect(0,0,w,h)
  }
}

function renderer(gl,image,portrait,pixels) {
  const program=gl.createProgram(), buf=gl.createBuffer(), sheet=gl.createTexture()
  const dispose=()=>{
    gl.deleteTexture(sheet)
    gl.deleteBuffer(buf)
    gl.deleteProgram(program)
  }
  try {
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type)
      gl.shaderSource(shader,src)
      gl.compileShader(shader)
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('warp shader')
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER,buf)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
    const loc=gl.getAttribLocation(program,'aPosition')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
    const [cam,lens,opt,metric]=['camera','lens','optics','metric'].map(k=>gl.getUniformLocation(program,k))
    gl.bindTexture(gl.TEXTURE_2D,sheet)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
    if(Math.max(image.naturalWidth,image.naturalHeight)>gl.getParameter(gl.MAX_TEXTURE_SIZE))throw Error('warp texture size')
    if(pixels)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,pixels.width,pixels.height,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels.data)
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)

    if(gl.isContextLost()) throw Error('warp texture')
    return {dispose,portrait,draw(f){
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
      gl.uniform4f(cam,f.cx,f.cy,.5/f.sx,.5/f.sy)
      gl.uniform4f(lens,f.bend,f.curve,f.yaw,f.roll)
      gl.uniform4f(opt,f.fx,f.fy,f.split,f.pulse)
      gl.uniform2f(metric,f.mx,f.my)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }}
  } catch {
    dispose()
    return null
  }
}

function flatWall(wall,w,h,f) {
  const tw=w*f.sx, th=h*f.sy
  const col=Math.round(f.cx),row=Math.round(f.cy)
  const depth=Math.min(w,h)
  let i=0
  for(let y=row-2;y<=row+2;y++) for(let x=col-2;x<=col+2;x++) {
    const name=tiles[wrap(y)*4+wrap(x)]
    const el=wall.children[i++]||wall.appendChild(document.createElement('div'))
    if(el.dataset.photo!==name){
      el.className='ks-warp-tile'
      el.dataset.photo=name
      const data=posters[name]
      if(data) {
        const text=document.createElement('strong')
        text.textContent=data[0]
        text.style.background=data[1]
        text.style.color=data[2]
        el.replaceChildren(text)
      } else {
        const img=new Image()
        img.src=url(name)
        img.alt=''
        img.style.objectPosition=((focus[name]??.5)*100)+'% 50%'
        el.replaceChildren(img)
      }
    }
    const dx=x-f.cx+f.fx*.5/f.sx,dy=y-f.cy+f.fy*.5/f.sy
    el.style.width=tw*.95+'px'
    el.style.height=th*.92+'px'
    el.style.fontSize=tw*.16+'px'
    el.style.transform=`translate(-50%,-50%) translate3d(${dx*tw}px,${dy*th}px,${-depth*.05*(dx*dx+dy*dy)}px) rotateY(${dx*-9+f.yaw*50}deg) rotateX(${dy*8}deg)`
  }
}

function project(p,x,y,v,aspect,offset,hold,travel,reduced) {
  const portrait=aspect<.9
  const drag=(1-hold)*(reduced?0:1)
  const turn=.5*smooth(0,.19,p)+.5*smooth(.38,.69,p)
  const finish=smooth(.70,1,p)
  const pull=smooth(.21,.48,p)-smooth(.56,.82,p)
  const crest=smooth(.51,.625,p)-smooth(.625,.74,p)
  const pulse=crest*crest*drag
  const sweep=(turn*2-1)*(1-finish)
  const yaw=(sweep*.245+x*.06)*drag
  const sx0=portrait ? .87 : .735
  const wide=portrait ? .535 : .244
  const finalWidth=portrait ? 1.42 : Math.max(1.16,1.5/aspect)
  const sx=sx0+(wide-sx0)*pull*drag+(finalWidth-sx0)*finish*(reduced?0:1)
  const sy=sx*aspect/(portrait?1:1.333)
  const fx=x*.094*(1-finish)*(1-hold),fy=y*.085*(1-finish)*(1-hold)
  const cx=offset+((sweep < 0 ? .44 : .68)*sweep+x*.026)*drag
  const cy=(-.42+.44*smooth(.45,.62,p)+.14*smooth(.62,.76,p))*(1-finish)*drag
  const bend=(.31-.29*pull*drag)*(1-finish)
  const curve=(2.16*pull+1.2*crest)*drag
  const split=(.006+.011*pull+.205*pulse+.012*Math.min(1,Math.abs(v)))*drag+.029*travel
  return {sx,sy,cx,cy,fx,fy,yaw,bend,curve,pulse,split,
    mx:Math.min(aspect,1),my:Math.min(1/aspect,1),
    roll:(.045*sweep+.023*y)*drag}
}

export function mount(root,plan,api) {
  const stage=root.querySelector('.ks-warp')
  const canvas=stage.querySelector('canvas')
  const wall=stage.querySelector('.ks-warp-wall')
  const buttons=Array.from(stage.querySelectorAll('button'))
  const note=stage.querySelector('.ks-warp-foot p')
  const images={}
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  let gpu=null,dead=false,dirty=true,lost=false,width=0,height=0,last=null
  let offset=0,target=0,hold=0,picked=null,progress=0
  function fallback(){
    stage.classList.remove('is-gl')
    gpu?.dispose()
    gpu=null
    dirty=true
  }
  function build(){
    fallback()
    if(!gl||lost||dead)return
    const portrait=width/height<.9
    const name=portrait?'wall-mobile':'wall'
    if(images[name]?.naturalWidth){gpu=renderer(gl,images[name],portrait);return}
    if(images[name])return
    const image=images[name]=new Image()
    image.decoding='async'
    image.src=url(name)
    image.decode().then(()=>preparePixels(image,false)).then(pixels=>{
      if(dead||lost||portrait!==(width/height<.9))return
      if(!gpu&&image.naturalWidth)gpu=renderer(gl,image,portrait,pixels)
      dirty=true
    }).catch(()=>{dirty=true})
  }
  function resize(){
    const w=stage.clientWidth||1,h=stage.clientHeight||1
    const scale=Math.min(window.devicePixelRatio||1,1.8,Math.sqrt((w<=760?930000:1840000)/(w*h)))
    if(canvas.width!==Math.round(w*scale))canvas.width=Math.round(w*scale)
    if(canvas.height!==Math.round(h*scale))canvas.height=Math.round(h*scale)
    width=w
    height=h
    if(!gpu || gpu.portrait!==(w/h<.9))build()
    dirty=true
  }
  function contextLost(e){e.preventDefault();lost=true;fallback()}
  function restored(){lost=false;build()}
  canvas.addEventListener('webglcontextlost',contextLost)
  canvas.addEventListener('webglcontextrestored',restored)
  resize()
  function choose(i) {
    picked=progress
    target=i+4*Math.round((offset-i)/4)
    buttons.forEach((btn,k)=>btn.setAttribute('aria-pressed',String(k===i)))
    note.textContent=shots[i][1]
    dirty=true
  }
  const handlers=buttons.map((btn,i)=>{
    const handler=()=>choose(i)
    btn.addEventListener('click',handler)
    return handler
  })
  buttons.forEach((btn,k)=>btn.setAttribute('aria-pressed',String(k===0)))
  note.textContent=shots[0][1]
  function frame({p=0,x=0,y=0,v=0,dt=.016,view=1,reduced=false,mobile=false}) {
    if(dead||view<=0)return
    progress=p
    if(mobile||reduced)x=y=0
    if(reduced)p=.4
    if(picked!==null&&Math.abs(progress-picked)>.14)picked=null
    const desired=picked===null?0:1-smooth(.028,.14,Math.abs(progress-picked))
    const ease=reduced?1:1-Math.exp(-Math.min(.08,Math.max(.001,dt))*10)
    offset+=(target-offset)*ease
    hold+=(desired-hold)*ease
    if(Math.abs(offset-target)<.0003)offset=target
    if(Math.abs(desired-hold)<.0003)hold=desired
    const travel=Math.min(1,Math.abs(target-offset))
    const values=[p,x,y,v,offset,hold,+reduced]
    if(!dirty&&last&&values.every((n,i)=>Math.abs(n-last[i])<.00005))return
    last=values
    dirty=false
    const f=project(p,x,y,v,width/height,offset,hold,travel,reduced)
    if(gpu){
      gpu.draw(f)
      if(!stage.classList.contains('is-gl'))stage.classList.add('is-gl')
    } else flatWall(wall,width,height,f)
  }
  function dispose(){
    if(dead)return
    dead=true
    canvas.removeEventListener('webglcontextlost',contextLost)
    canvas.removeEventListener('webglcontextrestored',restored)
    buttons.forEach((btn,i)=>btn.removeEventListener('click',handlers[i]))
    for(const name of Object.keys(images))delete images[name]
    fallback()
    wall.replaceChildren()
    canvas.width=canvas.height=1
  }
  return {frame,dispose,resize}
}

export {paint,tiles}
