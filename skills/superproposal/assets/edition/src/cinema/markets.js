import {projection} from './projection.js'
import {mapPolygons} from '../product/coast.js'
import {money} from '../model/finance.js'
import {clamp,fade,lerp,on} from '../core/ui.js'

const rad=Math.PI/180
const north=lat=>1.25*Math.asinh(Math.tan(.8*lat*rad))/rad
const height=pct=>pct*.4
const overview=[15,19,340,0,24]
const ink='#041331',blue='#0d3acd',paper='#f7f8f4',orange='#ff8156'

// One marker per country, in the same order as the budget table.
function markets(plan){
  const locations=plan.locations
  const rows=plan.regions.pre.map(({name,pct,amount},i)=>{
    const [codes,x,lat,span,side]=locations[name]
    const live=plan.regions.live.find(r=>r.name===name)
    const y=north(lat)
    return {i,name,pct,pre:amount,live:live.amount,codes,x,y,side,
      pose:[x,y+height(pct)*.43,span,side*10,42]}
  })
  const lead=rows.reduce((a,b)=>a.pct>b.pct?a:b)
  const tail=rows.at(-1)
  return {rows,share:lead.pct,region:lead.name,heading:'广告预算地区分布',
    strategy:plan.regionNote,criteria:'按实际引荐和成交记录复核地区分配。',
    route:[[0,lead.pose],[.14,lead.pose],[.36,overview],[.43,overview],[.65,tail.pose],[.71,tail.pose],[.96,overview],[1,overview]]}
}

export function markup(plan,def){
  const {rows,share,region,heading,strategy,criteria}=markets(plan)
  return `<div class="mkt-stage">
    <div class="mkt-title"><p>${heading}</p><h2>${region}占 <strong>${share}%</strong></h2></div>
    <div class="mkt-map" role="group" aria-label="各市场广告预算地图">
      <canvas class="mkt-flat" aria-hidden="true"></canvas>
      <canvas class="mkt-gl" aria-hidden="true"></canvas>
      <svg class="mkt-leads" aria-hidden="true" width="100%" height="100%">${rows.map(()=>'<path/>').join('')}</svg>
      ${rows.map(r=>`<button type="button" class="mkt-mark" data-mkt="${r.i}" aria-pressed="false">${r.name} <b>${r.pct}%</b></button>`).join('')}
      <div class="mkt-key"><span>柱高代表预算占比</span>
        <button type="button" class="mkt-reset" aria-label="恢复地图视角"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3v5h5M3 8a7 7 0 1 1 1 6"/></svg>复位</button>
      </div>
    </div>
    <div class="mkt-detail">
      <table aria-label="各市场广告预算"><thead><tr><th scope="col">市场</th><th scope="col">占比</th><th scope="col">${plan.earlyLabel}</th><th scope="col">${plan.lateLabel}</th></tr></thead>
        <tbody>${rows.map(r=>`<tr><th scope="row"><button type="button" data-mkt="${r.i}" aria-pressed="false">${r.name}</button></th><td><b>${r.pct}%</b><i aria-hidden="true" style="--mkt-share:${r.pct}%"></i></td><td>${money(r.pre)}</td><td>${money(r.live)}</td></tr>`).join('')}</tbody>
      </table>
      <div class="mkt-copy"><p>${strategy}</p><p>${criteria}</p></div>
    </div>
  </div>`
}

// Miller cylindrical map. Unwrap rings crossing the date line before
// triangulation so eastern Russia and Fiji never stretch across the sheet.
function polygons(rows){
  return mapPolygons().filter(([id])=>id!==10).map(([id,...rings])=>{
    const group=rows.findIndex(r=>r.codes.includes(id))
    const paths=rings.map(ring=>{
      const points=[]
      for(let i=0;i<ring.length;i+=2){
        let x=ring[i]/100
        if(points.length)x+=360*Math.round((points[points.length-1][0]-x)/360)
        points.push([x,north(ring[i+1]/100)])
      }
      if(points.some(([x])=>x< -180))for(const p of points)p[0]+=360
      return points
    })
    return {paths,group}
  })
}

