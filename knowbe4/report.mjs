const columns = {
  active: {
    name: ['Payroll Name'], email: ['Work Contact: Work Email', 'Work Email', 'Email'],
    title: ['Job Title Description', 'Job Title'], location: ['Location Description', 'Location']
  },
  campaign: {
    name: ['Name'], email: ['E-mail', 'Email'], status: ['Training Status'],
    time: ['Time Spent'], assigned: ['Total Assigned'], completed: ['Total Completed'],
    location: ['Location', 'Location Description'], title: ['Title', 'Job Title', 'Job Title Description']
  }
};
export const statuses = ['Completed', 'In Progress', 'Not Started', 'Unknown'];
export const matchLabels = {
  email: 'Work email', name: 'Name match', campaign: 'Campaign only', active: 'Active List only'
};
const clean = value => String(value ?? '').trim();
const lower = value => clean(value).toLowerCase();
const normalizeHeader = value => lower(value).replace(/[^a-z0-9]/g, '');
const normalizeName = value => lower(value).normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const byLabel = (a, b) => a.localeCompare(b, undefined, {sensitivity: 'base'});
const activeNames = name => {
  if (!name.includes(',')) return [normalizeName(name)];
  const [last, first = '', suffix = ''] = name.split(',').map(clean);
  return [...new Set([
    normalizeName([first, last, suffix].join(' ')),
    normalizeName([first.split(/\s+/)[0], last, suffix].join(' '))
  ])];
};

function headerMap(row, type) {
  const found = row.map(normalizeHeader);
  return Object.fromEntries(Object.entries(columns[type]).map(([key, labels]) =>
    [key, found.findIndex(value => labels.some(label => normalizeHeader(label) === value))]
  ));
}

export function extractRows(sheets, type) {
  const label = type === 'active' ? 'Active List' : 'training status';
  const eligible = [];
  for (const [name, sheet] of sheets) {
    const header = sheet.slice(0, 20).findIndex(row => Object.entries(headerMap(row, type)).every(([key, index]) =>
      index >= 0 || (type === 'campaign' && ['location', 'title'].includes(key))));
    if (header >= 0) eligible.push({name, sheet, header, map: headerMap(sheet[header], type)});
  }
  const original = type === 'campaign' ? eligible.filter(sheet => /^training[ _-]+status[ _-]+by[ _-]+campaign/i.test(sheet.name)) : [];
  if (eligible.length > 1 && original.length === 1) eligible.splice(0, eligible.length, original[0]);
  if (eligible.length !== 1) {
    throw Error(eligible.length
      ? 'The ' + label + ' file has multiple matching sheets. Upload a copy with just the report sheet.'
      : 'The ' + label + ' file is missing a required column. Use the original ' + label + ' export.');
  }
  const {sheet, header, map} = eligible[0];
  const rows = [];
  for (const [index, line] of sheet.slice(header + 1).entries()) {
    const row = Object.fromEntries(Object.entries(map).map(([key, column]) => [key, line[column]]));
    if (Object.values(row).every(value => !clean(value))) continue;
    if (['grand total', 'total'].includes(lower(row.name)) && !clean(row.email)) continue;
    rows.push({...row, name: clean(row.name), email: clean(row.email), row: header + index + 2});
  }
  if (!rows.length) throw Error('The ' + label + ' file has no employee rows.');
  return rows;
}

function indexRows(rows, keys) {
  const index = new Map();
  for (const row of rows) {
    for (const key of keys(row)) {
      if (!key) continue;
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(row);
    }
  }
  return index;
}

function seconds(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? Math.round(value * 86400) : null;
  const parts = /^(\d+):([0-5]?\d):([0-5]?\d)(?:\.\d+)?$/.exec(clean(value));
  return parts ? Number(parts[1]) * 3600 + Number(parts[2]) * 60 + Number(parts[3]) : null;
}

function count(value) {
  return /^\d+$/.test(clean(value)) ? Number(value) : null;
}

function summarize(rows) {
  const summary = {location: '', total: rows.length};
  for (const status of statuses) summary[status] = 0;
  for (const row of rows) summary[row.status]++;
  return summary;
}

function average(rows) {
  const values = rows.flatMap(row => row.seconds === null ? [] : [row.seconds]);
  return {count: values.length, seconds: values.length ? Math.round(values.reduce((sum, val) => sum + val, 0) / values.length) : null};
}

