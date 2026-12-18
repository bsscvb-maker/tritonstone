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

function validateYear(snapshot,year){
 const audit=[];
    const rows = snapshot?.years?.[year];
    if (!Array.isArray(rows) || rows.length > 200) throw Error('Invalid inventory snapshot.');
    if (rows.some(row => !/^[A-Z0-9 */-]{1,24}$/.test(row.code) || !/^[A-Z]{1,3}$/.test(row.column) ||
        !(row.date === null || /^\d{4}-\d{2}-\d{2}$/.test(row.date)) || !tuple(row.total) ||
        !Array.isArray(row.detail) || row.detail.length !== 8 || !row.detail.every(tuple))) throw Error('Invalid inventory rows.');
    const clean = new Map();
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
      else clean.set(code, row);
    }
 return {clean,audit};
}
export function reportingYears(snapshot){
 if(snapshot?.version!==1||!snapshot.years||typeof snapshot.years!=='object'||Array.isArray(snapshot.years))throw Error('Invalid inventory snapshot.');
 const years=Object.keys(snapshot.years).map(Number).sort((a,b)=>b-a);
 if(!years.length||years.some(y=>!Number.isInteger(y)||y<2000||y>2100||!Object.hasOwn(snapshot.years,String(y))))throw Error('Invalid inventory reporting years.');
 return years.filter(y=>snapshot.years[y].some(r=>r.total.some(v=>v!==null&&v!==0)));
}
export function analyzeAnnual(snapshot,year){
 const {clean,audit}=validateYear(snapshot,year);
 const rows=[...clean.values()];
 const total={accuracy:rows.length?average(rows.map(r=>r.total[2])):null,dollars:sum(rows.map(r=>r.total[0])),magnitude:sum(rows.map(r=>Math.abs(r.total[0])))};
 return {rows,audit,total,sourceCount:snapshot.years[year].length};
}
export function analyze(snapshot,from=2025,to=2026) {
 if(snapshot?.version!==1)throw Error('Invalid inventory snapshot.');
 const compare=[],audit=[],clean={};
 for(const year of [from,to]){const result=validateYear(snapshot,year);clean[year]=result.clean;audit.push(...result.audit);}
  for (const code of [...new Set([...clean[from].keys(), ...clean[to].keys()])].sort()) {
    const prior = clean[from].get(code);
    const current = clean[to].get(code);
    if (prior && current) compare.push({code, prior, current, delta:current.total[2]-prior.total[2]});
    else audit.push({year:prior?from:to, code, column:(prior||current).column, issue:'No eligible same-code counterpart in the other year.'});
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
  return {compare, audit, category, yearly, coverage:[clean[from].size,clean[to].size]};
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
function compareSort(a,b,direction){if(a==null||b==null)return a==null?(b==null?0:1):-1;return direction*(typeof a==='number'&&typeof b==='number'?a-b:String(a).localeCompare(String(b)));}
function changeSort(state,column){state.direction=state.column===column?-state.direction:1;state.column=column;}
function table(headers, rows, sorting=null) {
  const t = el('table');
  const head = el('tr');
  const numeric=headers.map(label=>/accuracy|adjustment|(?:^|\s)net(?:\s|$)|change|%|\$|^Result \d+$|^20\d{2}$/i.test(label));
  headers.forEach((label,i)=>{const heading=el('th',label,numeric[i]?'inv-numeric-cell':undefined); heading.scope='col';if(label==='Inventory Adjustment (%)')heading.title='Reported inventory adjustment percentage. The calculation basis has not been established.';if(sorting){const active=sorting.column===i,ascending=sorting.direction===1;const arrow=el('span',active?(ascending?'↑':'↓'):'↕','inv-sort-arrow');arrow.setAttribute('aria-hidden','true');const button=el('button',undefined,'inv-sort-header');button.type='button';button.dataset.invSort=String(i);button.append(el('span',label),arrow);button.setAttribute('aria-label','Sort '+label+' '+(active&&ascending?'descending':'ascending'));if(active)heading.setAttribute('aria-sort',ascending?'ascending':'descending');heading.replaceChildren(button);button.onclick=()=>sorting.onSort(i);}head.append(heading);});
  t.append(append(el('thead'),head));
  const body = el('tbody');
  rows.forEach(items=>body.append(append(el('tr'),...items.map((value,i)=>append(el('td',undefined,numeric[i]?'inv-numeric-cell':undefined),value instanceof Node?value:el('span',value))))));
  return append(el('div',undefined,'inv-table'),append(t,body));
}
function signed(value, text) {
  return el('span',text,value > 0 ? 'inv-up' : value < 0 ? 'inv-down' : '');
}
function compactMoney(v) {
  return (v<0?'−':v>0?'+':'')+'$'+(Math.abs(v)/1000).toFixed(Math.abs(v)%1000===0?0:1)+'k';
}

function movementWaterfall(prior,current,negative,positive,from=2025,to=2026) {
  const chart=panel('What drove the dollar swing','Net Inventory Adjustment across matched branches');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 460 238');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',`${from} net ${dollars(prior)}. Negative branch totals changed by ${dollars(negative)}. Positive offsets changed by ${dollars(positive)}. ${to} net ${dollars(current)}.`);
  function mark(tag,attrs,label) {
    const item=document.createElementNS(svg.namespaceURI,tag);
    for(const [name,value] of Object.entries(attrs)) item.setAttribute(name,value);
    if(label!==undefined)item.textContent=label;
    svg.append(item);
  }
  const stages=[
    [0,prior,from+' net','inv-water-start'],
    [prior,prior+negative,'Negative totals',negative<0?'inv-water-loss':'inv-water-gain'],
    [prior+negative,current,'Positive offsets',positive<0?'inv-water-loss':'inv-water-gain'],
    [0,current,to+' net','inv-water-end']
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
  chart.append(svg,el('p', 'The middle bars show the movements that reconcile '+from+' net to '+to+' net.','inv-muted'));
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
  chart.append(el('small','Vertical · Net Inventory Adjustment change','inv-muted'),map,
    el('p','Horizontal · Inventory Accuracy change','inv-map-caption'),selected);
  choose([...rows].sort((a,b)=>a.move-b.move)[0]);
  return chart;
}

function drawComparison(target,snapshot,from,to) {
  const {compare,audit,category,yearly:[prior,current]}=analyze(snapshot,from,to);
  const rows=compare.map(r=>({...r,move:r.current.total[0]-r.prior.total[0]}));
  const delta=current.accuracy-prior.accuracy;
  const changes=[...rows].sort((a,b)=>a.delta-b.delta);
  const moneyChanges=[...rows].sort((a,b)=>a.move-b.move);
  const allCodes=[...new Set([from,to].flatMap(y=>snapshot.years[y].map(r=>r.code)))].sort();
  const report=el('div',undefined,'inventory-report inv-flow');
  const nav=el('nav',undefined,'inv-flow-nav');nav.setAttribute('aria-label','Inventory report sections');
  const panels={};
  const buttons={};
  for(const key of ['Overview','Branches','Categories','Count History','Data checks']) {
    const button=el('button',key);button.onclick=()=>show(key);buttons[key]=button;if(key!=='Data checks')nav.append(button);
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
  report.append(nav,...Object.entries(panels).filter(([k])=>k!=='Data checks').map(([,p])=>p));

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
      append(el('div',undefined,'inv-flow-years'),append(el('div'),el('small',String(from)),el('strong',previous)),
        append(el('div'),el('small',String(to)),el('strong',now))),foot,el('p',explain,'inv-muted'));
  }
  metrics.append(metric('Inventory Accuracy',rate(prior.accuracy),rate(current.accuracy),points(delta),'Share of counted lines or SKUs requiring no adjustment, averaged across branches.',delta),
    metric('Net Inventory Adjustment',dollars(prior.dollars),dollars(current.dollars),dollars(current.dollars-prior.dollars)+' change','Positive and negative branch adjustments offset each other.',current.dollars-prior.dollars),
    metric('Total Branch Variance',money(prior.magnitude),money(current.magnitude),money(current.magnitude-prior.magnitude)+(current.magnitude<=prior.magnitude?' lower':' higher'),'Adds the size of each branch’s net adjustment before branches offset each other.',prior.magnitude-current.magnitude));
  headline.append(metrics);overview.append(headline);
  const shifts=['prior','current'].map(key=>[sum(rows.map(r=>Math.min(0,r[key].total[0]))),sum(rows.map(r=>Math.max(0,r[key].total[0])))]);
  const positive=shifts[1][1]-shifts[0][1], negative=shifts[1][0]-shifts[0][0];
  overview.append(append(el('div',undefined,'inv-visual-grid'),
    movementWaterfall(prior.dollars,current.dollars,negative,positive,from,to),branchMap(rows,openBranch)));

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
  bridge.append(table(['Component',String(from),String(to),'Change'],[
    ['Positive branch totals',dollars(shifts[0][1]),dollars(shifts[1][1]),dollars(positive)],
    ['Negative branch totals',dollars(shifts[0][0]),dollars(shifts[1][0]),dollars(negative)],
    ['Signed net',dollars(prior.dollars),dollars(current.dollars),dollars(current.dollars-prior.dollars)]]));
  actions.append(actionGrid);overview.append(actions,bridge);
  const coverage=panel('Comparison coverage');
  coverage.append(el('p',rows.length+' matched branches in '+from+' and '+to+'.'));
  overview.append(coverage);

  const branches=panel('Branch scorecard','Select a branch to view its results.');
  const query=el('input');query.type='search';query.placeholder='Find a branch';query.setAttribute('aria-label','Find a branch');
  const branchSort={column:3,direction:1};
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
    const sections=[from,to].flatMap(year=>sourceRows(code,year).map(r=>({year,...r})));
    detail.hidden=false;
    detail.replaceChildren(el('h2',code+' · category detail'),
      el('p',sections.map(r=>r.year+' · '+(r.date??'date unavailable')).join('  |  '),'inv-muted'),
      el('p',paired?'Matched year-over-year comparison.':'This branch is outside the matched comparison.'),
      table(['Metric',...sections.map(r=>String(r.year))],['Net Inventory Adjustment ($)','Inventory Adjustment (%)','Inventory Accuracy'].map((label,i)=>[label,...sections.map(r=>fmt(r.total[i],i))])),
      table(['Category',...sections.flatMap(r=>[r.year+' net',r.year+' inv. %',r.year+' accuracy'])],
        categories.map((label,i)=>[label,...sections.flatMap(r=>r.detail[i].map(fmt))])));
    detail.querySelector('h2').tabIndex=-1;detail.querySelector('h2').focus({preventScroll:true});
    detail.scrollIntoView({block:'start'});
  }
  function drawBranches() {
    const term=query.value.trim().toUpperCase();
    const byCode=(a,b)=>a.code.localeCompare(b.code);
    const key=r=>[r.code,r.prior.total[2],r.current.total[2],r.delta,r.prior.total[0],r.current.total[0],r.move][branchSort.column];const order=(a,b)=>compareSort(key(a),key(b),branchSort.direction)||byCode(a,b);
    const ranked=rows.filter(r=>r.code.includes(term)).sort(order);
    const list=ranked.map(row=>[row.code,rate(row.prior.total[2]),rate(row.current.total[2]),points(row.delta),dollars(row.prior.total[0]),dollars(row.current.total[0]),dollars(row.move)]);
    if(population.selectedIndex===1) {
      list.push(...allCodes.filter(code=>code.includes(term)&&!rows.some(r=>r.code===code)).map(code=>[code,'—','—','Outside matched set','—','—','—']));
    }
    if(branchSort.column===0)list.sort((a,b)=>compareSort(a[0],b[0],branchSort.direction));
    listing.replaceChildren(list.length?table(['Branch',from+' accuracy',to+' accuracy','Accuracy change',from+' net',to+' net','Net change'],list.map(([code,...values])=>{
      const button=el('button',code,'inv-branch');button.onclick=()=>openBranch(code);return [button,...values];
    }),{...branchSort,onSort:i=>{changeSort(branchSort,i);drawBranches();listing.querySelector('[data-inv-sort="'+i+'"]')?.focus({preventScroll:true});}}):el('p','No matching branches.'));
  }
  query.oninput=drawBranches;population.onchange=drawBranches;
  drawBranches();branches.append(append(el('div',undefined,'inv-controls'),query,population),listing);
  panels.Branches.append(detail,branches);

  const cat=panel('Category accuracy','Each category uses its own matched set. A branch contributes only if that category has a usable result in both years.');
  const legend=append(el('div',undefined,'inv-legend'),el('span',String(from)),el('span',String(to)));cat.append(legend);
  const set=category.filter(r=>r.count).sort((a,b)=>a.delta-b.delta);
  for(const row of set) {
    const bars=el('div',undefined,'inv-bars');
    for(const [year,value] of [[from,row.previous],[to,row.current]]) {
      const fill=el('span',undefined,year===to?'inv-new':'inv-old');fill.style.width=rate(value);
      bars.append(append(el('div',undefined,'inv-barline'),append(el('div',undefined,'inv-track'),fill),el('span',rate(value,1))));
    }
    cat.append(append(el('div',undefined,'inv-chart-row'),append(el('div'),el('strong',row.label),el('small',row.count+' matched branches')),bars,signed(row.delta,points(row.delta))));
  }
  panels.Categories.append(cat);

  const history=panel('Historical count results','Reported master-workbook rows, including entries excluded from the matched executive comparison. A reported count date is not evidence of financial sign-off.');
  const historyYear=el('select');historyYear.setAttribute('aria-label','Historical results year');
  ['All years',String(from),String(to)].forEach(v=>historyYear.append(el('option',v)));
  const historySearch=el('input');historySearch.type='search';historySearch.placeholder='Search branch code';historySearch.setAttribute('aria-label','Historical branch search');
  const historyRows=el('div');
  function drawHistory(){
    const years=historyYear.value==='All years'?[from,to]:[Number(historyYear.value)];
    const matches=years.flatMap(year=>snapshot.years[year].map(r=>({...r,year}))).filter(r=>r.code.includes(historySearch.value.trim().toUpperCase())).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||a.code.localeCompare(b.code));
    historyRows.replaceChildren(matches.length?table(['Year','Reported date','Branch','Inventory Accuracy','Net Inventory Adjustment ($)','Review status'],matches.map(r=>{
      const b=el('button',r.code,'inv-branch');b.onclick=()=>openBranch(r.code);
      const issue=audit.find(a=>a.year===r.year&&a.code===r.code&&a.column===r.column);
      return [String(r.year),r.date||'—',b,hasFigures(r)?fmt(r.total[2],2):'—',hasFigures(r)?fmt(r.total[0],0):'—',!hasFigures(r)?'No figures recorded':issue?'Reported – review needed':'Reported'];
    })):el('p','No matching results.'));
  }
  historyYear.onchange=drawHistory;historySearch.oninput=drawHistory;
  history.append(append(el('div',undefined,'inv-controls'),historyYear,historySearch),historyRows,el('p','Only the selected reporting years are included.','inv-muted'));drawHistory();panels['Count History'].append(history);
  const checks=panel('Source checks','Resolve these entries against the branch reports before expanding the headline comparison.');
  const corrected=panel('Houston and Indianapolis',to+' figures in the selected master.');
  const updated=['HOU','HOU RDC','INDY'].flatMap(code=>sourceRows(code,to));
  corrected.append(table(['Branch',to+' net',to+' inventory %',to+' accuracy','Comparison status'],updated.map(r=>[r.code,...r.total.map(fmt),
    rows.some(row=>row.code===r.code)?'Included':'Review source'])));
  const hou=updated.find(r=>r.code==='HOU'),indy=updated.find(r=>r.code==='INDY');
  if(to===2026&&hou&&indy&&hou.total.some((value,i)=>Math.abs(value-indy.total[i])>0.00001))
    corrected.append(el('p','The refreshed master contains distinct HOU and INDY results. The earlier duplicate finding is resolved in this snapshot.'));
  checks.append(table(['Year','Branch','Column','Reason'],audit.map(r=>{
    const open=el('button',r.code,'inv-branch');open.onclick=()=>openBranch(r.code);
    return [String(r.year),open,r.column,r.issue];
  })),el('p','Percentages use equal branch weights because the master workbooks do not include counted-line or inventory-value denominators. Category averages exclude zero-count placeholders and out-of-range percentages. Signed and absolute net adjustments are derived from reported branch totals.'));
  panels['Data checks'].append(corrected,checks);
  target.replaceChildren(report);show('Overview');
}



