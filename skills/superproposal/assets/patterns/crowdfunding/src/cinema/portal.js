import { clamp, fade, lerp, on } from '../core/ui.js'
import { money } from '../model/finance.js'
import { projection } from './projection.js'

const tau = Math.PI * 2
const bell = (a,b,c,d,p) => fade(a,b,p) * (1-fade(c,d,p))

function launchData(p) { return patternInput("cinema/portal.launchData", arguments[0]) }

export function markup(plan,def){
  const d = launchData(plan)
  return `<div class="ptl-scene">
    <canvas class="ptl-back" aria-hidden="true"></canvas>
    <canvas class="ptl-space" aria-hidden="true"></canvas>
    <canvas class="ptl-cabin" aria-hidden="true"></canvas>
    <div class="ptl-intro">
      <div><span>${d.platform}待填</span><h2>${d.title}</h2></div>
      <button type="button" class="ptl-launch" aria-label="待填">
        <span>待填${d.date}</span><time datetime="${d.dateTime}">${d.time}</time>
      </button>
    </div>
    <button type="button" class="ptl-timer" inert>
      <span class="ptl-days"></span><strong></strong>
      <time datetime="${d.dateTime}">待填${d.date}<br>${d.time}</time>
    </button>

  </div>`
}

function randomStream(seed){
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed / 4294967296
  }
}

function starlight(){
  const n=1024, data=new Uint8Array(n*n*4), rand=randomStream(420)
  for(let i=0;i<data.length;i+=4)data[i]=rand()*256
  for(let layer=1;layer<=3;layer++){
    for(let i=0;i<[0,7200,1450,170][layer];i++){
      const x=rand()*n,y=rand()*n, gain=.09+.91*rand()**4
      const r=(.3+layer*.15)*(.7+rand()*.6), extent=[0,2,3,9][layer]
      for(let j=-extent;j<=extent;j++)for(let k=-extent;k<=extent;k++){
        const u=Math.floor(x)+k,v=Math.floor(y)+j
        const a=((u+.5-x)**2+(v+.5-y)**2)/(r*r)
        const off=4*((u&1023)+n*(v&1023))+layer
        data[off]=Math.min(255,data[off]+gain*255*(Math.exp(-a*.52)+.052*Math.exp(-a*.051)))
      }
    }
  }
  return data
}