// Interpolate in projected space: long moves happen at wide scale.
function between(a,b,k){
  const span=1/lerp(1/a[2],1/b[2],k)
  return a.map((v,i)=>i<2?lerp(v/a[2],b[i]/b[2],k)*span:i===2?span:lerp(v,b[i],k))
}
function travel(route,p){
  for(let i=1;i<route.length;i++){
    const [from,a]=route[i-1],[to,b]=route[i]
    if(p<=to)return between(a,b,fade(from,to,p))
  }
  return overview
}

function lens(pose,w,h,pad,selected,rows,origin=null,k=1){
  const [x,y,span,spin,angle]=pose
  const a=spin*rad,b=angle*rad,c=Math.cos(a),d=Math.sin(a),u=Math.cos(b),v=Math.sin(b)
  const usable=Math.max(48,h-pad)
  const scale=Math.min(w/span,usable/Math.max(39,span*.54))
  const cx=w*.5,cy=usable*.53
  const point=(lon,lat,z)=>[cx+scale*((lon-x)*c-(lat-y)*d),cy-scale*(((lon-x)*d+(lat-y)*c)*u+z*v)]
  const lift=rows.map(r=>{
    const near=1-fade(20,80,Math.hypot(r.x-x,r.y-y))
    const z=.95+near*1.85+(r.i===selected?1.1:0)
    return origin?lerp(origin[r.i],z,k):z
  })
  const pins=rows.map(r=>{
    const z=lift[r.i],top=z+height(r.pct)
    return {base:point(r.x,r.y,z),tip:point(r.x,r.y,top)}
  })
  return {x,y,w,h,cx,cy,c,d,u,v,scale,lift,point,pins,usable}
}

function inside(path,x,y){
  let hit=false
  for(let i=0,j=path.length-1;i<path.length;j=i++){
    const [a,b]=path[i],[e,f]=path[j]
    if((b>y)!==(f>y)&&x<(e-a)*(y-b)/(f-b)+a)hit=!hit
  }
  return hit
}
function pick(cam,lands,X,Y){
  const {scale,c,d,u,v,cx,cy,pins,lift}=cam
  const dx=(X-cx)/scale
  for(let i=0;i<pins.length;i++){
    const {base,tip}=pins[i],distance=Math.hypot(X-tip[0],Y-clamp(Y,tip[1],base[1]))
    if(distance<Math.max(7,scale*1.05))return i
  }
  for(const {group,paths} of lands){
    if(group<0)continue
    const dy=((cy-Y)/scale-lift[group]*v)/u
    const x=cam.x+c*dx+d*dy,y=cam.y-d*dx+c*dy
    if(inside(paths[0],x,y))return group
  }
  return -1
}

