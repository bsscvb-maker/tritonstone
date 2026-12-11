const colors = ['#dd722d','#387e87','#736ab0','#4d8964','#bd8a39','#bb5971'];
const branches = ['Virginia Beach','Portsmouth','Richmond'];
const titles = [
  ['Design Consultant','Showroom'],['Warehouse Associate','Warehouse'],
  ['Outside Sales Representative','Sales'],['Branch Manager','Leadership'],
  ['Purchasing Specialist','Operations'],['Delivery Driver','Warehouse'],
  ['Showroom Coordinator','Showroom'],['Inventory Specialist','Operations']
];
const firstNames = ['Avery','Cameron','Riley','Quinn','Jamie','Taylor','Drew','Alex','Blair','Reese','Jordan','Casey','Morgan','Parker','Skyler','Rowan','Hayden','Emerson'];
const lastNames = ['Bennett','Sullivan','Foster','Hayes','Cole','Palmer','Reed','Ellis'];
const enrollmentStates = ['Complete','In progress','Not started'];
const plans = ['HDHP','PPO','Waived'];
const months = ['Jul','Aug','Sep','Oct','Nov','Dec'];
const money = value => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);
const pct = (part,total) => total ? Math.round(part / total * 100) : 0;
const sum = (rows, key) => rows.reduce((total,row) => total + row[key],0);
const people = Array.from({length:144},(_,i) => {
  const [title,team] = titles[i % titles.length];
  const branch = branches[i % branches.length];
  const medical = i % 10 < 6 ? 'HDHP' : i % 10 < 9 ? 'PPO' : 'Waived';
  const monthlyPay = 3200 + (i % 13) * 190 + (team === 'Leadership' ? 2100 : 0);
  const overtime = team === 'Warehouse' ? 120 + i % 5 * 38 : 0;
  return {
    id:'DEMO-' + String(i + 1).padStart(4,'0'),
    name:firstNames[i % firstNames.length] + ' ' + lastNames[Math.floor(i / firstNames.length)],
    title,team,branch,phone:'757-555-' + String(100 + i % 100).padStart(4,'0'),
    email:'employee' + (i + 1) + '@example.invalid',
    address:(2700 + i * 7) + ' Sample Lane',zip:['23454','23701','23230'][i % 3],
    tenure:1 + i % 9,medical,dental:i % 8 !== 0,vision:i % 6 !== 0,
    retirement:i % 7 !== 0,employerCost:medical === 'Waived' ? 0 : medical === 'HDHP' ? 465 : 585,
    employeeCost:medical === 'Waived' ? 0 : medical === 'HDHP' ? 150 : 255,
    monthlyPay:monthlyPay+overtime,overtime,
    enrollment:i % 12 < 9 ? 'Complete' : i % 12 < 11 ? 'In progress' : 'Not started',
    check:i % 37 === 0 ? 'Department mapping' : i % 41 === 0 ? 'Benefit deduction' : '',
    reminder:false
  };
});
let selectedBranch = 'All branches';
let selectedPeriod = '6';
let lastRefresh = '';

