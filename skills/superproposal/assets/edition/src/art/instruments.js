import {projection} from '../cinema/projection.js'
import {money,num} from '../model/finance.js'

const blue='#0d3acd', ink='#041331', white='#f7f8f4', orange='#ff8156'
const pi=Math.PI, tau=pi*2
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}

// Printed faces and dial stops share the figures used in the action reader.
function impressions(steps,plan){
  return {days:steps[0].share,daily:steps[0].numbers,mail:steps[1].share,
          fee:steps[2].share,reward:steps[2].name,review:steps[4].share,
          pace:steps.slice(3,6).map(r=>parseFloat(r.share)/100||0),countdown:steps.map((_,i)=>steps.length-i)}
}

// One lighting program for the entire set. Broad studio strips are integrated
// in reflection space, with roughness controlling their penumbra. No extra
// render passes, environment downloads or shadow buffers on small devices.
const vertex=`
  varying vec3 eye, norm;
  varying vec2 st;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    norm=normalMatrix*normal;
    eye=p.xyz;
    st=uv;
    gl_Position=projectionMatrix*p;
  }`
const fragment=`
  varying vec3 eye, norm;
  varying vec2 st;
  uniform vec3 base;
  uniform float metal, rough, finish;
  uniform sampler2D art;
  uniform vec2 texel;

  float panel(vec2 ray, vec2 size, float blur){
    vec2 edge=smoothstep(size-vec2(blur),size+vec2(blur),abs(ray));
    return (1.-edge.x)*(1.-edge.y);
  }
  void main(){
    vec3 n=normalize(norm);
    vec3 color=base;
    float m=metal, r=rough;
    if(finish>0.){
      vec4 pigment=texture2D(art,st);
      if(finish<1.5){
        color=pigment.rgb;
      }else{
        // Pressed lettering. Differentiate the relief in texture space and
        // rotate its shoulders with the face of the coin.
        vec2 dx=vec2(texel.x,0.), dy=vec2(0.,texel.y);
        float sx=texture2D(art,st+dx).r-texture2D(art,st-dx).r;
        float sy=texture2D(art,st+dy).r-texture2D(art,st-dy).r;
        vec2 u=dFdx(st), v=dFdy(st);
        vec3 a=normalize(dFdx(eye)*v.y-dFdy(eye)*u.y);
        vec3 b=normalize(dFdy(eye)*u.x-dFdx(eye)*v.x);
        n=normalize(n-(a*sx+b*sy)*1.3);
        color=mix(color,vec3(.92,.95,1.),pigment.r);
        m=mix(m,.49,pigment.r);
        r=mix(r,.21,pigment.r);
      }
    }
    vec3 view=normalize(vec3(0.,0.,12.)-eye);
    vec3 ray=reflect(-view,n);
    float edge=pow(1.-max(0.,dot(n,view)),4.);
    float blur=.045+r*r*.68;
    vec2 q=ray.xy+eye.xy*.085;
    float left=panel(vec2(q.x+.65-.19*q.y,q.y-.27),vec2(.16,.62),blur);
    float right=panel(vec2(q.x-.82+.1*q.y,q.y-.08),vec2(.075,.78),blur);
    float over=panel(vec2(q.x+.1,q.y-.83+.17*q.x),vec2(.83,.13),blur);
    float low=panel(vec2(q.x,q.y+.75-.13*q.x),vec2(.62,.048),blur);
    float front=smoothstep(-.8,.25,ray.z);
    float soft=clamp(.49+.34*q.y-.15*q.x,0.,1.);
    float light=.09+soft*soft*.95+front*(2.65*left+2.1*right+1.4*over+.61*low)
                +(1.-front)*(.12+2.1*right+2.9*over+1.3*left);
    float key=dot(n,normalize(vec3(-.54,.79,.84)));
    float fill=dot(n,normalize(vec3(.73,.26,.55)));
    float diffuse=.35+.13*n.y+.73*max(0.,key)+.23*max(0.,fill);
    vec3 fresnel=mix(vec3(.034),color,m);
    fresnel+=(1.-fresnel)*edge*.59;
    vec3 lit=color*(1.-m)*diffuse+fresnel*light*(1.-.85*r);
    lit+=vec3(.025,.042,.105)*max(0.,-n.y)*(.3+m);
    // Roll off highlights without desaturating the lacquer.
    vec3 hot=max(lit-.8,vec3(0.));
    gl_FragColor=vec4(min(lit,vec3(.8))+hot/(1.+hot*5.),1.);
    #include <colorspace_fragment>
  }`