const fragment = `
uniform sampler2D plate;
uniform vec2 size, eye;
uniform float clockTime, fly, warp, hole, shine, dial, spin, paper, radius, centerY;
const vec3 ice=vec3(.42,.69,1.12);
const vec3 flame=vec3(1.,.59,.28);
const vec3 pearl=vec3(1.,.89,.65);

float noiseAt(vec2 v){return textureLod(plate,(v+.5)/1024.,0.).r;}
float cloud(vec2 v){
  float f=0.;
  mat2 m=mat2(1.62,1.31,-1.31,1.62);
  float amp=.54;
  for(int i=0;i<5;i++){
    f+=amp*noiseAt(v);
    v=m*v+31.7;
    amp*=.5;
  }
  return f;
}
float sq(float x){return x*x;}
float bloom(float d,float s){return 1./(1.+sq(d/s));}
vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
float star(vec2 v,int channel,float lod){
  return textureLod(plate,v,lod)[channel];
}
float streaks(vec2 v,float speed){
  float r=length(v)+.00001;
  vec2 p=vec2(atan(v.y,v.x)*153.,log(r)*5.-speed);
  p.y+=noiseAt(vec2(floor(p.x),67.));
  vec2 id=floor(p);
  float k=noiseAt(id*vec2(13.,39.));
  vec2 h=fract(p)-.5;
  h.x+=(noiseAt(id+68.)-.5)*.8;
  float footprint=153./(size.y*r);
  float width=max(.035,.58*footprint);
  float core=exp(-sq(h.x/width))*min(1.,.105/width);
  return smoothstep(.84,.99,k)*(core+.13*bloom(h.x,width*2.))
    *exp(-abs(h.y)*6.)*smoothstep(.055,.29,r);
}

vec3 sky(vec2 q,vec2 axis,float r){
  float lens=hole*(1.-paper);
  float bend=lens/max(1.,r*r);
  vec2 v=q-axis*(bend*.955);
  float zoom=1.+.23*fly;
  float lod=clamp(log2(690./size.y),0.,1.);
  vec2 drift=eye*.012+vec2(clockTime*.00085,.005*fly);
  vec2 a=v/zoom+drift;
  float stars=star(a,1,lod)*.73;
  float mid=star((v*1.03+drift*2.1)/(zoom+fly*.31),2,lod);
  float nearStar=star((v+drift*3.)/(zoom+fly*.54),3,lod);
  float fog=cloud(v*vec2(3.,5.)+14.+drift);
  float dust=pow(max(fog-.28,0.),3.)*bloom(v.y-.26*v.x-.09,.18);
  vec3 col=vec3(.001,.002,.006)+vec3(.026,.14,.49)*dust*(1.+paper*4.);
  col+=(ice*stars+vec3(.86,.9,1.)*mid*1.23+vec3(.55,.75,1.)*nearStar*2.85)
        *(.42+fog)*mix(1.,.24,warp)*(1.-.55*paper);
  if(warp>.001) col+=ice*warp*3.*(streaks(v,fly*31.)+streaks(v*1.31,fly*18.));
  if(fly<1.){
    vec2 z=turn(q+eye*.009,.235);
    float h=z.y-.11+.082*z.x*z.x-(.68+.13*size.x/size.y)*fly;
    float glint=bloom(z.x-.21,.22);
    col+=vec3(.075,.23,.64)*exp(-abs(h)*23.)*(.62+glint);
    if(h>-.025){
      vec2 uv=vec2(z.x*6.+.06*clockTime,sqrt(max(.0001,h+.025))*17.);
      float c=cloud(uv+cloud(uv*1.72)*1.35);
      vec3 surface=mix(vec3(.009,.043,.18),vec3(.43,.62,.85),
        smoothstep(.39,.82,c)*(.4+.6*noiseAt(uv*8.)));
      col=mix(col,surface+ice*.47*exp(-abs(h)*10.),smoothstep(-.002,.004,h));
      col+=vec3(.8,.91,1.)*(1.+glint)*bloom(h,.0045)*smoothstep(-.025,-.004,h);
    }
  }
  return col;
}

// Coordinates on a differentially rotating disc. The narrow bands run along
// orbits, while the small bright grains shear faster at the inner rim.
float gas(float u,float angle){
  float phi=angle-spin-clockTime*.48/(.45+u*.24);
  vec2 v=turn(vec2(1.,0.),phi);
  float coarse=noiseAt(v*3.5+u*vec2(5.,16.));
  float threads=noiseAt(v*7.+vec2(u*36.,u*115.)+coarse*.83);
  float grains=noiseAt(v*163.+vec2(u*107.,u*155.));
  return .36+.55*coarse+.48*threads+2.8*pow(grains,14.);
}
vec3 accretion(vec2 p,float r,float aa){
  float x=p.x, y=p.y, ax=abs(x);
  float angle=atan(y,x);
  float boost=clamp(.99-.34*x/max(.5,r),.54,1.45);
  float side=smoothstep(-.24,.24,y);
  float opening=.144+eye.y*.023;
  // Back image arches over the shadow. The secondary image is compressed below it.
  float k=1./(1.+.105*x*x+.119*sq(x*x));
  float height=mix(.096+.54*k,opening+.58*k,side);
  float u=length(vec2(x,y/height));
  u+=max(0.,u-2.23)*k*2.94*smoothstep(2.23,2.95,u);
  u+=.1*k*smoothstep(1.82,2.26,u);
  float g=gas(u,angle);
  float edge=smoothstep(1.48,2.16,u)*(1.-smoothstep(2.12,5.35,u));
  float arch=(bloom(u-2.13,.072)*1.9+edge*.67+bloom(u-2.11,.42)*.59);
  float visibility=mix(.39,1.,side)*smoothstep(1.025,1.13,r);
  vec3 tint=mix(ice,flame,smoothstep(1.12,1.98,u));
  vec3 col=(tint*arch*g+pearl*bloom(u-2.13,.039)*1.25)*visibility;
  col+=ice*bloom(r-1.15,.085)*.22*visibility;
  // Near side crosses in front of the shadow, with a hotter approaching limb.
  float front=length(vec2(x,y/opening));
  float f=gas(front,atan(y/opening,x));
  float ring=bloom(front-2.13,.096);
  float plane=smoothstep(1.64,2.1,front)*(1.-smoothstep(2.2,5.34,front));
  float nearFace=(ring*1.7+plane*.77+bloom(front-2.1,.55)*.41)*(1.-smoothstep(-.12,.07,y));
  col+=nearFace*(flame*f+pearl*ring*1.24);
  float core=bloom(r-1.46,.43);
  float scattered=bloom(y,.64)*exp(-ax*.57);
  float shade=smoothstep(.95,1.68,r);
  col+=flame*(.39*core+.92*scattered)*shade;
  col+=mix(ice,pearl,side)*.29*bloom(y+.28,.3)*exp(-.18*ax*ax);
  col+=flame*(.077*exp(-.55*r)+.004*exp(-.43*r))*(.21+.79*shade);
  float mote=noiseAt(turn(p,spin*.16+clockTime*.023)*122.);
  col+=pow(mote,20.)*pearl*6.*(edge*visibility+plane*.5*(1.-side)+core*.78*shade);
  return col*boost*boost;
}
void main(){
  vec2 q=(gl_FragCoord.xy-.5*size)/size.y;
  vec2 axis=q-vec2(eye.x*.024,centerY-eye.y*.018);
  vec2 p=turn(axis/max(.0001,radius),-.078-.11*eye.x-.045*sin(spin));
  float r=max(.0001,length(p));
  float aa=1./max(1.,size.y*radius);
  vec3 col=sky(q,axis,r);
  if(hole>.001){
    float d=abs(r-1.);
    col*=mix(1.,smoothstep(1.,1.+aa*1.6,r),hole);
    if(shine>.001) col+=accretion(p,r,aa)*shine;
    float rim=bloom(d,.0025+aa*.45);
    vec3 halo=mix(pearl,vec3(.38,.65,1.),dial);
    // A travelling caustic makes both revolutions visible before it becomes the second hand.
    vec2 beacon=turn(vec2(0.,1.),-spin);
    float alignment=max(dot(p/r,beacon),0.);
    float spark=pow(alignment,182.)*exp(-d*10.);
    col+=(ice*.74+pearl)*spark*(bloom(d,.035)+.32*bloom(d,.11))*(1.-dial)*hole;
    col+=halo*(2.8*rim+.17*bloom(d,.022)+.068*bloom(d,.10))*hole;
  }
  col=pow(1.-exp(-max(col,vec3(0.))*1.36),vec3(.66));
  col+=(noiseAt(gl_FragCoord.xy)-.5)*.019;
  gl_FragColor=vec4(col,1.);
}
`