function el(parent,tag,text='',className='') {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  parent.append(element);
  return element;
}
function button(parent,label,handler,className='ix-button') {
  const element = el(parent,'button',label,className);
  element.type = 'button';
  element.onclick = handler;
  return element;
}
function select(parent,label,values,current,handler) {
  const wrapper = el(parent,'label',label,'ix-field');
  const element = el(wrapper,'select');
  for (const value of values) el(element,'option',value);
  element.value = current;
  element.onchange = () => handler(element.value);
  return element;
}
function link(parent,label,url) {
  const anchor = el(parent,'a',label,'ix-link');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
}
function panel(parent,title,subtitle='') {
  const card = el(parent,'section','','ix-panel');
  el(card,'h2',title);
  if (subtitle) el(card,'p',subtitle,'ix-muted');
  return card;
}
function visiblePeople() {
  return people.filter(person => selectedBranch === 'All branches' || person.branch === selectedBranch);
}
function group(rows,key,values) {
  return values.map(label => ({label,value:rows.filter(row => row[key] === label).length}));
}
function metric(parent,label,value,detail,onClick) {
  const card = onClick ? button(parent,'',onClick,'ix-metric') : el(parent,'div','','ix-metric');
  el(card,'span',label,'ix-label');
  el(card,'strong',String(value));
  el(card,'span',detail,'ix-muted');
  return card;
}
function svg(tag,attributes={},text) {
  const element = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attributes)) element.setAttribute(key,String(value));
  if (text !== undefined) element.textContent = text;
  return element;
}
function lineChart(parent,series,{percent=false,currency=false}={}) {
  const start = selectedPeriod === '3' ? 3 : 0;
  const labels = months.slice(start);
  const plotted = series.map(item => ({...item,values:item.values.slice(start)}));
  const maximum = Math.max(...plotted.flatMap(item => item.values),1);
  const max = percent ? 100 : Math.ceil(maximum / 4) * 4;
  const x = index => 52 + index * (450 / (labels.length - 1));
  const y = value => 175 - value / max * 135;
  const chart = svg('svg',{viewBox:'0 0 530 215',class:'ix-line',role:'img','aria-label':plotted.map(item => item.label + '. ' + labels.map((month,i) => month + ' ' + item.values[i]).join(', ')).join('. ')});
  for (let step=0;step<=4;step++) {
    const value = max * step / 4;
    const label = percent ? Math.round(value) + '%' : currency ? '$' + Math.round(value / 1000) + 'k' : Math.round(value);
    chart.append(svg('line',{x1:52,x2:502,y1:y(value),y2:y(value),stroke:'#e8edf1'}),svg('text',{x:43,y:y(value)+4,'text-anchor':'end',fill:'#65727c','font-size':11},label));
  }
  plotted.forEach((item,index) => {
    const color = colors[index];
    const points = item.values.map((value,i) => x(i)+','+y(value)).join(' ');
    if (index === 0) chart.append(svg('polygon',{points:'52,175 '+points+' 502,175',fill:color,opacity:.08}));
    chart.append(svg('polyline',{points,fill:'none',stroke:color,'stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'}));
    item.values.forEach((value,i) => {
      const dot = svg('circle',{cx:x(i),cy:y(value),r:4,fill:color,stroke:'#fff','stroke-width':2});
      dot.append(svg('title',{},item.label + ' · ' + labels[i] + ' · ' + (currency ? money(value) : value + (percent ? '%' : ''))));
      chart.append(dot);
    });
  });
  labels.forEach((label,index) => chart.append(svg('text',{x:x(index),y:200,'text-anchor':'middle',fill:'#65727c','font-size':12},label)));
  parent.append(chart);
  const legend = el(parent,'div','','ix-legend');
  plotted.forEach((item,index) => {
    const entry = el(legend,'span',item.label);
    entry.style.setProperty('--series',colors[index]);
  });
}
function bars(parent,items,handler,{format=value=>String(value)}={}) {
  const maximum = Math.max(...items.map(item => item.value),1);
  const wrap = el(parent,'div','','ix-bars');
  items.forEach((item,index) => {
    const row = handler ? button(wrap,'',()=>handler(item),'ix-bar-row') : el(wrap,'div','','ix-bar-row');
    const header = el(row,'div','','ix-bar-label');
    el(header,'span',item.label);el(header,'strong',format(item.value));
    const track = el(row,'div','','ix-track');
    track.setAttribute('aria-hidden','true');
    const fill = el(track,'span');
    fill.style.width = item.value / maximum * 100 + '%';
    fill.style.background = colors[index % colors.length];
  });
}
function donut(parent,items,center,caption,handler) {
  const wrap = el(parent,'div','','ix-donut-wrap');
  const total = items.reduce((sum,item)=>sum+item.value,0);
  const chart = svg('svg',{viewBox:'0 0 200 200',class:'ix-donut',role:'img','aria-label':items.map(item=>item.label+' '+item.value).join(', ')});
  chart.append(svg('circle',{cx:100,cy:100,r:74,fill:'none',stroke:'#edf0f3','stroke-width':22}));
  let offset = 0;
  items.forEach((item,index) => {
    const part = total ? item.value / total * 100 : 0;
    const arc = svg('circle',{cx:100,cy:100,r:74,fill:'none',stroke:colors[index % colors.length],'stroke-width':22,pathLength:100,'stroke-dasharray':part+' '+(100-part),'stroke-dashoffset':-offset,transform:'rotate(-90 100 100)'});
    arc.append(svg('title',{},item.label+' · '+item.value));
    chart.append(arc);offset += part;
  });
  chart.append(svg('text',{x:100,y:101,'text-anchor':'middle','font-size':29,'font-weight':750,fill:'#22313d'},center),svg('text',{x:100,y:122,'text-anchor':'middle','font-size':11,fill:'#65727c'},caption));
  wrap.append(chart);
  const legend = el(wrap,'div','','ix-donut-legend');
  items.forEach((item,index) => {
    const entry = handler ? button(legend,'',()=>handler(item),'ix-legend-button') : el(legend,'div','','ix-legend-button');
    const dot = el(entry,'i');dot.style.background=colors[index % colors.length];dot.setAttribute('aria-hidden','true');
    el(entry,'span',item.label);el(entry,'strong',String(item.value));
  });
}
let dialogNumber = 0;
function dialog(root,title,build) {
  const modal = el(root,'dialog','','ix-dialog');
  const head = el(modal,'div','','ix-dialog-head');
  const heading = el(head,'h2',title);heading.id='hr-insight-dialog-title-'+(++dialogNumber);
  modal.setAttribute('aria-labelledby',heading.id);
  button(head,'Close',()=>modal.close());
  build(modal);
  modal.addEventListener('close',()=>modal.remove());
  modal.showModal();
}
function profile(root,person) {
  dialog(root,person.name,body=>{
    el(body,'p',person.title + ' · ' + person.branch,'ix-muted');
    const avatar = el(body,'div',person.name.split(' ').map(part=>part[0]).join(''),'ix-avatar ix-avatar-large');
    avatar.setAttribute('aria-hidden','true');
    const grid = el(body,'dl','','ix-profile-grid');
    for (const [label,value] of [['Employee ID',person.id],['Team',person.team],['Location',person.branch],['Tenure',person.tenure+' years'],['Phone',person.phone],['Email',person.email],['Sample address',person.address+', '+person.branch+' '+person.zip],['Medical election',person.medical],['Open enrollment',person.enrollment],['Dental / vision',(person.dental?'Dental':'Dental waived')+' · '+(person.vision?'Vision':'Vision waived')],['401(k)',person.retirement?'Participating':'Eligible'],['ADP review',person.check || 'Sample record matched']]) {
      const pair=el(grid,'div');el(pair,'dt',label);el(pair,'dd',value);
    }
    el(body,'p','Fictional demonstration profile.','ix-muted');
  });
}
function csvDownload(rows) {
  const fields = ['id','name','title','team','branch','zip','medical','enrollment'];
  const quote = value => '"'+String(value).replaceAll('"','""')+'"';
  const text = 'Sample data only\r\n'+fields.map(quote).join(',')+'\r\n'+rows.map(row=>fields.map(field=>quote(row[field])).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
  const anchor = document.createElement('a');anchor.href=url;anchor.download='Triton_HR_Sample_Roster.csv';anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function roster(parent,root,rows,{enrollment=false,defaultSearch='',defaultState='All statuses',onChange,onStateChange}={}) {
  const controls=el(parent,'div','','ix-controls');
  const searchLabel=el(controls,'label','Search people','ix-field ix-search');
  const search=el(searchLabel,'input');search.type='search';search.placeholder='Name, role, team, or location';search.value=defaultSearch;
  let state=defaultState,team='All teams',page=0,sort='Name A–Z';
  select(controls,enrollment?'Election status':'Team',enrollment?['All statuses',...enrollmentStates]:['All teams',...new Set(people.map(person=>person.team))],enrollment?state:team,value=>{if(enrollment){state=value;onStateChange?.(value);}else team=value;page=0;draw();});
  select(controls,'Sort',['Name A–Z','Name Z–A','Location'],sort,value=>{sort=value;draw();});
  button(controls,'Export sample CSV',()=>csvDownload(filtered()));
  const result=el(parent,'p','','ix-muted');result.setAttribute('role','status');
  const listing=el(parent,'div');
  const pagination=el(parent,'div','','ix-pagination');
  function filtered() {
    const query=search.value.trim().toLowerCase();
    return rows.filter(person=>(!enrollment || state==='All statuses' || person.enrollment===state)
      && (team==='All teams' || person.team===team)
      && [person.name,person.title,person.branch,person.team,person.id].some(value=>value.toLowerCase().includes(query)))
      .sort((a,b)=>sort==='Location'?a.branch.localeCompare(b.branch)||a.name.localeCompare(b.name):sort==='Name Z–A'?b.name.localeCompare(a.name):a.name.localeCompare(b.name));
  }
  function draw() {
    const matching=filtered();const pageCount=Math.max(1,Math.ceil(matching.length/10));page=Math.min(page,pageCount-1);
    result.textContent=matching.length+' sample employees · '+(enrollment?'election status':'directory');
    listing.replaceChildren();pagination.replaceChildren();
    if (!matching.length) {el(listing,'p','No sample employees match these filters.');return;}
    for(const person of matching.slice(page*10,page*10+10)) {
      const row=el(listing,'article','','ix-person');
      const identity=button(row,'',()=>profile(root,person),'ix-person-identity');
      el(identity,'span',person.name.split(' ').map(part=>part[0]).join(''),'ix-avatar');
      const text=el(identity,'span');el(text,'strong',person.name);el(text,'span',person.title,'ix-muted');
      const location=el(row,'div','','ix-person-location');el(location,'strong',person.branch);el(location,'span',person.team+' · '+person.id,'ix-muted');
      const status=el(row,'div','','ix-person-status');
      el(status,'span',enrollment?person.enrollment:person.medical+' medical','ix-pill '+(person.enrollment==='Complete'?'ix-good':''));
      if(enrollment && person.enrollment!=='Complete') {
        button(status,'Review election',()=>election(root,person,()=>{draw();onChange?.();}),'ix-small-button');
        const reminder=button(status,person.reminder?'Reminder queued · demo':'Queue demo reminder',()=>{
          person.reminder=true;reminder.textContent='Reminder queued · demo';reminder.disabled=true;
        },'ix-small-button');reminder.disabled=person.reminder;
      } else button(status,'View profile',()=>profile(root,person),'ix-small-button');
    }
    const previous=button(pagination,'Previous',()=>{page--;draw();});previous.disabled=page===0;
    el(pagination,'span','Page '+(page+1)+' of '+pageCount);
    const next=button(pagination,'Next',()=>{page++;draw();});next.disabled=page===pageCount-1;
  }
  search.oninput=()=>{page=0;draw();};draw();
}
function election(root,person,onChange) {
  dialog(root,'Sample election · '+person.name,body=>{
    el(body,'p','Preview an employee election and its payroll deduction handoff.','ix-muted');
    let medical=person.medical;
    select(body,'Medical plan',plans,medical,value=>{medical=value;});
    const consentLabel=el(body,'label','','ix-consent');
    const consent=el(consentLabel,'input');consent.type='checkbox';el(consentLabel,'span','Confirm this sample election');
    const feedback=el(body,'p','','ix-muted');feedback.setAttribute('role','status');
    button(body,'Confirm demo election',()=>{
      if(!consent.checked){feedback.textContent='Check the confirmation box to continue.';consent.focus();return;}
      person.medical=medical;person.enrollment='Complete';
      person.employeeCost=medical==='Waived'?0:medical==='HDHP'?150:255;
      person.employerCost=medical==='Waived'?0:medical==='HDHP'?465:585;
      body.close();onChange();
    });
  });
}
function sourceLinks(parent) {
  const sources=el(parent,'details','','ix-sources');el(sources,'summary','ADP capabilities used for this concept');
  el(sources,'p','ADP publishes payroll, reporting, benefits, enrollment, and carrier connection capabilities. This portal demonstrates a possible management view with sample records.');
  link(sources,'ADP Workforce Now capabilities','https://www.adp.com/what-we-offer/products/adp-workforce-now/capabilities');
  link(sources,'ADP benefits and enrollment','https://www.adp.com/what-we-offer/products/adp-workforce-now/benefits');
  link(sources,'ADP payroll','https://www.adp.com/what-we-offer/products/adp-workforce-now/payroll');
}

export function mountInsights(view,section,go) {
  const supported=['Overview','People Directory','ADP','Benefits & Leave','Open Enrollment'];
  if(!supported.includes(section))return false;
  const root=el(view,'section','','hr-insights');
  const title=section==='People Directory'?'Employee Roster':section==='Overview'?'Your people. The full picture.':section==='ADP'?'ADP Management Center':section==='Benefits & Leave'?'Benefits at a glance':'Open Enrollment';
  const descriptions={Overview:'A company-wide view of workforce, benefits, and the decisions ahead.','People Directory':'Explore the people behind the showroom, slab warehouse, and customer experience.',ADP:'Bring employee, payroll, and benefits signals into one management view.','Benefits & Leave':'See participation, plan choices, and the investment in your people.','Open Enrollment':'Track elections, spot gaps by branch, and follow progress toward completion.'};
  const hero=el(root,'header','','ix-hero');
  el(hero,'p','TRITON STONE GROUP / HUMAN RESOURCES','ix-eyebrow');
  el(hero,'h1',title);el(hero,'p',descriptions[section],'ix-deck');
  el(hero,'span','DEMO · Fictional workforce and financial data','ix-demo');
  const controls=el(root,'div','','ix-global-controls');
  select(controls,'Location',['All branches',...branches],selectedBranch,value=>{selectedBranch=value;draw();});
  select(controls,'Trend period',['Jul–Dec 2026','Oct–Dec 2026'],selectedPeriod==='6'?'Jul–Dec 2026':'Oct–Dec 2026',value=>{selectedPeriod=value.startsWith('Jul')?'6':'3';draw();});
  if(section==='Overview')button(controls,'Explore employee roster',()=>go('People Directory'));
  if(section==='ADP')link(controls,'Open ADP sign-in','https://signin.adp.com/');
  const live=el(root,'div');
  let medicalFilter='All plans';
  let electionStatus='All statuses';
  let annual=false;
  function draw() {
    live.replaceChildren();
    const rows=visiblePeople();
    if(section==='Overview')overview(rows);
    else if(section==='People Directory')directory(rows);
    else if(section==='ADP')adp(rows);
    else if(section==='Benefits & Leave')benefits(rows);
    else enrollment(rows);
  }
  function drill(title,rows,options={}) {
    dialog(root,title,body=>roster(body,root,rows,options));
  }
  function historical(rows,key,offsets) {
    const current=key==='count'?rows.length:key==='pay'?sum(rows,'monthlyPay'):pct(rows.filter(person=>person.enrollment==='Complete').length,rows.length);
    const scale=rows.length/144;
    return offsets.map(offset=>key==='count'?Math.max(0,Math.round(current+offset*scale)):key==='pay'?Math.max(0,Math.round(current*(1+offset/100))):Math.max(0,current+offset));
  }
  function overview(rows) {
    const complete=rows.filter(person=>person.enrollment==='Complete');
    const stats=el(live,'div','','ix-stats');
    metric(stats,'Employees',rows.length,'Sample roster · 3 branches',()=>go('People Directory'));
    metric(stats,'Monthly gross pay',money(sum(rows,'monthlyPay')),'↑ 2.1% vs. Nov · sample trend',()=>go('ADP'));
    metric(stats,'Benefits participation',pct(rows.filter(person=>person.medical!=='Waived').length,rows.length)+'%','Medical plan elections',()=>go('Benefits & Leave'));
    metric(stats,'Enrollment complete',pct(complete.length,rows.length)+'%',(rows.length-complete.length)+' people to follow up',()=>go('Open Enrollment'));
    const grid=el(live,'div','','ix-grid');
    lineChart(panel(grid,'Workforce trend','Sample active employees by month'),[{label:'Employees',values:historical(rows,'count',[-13,-9,-7,-4,-2,0])}]);
    donut(panel(grid,'Who makes the business run','Select a team to explore the roster'),group(rows,'team',['Showroom','Warehouse','Sales','Leadership','Operations']),String(rows.length),'employees',item=>drill(item.label,rows.filter(person=>person.team===item.label)));
    bars(panel(grid,'People by location','Select a branch to see its employees'),group(rows,'branch',branches),item=>drill(item.label,rows.filter(person=>person.branch===item.label)));
    lineChart(panel(grid,'Payroll trend','Sample monthly gross pay'),[{label:'Gross pay',values:historical(rows,'pay',[-8,-6,-4,-3,-2.1,0])}],{currency:true});
    donut(panel(grid,'Open enrollment','Select a status to see the employees behind it'),group(rows,'enrollment',enrollmentStates),pct(complete.length,rows.length)+'%','complete',item=>drill(item.label,rows,{enrollment:true,defaultState:item.label,onChange:draw}));
    bars(panel(grid,'Hiring outlook','Illustrative approved openings by stone business team'),[{label:'Slab warehouse',value:Math.max(1,Math.round(rows.length*.035))},{label:'Showroom & Design',value:Math.max(1,Math.round(rows.length*.028))},{label:'Outside Sales',value:Math.max(1,Math.round(rows.length*.021))}],()=>go('Hiring'));
    const focus=panel(live,'Where your attention matters','Open a priority to explore the detail');
    for(const [label,detail,target] of [
      ['Enrollment follow-up',(rows.length-complete.length)+' employees have unfinished elections.','Open Enrollment'],
      ['Payroll data review',rows.filter(person=>person.check).length+' sample records need a mapping or deduction review.','ADP'],
      ['Warehouse coverage','Review the sample hiring pipeline for slab handling and deliveries.','Hiring']
    ]) {
      const row=el(focus,'div','','ix-focus');const text=el(row,'div');el(text,'strong',label);el(text,'p',detail,'ix-muted');button(row,'Review',()=>go(target));
    }
  }
  function directory(rows) {
    const stats=el(live,'div','','ix-stats');
    metric(stats,'Employees',rows.length,'Fully fictional demonstration roster');
    metric(stats,'Locations',new Set(rows.map(person=>person.branch)).size,'Filter the location above');
    metric(stats,'Average tenure',(sum(rows,'tenure')/rows.length).toFixed(1)+' yrs','Sample service length');
    metric(stats,'Job titles',new Set(rows.map(person=>person.title)).size,'Showroom, warehouse, sales & support');
    const grid=el(live,'div','','ix-grid');
    bars(panel(grid,'Team distribution'),group(rows,'team',['Showroom','Warehouse','Sales','Leadership','Operations']),item=>drill(item.label,rows.filter(person=>person.team===item.label)));
    donut(panel(grid,'Years with Triton','Illustrative employee tenure'),[{label:'1–2 years',value:rows.filter(person=>person.tenure<=2).length},{label:'3–5 years',value:rows.filter(person=>person.tenure>=3&&person.tenure<=5).length},{label:'6+ years',value:rows.filter(person=>person.tenure>=6).length}],String(rows.length),'employees');
    const directory=panel(live,'Employee roster','144 generated employees are placeholders until your roster is supplied. Select a name to open a profile.');
    roster(directory,root,rows);
  }
  function adp(rows) {
    const status=el(live,'div','','ix-notice');el(status,'strong','ADP integration concept · sample data');
    el(status,'span',lastRefresh?'Demo snapshot refreshed '+lastRefresh:'Sample snapshot ready to review');
    button(status,'Refresh demo snapshot',()=>{lastRefresh=new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});draw();});
    const errors=rows.filter(person=>person.check);
    const stats=el(live,'div','','ix-stats');
    metric(stats,'Roster matched',rows.length-errors.length,errors.length+' sample exceptions to review');
    metric(stats,'Gross pay / month',money(sum(rows,'monthlyPay')),'Illustrative payroll period');
    metric(stats,'Overtime / month',money(sum(rows,'overtime')),'Warehouse and delivery coverage');
    metric(stats,'Medical deductions',money(sum(rows,'employeeCost')),'Monthly employee contribution');
    const grid=el(live,'div','','ix-grid');
    const cost=panel(grid,'Payroll by location','Monthly gross pay · select a branch');
    bars(cost,branches.map(label=>({label,value:sum(rows.filter(person=>person.branch===label),'monthlyPay')})),item=>drill(item.label,rows.filter(person=>person.branch===item.label)),{format:money});
    lineChart(panel(grid,'Gross pay & overtime','Sample monthly trend'),[{label:'Gross pay',values:historical(rows,'pay',[-8,-6,-4,-3,-2.1,0])},{label:'Overtime',values:[.8,.9,1.1,.95,1.05,1].map(factor=>Math.round(sum(rows,'overtime')*factor))}],{currency:true});
    donut(panel(grid,'Data review','Resolve an exception below to update this view'),[{label:'Matched',value:rows.length-errors.length},{label:'Needs review',value:errors.length}],pct(rows.length-errors.length,rows.length)+'%','matched');
    const feeds=panel(grid,'ADP data flows','Illustrative handoffs for an integration discussion');
    for(const [name,detail] of [['Employee roster','Titles, departments, branches & employment changes'],['Payroll summary','Gross pay, overtime & deduction totals'],['Benefits elections','Plan selections & employee contributions'],['Time & attendance','Approved hours & payroll exceptions']]) {
      const row=el(feeds,'div','','ix-feed');el(row,'strong',name);el(row,'span',detail,'ix-muted');el(row,'span','Sample snapshot','ix-pill');
    }
    const review=panel(live,'Items to review','Resolve sample exceptions to see the match rate update.');
    if(!errors.length)el(review,'p','All sample records in this view are matched.','ix-success');
    errors.forEach(person=>{
      const row=el(review,'div','','ix-focus');const text=el(row,'div');el(text,'strong',person.name+' · '+person.branch);el(text,'p',person.check,'ix-muted');
      button(row,'Resolve demo exception',()=>{person.check='';draw();});
    });
    sourceLinks(live);
  }
  function benefits(rows) {
    const stats=el(live,'div','','ix-stats');
    metric(stats,'Medical enrollment',pct(rows.filter(person=>person.medical!=='Waived').length,rows.length)+'%','Sample benefit elections',()=>go('Open Enrollment'));
    metric(stats,'Employer medical cost',money(sum(rows,'employerCost')),'Sample monthly contribution');
    metric(stats,'401(k) participation',pct(rows.filter(person=>person.retirement).length,rows.length)+'%','Illustrative participation');
    metric(stats,'Employee contribution',money(sum(rows,'employeeCost')),'Sample monthly medical deductions');
    const grid=el(live,'div','','ix-grid');
    donut(panel(grid,'Medical plan choices','Select a plan to explore its members'),group(rows,'medical',plans),String(rows.filter(person=>person.medical!=='Waived').length),'enrolled',item=>drill(item.label,rows.filter(person=>person.medical===item.label)));
    bars(panel(grid,'Participation across benefits'),[
      {label:'Medical',value:pct(rows.filter(person=>person.medical!=='Waived').length,rows.length)},
      {label:'Dental',value:pct(rows.filter(person=>person.dental).length,rows.length)},
      {label:'Vision',value:pct(rows.filter(person=>person.vision).length,rows.length)},
      {label:'401(k)',value:pct(rows.filter(person=>person.retirement).length,rows.length)}
    ],item=>drill(item.label+' participants',rows.filter(person=>item.label==='Medical'?person.medical!=='Waived':item.label==='Dental'?person.dental:item.label==='Vision'?person.vision:person.retirement)),{format:value=>value+'%'});
    const contribution=panel(grid,'Who contributes','Sample monthly medical premiums');
    donut(contribution,[{label:'Employer',value:sum(rows,'employerCost')},{label:'Employees',value:sum(rows,'employeeCost')}],money(sum(rows,'employerCost')+sum(rows,'employeeCost')),'per month');
    lineChart(panel(grid,'Benefits investment trend','Illustrative employer medical cost'),[{label:'Employer contribution',values:[.88,.91,.94,.96,.98,1].map(factor=>Math.round(sum(rows,'employerCost')*factor))}],{currency:true});
    const compare=panel(live,'Compare sample medical plans','Illustrative employee-only contributions. HR can define actual plans and rates later.');
    const toggle=el(compare,'div','','ix-controls');
    select(toggle,'Contribution view',['Monthly','Annual'],annual?'Annual':'Monthly',value=>{annual=value==='Annual';draw();});
    const cards=el(compare,'div','','ix-plan-grid');
    for(const [plan,cost,detail] of [['HDHP',150,'Higher deductible · HSA eligible concept'],['PPO',255,'Broader cost sharing concept'],['Waived',0,'Employee declines medical coverage']]) {
      const card=el(cards,'div','','ix-plan');el(card,'h3',plan);el(card,'strong',money(cost*(annual?12:1)),'ix-plan-cost');el(card,'span',annual?'per year':'per month','ix-muted');el(card,'p',detail,'ix-muted');
      button(card,'View sample participants',()=>drill(plan,rows.filter(person=>person.medical===plan)));
    }
    button(compare,'Open enrollment dashboard',()=>go('Open Enrollment'));
    sourceLinks(live);
  }
  function enrollment(rows) {
    const complete=rows.filter(person=>person.enrollment==='Complete').length;
    const stats=el(live,'div','','ix-stats');
    metric(stats,'Eligible employees',rows.length,'Sample enrollment campaign');
    metric(stats,'Elections complete',complete,pct(complete,rows.length)+'% of eligible employees');
    metric(stats,'In progress',rows.filter(person=>person.enrollment==='In progress').length,'Employee follow-up opportunity');
    metric(stats,'Not started',rows.filter(person=>person.enrollment==='Not started').length,'Prioritize branch outreach');
    const grid=el(live,'div','','ix-grid');
    donut(panel(grid,'Enrollment progress','Select a group to review its elections'),group(rows,'enrollment',enrollmentStates),pct(complete,rows.length)+'%','complete',item=>drill(item.label,rows,{enrollment:true,defaultState:item.label,onChange:draw}));
    const byBranch=panel(grid,'Completion by location','Select a location to review unfinished elections');
    bars(byBranch,branches.filter(location=>rows.some(person=>person.branch===location)).map(label=>{const group=rows.filter(person=>person.branch===label);return {label,value:pct(group.filter(person=>person.enrollment==='Complete').length,group.length)};}),item=>drill(item.label,rows.filter(person=>person.branch===item.label&&person.enrollment!=='Complete'),{enrollment:true,onChange:draw}),{format:value=>value+'%'});
    lineChart(panel(grid,'Campaign momentum','Illustrative progress ending at current demo elections'),[{label:'Complete',values:historical(rows,'enrollment',[-60,-48,-33,-20,-8,0])}],{percent:true});
    donut(panel(grid,'Medical elections','Sample choices across eligible employees'),group(rows,'medical',plans),String(rows.length),'eligible');
    const elections=panel(live,'Election review','Review a fictional election, compare the plan, and confirm it to update the charts. Reminder buttons queue a demo status.');
    const filter=el(elections,'div','','ix-controls');
    select(filter,'Medical plan',['All plans',...plans],medicalFilter,value=>{medicalFilter=value;draw();});
    roster(elections,root,rows.filter(person=>medicalFilter==='All plans'||person.medical===medicalFilter),{enrollment:true,defaultState:electionStatus,onStateChange:value=>{electionStatus=value;},onChange:draw});
    sourceLinks(live);
  }
  draw();
  return true;
}

