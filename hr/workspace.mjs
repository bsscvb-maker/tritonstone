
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
let accountReady = false;
let branch = 'All branches';

export function mountHR(view, section, go) {
  const workspace = document.createElement('section');
  workspace.className = 'triton-hr';
  workspace.innerHTML = '<style>.triton-hr{--hr-orange:#f47c38;max-width:1220px;margin:0 auto;color:#262321}.triton-hr .hr-hero{background:radial-gradient(ellipse at 100% 0%,#79503a 0%,transparent 50%),linear-gradient(125deg,#191818,#322721);color:white;padding:clamp(24px,5vw,56px);border-radius:16px;border-bottom:4px solid var(--hr-orange)}.triton-hr h1{font-size:clamp(30px,5vw,55px);line-height:1.08;margin:12px 0}.triton-hr .hr-demo{color:#ffc09c;font-size:.78rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase}.triton-hr .hr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,205px),1fr));gap:14px;margin:20px 0}.triton-hr .hr-card,.triton-hr .hr-panel{background:#fff;color:#262321;border:1px solid #ddd5cf;border-radius:13px;padding:20px}.triton-hr button.hr-card{text-align:left;cursor:pointer}.triton-hr button.hr-card:hover{border-color:#b94d17}.triton-hr .hr-card strong{display:block;font-size:2rem;margin-bottom:6px}.triton-hr .hr-row{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:15px 0;border-bottom:1px solid #eee5df}.triton-hr .hr-row:last-child{border-bottom:0}.triton-hr .hr-panel{margin-top:16px}.triton-hr .hr-panel h2{margin:0 0 10px}.triton-hr .hr-meta{color:#5f5650;margin-top:5px}.triton-hr .hr-action{border:0;border-radius:8px;background:#262321;color:white;padding:10px 14px;cursor:pointer}.triton-hr .hr-status{color:#853803;font-weight:700}.triton-hr .hr-ready{color:#216449}.triton-hr select{margin-left:8px;padding:6px;border:1px solid #92857c;border-radius:6px}</style>';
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
  add(hero, 'p', section === 'Overview' ? 'See what’s due and who owns the next step across your branches.' : 'Sample records for the Triton HR walkthrough.');
  const content = add(workspace, 'div', '');
  const matches = location => branch === 'All branches' || branch === location;

  function draw() {
    content.replaceChildren();
    if (section === 'Overview') {
      const grid = add(content, 'div', '', 'hr-grid');
      const metrics = [
        ['Starting Soon', 'Onboarding', records.Onboarding],
        ['Waiting on a Manager', 'Performance & Development', records['Performance & Development'].slice(0,1)],
        ['Due This Week', 'Training & Compliance', records['Training & Compliance']],
        ['Open HR Requests', 'HR Requests', records['HR Requests']]
      ];
      for (const [label, target, items] of metrics) {
        const card = action(grid, '', () => go(target), 'hr-card');
        add(card, 'strong', String(items.filter(item => matches(item.split('|')[1])).length));
        add(card, 'span', label);
      }
      const panel = add(content, 'section', '', 'hr-panel');
      const row = add(panel, 'div', '', 'hr-row');
      add(row, 'h2', 'Day 1 readiness');
      const label = add(row, 'label', 'Branch');
      const filter = add(label, 'select', '');
      for (const option of ['All branches','Virginia Beach','Portsmouth','Richmond']) add(filter, 'option', option);
      filter.value = branch;
      filter.onchange = () => { branch = filter.value; draw(); content.querySelector('select').focus(); };
      drawRecords(panel, 'Onboarding');
      return;
    }
    const panel = add(content, 'section', '', 'hr-panel');
    add(panel, 'h2', section === 'Onboarding' ? 'Upcoming starts' : 'Work queue');
    if (branch !== 'All branches') action(panel, 'Show all branches', () => { branch = 'All branches'; draw(); });
    drawRecords(panel, section);
  }

  function drawRecords(panel, target) {
    const items = records[target].filter(item => matches(item.split('|')[1]));
    if (!items.length) add(panel, 'p', 'No sample records for this branch.');
    for (const item of items) {
      const [name, location, detail, owner] = item.split('|');
      const row = add(panel, 'div', '', 'hr-row');
      const summary = add(row, 'div', '');
      add(summary, 'strong', name);
      add(summary, 'div', location + ' · ' + owner, 'hr-meta');
      const jordan = target === 'Onboarding' && name.startsWith('Jordan Ellis');
      const status = add(row, 'div', jordan && accountReady ? 'Ready for Day 1' : detail, 'hr-status' + (jordan && accountReady ? ' hr-ready' : ''));
      if (jordan) status.setAttribute('role', 'status');
      if (target === 'Onboarding' && section === 'Overview') action(row, 'Open onboarding', () => go(target));
      if (jordan && section === 'Onboarding') {
        const buttons = add(row, 'div', '');
        const complete = action(buttons, accountReady ? 'Reset demo task' : 'Complete Microsoft 365 setup', () => {
          accountReady = !accountReady;
          complete.textContent = accountReady ? 'Reset demo task' : 'Complete Microsoft 365 setup';
          status.textContent = accountReady ? 'Ready for Day 1' : detail;
          status.classList.toggle('hr-ready', accountReady);
        });
        const welcome = add(row, 'details', '');
        add(welcome, 'summary', 'Employee view');
        add(welcome, 'h3', 'Welcome to Triton, Jordan');
        add(welcome, 'p', 'Monday · Virginia Beach showroom');
        add(welcome, 'p', '8:30 AM · Meet your branch manager at the showroom entrance');
        add(welcome, 'p', '9:00 AM · Tour the showroom and meet your team');
        add(welcome, 'p', '10:00 AM · Set up your workstation and review your first week');
      }
    }
  }
  draw();
  view.append(workspace);
}
