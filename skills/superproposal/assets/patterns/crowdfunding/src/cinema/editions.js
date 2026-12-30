import {creators} from '../model/creators.js'
import {clamp, fade, lerp, mediaPath, ns, on} from '../core/ui.js'
import {projection} from './projection.js'

function catalogue(plan) { return patternInput("cinema/editions.catalogue", arguments[0]) }
const escapeHTML = str => str.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const first = 1
const arc = u => 4*u*(1-u)
const PI = Math.PI

export function markup(plan,def) {
  const {records,heading,credit,list} = catalogue(plan)
  const ticks = records.length*10
  return `<div class="edx">
    <div class="edx-head">
      <h2>${heading}</h2>
      <button type="button" class="edx-cut">待填</button>
      <a href="${list}">待填<span aria-hidden="true">↘</span></a>
    </div>
    <div class="edx-stage">
      <div class="edx-caption" hidden><b></b><span>待填</span></div>
      <canvas class="edx-film" aria-hidden="true"></canvas>
      <div class="edx-stack" aria-hidden="true">${records.map((c,i)=>`
        <div class="edx-paper" data-box="${i}">
          <div class="edx-back"><img loading="lazy" decoding="async" alt="" src="${c.cover}"></div>
          <div class="edx-vinyl"><img loading="lazy" decoding="async" alt="" src="${c.cover}" style="object-position:${clamp((c.crop[0]*16-4.5)/7)*100}% center"></div>
          <div class="edx-glass"></div>
        </div>`).join('')}
      </div>
    </div>
    <div class="edx-index" role="group" aria-label="待填">
      <svg aria-hidden="true" viewBox="0 0 1200 50" preserveAspectRatio="none">
        <path d="M0 4 Q600 84 1200 4"/>
        <path d="${Array.from({length:ticks-1},(_,j)=>{
          const u=(j+1)/ticks
          return `M${u*1200} ${(4+arc(u)*40).toFixed(2)}v-${(j+1)%5?4:10}`
        }).join('')}"/>
      </svg>
      ${records.map((c,i)=>`<button type="button" aria-label="${escapeHTML(c.name)}" aria-pressed="${i===first}" style="--edx-dip:${arc((i+.5)/records.length)}">${c.number}</button>`).join('')}
    </div>
    <div class="edx-arrows">
      <button type="button" aria-label="待填"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H3m8-8-8 8 8 8"/></svg></button>
      <button type="button" aria-label="待填"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18m-8-8 8 8-8 8"/></svg></button>
    </div>
    <div class="edx-lines" aria-live="polite" aria-atomic="true">
      ${records.map((c,i)=>`<article class="edx-line" aria-hidden="${i!==first}">
        <div class="edx-stats"><img src="${c.portrait}" loading="lazy" decoding="async" alt=""><span>${c.subscribers}待填</span><span>${c.views}待填</span><span>${c.year}待填</span></div>
        <h3 style="--edx-name:${Math.min(7,85/c.name.length).toFixed(2)}vw">${escapeHTML(c.name)}</h3>
        <p lang="en">${escapeHTML(c.title)}</p>
        <div class="edx-source"><span>${credit}</span><a href="${escapeHTML(c.url)}" target="_blank" rel="noopener noreferrer">待填<span aria-hidden="true">↗</span></a></div>
      </article>`).join('')}
    </div>
  </div>`
}

