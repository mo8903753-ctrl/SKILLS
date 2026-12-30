import {projection} from './projection.js'

function dispatchData(plan) { return patternInput("cinema/dispatch.dispatchData", arguments[0]) }

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a, b, t) => a + (b - a) * t
function ease(a, b, v) {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const bounds = [0, .405, .608, .839, 1]
const stops = [.347, .511, .753, .938]
const stageAt = p => bounds.slice(1, -1).filter(b => p >= b).length
const repeat = (n, f) => Array.from({length:n}, (_, i) => f(i)).join('')

function etching() {
  const wheel = `<g id="kd-hub">
    <circle r="9.4" fill="var(--kd-tire)"/><circle r="8.2" fill="none"/>
    <circle r="6.3" fill="var(--kd-metal)"/><circle r="5" fill="none"/>
    <circle r="2.2" fill="var(--kd-top)"/>
    ${repeat(8,i=>`<circle transform="rotate(${45*i})" cy="3.65" r=".46" fill="currentColor" stroke="none"/>`)}
  </g>`
  const carton = `<g id="kd-pack" stroke-linejoin="round">
    <path d="M-21 0Q-21-5-16-8L-5-14Q0-17 5-14L16-8Q21-5 21 0V14Q21 19 16 22L5 28Q0 31-5 28L-16 22Q-21 19-21 14Z" fill="var(--kd-metal)"/>
    <path d="M-20-4L-4 5Q0 7 4 5L20-4M0 6V29" fill="none"/>
    <path d="M-13-10L6 1V10L13 6V-3L-6-14" fill="var(--kd-top)"/>
  </g>`
  return `<svg class="kd-defs" aria-hidden="true" width="0" height="0"><defs>
    <linearGradient id="kd-lacquer" x2="0" y2="1"><stop stop-color="#527dfa"/><stop offset=".23" stop-color="#1949df"/><stop offset=".9" stop-color="#0b34bc"/><stop offset="1" stop-color="#062079"/></linearGradient>
    <linearGradient id="kd-silver" x2=".25" y2="1"><stop stop-color="white"/><stop offset=".65" stop-color="#d3dffb"/><stop offset="1" stop-color="#7e98d3"/></linearGradient>
    ${wheel}${carton}
    <g id="kd-stack">${repeat(3,j=>[[0,-13],[-23,0],[23,0],[0,13]].map(([x,y])=>`<use href="#kd-pack" x="${x}" y="${y+31*(1-j)}"/>`).join(''))}</g>
    <g id="kd-trailer" stroke-linejoin="round" stroke-linecap="round">
      <path d="M-2-5H196L231-46H32Z" fill="var(--kd-shadow)" stroke="none"/>
      <path d="M0-17H181V-6H0ZM51-6H119V-1H51Z" fill="var(--kd-metal)"/>
      <g class="kd-inkload" fill="var(--kd-blue)">
      ${repeat(3,j=>repeat(9,i=>`<rect x="${i*17+2}" y="${-34-j*17}" width="16" height="16" rx="4"/>`))}
      </g>
      <g class="kd-cover"><path d="M0-70L37-112H193L156-70Z" fill="var(--kd-top)"/>
        <rect y="-70" width="156" height="53" rx="2" fill="var(--kd-blue)"/>
        <path d="M0-20H156M3-67V-21M153-66V-21" fill="none"/>
        <path d="${repeat(30,i=>`M${5*i+5}-65v42`)}" opacity=".25" stroke-width=".65"/>
      </g>
      <path d="M161-61L198-103H215Q235-103 238-82V-48L201-6H161Z" fill="var(--kd-top)"/>
      <path d="M161-61H179Q200-61 201-40V-6H161Z" fill="var(--kd-blue)"/>
      <path d="M167-49H193L200-40L237-82V-64L201-22L167-30Z" fill="var(--kd-glass)"/>
      <path d="M201-40V-6M161-18H201L238-60M204-14L234-48M173-26H168" fill="none"/>
      ${[14,35,56,141,183].map(x=>`<use href="#kd-hub" x="${x}" y="-8"/>`).join('')}
    </g>
    <g id="kd-profile" transform="translate(68 85) skewY(28)">
      <path d="M-61 20H235L314-71H18ZM-61 20v6H235l79-91v-6M235 26v-6" fill="var(--kd-road)"/>
      <path d="M-58 11H235M12-62H300" stroke-dasharray="12 9" fill="none" class="kd-stripe"/>
      <use href="#kd-trailer"/>
    </g>
  </defs></svg>`
}

function diagram() {
  return `<div class="kd-engraving" aria-hidden="true">
    <svg viewBox="0 0 380 292" class="kd-schematic">
      <ellipse class="kd-orbit" cx="190" cy="151" rx="164" ry="93" stroke-dasharray="5 7" fill="none"/>
      <g class="kd-detail"><use href="#kd-profile"/></g>
      <g class="kd-bearing"><circle r="5" fill="#0d3acd" stroke="white"/></g>
    </svg>
    <svg viewBox="0 0 380 292" class="kd-schematic kd-enamel"><g class="kd-detail"><use href="#kd-profile"/></g></svg>
  </div>`
}

export function markup(plan, def) {
  const entries = dispatchData(plan)
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12H21M13 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'
  return `<div class="kd-dispatch">
    ${etching()}
    <div class="kd-stage" aria-hidden="true">
      <canvas class="kd-view"></canvas>
      <div class="kd-fallback kd-enamel">
        <svg viewBox="0 0 380 292"><use href="#kd-profile" class="kd-freight"/><use href="#kd-stack" transform="translate(190 133) scale(1.52)" class="kd-seed"/></svg>
      </div>
    </div>
    <aside class="kd-ledger" aria-label="待填">
      <div class="kd-sheet">
        <div class="kd-switch">
          <span class="kd-count" aria-hidden="true"><span>1</span><i>/${entries.length}</i></span>
          <button type="button" aria-label="待填">${arrow}</button>
          <button type="button" aria-label="待填">${arrow}</button>
        </div>
        <div class="kd-copy">
          ${entries.map(([title,date,body],i)=>`<div aria-hidden="${i!==0}"><div class="kd-byline"><h2>${title}</h2><span>${date}</span></div><p>${body}</p></div>`).join('')}
        </div>
        <div class="kd-stops" role="group" aria-label="待填">
          ${entries.map(([title],i)=>`<button type="button" aria-label="${title}" aria-pressed="${i===0}"><i></i></button>`).join('')}
        </div>
      </div>
      ${diagram()}
    </aside>
  </div>`
}

const PI = Math.PI, TAU = PI * 2, rad = PI / 180
const axles = [-6.69,-5.41,-4.13,3.38,6.52]
const rollingRadius = .55
const blue = 0x0d3acd

function workshop(T, RoundedBoxGeometry, small) {
  const cache = new Map(), owned = new Set()
  const own = resource => (owned.add(resource), resource)
  function geom(key, make) {
    if (!cache.has(key)) cache.set(key, own(make()))
    return cache.get(key)
  }
  const group = (parent, x=0, y=0, z=0) => {
    const obj = new T.Group()
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  const paint = (color, roughness=.55, metalness=0, params={}) =>
    own(new T.MeshStandardMaterial({color, roughness, metalness, ...params}))
  const mesh = (parent,g,m,x=0,y=0,z=0) => {
    const obj = new T.Mesh(g,m)
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  function box(parent,m,x,y,z,w,h,d,r=0,detail=1) {
    const g = geom([w,h,d,r,detail].join('/'),()=>r ?
      new RoundedBoxGeometry(w,h,d,detail,r) : new T.BoxGeometry(w,h,d))
    return mesh(parent,g,m,x,y,z)
  }
  const cylinder = (parent,m,x,y,z,r,h,sides=16) => {
    const g = geom('c'+sides,()=>new T.CylinderGeometry(1,1,1,sides))
    const obj = mesh(parent,g,m,x,y,z)
    obj.scale.set(r,h,r)
    return obj
  }
  const rod = (parent,m,a,b,r,n=10) => {
    const from = new T.Vector3(...a), to = new T.Vector3(...b)
    const mid = from.clone().lerp(to,.5)
    const part = cylinder(parent,m,mid.x,mid.y,mid.z,r,from.distanceTo(to),n)
    part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.sub(from).normalize())
    return part
  }
  const instances = (parent,g,m,n) => {
    const part = own(new T.InstancedMesh(g,m,n))
    parent.add(part)
    return part
  }

  function bake(parent, includeSingles=false) {
    const sets = new Map()
    for (const part of parent.children) {
      if (!part.isMesh || part.isInstancedMesh) continue
      if (!sets.has(part.material)) sets.set(part.material, [])
      sets.get(part.material).push(part)
    }
    for (const [material,parts] of sets) {
      if (!includeSingles && parts.length < 2) continue
      const pos=[], norm=[], uv=[], idx=[]
      const vec = new T.Vector3(), mat = new T.Matrix3()
      for (const part of parts) {
        part.updateMatrix()
        mat.getNormalMatrix(part.matrix)
        const {attributes:a,index} = part.geometry
        const offset = pos.length / 3
        for (let i=0;i<a.position.count;i++) {
          vec.fromBufferAttribute(a.position,i).applyMatrix4(part.matrix)
          pos.push(vec.x,vec.y,vec.z)
          vec.fromBufferAttribute(a.normal,i).applyNormalMatrix(mat)
          norm.push(vec.x,vec.y,vec.z)
          uv.push(a.uv.getX(i), a.uv.getY(i))
        }
        for (let i=0;i<(index?.count ?? a.position.count);i++)
          idx.push(offset + (index ? index.getX(i) : i))
        parent.remove(part)
      }
      const g = own(new T.BufferGeometry())
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setIndex(idx)
      mesh(parent,g,material)
    }
    return parent
  }
  return {T, Round:RoundedBoxGeometry, small, own, geom, group, mesh, box, cylinder, rod, paint, instances, bake,
    dispose(){for (const resource of owned) resource.dispose(); owned.clear(); cache.clear()}}
}

function lighting(k, scene) {
  const {T,own} = k
  const w=128, h=64, buf=new Uint16Array(w*h*4)
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const u=x/w, v=y/h
    const strip = v>.51 && v<.83 && ((u>.12 && u<.21)||(u>.53 && u<.58))
    const roof = v>.73 && v<.86 && u>.68 && u<.97
    const value = strip ? 4.2 : roof ? 3 : v>.51 ? .55 : .13
    const base=(x+y*w)*4
    ;[value*.95,value,value*1.14,1].forEach((v,i)=>buf[base+i]=T.DataUtils.toHalfFloat(v))
  }
  const map = own(new T.DataTexture(buf,w,h,T.RGBAFormat,T.HalfFloatType))
  map.mapping=T.EquirectangularReflectionMapping
  map.needsUpdate=true
  scene.environment=map
  scene.environmentIntensity=.53
  scene.add(new T.HemisphereLight(0xf4f7ff,0x8098e8,1.33))
  const key = new T.DirectionalLight(0xfff6e9,1.68)
  key.position.set(-4,10,5)
  const fill = new T.DirectionalLight(0xc3d9ff,.92)
  fill.position.set(5,4,-7)
  scene.add(key,fill)
}

function palette(k) {
  const {paint} = k
  return {
    enamel:paint(blue,.25,.19), lip:paint(0x2457ed,.29,.14),
    trim:paint(0x092381,.32,.22), glass:paint(0x19325c,.12,.54),
    seal:paint(0x12254e,.45), tire:paint(0x212939,.84),
    metal:paint(0xadc3e8,.3,.64), bright:paint(0xedf4ff,.24,.56),
    iron:paint(0x4b5973,.5,.45), jet:paint(0x0b1320,.8),
    white:paint(0xeff4ff,.37,.12),
    lamp:paint(0xf9fcff,.16,.06,{emissive:0xabcaff,emissiveIntensity:.75}),
    tail:paint(0xcd2730,.22,.08,{emissive:0x840b04}),
    amber:paint(0xffb444,.28,.15,{emissive:0xa64d02})
  }
}

function loft(k,parent,material,sections) {
  const {T,small,own,mesh} = k
  const sides=small?5:9, stride=4*(sides+1)
  const pos=[],idx=[],uv=[]
  sections.forEach(([y,back,front,half,rearR,frontR],row)=>{
    for(let j=0;j<4;j++) {
      const nose=j===0||j===3
      const r=nose?frontR:rearR
      const x=nose?front-r:back+r, z=(j<2?1:-1)*(half-r)
      for(let i=0;i<=sides;i++) {
        const a=(j+i/sides)*PI/2
        pos.push(x+r*Math.cos(a),y,z+r*Math.sin(a))
        uv.push((j+i/sides)/4,row/(sections.length-1))
      }
    }
    if(row) for(let i=0;i<stride;i++) {
      const a=(row-1)*stride+i,b=(row-1)*stride+(i+1)%stride
      idx.push(a,a+stride,b,b,a+stride,b+stride)
    }
  })
  const last=(sections.length-1)*stride
  for(let i=1;i<stride-1;i++) idx.push(0,i,i+1,last,last+i+1,last+i)
  const g=own(new T.BufferGeometry())
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return mesh(parent,g,material)
}

function cabin(k,truck,m) {
  const {group,box,rod,bake} = k
  const cab=group(truck)
  const skin = (mat,rows)=>loft(k,cab,mat,rows)
  skin(m.enamel,[
    [1.16,4.78,7.78,1.17,.14,.55],[1.23,4.71,7.86,1.27,.17,.6],
    [1.39,4.71,7.89,1.29,.17,.62],[1.97,4.71,7.88,1.28,.16,.6],
    [2.06,4.71,7.83,1.26,.16,.59]])
  skin(m.glass,[
    [2.055,4.74,7.8,1.238,.16,.61],[2.11,4.73,7.84,1.252,.16,.63],
    [2.4,4.73,7.805,1.254,.16,.66],[3.19,4.73,7.60,1.205,.16,.72],
    [3.25,4.73,7.55,1.19,.16,.72]])
  skin(m.enamel,[
    [2.04,4.706,5.86,1.27,.17,.09],[2.36,4.706,5.84,1.27,.17,.09],
    [3.26,4.706,5.7,1.227,.17,.1]])
  skin(m.lip,[
    [3.21,4.71,7.62,1.22,.17,.7],[3.29,4.71,7.62,1.23,.17,.72],
    [3.53,4.71,7.49,1.21,.18,.71],[3.77,4.72,7.22,1.17,.19,.66],
    [3.96,4.74,6.88,1.13,.2,.56],[4.085,4.76,6.44,1.08,.21,.41],
    [4.13,4.8,6.02,1,.2,.31],[4.14,4.98,5.77,.86,.18,.2]])
  box(cab,m.enamel,5.69,4.126,0,.95,.115,1.02,.056,2)
  box(cab,m.trim,5.7,4.181,0,.71,.032,.81,.016)
  for(let i=0;i<5;i++) box(cab,m.iron,5.46+i*.12,4.201,0,.052,.021,.7,.01)

  skin(m.enamel,[
    [.29,7.25,7.71,1.12,.08,.33],[.36,7.19,7.85,1.25,.09,.47],
    [1.11,7.18,7.9,1.28,.08,.53],[1.24,7.21,7.86,1.26,.07,.51]])
  box(cab,m.seal,7.873,.769,0,.096,.69,1.36,.046,2)
  for(let i=0;i<6;i++) box(cab,i===5?m.bright:m.iron,7.93,.506+i*.103,0,.038,.033,1.19,.013)
  box(cab,m.trim,7.834,.378,0,.108,.065,1.53,.032)
  box(cab,m.bright,7.89,1.49,0,.032,.046,1.38,.014)
  for(const sign of [-1,1]) {
    const panel=(mat,x,y,z,w,h,d,r=0,n=1)=>box(cab,mat,x,y,z*sign,w,h,d,r,n)
    const bar=(mat,a,b,r)=>rod(cab,mat,[a[0],a[1],sign*a[2]],[b[0],b[1],sign*b[2]],r)
    panel(m.seal,7.776,.947,.948,.123,.237,.515,.058,2).rotation.y=-sign*.52
    panel(m.lamp,7.838,.99,.985,.06,.056,.423,.026,2).rotation.y=-sign*.52
    panel(m.lamp,7.84,.91,.983,.06,.033,.31,.015).rotation.y=-sign*.52
    panel(m.amber,7.703,.94,1.166,.09,.125,.046,.02)
    panel(m.enamel,5.24,.78,.988,1.86,.923,.59,.15,2)
    panel(m.seal,5.67,.626,1.269,.558,.53,.053,.026)
    for(let j=0;j<3;j++) panel(m.metal,5.67,.41+j*.202,1.293,.556,.042,.093,.019)
    panel(m.trim,5.65,1.651,1.287,.018,.8,.011)
    panel(m.seal,5.94,1.89,1.296,.26,.064,.036,.018)
    bar(m.trim,[6.93,2.055,1.254],[6.68,3.225,1.2],.056)
    bar(m.seal,[7.775,2.11,.1],[7.747,2.29,.63],.015)
    bar(m.seal,[7.847,2.215,.055],[7.821,2.275,.632],.019)
    bar(m.seal,[6.8,3.1,1.22],[6.97,3,1.56],.032)
    bar(m.seal,[6.85,2.25,1.26],[6.97,2.42,1.56],.032)
    panel(m.enamel,6.956,2.713,1.577,.175,.69,.265,.08,3)
    panel(m.glass,6.87,2.725,1.577,.042,.553,.209,.021)
    panel(m.lamp,7.043,2.583,1.577,.019,.034,.139,.008)
    panel(m.metal,5.176,2.151,1.27,.43,.038,.022,.01)
  }
  bake(cab)
}

function runningGear(k,truck,m) {
  const {T,own,group,box,cylinder,rod,mesh,instances,small,bake}=k
  const frame=group(truck)
  for(const s of [-1,1]) {
    box(frame,m.iron,-.28,.955,.606*s,14.83,.255,.153,.037)
    box(frame,m.enamel,-.48,.74,1.115*s,5.8,.825,.305,.135,2)
    box(frame,m.trim,-.48,.436,1.261*s,5.57,.072,.035,.017)
    box(frame,m.metal,-.48,.992,1.267*s,5.51,.045,.035,.016)
    box(frame,m.tire,-7.325,.489,s*.966,.048,.632,.632,.022)
    box(frame,m.tire,5.879,.536,s*1.062,.041,.601,.431,.019)
  }
  for (const x of axles) {
    rod(frame,m.iron,[x,.55,-1.12],[x,.55,1.12],.096)
    rod(frame,m.tire,[x,.55,-.28],[x,.55,.28],.19)
    for(const s of [-1,1]) {
      const z=s*.633
      cylinder(frame,m.tire,x,.791,z,.162,.36)
      for(let j=0;j<4;j++) cylinder(frame,m.iron,x,.676+j*.079,z,.172,.031)
      rod(frame,m.metal,[x-.317,.62,z],[x-.21,1.078,z],.049)
      box(frame,m.iron,x,.567,z,1.03,.078,.153,.031)
      const front=x===axles.at(-1)
      const arch=own(new T.TorusGeometry(front ? .618 : .6,front ? .066 : .034,7,26,PI))
      mesh(frame,arch,front?m.lip:m.iron,x,.533,s*1.238)
      if (front) mesh(frame,arch,m.enamel,x,.533,s*1.155)
    }
  }
  box(frame,m.iron,-7.622,.757,0,.216,.702,2.477,.07)
  box(frame,m.metal,-7.817,.367,0,.144,.168,2.558,.04)
  box(frame,m.white,-7.741,.759,0,.029,.196,.67,.014)
  for(const s of [-1,1]) {
    box(frame,m.jet,-7.744,.758,.902*s,.064,.289,.588,.032)
    for(let j=0;j<3;j++) box(frame,j===2?m.amber:m.tail,-7.784,.76,(.739+j*.161)*s,.036,.185,.136,.017)
    box(frame,m.tail,-7.891,.373,.902*s,.018,.065,.43)
  }
  bake(frame)

  const wheel=new T.Group()
  const turn=(mat,profile)=>{
    const g=own(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),small?22:36))
    mesh(wheel,g,mat).rotation.x=PI/2
  }
  turn(m.tire,[[.328,-.159],[.448,-.171],[.513,-.144],[.545,-.113],
    [.55,-.08],[.54,-.07],[.55,-.06],[.55,-.009],[.538,0],[.55,.009],
    [.55,.06],[.54,.07],[.55,.08],[.545,.113],[.515,.143],[.465,.17],
    [.415,.179],[.394,.175],[.388,.18],[.323,.162],[.328,-.159]])
  turn(m.bright,[[.279,-.151],[.346,-.16],[.347,.157],[.337,.187],[.309,.188],[.291,.166],[.286,.117],[.25,.104],[.116,.147]])
  const disc = (mat,r,z,h,x=0,y=0,n=24) => {
    cylinder(wheel,mat,x,y,z,r,h,n).rotation.x=PI/2
  }
  disc(m.iron,.298,.048,.078)
  disc(m.metal,.185,.127,.052)
  disc(m.bright,.106,.166,.078)
  disc(m.iron,.075,.206,.009)
  for(let i=0;i<10;i++) {
    const a=TAU*i/10
    disc(m.jet,.034,.122,.018,.229*Math.cos(a),.229*Math.sin(a),10)
    disc(m.bright,.019,.169,.032,.145*Math.cos(a),.145*Math.sin(a),6)
  }
  bake(wheel,true)
  const clusters=wheel.children.map(part=>instances(truck,part.geometry,part.material,axles.length*2))
  const hub=new T.Object3D()
  for(const obj of clusters) obj.frustumCulled=false
  return distance=>{
    let i=0
    for(const x of axles) for(const s of [-1,1]) {
      hub.position.set(x,rollingRadius,1.047*s)
      hub.rotation.set(0,s===1?0:PI,-distance/rollingRadius,'ZYX')
      hub.updateMatrix()
      for(const obj of clusters) obj.setMatrixAt(i,hub.matrix)
      i++
    }
    for(const obj of clusters) obj.instanceMatrix.needsUpdate=true
  }
}

