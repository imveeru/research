import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(dirname(fileURLToPath(import.meta.url)));
const version = name => createHash('sha256').update(readFileSync(name)).digest('hex').slice(0,10);
const resources = ['styles.css', 'glass.css', 'site.js'];
const staticFiles = Object.fromEntries(resources.map(name=>[name, name+'?v='+version(name)]));
const imageUrl = key => {
  const file = 'assets/'+key+'.webp';
  return staticFiles[file] ??= file+'?v='+version(file);
};
const papers = JSON.parse(readFileSync('publications.json','utf8'));
const brand = "Veera's Research";
const essays = JSON.parse(readFileSync('blog.json','utf8'));
const scholar = 'https://scholar.google.com/citations?user=_0sNZaMAAAAJ&amp;hl=en';
const themes = [
  ['Creative AI', 'We compare a design brief with the result an AI model produces. Which choices about layout and style came from the person, and which did the model supply?', '#4285F4'],
  ['Visual Computing', 'We recover the layers, lettering, and effects in a flat image so that people can change one detail and keep the rest of their design intact.', '#EA4335'],
  ['Human-Computer Interaction', 'We ask people what they remember after seeing a poster and which decisions felt like their own when they made one with AI.', '#34A853'],
  ['Applied AI', 'We test how well chatbots answer technical questions and use network analysis to study how ideas spread online.', '#FBBC05']
];
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const unique = values => [...new Set(values)];
const years = unique(papers.map(p => p.year)).sort((a,b) => b-a);
const titleArea = area => area === 'Human-Computer Interaction' ? 'Human-computer interaction' : area;
const byArea = area => papers.filter(p => p.area === area);
const query = (key, value) => `publications/?${key}=${encodeURIComponent(value)}`;
const profileURL = p => `publications/${p.slug}/`;
const marks = {
  'SIGGRAPH Asia Posters':['siggraph.webp','ACM SIGGRAPH'],
  'SIGGRAPH Posters':['siggraph.webp','ACM SIGGRAPH'],
  'NeurIPS Creative AI':['neurips.svg','NeurIPS'],
  'GECCO Companion':['gecco.webp','GECCO'],
  'IEEE EDUCON':['educon.svg','IEEE EDUCON'],
  'EvoMUSART':['evostar.webp','EvoStar'],
  'ACM COMPUTE':['acm-india.webp','ACM India'],
  'Advances in Communication and Applications':['nmit.webp','Nitte Meenakshi Institute of Technology']
};
function mark(venueName) {
  const mark = marks[venueName];
  if(!mark) return '';
  const [file,label] = mark;
  return `<img class="mark ${file.split('.')[0]}" src="assets/marks/${file}" width="28" height="28" alt="" aria-hidden="true" title="${esc(label)}">`;
}
const venue = p => `${mark(p.venue)}<span>${esc(p.venue)} ${p.year}</span>`;
const type = p => p.venue === 'arXiv preprint' ? 'Preprint' : p.venue === 'IEEE Potentials' ? 'Journal article' : p.venue.includes('Posters') || p.venue === 'NeurIPS Creative AI' ? 'Poster' : 'Conference paper';
if (unique(papers.map(p=>p.slug)).length!==papers.length) throw Error('Duplicate slug');
for (const p of papers) {
  if (!/^[a-z0-9-]+$/.test(p.slug) || !themes.some(([name])=>name===p.area) || !p.authors.length || !p.url.startsWith('https://')) throw Error('Check metadata for '+p.title);
}

