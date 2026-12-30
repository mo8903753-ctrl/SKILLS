import {money, num, plans} from '../model/finance.js'
import {clamp, fade, lerp, on} from '../core/ui.js'

const tau = 2 * Math.PI
const percent = (part, whole) => num(100 * part / whole) + '%'

function allocation(plan) { return patternInput("cinema/volume.allocation", arguments[0]) }

export function markup(plan, def) {
  const d = allocation(plan)
  return `<div class="vol-scene">
    <canvas class="vol-sky" aria-hidden="true"></canvas>
    <div class="vol-intro vol-center">
      <h2>待填</h2>
      <strong>${d.total}</strong>
      <p>待填${d.goal}待填${d.ratio}</p>
    </div>
    <div class="vol-map" inert>
      <div class="vol-head">
        <h2>待填<b>${d.total}</b></h2>
        <div class="vol-target" role="group" aria-label="待填">
          <span>待填</span>
          ${d.options.map(o=>`<button type="button" data-target="${o.value}" aria-pressed="${o.current}">${o.label}</button>`).join('')}
        </div>
      </div>
      <div class="vol-pack" role="group" aria-label="待填">
        ${d.items.map((b,i)=>`<button class="vol-node" type="button" data-vol="${i}" aria-label="${b.name} ${b.value}待填${b.share}待填${b.goal}">
          <span><b>${b.name}</b><em>${b.value}</em></span>
        </button>`).join('')}
      </div>
      <div class="vol-info">
        <div class="vol-copy" aria-live="polite" aria-atomic="true">
          <div class="vol-name"><h3></h3><strong></strong></div>
          <div class="vol-rates"><span>待填<b></b></span><span>待填<b></b></span></div>
          <p></p><div class="vol-split"></div>
        </div>
        <div class="vol-steps">
          <button type="button" aria-label="待填">← <span></span></button>
          <button type="button" aria-label="待填"><span></span> →</button>
        </div>
      </div>
    </div>
    <div class="vol-out vol-center">
      <h3>待填</h3>
      <strong>${d.adTotal}</strong>
      <p>待填${d.adShare}<br>待填${d.rest}</p>
    </div>
  </div>`
}

