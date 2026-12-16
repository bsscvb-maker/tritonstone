const clean = v => typeof v==='string' || typeof v==='number' ? String(v).trim() : '';
const day = v => {
  const s=clean(v).slice(0,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s) ? s : '';
};
export function snapshot(data,now=Date.now()){
  const time=Date.parse(data?.refreshedUtc);
  if(data?.schema!==1 || !Number.isFinite(time) || time>now+300000 || !data.assets || typeof data.assets!=='object' || Array.isArray(data.assets)) throw Error('Invalid Dell snapshot');
  const records=new Map();
  for(const [key,r] of Object.entries(data.assets)){
    if(!/^[A-Z0-9]{7}$/.test(key)||clean(r?.serviceTag).toUpperCase()!==key||r.invalid||r.duplicated||
      ![r.entitlements,r.components].every(a=>Array.isArray(a)&&a.every(x=>x&&typeof x==='object'&&!Array.isArray(x))))continue;
    records.set(key,r);
  }
  if(!records.size)throw Error('No verified Dell tags');
  return {records,time,stale:now-time>16*86400000};
}
export function summarize(r){
  const groups=[
    ['Processor',/^(?:\d+\w* Gen )?(?:Intel.*Core|AMD Ryzen)/i],
    ['Memory',/^\d+\s*GB.*(?:DDR|DIMM)/i],
    ['Storage',/^\d+(?:\.\d+)?\s*(?:TB|GB).*(?:NVMe|SSD|hard drive)/i],
    ['Display',/\d{3,4}\s*x\s*\d{3,4}/i],
    ['Wireless',/Wi-Fi.*(?:AX|BE|AC)\d/i],
    ['Battery',/\d+[- ]cell.*\d+\s*Wh/i],
    ['Power adapter',/\d+\s*W.*adapter/i],
    ['Operating system',/^Windows (?:10|11) (Pro|Home|Enterprise)/i],
    ['Graphics',/^(Integrated |Discrete )?.*(?:Iris Xe|UHD Graphics|GeForce|Radeon)/i]
  ];
  const items=[...new Set(r.components.map(c=>clean(c.itemDescription)).filter(Boolean))];
  return groups.map(([name,pattern])=>[name,items.filter(i=>pattern.test(i)).join(' · ')]).filter(([,value])=>value);
}
export function serviceEnd(r){
  return (r?.entitlements||[]).filter(e=>/onsite|on.site|return to depot|basic hardware|prosupport|premium support/i.test(clean(e.serviceLevelDescription)) &&
    !/accidental|battery|keep your|data recovery/i.test(clean(e.serviceLevelDescription)) &&
    day(e.startDate)&&day(e.startDate)<=day(e.endDate)).map(e=>day(e.endDate)).sort().at(-1);
}
export function presentDell(body,r,info,node,details){
  const fields=[['Model',clean(r.productLineDescription)],['Ship date',day(r.shipDate)],['Product family',clean(r.productFamily)],['Product line',clean(r.productLobDescription)]].filter(a=>a[1]);
  body.append(node('p',(info.stale?'Last known record · refresh overdue · ':'Dell TechDirect · ')+new Date(info.time).toLocaleString()));
  details(body,'Factory configuration',[...fields,...summarize(r)]);
  body.append(node('p','As shipped by Dell. Later upgrades may differ.'));
  details(body,'Service coverage ('+r.entitlements.length+')',r.entitlements.map(e=>[clean(e.serviceLevelDescription)||clean(e.serviceLevelCode)||'Service', [day(e.startDate)||'Unknown',day(e.endDate)||'Unknown'].join(' – ')]));
  const panel=node('details'),title=node('summary','All component records ('+r.components.length+')'),search=node('input'),list=node('div');
  search.type='search';search.placeholder='Search parts, descriptions or item numbers';search.setAttribute('aria-label',search.placeholder);
  search.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault()});
  const render=()=>{
    list.replaceChildren();
    const rows=r.components.map(c=>[clean(c.partNumber)||'Part number unavailable',[clean(c.partDescription),clean(c.itemDescription),clean(c.itemNumber||c.itemnumber),clean(c.partQuantity)&&'Qty '+clean(c.partQuantity)].filter(Boolean).join(' · ')])
      .filter(row=>row.join(' ').toLowerCase().includes(search.value.trim().toLowerCase()));
    if(rows.length)details(list,rows.length+' matching records',rows);
    else list.append(node('p','No matching parts.'));
  };
  search.addEventListener('input',render);panel.addEventListener('toggle',()=>{if(panel.open)render()});
  panel.append(title,search,list);body.append(panel);
}