// Batch all islands of the same market. Tops, cut edges and borders have
// independent normals; raising a country never scales its budget column.
function relief({T,renderer},lands,rows,current){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,1500)
  const sun=new T.DirectionalLight(0xffffff,2.35)
  sun.position.set(-140,150,235)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-205,right:205,bottom:-174,top:174,near:10,far:630})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.083
  sun.shadow.bias=-.00015
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  scene.add(sun,new T.HemisphereLight(0xffffff,0xb8c8f4,1.42))
  const matte=color=>new T.MeshStandardMaterial({color,roughness:.83,metalness:0})
  const mesh=(parent,geometry,material)=>{
    const part=new T.Mesh(geometry,material)
    part.receiveShadow=true
    part.castShadow=true
    parent.add(part)
    return part
  }
  const sea=mesh(scene,new T.PlaneGeometry(1800,1800),matte(0xdbe4f8))
  sea.castShadow=false
  const plate=matte(paper),rim=matte(0xb2c0e2),edge=matte(ink)
  rim.side=edge.side=T.DoubleSide
  const border=new T.LineBasicMaterial({color:0xa4b1cb})
  const outline=new T.LineBasicMaterial({color:0xeaf1ff})
  const solid=vertices=>{
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    return geo
  }
  const plates=[]
  for(let i=-1;i<rows.length;i++){
    const roof=[],edges=[],lines=[]
    for(const {group,paths} of lands){
      if(group!==i)continue
      const rings=paths.map(path=>path.map(([x,y])=>new T.Vector2(x,y)))
      const faces=T.ShapeUtils.triangulateShape(rings[0],rings.slice(1)),points=rings.flat()
      for(const face of faces)for(const k of face)roof.push(points[k].x,points[k].y,1)
      for(const path of paths)for(let j=0;j<path.length;j++){
        const [x,y]=path[j],[X,Y]=path[(j+1)%path.length]
        lines.push(x,y,1.012,X,Y,1.012)
        edges.push(x,y,0,X,Y,0,X,Y,1,x,y,0,X,Y,1,x,y,1)
      }
    }
    const tile=new T.Group(),top=solid(roof),wall=solid(edges)
    top.computeVertexNormals()
    wall.computeVertexNormals()
    mesh(tile,top,i<0?plate:matte(blue))
    mesh(tile,wall,i<0?rim:edge)
    tile.add(new T.LineSegments(solid(lines),i<0?border:outline))
    scene.add(tile)
    if(i<0)tile.scale.z=.48
    else plates.push(tile)
  }
  const body=matte(ink),cap=matte(orange)
  const geometry=new T.BoxGeometry(1.48,1.48,1).translate(0,0,.5)
  geometry.clearGroups()
  // +Z is the cap. One physical height unit always has one budget scale.
  geometry.addGroup(0,24,0)
  geometry.addGroup(24,6,1)
  geometry.addGroup(30,6,0)
  const bars=rows.map(r=>{
    const column=mesh(scene,geometry,[body,cap])
    column.position.set(r.x,r.y,0)
    column.scale.z=height(r.pct)
    return column
  })
  let last
  return {
    resize(){last=null},
    render(){
      const {cam}=current()
      if(!cam)return false
      if(last===cam)return
      const {x,y,c,d,u,v,w,h,cx,cy,scale,lift}=cam
      camera.position.set(x-650*d*v,y-650*c*v,650*u)
      camera.up.set(d*u,c*u,v)
      camera.lookAt(x,y,0)
      Object.assign(camera,{left:-cx/scale,right:(w-cx)/scale,top:cy/scale,bottom:(cy-h)/scale})
      camera.updateProjectionMatrix()
      if(!last||lift.some((z,i)=>Math.abs(z-plates[i].scale.z)>.003)){
        for(const {i} of rows){
          plates[i].scale.z=bars[i].position.z=lift[i]
        }
        renderer.shadowMap.needsUpdate=true
      }
      last=cam
      renderer.render(scene,camera)
    },
    dispose(){
      const resources=new Set()
      scene.traverse(obj=>{
        if(obj.geometry)resources.add(obj.geometry)
        if(obj.material)for(const m of [].concat(obj.material))resources.add(m)
      })
      resources.forEach(resource=>resource.dispose())
      sun.shadow.dispose()
    }
  }
}

// Same projection and hit targets while WebGL loads or is unavailable.
function paperMap(canvas,lands,rows){
  const ctx=canvas.getContext('2d')
  const paths=Array.from({length:rows.length+1},()=>new Path2D())
  for(const {group,paths:rings} of lands){
    const path=paths[group+1]
    for(const ring of rings){
      ring.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y))
      path.closePath()
    }
  }
  return cam=>{
    const {w,h,c,d,u,scale,point,pins,lift}=cam
    const ratio=Math.min(globalThis.devicePixelRatio||1,2,Math.sqrt(3000000/(w*h)))
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio)
      canvas.height=Math.round(h*ratio)
    }
    ctx.resetTransform()
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.scale(ratio,ratio)
    paths.forEach((path,i)=>{
      const [x,y]=point(0,0,i?lift[i-1]:.48)
      ctx.save()
      ctx.transform(c*scale,-d*u*scale,-d*scale,-c*u*scale,x,y)
      ctx.lineWidth=.95/scale
      ctx.shadowColor='rgba(4,19,49,.24)'
      ctx.shadowOffsetY=i?scale*.65:1
      ctx.shadowBlur=i?scale:3
      ctx.fillStyle=i?blue:paper
      ctx.fill(path,'evenodd')
      ctx.shadowColor='transparent'
      ctx.strokeStyle=i?paper:'#a4b1cb'
      ctx.stroke(path)
      ctx.restore()
    })
    for(const {i} of rows){
      const {base,tip}=pins[i],width=Math.max(2,scale*1.48)
      ctx.fillStyle=ink
      ctx.fillRect(base[0]-width/2,tip[1],width,base[1]-tip[1])
      ctx.fillStyle=orange
      ctx.fillRect(tip[0]-width/2,tip[1]-width*u*.5,width,width*u)
    }
  }
}