function random(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function surface(w,h) {
  const c = document.createElement('canvas')
  c.width=w
  c.height=h
  return c
}

function silk() {
  const W=1280, H=448
  const rng=random(803), field=new Float32Array(W*H)
  const cloud=()=>rng()+rng()+rng()+rng()-2
  const n=1280
  for(let j=0;j<n;j++) {
    const u=j/n, x=W*u, a=u*tau
    const y=H*(.5+.166*Math.sin(1.45*a+.2)+.062*Math.cos(3*a+1.3))
    const curl=12*Math.sin(9*a)+5*Math.cos(22*a)+2*Math.sin(58*a)
    const depth=21+17*Math.sin(2*a-.7)+10*Math.sin(5*a)
    const slope=1.3*Math.cos(4*a)+.7*Math.cos(10*a)
    const edge=Math.min(1,u*10,(1-u)*10)
    for(let i=0;i<176;i++) {
      const v=cloud()*(i%4===0?2:1), drift=cloud()
      const fold=Math.sin(v*3+a*5)
      const dx=v*depth+fold*14+drift*4
      const dy=v*depth*slope+21*fold+v*22+9*Math.cos(11*a+v*5)+curl
      const blur=(i%3===0?1.6:8)+Math.abs(v)*4
      const X=Math.floor(x+dx+cloud()*blur), Y=Math.floor(y+dy+cloud()*blur)
      if(X<1||X>=W-1||Y<1||Y>=H-1)continue
      const z=rng(), z3=z*z*z, k=X+Y*W, l=edge*(.029+.23*z3*z3)
      field[k]+=l
      field[k-W]+=l*.46
      field[k+W]+=l*.46
      field[k-1]+=l*.46
      field[k+1]+=l*.46
    }
  }

  for(let j=0;j<2;j++) {
    const step=j===0?1:W
    for(let k=step;k<field.length-step;k++)field[k]=field[k]*.6+(field[k-step]+field[k+step])*.2
  }
  function colour(blue) {
    const c=surface(W,H), ctx=c.getContext('2d')
    const data=ctx.createImageData(W,H), rgba=data.data
    for(let k=0;k<field.length;k++){
      const l=field[k], t=clamp(l*.54), a=4*k
      rgba[a]=blue?34+183*t:255
      rgba[a+1]=blue?83+155*t:151+100*t
      rgba[a+2]=blue?255:59+157*t
      rgba[a+3]=255*Math.min(1,l*.94)
    }
    ctx.putImageData(data,0,0)
    return c
  }
  return {gold:colour(false), blue:colour(true)}
}

function spark(blue, rays) {
  const c=surface(80,80), ctx=c.getContext('2d')
  const rgb=blue?'71,142,255':'255,183,91'
  const g=ctx.createRadialGradient(40,40,0,40,40,40)
  g.addColorStop(0,'#fffef8')
  g.addColorStop(.066,blue?'#cdeaff':'#fff4c5')
  g.addColorStop(.13,`rgba(${rgb},.65)`)
  g.addColorStop(.31,`rgba(${rgb},.18)`)
  g.addColorStop(1,`rgba(${rgb},0)`)
  ctx.fillStyle=g
  ctx.fillRect(0,0,80,80)
  if(rays){
    ctx.translate(40,40)
    ctx.fillStyle='#fff5d7'
    ctx.beginPath()
    ctx.moveTo(0,-38)
    for(let i=0;i<4;i++){
      ctx.quadraticCurveTo(1.2,-1.2,38,0)
      ctx.rotate(Math.PI/2)
    }
    ctx.fill()
  }
  return c
}

function grain(seed) {
  const rng=random(seed), table=Float32Array.from({length:65536},rng)
  return (x,y)=>{
    const a=Math.floor(x), b=Math.floor(y), p=(b&255)*256, q=((b+1)&255)*256
    const i=a&255, j=(a+1)&255
    let u=x-a, v=y-b
    u*=u*(3-2*u)
    v*=v*(3-2*v)
    return lerp(lerp(table[p+i],table[p+j],u),lerp(table[q+i],table[q+j],u),v)
  }
}

const dyes=[
  [[92,38,14],[251,188,95],[255,249,207]],
  [[3,12,70],[13,58,205],[102,202,255]],
  [[8,33,53],[91,171,203],[217,253,255]],
  [[98,55,24],[230,181,121],[255,246,213]],
  [[6,29,72],[24,98,225],[143,215,255]],
  [[54,37,23],[244,188,119],[255,251,219]],
  [[7,29,52],[63,141,166],[201,253,250]]
]

function pearl(index,size) {
  const c=surface(size,size), ctx=c.getContext('2d'), data=ctx.createImageData(size,size)
  const [shadow,body,light]=dyes[index], noise=grain(index+581), rng=random(index+831)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++) {
    const x=(2*i+1)/size-1, y=(2*j+1)/size-1, rr=x*x+y*y
    if(rr>=1)continue
    const z=Math.sqrt(1-rr), u=x/(z+.53), v=y/(z+.53)
    const q=noise(u*3,v*3)+.36*noise(u*8,v*8)+.14*noise(u*19,v*19)
    const vein=v*5-u*2+q*3.8+noise(11*u,11*v)*.44
    const flow=noise(vein,u*2)+.36*noise(vein*3,v*7)+.17*noise(u*41,vein*8)
    const shell=1-z, rim=shell**4
    const center=index===1?-.18:.26
    const glow=clamp(.71-.32*y-.17*x+.54*(flow-.72)-shell*.48+center*z**6)
    const caustic=Math.max(0,(flow-.72)*1.45)*(.18+.78*rr)
    const glint=Math.exp(-48*((x+.44)**2+(y+.64)**2))
    const foot=Math.exp(-90*(z-.38)**2)*Math.max(0,.55*y+.4*x)
    const flash=.75*glint+rim*.9+foot*.44+caustic+Math.max(0,-.52-y)*.82
    const fleck=(rng()-.5)*8+(rng()>.995?100*rr:0)
    const offset=(j*size+i)*4
    for(let k=0;k<3;k++) {
      const base=lerp(shadow[k],body[k],glow)
      data.data[offset+k]=base+(light[k]-base)*flash+fleck
    }
    data.data[offset+3]=255*clamp((1-rr)*size*.25)
  }
  ctx.putImageData(data,0,0)
  return c
}

