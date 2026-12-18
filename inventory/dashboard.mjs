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
function compactMoney(v) {
  return (v<0?'−':v>0?'+':'')+'$'+(Math.abs(v)/1000).toFixed(Math.abs(v)%1000===0?0:1)+'k';
}

function movementWaterfall(prior,current,negative,positive) {
  const chart=panel('What drove the dollar swing','Signed net adjustments across the same branches');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 460 238');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',`2025 net ${dollars(prior)}. Negative branch totals changed by ${dollars(negative)}. Positive offsets changed by ${dollars(positive)}. 2026 net ${dollars(current)}.`);
  function mark(tag,attrs,label) {
    const item=document.createElementNS(svg.namespaceURI,tag);
    for(const [name,value] of Object.entries(attrs)) item.setAttribute(name,value);
    if(label!==undefined)item.textContent=label;
    svg.append(item);
  }
  const stages=[
    [0,prior,'2025 net','inv-water-start'],
    [prior,prior+negative,'Negative totals',negative<0?'inv-water-loss':'inv-water-gain'],
    [prior+negative,current,'Positive offsets',positive<0?'inv-water-loss':'inv-water-gain'],
    [0,current,'2026 net','inv-water-end']
  ];
  const values=stages.flatMap(([a,b])=>[a,b]);
  const lo=Math.min(...values),hi=Math.max(...values);
  const scale=value=>30+(hi-value)*140/(hi-lo||1);
  for(const tick of [...new Set([0,lo,hi])]) {
    const y=scale(tick);
    mark('line',{x1:63,x2:449,y1:y,y2:y,class:'inv-water-grid'});
    mark('text',{x:55,y:y+4,'text-anchor':'end',class:'inv-chart-text'},tick===0?'$0':compactMoney(tick));
  }
  stages.forEach(([a,b,label,kind],i)=>{
    const x=83+i*95, midpoint=x+32, upper=Math.min(scale(a),scale(b)), lower=Math.max(scale(a),scale(b));
    if(i<3)mark('line',{x1:x+64,x2:x+95,y1:scale(b),y2:scale(b),class:'inv-water-connector'});
    mark('rect',{x,y:upper,width:64,height:Math.max(1,lower-upper),rx:5,class:kind});
    mark('text',{x:midpoint,y:Math.min(185,lower+16),'text-anchor':'middle',class:'inv-chart-value'},compactMoney(b-a));
    mark('text',{x:midpoint,y:217,'text-anchor':'middle',class:'inv-chart-text'},label);
  });
  chart.append(svg,el('p', 'The middle bars show the two movements that reconcile the 2025 net to the 2026 net.','inv-muted'));
  return chart;
}

function branchMap(rows,openBranch) {
  const chart=panel('Which branches need a second look?','Each dot is a matched branch. Select a dot for the exact changes.');
  const xMax=Math.ceil(Math.max(...rows.map(r=>Math.abs(r.delta*100)),1)/5)*5;
  const yMax=Math.ceil(Math.max(...rows.map(r=>Math.abs(r.move)),1000)/10000)*10000;
  const selected=el('div',undefined,'inv-map-readout');selected.setAttribute('aria-live','polite');
  const map=el('div',undefined,'inv-map');
  const plot=el('div',undefined,'inv-map-plot');
  plot.setAttribute('role','group');plot.setAttribute('aria-label','Branch accuracy versus signed dollar change');
  const prominent=new Set([
    [...rows].sort((a,b)=>a.delta-b.delta)[0].code,
    ...[...rows].sort((a,b)=>a.move-b.move).slice(0,2).map(r=>r.code)
  ]);
  const choose=row=>{
    const inspect=el('button','Inspect '+row.code,'inv-branch');inspect.onclick=()=>openBranch(row.code);
    selected.replaceChildren(append(el('div'),el('strong',row.code),el('span',points(row.delta)+' accuracy · '+dollars(row.move)+' net change')),inspect);
    plot.querySelectorAll('button').forEach(dot=>dot.setAttribute('aria-pressed',String(dot.dataset.branch===row.code)));
  };
  for(const row of rows){
    const dot=el('button',undefined,'inv-map-dot '+(row.move<0?'inv-map-adverse':'inv-map-favorable'));
    dot.dataset.branch=row.code;
    dot.style.left=(50+row.delta*100/xMax*46)+'%';
    dot.style.top=(50-row.move/yMax*44)+'%';
    dot.setAttribute('aria-label',row.code+', '+points(row.delta)+' accuracy, '+dollars(row.move)+' net change');
    dot.title=row.code+' · '+points(row.delta)+' · '+dollars(row.move);
    if(prominent.has(row.code))dot.append(el('span',row.code));
    dot.onclick=()=>choose(row);plot.append(dot);
  }
  const xAxis=append(el('div',undefined,'inv-map-axis'),el('span','−'+xMax+' pp'),el('span','0'),el('span','+'+xMax+' pp'));
  const yAxis=append(el('div',undefined,'inv-map-y'),el('span',compactMoney(yMax)),el('span','$0'),el('span',compactMoney(-yMax)));
  map.append(yAxis,plot,xAxis);
  chart.append(el('small','Vertical · Net adjustment change','inv-muted'),map,
    el('p','Horizontal · Line/SKU accuracy change','inv-map-caption'),selected);
  choose([...rows].sort((a,b)=>a.move-b.move)[0]);
  return chart;
}