function bench(T,RoundedBoxGeometry){
  const resources=new Set(), forms=new Map()
  const keep=obj=>{resources.add(obj);return obj}
  function form(key,build){
    if(!forms.has(key))forms.set(key,keep(build()))
    return forms.get(key)
  }
  function surface(color,rough=.55,metal=0,map=null,finish=0){
    return keep(new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment,
      uniforms:{
        base:{value:new T.Color(color)},rough:{value:rough},metal:{value:metal},
        art:{value:map},finish:{value:finish},
        texel:{value:new T.Vector2(2/(map?.image.width||1),2/(map?.image.height||1))}
      }
    }))
  }
  const paper=surface(white,.88), cobalt=surface(blue,.44), navy=surface(ink,.62)
  const enamel=surface(blue,.17,.18), alloy=surface('#e1e6ec',.27,.84)
  const chrome=surface('#f2f5fb',.14,.95), coral=surface(orange,.32)
  const stock=surface('#d5dae3',.82)
  function put(parent,obj,x=0,y=0,z=0){
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  const group=(parent,...p)=>put(parent,new T.Group(),...p)
  function mesh(parent,geometry,material,...p){
    return put(parent,new T.Mesh(geometry,material),...p)
  }
  function box(parent,material,w,h,d,r,...p){
    const geo=form('box:'+ [w,h,d,r],()=>new RoundedBoxGeometry(w,h,d,r>.05?3:1,r))
    return mesh(parent,geo,material,...p)
  }
  function disc(parent,material,r,d,...p){
    const geo=form('disc:'+ [r,d],()=>new T.CylinderGeometry(r,r,d,r>.38?96:32))
    const m=mesh(parent,geo,material,...p)
    m.rotation.x=pi/2
    return m
  }
  function ring(parent,material,r,t,...p){
    const geo=form('ring:'+ [r,t],()=>new T.TorusGeometry(r,t,12,r>.4?96:36))
    return mesh(parent,geo,material,...p)
  }
  function plate(parent,material,points,depth,z,bevel=.009){
    const path=new T.Shape()
    points.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y))
    path.closePath()
    const geo=keep(new T.ExtrudeGeometry(path,{depth,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel}))
    return mesh(parent,geo,material,0,0,z)
  }
  function texture(w,h,draw,px=768){
    const canvas=document.createElement('canvas')
    canvas.width=px
    canvas.height=Math.max(32,Math.round(px*h/w))
    const ctx=canvas.getContext('2d')
    ctx.scale(px/w,canvas.height/h)
    ctx.translate(w/2,h/2)
    function type(text,x,y,size,maxWidth,color,weight=680){
      ctx.font=weight+' '+size+'px Grotesk, "PingFang SC", Hans, sans-serif'
      ctx.fillStyle=color
      ctx.textAlign='center'
      ctx.textBaseline='alphabetic'
      const m=ctx.measureText(text)
      ctx.fillText(text,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2,maxWidth)
    }
    draw(ctx,type)
    const map=keep(new T.CanvasTexture(canvas))
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    return map
  }
  // Draw in a 1000-unit print grid. All visible numbers are baked once,
  // independent of pointer position, time and drawing-buffer size.
  function print(parent,w,h,x,y,z,bg,draw,px){
    const map=texture(1000,1000*h/w,(c,type)=>{
      c.fillStyle=bg
      c.fillRect(-500,-500*h/w,1000,1000*h/w)
      draw(c,type)
    },px)
    const geo=form('paper:'+ [w,h],()=>new T.PlaneGeometry(w,h))
    const rough=bg===blue?.44:bg===ink?.62:.88
    return mesh(parent,geo,surface(white,rough,0,map,1),x,y,z)
  }
  const shade=texture(1,1,c=>{
    const g=c.createRadialGradient(0,0,0,0,0,.5)
    g.addColorStop(0,'rgba(4,19,49,.85)')
    g.addColorStop(.43,'rgba(4,19,49,.43)')
    g.addColorStop(1,'rgba(4,19,49,0)')
    c.fillStyle=g
    c.fillRect(-.5,-.5,1,1)
  },128)
  function shadow(parent,w,h,opacity,...p){
    const mat=keep(new T.MeshBasicMaterial({map:shade,transparent:true,opacity,depthWrite:false}))
    const plane=mesh(parent,form('shade',()=>new T.PlaneGeometry()),mat,...p)
    plane.scale.set(w,h,1)
    plane.userData.shadow=true
    return plane
  }
  return {T,group,mesh,box,disc,ring,plate,print,shadow,texture,surface,keep,
    paper,cobalt,navy,enamel,alloy,chrome,coral,stock,
    dispose(){resources.forEach(obj=>obj.dispose());resources.clear();forms.clear()}}
}