const glyphs = {
  areas:'M7 3 2 11h10L7 3ZM3 15h7v6H3zM21 17.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7.5 3v4M16.5 3v4M3 10h18m-13 5h3m3 0h2',
  venue:'M3 8 12 3l9 5v1H3ZM6 12v6m6-6v6m6-6v6M3 21h18',
  reset:'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',
  right:'M4 12h16m-7-7 7 7-7 7', up:'M12 20V4m-7 7 7-7 7 7', out:'M5.5 18.5l13-13M7 5.5h11.5V17',
  chevron:'m6.5 9 5.5 5.5L17.5 9', close:'M5 5l14 14M19 5 5 19', menu:'M3 6h18M3 12h18M3 18h18',
  search:'M16.5 16.5 21 21M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Z',
  plus:'M4 12h16M12 4v16', copy:'M9 8h11v13H9zM5 16H4V3h11v1',
  check:'m4 13 5 5L20 6', back:'M20 12H4m7 7-7-7 7-7'
};
const icon = name => `<svg aria-hidden="true" class="icon ${name}" viewBox="0 0 24 24"><path d="${glyphs[name]}"/></svg>`;
const logo = `<a class="wordmark" href="./" aria-label="${brand} home"><img src="assets/forma.svg" width="32" height="32" alt="">${brand}</a>`;
const pill = (href, text, dark=false, symbol='right') => `<a href="${href}" class="pill ${dark?'dark':''}">${text} ${icon(symbol)}</a>`;
const areaLink = ([area,,color]) => `<a href="${query('area',area)}"><i style="--dot:${color}"></i>${titleArea(area)} ${icon('right')}</a>`;
const navItems = [['Publications','publications/'],['Conferences','conferences/'],['Blog','blog/'],['About','about/']];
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
  <dialog id="site-search" aria-label="Search research and blog">
    <form class="wrap" action="publications/">
      <div class="search-row">${icon('search')}<input name="q" type="search" placeholder="Search research and blog" autocomplete="off" aria-label="Search research and blog" autofocus>
      <button type="button" class="clear-query" aria-label="Clear search" hidden>Clear</button>
      <button class="circle" aria-label="Close search" type="button" data-dismiss>${icon('close')}</button></div>
      <div id="suggestions"><h3>Research areas</h3><div class="drop-links">${themes.map(areaLink).join('')}</div></div>
      <div id="matches" hidden><h3 aria-live="polite"></h3><div></div><button class="pill" type="submit">View matching publications ${icon('right')}</button></div>
    </form>
  </dialog>`;
}
function footer() {
  return `<footer>
    <div class="wrap">
      <div class="footer-top">${logo}<a class="to-top" href="#top">Back to top <span class="circle">${icon('up')}</span></a></div>
      <nav aria-label="Footer"><a href="./#areas">Research areas</a>${navLinks()}<a href="${scholar}">Google Scholar ${icon('out')}</a></nav>
    </div>
  </footer>`;
}
function page(path, current, title, description, content, meta='') {
  const base = '../'.repeat(path.split('/').filter(Boolean).length) || './';
  // The base tag makes all static assets portable under a GitHub project path.
  const self = path || './';
  const url = new URL(path, 'https://veeramanohar.in/research/').href;
  const blogPost = essays.find(entry=>path==='blog/'+entry.slug+'/');
  const paper = papers.find(entry=>path===profileURL(entry));
  const preview = blogPost?.image || paper?.art || 'yaazhi';
  const previewAlt = blogPost?.alt || (paper?.art && paper.alt) || 'Glass Yaazhi from '+brand+'.';

  const html = `<!doctype html>
<html lang="en" id="top">
<head>
<meta charset="utf-8">
<base href="${base}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}${title.endsWith(brand)?'':' | '+brand}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#f2f7fe">
<meta property="og:title" content="${esc(title)}">
<link rel="canonical" href="${url}">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="${esc(brand)}">
<meta property="og:type" content="${blogPost || paper ? 'article' : 'website'}">
<meta property="og:image" content="https://veeramanohar.in/research/${imageUrl(preview)}">
<meta property="og:image:alt" content="${esc(previewAlt)}">
<meta name="twitter:card" content="${preview==='yaazhi'?'summary':'summary_large_image'}">
<meta property="og:description" content="${esc(description)}">
${meta}
<link rel="icon" type="image/svg+xml" href="assets/forma.svg">
${!path?'<link rel="preload" as="image" href="assets/yaazhi.webp" fetchpriority="high">':''}
<link rel="preload" as="font" type="font/woff2" crossorigin href="assets/google-sans-flex.woff2">
<script>
  const reduced = new URLSearchParams(location.search).get('motion') === 'reduced';
  document.documentElement.classList.add(reduced ? 'reduced-motion' : 'full-motion');
