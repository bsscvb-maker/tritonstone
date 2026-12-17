import {docTitle,queryPlan,searchDocument,highlightPattern,passages,facts} from './research.mjs';
const styles="\n.cr-viewer{color:#193653;background:#e3ebf4;border-radius:12px;padding:18px;min-width:0;color-scheme:light}\n.cr-viewer *{box-sizing:border-box}\n.cr-viewer .cr-top,.cr-viewer .cr-actions,.cr-viewer .cr-tools,.cr-viewer .cr-mode,.cr-viewer .cr-pager{display:flex;align-items:center;gap:8px;flex-wrap:wrap}\n.cr-viewer .cr-top{justify-content:space-between}\n.cr-viewer .cr-selector{display:flex;flex:1 1 360px;align-items:center;gap:8px;min-width:0}\n.cr-viewer .cr-selector select{flex:1;min-width:0;width:100%}\n.cr-viewer .cr-titlebar{display:flex;align-items:center;justify-content:space-between;gap:16px;background:white;border-left:5px solid #2368ab;padding:20px;border-radius:10px;margin:16px 0;min-width:0;flex-wrap:wrap}\n.cr-viewer .cr-title{flex:1 1 290px;min-width:0}\n.cr-viewer .cr-title h2{font-size:clamp(19px,2vw,27px);line-height:1.25;color:#153658;margin:0 0 8px;overflow-wrap:anywhere}\n.cr-viewer .cr-title small{font-size:13px;color:#526d86;display:block}\n.cr-viewer :is(button,a,input,select){min-height:44px;border:1px solid #c4d3e2;border-radius:7px;background:white;color:#164a7c;padding:9px 12px;font-size:14px;font-weight:650;line-height:1.3}\n.cr-viewer button:hover:not(:disabled),.cr-viewer a:hover{background:#e7f1fc;color:#123c68}\n.cr-viewer button:disabled{opacity:.48;cursor:default}\n.cr-viewer button[aria-pressed=true]{background:#185c9d;color:white;border-color:#185c9d}\n.cr-viewer button[aria-current=true]{background:#e4efff;color:#123f74;border-left:4px solid #2167aa}\n.cr-viewer .cr-word{color:#1b58a1}.cr-viewer .cr-pdf{color:#b52832}\n.cr-viewer .cr-layout{display:grid;grid-template-columns:minmax(205px,265px) minmax(0,1fr);gap:16px;align-items:start}\n.cr-viewer .cr-sidebar,.cr-viewer .cr-reader{background:white;border:1px solid #d3dfec;border-radius:10px;min-width:0}\n.cr-viewer .cr-sidebar{padding:13px;position:sticky;top:calc(var(--portal-bar-height,74px) + 14px)}\n.cr-viewer .cr-sidebar input{width:100%;font-weight:400;font-size:16px;color:#193653;background:#f2f6fa}\n.cr-viewer .cr-sidebar h3{font-size:16px;color:#173c60;margin:18px 0 8px}\n.cr-viewer .cr-contents{display:grid;gap:3px;max-height:65vh;overflow:auto;overscroll-behavior:contain;padding:2px}\n.cr-viewer .cr-contents button{display:grid;gap:4px;text-align:left;border:0;border-bottom:1px solid #e5ebf2;border-radius:5px;color:#163857;white-space:normal;overflow-wrap:anywhere;min-height:45px;font-size:14px;padding:10px}\n.cr-viewer .cr-contents button small{display:block;color:#657e95;font-size:12px;font-weight:500}\n.cr-viewer .cr-reader{min-height:540px;overflow:hidden}\n.cr-viewer .cr-tools{justify-content:space-between;padding:14px 20px;border-bottom:1px solid #dae3ed;background:#f6f9fc}\n.cr-viewer .cr-pager label{font-size:13px;color:#476481}\n.cr-viewer .cr-page-input{width:65px;min-width:0;font-size:16px;text-align:center}\n.cr-viewer .cr-body{padding:clamp(17px,3vw,38px);min-width:0}\n.cr-viewer .cr-body h2{font-size:clamp(22px,2.2vw,30px);color:#173d67;line-height:1.25;margin:6px 0 23px;overflow-wrap:anywhere}\n.cr-viewer .cr-body h3{font-size:17px;margin:22px 0 10px;color:#1e4367;line-height:1.45}\n.cr-viewer .cr-body p{color:#172f45;font-size:16px;line-height:1.75;margin:0 0 17px;white-space:pre-wrap;overflow-wrap:anywhere}\n.cr-viewer .cr-body mark{background:#ffe68a;color:#172f45;padding:1px}\n.cr-viewer .cr-body .cr-note,.cr-viewer .cr-status{font-size:13px;color:#526d86;line-height:1.5}\n.cr-viewer .cr-body canvas,.cr-viewer .cr-body img{display:block;max-width:100%;height:auto;margin:auto;box-shadow:0 2px 14px #122f481c;background:#fff}\n.cr-viewer .cr-body table{width:100%;border-collapse:collapse;font-size:14px;color:#193653}\n.cr-viewer .cr-body td{padding:8px;border:1px solid #cedce9;white-space:normal;overflow-wrap:anywhere;vertical-align:top}\n.cr-viewer .cr-body .cr-tablewrap{overflow:auto;margin:15px 0}\n.cr-viewer .cr-status{margin:10px 0 8px}\n@media(max-width:900px){\n .cr-viewer{padding:10px}.cr-viewer .cr-layout{grid-template-columns:1fr;gap:10px}\n .cr-viewer .cr-sidebar{position:static}.cr-viewer .cr-contents{max-height:220px}\n .cr-viewer .cr-titlebar{padding:15px}.cr-viewer .cr-tools{padding:10px}\n .cr-viewer .cr-body{padding:17px}.cr-viewer .cr-reader{min-height:380px}\n .cr-viewer .cr-top .cr-selector{flex-basis:100%}\n .cr-viewer .cr-actions{width:100%}.cr-viewer .cr-actions :is(button,a){flex:1 1 auto}\n}\n\n.cr-viewer .cr-page-input{flex:0 0 65px;min-width:0;max-width:65px}.cr-viewer .cr-sidebar input{flex:none}.cr-viewer .cr-actions button:disabled{opacity:.5}\n\n.cr-viewer .cr-contents .cr-clause{font-size:12px;font-weight:550;padding-left:22px;background:#f5f8fc;min-height:38px}.cr-viewer .cr-contents .cr-clause[aria-current=true]{background:#e4efff;color:#123f74}\n";