function calendar(root,data,k){
  const {box,group,ring,disc,print,cobalt,paper,stock,navy,chrome,coral}=k
  const back=box(root,cobalt,2.78,2.18,.088,.04,0,0,-.29)
  back.rotation.x=.29
  box(root,navy,2.78,.086,1.32,.04,0,-1.045,0)
  const page=group(root,0,1.04,.025)
  for(let i=0;i<4;i++){
    box(page,i===3?paper:i%2?stock:paper,2.76,2.13,.037,.017,0,-1.065,.042*i)
  }
  const bars=[]
  const span=2.4/data.daily.length
  print(page,2.71,2.07,0,-1.065,.148,white,(c,type)=>{
    type(data.days,0,-155,243,760,'#070707')
    c.fillStyle=ink
    c.fillRect(-439,311,878,5)
    c.fillStyle='rgba(4,19,49,.36)'
    c.shadowColor='rgba(4,19,49,.38)'
    c.shadowOffsetY=5
    c.shadowBlur=10
    data.daily.forEach((v,i)=>{
      const x=(i+.5-data.daily.length/2)*span
      c.fillRect((x-span*.32)*369,308-324*v,span*.64*369,324*v)
    })
  })
  data.daily.forEach((v,i)=>{
    const h=.88*v
    bars.push(box(page,i===data.daily.length-1?coral:cobalt,span*.67,h,.092,.019,
      (i+.5-data.daily.length/2)*span,-1.901+h/2,.196))
  })
  for(let i=0;i<8;i++){
    const x=(i-3.5)*.33
    disc(page,navy,.048,.009,x,-.11,.151)
    ring(root,chrome,.168,.029,x,1.075,.034).rotation.y=pi/2
  }
  return {pose:[.14,-.37,-.065],move(t){
    page.rotation.x=-.29-.20*(1-ease(t/.65))
    bars.forEach((bar,i)=>{
      // All seven heights stay at the true daily ratios. Only relief changes.
      bar.scale.z=.22+.78*ease((t-i*.045)/.38)
      bar.position.z=.15+.046*bar.scale.z
    })
  }}
}

