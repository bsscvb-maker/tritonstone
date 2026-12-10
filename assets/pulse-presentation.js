/* The issue data and source slides are loaded separately from work OneDrive. */
function enhancePulseIssue(html) {
  return html.replace(/<\/body\s*>/i, () => `
<style>
:root{color-scheme:dark;--ink:#161311;--panel:#241e19;--cream:#fff4e5;--accent:#ffad6d;--line:#624834}
body{background:var(--ink);color:var(--cream)}
header{position:static;background:#191411;border-bottom:1px solid var(--line);padding:16px 4%;gap:12px}
header strong{font-size:17px;color:var(--accent);margin-right:auto}
header nav{order:2;width:100%;overflow:auto;flex-wrap:nowrap;padding:3px}
header button,#nav button{background:#32251c!important;color:var(--cream);white-space:nowrap}
#nav [aria-current="page"]{background:var(--accent)!important;color:var(--ink)}
main,.present main{max-width:1360px;padding:clamp(16px,3vw,44px)}
.hero{background:radial-gradient(ellipse at 90% 0,#754322,transparent 65%),linear-gradient(135deg,#322017,#1b1512);box-shadow:none;border:1px solid var(--line)}
h1,h2,h3{overflow-wrap:anywhere}
h1,h2{font-family:Georgia,serif;letter-spacing:-.045em}
h1{font-size:clamp(44px,8vw,110px)}
h2{font-size:clamp(36px,6vw,76px);margin-bottom:16px}
.card,details,.speaker{background:var(--panel);border:1px solid var(--line);box-shadow:none;color:var(--cream)}
.eyebrow,.hero .eyebrow,.gold,.number{color:var(--accent)}
.muted,.source,.foot{color:#dfcbb9}
.avatar{background:#4d3220;color:var(--accent)}
.pill{background:#3c2b20;color:var(--cream)}
button,a.btn,.hero button{background:#ffad6d;color:#21150d}
.bar{background:#493529}.bar i,.progress i{background:var(--accent)}
.progress{background:#4d3628}
#kpis{display:none}
.pulse-spotlight{margin:22px 0}
.pulse-winners,#stars{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.pulse-winners article,#stars .award{padding:clamp(18px,3vw,32px);border:1px solid var(--line);border-top:3px solid var(--accent);border-radius:12px;background:linear-gradient(145deg,#38271d,#241c17)}
.pulse-winners h3,#stars h3{font-family:Georgia,serif;font-size:clamp(26px,4vw,48px);line-height:1.03;margin:12px 0}
.pulse-winners p{margin:0;color:#ecc9ae}
#stars .avatar{display:none}
.pulse-library ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:8px;padding:0;list-style:none}
.pulse-library button{width:100%;text-align:left;background:#39291e;color:var(--cream)}
.pulse-library button span{color:var(--accent);margin-right:.7em}
dialog{background:var(--ink);color:var(--cream);border:1px solid var(--line)}
.present .foot{background:var(--panel)}
@media(max-width:850px){.pulse-winners,#stars{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:480px){.pulse-winners,#stars{grid-template-columns:1fr}.hero p{font-size:1rem!important}}
</style>
<script>
(() => {
  const main = document.getElementById('main');
  const awards = [...document.querySelectorAll('#stars .award')];
  if (!main || !awards.length || typeof show !== 'function') return;

  const intro = main.querySelector('section');
  const spotlight = document.createElement('div');
  spotlight.className = 'pulse-spotlight';
  spotlight.innerHTML = '<h2>Meet the November Rockstars</h2><p>Six winners. Six regions. Chosen from 33 peer nominations.</p><div class="pulse-winners"></div>';
  for (const award of awards) {
    const card = document.createElement('article');
    const name = document.createElement('h3');
    const region = document.createElement('p');
    name.textContent = award.querySelector('h3').textContent;
    region.textContent = award.querySelector('.gold').textContent.replace(/^.*?·\\s*/, '');
    card.append(name, region);
    spotlight.lastElementChild.append(card);
  }
  intro.querySelector('.hero').after(spotlight);
  const overviewStory = intro.querySelector('.card:not(#kpis .card)');
  if (overviewStory) overviewStory.hidden = true;
  intro.querySelector('.hero p').textContent = 'Celebrating the teammates behind November’s wins.';
  intro.querySelector('.hero button').textContent = 'Explore the Rockstar awards';

  const sales = document.getElementById('sales');
  if (sales) {
    sales.parentElement.querySelector('h2').textContent = 'The race to President’s Club';
    sales.previousElementSibling.textContent = 'Current annual goal attainment through November. Final trophy winners are determined after year-end.';
  }
  const budget = document.getElementById('businessSources');
  if (budget) budget.parentElement.querySelector('h2').textContent = 'November finished above budget';

  const slides = [
    'November T.E.A.M. update', 'Year-over-year revenue', 'Budget vs. actual by location',
    'Gross profit by location', 'Inventory remaining', 'Rock-It adoption and training',
    'Triton 360 newsletter', 'December promotion and 2027 resources', 'Year-end HR and benefits',
    'Rockstar awards and nominations', 'Rockstar winners by region', 'December birthdays',
    'Work anniversaries through five years', 'Work anniversaries six years and above',
    'KnowBe4 and Safety & Operations Bonus', 'Contacts', 'President’s Club eligibility',
    'DC rankings', 'OSR rankings', 'AM rankings', 'ROSM and SM rankings', 'Location rankings', 'Region rankings'
  ];
  const library = document.createElement('details');
  library.className = 'pulse-library';
  library.innerHTML = '<summary>Original November slides</summary><ul></ul>';
  slides.forEach((label, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const page = document.createElement('span');
    page.textContent = index + 1;
    button.append(page, label);
    button.onclick = () => show(index + 1);
    item.append(button);
    library.lastElementChild.append(item);
  });
  main.querySelector('.foot').before(library);
})();
</script>
</body>`);
}
