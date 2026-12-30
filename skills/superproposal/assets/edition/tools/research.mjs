import {mkdir,writeFile} from 'node:fs/promises';

const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=x=>x==null?'—':Number(x).toLocaleString('en-US',{maximumFractionDigits:2});
const usd=x=>x==null?'—':'$'+fmt(x);
const pct=x=>x==null?'—':fmt(x*100)+'%';
function link(url,title){
  try {
    const u=new URL(url);
    if(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password)
      return '<a target="_blank" rel="noopener noreferrer" href="'+esc(u.href)+'">'+esc(title)+' ↗</a>';
  } catch {}
  return esc(title);
}
const table=(title,heads,rows)=>`<h3>${esc(title)}</h3><div class="grid" tabindex="0"><table aria-label="${esc(title)}"><thead><tr>${heads.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map((x,i)=>i?'<td>'+esc(x)+'</td>':'<th scope="row">'+esc(x)+'</th>').join('')+'</tr>').join('')}</tbody></table></div>`;
const section=(title,content)=>`<section><h2>${esc(title)}</h2>${content}</section>`;
const row=(title,body)=>`<div class="row"><h3>${title}</h3><div>${body}</div></div>`;
const distribution=(title,rows,total)=>table(title,['项目','营销金额','占比'],rows.map(r=>[r.name,usd(r.amount),pct(r.amount/total)]));
const splitText=rows=>rows.map(r=>esc(r.name)+' '+usd(r.amount)).join('　');
function scenario(s){
  const intro=`<div class="band"><strong>${usd(s.target)}</strong><span>销售目标 · ${fmt(s.orders)} 单 · 客单价 ${usd(s.aov)}</span><strong>${usd(s.marketing)}</strong><span>营销预算 · 占目标 ${pct(s.rate)}</span></div>`;
  let html=intro+section('营销预算',distribution('预算分配',s.budget,s.marketing))
    +section('订单来源',table('各渠道目标',['渠道','目标订单','订单占比'],s.sources.map(r=>[r.name,fmt(r.orders),pct(r.share??r.orders/s.orders)]))
    +'<p>总订单按销售目标除以客单价向上取整。各渠道按整数单分配，占比显示值可能有尾差。</p>');
  if(s.months?.length) html+=section('月度节奏',table('销售与营销计划',['月份','销售目标','营销预算','目标订单'],s.months.map(r=>['第 '+r.month+' 月',usd(r.target),usd(r.marketing),fmt(r.orders)])));
  if(s.subscription) html+=section('订阅与长期价值',table('按订单批次汇总',['观察期','累计订阅收入','每单累计收入'],s.subscription.map(r=>['M'+r.month,usd(r.amount),usd(r.ltv)]))+'<p>首六个月实际确认的订阅收入计入销售额。之后续费单独展示，不重复计入当期目标。</p>');
  if(s.funnel?.length){
    const ads=s.funnel.filter(r=>r.cpc!=null),other=s.funnel.filter(r=>r.unit);
    html+=section('渠道转化测算','<p>按各渠道目标订单与营销预算，反推达标所需的购买率和交付量。</p>'
      +table('单笔订单投放目标',['渠道','目标订单','每单营销预算'],s.funnel.map(r=>[r.name,fmt(r.orders),usd(r.target_cpa)]))
      +(ads.length?table('广告漏斗',['渠道','CPM','CTR','CPC','到站率','达标购买率','点击','到站','达标所需 ROAS'],ads.map(r=>[r.name,usd(r.cpm),pct(r.ctr),usd(r.cpc),pct(r.lpv),pct(r.required_cvr),fmt(r.clicks),fmt(r.visits),r.required_roas==null?'—':fmt(r.required_roas)+'×'])):'')
      +(other.length?table('渠道交付量',['渠道','计量方式','达标所需数量'],other.map(r=>[r.name,r.unit,fmt(r.required_units)])):'')
      +'<p>广告点击按投入除以 CPC 估算，再结合到站率与购买率推算订单。非广告渠道按合作规模与每单位预估订单推算。未有实测依据的参数均为规划假设。</p>');
  }
  if(s.prelaunch&&s.launch){
    const p=s.prelaunch,l=s.launch;
    const phases=[['预热',p],['上线',l]];
    if(s.pretest)phases.unshift(['前测',s.pretest]);
    const total=r=>r.daily.reduce((a,v)=>a+Math.round(v*100),0)/100;
    html+=section('分阶段投放',table('投放节奏',['阶段','天数','广告金额','日均投放'],phases.map(([name,r])=>[name,fmt(r.days),usd(total(r)),usd(total(r)/r.days)]))
      +phases.map(([name,r])=>row(name,r.platforms?splitText(r.platforms):'Landing Page '+usd(r.landing_page))).join('')
      +(p.destinations?row('预热流向',splitText(p.destinations)):''))
      +section('转化测算','<p>按规划假设独立估算各阶段转化。下列结果用于检查目标所需条件，不能与订单来源重复相加。</p>'
      +row('预热转化',`预热 Lead 数 ${fmt(p.leads)}，综合 CPL ${usd(p.cpl)}，按 ${pct(p.conversion)} 转化率预估 ${fmt(p.orders)} 单。`)
      +row('上线投放',`按预估 ROAS ${fmt(l.roas)}×，预计带来 ${fmt(l.orders)} 单。`)
      +(s.deposits?.length?table('订金方案二选一',['订金','付款率','付款人数','上线购买率','预估购买人数'],s.deposits.map(r=>[usd(r.price),pct(r.pay_rate),fmt(r.payers),pct(r.purchase_rate),fmt(r.orders)])):''));
  }
  return html;
}
const css=`
@font-face{font-family:Grotesk;src:url(../assets/type/grotesk.woff2);font-weight:100 900;font-display:swap}
@font-face{font-family:Book;src:url(../assets/type/sans.woff2);font-weight:100 900;font-display:swap}
@font-face{font-family:Hans;src:url(../assets/type/sc.woff2);font-weight:100 900;font-display:swap}
*{box-sizing:border-box;margin:0}body{background:#f5f6f8;color:#101114;font:450 clamp(16px,1.2vw,20px)/1.7 Book,Hans,"PingFang SC",sans-serif;overflow-wrap:anywhere}
nav,header{background:#101114;color:white}nav,footer{display:flex;justify-content:space-between;gap:1em;align-items:center;padding:16px 5vw;font-size:15px}nav{position:sticky;top:0;z-index:2;border-bottom:1px solid #fff3}a{color:inherit;text-underline-offset:.25em}nav a{text-decoration:none}
header,section,.band{padding:clamp(40px,5vw,90px) 5vw}header p{color:#cdd7eb}h1,h2,h3,strong{font:550 clamp(42px,6.8vw,118px)/1.14 Grotesk,Hans,"PingFang SC",sans-serif;letter-spacing:-.05em}h1{margin:.32em 0}h2{font-size:clamp(31px,4vw,72px);margin-bottom:.7em}h3{font-size:clamp(21px,2vw,38px);letter-spacing:-.02em}section>h3{margin:1.5em 0 .7em}
section:nth-of-type(even){background:#e6edf6}.band{background:#0d3acd;color:white;display:grid;grid-template-columns:1fr 1fr;gap:.45em 2vw}.band strong{font-size:clamp(32px,5.3vw,92px);grid-row:1}.row{display:grid;grid-template-columns:31% 1fr;gap:5vw;border-top:1px solid #10111444;padding:1.5em 0}.row a,.price{color:#0d3acd}.row p{white-space:pre-line}.price{font:550 1.55em Grotesk,Hans,sans-serif}
.grid{overflow:auto;margin-bottom:1.4em}table{width:100%;border-collapse:collapse;white-space:nowrap;font-variant-numeric:tabular-nums}th,td{padding:.8em;text-align:right;border-bottom:1px solid #10111433;font-weight:500}th:first-child{text-align:left;padding-left:0}thead{color:#0d3acd}
.controls{display:flex;flex-wrap:wrap;gap:.55em;margin-top:1.2em}button{font:inherit;padding:.35em 1.1em;border:1px solid #fff8;background:none;color:white;cursor:pointer;border-radius:2em}button[aria-pressed=true]{background:white;color:#101114}button:focus-visible,a:focus-visible{outline:3px solid #f36933;outline-offset:3px}
@media(max-width:720px){.row,.band{grid-template-columns:1fr;gap:10px}.band strong{grid-row:auto}.band span+strong{margin-top:.65em}nav,table{font-size:14px}h1{font-size:10vw}button{font-size:15px}footer{flex-wrap:wrap}}
@media print{nav,.controls,footer{display:none}*{background:white!important;color:black!important}section,header,.band{padding:16px 0}.grid{overflow:visible}table{font-size:10px;white-space:normal}tr,.row{break-inside:avoid}}
`;
function switcher(){
  const buttons=Array.from(document.querySelectorAll('button[data-key]'));
  const panels=Array.from(document.querySelectorAll('article[data-goal]'));
  const query=new URLSearchParams(location.search);
  function select(key,value){
    if(key)query.set(key,value);
    if(panels.length){
      const list=panels.filter(p=>p.dataset.days===query.get('days'));
      const available=list.length?list:panels.filter(p=>p.dataset.days===panels[0].dataset.days);
      const current=available.find(p=>p.dataset.goal===query.get('goal'))||available[0];
      for(const p of panels)p.hidden=p!==current;
      for(const k of ['days','goal'])current.dataset[k]?query.set(k,current.dataset[k]):query.delete(k);
      for(const b of buttons){
        b.setAttribute('aria-pressed',String(query.get(b.dataset.key)===b.value));
        b.hidden=b.dataset.key==='goal'&&!available.some(p=>p.dataset.goal===b.value);
      }
    }
    const args=new URLSearchParams();
    for(const k of ['goal','days'])if(query.has(k))args.set(k,query.get(k));
    const suffix=args.toString()?'?'+args:'';
    for(const a of document.querySelectorAll('[data-path]'))a.href=a.dataset.path+suffix;
    if(key)history.replaceState(null,'',location.pathname+suffix+location.hash);
  }
  buttons.forEach(b=>b.addEventListener('click',()=>select(b.dataset.key,b.value)));
  select();
}
const navLink=(path,title)=>`<a data-path="${path}" href="${path}">${title}</a>`;
function page(d,title,body,controls,other){
  const back=navLink('../index.html','← 返回方案');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><title>${esc(d.product)} · ${title}</title><style>${css}</style></head><body><nav>${back}${other}</nav><header><p>${esc(d.product)} · ${esc(d.heading)}</p><h1>${title}</h1><p>${esc(d.market)}</p>${controls}</header><main>${body}</main><footer>${back}${other}</footer><script>(${switcher.toString()})();</script></body></html>`;
}
export async function research(data){
  const {variants,competitors=[],sources=[],research:notes=[]}=data;
  if(!variants?.length||variants.some(v=>!v.scenarios?.length))throw Error('请提供测算目标');
  const goals=[...new Set(variants.flatMap(v=>v.scenarios.map(s=>s.target)))];
  const group=(key,label,pairs)=>pairs.length<2?'':`<div class="controls" role="group" aria-label="${label}">${pairs.map(([value,text])=>`<button data-key="${key}" value="${esc(value)}">${esc(text)}</button>`).join('')}</div>`;
  const controls=group('goal','销售目标',goals.map(x=>[x,usd(x)]))+group('days','方案选项',variants.map(v=>[v.value,v.label]));
  const panels=variants.map((v,i)=>v.scenarios.map((s,j)=>`<article data-days="${esc(v.value)}" data-goal="${esc(s.target)}"${i||j?' hidden':''}>${scenario(s)}</article>`).join('')).join('');
  const market=(notes.length?section('市场观察',notes.map(r=>row(esc(r.title),'<p>'+esc(r.body)+'</p>')).join('')):'')
    +(competitors.length?section('竞品与价格',competitors.map(r=>row(link(r.url,r.name),'<div class="price">'+esc(typeof r.price==='number'?usd(r.price):r.price)+'</div><p>'+esc(r.terms)+'</p>')).join('')):'')
    +(sources.length?section('资料来源',sources.map(r=>row(link(r.url,r.title),'<small>'+esc(r.date)+'</small><p>'+esc(r.note)+'</p>')).join('')):'');
  await mkdir('research',{recursive:true});
  await Promise.all([
    writeFile('research/economics.html',page(data,'销售与营销测算',panels,controls,navLink('market.html','市场研究 ↗'))),
    writeFile('research/market.html',page(data,'市场研究',market,'',navLink('economics.html','销售与营销测算 ↗')))
  ]);
}
