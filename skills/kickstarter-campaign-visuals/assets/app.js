const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const enc=x=>encodeURIComponent(JSON.stringify(x)),dec=x=>JSON.parse(decodeURIComponent(x))
let data,S,rev,B,tab='compare',current=location.hash.slice(1),modal=$('#modal'),src=f=>(window.SNAPSHOT?'完整生产档案/images/':'/img/')+f
const state={pilot:'试样阶段',bulk:'四套候选',samples:'三套视觉提案',style:'整页统一'}
const action=(op,label,r={},cls='',disabled=false)=>'<button class="'+cls+'" data-action="'+op+'" data-r="'+enc(r)+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>'
const pill=(s,cls='')=>'<span class="pill '+cls+'">'+esc(s)+'</span>'
const img=(f,label='')=>f?'<button class="img" data-action="view" data-r="'+enc(f)+'"><img loading="lazy" decoding="async" alt="'+esc(label)+'" src="'+src(f)+'">'+(label?'<em>'+esc(label)+'</em>':'')+'</button>':'<div class="empty">'+esc(label||'暂无图片')+'</div>'
const mini=(f,label)=>'<div class="mini">'+img(f)+'<small>'+esc(label)+'</small></div>'
const notice=(s,c='')=>'<div class="notice '+c+'">'+esc(s)+'</div>'
const row=(x,y)=>'<div class="row"><div>'+x+'</div><div>'+y+'</div></div>'
const cell=(title,right,body)=>'<div class="cell">'+row('<h3>'+esc(title)+'</h3>',right)+body+'</div>'
const item=(s)=>'<div class="item">'+s+'</div>'
const intro=(a,b)=>'<div class="intro"><h1>'+esc(a)+'</h1><p>'+esc(b)+'</p></div>'
const pick=p=>p.accepted!=null?p.history[p.accepted]:p.history.filter(a=>a.file&&a.status==='fail').sort((a,b)=>b.score-a.score)[0]||p.history.find(a=>a.file&&a.status==='review')
const pass=t=>t.done&&!t.skip&&t.parts.every(p=>p.accepted!=null)
const qaNames={pass:'通过',fail:'未通过',review:'待验收',error:'无图'}
const status=t=>t.skip?'资料待补':pass(t)?'已通过':t.done?'未通过':t.parts.some(p=>p.history.length)?'处理中':t.parts[0].brief?'待生图':'待准备'
const qualities={ready:'内容已齐',placeholder:'占位',inferred:'配件推测',temporary:'文案待确认'}
function msg(s){$('#status').textContent=s}
async function send(r){let x=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...r,rev})}),d=await x.json();if(!x.ok)throw Error(d.error);return d}
async function refresh(){data=window.SNAPSHOT||await fetch('/api',{cache:'no-store'}).then(r=>r.json());S=data.project;rev=data.rev;current=S.blocks.some(b=>b.id===current)?current:S.blocks[0].id;render();msg((window.SNAPSHOT?'只读预览 · v':'已存入本地 · v')+rev)}
async function commit(op,r){let y=scrollY;await send({...r,op});modal.close();await refresh();scrollTo(0,y)}
function jump(n){current=n;history.replaceState(null,'','#'+n);if(!['compare','long'].includes(tab))tab='compare';render();scrollTo(0,0)}
function show(title,html){$('#title').textContent=title;$('#body').innerHTML=html;if(!modal.open)modal.showModal();modal.scrollTop=0}
function render(){
 B=S.blocks.find(b=>b.id===current)
 $('#brand').textContent=S.product.name;$('#stage').textContent='内部样稿 · '+state[S.gate];document.title=S.product.name+' · 选图工作台'
 let last=''
 $('nav').innerHTML=S.blocks.map(b=>{let h=last!==b.group?'<div>'+esc(b.group)+'</div>':'';last=b.group;return h+'<a href="#'+b.id+'" data-id="'+b.id+'" class="'+(b.id===current?'on':'')+'"><i>'+esc(b.id)+'</i><b>'+esc(b.name)+'</b><small>'+(S.approved[b.id]?'✓':b.pilot?'试样':b.routes.filter(k=>pass(S.tasks[k])).length+'/4')+'</small></a>'}).join('')
 $('#mobile').innerHTML=S.blocks.map(b=>'<option value="'+b.id+'" '+(b.id===current?'selected':'')+'>'+esc(b.id+' '+b.name)+'</option>').join('')
 let nav=$('nav a.on');if(nav.getBoundingClientRect().bottom>innerHeight||nav.getBoundingClientRect().top<62)$('aside').scrollTop=Math.max(0,nav.offsetTop-innerHeight*.36)
 const tabs={compare:'逐图对照',long:'两套长页',feedback:'修改清单 '+S.notes.length,style:'视觉方案',plan:'生产计划'}
 $('#tabs').innerHTML=Object.entries(tabs).map(([k,v])=>action('tab',v,k,tab===k?'active':'')).join('')
 $('#controls').innerHTML=S.gate==='pilot'?action('pilot','确认四个试样板块',{},'strong',!S.blocks.filter(b=>b.pilot).every(b=>S.rankings[b.id])):S.gate==='bulk'?action('confirm','确认全部选图',{},'strong',S.blocks.some(b=>!S.rankings[b.id])):S.gate==='style'?action('approve','批量确认交付',{},'strong',!S.review):'等待选定视觉方案'
 $('#view').innerHTML=(window.SNAPSHOT?notice('这是只读快照。双击同目录的“启动选图工作台.command”查看最新版本、标注或修改。'):'')+({compare,long:longview,feedback:feedbackList,style:styles,plan})[tab]()+'<div class="foot"></div>'
}
function controls(b){let n=b.id;if(!S.rankings[n])return ''
 if(S.gate==='bulk')return action('confirm',S.confirm[n]?'已确认选图':'确认本块选图',{block:n},'',S.confirm[n])
 if(S.gate==='style')return action('approve',S.approved[n]?'已确认交付':'确认本块交付',{block:n},'',!S.review||S.approved[n])
 return ''}
