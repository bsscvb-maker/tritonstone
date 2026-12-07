const graphRoot = 'https://graph.microsoft.com/v1.0';
const siteHost = 'tritonstonela.sharepoint.com';
const sitePath = '/sites/IT';
const libraryPath = sitePath + '/Shared Documents';
const folderPath = ['NexusTek', 'KnowBe4'];
export const archiveUrl = new URL('https://tritonstonela-my.sharepoint.com/shared');
archiveUrl.searchParams.set('id', libraryPath + '/' + folderPath.join('/'));
archiveUrl.searchParams.set('listurl', 'https://' + siteHost + libraryPath);

export function monthlyExports(files) {
  const months = new Map();
  for (const file of files) {
    if (!file.file || !/\.(xlsx|csv)$/i.test(file.name)) continue;
    const dated = /training[ _-]+status[ _-]+by[ _-]+campaign[ _-]+(\d{1,2})[ _-](\d{1,2})[ _-](20\d{2})(?:[, _-]+(\d{1,2})[ _:-](\d{2})\s*(am|pm))?/i.exec(file.name);
    if (!dated) continue;
    const [, m, d, y, hour = '0', minute = '0', half] = dated;
    const day = new Date(Date.UTC(+y, +m - 1, +d));
    if (day.getUTCFullYear() !== +y || day.getUTCMonth() !== +m - 1 || day.getUTCDate() !== +d) continue;
    const key = day.toISOString().slice(0, 7);
    const time = (+hour % 12 + (half?.toLowerCase() === 'pm' ? 12 : 0)) * 60 + +minute;
    const rank = day.getTime() + time * 60000;
    const candidate = {file, day, rank, key};
    const old = months.get(key);
    if (!old || rank > old.rank || (rank === old.rank &&
      (file.lastModifiedDateTime || '') > (old.file.lastModifiedDateTime || ''))) months.set(key, candidate);
  }
  return [...months.values()].sort((a, b) => b.key.localeCompare(a.key));
}

export function monthTimeline(exports, through = new Date()) {
  if (exports.length === 0) return [];
  const months = new Map(exports.map(entry => [entry.key, entry]));
  const start = exports.at(-1).key;
  const end = [exports[0].key, through.toISOString().slice(0, 7)].sort().at(-1);
  const cursor = new Date(end + '-01T00:00:00Z');
  const timeline = [];
  while (cursor.toISOString().slice(0, 7) >= start) {
    const key = cursor.toISOString().slice(0, 7);
    timeline.push(months.get(key) ?? {key});
    cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  }
  return timeline;
}

export function sharePointArchive(signal, cacheScope) {
  async function graph(url, token) {
    if (new URL(url).origin !== graphRoot.replace('/v1.0', '')) throw Error('Unexpected Microsoft Graph address.');
    const response = await fetch(url, {signal, cache: 'no-store', headers: {Authorization: 'Bearer ' + token}});
    if (!response.ok) throw Error('IT SharePoint returned ' + response.status + '. Check access to the KnowBe4 folder.');
    return response.json();
  }
  async function list(url, token) {
    const items = [];
    while (url) {
      const data = await graph(url, token);
      items.push(...data.value);
      url = data['@odata.nextLink'];
    }
    return items;
  }
  const key = 'triton.knowbe4.drive.' + cacheScope;
  let driveId;
  try { driveId = sessionStorage.getItem(key); } catch {}
  const children = token => list(graphRoot + '/drives/' + encodeURIComponent(driveId) + '/root:/' +
    folderPath.map(encodeURIComponent).join('/') +
    ':/children?$select=id,name,file,size,webUrl,lastModifiedDateTime,@microsoft.graph.downloadUrl', token);
  function download(address, signal) {
    if (!address || new URL(address).protocol !== 'https:') throw Error('SharePoint did not provide a secure workbook download.');
    return fetch(address, {signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'});
  }
  const downloadField = '@microsoft.graph.downloadUrl';
  return {
    async list(token) {
      if (driveId) {
        try { return await children(token); }
        catch { signal.throwIfAborted(); }
      }
      const site = await graph(graphRoot + '/sites/' + siteHost + ':' + sitePath + '?$select=id', token);
      const drives = await list(graphRoot + '/sites/' + encodeURIComponent(site.id) + '/drives?$select=id,webUrl', token);
      const drive = drives.find(item => {
        if (!item.webUrl) return false;
        const url = new URL(item.webUrl);
        return url.hostname === siteHost &&
          decodeURIComponent(url.pathname).replace(/\/$/, '').toLowerCase() === libraryPath.toLowerCase();
      });
      if (!drive) throw Error('The IT Shared Documents library is unavailable to this Microsoft account.');
      driveId = drive.id;
      const files = await children(token);
      try { sessionStorage.setItem(key, driveId); } catch {}
      return files;
    },
    async download(file, token) {
      if (file[downloadField]) {
        try {
          const direct = await download(file[downloadField], signal);
          if (direct.ok) return direct.blob();
        } catch { signal.throwIfAborted(); }
      }
      const metadata = await graph(graphRoot + '/drives/' + encodeURIComponent(driveId) + '/items/' + encodeURIComponent(file.id), token);
      const response = await download(metadata[downloadField], signal);
      if (!response.ok) throw Error('Workbook download failed (' + response.status + ').');
      return response.blob();
    }
  };
}