function envelope(root,data,k){
  const {group,plate,box,disc,ring,print,navy,cobalt,enamel,coral,paper,chrome}=k
  box(root,navy,2.86,1.62,.056,.026,0,-.43,-.14)
  for(const side of [-1,1])box(root,cobalt,.039,1.58,.264,.016,side*1.408,-.44,-.005)
  box(root,navy,2.834,.038,.37,.017,0,-1.21,.018)
  const flap=group(root,0,.37,-.15)
  plate(flap,cobalt,[[-1.42,0],[-.12,1.215],[.12,1.215],[1.42,0]],.035,0)
  const letter=group(root)
  box(letter,paper,2.39,1.85,.046,.021,0,0,0)
  print(letter,2.34,1.79,0,0,.026,white,(c,type)=>{
    type('@',-315,-184,300,290,blue,730)
    type(data.mail,132,-185,197,600,'#070707')
    c.fillStyle='#d6dce6'
    c.fillRect(-418,25,836,8)
    const fold=c.createLinearGradient(0,-45,0,208)
    fold.addColorStop(0,'rgba(4,19,49,0)')
    fold.addColorStop(1,'rgba(4,19,49,.32)')
    c.fillStyle=fold
    c.fillRect(-500,-45,1000,330)
  })
  plate(root,cobalt,[[-1.42,.36],[.29,-.68],[-1.42,-1.22]],.04,.094)
  plate(root,enamel,[[1.42,.36],[-.29,-.68],[1.42,-1.22]],.04,.096)
  plate(root,navy,[[-1.42,-1.23],[-.1,-.29],[.1,-.29],[1.42,-1.23]],.03,.148)
  plate(root,cobalt,[[-1.42,-1.23],[-.1,-.33],[.1,-.33],[1.42,-1.23]],.046,.184)
  disc(root,coral,.22,.064,0,-.49,.264)
  ring(root,chrome,.211,.012,0,-.49,.295)
  box(root,navy,.124,.042,.019,.009,-.066,-.51,.304).rotation.z=-.74
  box(root,navy,.211,.042,.019,.009,.041,-.473,.304).rotation.z=.81
  return {pose:[.105,.34,.105],move(t){
    flap.rotation.x=-.26-.97*(1-ease(t/.62))
    letter.position.y=.37-.235*(1-ease(t/.69))
    letter.rotation.z=-.048+.095*(1-ease(t/.72))
  }}
}

function reservation(root,data,k){
  const {group,plate,disc,ring,print,texture,surface,alloy,chrome,cobalt,navy}=k
  const voucher=group(root,-.27,.27,-.26)
  const outline=[[-1.16,-.84],[1.16,-.84],[1.16,.84],[-1.16,.84]]
  // Opposed semi-circular ticket punches.
  for(const side of [-1,1]){
    const notch=Array.from({length:13},(_,i)=>{
      const a=i*pi/12
      return [side*(1.16-.13*Math.sin(a)),side*(-.13*Math.cos(a))]
    })
    outline.splice(side===1?2:4,0,...notch)
  }
  plate(voucher,cobalt,outline,.088,-.05,.028)
  print(voucher,2.04,1.64,0,0,.070,blue,(c,type)=>{
    type(data.reward,-131,-190,234,675,'#fff',690)
    c.fillStyle=white
    for(let i=-488;i<500;i+=44)c.fillRect(i,44,25,7)
    for(let i=0;i<14;i++)c.fillRect(-407+i*34,162,i%3?10:20,154)
    const cast=c.createRadialGradient(382,319,365,382,319,570)
    cast.addColorStop(0,'rgba(4,19,49,.68)')
    cast.addColorStop(1,'rgba(4,19,49,0)')
    c.fillStyle=cast
    c.fillRect(-500,-404,1000,808)
  })
  const coin=group(root,.61,-.28,.31)
  disc(coin,alloy,1.015,.224)
  disc(coin,navy,.952,.245)
  ring(coin,chrome,.974,.055,0,0,.096)
  ring(coin,chrome,.974,.055,0,0,-.096)
  ring(coin,alloy,.854,.022,0,0,.132)
  const relief=texture(1000,1000,(c,type)=>{
    c.fillStyle='#000'
    c.fillRect(-500,-500,1000,1000)
    c.shadowBlur=6
    c.shadowColor='#fff'
    type(data.fee,0,0,504,758,'#fff',780)
  })
  const face=surface(blue,.32,.065,relief,2)
  k.mesh(coin,k.keep(new k.T.CircleGeometry(.855,96)),face,0,0,.13)
  // Milled edge in one draw call, with smooth circular shoulders.
  const n=144
  const wall=k.keep(new k.T.CylinderGeometry(1,1,.156,n,1,true))
  const pos=wall.attributes.position
  for(let i=0;i<pos.count;i++){
    const r=(i%(n+1))%2?1.014:1.03
    pos.setXYZ(i,pos.getX(i)*r,pos.getY(i),pos.getZ(i)*r)
  }
  const flutes=k.keep(wall.toNonIndexed())
  flutes.computeVertexNormals()
  k.mesh(coin,flutes,chrome).rotation.x=pi/2
  return {pose:[.11,-.17,-.07],move(t){
    const settle=1-ease(t/.78)
    voucher.rotation.z=.29+.09*settle
    coin.rotation.y=-.24-.29*settle
    coin.rotation.z=-.23*settle
    coin.position.z=.39+.37*settle
    coin.position.y=-.28+.19*settle
  }}
}

