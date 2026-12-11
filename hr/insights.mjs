import {rosterSeed} from './sample-roster.mjs?v=1';
const colors = ['#263e96','#47896a','#7e6cb2','#c9615b','#c49b3f','#408ba2'];
const branches = [...new Set(rosterSeed.map(person => person.branch))].sort();
const enrollmentStates = ['Complete','In progress','Not started'];
const plans = ['HDHP','PPO','Waived'];
const months = ['Jul','Aug','Sep','Oct','Nov','Dec'];
const money = value => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);
const pct = (part,total) => total ? Math.round(part / total * 100) : 0;
const sum = (rows, key) => rows.reduce((total,row) => total + row[key],0);
const people = rosterSeed.map((seed,i) => {
  const {name,title,team,branch,status} = seed;
  const medical = i % 10 < 6 ? 'HDHP' : i % 10 < 9 ? 'PPO' : 'Waived';
  const monthlyPay = 3200 + (i % 13) * 190 + (team === 'Leadership' ? 2100 : 0);
  const overtime = team === 'Warehouse' ? 120 + i % 5 * 38 : 0;
  return {
    id:'DEMO-' + String(i + 1).padStart(4,'0'),
    name,status,
    title,team,branch,phone:'757-555-' + String(100 + i % 100).padStart(4,'0'),
    email:'employee' + (i + 1) + '@example.invalid',
    address:(2700 + i * 7) + ' Sample Lane',zip:'ZIP unavailable in source',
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
  return people.filter(person => person.status === 'Active' && (selectedBranch === 'All branches' || person.branch === selectedBranch));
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
  const palette=parent.closest('.ix-adp')?['#d0271d','#616775','#87939c']:colors;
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
    chart.append(svg('line',{x1:52,x2:502,y1:y(value),y2:y(value),stroke:'#dce3ee'}),svg('text',{x:43,y:y(value)+4,'text-anchor':'end',fill:'#506078','font-size':11},label));
  }
  plotted.forEach((item,index) => {
    const color = palette[index];
    const points = item.values.map((value,i) => x(i)+','+y(value)).join(' ');
    if (index === 0) chart.append(svg('polygon',{points:'52,175 '+points+' 502,175',fill:color,opacity:.08}));
    chart.append(svg('polyline',{points,fill:'none',stroke:color,'stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'}));
    item.values.forEach((value,i) => {
      const dot = svg('circle',{cx:x(i),cy:y(value),r:4,fill:color,stroke:'#eef2f7','stroke-width':2});
      dot.append(svg('title',{},item.label + ' · ' + labels[i] + ' · ' + (currency ? money(value) : value + (percent ? '%' : ''))));
      chart.append(dot);
    });
  });
  labels.forEach((label,index) => chart.append(svg('text',{x:x(index),y:200,'text-anchor':'middle',fill:'#506078','font-size':12},label)));
  parent.append(chart);
  const legend = el(parent,'div','','ix-legend');
  plotted.forEach((item,index) => {
    const entry = el(legend,'span',item.label);
    entry.style.setProperty('--series',colors[index]);
  });
}
function bars(parent,items,handler,{format=value=>String(value)}={}) {
  if (items.length > 10) {
    const allCount = items.length;
    items = [...items].sort((a,b) => b.value-a.value).slice(0,10);
    el(parent,'p','Top 10 of '+allCount+' locations · use the location filter to explore every branch.','ix-muted');
  }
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
    fill.style.background = parent.closest('.ix-adp') ? ['#d0271d','#565e6c','#a9afb8'][index%3] : colors[index % colors.length];
  });
}
function donut(parent,items,center,caption,handler) {
  const tone = (item,index) => ['Complete','Matched','Employer'].includes(item.label) ? '#47896a'
    : ['Needs review','Not started','Over 14 days'].includes(item.label) ? '#c9615b' : colors[index % colors.length];
  const wrap = el(parent,'div','','ix-donut-wrap');
  const total = items.reduce((sum,item)=>sum+item.value,0);
  const chart = svg('svg',{viewBox:'0 0 200 200',class:'ix-donut',role:'img','aria-label':items.map(item=>item.label+' '+item.value).join(', ')});
  chart.append(svg('circle',{cx:100,cy:100,r:74,fill:'none',stroke:'#dce3ee','stroke-width':22}));
  let offset = 0;
  items.forEach((item,index) => {
    const part = total ? item.value / total * 100 : 0;
    const arc = svg('circle',{cx:100,cy:100,r:74,fill:'none',stroke:tone(item,index),'stroke-width':22,pathLength:100,'stroke-dasharray':part+' '+(100-part),'stroke-dashoffset':-offset,transform:'rotate(-90 100 100)'});
    arc.append(svg('title',{},item.label+' · '+item.value));
    chart.append(arc);offset += part;
  });
  chart.append(svg('text',{x:100,y:101,'text-anchor':'middle','font-size':29,'font-weight':750,fill:'#172033'},center),svg('text',{x:100,y:122,'text-anchor':'middle','font-size':11,fill:'#506078'},caption));
  wrap.append(chart);
  const legend = el(wrap,'div','','ix-donut-legend');
  items.forEach((item,index) => {
    const entry = handler ? button(legend,'',()=>handler(item),'ix-legend-button') : el(legend,'div','','ix-legend-button');
    const dot = el(entry,'i');dot.style.background=tone(item,index);dot.setAttribute('aria-hidden','true');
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
    for (const [label,value] of [['Employment status',person.status],['Employee ID',person.id],['Team',person.team],['Location',person.branch],['Tenure',person.tenure+' years'],['Phone',person.phone],['Email',person.email],['Sample address',person.address+', '+person.branch+' '+person.zip],['Medical election',person.medical],['Open enrollment',person.enrollment],['Dental / vision',(person.dental?'Dental':'Dental waived')+' · '+(person.vision?'Vision':'Vision waived')],['401(k)',person.retirement?'Participating':'Eligible'],['ADP review',person.check || 'Sample record matched']]) {
      const pair=el(grid,'div');el(pair,'dt',label);el(pair,'dd',value);
    }
    button(body,'Open sample evaluation',()=>evaluationDialog(root,person));
    el(body,'p','Fictional demonstration profile.','ix-muted');
  });
}
function csvDownload(rows) {
  const fields = ['id','name','title','team','branch','status','medical','enrollment'];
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
  let state=defaultState,team='All teams',employment='All employment statuses',page=0,sort='Name A–Z';
  select(controls,enrollment?'Election status':'Team',enrollment?['All statuses',...enrollmentStates]:['All teams',...new Set(people.map(person=>person.team))],enrollment?state:team,value=>{if(enrollment){state=value;onStateChange?.(value);}else team=value;page=0;draw();});
  if (!enrollment) select(controls,'Employment status',['All employment statuses','Active','Terminated'],employment,value=>{employment=value;page=0;draw();});
  select(controls,'Sort',['Name A–Z','Name Z–A','Location'],sort,value=>{sort=value;draw();});
  button(controls,'Export sample CSV',()=>csvDownload(filtered()));
  const result=el(parent,'p','','ix-muted');result.setAttribute('role','status');
  const listing=el(parent,'div');
  const pagination=el(parent,'div','','ix-pagination');
  function filtered() {
    const query=search.value.trim().toLowerCase();
    return rows.filter(person=>(employment==='All employment statuses'||person.status===employment) && (!enrollment || state==='All statuses' || person.enrollment===state)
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
      const location=el(row,'div','','ix-person-location');el(location,'strong',person.branch);el(location,'span',person.team+' · '+person.id+' · '+person.status,'ix-muted');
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
  const supported=['Overview','People Directory','Org Chart','ADP','Benefits & Leave','Open Enrollment'];
  if(!supported.includes(section))return false;
  const root=el(view,'section','',section==='ADP'?'hr-insights ix-adp':'hr-insights');
  const title=section==='Org Chart'?'Organization Chart':section==='People Directory'?'Employee Roster':section==='Overview'?'Your people. The full picture.':section==='ADP'?'ADP Management Center':section==='Benefits & Leave'?'Benefits at a glance':'Open Enrollment';
  const descriptions={'Org Chart':'Explore a sample reporting structure and open the people behind each location.',Overview:'A company-wide view of workforce, benefits, and the decisions ahead.','People Directory':'Explore the people behind the showroom, slab warehouse, and customer experience.',ADP:'Bring employee, payroll, and benefits signals into one management view.','Benefits & Leave':'See participation, plan choices, and the investment in your people.','Open Enrollment':'Track elections, spot gaps by branch, and follow progress toward completion.'};
  const hero=el(root,'header','','ix-hero');
  if(section==='ADP')el(hero,'span','ADP','ix-adp-brand');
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
    else if(section==='Org Chart')orgChart(rows);
    else if(section==='People Directory')directory(people.filter(person=>selectedBranch==='All branches'||person.branch===selectedBranch));
    else if(section==='ADP')adp(rows);
    else if(section==='Benefits & Leave')benefits(rows);
    else enrollment(rows);
  }
  function drill(title,rows,options={}) {
    dialog(root,title,body=>roster(body,root,rows,options));
  }
  function historical(rows,key,offsets) {
    const current=key==='count'?rows.length:key==='pay'?sum(rows,'monthlyPay'):pct(rows.filter(person=>person.enrollment==='Complete').length,rows.length);
    const scale=rows.length/people.filter(person=>person.status==='Active').length;
    return offsets.map(offset=>key==='count'?Math.max(0,Math.round(current+offset*scale)):key==='pay'?Math.max(0,Math.round(current*(1+offset/100))):Math.max(0,current+offset));
  }
  function overview(rows) {
    const complete=rows.filter(person=>person.enrollment==='Complete');
    const stats=el(live,'div','','ix-stats');
    metric(stats,'Employees',rows.length,'Sample roster · '+branches.length+' locations',()=>go('People Directory'));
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
    metric(stats,'Roster records',rows.length,rows.filter(person=>person.status==='Active').length+' active · '+rows.filter(person=>person.status!=='Active').length+' terminated');
    metric(stats,'Locations',new Set(rows.map(person=>person.branch)).size,'Filter the location above');
    metric(stats,'Average tenure',(sum(rows,'tenure')/rows.length).toFixed(1)+' yrs','Sample service length');
    metric(stats,'Job titles',new Set(rows.map(person=>person.title)).size,'Showroom, warehouse, sales & support');
    const grid=el(live,'div','','ix-grid');
    bars(panel(grid,'Team distribution'),group(rows,'team',['Showroom','Warehouse','Sales','Leadership','Operations']),item=>drill(item.label,rows.filter(person=>person.team===item.label)));
    donut(panel(grid,'Years with Triton','Illustrative employee tenure'),[{label:'1–2 years',value:rows.filter(person=>person.tenure<=2).length},{label:'3–5 years',value:rows.filter(person=>person.tenure>=3&&person.tenure<=5).length},{label:'6+ years',value:rows.filter(person=>person.tenure>=6).length}],String(rows.length),'employees');
    const directory=panel(live,'Employee roster','Fictional identities based on the supplied roster’s job titles and locations. Select a name to open a profile.');
    roster(directory,root,rows);
  }

  function orgChart(rows) {
    const notice=el(live,'div','','ix-notice');
    el(notice,'strong','Illustrative reporting relationships');
    el(notice,'span','The roster supplies job titles and locations. Reporting lines in this demo are illustrative.');
    const chart=panel(live,'Organization chart','Follow the lines from leadership down to locations and employees. Select a person for their profile. Scroll sideways to explore branches on smaller screens.');
    const controls=el(chart,'div','','ix-controls');
    let mode='Locations',page=0,query='';
    const opened=new Set();
    select(controls,'View',['Locations','Corporate leadership'],mode,value=>{mode=value;page=0;renderTree();});
    const label=el(controls,'label','Find a location or employee','ix-field ix-search');
    const search=el(label,'input');search.type='search';search.placeholder='Location, name, or title';
    const result=el(chart,'p','','ix-muted');result.setAttribute('role','status');
    const viewport=el(chart,'div','','ix-tree-viewport');viewport.tabIndex=0;
    viewport.setAttribute('aria-label','Organization hierarchy. Scroll horizontally to explore branches.');
    const pages=el(chart,'div','','ix-pagination');
    const active=people.filter(person=>person.status==='Active');
    const ceo=active.find(person=>person.title==='Chief Executive Officer');
    const coo=active.find(person=>person.title==='Chief Operations Officer');
    function personNode(parent,person) {
      const card=button(parent,'',()=>profile(root,person),'ix-tree-card ix-tree-person');
      el(card,'span',person.name.split(' ').map(part=>part[0]).join(''),'ix-avatar');
      el(card,'strong',person.name);el(card,'span',person.title,'ix-muted');
      return card;
    }
    function childList(parent){return el(parent,'ul','','ix-tree-children');}
    function renderTree(){
      viewport.replaceChildren();pages.replaceChildren();
      const tree=el(viewport,'ul','','ix-tree');tree.setAttribute('aria-label','Illustrative reporting structure');
      const company=el(tree,'li');
      if(ceo)personNode(company,ceo);else el(company,'div','Triton Stone Group','ix-tree-card');
      const leadership=childList(company);
      const executive=el(leadership,'li');
      if(mode==='Corporate leadership'){
        el(executive,'div','Corporate leadership','ix-tree-card ix-tree-group');
        const leaders=rows.filter(person=>person.team==='Leadership'&&person!==ceo&&(person.name+' '+person.title+' '+person.branch).toLowerCase().includes(query));
        const shown=leaders.slice(page*4,page*4+4);
        const children=childList(executive);
        for(const person of shown){const item=el(children,'li');personNode(item,person);el(item,'p',person.branch,'ix-muted');}
        result.textContent=leaders.length+' leadership roles · four branches per page';
        if(!shown.length)el(executive,'p','No leadership roles match this search.','ix-muted');
        pagination(leaders.length);
        viewport.scrollLeft=Math.max(0,(viewport.scrollWidth-viewport.clientWidth)/2);
        return;
      }
      if(coo)personNode(executive,coo);else el(executive,'div','Branch operations','ix-tree-card ix-tree-group');
      const locations=[...new Set(rows.map(person=>person.branch))].sort().filter(location=>location.toLowerCase().includes(query)||rows.some(person=>person.branch===location&&(person.name+' '+person.title).toLowerCase().includes(query)));
      page=Math.min(page,Math.max(0,Math.ceil(locations.length/4)-1));
      const branches=childList(executive);
      for(const location of locations.slice(page*4,page*4+4)){
        const members=rows.filter(person=>person.branch===location);
        const item=el(branches,'li');
        const locationCard=el(item,'div','','ix-tree-card ix-tree-group');
        el(locationCard,'strong',location);el(locationCard,'span',members.length+' employees','ix-muted');
        const manager=members.find(person=>/branch manager|rdc manager|operations manager/i.test(person.title));
        const managerList=childList(item);const managerItem=el(managerList,'li');
        if(manager)personNode(managerItem,manager);
        else el(managerItem,'div','Location team','ix-tree-card');
        const staff=members.filter(person=>person!==manager&&person!==ceo&&person!==coo);
        const list=childList(managerItem);list.classList.add('ix-tree-staff');
        const visible=opened.has(location)?staff:staff.slice(0,3);
        for(const person of visible){const personItem=el(list,'li');personNode(personItem,person);}
        if(staff.length>3){
          const moreItem=el(list,'li');
          const more=button(moreItem,opened.has(location)?'Show fewer employees':'Show all '+staff.length+' employees',()=>{opened.has(location)?opened.delete(location):opened.add(location);renderTree();},'ix-tree-card ix-tree-more');
          more.setAttribute('aria-expanded',String(opened.has(location)));
        }
        const rosterItem=el(list,'li');
        button(rosterItem,'Open location roster',()=>{selectedBranch=location;go('People Directory');},'ix-tree-card ix-tree-more');
      }
      result.textContent=locations.length+' locations · '+rows.length+' active sample employees · four location branches per page';
      if(!locations.length)el(executive,'p','No locations or employees match this search.','ix-muted');
      pagination(locations.length);
      viewport.scrollLeft=Math.max(0,(viewport.scrollWidth-viewport.clientWidth)/2);
    }
    function pagination(total){
      const count=Math.max(1,Math.ceil(total/4));
      const previous=button(pages,'Previous branches',()=>{page--;renderTree();});previous.disabled=page===0;
      el(pages,'span','Page '+(page+1)+' of '+count);
      const next=button(pages,'Next branches',()=>{page++;renderTree();});next.disabled=page+1>=count;
    }
    search.oninput=()=>{query=search.value.trim().toLowerCase();page=0;renderTree();};
    renderTree();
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
    const destinations=panel(live,'Your ADP workforce view','Start with the employee record, then explore the connected HR processes.');
    const shortcuts=el(destinations,'div','','ix-adp-shortcuts');
    for(const [title,detail,target] of [
      ['Organization chart','Explore locations, sample leadership, and employee profiles','Org Chart'],
      ['Employee roster',rows.length+' active sample employees across '+new Set(rows.map(person=>person.branch)).size+' locations','People Directory'],
      ['Evaluations & development','Review cycles, employee goals, manager feedback, and completion','Performance & Development'],
      ['Benefits & elections','Medical selections, contribution amounts, and enrollment progress','Benefits & Leave'],
      ['Payroll & job changes','Pay changes, effective dates, and approval handoffs','Payroll & Job Changes']
    ]){const card=button(shortcuts,'',()=>go(target),'ix-adp-shortcut');el(card,'strong',title);el(card,'span',detail,'ix-muted');el(card,'span','Open view →','ix-adp-link');}
    const feeds=panel(live,'What ADP could feed into Triton HR','Select a feed to preview sample fields and see where the data would be used.');
    const feedGrid=el(feeds,'div','','ix-adp-feed-grid');
    const feedDefinitions=[
      ['Employee master','Employee ID, name, job title, location, employment status','Employee roster, profiles, onboarding & departures','Worker records / approved export','workers'],
      ['Payroll & deductions','Pay period, gross pay, overtime, employee deduction amounts','Payroll reporting and benefit contribution review','Payroll export or available payroll APIs','payroll'],
      ['Time & attendance','Regular hours, overtime hours, timecard approval status','Coverage planning and payroll exceptions','Timecard APIs / approved export','time'],
      ['Time-off balances','Plan name, available hours, balance date','Leave visibility and manager planning','Time-off balances API / approved export','leave'],
      ['Benefits & enrollment','Plan selection, election status, employee contribution','Enrollment completion and benefits participation','Available benefits feeds / approved export','benefits'],
      ['Evaluations & goals','Review cycle, review stage, goal progress, manager feedback','Evaluation completion and development conversations','Performance module / approved report export','reviews']
    ];
    for(const [title,fields,usage,source,key] of feedDefinitions){
      const card=button(feedGrid,'',()=>dialog(root,title+' · sample feed',body=>{
        el(body,'p','Potential source · '+source,'ix-muted');
        el(body,'h3','Data coming into the portal');el(body,'p',fields);
        el(body,'h3','Used in Triton HR');el(body,'p',usage);
        const list=el(body,'div','','ix-adp-preview');
        for(const person of rows.slice(0,5)){
          const record=el(list,'div','','ix-focus');const text=el(record,'div');el(text,'strong',person.name);el(text,'span',person.branch,'ix-muted');
          const value=key==='workers'?person.title+' · '+person.status:key==='payroll'?money(person.monthlyPay)+' gross · '+money(person.employeeCost)+' medical deduction':key==='time'?'80 regular hours · '+(person.overtime?6:0)+' overtime hours · Approved':key==='leave'?(24+Number(person.id.slice(-2))%60)+' PTO hours available':key==='benefits'?person.medical+' · '+person.enrollment:reviewFor(person).stage;
          el(record,'span',value,'ix-muted');
        }
      }),'ix-adp-feed');el(card,'span','Potential inbound feed','ix-pill');el(card,'h3',title);el(card,'p',fields,'ix-muted');el(card,'span','Preview fields & records →','ix-adp-link');
    }
    el(feeds,'p','The production feeds would be selected after confirming Triton’s ADP product, enabled modules, API access, and approved exports. Performance and benefits fields may require module-specific exports or approved connectors.','ix-muted');
    const flow=panel(live,'From ADP to an HR decision','A management view of the proposed data flow');
    const steps=el(flow,'ol','','ix-adp-flow');
    for(const [title,detail] of [['ADP source','Authorized employee, pay, time, benefits, or talent records'],['Review & map','Match employee IDs, locations, departments, and effective dates'],['Triton HR views','Roster, evaluations, payroll, leave, and enrollment dashboards']]){const step=el(steps,'li');el(step,'strong',title);el(step,'span',detail,'ix-muted');}
    const review=panel(live,'Items to review','Resolve sample exceptions to see the match rate update.');
    if(!errors.length)el(review,'p','All sample records in this view are matched.','ix-success');
    errors.forEach(person=>{
      const row=el(review,'div','','ix-focus');const text=el(row,'div');el(text,'strong',person.name+' · '+person.branch);el(text,'p',person.check,'ix-muted');
      button(row,'Resolve demo exception',()=>{person.check='';draw();});
    });
    sourceLinks(live);
    link(live,'ADP API catalog','https://developers.adp.com/articles/guides/adp-workforce-now-api-catalog');
    link(live,'ADP performance management','https://apps.adp.com/en-US/apps/188493/adp-workforce-now%C2%AE-performance-management/features');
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
    metric(stats,'Eligible employees',rows.length,'Active sample employees');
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

const reviewRecords=new Map();
function reviewFor(person) {
  if(!reviewRecords.has(person.id)){
    const index=Number(person.id.slice(-4));
    reviewRecords.set(person.id,{
      stage:index%10<7?'Complete':index%10===7?'Self assessment':index%10===8?'Manager review':'HR calibration',
      rating:String(2+index%3),
      progress:35+index%66,
      goal:person.team==='Warehouse'?'Improve safe slab handling and inventory accuracy':person.team==='Sales'?'Strengthen customer follow-up and account growth':person.team==='Showroom'?'Build product knowledge and improve customer handoffs':'Improve cross-team handoffs and process consistency',
      feedback:'Sample manager feedback for the demonstration.'
    });
  }
  return reviewRecords.get(person.id);
}
function evaluationDialog(root,person,onChange=()=>{}) {
  const review=reviewFor(person);
  dialog(root,'Employee evaluation · '+person.name,body=>{
    el(body,'p',person.title+' · '+person.branch+' · Sample review cycle','ix-muted');
    el(body,'p','Review stage · '+review.stage,'ix-pill');
    el(body,'h3','Development goal');el(body,'p',review.goal);el(body,'p','Goal progress · '+review.progress+'%','ix-muted');
    let rating=review.rating;
    select(body,'Overall rating',['1','2','3','4','5'],rating,value=>{rating=value;});
    const label=el(body,'label','Manager feedback','ix-field');
    const feedback=el(label,'textarea');feedback.value=review.feedback;feedback.rows=4;
    el(body,'p','1 = Needs improvement · 3 = Meets expectations · 5 = Exceptional','ix-muted');
    const actions=el(body,'div','','ix-controls');
    button(actions,'Save demo feedback',()=>{review.rating=rating;review.feedback=feedback.value;body.close();onChange();});
    button(actions,'Complete demo evaluation',()=>{review.rating=rating;review.feedback=feedback.value;review.stage='Complete';body.close();onChange();});
  });
}
function evaluationCenter(parent,root,onChange) {
  const rows=people.filter(person=>person.status==='Active');
  const card=panel(parent,'Employee evaluations','Select an employee to review a sample goal, rating, and manager feedback.');
  const stages=['Self assessment','Manager review','HR calibration','Complete'];
  const stats=el(card,'div','','ix-stats');
  for(const stage of stages)metric(stats,stage,rows.filter(person=>reviewFor(person).stage===stage).length,'Sample review records');
  const controls=el(card,'div','','ix-controls');
  const searchLabel=el(controls,'label','Find an evaluation','ix-field ix-search');
  const search=el(searchLabel,'input');search.type='search';search.placeholder='Employee, title, or location';
  let stage='All stages',location='All locations',page=0;
  select(controls,'Review stage',['All stages',...stages],stage,value=>{stage=value;page=0;draw();});
  select(controls,'Location',['All locations',...branches],location,value=>{location=value;page=0;draw();});
  const count=el(card,'p','','ix-muted');count.setAttribute('role','status');
  const list=el(card,'div');const pagination=el(card,'div','','ix-pagination');
  function draw(){
    const query=search.value.trim().toLowerCase();
    const matched=rows.filter(person=>(stage==='All stages'||reviewFor(person).stage===stage)&&(location==='All locations'||person.branch===location)&&[person.name,person.title,person.branch].some(value=>value.toLowerCase().includes(query)));
    page=Math.min(page,Math.max(0,Math.ceil(matched.length/8)-1));
    list.replaceChildren();pagination.replaceChildren();count.textContent=matched.length+' sample evaluations';
    for(const person of matched.slice(page*8,page*8+8)){
      const row=el(list,'div','','ix-focus');const text=el(row,'div');el(text,'strong',person.name);el(text,'span',person.title+' · '+person.branch,'ix-muted');el(text,'span',reviewFor(person).stage,'ix-pill');
      button(row,'Open evaluation',()=>evaluationDialog(root,person,onChange));
    }
    if(!matched.length)el(list,'p','No sample evaluations match these filters.');
    const previous=button(pagination,'Previous',()=>{page--;draw();});previous.disabled=page===0;
    el(pagination,'span','Page '+(page+1)+' of '+Math.max(1,Math.ceil(matched.length/8)));
    const next=button(pagination,'Next',()=>{page++;draw();});next.disabled=(page+1)*8>=matched.length;
  }
  search.oninput=()=>{page=0;draw();};draw();
}

export function mountWorkflowInsights(parent,section,go) {
  const reports = {
    Hiring: hiringReport,
    Onboarding: onboardingReport,
    'HR Requests': serviceReport,
    'Payroll & Job Changes': payrollReport,
    'Training & Compliance': trainingReport,
    'Performance & Development': performanceReport,
    'Employee Relations': relationsReport,
    Offboarding: offboardingReport
  };
  if (!reports[section]) return;
  const root = el(parent,'section','','hr-insights ix-workflow-overview');
  el(root,'p','Illustrative management scenario · fictional results','ix-muted');
  const content = el(root,'div');
  function outcome(parent,label,value,detail,tone) {
    const tile = metric(parent,label,value,detail);
    tile.classList.add('ix-outcome',tone === 'good' ? 'ix-positive' : 'ix-negative');
  }
  function banner(parent,title,detail,tone) {
    const block = el(parent,'div','','ix-report-banner '+(tone === 'good' ? 'ix-positive' : 'ix-negative'));
    el(block,'strong',title);el(block,'p',detail,'ix-muted');
  }
  function ring(parent,value,label,tone) {
    const color = tone === 'good' ? '#47896a' : '#c9615b';
    const graphic = svg('svg',{viewBox:'0 0 180 130',class:'ix-gauge',role:'img','aria-label':label+' '+value+'%'});
    graphic.append(svg('path',{d:'M 20 95 A 70 70 0 0 1 160 95',fill:'none',stroke:'#dce3ee','stroke-width':16,'stroke-linecap':'round'}));
    graphic.append(svg('path',{d:'M 20 95 A 70 70 0 0 1 160 95',fill:'none',stroke:color,'stroke-width':16,pathLength:100,'stroke-dasharray':value+' 100','stroke-linecap':'round'}));
    graphic.append(svg('text',{x:90,y:90,'text-anchor':'middle',fill:'#172033','font-size':29,'font-weight':700},value+'%'));
    graphic.append(svg('text',{x:90,y:120,'text-anchor':'middle',fill:'#506078','font-size':11},label));
    parent.append(graphic);
  }
  function showPeople(title,predicate) {
    dialog(root,title,body=>roster(body,root,people.filter(predicate)));
  }
  function draw() {content.replaceChildren();reports[section](content);}
  function hiringReport(host) {
    const stats=el(host,'div','','ix-stats');
    outcome(stats,'Offer acceptance','89%','↑ 7 pts vs. last quarter','good');
    outcome(stats,'Days to fill · warehouse','46','↑ 12 days · target 30','bad');
    outcome(stats,'Qualified applicants','74','↑ 18 vs. last quarter','good');
    outcome(stats,'Aged openings','4','Open longer than 45 days','bad');
    const layout=el(host,'div','','ix-report-asymmetric');
    const funnel=panel(layout,'From application to offer','Select a stage for its sample hiring story');
    const stages=[['Applicants',74,'All stone business applicants'],['Qualified',42,'Candidates passing initial review'],['Interview',19,'Candidates meeting branch managers'],['Offer',9,'Offers under review'],['Accepted',8,'Candidates accepting an offer']];
    const funnelBody=el(funnel,'div','','ix-funnel');
    stages.forEach(([label,value,detail],index)=>{
      const row=button(funnelBody,'',()=>dialog(root,label,body=>{el(body,'p',detail);el(body,'p',value+' sample candidates at this stage.');button(body,'Open hiring work queue',()=>{body.close();parent.querySelector('details.hr-operational-queue')?.setAttribute('open','');});}),'ix-funnel-stage');
      row.style.setProperty('--funnel-width',(100-index*14)+'%');
      el(row,'span',label);el(row,'strong',String(value));
    });
    const delays=panel(layout,'Where hiring is slowing down','A branch-level view of hard-to-fill roles');
    const jobs=[['Warehouse Associate','Portsmouth',52],['Driver','Richmond',47],['Design Sales Consultant','Portsmouth',24]];
    for(const [title,location,days] of jobs){const row=el(delays,'div','','ix-age-row');el(row,'strong',title);el(row,'span',location,'ix-muted');el(row,'span',days+' days open · '+(days>30?'Over target':'Within target'),days>30?'ix-text-bad':'ix-text-good');}
    banner(host,'Showroom offers are converting. Warehouse hiring needs attention.','Review compensation feedback and interview turnaround for slab handling and delivery roles.','bad');
  }
  function onboardingReport(host) {
    const top=el(host,'div','','ix-onboarding-top');
    const readiness=panel(top,'Ready for Monday','Eight sample employees start next week');
    ring(readiness,75,'Day 1 ready','bad');
    banner(readiness,'2 starts still have blockers','One equipment assignment and one required safety orientation remain open.','bad');
    const milestones=panel(top,'The first-week journey','Choose a checkpoint to see the handoff');
    const timeline=el(milestones,'div','','ix-journey');
    for(const [day,title,status,tone] of [['Before Day 1','HR paperwork','8 of 8 complete','good'],['Day 1','Equipment & access','6 of 8 ready','bad'],['Day 2','Slab handling orientation','7 of 8 scheduled','bad'],['Week 1','Manager check-in','8 of 8 scheduled','good']]){
      const step=button(timeline,'',()=>dialog(root,title,body=>{el(body,'p',day+' · '+status);el(body,'p',tone==='good'?'The sample handoff is on track.':'Follow up with the branch manager before the next checkpoint.');}),'ix-journey-step '+(tone==='good'?'ix-positive':'ix-negative'));
      el(step,'span',day,'ix-muted');el(step,'strong',title);el(step,'span',status);
    }
    const stats=el(host,'div','','ix-stats');
    outcome(stats,'Paperwork complete','100%','↑ 8 pts vs. prior intake','good');
    outcome(stats,'Equipment ready','75%','↓ 13 pts vs. prior intake','bad');
    outcome(stats,'Welcome feedback','4.8 / 5','↑ 0.4 from sample survey','good');
    outcome(stats,'Safety orientation','88%','1 employee still needs scheduling','bad');
  }
  let requestView='All requests';
  function serviceReport(host) {
    const controls=el(host,'div','','ix-controls');
    select(controls,'Service view',['All requests','Overdue only'],requestView,value=>{requestView=value;draw();});
    const stats=el(host,'div','','ix-stats');
    outcome(stats,'Within response target','84%','↓ 9 pts · target 95%','bad');
    outcome(stats,'Average first response','3.2 hours','↓ 1.1 hours vs. prior month','good');
    outcome(stats,'Employee satisfaction','4.6 / 5','↑ 0.3 from prior month','good');
    outcome(stats,'Overdue requests','9','↑ 4 vs. prior month','bad');
    const grid=el(host,'div','','ix-grid');
    const bubbles=panel(grid,'Request pressure','Bubble size shows volume. Select a category.');
    const cloud=el(bubbles,'div','','ix-bubble-cloud');
    const categories=requestView==='All requests'?[['Benefits',27,true],['Policy',18,false],['Payroll',11,true],['Access',8,false]]:[['Benefits',5,true],['Payroll',3,true],['Policy',1,true]];
    for(const [name,count,overdue] of categories){const bubble=button(cloud,'',()=>dialog(root,name+' requests',body=>{el(body,'p',count+' '+(requestView==='Overdue only'?'overdue':'total')+' sample requests.');el(body,'p',overdue?'Review owner workload and unresolved employee questions.':'Response performance is within the sample target.');}),'ix-bubble '+(overdue?'ix-negative':'ix-positive'));bubble.style.setProperty('--bubble-size',(88+count*2)+'px');el(bubble,'strong',String(count));el(bubble,'span',name);}
    const aging=panel(grid,'Queue age','Aging bands reveal requests that need follow-up');
    bars(aging,requestView==='All requests'?[{label:'Less than 1 day',value:24},{label:'1–2 days',value:18},{label:'3–5 days',value:13},{label:'Over 5 days',value:9}]:[{label:'3–5 days overdue',value:5},{label:'Over 5 days overdue',value:4}]);
    banner(host,'Benefits questions account for most of the overdue queue.','The response time improved, while unresolved complex cases are aging.','bad');
  }
  let payrollPeriod='Current month';
  function payrollReport(host) {
    const controls=el(host,'div','','ix-controls');
    select(controls,'Payroll comparison',['Current month','Prior month'],payrollPeriod,value=>{payrollPeriod=value;draw();});
    const current=payrollPeriod==='Current month';
    const gross=Math.round(sum(people.filter(person=>person.status==='Active'),'monthlyPay')/1000);
    const previous=gross-25;
    const stats=el(host,'div','','ix-stats');
    outcome(stats,'Payroll change',current?'+$25k':'+$12k',current?'↑ '+(25/previous*100).toFixed(1)+'% vs. prior month':'↑ '+(12/(previous-12)*100).toFixed(1)+'% vs. prior month','bad');
    outcome(stats,'Warehouse overtime',current?'+$11k':'+$4k','Coverage pressure in slab handling','bad');
    outcome(stats,'Corrections before cutoff',current?'98%':'94%','↑ 4 pts in current month','good');
    outcome(stats,'Pending approvals',current?'3':'7','↓ 4 approvals in current month','good');
    const waterfall=panel(host,'What moved payroll?','Illustrative gross-pay bridge · thousands of dollars');
    const graphic=svg('svg',{viewBox:'0 0 680 265',class:'ix-waterfall',role:'img','aria-label':'Prior payroll 600 thousand dollars, new hires plus 18, overtime plus 11, transfers zero, departures minus 4, current payroll 625 thousand dollars'});
    const entries=current?[['Prior',0,previous],['New hires',previous,previous+18],['Overtime',previous+18,previous+29],['Transfers',previous+29,previous+29],['Departures',previous+29,gross],['Current',0,gross]]:[['Prior',0,previous-12],['New hires',previous-12,previous-4],['Overtime',previous-4,previous],['Transfers',previous,previous],['Departures',previous,previous],['Current',0,previous]];
    graphic.setAttribute('aria-label',entries.map(([label,start,end],index)=>label+' '+(index===0||index===entries.length-1?end:end-start)+' thousand dollars').join(', '));
    const baseline=210;const y=value=>baseline-value/(gross+55)*175;
    entries.forEach(([label,start,end],index)=>{
      const x=45+index*105;const total=index===0||index===entries.length-1;const color=total?'#263e96':end<start?'#47896a':end===start?'#bda18a':'#c9615b';
      graphic.append(svg('rect',{x,y:y(Math.max(start,end)),width:62,height:Math.max(3,Math.abs(y(end)-y(start))),rx:3,fill:color}));
      const amount=total?end:end-start;
      graphic.append(svg('text',{x:x+31,y:y(Math.max(start,end))-10,'text-anchor':'middle',fill:'#172033','font-size':14},(amount>0&&!total?'+':'')+'$'+amount+'k'),svg('text',{x:x+31,y:238,'text-anchor':'middle',fill:'#506078','font-size':11},label));
    });waterfall.append(graphic);
    banner(host,current?'Overtime is the main controllable payroll pressure.':'Prior-month payroll stayed closer to plan.','Review warehouse coverage before the next payroll cycle. Positive cost movements are shown in red, savings in green.',current?'bad':'good');
  }
  let trainingTopic='All topics';
  function trainingReport(host) {
    const controls=el(host,'div','','ix-controls');
    select(controls,'Training topic',['All topics','Forklift','Slab handling','Handbook'],trainingTopic,value=>{trainingTopic=value;draw();});
    const stats=el(host,'div','','ix-stats');
    outcome(stats,'Slab handling completion','96%','↑ 6 pts vs. prior month','good');
    outcome(stats,'Forklift renewals overdue','6','↑ 2 vs. prior month','bad');
    outcome(stats,'Handbook acknowledgment','99%','↑ 4 pts vs. prior month','good');
    outcome(stats,'Due in 30 days','14','Schedule renewals before expiry','bad');
    const matrix=panel(host,'Training coverage by branch','Select a cell to inspect a fictional cohort. Green ≥95%, amber 85–94%, red <85%.');
    const table=el(matrix,'div','','ix-heatmap');
    const topics=['Forklift','Slab handling','Handbook'].filter(topic=>trainingTopic==='All topics'||trainingTopic===topic);
    table.style.setProperty('--heat-columns',String(topics.length));
    el(table,'strong','Location');topics.forEach(topic=>el(table,'strong',topic));
    const values=branches.map((_,index)=>[index%3===0?100:index%3===1?78:84, index%3===1?94:96, index%3===2?98:99]);
    branches.forEach((branch,index)=>{el(table,'strong',branch);topics.forEach(topic=>{const value=values[index][['Forklift','Slab handling','Handbook'].indexOf(topic)];const cell=button(table,'',()=>showPeople(branch+' · '+topic,person=>person.branch===branch),'ix-heat-cell '+(value>=95?'ix-positive':value<85?'ix-negative':'ix-caution'));el(cell,'strong',value+'%');el(cell,'span',value>=95?'On target':value<85?'Needs attention':'Near target');});});
    banner(host,branches[1]+' forklift renewals are below target.','Slab handling and handbook results are strong. Prioritize renewal sessions for warehouse teams.','bad');
  }
  let performanceView='Current quarter';
  function performanceReport(host) {
    const controls=el(host,'div','','ix-controls');
    select(controls,'Review cycle',['Current quarter','Prior quarter'],performanceView,value=>{performanceView=value;draw();});
    evaluationCenter(host,root,draw);
    const current=performanceView==='Current quarter';
    const stats=el(host,'div','','ix-stats');
    outcome(stats,'Reviews completed',current?'86%':'74%','↑ 12 pts in current quarter','good');
    outcome(stats,'Warehouse reviews',current?'68%':'72%','↓ 4 pts · target 95%','bad');
    outcome(stats,'Development plans',current?'21':'14','↑ 7 active growth plans','good');
    outcome(stats,'Overdue manager reviews',current?'12':'9','↑ 3 in current quarter','bad');
    const layout=el(host,'div','','ix-report-asymmetric');
    const talent=panel(layout,'Growth & performance','Fictional talent calibration. Select a box to inspect a sample group.');
    const grid=el(talent,'div','','ix-talent-grid');
    const labels=['Emerging potential','Growing talent','Future leaders','Needs coaching','Core contributors','Strong performers','Needs support','Consistent delivery','Deep expertise'];
    const weights=current?[3,12,9,5,34,22,4,18,11]:[2,10,7,6,30,18,7,20,12];
    const active=people.filter(person=>person.status==='Active');
    const totalWeight=weights.reduce((total,value)=>total+value,0);
    const counts=weights.map(value=>Math.floor(value/totalWeight*active.length));
    counts[4]+=active.length-counts.reduce((total,value)=>total+value,0);
    labels.forEach((label,index)=>{const cell=button(grid,'',()=>{const offset=counts.slice(0,index).reduce((total,count)=>total+count,0);const members=new Set(active.slice(offset,offset+counts[index]));showPeople(label,person=>members.has(person));},'ix-talent-cell '+([3,6].includes(index)?'ix-negative':[2,5,8].includes(index)?'ix-positive':'ix-caution'));el(cell,'strong',String(counts[index]));el(cell,'span',label);});
    el(talent,'p','Columns move from developing to strong performance. Rows move from growth potential to established expertise.','ix-muted');
    const followup=panel(layout,'Manager follow-up','A focused view of review completion');
    ring(followup,current?68:72,'Warehouse reviews','bad');
    banner(followup,'Warehouse review cycle is slipping','Invite managers to complete outstanding reviews and document the next development conversation.','bad');
  }
  function relationsReport(host) {
    const stats=el(host,'div','','ix-stats');
    outcome(stats,'Cases closed this month','12','↑ 4 vs. prior month','good');
    outcome(stats,'Open longer than 14 days','3','↑ 2 vs. prior month','bad');
    outcome(stats,'Follow-ups on time','94%','↑ 8 pts vs. prior month','good');
    outcome(stats,'Unassigned cases','1','Assign an HR owner','bad');
    const grid=el(host,'div','','ix-grid');
    donut(panel(grid,'Case age','Fictional aggregate volumes'),[{label:'Under 7 days',value:5},{label:'7–14 days',value:3},{label:'Over 14 days',value:3}],'11','open cases');
    const timeline=panel(grid,'Follow-up priorities','Fictional case references');
    for(const [ref,title,tone] of [['ER-014','Owner assignment overdue','bad'],['ER-018','Manager follow-up today','bad'],['ER-021','Resolution documented','good']])banner(timeline,ref,title,tone);
  }
  function offboardingReport(host) {
    const departures=people.filter(person=>person.status==='Terminated').length;
    const returned=Math.max(0,departures-1);
    const grid=el(host,'div','','ix-grid');
    const handoffs=panel(grid,'Close the loop','Sample departure handoffs');
    for(const [title,detail,tone] of [['Access removal',departures+' of '+departures+' accounts closed on time','good'],['Device return',returned+' of '+departures+' devices received','bad'],['Final payroll handoff',departures+' of '+departures+' confirmed','good'],['Exit feedback',returned+' of '+departures+' conversations recorded','bad']])banner(handoffs,title,detail,tone);
    const recovery=panel(grid,'Equipment recovery','Devices returned against expected returns');ring(recovery,pct(returned,departures),'Devices recovered','bad');
    banner(recovery,(departures-returned)+' device needs branch follow-up','One company device remains on the sample recovery list.','bad');
  }
  draw();
  button(root,'See the company-wide picture',()=>go('Overview'));
}

export {people as demoPeople, branches as demoBranches};
