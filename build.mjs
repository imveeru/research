import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(dirname(fileURLToPath(import.meta.url)));
const papers = JSON.parse(readFileSync('publications.json','utf8'));
const scholar = 'https://scholar.google.com/citations?user=_0sNZaMAAAAJ&amp;hl=en';
const themes = [
  ['Creative AI', 'How do generative models interpret a design brief? We compare the choices they make about shape, layout, and style with what people ask for.', '#356ff4'],
  ['Visual Computing', 'We build methods that separate a flat image into editable parts, from the lettering on a poster to the effects applied to each word.', '#e64934'],
  ['Human-Computer Interaction', 'We study what people remember about a design, how they experience feedback, and which decisions they keep when they use AI.', '#169866'],
  ['Applied AI', 'We test how well chatbots answer technical questions and use network analysis to study how ideas spread online.', '#e9a400']
];
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const unique = values => [...new Set(values)];
const years = unique(papers.map(p => p.year)).sort((a,b) => b-a);
const titleArea = area => area === 'Human-Computer Interaction' ? 'Human-computer interaction' : area;
const byArea = area => papers.filter(p => p.area === area);
const query = (key, value) => `publications/?${key}=${encodeURIComponent(value)}`;
const profileURL = p => `publications/${p.slug}/`;
const venue = p => `${esc(p.venue)} ${p.year}`;
const type = p => p.venue === 'arXiv preprint' ? 'Preprint' : p.venue === 'IEEE Potentials' ? 'Journal article' : p.venue.startsWith('Advances in') ? 'Book chapter' : p.venue.includes('Posters') || p.venue === 'NeurIPS Creative AI' ? 'Poster' : 'Conference paper';
if (unique(papers.map(p=>p.slug)).length!==papers.length) throw Error('Duplicate slug');
for (const p of papers) {
  if (!/^[a-z0-9-]+$/.test(p.slug) || !themes.some(([name])=>name===p.area) || !p.authors.length || !p.url.startsWith('https://')) throw Error('Check metadata for '+p.title);
}

