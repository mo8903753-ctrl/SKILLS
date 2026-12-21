import test from'node:test';import assert from'node:assert/strict';
import{collectWix,paidSummary,cents}from'../lib/wix.js';import{refreshSources}from'../lib/sync.js';
const env={WIX_APP_ID:'app',WIX_APP_SECRET:'test-secret',WIX_INSTANCE_ID:'instance',WIX_SITE_ID:'site'};
const order=(id,paymentStatus='PAID',amount='0.10')=>({id,paymentStatus,status:'APPROVED',currency:'USD',priceSummary:{total:{amount}}});
test('fully paid USD orders exclude refunds, pending payments and canceled orders; exact cents',()=>{
 assert.deepEqual(paidSummary([order('a'),order('b','PAID','0.20'),order('c','FULLY_REFUNDED'),order('d','PARTIALLY_REFUNDED'),order('e','PENDING'),{...order('f'),status:'CANCELED'}]),{paidOrders:2,paidAmount:.3});
 assert.throws(()=>cents(undefined));assert.throws(()=>paidSummary([{...order('x'),currency:'EUR'}]));
});
test('OAuth, count-only contacts and complete cursor pagination produce no personal records',async()=>{
 let calls=[];const responses=[{access_token:'test-access'},{count:1816},{contacts:[{id:'c',email:{email:'a@example.test'},createdDate:'2026-10-16T01:00:00Z'}],pagingMetadata:{hasNext:false,cursors:{}}},{orders:[order('a')],metadata:{hasNext:true,cursors:{next:'next-page'}}},{orders:[order('b','PAID','.20'.replace(/^\./,'0.'))],metadata:{hasNext:false,cursors:{}}}];
 const d=await collectWix({env,fetcher:async(url,opts)=>{calls.push({url,body:JSON.parse(opts.body),auth:opts.headers.Authorization});return{ok:true,json:async()=>responses.shift()}},now:()=>new Date('2026-10-16T10:00:00Z')});
 assert.equal(calls[0].body.grant_type,'client_credentials');assert.equal(calls[1].auth,'test-access');assert.equal(calls[4].body.search.cursorPaging.cursor,'next-page');assert.equal(d.contactsTotal,1816);assert.equal(d.paidAmount,.3);assert.equal(d.source,'wix_api');assert.equal(d.orders,undefined);assert(!JSON.stringify(d).includes('test-secret'));
});
test('missing cursor or failed request must never publish incomplete totals',async()=>{
 let n=0;await assert.rejects(collectWix({env,fetcher:async()=>({ok:true,json:async()=>++n===1?{access_token:'x'}:n===2?{count:2}:{contacts:[],pagingMetadata:{hasNext:true,cursors:{}}}})}),/pagination/);
 await assert.rejects(collectWix({env,fetcher:async()=>({ok:false,status:403,json:async()=>({private:'not forwarded'})})}),/403/);
});
test('independent failures preserve the failed source timestamp and successful source refreshes',async()=>{
 const old={updatedAt:'2026-10-14T00:00:00Z',wix:{checkedAt:'2026-10-14T00:00:00Z',contactsTotal:1}};
 const broken=async()=>{throw Error('upstream secret must not be serialized')};
 const a=await refreshSources(old,{meta:async()=>({...old,updatedAt:'2026-10-16T00:00:00Z'}),wix:broken});assert.equal(a.wix.checkedAt,old.wix.checkedAt);assert.equal(a.syncStatus.wix.ok,false);assert(!JSON.stringify(a).includes('upstream'));
 const b=await refreshSources(old,{meta:broken,wix:async()=>({checkedAt:'2026-10-16T00:00:00Z',contactsTotal:2})});assert.equal(b.updatedAt,old.updatedAt);assert.equal(b.wix.contactsTotal,2);assert.equal(b.syncStatus.meta.ok,false);
 await assert.rejects(refreshSources(old,{meta:broken,wix:broken}));
});
