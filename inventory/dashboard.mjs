const categories = ['Slabs', 'Allied', 'Marketing Materials', 'Sinks', 'Tile', 'Tooling', 'Van 1', 'Van 2'];
const usd = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', maximumFractionDigits:0});
const money = n => usd.format(Math.abs(n));
const dollars = n => (n < 0 ? '−' : '') + money(n);
const rate = (n, digits=2) => (n*100).toFixed(digits) + '%';
const points = n => (n < 0 ? '−' : n > 0 ? '+' : '') + Math.abs(n*100).toFixed(2) + ' pp';
const average = values => values.reduce((a,b) => a+b, 0)/values.length;
const sum = values => values.reduce((a,b) => a+b, 0);
const validRate = value => typeof value === 'number' && value >= 0 && value <= 1;
const tuple = values => Array.isArray(values) && values.length === 3 && values.every(v => v === null || Number.isFinite(v));

export function analyze(snapshot) {
  const compare = [];
  const audit = [];
  const clean = {};
  for (const year of [2025, 2026]) {
    const rows = snapshot?.years?.[year];
    if (snapshot.version !== 1 || !Array.isArray(rows) || rows.length > 200) throw Error('Invalid inventory snapshot.');
    if (rows.some(row => !/^[A-Z0-9 */-]{1,24}$/.test(row.code) || !/^[A-Z]{1,3}$/.test(row.column) ||
        !(row.date === null || /^\d{4}-\d{2}-\d{2}$/.test(row.date)) || !tuple(row.total) ||
        !Array.isArray(row.detail) || row.detail.length !== 8 || !row.detail.every(tuple))) throw Error('Invalid inventory rows.');
    clean[year] = new Map();
    const signatures = new Map();
    for (const row of rows) {
      if (row.total[2] > 0 && validRate(row.total[2])) {
        const signature = JSON.stringify([row.total.map(n=>n===null?null:+n.toFixed(7)), row.detail.map(t=>t.map(n=>n===null?0:+n.toFixed(7)))]);
        const codes = signatures.get(signature) || [];
        codes.push(row.code);
        signatures.set(signature, codes);
      }
    }
    const duplicates = new Map([...signatures.values()].filter(c=>new Set(c).size>1).flatMap(c=>c.map(code=>[code,c.join(' / ')])));
    for (const row of rows) {
      const {code,column,total,detail,date} = row;
      let issue = '';
      if (rows.filter(r=>r.code===code).length > 1) issue = 'Duplicate branch label. Verify the branch identity.';
      else if (duplicates.has(code)) issue = 'Matching figure set across ' + duplicates.get(code) + '. Confirm the source report.';
      else if (total.every(n=>n === 0 || n === null) && detail.flat().every(n=>n === 0 || n === null)) issue = 'No reported count results.';
      else if (!validRate(total[1]) || !validRate(total[2])) issue = 'Reported total percentage is outside 0–100% or missing. Verify source.';
      else if (total[0] === null) issue = 'Missing net adjustment.';
      else if (Math.abs(sum(detail.map(r=>r[0] ?? 0))-total[0]) > .05) issue = 'Category adjustments do not reconcile to the reported total.';
      if (issue) audit.push({year, code, column, issue});
      else clean[year].set(code, row);
    }
  }
  for (const code of [...new Set([...clean[2025].keys(), ...clean[2026].keys()])].sort()) {
    const prior = clean[2025].get(code);
    const current = clean[2026].get(code);
    if (prior && current) compare.push({code, prior, current, delta:current.total[2]-prior.total[2]});
    else audit.push({year:prior?2025:2026, code, column:(prior||current).column, issue:'No eligible same-code counterpart in the other year.'});
  }
  if (!compare.length) throw Error('There are no comparable branch pairs in this snapshot.');
  const category = categories.map((label, index) => {
    const pairs = compare.map(r => [r.prior.detail[index], r.current.detail[index]])
      .filter(pair => pair.every(t=>validRate(t[2]) && (t[2]!==0 || t[0]!==0 || t[1]!==0)));
    const previous = average(pairs.map(p=>p[0][2]));
    const current = average(pairs.map(p=>p[1][2]));
    return {label,index,previous,current,delta:current-previous,count:pairs.length};
  });
  const yearly = ['prior','current'].map(key => ({
    accuracy:average(compare.map(r=>r[key].total[2])),
    inventory:average(compare.map(r=>r[key].total[1])),
    dollars:sum(compare.map(r=>r[key].total[0])),
    magnitude:sum(compare.map(r=>Math.abs(r[key].total[0])))
  }));
  return {compare, audit, category, yearly, coverage:[clean[2025].size,clean[2026].size]};
}