const glyphs = {
  right:'M4 12h16m-7-7 7 7-7 7', up:'M12 20V4m-7 7 7-7 7 7', out:'M5.5 18.5l13-13M7 5.5h11.5V17',
  chevron:'m6.5 9 5.5 5.5L17.5 9', close:'M5 5l14 14M19 5 5 19', menu:'M3 6h18M3 12h18M3 18h18',
  search:'M16.5 16.5 21 21M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Z',
  plus:'M4 12h16M12 4v16', copy:'M9 8h11v13H9zM5 16H4V3h11v1',
  check:'m4 13 5 5L20 6', back:'M20 12H4m7 7-7-7 7-7'
};
const icon = name => `<svg aria-hidden="true" class="icon ${name}" viewBox="0 0 24 24"><path d="${glyphs[name]}"/></svg>`;
const logo = `<a class="wordmark" href="./" aria-label="Forma Research home"><img src="assets/forma.svg" width="32" height="32" alt="">Forma Research</a>`;
const pill = (href, text, dark=false, symbol='right') => `<a href="${href}" class="pill ${dark?'dark':''}">${text} ${icon(symbol)}</a>`;
const areaLink = ([area,,color]) => `<a href="${query('area',area)}"><i style="--dot:${color}"></i>${titleArea(area)} ${icon('right')}</a>`;
const navItems = [['Publications','publications/'],['Conferences','conferences/'],['About','about/']];
const navLinks = current => navItems.map(([title,href])=>`<a href="${href}" ${current===title?'aria-current="page"':''}>${title}</a>`).join('');
function header(current) {
  return `<a class="skip" href="#main">Skip to content</a>
  <header class="header">
    <div class="bar">
      ${logo}
      <nav aria-label="Primary">
        <button class="area-toggle" type="button" aria-expanded="false" aria-controls="areas-menu">Research areas ${icon('chevron')}</button>
        ${navLinks(current)}
      </nav>
      <button class="search-toggle" type="button" aria-label="Search" aria-haspopup="dialog">${icon('search')}<span>Search</span></button>
      <button class="menu-toggle circle" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="mobile-menu">${icon('menu')}${icon('close')}</button>
    </div>
    <div class="drop" id="areas-menu" hidden>
      <div class="wrap menu-inner"><div><h2>Research areas</h2>${pill('./#areas','Explore all areas')}</div><div class="drop-links">${themes.map(areaLink).join('')}</div></div>
    </div>
    <nav id="mobile-menu" aria-label="Mobile" hidden>
      <a href="./#areas">Research areas</a>${navLinks(current)}
    </nav>
  </header>
  <div class="backdrop" hidden></div>
  <dialog id="site-search" aria-label="Search research">
    <form class="wrap" action="publications/">
      <div class="search-row">${icon('search')}<input name="q" type="search" placeholder="Search research" autocomplete="off" aria-label="Search research" autofocus>
      <button class="circle" aria-label="Close search" type="button" data-dismiss>${icon('close')}</button></div>
      <div id="suggestions"><h3>Research areas</h3><div class="drop-links">${themes.map(areaLink).join('')}</div></div>
      <div id="matches" hidden><h3 aria-live="polite"></h3><div></div><button class="pill" type="submit">See all results ${icon('right')}</button></div>
    </form>
  </dialog>`;
}
function footer() {
  return `<footer>
    <div class="wrap">
      <div class="footer-top">${logo}<a class="to-top" href="#top">Back to top <span class="circle">${icon('up')}</span></a></div>
      <nav aria-label="Footer"><a href="./#areas">Research areas</a>${navLinks()}<a href="${scholar}">Google Scholar ${icon('out')}</a><a href="https://github.com/imveeru/research">GitHub ${icon('out')}</a></nav>
    </div>
  </footer>`;
}
function page(path, current, title, description, content, meta='') {
  const base = '../'.repeat(path.split('/').filter(Boolean).length) || './';
  // The base tag makes all static assets portable under a GitHub project path.
  const self = path || './';
  const html = `<!doctype html>
<html lang="en" id="top">
<head>
<meta charset="utf-8">
<base href="${base}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}${title==='Forma Research'?'':' | Forma Research'}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#ffffff">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${meta}
<link rel="icon" type="image/svg+xml" href="assets/forma.svg">
<link rel="preload" as="font" type="font/woff2" crossorigin href="assets/google-sans-flex.woff2">
<link rel="stylesheet" href="styles.css">
<script src="site.js" defer></script>
</head>
<body>
${header(current).replace('href="#main"',`href="${self}#main"`)}
<main id="main">${content}</main>
${footer().replace('href="#top"',`href="${self}#top"`)}
</body>
</html>`;
  if(path) mkdirSync(path,{recursive:true});
  writeFileSync(path+'index.html',html+'\n');
}
const hero = `<section class="hero" aria-label="Our mission">
  <div class="hero-stage wrap">
    <h1><span class="line-one">Creative</span> <span class="line-two">intelligence.</span></h1>
    <p>We study how people and AI work together to create, edit, and understand visual designs.</p>
    <div class="flight" aria-hidden="true">
      <div class="bird">
        <img src="assets/hummingbird.webp" fetchpriority="high" alt="" width="960" height="720">
      </div>
      <i class="blue-dot"></i>
    </div>
    <svg class="flight-path" aria-hidden="true" viewBox="0 0 425 185" fill="none">
      <path pathLength="1" d="M430 155C325 158 225 93 244 38C257 1 301 21 287 59C267 112 124 28 13 98"/>
      <path pathLength="1" d="M19 80Q15 91 11 100L32 103"/>
    </svg>
    <div class="drawing" aria-hidden="true">
      <svg class="sketch" viewBox="0 0 200 90" fill="none">
        <path pathLength="1" d="M3 80C20 57 85 35 100 55C115 78 45 83 66 55C79 40 109 38 127 39Q169 41 197 7"/>
      </svg>
      <i class="gold-dot"></i>
      <img class="pencil" src="assets/pencil.webp" alt="" width="1672" height="941" fetchpriority="high">
    </div>
  </div>
</section>`;
const feature = p => `<a class="feature reveal" href="${profileURL(p)}">
  <div class="image"><img src="assets/${p.art}.webp" alt="${p.alt}" width="768" height="512"></div>
  <div class="meta">${venue(p)}</div><h3>${esc(p.headline)} ${icon('right')}</h3>
</a>`;
const areaRows = themes.map(([area,desc,color])=>`<details class="topic reveal" name="areas">
  <summary><i style="--dot:${color}"></i>${titleArea(area)} <span class="circle">${icon('plus')}</span></summary>
  <div class="topic-body"><p>${desc}</p>${pill(query('area',area),'View publications')}</div>
</details>`).join('');
page('','','Forma Research','Research on creative AI, visual computing, and how people make decisions with AI.',`
${hero}
<section class="wrap featured" id="featured">
  <div class="section-heading"><h2>Featured research</h2>${pill('publications/','All publications')}</div>
  <div class="card-grid">${papers.filter(p=>p.art).slice(0,3).map(feature).join('')}</div>
</section>
<section class="wrap split block" id="areas">
  <h2 class="reveal">Research areas</h2><div>${areaRows}</div>
</section>
<section class="wrap spotlight block reveal">
  <a class="image" href="publications/textfx/" aria-label="Read about TextFX"><img src="assets/type.webp" alt="A chrome letterform with iridescent reflections." width="768" height="512" loading="lazy"></a>
  <div><p class="meta">SIGGRAPH Asia Posters 2025</p><h2>How can we edit text inside an image?</h2><p>TextFX recovers the settings behind the original lettering so a designer can change the words and keep the style.</p>${pill('publications/textfx/','Explore TextFX',true)}</div>
</section>`);


