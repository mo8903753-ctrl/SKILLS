// Server-only Wix app authentication. Never persist access tokens or contact/order records.
const API='https://www.wixapis.com';
export function cents(value){
 if(typeof value!=='string'||!/^\d+(?:\.\d{1,2})?$/.test(value))throw Error('Invalid Wix USD amount');
 const [whole,fraction='']=value.split('.');const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(n))throw Error('Wix amount exceeds safe range');return n;
}
export function paidSummary(orders){
 let paidOrders=0,total=0;
 for(const order of orders){
  // Matches the Wix dashboard's fully paid orders; refunds and incomplete payments are excluded.
  if(order.paymentStatus!=='PAID'||order.status==='CANCELED')continue;
  if(order.currency!=='USD')throw Error('Wix currency must be USD');
  const amount=cents(order.priceSummary?.total?.amount);
  paidOrders++;total+=amount;if(!Number.isSafeInteger(total))throw Error('Wix total exceeds safe range');
 }
 return{paidOrders,paidAmount:total/100};
}
async function request(path,body,token,fetcher){
 const response=await fetcher(API+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:token}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
 // Upstream error bodies can contain personal data; never forward or log them.
 if(!response.ok)throw Error('Wix request failed '+response.status);
 const result=await response.json();if(result.error||result.errorCode)throw Error('Wix request rejected');return result;
}
export async function collectWix({fetcher=fetch,env=process.env,now=()=>new Date()}={}){
 const {WIX_APP_ID:appId,WIX_APP_SECRET:secret,WIX_INSTANCE_ID:instanceId,WIX_SITE_ID:siteId}=env;
 if(![appId,secret,instanceId,siteId].every(value=>typeof value==='string'&&value.trim()))throw Error('Wix configuration missing');
 const auth=await request('/oauth2/token',{grant_type:'client_credentials',client_id:appId,client_secret:secret,instance_id:instanceId},null,fetcher);
 if(typeof auth.access_token!=='string'||!auth.access_token)throw Error('Wix authentication failed');
 const token=auth.access_token;
 const contacts=await request('/contacts/v5/contacts/count',{},token,fetcher);
 if(!Number.isSafeInteger(contacts.count)||contacts.count<0)throw Error('Invalid Wix contact count');
 const unique=await queryContactSummary(token,fetcher);
 const orders=[],ids=new Set(),cursors=new Set();let cursor;
 for(let page=0;page<200;page++){
  const result=await request('/ecom/v1/orders/search',{search:{cursorPaging:{limit:100,...(cursor?{cursor}:{})}}},token,fetcher);
  if(!Array.isArray(result.orders)||typeof result.metadata?.hasNext!=='boolean')throw Error('Invalid Wix order page');
  for(const order of result.orders){if(typeof order.id!=='string'||ids.has(order.id))throw Error('Duplicate or invalid Wix order');ids.add(order.id);orders.push(order)}
  if(!result.metadata.hasNext)return{siteId,currency:'USD',source:'wix_api',checkedAt:now().toISOString(),contactsTotal:contacts.count,...unique,...paidSummary(orders)};
  cursor=result.metadata.cursors?.next;if(!cursor||cursors.has(cursor))throw Error('Incomplete Wix pagination');cursors.add(cursor);
 }
 throw Error('Wix pagination limit exceeded');
}

// Deduplicate by normalized primary email across the entire site, before date filtering.
export function contactSummary(contacts){
 const firstSeen=new Map();let withoutEmail=0;
 for(const c of contacts){const email=c.email?.email?.trim().toLowerCase();if(!email){withoutEmail++;continue}
  const time=Date.parse(c.createdDate);if(!Number.isFinite(time))throw Error('Invalid Wix contact creation date');
  if(!firstSeen.has(email)||time<firstSeen.get(email))firstSeen.set(email,time);
 }
 const daily=new Map();const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
 for(const time of firstSeen.values()){const day=date.format(new Date(time));daily.set(day,(daily.get(day)||0)+1)}
 return{uniqueContactsTotal:firstSeen.size,contactsWithoutEmail:withoutEmail,contactsMetric:'unique_primary_email_first_created_v1',contactsDaily:[...daily].sort(([a],[b])=>a.localeCompare(b)).map(([date,contacts])=>({date,contacts}))};
}
async function queryContactSummary(token,fetcher){
 const contacts=[],ids=new Set(),cursors=new Set();let cursor;
 for(let page=0;page<500;page++){
  const r=await request('/contacts/v5/contacts/query',{query:{...(!cursor?{sort:[{fieldName:'createdDate',order:'ASC'}]}:{}),cursorPaging:{limit:100,...(cursor?{cursor}:{})}}},token,fetcher);
  if(!Array.isArray(r.contacts)||typeof r.pagingMetadata?.hasNext!=='boolean')throw Error('Invalid Wix contact page');
  for(const c of r.contacts){if(typeof c.id!=='string'||ids.has(c.id))throw Error('Duplicate Wix contact page');ids.add(c.id);contacts.push({createdDate:c.createdDate,email:c.email})}
  if(!r.pagingMetadata.hasNext)return contactSummary(contacts);
  cursor=r.pagingMetadata.cursors?.next;if(!cursor||cursors.has(cursor))throw Error('Incomplete Wix contact pagination');cursors.add(cursor);
 }
 throw Error('Wix contact pagination limit exceeded');
}