export function drawInventory(target, snapshot) {
  const {compare,audit,category,yearly:[prior,current]}=analyze(snapshot);
  const rows=compare.map(r=>({...r,move:r.current.total[0]-r.prior.total[0]}));
  const delta=current.accuracy-prior.accuracy;
  const changes=[...rows].sort((a,b)=>a.delta-b.delta);
  const moneyChanges=[...rows].sort((a,b)=>a.move-b.move);
  const allCodes=[...new Set([2025,2026].flatMap(y=>snapshot.years[y].map(r=>r.code)))].sort();
  const report=el('div',undefined,'inventory-report inv-flow');
  const hero=append(el('div',undefined,'inv-hero inv-editorial'),el('div','TRITON STONE GROUP  /  OPERATIONS','inv-brand'),
    el('h1','Inventory performance'),el('p','2025 vs. 2026 · Executive review for Jeff Horn'),
    el('strong',rows.length+' matched branches'));
  const print=el('button','Print overview');print.onclick=()=>{show('Overview');window.print();};
  hero.append(append(el('div',undefined,'inv-toolbar'),print));
  report.append(hero);

  const nav=el('nav',undefined,'inv-flow-nav');nav.setAttribute('aria-label','Inventory report sections');
  const panels={};
  const buttons={};
  for(const key of ['Overview','Branches','Categories','Audit history','Data checks']) {
    const button=el('button',key);button.onclick=()=>show(key);buttons[key]=button;nav.append(button);
    panels[key]=el('div',undefined,'inv-flow-body');
  }
  function show(key, focus=false) {
    for(const name of Object.keys(panels)) {
      panels[name].hidden=name!==key;
      if(name===key) buttons[name].setAttribute('aria-current','page');
      else buttons[name].removeAttribute('aria-current');
    }
    if(focus) nav.scrollIntoView({block:'start'});
  }
  report.append(nav,...Object.values(panels));

  function jump(label,page) {
    const button=el('button',label,'inv-branch');button.onclick=()=>show(page,true);return button;
  }
  const overview=panels.Overview;
  const headline=panel('What changed this year');
  headline.append(el('p','The same '+rows.length+' branches are used for both years. The accuracy figures give each branch equal weight. Dollar adjustments retain their signs.'));
  const metrics=el('div',undefined,'inv-flow-metrics');
  function metric(label,previous,now,change,explain,score) {
    const foot=el('strong',change,score<0?'inv-down':score>0?'inv-up':'');
    return append(el('article',undefined,'inv-flow-metric'),el('h3',label),
      append(el('div',undefined,'inv-flow-years'),append(el('div'),el('small','2025'),el('strong',previous)),
        append(el('div'),el('small','2026'),el('strong',now))),foot,el('p',explain,'inv-muted'));
  }
  metrics.append(metric('Average line / SKU accuracy',rate(prior.accuracy),rate(current.accuracy),points(delta),'Share of counted lines or SKUs requiring no adjustment, averaged across branches.',delta),
    metric('Signed net adjustment',dollars(prior.dollars),dollars(current.dollars),dollars(current.dollars-prior.dollars)+' change','Positive and negative branch adjustments offset each other.',current.dollars-prior.dollars),
    metric('Absolute branch net adjustments',money(prior.magnitude),money(current.magnitude),money(current.magnitude-prior.magnitude)+(current.magnitude<=prior.magnitude?' lower':' higher'),'Adds the size of each branch’s net adjustment before branches offset each other.',prior.magnitude-current.magnitude));
  headline.append(metrics);overview.append(headline);
  const shifts=['prior','current'].map(key=>[sum(rows.map(r=>Math.min(0,r[key].total[0]))),sum(rows.map(r=>Math.max(0,r[key].total[0])))]);
  const positive=shifts[1][1]-shifts[0][1], negative=shifts[1][0]-shifts[0][0];
  overview.append(append(el('div',undefined,'inv-visual-grid'),
    movementWaterfall(prior.dollars,current.dollars,negative,positive),branchMap(rows,openBranch)));

  const actions=panel('Where to look first');
  const actionGrid=el('div',undefined,'inv-insights');
  const largest=moneyChanges[0], lowest=changes[0];
  function action(row,title,evidence,followup) {
    const button=el('button','Inspect '+row.code,'inv-branch');button.onclick=()=>openBranch(row.code);
    return append(el('article',undefined,'inv-insight'),el('strong',row.code,'inv-code'),el('h3',title),el('p',evidence),el('p',followup,'inv-muted'),button);
  }
  const driver=categories.map((label,i)=>({label,i,move:(largest.current.detail[i][0]??0)-(largest.prior.detail[i][0]??0)})).sort((a,b)=>a.move-b.move)[0];
  const accuracyDrivers=categories.map((label,i)=>({label,from:lowest.prior.detail[i][2],to:lowest.current.detail[i][2]}))
    .filter(x=>validRate(x.from)&&validRate(x.to)&&x.to>0).sort((a,b)=>(a.to-a.from)-(b.to-b.from)).slice(0,2);
  actionGrid.append(action(largest,'Largest negative dollar swing',dollars(largest.move)+' net change. '+driver.label+' contributed '+dollars(driver.move)+'. Overall accuracy moved '+points(largest.delta)+'.','Review the largest '+driver.label+' adjustments by SKU.'),
    action(lowest,'Largest accuracy decline',rate(lowest.prior.total[2])+' to '+rate(lowest.current.total[2])+'. '+accuracyDrivers.map(d=>d.label+' '+rate(d.from)+' to '+rate(d.to)).join(' · ')+'.','Start with these categories when reviewing count exceptions.'));
  const bridge=panel('Why the net moved','Two components explain the difference between years.');
  bridge.append(table(['Component','2025','2026','Change'],[
    ['Positive branch totals',dollars(shifts[0][1]),dollars(shifts[1][1]),dollars(positive)],
    ['Negative branch totals',dollars(shifts[0][0]),dollars(shifts[1][0]),dollars(negative)],
    ['Signed net',dollars(prior.dollars),dollars(current.dollars),dollars(current.dollars-prior.dollars)]]));
  actions.append(actionGrid);overview.append(actions,bridge);
  const coverage=panel('Comparison coverage');
  coverage.append(el('p',rows.length+' matched branch codes from '+snapshot.years[2025].length+' source columns in 2025 and '+snapshot.years[2026].length+' in 2026.'),jump('Review data checks','Data checks'));
  overview.append(coverage);

  const branches=panel('Branch scorecard','Compare matched branches or switch to all branch codes. Select a branch to see its category values, count dates and source columns.');
  const query=el('input');query.type='search';query.placeholder='Find a branch';query.setAttribute('aria-label','Find a branch');
  const sort=el('select');sort.setAttribute('aria-label','Sort branches');
  ['Largest accuracy decline','Lowest 2026 accuracy','Largest negative dollar swing','Branch code'].forEach(label=>sort.append(el('option',label)));
  const population=el('select');population.setAttribute('aria-label','Branch coverage');
  ['Matched branches','All branch codes'].forEach(label=>population.append(el('option',label)));
  const listing=el('div');
  const detail=panel('Branch details');detail.hidden=true;detail.classList.add('inv-flow-detail');
  function fmt(value,index) {
    if(value===null || value===undefined) return '—';
    if(index===0) return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(value);
    return validRate(value)?rate(value,index===1?3:2):'Verify source';
  }
  function sourceRows(code,year) {return snapshot.years[year].filter(r=>r.code===code);}
  function openBranch(code) {
    show('Branches');
    const paired=rows.find(r=>r.code===code);
    const sections=[2025,2026].flatMap(year=>sourceRows(code,year).map(r=>({year,...r})));
    detail.hidden=false;
    detail.replaceChildren(el('h2',code+' · category detail'),
      el('p',sections.map(r=>r.year+' · '+(r.date??'date unavailable')+' · column '+r.column).join('  |  '),'inv-muted'),
      el('p',paired?'Matched year-over-year comparison.':'Source figures shown for review. This branch is outside the headline comparison.'),
      table(['Metric',...sections.map(r=>r.year+' · '+r.column)],['Net adjustment','Net adjustment % of inventory','Line / SKU accuracy'].map((label,i)=>[label,...sections.map(r=>fmt(r.total[i],i))])),
      table(['Category',...sections.flatMap(r=>[r.year+' net',r.year+' inv. %',r.year+' accuracy'])],
        categories.map((label,i)=>[label,...sections.flatMap(r=>r.detail[i].map(fmt))])));
    detail.querySelector('h2').tabIndex=-1;detail.querySelector('h2').focus({preventScroll:true});
    detail.scrollIntoView({block:'start'});
  }
  function drawBranches() {
    const term=query.value.trim().toUpperCase();
    const byCode=(a,b)=>a.code.localeCompare(b.code);
    const order=[(a,b)=>a.delta-b.delta,(a,b)=>a.current.total[2]-b.current.total[2],(a,b)=>a.move-b.move,byCode][sort.selectedIndex];
    const ranked=rows.filter(r=>r.code.includes(term)).sort(order);
    const list=ranked.map(row=>[row.code,rate(row.prior.total[2]),rate(row.current.total[2]),points(row.delta),dollars(row.prior.total[0]),dollars(row.current.total[0]),dollars(row.move)]);
    if(population.selectedIndex===1) {
      list.push(...allCodes.filter(code=>code.includes(term)&&!rows.some(r=>r.code===code)).map(code=>[code,'—','—','Outside matched set','—','—','—']));
    }
    listing.replaceChildren(list.length?table(['Branch','2025 accuracy','2026 accuracy','Accuracy change','2025 net','2026 net','Net change'],list.map(([code,...values])=>{
      const button=el('button',code,'inv-branch');button.onclick=()=>openBranch(code);return [button,...values];
    })):el('p','No matching branches.'));
  }
  query.oninput=drawBranches;sort.onchange=drawBranches;population.onchange=drawBranches;
  drawBranches();branches.append(append(el('div',undefined,'inv-controls'),query,sort,population),listing);
  panels.Branches.append(detail,branches);

  const cat=panel('Category accuracy','Each category uses its own matched set. A branch contributes only if that category has a usable result in both years.');
  const legend=append(el('div',undefined,'inv-legend'),el('span','2025'),el('span','2026'));cat.append(legend);
  const set=category.filter(r=>r.count).sort((a,b)=>a.delta-b.delta);
  for(const row of set) {
    const bars=el('div',undefined,'inv-bars');
    for(const [year,value] of [[2025,row.previous],[2026,row.current]]) {
      const fill=el('span',undefined,year===2026?'inv-new':'inv-old');fill.style.width=rate(value);
      bars.append(append(el('div',undefined,'inv-barline'),append(el('div',undefined,'inv-track'),fill),el('span',rate(value,1))));
    }
    cat.append(append(el('div',undefined,'inv-chart-row'),append(el('div'),el('strong',row.label),el('small',row.count+' matched branches')),bars,signed(row.delta,points(row.delta))));
  }
  panels.Categories.append(cat);

  const history=panel('Historical count results','Reported master-workbook rows, including entries excluded from the matched executive comparison. A reported count date is not evidence of financial sign-off.');
  const historyYear=el('select');historyYear.setAttribute('aria-label','Historical results year');
  ['All years','2025','2026'].forEach(v=>historyYear.append(el('option',v)));
  const historySearch=el('input');historySearch.type='search';historySearch.placeholder='Search branch code';historySearch.setAttribute('aria-label','Historical branch search');
  const historyRows=el('div');
  function drawHistory(){
    const years=historyYear.value==='All years'?[2025,2026]:[Number(historyYear.value)];
    const matches=years.flatMap(year=>snapshot.years[year].map(r=>({...r,year}))).filter(r=>r.code.includes(historySearch.value.trim().toUpperCase())).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||a.code.localeCompare(b.code));
    historyRows.replaceChildren(matches.length?table(['Year','Reported date','Branch','Source column','SKU accuracy','Net adjustment','Review status'],matches.map(r=>{
      const b=el('button',r.code,'inv-branch');b.onclick=()=>openBranch(r.code);
      const issue=audit.find(a=>a.year===r.year&&a.code===r.code&&a.column===r.column);
      return [String(r.year),r.date||'Not reported',b,r.column,fmt(r.total[2],2),fmt(r.total[0],0),issue?issue.issue:'Eligible in matched comparison'];
    })):el('p','No matching source rows.'));
  }
  historyYear.onchange=drawHistory;historySearch.oninput=drawHistory;
  history.append(append(el('div',undefined,'inv-controls'),historyYear,historySearch),historyRows,el('p','Use the Inventory source archive for earlier or supporting original reports. Records outside 2025–2026 are not included in these calculations.','inv-muted'));drawHistory();panels['Audit history'].append(history);
  const checks=panel('Source checks','Resolve these entries against the branch reports before expanding the headline comparison.');
  const corrected=panel('Houston and Indianapolis','2026 figures in the refreshed master.');
  const updated=['HOU','HOU RDC','INDY'].flatMap(code=>sourceRows(code,2026));
  corrected.append(table(['Branch','2026 net','2026 inventory %','2026 accuracy','Comparison status'],updated.map(r=>[r.code,...r.total.map(fmt),
    rows.some(row=>row.code===r.code)?'Included':'Review source'])));
  const hou=updated.find(r=>r.code==='HOU'),indy=updated.find(r=>r.code==='INDY');
  if(hou&&indy&&hou.total.some((value,i)=>Math.abs(value-indy.total[i])>0.00001))
    corrected.append(el('p','The refreshed master contains distinct HOU and INDY results. The earlier duplicate finding is resolved in this snapshot.'));
  checks.append(table(['Year','Branch','Column','Reason'],audit.map(r=>{
    const open=el('button',r.code,'inv-branch');open.onclick=()=>openBranch(r.code);
    return [String(r.year),open,r.column,r.issue];
  })),el('p','Percentages use equal branch weights because the master workbooks do not include counted-line or inventory-value denominators. Category averages exclude zero-count placeholders and out-of-range percentages. Signed and absolute net adjustments are derived from reported branch totals.'));
  panels['Data checks'].append(corrected,checks);
  target.replaceChildren(report);show('Overview');
}