// Anchor labels to the column tips, keeping the two Atlantic pairs apart.
// Resolve only vertical collisions. No percentage is interpolated or replaced.
function annotate(cam,rows,marks,lines,sizes,span){
  const placed=[]
  for(const {i,side,y:northing} of rows){
    const [x,y]=cam.pins[i].tip
    const node=marks[i],line=lines[i],[w,h]=sizes[i]
    const visible=x>=0&&x<=cam.w&&y>=0&&y<=cam.usable
    if(!visible){
      node.style.visibility=line.style.visibility='hidden'
      continue
    }
    const gap=Math.max(9,cam.scale*1.45,h*.45)
    const far=fade(120,240,span)
    const margin=side<0?x:cam.w-x
    // Once lateral space runs out, glide above/below the bar. At world
    // scale keep each pair on opposite sides of its shared latitude.
    const vertical=Math.max(far,1-fade(w+gap,w+gap*3.4,margin))
    const left=clamp(x+side*(gap+w/2)*(1-.82*fade(.65,1,vertical))-w/2,4,cam.w-w-4)
    const base=cam.pins[i].base[1]
    const offset=(side<0||northing<0)?-h*.8:Math.min(base-y+h*.8,1.8*h)
    const home=i===0?1-fade(100,202,span):0
    const ideal=y-h*.5+lerp(offset*fade(0,.73,vertical),Math.max(h*.83,(base-y)*.82),home)
    const bottom=Math.max(2,cam.usable-h)
    const candidates=[clamp(ideal,2,bottom),2,bottom]
    const avoid=[...placed]
    for(const {tip:[u,v]} of cam.pins){
      if(u<0||u>cam.w||v<0||v>cam.usable)continue
      avoid.push({left:u-3,top:v-3,w:6,h:6})
    }
    for(const r of avoid)candidates.push(r.top-h-2,r.top+r.h+2)
    const top=candidates.filter(t=>t>=2&&t<=bottom)
      .sort((a,b)=>Math.abs(a-ideal)-Math.abs(b-ideal))
      .find(t=>avoid.every(r=>left+w+2<=r.left||left>=r.left+r.w+2||t>=r.top+r.h+1.99||t+h+1.99<=r.top))??candidates[0]
    placed.push({left,top,w,h})
    node.style.transform=`translate3d(${Math.round(left)}px,${Math.round(top)}px,0)`
    const endX=clamp(x,left+3,left+w-3),endY=clamp(y,top+h*.4,top+h*.6)
    line.setAttribute('d',`M${x} ${y}L${endX} ${endY}`)
    node.style.visibility=line.style.visibility='visible'
  }
}

