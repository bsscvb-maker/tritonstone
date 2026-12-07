import {compare, extractRows, matchLabels, statuses} from './report.mjs';

const parserUrl = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
const number = new Intl.NumberFormat('en-US');
const text = (tag, value, className) => {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  if (className) element.className = className;
  return element;
};

function renderTable(headers, rows, mark = () => false, footer) {
  const container = text('div', undefined, 'kb-table-scroll');
  const table = text('table');
  const head = table.createTHead().insertRow();
  for (const label of headers) {
    const cell = text('th', label);
    cell.scope = 'col';
    head.append(cell);
  }
  const addRow = (section, values, winner = false) => {
    const row = section.insertRow();
    for (const [index, value] of values.entries()) {
      const cell = text(index === 0 ? 'th' : 'td', value);
      if (index === 0) cell.scope = 'row';
      if (winner && index === values.length - 1) cell.className = 'kb-winner';
      row.append(cell);
    }
  };
  const body = table.createTBody();
  rows.forEach((row, index) => addRow(body, row, mark(index)));
  if (footer) addRow(table.createTFoot(), footer);
  container.append(table);
  return container;
}

const duration = value => {
  if (value.seconds === null) return '—';
  const minutes = Math.floor(value.seconds / 60);
  return minutes + 'm ' + String(value.seconds % 60).padStart(2, '0') + 's';
};

async function readUpload(file, type, library) {
  if (!/\.(xlsx|csv)$/i.test(file.name)) throw Error('Choose an .xlsx or .csv export.');
  if (file.size > 25 * 1024 * 1024) throw Error('Choose a file no larger than 25 MB.');
  const csv = /\.csv$/i.test(file.name);
  const workbook = library.read(csv ? await file.text() : await file.arrayBuffer(), {type: csv ? 'string' : 'array', raw: true});
  const sheets = workbook.SheetNames.map(name => [name, library.utils.sheet_to_json(workbook.Sheets[name], {header: 1, raw: true, blankrows: true})]);
  return extractRows(sheets, type);
}

function renderSummary(report, summary, winnersOnly) {
  const statusesUsed = statuses.filter(status => status !== 'Unknown' || report.summary.Unknown);
  const headings = ['Location', ...statusesUsed, 'Grand Total'];
  const cells = (row, label) => [label, ...statusesUsed.map(status => row[status]), row.total];
  const rows = report.locations.filter(row => !winnersOnly || row.winner);
  if (!rows.length) {
    summary.replaceChildren(text('p', 'No locations have reached 100% completion.'));
    return;
  }
  summary.replaceChildren(renderTable(headings, rows.map(row => cells(row, row.location)),
    index => rows[index].winner, winnersOnly ? undefined : cells(report.summary, 'Grand Total')));
}

