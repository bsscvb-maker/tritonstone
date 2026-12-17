// Search helpers; contract data stays in the authorized browser session.
export const categories=['Contracts & agreements','Statements of work','Requests for proposals','SLAs & service schedules','Amendments & renewals','Quotes & proposals','Supporting documents','Unclassified'];
const rules=[
 ['Requests for proposals',/\b(?:rfp|rfq|rfi|request for (?:proposal|quote|quotation|information)s?)\b/i],
 ['Statements of work',/\b(?:sow|statement of work|scope of work|work order)\b/i],
 ['SLAs & service schedules',/\b(?:sla|service level agreement|service levels|service schedule|schedule [a-z]|service order)\b/i],
 ['Amendments & renewals',/\b(?:amendment|addendum|extension|renewal|change order|change request)\b/i],
 ['Quotes & proposals',/\b(?:quote|quotation|proposal|estimate|quotevalet)\b/i],
 ['Supporting documents',/\b(?:invoice|inv|receipt|certificate|audit trail|terms and conditions|pricing sheet|bill|correspondence)\b/i],
 ['Contracts & agreements',/\b(?:msa|master services? agreement|agreement|contract|lease|rental|subscription|nda|efa|loa|financing|order form|docusign|signed|executed|tritonerba)\b/i]
];
const normalize=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const words=s=>normalize(s).split(' ').filter(Boolean);
const cleanName=s=>String(s||'').replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').replace(/\s+/g,' ').trim();
export function classify(name,pages=[]){
 const n=cleanName(name),named=rules.find(([,r])=>r.test(n));
 if(named)return named[0];
 if(/\.(msg|xlsx?|png|jpe?g)$/i.test(name))return 'Supporting documents';
 const opening=(pages[0]?.blocks||[]).slice(0,5).map(b=>b.text).join('\n').slice(0,500);
 const heading=rules.find(([,r])=>r.test(opening));
 return heading?.[0]||'Unclassified';
}
export function vendorLabel(s){return String(s||'').replace(/\b(?:contracts?|agreements?|vendor documents)\b/gi,'').replace(/\s+/g,' ').trim()||'General agreements'}
export function docTitle(f){
 const n=cleanName(f.name).replace(/^(?:\d{2,8}[\s.-]+){1,3}(?=[A-Za-z])/,'').replace(/\bMSA\b/g,'Master Services Agreement').replace(/\bSOW\b/g,'Statement of Work').replace(/\bRFP\b/g,'Request for Proposal').replace(/\bSLA\b/g,'Service Level Agreement');
 return n||f.name;
}
export const topics=[
 {label:'Service levels / SLA',words:['sla','slas','service level','service levels','service level agreement','uptime','availability','downtime','service credit','response time','resolution time','service guarantee']},
 {label:'Renewal',words:['renew','renewal','renews','auto renewal','automatic renewal','automatically renew','renewal term','extension','rollover']},
 {label:'Termination / notice',words:['cancel','cancellation','terminate','termination','notice','notice period','early termination','nonrenewal','non renewal']},
 {label:'Pricing & fees',words:['cost','costs','price','pricing','charges','charge','fee','fees','payment','payments','monthly','annual','annually','rate','rates','recurring','spend','spending']},
 {label:'Contract term / expiration',words:['expire','expires','expiration','expiry','term','duration','commencement','effective date','end date','initial term']},
 {label:'Signatures / effective date',words:['signed','signature','executed','signing','date signed','effective date','effective as of','execution date']},
 {label:'Liability & indemnity',words:['liability','indemnity','indemnify','limitation of liability','damages','insurance']},
 {label:'Data security',words:['security','privacy','confidentiality','data protection','breach','encryption','personal data']}
];
const stop=new Set('how much when what where does do the a our we can for in to is are and of my us on with have will it about from show me which by any please if should would find search tell contract contracts agreement agreements document documents file files vendor information their they this there I need know whether'.toLowerCase().split(' '));
const distance=(a,b)=>{let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=row}return prev[b.length]};
const fuzzy=(a,b)=>a===b||(a.length>=5&&b.length>=5&&Math.abs(a.length-b.length)<=2&&distance(a,b)<=(a.length>=7?2:1));
const has=(hay,term)=>(' '+normalize(hay)+' ').includes(' '+normalize(term)+' ');
function vendorHit(v,t){return words(vendorLabel(v)).some(w=>fuzzy(t,w))||has(v,t)}
const topicMatch=t=>topics.find(topic=>topic.words.some(w=>w===t));
export function queryPlan(input,files,vendor=''){
 const normalized=normalize(input),raw=words(input).filter(t=>!stop.has(t)),vendorTerms=raw.filter(t=>!topicMatch(t)&&files.some(f=>vendorHit(f.vendor,t)));
 const selectedVendor=vendor||'';
 let relevantVendors=files.filter(f=>vendorTerms.length&&vendorTerms.every(t=>vendorHit(f.vendor,t))).map(f=>f.vendor);
 if(!relevantVendors.length&&vendorTerms.length)relevantVendors=files.filter(f=>vendorTerms.some(t=>vendorHit(f.vendor,t))).map(f=>f.vendor);
 const sets=[],used=new Set();
 for(const topic of topics){
  const matches=topic.words.filter(w=>w.includes(' ')&&has(normalized,w)).sort((a,b)=>b.length-a.length);
  if(matches.length&&matches.some(m=>words(m).some(w=>!used.has(w)))){
   sets.push({label:topic.label,terms:topic.words,concept:true});words(matches[0]).forEach(w=>used.add(w));
  }
 }
 for(const t of raw){
  if(used.has(t)||vendorTerms.includes(t))continue;
  const topic=topicMatch(t);
  if(topic){if(!sets.some(s=>s.label===topic.label))sets.push({label:topic.label,terms:topic.words,concept:true})}
  else sets.push({label:t,terms:[t],concept:false});
 }
 const scope=new Set(selectedVendor?[selectedVendor]:relevantVendors);
 return {input,sets,scope,vendorTerms,hasQuery:!!normalized,labels:sets.filter(s=>s.concept).map(s=>s.label)};
}
function pageLabel(page){return page.source==='word'?'Word section '+page.num:'PDF page '+page.num}
function sectionName(block,prior){
 const t=String(block.text||'').trim();
 if(block.isHeading&&t.length<130)return t;
 const m=t.match(/^(?:(?:section|article)\s+\d+(?:\.\d+)*[.:]?\s+.{1,65}|\d+(?:\.\d+)+[.)]?\s+[A-Z][^.]{1,55})/i);
 return m&&t.length<150?m[0]:prior;
}
export function passages(pages){
 const output=[];let section='';
 for(const page of pages||[]){
  if(page.source==='word')section=page.label||'';
  const blocks=page.blocks?.length?page.blocks:[{text:page.text||'',isHeading:false}];let para=0;
  for(const [index,b] of blocks.entries()){
   if(!b.text?.trim())continue;
   section=sectionName(b,section);
   if(!b.isHeading)para++;
   output.push({text:b.text,heading:!!b.isHeading,num:page.num,source:page.source||'pdf',block:index,section,paragraph:b.isHeading?null:para,ref:pageLabel(page)+(section?' · '+section:'')+(!b.isHeading?' · extracted paragraph '+para:'')});
  }
 }
 return output;
}
const termMatch=(hay,set)=>set.terms.some(t=>has(hay,t));
export function searchDocument(f,plan){
 if(plan.scope.size&&!plan.scope.has(f.vendor))return null;
 const meta=[f.name,f.path,docTitle(f),vendorLabel(f.vendor),f.kind].join(' ');
 const needed=plan.sets.filter(s=>s.concept||!termMatch(meta,s));
 const src=passages(f.pages),hits=[];
 if(needed.length){
  for(let i=0;i<src.length;i++){
   const b=src[i],adj=src[i+1]?.num===b.num?src[i+1]:null;
   const solo=needed.every(s=>termMatch(b.text,s));
   const paired=!solo&&adj&&needed.every(s=>termMatch(b.text+' '+adj.text,s))&&needed.some(s=>termMatch(b.text,s));
   if(!solo&&!paired)continue;
   const hit={...b,text:paired?b.text+'\n\n'+adj.text:b.text,ref:paired?b.ref+' (and following text)':b.ref};
   hit.score=(solo?12:4)+needed.reduce((n,s)=>n+s.terms.filter(t=>has(b.text,t)).length,0)+(b.heading?0:3);
   if(!hits.some(h=>h.num===hit.num&&h.text.includes(hit.text)))hits.push(hit);
  }
 }
 hits.sort((a,b)=>b.score-a.score||a.num-b.num||a.block-b.block);
 const allMetadata=plan.sets.every(s=>termMatch(meta,s));
 if(!plan.hasQuery)return {f,hits:[],score:0,match:'document'};
 if(hits.length)return {f,hits,score:100+hits[0].score+(plan.scope.size?30:0),match:'passage'};
 if(allMetadata||(!needed.length&&plan.scope.size))return {f,hits:[],score:40,match:'document'};
 if(plan.scope.size&&needed.length)return {f,hits:[],score:10,match:/Indexed|Review/.test(f.state)?'not found':'pending'};
 if(needed.length&&plan.sets.some(s=>termMatch(meta,s)))return {f,hits:[],score:5,match:/Indexed|Review/.test(f.state)?'not found':'pending'};
 return null;
}
export function highlightPattern(plan){const all=plan.sets.flatMap(s=>s.terms).filter(Boolean).sort((a,b)=>b.length-a.length);return all.length?new RegExp(all.map(s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&').replace(/ /g,'[\\s-]+')).join('|'),'gi'):null}
const dateToken=/(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2}(?:st|nd|rd|th)?[,]?\s+\d{4})/.source;
const dateRules=[
 ['Effective date',/\b(?:effective\s+date|effective\s+as\s+of|effective\s+on|effective\s+from|commencement\s+date|dated\s+as\s+of|entered\s+into\s+as\s+of|made\s+as\s+of|is\s+effective)\s*[:–—-]?\s*(?:is\s+|shall be\s+|the\s+)?/.source],
 ['Signed / executed',/\b(?:date\s+signed|signed\s+(?:on|date)|execution\s+date|executed\s+on|signature\s+date)\s*[:–—-]?\s*/.source],
 ['Expiration / end date',/\b(?:expiration\s+date|expiry\s+date|end\s+date|expires\s+on|expire\s+on|terminates\s+on)\s*[:–—-]?\s*(?:is\s+|shall be\s+|the\s+)?/.source],
 ['Renewal date',/\b(?:renewal\s+date|renews\s+on|renew\s+on|renewal\s+on)\s*[:–—-]?\s*(?:is\s+|shall be\s+|the\s+)?/.source]
];
export function facts(f){
 const src=passages(f.pages),out=[];
 for(const [label,prefix] of dateRules){
  const re=new RegExp(prefix+'('+dateToken+')','i'),items=[];
  for(const p of src){const m=p.text.match(re);if(m&&!items.some(i=>i.value===m[1]))items.push({value:m[1],passage:p})}
  if(label==='Signed / executed'&&!items.length){
   const dateOnly=new RegExp('\\bdate\\s*[:–—-]?\\s*('+dateToken+')','i');
   for(let i=0;i<src.length;i++){
    const p=src[i],around=src.slice(Math.max(0,i-3),i+2).filter(x=>x.num===p.num).map(x=>x.text).join(' ');
    const m=p.text.match(dateOnly);
    if(m&&/signature|signed by|signatory|by:\s*|docusign|in witness whereof/i.test(around)&&!items.some(x=>x.value===m[1]))items.push({value:m[1]+' (signature-block candidate)',passage:p});
   }
  }
  if(items.length)out.push({label,items:items.slice(0,4)});
 }
 return out;
}
