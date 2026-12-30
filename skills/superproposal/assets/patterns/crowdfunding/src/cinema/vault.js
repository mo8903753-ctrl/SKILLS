import {cases, resources} from '../model/cases.js'
import {clamp, fade, lerp, cycle, mediaPath, on, ns} from '../core/ui.js'
import {projection} from './projection.js'

function catalogue(plan) { return patternInput("cinema/vault.catalogue", arguments[0]) }

const arrow = '<svg aria-hidden="true" fill="none" viewBox="0 0 28 20"><path d="M1 10H26M17 1l9 9-9 9" stroke="currentColor" stroke-width="1.6"/></svg>'
export function markup(plan,def) {
  const data = catalogue(plan)
  return `<div class="vlt" role="group" aria-label="${data.title}">
    <div class="vlt-field" aria-hidden="true">
      <canvas class="vlt-gl"></canvas>
      <div class="vlt-back"><svg preserveAspectRatio="none"><path fill="none"/></svg></div>
    </div>
    <div class="vlt-head">
      <span class="vlt-count">${ns(data.projects)}待填</span>
      <h2>${data.title}</h2>
      <span class="vlt-count">${ns(data.events)}待填</span>
      <button class="vlt-home" type="button" hidden>待填</button>
    </div>
    <div class="vlt-foot">
      <div class="vlt-text">
        <div class="vlt-line"><h3></h3><span class="vlt-meta"></span><strong></strong></div>
        <p class="vlt-story"></p><p class="vlt-credit"></p>
      </div>
      <div class="vlt-actions">
        <button type="button" class="vlt-prev" aria-label="待填">${arrow}</button>
        <button type="button" class="vlt-open">待填</button>
        <button type="button" class="vlt-next" aria-label="待填">${arrow}</button>
      </div>
    </div>
  </div>`
}

const rows = [[0,1,2],[5,4,3],[6,7,8,9],[13,12,11,10]]
const positions = []
rows.forEach((line,r)=>line.forEach((id,col)=>{
  positions[id] = {u:(col-1)*6, v:r*4, period:line.length*6}
}))
const first = .144, step = .054
const stop = i => first + step*i
const wrap = (v,length) => cycle(v+length/2,length)-length/2
function tour(p) {
  const f = (p-first)/step, last = positions.length-1
  const a = clamp(Math.floor(f),0,last), b = Math.min(a+1,last)
  const i = clamp(Math.round(f),0,last)
  const t = fade(.16,.84,f-a)
  const start = fade(.038,first,p), end = fade(stop(last),.974,p)
  const shift = positions[a].v!==positions[b].v
  let u = lerp(positions[a].u,positions[b].u,t)
  let v = lerp(positions[a].v,positions[b].v,t)
  let zoom = Math.cos(Math.PI*t)**2
  if (f<0) {
    u = lerp(.35,positions[0].u,start)
    v = lerp(2,0,start)
    zoom = fade(.076,first,p)
  } else if(f>=last) {
    u = lerp(positions[last].u,1,end)
    v = lerp(positions[last].v,14,end)
    zoom = 1-fade(stop(last),.938,p)
  }
  const sweep = !shift && f>0 && f<last ? Math.sin(Math.PI*t)**2 : 0
  return {u,v,i,zoom,sweep}
}

function layout(entry) {
  if(entry.kind==='project'){
    const split=entry.record ? .62 : .74
    const inset=entry.record ? .28 : .36
    return [
      [[0,0,2,1],[0,0,.76,split],[0,0,1,.38]],
      [[2,0,1,1],[.76-inset,split,inset,1-split],[0,.38,.55,.34]],
      [[0,1,3,1],[0,split,.76-inset,1-split],[0,.72,.55,.28]],
      [[3,0,1,2],[.76,0,.24,1],[.55,.38,.45,.62]]
    ]
  }
  if(entry.plates.length===2)return [
    [[0,0,2,2],[0,0,.50,1],[0,0,1,.50]],
    [[2,0,2,2],[.50,0,.50,1],[0,.50,1,.50]]
  ]
  if(entry.plates.length===3)return [
    [[0,0,2,1],[0,0,.49,.5],[0,0,.5,.35]],
    [[0,1,2,1],[0,.5,.49,.5],[.5,0,.5,.35]],
    [[2,0,2,2],[.49,0,.51,1],[0,.35,1,.65]]
  ]
  const extra = entry.plates.length===5
  const span=extra?1:2, width=extra?.285:.5, height=extra?.23:.5
  const prints=[0,1,2,3].map(k=>{
    const col=k%2,row=k>>1
    const portrait=extra ? [col*.5,row*height,.5,height] : [0,k*.25,1,.25]
    return [[col*span,row,span,1],[col*width,row*.5,width,.5],portrait]
  })
  if(extra)prints.push([[2,0,2,2],[.57,0,.43,1],[0,.46,1,.54]])
  return prints
}

