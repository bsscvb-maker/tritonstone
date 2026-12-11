import {mountInsights, mountWorkflowInsights} from './insights.mjs?v=2';

const records = {
  'Hiring': ['Showroom Design Consultant|Virginia Beach|Interview feedback due|Branch Manager','Warehouse Associate|Portsmouth|Interviews scheduled|Talent Acquisition','Outside Sales Representative|Richmond|Offer review|HR'],
  'Onboarding': ['Jordan Ellis · Design Consultant|Virginia Beach|Microsoft 365 setup pending|IT','Morgan Hayes · Warehouse Associate|Portsmouth|Orientation confirmed|Branch Manager'],
  'People Directory': ['Jordan Ellis · Design Consultant|Virginia Beach|Starts Monday|Showroom','Morgan Hayes · Warehouse Associate|Portsmouth|Orientation scheduled|Warehouse','Casey Reed · Outside Sales|Richmond|Active|Sales'],
  'HR Requests': ['Job description update|Virginia Beach|Needs assignment|HR','Handbook question|Richmond|Awaiting response|HR'],
  'Benefits & Leave': ['New hire enrollment follow-up|Virginia Beach|Due this week|Benefits','Approved leave scheduling handoff|Portsmouth|Manager notified|Benefits'],
  'Payroll & Job Changes': ['Warehouse lead promotion|Portsmouth|Awaiting payroll confirmation|Payroll','Sales team transfer|Richmond|Effective next pay period|HR'],
  'Training & Compliance': ['Forklift safety refresher|Portsmouth|Two completions due|Safety Lead','Handbook acknowledgment|Virginia Beach|Due this week|HR'],
  'Performance & Development': ['30-day check-in · Warehouse Associate|Portsmouth|Needs scheduling|Branch Manager','Quarterly goals · Sales Team|Richmond|Manager review|Sales Manager'],
  'Employee Relations': ['Case ER-004 · Policy clarification|Virginia Beach|Follow-up due this week|HR','Case ER-007 · Manager consultation|Richmond|Review scheduled|HR'],
  'Offboarding': ['Equipment and account handoff|Portsmouth|Phone returned · access removed|IT','Final departure checklist|Richmond|Manager sign-off pending|Branch Manager']
};

const analytics = {
  'Virginia Beach': { starts:[2,3,2,4,3,5], ready:[67,75,75,80,83,92], roles:[5,1,2], turnover:[5.4,4.8] },
  'Portsmouth': { starts:[1,2,3,2,4,3], ready:[70,72,79,77,85,89], roles:[1,6,1], turnover:[6.7,5.6] },
  'Richmond': { starts:[1,1,2,3,2,4], ready:[63,68,77,82,81,90], roles:[2,2,4], turnover:[5.5,5.1] }
};
const workflows = {
  Hiring: { stages:['Review','Interview','Offer ready'], actions:['Schedule interviews','Approve for offer'], context:'Keep branch openings moving from manager feedback to offer approval.' },
  Onboarding: { stages:['Preparing','Ready for Day 1','Started'], actions:['Confirm Day 1 readiness','Confirm employee started'], context:'Coordinate access, showroom or warehouse orientation, and the first-day handoff.' },
  'People Directory': { stages:['Current record','Change pending','Verified'], actions:['Queue employee change','Verify employee record'], context:'Review sample job, location, and manager changes in the employee directory.' },
  'HR Requests': { stages:['New','In progress','Resolved'], actions:['Start working request','Resolve request'], context:'Assign employee and manager questions and track the response.' },
  'Benefits & Leave': { stages:['Review','Follow-up sent','Confirmed'], actions:['Record follow-up','Confirm handoff'], context:'Track enrollment follow-ups and scheduling handoffs using fictional cases.' },
  'Payroll & Job Changes': { stages:['Pending review','Sent to payroll','Confirmed'], actions:['Record payroll handoff','Confirm payroll update'], context:'Track effective dates and payroll confirmation for promotions and transfers.' },
  'Training & Compliance': { stages:['Due','Reminder logged','Complete'], actions:['Log training reminder','Record completion'], context:'Follow warehouse safety renewals and employee policy acknowledgments.' },
  'Performance & Development': { stages:['Needs scheduling','Scheduled','Completed'], actions:['Schedule check-in','Record check-in complete'], context:'Track manager check-ins and development conversations.' },
  'Employee Relations': { stages:['Review','Follow-up scheduled','Closed'], actions:['Schedule follow-up','Close sample case'], context:'Practice assigning and tracking fictional cases and follow-ups.' },
  Offboarding: { stages:['Open','Handoff in progress','Closed'], actions:['Start departure handoff','Confirm checklist complete'], context:'Coordinate access removal, device return, and manager sign-off.' }
};
const owners = ['HR','IT','Branch Manager','Talent Acquisition','Benefits','Payroll','Safety Lead','Sales Manager','Showroom','Warehouse','Sales'];
const changesByRecord = new Map();

