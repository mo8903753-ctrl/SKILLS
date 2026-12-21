import{read,save}from'./store.js';
import{collectMeta}from'./meta.js';
import{collectWix}from'./wix.js';
export async function refreshSources(old,{meta=collectMeta,wix=collectWix,now=()=>new Date()}={}){
 const at=now().toISOString();const [m,w]=await Promise.allSettled([meta(old),wix()]);
 if(m.status==='rejected'&&w.status==='rejected')throw Error('Sources unavailable');
 if(m.status==='rejected'&&!old)throw Error('Advertising data unavailable');
 const data=m.status==='fulfilled'?m.value:{...old};
 data.wix=w.status==='fulfilled'?w.value:old?.wix||null;
 data.syncStatus={meta:{ok:m.status==='fulfilled',attemptedAt:at,checkedAt:m.status==='fulfilled'?data.updatedAt:old?.updatedAt||null},wix:{ok:w.status==='fulfilled',attemptedAt:at,checkedAt:data.wix?.checkedAt||null}};
 return data;
}
export async function sync(){const old=await read();const data=await refreshSources(old);await save(data);return data}