function bell(root,data,k){
  const {T,keep,mesh,group,disc,ring,alloy,chrome,navy,enamel,coral}=k
  // A continuous spun shell with a rolled lip and a hollow, dark interior.
  const hanger=group(root,0,1.19,0)
  const body=group(hanger,0,-1.19,0)
  const profile=[
    [1.24,-.83],[1.26,-.795],[1.24,-.74],[1.13,-.665],
    [.993,-.525],[.92,-.32],[.89,-.05],[.866,.29],[.824,.49],
    [.738,.67],[.608,.817],[.445,.919],[.28,.973],[.16,.985],[0,.986]
  ]
  const shell=points=>keep(new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),96))
  mesh(body,shell(profile),enamel)
  mesh(body,shell(profile.map(([x,y])=>[x*.93,y-.035]).reverse()),navy)
  for(const [y,r,t,finish] of [[-.84,1.213,.068,chrome],[-.703,1.184,.014,alloy],
    [.948,.354,.025,chrome],[1.21,.199,.067,alloy]]){
    const hoop=ring(body,finish,r,t,0,y,0)
    if(y<1)hoop.rotation.x=pi/2
  }
  disc(body,alloy,.21,.13,0,1.01,0).rotation.x=0
  const pendulum=group(body,0,.59,0)
  disc(pendulum,alloy,.055,1.49,0,-.74,0).rotation.x=0
  mesh(pendulum,keep(new T.SphereGeometry(.331,48,28)),coral,0,-1.48,0)
  return {pose:[-.255,-.26,-.105],move(t){
    const decay=(1-ease(t/.94))*Math.exp(-1.65*t)
    hanger.rotation.z=.27*Math.sin(14*t+.49)*decay
    pendulum.rotation.z=-.425*Math.sin(14*t-.64)*decay
  }}
}

function slate(root,data,k){
  const {group,plate,box,disc,print,cobalt,navy,alloy,chrome}=k
  const y=.448
  box(root,cobalt,2.84,1.63,.16,.057,0,-.521,0)
  print(root,2.72,1.51,0,-.521,.083,blue,(c,type)=>{
    c.fillStyle=white
    c.fillRect(-444,-198,888,7)
    c.fillRect(-444,194,888,7)
    type(data.review,0,-5,327,818,'#fff',685)
  })
  const pivot=group(root,-1.235,y,0)
  for(const top of [false,true]){
    const rail=group(top?pivot:root,top?1.235:0,top?.18:y-.18,0)
    box(rail,navy,2.88,.35,.253,.024,0,0,0)
    print(rail,2.844,.316,0,0,.129,ink,c=>{
      c.fillStyle='#fff'
      for(let i=-2;i<=2;i++){
        const x=i*189+4,skew=top?37:-37
        c.beginPath()
        c.moveTo(x-48-skew,-56)
        c.lineTo(x+48-skew,-56)
        c.lineTo(x+48+skew,56)
        c.lineTo(x-48+skew,56)
        c.fill()
      }
    },1024)
  }
  plate(root,alloy,[[-1.44,.115],[-.96,.115],[-1.087,.589],[-1.44,.589]],.049,.15,.018)
  for(const [x,h] of [[-1.248,.447],[-1.301,.232],[-1.106,.232]]){
    disc(root,navy,.066,.012,x,h,.22)
    disc(root,chrome,.048,.022,x,h,.233)
    box(root,navy,.054,.012,.006,.002,x,h,.245).rotation.z=.47
  }
  return {pose:[.105,-.31,-.055],move(t){
    // Close, strike, rebound once, then rest slightly open.
    pivot.rotation.z=.25*(1-ease((t-.14)/.18))+
      .049*Math.max(0,Math.sin((t-.32)*pi/.135))*(1-ease((t-.37)/.08))*(t>.32?1:0)+
      .177*ease((t-.46)/.42)
  }}
}