export function compare(activeRows, campaignRows) {
  const historical = activeRows === null;
  activeRows ??= [];
  const emailKeys = row => validEmail(row.email) ? [lower(row.email)] : [];
  const activeByEmail = indexRows(activeRows, emailKeys);
  const campaignByEmail = indexRows(campaignRows, emailKeys);
  const activeByName = indexRows(activeRows, row => activeNames(row.name));
  const campaignByName = indexRows(campaignRows, row => [normalizeName(row.name)]);
  const used = new Set();
  const matches = new Map();
  const issues = new Map();

  // Reserve every unambiguous email match before checking names.
  for (const row of campaignRows) {
    const email = emailKeys(row)[0];
    const candidates = activeByEmail.get(email) ?? [];
    if (candidates.length > 1 || (campaignByEmail.get(email)?.length ?? 0) > 1) {
      issues.set(row, 'Duplicate work email. Verify the employee before matching.');
    } else if (candidates.length === 1) {
      const employee = candidates[0];
      const name = normalizeName(row.name);
      const differentName = name && employee.name && !activeNames(employee.name).includes(name);
      matches.set(row, {employee, method: 'email', note: differentName ? 'Names differ. Matched by work email.' : ''});
      used.add(employee);
    }
  }
  for (const row of campaignRows) {
    if (matches.has(row) || issues.has(row)) continue;
    const name = normalizeName(row.name);
    const candidates = activeByName.get(name) ?? [];
    const employee = candidates[0];
    if (candidates.length === 1 && campaignByName.get(name)?.length === 1 && !used.has(employee)) {
      matches.set(row, {employee, method: 'name', note: validEmail(row.email) && validEmail(employee.email)
        ? 'Work emails differ. Confirm the correct address.' : 'Work email missing or invalid. Matched by name.'});
      used.add(employee);
    } else if (candidates.length) {
      issues.set(row, 'Name match is ambiguous or already linked. Verify the employee.');
    }
  }

  const campaign = campaignRows.map(row => {
    const {employee, method = historical ? 'historical' : 'campaign', note = ''} = matches.get(row) ?? {};
    const status = statuses.find(value => lower(value) === lower(row.status)) ?? 'Unknown';
    const review = [
      issues.get(row) ?? note,
      !row.name ? 'Campaign name is blank.' : '',
      status === 'Unknown' ? 'Training status is blank or unrecognized.' : '',
      method === 'campaign' && !validEmail(row.email) ? 'Campaign email missing or invalid.' : ''
    ].filter(Boolean).join(' ');
    return {
      name: row.name, activeName: employee?.name ?? '', campaignEmail: row.email,
      activeEmail: employee?.email ?? '', location: clean(historical ? row.location : employee?.location), title: clean(historical ? row.title : employee?.title),
      status, method, review, seconds: seconds(row.time), assigned: count(row.assigned), completed: count(row.completed),
      campaignRow: row.row, activeRow: employee?.row
    };
  });
  const activeOnly = activeRows.filter(row => !used.has(row)).map(row => ({
    name: '', activeName: row.name, campaignEmail: '', activeEmail: row.email,
    location: clean(row.location), title: clean(row.title), status: '', method: 'active', activeRow: row.row,
    review: validEmail(row.email) ? '' : 'Active List email missing or invalid.'
  }));
  const groups = indexRows(campaign, row => [row.location || 'Location unavailable']);
  const locations = [...groups.entries()].sort(([a], [b]) => byLabel(a, b)).map(([location, rows]) => {
    const summary = summarize(rows);
    return {...summary, location, winner: location !== 'Location unavailable' && summary.Completed === summary.total};
  });
  const roles = [...indexRows(activeOnly, row => [row.title || 'Job title unavailable']).entries()]
    .map(([title, rows]) => [title, rows.length]).sort((a, b) => b[1] - a[1] || byLabel(a[0], b[0]));
  const completed = campaign.filter(row => row.status === 'Completed');
  const comparison = [...campaign, ...activeOnly]
    .sort((a, b) => Number(Boolean(b.review)) - Number(Boolean(a.review)) || byLabel(a.name || a.activeName, b.name || b.activeName));
  return {
    comparison, locations, roles, summary: summarize(campaign),
    activeTotal: activeRows.length, matched: used.size, campaignOnly: campaign.length - used.size, activeOnly: activeOnly.length,
    completedAverage: average(completed), bothAverage: average(completed.filter(row => row.assigned === 2 && row.completed === 2))
  };
}

export function findWorkbookWinner(sheets) {
  const candidates = [];
  const winnerLabel = /^(?:(individual|drawing|raffle|monthly|gift card|campaign)\s+)?winner(?:\s+name)?\s*(?::\s*(.*))?$/i;
  function person(value) {
    const name = String(value ?? '').trim();
    return /^[\p{L}][\p{L} .'’,-]{2,99}$/u.test(name) && /[ ,]/.test(name) &&
      !/\b(?:winner|location|organization|employee|completed|started|report|total|status|drawing|entries|not selected|no name|pending)\b/i.test(name)
      ? name : '';
  }
  for (const [sheetName, rows] of sheets) {
    const isWinnerSheet = /^(?:campaign[ _-]+)?winners?(?:[ _-]+\d+)?$/i.test(sheetName.trim());
    for (const [index, row] of rows.entries()) {
      for (const [column, value] of row.entries()) {
        const label = winnerLabel.exec(String(value ?? '').trim());
        if (!label) continue;
        const [, type, inline] = label;
        const adjacent = String(row[column + 1] ?? '').trim() || row[column + 2];
        const below = isWinnerSheet || type ? rows[index + 1]?.[column] : '';
        const name = person(inline) || person(adjacent) || (!String(adjacent ?? '').trim() ? person(below) : '');
        if (name) candidates.push({name, rank: Number(isWinnerSheet) + Number(Boolean(type)) * 2});
      }
    }
  }
  if (!candidates.length) return '';
  const bestRank = Math.max(...candidates.map(candidate => candidate.rank));
  const winners = new Map(candidates.filter(candidate => candidate.rank === bestRank)
    .map(({name}) => [name.toLocaleLowerCase('en-US'), name]));
  return winners.size === 1 ? winners.values().next().value : '';
}