function optics({T,renderer}){
  const map=new T.DataTexture(starlight(),1024,1024,T.RGBAFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  const uniforms={plate:{value:map},size:{value:new T.Vector2()},eye:{value:new T.Vector2()}}
  const keys=['clockTime','fly','warp','hole','shine','dial','spin','paper','radius','centerY']
  for(const key of keys)uniforms[key]={value:0}
  const scene=new T.Scene(), camera=new T.Camera()
  const mat=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:fragment
  })
  const geo=new T.PlaneGeometry(2,2), quad=new T.Mesh(geo,mat)
  quad.frustumCulled=false
  scene.add(quad)
  return {
    render(s){
      const f=s.optical
      if(!f)return false
      for(const k of keys)uniforms[k].value=f[k]
      uniforms.eye.value.set(f.x,f.y)
      renderer.getDrawingBufferSize(uniforms.size.value)
      renderer.render(scene,camera)
    },
    dispose(){scene.remove(quad);mat.dispose();geo.dispose();map.dispose()}
  }
}

function cameraState(s){
  const {w,h,reduced}=s
  const p=clamp(s.p), x=reduced?0:s.x, y=reduced?0:s.y
  const time=reduced?0:s.t
  const fly=fade(.185,.346,p), dial=fade(.539,.658,p), paper=fade(.739,.864,p)
  const approach=fade(.319,.475,p)
  const orbit=fade(.307,.674,p)
  const clockRadius=Math.min(.331,.398*w/h)
  const lensRadius=Math.min(.165,.085*w/h+.012, .158*w/h)
  const r=lerp(.034, lensRadius,approach)
  return {
    p,w,h,x,y,clockTime:time,fly,dial,paper,
    spin:reduced?0:tau*2*orbit,
    hole:bell(.307,.35,.746,.827,p),
    shine:bell(.365,.461,.528,.614,p),
    warp:reduced?0:bell(.205,.296,.308,.374,p),
    radius:lerp(r,clockRadius,dial)*(1+(reduced?0:paper*1.8)),
    centerY:lerp(-.014,-.04,dial),
    intro:1-fade(.135,.206,p), timer:bell(.604,.657,.729,.778,p),
    cabin:1-fade(.265,.31,p), zoom:fade(.142,.304,p),
    travel:reduced?0:1-fade(0,.124,p),
    reduced
  }
}