function stopwatch(root,data,k){
  const {T,group,disc,ring,plate,mesh,keep,texture,surface,chrome,navy,alloy,enamel,coral}=k
  const dial=group(root,0,-.186,0)
  const stem=group(dial,0,1.257,0)
  disc(stem,alloy,.1,.28,0,.062,0).rotation.x=0
  disc(stem,navy,.192,.166,0,.214,0).rotation.x=0
  disc(stem,chrome,.201,.072,0,.29,0).rotation.x=0
  ring(dial,chrome,.335,.046,0,1.35,-.083)
  const button=group(dial)
  button.rotation.z=-.752
  disc(button,alloy,.103,.283,0,1.252,0).rotation.x=0
  disc(button,coral,.156,.109,0,1.398,0).rotation.x=0
  disc(dial,enamel,1.253,.437)
  ring(dial,enamel,1.181,.109,0,0,-.156)
  ring(dial,chrome,1.201,.091,0,0,.186)
  ring(dial,navy,1.106,.047,0,0,.203)
  const map=texture(1000,1000,(c,type)=>{
    const g=c.createRadialGradient(-44,-51,300,0,0,500)
    g.addColorStop(0,white)
    g.addColorStop(.84,'#edf0f4')
    g.addColorStop(1,'#a0aabe')
    c.fillStyle=g
    c.fillRect(-500,-500,1000,1000)
    c.save()
    for(let i=0;i<60;i++){
      c.fillStyle=i===0?orange:ink
      c.fillRect(i%5?-3:-10,-454,i%5?6:20,i%5?30:67)
      c.rotate(tau/60)
    }
    c.restore()
    // Sweep through the shares displayed in the action reader.
    for(const stop of data.pace){
      c.save()
      c.rotate(tau*stop)
      c.fillStyle=blue
      c.fillRect(-9,-463,18,84)
      c.restore()
    }
    type(Math.round(data.pace.at(-1)*100)+'%',0,177,202,533,'#070707',735)
  },1024)
  mesh(dial,keep(new T.CircleGeometry(1.093,96)),surface(white,.64,0,map,1),0,0,.228)
  const hand=group(dial,0,0,.256)
  plate(hand,coral,[[-.039,-.087],[.039,-.087],[.016,.965],[-.016,.965]],.018,0,.006)
  disc(hand,navy,.105,.049)
  disc(hand,chrome,.057,.042,0,0,.033)
  return {pose:[.155,.355,.12],move(t){
    stem.position.y=1.257-.091*Math.sin(pi*clamp(t/.225))
    const [day,second,third]=data.pace
    const share=day*ease(t/.26)+(second-day)*ease((t-.26)/.21)+(third-second)*ease((t-.47)/.21)
    hand.rotation.z=-tau*share
  }}
}

