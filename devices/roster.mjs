import {dellSummary, openDellConfiguration} from './dell-configuration.mjs?v=7FM6WC3-1';
import {
  mergeAssets,
  filterAssets,
  normalize,
  valid
} from './inventory-model.mjs?v=it-2';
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
const activeSheets = new Set(['mdl', 'device inventory', 'at&t list']);
const knownHeader = /^(location|inv\. location|name|work email|remote|tag\s*#|serial\s*#|device name|device type|type|manufacturer|model|status|notes|old user|os|service tag|ram|memory|processor|storage|screen|touchscreen|warranty)$/i;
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
    const readRow = row => Array.from({
      length: range.e.c + 1
    }, (_, col) => {
      const cell = sheet[utils.encode_cell({
        r: row,
        c: col
      })];
      return cell ? String(cell.w ?? utils.format_cell(cell)).trim() : '';
    });
    let headerRow = range.s.r;
    for (let row = range.s.r; row <= Math.min(range.e.r, range.s.r + 30); row++) {
      if (readRow(row).filter(value => knownHeader.test(value) || /^(employee name|asset tag #|serial number|device make|imei|cell number|service tag)$/i.test(value)).length >= 2) {
        headerRow = row;
        break;
      }
    }
    const first = readRow(headerRow);
    const hasHeader = first.filter(value => knownHeader.test(value) || /^(employee name|asset tag #|serial number|device make|imei|cell number|service tag)$/i.test(value)).length >= 2;
    const columns = first.map((value, i) => hasHeader && value ? value : columnLabel(i));
    const records = [];
    for (let row = headerRow + Number(hasHeader); row <= range.e.r; row++) {
      const cells = readRow(row);
      const fields = columns.map((label, i) => ({
        label,
        value: cells[i],
        key: fold(label)
      }));
      if (!fields.some(field => field.value !== '')) continue;
      const record = {
        sheet: name,
        row: row + 1,
        fields,
        values: new Map()
      };
      for (const {
          key,
          value
        }
        of fields)
        if (value || !record.values.has(key)) record.values.set(key, value);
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
    return {
      name,
      records
    };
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

async function parse(bytes, required = true) {
  const {
    read,
    utils
  } = await import(parserUrl);
  const tabs = readRoster(read(bytes, {
    type: 'array',
    cellHTML: false
  }), utils);
  const roster = tabs.find(tab => tab.name === rosterSheet);
  if (required && (!roster || !roster.records.length || !roster.records[0].values.has('tag #') ||
      !roster.records[0].values.has('device name'))) {
    throw Error('Choose a workbook with a populated MDL sheet and Tag # and Device Name columns.');
  }
  return tabs;
}



export async function mountRoster(view, signal, {
  node,
  getToken,
  getPersonalToken
}) {
  const ui = node('section', '', 'mdl-roster');
  const header = node('header', '', 'mdl-header');
  const heading = node('div');
  heading.append(node('h1', 'IT Inventory'), node('p', 'Hardware, mobile devices, and cellular assets in one workspace.'));
  const actions = node('div', '', 'mdl-actions');
  const source = node('a', 'Open MDL workbook');
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.hidden = true;
  const refresh = node('button', 'Refresh inventory');
  actions.append(source, refresh);
  header.append(heading, actions);
  const nav = node('nav', '', 'it-tabs');
  nav.setAttribute('aria-label', 'IT Inventory views');
  const dashboardTab = node('button', 'Overview'),
    assetsTab = node('button', 'Asset explorer'),
    sourcesTab = node('button', 'Sources & specifications');
  const configurationTab = node('button', 'Dell configuration · 7FM6WC3');
  configurationTab.onclick = () => openDellConfiguration(node, ui);
  nav.append(dashboardTab, assetsTab, sourcesTab, configurationTab);
  const controls = node('div', '', 'mdl-controls');
  const search = node('input');
  search.type = 'search';
  search.placeholder = 'Search tag, serial, IMEI, device, or employee';
  search.setAttribute('aria-label', search.placeholder);
  const selectors = {
    source: node('select'),
    location: node('select'),
    type: node('select'),
    manufacturer: node('select'),
    touch: node('select'),
    sort: node('select'),
    quality: node('select')
  };
  for (const [control, label] of [
      [search, 'Universal search'],
      [selectors.source, 'Source'],
      [selectors.location, 'Location'],
      [selectors.type, 'Device family'],
      [selectors.manufacturer, 'Manufacturer'],
      [selectors.touch, 'Touchscreen'],
      [selectors.sort, 'Sort by'],
      [selectors.quality, 'Data quality']
    ]) {
    const field = node('label', '', 'mdl-field');
    field.append(node('span', label), control);
    controls.append(field);
  }
  const clear = node('button', 'Clear filters');
  controls.append(clear);
  const status = node('p', 'Loading IT inventory…', 'mdl-status');
  status.setAttribute('role', 'status');
  const overview = node('section', '', 'it-overview'),
    explorer = node('section', '', 'mdl-workspace'),
    sources = node('section', '', 'it-sources');
  explorer.hidden = sources.hidden = true;
  const list = node('div', '', 'mdl-results'),
    more = node('button', 'Show more'),
    rosterStatus = node('p', '', 'mdl-status');
  explorer.append(node('h2', 'Asset explorer'), rosterStatus, list, more);
  ui.append(header, nav, controls, status, overview, explorer, sources);
  view.append(ui);
  let tabs = [],
    records = [],
    limit = 60,
    mode = 'overview',
    sourceNotes = [],
    workbookEndpoint, driveRoot, attSource = null,
    attToken = null,
    factory = {'7fm6wc3': {values: dellSummary, importedAt: '2026-12-15', source: 'Dell service-tag record'}},
    factoryEtag = null,
    factoryReady = false,
    attEtag = null,
    attReady = false,
    attSnapshot = null,
    attCandidates = [];
  const options = (input, label, values) => input.replaceChildren(new Option(label, ''), ...values.map(value => new Option(value, value)));
  const counts = (items, key) => [...items.reduce((map, row) => map.set(row[key] || 'Unclassified', (map.get(row[key] || 'Unclassified') || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);

  function switchView(next) {
    mode = next;
    overview.hidden = next !== 'overview';
    explorer.hidden = next !== 'assets';
    sources.hidden = next !== 'sources';
    for (const [button, value] of [
        [dashboardTab, 'overview'],
        [assetsTab, 'assets'],
        [sourcesTab, 'sources']
      ]) button.setAttribute('aria-pressed', String(value === next));
    draw();
  }
  dashboardTab.onclick = () => switchView('overview');
  assetsTab.onclick = () => switchView('assets');
  sourcesTab.onclick = () => switchView('sources');
  const filters = () => ({
    query: search.value,
    ...Object.fromEntries(Object.entries(selectors).map(([key, input]) => [key, input.value]))
  });

  function rebuild() {
    const current = Object.fromEntries(Object.entries(selectors).map(([key, input]) => [key, input.value]));
    records = mergeAssets(tabs.filter(tab => activeSheets.has(fold(tab.name))).flatMap(tab => tab.records));
    for (const key of ['location', 'type', 'manufacturer']) options(selectors[key], 'All ' + ({
      type: 'device families',
      manufacturer: 'manufacturers',
      location: 'locations'
    } [key]), [...new Set(records.map(r => r[key]))].filter(Boolean).sort());
    options(selectors.source, 'All sources', [...new Set(records.flatMap(r => r.sources.map(s => s.sheet)))]);
    options(selectors.touch, 'All touch options', ['Yes', 'No', 'Unspecified']);
    selectors.sort.replaceChildren(...[
      ['Asset name', 'title'],
      ['Asset tag', 'tag'],
      ['Employee', 'person'],
      ['Location', 'location'],
      ['Manufacturer', 'manufacturer'],
      ['Device family', 'type']
    ].map(([label, value]) => new Option(label, value)));
    selectors.quality.replaceChildren(new Option('All records', ''), new Option('Conflicting sources', 'conflicts'), new Option('Missing serial and IMEI', 'missing'));
    for (const [key, value] of Object.entries(current))
      if ([...selectors[key].options].some(option => option.value === value)) selectors[key].value = value;
    draw();
  }

  function panel(title) {
    const box = node('section', '', 'it-panel');
    box.append(node('h2', title));
    overview.append(box);
    return box;
  }

  function chart(box, items, key, selector) {
    const values = counts(items, key),
      max = values[0]?.[1] || 1;
    for (const [label, count] of values) {
      const button = node('button', '', 'it-chart-row');
      const track = node('span', '', 'mdl-track'),
        fill = node('span');
      fill.style.width = 100 * count / max + '%';
      track.append(fill);
      button.append(node('span', label), track, node('strong', count.toLocaleString()));
      button.onclick = () => {
        selectors[selector].value = label;
        switchView('assets');
      };
      box.append(button);
    }
    if (!values.length) box.append(node('p', 'No matching equipment.'));
  }

  function draw() {
    const visible = filterAssets(records, filters());
    status.textContent = visible.length.toLocaleString() + ' matching assets · ' + records.length.toLocaleString() + ' unified assets';
    overview.replaceChildren();
    const metrics = node('div', '', 'it-metrics');
    const factoryCount = visible.filter(r => r.manufacturer === 'Dell' && factory[compact(r.serial)]).length;
    for (const [label, value] of [
        ['Equipment', visible.length],
        ['Laptops & 2-in-1s', visible.filter(r => r.type.startsWith('Laptop')).length],
        ['Tablets', visible.filter(r => r.type === 'Tablet').length],
        ['Smartphones', visible.filter(r => r.type === 'Smartphone').length],
        ['Cellular routers', visible.filter(r => r.type === 'MiFi / cellular router').length],
        ['Source conflicts', visible.filter(r => r.conflicts.length).length]
      ]) {
      const card = node('div');
      card.append(node('strong', value.toLocaleString()), node('span', label));
      metrics.append(card);
    }
    overview.append(metrics);
    const grid = node('div', '', 'it-chart-grid');
    overview.append(grid);
    for (const [label, key] of [
        ['Device families', 'type'],
        ['Manufacturers', 'manufacturer'],
        ['Locations', 'location']
      ]) {
      const box = node('section', '', 'it-panel');
      box.append(node('h2', label));
      chart(box, visible, key, key);
      grid.append(box);
    }
    const insight = panel('Inventory insights');
    const duplicates = visible.reduce((sum, row) => sum + row.sources.length - 1, 0);
    insight.append(node('p', duplicates + ' overlapping source rows consolidated by matching identifiers.'), node('p', visible.filter(r => !r.serial && !r.imei).length + ' assets need a serial number or IMEI.'), node('p', visible.filter(r => r.manufacturer === 'Dell').length + ' Dell assets · ' + factoryCount + ' with imported factory specifications.'));
    insight.append(node('p', 'Counts reflect loaded source records. Assignment differences and identifier conflicts remain visible for review.'));
    rosterStatus.textContent = visible.length + ' assets · ' + sourceNotes.join(' · ');
    list.replaceChildren();
    if (mode === 'assets')
      for (const record of visible.slice(0, limit)) {
        const row = node('button', '', 'mdl-result'),
          identity = node('span', '', 'mdl-identity'),
          asset = node('span');
        asset.append(node('strong', record.title), node('small', [record.tag && 'Tag ' + record.tag, record.serial && 'Serial ' + record.serial, record.type].filter(Boolean).join(' · ')));
        identity.append(asset);
        const assignment = node('span');
        assignment.append(node('strong', record.person || 'Unassigned'), node('small', record.manufacturer + (record.conflicts.length ? ' · Review source differences' : '')));
        row.append(identity, assignment, node('span', record.location || 'Unspecified', 'mdl-location'), node('span', 'Details ›', 'mdl-open'));
        row.onclick = () => showDetails(record);
        list.append(row);
      }
    if (mode === 'assets' && !visible.length) list.append(node('p', 'No matching assets. Clear a filter or try another identifier.', 'mdl-empty'));
    more.hidden = mode !== 'assets' || visible.length <= limit;
  }

  function detailsGroup(body, title, fields) {
    body.append(node('h3', title));
    const dl = node('dl');
    for (const [label, text] of fields) {
      const item = node('div');
      item.append(node('dt', label), node('dd', text || 'Not recorded'));
      dl.append(item);
    }
    body.append(dl);
  }

  function showDetails(record) {
    const dialog = node('dialog', '', 'operation-dialog mdl-detail'),
      head = node('div', '', 'mdl-detail-heading'),
      title = node('h2', record.title),
      close = node('button', 'Close');
    title.id = 'it-asset-title';
    dialog.setAttribute('aria-labelledby', title.id);
    close.onclick = () => dialog.close();
    head.append(title, close);
    const body = node('div', '', 'mdl-detail-body');
    dialog.append(head, body);
    detailsGroup(body, 'Unified asset', [
      ['Asset tag', record.tag],
      ['Serial / service tag', record.serial],
      ['IMEI', record.imei],
      ['Employee', record.person],
      ['Location', record.location],
      ['Manufacturer', record.manufacturer],
      ['Device family', record.type],
      ['Model', record.model],
      ['Touchscreen', record.touch],
      ['Operating system in inventory', record.os],
      ['Cellular number / status', record.phone]
    ]);
    if (record.conflicts.length) body.append(node('h3', 'Source review'), node('p', record.conflicts.join(' ')));
    if (record.manufacturer === 'Dell') {
      if (compact(record.serial) === '7fm6wc3') {
        const full = node('button', 'View complete Dell configuration');
        full.onclick = () => openDellConfiguration(node, ui);
        body.append(full);
      }
      const spec = factory[compact(record.serial)];
      if (spec) {
        detailsGroup(body, 'Dell factory configuration', Object.entries(spec.values).filter(([, value]) => valid(value)));
        body.append(node('p', 'Imported ' + spec.importedAt + ' · ' + spec.source + '. Factory configuration may differ from current hardware.'));
      } else body.append(node('h3', 'Dell factory configuration'), node('p', 'Factory specifications have not been imported for this service tag.'));
      if (/^[a-z0-9]{7}$/i.test(record.serial)) {
        const link = node('a', 'Dell support for this service tag');
        link.href = 'https://www.dell.com/support/home/en-us/product-support/servicetag/' + encodeURIComponent(record.serial) + '/overview';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        body.append(link);
      }
    }
    for (const source of record.sources) detailsGroup(body, source.sheet + ' · ' + source.sourceName + ' · row ' + source.row, source.fields.filter(field => valid(field.value)).map(field => [field.label, field.value]));
    ui.append(dialog);
    dialog.addEventListener('close', () => dialog.remove(), {
      once: true
    });
    signal.addEventListener('abort', () => dialog.remove(), {
      once: true
    });
    dialog.showModal();
  }

  function graph(url, token) {
    if (new URL(url).origin !== 'https://graph.microsoft.com') throw Error('Unexpected Microsoft Graph address.');
    return fetch(url, {
      signal,
      cache: 'no-store',
      headers: {
        Authorization: 'Bearer ' + token
      }
    });
  }
  async function downloadWorkbook(metadata, token) {
    let url = metadata['@microsoft.graph.downloadUrl'];
    if (!url) {
      const response = await graph(graphRoot + '/drives/' + encodeURIComponent(metadata.parentReference.driveId) + '/items/' + encodeURIComponent(metadata.id), token);
      if (!response.ok) throw Error('Workbook metadata unavailable (' + response.status + ').');
      url = (await response.json())['@microsoft.graph.downloadUrl'];
    }
    if (!url || new URL(url).protocol !== 'https:') throw Error('No secure workbook download available.');
    const response = await fetch(url, {
      signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store'
    });
    if (!response.ok) throw Error('Workbook download failed (' + response.status + ').');
    return parse(await response.arrayBuffer(), false);
  }
  async function resolveWorkbook(token) {
    const response = await graph(graphRoot + '/sites/' + siteHost + ':' + sitePath + '?$select=id', token);
    if (!response.ok) throw Error('IT SharePoint site returned ' + response.status + '.');
    const site = await response.json();
    let url = graphRoot + '/sites/' + encodeURIComponent(site.id) + '/drives?$select=id,webUrl';
    while (url) {
      const response = await graph(url, token);
      if (!response.ok) throw Error('SharePoint libraries returned ' + response.status + '.');
      const data = await response.json();
      const library = data.value.find(item => item.webUrl && fold(decodeURIComponent(new URL(item.webUrl).pathname).replace(/\/$/, '')) === fold(libraryPath));
      if (library) {
        driveRoot = graphRoot + '/drives/' + encodeURIComponent(library.id);
        return driveRoot + '/root:/' + [...folderPath, workbookName].map(encodeURIComponent).join('/');
      }
      url = data['@odata.nextLink'];
    }
    throw Error('IT Shared Documents is unavailable.');
  }
  async function findAtt(token) {
    const searchUrl = driveRoot + "/root/search(q='AT%26T')?$select=id,name,webUrl,parentReference,lastModifiedDateTime";
    const response = await graph(searchUrl, token);
    if (!response.ok) throw Error('AT&T source search returned ' + response.status + '.');
    const data = await response.json();
    let items = data.value || [],
      next = data['@odata.nextLink'];
    while (next) {
      const page = await graph(next, token);
      if (!page.ok) throw Error('AT&T search page unavailable.');
      const data = await page.json();
      items.push(...data.value);
      next = data['@odata.nextLink'];
    }
    if (!items.some(item => /at&t.*list.*\.xlsx$/i.test(item.name)) && getPersonalToken) {
      const personalToken = await getPersonalToken(false);
      const personal = await graph(graphRoot + "/me/drive/root/search(q='AT%26T')?$select=id,name,webUrl,parentReference,lastModifiedDateTime", personalToken);
      if (personal.ok) {
        const data = await personal.json();
        items.push(...data.value);
        attToken = personalToken;
      }
    }
    const candidates = items.filter(item => /^(?:existing\s+)?at&t\s+list(?:\s*\(\d+\))?\.xlsx$/i.test(item.name));
    if (candidates.length === 1) return candidates[0];
    if (candidates.length > 1) {
      attCandidates = candidates;
      candidatePicker.replaceChildren(new Option('Choose an AT&T workbook', ''), ...candidates.map((item, index) => new Option(item.name + ' · ' + (item.parentReference?.path || '') + ' · ' + (item.lastModifiedDateTime || ''), String(index))));
      candidatePicker.hidden = false;
      throw Error('Multiple AT&T workbooks found. Choose the source in Sources & specifications.');
    }
    return null;
  }

  function setTabs(next, name) {
    return next.filter(tab => activeSheets.has(fold(tab.name))).map(tab => ({
      ...tab,
      records: tab.records.map(record => ({
        ...record,
        sourceName: name
      }))
    }));
  }
  const sourceStatus = node('p'),
    attLink = node('a', 'Open AT&T workbook');
  attLink.hidden = true;
  attLink.target = '_blank';
  attLink.rel = 'noopener noreferrer';
  const candidatePicker = node('select');
  candidatePicker.hidden = true;
  candidatePicker.setAttribute('aria-label', 'AT&T workbook candidates');
  const importAtt = node('input');
  importAtt.type = 'file';
  importAtt.accept = '.xlsx,.xls,.csv';
  importAtt.setAttribute('aria-label', 'Load AT&T workbook');
  const attSection = node('section', '', 'it-panel');
  attSection.append(node('h2', 'Workbook sources'), sourceStatus, attLink, candidatePicker, node('p', 'Active sheets are MDL, Device Inventory, and AT&T List. Historical and recycle sheets are excluded.'), node('label', 'Load an AT&T workbook'), importAtt);
  const urlField = node('input');
  urlField.type = 'url';
  urlField.placeholder = 'https://tritonstonela.sharepoint.com/…';
  urlField.setAttribute('aria-label', 'AT&T workbook sharing link');
  const connectAtt = node('button', 'Connect AT&T sharing link');
  attSection.append(urlField, connectAtt);
  sources.append(attSection);
  const saveAtt = node('button', 'Save AT&T snapshot privately');
  saveAtt.disabled = true;
  attSection.append(saveAtt);
  const attPath = graphRoot + '/me/drive/root:/Triton%20Management%20Portal/_System%20Administration/it-att-snapshot.json';
  async function checkSnapshot() {
    if (!getPersonalToken) return;
    try {
      const token = await getPersonalToken(false),
        response = await graph(attPath, token);
      if (response.status === 404) {
        attReady = true;
        return;
      }
      if (response.ok) {
        attEtag = (await response.json()).eTag;
        attReady = true;
      }
    } catch {
      attReady = false;
    }
  }
  async function loadAttSnapshot() {
    if (!getPersonalToken) return false;
    try {
      const token = await getPersonalToken(false),
        response = await graph(attPath, token);
      if (response.status === 404) {
        attReady = true;
        return false;
      }
      if (!response.ok) throw Error('AT&T snapshot returned ' + response.status + '.');
      const metadata = await response.json();
      const download = await fetch(metadata['@microsoft.graph.downloadUrl'], {
        signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer'
      });
      if (!download.ok) throw Error('AT&T snapshot download failed.');
      const data = await download.json();
      if (!Array.isArray(data.rows)) throw Error('AT&T snapshot is invalid.');
      attEtag = metadata.eTag;
      attReady = true;
      await attachAtt([{
        name: 'AT&T List',
        records: data.rows.map(row => ({
          ...row,
          values: new Map(row.fields.map(field => [field.key, field.value]))
        }))
      }], data.sourceName || 'Saved AT&T snapshot');
      return true;
    } catch (error) {
      sourceNotes.push(error.message);
      return false;
    }
  }
  saveAtt.onclick = async () => {
    saveAtt.disabled = true;
    try {
      if (!attReady) throw Error('Refresh the source snapshot before saving to protect existing records.');
      const token = await getPersonalToken(true);
      const headers = {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      };
      headers[attEtag ? 'If-Match' : 'If-None-Match'] = attEtag || '*';
      const response = await fetch(attPath + ':/content', {
        method: 'PUT',
        headers,
        body: JSON.stringify(attSnapshot),
        signal
      });
      if (!response.ok) throw Error('AT&T snapshot save failed (' + response.status + ').');
      attEtag = (await response.json()).eTag;
      sourceStatus.textContent = 'AT&T snapshot saved privately. Refresh to verify.';
    } catch (error) {
      sourceStatus.textContent = error.message;
    } finally {
      saveAtt.disabled = false;
    }
  };
  candidatePicker.onchange = async () => {
    if (candidatePicker.value === '') return;
    candidatePicker.disabled = true;
    try {
      attSource = attCandidates[Number(candidatePicker.value)];
      const token = await getToken(false);
      await attachAtt(await downloadWorkbook(attSource, attToken || token), attSource.name);
      attLink.href = attSource.webUrl;
      attLink.hidden = false;
    } catch (error) {
      sourceStatus.textContent = error.message;
    } finally {
      candidatePicker.disabled = false;
    }
  };
  async function attachAtt(next, name) {
    const allowed = next.filter(tab => fold(tab.name) === 'at&t list');
    if (!allowed.length) throw Error('The selected workbook needs an AT&T List sheet.');
    tabs = tabs.filter(tab => fold(tab.name) !== 'at&t list').concat(setTabs(allowed, name));
    sourceNotes = sourceNotes.filter(note => !note.startsWith('AT&T'));
    sourceNotes.push('AT&T loaded from ' + name);
    attSnapshot = {
      sourceName: name,
      importedAt: new Date().toISOString(),
      rows: allowed.flatMap(tab => tab.records.map(row => ({
        sheet: row.sheet,
        row: row.row,
        fields: row.fields
      })))
    };
    saveAtt.disabled = false;
    rebuild();
    sourceStatus.textContent = sourceNotes.join(' · ');
  }
  importAtt.onchange = async () => {
    try {
      const file = importAtt.files[0];
      if (file) await attachAtt(await parse(await file.arrayBuffer(), false), file.name + ' (session import)');
    } catch (error) {
      sourceStatus.textContent = error.message;
    }
  };
  connectAtt.onclick = async () => {
    connectAtt.disabled = true;
    try {
      const url = new URL(urlField.value);
      if (url.protocol !== 'https:' || !['tritonstonela.sharepoint.com', 'tritonstonela-my.sharepoint.com'].includes(url.hostname)) throw Error('Use a Triton SharePoint or OneDrive sharing link.');
      const encoded = btoa(unescape(encodeURIComponent(url.href))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
      const token = await getToken(true),
        response = await graph(graphRoot + '/shares/u!' + encoded + '/driveItem', token);
      if (!response.ok) throw Error('AT&T source returned ' + response.status + '.');
      attSource = await response.json();
      await attachAtt(await downloadWorkbook(attSource, attToken || token), attSource.name);
      attLink.href = attSource.webUrl;
      attLink.hidden = false;
    } catch (error) {
      sourceStatus.textContent = error.message;
    } finally {
      connectAtt.disabled = false;
    }
  };
  const factorySection = node('section', '', 'it-panel');
  factorySection.append(node('h2', 'Dell factory specifications'), node('p', 'TechDirect API enrollment is required for automated retrieval. Factory exports can be loaded here and matched by service tag. Inventory OS remains separate from the shipped configuration.'));
  const factoryFile = node('input');
  factoryFile.type = 'file';
  factoryFile.accept = '.csv,.xlsx,.xls';
  factoryFile.setAttribute('aria-label', 'Import Dell factory specifications');
  const factoryStatus = node('p', 'No factory configuration import loaded.');
  const saveFactory = node('button', 'Save specifications privately');
  saveFactory.disabled = true;
  factorySection.append(factoryFile, factoryStatus, saveFactory);
  sources.append(factorySection);
  const factoryPath = graphRoot + '/me/drive/root:/Triton%20Management%20Portal/_System%20Administration/it-factory-specifications.json';
  factoryFile.onchange = async () => {
    try {
      const file = factoryFile.files[0];
      if (!file) return;
      const parsed = await parse(await file.arrayBuffer(), false);
      let count = 0;
      const next = {
        ...factory
      };
      for (const tab of parsed)
        for (const row of tab.records) {
          const serial = get(row, 'service tag', 'serial/ service tag', 'serial number', 'serial #', 'serial');
          if (!/^[a-z0-9]{7}$/i.test(serial)) continue;
          next[compact(serial)] = {
            values: Object.fromEntries(row.fields.filter(field => valid(field.value)).map(field => [field.label, field.value])),
            source: file.name,
            importedAt: new Date().toISOString()
          };
          count++;
        }
      if (!count) throw Error('No Dell service tags found. Include a Service Tag column and configuration fields.');
      factory = next;
      saveFactory.disabled = false;
      factoryStatus.textContent = count + ' factory configurations imported for this session.';
      draw();
    } catch (error) {
      factoryStatus.textContent = error.message;
    }
  };
  async function loadFactory() {
    if (!getPersonalToken) return;
    try {
      const token = await getPersonalToken(false),
        response = await graph(factoryPath, token);
      if (response.status === 404) {
        factoryReady = true;
        return;
      }
      if (!response.ok) throw Error('Private specifications returned ' + response.status + '.');
      const metadata = await response.json(),
        download = await fetch(metadata['@microsoft.graph.downloadUrl'], {
          signal,
          credentials: 'omit',
          referrerPolicy: 'no-referrer'
        });
      if (!download.ok) throw Error('Private specifications download failed.');
      const data = await download.json();
      if (!data.specifications || typeof data.specifications !== 'object') throw Error('Private specifications file is invalid.');
      factory = {'7fm6wc3': {values: dellSummary, importedAt: '2026-12-15', source: 'Dell service-tag record'}, ...data.specifications};
      factoryEtag = metadata.eTag;
      factoryReady = true;
      factoryStatus.textContent = Object.keys(factory).length + ' saved factory configurations loaded.';
    } catch (error) {
      factoryStatus.textContent = error.message;
    }
  }
  saveFactory.onclick = async () => {
    saveFactory.disabled = true;
    try {
      if (!factoryReady) throw Error('Refresh private specifications before saving to protect existing data.');
      const token = await getPersonalToken(true);
      const headers = {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      };
      headers[factoryEtag ? 'If-Match' : 'If-None-Match'] = factoryEtag || '*';
      const response = await fetch(factoryPath + ':/content', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          specifications: factory
        }),
        signal
      });
      if (!response.ok) throw Error('Specifications save failed (' + response.status + '). Refresh before retrying.');
      factoryEtag = (await response.json()).eTag;
      factoryStatus.textContent = 'Factory specifications saved to your private OneDrive.';
    } catch (error) {
      factoryStatus.textContent = error.message;
    } finally {
      saveFactory.disabled = false;
    }
  };
  async function load(interactive = false) {
    refresh.disabled = true;
    status.textContent = 'Loading current inventory sources…';
    try {
      const token = await getToken(interactive);
      workbookEndpoint ||= await resolveWorkbook(token);
      const response = await graph(workbookEndpoint, token);
      if (!response.ok) throw Error('MDL workbook returned ' + response.status + '.');
      const metadata = await response.json();
      const next = await downloadWorkbook(metadata, token);
      if (!next.some(tab => fold(tab.name) === 'mdl')) throw Error('The source workbook has no MDL sheet.');
      tabs = setTabs(next, metadata.name);
      source.href = metadata.webUrl;
      source.hidden = false;
      sourceNotes = ['MDL and Device Inventory loaded'];
      try {
        attSource ||= await findAtt(token);
        if (attSource) {
          await attachAtt(await downloadWorkbook(attSource, attToken || token), attSource.name);
          attLink.href = attSource.webUrl;
          attLink.hidden = false;
        } else sourceNotes.push('AT&T workbook connection needed');
      } catch (error) {
        sourceNotes.push(error.message);
      }
      if (!tabs.some(tab => fold(tab.name) === 'at&t list')) await loadAttSnapshot();
      else await checkSnapshot();
      await loadFactory();
      signal.throwIfAborted();
      rebuild();
      sourceStatus.textContent = sourceNotes.join(' · ');
    } catch (error) {
      if (!signal.aborted) status.textContent = error.message;
    } finally {
      refresh.disabled = false;
    }
  }
  refresh.onclick = () => load();
  clear.onclick = () => {
    search.value = '';
    for (const [key, input] of Object.entries(selectors)) input.value = key === 'sort' ? 'title' : '';
    limit = 60;
    draw();
  };
  search.oninput = () => {
    limit = 60;
    draw();
  };
  search.onkeydown = event => {
    if (event.key === 'Enter') {
      switchView('assets');
      list.querySelector('button')?.click();
    }
  };
  for (const input of Object.values(selectors)) input.onchange = () => {
    limit = 60;
    draw();
  };
  more.onclick = () => {
    limit += 60;
    draw();
  };
  switchView('overview');
  await load();
}