function packBudget(d,box,turn) {
  const {w,h,unit}=box, radii=d.items.map(b=>Math.sqrt(b.amount/d.items[0].amount))
  const [a,b,c,e]=radii, gap=.128, base=a+b+gap
  function between(r,sign){
    const left=a+r+gap, right=b+r+gap
    const x=(left*left-right*right+base*base)/(2*base)
    return [x,sign*Math.sqrt(left*left-x*x)]
  }
  const angle=(d.large ? .38 : -.48)+turn, C=Math.cos(angle), S=Math.sin(angle)
  const core=[[0,0],[base,0],between(c,-1),between(e,1)].map(([x,y],i)=>({
    x:(x*C-y*S)*(d.large?-1:1), y:x*S+y*C, r:radii[i]
  }))
  const xmin=Math.min(...core.map(q=>q.x-q.r)), xmax=Math.max(...core.map(q=>q.x+q.r))
  const ymin=Math.min(...core.map(q=>q.y-q.r)), ymax=Math.max(...core.map(q=>q.y+q.r))
  const W=xmax-xmin+.14, H=ymax-ymin+.14, strip=2*radii[4]+.27
  const col=6.6*unit, row=3.95*unit
  const sideScale=Math.min((w-col)/(W+strip),h/H)
  const underScale=Math.min(w/W,(h-row)/(H+strip))

  const side=w>1.16*h || (w<16*unit && h<13*unit)
  const R=Math.max(1,side?sideScale:underScale)
  const cx=w/2-(side?(col+strip*R)*.5:0), cy=h/2-(side?0:(row+strip*R)*.5)
  const result=core.map(q=>({
    x:cx+(q.x-(xmin+xmax)/2)*R,
    y:cy+(q.y-(ymin+ymax)/2)*R, r:q.r*R
  }))
  for(let i=4;i<7;i++) {
    const u=(i-3.5)/3, curve=i===5?.08:-.045
    result.push({
      x:side?w-col-(strip*.5+curve)*R:u*w,
      y:side?u*h:h-row-(strip*.5+curve)*R, r:radii[i]*R,
      line:side?'right':'down'
    })
  }
  return result
}

function dust(d,count) {
  const rng=random(2053)
  let end=0
  return d.items.flatMap((item,i)=>{
    const start=end
    end+=count*item.amount/d.marketing
    return Array.from({length:Math.round(end)-Math.round(start)},()=>{
      const a=tau*rng(), r=rng()<.37?.94+.22*rng():Math.sqrt(rng())
      return {i,u:rng(),v:rng()+rng()+rng()-1.5,k:rng(),f:rng(),
        dx:r*Math.cos(a),dy:r*Math.sin(a)}
    })
  })
}

