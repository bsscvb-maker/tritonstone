const seasons = ['Winter', 'Spring', 'Summer', 'Fall'];
const seasonFor = month => month === 12 || month <= 2 ? 0 : Math.floor((month - 3) / 3) + 1;

export function summarizeTrends(timeline) {
  const monthly = [...timeline].reverse().map(({key, counts, file, error}) => {
    const hasReport = counts && counts.total > 0;
    return {
      key, completed: hasReport ? counts.Completed : null, total: hasReport ? counts.total : null,
      rate: hasReport ? counts.Completed / counts.total : null,
      status: hasReport ? 'Reported' : !file ? 'No export' : error ? 'Unavailable' : counts ? 'No assignments' : 'Loading'
    };
  });
  const seasonal = seasons.map(name => ({name, completed: 0, total: 0, months: 0}));
  for (const row of monthly) {
    if (row.rate === null) continue;
    const season = seasonal[seasonFor(Number(row.key.slice(5)))];
    season.completed += row.completed;
    season.total += row.total;
    season.months++;
  }
  return {monthly, seasonal};
}

export function consistencyLeaders(timeline) {
  const groups = new Map();
  for (const entry of timeline) {
    const seen = new Map();
    for (const row of entry.locationCounts || []) {
      const label = row.location.trim().replace(/\s+/g, ' ');
      const key = label.toLowerCase();
      if (!row.total || !label || key === 'location unavailable') continue;
      const month = seen.get(key) ?? {location: label, completed: 0, total: 0};
      month.completed += row.Completed;
      month.total += row.total;
      seen.set(key, month);
    }
    for (const [key, row] of seen) {
      const group = groups.get(key) ?? {location: row.location, reported: 0, perfect: 0, assigned: 0};
      group.reported++;
      if (row.completed === row.total) group.perfect++;
      group.assigned += row.total;
      groups.set(key, group);
    }
  }
  return [...groups.values()]
    .filter(row => row.reported >= 2 && row.perfect === row.reported)
    .sort((a, b) => b.reported - a.reported || b.assigned - a.assigned || a.location.localeCompare(b.location));
}

export async function printSection(title, subtitle, content, logoUrl) {
  const frame = document.createElement('iframe');
  frame.title = 'KnowBe4 print preview';
  Object.assign(frame.style, {position:'fixed',width:'1px',height:'1px',opacity:'0',pointerEvents:'none',border:'0'});
  document.body.append(frame);
  const printWindow = frame.contentWindow;
  try {
    const printDocument = frame.contentDocument;
    printDocument.title = title;
    const sheet = printDocument.createElement('style');
    sheet.textContent = `
      @page{size:letter portrait;margin:.55in}
      *{box-sizing:border-box}
      body{font:10pt/1.4 Arial,sans-serif;color:#18212a;margin:0}
      header{display:flex;justify-content:space-between;align-items:center;gap:14px;border-bottom:2px solid #964220;padding-bottom:9pt;margin-bottom:13pt}
      header h1{font-size:21pt;margin:0}header p{margin:2pt 0 0;color:#475560}
      header img{width:118px;height:auto}
      h2{margin:12pt 0 4pt;font-size:13pt;break-after:avoid}
      p{margin:4pt 0 8pt}a{color:inherit;text-decoration:none}
      table{width:100%;border-collapse:collapse;font-size:9pt;margin-top:7pt}
      th,td{padding:4pt 5pt;text-align:left;vertical-align:top;border-bottom:1px solid #c7cdd1;overflow-wrap:anywhere}
      thead{display:table-header-group;background:#e6ebee;print-color-adjust:exact}
      tr{break-inside:avoid}
      .kb-overview-metrics,.kb-print-winners{display:grid;gap:8pt;break-inside:avoid}
      .kb-overview-metrics{grid-template-columns:repeat(4,1fr)}.kb-overview-metrics>div{padding:6pt;text-align:center;border:1px solid #b9c2c8}
      .kb-overview-metrics strong{display:block;font-size:16pt}
      .kb-print-winners{grid-template-columns:1fr 1fr;margin:8pt 0}.kb-print-winners ul{padding-left:15pt}
      .kb-trend-chart{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:2px;break-inside:avoid}
      .kb-trend-column{display:grid;text-align:center;grid-template-rows:18px 85px 20px;min-width:0;font-size:7pt}
      .kb-trend-track{display:flex;align-items:end;border-bottom:1px solid #555}
      .kb-trend-bar{display:block;width:80%;margin:auto auto 0;min-height:1px;background:#38777e;print-color-adjust:exact}
      .kb-trend-bar-peak{background:#bc5124}
      .kb-season-cards{display:grid;grid-template-columns:repeat(4,1fr);gap:6pt;break-inside:avoid}
      .kb-season-cards>div{display:grid;padding:5pt;border:1px solid #bcc5cc}
      .kb-trend-note{font-size:8pt}
      .kb-location-chart{display:grid;grid-template-columns:1fr 1fr;gap:10pt;break-inside:avoid}
      .kb-location-chart h3{margin:5pt 0;font-size:10pt}
      .kb-location-chart-row{display:grid;grid-template-columns:minmax(0,1fr) 47px 37px;align-items:center;gap:5pt;font-size:8pt;margin:2pt 0}
      .kb-location-chart-row progress{width:100%;height:6px;accent-color:#38777e}
    `;
    printDocument.head.append(sheet);
    const header = printDocument.createElement('header');
    const heading = printDocument.createElement('div');
    const headline = printDocument.createElement('h1');
    headline.textContent = title;
    const period = printDocument.createElement('p');
    period.textContent = subtitle;
    heading.append(headline, period);
    const logo = printDocument.createElement('img');
    logo.alt = 'KnowBe4';
    logo.src = logoUrl;
    header.append(heading, logo);
    printDocument.body.append(header, printDocument.importNode(content, true));
    await logo.decode().catch(() => {});
    printWindow.addEventListener('afterprint', () => frame.remove(), {once:true});
    printWindow.focus();
    printWindow.print();
  } catch (error) {
    frame.remove();
    throw error;
  }
}