function parcelFinish(k, cobalt=false) {
  const m=k.paint(0xffffff,.335,.078)
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 kdLocal;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nkdLocal=position;')
    shader.fragmentShader='varying vec3 kdLocal;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float lift=smoothstep(-.52,.45,kdLocal.y);
      float tail=.085+.024*abs(fract(kdLocal.x*38.)-.5);
      float tape=(1.-smoothstep(.128,.135,abs(kdLocal.x)))*smoothstep(tail,tail+.008,kdLocal.y);
      float rim=smoothstep(.32,.50,abs(kdLocal.z))*(1.-smoothstep(.03,.46,abs(kdLocal.x)));
      vec3 ceramic=mix(${cobalt?'vec3(.005,.024,.31),vec3(.055,.18,.99)':'vec3(.39,.53,.91),vec3(1.,.987,.975)'},lift);
      ceramic=mix(ceramic,vec3(.025,.084,.72),rim*.55*(1.-lift));
      diffuseColor.rgb*=mix(ceramic,${cobalt?'vec3(.52,.7,1.)':'vec3(.32,.5,.98)'},tape);`)
  }
  m.customProgramCacheKey=()=>cobalt?'kdBlue':'kdPorcelain'
  return m
}

function hold(k,truck,m) {
  const {T,group,box,bake,instances,geom,small,paint}=k
  const tray=group(truck)
  box(tray,m.enamel,-1.64,1.252,0,12.3,.197,2.698,.082,2)
  box(tray,m.trim,-1.64,1.353,0,12.23,.051,2.628,.025)
  for(const s of [-1,1]) {
    box(tray,m.metal,-1.63,1.228,s*1.35,12.08,.041,.019)
    for(let i=0;i<10;i++) box(tray,i%3===0?m.amber:m.white,-7.36+1.27*i,1.292,s*1.35,.262,.045,.019,.009)
  }
  bake(tray)

  const load=group(truck)
  const pkg=geom('freight',()=>new k.Round(1,1,1,small?1:2,.239))
  const goods=instances(load,pkg,parcelFinish(k,true),14*3*3)
  const at=new T.Object3D()
  let id=0
  for(let row=0;row<3;row++) for(let ix=0;ix<14;ix++) for(let iz=-1;iz<=1;iz++) {
    at.position.set(-1.64+(ix-6.5)*.846,1.843+row*.924,iz*.814)
    at.scale.set(.833,.922,.804)
    at.rotation.y=(ix+row+iz)%2 ? PI/2 : 0
    if(at.rotation.y) at.scale.set(.804,.922,.833)
    at.updateMatrix()
    goods.setMatrixAt(id++,at.matrix)
  }

  const shell=group(truck)
  const coat=paint(blue,.31,.15,{transparent:true})
  const cut={value:-9}
  coat.onBeforeCompile=shader=>{
    shader.uniforms.kdCut=cut
    shader.vertexShader='varying vec3 kdSkin;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nkdSkin=position;')
    shader.fragmentShader='uniform float kdCut; varying vec3 kdSkin;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float welt=1.-smoothstep(.015,.075,abs(kdSkin.x-kdCut));
      float reveal=1.-smoothstep(kdCut-.42,kdCut+.42,kdSkin.x);
      float flute=smoothstep(.81,.99,cos(kdSkin.x*32.0));
      float sides=smoothstep(1.30,1.34,abs(kdSkin.z));
      float edge=smoothstep(1.36,1.51,abs(kdSkin.y))*sides;
      diffuseColor.rgb*=1.+flute*sides*.11;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.72,1.),max(welt,reveal*.82));
      diffuseColor.a*=mix(1.,.062+.28*edge,reveal);`)
  }
  const skin=box(shell,coat,-1.64,2.88,0,12.29,3.054,2.702,.23,small?3:5)
  skin.renderOrder=4
  const ribs=group(truck)
  const ribPaint=[]
  for(const s of [-1,1]) {
    box(ribs,m.lip,-1.64,1.424,1.348*s,12.02,.103,.04,.019)
    for(const x of [-6.77,3.48]) {
      box(ribs,m.trim,x,3.861,1.348*s,.871,.193,.08,.04,2)
      box(ribs,m.white,x,3.886,1.384*s,.787,.125,.065,.032,2)
    }
  }
  bake(ribs)
  for(const part of ribs.children) {
    const detail=k.own(part.material.clone())
    detail.transparent=true
    part.material=detail
    part.renderOrder=5
    ribPaint.push(detail)
  }
  const doors=[-1,1].map(s=>{
    const hinge=group(truck,-7.807,1.362,1.302*s)
    box(hinge,m.enamel,0,1.457,-s*.651,.115,2.913,1.29,.056,2)
    box(hinge,m.trim,-.061,1.452,-s*.65,.028,2.706,1.103,.012)
    box(hinge,m.lip,-.079,1.459,-s*.652,.017,2.649,1.056)
    for(const dz of [.323,1.03]) {
      k.cylinder(hinge,m.metal,-.127,1.45,-s*dz,.032,2.731)
      for(const y of [.19,1.26,2.712]) box(hinge,m.bright,-.136,y,-s*dz,.082,.097,.103,.019)
    }
    box(hinge,m.metal,-.159,.91,-s*.816,.065,.072,.476,.031)
    for(const y of [.421,1.421,2.421]) {
      k.cylinder(hinge,m.bright,-.028,y,0,.055,.225)
      box(hinge,m.metal,-.094,y,-s*.102,.044,.103,.236,.019)
    }
    return bake(hinge)
  })
  return p=>{
    const open=ease(.588,.688,p)*(1-ease(.782,.887,p))
    const door=ease(.617,.707,p)*(1-ease(.77,.855,p))
    doors[0].rotation.y=-door*1.92
    doors[1].rotation.y=door*1.92
    cut.value=mix(-6.8,6.8,open)
    coat.depthWrite=open===0
    ribs.visible=open<.11
    if(ribs.visible) for(const detail of ribPaint) detail.opacity=1-ease(.008,.11,open)
    load.visible=open>0
  }
}