function air(ctx,art,s,dots,points,form) {
  const {w,h,t,x,y,p,unit}=s
  const diagonal=Math.hypot(w,h), flight=fade(0,.23,p), leave=fade(.82,1,p)
  const passage=Math.sin(Math.PI*fade(0,.2,p))
  const bend=.22*Math.sin(.42*t)+x*.24
  const tilt=lerp(-.36,.18,flight)+leave*.24
  const light=1-.85*fade(.115,.21,p)+.26*fade(.215,.335,p)-.21*form
  const span=Math.max(w,.87*h), cx=w*(.5+x*.024), cy=h*(.73-.83*flight+y*.032+.82*leave)
  ctx.save()
  ctx.globalCompositeOperation='lighter'
  function veil(sheet,X,Y,a,width,height,alpha) {
    ctx.save()
    ctx.globalAlpha=clamp(alpha)
    ctx.translate(X,Y)
    ctx.rotate(a)
    if(width<0)ctx.scale(-1,1)
    ctx.drawImage(sheet,-Math.abs(width)/2,-height/2,Math.abs(width),height)
    ctx.restore()
  }

  const drift=.027*Math.sin(.19*t)
  veil(art.blue,cx,cy+h*(.16+drift),tilt+.19+bend*.14,-span*1.72,h*(.83+passage*.43),light*.92)
  veil(art.gold,cx+w*(-.29+drift),cy-h*.16,-tilt*.56+bend*.21,span*1.12,h*.72,light*.66)
  veil(art.gold,cx+span*(.11-.2*flight),cy+h*drift,tilt+bend*.19,span*(1.35+passage*.88),h*(.87+passage*.84),light)
  veil(art.gold,cx+span*(.11-.2*flight),cy+h*(drift+.018),tilt+bend*.19,span*(1.35+passage*.88),h*(.88+passage*.84),light*.55)
  veil(art.blue,cx,h*(1.36-.43*flight+.25*leave),-.19+bend*.31,span*1.7,h*1.12,.34)
  const starScale=Math.max(.78,Math.min(diagonal/1450,unit/14*1.5))
  ctx.fillStyle='#ffebb8'
  for(const star of art.stars){
    const z=(star.z+flight*.48+.16*leave+t*.009)%1
    const depth=1/(1.13-z)
    const X=w*(.5+(star.x+.009*x)*depth), Y=h*(.52+(star.y+.012*y)*depth-.27*flight)
    if(X<0||X>w||Y<0||Y>h)continue
    const size=starScale*(.34+.48*depth)
    ctx.globalAlpha=clamp((.49+.34*Math.sin(star.a+t*1.3))*fade(0,.19,z)*(1-.65*form)*(.5+.5*light))
    if(star.k>.963) {
      const r=size*(star.k>.997?17:6)
      ctx.drawImage(star.k>.997?art.flare:art.sun,X-r,Y-r,r*2,r*2)
    } else ctx.fillRect(X,Y,size,size*(1+passage*.84))
  }

  for(const g of dots) {
    const u=(g.u+t*.021+flight*.24)%1, a=tau*u
    const depth=.35+g.k*g.k
    const shift=.18*Math.sin(2*a+t*.19)+.045*Math.cos(5*a+g.i*.34)
    const X=cx+(u-.5)*1.42*span+x*depth*32
    const Y=cy+(X-cx)*tilt+h*(shift+g.v*.16*depth+.03*Math.sin(10*a+t*.25)+y*.033*depth)
    const pt=points[g.i], hit=fade(0,.74+.26*g.k,form)
    const swirl=(1-hit)*(2.5+g.v)+t*.09, co=Math.cos(swirl), si=Math.sin(swirl)
    const radius=pt.r*(1+3*(1-hit))
    if(hit===1 && g.dx*g.dx+g.dy*g.dy<.89)continue
    const xx=lerp(X,pt.x+radius*(co*g.dx-si*g.dy),hit)
    const yy=lerp(Y,pt.y+radius*(si*g.dx+co*g.dy),hit)
    const r=(2+7*g.k**4)*starScale*(1+passage*depth*1.8)*(1+hit*(.46*pt.focus-.19))
    if(xx< -r||xx>w+r||yy< -r||yy>h+r)continue
    const bright=lerp(light,1,Math.sin(Math.PI*hit))+hit*(.15+.62*pt.focus)
    ctx.globalAlpha=clamp((.36+.37*Math.sin(t*1.63+g.f*tau)+g.k*.31)*bright*(1-.35*hit))
    ctx.drawImage(g.i%3===1?art.ice:art.sun,xx-r,yy-r,2*r,2*r)
  }
  ctx.restore()
}