const locationKey=v=>String(v??'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const locationAliases=Object.fromEntries(Object.entries({
 ATL:['Atlanta','Atlanta FSC'],AU:['Austin'],BH:['Birmingham'],BR:['Baton Rouge'],CH:['Charleston'],CI:['Cincinnati'],CLT:['Charlotte','Charlotte FSC'],DAL:['Dallas'],HOU:['Houston'], 'HOU RDC':['Houston RDC'],HV:['Huntsville'],INDY:['Indianapolis'], 'JSH / TOE':['JSH','JSH *','TOE','TOE & Sample Dept','JSH / TOE'],KC:['Kansas City'],KN:['Knoxville'],LR:['Little Rock'],MEM:['Memphis'],MO:['Mobile'],NO:['New Orleans'], 'NOLA RDC':['New Orleans RDC'], 'NN RDC':['Newport News RDC'],OM:['Omaha'],PH:['Philadelphia'],PM:['Portsmouth'],RA:['Raleigh'],RM:['Richmond'],SA:['San Antonio'],SP:['Shreveport'],STL:['St Louis','Saint Louis'], 'VA RDC':['VARDC','Virginia RDC'],CO:[]
}).flatMap(([code,aliases])=>[code,...aliases].map(name=>[locationKey(name),code])));
function codeFor(name){const k=locationKey(name);return locationAliases[k]||null;}
function eventGroups(name){const k=locationKey(name);if(k.startsWith('JSH')||k.startsWith('TOE'))return [{key:'JSH / TOE',name:'JSH / TOE',known:true}];if(k.includes('HOUSTON')&&k.includes('HOURDC'))return [{key:'HOU',name:'Houston',known:true},{key:'HOU RDC',name:'Houston RDC',known:true}];const code=codeFor(name);return [{key:code||'unmatched:'+k,name,known:!!code}];}
// St. Louis last reported in 2025; closed beginning in 2026 per portal owner.
const closedLocation=(name,year)=>Number(year)>=2026&&codeFor(name)==='STL';
const hasFigures=r=>[...r.total,...r.detail.flat()].some(v=>typeof v==='number'&&Number.isFinite(v)&&v!==0);
export function branchCoverage(snapshot,year){
 const reported=new Map(),listed=new Map(),review=new Set(analyzeAnnual(snapshot,year).audit.filter(a=>a.issue!=='No reported count results.').map(a=>codeFor(a.code)||a.code));
 for(const r of snapshot.years[year]||[]){if(closedLocation(r.code,year))continue;const key=codeFor(r.code)||r.code;listed.set(key,r.code);if(hasFigures(r)){const entries=reported.get(key)||[];entries.push(r);reported.set(key,entries);}}
 const plan=snapshot.plans?.[year];if(!Array.isArray(plan))return {available:false,reported:reported.size,expected:null,entries:[...listed].map(([key,name])=>({key,name,reported:reported.has(key),status:reported.has(key)?(review.has(key)?'Reported – review needed':'Reported'):'No figures recorded',dates:[]})),outside:[]};
 const expected=new Map();
 for(const entry of plan){for(const location of eventGroups(entry.name)){if(closedLocation(location.key,year))continue;const item=expected.get(location.key)||{...location,dates:[]};item.dates.push(entry.start);expected.set(location.key,item);}}
 const entries=[...expected.values()].map(e=>({...e,reported:reported.has(e.key),status:reported.has(e.key)?(review.has(e.key)?'Reported – review needed':'Reported'):!e.known?'Match not confirmed':listed.has(e.key)?'No figures recorded':'No result located'})).sort((a,b)=>a.reported&&!b.reported?1:b.reported&&!a.reported?-1:a.name.localeCompare(b.name));
 return {available:true,reported:entries.filter(e=>e.reported).length,expected:entries.length,entries,outside:[...listed.keys()].filter(key=>!expected.has(key)).map(key=>({key,name:listed.get(key),reported:reported.has(key),status:reported.has(key)?'Reported outside schedule':'Not scheduled – no figures',dates:[]}))};
}
async function readCoveragePlans(shared,signal,years){
 const base='https://graph.microsoft.com/v1.0',token=await shared.getReadToken(false),plans={};
 const request=async path=>{const r=await fetch(base+path,{signal,cache:'no-store',headers:{Authorization:'Bearer '+token},referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Calendar unavailable');return r.json();};
 const site=await request('/sites/tritonstonela.sharepoint.com:/sites/IT'),drive=await request('/sites/'+encodeURIComponent(site.id)+'/drive');
 await Promise.all(years.map(async year=>{try{const meta=await request('/drives/'+encodeURIComponent(drive.id)+'/root:/Triton%20Management%20Portal/Inventory%20Calendar%20'+year+'.json');const u=new URL(meta['@microsoft.graph.downloadUrl']);if(u.protocol!=='https:')return;const r=await fetch(u,{signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)return;const data=await r.json();if(data.year!==year||!Array.isArray(data.events))return;plans[year]=data.events.filter(e=>e.kind==='Inventory'&&typeof e.name==='string'&&typeof e.start==='string');}catch{}}));
 return plans;
}
function metricDialog(title,description,body=null){
 const dialog=el('dialog',undefined,'inv-metric-dialog');dialog.setAttribute('aria-label',title);const close=el('button','Close','inv-branch');close.onclick=()=>dialog.close();dialog.append(append(el('div',undefined,'inv-metric-dialog-head'),el('h2',title),close),el('p',description,'inv-muted'));if(body)dialog.append(body);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
}
function coverageDialog(coverage,year,scheduled){
 const body=el('div');body.append(el('p',scheduled.available?scheduled.reported+' of '+scheduled.expected+' scheduled locations have results in Excel.':'Expected location count unavailable; '+coverage.reported+' locations have results in Excel.','inv-muted'));const select=el('select');select.setAttribute('aria-label','Filter reporting status');for(const s of ['Not reported','Reported','All'])select.append(el('option',s));const search=el('input');search.type='search';search.placeholder='Find a branch';search.setAttribute('aria-label','Find a branch');const results=el('div');
 function render(){const term=search.value.trim().toLowerCase();const match=x=>[x.name,x.key].some(v=>v.toLowerCase().includes(term));const items=coverage.entries.filter(x=>(select.value==='All'||(select.value==='Reported'?x.reported:!x.reported))&&match(x));results.replaceChildren(append(el('div'),el('h3','Excel reporting results'),items.length?table(['Location','Reporting status'],items.map(x=>[x.name,x.status])):el('p','No matching locations.')));if(scheduled.available&&select.value!=='Reported'){const listed=new Set(coverage.entries.map(x=>x.key));const missing=scheduled.entries.filter(x=>!x.reported&&!listed.has(x.key)&&match(x));if(missing.length)results.append(el('h3','Scheduled locations not listed in Excel'),table(['Location','Reporting status','Scheduled date'],missing.map(x=>[x.name,x.status,x.dates.join(', ')||'—'])));}}
 select.onchange=search.oninput=render;body.append(append(el('div',undefined,'inv-controls'),select,search),results);render();metricDialog('Reported branches · '+year,'The Excel results workbook is the source of truth. A branch is reported only when figures are recorded. Calendar entries are supplementary and do not establish that results were reported.',body);
}

function drawAnnual(target,snapshot,year){
 const {rows,audit,total,sourceCount}=analyzeAnnual(snapshot,year);
 const report=el('div',undefined,'inventory-report inv-flow');
 const nav=el('nav',undefined,'inv-flow-nav');nav.setAttribute('aria-label','Inventory report sections');const panels={},buttons={},initialize={};
 for(const key of ['Overview','Branches','Categories','Count History','Data checks']){const b=el('button',key);b.onclick=()=>show(key);buttons[key]=b;if(key!=='Data checks')nav.append(b);panels[key]=el('div',undefined,'inv-flow-body');}
 function show(key){if(initialize[key]){const build=initialize[key];delete initialize[key];build();}for(const k of Object.keys(panels)){panels[k].hidden=k!==key;if(k===key)buttons[k].setAttribute('aria-current','page');else buttons[k].removeAttribute('aria-current');}}
 report.append(nav,...Object.entries(panels).filter(([k])=>k!=='Data checks').map(([,p])=>p));
 const fmt=(v,i)=>v==null?'—':i===0?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(v):validRate(v)?rate(v,i===1?3:2):String(v);
 const reportedCell=(r,i,category=null)=>{if(!hasFigures(r))return el('span','—');const value=category===null?r.total[i]:r.detail[category][i];if(value===null||value===undefined)return el('span','—');if(i!==0&&!validRate(value)){const n=el('span','Review needed');n.title='Reported percentage is outside the expected range. Raw source value: '+String(value);return n;}return el('span',fmt(value,i));};
 const reviewStatus=r=>!hasFigures(r)?'No figures recorded':audit.some(a=>a.code===r.code&&a.column===r.column)?'Reported – review needed':'Reported';
 const workbookCoverage=()=>branchCoverage({...snapshot,plans:{}},year);const coverageValue=()=>{const c=branchCoverage(snapshot,year);return c.available?c.reported+' / '+c.expected:workbookCoverage().reported+' / '+(snapshot.plansPending?'…':'—');};
 const metric=(label,value,tip,onClick)=>{const card=append(el('button',undefined,'inv-stat inv-perf-kpi inv-metric-card'),el('small',label),el('strong',value));card.type='button';const tooltip=el('span',tip,'inv-metric-tip');tooltip.setAttribute('role','tooltip');card.append(tooltip);card.setAttribute('aria-label',label+': '+value+'. '+tip);card.onclick=onClick||(()=>metricDialog(label,tip));return card;};
 const overview=panels.Overview;
 const accuracyRows=snapshot.years[year].filter(hasFigures).map(r=>r.total[2]).filter(validRate);
 const coverageTip='Scheduled locations with recorded figures in the Excel results workbook, out of expected scheduled locations. If the annual schedule is unavailable, only the Excel reported count is shown. Select for details.';const coverageCard=metric('Reported Branches',coverageValue(),coverageTip,()=>coverageDialog(workbookCoverage(),year,branchCoverage(snapshot,year)));
 overview.append(append(el('div',undefined,'inv-kpis inv-perf-kpis'),metric('Inventory Accuracy',accuracyRows.length?rate(average(accuracyRows)):'—','Average of reported branch SKU accuracy percentages. Measures how closely physical counts match recorded inventory.'),metric('Net Inventory Adjustment',dollars(sum(snapshot.years[year].map(r=>r.total[0]??0))),'Total dollar increase or decrease after branch gains and shortages offset one another.'),metric('Total Branch Variance',money(sum(snapshot.years[year].map(r=>Math.abs(r.total[0]??0)))),'Sum of each branch’s net adjustment without letting gains and losses cancel each other.'),coverageCard));
 if(year<=2024)overview.append(el('p','Partial historical coverage.','inv-perf-note'));
 const reviewCount=snapshot.years[year].filter(r=>hasFigures(r)&&reviewStatus(r)!=='Reported').length;if(reviewCount)overview.append(el('p','Headline totals reflect recorded source rows; '+reviewCount+' reported '+(reviewCount===1?'row requires':'rows require')+' review. Invalid accuracy values are excluded from the average. Duplicate labels, if present, remain included in headline totals pending confirmation.','inv-perf-note'));
 const byAccuracy=[...rows].sort((a,b)=>a.total[2]-b.total[2]),byLoss=[...rows].sort((a,b)=>a.total[0]-b.total[0]);
 const actions=panel('Reported extremes','Based on validated branch results.'),grid=el('div',undefined,'inv-insights inv-perf-attention');
 function branchButton(code){const b=el('button',code,'inv-branch');b.onclick=()=>openBranch(code);return b;}
 if(rows.length){for(const [title,row,detail] of [['Highest Accuracy',byAccuracy.at(-1),rate(byAccuracy.at(-1).total[2])],['Lowest Accuracy',byAccuracy[0],rate(byAccuracy[0].total[2])],['Largest Positive Net',byLoss.at(-1),dollars(byLoss.at(-1).total[0])],['Largest Negative Net',byLoss[0],dollars(byLoss[0].total[0])]]){if((title==='Largest Negative Net'&&row.total[0]>=0)||(title==='Largest Positive Net'&&row.total[0]<=0))continue;grid.append(append(el('article',undefined,'inv-insight'),el('h3',title),el('strong',detail),branchButton(row.code)));}}
 actions.append(grid);overview.append(actions);
 const branchPanel=panel('Branch scorecard'),detail=panel('Branch details');detail.hidden=true;if(year<=2024)branchPanel.append(el('p','Partial historical coverage.','inv-muted'));
 const search=el('input');search.type='search';search.placeholder='Find a branch';search.setAttribute('aria-label','Find a branch');
 const branchSort={column:2,direction:1};
 const list=el('div');
 function openBranch(code){show('Branches');const source=snapshot.years[year].filter(r=>r.code===code);detail.hidden=false;detail.replaceChildren(el('h2',code+' · '+year),el('p',source.map(r=>(r.date||'Date unavailable')+' · '+reviewStatus(r)).join(' | '),'inv-muted'),...source.flatMap(r=>audit.filter(a=>a.code===r.code&&a.column===r.column).map(a=>el('p',a.issue,'inv-perf-note'))),table(['Metric',...source.map((r,i)=>'Result '+(i+1))],['Net Inventory Adjustment ($)','Inventory Adjustment (%)','Inventory Accuracy'].map((label,i)=>[label,...source.map(r=>reportedCell(r,i))])),table(['Category',...source.flatMap((r,i)=>['Net Inventory Adjustment ($)','Inventory %','Accuracy'])],categories.map((label,i)=>[label,...source.flatMap(r=>[0,1,2].map(j=>reportedCell(r,j,i)))])));detail.scrollIntoView({block:'start'});}
 function drawBranches(){const term=search.value.toUpperCase().replace(/[^A-Z0-9]/g,'');const key=r=>[r.code,r.date||null,hasFigures(r)&&validRate(r.total[2])?r.total[2]:null,hasFigures(r)&&Number.isFinite(r.total[0])?r.total[0]:null,hasFigures(r)&&validRate(r.total[1])?r.total[1]:null,reviewStatus(r)][branchSort.column];const compare=(a,b)=>compareSort(key(a),key(b),branchSort.direction)||a.code.localeCompare(b.code);const results=snapshot.years[year].filter(r=>r.code.replace(/[^A-Z0-9]/g,'').includes(term)).sort(compare);list.replaceChildren(results.length?table(['Branch','Count date','Inventory Accuracy','Net Inventory Adjustment ($)','Inventory Adjustment (%)','Reporting status'],results.map(r=>[branchButton(r.code),r.date||'—',reportedCell(r,2),reportedCell(r,0),reportedCell(r,1),reviewStatus(r)]),{...branchSort,onSort:i=>{changeSort(branchSort,i);drawBranches();list.querySelector('[data-inv-sort="'+i+'"]')?.focus({preventScroll:true});}}):el('p','No matching source rows.'));}
 search.oninput=drawBranches;initialize.Branches=drawBranches;branchPanel.append(append(el('div',undefined,'inv-controls'),search),list);panels.Branches.append(detail,branchPanel);
 const cat=panel('Category accuracy','Equal-weight average of branches with a usable reported category result.');
 initialize.Categories=()=>{for(const [i,label] of categories.entries()){const valid=rows.map(r=>r.detail[i]).filter(t=>validRate(t[2])&&(t[2]!==0||t[0]!==0||t[1]!==0));if(!valid.length)continue;const v=average(valid.map(t=>t[2]));const fill=el('span',undefined,'inv-new');fill.style.width=rate(v);cat.append(append(el('div',undefined,'inv-chart-row'),append(el('div'),el('strong',label),el('small',valid.length+' branches')),append(el('div',undefined,'inv-track'),fill),el('strong',rate(v))));}
 panels.Categories.append(cat);};
 const history=panel('Inventory count records','Source dates alone do not establish that results were reported.'),historySearch=el('input');historySearch.type='search';historySearch.placeholder='Search branch';historySearch.setAttribute('aria-label','Historical branch search');const historyRows=el('div');function drawHistory(){const term=historySearch.value.trim().toUpperCase();const source=snapshot.years[year].filter(r=>r.code.includes(term)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));historyRows.replaceChildren(table(['Date','Branch','Inventory Accuracy','Net Inventory Adjustment ($)','Review status'],source.map(r=>[r.date||'—',branchButton(r.code),reportedCell(r,2),reportedCell(r,0),reviewStatus(r)])));}
 historySearch.oninput=drawHistory;initialize['Count History']=drawHistory;history.append(historySearch,historyRows);panels['Count History'].append(history);
 const checks=panel('Source checks');checks.append(audit.length?table(['Branch','Column','Reason'],audit.map(r=>[branchButton(r.code),r.column,r.issue])):el('p','No validation exceptions in the selected year.'));panels['Data checks'].append(checks);
 target.replaceChildren(report);show('Overview');
 return ()=>{const value=coverageValue();coverageCard.querySelector('strong').textContent=value;coverageCard.setAttribute('aria-label','Reported Branches: '+value+'. '+coverageTip);};
}
function workbookModifiedLabel(snapshot,year){const modified=(snapshot.years[year]||[]).map(r=>Date.parse(r.source?.modified||'')).filter(Number.isFinite);const fallback=Date.parse(snapshot.sources?.[year]?.modified||'');if(Number.isFinite(fallback))modified.push(fallback);if(!modified.length)return 'Unavailable';return new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(Math.max(...modified)));}
export function drawInventory(target,snapshot,{onViewChange}={}){
 let available=reportingYears(snapshot);if(!available.length)throw Error('No reported inventory results are available.');
 const params=new URLSearchParams(typeof location==='undefined'?'':location.search);
 const selector=el('select');selector.setAttribute('aria-label','Reporting year');
 function yearOptions(preferred){selector.replaceChildren();for(const year of available){const option=el('option',String(year));option.value=String(year);selector.append(option);}selector.value=available.includes(Number(preferred))?String(preferred):String(available[0]);}
 yearOptions(params.get('perfYear'));
 const requested=Number(params.get('perfYear'));selector.value=String(available.includes(requested)?requested:available[0]);
 const compare=el('select');compare.setAttribute('aria-label','Compare with year');
 const title=el('h1',undefined,'inv-perf-title'),scope=el('p',undefined,'inv-perf-scope');const sourceLink=el('a','Open source Excel');sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';sourceLink.hidden=true;
 const print=el('button','Print');print.type='button';print.onclick=()=>{body.querySelector('.inv-flow-nav button')?.click();window.print();};
 const controls=append(el('div',undefined,'inv-perf-controls'),append(el('label','Year '),selector),append(el('label','Compare '),compare),print);
 const freshness=el('p',undefined,'inv-perf-scope');freshness.setAttribute('aria-live','polite');const heading=append(el('header',undefined,'inv-panel inv-perf-heading'),append(el('div'),title,freshness),controls);
 const body=el('div',undefined,'inv-perf-body');target.replaceChildren(heading,body);
 function compareOptions(preferred=''){compare.replaceChildren();const none=el('option','None');none.value='';compare.append(none);for(const year of available){if(year>=Number(selector.value))continue;const option=el('option',String(year));option.value=String(year);compare.append(option);}compare.value=[...compare.options].some(o=>o.value===preferred)?preferred:'';}
 function updateFreshness(){const year=Number(selector.value),prior=Number(compare.value);freshness.textContent=compare.value?'Source workbooks last modified — '+prior+': '+workbookModifiedLabel(snapshot,prior)+' · '+year+': '+workbookModifiedLabel(snapshot,year):'Source workbook last modified: '+workbookModifiedLabel(snapshot,year);}
 let refreshCoverage=()=>{},renderedCounts='';
 function render(){refreshCoverage=()=>{};updateFreshness();const year=Number(selector.value),prior=Number(compare.value),source=snapshot.sources?.[year];renderedCounts=[snapshot.years[year]?.length,compare.value?snapshot.years[prior]?.length:0].join(':');sourceLink.hidden=!source?.webUrl;if(source?.webUrl){sourceLink.href=source.webUrl;sourceLink.title=source.name;sourceLink.textContent='Source of truth: '+source.name;}title.textContent=compare.value?prior+' vs. '+year+' Inventory Results':year+' Inventory Results';if(compare.value){try{const analysis=analyze(snapshot,prior,year);scope.textContent=analysis.compare.length+' matched calculable branches · Year-over-year comparison; raw figures in source workbooks';drawComparison(body,snapshot,prior,year);}catch(e){scope.textContent='No comparable matched results';body.replaceChildren(el('p','No comparable results are available.','inv-panel'));}}else{const result=analyzeAnnual(snapshot,year);scope.textContent=year<=2024?'Reported count dates from the trailing-period workbook · Partial historical coverage':'Reported inventory counts · Original Excel source';refreshCoverage=drawAnnual(body,snapshot,year);}}
 function change(){onViewChange?.({perfYear:selector.value,perfCompare:compare.value});render();}
 compareOptions(params.get('perfCompare')||'');selector.onchange=()=>{compareOptions(compare.value);change();};compare.onchange=change;render();
 return {refresh(){const selected=selector.value,previous=compare.value;available=reportingYears(snapshot);yearOptions(selected);compareOptions(previous);const counts=[snapshot.years[Number(selector.value)]?.length,compare.value?snapshot.years[Number(compare.value)]?.length:0].join(':');if(selected!==selector.value||previous!==compare.value||counts!==renderedCounts)render();else{refreshCoverage();updateFreshness();}}};
}


const reportNames=[
 {year:null,name:'Net Value, Percentage, and Accuracy Percentage by Type by location TTM 10.7.24.xlsx'},
 {year:2025,name:'Net Value, Percentage, and Accuracy Percentage by Type by location 2025.xlsx'},
 {year:2026,name:'Net Value Percentage, and Accuracy Percentage by Type by location 2026.xlsx'}
];
export function readMasterWorkbook(workbook,parser,report,source){
 const sheet=workbook.Sheets.Sheet1;if(!sheet||String(sheet.A13?.v).trim().toLowerCase()!=='total')throw Error('Unexpected workbook layout: '+report.name);
 const cell=(row,col)=>sheet[parser.utils.encode_cell({r:row-1,c:col-1})];
 const norm=v=>String(v??'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const number=c=>typeof c?.v==='number'&&Number.isFinite(c.v)?c.v:null;
 const display=c=>c?.w??(c?.v==null?'—':String(c.v));
 const dateFrom=c=>{if(!c)return null;if(typeof c.v==='number'){const x=parser.SSF.parse_date_code(c.v);return x&&x.y>=2000&&x.y<=2100?[x.y,String(x.m).padStart(2,'0'),String(x.d).padStart(2,'0')].join('-'):null;}const v=String(c.v);return /^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;};
 const results=[],undated=[],whole=parser.utils.decode_range(sheet['!ref']);let workbookTotal=null;
 for(let col=2;col<=whole.e.c+1;col+=3){
  const code=String(cell(1,col)?.v??'').trim();if(!code)continue;if(code.toUpperCase()==='TOTAL'){workbookTotal={raw:[0,1,2].map(n=>display(cell(13,col+n))),refs:[0,1,2].map(n=>'Sheet1!'+parser.utils.encode_cell({r:12,c:col+n-1}))};continue;}
  if(norm(cell(3,col)?.v)!=='netadj'||norm(cell(3,col+1)?.v)!=='netadjofinv'||norm(cell(3,col+2)?.v)!=='accuracyoflinessku')throw Error('Unexpected result headers at '+parser.utils.encode_col(col-1)+' in '+report.name);
  const refs=row=>[0,1,2].map(n=>'Sheet1!'+parser.utils.encode_cell({r:row-1,c:col+n-1}));
  const group=row=>[0,1,2].map(n=>cell(row,col+n));
  const date=dateFrom(cell(2,col));
  const record={code,column:parser.utils.encode_col(col-1),date,total:group(13).map(number),detail:Array.from({length:8},(_,i)=>group(i+4).map(number)),source:{...source,sheet:'Sheet1',dateCell:'Sheet1!'+parser.utils.encode_cell({r:1,c:col-1}),branchCell:'Sheet1!'+parser.utils.encode_cell({r:0,c:col-1}),totalCells:refs(13),detailCells:Array.from({length:8},(_,i)=>refs(i+4))},rawTotal:group(13).map(display),rawDetail:Array.from({length:8},(_,i)=>group(i+4).map(display)),dateDisplay:display(cell(2,col))};
  if(report.year){results.push({year:report.year,record});}
  else if(date){results.push({year:Number(date.slice(0,4)),record});}
  else undated.push(record);
 }
 return {results,undated,workbookTotal};
}
async function readMasterReports(shared,signal,onProgress=()=>{}){
 const base='https://graph.microsoft.com/v1.0',token=await shared.getReadToken(false);
 const request=async(url)=>{if(!url.startsWith(base+'/'))throw Error('Unexpected Microsoft Graph endpoint.');const response=await fetch(url,{signal,cache:'no-store',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token}});if(!response.ok)throw Error('SharePoint returned '+response.status);return response.json();};
 const pages=async url=>{const out=[];let limit=0;while(url){if(++limit>20)throw Error('SharePoint lookup exceeds expected scope.');const result=await request(url);out.push(...(result.value||[]));url=result['@odata.nextLink'];}return out;};
 const safe=url=>{try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='tritonstonela.sharepoint.com'?u.href:null;}catch{return null;}};
 const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const sites=(await pages(base+'/sites?search='+encodeURIComponent('Ops Analyst'))).filter(site=>safe(site.webUrl)&&[site.displayName,site.name].some(v=>norm(v)==='opsanalyst'));if(sites.length!==1)throw Error('Could not uniquely identify the Ops Analyst SharePoint site.');
 const drives=await pages(base+'/sites/'+encodeURIComponent(sites[0].id)+'/drives');const matches=(await Promise.all(drives.map(async drive=>{try{const folder=await request(base+'/drives/'+encodeURIComponent(drive.id)+'/root:/Inventory/Full%20Count');return folder.folder&&safe(folder.webUrl)?drive:null;}catch(e){if(!e.message.endsWith('404'))throw e;return null;}}))).filter(Boolean);
 if(matches.length!==1)throw Error('Could not uniquely locate the Full Count source folder.');
 const root=base+'/drives/'+encodeURIComponent(matches[0].id)+'/root:/Inventory/Full%20Count/';
 const parser=await import('https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs');
 const snapshot={version:1,years:{},sources:{},workbookTotals:{},undated:[],sourceErrors:[],plans:{},plansPending:true};
 await Promise.all(reportNames.map(async report=>{try{
 const meta=await request(root+encodeURIComponent(report.name));const webUrl=safe(meta.webUrl);if(!webUrl)throw Error('Cannot identify the original workbook link.');
 const url=new URL(meta['@microsoft.graph.downloadUrl']);if(url.protocol!=='https:')throw Error('Invalid workbook download address.');
 const response=await fetch(url,{signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('Could not read '+report.name);
 const workbook=parser.read(await response.arrayBuffer(),{type:'array',cellDates:false,cellText:true});
 const parsed=readMasterWorkbook(workbook,parser,report,{name:report.name,webUrl,modified:meta.lastModifiedDateTime||null});
  for(const {year,record} of parsed.results){if(closedLocation(record.code,year))continue;(snapshot.years[year]??=[]).push(record);snapshot.sources[year]=record.source;}
  if(report.year&&parsed.workbookTotal)snapshot.workbookTotals[report.year]=parsed.workbookTotal;snapshot.undated.push(...parsed.undated);
 }catch(error){snapshot.sourceErrors.push(report.name+': '+error.message);}if(!signal.aborted)onProgress(snapshot); }));
 if(!Object.keys(snapshot.years).length)throw Error('None of the original source workbooks could be read. '+snapshot.sourceErrors.join('; '));return snapshot;
}
async function mountPerformance(view,signal,getToken,root,shared){
 const result=el('div'),notice=el('p','Loading inventory results…','inv-muted');notice.setAttribute('role','status');view.append(notice,result);
 const retry=el('button','Retry','inv-branch');retry.hidden=true;view.append(retry);
 async function load(){
  notice.hidden=false;notice.textContent='Loading inventory results…';retry.hidden=true;
  const params=new URLSearchParams(location.search),requested=Number(params.get('perfYear'))||Math.max(...reportNames.map(r=>r.year??0)),prior=Number(params.get('perfCompare'));let controller;
  function progress(snapshot,complete=false){
   if(signal.aborted||!Object.keys(snapshot.years).length)return;
   const years=reportingYears(snapshot);if(!years.length)return;
   if(!controller&&(complete||years.includes(requested)&&(!prior||years.includes(prior)))){controller=drawInventory(result,snapshot,shared);notice.textContent=complete?'':'Loading additional reporting years…';notice.hidden=complete;}
   else if(controller)controller.refresh();
  }
  try{
   const snapshot=await readMasterReports(shared,signal,partial=>progress(partial));if(signal.aborted)return;
   progress(snapshot,true);if(!controller)throw Error('No reported results');
   notice.textContent=snapshot.sourceErrors.length?'Some results are temporarily unavailable. Please try again.':'';notice.hidden=!snapshot.sourceErrors.length;retry.hidden=!snapshot.sourceErrors.length;
   snapshot.plans=await readCoveragePlans(shared,signal,reportingYears(snapshot)).catch(()=>({}));snapshot.plansPending=false;if(!signal.aborted)controller.refresh();
  }catch(e){if(signal.aborted)return;notice.hidden=false;notice.textContent='Inventory results are temporarily unavailable. Please try again.';retry.hidden=false;}
 }
 retry.onclick=load;await load();
}
export async function mountInventory(view, signal, getToken, root, shared) {
  const style=el('link');style.rel='stylesheet';style.href=new URL('inventory/dashboard.css?v=sorthead261218',root);
  const shell=el('section',undefined,'inventory-report inv-flow inv-module-shell');
  const nav=el('nav',undefined,'inv-flow-nav');nav.setAttribute('aria-label','Inventory management views');
  const calendar=el('div'),performance=el('div'),archive=el('div'),historical=el('div');
  const choices=[['Performance',performance],['Calendar',calendar]];
  let initialized=false,archiveInitialized=false,calendarInitialized=false,historicalInitialized=false;
  const buttons=choices.map(([label,target])=>{
    const b=el('button',label);b.type='button';b.onclick=()=>{shared.onViewChange?.({invTab:label});show(target);};nav.append(b);return b;
  });
  function show(target) {
    choices.forEach(([,pane],i)=>{pane.hidden=pane!==target;pane.style.display=pane===target?'':'none';if(pane===target)buttons[i].setAttribute('aria-current','page');else buttons[i].removeAttribute('aria-current');});
    if(target===performance&&!initialized){initialized=true;mountPerformance(performance,signal,getToken,root,shared).catch(error=>{if(!signal.aborted)performance.append(el('p','Inventory results are temporarily unavailable.'));});}
    if(target===archive&&!archiveInitialized){archiveInitialized=true;import(new URL('inventory/archive.mjs?v=source-download261218',root)).then(({mountArchive})=>{if(!signal.aborted)return mountArchive(archive,{signal,...shared})}).catch(error=>{if(!signal.aborted)archive.append(el('p','Source archive unavailable: '+error.message));});}
    if(target===historical&&!historicalInitialized){historicalInitialized=true;import(new URL('inventory/historical-audit.mjs?v=audit261218',root)).then(({mountHistoricalAudit})=>{if(!signal.aborted)return mountHistoricalAudit(historical,{signal,...shared})}).catch(error=>{if(!signal.aborted)historical.append(el('p','Historical audit unavailable: '+error.message));});}
    if(target===calendar&&!calendarInitialized){calendarInitialized=true;setupCalendar(calendar,signal,root,shared);}
  }
  shell.append(nav,calendar,performance,historical,archive);view.append(style,shell);
  const requested=new URLSearchParams(location.search).get('invTab');
  show(choices.find(([label])=>label===requested)?.[1]||performance);
}

function setupCalendar(calendar,signal,root,shared,adminMode=false){
    const label=el('label','Year ','ic-year-picker'),years=el('select');years.setAttribute('aria-label','Calendar year');
    const max=Math.max(2027,new Date().getFullYear()+1);
    for(let year=max;year>=2022;year--){const option=el('option',String(year));years.append(option)}
    const requested=Number(new URLSearchParams(location.search).get('invYear'));years.value=String(Number.isInteger(requested)&&requested>=2022&&requested<=max?requested:max);label.append(years);const content=el('div');calendar.append(label,content);
    let controller;
    const load=async()=>{if(controller)controller.abort();controller=new AbortController();const sub=controller.signal;const year=Number(years.value);calendar.insertBefore(label,content);content.replaceChildren();try{const {mountCalendar}=await import(new URL('inventory/calendar.mjs?v=coverage261218',root));if(!sub.aborted&&!signal.aborted)await mountCalendar(content,{...shared,year,signal:sub,yearPicker:label,adminMode});}catch(error){if(!sub.aborted&&!signal.aborted){calendar.insertBefore(label,content);content.append(el('p','Calendar is temporarily unavailable.'));}}};
    signal.addEventListener('abort',()=>controller?.abort(),{once:true});years.onchange=()=>{shared.onViewChange?.({invYear:years.value});void load();};void load();
  }

export function mountInventoryCalendarAdmin(view,signal,root,shared){
  const style=el('link');style.rel='stylesheet';style.href=new URL('inventory/dashboard.css?v=sorthead261218',root);
  const shell=el('section',undefined,'inventory-report inv-flow inv-module-shell');
  const calendar=el('div'),archive=el('div'),audit=el('div');const nav=el('nav',undefined,'inv-flow-nav');const choices=[['Calendar administration',calendar],['Original files',archive],['Audit history',audit]];const started=new Set();for(const [label,pane] of choices){const b=el('button',label);b.onclick=()=>{for(const [,p] of choices)p.hidden=p!==pane;if(started.has(pane))return;started.add(pane);if(pane===calendar)setupCalendar(calendar,signal,root,shared,true);else if(pane===archive)import(new URL('inventory/archive.mjs?v=source-download261218',root)).then(m=>m.mountArchive(archive,{signal,...shared}));else import(new URL('inventory/historical-audit.mjs?v=audit261218',root)).then(m=>m.mountHistoricalAudit(audit,{signal,...shared}));};nav.append(b);}shell.append(nav,calendar,archive,audit);view.append(style,shell);nav.firstChild.click();
}