function blocking(i,count,state) {
  const {p,aspect:a,focus,selected,mx,my,turn,tip,hover,travel,kick} = state
  const k=i-(count-1)/2, d=i-focus, selectedBox=i===selected
  const major=Math.exp(-d*d*1.8), n=1-fade(.72,1.63,a)
  const unfurl=fade(0,.145,p), run=fade(.145,.315,p), shelf=fade(.29,.435,p)
  const pull=fade(.445,.57,p), flip=fade(.56,.682,p)
  const open=fade(.695,.8,p), lift=fade(.825,.87,p), slide=fade(.852,.965,p)
  const solo=selectedBox?pull:0, over=hover===i?1:0
  const t=k-(focus-2.5)*.43
  const curl=(t+.44)*1.04 + run*.75
  const waveSize=Math.min(.57,a*(.309+.117*n))
  const spacing=Math.min(a*.152,.426)*(1-n*.114)
  const crest=.031*Math.cos(curl)+.044*major
  const wave=[
    spacing*t + mx*.025 + travel*spacing,
    (.105+.135*n)*Math.tanh((-t*(.054+.05*n)+crest-.038)/(.123+.113*n))+my*.02+over*.02,
    waveSize*(1-.042*k+.057*major+.021*over-.064*major*fade(1.52,1.84,a)),
    -.117-.314*Math.sin(curl+.86)+my*.092,
    -1.064+.132*major-.072*Math.sin(curl)+mx*.091,
    .057+.38*Math.sin(curl-.26)-.047*k+mx*.048,
    -.3*k+major*1.59
  ]
  const fan=[a*.235+k*.043,-.16+.082*Math.cos(k*.91),Math.min(.52,a*.43),
    -.34,-.68+.13*k,-.83-k*.32,-k*.42]
  const slot=Math.min(a*.131,.34)
  const rack=[
    (k-.12*(focus-2.5))*slot+Math.tanh(d*2)*slot*.32,
    -.013*k+.065*major+over*.022,
    Math.min(.606,a*.394)*(1+.058*major),
    -.134+my*.085,-1.342+.038*k+.156*major+mx*.055,-.032,
    .23*k+.52*major
  ]
  const pose=wave.map((value,j)=>lerp(lerp(fan[j],value,unfurl),rack[j],shelf))
  if (!selectedBox) {
    pose[0]+=Math.sign(i-selected)*(a*.72+.65)*pull
    pose[1]-=pull*(.2+.08*Math.abs(d))
    pose[2]*=1-.4*pull
    pose[5]-=Math.sign(i-selected)*pull*.4
  } else {
    const single=Math.min(.759,a*.713)*(1-.11*Math.sin(PI*flip))
    const portrait=1-fade(.66,1.05,a)
    const opened=lerp(Math.min(.664,a*.376),Math.min(.347,a*.566),portrait)
    const hero=[
      kick*.067, .012 - .012*Math.sin(flip*PI),
      lerp(single,opened,fade(.674,.764,p))*(1-.077*slide-.196*Math.sin(PI*open)),
      -.085-.11*Math.sin(flip*PI)+.16*slide,
      -PI-.17-flip*(PI-.28)-.23*open+.26*slide,
      .086-.108*flip+.07*open-.12*slide+portrait*1.34*open, 1.3
    ]
    for (let j=0;j<pose.length;j++) pose[j]=lerp(pose[j],hero[j],solo)
    pose[3]+=solo*(my*.142+tip)
    pose[4]+=solo*(mx*.206+turn+kick*.31)
    pose[5]+=solo*mx*.036
  }
  return {pose,open:open*solo,lift:lift*solo,slide:slide*solo}
}

function positionPaper(paper,shot,a) {
  const {pose:[x,y,q,rx,ry,rz,z],open,lift,slide}=shot
  paper.style.cssText=`height:${q*100}%;left:${50+x*100/a}%;top:${50-y*100}%;z-index:${Math.round(50+z*10)};
    transform:translate(-50%,-50%) rotateZ(${-rz}rad) rotateY(${ry}rad) rotateX(${-rx}rad) translateX(${open*43}%)`
  const disc=paper.children[1]
  disc.style.transform=`translate3d(${-slide*111}%,${-lift*3}%,${3+lift*36}px) rotateY(${slide*PI}rad)`
  disc.firstElementChild.style.opacity=1-fade(.4,.55,slide)
  paper.lastElementChild.style.transform=`translateZ(5px) rotateY(${-open*3}rad)`
}

