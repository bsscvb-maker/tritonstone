const graph='https://graph.microsoft.com/v1.0';
const E=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n};
const add=(n,...children)=>{n.append(...children);return n};
const button=(label,fn)=>{const n=E('button',label,'inv-branch');n.type='button';n.onclick=fn;return n};
const safeLink=url=>{try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='tritonstonela.sharepoint.com'?u.href:null}catch{return null}};
const normal=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
export async function mountArchive(target,{signal,getReadToken}){
 const panel=E('article',undefined,'inv-panel');
 const toolbar=E('div',undefined,'inv-controls'),status=E('p','Connect to the original inventory folder.','inv-muted'),listing=E('div'),trail=E('div',undefined,'inv-controls');
 status.setAttribute('role','status');
 const q=E('input');q.type='search';q.placeholder='Search document names or folder paths';q.setAttribute('aria-label','Search inventory source documents');
 const year=E('select');year.setAttribute('aria-label','Filter documents by year');
 for(const y of ['All years',...Array.from({length:9},(_,i)=>String(2027-i)),'Older / unspecified'])year.append(E('option',y));
 const kind=E('select');kind.setAttribute('aria-label','Filter source document type');
 for(const label of ['All documents','Schedules & calendars','Audit & results','Cycle counts','Preparation & procedures','Other'])kind.append(E('option',label));
 let driveId,root,items=[],stack=[],token,scanning=false,all=false,version=0,indexState=null;
 const connect=button('Connect / refresh',()=>load(true)),scan=button('Search all subfolders',()=>scanAll());scan.disabled=true;
 const folderLink=E('a','Open original SharePoint folder');folderLink.target='_blank';folderLink.rel='noopener noreferrer';folderLink.hidden=true;
 toolbar.append(connect,scan,folderLink,q,year,kind);panel.append(E('h2','Inventory source archive'),E('p','Browse original schedules, count results, cycle-count records and preparation documents in the authorized Ops Analyst inventory folder. Originals are read-only; authorized users can download copies directly from SharePoint.'),toolbar,status,trail,listing);target.append(panel);
 async function request(url){
  if(!url.startsWith(graph+'/'))throw Error('Unexpected Microsoft Graph address.');
  const r=await fetch(url,{signal,cache:'no-store',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token}});
  if(!r.ok)throw Error('SharePoint request failed ('+r.status+').');
  return r.json();
 }
 async function pages(url,cap=100){
  const out=[];let n=0;while(url){if(++n>cap)throw Error('Too many pages; browse by folder instead.');const j=await request(url);out.push(...(j.value||[]));url=j['@odata.nextLink'];}return out;
 }
 const itemUrl=id=>graph+'/drives/'+encodeURIComponent(driveId)+'/items/'+encodeURIComponent(id);
 const children=id=>pages(itemUrl(id)+'/children?$select=id,name,folder,file,webUrl,lastModifiedDateTime,size&$top=200');
 async function downloadOriginal(r,control){
  control.disabled=true;const old=control.textContent;control.textContent='Preparing…';
  try{
   token=await getReadToken(false);
   if(r.size>100*1024*1024)throw Error('File exceeds the 100 MB browser download limit; open it in SharePoint.');
   const meta=await request(itemUrl(r.id));
   const url=new URL(meta['@microsoft.graph.downloadUrl']);if(url.protocol!=='https:')throw Error('Unexpected download address.');
   const response=await fetch(url,{signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error('Source download failed ('+response.status+').');
   const blob=await response.blob();if(!blob.size)throw Error('The source file is empty.');
   const href=URL.createObjectURL(blob),a=E('a');a.href=href;a.download=r.name;a.click();setTimeout(()=>URL.revokeObjectURL(href),60000);
   control.textContent='Download again';status.textContent='Downloaded original: '+r.name;
  }catch(e){if(!signal.aborted)status.textContent=e.message;control.textContent=old;}
  finally{control.disabled=false;}
 }
 const category=r=>{const s=(r.path+' '+r.name).toLowerCase();if(/calendar|schedule/.test(s))return 'Schedules & calendars';if(/cycle.count/.test(s))return 'Cycle counts';if(/audit|result|variance|reconcil|discrep|accuracy|exception/.test(s))return 'Audit & results';if(/prep|procedur|template|sign.off|instruction|checklist|training/.test(s))return 'Preparation & procedures';return 'Other'};
 function render(){
  listing.replaceChildren();trail.replaceChildren();if(!root)return;
  trail.append(button('Inventory root',()=>browse([{id:root.id,name:root.name}])));
  for(let i=1;i<stack.length;i++){const idx=i;trail.append(E('span','/'),button(stack[i].name,()=>browse(stack.slice(0,idx+1))))}
  const term=q.value.trim().toLowerCase(),y=year.value,k=kind.value;
  const matches=items.filter(r=>{const text=r.path+' '+r.name, ys=text.match(/\b20\d{2}\b/g)||[];return text.toLowerCase().includes(term)&&(r.folder&&!all||y==='All years'||(y==='Older / unspecified'?!ys.some(v=>Number(v)>=2019&&Number(v)<=2027):ys.includes(y)))&&(r.folder&&!all||k==='All documents'||category(r)===k)});
  if(!matches.length){listing.append(E('p','No matching documents.'));return}
  const t=E('table'),head=E('tr');for(const h of ['Document / folder','Type','Modified','Source copy'])head.append(E('th',h));t.append(add(E('thead'),head));const body=E('tbody');
  for(const r of matches.slice(0,500)){
   const label=E('div');if(r.folder){label.append(button(r.name,()=>browse([...stack,{id:r.id,name:r.name}])))}else{const url=safeLink(r.webUrl);if(url){const a=E('a',r.name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';label.append(a)}else label.append(E('span',r.name));}
   label.append(E('small',r.path,'inv-muted'));const tr=E('tr');tr.append(add(E('td'),label),E('td',r.folder?'Folder':category(r)),E('td',r.lastModifiedDateTime?.slice(0,10)||'—'));const action=E('td');if(!r.folder){const get=button('Download',()=>downloadOriginal(r,get));get.setAttribute('aria-label','Download '+r.name);action.append(get)}tr.append(action);body.append(tr);
  }
  listing.append(add(E('div',undefined,'inv-table'),add(t,body)));
  if(matches.length>500)listing.append(E('p','Showing 500 of '+matches.length+' matches. Narrow the search.','inv-muted'));
 }
 async function browse(next){
  if(scanning)return;const id=++version;all=false;status.textContent='Reading folder…';try{
   const rows=await children(next.at(-1).id);if(id!==version||signal.aborted)return;stack=next;items=rows.map(r=>({...r,path:next.map(s=>s.name).join(' / ')})).sort((a,b)=>Number(!!b.folder)-Number(!!a.folder)||a.name.localeCompare(b.name));status.textContent=items.length+' items in this folder. Select Search all subfolders to search the full archive.';render();
  }catch(e){if(!signal.aborted&&id===version)status.textContent=e.message}
 }
 async function load(interactive){
  connect.disabled=true;scan.disabled=true;status.textContent='Locating the Ops Analyst SharePoint inventory folder…';
  try{
   token=await getReadToken(interactive);
   const sites=await pages(graph+'/sites?search='+encodeURIComponent('Ops Analyst'));
   const candidates=sites.filter(s=>safeLink(s.webUrl)&&[s.displayName,s.name].some(v=>normal(v)==='opsanalyst'));
   if(candidates.length!==1)throw Error('Could not uniquely identify Ops Analyst SharePoint. No unrelated site was opened.');
   const drives=await pages(graph+'/sites/'+encodeURIComponent(candidates[0].id)+'/drives');
   const found=[];
   for(const drive of drives){const url=graph+'/drives/'+encodeURIComponent(drive.id)+'/root:/Inventory';try{const f=await request(url);if(f.folder&&normal(f.name)==='inventory'&&safeLink(f.webUrl))found.push({drive,f});}catch(e){if(!e.message.includes('(404)'))throw e}}
   if(found.length!==1)throw Error('Could not uniquely locate the Inventory folder in the Ops Analyst document libraries.');
   driveId=found[0].drive.id;root=found[0].f;indexState=null;scan.textContent='Search all subfolders';folderLink.href=safeLink(root.webUrl);folderLink.hidden=false;scan.disabled=false;
   await browse([{id:root.id,name:root.name}]);
  }catch(e){if(!signal.aborted)status.textContent=e.message+' Use Connect / refresh to retry.';}finally{connect.disabled=false;}
 }
 async function scanAll(){
  if(!root||scanning)return;scanning=true;scan.disabled=true;connect.disabled=true;
  if(!indexState)indexState={queue:[{id:root.id,path:root.name}],seen:new Set(),files:new Map()};
  const {queue,seen,files}=indexState;let processed=0,added=0,error='';
  try{
   if(queue.length)token=await getReadToken(false);
   while(queue.length&&processed<200&&added<5000){
    const folder=queue[0];if(seen.has(folder.id)){queue.shift();continue;}
    status.textContent='Reading source folders · '+seen.size+' folders, '+files.size+' files…';
    const rows=await children(folder.id);if(signal.aborted)return;
    queue.shift();seen.add(folder.id);processed++;
    for(const r of rows){if(r.folder){if(!seen.has(r.id))queue.push({id:r.id,path:folder.path+' / '+r.name});}else if(!files.has(r.id)){files.set(r.id,{...r,path:folder.path});added++;}}
   }
  }catch(e){error=e.message;}
  finally{
   if(!signal.aborted){all=true;stack=[{id:root.id,name:root.name}];items=[...files.values()].sort((a,b)=>a.path.localeCompare(b.path)||a.name.localeCompare(b.name));status.textContent=files.size+' source files indexed across '+seen.size+' folders'+(queue.length?' · '+queue.length+' folders queued; select Continue scan.': ' · Scan complete.')+(error?' Last batch paused: '+error:'');scan.textContent=queue.length?'Continue scan':'Show indexed files';render();}
   scanning=false;scan.disabled=false;connect.disabled=false;
  }
 }
 q.oninput=render;year.onchange=render;kind.onchange=render;
 await load(false);
}
