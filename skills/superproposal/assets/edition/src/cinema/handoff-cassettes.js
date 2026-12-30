import {asset,fade,lerp} from '../core/ui.js'
import {data} from '../settings.js'

export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function visible(value,fallback,plan){
  const text=typeof value==='string'||typeof value==='number'?String(value).trim():''
  if(!text || ((plan.isJP||data.isJP)&&/前测|订金|定金|预付金|deposit|pretest|众筹社群|抽奖奖品|Secret Reward|Late Pledge|Launch Special|Early Bird|日元|¥/i.test(text)))return fallback
  return text
}
export function archiveRecords(plan){
  const scenes=data.features,wall=data.wall
  const files=[
    ['产品说明','核心卖点','按使用场景整理功能与适用条件，方便复核页面文案。','fitting',scenes[0]],
    ['创意素材',wall.length+' 件素材','按用途整理图片与视频，保留原图来源和使用范围。','wall',wall[0]],
    ['渠道计划','预算分配','保留各渠道的预算、投放安排和目标，方便后续复盘。','expenses',scenes[1]],
    ['执行排期','阶段节点','按时间核对交付物、审核人和下一步安排。','gantt',scenes[2]],
    ['项目决策','启动事项','记录已确认的方案选项和仍需品牌方答复的问题。','decision',scenes[3]]
  ]
  return files.map(([title,detail,copy,ref,item],i)=>{
    const input=data.legacy?.[i]
    const row=Array.isArray(input)?{title:input[0],detail:input[1],copy:input[2]}:input
    const photo=esc(item.photo)
    const label=visible(row?.title,title,plan)
    return {title:label,detail:visible(row?.detail,detail,plan),copy:visible(row?.copy,copy,plan),ref,
      photo,image:asset(photo,esc(label),'','draggable="false"')}
  })
}

export function cassetteMarkup(records) {
  return records.map(({title,detail,image},i)=>`<article class="ho-cassette" data-order="${i}">
    <b>${esc(title)}</b>${image||'<span class="ho-track" aria-hidden="true"></span>'}<span>${esc(detail)}</span>
  </article>`).join('')
}

export function cassetteArchive(records) {
  return `<dialog class="ho-collection" aria-label="项目资产目录" data-native>
    <header><h3>项目资产目录</h3><button type="button" class="ho-close-index" autofocus>关闭 ×</button></header>
    <ul>${records.map(({title,detail,ref})=>`<li>
      <b>${esc(title)}</b><span>${esc(detail)}</span>
      <a href="#${ref}">查看章节 ↗</a>
    </li>`).join('')}</ul>
  </dialog>`
}

export function cassetteMotion(s,pose,i) {
  const {w,h,p}=s, portrait=w/h<1.05, short=h<500
  const col=(portrait?[-.5,.5,-.5,.5,0]:[-.5,.5,-1,0,1])[i],row=(portrait?[-1,-1,0,0,1]:[-.5,-.5,.5,.5,.5])[i]
  const size=Math.min(w*(portrait?.418:.28),h*(portrait?.332:short?.324:.411))
  const x=w*.5+col*size*1.102+s.x*size*.015*(i-2)
  const y=h*(short?.55:.545)+row*size*.875
  const merge=fade(.538+i*.0015,.584+i*.002,p)
  const feed=fade(.571+i*.006,.613+i*.0055,p)
  const alpha=fade(.505+i*.001,.525+i*.001,p)*(1-fade(.633,.648,p))
  const width=lerp(size,pose.size*2.67,merge)
  const fan=4*merge*(1-merge)
  return {
    x:lerp(x,pose.cx+(i-2)*pose.size*.045,merge),
    y:lerp(y,lerp(h*.505,pose.cy-pose.size*(1.16+(4-i)*.16)+pose.size*pose.sink,fade(.555,.592,p)),merge),
    width, fan, merge, feed, alpha,
    roll:lerp(([-6,7,-7,2,8][i]+s.x*(i-2)*.86)*Math.PI/180,pose.rz,merge),
    yaw:lerp(-col*.12,pose.ry,merge)+fan*([-.62,.74,-.66,.33,.66][i]),
    pitch:lerp(.055,pose.rx,merge)+fan*.22
  }
}

export function paintCassette(g,record,i) {
  const {width:w,height:h}=g.canvas
  const palette=['#ccdefe','#d4f3d3','#ffe5b5','#dbcffd','#c7e5ff']
  const gradient=g.createLinearGradient(0,0,w,h)
  gradient.addColorStop(0,palette[i]);gradient.addColorStop(.57,'#f8f9ff');gradient.addColorStop(1,'#a9c4e7')
  g.fillStyle=gradient;g.fillRect(0,0,w,h)
  const img=record.querySelector('img'),label=record.querySelector('b').textContent
  const caption=record.lastElementChild.textContent
  g.fillStyle='#08204a';g.font='620 38px system-ui, sans-serif'
  g.fillText(label,25,54,w-160)
  g.font='540 24px monospace';g.textAlign='right'
  g.fillText('0'+(i+1)+' / 05',w-24,50)
  g.textAlign='left'
  const box=[22,74,w-44,h-139], [x,y,b,bh]=box
  g.fillStyle='#0c285b';g.fillRect(...box)
  if(img?.naturalWidth){
    const portrait=img.naturalWidth/img.naturalHeight<1.22
    const scale=portrait?bh/img.naturalHeight:Math.max(b/img.naturalWidth,bh/img.naturalHeight)
    const iw=img.naturalWidth*scale,ih=img.naturalHeight*scale
    g.save();g.beginPath();g.rect(...box);g.clip()
    g.drawImage(img,portrait?x:(w-iw)/2,y+(bh-ih)/2,iw,ih)
    if(portrait){
      const piece=caption.split(' · '),left=x+iw+21
      g.fillStyle='#b6d0ff';g.font='500 25px system-ui'
      g.fillText(piece[0],left,200,b-iw-38)
      g.fillStyle='#fff';g.font='590 53px system-ui'
      g.fillText(piece[1]||label,left,268,b-iw-38)
    }
    g.restore()
  }else if(!img){
    const values=caption.split(' / ')
    const share=Number(caption.match(/([\d.]+)%/)?.[1]||0)/100
    const part=b-50
    for(let k=0;k<10;k++){
      g.fillStyle=k<Math.round(share*10)?'#6e9aff':'#ff966d'
      g.fillRect(x+25+k*part/10,202,part/10-5,124)
    }
    g.font='600 40px system-ui';g.fillStyle='#fff'
    g.fillText(values[0],x+25,168,part*.52)
    g.textAlign='right';g.fillText(values[1]||'',w-x-25,168,part*.45);g.textAlign='left'
  }
  g.fillStyle='#092353';g.font='540 28px system-ui, sans-serif'
  g.fillText(caption,25,h-24,w-46)
  g.strokeStyle='#f3ffffd9';g.lineWidth=4;g.strokeRect(3,3,w-6,h-6)
}