function metal(ctx,x,y,x2,y2,stops){
  const g=ctx.createLinearGradient(x,y,x2,y2)
  stops.forEach(([k,c])=>g.addColorStop(k,c))
  return g
}
function outline(points,r){
  const path=new Path2D(), last=points.at(-1)
  path.moveTo((last[0]+points[0][0])/2,(last[1]+points[0][1])/2)
  points.forEach(([x,y],i)=>{
    const next=points[(i+1)%points.length]
    path.arcTo(x,y,next[0],next[1],r)
  })
  path.closePath()
  return path
}
function stroke(ctx,path,width,style){
  ctx.lineWidth=width
  ctx.strokeStyle=style
  ctx.stroke(path)
}

function cabin(ctx,f){
  const {w,h,x,y,travel,cabin,zoom,reduced}=f
  const portrait=w/h<.88
  const W=Math.min(w*(portrait?1.19:.907),h*2.58)
  const H=Math.min(h*(portrait ? .358 : .414),w*(portrait ? .69 : .372))
  const maxZoom=Math.max(1.18*w/(W*.324),1.5*h/H)
  const z=reduced?1:Math.pow(maxZoom,zoom)
  const bw=W*z, bh=H*z
  const cx=w*(.5+.45*travel-.069*Math.sin(zoom*Math.PI)+x*.012)
  const cy=h*(.407+.095*zoom+y*.01)+.069*zoom*bh
  const u=Math.min(bw*.27,bh)
  const top=cy-bh/2, bottom=cy+bh/2
  const edge=.0156*bw, cut=Math.min(bw*.077,bh*.27)
  const a=.162*bw, b=.252*bw
  const points=[
    [-a,top],[a,top],[b,bottom],[.087*bw,bottom],
    [.072*bw,bottom-.162*bh],[-.072*bw,bottom-.162*bh],
    [-.087*bw,bottom],[-b,bottom]
  ]
  const side=[[a+edge,top],[.5*bw-cut,top],[.5*bw,top+cut],
    [.5*bw,bottom-.53*cut],[.5*bw-.53*cut,bottom],[b+edge,bottom]]
  const holes=new Path2D()
  for(const list of [points,side,side.map(([xx,yy])=>[-xx,yy])]){
    holes.addPath(outline(list.map(([xx,yy])=>[xx+cx,yy]),u*.041))
  }
  const wall=new Path2D()
  wall.rect(-1,-1,w+2,h+2)
  wall.addPath(holes)
  ctx.save()
  ctx.globalAlpha=cabin
  ctx.save()
  ctx.clip(wall,'evenodd')
  ctx.fillStyle=metal(ctx,0,0,w,h,[[0,'#d5d9de'],[.25,'#f2f3f4'],[.66,'#e7e9ec'],[1,'#c9cfd7']])
  ctx.fillRect(0,0,w,h)
  const seams=new Path2D()
  for(const k of [-.56,-.35,.35,.56]){
    const v=cx+k*bw
    seams.moveTo(v,0);seams.lineTo(v,h)
  }
  for(const k of [top-u*.17,bottom+u*.22]){
    seams.moveTo(0,k);seams.lineTo(w,k)
  }
  stroke(ctx,seams,Math.max(.78,u*.0024),'#81899735')
  ctx.translate(1,1);stroke(ctx,seams,1,'#ffffffae');ctx.translate(-1,-1)
  const lip=outline([
    [cx-.5*bw,top+.92*cut],[cx-.5*bw+.93*cut,top-u*.036],
    [cx+.5*bw-.93*cut,top-u*.036],[cx+.5*bw,top+.92*cut],
    [cx+.5*bw,bottom-.46*cut],[cx+.5*bw-.42*cut,bottom+u*.034],
    [cx+b*.45,bottom+u*.034],[cx+b*.241,bottom+.122*u],
    [cx-b*.241,bottom+.122*u],[cx-b*.45,bottom+.034*u],
    [cx-.5*bw+.42*cut,bottom+.034*u],[cx-.5*bw,bottom-.46*cut]
  ].map(([vx,vy])=>[vx+Math.sign(vx-cx)*.037*u,vy]),.056*u)
  stroke(ctx,lip,.049*u,'#636d7c0a')
  stroke(ctx,lip,.025*u,'#626b7b1a')
  stroke(ctx,lip,.009*u,'#646c7e3d')
  ctx.fillStyle=metal(ctx,cx-.4*bw,top,cx+.37*bw,bottom,
    [[0,'#f7faff'],[.14,'#e3e6e9'],[.43,'#fff'],[.69,'#e5e7eb'],[.85,'#fff'],[1,'#ced4db']])
  ctx.fill(lip)
  stroke(ctx,lip,.006*u,'#ffffffdb')
  stroke(ctx,holes,.040*u,'#737d8914')
  stroke(ctx,holes,.022*u,'#ffffff')
  stroke(ctx,holes,.012*u,metal(ctx,0,top,0,bottom,[[0,'#788390'],[.18,'#b6bfcd'],[.64,'#eef2fa'],[1,'#fff']]))
  const led=bottom-.03*bh
  for(let k=-1;k<=1;k++){
    const sx=cx+k*.032*bw
    const rail=new Path2D()
    rail.moveTo(sx-.011*bw,led);rail.lineTo(sx+.011*bw,led)
    ctx.lineCap='round'
    stroke(ctx,rail,u*.018,'#ffffff')
    stroke(ctx,rail,u*.011,k===0?'#0d3acd':'#a6adba')
  }
  ctx.restore()
  ctx.clip(holes)
  stroke(ctx,holes,u*.094,'#06122d41')
  stroke(ctx,holes,u*.066,'#010613ab')
  stroke(ctx,holes,u*.055,'#eff7ff8e')
  stroke(ctx,holes,u*.049,'#020616ea')
  stroke(ctx,holes,u*.043,'#111b2d9e')
  ctx.fillStyle=metal(ctx,0,top,0,bottom,[[0,'#c2dfff36'],[.26,'#536dab0e'],[.71,'#10173000'],[1,'#0308153b']])
  ctx.fillRect(0,0,w,h)
  ctx.restore()
}

