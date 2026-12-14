
export async function mount(view,signal,{node,getToken,read,endpoint}){
 const file='todd-accomplishments.json';
 const hero=node('header');hero.append(node('h1','Accomplishments & Reviews'),node('p','Record work, results, feedback, and lessons for your next evaluation.'));
 const status=node('p','Loading your private work log…'),tools=node('div'),stats=node('div'),list=node('div'),form=document.createElement('form');
 view.append(hero,status,tools,stats,form,list);
 let records=[],etag=null,editing=null;
 const fields={};
 for(const [key,label,type] of [['date','Date','date'],['title','Work item','text'],['category','Category','select'],['state','Status','select'],['result','Result or impact','textarea'],['evidence','Evidence or feedback','textarea'],['lesson','Lesson or next action','textarea']]){
  const wrap=node('label',label);wrap.style.display='block';wrap.style.margin='12px 0';
  const input=document.createElement(type==='textarea'?'textarea':type==='select'?'select':'input');
  if(type==='select')for(const value of key==='category'?['Accomplishment','Strength','Setback','Development goal','Feedback']:['In progress','Completed','Needs confirmation'])input.add(new Option(value,value));
  if(type==='date'||type==='text')input.type=type;
  input.style.cssText='display:block;width:100%;padding:10px;box-sizing:border-box';input.name=key;fields[key]=input;wrap.append(input);form.append(wrap);
 }
 fields.title.required=true;fields.date.required=true;fields.date.value=new Date().toLocaleDateString('en-CA');
 const save=node('button','Save entry');save.type='submit';save.disabled=true;form.append(save);
 const search=document.createElement('input');search.placeholder='Search work and results';search.setAttribute('aria-label','Search work and results');
 const print=node('button','Print review summary');print.onclick=()=>window.print();
 const refresh=node('button','Refresh');refresh.onclick=()=>load();
 tools.append(search,refresh,print);tools.style.cssText='display:flex;gap:12px;flex-wrap:wrap';
 search.oninput=draw;
 function draw(){
  stats.replaceChildren();
  for(const [label,count] of [['Work entries',records.length],['Completed',records.filter(r=>r.state==='Completed').length],['Strengths',records.filter(r=>r.category==='Strength').length],['Setbacks',records.filter(r=>r.category==='Setback').length],['Development goals',records.filter(r=>r.category==='Development goal').length]]){
   const card=node('div',label+' · '+count);card.style.cssText='padding:16px;background:#eee;border-left:4px solid #e87524';stats.append(card);
  }
  stats.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:20px 0';
  list.replaceChildren();
  for(const r of records.filter(r=>JSON.stringify(r).toLowerCase().includes(search.value.toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date))){
   const card=node('article');card.style.cssText='padding:18px;margin:12px 0;border:1px solid #ccc;border-radius:8px';
   card.append(node('h2',r.title),node('p',r.date+' · '+r.category+' · '+r.state));
   for(const key of ['result','evidence','lesson'])if(r[key])card.append(node('p',r[key]));
   const edit=node('button','Edit entry');edit.onclick=()=>{editing=r.id;for(const key in fields)fields[key].value=r[key]||'';fields.title.focus();};card.append(edit);list.append(card);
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
   const entry={id:editing||crypto.randomUUID()};for(const key in fields)entry[key]=fields[key].value.trim();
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