const authors = p => p.authors.map(name => esc(name)).join(', ');
const row = p => `<article class="paper" data-area="${p.area}" data-year="${p.year}" data-venue="${esc(p.venue)}" data-slug="${p.slug}">
  <div class="meta">${venue(p)}</div>
  <h3><a href="${profileURL(p)}">${esc(p.title)} ${icon('right')}</a></h3>
  <div class="byline">${authors(p)}</div>
  <p>${esc(p.summary)}</p>
  <a class="external" href="${esc(p.url)}">${p.venue==='NeurIPS Creative AI'?'OpenReview':p.venue==='arXiv preprint'?'arXiv':'Publisher'} ${icon('out')}</a>
</article>`;
const select = (id,label,values) => `<label class="filter"><select name="${id}" aria-label="${label}"><option value="">${label}</option>${values.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select>${icon('chevron')}</label>`;
page('publications/','Publications','Publications','Search all publications by author, title, research area, venue, or year.',`
<div class="wrap interior">
  <h1>Publications</h1>
  <form id="filters" role="search" aria-label="Search the archive">
    <label class="field">${icon('search')}<input type="search" placeholder="Search titles, authors, or topics" aria-label="Search publications" name="q" autocomplete="off"></label>
    ${select('area','All research areas',themes.map(([area])=>area))}
    ${select('year','All years',years)}
    ${select('venue','All venues',unique(papers.map(p=>p.venue)).sort())}
  </form>
  <div class="results-bar"><h2 id="count" aria-live="polite">${papers.length} publications</h2><button class="text-link" id="clear" hidden>Clear filters ${icon('close')}</button></div>
  <div id="results">${papers.map(row).join('')}</div>
  <div id="no-results" hidden><h3>No matching publications</h3><p>Try a different keyword or remove a filter.</p></div>
</div>`);
const conferenceNames = {
  'SIGGRAPH Asia Posters':'SIGGRAPH Asia', 'NeurIPS Creative AI':'NeurIPS Creative AI', 'GECCO Companion':'GECCO',
  'EvoMUSART':'EvoMUSART', 'SIGGRAPH Posters':'SIGGRAPH', 'IEEE EDUCON':'IEEE EDUCON', 'ACM COMPUTE':'ACM India COMPUTE'
};
const shortLink = p => `<a class="short-link" href="${profileURL(p)}"><span>${esc(p.title)}</span>${icon('right')}</a>`;
page('conferences/','Conferences','Conferences','Explore conference papers and posters by year and venue.',`
<div class="wrap interior">
  <h1>Conferences</h1>
  <p class="intro">Papers and posters by year and venue.</p>
  <nav aria-label="Jump to year" class="years">${years.map(y=>`<a href="conferences/#year-${y}" class="pill">${y}</a>`).join('')}</nav>
  ${years.map(y=>{
    const inYear = papers.filter(p=>p.year===y && conferenceNames[p.venue]);
    return `<section class="split year-group" id="year-${y}"><h2>${y}</h2><div>
      ${unique(inYear.map(p=>p.venue)).map(v=>`<div class="venue-group reveal"><h3>${conferenceNames[v]}</h3>${inYear.filter(p=>p.venue===v).map(shortLink).join('')}</div>`).join('')}
    </div></section>`;
  }).join('')}
</div>`);