</script>
<link rel="stylesheet" href="${staticFiles['styles.css']}">
<link rel="stylesheet" href="${staticFiles['glass.css']}">
<script src="${staticFiles['site.js']}" defer></script>
</head>
<body class="${path?'inside':'home'}">
${path?'':`<script>
try {
  if (!location.hash && !document.documentElement.classList.contains('reduced-motion')) {
    document.documentElement.classList.add('loading');
    setTimeout(()=>document.documentElement.classList.remove('loading'),1900);
  }
} catch {}
</script>
<div class="preloader" aria-hidden="true"><div class="loading-gem"><img src="assets/forma.svg" alt="" width="52" height="52"></div></div>`}
${header(current).replace('href="#main"',`href="${self}#main"`)}
<main id="main">${content}</main>
${footer().replace('href="#top"',`href="${self}#top"`)}
</body>
</html>`;
  if(path) mkdirSync(path,{recursive:true});
  writeFileSync(path+'index.html',html+'\n');
}
const glyphsFor = (str,offset=0) => [...str].map((letter,i)=>letter===' '?' ':`<span class="letter" style="--n:${i+offset}">${letter}</span>`).join('');
const hero = `<section class="hero" aria-label="Our mission">
  <div class="hero-stage wrap">
    <div class="hero-copy">
      <h1 aria-label="Imagine it. Make it yours."><span class="title-row line-one" aria-hidden="true">${glyphsFor('Imagine it.')}</span> <span class="title-row line-two" aria-hidden="true">${glyphsFor('Make it ',11)}<span class="yours">${glyphsFor('yours.',19)}</span></span></h1>
      <p>We study how AI can help people bring ideas to life and own what they create.</p>
    </div>
    <div class="hero-art">
      <div class="sculpture">
        <img class="cloud cloud-far" src="assets/cloud.svg" width="180" height="100" alt="">
        <img class="cloud cloud-step" src="assets/cloud.svg" width="180" height="100" alt="">
        <div class="artwork"><img src="assets/yaazhi.webp" alt="A glass Yaazhi bats a small cloud with its front paws." fetchpriority="high" width="1080" height="1080"></div>
        <img class="cloud cloud-paw" src="assets/cloud.svg" width="180" height="100" alt="">
        <img class="cloud cloud-near" src="assets/cloud.svg" width="180" height="100" alt="">
        <i class="blue-dot" aria-hidden="true"></i>
      </div>
    </div>
    <svg class="flight-path" aria-hidden="true" viewBox="0 0 425 185" fill="none">
      <path pathLength="1" d="M430 155C325 158 225 93 244 38C257 1 301 21 287 59C267 112 124 28 13 98"/>
      <path pathLength="1" d="M19 80Q15 91 11 100L32 103"/>
    </svg>
    <div class="drawing" aria-hidden="true">
      <svg class="sketch" viewBox="0 0 400 100" preserveAspectRatio="none" fill="none">
        <path pathLength="1" d="M0 65C78 18 147 106 249 76C310 58 319 23 292 29C261 36 263 82 322 55Q372 34 400 0"/>
      </svg>
      <i class="gold-dot"></i>
      <img class="pencil" src="${imageUrl('pencil')}" alt="" width="1672" height="941" fetchpriority="high">
    </div>
  </div>
</section>`;
const dateOf = item => `<time datetime="${item.date}">${new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(item.date))}</time>`;
const cover = item => `<div class="image"><img src="${imageUrl(item.image)}" alt="${esc(item.alt)}" width="768" height="512" loading="lazy"></div>`;
const story = item => `<a href="blog/${item.slug}/" class="story reveal">${cover(item)}
  <div class="story-text"><div class="meta">${dateOf(item)}</div><h3>${esc(item.title)} ${icon('right')}</h3><p>${esc(item.summary)}</p></div>
</a>`;
const feature = p => `<a class="feature reveal" href="${profileURL(p)}">
  <div class="image"><img src="${imageUrl(p.art)}" alt="${p.alt}" width="768" height="512"></div>
  <div class="meta">${venue(p)}</div><h3>${esc(p.headline)} ${icon('right')}</h3>
</a>`;
const areaRows = themes.map(([area,desc,color])=>`<details class="topic reveal" name="areas">
  <summary><i style="--dot:${color}"></i>${titleArea(area)} <span class="circle">${icon('plus')}</span></summary>
  <div class="topic-body"><p>${desc}</p>${pill(query('area',area),'View publications')}</div>
</details>`).join('');
page('','',brand,'Research on AI tools that help people bring their ideas to life and keep control of what they create.', `
${hero}
<section class="wrap featured" id="featured">
  <div class="section-heading reveal"><h2>Featured research</h2></div>
  <div class="card-grid">${papers.filter(p=>p.art).slice(0,3).map(feature).join('')}</div>
</section>
<section class="wrap split block" id="areas">
  <h2 class="reveal">Research areas</h2><div>${areaRows}</div>
</section>
<section class="wrap block latest">
  <div class="section-heading reveal"><h2>From the blog</h2>${pill('blog/','All articles')}</div>
  <div class="essay-grid">${essays.slice(0,2).map(story).join('')}</div>
</section>`);


const authors = p => p.authors.map(name => esc(name)).join(', ');
const row = p => `<article class="paper" data-area="${p.area}" data-year="${p.year}" data-venue="${esc(p.venue)}" data-slug="${p.slug}" data-doi="${esc(p.doi || '')}">
  <div class="meta">${venue(p)}</div>
  <h3><a href="${profileURL(p)}">${esc(p.title)} ${icon('right')}</a></h3>
  <div class="byline">${authors(p)}</div>
  <p>${esc(p.summary)}</p>
  <a class="external" href="${esc(p.url)}">${p.venue==='NeurIPS Creative AI'?'OpenReview':p.venue==='arXiv preprint'?'arXiv':'Publisher'} ${icon('out')}</a>