const R = 12, L = 104, D = 15
const radius = (v) => L-R+R*Math.cos(v/R)
function surface(u,v,out) {
  const a = u/L, r = radius(v)
  out.x = r*Math.sin(a)
  out.y = -R*Math.sin(v/R)
  out.z = r*Math.cos(a)-L
  return out
}
function screenPoint(q,cam) {
  const k = cam.f/(D-q.z)
  return [cam.cx+q.x*k,cam.cy-q.y*k]
}
function optics(s,pose,space) {
  const {w,h} = s, z = pose.zoom
  const upright = w < h*.91
  const f = Math.min(h*1.67,w*2.06)*(1+.19*(pose.sweep||0))
  const pitch = lerp(upright?-1.45:-3.45,-.65,z)
  const mid = lerp(h*.534,(space.top+h-space.base)*.5,z)
  const cy = mid-R*Math.sin(pitch/R)*f/(D+R*(1-Math.cos(pitch/R)))
  const avail = Math.max(64,h-space.top-space.base)
  const ratio = upright ? .64 : 1.91
  const width = Math.min(w*(upright?.95:.925),avail*(upright?.89:2.03))
  const height = Math.min(avail,width/ratio)
  return {w,h,f,pitch,cy,cx:w*.5,mid,width,height,upright,
    ...pose, gap:Math.max(3,Math.min(width,height)*.019)}
}
function patch(cam,id) {
  const pos = positions[id], other = id!==cam.i
  const x = wrap(pos.u-cam.u,pos.period), y = wrap(pos.v-cam.v,rows.length*4)
  const z = other ? 0 : cam.zoom
  return {id,x,y,z,alpha:other?1-fade(.18,.91,cam.zoom):1}
}
function poseTile(group,k,rects,cam) {
  const [a,b,c,d] = rects[0]
  const [l,t,w,h] = rects[cam.upright?2:1]
  const z = fade(k*.06,.77+k*.043,group.z)
  const show = group.id===cam.i && k===cam.inspect
  const amount = show ? cam.enlarge : 0
  const x = group.x+a-2, y = group.y+b-1+cam.pitch
  const gap = cam.gap
  const width = Math.max(1,cam.width*lerp(w,1,amount)-gap)
  const height = Math.max(1,cam.height*lerp(h,1,amount)-gap)
  const px = (l*(1-amount)-.5)*cam.width+gap/2
  const py = (t*(1-amount)-.5)*cam.height+gap/2
  const lift = cam.hover===group.id ? cam.lift : 0
  const alpha = group.alpha*(1-.8*fade(6.6,10.8,-y-d/2))*(1-.82*fade(.34,.68,Math.abs(x+c/2)*cam.f/D/cam.w))
  return {x,y,c,d,z,px,py,width,height,lift,amount,alpha:lerp(alpha,1,z)*(show?1:1-cam.enlarge),
    aspect:lerp(c/d,width/height,z), id:group.id}
}

function vertex(q,s,t,cam,out) {
  const u = q.x+.018+(q.c-.036)*s, v = q.y+.018+(q.d-.036)*t
  surface(u,v,out)
  out.z += .018+q.lift*.22
  if(q.z>0) {
    const k = (D-5)/cam.f
    const x = q.px+q.width*s, y = q.py+q.height*t
    const bow = Math.sin(q.z*Math.PI)
    const depth = (x*cam.mx-y*cam.my)*k*.017
    out.x = lerp(out.x,x*k,q.z)
    out.y = lerp(out.y,(cam.cy-cam.mid-y)*k,q.z)
    out.z = lerp(out.z,5+depth,q.z)+bow*1.13
  }
  return out
}

