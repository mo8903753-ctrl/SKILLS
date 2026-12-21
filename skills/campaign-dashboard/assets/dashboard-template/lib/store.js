import {get,put} from '@vercel/blob';
export const KEY='campaign/dashboard.json';
export async function read(){const result=await get(KEY,{access:'private',useCache:false});return result?.stream?JSON.parse(await new Response(result.stream).text()):null}
export async function save(data){return put(KEY,JSON.stringify(data),{access:'private',addRandomSuffix:false,allowOverwrite:true,contentType:'application/json',cacheControlMaxAge:0})}