function renderReport(output, report, files, label) {
  const reportTitle = text('h2', label || 'KnowBe4 Training Report');
  const sources = text('p', 'Active List: ' + files.active.name + '  |  Training status: ' + files.campaign.name, 'kb-sources');
  const metrics = text('div', undefined, 'kb-metrics');
  const data = [
    ['Completed', report.summary.Completed], ['In progress', report.summary['In Progress']],
    ['Not started', report.summary['Not Started']], ['Campaign total', report.summary.total],
    ['Average for completed training', duration(report.completedAverage), report.completedAverage.count],
    ['Average for both trainings', duration(report.bothAverage), report.bothAverage.count]
  ];
  for (const [title, value, count] of data) {
    const item = text('div');
    item.append(text('span', title), text('strong', typeof value === 'number' ? number.format(value) : value));
    if (count !== undefined) item.append(text('small', count ? number.format(count) + ' employees with recorded time' : 'No recorded times'));
    metrics.append(item);
  }
  const summary = text('div');
  const summarySection = text('section', undefined, 'kb-card');
  const toolbar = text('div', undefined, 'kb-controls kb-no-print');
  const toggle = text('button', 'Show winners only');
  toggle.type = 'button';
  toggle.setAttribute('aria-pressed', 'false');
  const print = text('button', 'Print report', 'primary');
  print.type = 'button';
  let winnersOnly = false;
  toggle.onclick = () => {
    winnersOnly = !winnersOnly;
    toggle.textContent = winnersOnly ? 'Show all locations' : 'Show winners only';
    toggle.setAttribute('aria-pressed', String(winnersOnly));
    renderSummary(report, summary, winnersOnly);
  };
  print.onclick = () => {
    renderSummary(report, summary, false);
    try { window.print(); } finally { renderSummary(report, summary, winnersOnly); }
  };
  toolbar.append(toggle, print);
  const count = report.locations.filter(row => row.winner).length;
  summarySection.append(text('h3', 'Location completion'),
    text('p', count + ' locations at 100% completion. Yellow highlights locations where everyone listed in this campaign completed training.'),
    toolbar, summary);
  renderSummary(report, summary, false);

  const comparison = text('section', undefined, 'kb-card kb-no-print');
  const controls = text('div', undefined, 'kb-controls');
  const filter = text('select');
  filter.setAttribute('aria-label', 'Filter by match result');
  for (const [value, label] of [
    ['', 'All employees'], ['review', 'Needs review'], ['matched', 'On both lists'],
    ['active', 'Active List only'], ['campaign', 'Campaign only']
  ]) filter.add(new Option(label, value));
  const search = text('input');
  search.type = 'search';
  search.placeholder = 'Search by name, email, role, or location';
  search.setAttribute('aria-label', 'Search name comparison');
  const resultCount = text('p');
  resultCount.setAttribute('role', 'status');
  const grid = text('div');
  const draw = () => {
    const terms = search.value.toLowerCase().split(/[\s,]+/).filter(Boolean);
    const matches = row => {
      if (filter.value === 'review') return Boolean(row.review) || row.method === 'campaign';
      if (filter.value === 'matched') return row.method === 'email' || row.method === 'name';
      return !filter.value || row.method === filter.value;
    };
    const rows = report.comparison.filter(row => matches(row) &&
      terms.every(term => [row.name, row.activeName, row.campaignEmail, row.activeEmail, row.title, row.location]
        .some(value => value.toLowerCase().includes(term))));
    resultCount.textContent = number.format(rows.length) + ' rows';
    grid.replaceChildren(rows.length ? renderTable(
      ['Campaign name', 'Active List payroll name', 'Training status', 'Job title', 'Location', 'Campaign email', 'Active List email', 'Match result', 'Review'],
      rows.map(row => [row.name, row.activeName, row.status, row.title, row.location, row.campaignEmail, row.activeEmail, matchLabels[row.method], row.review])
    ) : text('p', 'No employees match these filters.'));
  };
  filter.onchange = search.oninput = draw;
  draw();
  controls.append(filter, search);
  comparison.append(text('h3', 'Name comparison'),
    text('p', report.activeTotal + ' active roster entries · ' + report.matched + ' on both lists · ' +
      report.activeOnly + ' Active List only · ' + report.campaignOnly + ' campaign only'),
    controls, resultCount, grid);
  const roles = text('section', undefined, 'kb-card');
  roles.append(text('h3', 'Active List only by job title'),
    text('p', 'These Active List employees have no match in this campaign export.'),
    report.roles.length ? renderTable(['Job title', 'Employees'], report.roles, undefined, ['Total', report.activeOnly])
      : text('p', 'Every Active List entry has a campaign match.'));
  output.replaceChildren(reportTitle, sources, metrics, summarySection, roles, comparison);
}

export function mountKnowBe4(view, signal) {
  const stylesheet = text('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('./report.css?v=1', import.meta.url).href;
  document.head.append(stylesheet);
  signal.addEventListener('abort', () => stylesheet.remove(), {once: true});
  const root = text('div', undefined, 'kb-report');
  const heading = text('header', undefined, 'kb-hero kb-no-print');
  heading.append(text('h1', 'KnowBe4'), text('p', 'Upload the Active List and training status export to reconcile employees and build the campaign report.'));
  const form = text('form', undefined, 'kb-card kb-upload kb-no-print');
  const controls = text('div', undefined, 'kb-controls');
  function field(label, type) {
    const wrapper = text('label');
    const input = text('input');
    input.type = type;
    if (type === 'file') {
      input.accept = '.xlsx,.csv';
      input.required = true;
    } else {
      input.maxLength = 100;
      input.placeholder = 'Optional';
    }
    wrapper.append(text('span', label), input);
    controls.append(wrapper);
    return input;
  }
  const active = field('Active List', 'file');
  const campaign = field('Training Status by Campaign', 'file');
  const title = field('Report title', 'text');
  const run = text('button', 'Generate report', 'primary');
  run.type = 'submit';
  controls.append(run);
  const progress = text('p', '', 'kb-progress');
  progress.setAttribute('role', 'status');
  const output = text('div', undefined, 'kb-output');
  form.append(controls, text('small', 'XLSX or CSV. Files are read in this browser tab.'), progress);
  root.append(heading, form, output);
  view.append(root);
  for (const field of [active, campaign, title]) {
    field.onchange = () => {
      output.replaceChildren();
      progress.textContent = '';
    };
  }
  form.onsubmit = async event => {
    event.preventDefault();
    const files = {active: active.files[0], campaign: campaign.files[0]};
    const label = title.value.trim();
    for (const control of [run, active, campaign, title]) control.disabled = true;
    progress.textContent = 'Processing both exports…';
    output.replaceChildren();
    try {
      const parser = await import(parserUrl);
      const [roster, training] = await Promise.all([
        readUpload(files.active, 'active', parser), readUpload(files.campaign, 'campaign', parser)
      ]);
      if (signal.aborted) return;
      renderReport(output, compare(roster, training), files, label);
      progress.textContent = 'Report ready.';
    } catch (error) {
      if (!signal.aborted) progress.textContent = error.message || 'Could not read the exports.';
    } finally {
      for (const control of [run, active, campaign, title]) control.disabled = false;
    }
  };
}
