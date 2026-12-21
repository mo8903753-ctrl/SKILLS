import{createHmac,randomBytes,timingSafeEqual}from'node:crypto';
const COOKIE='campaign_access';const TTL=7*86400;
const signature=value=>createHmac('sha256',process.env.SESSION_SECRET+'|'+process.env.DASHBOARD_PASSWORD).update(value).digest('base64url');
const equal=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
export function passwordMatches(value){return !!process.env.DASHBOARD_PASSWORD&&typeof value==='string'&&equal(value,process.env.DASHBOARD_PASSWORD)}
export function sessionCookie(){if(!process.env.SESSION_SECRET||!process.env.DASHBOARD_PASSWORD)throw Error('Access configuration missing');const payload=`${Math.floor(Date.now()/1000)+TTL}.${randomBytes(16).toString('hex')}`;return`${COOKIE}=${payload}.${signature(payload)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${TTL}`}
export function authorized(req){if(!process.env.SESSION_SECRET||!process.env.DASHBOARD_PASSWORD)return false;const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);if(!token)return false;const parts=token.split('.');if(parts.length!==3||!/^\d+$/.test(parts[0])||!/^[a-f0-9]{32}$/.test(parts[1]))return false;const expiry=Number(parts[0]),now=Math.floor(Date.now()/1000);return expiry>now&&expiry<=now+TTL&&equal(parts[2],signature(parts.slice(0,2).join('.')))}
export function requireAccess(req,res){if(authorized(req))return true;res.status(401).json({error:'请输入访问密码'});return false}