export function mountWorkflowInsights(parent,section,go) {
  const summaries={
    Hiring:['Hiring pipeline',[{label:'Warehouse applicants',value:32},{label:'Showroom applicants',value:24},{label:'Sales applicants',value:18}],'Applicants, interviews, and offers across the stone business.'],
    Onboarding:['Day 1 readiness',[{label:'Showroom & Design',value:92},{label:'Slab Warehouse',value:87},{label:'Outside Sales',value:94}],'Illustrative readiness by team · percent'],
    'Payroll & Job Changes':['Pending changes',[{label:'Promotions',value:4},{label:'Transfers',value:3},{label:'Pay changes',value:6}],'Sample changes awaiting the next handoff.'],
    'Training & Compliance':['Training completion',[{label:'Forklift safety',value:88},{label:'Slab handling',value:94},{label:'Handbook acknowledgment',value:97}],'Illustrative completion by training topic · percent'],
    'Performance & Development':['Review completion',[{label:'Showroom & Design',value:85},{label:'Slab Warehouse',value:78},{label:'Sales',value:92}],'Illustrative manager review completion · percent'],
    'HR Requests':['Requests this month',[{label:'Policy questions',value:18},{label:'Benefits questions',value:27},{label:'Job changes',value:11}],'Sample request mix for management review.'],
    'Employee Relations':['Case follow-up',[{label:'New',value:3},{label:'In review',value:5},{label:'Closed',value:12}],'Fictional aggregated case volumes.'],
    Offboarding:['Departure handoffs',[{label:'Access removed',value:100},{label:'Equipment returned',value:88},{label:'Manager handoff',value:75}],'Illustrative completion by handoff · percent']
  };
  const summary=summaries[section];if(!summary)return;
  const wrapper=el(parent,'section','','hr-insights ix-workflow-overview');
  const grid=el(wrapper,'div','','ix-grid');
  bars(panel(grid,summary[0],summary[2]),summary[1]);
  lineChart(panel(grid,'Six-month activity','Fictional monthly '+section.toLowerCase()+' volume'),[{label:section,values:[17,23,20,28,31,35]}]);
  button(wrapper,'See the company-wide picture',()=>go('Overview'));
}