function shade(k) {
  const {T,own,mesh,geom}=k
  const plane=geom('patch',()=>new T.PlaneGeometry(1,1))
  const masks=new Map()
  return (parent,x,z,w,d,opacity,ratio=.32,y=.009)=>{
    const key=opacity+'/'+ratio
    if(!masks.has(key)) {
      const m=own(new T.MeshBasicMaterial({color:0x1c389a,transparent:true,depthWrite:false,opacity}))
      m.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec2 kdCoord;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nkdCoord=position.xy*2.;')
        shader.fragmentShader='varying vec2 kdCoord;\n'+shader.fragmentShader.replace(
          '#include <color_fragment>',`#include <color_fragment>
          vec2 delta=max(vec2(0.),(abs(kdCoord)-vec2(${ratio.toFixed(3)},.16))/vec2(${(1-ratio).toFixed(3)},.84));
          diffuseColor.a*=1.-smoothstep(.0,1.,length(delta));`)
      }
      m.customProgramCacheKey=()=>key
      masks.set(key,m)
    }
    const o=mesh(parent,plane,masks.get(key),x,y,z)
    o.rotation.x=-PI/2
    o.scale.set(w,d,1)
    return o
  }
}

function freeway(k,world,shadow,truck) {
  const {T,own,geom,mesh,paint,group,box,bake,instances,small}=k
  const road=own(new T.MeshBasicMaterial({color:0xffffff}))
  const distance={value:0}
  road.onBeforeCompile=shader=>{
    shader.uniforms.kdMiles=distance
    shader.vertexShader='varying vec2 kdAsphalt;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nkdAsphalt=position.xy;')
    shader.fragmentShader='varying vec2 kdAsphalt; uniform float kdMiles;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      vec2 p=vec2(kdAsphalt.x+kdMiles,-kdAsphalt.y);
      vec2 aa=max(fwidth(p),vec2(.001));
      float verge=smoothstep(6.14,6.14+aa.y,abs(p.y-3.8));
      vec3 base=mix(vec3(.777,.799,.884),vec3(.866,.877,.918),verge);
      vec2 grid=abs(fract(p/1.85+.5)-.5)*1.85;
      vec2 seams=1.-smoothstep(vec2(.0),aa+.012,grid);
      base*=1.-.064*max(seams.x,seams.y);
      float edge=abs(abs(p.y-3.8)-5.81);
      float lane=abs(abs(p.y-3.8)-1.9);
      float dash=1.-smoothstep(.84,.84+aa.x,abs(mod(p.x+2.31,4.62)-2.31));
      float line=max(1.-smoothstep(.045,.045+aa.y,edge),dash*(1.-smoothstep(.055,.055+aa.y,lane)));
      float shoulder=abs(p.y+8.5);
      line=max(line,1.-smoothstep(.045,.045+aa.y,shoulder));
      diffuseColor.rgb=mix(base,vec3(1.),line);`)
  }
  mesh(world,geom('road',()=>new T.PlaneGeometry(300,260)),road).rotation.x=-PI/2
  const curb=paint(0xf8f8ff,.69), footing=paint(0xbac6e2,.84)
  const fixed=group(world)
  for(const z of [-3.04,10.58]) {
    box(fixed,footing,0,.06,z,236,.12,1.32)
    box(fixed,curb,0,.162,z,236,.128,1.316,.061)
    box(fixed,curb,0,.24,z,236,.068,.341,.03)
  }
  for(const z of [-4.91,-5.04]) box(fixed,footing,0,.01,z,224,.014,.061)
  bake(fixed)
  shadow(truck,.76,-.61,20,6,.21,.68)
  shadow(truck,-.06,0,17.45,3.95,.42,.79,.012)
  for(const x of axles) for(const s of [-1,1]) shadow(truck,x,1.04*s,1.67,.98,.66,.24,.017)

  const blocks=group(world), porcelain=paint(0xffffff,.81)
  porcelain.onBeforeCompile=shader=>{
    shader.vertexShader='varying float kdFoot;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nkdFoot=smoothstep(-.51,-.35,position.y);')
    shader.fragmentShader='varying float kdFoot;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb*=mix(vec3(.56,.67,.96),vec3(1.,.994,.982),kdFoot);`)
  }
  const profiles=[
    geom('block',()=>new k.Round(1,1,1,small?1:2,.093)),
    geom('tower',()=>new T.CylinderGeometry(.5,.5,1,small?16:26)),
    geom('canopy',()=>new T.SphereGeometry(.5,small?10:16,small?7:12)),
    geom('sapling',()=>new k.Round(1,1,1,2,.29))
  ]
  const kit=profiles.map(()=>[])
  const footprints=[]

  const rand=n=>{const v=Math.sin(33.3*n+71)*173.24;return v-Math.floor(v)}
  const put=(i,...args)=>kit[i].push(args)
  for(let i=0;i<13;i++) {
    const x=i*7.5-45, h=3.1+rand(i)*6.7, z=-16-rand(i+20)*3
    put(i%5===3?1:0,x,h/2,z,5.9,h,6)
    footprints.push([x,z,10.6,9.67])
    if(i%3===0) put(0,x,h+.71,z,4,1.42,4.2)
    if(!small) {
      const tall=6+11*rand(i+30)
      put(0,x+2,tall/2,-29,6.84,tall,7)
    }
    for(let j=0;j<(small?2:3);j++) {
      if(rand(i*7+j+51)<.27) continue
      const t=rand(i*9+j), x1=x+j*2.32, z1=-9.32-t*1.89
      const h1=1.44+t*1.61, w=.83+t*1.03
      put(1,x1,h1*.44,z1,.205,h1*.88,.205)
      footprints.push([x1,z1,1.45*w,1.17*w])
      put(i%4===2?3:2,x1,h1,z1,w,w*(j===1?1.73:1.06),w)
    }
  }
  const item=new T.Object3D()
  const city=kit.map((rows,i)=>{
    const objs=instances(blocks,profiles[i],porcelain,rows.length)
    objs.frustumCulled=false
    return {objs,rows}
  })

  const template=shadow(blocks,0,0,1,1,.17,.16)
  const patches=instances(blocks,template.geometry,template.material,footprints.length)
  blocks.remove(template)
  patches.frustumCulled=false
  const base=new T.Object3D()
  base.rotation.x=-PI/2
  const loop=x=>((x%97.5+146.25)%97.5)-48.75

  const gate=group(world)
  const paintBar=paint(0x6686e2,.56,.11)
  for(const s of [-3,10.54]) {
    box(gate,curb,0,3.62,s,.225,7.04,.252,.08)
    box(gate,footing,0,.69,s,.451,.94,.484,.067)
  }
  box(gate,curb,0,7.08,3.77,.421,.442,13.82,.07)
  box(gate,curb,0,6.78,3.87,.38,1.188,5.44,.071)
  box(gate,paintBar,-.201,6.78,3.87,.055,1.039,5.261,.027)
  bake(gate)
  return (travel,p)=>{
    const grow=ease(.178,.229,p)
    const edge=fieldEdge(p)
    const growth=x=>.001+.999*grow*mix(ease(-1,4,edge-x),1,ease(.26,.298,p))
    blocks.visible=grow>0
    gate.visible=p>.269
    distance.value=travel
    footprints.forEach(([x,z,w,d],i)=>{
      const dx=loop(x-travel), scale=growth(dx)
      base.position.set(dx+.19,.013,z-.11)
      base.scale.set(w*scale,d*scale,1)
      base.updateMatrix()
      patches.setMatrixAt(i,base.matrix)
    })
    patches.instanceMatrix.needsUpdate=true
    for(const {objs,rows} of city) {
      rows.forEach(([x,y,z,w,h,d],i)=>{
        const dx=loop(x-travel), scale=growth(dx)
        item.position.set(dx,y*scale,z)
        item.scale.set(w*scale,h*scale,d*scale)
        item.updateMatrix()
        objs.setMatrixAt(i,item.matrix)
      })
      objs.instanceMatrix.needsUpdate=true
    }
    gate.position.x=-travel
  }
}