function glass(ctx,art,pt,i,s,opacity){
  const {x,y,r,pressure,focus}=pt
  if(!opacity)return
  const stretch=1+pressure
  ctx.save()
  ctx.translate(x,y)
  ctx.globalAlpha=opacity
  ctx.rotate(pressure*4)

  ctx.scale(stretch,1/stretch)
  if(focus>.001) {
    const bloom=ctx.createRadialGradient(0,0,.8*r,0,0,1.53*r)
    bloom.addColorStop(0,'rgba(255,220,149,.53)')
    bloom.addColorStop(.32,'rgba(255,202,115,.21)')
    bloom.addColorStop(1,'rgba(255,185,96,0)')
    ctx.globalAlpha=opacity*focus
    ctx.fillStyle=bloom
    ctx.fillRect(-1.55*r,-1.55*r,3.1*r,3.1*r)
  }
  ctx.globalAlpha=opacity
  ctx.save()
  ctx.rotate(-pressure*4+.135*Math.sin(s.t*.39+i*37)+s.x*.18)
  ctx.drawImage(art.pearls[i],-r,-r,r*2,r*2)
  const azimuth=4.08+.18*s.x+.17*Math.cos(s.t*.6+i)
  ctx.rotate(azimuth)
  ctx.globalCompositeOperation='lighter'
  ctx.globalAlpha=opacity*(.48+.42*focus)
  ctx.drawImage(art.sun,r*.22,-r*.9,r*1.42,r*1.8)
  ctx.beginPath()
  ctx.arc(0,0,r*.963,-.31,.13)
  ctx.strokeStyle='#fffaec'
  ctx.lineWidth=Math.max(.68,r*.008)
  ctx.stroke()
  ctx.drawImage(art.flare,r*(.967-.26),-r*.26,r*.52,r*.52)
  ctx.restore()

  if(pt.trace>0) {
    const start=-Math.PI/2, end=start+tau*pt.trace
    ctx.globalAlpha=opacity
    ctx.lineCap='butt'
    ctx.strokeStyle='#fff4bf'
    ctx.lineWidth=Math.max(1.5*s.unit/14,r*.012)
    ctx.beginPath()
    ctx.arc(0,0,r*.993,start,end)
    ctx.stroke()
    const m=Math.min(s.unit*2.5,r*.58)
    ctx.drawImage(art.flare,r*.993*Math.cos(end)-m,r*.993*Math.sin(end)-m,2*m,2*m)
  }
  ctx.restore()
}

function atmosphere(w) {
  const rng=random(8307)
  return {
    sun:spark(false,false),ice:spark(true,false),flare:spark(false,true),
    ...silk(),pearls:[],
    stars:Array.from({length:w<600?1050:2900},()=>({
      x:rng()*1.5-.75,y:rng()*1.55-.68,z:rng(),k:rng(),a:tau*rng()
    }))
  }
}

function pose(el,alpha,offset,blur) {
  el.style.opacity=alpha
  el.style.visibility=alpha>0?'visible':'hidden'
  el.style.transform=offset?'translateY('+offset+'px)':'none'
  el.style.filter=blur?'blur('+blur+'px)':'none'
}

function spotlight(map,d,signal) {
  const find=q=>map.querySelector(q), pack=find('.vol-pack')
  const labels=[...pack.querySelectorAll('.vol-node')]
  const copy=find('.vol-copy'), steps=[...map.querySelectorAll('.vol-steps button')]
  const rates=patternInput("cinema/volume.rates")
  const wrap=n=>(n%labels.length+labels.length)%labels.length
  let page=-1, selected=-1, over=-1, drag=null, speed=0, travel=0, pulse=0, blockClick=false
  let progress=0, manualAt=-1, reduced=false
  function select(index,manual=true) {
    if(manual)manualAt=progress
    index=wrap(index)
    if(index===selected)return
    selected=index
    pulse=manual&&!reduced?1:0
    const b=d.items[index]
    copy.querySelector('h3').textContent=b.name
    copy.querySelector('strong').textContent=b.value
    rates[0].textContent=b.share
    rates[1].textContent=b.goal
    copy.querySelector('p').textContent=b.action
    copy.querySelector('.vol-split').textContent=b.channels
    steps[0].querySelector('span').textContent=d.items[wrap(index-1)].name
    steps[1].querySelector('span').textContent=d.items[wrap(index+1)].name
    labels.forEach((el,i)=>el.setAttribute('aria-pressed',i===index?'true':'false'))
  }
  function sweep(dx) {
    travel+=dx
    const steps=Math.trunc(travel)
    if(steps){
      travel-=steps
      select(selected+steps)
    }
  }
  steps.forEach((el,i)=>on(el,'click',()=>{
    speed=0
    select(selected+(i?1:-1))
  },signal))
  labels.forEach((el,i)=>{
    on(el,'pointerenter',e=>{if(e.pointerType==='mouse')over=i},signal)
    on(el,'pointerleave',()=>{if(over===i)over=-1},signal)
    on(el,'click',e=>{
      if(blockClick&&e.detail)return
      speed=0
      select(i)
    },signal)
  })
  on(pack,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,held:false,
      stride:clamp(pack.clientWidth*.16,48,115)}
    speed=travel=0
    blockClick=false
  },signal)
  on(pack,'pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return
    const dx=drag.x-e.clientX
    if(!drag.held){
      if(Math.abs(e.clientY-drag.y)>Math.abs(dx)+5){drag=null;return}
      if(Math.abs(dx)<7)return
      pack.setPointerCapture(e.pointerId)
      blockClick=drag.held=true
    }
    const seconds=Math.max(8,e.timeStamp-drag.time)/1000
    speed=clamp(lerp(speed,dx/drag.stride/seconds,.5),-14,14)
    sweep(dx/drag.stride)
    drag.time=e.timeStamp
    drag.x=e.clientX
  },signal)
  function release(e) {
    if(drag?.id!==e.pointerId)return

    if(e.type==='lostpointercapture'&&e.target!==pack)return
    if(e.type!=='pointerup'||e.timeStamp-drag.time>90||reduced)speed=0
    if(e.type==='pointerup'&&drag.held&&Math.abs(travel)>.5&&Math.abs(speed)<2)sweep(Math.sign(travel)*.5)
    drag=null
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(pack,type,release,signal)
  on(pack,'pointerleave',e=>{if(drag&&!drag.held)release(e)},signal)
  return {
    labels,pack,
    update(p,dt,still) {
      progress=p
      reduced=still
      const current=clamp(Math.floor((p-.4)/.069),0,6)
      if(page!==current || (manualAt>=0&&Math.abs(p-manualAt)>.045)) {
        page=current
        manualAt=-1
        speed=0
        select(current,false)
      }
      if(!drag) {
        if(Math.abs(speed)>.08&&!still){
          sweep(speed*dt)
          speed*=Math.exp(-6*dt)
        }else speed=0
      }
      if(still)pulse=0
      pulse*=Math.exp(-6*dt)
      return {selected,over,force:clamp(speed*.004,-.026,.026),pulse}
    },
    reset() {speed=travel=pulse=0;drag=null;over=-1;page=-1}
  }
}