function printSheet(T,record,image) {
  const page=document.createElement('canvas')
  page.width=1536
  page.height=768
  const ctx=page.getContext('2d')
  const texture=new T.CanvasTexture(page)
  texture.anisotropy=4
  const [cx,cy,fraction,ink]=record.crop
  function draw() {
    const w=image.naturalWidth,h=image.naturalHeight,side=h*fraction
    ctx.fillStyle=ink
    ctx.fillRect(0,0,1536,768)
    if (w && h) ctx.drawImage(image,clamp(cx*w-side/2,0,w-side),clamp(cy*h-side/2,0,h-side),side,side,0,0,768,768)
    ctx.fillStyle='#141519'
    ctx.fillRect(840,0,696,768)
    ctx.fillStyle=ink
    ctx.fillRect(860,574,656,4)
    if (w && h) ctx.drawImage(image,860,177,656,369)
    ctx.textBaseline='middle'
    ctx.fillStyle='#f5f4ee'
    ctx.font='600 66px sans-serif'
    ctx.fillText(record.name,858,91,655)
    ctx.font='500 36px monospace'
    ctx.fillText(record.published,860,664,335)
    ctx.fillStyle=ink
    ctx.textAlign='right'
    ctx.fillText(record.views,1515,664,223)
    ctx.save()
    ctx.translate(804,0)
    ctx.rotate(PI/2)
    ctx.fillStyle='#121214'
    ctx.textAlign='left'
    ctx.font='700 44px sans-serif'
    ctx.fillText(record.name,18,1,575)
    ctx.font='500 40px monospace'
    ctx.fillText(record.year,634,1)
    ctx.restore()
    ctx.textAlign='left'
    texture.needsUpdate=true
  }
  image.loading='eager'
  draw()
  image.addEventListener('load',draw)
  texture.addEventListener('dispose',()=>image.removeEventListener('load',draw))
  return texture
}

function scuffs(T) {
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=768
  const g=sheet.getContext('2d')
  let seed=4171
  const rnd=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296)
  g.fillStyle='black'
  g.fillRect(0,0,768,768)
  g.strokeStyle='white'
  for(let i=0;i<1950;i++) {
    const x=rnd()*768,y=rnd()*768,len=1+Math.pow(rnd(),5)*47,angle=rnd()*PI
    g.lineWidth=.28+rnd()*.73
    g.globalAlpha=.16+rnd()*.7
    g.beginPath()
    g.moveTo(x,y)
    g.lineTo(x+Math.sin(angle)*len,y+Math.cos(angle)*len)
    g.stroke()
  }
  return new T.CanvasTexture(sheet)
}

const vertex = `
varying vec3 eye, norm, point;
varying vec2 paper;
varying float zone;
attribute float part;
void main() {
  vec4 mv=modelViewMatrix*vec4(position,1.);
  eye=-mv.xyz;
  norm=normalMatrix*normal;
  point=position;
  paper=uv;
  zone=part;
  gl_Position=projectionMatrix*mv;
}`
const studio = `
uniform mat4 modelViewMatrix;
varying vec3 eye, norm, point;
varying vec2 paper;
varying float zone;
uniform sampler2D art;
uniform float releaseDisc;
float band(float x,float a,float b) { return 1.-smoothstep(a,b,abs(x)); }
float panels(vec3 r) {
  float top=band(r.y-.70+.15*r.x,.025,.067);
  float key=band(r.x+.63+.24*r.y,.018,.075)*smoothstep(-.68,.4,r.y);
  float fill=band(r.x-.68-.18*r.y,.064,.245);
  float edge=band(r.y+.67+.07*r.x,.012,.025);
  return top*.71+key+.56*fill+.63*edge;
}
`