function watch(ctx,f,second){
  const {p,w,h,x,y,spin,radius,centerY}=f
  const a=bell(.548,.647,.735,.8,p)
  if(!a)return
  const r=h*radius
  ctx.save()
  ctx.translate(w*.5+x*.024*h,h*(.5-centerY+.018*y))
  ctx.rotate(spin)
  ctx.globalAlpha=a
  for(let i=0;i<60;i++){
    const large=i%5===0
    ctx.fillStyle=large?'#fff8eb':'#b1c9f1a8'
    ctx.fillRect(-r*(large ? .006 : .0026),-r*.939,r*(large ? .012 : .0052),r*(large ? .056 : .023))
    ctx.rotate(tau/60)
  }
  ctx.rotate(-Math.PI*.5)
  ctx.strokeStyle='#fff1c9'
  ctx.lineWidth=r*.012
  ctx.beginPath()
  ctx.arc(0,0,r,0,second*tau)
  ctx.stroke()
  ctx.rotate(second*tau)
  ctx.beginPath();ctx.arc(r,0,r*.024,0,tau)
  ctx.fillStyle='#fff'
  ctx.fill()
  ctx.restore()
}

function backup(ctx,f){
  const {w,h,x,y,fly,warp,radius,hole,shine,centerY,spin}=f
  const rng=randomStream(13791), R=radius*h
  ctx.save()
  ctx.fillStyle='#020613'
  ctx.fillRect(0,0,w,h)
  ctx.translate(w*.5,h*.5)
  const dot=Math.max(.65,h/1060)
  for(let i=0;i<2650;i++){
    const z=rng(), k=1+fly*z*.53
    const a=(rng()-.5)*w*k-x*h*.027*z, b=(rng()-.5)*h*k-y*h*.027*z
    const l=dot*(.65+z*z*1.23)
    ctx.globalAlpha=.13+rng()**3*.86
    ctx.fillStyle=i%5?'#f3f7ff':'#74aaff'
    ctx.fillRect(a,b,l,l)
    if(warp>.01&&z>.75){
      const t=warp*.19*z
      ctx.strokeStyle='#bedcff';ctx.lineWidth=dot
      ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(a+a*t,b+b*t);ctx.stroke()
    }
  }
  if(fly<1){
    ctx.save()
    ctx.globalAlpha=1-fly
    ctx.rotate(.23)
    ctx.translate(0,-h*(.11+fly*.7))
    ctx.beginPath()
    ctx.moveTo(-w,-h);ctx.lineTo(w,-h);ctx.lineTo(w,w*w*.082/h)
    ctx.quadraticCurveTo(0,-w*w*.082/h,-w,w*w*.082/h)
    ctx.closePath()
    ctx.fillStyle=metal(ctx,0,-h*.4,0,.12*h,[[0,'#041132'],[.56,'#133f87'],[1,'#a4c7e7']])
    ctx.shadowColor='#578af7';ctx.shadowBlur=h*.047;ctx.fill()
    ctx.strokeStyle='#dfefff';ctx.lineWidth=dot*2.6;ctx.stroke()
    ctx.restore()
  }
  if(hole>0){
    ctx.translate(x*.024*h,h*(-centerY+.018*y))
    ctx.rotate(-.078-.11*x-.045*Math.sin(spin))
    ctx.scale(R,R)
    ctx.globalAlpha=hole
    const shadow=new Path2D()
    shadow.arc(0,0,1,0,tau)
    ctx.fillStyle='#02040b'
    ctx.fill(shadow)
    ctx.save()
    ctx.shadowColor='#89b7ff';ctx.shadowBlur=R*.088
    stroke(ctx,shadow,Math.max(.012,1.3/R),'#ffeac1')
    ctx.restore()
    if(shine>0){
      ctx.globalCompositeOperation='lighter'
      const orbit=new Path2D()
      orbit.moveTo(-4.9,0)
      orbit.bezierCurveTo(-1.3,-.21,-1.43,-1.54,0,-1.54)
      orbit.bezierCurveTo(1.43,-1.54,1.3,-.21,4.9,0)
      orbit.bezierCurveTo(2,.17,.8,.35,0,.33)
      orbit.bezierCurveTo(-.8,.35,-2,.17,-4.9,0)
      const light=metal(ctx,-4.9,0,4.9,0,[[0,'#c26d2800'],[.32,'#ffb566'],[.53,'#ffe9bd'],[.83,'#f8ae65'],[1,'#e2a56600']])
      for(const [width,alpha] of [[1.27,.04],[.84,.06],[.56,.11],[.34,.19],[.17,.28],[.082,.33],[.032,.82]]){
        ctx.globalAlpha=alpha*shine
        stroke(ctx,orbit,width,light)
        ctx.save();ctx.scale(.78,-.86)
        ctx.globalAlpha*=.44
        stroke(ctx,orbit,width,light)
        ctx.restore()
      }
      ctx.fillStyle='#ffe8bc'
      for(let i=0;i<1800;i++){
        const theta=rng()*tau+spin,d=1.31+rng()**2*3.42
        const xx=d*Math.cos(theta),yy=Math.sin(theta)*(.98/(1+xx**4*.34)+d*.138)
        if(xx*xx+yy*yy<1.02)continue
        ctx.globalAlpha=rng()*.75*shine
        ctx.fillRect(xx,yy,.01,.01)
      }
    }
  }
  ctx.restore()
}