const extraStyles='.cr-viewer .cr-selected-block{background:#fff4c6;border-left:4px solid #ce8c13;padding:13px 15px;border-radius:5px}.cr-viewer .cr-contents .cr-clause{font-size:13px;line-height:1.45;padding:11px}.cr-viewer .cr-contents .cr-clause mark{background:#ffe68a;color:#172f45}.cr-viewer .cr-titlebar{box-shadow:0 2px 10px #16334e0e}.cr-viewer .cr-reader{box-shadow:0 4px 18px #16334e12}.cr-viewer .cr-actions a{white-space:nowrap}.cr-viewer .cr-context{font-size:13px;color:#48647d;margin:0 0 12px}';
const PDFJS='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.mjs',PDFWORKER='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.mjs';
const xmlEscape=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
const utf8=new TextEncoder();
function zipStore(entries){
 const chunks=[],directory=[];let offset=0,dirSize=0;
 const crc32=bytes=>{let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^0xffffffff)>>>0};
 for(const [name,content] of entries){
  const n=utf8.encode(name),data=utf8.encode(content),crc=crc32(data),local=new Uint8Array(30+n.length),l=new DataView(local.buffer);
  l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint32(14,crc,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,n.length,true);local.set(n,30);
  const cd=new Uint8Array(46+n.length),v=new DataView(cd.buffer);v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint32(16,crc,true);v.setUint32(20,data.length,true);v.setUint32(24,data.length,true);v.setUint16(28,n.length,true);v.setUint32(42,offset,true);cd.set(n,46);
  chunks.push(local,data);directory.push(cd);offset+=local.length+data.length;dirSize+=cd.length;
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,entries.length,true);e.setUint16(10,entries.length,true);e.setUint32(12,dirSize,true);e.setUint32(16,offset,true);
 return new Blob([...chunks,...directory,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
function readingCopy(title,sections){
 const p=(str,bold=false)=>'<w:p><w:r>'+(bold?'<w:rPr><w:b/></w:rPr>':'')+'<w:t xml:space="preserve">'+xmlEscape(str)+'</w:t></w:r></w:p>';
 const body=[p(title,true),p('UNOFFICIAL READING COPY — extracted text only. Refer to the original PDF for signatures, layout, tables, and binding terms.'),...sections.flatMap(section=>[p('PDF page '+section.num+' · '+section.label,true),...(section.blocks.length?section.blocks.map(b=>p(b.text||'',b.isHeading)):[p('[No extractable text — see original PDF page.]')])])].join('');
 return zipStore([
  ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
  ['_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
  ['word/document.xml','<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr/></w:body></w:document>']
 ]);
}
async function docxXML(buffer){
 const v=new DataView(buffer),bytes=new Uint8Array(buffer);let end=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(v.getUint32(i,true)===0x06054b50){end=i;break}
 if(end<0)throw Error('Not a DOCX archive');
 const count=v.getUint16(end+10,true);let offset=v.getUint32(end+16,true);
 for(let i=0;i<count;i++){
  if(offset+46>bytes.length||v.getUint32(offset,true)!==0x02014b50)throw Error('Invalid DOCX');
  const method=v.getUint16(offset+10,true),size=v.getUint32(offset+20,true),rawSize=v.getUint32(offset+24,true),n=v.getUint16(offset+28,true),x=v.getUint16(offset+30,true),c=v.getUint16(offset+32,true),local=v.getUint32(offset+42,true);
  const name=new TextDecoder().decode(bytes.subarray(offset+46,offset+46+n));offset+=46+n+x+c;
  if(name!=='word/document.xml')continue;
  if(rawSize>12000000||size>12000000||local+30>bytes.length||v.getUint32(local,true)!==0x04034b50)throw Error('Word reader limit');
  const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);
  if(start+size>bytes.length)throw Error('Incomplete Word data');
  const chunk=bytes.slice(start,start+size);
  if(method===0)return new TextDecoder().decode(chunk);
  if(method!==8||typeof DecompressionStream!=='function')throw Error('Open the original');
  const text=await new Response(new Blob([chunk]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  if(text.length>12000000)throw Error('Word reader limit');return text;
 }
 throw Error('Word content not found');
}
function wordSections(xml){
 const dom=new DOMParser().parseFromString(xml,'application/xml');
 if(dom.getElementsByTagName('parsererror').length)throw Error('Could not read Word XML');
 const body=dom.getElementsByTagNameNS('*','body')[0];if(!body)throw Error('Missing body');
 const textOf=e=>Array.from(e.getElementsByTagNameNS('*','t'),n=>n.textContent).join('').trim();
 const sections=[];let cur;
 const open=heading=>{cur={label:heading,heading,blocks:[],loaded:true};sections.push(cur)};
 for(const child of body.children){
  if(child.localName==='p'){
   const text=textOf(child);if(!text)continue;
   const st=child.getElementsByTagNameNS('*','pStyle')[0],style=st?Array.from(st.attributes).find(a=>a.localName==='val')?.value:'';
   const heading=/^(title|heading[1-9]?)$/i.test(style||'')||/^(?:article|section)\s+\d+[\s.:]/i.test(text)&&text.length<120;
   if(heading||!cur||cur.blocks.length>=28)open(heading?text:'Section '+(sections.length+1));
   cur.blocks.push({text,isHeading:heading});
  }else if(child.localName==='tbl'){
   if(!cur)open('Section '+(sections.length+1));
   const rows=Array.from(child.children).filter(e=>e.localName==='tr').map(tr=>Array.from(tr.children).filter(e=>e.localName==='tc').map(textOf));
   cur.blocks.push({text:rows.map(r=>r.join(' | ')).join('\n'),rows});
  }
 }
 return sections.map((s,i)=>({...s,num:i+1,text:s.blocks.map(b=>b.text).join('\n')}));
}
function download(blob,name,signal){
 if(signal.aborted)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_');a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
const ext=name=>name.split('.').pop().toLowerCase(),stem=name=>name.replace(/\.[^.]+$/,'').toLowerCase();
const certificateHeading=/^\s*(?:docusign\s+)?certificate of completion\b|^\s*electronic signature (?:certificate|audit trail)\b/i;
export async function extractWordSections(buffer){return wordSections(await docxXML(buffer)).map(e=>({...e,source:'word'}))}
export async function mountContractReader(host,{file,files,signal,onChoose,onBack,onReminders,loadBytes,pdfPageLines,readPdfPage,appendHighlights,onIndexed,initialPage=1,initialBlock=-1,initialExcerpt='',initialQuery=''}){
 const alive=()=>!signal.aborted&&host.isConnected;
 const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
 const add=(parent,tag,text='',cls='')=>{const e=el(tag,text,cls);parent.append(e);return e};
 const button=(parent,text,callback,cls='')=>{const b=add(parent,'button',text,cls);b.type='button';b.onclick=callback;return b};
 const link=(parent,text,url,cls='')=>{const a=add(parent,'a',text,cls);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a};
 host.replaceChildren();const root=add(host,'div','','cr-viewer');add(root,'style',styles+extraStyles);
 const top=add(root,'div','','cr-top');button(top,'← Contract library',onBack);
 const selector=add(top,'div','','cr-selector');add(selector,'label','Select document').htmlFor='cr-contract-select';
 const select=add(selector,'select');select.id='cr-contract-select';
 for(const f of [...files].sort((a,b)=>a.vendor.localeCompare(b.vendor)||a.name.localeCompare(b.name)))select.add(new Option(f.vendor+' · '+f.name,f.id));
 select.value=file.id;select.onchange=()=>{const selected=files.find(f=>f.id===select.value);if(selected)onChoose(selected)};
 const titlebar=add(root,'div','','cr-titlebar'),title=add(titlebar,'div','','cr-title');
 add(title,'h2',docTitle(file));
 add(title,'small',file.vendor+' · '+file.kind+' · '+file.name);
 const actions=add(titlebar,'div','','cr-actions');
 const extension=ext(file.name),pdfFile=extension==='pdf'?file:files.find(f=>f.path===file.path&&stem(f.name)===stem(file.name)&&ext(f.name)==='pdf');
 const wordFile=/^docx?$/.test(extension)?file:files.find(f=>f.path===file.path&&stem(f.name)===stem(file.name)&&/^docx?$/.test(ext(f.name)));
 let buffer,task,pdf,entries=[],current=0,mode='text',selectedBlock=-1,renderTask,renderSeq=0,indexed=0,complete=false,objectUrl;
 signal.addEventListener('abort',()=>{renderTask?.cancel();void task?.destroy().catch(()=>{});if(objectUrl)URL.revokeObjectURL(objectUrl);entries=[];buffer=null},{once:true});
 const getOriginal=source=>source.id===file.id&&buffer?Promise.resolve(buffer):loadBytes(source,signal);
 const statusError=type=>{if(alive())status.textContent=type+' download unavailable. Open the original in SharePoint.'};
 const word=wordFile?button(actions,'Download Word',async()=>{try{download(new Blob([await getOriginal(wordFile)]),wordFile.name,signal)}catch{statusError('Word')}},'cr-word'):
 extension==='pdf'?button(actions,'Word reading copy',()=>{if(complete&&entries.some(e=>e.text?.length))download(readingCopy(file.name,entries),stem(file.name)+' - reading copy.docx',signal)},'cr-word'):null;
 if(word&&!wordFile){word.disabled=true;word.title='Text-only unofficial reading copy; original signatures and formatting are not reproduced'}
 if(pdfFile)button(actions,'Download PDF',async()=>{try{download(new Blob([await getOriginal(pdfFile)],{type:'application/pdf'}),pdfFile.name,signal)}catch{statusError('PDF')}},'cr-pdf');
 if(!wordFile&&!pdfFile)button(actions,'Download original',async()=>{try{download(new Blob([await getOriginal(file)]),file.name,signal)}catch{statusError('Original')}});
 link(actions,'Open in SharePoint',file.webUrl);
 const cert=button(actions,'Signing certificate',()=>{});cert.hidden=true;
 button(actions,'Deadline reminders',()=>onReminders(file));
 const status=add(root,'p','Opening private document…','cr-status');status.setAttribute('role','status');
 const layout=add(root,'div','','cr-layout'),side=add(layout,'aside','','cr-sidebar'),reader=add(layout,'div','','cr-reader');
 const search=add(side,'input');search.type='search';search.placeholder='Search this contract…';search.setAttribute('aria-label','Search this contract');search.value=initialQuery;
 add(side,'h3','Contents');const nav=add(side,'nav','','cr-contents');nav.setAttribute('aria-label','Document contents');
 const toolbar=add(reader,'div','','cr-tools'),modes=add(toolbar,'div','','cr-mode'),pager=add(toolbar,'div','','cr-pager');
 const textMode=button(modes,'Reading view',()=>{mode='text';void showCurrent()});
 const pdfMode=button(modes,'Original PDF',()=>{mode='original';void showCurrent()});pdfMode.hidden=extension!=='pdf';
 const previous=button(pager,'← Previous',()=>selectPage(current-1));
 const pageLabel=add(pager,'label',extension==='pdf'?'Page':'Section');pageLabel.htmlFor='cr-page-number';
 const jump=add(pager,'input','','cr-page-input');jump.type='number';jump.min='1';jump.id='cr-page-number';jump.setAttribute('aria-label','Go to page or section');
 const total=add(pager,'span',' / —');const next=button(pager,'Next →',()=>selectPage(current+1)),body=add(reader,'div','','cr-body');
 const plan=()=>queryPlan(search.value,[]);const searchHits=entry=>entry?.loaded?(searchDocument({...file,pages:[{...entry,source:extension==='pdf'?'pdf':'word'}]},plan())?.hits||[]):[];
 function matches(entry){return !search.value.trim()||searchHits(entry).length>0}
 function drawNav(){
  if(!alive())return;const scroll=nav.scrollTop;nav.replaceChildren();
  for(const [i,e] of entries.entries()){
   if(!matches(e))continue;const b=button(nav,e.label,()=>selectPage(i));b.setAttribute('aria-current',String(i===current));
   if(extension==='pdf'&&e.label!=='Page '+e.num)add(b,'small','Page '+e.num);
   if(search.value.trim()){for(const hit of searchHits(e).slice(0,6)){const h=button(nav,'',()=>{mode='text';selectPage(i,hit.block)},'cr-clause');add(h,'small',hit.ref);highlighted(add(h,'span'),hit.text.length>180?hit.text.slice(0,177)+'…':hit.text)}}
   if(extension==='pdf'&&e.loaded&&i===current){for(const [j,block] of (e.blocks||[]).entries()){if(!block.isHeading||block.text===e.heading)continue;const clause=button(nav,block.text,()=>{mode='text';selectPage(i,j);},'cr-clause');clause.setAttribute('aria-current',String(selectedBlock===j));}}
  }
  nav.scrollTop=scroll;
  if(!nav.childElementCount)add(nav,'p',complete?'No matching contents.':'Reading document contents…','cr-note');
  total.textContent=' / '+entries.length;jump.max=String(entries.length||1);jump.value=entries.length?String(current+1):'';
  previous.disabled=current<=0||!entries.length;next.disabled=current>=entries.length-1||!entries.length;
 }
 function selectPage(i,block=-1){if(!entries.length)return;current=Math.max(0,Math.min(i,entries.length-1));selectedBlock=block;drawNav();void showCurrent()}
 jump.onchange=()=>selectPage((Number(jump.value)||1)-1);jump.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();jump.onchange()}};
 search.oninput=()=>{const first=entries.findIndex(matches);if(search.value.trim()&&first!==-1&&!matches(entries[current]))current=first;drawNav();void showCurrent()};
 const highlighted=(target,text)=>appendHighlights(target,text,highlightPattern(plan()));
 function updateCert(){
  const i=entries.findIndex(e=>e.certificate||e.blocks?.some(b=>certificateHeading.test(b.text||'')));
  if(i>=0){cert.hidden=false;cert.onclick=()=>selectPage(i);return}
  const companion=files.find(f=>f.path===file.path&&f.id!==file.id&&stem(f.name).replace(/[\s_-]*(?:certificate of completion|signature certificate|audit trail)$/i,'')===stem(file.name)&&/certificate of completion|signature certificate|audit trail/i.test(f.name));
  if(companion){cert.hidden=false;cert.onclick=()=>onChoose(companion)}
 }
 const pageLoads=new Map(),outline=new Map();
 async function loadPdfPage(index){
  if(entries[index]?.loaded)return entries[index];if(pageLoads.has(index))return pageLoads.get(index);
  const promise=(async()=>{
   const page=await pdf.getPage(index+1),content=await page.getTextContent();
   const lines=pdfPageLines(content.items,index+1),first=lines.find(l=>/^(?:article|section|schedule|exhibit|appendix|certificate of completion)\b|^\d+(?:\.\d+)*[.)]?\s+[A-Z]/i.test(l.text)&&l.text.length<125);
   const heading=outline.get(index+1)||first?.text||'Page '+(index+1);
   const parsed=readPdfPage(index+1,lines,new Set([heading.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')]));
   const entry={...parsed,label:heading,heading,num:index+1,loaded:true,certificate:lines.some(l=>certificateHeading.test(l.text))};if(alive()){entries[index]=entry;indexed++}return entry;
  })();pageLoads.set(index,promise);return promise;
 }
 async function showCurrent(){
  if(!alive()||!entries.length)return;
  const seq=++renderSeq;renderTask?.cancel();renderTask=null;
  const i=current;let entry=entries[i];drawNav();
  textMode.setAttribute('aria-pressed',String(mode==='text'));pdfMode.setAttribute('aria-pressed',String(mode==='original'));
  body.replaceChildren();add(body,'p','Loading '+(extension==='pdf'?'page':'section')+'…','cr-note');
  try{
   if(extension==='pdf')entry=await loadPdfPage(i);
   if(!alive()||seq!==renderSeq)return;drawNav();body.replaceChildren();
   if(extension==='pdf'&&(mode==='original'||!entry.text?.trim())){
    if(mode!=='original')add(body,'p','This page has no extractable text. Showing the original scanned page.','cr-note');
    const canvas=add(body,'canvas');canvas.setAttribute('aria-label','Original PDF page '+entry.num);
    const page=await pdf.getPage(entry.num);if(!alive()||seq!==renderSeq)return;
    const original=page.getViewport({scale:1}),width=Math.max(280,body.clientWidth-45),viewport=page.getViewport({scale:Math.min(2,width/original.width)*Math.min(devicePixelRatio||1,1.5)});
    canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.style.width=Math.min(width,original.width*1.5)+'px';
    const job=page.render({canvasContext:canvas.getContext('2d'),viewport});renderTask=job;await job.promise;return;
   }
   add(body,'small',(extension==='pdf'?'PDF page ':'Word section ')+entry.num+' · '+entry.heading,'cr-note');
   const h=add(body,'h2');highlighted(h,entry.heading);
   for(const [blockIndex,b] of entry.blocks.entries()){
    if(b.rows){const wrap=add(body,'div','','cr-tablewrap'),table=add(wrap,'table');for(const cells of b.rows){const tr=add(table,'tr');for(const cell of cells){const td=add(tr,'td');highlighted(td,cell)}}continue}
    if(b.isHeading&&b.text===entry.heading)continue;
    const p=add(body,b.isHeading?'h3':'p');p.dataset.contractBlock=String(blockIndex);if(selectedBlock===blockIndex)p.classList.add('cr-selected-block');highlighted(p,b.text)
   }
   add(body,'p',extension==='pdf'?'Extracted reading view. Check Original PDF for exact layout, signatures and tables.':'Extracted Word reading view. Open the original for exact formatting.','cr-note');
   if(initialExcerpt&&i===Math.max(0,Number(initialPage)-1)&&selectedBlock===initialBlock){const found=entry.blocks.findIndex(b=>b.text&&initialExcerpt.startsWith(b.text.slice(0,Math.min(70,b.text.length))));if(found>=0){selectedBlock=found;body.querySelector('[data-contract-block="'+found+'"]')?.classList.add('cr-selected-block')}initialExcerpt=''}
   if(selectedBlock>=0)body.querySelector('[data-contract-block="'+selectedBlock+'"]')?.scrollIntoView({block:'center',behavior:'smooth'});
  }catch{if(alive()&&seq===renderSeq){body.replaceChildren();add(body,'p','This page could not be rendered. Open the original file in SharePoint.','cr-note')}}
 }
 drawNav();
 try{
  if(!['pdf','docx','png','jpg','jpeg'].includes(extension)){
   toolbar.hidden=true;side.hidden=true;layout.style.gridTemplateColumns='1fr';status.textContent='Original file available';
   add(body,'h2',file.name);add(body,'p','This supporting file format is available in its original Microsoft application. Use Open original to view it.');return
  }
  buffer=await loadBytes(file,signal);if(!alive())return;
  if(['png','jpg','jpeg'].includes(extension)){
   toolbar.hidden=true;side.hidden=true;layout.style.gridTemplateColumns='1fr';objectUrl=URL.createObjectURL(new Blob([buffer],{type:extension==='png'?'image/png':'image/jpeg'}));
   const img=add(body,'img');img.src=objectUrl;img.alt=file.name;status.textContent='Original image';return
  }
  if(extension==='docx'){
   entries=await extractWordSections(buffer);if(!alive())return;complete=true;status.textContent=entries.length+' document sections · Word source';updateCert();
   if(!entries.length){add(body,'p','No readable Word text was found. Open the original.');return}onIndexed?.(entries,entries.length?'Indexed':'Review');selectPage(Math.max(0,Number(initialPage)-1||0),initialBlock);return;
  }
  const lib=await import(PDFJS);if(!alive())return;lib.GlobalWorkerOptions.workerSrc=PDFWORKER;
  task=lib.getDocument({data:new Uint8Array(buffer.slice(0)),isEvalSupported:false});task.onPassword=()=>{void task.destroy().catch(()=>{})};
  pdf=await task.promise;if(!alive())return;
  entries=Array.from({length:pdf.numPages},(_,i)=>({num:i+1,label:'Page '+(i+1),heading:'Page '+(i+1),loaded:false}));
  try{
   const visit=async nodes=>{for(const n of nodes){if(!alive())return;const dest=typeof n.dest==='string'?await pdf.getDestination(n.dest):n.dest;if(Array.isArray(dest)){const t=dest[0],i=Number.isInteger(t)?t:t?await pdf.getPageIndex(t).catch(()=>-1):-1;if(i>=0&&n.title&&!outline.has(i+1))outline.set(i+1,n.title)}await visit(n.items||[])}};
   await visit(await pdf.getOutline()||[]);
  }catch{}
  if(!alive())return;selectPage(Math.max(0,Math.min(pdf.numPages-1,Number(initialPage)-1||0)),initialBlock);
  for(let i=0;i<entries.length&&alive();i++){
   try{await loadPdfPage(i)}catch{if(alive())entries[i]={num:i+1,label:'Page '+(i+1),heading:'Page '+(i+1),loaded:true,text:'',blocks:[]}}
   if(!alive())return;status.textContent='Reading '+indexed+' of '+entries.length+' PDF pages…';
   if(i%3===0||i===entries.length-1){drawNav();updateCert()}
  }
  if(!alive())return;complete=true;status.textContent=entries.length+' PDF pages · '+entries.filter(e=>e.text?.length).length+' pages with searchable text';
  if(word&&!wordFile)word.disabled=!entries.some(e=>e.text?.length);
  onIndexed?.(entries.map(e=>({...e,source:'pdf'})),entries.every(e=>e.text?.trim().length>=30)?'Indexed':'Review');
  drawNav();updateCert();if(search.value.trim()&&initialBlock<0){const first=entries.findIndex(matches);if(first>=0&&!matches(entries[current]))selectPage(first)}
 }catch{
  if(!alive())return;status.textContent='Reader unavailable for this file. The original remains accessible.';
  body.replaceChildren();add(body,'h2',file.name);add(body,'p','This document may be protected, too large, or in an unsupported format. Choose Open original to view it in SharePoint.');
 }
}