function parcels(k,scene) {
  const {T,group,instances,geom,small}=k
  const field=group(scene), stamp=new T.Object3D()
  const n=small?30:44
  const matte=parcelFinish(k)
  const hero=instances(field,geom('hero',()=>new k.Round(1,1,1,small?3:5,.272)),matte,4*6)
  const floor=instances(field,geom('tile',()=>new k.Round(1,1,1,1,.25)),matte,(n+14)*n-4)
  hero.frustumCulled=floor.frustumCulled=false

  const glaze={value:0}
  const finish=matte.onBeforeCompile
  matte.onBeforeCompile=shader=>{
    finish(shader)
    shader.uniforms.kdReveal=glaze
    shader.vertexShader='varying float kdHeight;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nkdHeight=(instanceMatrix * vec4(position,1.)).y;')
    shader.fragmentShader='varying float kdHeight; uniform float kdReveal;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`outgoingLight=mix(outgoingLight,vec3(1.),(1.-kdReveal)*.96*(1.-smoothstep(2.9,3.74,kdHeight)));
      #include <opaque_fragment>`)
  }
  matte.customProgramCacheKey=()=> 'kdTile'
  const tiles=[]
  for(let i=0;i<n+14;i++) for(let j=0;j<n;j++){
    const x=i-n/2+.5,z=j-n/2+.5
    if(Math.abs(x)+Math.abs(z)>1) tiles.push([x,z,Math.hypot(x,z),(i+j)%2])
  }
  const pv=new T.Matrix4()
  return (p,turn,camera)=>{
    field.visible=p<.298
    if(!field.visible) return
    const flatten=ease(.057,.148,p)
    glaze.value=ease(.044,.103,p)
    let id=0
    for(let j=0;j<6;j++) for(const x of [-.5,.5]) for(const z of [-.5,.5]) {
      const up=ease(-1,3,x-wipeAt(p))
      const y=4.5-j-4*flatten
      const gap=.022+.051*(1-ease(.016,.056,p))
      stamp.scale.setScalar(.981*Math.max(.001,up))
      stamp.position.set(x*(1+gap),y-j*gap-3*(1-up),z*(1+gap))
      stamp.rotation.y=((x+z+j+2)%2)*PI/2+turn*(j%2?-1:1)
      stamp.updateMatrix()
      hero.setMatrixAt(id++,stamp.matrix)
    }
    hero.instanceMatrix.needsUpdate=true
    hero.visible=p<.226
    floor.visible=p>.058
    if(!floor.visible)return
    const spread=ease(.056,.144,p)*32+ease(.151,.225,p)*12
    camera.updateMatrixWorld()
    const e=pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements
    const edge=fieldEdge(p)
    let count=0
    tiles.forEach(([x,z,r,flip])=>{
      const u=ease(-1,5,spread-r), v=ease(-1,3,x-edge)
      const scale=.982*u*v
      if(scale<.01) return
      const y=.5-3*(1-u)-1.65*(1-v)+.102*Math.sin(r*.9-p*86)
      const depth=e[3]*x+e[7]*y+e[11]*z+e[15]
      if(Math.abs(e[0]*x+e[4]*y+e[8]*z+e[12])>depth+6 ||
        Math.abs(e[1]*x+e[5]*y+e[9]*z+e[13])>depth+6) return
      stamp.position.set(x,y,z)
      stamp.scale.setScalar(scale)
      stamp.rotation.y=flip*PI/2
      stamp.updateMatrix()
      floor.setMatrixAt(count++,stamp.matrix)
    })
    floor.count=count
    floor.instanceMatrix.needsUpdate=true
  }
}