function workRecord(section, item, index) {
  const id = section + ':' + index;
  if (!changesByRecord.has(id)) {
    const [name, location, detail, owner] = item.split('|');
    const date = new Date();
    date.setDate(date.getDate() + index + 2);
    const due = [date.getFullYear(), String(date.getMonth() + 1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
    changesByRecord.set(id,{id,name,location,detail,owner,due,stage:0,activity:[]});
  }
  return changesByRecord.get(id);
}

let branch = 'All branches';

export function mountHR(view, section, go) {
  if (mountInsights(view, section, go)) return;
  const workspace = document.createElement('section');
  workspace.className = 'triton-hr';
  workspace.innerHTML = '<style>.triton-hr{--hr-orange:#f47c38;max-width:1220px;margin:0 auto;color:#262321}.triton-hr .hr-hero{background:radial-gradient(ellipse at 100% 0%,#79503a 0%,transparent 50%),linear-gradient(125deg,#191818,#322721);color:white;padding:clamp(24px,5vw,56px);border-radius:16px;border-bottom:4px solid var(--hr-orange)}.triton-hr h1{font-size:clamp(30px,5vw,55px);line-height:1.08;margin:12px 0}.triton-hr .hr-demo{color:#ffc09c;font-size:.78rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase}.triton-hr .hr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,205px),1fr));gap:14px;margin:20px 0}.triton-hr .hr-card,.triton-hr .hr-panel{background:#fff;color:#262321;border:1px solid #ddd5cf;border-radius:13px;padding:20px}.triton-hr button.hr-card{text-align:left;cursor:pointer}.triton-hr button.hr-card:hover{border-color:#b94d17}.triton-hr .hr-card strong{display:block;font-size:2rem;margin-bottom:6px}.triton-hr .hr-row{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:15px 0;border-bottom:1px solid #eee5df}.triton-hr .hr-row:last-child{border-bottom:0}.triton-hr .hr-panel{margin-top:16px}.triton-hr .hr-panel h2{margin:0 0 10px}.triton-hr .hr-meta{color:#5f5650;margin-top:5px}.triton-hr .hr-action{border:0;border-radius:8px;background:#262321;color:white;padding:10px 14px;cursor:pointer}.triton-hr .hr-status{color:#853803;font-weight:700}.triton-hr .hr-ready{color:#216449}.triton-hr select{margin-left:8px;padding:6px;border:1px solid #92857c;border-radius:6px}.triton-hr .hr-hero{position:relative;overflow:hidden;background:radial-gradient(ellipse at 96% -10%,#a35d37 0%,transparent 48%),linear-gradient(125deg,#191818,#332824)}.triton-hr .hr-hero::after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(146deg,transparent 0 48px,#fff1 49px,transparent 50px 86px);mask-image:linear-gradient(90deg,transparent 35%,#000)}.triton-hr .hr-dashboard{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:16px}.triton-hr .hr-dashboard .hr-panel{margin-top:0;min-width:0}.triton-hr .hr-stat{border-top:3px solid #e6773b}.triton-hr .hr-stat span{display:block}.triton-hr .hr-stat strong{font-size:clamp(24px,3.5vw,35px);line-height:1.1;margin:8px 0}.triton-hr .hr-delta{color:#216449;font-size:.82rem;font-weight:700}.triton-hr .hr-tabs{display:flex;gap:6px;flex-wrap:wrap}.triton-hr .hr-tabs button{background:#f1e9e3;color:#342821;border:1px solid #dfd3ca;border-radius:20px;padding:6px 10px;font-size:.8rem}.triton-hr .hr-tabs button[aria-pressed=true]{background:#2c2521;color:#fff;border-color:#2c2521}.triton-hr .hr-chart{display:block;width:100%;height:auto;margin-top:8px}.triton-hr .hr-bars{display:grid;gap:13px;margin-top:16px}.triton-hr .hr-bar-label{display:flex;justify-content:space-between;gap:8px;margin-bottom:5px}.triton-hr .hr-bar{height:9px;border-radius:5px;background:#f2e9e2;overflow:hidden}.triton-hr .hr-bar span{display:block;height:100%;background:var(--bar-color);border-radius:5px}.triton-hr .hr-due{display:inline-block;font-size:.76rem;color:#7b370d;background:#ffeadb;border-radius:20px;padding:4px 8px;margin-bottom:6px;font-weight:700}.triton-hr .hr-priority{display:grid;grid-template-columns:1fr auto;align-items:center;gap:12px}@media(max-width:760px){.triton-hr .hr-dashboard{grid-template-columns:1fr}.triton-hr .hr-priority{grid-template-columns:1fr}.triton-hr .hr-priority button{justify-self:start}}.triton-hr .hr-work-grid{display:grid;grid-template-columns:minmax(245px,.85fr) minmax(320px,1.5fr);gap:16px;margin-top:16px}.triton-hr .hr-work-grid .hr-panel{margin-top:0;min-width:0}.triton-hr .hr-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:16px 0}.triton-hr .hr-field{display:grid;gap:5px;font-size:.84rem;font-weight:700}.triton-hr .hr-field :is(input,select,textarea){width:100%;min-width:0;margin:0;padding:9px;color:#29221e;background:#fff;border:1px solid #b8a79b;border-radius:7px;font:inherit;font-weight:400}.triton-hr .hr-search{margin:12px 0}.triton-hr .hr-record-list{display:grid;gap:8px;margin-top:14px}.triton-hr .hr-record{width:100%;text-align:left;white-space:normal;background:#fbf8f6;color:#302721;border:1px solid #e4d9d1;padding:13px;border-radius:8px}.triton-hr .hr-record[aria-pressed=true]{border-color:#b6501e;background:#fff0e5;box-shadow:inset 3px 0 #cc5a21}.triton-hr .hr-record span{display:block;font-size:.8rem}.triton-hr .hr-progress{display:flex;flex-wrap:wrap;gap:8px;padding:0;list-style:none;margin:16px 0}.triton-hr .hr-progress li{padding:6px 9px;border-radius:6px;background:#f2ebe5;font-size:.8rem}.triton-hr .hr-progress [aria-current=step]{background:#803b17;color:#fff;font-weight:700}.triton-hr .hr-controls{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.triton-hr .hr-controls button:disabled{opacity:.5;cursor:default}.triton-hr .hr-history{padding-left:20px;line-height:1.45;overflow-wrap:anywhere}.triton-hr .hr-toast{color:#216449;font-weight:700;margin:8px 0}@media(max-width:820px){.triton-hr .hr-work-grid{grid-template-columns:1fr}}@media(max-width:480px){.triton-hr .hr-form{grid-template-columns:1fr}}</style>';
  const add = (parent, tag, value, cls) => {
    const element = document.createElement(tag);
    element.textContent = value;
    if (cls) element.className = cls;
    parent.append(element);
    return element;
  };
  const action = (parent, label, handler, cls = 'hr-action') => {
    const button = add(parent, 'button', label, cls);
    button.type = 'button';
    button.onclick = handler;
    return button;
  };
  const hero = add(workspace, 'header', '', 'hr-hero');
  add(hero, 'div', 'Triton Stone Group · HR Demo', 'hr-demo');
  add(hero, 'h1', section === 'Overview' ? 'HR Management Portal' : section);
  add(hero, 'p', section === 'Overview' ? 'See what’s due and who owns the next step across your branches.' : workflows[section].context);
  const content = add(workspace, 'div', '');
  const matches = location => branch === 'All branches' || branch === location;


  function drawWorkQueue(host) {
    const workflow = workflows[section];
    const items = records[section].map((item,index) => workRecord(section,item,index));
    const isJordan = record => section === 'Onboarding' && record.name.startsWith('Jordan Ellis');
    const stages = workflow.stages;
    const stats = add(host,'div','','hr-grid');
    const grid = add(host,'div','','hr-work-grid');
    const queue = add(grid,'section','','hr-panel');
    const detail = add(grid,'section','','hr-panel');
    add(queue,'h2','Work queue');

    function field(parent, title, type) {
      const label = add(parent,'label',title,'hr-field');
      const control = add(label,type,'');
      return control;
    }
    function options(control, values) {
      for (const value of values) add(control,'option',value);
    }
    const branchFilter = field(queue,'Branch','select');
    options(branchFilter,['All branches',...Object.keys(analytics)]);
    branchFilter.value = branch;
    const statusFilter = field(queue,'Status','select');
    options(statusFilter,['All statuses',...stages]);
    const search = field(queue,'Search records','input');
    search.type = 'search';
    search.parentElement.classList.add('hr-search');
    const list = add(queue,'div','','hr-record-list');
    const status = add(queue,'p','','hr-toast');
    status.setAttribute('role','status');
    let selected;
    let visible = [];

    function refresh({keepDetail = false} = {}) {
      const scoped = items.filter(item => matches(item.location));
      const terms = search.value.trim().toLowerCase();
      visible = scoped.filter(item =>
        (statusFilter.value === 'All statuses' || stages[item.stage] === statusFilter.value)
        && [item.name,item.location,item.owner,item.detail].some(value => value.toLowerCase().includes(terms)));
      if (!visible.includes(selected)) {
        selected = visible[0];
        keepDetail = false;
      }
      stats.replaceChildren();
      stages.forEach((stage,index) => {
        const count = scoped.filter(item => item.stage === index).length;
        const card = action(stats,'',() => {
          statusFilter.value = statusFilter.value === stage ? 'All statuses' : stage;
          refresh();
          stats.children[index].focus();
        },'hr-card hr-stat');
        card.setAttribute('aria-pressed',String(statusFilter.value === stage));
        add(card,'strong',String(count));
        add(card,'span',stage);
      });
      list.replaceChildren();
      if (!visible.length) add(list,'p','No records match these filters.');
      for (const item of visible) {
        const button = action(list,'',() => {
          selected = item;
          refresh();
          list.children[visible.indexOf(item)].focus();
        },'hr-record');
        button.setAttribute('aria-pressed',String(selected === item));
        add(button,'strong',item.name);
        add(button,'span',item.location + ' · ' + stages[item.stage],'hr-meta');
      }
      if (!keepDetail) showDetail();
    }
    function showDetail() {
      detail.replaceChildren();
      if (!selected) {
        add(detail,'h2','Record details');
        add(detail,'p','Change the filters to see a record.');
        return;
      }
      const item = selected;
      add(detail,'h2',item.name);
      add(detail,'p',item.location + ' · ' + item.detail,'hr-meta');
      const progress = add(detail,'ol','','hr-progress');
      stages.forEach((stage,index) => {
        const step = add(progress,'li',stage);
        if (index === item.stage) step.setAttribute('aria-current','step');
      });
      const fields = add(detail,'div','','hr-form');
      const owner = field(fields,'Assigned to','select');
      options(owner,owners);
      owner.value = item.owner;
      const due = field(fields,section === 'Payroll & Job Changes' ? 'Effective date' : 'Follow-up date','input');
      due.type = 'date';
      due.value = item.due;
      const controls = add(detail,'div','','hr-controls');
      const note = field(detail,'Activity note','textarea');
      note.rows = 2;
      const noteButton = action(detail,'Add note',() => {
        const message = note.value.trim();
        if (!message) { note.focus(); return; }
        item.activity.unshift(message);
        note.value = '';
        showHistory();
        status.textContent = 'Note added to the demo record.';
      });
      noteButton.style.marginTop = '8px';
      action(controls,'Save assignment',() => {
        if (!due.value || !due.reportValidity()) { due.focus(); return; }
        if (item.owner === owner.value && item.due === due.value) {
          status.textContent = 'Assignment is up to date.';
          return;
        }
        item.owner = owner.value;
        item.due = due.value;
        item.activity.unshift('Assigned to ' + item.owner + ' · ' + item.due);
        refresh({keepDetail:true});
        showHistory();
        status.textContent = 'Demo assignment saved.';
      });
      const lastStage = stages.length - 1;
      const primaryLabel = isJordan(item) && item.stage === 0 ? 'Complete Microsoft 365 setup' : workflow.actions[item.stage];
      if (item.stage < lastStage) action(controls,primaryLabel,() => {
        item.stage += 1;
        item.activity.unshift(primaryLabel + ' · ' + stages[item.stage]);
        refresh();
        status.textContent = item.name + ' moved to ' + stages[item.stage] + '.';
      });
      if (item.stage > 0) action(controls,isJordan(item) ? 'Reset demo task' : 'Reopen record',() => {
        item.stage = 0;
        item.activity.unshift('Reopened · ' + stages[0]);
        refresh();
        status.textContent = item.name + ' reopened.';
      });
      if (isJordan(item)) {
        const welcome = add(detail,'details','');
        add(welcome,'summary','Employee view');
        add(welcome,'h3','Welcome to Triton, Jordan');
        add(welcome,'p','Monday · Virginia Beach showroom');
        add(welcome,'p','8:30 AM · Meet your branch manager at the showroom entrance');
        add(welcome,'p','9:00 AM · Tour the showroom and meet your team');
        add(welcome,'p','10:00 AM · Set up your workstation and review your first week');
      }
      add(detail,'h3','Activity');
      const history = add(detail,'ul','','hr-history');
      function showHistory() {
        history.replaceChildren();
        for (const event of item.activity.length ? item.activity : ['Sample record added to the queue.']) {
          add(history,'li',event);
        }
      }
      showHistory();
    }
    branchFilter.onchange = () => { branch = branchFilter.value; refresh(); };
    statusFilter.onchange = () => refresh();
    search.oninput = () => refresh();
    refresh();
  }

  mountWorkflowInsights(content, section, go);
  const operational = add(content, 'details', '', 'hr-operational-queue');
  add(operational, 'summary', 'Open ' + section.toLowerCase() + ' work queue');
  drawWorkQueue(operational);
  view.append(workspace);
}
