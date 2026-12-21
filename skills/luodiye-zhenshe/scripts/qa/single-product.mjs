// Evaluate this function in an authorized page at each viewport. No clicks or requests.
export async function inspectProductPage() {
  const errors=[]
  const check=(ok,label)=>{if(!ok) errors.push(label)}
  const find=selector=>document.querySelector(selector)
  const root=document.documentElement
  const bar=find('[data-site-bar]')
  const buy=name=>find('[data-buy="'+name+'"]')
  const visible=node=>{
    if(!node) return false
    const r=node.getBoundingClientRect()
    return r.width>0 && r.height>0 && r.top>=-1 && r.bottom<=innerHeight+1 &&
      r.left>=-1 && r.right<=innerWidth+1 &&
      (!node.checkVisibility || node.checkVisibility({opacityProperty:true,visibilityProperty:true})) &&
      node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  }
  const at=async y=>{
    scrollTo({top:y,behavior:'instant'})
    for(let j=0;j<3;j++) await new Promise(resolve=>requestAnimationFrame(resolve))
  }
  const origin=scrollY
  const demo=root.hasAttribute('data-site-demo')
  try {
    await at(0)
    check(document.querySelectorAll('h1').length===1 && visible(find('h1')),'headline')
    check(visible(buy('hero')),'hero')
    check(bar && ['fixed','sticky'].includes(getComputedStyle(bar).position) &&
      bar.contains(buy('bar')),'navigation')
    for(const key of ['bar','hero','middle','end']){
      const link=buy(key)
      const href=link?.getAttribute('href')?.trim()
      check(link?.textContent.trim() && !link.matches(':disabled,[aria-disabled=true]') &&
        (link.matches('button') || (href && /^https?:$/.test(link.protocol) &&
          (href.startsWith('#') ? document.getElementById(href.slice(1)) : link.href!==location.href))),key+' action')
      if(key==='middle'||key==='end'){
        await at(link ? link.getBoundingClientRect().top+scrollY-innerHeight/2 : 0)
        check(visible(link),key+' visible')
      }
    }
    const depth=root.scrollHeight-innerHeight
    check(depth>0,'scroll range')
    for(const fraction of [0,.5,1,0]){
      await at(depth*fraction)
      check(bar && Math.abs(bar.getBoundingClientRect().top)<2 && visible(buy('bar')),'sticky '+fraction)
      check(root.scrollWidth<=innerWidth+1,'overflow '+fraction)
      check(!find('input[type=email],.wix-form-placeholder,[data-newsletter]') &&
        ![...document.querySelectorAll('a,button')].some(n=>/newsletter|notify me|subscribe|留邮|邮件订阅|入荷通知|メール登録/i.test(n.textContent)),'signup '+fraction)
    }
  } finally {await at(origin)}
  return {width:innerWidth,height:innerHeight,demo,errors}
}