function wipeAt(p) { return mix(-22,23,ease(.146,.286,p)) }
function fieldEdge(p) { return wipeAt(p)+ease(.232,.298,p)*17 }

const dolly = [
  [0,    -44,32,.16,.34,5.04],
  [.044, -38,31,.34,.64,4.22],
  [.146,  41,49,.44,.55,.48],
  [.248,  39,41,.32,.43,2.12],
  [.295,   5,35,.47,.54,2.18],
  [.363, -33,10,.713,.63,1.97],
  [.511,  29,36,.654,.59,2.08],
  [.646, -62,26,.63,.69,2.2],
  [.753, -43,41,.714,.71,2.07],
  [.839, -34,37,.67,.65,2.13],
  [.934, -43,39,.566,.565,2.18],
  [1,    -46,47,.435,.49,2.15]
]
function shot(p) {
  let i=1
  while(i<dolly.length-1 && p>dolly[i][0]) i++
  const a=dolly[i-1],b=dolly[i],u=ease(a[0],b[0],p)
  return a.slice(1).map((v,j)=>mix(v,b[j+1],u))
}

function compose(camera, p, aspect, portion, orbit, tilt, small) {
  const [yaw,elevation,wide,high,y]=shot(p)
  const az=clamp(yaw+orbit,-94,94)*rad, el=clamp(elevation+tilt,7,73)*rad
  const ca=Math.cos(az), sa=Math.sin(az), ce=Math.cos(el), se=Math.sin(el)
  const half=Math.tan(camera.fov*rad/2)
  const usable=aspect*portion
  const truckWidth=mix(wide,Math.min(.86,wide+.16),clamp((1.18-usable)*1.8))
  const truckHeight=high+(small ? .07 : 0)
  let distance=0
  for(const x of [-7.89,7.93]) for(const z of [-1.39,1.39]) for(const dy of [-y,4.41-y]){
    const side=x*ca-z*sa, front=x*sa+z*ca
    const depth=front*ce+dy*se, up=dy*ce-front*se
    distance=Math.max(distance,depth+Math.max(Math.abs(side)/(usable*truckWidth),Math.abs(up)/truckHeight)/half)
  }
  const startWidth=mix(.16,.35,ease(0,.05,p))+(small ? .16 : 0)
  const close=Math.max(2.76/(startWidth*usable),2.86/mix(.315,.65,ease(0,.05,p)))/(2*half)
  const field=Math.min(small?14.2:18.9,(small?19:30)/usable)/(2*half)
  const flight=mix(close,field,ease(.05,.141,p))
  distance=mix(flight,distance,ease(.16,.252,p))
  camera.position.set(distance*ce*sa,y+distance*se,distance*ce*ca)
  camera.lookAt(0,y,0)
  camera.setViewOffset(aspect,1,(1-portion)*aspect*.5,0,aspect,1)
  return distance
}