function compare(){
 let n=B.id,rank=S.rankings[n],pair=S.selections[n]
 let body=intro(n+'　'+B.name,B.goal)+row(pill(B.pilot?'试验板块':'批量板块',B.pilot?'ok':'')+'　4 套方向 · '+B.routes.reduce((n,k)=>n+S.tasks[k].parts.length,0)+' 张计划图',controls(B))
 if(B.note)body+=notice(B.note)
 if(B.pilot&&S.product.preflight?.[n])body+=notice(S.product.preflight[n],'warn')
 if(rank)body+=notice('推荐　'+rank.reason+'　/　'+rank.rhythm)
 if(S.active)body+=notice('需核对上次调用　'+S.active.key+' · '+S.active.part+'，核对前不自动重发。','warn')
 for(let k of B.routes){
  let t=S.tasks[k],r=t.ref,sel=pair?.[0]===k?'首选':'',two=pair?.[1]===k?'次选':''
  let buttons=[sel,two].filter(Boolean).join(' + ')
  if(pair&&['pilot','bulk'].includes(S.gate))buttons+=' '+action('pick','设为首选',{key:k,side:0},'',!!sel)+' '+action('pick','设为次选',{key:k,side:1},'',!!two)
  body+=item(row('<b>'+esc(k+'　'+(r.title||B.name))+'</b>　'+pill(status(t),pass(t)?'ok':t.done?'bad':''),buttons)+(t.skip?notice(t.skip,'warn'):'')+t.parts.map((p,j)=>{
   let a=pick(p),br=p.brief,info=r.index||'',q=a?.file
   let left=cell('参考 · '+(r.name||info),/^https?:/.test(r.source)?'<a href="'+esc(r.source)+'" target="_blank" rel="noreferrer">来源 ↗</a>':'',img(r.file,info)+'<p>'+esc(r.why)+'</p>')
   let output=q?img(q,a.status==='fail'?'最佳失败稿':'候选图')+'<p class="'+(a.status==='fail'?'flag':'')+'">'+esc(a.note)+'</p><footer>'+action('edit','标注与修改',{key:k,part:j+1,file:q})+'</footer>':'<div class="empty"><strong>'+esc(status(t))+'</strong><span>'+(br?'已登记参考与检查项':'未生成图像')+'</span></div>'
   let right=cell('候选 · '+p.label,pill(br?qualities[br.status]:'未绑定',br&&br.status!=='ready'?'bad':''),output)
   return '<div class="pair '+(B.kind==='bento'?'tall':B.kind==='benefits'?'short':'')+'">'+left+right+'</div>'+(br?'<details><summary>产品视角和真人参考</summary>'+br.views.map(f=>mini(f,'产品')).join('')+(br.people||[]).map(x=>mini(x.file,x.role)).join('')+(br.extras||[]).map(f=>mini(f,'辅助参考')).join('')+'<p>'+esc(br.locks)+'</p></details>':'')+versions(p)
  }).join(''))
 }
 return body
}
function versions(p){if(!p.history.length)return ''
 return '<details><summary>全部版本与验收记录 · '+p.history.length+'</summary>'+p.history.map((a,i)=>'<div class="history">'+pill('v'+(i+1)+' · '+qaNames[a.status],a.status==='pass'?'ok':'bad')+' '+esc(a.at)+'　'+esc(a.note)+'<div>'+a.inputs.map((x,j)=>mini(x,'输入 '+(j+1))).join('')+(a.file?mini(a.file,'结果'):'')+'</div></div>').join('')+'</details>'}