function el(tag, value, className) {
  const item = document.createElement(tag);
  if (value !== undefined) item.textContent = value;
  if (className) item.className = className;
  return item;
}
function append(parent, ...children) { parent.append(...children); return parent; }
function panel(title, subtitle) {
  const box = append(el('article', undefined, 'inv-panel'),el('h2',title));
  if (subtitle) box.append(el('p',subtitle,'inv-muted'));
  return box;
}
function table(headers, rows) {
  const t = el('table');
  const head = el('tr');
  headers.forEach(label=>{const heading=el('th',label); heading.scope='col'; head.append(heading);});
  t.append(append(el('thead'),head));
  const body = el('tbody');
  rows.forEach(items=>body.append(append(el('tr'),...items.map(value=>append(el('td'),value instanceof Node?value:el('span',value))))));
  return append(el('div',undefined,'inv-table'),append(t,body));
}
function signed(value, text) {
  return el('span',text,value > 0 ? 'inv-up' : value < 0 ? 'inv-down' : '');
}
export function drawInventory(target, snapshot) {
  const {compare,audit,category,yearly:[prior,current]}=analyze(snapshot);
  const report = el('div',undefined,'inventory-report');
  const toolbar = el('div',undefined,'inv-toolbar');
  const print = el('button','Print / Save PDF');
  print.onclick=()=>window.print();
  toolbar.append(print);
  const hero = append(el('header',undefined,'inv-hero'), el('div','TRITON STONE GROUP  /  OPERATIONS','inv-brand'),
    el('h1','Inventory Count Review'),
    el('p','2025 vs. 2026  ·  Executive briefing for Jeff Horn'),
    el('strong',compare.length+' comparable branches'));
  hero.append(toolbar);
  report.append(hero);
  const delta=current.accuracy-prior.accuracy;
  const improved=compare.filter(r=>r.delta>0.00005).length;
  const declined=compare.filter(r=>r.delta< -0.00005).length;
  const riskiest=[...compare].sort((a,b)=>a.current.total[2]-b.current.total[2])[0];
  const worse=[...compare].sort((a,b)=>a.delta-b.delta)[0];
  const biggest=[...compare].sort((a,b)=>Math.abs(b.current.total[0])-Math.abs(a.current.total[0]))[0];
  const loss=[...category].filter(c=>c.count).sort((a,b)=>a.delta-b.delta)[0];
  const concentration=Math.abs(biggest.current.total[0])/current.magnitude;
  function card(label,value,caption,trend) {
    return append(el('article',undefined,'inv-stat'),el('span',label,'inv-muted'),el('strong',value),
      trend===undefined?el('span',caption,'inv-muted'):signed(trend,caption));
  }
  report.append(append(el('div',undefined,'inv-kpis'),
    card('Line / SKU accuracy',rate(current.accuracy),rate(prior.accuracy)+' in 2025 · '+points(delta),delta),
    card('Average net inventory %',rate(current.inventory,3),rate(prior.inventory,3)+' in 2025 · '+points(current.inventory-prior.inventory),current.inventory-prior.inventory),
    card('Net adjustment',dollars(current.dollars),dollars(prior.dollars)+' in 2025'),
    card('Absolute branch net adjustments',money(current.magnitude),money(prior.magnitude)+' in 2025')));
  const briefs=panel('Where to focus');
  const insight=(title,body)=>append(el('div',undefined,'inv-insight'),el('h3',title),el('p',body));
  briefs.append(append(el('div',undefined,'inv-insights'),
    insight('Accuracy '+(delta>=0?'rose':'fell')+' '+Math.abs(delta*100).toFixed(2)+' points',
      improved+' branches improved and '+declined+' declined. '+worse.code+' had the largest decline ('+points(worse.delta)+').'),
    insight(biggest.code+' leads the dollar review',
      dollars(biggest.current.total[0])+' net adjustment in 2026, '+rate(concentration,0)+' of the matched cohort’s absolute branch net adjustments.'),
    insight(riskiest.code+' has the lowest 2026 accuracy',
      rate(riskiest.current.total[2])+' line/SKU accuracy. '+(loss?loss.label+' had the '+(loss.delta<0?'largest category decline':'smallest category gain')+' ('+points(loss.delta)+').':''))));
  briefs.append(el('p',
    'Absolute branch net adjustments fell '+rate(1-current.magnitude/prior.magnitude,1)+
    ', while the signed net moved from '+dollars(prior.dollars)+' to '+dollars(current.dollars)+
    '. Review the direction and concentration of adjustments alongside accuracy.','inv-muted'));
  report.append(briefs);
  const viz=panel('Accuracy by inventory category','Average of branches with a usable count for that category in both years.');
  const legend=append(el('div',undefined,'inv-legend'),el('span','2025'),el('span','2026'));
  viz.append(legend);
  for (const r of category) {
    if (!r.count) continue;
    const bars=el('div',undefined,'inv-bars');
    for(const [year,value] of [[2025,r.previous],[2026,r.current]]) {
      const track=el('div',undefined,'inv-track');
      const bar=el('span',undefined,year===2026?'inv-new':'inv-old');
      bar.style.width=rate(value);
      track.append(bar);
      bars.append(append(el('div',undefined,'inv-barline'),track,el('span',rate(value,1))));
      bar.setAttribute('aria-label',year+' '+rate(value));
    }
    viz.append(append(el('div',undefined,'inv-chart-row'),append(el('div'),el('strong',r.label),el('small',r.count+' matched')),bars,signed(r.delta,points(r.delta))));
  }
  report.append(viz);
  const branches=panel('Branch scorecard','Select a branch for category detail and count dates.');
  const control=el('div',undefined,'inv-controls');
  const filter=el('input');filter.type='search';filter.placeholder='Find a branch';filter.setAttribute('aria-label','Find a branch');
  const sort=el('select');sort.setAttribute('aria-label','Sort branches');
  for(const option of ['Lowest 2026 accuracy','Largest accuracy decline','Largest 2026 adjustment','Branch code']) sort.append(el('option',option));
  control.append(filter,sort);
  const listing=el('div');
  const detail=el('div',undefined,'inv-detail');detail.hidden=true;
  function drawBranch(row) {
    detail.hidden=false;
    detail.replaceChildren(el('h3',row.code+' category detail'),el('p',(row.prior.date??'Date unavailable')+' vs. '+(row.current.date??'Date unavailable'),'inv-muted'),
      table(['Category','2025 net adj.','2026 net adj.','2025 accuracy','2026 accuracy'],
        categories.map((label,i)=>[label,...[row.prior,row.current].map(r=>r.detail[i][0]===null?'—':dollars(r.detail[i][0])),
          ...[row.prior,row.current].map(r=>validRate(r.detail[i][2])?rate(r.detail[i][2]):'—')])));
    detail.querySelector('h3').tabIndex=-1;
    detail.querySelector('h3').focus();
  }
  function drawBranches() {
    const orders=[(a,b)=>a.current.total[2]-b.current.total[2],(a,b)=>a.delta-b.delta,
      (a,b)=>Math.abs(b.current.total[0])-Math.abs(a.current.total[0]),(a,b)=>a.code.localeCompare(b.code)];
    const rows=compare.filter(r=>r.code.includes(filter.value.trim().toUpperCase())).sort(orders[sort.selectedIndex]);
    listing.replaceChildren(rows.length ? table(['Branch','2025 accuracy','2026 accuracy','Change','2025 net adj.','2026 net adj.'],
      rows.map(row=>{
        const open=el('button',row.code,'inv-branch');
        open.onclick=()=>drawBranch(row);
        return [open,rate(row.prior.total[2]),rate(row.current.total[2]),signed(row.delta,points(row.delta)),dollars(row.prior.total[0]),dollars(row.current.total[0])];
      })) : el('p','No matching branches.'));
  }
  filter.oninput=drawBranches;sort.onchange=drawBranches;drawBranches();
  branches.append(control,listing,detail);
  report.append(branches);
  const methodology=panel('Coverage & methodology');
  const exceptions=el('details');
  exceptions.append(el('summary',audit.length+' workbook entries to review'),table(['Year','Branch','Column','Reason'],audit.map(r=>[String(r.year),r.code,r.column,r.issue])));
  methodology.append(el('p','Source: the supplied 2025 and 2026 Net Value, Percentage, and Accuracy by Type by Location workbooks, Sheet1. Headline metrics use the same eligible branch codes in both years. Accuracy and inventory percentages are equal-weight branch averages because the masters do not include line-count or inventory-value denominators. Net adjustments are signed. Absolute branch net adjustments sum branch-level magnitudes and can still contain offsets within a branch. Figures are count snapshots on the dates shown in the source. All-zero category rows are excluded from category averages. Branch codes are matched as written after trimming spaces.'),
    el('p','The comparison pauses ambiguous branch labels, repeated report values, missing results, invalid rates and unreconciled net totals. Confirm these exceptions against the original branch reports before using them in a company-wide rollup.'),exceptions);
  report.append(methodology);
  target.replaceChildren(report);
}

