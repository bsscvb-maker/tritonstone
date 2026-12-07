const workbookName = 'MDL - Todd Working.xlsx';
const graphRoot = 'https://graph.microsoft.com/v1.0';
const siteHost = 'tritonstonela.sharepoint.com';
const sitePath = '/sites/IT';
const libraryPath = sitePath + '/Shared Documents';
const folderPath = ['Device Management', 'Device Inventory'];
const folderUrl = new URL('https://tritonstonela-my.sharepoint.com/shared');
folderUrl.searchParams.set('id', libraryPath + '/' + folderPath.join('/'));
folderUrl.searchParams.set('listurl', 'https://' + siteHost + libraryPath);
folderUrl.searchParams.set('viewid', '12059d2d-9c9d-40f3-a371-1f3600f378a2');
const parserUrl = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
const rosterSheet = 'MDL';
const knownHeader = /^(location|inv\. location|name|work email|remote|tag\s*#|serial\s*#|device name|device type|type|manufacturer|model|status|notes|old user|os)$/i;
const personFields = ['remote', 'location', 'name', 'work email', 'job title description', 'hire date'];
const deviceFields = ['tag #', 'device type', 'type', 'device name', 'serial/ service tag', 'serial #', 'model', 'manufacturer', 'os', 'status', 'inv. location'];
const fold = value => String(value ?? '').trim().toLowerCase();
const compact = value => fold(value).replace(/[^\p{L}\p{N}]/gu, '');
const get = (record, ...keys) => keys.map(key => record.values.get(key)).find(Boolean) || '';
const columnLabel = index => {
  let name = '';
  for (let n = index + 1; n; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + (n - 1) % 26) + name;
  return 'Column ' + name;
};

export function readRoster(workbook, utils) {
  return workbook.SheetNames.map(name => {
    const sheet = workbook.Sheets[name];
    const range = utils.decode_range(sheet['!ref'] || 'A1');
    const readRow = row => Array.from({length: range.e.c + 1}, (_, col) => {
      const cell = sheet[utils.encode_cell({r: row, c: col})];
      return cell ? String(cell.w ?? utils.format_cell(cell)).trim() : '';
    });
    const first = readRow(range.s.r);
    const hasHeader = first.filter(value => knownHeader.test(value)).length >= 2;
    const columns = first.map((value, i) => hasHeader && value ? value : columnLabel(i));
    const records = [];
    for (let row = range.s.r + Number(hasHeader); row <= range.e.r; row++) {
      const cells = readRow(row);
      const fields = columns.map((label, i) => ({label, value: cells[i], key: fold(label)}));
      if (!fields.some(field => field.value !== '')) continue;
      const record = {sheet: name, row: row + 1, fields, values: new Map()};
      for (const {key, value} of fields) if (value || !record.values.has(key)) record.values.set(key, value);
      record.tag = get(record, 'tag #');
      record.serial = get(record, 'serial/ service tag', 'serial #');
      record.device = get(record, 'device name');
      record.person = get(record, 'name');
      record.location = get(record, 'location', 'inv. location') || (name.startsWith('Houston') ? 'Houston' : '');
      record.type = get(record, 'device type', 'type');
      record.title = record.device || get(record, 'model') || record.type || record.tag || record.serial || cells.find(Boolean);
      record.search = fold(cells.join(' '));
      record.identifiers = [record.tag, record.device, record.serial].map(compact).filter(Boolean);
      records.push(record);
    }
    return {name, records};
  });
}

export function findRecords(records, query, location, type) {
  const term = fold(query);
  const id = compact(query);
  const words = term.split(/\s+/).filter(Boolean);
  const result = records.filter(record =>
    (!location || record.location === location) && (!type || record.type === type) &&
    (!words.length || words.every(word => record.search.includes(word)) ||
      (id && record.identifiers.some(value => value.includes(id)))));
  if (id) result.sort((a, b) => Number(b.identifiers.includes(id)) - Number(a.identifiers.includes(id)));
  return result;
}

async function parse(bytes) {
  const {read, utils} = await import(parserUrl);
  const tabs = readRoster(read(bytes, {type: 'array', cellHTML: false}), utils);
  const roster = tabs.find(tab => tab.name === rosterSheet);
  if (!roster || !roster.records.length || !roster.records[0].values.has('tag #') ||
      !roster.records[0].values.has('device name')) {
    throw Error('Choose a workbook with a populated MDL sheet and Tag # and Device Name columns.');
  }
  return tabs;
}

export async function mountRoster(view, signal, {node, getToken}) {
  const ui = node('section', '', 'mdl-roster');
  const header = node('header', '', 'mdl-header');
  const title = node('div');
  title.append(node('h1', 'Device Inventory'), node('p', 'Equipment, assignments, and locations across Triton.'));
  const actions = node('div', '', 'mdl-actions');
  const source = node('a', 'Open in Excel');
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.hidden = true;
  const refresh = node('button', 'Refresh');
  const folderLink = node('a', 'Open SharePoint folder');
  folderLink.href = folderUrl.href;
  folderLink.target = '_blank';
  folderLink.rel = 'noopener noreferrer';
  actions.append(source, folderLink, refresh);
  header.append(title, actions);
  const stats = node('div', '', 'mdl-stats');
  const mix = node('section', '', 'mdl-mix');
  mix.hidden = true;
  const summary = node('div', '', 'mdl-summary');
  summary.append(stats, mix);
  const workspace = node('section', '', 'mdl-workspace');
  const toolbar = node('div', '', 'mdl-toolbar');
  const overview = node('div', '', 'mdl-overview');
  const updatedLabel = node('p', '', 'mdl-updated');
  overview.append(node('h2', 'Asset roster'), updatedLabel);
  const clear = node('button', 'Clear filters', 'mdl-clear');
  clear.hidden = true;
  toolbar.append(overview, clear);
  const controls = node('div', '', 'mdl-controls');
  controls.hidden = true;
  const search = node('input');
  search.type = 'search';
  search.placeholder = 'Search tag #, device, serial, or employee';
  search.setAttribute('aria-label', search.placeholder);
  const sheet = node('select');
  const location = node('select');
  const type = node('select');
  for (const [input, label] of [[search, 'Find an asset'], [sheet, 'Workbook sheet'], [location, 'Location'], [type, 'Device type']]) {
    const field = node('label', '', 'mdl-field');
    field.append(node('span', label), input);
    controls.append(field);
  }
  const status = node('p', '', 'mdl-status');
  status.setAttribute('role', 'status');
  const setup = node('div', '', 'mdl-setup');
  setup.hidden = true;
  const connect = node('button', 'Connect SharePoint', 'primary');
  connect.hidden = true;
  setup.append(connect);
  const list = node('div', '', 'mdl-results');
  const more = node('button', 'Show more');
  more.hidden = true;
  const columns = node('div', '', 'mdl-columns');
  columns.hidden = true;
  columns.setAttribute('aria-hidden', 'true');
  for (const label of ['Asset', 'Assigned to', 'Location', '']) columns.append(node('span', label));
  const footer = node('div', '', 'mdl-footer');
  footer.append(more);
  workspace.append(toolbar, controls, status, setup, columns, list, footer);
  ui.append(header, summary, workspace);
  view.append(ui);

  let tabs = [];
  let limit = 60;
  let updated = '';
  let loadError = '';
  let workbookEndpoint;
  const current = () => tabs.find(tab => tab.name === sheet.value)?.records || tabs.flatMap(tab => tab.records);
  const options = (input, label, values) => {
    input.replaceChildren(new Option(label, ''), ...values.map(value => new Option(value, value)));
  };
  const choices = (records, key) => [...new Set(records.map(record => record[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b));

  function showDetails(record) {
    const dialog = node('dialog', '', 'operation-dialog mdl-detail');
    const heading = node('div', '', 'mdl-detail-heading');
    const close = node('button', 'Close');
    close.onclick = () => dialog.close();
    const titleBlock = node('div');
    const label = node('h2', record.title);
    label.id = 'mdl-detail-title';
    dialog.setAttribute('aria-labelledby', label.id);
    titleBlock.append(node('p', 'Asset details', 'mdl-detail-caption'), label,
      node('p', [record.tag && 'Tag ' + record.tag, record.type, record.sheet + ' · Excel row ' + record.row].filter(Boolean).join(' / '), 'mdl-row-meta'));
    heading.append(titleBlock, close);
    const body = node('div', '', 'mdl-detail-body');
    dialog.append(heading, body);
    const groups = [
      ['Assignment', record.fields.filter(field => personFields.includes(field.key))],
      ['Device', record.fields.filter(field => deviceFields.includes(field.key))],
      ['Additional workbook fields', record.fields.filter(field =>
        field.value && !personFields.includes(field.key) && !deviceFields.includes(field.key))]
    ];
    for (const [name, fields] of groups) {
      if (!fields.length) continue;
      const details = node('dl');
      for (const field of fields) {
        const value = node('dd', field.value || '—');
        const item = node('div');
        item.append(node('dt', field.label), value);
        details.append(item);
      }
      body.append(node('h3', name), details);
    }
    ui.append(dialog);
    dialog.addEventListener('close', () => dialog.remove(), {once: true});
    dialog.showModal();
  }

  function draw() {
    const records = current();
    const visible = findRecords(records, search.value, location.value, type.value);
    status.textContent = [visible.length.toLocaleString() + ' of ' + records.length.toLocaleString() + ' records', loadError].filter(Boolean).join(' · ');
    updatedLabel.textContent = updated && 'SharePoint updated ' + updated;
    clear.hidden = !search.value && !location.value && !type.value;
    columns.hidden = !visible.length;
    const fragment = document.createDocumentFragment();
    for (const record of visible.slice(0, limit)) {
      const row = node('button', '', 'mdl-result');
      const identity = node('span', '', 'mdl-identity');
      const icon = node('span', '', 'mdl-device-icon');
      icon.setAttribute('aria-hidden', 'true');
      const asset = node('span');
      asset.append(node('strong', record.title), node('small',
        [record.tag && 'Tag ' + record.tag, record.serial && 'Serial ' + record.serial, record.type].filter(Boolean).join(' · ') || 'Workbook row ' + record.row));
      identity.append(icon, asset);
      const assignment = node('span');
      assignment.append(node('strong', record.person || '—'), node('small', get(record, 'job title description', 'status') || ''));
      row.append(identity, assignment, node('span', record.location || '—', 'mdl-location'),
        node('span', 'Details ›', 'mdl-open'));
      if (!sheet.value) asset.append(node('small', record.sheet));
      row.onclick = () => showDetails(record);
      fragment.append(row);
    }
    if (!visible.length) fragment.append(node('p', 'No matches. Try a different search or clear a filter.', 'mdl-empty'));
    list.replaceChildren(fragment);
    more.hidden = visible.length <= limit;
    if (!more.hidden) more.textContent = 'Show ' + Math.min(60, visible.length - limit) + ' more';
  }

  function selectSheet() {
    const records = current();
    const locations = choices(records, 'location');
    options(location, 'All locations', locations);
    options(type, 'All device types', choices(records, 'type'));
    const roster = tabs.find(tab => tab.name === rosterSheet).records;
    const byType = new Map();
    for (const record of roster) {
      if (!record.type) continue;
      byType.set(record.type, (byType.get(record.type) || 0) + 1);
    }
    const types = [...byType].sort((a, b) => b[1] - a[1]).slice(0, 4);
    mix.hidden = !types.length;
    mix.replaceChildren(node('h2', 'Top device types in MDL'));
    for (const [label, count] of types) {
      const line = node('div', '', 'mdl-mix-row');
      const track = node('span', '', 'mdl-track');
      const fill = node('span');
      fill.style.width = (100 * count / types[0][1]) + '%';
      track.setAttribute('aria-hidden', 'true');
      track.append(fill);
      line.append(node('span', label), track, node('strong', count.toLocaleString()));
      mix.append(line);
    }
    const people = new Set(roster.filter(record => record.person).map(record => fold(get(record, 'work email') || record.person)));
    const metrics = [
      [roster.filter(record => record.tag || record.device || record.serial).length, 'Device records in MDL'],
      [people.size, 'People in MDL'],
      [choices(roster, 'location').length, 'MDL locations']
    ];
    stats.replaceChildren(...metrics.map(([value, label]) => {
      const card = node('div');
      card.append(node('strong', value.toLocaleString()), node('span', label));
      return card;
    }));
    limit = 60;
    draw();
  }

  function graph(url, token) {
    if (new URL(url).origin !== 'https://graph.microsoft.com') throw Error('Unexpected Microsoft Graph address.');
    return fetch(url, {signal, cache: 'no-store', headers: {Authorization: 'Bearer ' + token}});
  }

  async function resolveWorkbook(token) {
    const site = await graph(graphRoot + '/sites/' + siteHost + ':' + sitePath + '?$select=id', token);
    if (!site.ok) throw Error('The IT SharePoint site returned ' + site.status + '.');
    const {id} = await site.json();
    let url = graphRoot + '/sites/' + encodeURIComponent(id) + '/drives?$select=id,webUrl';
    while (url) {
      const response = await graph(url, token);
      if (!response.ok) throw Error('The SharePoint document libraries returned ' + response.status + '.');
      const data = await response.json();
      const library = data.value.find(item => {
        if (!item.webUrl) return false;
        const address = new URL(item.webUrl, 'https://' + siteHost);
        return address.hostname === siteHost &&
          fold(decodeURIComponent(address.pathname).replace(/\/$/, '')) === fold(libraryPath);
      });
      if (library) {
        return graphRoot + '/drives/' + encodeURIComponent(library.id) + '/root:/' +
          [...folderPath, workbookName].map(encodeURIComponent).join('/');
      }
      url = data['@odata.nextLink'];
    }
    throw Error('The IT Shared Documents library is unavailable to this Microsoft account.');
  }

  async function load(interactive = false) {
    refresh.disabled = true;
    connect.disabled = true;
    connect.hidden = true;
    setup.hidden = true;
    status.textContent = 'Loading the workbook from IT SharePoint…';
    try {
      const token = await getToken(interactive);
      workbookEndpoint ||= await resolveWorkbook(token);
      const metadataResponse = await graph(workbookEndpoint, token);
      if (metadataResponse.status === 404) {
        throw Error('SharePoint could not find ' + workbookName + ' in the Device Inventory folder. Check the file name and folder access.');
      }
      if (!metadataResponse.ok) throw Error('SharePoint returned ' + metadataResponse.status + '.');
      const metadata = await metadataResponse.json();
      let downloadUrl = metadata['@microsoft.graph.downloadUrl'];
      if (!downloadUrl && metadata.id && metadata.parentReference?.driveId) {
        const itemUrl = graphRoot + '/drives/' + encodeURIComponent(metadata.parentReference.driveId) +
          '/items/' + encodeURIComponent(metadata.id);
        const item = await graph(itemUrl + '?$select=id,@microsoft.graph.downloadUrl', token);
        if (item.ok) downloadUrl = (await item.json())['@microsoft.graph.downloadUrl'];
      }
      if (!downloadUrl) throw Error('SharePoint found the workbook but did not provide a download address.');
      const download = new URL(downloadUrl, 'https://' + siteHost);
      if (download.protocol !== 'https:') throw Error('The workbook download address is invalid.');
      const response = await fetch(download, {signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'});
      if (!response.ok) throw Error('The workbook download failed (' + response.status + ').');
      const nextTabs = await parse(await response.arrayBuffer());
      signal.throwIfAborted();
      const previous = tabs.length ? sheet.value : rosterSheet;
      tabs = nextTabs;
      options(sheet, 'Search all sheets', tabs.map(tab => tab.name));
      sheet.value = tabs.some(tab => tab.name === previous) ? previous : '';
      updated = metadata.lastModifiedDateTime ? new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York'}).format(new Date(metadata.lastModifiedDateTime)) + ' ET' : '';
      if (metadata.webUrl && new URL(metadata.webUrl).protocol === 'https:') {
        source.href = metadata.webUrl;
        source.hidden = false;
      }
      loadError = '';
      setup.hidden = true;
      controls.hidden = false;
      selectSheet();
    } catch (error) {
      if (!signal.aborted) {
        const needsAccess = error.name === 'InteractionRequiredAuthError' ||
          ['interaction_required', 'consent_required', 'login_required'].includes(error.errorCode);
        setup.hidden = !needsAccess;
        connect.hidden = !needsAccess;
        loadError = needsAccess ? 'Connect SharePoint using your Triton account to load the workbook.' : error.message;
        if (tabs.length) draw();
        else status.textContent = loadError;
      }
    } finally {
      refresh.disabled = false;
      connect.disabled = false;
    }
  }

  connect.onclick = () => load(true);
  refresh.onclick = () => load();
  sheet.onchange = selectSheet;
  clear.onclick = () => {
    search.value = location.value = type.value = '';
    limit = 60;
    draw();
    search.focus();
  };
  for (const [input, event] of [[search, 'input'], [location, 'change'], [type, 'change']]) {
    input.addEventListener(event, () => { limit = 60; draw(); });
  }
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter') list.querySelector('button')?.click();
  });
  more.onclick = () => {
    const next = limit;
    limit += 60;
    draw();
    list.children[next]?.focus({preventScroll: true});
  };
  await load();
}