function longview(){
 let s=intro('两套长页','按实际选图实时排列。未生成、资料待补、失败与占位均单独标识。')
 for(let b of S.blocks){
  let v=data.preview[b.id],rank=S.rankings[b.id]
  let sides=['首选','次选'].map((label,i)=>{
   let k=S.selections[b.id]?.[i]
   return cell(label+(k?' · '+k:''),'',v?.[i]?.length?v[i].map(a=>{let z=S.tasks[a.key];return (a.fallback?pill('样式失败 · 回退原稿','bad'):'')+(!a.qualified?pill(pass(z)?'非定稿':'失败占位','bad'):'')+img(a.file)+(a.file?action('edit','标注此图',{key:a.key,part:a.part,file:a.file}):'')}).join(''):'<div class="empty">待选图</div>')}).join('')
  s+='<div id="long-'+b.id+'">'+row('<b>'+esc(b.id+' · '+b.name)+'</b>',action('go','调整选图',b.id)+' '+controls(b))+(rank?'<p class="dim">'+esc(rank.reason+' · '+rank.rhythm)+'</p>':'')+'<div class="pair long">'+sides+'</div></div>'
 }
 return s
}
function plan(){
 let list=Object.values(S.tasks).filter(t=>t.stage==='first')
 let h=intro('生产计划',S.blocks.length+' 个板块 · '+list.length+' 套独立候选 · '+list.reduce((n,t)=>n+t.parts.length,0)+' 张首轮图片')+notice(S.product.locks)
 h+=Object.entries(S.product.views).map(([k,f])=>mini(f,k)).join('')
 for(let b of S.blocks){h+='<div class="category">'+row('<b>'+esc(b.id+' · '+b.name)+'</b>',action('go','查看',b.id))+'<p>'+esc(b.goal)+'</p>'+b.routes.map(k=>mini(S.tasks[k].ref.file,k+' · '+status(S.tasks[k]))).join('')+'</div>'}
 return h
}
function styles(){
 let h=intro('视觉方案','三套风格分别使用相同的七张底图。真实摄影只允许修改叠加的功能信息。')
 if(!S.themes.length)return h+notice('完成首轮选图、整页复核与品牌约束后，在这里并排预览 3 × 7 张样稿。')
 h+=notice([S.brand.colors,S.brand.font,S.brand.direction,S.style].join(' · '))
 for(let kind in S.bases){let src=S.tasks[S.bases[kind][0]];h+='<h3>'+esc(S.blocks.find(x=>x.id===src.block).name)+'</h3><div class="trio">'+S.themes.map((theme,j)=>{let t=S.tasks['S'+(j+1)+'-'+kind],p=t.parts[0];return cell(theme,pill(status(t)),img(pick(p)?.file)+versions(p))}).join('')+'</div>'}
 for(let t of Object.values(S.tasks).filter(t=>t.stage==='style'))h+=item(row('<b>'+esc(t.key)+'</b>',pill(status(t)))+'<div class="pair">'+img(t.base,'原稿')+img(pick(t.parts[0])?.file,'调整稿')+'</div>'+versions(t.parts[0]))
 return h
}
function feedbackList(){
 let h=intro('修改清单','标记只保存到本项目。收到“开始重生”后，Codex 才会处理已勾选的记录。')
 for(let x of S.similar)h+=notice('同类问题待人工决定　'+x.reason+'　'+x.similar.join('、'),'warn')
 for(let z of S.notes.slice().reverse()){
  let t=S.tasks[z.started]
  h+=item(row('<b>#'+z.id+'　'+esc(z.key)+' / '+z.part+'</b>',pill(t?status(t):z.queue?'等待开始重生':'仅记录'))+'<p class="annotation">'+esc(z.note)+'</p>'+action('inspect','查看原始标注',z.id)+(t?'<div class="pair">'+img(t.base,'修改前')+img(pick(t.parts[0])?.file,'新版本')+'</div>'+notice(t.recommendation||pick(t.parts[0])?.note||'等待验收')+versions(t.parts[0])+(t.decision?pill(t.decision==='accepted'?'已采用':'保留旧版'):t.done?'<footer>'+action('decide','采用新版',{key:t.key,accept:true},'strong',!pass(t))+' '+action('decide','保留原版',{key:t.key,accept:false})+'</footer>':''):''))
 }
 return h
}
let edit=null,dirty=false
async function upload(file){
 if(!file)return null;if(file.size>22*1024*1024)throw Error('参考图超过 22 MB，请选择小图')
 let url=await new Promise((ok,bad)=>{let a=new FileReader();a.onload=()=>ok(a.result);a.onerror=bad;a.readAsDataURL(file)})
 return (await send({op:'upload',data:url.split(',')[1]})).file
}
function annotation(data,readOnly=false){
 edit=structuredClone({note:'',regions:[],refs:[],queue:true,...data});dirty=false
 show(edit.key+' / '+edit.part+'　局部标注', '<div class="annot"><div><div class="surface"><img id="target" src="'+src(edit.file)+'"><canvas></canvas></div></div><div class="editor"><p class="dim">橙色修改，绿色保护。重叠时始终保护。修改意见仅作用于本张。</p><label>整图意见<textarea id="general" '+(readOnly?'readonly':'')+'>'+esc(edit.note)+'</textarea></label><div id="attachments"></div>'+(readOnly?'':'<label>附加整图参考<input type="file" accept="image/*" id="attach" multiple></label><div class="row actions"><select id="mode"><option value="edit">修改</option><option value="protect">保护</option></select><select id="shape"><option value="rect">框选</option><option value="brush">画笔</option></select><button id="undo">撤回一笔</button></div><label>笔宽<input id="size" type="range" min="3" max="120" value="24"></label>')+'<div id="regions"></div>'+(readOnly?'':'<label><input id="queue" type="checkbox" checked> 加入重生清单</label> <button id="save" class="strong">保存本次标注</button>')+'</div></div>')
 const cv=$('canvas'),im=$('#target'),ctx=cv.getContext('2d')
 let stroke=null
 function draw(){
  ctx.clearRect(0,0,cv.width,cv.height)
  for(let r of edit.regions.concat(stroke?[stroke]:[]).sort((a,b)=>(a.mode==='protect')-(b.mode==='protect'))){
   const col=r.mode==='protect'?'#0cba79':'#fa641b'
   ctx.strokeStyle=col;ctx.fillStyle=col+'3d';ctx.lineWidth=3;ctx.lineCap=ctx.lineJoin='round'
   const pts=r.points.map(a=>[a[0]*cv.width,a[1]*cv.height])
   if(r.shape==='rect'){
    const [x,y]=pts[0],[u,v]=pts.at(-1)
    ctx.fillRect(x,y,u-x,v-y);ctx.strokeRect(x,y,u-x,v-y)
   }else{ctx.beginPath();ctx.moveTo(...pts[0]);ctx.lineWidth=r.size*cv.width;ctx.strokeStyle=col+'ab';if(pts.length===1)ctx.lineTo(pts[0][0]+.1,pts[0][1]);for(let a of pts)ctx.lineTo(...a);ctx.stroke()}
   ctx.font='bold 25px system-ui';ctx.fillStyle=col;ctx.fillText(String(edit.regions.indexOf(r)+1),pts[0][0]+6,pts[0][1]+28)
  }
 }
 function resize(){if(im.naturalWidth){cv.width=1200;cv.height=Math.max(1,Math.round(1200*im.naturalHeight/im.naturalWidth));draw()}}
 im.onload=resize;resize()
 const preview=files=>files.filter(Boolean).map(f=>'<img class="notephoto" src="'+src(f)+'">').join('')
 function form(){
  $('#attachments').innerHTML=preview(edit.refs)
  $('#regions').innerHTML=edit.regions.map((r,i)=>'<fieldset class="'+r.mode+'"><legend>'+(i+1)+' · '+(r.mode==='edit'?'修改':'保护')+'</legend><textarea placeholder="该区域的意见" '+(readOnly?'readonly':'')+'>'+esc(r.note)+'</textarea>'+preview([r.ref])+(readOnly?'':'<input type="file" accept="image/*"><button type="button">移除此区域</button>')+'</fieldset>').join('')
  if(!readOnly)all('fieldset').forEach((el,i)=>{
   el.querySelector('textarea').oninput=e=>{edit.regions[i].note=e.target.value;dirty=true}
   el.querySelector('input').onchange=async e=>{try{let r=edit.regions[i];r.ref=await upload(e.target.files[0]);dirty=true;form()}catch(err){alert(err.message)}}
   el.querySelector('button').onclick=()=>{edit.regions.splice(i,1);dirty=true;draw();form()}
  })
 }
 form();if(readOnly){cv.style.touchAction='auto';return}
 const pt=e=>{let b=cv.getBoundingClientRect();return [(e.clientX-b.x)/b.width,(e.clientY-b.y)/b.height].map(x=>Math.min(1,Math.max(0,x)))}
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);stroke={mode:$('#mode').value,shape:$('#shape').value,points:[pt(e)],size:Number($('#size').value)/1000,note:''}}
 cv.onpointermove=e=>{if(!stroke)return;stroke.shape==='rect'?stroke.points[1]=pt(e):stroke.points.push(pt(e));draw()}
 cv.onpointerup=e=>{if(stroke){cv.onpointermove(e);edit.regions.push(stroke);stroke=null;dirty=true;draw();form()}}
 cv.onpointercancel=()=>{stroke=null;draw()}
 $('#undo').onclick=()=>{edit.regions.pop();dirty=true;form();draw()}
 $('#general').oninput=e=>{edit.note=e.target.value;dirty=true}
 $('#attach').onchange=async e=>{try{for(let f of e.target.files){edit.refs.push(await upload(f));dirty=true}form()}catch(err){alert(err.message)}}
 $('#save').onclick=async e=>{try{edit.queue=$('#queue').checked;e.target.disabled=true;await commit('feedback',edit);dirty=false}catch(err){e.target.disabled=false;alert(err.message)}}
}
function closeModal(){if(!dirty||confirm('放弃尚未保存的标注？')){dirty=false;modal.close()}}
modal.oncancel=e=>{e.preventDefault();closeModal()};$('#close').onclick=closeModal
$('#reload').onclick=()=>window.SNAPSHOT?location.reload():refresh().catch(err=>alert(err.message))
$('#mobile').onchange=e=>jump(e.target.value)
$('nav').onclick=e=>{const el=e.target.closest('a');if(!el)return;e.preventDefault();if(tab==='long'){current=el.dataset.id;render();$('#long-'+current).scrollIntoView();scrollBy(0,-140)}else jump(el.dataset.id)}
$('#brand').onclick=e=>{e.preventDefault();tab='compare';jump(S.blocks[0].id)}
$('#history').onclick=()=>show('历史版本','<p>恢复会生成一个新版本，历史和文件保留。</p>'+data.history.map(([v,at,label])=>'<div class="history">'+row('<b>v'+v+'</b>　'+esc(label)+'　'+esc(at),action('restore','恢复',{version:v},'',v===rev))+'</div>').join(''))
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');if(!el)return
 let op=el.dataset.action,r=dec(el.dataset.r)
 if(window.SNAPSHOT&&!['tab','go','view','inspect'].includes(op))return alert('请双击启动选图工作台.command 打开可编辑版本。')
 try{
 if(op==='tab'){tab=r;render();scrollTo(0,0);return}
 if(op==='go'){tab='compare';jump(r);return}
 if(op==='view'){show('图片原件 · 点击切换大小','<img class="original" src="'+src(r)+'">');$('.original').onclick=()=>$('.original').classList.toggle('zoom');return}
 if(op==='edit')return annotation(r)
 if(op==='inspect')return annotation(S.notes.find(z=>z.id===r),true)
 if(op==='pick'){let pair=S.selections[current].slice();if(pair[1-r.side]===r.key)pair.reverse();else pair[r.side]=r.key;return await commit('select',{block:current,pair})}
 if(['pilot','approve','confirm','decide','restore'].includes(op)){
 if(!confirm('确认执行「'+el.textContent+'」？记录将保存在当前项目。'))return
 await commit(op,r)
 }
 }catch(err){alert(err.message)}
})
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
refresh().catch(err=>msg(err.message))