function buildStage({T,renderer,RoundedBoxGeometry},small) {
  const k=workshop(T,RoundedBoxGeometry,small)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(24,1,.28,240)
  scene.background=new T.Color(0xfffefc)
  scene.fog=new T.Fog(0xfffefc,40,75)
  lighting(k,scene)
  const m=palette(k)
  const world=k.group(scene), truck=k.group(world)
  const roll=runningGear(k,truck,m)
  cabin(k,truck,m)
  const inspect=hold(k,truck,m)
  const drive=freeway(k,world,shade(k),truck)
  const stack=parcels(k,scene)
  let aspect=1, prev=null
  return {
    resize(w,h){aspect=w/h;prev=null},
    render(s){
      if(!s.view) return false
      const {phase:p,portion,orbit,tilt}=s.dispatch

      if(prev && prev.phase===p && prev.portion===portion &&
        Math.abs(prev.orbit-orbit)<.003 && Math.abs(prev.tilt-tilt)<.003) return
      prev=s.dispatch
      const d=compose(camera,p,aspect,portion,orbit,tilt,small)
      scene.fog.near=d+6
      scene.fog.far=d+(small?29:39)
      stack(p,.041*Math.sin(orbit*rad*1.9),camera)
      world.visible=p>.133
      if(world.visible) {
        world.position.y=-8*(1-ease(.133,.175,p))
        const gap=wipeAt(p)-9-14*(1-ease(.149,.203,p))
        truck.position.x=gap< -6?gap:gap<6?-((gap-6)**2)/24:0
        const travel=(p-.846)*156
        drive(travel,p)
        roll(travel+truck.position.x)
        inspect(p)
      }
      renderer.render(scene,camera)
    },
    dispose(){
      scene.environment=null
      scene.clear()
      k.dispose()
    }
  }
}