</article>`;
// The select remains the form value and fallback. Only expose one control at a time.
function select(id, label, symbol, all, values) {
  const choices=['',...values];
  const caption=v=>v ? esc(titleArea(String(v))) : all;
  const lead=v=>{
    if(!v) return icon(symbol);
    if(id==='area') return `<i style="--dot:${themes.find(([name])=>name===v)[2]}"></i>`;
    if(id==='venue' && marks[v]) return `<img src="assets/marks/${marks[v][0]}" alt="" width="24" height="20">`;
    return id==='year' ? '' : icon(symbol);
  };
  return `<div class="filter" data-kind="${id}">
    <select name="${id}" aria-label="${label}">${choices.map(v=>`<option value="${esc(v)}">${caption(v)}</option>`).join('')}</select>
    ${icon('chevron')}
    <button class="filter-trigger" type="button" role="combobox" aria-label="${label}" aria-haspopup="listbox" aria-expanded="false" aria-controls="options-${id}" hidden>
      ${icon(symbol)}<span class="choice-text">${all}</span>${icon('chevron')}
    </button>
    <div class="filter-list" data-kind="${id}" role="listbox" id="options-${id}" aria-label="${label}" hidden>
      ${choices.map((v,i)=>`<div role="option" id="opt-${id}-${i}" aria-selected="${!i}">
        <span class="choice-mark" aria-hidden="true">${lead(v)}</span><span>${caption(v)}</span>
        <span class="choice-count" aria-hidden="true"></span>${icon('check')}
      </div>`).join('')}
    </div>
  </div>`;
}
page('publications/','Publications','Publications','Search all publications by author, title, research area, venue, or year.',`
<div class="wrap interior">
  <h1>Publications</h1>
  <form id="filters" role="search" aria-label="Search the archive">
    <div class="field">${icon('search')}<input type="search" placeholder="Search titles, authors, or topics" aria-label="Search publications" name="q" autocomplete="off"><button type="button" class="clear-query" aria-label="Clear publication search" hidden>${icon('close')}</button></div>
    ${select('area','Research area','areas','All research areas',themes.map(([area])=>area))}
    ${select('year','Year','calendar','All years',years)}
    ${select('venue','Venue','venue','All venues',unique(papers.map(p=>p.venue)).sort())}
  </form>
  <div class="results-bar"><h2 id="count" aria-live="polite">${papers.length} publications</h2><button class="text-link" id="clear" hidden>${icon('reset')}Clear filters</button></div>
  <div id="results">${papers.map(row).join('')}</div>
  <div id="no-results" hidden><h3>No matching publications</h3><p>Try a different keyword or remove a filter.</p></div>
</div>`);
const conferenceNames = {
  'SIGGRAPH Asia Posters':'SIGGRAPH Asia', 'NeurIPS Creative AI':'NeurIPS Creative AI', 'GECCO Companion':'GECCO',
  'Advances in Communication and Applications':'ERCICA', 'EvoMUSART':'EvoMUSART', 'SIGGRAPH Posters':'SIGGRAPH', 'IEEE EDUCON':'IEEE EDUCON', 'ACM COMPUTE':'ACM India COMPUTE'
};
const shortLink = p => `<a class="short-link" href="${profileURL(p)}"><span>${esc(p.title)}</span>${icon('right')}</a>`;
page('conferences/','Conferences','Conferences','Explore conference papers and posters by year and venue.',`
<div class="wrap interior">
  <h1>Conferences</h1>
  <p class="intro">Papers and posters by year and venue.</p>
  <nav aria-label="Jump to year" class="years">${years.map(y=>`<a href="conferences/#year-${y}" class="pill">${y}</a>`).join('')}</nav>
  ${years.map(y=>{
    const inYear = papers.filter(p=>(p.conferenceYear ?? p.year)===y && conferenceNames[p.venue]);
    return `<section class="split year-group" id="year-${y}"><h2>${y}</h2><div>
      ${unique(inYear.map(p=>p.venue)).map(v=>`<div class="venue-group reveal"><h3>${mark(v)}${conferenceNames[v]}</h3>${inYear.filter(p=>p.venue===v).map(shortLink).join('')}</div>`).join('')}
    </div></section>`;
  }).join('')}