function positionLabel(el,b,pt,box,diameter) {
  const {unit}=box, {line,r}=pt, size=2*r
  const outside=!!line, short=!outside&&diameter<unit*5.25
  const name=short?b.short:b.name
  const span=el.firstElementChild
  if(span.firstElementChild.textContent!==name)span.firstElementChild.textContent=name
  const hasPrice=outside?(line==='down'||box.h>unit*8.8):diameter>unit*5.61
  span.lastElementChild.hidden=!hasPrice
  const font=outside?unit:clamp(diameter*.109,unit,unit*2.37)
  const w=line==='right'?box.w-pt.x+r:line==='down'?box.w/3-.5*unit:Math.max(size,unit*2.64)
  const h=line==='down'?Math.max(2*r+3.2*unit,box.h-pt.y+r):line==='right'?Math.min(box.h/3,Math.max(size,unit*3.4)):Math.max(size,unit*2.64)
  const X=pt.x-(line==='right'?r:w/2), Y=pt.y-(line==='down'?r:h/2)
  const css=el.style
  css.width=w+'px'
  css.height=h+'px'
  css.transform='translate3d('+X+'px,'+Y+'px,0)'
  css.fontSize=font+'px'
  css.setProperty('--vol-d',size+'px')
  const kind=line||'inside'
  if(el.dataset.line!==kind)el.dataset.line=kind
}