export async function mountInventory(view, signal, getToken, root) {
  const style=el('link');style.rel='stylesheet';style.href=new URL('inventory/dashboard.css',root);
  const controls=el('div',undefined,'inv-setup');
  const result=el('div');
  const message=el('p','Loading the private inventory comparison…');message.setAttribute('role','status');
  const settings=el('details');
  const label=el('label','Comparison snapshot JSON');
  const input=el('textarea');input.rows=4;input.placeholder='Paste snapshot JSON';
  label.append(input);
  const save=el('button','Save to private OneDrive','primary');
  const fileLabel=el('label','Open a snapshot file');
  const file=el('input');file.type='file';file.accept='.json,application/json';
  fileLabel.append(file);
  settings.append(el('summary','Manage comparison data'),label,save,fileLabel);
  controls.append(message,settings);
  view.append(style,result,controls);
  const endpoint='https://graph.microsoft.com/v1.0/me/drive/root:/'+['Triton Management Portal','_System Administration','inventory-comparison.json'].map(encodeURIComponent).join('/');
  let etag=null;
  let loaded=false;
  const get=(url,options)=>fetch(url,{cache:'no-store',referrerPolicy:'no-referrer',signal,...options});
  const ready=snapshot=>drawInventory(result,snapshot);
  file.onchange=async()=>{
    try { if(file.files[0]) {ready(JSON.parse(await file.files[0].text()));message.textContent='Local preview. Save a snapshot to OneDrive to reopen it from another device.';} }
    catch(error){message.textContent=error.message;}
  };
  save.onclick=async()=>{
    save.disabled=true;
    try {
      const snapshot=JSON.parse(input.value);
      analyze(snapshot);
      const token=await getToken(true);
      const response=await get(endpoint+':/content',{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',
        ...(etag?{'If-Match':etag}:{'If-None-Match':'*'})},body:JSON.stringify(snapshot)});
      if (!response.ok) throw Error(response.status===412?'A saved comparison already exists or changed. Reload before replacing it.':'OneDrive could not save the snapshot ('+response.status+').');
      etag=(await response.json()).eTag;
      ready(snapshot);input.value='';settings.open=false;message.textContent='Comparison saved in your private work OneDrive.';
    } catch(error){if(!signal.aborted)message.textContent=error.message;}
    finally{save.disabled=!loaded;}
  };
  save.disabled=true;
  try {
    const token=await getToken();
    const response=await get(endpoint,{headers:{Authorization:'Bearer '+token}});
    if(response.status===404){loaded=true;settings.open=true;message.textContent='No saved inventory comparison yet. Load the prepared snapshot below.';return;}
    if(!response.ok) throw Error('OneDrive could not open the inventory comparison ('+response.status+').');
    const metadata=await response.json();
    etag=metadata.eTag;
    const download=new URL(metadata['@microsoft.graph.downloadUrl']);
    if(download.protocol!=='https:') throw Error('Unexpected OneDrive download address.');
    const data=await get(download,{credentials:'omit'});
    if(!data.ok) throw Error('OneDrive could not download the inventory comparison.');
    ready(await data.json());loaded=true;message.textContent='Private OneDrive snapshot';
  } catch(error){if(!signal.aborted)message.textContent=error.message;}
  finally{save.disabled=!loaded;}
}