export function mount(root, plan, api, def) {
  const scene=root.querySelector('.kd-dispatch')
  const find=selector=>scene.querySelector(selector)
  const stage=find('.kd-stage'), canvas=find('.kd-view')
  const ledger=find('.kd-ledger'), engraving=find('.kd-engraving')
  const bearing=find('.kd-bearing'), numeral=find('.kd-count span')
  const paragraphs=[...scene.querySelectorAll('.kd-copy > div')]
  const buttons=[...scene.querySelectorAll('.kd-stops button')]
  const [back,next]=scene.querySelectorAll('.kd-switch button')
  const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:api.signal})
  let stacked=false, sidebar=0, width=1, height=1
  const resize=()=>{
    width=Math.max(1,stage.clientWidth)
    height=Math.max(1,stage.clientHeight)
    stacked=ledger.clientWidth>width*.8
    sidebar=stacked?0:ledger.offsetWidth/width
  }
  resize()
  const rig=projection(canvas,api,kit=>buildStage(kit, width<=760))
  let current=-1, lastP=-1, lastLayout='', drag=null, yaw=0, pitch=0
  let focus=null, previous=0, velocity=0
  function select(index) {
    current=index
    numeral.textContent=index+1
    paragraphs.forEach((el,i)=>{
      el.setAttribute('aria-hidden',String(index!==i))
      buttons[i].setAttribute('aria-pressed',String(index===i))
    })
    back.disabled=index===0
    next.disabled=index===buttons.length-1
  }
  select(0)
  const go=i=>{if(i>=0 && i<stops.length) api.go(stops[i])}
  buttons.forEach((el,i)=>listen(el,'click',()=>go(i)))
  listen(back,'click',()=>go(current-1))
  listen(next,'click',()=>go(current+1))

  listen(stage,'pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || drag) return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,start:yaw,tilt:pitch,moved:false}
    stage.setPointerCapture(e.pointerId)
    velocity=0
  })
  listen(stage,'pointermove',e=>{
    if(!drag || drag.id!==e.pointerId) return
    drag.dx=e.clientX-drag.x
    drag.dy=e.clientY-drag.y
    if(Math.abs(drag.dx)+Math.abs(drag.dy)>6) {
      drag.moved=true
      stage.classList.add('kd-grab')
    }
  })
  function release(e) {
    if(!drag || drag.id!==e.pointerId) return
    const tap=!drag.moved && e.type==='pointerup'
    drag=null
    stage.classList.remove('kd-grab')
    if(stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId)
    if(tap) go(lastP<.297?0:(current+1)%stops.length)
  }
  for(const ev of ['pointerup','pointercancel','lostpointercapture']) listen(stage,ev,release)
  listen(engraving,'pointermove',e=>{
    const box=engraving.getBoundingClientRect()
    focus=[(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height]
  })
  listen(engraving,'pointerleave',()=>{focus=null})

  function updatePaper(p,index,show,reduced) {
    const css=scene.style
    scene.classList.toggle('kd-quiet',!!reduced)
    ledger.inert=show<.12
    css.setProperty('--kd-enter',show)
    css.setProperty('--kd-road-in',ease(.129,.225,p))
    const open=ease(.588,.69,p)*(1-ease(.78,.89,p))
    css.setProperty('--kd-open',open)
    css.setProperty('--kd-run',(-p*690)+'px')
    const zoom=ease(.492,.582,p)*(1-ease(.611,.691,p))
    css.setProperty('--kd-zoom',1+zoom*1.43)
    css.setProperty('--kd-pan',zoom*29+'%')
    css.setProperty('--kd-lift',zoom*36+'%')
    css.setProperty('--kd-skew',(-26*zoom-12*open+6*ease(.84,.94,p))+'deg')
    const a=p*TAU*1.43
    bearing.setAttribute('transform',`translate(${190+164*Math.cos(a)} ${151+93*Math.sin(a)})`)
    css.setProperty('--kd-ring',ease(.32,.477,p)*(1-ease(.524,.575,p)))
    buttons.forEach((el,i)=>{
      const t=clamp((p-bounds[i])/(bounds[i+1]-bounds[i]))
      el.style.setProperty('--kd-fill',i===index?Math.max(.09,t):t)
    })
    if(current!==index) select(index)
  }

  return {
    frame(s) {
      if(!s.view) {
        if(drag && stage.hasPointerCapture(drag.id)) stage.releasePointerCapture(drag.id)
        rig.frame(s)
        yaw=pitch=velocity=0
        focus=drag=null
        stage.classList.remove('kd-grab')
        return
      }
      const p=clamp(s.p), index=stageAt(p)
      const phase=s.reduced?stops[index]:p
      const show=stacked||s.reduced?1:ease(.249,.318,p)
      const layout=width+'/'+height+'/'+!!s.reduced
      if(p!==lastP || layout!==lastLayout) {
        updatePaper(phase,index,show,s.reduced)
        lastP=p
        lastLayout=layout
      }
      const dt=clamp(s.dt||.016,.001,.07)
      if(drag?.moved) {
        previous=yaw
        yaw=clamp(drag.start-drag.dx/width*174,-106,106)
        pitch=clamp(drag.tilt+drag.dy/height*52,-16,22)
        velocity=clamp((yaw-previous)/dt,-95,95)
      } else if(!drag) {
        velocity*=Math.exp(-dt*9)
        yaw=s.reduced?0:(yaw+dt*velocity)*Math.exp(-dt*3.5)
        pitch=s.reduced?0:pitch*Math.exp(-dt*4.2)
      }
      const mx=s.reduced?0:s.x||0,my=s.reduced?0:s.y||0
      const orbit=yaw+mx*4.3, tilt=pitch-my*2.4
      const glow=focus || [.17+ease(.28,.94,phase)*.68+mx*.115,.48+my*.12]
      if(!stacked) {
        engraving.style.setProperty('--kd-spot',`${glow[0]*100}% ${glow[1]*100}%`)
        engraving.style.setProperty('--kd-strength',focus?1:.34+.48*ease(.474,.54,phase))
      }
      if(!canvas.classList.contains('is-rendered'))
        scene.style.setProperty('--kd-lean',orbit*.18+'deg')
      rig.frame({...s,dispatch:{phase,portion:1-sidebar*show,orbit,tilt}})
    },
    resize(){resize();rig.resize?.();lastLayout=''},
    dispose(){
      if(drag && stage.hasPointerCapture(drag.id)) stage.releasePointerCapture(drag.id)
      rig.dispose()
    }
  }
}