</div>`);

page('blog/','Blog','Blog','Essays by Veeramanohar Avudaiappan on AI, taste, creative decisions, and the work of finishing a design.',`
<div class="wrap interior blog">
  <h1>Blog</h1>
  <p class="intro">Essays on taste, authorship, and what it takes to finish an idea.</p>
  <div class="essay-grid">${essays.map(story).join('')}</div>
  ${pill('https://x.com/imveeru14/articles','Read the originals on X',false,'out')}
</div>`);
for(const item of essays) {
  const related = papers.find(p=>p.slug===item.paper);
  if(!related || !/^[a-z0-9-]+$/.test(item.slug)) throw Error('Check essay '+item.title);
  page('blog/'+item.slug+'/','Blog',item.title,item.summary,`
  <article class="wrap article blog-post">
    <a href="blog/" class="crumb">${icon('back')} All articles</a>
    <div class="blog-lead">
      <div><div class="meta">${dateOf(item)} <span>·</span> Adapted from X</div>
        <h1>${esc(item.title)}</h1><p>By Veeramanohar Avudaiappan</p>
      </div>
      ${cover(item)}
    </div>
    <div class="prose">
      ${item.sections.map(([heading,...paras])=>`${heading?`<h2>${esc(heading)}</h2>`:''}${paras.map(text=>`<p>${esc(text)}</p>`).join('')}`).join('')}
      ${pill(item.url,'Read the full article on X',false,'out')}
    </div>
    <section class="split related"><h2>Related research</h2><div>${shortLink(related)}</div></section>
  </article>`);
}
const leadName = 'Veeramanohar Avudaiappan';
const collaborators = unique(papers.flatMap(p=>p.authors)).filter(n=>![leadName,'A. Veeramanohar'].includes(n)).sort();
page('about/','About',`About ${brand}`,'How can we make creative tools that give people more control over what they make?',`
<div class="wrap interior about">
  <h1>About ${brand}</h1>
  <div class="split mission">
    <div class="image"><img src="${imageUrl('agency')}" alt="A glass lotus meets a fingertip." width="768" height="512"></div>
    <div><h2>The person with the idea should get to shape the result.</h2>
    <p>People often know what feels right before they can explain why. An image, a sketch, or a small change can say more about an idea than a long prompt.</p>
    <p>We study how AI can make it easier to express an idea, compare possibilities, and change one detail without losing the rest. The goal is for people to own the finished work and recognise their decisions in it.</p>
    ${pill('./#areas','Explore research areas',true)}</div>
  </div>
  <section class="split credits block"><h2>People behind the work</h2><div>
    <p>${brand} brings together the work of Veeramanohar Avudaiappan and collaborators across creative AI, human-computer interaction, and visual computing.</p>
    ${pill(scholar,'Google Scholar',false,'out')}
    <h3>Co-authors</h3><div class="people">${collaborators.map(name=>`<a href="${query('q',name)}">${esc(name)} ${icon('right')}</a>`).join('')}</div>
  </div></section>
</div>`);
function citation(p) {
  const kind = {'Journal article':'article', 'Poster':p.venue==='NeurIPS Creative AI'?'misc':'inproceedings', 'Preprint':'misc'}[type(p)] || 'inproceedings';
  const field = kind==='article'?'journal':kind==='misc'?'howpublished':'booktitle';
  const entries = { title:`{${p.title}}`, author:p.authors.map(n=>`{${n}}`).join(' and '),[field]:p.venue, year:p.year,doi:p.doi,url:p.url };
  return `@${kind}{${p.slug}-${p.year},\n` + Object.entries(entries).filter(([,v])=>v).map(([k,v])=>`  ${k} = {${String(v).replaceAll('&','\\&')}}`).join(',\n')+'\n}';
}
for (const p of papers) {
  const related = byArea(p.area).filter(other=>other!==p).slice(0,3);
  const meta = Object.entries({citation_title:p.title,citation_author:p.authors,citation_publication_date:p.year,citation_doi:p.doi}).flatMap(([k,v])=>[v].flat().filter(Boolean).map(value=>`<meta name="${k}" content="${esc(value)}">`)).join('\n');
  page(profileURL(p),'Publications',p.title,p.summary,`
  <div class="wrap article">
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
        ${p.art?`<div class="image"><img src="${imageUrl(p.art)}" alt="${p.alt}" width="768" height="512"></div>`:''}</div>
      </div>
    </article>
    <section class="split related"><h2>Related research</h2><div>${related.map(shortLink).join('')}</div></section>
  </div>`,meta);
}
console.log(`Built ${papers.length} publications, ${essays.length} essays, and 5 main pages.`);
