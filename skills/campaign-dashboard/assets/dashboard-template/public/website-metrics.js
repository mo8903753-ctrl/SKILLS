// Pure browser/server-safe calculation; no identifiers or emails reach this module.
export function websiteMetrics(data,rows,start,end){
 const emailRows=rows.filter(r=>r.objective==='email'&&r.stage==='pre');
 const dates=emailRows.map(r=>r.date).sort();start=start||dates[0];end=end||dates.at(-1);
 const projectStart=(data.rows||[]).filter(r=>r.stage==='pre'&&r.objective==='email').map(r=>r.date).sort()[0];if(projectStart&&start<projectStart)start=projectStart;
 const w=data.wix;const spend=emailRows.some(r=>!Number.isFinite(r.spend))?null:emailRows.reduce((n,r)=>n+r.spend,0);const metaLeads=emailRows.some(r=>!Number.isFinite(r.results))?null:emailRows.reduce((n,r)=>n+r.results,0);const empty={websiteLeads:null,cpl:spend!==null&&metaLeads>0?spend/metaLeads:null,cplSource:'meta'};
 if(!start||!end||!emailRows.length||!w||w.contactsMetric!=='unique_primary_email_first_created_v1'||!Array.isArray(w.contactsDaily)||data.syncStatus?.wix?.ok===false)return empty;
 const checkedDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(w.checkedAt));
 if(end>checkedDay)return empty;
 const seen=new Set();let leads=0;
 for(const d of w.contactsDaily){if(seen.has(d.date)||!Number.isSafeInteger(d.contacts)||d.contacts<0)return empty;seen.add(d.date);if(d.date>=start&&d.date<=end)leads+=d.contacts}

 return{websiteLeads:leads,cpl:spend!==null&&leads>0?spend/leads:null,cplSource:'wix'};
}