const plastic = studio+`
uniform sampler2D marks;
uniform float shut;
void main(){
  vec3 v=normalize(eye);
  vec3 n=normalize(norm);
  if(!gl_FrontFacing && zone>.5 && zone<2.5) discard;
  if(!gl_FrontFacing) n=-n;
  float incidence=clamp(dot(n,v),0.,1.);
  float fresnel=.045+.955*pow(1.-incidence,4.);
  vec3 r=reflect(-v,n);
  vec3 transmitted=refract(-v,n,.671);
  float spec=panels(r);
  float bounce=panels(reflect(transmitted,-n));
  float edge=1.-abs(normalize(norm).z);
  vec3 colour=vec3(.167,.18,.203);
  float opacity=.55;
  if(zone>1.5 && zone<2.5) {
    // The lid swings about a fixed pin. Calculate where the refracted ray
    // exits the closed lid in the plane of the printed label.
    vec2 local=point.xy-vec2(1.362,0.);
    vec2 uv=local/2.62+.5;
    vec3 right=normalize(modelViewMatrix[0].xyz);
    vec3 up=normalize(modelViewMatrix[1].xyz);
    vec2 offset=vec2(dot(transmitted,right),dot(transmitted,up));
    vec2 bent=local+.093*offset/max(.36,abs(dot(transmitted,n)));
    float radius=length(bent);
    float label=shut*smoothstep(.307,.34,radius)*(1.-smoothstep(1.145,1.17,radius));
    vec3 ghost=texture2D(art,(bent/2.36+.5)*vec2(.5,1.)).rgb;
    float dust=texture2D(marks,uv).r;
    float bevel=max(smoothstep(1.275,1.299,abs(local.x)),smoothstep(1.205,1.23,abs(local.y)));
    float glaze=.139+.26*spec+.13*bounce+.31*fresnel+.36*bevel;
    float sheen=band(r.x+.44*r.y-.48,.0,.54);
    colour=mix(vec3(.52,.54,.59),vec3(.99,.97,.93),sheen*.78+spec*.32);
    colour=mix(colour,ghost,.45*label);
    opacity=glaze+.049*sheen+.36*dust+.42*edge;
    colour+=dust*.53+edge*.35;
  } else if(zone>.5 && zone<1.5) {
    colour=vec3(.142,.143,.156)+.11*bounce;
    float facing=dot(normalize(modelViewMatrix[2].xyz),v);
    opacity=mix(.16,.7,smoothstep(-.19,.15,facing))+.17*edge;
  } else {
    float bright=pow(1.-incidence,2.5);
    float facet=pow(abs(sin(29.*n.y-17.*n.x+5.*n.z)),16.);
    float flash=.72*spec+.37*bounce+.21*facet+.45*bright;
    colour+=vec3(flash)+vec3(.04,.06,.096)*r.y;
    opacity=.49+.42*flash+.25*bright;
    if(zone>2.5 && zone<3.5) {
      colour=vec3(.043,.046,.054)+vec3(.8*spec+.27*bright+.14*facet);
      opacity=.97;
    }
    if(zone>3.5) {
      colour+=vec3(.234+.234*abs(r.y));
      opacity+=.12;
    }
  }
  colour+=fresnel*vec3(.26,.275,.30)+spec*.14;
  gl_FragColor=vec4(colour,min(1.,opacity));
}`

const jacket = studio+`
void main(){
  vec3 v=normalize(eye);
  vec3 n=normalize(norm);
  vec2 q=paper;
  // The inside is a dark circular recess until the disc leaves its seat.
  if(zone<.5) {
    if(!gl_FrontFacing) q.x=1.-q.x;
    else {
      float radius=length(point.xy-vec2(.104,0.));
      if(radius>1.173 && releaseDisc<.01) discard;
      if(radius>1.173 && (radius-1.173)>releaseDisc*.72) discard;
    }
    q.x=.548+q.x*.451;
  } else {
    q=vec2(.547-.045*paper.y,paper.x);
  }
  vec3 ink=texture2D(art,q).rgb;
  float glint=panels(reflect(-v,n));
  if(zone<.5 && gl_FrontFacing) {
    float under=length(point.xy-vec2(.104,0.));
    ink=mix(vec3(.062,.062,.07),ink,releaseDisc*.92);
    ink*=.68+.32*smoothstep(.155,.33,under);
  }
  gl_FragColor=vec4(ink*(.82+.17*abs(dot(v,n)))+.064*glint,1.);
}`

const foil = studio+`
void main(){
  vec3 v=normalize(eye),n=normalize(norm);
  vec3 r=reflect(-v,n);
  vec3 tangent=normalize(modelViewMatrix[0].xyz);
  vec3 up=normalize(modelViewMatrix[1].xyz);
  vec2 uv=point.xy/1.179;
  float radius=length(uv);
  vec2 ray=uv/max(radius,.001);
  float phase=atan(ray.y,ray.x)+.74*dot(v,tangent)-.58*dot(v,up);
  float pitch=dot(r,tangent)+.72*dot(r,up);
  float diffract=sin(phase*2.+pitch*.87);
  float fan=pow(abs(diffract),3.);
  float needle=pow(abs(sin(phase*2.+pitch*.87+.67)),30.);
  vec3 spectrum=.5+.5*cos(vec3(.3,2.4,4.6)+4.*sin(phase*2.+pitch+.42)+radius*.72);
  float grooves=.014*sin(radius*1037.)+.011*sin(radius*412.);
  vec3 metal=vec3(.42,.44,.49)+.2*panels(r)+.13*abs(diffract)+grooves;
  metal+=.39*fan*(spectrum-.17)+.21*needle;
  vec3 colour=metal;
  if(gl_FrontFacing && zone<.5) {
    vec3 printColour=texture2D(art,(uv*.5+.5)*vec2(.5,1.)).rgb;
    colour=mix(printColour*.96,metal,.055+fan*.065)+.035*panels(r);
  }
  if(radius<.262 || radius>.974 || zone>.5) {
    colour=metal*(.72+.23*sin(radius*418.));
    if(radius<.211) colour*=.48;
    colour+=.28*band(radius-.246,.0,.004)+.21*band(radius-.991,.0,.006);
  }
  gl_FragColor=vec4(colour,1.);
}`