function crop(plate,aspect,ratio,zoom) {
  let [x,y,w,h] = plate.box
  const ar = w*ratio/h
  const fill = plate.fit ? 1-fade(.35,.94,zoom) : 1
  const sx = lerp(Math.max(1,aspect/ar),Math.min(1,aspect/ar),fill)
  const sy = lerp(Math.max(1,ar/aspect),Math.min(1,ar/aspect),fill)
  return [x+w*(1-sx)/2,y+h*(1-sy)/2,w*sx,h*sy]
}

const gridVertex = `
  varying vec2 cells;
  void main(){
    cells=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const gridFragment = `
  varying vec2 cells;
  uniform vec2 travel;
  uniform vec2 cursor;
  uniform float quiet;
  uniform float weight;
  void main(){
    vec2 st=cells+travel;
    vec2 edge=abs(fract(st+.5)-.5)/max(fwidth(st),vec2(.0001));
    float line=1.-smoothstep(.04,1.05*weight,min(edge.x,edge.y));
    float horizon=1.-smoothstep(5.,13.2,abs(cells.y));
    float light=exp(-.035*dot(cells,cells));
    vec2 dist=(cells-cursor)*vec2(.67,1.);
    float ink=exp(-dot(dist,dist)*.58);
    vec3 white=vec3(.17+.175*light);
    vec3 blue=vec3(.051,.227,.804);
    gl_FragColor=vec4(mix(white,blue,ink)*horizon*line*quiet,1.);
  }`

const printFragment = `
  varying vec2 cells;
  uniform sampler2D printMap;
  uniform vec4 box;
  uniform float opacity;
  uniform float roundness;
  uniform float ratio;
  void main(){
    vec2 p=box.xy+vec2(cells.x,1.-cells.y)*box.zw;
    vec3 col=texture2D(printMap,vec2(p.x,1.-p.y)).rgb;
    if(min(p.x,p.y)<0.||max(p.x,p.y)>1.) col=vec3(.038);
    vec2 q=(abs(cells-.5)-.5)*vec2(ratio,1.)+roundness;
    float cut=length(max(q,vec2(0.)))-roundness;
    float aa=max(fwidth(cut),.0001);
    float mask=1.-smoothstep(.0,aa,cut);
    gl_FragColor=vec4(col,opacity*mask);
  }`
function stage(T,renderer,images,getScene) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(45,1,.1,160)
  camera.position.z=D
  const plane = new T.PlaneGeometry(1,1,96,100)
  const coord = plane.attributes.position, uv = plane.attributes.uv
  const tmp = {}
  for(let j=0;j<coord.count;j++){
    const u=(uv.getX(j)-.5)*68, v=(.5-uv.getY(j))*26.6
    surface(u,v,tmp)
    coord.setXYZ(j,tmp.x,tmp.y,tmp.z)
    uv.setXY(j,u,v)
  }
  const grid = new T.ShaderMaterial({
    vertexShader:gridVertex,fragmentShader:gridFragment,depthWrite:false,
    uniforms:{travel:{value:new T.Vector2()},cursor:{value:new T.Vector2()},quiet:{value:1},weight:{value:1}}
  })
  const shell = new T.Mesh(plane,grid)
  shell.frustumCulled=false
  scene.add(shell)
  const textures = new Map(), pool = []
  const aniso = Math.min(4,renderer.capabilities.getMaxAnisotropy())
  function getTexture(file) {
    let texture = textures.get(file)
    if(!texture) {
      texture = new T.Texture(images.get(file))
      texture.anisotropy = aniso
      texture.needsUpdate = true
      textures.set(file,texture)
    }
    return texture
  }
  function newPrint(){
    const geometry = new T.PlaneGeometry(1,1,12,8)
    geometry.attributes.position.setUsage(T.DynamicDrawUsage)
    const material = new T.ShaderMaterial({
      transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,
      vertexShader:gridVertex,fragmentShader:printFragment,
      uniforms:{printMap:{value:null},box:{value:new T.Vector4()},opacity:{value:1},roundness:{value:0},ratio:{value:1}}
    })
    material.forceSinglePass=true
    const mesh = new T.Mesh(geometry,material)
    mesh.frustumCulled=false
    pool.push(mesh)
    scene.add(mesh)
    return mesh
  }
  return {
    render(s){
      const frame = getScene()
      if(!frame || !s.view || !frame.tiles.length)return false
      const {cam,tiles} = frame
      camera.aspect = cam.w/cam.h
      camera.fov = Math.atan(cam.h/(2*cam.f))*360/Math.PI
      camera.updateProjectionMatrix()
      camera.projectionMatrix.elements[8] = 1-2*cam.cx/cam.w
      camera.projectionMatrix.elements[9] = 2*cam.cy/cam.h-1
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      grid.uniforms.travel.value.set(cam.u,cam.v-cam.pitch)
      grid.uniforms.cursor.value.set(cam.mx*cam.w*D/(2*cam.f),cam.pitch+cam.my*cam.h*D/(2*cam.f))
      grid.uniforms.weight.value = clamp(renderer.domElement.width/cam.w,.92,2)
      grid.uniforms.quiet.value = 1-.91*cam.zoom
      let count = 0
      for(const tile of tiles){
        const {q,plate,box} = tile
        const mesh = pool[count] || newPrint()
        mesh.visible = true
        mesh.renderOrder = ++count
        const params = mesh.material.uniforms
        params.printMap.value=getTexture(plate.file)
        params.box.value.fromArray(box)
        params.opacity.value=q.alpha
        params.ratio.value=q.aspect
        params.roundness.value=.018*q.z
        const {position,uv} = mesh.geometry.attributes
        for(let j=0;j<position.count;j++){
          vertex(q,uv.getX(j),1-uv.getY(j),cam,tmp)
          position.setXYZ(j,tmp.x,tmp.y,tmp.z)
        }
        position.needsUpdate=true
      }
      for(let k=count;k<pool.length;k++)pool[k].visible=false
      renderer.render(scene,camera)
      return true
    },
    dispose(){
      for(const obj of [shell,...pool]) {
        obj.geometry.dispose()
        obj.material.dispose()
      }
      for(const texture of textures.values())texture.dispose()
      textures.clear()
      scene.clear()
    }
  }
}

function exhibits(entries,images,cam) {
  const tiles = [], point = {}

  const active=entries[cam.i]
  if(active.plates.length===2 && cam.zoom>0){
    const {file,box}=active.plates[0], img=images.get(file)
    if(img.naturalHeight){
      const ratio=img.naturalWidth*box[2]/(img.naturalHeight*box[3])
      const wanted=cam.width/(ratio*(cam.upright?.5:2))
      cam.height=lerp(cam.height,Math.min(cam.height,wanted),cam.zoom)
    }
  }
  const span = cam.w*D/cam.f
  for(const entry of entries) {
    const {id,plates,rects} = entry
    const group = patch(cam,id)
    if(group.alpha<.003)continue
    const period = positions[id].period
    const copies = span*1.6+4 > period && group.z===0 ? [0,-period,period] : [0]
    for(const shift of copies) {
      const g = {...group,x:group.x+shift}
      if(!g.z && Math.abs(g.x)>span*.92+3)continue
      for(let k=0;k<plates.length;k++){
        const plate=plates[k], img=images.get(plate.file)
        if(img.complete===false || !img.naturalWidth)continue
        const q=poseTile(g,k,rects[k],cam)
        if(q.alpha<.008)continue
        const corners = [[0,0],[1,0],[1,1],[0,1]].map(([s,t])=>screenPoint(vertex(q,s,t,cam,point),cam))
        if(corners.every(([x])=>x<0)||corners.every(([x])=>x>cam.w)||
           corners.every(([,y])=>y<0)||corners.every(([,y])=>y>cam.h))continue
        const ratio=img.naturalWidth/img.naturalHeight
        const box=crop(plate,q.aspect,ratio,q.z)
        if(q.amount){
          const whole=crop({box:[0,0,1,1],fit:true},q.aspect,ratio,1)
          for(let j=0;j<4;j++)box[j]=lerp(box[j],whole[j],q.amount)
        }
        tiles.push({q,plate,corners,box,k})
      }
    }
  }
  return tiles.sort((a,b)=>a.q.amount-b.q.amount || a.q.z-b.q.z || a.q.y-b.q.y)
}

function pick(tiles,x,y) {
  for(let n=tiles.length-1;n>=0;n--){
    const {corners,q} = tiles[n]
    if(q.alpha<.17)continue
    if(corners.every(([a,b],j)=>{
      const [c,d]=corners[(j+1)%4]
      return (c-a)*(y-b)-(d-b)*(x-a)>=0
    }))return q.id
  }
  return -1
}

function quad([[x,y],[a,b],[c,d],[e,f]]) {
  const dx=x-a+c-e, dy=y-b+d-f
  const det=(a-c)*(f-d)-(e-c)*(b-d)
  if(Math.abs(det)<.0001)return 'scale(0)'
  const g=(dx*(f-d)-dy*(e-c))/det, h=(dy*(a-c)-dx*(b-d))/det
  return 'matrix3d('+[(a-x+a*g)/100,(b-y+b*g)/100,0,g/100,
    (e-x+e*h)/100,(f-y+f*h)/100,0,h/100,0,0,1,0,x,y,0,1].join(',')+')'
}
function fallback(host,images) {
  const path=host.querySelector('path'), prints=[]
  let last=''
  return ({cam,tiles})=>{
    const key=[cam.u,cam.v,cam.zoom,cam.w,cam.h,cam.mid].map(n=>n.toFixed(3)).join('/')
    if(last!==key){
      last=key
      let lines=''
      const pt={}
      function segment(x,v,op){
        const [a,b]=screenPoint(surface(x,v,pt),cam)
        lines+=op+a.toFixed(1)+' '+b.toFixed(1)
      }
      for(let i=-27;i<=27;i++){
        const u=i-cam.u%1
        for(let j=-24;j<=24;j++)segment(u,j*.53,j===-24?'M':'L')
      }
      for(let j=-12;j<=12;j++){
        const v=j+(cam.pitch-cam.v)%1
        for(let i=-26;i<=26;i+=2)segment(i,v,i===-26?'M':'L')
      }
      path.setAttribute('d',lines)
      path.style.opacity=String(1-.92*cam.zoom)
    }
    for(let j=0;j<tiles.length;j++) {
      const {q,plate,corners,box:[x,y,w,h]}=tiles[j]
      let node=prints[j]
      if(!node){
        node=document.createElement('div')
        node.append(document.createElement('img'))
        host.append(node)
        prints.push(node)
      }
      node.hidden=false
      node.style.transform=quad(corners)
      node.style.opacity=String(q.alpha)
      const img=node.firstChild
      if(node.dataset.file!==plate.file){
        node.dataset.file=plate.file
        img.src=images.get(plate.file).src
      }
      img.style.cssText='width:'+100/w+'%;height:'+100/h+'%;left:'+(-x*100/w)+'%;top:'+(-y*100/h)+'%'
    }
    for(let j=tiles.length;j<prints.length;j++)prints[j].hidden=true
  }
}

export function mount(root,plan,api,def) {
  const find = name => root.querySelector('.vlt'+name)
  const host=find(''), field=find('-field'), canvas=find('-gl')
  const home=find('-home'), open=find('-open'), line=find('-line')
  const head=find('-head'), foot=find('-foot'), story=find('-story'), credit=find('-credit')
  const title=line.querySelector('h3'), amount=line.querySelector('strong'), meta=find('-meta')
  const data = catalogue(plan)
  const entries=data.entries.map((d,id)=>({...d,id,rects:layout(d)}))
  const images=new Map()
  for(const {plates} of entries)for(const {file} of plates){
    if(images.has(file))continue
    const image=new Image()
    image.decoding='async'
    image.src=mediaPath(file)
    images.set(file,image)
  }
  let scene=null, state=null, flying=null, drag=null, hover=-1, lift=0, offset=0, drift=0
  let selected=-1, detail=false, disposed=false, dirty=true, space, selectedPlate=-1, inspect=0, inspecting=false
  const drawFallback=fallback(find('-back'),images)
  const rig=projection(canvas,api,({T,renderer})=>stage(T,renderer,images,()=>scene))
  const watch=typeof ResizeObserver==='function'?new ResizeObserver(()=>{ dirty=true }):null
  watch?.observe(foot)
  watch?.observe(head)
  function resize(){
    dirty=true
    rig.resize?.()
  }
  function caption(id,expanded){
    if(selected===id && detail===expanded)return
    selected=id
    detail=expanded
    const d=entries[id]
    host.classList.toggle('vlt-close',detail)
    home.hidden=!detail
    title.textContent=d.name
    amount.textContent=d.amount || ''
    meta.textContent=d.platform || d.category
    credit.textContent=d.credit
    story.textContent=detail ? d.description : '待填'
    open.textContent=detail?'待填':'待填'
    open.setAttribute('aria-label',open.textContent+' · '+d.name)
    dirty=true
  }
  function focus(id) {
    if(!scene || !state?.view)return
    const target=id<0?(state.p>.5?.98:.038):stop(id)
    const {u,v,zoom,i}=scene.cam
    const to=tour(target)

    if(id>=0){
      to.u=u+wrap(to.u-u,positions[id].period)
      to.v=v+wrap(to.v-v,rows.length*4)
    }
    flying={target,from:{u,v,zoom,i},to,elapsed:0,origin:state.p}
    selectedPlate=-1
    inspecting=false
    inspect=offset=drift=lift=0
    hover=-1
    api.go(target)
  }
  function move(by) {
    focus(cycle((flying?.to.i ?? selected)+by,entries.length))
  }
  function flight(s){
    const d=flying
    if(!d)return tour(s.p)
    d.elapsed+=s.dt
    const {from,to,target,elapsed}=d
    const arrived=Math.abs(target-s.p)<.001
    const interrupted=(s.p-target)*(s.p-d.origin)>.0002
    if(interrupted||elapsed>1.16||(arrived&&(elapsed>.61||s.reduced))){
      flying=null
      return tour(s.p)
    }
    if(s.reduced)return to
    const both=from.zoom>.2 && to.zoom>.2 && from.i!==to.i
    const t=fade(0,.61,elapsed)
    let zoom=lerp(from.zoom,to.zoom,t)
    if(both)zoom=lerp(from.zoom,0,fade(0,.5,t))+to.zoom*fade(.5,1,t)
    return {
      u:lerp(from.u,to.u,t),v:lerp(from.v,to.v,t),
      i:both&&t<.5?from.i:to.zoom?to.i:from.i,zoom
    }
  }
  function at(e){
    const r=field.getBoundingClientRect()
    return [e.clientX-r.left,e.clientY-r.top]
  }
  function pointer(e){
    if(!scene || !state?.view || e.isPrimary===false)return
    if(drag && drag.id===e.pointerId){
      const dx=e.clientX-drag.start, dy=e.clientY-drag.y
      if(!drag.axis && Math.max(Math.abs(dx),Math.abs(dy))>6){
        drag.axis=Math.abs(dx)>Math.abs(dy)?'x':'y'
        if(drag.axis==='x'){
          field.setPointerCapture?.(e.pointerId)
          field.classList.add('vlt-panning')
        }
      }
      if(drag.axis==='x'){
        const scale=D/scene.cam.f
        drift=state.reduced?0:clamp((drag.last-e.clientX)*scale*1000/Math.max(8,e.timeStamp-drag.time),-22,22)
        offset=drag.base-dx*scale
        drag.last=e.clientX
        drag.time=e.timeStamp
      }
      return
    }
    if(e.pointerType!=='mouse')return
    hover=pick(scene.tiles,...at(e))
    field.classList.toggle('vlt-over',hover>=0)
  }
  function cancel(){
    drag=null
    field.classList.remove('vlt-panning')
  }
  function finish(e){
    if(!drag||drag.id!==e.pointerId||!scene)return
    const start=drag
    cancel()
    const dx=e.clientX-start.start
    if(start.axis==='x'){
      if(start.close){
        offset=drift=0
        if(Math.abs(dx)>Math.min(56,scene.cam.w*.105))move(dx<0?1:-1)
      }else if(e.timeStamp-start.time>100)drift=0
      return
    }
    if(start.axis||Math.abs(dx)>7||Math.abs(e.clientY-start.y)>7)return
    const point=at(e)
    const id=pick(scene.tiles,...point)
    if(detail && id===selected){
      const tile=scene.tiles.find(t=>t.q.id===id && pick([t],...point)===id)
      inspecting=!inspecting
      if(inspecting)selectedPlate=tile.k
      field.classList.toggle('vlt-inspecting',inspecting)
    } else if(id>=0)focus(id)
    else if(detail)focus(-1)
  }
  const listen=(node,type,handler)=>on(node,type,handler,api.signal)
  listen(open,'click',()=>{
    const d=entries[selected]
    if(!d)return
    if(!detail)focus(selected)
    else if(d.kind==='project')api.jump(d.target,{progress:d.progress})
    else api.jump(d.target)
  })
  listen(home,'click',()=>focus(-1))
  listen(find('-prev'),'click',()=>move(-1))
  listen(find('-next'),'click',()=>move(1))
  listen(field,'pointerdown',e=>{
    if(e.button!==0||e.isPrimary===false||!scene||!state?.view)return
    drag={id:e.pointerId,start:e.clientX,last:e.clientX,y:e.clientY,base:offset,time:e.timeStamp,close:detail}
    drift=0
  })
  listen(field,'pointermove',pointer)
  listen(field,'pointerup',finish)
  listen(field,'pointercancel',()=>{cancel();drift=0})
  listen(field,'lostpointercapture',cancel)
  listen(field,'pointerleave',()=>{
    hover=-1
    field.classList.remove('vlt-over')
    if(drag && !drag.axis)cancel()
  })
  function frame(s) {
    if(disposed)return
    const changed=state?.w!==s.w||state?.h!==s.h
    const moved=state && Math.abs(s.p-state.p)>.00001
    state=s
    if(!s.view){
      flying=scene=null
      hover=selectedPlate=-1
      drift=offset=lift=inspect=0
      cancel()
      rig.frame(s)
      return
    }
    let pose=flight(s)
    if(s.reduced && !flying){
      pose=tour(s.p<.105?.038:s.p>.9?.98:stop(pose.i))
    }
    const dt=clamp(s.dt||0,0,.08)
    if(moved && !flying){
      selectedPlate=-1
      hover=-1
      drift=0
    }
    if(!drag){
      offset+=drift*dt
      drift*=Math.exp(-6*dt)
      if(pose.zoom>.04 || moved)offset*=s.reduced?0:Math.exp(-18*dt)
    }
    const mx=s.reduced?0:clamp(s.x||0,-1,1)
    const my=s.reduced?0:clamp(s.y||0,-1,1)
    const free=1-pose.zoom
    const influence=flying ? fade(0,.61,flying.elapsed) : 1
    pose.u+=free*(offset+mx*.82*influence)
    pose.v+=free*my*.54*influence
    if(drag?.close)pose.u+=clamp(offset,-1,1)*.15
    lift=lerp(lift,hover<0?0:1,s.reduced?1:1-Math.exp(-dt*13))
    const expanded=pose.zoom>.56
    let id=pose.i
    if(!expanded&&!flying&&pose.zoom<.25){
      let best=Infinity
      for(const d of entries){
        const g=patch(pose,d.id)
        const dist=g.x*g.x+g.y*g.y
        if(dist<best){best=dist;id=d.id}
      }
      if(hover>=0&&!drag)id=hover
    }
    if((id!==selected||!expanded||selectedPlate<0) && (selectedPlate>=0||inspecting||inspect)){
      selectedPlate=-1
      inspect=0
      inspecting=false
      field.classList.remove('vlt-inspecting')
    }
    caption(id,expanded)
    const unfold = s.reduced ? 1 : fade(0,.41,Math.abs(pose.zoom-.56))
    foot.style.setProperty('--vlt-reveal',unfold.toFixed(3))
    if(changed||dirty){
      space={top:head.offsetTop+head.offsetHeight+6,base:s.h-foot.offsetTop+6}
      dirty=false
    }
    const cam=optics(s,{...pose,mx,my,hover,lift:s.reduced?0:lift},space)
    cam.inspect=selectedPlate
    inspect=lerp(inspect,inspecting?1:0,s.reduced?1:1-Math.exp(-dt*16))
    if(!inspecting && inspect<.001){inspect=0;selectedPlate=-1}
    cam.enlarge=inspect
    if(s.reduced)cam.lift=0
    if(drag?.close)cam.cx-=clamp(offset,-1.35,1.35)*cam.w*.055
    const tiles=exhibits(entries,images,cam)
    scene={cam,tiles}
    rig.frame(s)
    if(!canvas.classList.contains('is-rendered'))drawFallback(scene)
  }
  function dispose(){
    disposed=true
    watch?.disconnect()
    rig.dispose()
    images.clear()
    scene=state=drag=flying=null
  }
  return {frame,resize,dispose}
}