function remaining(dateTime,now){
  const ms=Math.max(0,Date.parse(dateTime)-now)
  const seconds=Math.ceil(ms/1000)
  const pad=n=>String(n).padStart(2,'0')
  const hours=Math.floor(seconds/3600)%24
  const minutes=Math.floor(seconds/60)%60
  return {
    days:seconds?'待填'+Math.floor(seconds/86400)+'待填':'待填',
    digits:[hours,minutes,seconds%60].map(pad).join(':'),
    second:(ms%60000)/60000
  }
}

function layer(el,alpha,interactive){
  el.style.opacity=alpha
  el.style.visibility=alpha>0?'visible':'hidden'
  const inert=!interactive
  if(el.inert!==inert)el.inert=inert
}

export function mount(root,plan,api,def){
  const data=launchData(plan), {signal}=api
  const get=cls=>root.querySelector('.ptl-'+cls)
  const scene=get('scene'), intro=get('intro'), timer=get('timer'), digits=timer.querySelector('strong')
  const stamp=timer.querySelector('time'), days=get('days')
  const space=get('space'), back=get('back'), cabinGlass=get('cabin')
  const fg=cabinGlass.getContext('2d'), bg=back.getContext('2d')
  const rig=projection(space,api,optics)
  let dirty=true, dead=false, front=false, lastBackup='', progress=0
  let width=0,height=0
  function resize(){
    dirty=true
    lastBackup=''
    rig.resize?.()
  }
  function fit(w,h){
    dirty=false
    width=w;height=h
    const ratio=Math.min(2,globalThis.devicePixelRatio||1,Math.sqrt(4147200/(w*h)))
    for(const ctx of [fg,bg]){
      if(!ctx)continue
      const cv=ctx.canvas
      const scale=ctx===fg?ratio:Math.min(ratio,1.25)
      cv.width=Math.round(w*scale);cv.height=Math.round(h*scale)
      ctx.setTransform(cv.width/w,0,0,cv.height/h,0,0)
    }

  }
  on(get('launch'),'click',()=>api.go(.493),signal)
  on(timer,'click',()=>api.go(.921),signal)
  on(get('next'),'click',()=>api.jump('window'),signal)
  on(scene,'click',e=>{
    if(e.target!==scene)return
    if(progress<.2)api.go(.493)
    else if(progress<.608)api.go(.69)
  },signal)
  function frame(s){
    if(dead||signal.aborted)return
    if(!s.view){

      rig.frame(s)
      return
    }
    const {w,h}=s
    if(!(w>0&&h>0))return
    if(dirty||w!==width||h!==height)fit(w,h)
    const f=cameraState(s)
    progress=f.p
    scene.classList.toggle('ptl-enter',f.p<.608)
    rig.frame({...s,optical:f})
    if(bg&&!space.classList.contains('is-rendered')){
      const key=[w,h,f.p.toFixed(4),f.x.toFixed(2),f.y.toFixed(2)].join('/')
      if(lastBackup!==key){
        backup(bg,f)
        lastBackup=key
      }
    }
    const now=f.dial ? remaining(data.dateTime,Date.now()) : null
    if(fg){
      if(front)fg.clearRect(0,0,w,h)
      front=!!(f.cabin||f.dial&&f.p<.801)
      if(f.cabin)cabin(fg,f)
      if(f.dial)watch(fg,f,s.reduced?0:now.second)
    }
    layer(intro,f.intro,f.intro>.55)
    layer(timer,f.timer,f.timer>.55)

    if(f.intro)intro.style.transform='translate3d('+((f.x*.004)*w)+'px,'+((1-f.intro)*h*.085)+'px,0)'
    if(f.timer){
      timer.style.transform='translate(-50%,-50%) translate3d('+(f.x*.024*h)+'px,'+((f.y*.018-f.centerY)*h)+'px,0)'
      if(!f.reduced){
        const reveal=fade(.606,.657,f.p)
        digits.style.transform='translateY('+((1-reveal)*36)+'%)'
        digits.style.clipPath='inset(0 0 '+((1-reveal)*100)+'% 0)'
        stamp.style.opacity=fade(.63,.671,f.p)
      }else{
        digits.style.transform='none'
        digits.style.clipPath='none'
        stamp.style.opacity=1
      }
      if(digits.textContent!==now.digits)digits.textContent=now.digits
      if(days.textContent!==now.days)days.textContent=now.days
    }

  }
  function dispose(){
    if(dead)return
    dead=true

    rig.dispose()
    for(const el of [back,cabinGlass])el.width=el.height=1
  }
  signal.addEventListener('abort',dispose,{once:true})
  return {frame,resize,dispose}
}