function moulds(T,RoundedBoxGeometry) {
  function batch() {
    const positions=[],normals=[],uv=[],parts=[],indices=[]
    function add(geometry,part,x,y,z,rx=0,ry=0,rz=0) {
      geometry.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
      const {position,normal,uv:coords}=geometry.attributes
      const index=geometry.index,offset=parts.length
      for(let i=0;i<(index?.count??position.count);i++) indices.push(offset+(index?index.getX(i):i))
      for(let j=0;j<position.count;j++){
        positions.push(position.getX(j),position.getY(j),position.getZ(j))
        normals.push(normal.getX(j),normal.getY(j),normal.getZ(j))
        uv.push(coords.getX(j),coords.getY(j))
        parts.push(part)
      }
      geometry.dispose()
    }
    const box=(zone,x,y,z,w,h,depth,r=.006,angle=0)=>
      add(new RoundedBoxGeometry(w,h,depth,1,r),zone,x,y,z,0,0,angle)
    const ring=(zone,x,y,z,radius,tube,sides=48)=>
      add(new T.TorusGeometry(radius,tube,6,sides),zone,x,y,z)
    const finish=()=>{
      const g=new T.BufferGeometry()
      for(const [name,data,size] of [['position',positions,3],['normal',normals,3],['uv',uv,2],['part',parts,1]]){
        g.setAttribute(name,new T.Float32BufferAttribute(data,size))
      }
      g.setIndex(indices)
      g.computeBoundingSphere()
      return g
    }
    return {add,box,ring,finish}
  }
  const base=batch(),lid=batch(),sleeve=batch(),cd=batch(),hub=batch()
  const pivot=-1.258,axis=.104
  base.box(1,0,0,-.092,2.84,2.5,.028,.013)
  base.box(1,-1.31,0,-.007,.209,2.438,.142,.016)
  base.ring(0,axis,0,-.028,1.199,.019,112)
  base.ring(4,axis,0,-.005,1.211,.006,112)
  for(const x of [-1,1]) {
    base.box(0,x*1.404,0,-.033,.031,2.46,.134,.014)
    base.box(4,x*1.385,0,-.085,.009,2.452,.021)
    for(const y of [-1,1]) {
      const u=axis+.891*x, v=.886*y
      base.ring(3,u,v,-.045,.216,.038)
      base.ring(4,u,v,-.021,.215,.019)
      base.ring(0,u,v,-.012,.18,.011)
      base.box(4,1.373*x,1.204*y,-.03,.068,.071,.116,.02)
    }
  }

  for(const s of [-1,1]) {
    base.box(0,0,1.234*s,-.035,2.8,.031,.131,.015)
    base.box(4,.024,1.202*s,-.059,2.68,.012,.039)
    base.box(0,pivot,s*1.158,.008,.162,.136,.136,.024)
    base.add(new T.CylinderGeometry(.039,.039,.2,24),4,pivot,s*1.146,.067)
    base.add(new T.CylinderGeometry(.049,.049,.019,24),3,pivot,s*1.073,.067)
    base.box(4,1.39,s*.893,.025,.042,.16,.042)
    lid.box(0,1.359,s*1.231,-.021,2.616,.033,.072,.015)
    lid.box(4,1.35,s*1.218,.032,2.591,.009,.014)
    lid.box(0,.108,s*1.214,-.017,.347,.048,.086,.021)
    lid.add(new T.CylinderGeometry(.057,.057,.064,24),0,0,s*1.213,0)
    lid.box(0,2.644,s*.831,-.018,.05,.73,.081,.016)
    for (const x of [.556,2.169]) lid.box(0,x,s*1.182,-.011,.211,.077,.03,.014)
  }
  lid.box(2,1.362,0,.027,2.595,2.462,.035,.016)
  lid.box(0,2.656,0,.006,.023,2.43,.06,.011)
  lid.box(4,.078,0,.02,.014,2.416,.038)
  for(let j=-9;j<=9;j++) lid.box(0,2.656,j*.019,-.025,.018,.009,.043,.004)

  cd.add(new T.RingGeometry(.153,1.179,144),0,0,0,0)
  cd.ring(1,0,0,-.004,.16,.006,64)
  cd.ring(1,0,0,-.006,1.173,.007,128)
  for(const radius of [.153,1.179])
    cd.add(new T.CylinderGeometry(radius,radius,.023,128,1,true),1,0,0,-.009,PI/2)
  hub.ring(3,axis,0,-.012,.189,.033)
  hub.ring(4,axis,0,.006,.174,.006)
  hub.add(new T.CylinderGeometry(.114,.128,.072,32),3,axis,0,-.028,PI/2)
  for(let j=0;j<14;j++) {
    const angle=2*PI*j/14
    hub.box(3,axis+.105*Math.cos(angle),.105*Math.sin(angle),.025,.089,.033,.056,.012,angle)
  }
  sleeve.add(new T.PlaneGeometry(2.563,2.393),0,axis,0,-.076)
  sleeve.add(new T.PlaneGeometry(.19,2.385),1,-1.303,0,.073)
  sleeve.add(new T.PlaneGeometry(.131,2.385),1,-1.398,0,.008,0,-PI/2)
  sleeve.add(new T.PlaneGeometry(.101,2.376),1,1.381,0,-.024,0,PI/2)
  return {tray:base.finish(),lid:lid.finish(),insert:sleeve.finish(),disc:cd.finish(),hub:hub.finish()}
}

