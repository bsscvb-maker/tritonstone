import {facts,passages,queryPlan,searchDocument} from './intel-research.mjs?v=20261217-intel1';
const DAY=86400000;
const labels=new Set(['Expiration / end date','Renewal date','Cancellation notice deadline']);
const weight=f=>f.kind==='Contracts & agreements'||f.kind==='Amendments & renewals'?3:f.kind==='SLAs & service schedules'||f.kind==='Statements of work'?2:f.kind==='Quotes & proposals'?0:1;
const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
export function parseCandidateDate(s){
 let y,m,d;const str=String(s).trim();
 let a=str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
 if(a){[,y,m,d]=a.map(Number)}
 else if((a=str.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))){[,m,d,y]=a.map(Number)}
 else if((a=str.match(/^([A-Za-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?[,]?\s+(\d{4})$/i))){m=months.indexOf(a[1].slice(0,3).toLowerCase())+1;d=Number(a[2]);y=Number(a[3])}
 else return null;
 if(y<1900||y>2200||m<1||m>12||d<1||d>31)return null;
 const t=Date.UTC(y,m-1,d),date=new Date(t);
 if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)return null;
 return {t,iso:date.toISOString().slice(0,10),date:new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(date)};
}
export function deadlineCandidates(files,today=new Date()){
 const now=Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()),out=[];
 for(const f of files){
  for(const fact of facts(f)){
   if(!labels.has(fact.label))continue;
   for(const item of fact.items){
    const date=parseCandidateDate(item.value);if(!date)continue;
    out.push({...date,days:Math.round((date.t-now)/DAY),f,label:fact.label,hit:item.passage})
   }
  }
 }
 return out.sort((a,b)=>a.t-b.t||weight(b.f)-weight(a.f)||a.f.name.localeCompare(b.f.name));
}
function findDate(group,label){
 return group.flatMap(f=>(facts(f).find(x=>x.label===label)?.items||[]).map(x=>({f,hit:x.passage,value:x.value}))).sort((a,b)=>weight(b.f)-weight(a.f));
}
function findTerms(group,query,requirement){
 const plan=queryPlan(query,group);
 return group.flatMap(f=>{
  const result=searchDocument(f,plan);
  return (result?.hits||[]).filter(h=>!h.heading&&(!requirement||requirement.test(h.text))).map(hit=>({f,hit,score:hit.score+weight(f)*6}))
 }).sort((a,b)=>b.score-a.score)
}
export function summaryEvidence(group){
 const notices=findDate(group,'Cancellation notice deadline');
 const noticeTerms=findTerms(group,'termination notice',/\b(?:days?|months?|notice|automatic(?:ally)?)\b/i);
 const owners=group.flatMap(f=>passages(f.pages).filter(p=>!p.heading&&/\b(?:contract owner|agreement owner|designated contract manager|contract administrator)\s*[:–—-]/i.test(p.text)).slice(0,1).map(hit=>({f,hit}))).sort((a,b)=>weight(b.f)-weight(a.f));
 return [
 {label:'Effective date',query:'effective date',items:findDate(group,'Effective date')},
 {label:'Expiration date',query:'expiration',items:findDate(group,'Expiration / end date')},
 {label:'Contract duration',query:'initial term',items:findTerms(group,'initial term',/\b(?:months?|years?|days?)\b/i)},
 {label:'Renewal terms',query:'renewal',items:[...findDate(group,'Renewal date'),...findTerms(group,'renewal',/\b(?:term|days?|months?|years?|renew|renews|renewal)\b/i)]},
 {label:'Cancellation & notice',query:'termination notice',items:[...notices,...noticeTerms]},
 {label:'Contract value & pricing',query:'pricing',items:findTerms(group,'pricing',/(?:[$€£]\s*\d|\bUSD\s*\d|\b\d[\d,.]*\s*USD\b)/i)},
 {label:'Service levels',query:'SLA',items:findTerms(group,'SLA',/\b(?:available|availability|uptime|response|resolution|credit|hours?|minutes?|service level)\b/i)},
 {label:'Service credits',query:'service credit',items:findTerms(group,'service credit',/\b(?:credits?|refund|rebate)\b/i)},
 {label:'Early termination',query:'early termination',items:findTerms(group,'early termination',/\b(?:termination|cancel|fee|charge)\b/i)},
 {label:'Contract owner',query:'contract owner',items:owners}
 ];
}

/* Only calculate from unambiguous dates and notice wording in the same document.
   A computed date is not a confirmation of the controlling agreement. */
export function computedNoticeDates(files,today=new Date()){
 const now=Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()),out=[];
 for(const f of files){
  if(!['Contracts & agreements','Amendments & renewals','SLAs & service schedules'].includes(f.kind))continue;
  const dates=[...new Map((facts(f).find(x=>x.label==='Expiration / end date')?.items||[]).map(x=>[parseCandidateDate(x.value)?.iso,x]).filter(x=>x[0])).values()];
  if(dates.length!==1)continue;
  const end=parseCandidateDate(dates[0].value);
  for(const hit of passages(f.pages)){
   const m=hit.text.match(/\b(?:at least|not less than|no less than|a minimum of)\s+(\d{1,3})\s*(?:calendar\s+)?days?\s+(?:prior to|before)\s+(?:the\s+)?(?:expiration|expiry|end of (?:the\s+)?(?:initial|current)\s+term)/i);
   if(!m||!/\b(?:notice|nonrenewal|non-renewal|renew|terminat|cancel)/i.test(hit.text))continue;
   const d=new Date(end.t-Number(m[1])*DAY),iso=d.toISOString().slice(0,10),date=parseCandidateDate(iso);
   if(!out.some(x=>x.f.id===f.id&&x.iso===iso))out.push({...date,days:Math.round((date.t-now)/DAY),f,hit,label:'Calculated cancellation / nonrenewal deadline',calculated:true,basis:dates[0].passage,noticeDays:Number(m[1])});
  }
 }
 return out;
}
