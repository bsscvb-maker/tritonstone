
export async function mount(view,signal,{node,getToken,read,endpoint}){
 const file='todd-accomplishments.json';
 const hero=node('header');hero.append(node('h1','Performance & Business Impact'),node('p','Delivery outcomes, resource allocation, and internal capability.'));
 const status=node('p','Loading your private work log…'),tools=node('div'),stats=node('div'),list=node('div'),form=document.createElement('form');
 const insights=node('section'), editor=document.createElement('details'),editorTitle=node('summary','Add or update a work entry');editor.className='performance-editor';editor.append(editorTitle,form);view.classList.add('performance-dashboard');view.append(hero,status,tools,stats,insights,editor,list);
 const style=document.createElement('style');style.textContent=`
 .performance-dashboard{max-width:1280px;margin:auto;padding:clamp(12px,3vw,32px)}
 .performance-dashboard header{background:#242424;color:white;padding:28px;border-top:5px solid #e87524;border-radius:12px}
 .performance-dashboard header h1{font-size:clamp(25px,4vw,38px);margin:0 0 8px}
 .performance-dashboard section{margin:24px 0}.performance-dashboard h2{font-size:21px}
 .performance-dashboard button,.performance-dashboard input,.performance-dashboard select{min-height:44px}
 .performance-dashboard table{width:100%;border-collapse:collapse;font-size:14px}
 .performance-dashboard th,.performance-dashboard td{text-align:left;border-bottom:1px solid #ddd;padding:12px}
 .performance-dashboard .metric-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:20px 0}
 .performance-dashboard .metric{background:#fff;padding:20px;border:1px solid #ddd;border-top:4px solid #e87524;border-radius:8px}
 .performance-dashboard .metric strong{display:block;font-size:28px;margin-top:8px}
 .performance-dashboard .panel{padding:22px;background:#fff;border:1px solid #ddd;border-radius:10px;margin:18px 0}
 .performance-dashboard .bar{height:12px;background:#ececec;border-radius:6px;overflow:hidden;margin:8px 0 16px}
 .performance-dashboard .bar span{display:block;height:100%;background:#e87524}
 .performance-editor{border:1px solid #bbb;border-radius:8px;padding:18px;margin:20px 0}.performance-editor summary{cursor:pointer;font-weight:700}
 @media print{body *{visibility:hidden}.performance-dashboard,.performance-dashboard *{visibility:visible}.performance-dashboard{position:absolute;left:0;top:0;width:100%;max-width:none}.performance-dashboard button,.performance-dashboard input,.performance-dashboard select,.performance-editor{display:none!important}.performance-dashboard article{break-inside:avoid}}
 `;view.append(style);
 let records=[],etag=null,editing=null;
 const fields={};
 for(const [key,label,type] of [['date','Date','date'],['title','Work item','text'],['category','Category','select'],['state','Status','select'],['result','Result or impact','textarea'],['evidence','Evidence or feedback','textarea'],['lesson','Lesson or next action','textarea'],['workstream','Workstream','select'],['hours','Hours invested','number'],['timeBasis','Time basis','select'],['vendorCost','External delivery cost ($)','number'],['internalCost','Internal delivery cost ($)','number'],['costBasis','Cost evidence','select'],['costSource','Quote or estimate source and scope','textarea'],['monthlyHoursSaved','Monthly hours released','number']]){
  const wrap=node('label',label);wrap.style.display='block';wrap.style.margin='12px 0';
  const input=document.createElement(type==='textarea'?'textarea':type==='select'?'select':'input');
  const options={category:['Accomplishment','Strength','Setback','Development goal','Feedback'],state:['In progress','Completed','Needs confirmation'],workstream:['Unassigned','Application development','Reporting & analytics','Device & asset management','Purchasing & logistics','Vendor & commercial review','IT support','Process improvement'],timeBasis:['Not recorded','Recorded','Estimated'],costBasis:['Not assessed','Vendor quote','Planning estimate']};
  if(type==='select')for(const value of options[key])input.add(new Option(value,value));
  if(['date','text','number'].includes(type))input.type=type;
  if(type==='number'){input.min='0';input.step='0.01';}
  input.style.cssText='display:block;width:100%;padding:10px;box-sizing:border-box';input.name=key;fields[key]=input;wrap.append(input);form.append(wrap);
 }
 fields.title.required=true;fields.date.required=true;fields.date.value=new Date().toLocaleDateString('en-CA');
 const save=node('button','Save entry');save.type='submit';save.disabled=true;form.append(save);
 const search=document.createElement('input');search.placeholder='Search work and results';search.setAttribute('aria-label','Search work and results');
 const print=node('button','Print executive review');print.onclick=()=>window.print();
 const refresh=node('button','Refresh');refresh.onclick=()=>load();
 tools.append(search,refresh,print);tools.style.cssText='display:flex;gap:12px;flex-wrap:wrap';
 const period=document.createElement('select');period.setAttribute('aria-label','Review period');for(const [label,value] of [['All time','all'],['Last 30 days','30'],['Last 90 days','90']])period.add(new Option(label,value));period.onchange=draw;tools.append(period);search.oninput=draw;
 const money=value=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);
 const number=value=>value!==''&&value!=null&&Number.isFinite(Number(value))&&Number(value)>=0?Number(value):null;
 function panel(title){const box=node('section','','panel');box.append(node('h2',title));insights.append(box);return box;}
 function metrics(rows){
  insights.replaceChildren();stats.className='metric-grid';stats.removeAttribute('style');stats.replaceChildren();
  const completed=rows.filter(r=>r.state==='Completed'),timed=rows.filter(r=>number(r.hours)!==null&&['Recorded','Estimated'].includes(r.timeBasis));
  const totalHours=timed.reduce((sum,r)=>sum+number(r.hours),0);
  const comparisons=completed.filter(r=>number(r.vendorCost)!==null&&number(r.internalCost)!==null&&r.costSource?.trim()&&['Vendor quote','Planning estimate'].includes(r.costBasis));
  const quoted=comparisons.filter(r=>r.costBasis==='Vendor quote'),estimated=comparisons.filter(r=>r.costBasis==='Planning estimate');
  const delta=items=>items.reduce((sum,r)=>sum+number(r.vendorCost)-number(r.internalCost),0);
  for(const [label,value] of [['Work portfolio',rows.length],['Completed outcomes',completed.length],['Hours captured',timed.length?totalHours.toFixed(1):'Not recorded'],['Quoted cost differential',quoted.length?money(delta(quoted)):'Not assessed'],['Estimated cost differential',estimated.length?money(delta(estimated)):'Not assessed'],['Monthly capacity released',completed.some(r=>number(r.monthlyHoursSaved)!==null)?completed.reduce((sum,r)=>sum+(number(r.monthlyHoursSaved)||0),0).toFixed(1)+' hours':'Not measured']]){
   const card=node('div',label,'metric');card.append(node('strong',String(value)));stats.append(card);
  }
  const overview=panel('Executive review');
  overview.append(node('p',rows.length+' work items documented, with '+completed.length+' completed outcomes and '+rows.filter(r=>r.state==='In progress').length+' in progress.'));
  overview.append(node('p','Review the evidence, delivery status, and commercial scope for each contribution before using it in a compensation discussion.'));
  const time=panel('Resource allocation');
  if(!timed.length)time.append(node('p','Add hours and select Recorded or Estimated on work entries to show where your time is invested.'));
  const groups=new Map();for(const r of timed){const key=r.workstream||'Unassigned';groups.set(key,(groups.get(key)||0)+number(r.hours));}
  for(const [label,hours] of [...groups].sort((a,b)=>b[1]-a[1])){time.append(node('p',label+' · '+hours.toFixed(1)+' hours'));const bar=node('div','','bar'),fill=node('span');fill.style.width=(totalHours?hours/totalHours*100:0)+'%';bar.append(fill);time.append(bar);}
  time.append(node('p',timed.filter(r=>r.timeBasis==='Recorded').reduce((sum,r)=>sum+number(r.hours),0).toFixed(1)+' recorded hours · '+timed.filter(r=>r.timeBasis==='Estimated').reduce((sum,r)=>sum+number(r.hours),0).toFixed(1)+' estimated hours · '+(rows.length-timed.length)+' entries without time data.'));
  const commercial=panel('Internal delivery economics');
  commercial.append(node('p','Cost differential = external delivery cost minus internal delivery cost. Use comparable deliverables, scope, support, and ongoing costs. Quoted alternatives represent potential cost avoidance; realized savings require evidence of an actual expense reduction.'));
  const scroll=node('div');scroll.style.overflowX='auto';const table=document.createElement('table'),head=document.createElement('thead'),heading=document.createElement('tr');
  for(const text of ['Work item','External cost','Internal cost','Differential','Evidence'])heading.append(node('th',text));head.append(heading);table.append(head);const body=document.createElement('tbody');
  for(const r of rows.filter(r=>number(r.vendorCost)!==null)){const tr=document.createElement('tr');for(const text of [r.title,money(number(r.vendorCost)),number(r.internalCost)!==null?money(number(r.internalCost)):'Not assessed',number(r.internalCost)!==null?money(number(r.vendorCost)-number(r.internalCost)):'Not assessed',(r.costBasis||'Not assessed')+' · '+r.state+' · '+(r.costSource||'Source needed')])tr.append(node('td',text));body.append(tr);}
  table.append(body);scroll.append(table);commercial.append(scroll);
  if(!body.children.length)commercial.append(node('p','Enter a vendor quote or a clearly labeled planning estimate on a work entry to build the comparison.'));
  const growth=panel('Capability & development');
  for(const [label,category] of [['Strengths','Strength'],['Setbacks and lessons','Setback'],['Development priorities','Development goal'],['Leadership feedback','Feedback']]){growth.append(node('h3',label));const matches=rows.filter(r=>r.category===category);for(const r of matches)growth.append(node('p',r.title+' — '+(r.result||r.lesson||'')));if(!matches.length)growth.append(node('p','No entries recorded.'));}
 }
 function draw(){
  stats.replaceChildren();
  const cutoff=period.value==='all'?'':new Date(Date.now()-Number(period.value)*86400000).toLocaleDateString('en-CA');
  const visible=records.filter(r=>(!cutoff||r.date>=cutoff)&&JSON.stringify(r).toLowerCase().includes(search.value.toLowerCase()));metrics(visible);
  list.replaceChildren();
  for(const r of visible.sort((a,b)=>b.date.localeCompare(a.date))){
   const card=node('article');card.style.cssText='padding:18px;margin:12px 0;border:1px solid #ccc;border-radius:8px';
   card.append(node('h2',r.title),node('p',r.date+' · '+r.category+' · '+r.state));
   for(const key of ['result','evidence','lesson'])if(r[key])card.append(node('p',r[key]));
   const edit=node('button','Edit entry');edit.onclick=()=>{editing=r.id;for(const key in fields)fields[key].value=r[key]??(fields[key].tagName==='SELECT'?fields[key].options[0].value:'');editor.open=true;fields.title.focus();};card.append(edit);list.append(card);
  }
  if(!records.length)list.append(node('p','Add your work entries above. Completed results and lessons will appear here for your review.'));
 }
 async function load(){
  save.disabled=true;
  try{const token=await getToken();const data=await read(null,token,signal,file);records=data.records;etag=data.etag;draw();status.textContent='Saved in your private OneDrive';save.disabled=false;}
  catch(e){if(!signal.aborted)status.textContent=e.message;}
 }
 form.onsubmit=async event=>{
  event.preventDefault();save.disabled=true;refresh.disabled=true;
  try{
   const token=await getToken(true),latest=await read(null,token,signal,file);
   if(latest.etag!==etag)throw Error('Your log changed on another device. Refresh before saving.');
   const entry={...(editing?records.find(r=>r.id===editing):{}),id:editing||crypto.randomUUID()};for(const key in fields)entry[key]=fields[key].value.trim();
   const next=editing?records.map(r=>r.id===editing?entry:r):[...records,entry];
   const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
   if(etag)headers['If-Match']=etag;else headers['If-None-Match']='*';
   const response=await fetch(endpoint(null,file)+':/content',{method:'PUT',headers,body:JSON.stringify({records:next}),signal});
   if(!response.ok)throw Error('Save failed ('+response.status+'). Your entry is still in the form.');
   etag=(await response.json()).eTag;records=next;editing=null;form.reset();fields.date.value=new Date().toLocaleDateString('en-CA');draw();status.textContent='Entry saved to your private OneDrive';
  }catch(e){if(!signal.aborted)status.textContent=e.message;}
  finally{save.disabled=false;refresh.disabled=false;}
 };
 await load();
}