function stage3D({T,renderer,RoundedBoxGeometry},records,papers,state) {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(17,1,.1,40)
  const shapes=moulds(T,RoundedBoxGeometry)
  const marks=scuffs(T),materials=[],textures=[marks]
  const group=parent=>{const node=new T.Group();parent.add(node);return node}
  const cases=records.map((item,i)=>{
    const sheet=printSheet(T,item,papers[i].querySelector('img'))
    textures.push(sheet)
    const pivot=group(scene),body=group(pivot)
    const uniforms={art:{value:sheet},marks:{value:marks},shut:{value:1},releaseDisc:{value:0}}
    function shader(fragmentShader,clear=false) {
      const m=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,side:T.DoubleSide,
        transparent:clear,depthWrite:!clear,forceSinglePass:true,toneMapped:false})
      materials.push(m)
      return m
    }
    const acrylic=shader(plastic,true)
    const mountPart=(geometry,material)=>{
      const part=new T.Mesh(geometry,material)
      body.add(part)
      return part
    }
    mountPart(shapes.tray,acrylic)
    mountPart(shapes.hub,acrylic)
    mountPart(shapes.insert,shader(jacket))
    const lid=mountPart(shapes.lid,acrylic)
    lid.position.set(-1.258,0,.067)
    const disc=mountPart(shapes.disc,shader(foil))
    return {pivot,body,uniforms,lid,disc}
  })
  const raycaster=new T.Raycaster(),inverse=new T.Matrix4(),ray=new T.Ray(),point=new T.Vector3()
  const shell=new T.Box3(new T.Vector3(-1.42,-1.25,-.11),new T.Vector3(1.42,1.25,.09))
  const door=new T.Box3(new T.Vector3(-.03,-1.25,-.05),new T.Vector3(2.68,1.25,.047))
  const plane=new T.Plane(new T.Vector3(0,0,1),0)
  function pick(x,y){
    raycaster.setFromCamera({x:x*2-1,y:1-y*2},camera)
    let distance=Infinity,hit=-1
    cases.forEach(({pivot,body,lid,disc},i)=>{
      if(!pivot.visible) return
      for(const part of [body,lid,disc]) {
        ray.copy(raycaster.ray).applyMatrix4(inverse.copy(part.matrixWorld).invert())
        if(part===disc) {
          if(!ray.intersectPlane(plane,point)||point.length()>1.18||point.length()<.153) continue
        } else if(!ray.intersectBox(part===body?shell:door,point)) continue
        const z=point.applyMatrix4(part.matrixWorld).z
        if(-z<distance){distance=-z;hit=i}
      }
    })
    return hit
  }
  state.pick=pick
  return {
    render(s){
      if(!s.view || !state.shots.length) return false
      if(camera.aspect!==state.aspect) {
        camera.aspect=state.aspect
        camera.updateProjectionMatrix()
      }
      const tangent=2*Math.tan(camera.fov*PI/360)
      cases.forEach(({pivot,body,uniforms,lid,disc},i)=>{
        const {pose:[x,y,q,rx,ry,rz,z],open,lift,slide}=state.shots[i]
        pivot.visible=Math.abs(x)<state.aspect*.5+q*1.2
        if(!pivot.visible) return
        const depth=8-z,scale=tangent*depth
        pivot.position.set(x*scale,y*scale,-depth)
        pivot.scale.setScalar(scale*q/2.5)
        pivot.lookAt(camera.position)
        body.rotation.set(rx,ry,rz,'ZXY')

        body.position.set(0,0,0)
        body.translateX(1.215*open)
        lid.rotation.y=-3.055*open
        uniforms.shut.value=1-fade(0,.08,open)
        uniforms.releaseDisc.value=fade(.05,.69,slide)
        const arcHeight=Math.sin(slide*PI)
        disc.position.set(.104-slide*2.664,.084*lift+.1*arcHeight,.016+.61*lift+1.02*arcHeight)
        disc.rotation.set(-lift*.083,slide*(PI+.13),-.24*arcHeight-.12*slide,'ZXY')
      })
      renderer.render(scene,camera)
      if(state.caption) {
        const corner=point.set(1.32,1.08,.08).applyMatrix4(cases[state.selected].body.matrixWorld).project(camera)
        state.caption.style.left=clamp((1+corner.x)*50,17,74)+'%'
        state.caption.style.top=clamp((1-corner.y)*50,12,72)+'%'
      }
    },
    dispose(){
      if(state.pick===pick) state.pick=null
      for(const resource of [...materials,...textures,...Object.values(shapes)]) resource.dispose()
      scene.clear()
    }
  }
}