function countdown(root,data,k){
  const {T,group,box,disc,ring,print,mesh,keep,navy,chrome,alloy,cobalt,paper,coral}=k
  const count=data.countdown.length,pitch=3.04/count
  const rail=disc(root,alloy,.066,3.23,0,.877,0)
  rail.rotation.z=pi/2
  const tickets=data.countdown.map((day,i)=>{
    const x=(i+.5-count/2)*pitch
    const hinge=group(root,x,.877,0)
    const w=pitch-.046
    box(hinge,navy,w,1.273,.098,.047,0,-.78,0)
    box(hinge,i===count-1?paper:cobalt,w,1.243,.075,.036,0,-.771,.078)
    print(hinge,w-.055,1.184,0,-.771,.118,i===count-1?white:blue,(c,type)=>{
      type(String(day),0,8,1090,864,i===count-1?'#070707':'#fff',685)
    },384)
    for(const xx of [-1,1]){
      ring(hinge,chrome,.152,.036,w*.29*xx,-.109,.026).rotation.y=pi/2
    }
    return hinge
  })
  // Bent metal return arrow beneath the counter, pivoting around the same
  // axis as its arc. It never crosses the printed countdown.
  const arrow=group(root,0,-.38,.16)
  const strip=new T.Shape()
  strip.moveTo(1.43,0)
  strip.bezierCurveTo(1.42,-1.11,-1.16,-1.16,-1.42,-.372)
  strip.lineTo(-1.63,-.454)
  strip.lineTo(-1.405,.042)
  strip.lineTo(-.91,-.236)
  strip.lineTo(-1.168,-.303)
  strip.bezierCurveTo(-.94,-.927,1.157,-.833,1.196,0)
  strip.closePath()
  const shape=keep(new T.ExtrudeGeometry(strip,{depth:.111,bevelThickness:.021,bevelSize:.021,bevelSegments:3,curveSegments:36}))
  mesh(arrow,shape,coral)
  return {pose:[.128,-.268,-.093],move(t){
    tickets.forEach((ticket,i)=>{
      const a=clamp((t-i*.083)/.67)
      ticket.rotation.x=-.76*(1-ease(a))+.092*Math.sin(pi*a*2)*(1-a)
    })
    arrow.rotation.z=-.112*(1-ease((t-.18)/.68))
    arrow.position.y=-.38-.117*(1-ease((t-.18)/.68))
  }}
}

const builders=[calendar,envelope,reservation,bell,slate,stopwatch,countdown]

// Tight orthographic bounds keep round subjects large. A rotated square
// bounding box around the watch would introduce a visible zoom on every drag.
function silhouette(root,out){
  root.updateMatrixWorld(true)
  let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity
  root.traverse(obj=>{
    if(!obj.isMesh||obj.userData.shadow)return
    const a=obj.geometry.attributes.position.array, m=obj.matrixWorld.elements
    for(let i=0;i<a.length;i+=3){
      const x=a[i]*m[0]+a[i+1]*m[4]+a[i+2]*m[8]+m[12]
      const y=a[i]*m[1]+a[i+1]*m[5]+a[i+2]*m[9]+m[13]
      l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y)
    }
  })
  out.x=(l+r)*.5;out.y=(t+b)*.5
  out.width=r-l;out.height=t-b
  return out
}