async function mountPerformance(view, signal, getToken, root) {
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
  const download=el('button','Download validated snapshot');
  download.onclick=()=>{
    try {
      const snapshot=JSON.parse(input.value);
      analyze(snapshot);
      const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot)],{type:'application/json'}));
      const link=el('a');link.href=url;link.download='inventory-comparison.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(error) {message.textContent=error.message;}
  };
  settings.append(el('summary','Manage comparison data'),label,save,download,fileLabel);
  controls.append(message,settings);
  view.append(result,controls);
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

export async function mountInventory(view, signal, getToken, root, shared) {
  const style=el('link');style.rel='stylesheet';style.href=new URL('inventory/dashboard.css?v=inventory-clean261218',root);
  const shell=el('section',undefined,'inventory-report inv-flow inv-module-shell');
  const nav=el('nav',undefined,'inv-flow-nav');nav.setAttribute('aria-label','Inventory management views');
  const calendar=el('div'),performance=el('div'),archive=el('div'),historical=el('div');
  const choices=[['Calendar',calendar],['Performance',performance],['Audit Results',historical],['Source Files',archive]];
  let initialized=false,archiveInitialized=false,calendarInitialized=false,historicalInitialized=false;
  const buttons=choices.map(([label,target])=>{
    const b=el('button',label);b.type='button';b.onclick=()=>{shared.onViewChange?.({invTab:label});show(target);};nav.append(b);return b;
  });
  function show(target) {
    choices.forEach(([,pane],i)=>{pane.hidden=pane!==target;pane.style.display=pane===target?'':'none';if(pane===target)buttons[i].setAttribute('aria-current','page');else buttons[i].removeAttribute('aria-current');});
    if(target===performance&&!initialized){initialized=true;mountPerformance(performance,signal,getToken,root).catch(error=>{if(!signal.aborted)performance.append(el('p','Comparison unavailable: '+error.message));});}
    if(target===archive&&!archiveInitialized){archiveInitialized=true;import(new URL('inventory/archive.mjs?v=source-download261218',root)).then(({mountArchive})=>{if(!signal.aborted)return mountArchive(archive,{signal,...shared})}).catch(error=>{if(!signal.aborted)archive.append(el('p','Source archive unavailable: '+error.message));});}
    if(target===historical&&!historicalInitialized){historicalInitialized=true;import(new URL('inventory/historical-audit.mjs?v=audit261218',root)).then(({mountHistoricalAudit})=>{if(!signal.aborted)return mountHistoricalAudit(historical,{signal,...shared})}).catch(error=>{if(!signal.aborted)historical.append(el('p','Historical audit unavailable: '+error.message));});}
    if(target===calendar&&!calendarInitialized){calendarInitialized=true;setupCalendar(calendar,signal,root,shared);}
  }
  shell.append(nav,calendar,performance,historical,archive);view.append(style,shell);
  const requested=new URLSearchParams(location.search).get('invTab');
  show(choices.find(([label])=>label===requested)?.[1]||calendar);
}

