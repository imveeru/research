'use strict';
(() => {
  const $ = (selector, root=document) => root.querySelector(selector);
  const $$ = (selector, root=document) => Array.from(root.querySelectorAll(selector));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 960px)');
  const header = $('.header');
  const shade = $('.backdrop');
  const dialog = $('#site-search');
  const searchField = $('input',dialog);
  const searchOpen = $('.search-toggle');
  const menus = [$('.area-toggle'),$('.menu-toggle')];
  const openMenu = () => menus.find(button=>button.getAttribute('aria-expanded')==='true');

  function showMenu(selected) {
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

  // Only the site-wide search needs a network request. The archive is static HTML.
  let archive;
  const suggestions = $('#suggestions');
  const searchResults = $('#matches');
  const searchTitle = $('h3',searchResults);
  const resultLinks = $('div',searchResults);
  function updateSearch() {
    const q=searchField.value.trim();
    suggestions.hidden = Boolean(q);
    searchResults.hidden = !q;
    resultLinks.replaceChildren();
    if(!q) return;
    if(!archive) {searchTitle.textContent='Searching…';return}
    const items = archive.filter(item=>matches(item.index,q));
    searchTitle.textContent=items.length ? `${items.length} ${items.length===1?'publication':'publications'}` : 'No matching publications. Try another title, topic, or author.';
    for(const p of items.slice(0,5)) {
      const link = document.createElement('a');
      link.href='publications/'+p.slug+'/';
      link.className='short-link';
      link.textContent=p.title;
      link.append($('.drop-links .icon').cloneNode(true));
      resultLinks.append(link);
    }
    $('button',searchResults).hidden=!items.length;
  }
  searchOpen.addEventListener('click',async()=>{
    showMenu(null);
    dialog.showModal();
    searchField.focus();
    updateSearch();
    if(!archive) {
      try {
        const response=await fetch('publications.json');
        if(!response.ok) throw Error('Missing search index');
        const data=await response.json();
        archive=data.map(item=>({...item,index:normalize([item.title,item.area,item.venue,item.year,...item.authors,item.summary,item.doi].join(' '))}));
        updateSearch();
      } catch {
        searchTitle.textContent='Press Enter to search the publication archive.';
        $('button',searchResults).hidden=false;
        searchField.addEventListener('input',()=>{searchTitle.textContent='Press Enter to search the publication archive.'});
      }
    }
  });
  searchField.addEventListener('input',updateSearch);
  $('[data-dismiss]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    if(event.clientY>dialog.getBoundingClientRect().bottom || event.target.closest('a')) dialog.close();
  });
  dialog.addEventListener('close',()=>{searchField.value=''; searchOpen.focus({preventScroll:true})});

  const filters = $('#filters');
  if(filters) {
    const controls=['q','area','year','venue'].map(key=>filters.elements.namedItem(key));
    const rows=$$('.paper').map(row=>({row, index:normalize([row.dataset.area,row.dataset.year,row.dataset.venue,$('h3',row).textContent,$('.byline',row).textContent,$('p',row).textContent,$('.external',row).href].join(' '))}));
    function filter(write=true) {
      const [q,area,year,venue]=controls.map(input=>input.value.trim());
      let count=0;
      for(const {row,index} of rows) {
        row.hidden=Boolean((area && area!==row.dataset.area) || (year && year!==row.dataset.year) || (venue && venue!==row.dataset.venue) || !matches(index,q));
        if(!row.hidden) count++;
      }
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
  let x=0,y=0,scheduled=false;
  function paint() {
    scheduled=false;
    header.classList.toggle('raised',scrollY>4);
    if(!stage||motion.matches) return;
    const progress=Math.min(1,scrollY/stage.offsetHeight);
    stage.style.setProperty('--fly-x',`${x*14+progress*42}px`);
    stage.style.setProperty('--fly-y',`${y*10-progress*40}px`);
    stage.style.setProperty('--tilt',`${x*2-progress*7}deg`);
    stage.style.setProperty('--drift',`${progress*28}px`);
  }
  function schedule() {
    if(!scheduled) {scheduled=true; requestAnimationFrame(paint)}
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  if(stage) {
    stage.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse' || motion.matches) return;
      const bounds=stage.getBoundingClientRect();
      x=(event.clientX-bounds.left)/bounds.width-.5;
      y=(event.clientY-bounds.top)/bounds.height-.5;
      schedule();
    });
    stage.addEventListener('pointerleave',()=>{x=0;y=0;schedule()});
  }
  paint();
  if('IntersectionObserver' in window && !motion.matches) {
    const observer = new IntersectionObserver(entries=>{
      for(const entry of entries) if(entry.isIntersecting) {
        entry.target.classList.remove('pending');
        observer.unobserve(entry.target);
      }
    },{rootMargin:'0px 0px 0px 0px'});
    for(const element of $$('.reveal')) {
      if(element.getBoundingClientRect().top>innerHeight) {
        element.classList.add('pending');
        observer.observe(element);
      }
    }
    document.addEventListener('focusin',e=>e.target.closest('.pending')?.classList.remove('pending'));
  }
})();