function studio({T,renderer,RoundedBoxGeometry},canvas,marks,control){
  const kit=bench(T,RoundedBoxGeometry)
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-2,2,2,-2,.1,30)
  camera.position.z=10
  const pool=[],bounds={}
  const contact=kit.shadow(scene,1,1,.28,0,0,-3)
  const ambient=kit.shadow(scene,1,1,.12,0,0,-3.01)
  let aspect=1,dirty=true,current=null,age=0,revision=-1,px=0,py=0,yaw=0
  function prepare(index){
    const root=new T.Group()
    const {pose,move}=builders[index](root,marks,kit)
    root.rotation.set(...pose,'YXZ')
    move(2)
    return {root,pose,move,rest:silhouette(root,{})}
  }
  // Keep construction and texture uploads off the frame that changes the figures.
  let idle=0,released=false,priority=0
  const request=window.requestIdleCallback?.bind(window)
  function warm(){
    if(!request||idle||released||pool.filter(Boolean).length===builders.length)return
    idle=request(deadline=>{
      idle=0
      if(released||!canvas.isConnected)return
      if(deadline.timeRemaining()>7){
        for(let step=0;step<builders.length;step++){
          const i=(priority+step)%builders.length
          if(pool[i])continue
          pool[i]=prepare(i)
          pool[i].root.traverse(obj=>{
            const map=obj.material?.uniforms?.art?.value
            if(map?.isTexture)renderer.initTexture(map)
          })
          break
        }
      }
      warm()
    })
  }
  warm()
  function compose({root,rest}){
    const box=silhouette(root,bounds)
    // Hold the camera on the resting pose. Reframe only at the safety margin,
    // e.g. when a hinge swings out or an edge is brought towards the viewer.
    const h=Math.max(rest.height/.865,rest.width/(.91*aspect),
      box.height/.918,box.width/(.962*aspect))
    const w=h*aspect
    const cx=clamp(rest.x,box.x-(w*.481-box.width/2),box.x+(w*.481-box.width/2))
    const cy=clamp(rest.y-h*.018,box.y-(h*.454-box.height/2),box.y+(h*.454-box.height/2))
    camera.left=cx-w/2;camera.right=cx+w/2
    camera.top=cy+h/2;camera.bottom=cy-h/2
    camera.updateProjectionMatrix()
    const feet=box.y-box.height*.5
    contact.position.set(box.x,feet-.011,-3)
    contact.scale.set(box.width*.83,.136,1)
    ambient.position.set(box.x+.035,feet+.008,-3.01)
    ambient.scale.set(box.width*1.08,.31,1)
  }
  return {
    resize(w,h){aspect=w/h;dirty=true},
    render(state){
      const {index,reduced}=state
      const dt=clamp(state.dt??1/60,0,.08)
      const change=current!==pool[index]||!current
      if(change){
        if(current)scene.remove(current.root)
        priority=index+1
        current=pool[index]??=prepare(index)
        scene.add(current.root)
      }
      const start=change||revision!==control.revision
      revision=control.revision
      const nextAge=reduced?1:start?0:Math.min(1,age+dt*2.25)
      const x=reduced?0:clamp(state.x||0,-1,1)
      const y=reduced?0:clamp(state.y||0,-1,1)
      const response=1-Math.exp(-dt*18)
      const approach=(v,d)=>Math.abs(d-v)<.001?d:v+(d-v)*response
      const nextX=reduced?0:approach(px,x),nextY=reduced?0:approach(py,y)
      if(!dirty&&!start&&nextAge===age&&nextX===px&&nextY===py&&yaw===control.yaw)return
      dirty=false
      age=nextAge;px=nextX;py=nextY;yaw=control.yaw
      const {pose,root,move}=current
      move(age)
      root.rotation.set(pose[0]+py*.071,pose[1]+px*.106+yaw,pose[2],'YXZ')
      compose(current)
      renderer.render(scene,camera)
      if(start)canvas.parentElement?.classList.add('playing')
    },
    dispose(){
      canvas.parentElement?.classList.remove('playing')
      released=true
      if(idle)window.cancelIdleCallback(idle)
      kit.dispose()
      scene.clear()
      pool.length=0
    }
  }
}

export function instruments(canvas,steps,plan,api){
  const marks=impressions(steps,plan)
  const control={yaw:0,revision:0}
  const rig=projection(canvas,api,kit=>studio(kit,canvas,marks,control))
  const listeners=new AbortController()
  const bind=(event,handler)=>canvas.addEventListener(event,handler,{signal:listeners.signal,passive:true})
  let drag=null,selected=-1,disposed=false
  function release(){
    const id=drag?.id
    drag=null
    if(id!=null&&canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id)
  }
  bind('pointerdown',e=>{
    if(e.button||drag||e.isPrimary===false)return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,initial:control.yaw,width:Math.max(canvas.clientWidth,1),moved:false}
    canvas.setPointerCapture?.(e.pointerId)
  })
  bind('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return
    const dx=e.clientX-drag.x
    if(!drag.moved&&Math.abs(dx)<4)return
    drag.moved=true
    control.yaw=clamp(drag.initial+dx*1.85/drag.width,-.46,.46)
  })
  bind('pointerup',e=>{
    if(!drag||e.pointerId!==drag.id)return
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)control.revision++
    release()
  })
  for(const event of ['pointercancel','lostpointercapture']){
    bind(event,e=>{if(drag?.id===e.pointerId)drag=null})
  }
  bind('dblclick',()=>{release();control.yaw=0})
  function dispose(){
    if(disposed)return
    disposed=true
    release()
    listeners.abort()
    api.signal.removeEventListener('abort',dispose)
    rig.dispose()
  }
  api.signal.addEventListener('abort',dispose,{once:true})
  return {
    frame(s,index){
      if(disposed)return
      if(!s.view){release();rig.frame(s);return}
      if(index!==selected){
        release()
        selected=index
        control.yaw=0
      }
      rig.frame({...s,index:selected})
    },
    resize:rig.resize,
    dispose
  }
}