export function mount(root,plan,api,def){
  const {rows,route}=markets(plan),lands=polygons(rows)
  const map=root.querySelector('.mkt-map'),canvas=map.querySelector('.mkt-gl')
  const flat=map.querySelector('.mkt-flat'),key=map.querySelector('.mkt-key')
  const marks=[...map.querySelectorAll('.mkt-mark')],lines=[...map.querySelectorAll('.mkt-leads path')]
  const controls=[...root.querySelectorAll('[data-mkt]')]
  let cam,selected=-1,manual=null,drag=null,transition=null,pose,lastKey='',dead=false
  let w=0,h=0,pad,sizes,drawPaper,painted,dirty=true
  const rig=projection(canvas,api,kit=>relief(kit,lands,rows,()=>({cam})))
  const listen=(el,type,fn)=>on(el,type,fn,api.signal)
  const resize=()=>{dirty=true;rig.resize?.()}
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null
  for(const el of [map,key,...marks])observer?.observe(el)

  function lock(index,next){
    selected=index
    manual=next
    transition=pose?{start:pose,origin:cam.lift,time:0}:null
    for(const button of controls){
      const match=+button.dataset.mkt===index
      button.setAttribute('aria-pressed',String(match))
      button.closest('tr')?.classList.toggle('mkt-chosen',match)
    }
  }
  function focus(index){
    const next=rows[index].pose.slice()
    if(pose)next[3]+=360*Math.round((pose[3]-next[3])/360)
    lock(index,next)
  }
  for(const button of controls)listen(button,'click',()=>focus(+button.dataset.mkt))
  listen(map.querySelector('.mkt-reset'),'click',()=>{
    if(pose)pose=[...pose.slice(0,3),pose[3]-360*Math.round(pose[3]/360),pose[4]]
    lock(-1,null)
  })
  function hit(e){
    const b=map.getBoundingClientRect()
    return pick(cam,lands,(e.clientX-b.left)*w/b.width,(e.clientY-b.top)*h/b.height)
  }
  listen(map,'pointerdown',e=>{
    if(!cam||drag||!e.isPrimary||e.button!==0||e.target.closest('button'))return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:pose,moving:false}
    map.setPointerCapture(e.pointerId)
  })
  listen(map,'pointermove',e=>{
    if(!cam)return
    if(!drag){
      if(e.pointerType==='mouse'&&!e.target.closest('button'))map.classList.toggle('mkt-hot',hit(e)>=0)
      return
    }
    if(drag.id!==e.pointerId)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moving){
      if(Math.hypot(dx,dy)<6||e.pointerType==='touch'&&Math.abs(dy)>Math.abs(dx))return
      drag.moving=true
      map.classList.add('mkt-turning')
    }
    transition=null
    manual=drag.start.slice()
    manual[3]+=dx*200/w
    manual[4]=clamp(manual[4]+dy*75/h,15,62)
  })
  function release(e){
    if(drag?.id!==e.pointerId)return
    const click=!drag.moving&&e.type==='pointerup'&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6
    drag=null
    map.classList.remove('mkt-turning','mkt-hot')
    if(click){
      const index=hit(e)
      if(index>=0)focus(index)
    }
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(map,type,release)

  function frame(s){
    if(dead)return
    if(!s.view){rig.frame(s);return}
    if(dirty){
      w=map.clientWidth;h=map.clientHeight
      if(!w||!h)return
      pad=key.offsetHeight
      sizes=marks.map(node=>[node.offsetWidth,node.offsetHeight])
      dirty=false;lastKey=''
    }
    const animated=!s.reduced&&!s.mobile
    const target=manual||(s.reduced?overview:travel(route,s.p))
    pose=target.slice()
    if(!manual&&animated){
      pose[3]+=s.x*2.6
      pose[4]+=s.y*2.1
    }
    let k=1
    if(transition&&!s.reduced){
      transition.time+=s.dt
      const {start}=transition
      k=fade(0,.72,transition.time)
      const distance=Math.hypot(start[0]-pose[0],start[1]-pose[1])
      pose=between(start,pose,k)
      // Pull back on long jumps so the intervening geography stays legible.
      pose[2]+=Math.max(0,distance-40)*.72*Math.sin(k*Math.PI)**2
      if(transition.time>=.72)transition=null
    }else transition=null
    const id=pose.map(n=>n.toFixed(4)).join(',')+':'+selected+':'+k
    if(lastKey!==id){
      lastKey=id
      cam=lens(pose,w,h,pad,selected,rows,transition?.origin,k)
      annotate(cam,rows,marks,lines,sizes,pose[2])
    }
    rig.frame(s)
    if(!canvas.classList.contains('is-rendered')&&cam!==painted){
      drawPaper??=paperMap(flat,lands,rows)
      drawPaper(cam);painted=cam
    }
  }
  function dispose(){
    if(dead)return
    dead=true
    observer?.disconnect()
    if(drag&&map.hasPointerCapture(drag.id))map.releasePointerCapture(drag.id)
    rig.dispose()
    drawPaper=cam=painted=drag=null
  }
  api.signal.addEventListener('abort',dispose,{once:true})
  return {frame,resize,dispose}
}