function setupCalendar(calendar,signal,root,shared,adminMode=false){
    const label=el('label','Year ','ic-year-picker'),years=el('select');years.setAttribute('aria-label','Calendar year');
    const max=Math.max(2027,new Date().getFullYear()+1);
    for(let year=max;year>=2022;year--){const option=el('option',String(year));years.append(option)}
    const requested=Number(new URLSearchParams(location.search).get('invYear'));years.value=String(Number.isInteger(requested)&&requested>=2022&&requested<=max?requested:max);label.append(years);const content=el('div');calendar.append(label,content);
    let controller;
    const load=async()=>{if(controller)controller.abort();controller=new AbortController();const sub=controller.signal;const year=Number(years.value);calendar.insertBefore(label,content);content.replaceChildren();try{const {mountCalendar}=await import(new URL('inventory/calendar.mjs?v=nav261218',root));if(!sub.aborted&&!signal.aborted)await mountCalendar(content,{...shared,year,signal:sub,yearPicker:label,adminMode});}catch(error){if(!sub.aborted&&!signal.aborted){calendar.insertBefore(label,content);content.append(el('p','Calendar unavailable: '+error.message));}}};
    signal.addEventListener('abort',()=>controller?.abort(),{once:true});years.onchange=()=>{shared.onViewChange?.({invYear:years.value});void load();};void load();
  }

export function mountInventoryCalendarAdmin(view,signal,root,shared){
  const style=el('link');style.rel='stylesheet';style.href=new URL('inventory/dashboard.css?v=inventory-clean261218',root);
  const shell=el('section',undefined,'inventory-report inv-flow inv-module-shell');
  const calendar=el('div');shell.append(calendar);view.append(style,shell);setupCalendar(calendar,signal,root,shared,true);
}