const leadName = 'Veeramanohar Avudaiappan';
const collaborators = unique(papers.flatMap(p=>p.authors)).filter(n=>![leadName,'A. Veeramanohar'].includes(n)).sort();
page('about/','About','About Forma Research','An independent collection of research on human creativity and artificial intelligence.',`
<div class="wrap interior about">
  <h1>About Forma Research</h1>
  <div class="split mission">
    <div class="image"><img src="assets/agency.webp" alt="A hand reaches for a floating crystal." width="768" height="512"></div>
    <div><h2>How can AI give people more control over what they create?</h2>
    <p>A poster can look finished and still be hard to edit. The type might be part of a flat image. Moving one element might break the layout. And the choices made by a model can be hard to explain.</p>
    <p>We study these problems by building editing tools, testing how models make design decisions, and asking people what they notice and remember.</p>
    ${pill('./#areas','Explore research areas',true)}</div>
  </div>
  <section class="split credits block"><h2>People behind the work</h2><div>
    <p>Forma Research brings together publications by Veeramanohar Avudaiappan and collaborators. Each paper credits its authors and links to the original work.</p>
    ${pill(scholar,'Google Scholar',false,'out')}
    <h3>Co-authors</h3><div class="people">${collaborators.map(name=>`<a href="${query('q',name)}">${esc(name)} ${icon('right')}</a>`).join('')}</div>
  </div></section>
</div>`);
function citation(p) {
  const kind = {'Journal article':'article', 'Book chapter':'incollection','Poster':p.venue==='NeurIPS Creative AI'?'misc':'inproceedings', 'Preprint':'misc'}[type(p)] || 'inproceedings';
  const field = kind==='article'?'journal':kind==='misc'?'howpublished':'booktitle';
  const entries = { title:`{${p.title}}`, author:p.authors.map(n=>`{${n}}`).join(' and '),[field]:p.venue, year:p.year,doi:p.doi,url:p.url };
  return `@${kind}{${p.slug}-${p.year},\n` + Object.entries(entries).filter(([,v])=>v).map(([k,v])=>`  ${k} = {${String(v).replaceAll('&','\\&')}}`).join(',\n')+'\n}';
}
for (const p of papers) {
  const related = byArea(p.area).filter(other=>other!==p).slice(0,3);
  const meta = Object.entries({citation_title:p.title,citation_author:p.authors,citation_publication_date:p.year,citation_doi:p.doi}).flatMap(([k,v])=>[v].flat().filter(Boolean).map(value=>`<meta name="${k}" content="${esc(value)}">`)).join('\n');
  page(profileURL(p),'Publications',p.title,p.summary,`
  <div class="wrap article">
    <a class="crumb" href="publications/">${icon('back')} All publications</a>
    <article>
      <div class="meta">${venue(p)} <span>·</span> ${type(p)}</div>
      <h1>${esc(p.title)}</h1>
      <div class="authors">${p.authors.map(n=>`<a href="${query('q',n)}">${esc(n)}</a>`).join(', ')}</div>
      <div class="actions">${pill(esc(p.url),type(p)==='Preprint'?'Read preprint':type(p)==='Poster'?'View poster record':'View publication',true,'out')}
      <button class="pill" type="button" id="cite" aria-expanded="false" aria-controls="bibtex">Cite ${icon('chevron')}</button></div>
      <div id="bibtex" hidden><div class="bib-head"><h3>BibTeX</h3><button type="button" data-copy class="pill" aria-live="polite">Copy ${icon('copy')}</button></div><pre>${esc(citation(p))}</pre></div>
      <div class="summary split">
        <h2>Overview</h2><div><p>${esc(p.summary)}</p>
        <div class="area-tag">${areaLink(themes.find(([area])=>area===p.area))}</div>
        ${p.art?`<div class="image"><img src="assets/${p.art}.webp" alt="${p.alt}" width="768" height="512"></div>`:''}</div>
      </div>
    </article>
    <section class="split related"><h2>Related research</h2><div>${related.map(shortLink).join('')}</div></section>
  </div>`,meta);
}
console.log(`Built ${papers.length} publications and 4 main pages.`);