export function mount(root,plan,api,def) {
  const d=allocation(plan), scene=root.querySelector('.vol-scene')
  const canvas=scene.querySelector('.vol-sky'), ctx=canvas.getContext('2d')
  const intro=scene.querySelector('.vol-intro'), out=scene.querySelector('.vol-out')
  const map=scene.querySelector('.vol-map'), focus=spotlight(map,d,api.signal)
  const mix=d.items.map(()=>0)
  let box, art, dots, dead=false, dirty=true, last=-1, lastSelection=-1
  function resize(){dirty=true}
  function measure(){
    const el=focus.pack, w=scene.clientWidth, h=scene.clientHeight
    if(!w||!h){box={width:0,height:0};return}
    const scale=Math.min(globalThis.devicePixelRatio||1,2,Math.sqrt(3600000/(w*h)))
    canvas.width=Math.round(w*scale)
    canvas.height=Math.round(h*scale)
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
    box={w:el.clientWidth,h:el.clientHeight,left:el.offsetLeft,top:el.offsetTop,
      unit:Math.max(14,parseFloat(getComputedStyle(el).fontSize)),width:w,height:h}

    box.minSize=d.items.map(()=>Infinity)
    for(let j=0;j<=18;j++){
      packBudget(d,box,-.1+j*.047).forEach((pt,i)=>{
        box.minSize[i]=Math.min(box.minSize[i],2*pt.r)
      })
    }
    dots=dust(d,w<610?750:1700)
    dirty=false
  }
  function frame(state) {
    if(dead)return
    if(!state.view) {
      focus.reset()
      last=-1
      return
    }
    const {p,reduced,dt}=state
    const changed=dirty||!box
    if(changed)measure()
    const w=box.width,h=box.height,unit=box.unit
    if(!w||!h){dirty=true;return}
    const selection=focus.update(p,dt,reduced)
    if(reduced&&!changed&&last===p&&lastSelection===selection.selected)return
    const still=reduced||last<0||Math.abs(p-last)>.13
    last=p
    lastSelection=selection.selected
    const s={p,w,h,unit,x:reduced?0:state.x,y:reduced?0:state.y,t:reduced?0:state.t}
    const entrance=fade(.235,.41,p), exit=fade(.867,.971,p)
    const form=reduced?Number(p>=.27&&p<.94):entrance*(1-exit)
    const open=reduced?Number(p<.27):fade(.089,.172,p)*(1-fade(.234,.308,p))
    const close=reduced?Number(p>=.94):fade(.91,.979,p)
    const show=reduced?form:fade(.332,.407,p)*(1-fade(.871,.922,p))
    pose(intro,clamp(open),reduced?0:h*(.22*(1-fade(.075,.205,p))-.28*fade(.232,.326,p)),reduced?0:(1-open)*8)
    pose(out,close,reduced?0:h*.17*(1-close),reduced?0:(1-close)*6)
    pose(map,show,0,0)
    if(map.inert!==(show<.45))map.inert=show<.45
    const goal=fade(.564,.602,p)
    map.style.setProperty('--vol-goal',goal)
    const turn=reduced?0:.63*fade(.37,.58,p)-.42*fade(.68,.873,p)+.038*s.x+selection.force*2
    const points=packBudget(d,box,turn)
    const cold=!art
    if(cold)art=atmosphere(w)
    const opacity=fade(.57,.98,form)
    const ready=opacity?points.length:Math.min(points.length,art.pearls.length+(cold?0:1))
    while(art.pearls.length<ready){
      const i=art.pearls.length
      const size=[480,340,240,200,112,104,104][i]
      art.pearls.push(pearl(i,w<610?Math.round(size*.68):size))
    }
    for(let i=0;i<points.length;i++) {
      const pt=points[i], active=selection.selected===i
      const hover=!reduced&&selection.over===i, level=hover ? 1 : active ? .9 : 0
      mix[i]=still?level:lerp(mix[i],level,1-Math.exp(-dt*10))
      pt.focus=mix[i]
      pt.trace=active?d.items[i].ratios[Number(goal>=.5)]:0
      const wave=s.t*.79+i*1.84
      const shift=reduced?0:Math.min(pt.r,unit*5)
      pt.x+=shift*(.021*Math.sin(wave)+s.x*.031)
      pt.y+=shift*(.029*Math.cos(wave)+s.y*.034-.057*mix[i])
      pt.pressure=reduced?0:selection.force+.008*Math.sin(wave)+mix[i]*(.013*s.x+.017*Math.sin(wave*2))+
        (active ? .026*selection.pulse : 0)
      pt.r*=.38+.62*form
      pt.y+=reduced?0:(1-entrance)*h*.49-exit*h*.43
      if(show)positionLabel(focus.labels[i],d.items[i],pt,box,box.minSize[i])
      pt.x+=box.left
      pt.y+=box.top
    }
    ctx.clearRect(0,0,w,h)
    air(ctx,art,s,dots,points,form)
    if(opacity)points.forEach((pt,i)=>glass(ctx,art,pt,i,s,opacity))
  }
  function dispose() {
    dead=true
    if(art){
      for(const texture of [art.sun,art.ice,art.flare,art.gold,art.blue,...art.pearls])texture.width=texture.height=1
    }
    canvas.width=canvas.height=1
    box=art=dots=null
  }
  return {frame,resize,dispose}
}