export function mount(root,plan,api,def) {
  const {records}=catalogue(plan),count=records.length
  const $=selector=>root.querySelector('.edx-'+selector)
  const stage=$('stage'),canvas=$('film'),caption=$('caption'),rail=$('index'),cut=$('cut')
  const papers=[...$('stack').children],lines=[...$('lines').children]
  const keys=[...rail.querySelectorAll('button')],arrows=[...$('arrows').children]
  const state={p:0,aspect:1,selected:first,focus:first,hover:-1,travel:0,turn:0,tip:0,
    kick:0,mx:0,my:0,shots:[],pick:null,caption:null}
  const rig=projection(canvas,api,kit=>stage3D(kit,records,papers,state))
  let reduced=false,gesture=null,manual=false,target=first,dead=false
  let lastW=0,lastH=0,needsSize=true
  const listen=(el,name,handler)=>on(el,name,handler,api.signal)
  function select(index,user=true) {
    target=clamp(index,0,count-1)
    if(user) manual=true
    const i=Math.round(target)
    if(state.selected===i) return
    if(!reduced && state.p>.53) state.kick=Math.sign(i-state.selected)
    state.selected=i
    for(let j=0;j<count;j++) {
      keys[j].setAttribute('aria-pressed',String(j===i))
      lines[j].setAttribute('aria-hidden',String(j!==i))
    }
    caption.firstElementChild.textContent=records[i].topic
  }
  function advance(){
    manual=true
    api.go(state.p<.735?.804:state.p<.89?.982:.212)
  }
  caption.firstElementChild.textContent=records[first].topic
  listen(cut,'click',advance)
  keys.forEach((button,i)=>listen(button,'click',event=>{
    if(!event.detail) select(i)
  }))
  arrows.forEach((button,i)=>listen(button,'click',()=>select((state.selected+(i?1:-1)+count)%count)))

  function locate(e,rect) {
    const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height
    if(state.pick) return state.pick(x,y)
    const item=e.target.closest('.edx-paper')
    return item?Number(item.dataset.box):-1
  }
  function start(e) {
    if(gesture||!e.isPrimary||e.button!==0) return
    const node=e.currentTarget,rect=node.getBoundingClientRect()
    const type=node===rail?'rail':state.p<.48?'wave':'turn'
    gesture={id:e.pointerId,node,rect,type,x:e.clientX,y:e.clientY,moved:false,
      before:target,turn:state.turn,tip:state.tip,hit:type==='rail'?-1:locate(e,rect)}
    node.setPointerCapture(e.pointerId)
    node.classList.add('edx-held')
    state.hover=-1
  }
  function drag(e) {
    if(!gesture) {
      if(e.currentTarget===stage && e.pointerType==='mouse' && state.p<.45 && !reduced)
        state.hover=locate(e,stage.getBoundingClientRect())
      return
    }
    const g=gesture
    if(g.id!==e.pointerId) return
    const dx=e.clientX-g.x,dy=e.clientY-g.y
    if(!g.moved && Math.hypot(dx,dy)<5) return
    if(!g.moved && e.pointerType==='touch' && Math.abs(dy)>Math.abs(dx)) {
      end()
      return
    }
    g.moved=true
    if(g.type==='rail') select((e.clientX-g.rect.left)*count/g.rect.width-.5)
    else if(g.type==='wave') {
      const delta=dx/Math.min(g.rect.width*.164,g.rect.height*.41)
      select(g.before-delta)
      state.travel=clamp(delta+target-g.before,-.44,.44)
    } else {
      state.turn=g.turn+dx/Math.min(g.rect.width,g.rect.height*1.46)*PI*1.72
      state.tip=clamp(g.tip+dy/g.rect.height*2,-1.06,1.06)
    }
  }
  function end(e) {
    const g=gesture
    if(!g || (e && g.id!==e.pointerId)) return
    gesture=null
    if(g.node.hasPointerCapture(g.id)) g.node.releasePointerCapture(g.id)
    g.node.classList.remove('edx-held')
    if(e?.type==='pointerup' && !g.moved) {
      if(g.type==='rail') select(Math.floor((e.clientX-g.rect.left)*count/g.rect.width))
      else if(g.hit!==-1) {
        if(g.hit===state.selected) advance()
        else select(g.hit)
      }
    }
    if(g.moved) target=state.selected
    state.turn=Math.atan2(Math.sin(state.turn),Math.cos(state.turn))
  }
  for(const node of [stage,rail]) {
    listen(node,'pointerdown',start)
    listen(node,'pointermove',drag)
    for(const type of ['pointerup','pointercancel','lostpointercapture']) listen(node,type,end)
  }
  listen(stage,'pointerleave',()=>{state.hover=-1})
  function resize() {
    needsSize=true
    rig.resize?.()
  }
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null
  observer?.observe(stage)
  function dispose(){
    if(dead) return
    dead=true
    end()
    observer?.disconnect()
    rig.dispose()
  }
  on(api.signal,'abort',dispose,undefined,{once:true})
  return {
    resize,dispose,
    frame(s) {
      if(dead) return
      if(!s.view) {
        end()
        state.hover=-1
        rig.frame(s)
        return
      }
      if(needsSize || lastW!==s.w || lastH!==s.h) {
        state.aspect=(stage.clientWidth||s.w)/Math.max(1,stage.clientHeight||s.h)
        lastW=s.w;lastH=s.h;needsSize=false
      }
      reduced=!!s.reduced
      state.p=reduced?(s.p<.46?.422:s.p<.85?.801:.982):s.p
      if(!manual) select(first+2*fade(.147,.309,s.p),false)
      const dt=clamp(s.dt??.016,.001,.1)
      const blend=reduced?1:1-Math.exp(-dt*(gesture?27:15))
      state.focus=lerp(state.focus,target,blend)
      state.mx=reduced?0:s.x
      state.my=reduced?0:s.y
      state.kick*=1-blend
      if(!gesture){
        state.travel*=1-blend
        state.turn*=reduced?0:Math.exp(-dt*4.7)
        state.tip*=reduced?0:Math.exp(-dt*5.7)
      }
      const label=state.p<.735?'待填':state.p<.89?'待填':'待填'
      if(cut.textContent!==label) cut.textContent=label
      state.caption=state.pick && state.p>.117 && state.p<.346 && s.w>=1000 && s.h>=600?caption:null
      caption.hidden=!state.caption
      state.shots=records.map((_,i)=>blocking(i,count,state))
      if(!canvas.classList.contains('is-rendered'))
        papers.forEach((paper,i)=>positionPaper(paper,state.shots[i],state.aspect))
      rig.frame(s)
    }
  }
}
