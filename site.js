'use strict';
(() => {
  const $ = (selector, root=document) => root.querySelector(selector);
  const $$ = (selector, root=document) => Array.from(root.querySelectorAll(selector));
  const reducedMotion=document.documentElement.classList.contains('reduced-motion');
  const compact = matchMedia('(max-width: 960px)');
  const header = $('.header');
  const shade = $('.backdrop');
  const dialog = $('#site-search');
  const searchField = $('input',dialog);
  const searchOpen = $('.search-toggle');
  let dismissFilter;
  const menus = [$('.area-toggle'),$('.menu-toggle')];
  const openMenu = () => menus.find(button=>button.getAttribute('aria-expanded')==='true');

  function showMenu(selected) {
    if(selected) dismissFilter?.();
    for (const button of menus) {
      const open = button === selected;
      button.setAttribute('aria-expanded',String(open));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
      if(button.matches('.menu-toggle')) button.setAttribute('aria-label',open?'Close navigation':'Open navigation');
    }
    shade.hidden = !selected;
    header.classList.toggle('open',Boolean(selected));
  }
  for (const menu of menus) menu.addEventListener('click',()=>showMenu(menu===openMenu()?null:menu));
  shade.addEventListener('click',()=>showMenu(null));
  header.addEventListener('click',event=>{if(event.target.closest('a')) showMenu(null)});
  document.addEventListener('focusin',event=>{if(openMenu() && !header.contains(event.target)) showMenu(null)});
  compact.addEventListener('change',()=>showMenu(null));
  document.addEventListener('keydown',event=>{
    const menu=openMenu();
    if(event.key==='Escape' && menu) { showMenu(null); menu.focus() }
    if(event.key==='/' && !event.metaKey && !event.ctrlKey && !event.altKey && !event.target.matches('input,textarea,select') && !dialog.open) {
      event.preventDefault();
      searchOpen.click();
    }
    if(menu && event.key==='Tab' && !event.shiftKey && event.target===menu) {
      event.preventDefault();
      $('#'+menu.getAttribute('aria-controls')+' a').focus();
    }
  });
  const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const matches = (text, input) => normalize(input).split(' ').every(word=>text.includes(word));

  // The archive itself is static. Fetch the two indexes on the first search.
  let archive, error=false;
  const suggestions = $('#suggestions');
  const searchResults = $('#matches');
  const searchTitle = $('h3',searchResults);
  const resultLinks = $('div',searchResults);
  const allPapers = $('button',searchResults);
  function updateSearch() {
    const q=searchField.value.trim();
    suggestions.hidden = Boolean(q);
    searchResults.hidden = !q;
    resultLinks.replaceChildren();
    allPapers.hidden=true;
    if(!q) return;
    if(!archive) {
      searchTitle.textContent=error?'Press Enter to search the publication archive.':'Searching…';
      allPapers.hidden=!error;
      return;
    }
    const items = archive.filter(item=>matches(item.index,q));
    const papers=items.filter(item=>item.kind==='Publication');
    const essays=items.filter(item=>item.kind==='Blog');
    searchTitle.textContent=items.length ? `${items.length} ${items.length===1?'result':'results'}` : 'No matches. Try another title, topic or author.';
    for(const p of [...papers.slice(0,5), ...essays]) {
      const link = document.createElement('a');
      const tag = document.createElement('span');
      tag.className='result-kind';
      tag.textContent=p.kind;
      link.href=(p.kind==='Blog'?'blog/':'publications/')+p.slug+'/';
      link.className='short-link';
      link.append(tag,document.createTextNode(p.title),$('.drop-links .icon').cloneNode(true));
      resultLinks.append(link);
    }
    allPapers.hidden=!papers.length;
  }
  $('form',dialog).addEventListener('submit',event=>{
    if(archive && searchField.value.trim() && allPapers.hidden) {
      event.preventDefault();
      resultLinks.firstElementChild?.click();
    }
  });
  async function index(url) {
    const response=await fetch(url);
    if(!response.ok) throw Error('Missing search index');
    return response.json();
  }
  searchOpen.addEventListener('click',async()=>{
    showMenu(null);
    dismissFilter?.();
    dialog.showModal();
    searchField.focus();
    updateSearch();
    if(!archive) {
      try {
        const [papers,essays]=await Promise.all([index('publications.json'),index('blog.json')]);
        archive=[
          ...papers.map(p=>({kind:'Publication',slug:p.slug,title:p.title,index:normalize([p.title,p.area,p.venue,p.year,...p.authors,p.summary,p.doi,p.url].join(' '))})),
          ...essays.map(p=>({kind:'Blog',slug:p.slug,title:p.title,index:normalize(['blog',p.date,p.title,p.summary,...p.sections.flat()].join(' '))}))
        ];
      } catch {error=true}
      updateSearch();
    }
  });
  searchField.addEventListener('input',updateSearch);
  $('[data-dismiss]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    const r=dialog.getBoundingClientRect();
    if(event.target.closest('a') || (event.target===dialog && (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom))) dialog.close();
  });
  dialog.addEventListener('close',()=>{searchField.value='';searchOpen.focus({preventScroll:true})});

  // Use the same clear action for both searches. Keep the active filters intact.
  for(const button of $$('.clear-query')) {
    const input=$('input',button.parentElement);
    button.hidden=false;
    button.addEventListener('click',()=>{
      input.value='';
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.focus({preventScroll:true});
    });
  }

  function enhanceFilter(select, totals) {
    const host=select.parentElement;
    const trigger=$('.filter-trigger',host);
    const label=$('.choice-text',trigger);
    const list=$('.filter-list',host);
    const options=$$('[role="option"]',list);
    const all=select.options[0].text;
    let index=0, prefix='', prefixTimer;
    // A separate layer keeps the list out of the frosted control's stacking context.
    document.body.append(list);
    function sync() {
      label.textContent=select.selectedOptions[0]?.text || all;
      options.forEach((opt,i)=>opt.setAttribute('aria-selected',String(i===select.selectedIndex)));
    }
    function highlight(next) {
      options[index].classList.remove('highlighted');
      index=Math.max(0,Math.min(next,options.length-1));
      const item=options[index];
      item.classList.add('highlighted');
      trigger.setAttribute('aria-activedescendant',item.id);
      const y=item.offsetTop;
      if(y<list.scrollTop) list.scrollTop=y-6;
      else if(y+item.offsetHeight>list.scrollTop+list.clientHeight)
        list.scrollTop=y+item.offsetHeight-list.clientHeight+6;
    }
    function place() {
      const rect=trigger.getBoundingClientRect();
      const viewport=window.visualViewport;
      const top=(viewport?.offsetTop || 0)+header.offsetHeight+8;
      const bottom=(viewport?.offsetTop || 0)+(viewport?.height || innerHeight)-12;
      if(rect.bottom<top || rect.top>bottom) {close();return}
      const width=Math.min(viewport?.width || innerWidth,document.documentElement.clientWidth);
      const start=viewport?.offsetLeft || 0;
      const spaceBelow=bottom-rect.bottom-9, spaceAbove=rect.top-top-9;
      const up=spaceBelow<Math.min(list.scrollHeight+2,310) && spaceAbove>spaceBelow;
      list.style.maxWidth=Math.max(0,width-24)+'px';
      list.style.maxHeight=Math.max(80,Math.min(up?spaceAbove:spaceBelow,396))+'px';
      const align=select.name==='venue'?rect.right-list.offsetWidth:rect.left;
      list.style.left=Math.max(start+12,Math.min(align,start+width-12-list.offsetWidth))+'px';
      list.style.top=(up?rect.top-list.offsetHeight-9:rect.bottom+9)+'px';
      list.classList.toggle('above',up);
    }
    function outside(e) {
      if(!host.contains(e.target) && !list.contains(e.target)) close();
    }
    function close() {
      if(list.hidden) return;
      list.hidden=true;
      dismissFilter=null;
      trigger.setAttribute('aria-expanded','false');
      trigger.removeAttribute('aria-activedescendant');
      prefix='';
      clearTimeout(prefixTimer);
      document.removeEventListener('pointerdown',outside,true);
      document.removeEventListener('focusin',outside);
      window.removeEventListener('resize',place);
      window.removeEventListener('scroll',place);
      window.visualViewport?.removeEventListener('resize',place);
      window.visualViewport?.removeEventListener('scroll',place);
    }
    function open() {
      if(!list.hidden) return;
      dismissFilter?.();
      dismissFilter=close;
      const counts=totals(select.name);
      options.forEach((el,i)=>{
        const n=counts.get(select.options[i].value) || 0;
        $('.choice-count',el).textContent=n;
        el.setAttribute('aria-description',n+(n===1?' publication':' publications'));
      });
      trigger.focus({preventScroll:true});
      trigger.setAttribute('aria-expanded','true');
      list.hidden=false;
      document.addEventListener('pointerdown',outside,true);
      document.addEventListener('focusin',outside);
      window.addEventListener('resize',place);
      window.addEventListener('scroll',place,{passive:true});
      window.visualViewport?.addEventListener('resize',place);
      window.visualViewport?.addEventListener('scroll',place);
      place();
      if(!list.hidden) highlight(select.selectedIndex);
    }
    function commit(next) {
      close();
      if(next===select.selectedIndex) return;
      select.selectedIndex=next;
      select.dispatchEvent(new Event('input',{bubbles:true}));
      select.dispatchEvent(new Event('change',{bubbles:true}));
    }
    trigger.addEventListener('click',()=>list.hidden?open():close());
    list.addEventListener('mousedown',e=>e.preventDefault());
    list.addEventListener('click',e=>{
      const opt=e.target.closest('[role="option"]');
      if(opt) {commit(options.indexOf(opt));trigger.focus({preventScroll:true})}
    });
    trigger.addEventListener('keydown',e=>{
      if(e.metaKey || e.ctrlKey || e.isComposing) return;
      const key=e.key;
      if(key==='Tab') {if(!list.hidden) commit(index);return}
      if(key==='Escape') {close();return}
      if(key===' ' || key==='Enter') {
        e.preventDefault();
        if(!e.repeat) list.hidden?open():commit(index);
        return;
      }
      if(['Home','End','ArrowUp','ArrowDown'].includes(key)) {
        e.preventDefault();
        if(key==='ArrowUp' && e.altKey) {close();return}
        const collapsed=list.hidden;
        open();
        if(key==='Home') highlight(0);
        else if(key==='End') highlight(options.length-1);
        else if(!collapsed) highlight(index+(key==='ArrowDown'?1:-1));
        return;
      }
      if(key.length!==1 || e.altKey || key==='/') return;
      e.preventDefault();
      open();
      const letter=key.toLowerCase();
      prefix=prefix===letter?letter:prefix+letter;
      clearTimeout(prefixTimer);
      prefixTimer=setTimeout(()=>{prefix=''},750);
      for(let i=0;i<options.length;i++) {
        const next=(index+i+(prefix.length===1?1:0))%options.length;
        if(select.options[next].text.toLowerCase().startsWith(prefix)) {highlight(next);break}
      }
    });
    select.hidden=true;
    trigger.hidden=false;
    return sync;
  }

  const filters = $('#filters');
  if(filters) {
    const controls=['q','area','year','venue'].map(key=>filters.elements.namedItem(key));
    const rows=$$('.paper').map(row=>({row, index:normalize([row.dataset.area,row.dataset.year,row.dataset.venue,row.dataset.doi,$('h3',row).textContent,$('.byline',row).textContent,$('p',row).textContent,$('.external',row).href].join(' '))}));
    const jumps=$$('.skip, .to-top');
    // Count the results of each possible choice against the other active filters.
    function totals(name) {
      const counts=new Map();
      const query=controls[0].value.trim();
      const others=controls.slice(1).filter(c=>c.name!==name && c.value);
      for(const {row,index} of rows) {
        if(!matches(index,query) || others.some(c=>c.value!==row.dataset[c.name])) continue;
        const key=row.dataset[name];
        counts.set(key,(counts.get(key)||0)+1);
        counts.set('',(counts.get('')||0)+1);
      }
      return counts;
    }
    const syncMenus=$$('#filters select').map(el=>enhanceFilter(el,totals));
    function filter(write=true) {
      const [q,area,year,venue]=controls.map(input=>input.value.trim());
      let count=0;
      for(const {row,index} of rows) {
        row.hidden=Boolean((area && area!==row.dataset.area) || (year && year!==row.dataset.year) || (venue && venue!==row.dataset.venue) || !matches(index,q));
        if(!row.hidden) count++;
      }
      for(const sync of syncMenus) sync();
      for(const c of controls.slice(1)) c.parentElement.classList.toggle('active',Boolean(c.value));
      $('#count').textContent=`${count} ${count===1?'publication':'publications'}`;
      $('#clear').hidden=!(q||area||year||venue);
      $('#no-results').hidden=count>0;
      if(write) {
        const url = new URL(location.href);
        for(const input of controls) {
          if(input.value.trim()) url.searchParams.set(input.name,input.value.trim());
          else url.searchParams.delete(input.name);
        }
        history.replaceState(null,'',url);
      }
      // The document base is the site root. Keep archive jumps on this filtered page.
      for(const link of jumps) {
        const dest=new URL(link.href);
        dest.search=location.search;
        link.href=dest.href;
      }
    }
    function restore() {
      const params=new URLSearchParams(location.search);
      for(const input of controls) {
        input.value=params.get(input.name)||'';
        if(input.tagName==='SELECT' && input.selectedIndex<0) input.selectedIndex=0;
      }
      filter(false);
    }
    restore();
    window.addEventListener('popstate',restore);
    window.addEventListener('pageshow',e=>{if(e.persisted) restore()});
    window.addEventListener('pagehide',()=>dismissFilter?.());
    filters.addEventListener('input',()=>filter());
    filters.addEventListener('submit',event=>{event.preventDefault();filter()});
    $('#clear').addEventListener('click',()=>{filters.reset();filter();controls[0].focus({preventScroll:true})});
  }

  const cite = $('#cite');
  if(cite) {
    const box = $('#bibtex');
    const copy = $('[data-copy]');
    const original = copy.innerHTML;
    let reset;
    cite.addEventListener('click',()=>{
      box.hidden=!box.hidden;
      cite.setAttribute('aria-expanded',String(!box.hidden));
      if(!box.hidden) box.scrollIntoView({block:'nearest'});
    });
    copy.addEventListener('click',async()=>{
      const content=$('pre',box);
      try {
        await navigator.clipboard.writeText(content.textContent);
        copy.textContent='Copied';
      } catch {
        const range=document.createRange();
        range.selectNodeContents(content);
        const selection=window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        copy.textContent='Text selected';
      }
      clearTimeout(reset);
      reset=setTimeout(()=>{copy.innerHTML=original},2400);
    });
  }

  const stage=$('.hero-stage');
  const root=document.documentElement;
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  // Glimm decorates the incoming document. Navigation never waits for a shader.
  // Keep the channels in phase so the sweep stays between steel and ice blue.
  const sweepPalette={
    a:[.43,.61,.85], b:[.25,.21,.15],
    c:[.8,.8,.8], d:[.6,.6,.6]
  };
  let glimm, stopSweep=()=>{};
  function loadSweep() {
    return glimm??=import('https://cdn.jsdelivr.net/npm/glimm@0.5.0/+esm').catch(()=>null);
  }
  async function sweep() {
    if (reducedMotion || document.hidden) return;
    stopSweep();
    let done=false, canvas, controller, effect, timeout;
    stopSweep=()=>{
      if(done) return;
      done=true;
      clearTimeout(timeout);
      canvas?.remove();
      effect?.cancel?.();
      controller?.destroy?.();
    };
    const finish=stopSweep;
    const api=await Promise.race([loadSweep(), delay(480)]);
    if(done || reducedMotion || document.hidden) return;
    canvas=document.createElement('canvas');
    canvas.className='page-sweep';
    canvas.setAttribute('aria-hidden','true');
    document.body.appendChild(canvas);
    timeout=setTimeout(finish,1650);
    try {
      if(!api) throw Error('Use CSS sweep');
      controller=api.createShader({canvas,palette:sweepPalette,direction:'ltr',bandTight:12});
      if(!controller) throw Error('WebGL unavailable');
      effect=api.playSweep(controller,{palette:sweepPalette,sweepMs:940,outroMs:170,
        peakAlpha:.63,brightness:.97, waveAmount:.075,easing:'easeInOutCubic',
        onComplete:finish});
      canvas.dataset.effect='glimm';
    } catch {
      canvas.classList.add('fallback');
      canvas.addEventListener('animationend',finish,{once:true});
    }
  }
  window.addEventListener('pagehide',()=>stopSweep());
  const from=document.referrer && new URL(document.referrer);
  const entry=performance.getEntriesByType('navigation')[0];
  const arrival=from && from.origin===location.origin && from.pathname!==location.pathname
    && !location.hash && !location.search && entry?.type==='navigate';
  if(!reducedMotion && !location.hash) {
    if(stage) loadSweep();
    else if(arrival && (document.querySelector('.interior') || document.querySelector('.blog-post'))) sweep();
  }
  if(stage && root.classList.contains('loading')) {
    const y=$('.artwork img');
    const finish=()=>root.classList.remove('loading');
    const assets=Promise.allSettled([document.fonts?.ready,y.decode?.(),delay(510)]);
    Promise.race([assets,delay(1150)]).then(finish);
    window.addEventListener('keydown',finish,{once:true});
    window.addEventListener('pointerdown',finish,{once:true});
    window.addEventListener('scroll',finish,{once:true,passive:true});
  }
  for (const surface of [dialog,...$$('.pill.dark, .filter-list')]) {
    surface.addEventListener('pointermove',e=>{
      if(reducedMotion || e.pointerType!=='mouse') return;
      const r=surface.getBoundingClientRect();
      surface.style.setProperty('--shine',100*(e.clientX-r.left)/r.width+'%');
    });
  }

  // Animate an entrance on scroll, including cards partly visible on first paint.
  // No initial hidden state. Anchors, keyboard navigation and print always work.
  const moving=new Map();
  if ('IntersectionObserver' in window && Element.prototype.animate) {
    const seen=new WeakSet();
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries) {
        const el=entry.target;
        const first=!seen.has(el);
        seen.add(el);
        // A rise can cross the observer boundary again. Let that entrance finish.
        if(!entry.isIntersecting || moving.has(el)) continue;
        if(first && entry.boundingClientRect.top < innerHeight*.80) continue;
        if(el.contains(document.activeElement) || el.matches(':target')) continue;
        const card=el.matches('.feature,.story');
        const row=el.matches('.topic,.paper,.venue-group,.people a');
        const delay=reducedMotion || innerWidth<=760 ? 0 :
          el.matches('.feature:nth-child(3)')?160:
          el.matches('.feature:nth-child(2),.story:nth-child(even),.people a:nth-child(even)')?80:0;
        const start=reducedMotion ? {opacity:.52} : {
          opacity:.1,
          transform:card?'translateY(50px) scale(.96)':row?'translateY(24px)':'translateY(36px)'
        };
        const anim=el.animate([start,{opacity:1,transform:'none'}],{
          duration:reducedMotion?340:card?950:740,delay,fill:'backwards',easing:'cubic-bezier(.18,.74,.2,1)'
        });
        moving.set(el,anim);
        anim.oncancel=anim.onfinish=()=>{if(moving.get(el)===anim) moving.delete(el)};
      }
    },{rootMargin:'0px 0px -16px 0px'});
    for(const el of $$('.reveal,.paper,.year-group>h2,.summary,.related,.people a,.credits>h2,.prose>*,.footer-top')) observer.observe(el);
    document.addEventListener('focusin',e=>{
      for(const [el,anim] of moving) if(el.contains(e.target)) anim.cancel();
    });
  }

  const images=$$('main .image');
  const title=$('.hero-copy h1');
  const letters=$$('.letter');
  let frame=0, x=0, y=0, pointer, centers=[], scrollChanged=true;
  const update=()=>{if(!frame) frame=requestAnimationFrame(paint)};
  function onScroll() {scrollChanged=true; update()}
  function paint() {
    frame=0;
    if(scrollChanged) {
      scrollChanged=false;
      header.classList.toggle('raised',scrollY>4);
      if(!reducedMotion) {
        // Scroll the image inside its crop without shifting links or text.
        const boxes=images.map(el=>el.getBoundingClientRect());
        boxes.forEach(({top,height},i)=>{
          if(top>innerHeight || top+height<0) return;
          const progress=(innerHeight-top)/(innerHeight+height);
          images[i].style.setProperty('--pan',((progress-.5)*11).toFixed(2)+'%');
        });
      }
    }
    if(!stage || reducedMotion) return;
    const travel=Math.min(1,Math.max(0,scrollY/stage.offsetHeight));
    stage.style.setProperty('--sx',(x*14+travel*24)+'px');
    stage.style.setProperty('--sy',(y*12-travel*62)+'px');
    stage.style.setProperty('--turn',(x*3-travel*10)+'deg');
    stage.style.setProperty('--drift',travel*22+'px');
    if(!centers.length) return;
    const r=title.getBoundingClientRect();
    for(let i=0;i<letters.length;i++) {
      const letter=letters[i],center=centers[i];
      const distance=pointer ? Math.hypot(center.x+r.left-pointer.x,center.y+r.top-pointer.y) : Infinity;
      const power=Math.max(0,1-distance/(Math.max(48,center.h*.83)))**1.5;
      letter.classList.toggle('lit',power>.48);
      letter.style.setProperty('--lift',(-.14*power)+'em');
      letter.style.setProperty('--stretch',1+.12*power);
    }
    if(!pointer) centers=[];
  }
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll,{passive:true});
  paint();

  if(!stage) return;
  stage.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||reducedMotion) return;
    const r=stage.getBoundingClientRect();
    x=(e.clientX-r.left)/r.width-.5;
    y=(e.clientY-r.top)/r.height-.5;
    update();
  });
  stage.addEventListener('pointerleave',()=>{x=0;y=0;update()});
  const letterColors=['#4285F4','#EA4335','#FBBC05','#34A853'];
  letters.forEach((letter,i)=>letter.style.setProperty('--tint',letterColors[Math.floor(i/3)%letterColors.length]));
  title.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||reducedMotion) return;
    if(!centers.length) {
      const t=title.getBoundingClientRect();
      centers=letters.map(letter=>{
        const r=letter.getBoundingClientRect();
        return {x:r.left+r.width/2-t.left,y:r.top+r.height/2-t.top,h:r.height};
      });
    }
    pointer={x:e.clientX,y:e.clientY};
    update();
  });
  title.addEventListener('pointerleave',()=>{pointer=null;update()});

  const stroke=$('.sketch path'), pencil=$('.pencil');
  let drawing=0,ripple=[],countdown;
  function finishDrawing() {
    if(!drawing) return;
    cancelAnimationFrame(drawing);
    drawing=0;
    stroke.style.strokeDasharray='';
    stroke.style.strokeDashoffset='';
    pencil.style.transform='';
  }
  function draw() {
    finishDrawing();
    if(reducedMotion) return;
    const matrix=stroke.getScreenCTM();
    if(!matrix) return;
    const length=stroke.getTotalLength();
    const at=t=>stroke.getPointAtLength(t*length).matrixTransform(matrix);
    const end=at(1);
    const start=performance.now()+180;
    stroke.style.strokeDasharray='1 1';
    // Update ink and nib in the same frame. Two separate animation clocks
    // can drift when the browser composites the pencil on a different layer.
    function trace(now) {
      const u=Math.max(0,(now-start)/1910);
      if(u>=1) {finishDrawing();return}
      const t=u*u*(3-2*u);
      const pos=at(t);
      const tilt=Math.max(0,1-(pos.x/end.x)**6)*25+Math.sin(4*Math.PI*t)*3;
      stroke.style.strokeDashoffset=String(1-t);
      pencil.style.transform=`translate(${pos.x-end.x}px,${pos.y-end.y}px) rotate(${tilt}deg)`;
      drawing=requestAnimationFrame(trace);
    }
    trace(start);
  }
  let visible=true;
  function wave() {
    if(!visible || document.hidden || !title.animate || pointer || dialog.open || openMenu()) return;
    ripple.forEach(anim=>anim.cancel());
    ripple=letters.map((letter,i)=>{
      const peak={color:letterColors[i%letterColors.length],offset:.4};
      if(!reducedMotion) peak.transform='translateY(-.15em) scale(1.075)';
      return letter.animate([{},peak,{}],{
        duration:reducedMotion?530:720,easing:'ease-in-out',delay:i*(reducedMotion?22:44)
      });
    });
  }
  function scheduleWave() {
    clearTimeout(countdown);
    if(reducedMotion || document.hidden || !visible) return;
    countdown=setTimeout(()=>{wave();scheduleWave()},8000);
  }
  function playHero() {
    if(location.hash || document.hidden) return;
    if(reducedMotion) {
      // Keep the automatic colour cue while avoiding travel or repeated motion.
      wave();
      $$('.cloud, .sketch').forEach((el,i)=>el.animate?.(
        [{opacity:.18}, {opacity:1}], {duration:660,delay:90*i,fill:'backwards',easing:'ease-out'}
      ));
      return;
    }
    sweep();
    draw();
    scheduleWave();
  }
  function clearEffects() {
    clearTimeout(countdown);
    finishDrawing();
    ripple.forEach(anim=>anim.cancel());
    pointer=null; centers=[]; x=y=0;
    for(const l of letters) {
      l.classList.remove('lit');
      l.style.removeProperty('--lift');
      l.style.removeProperty('--stretch');
    }
  }
  document.addEventListener('visibilitychange',scheduleWave);
  window.addEventListener('resize',finishDrawing,{passive:true});
  if('IntersectionObserver' in window) {
    let leftHero=false;
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      stage.classList.toggle('offscreen',!visible);
      if(!visible) {leftHero=true;clearEffects()}
      else if(leftHero && entry.intersectionRatio>.58) {
        leftHero=false;
        draw();
        wave();
      }
      scheduleWave();
    },{threshold:[0,.6]}).observe(stage);
  }
  window.addEventListener('pageshow',e=>{if(e.persisted && scrollY<80) playHero()});
  if(root.classList.contains('loading')) {
    const observer=new MutationObserver(()=>{
      if(!root.classList.contains('loading')) {
        observer.disconnect();
        playHero();
      }
    });
    observer.observe(root,{attributes:true,attributeFilter:['class']});
  } else playHero();
})();
