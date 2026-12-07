import {compare, extractRows, matchLabels, statuses} from './report.mjs?v=2';
import {archiveUrl, monthlyExports, monthTimeline, sharePointArchive} from './history.mjs';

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

function renderReport(output, report, files, label, historical = false) {
  const reportTitle = text('h2', label || 'KnowBe4 Training Report');
  const sources = text('p', (historical ? 'Archived campaign: ' : 'Active List: ' + files.active.name + '  |  Training status: ') + files.campaign.name, 'kb-sources');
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

  if (historical) {
    const employees = text('section', undefined, 'kb-card kb-no-print');
    const filter = text('select');
    filter.setAttribute('aria-label', 'Filter archived training status');
    for (const status of ['', ...statuses]) filter.add(new Option(status || 'All statuses', status));
    const search = text('input');
    search.type = 'search';
    search.placeholder = 'Search archived employees';
    search.setAttribute('aria-label', search.placeholder);
    const actions = text('div', undefined, 'kb-controls');
    const results = text('div');
    const draw = () => {
      const query = search.value.trim().toLowerCase();
      const people = report.comparison.filter(row => (!filter.value || filter.value === row.status) &&
        [row.name, row.campaignEmail, row.title, row.location].some(value => value.toLowerCase().includes(query)));
      results.replaceChildren(renderTable(
        ['Employee', 'Training status', 'Location', 'Job title', 'Campaign email'],
        people.map(row => [row.name, row.status, row.location, row.title, row.campaignEmail])
      ));
    };
    search.oninput = filter.onchange = draw;
    actions.append(filter, search);
    employees.append(text('h3', 'Employees in this export'), actions, results);
    draw();
    output.replaceChildren(reportTitle, sources, metrics, summarySection, employees);
    return;
  }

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

const monthLabel = new Intl.DateTimeFormat('en-US', {year: 'numeric', month: 'long', timeZone: 'UTC'});
const labelMonth = key => monthLabel.format(new Date(key + '-01T00:00:00Z'));

function mountHistory(panel, signal, getToken) {
  const card = text('section', undefined, 'kb-card kb-no-print');
  const controls = text('div', undefined, 'kb-controls');
  const refresh = text('button', 'Refresh history');
  const connect = text('button', 'Connect SharePoint', 'primary');
  const source = text('a', 'Open SharePoint folder');
  source.href = archiveUrl.href;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  connect.hidden = true;
  controls.append(refresh, connect, source);
  const status = text('p', '', 'kb-progress');
  status.setAttribute('role', 'status');
  const table = text('div', undefined, 'kb-table-scroll');
  const output = text('div', undefined, 'kb-output');
  card.append(text('h2', 'Monthly history'), controls, status, table);
  panel.append(card, output);
  const archive = sharePointArchive(signal);
  let selected;

  function show(entry) {
    selected = entry.key;
    renderReport(output, entry.report, {campaign: entry.file}, labelMonth(entry.key) + ' Training Report', true);
    for (const control of table.querySelectorAll('button[data-month]')) {
      control.setAttribute('aria-pressed', String(control.dataset.month === selected));
    }
  }

  function draw(entries) {
    const history = text('table', undefined, 'kb-history-table');
    const header = history.createTHead().insertRow();
    for (const label of ['Month', 'Completed', 'In Progress', 'Not Started', 'Total', 'Completion rate', 'Original workbook']) {
      const cell = text('th', label);
      cell.scope = 'col';
      header.append(cell);
    }
    const body = history.createTBody();
    for (const entry of entries) {
      const row = body.insertRow();
      const label = labelMonth(entry.key);
      const month = text('th');
      month.scope = 'row';
      row.append(month);
      if (entry.report) {
        const open = text('button', label);
        open.dataset.month = entry.key;
        open.onclick = () => show(entry);
        month.append(open);
        const totals = entry.report.summary;
        for (const count of [totals.Completed, totals['In Progress'], totals['Not Started'], totals.total]) {
          row.append(text('td', number.format(count)));
        }
        const rate = Math.round(totals.Completed * 100 / totals.total);
        const cell = text('td');
        const progress = text('progress');
        progress.max = totals.total;
        progress.value = totals.Completed;
        progress.setAttribute('aria-label', label + ' completion');
        cell.append(progress, text('span', rate + '%'));
        row.append(cell);
      } else {
        month.textContent = label;
        const detail = text('td', entry.error || 'No export in the folder');
        detail.colSpan = 5;
        row.append(detail);
      }
      const original = text('td');
      const href = entry.file?.webUrl;
      if (href && /^https:\/\/tritonstonela(?:-my)?\.sharepoint\.com\//i.test(href)) {
        const link = text('a', 'Open workbook');
        link.href = href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        original.append(link);
      }
      row.append(original);
    }
    table.replaceChildren(history);
    const choice = entries.find(entry => entry.key === selected && entry.report) || entries.find(entry => entry.report);
    if (choice) show(choice);
    else output.replaceChildren();
  }

  async function load(interactive = false) {
    refresh.disabled = connect.disabled = true;
    connect.hidden = true;
    status.textContent = 'Loading monthly exports from IT SharePoint…';
    try {
      const token = await getToken(interactive);
      const files = await archive.list(token);
      const exports = monthlyExports(files);
      if (!exports.length) {
        table.replaceChildren();
        output.replaceChildren();
        status.textContent = 'No dated KnowBe4 campaign exports were found.';
        return;
      }
      const library = await import(parserUrl);
      for (let i = 0; i < exports.length; i += 4) {
        await Promise.all(exports.slice(i, i + 4).map(async entry => {
          try {
            if (entry.file.size > 25 * 1024 * 1024) throw Error('Workbook exceeds 25 MB.');
            const blob = await archive.download(entry.file, token);
            const file = new File([blob], entry.file.name);
            const rows = await readUpload(file, 'campaign', library);
            entry.report = compare(null, rows);
          } catch (error) {
            entry.error = 'Could not read export. ' + error.message;
          }
        }));
        signal.throwIfAborted();
        status.textContent = 'Loading monthly exports… ' + Math.min(i + 4, exports.length) + ' of ' + exports.length;
      }
      const timeline = monthTimeline(exports);
      const loaded = exports.filter(entry => entry.report).length;
      const missing = timeline.length - exports.length;
      status.textContent = loaded + ' monthly reports loaded' +
        (missing ? ' · ' + missing + ' months without an export' : '') +
        (loaded < exports.length ? ' · ' + (exports.length - loaded) + ' exports could not be read' : '') + '.';
      draw(timeline);
    } catch (error) {
      if (signal.aborted) return;
      const needsAccess = error.name === 'InteractionRequiredAuthError' ||
        ['interaction_required', 'consent_required', 'login_required'].includes(error.errorCode);
      connect.hidden = !needsAccess;
      status.textContent = needsAccess ? 'Connect SharePoint with your Triton Microsoft account to load the archive.' : error.message;
    } finally {
      refresh.disabled = connect.disabled = false;
    }
  }
  refresh.onclick = () => load();
  connect.onclick = () => load(true);
  void load();
}

export function mountKnowBe4(view, signal, getToken) {
  const stylesheet = text('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('./report.css?v=2', import.meta.url).href;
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
  if (getToken) {
    const switcher = text('div', undefined, 'kb-controls kb-no-print');
    const historyButton = text('button', 'Monthly history');
    const manualButton = text('button', 'Compare two exports');
    const historyPanel = text('div', undefined, 'kb-history');
    const manualPanel = text('div', undefined, 'kb-history');
    let started = false;
    const select = history => {
      historyPanel.hidden = !history;
      manualPanel.hidden = history;
      historyButton.setAttribute('aria-pressed', String(history));
      manualButton.setAttribute('aria-pressed', String(!history));
      if (history && !started) {
        started = true;
        mountHistory(historyPanel, signal, getToken);
      }
    };
    historyButton.onclick = () => select(true);
    manualButton.onclick = () => select(false);
    switcher.append(historyButton, manualButton);
    manualPanel.append(form, output);
    root.append(heading, switcher, historyPanel, manualPanel);
    view.append(root);
    select(true);
  } else {
    root.append(heading, form, output);
    view.append(root);
  }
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
