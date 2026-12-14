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

  const filters = $('#filters');
  if(filters) {
    const controls=['q','area','year','venue'].map(key=>filters.elements.namedItem(key));
    const rows=$$('.paper').map(row=>({row, index:normalize([row.dataset.area,row.dataset.year,row.dataset.venue,row.dataset.doi,$('h3',row).textContent,$('.byline',row).textContent,$('p',row).textContent,$('.external',row).href].join(' '))}));
    const jumps=$$('.skip, .to-top');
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
  if(stage && root.classList.contains('loading')) {
    const y=$('.artwork img');
    const finish=()=>root.classList.remove('loading');
    const assets=Promise.allSettled([document.fonts?.ready,y.decode?.(),delay(650)]);
    Promise.race([assets,delay(1350)]).then(finish);
    window.addEventListener('keydown',finish,{once:true});
    window.addEventListener('pointerdown',finish,{once:true});
    window.addEventListener('scroll',finish,{once:true,passive:true});
  }
  for(const surface of [header,...$$('.pill.dark')]) {
    surface.addEventListener('pointermove',e=>{
      if(motion.matches || e.pointerType!=='mouse') return;
      const r=surface.getBoundingClientRect();
      surface.style.setProperty('--shine',100*(e.clientX-r.left)/r.width+'%');
    });
  }
  let frame=0, x=0, y=0;
  const update=()=>{if(!frame) frame=requestAnimationFrame(paint)};
  const zoom=$('.magnify');
  const zoomed=()=>zoom?.getAttribute('aria-pressed')==='true';
  const title=$('.hero-copy h1');
  const letters=$$('.letter');
  const palette=['#118071','#a85932','#8361b5','#c67720'];
  let pointer, centers=[];
  function paint() {
    frame=0;
    header.classList.toggle('raised',scrollY>4);
    if(!stage||motion.matches) return;
    const travel=Math.min(1,scrollY/stage.offsetHeight);
    const still=zoomed();
    stage.style.setProperty('--sx',(still?0:x*21)+'px');
    stage.style.setProperty('--sy',(still?0:y*19-travel*42)+'px');
    stage.style.setProperty('--turn',(still?0:x*3.2-travel*5)+'deg');
    stage.style.setProperty('--drift',travel*22+'px');
    if(!centers.length) return;
    const r=title.getBoundingClientRect();
    for(let i=0;i<letters.length;i++) {
      const letter=letters[i],center=centers[i];
      const distance=pointer ? Math.hypot(center.x+r.left-pointer.x,center.y+r.top-pointer.y) : Infinity;
      const power=Math.max(0,1-distance/(r.height*.58))**1.5;
      letter.classList.toggle('lit',power>.48);
      letter.style.setProperty('--lift',(-.14*power)+'em');
      letter.style.setProperty('--stretch',1+.12*power);
    }
    if(!pointer) centers=[];
  }
  window.addEventListener('scroll',update,{passive:true});
  window.addEventListener('resize',update,{passive:true});
  if(stage) {
    stage.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse' || motion.matches) return;
      const r=stage.getBoundingClientRect();
      x=(e.clientX-r.left)/r.width-.5;
      y=(e.clientY-r.top)/r.height-.5;
      update();
    });
    stage.addEventListener('pointerleave',()=>{x=0;y=0;update()});
    letters.forEach((letter,i)=>letter.style.setProperty('--tint',palette[Math.floor(i/3)%palette.length]));
    title.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||motion.matches) return;
      if(!centers.length) {
        const t=title.getBoundingClientRect();
        centers=letters.map(letter=>{
          const r=letter.getBoundingClientRect();
          return {x:r.left+r.width/2-t.left,y:r.top+r.height/2-t.top};
        });
      }
      pointer={x:e.clientX,y:e.clientY};
      update();
    });
    title.addEventListener('pointerleave',()=>{pointer=null;update()});
    let ripple=[];
    title.addEventListener('click',e=>{
      if(motion.matches || !title.animate) return;
      ripple.forEach(effect=>effect.cancel());
      const from=Math.max(0,letters.indexOf(e.target));
      ripple=letters.map((letter,i)=>letter.animate([
        {},{transform:'translateY(-.16em) scale(1.06)',color:palette[i%4],offset:.4},{}
      ],{duration:530,easing:'ease-in-out',delay:Math.abs(i-from)*34}));
    });
    motion.addEventListener('change',()=>{
      ripple.forEach(effect=>effect.cancel());
      pointer=null; x=y=0;
      letters.forEach(l=>l.classList.remove('lit'));
      update();
    });

    // The lens samples the exact same image. Its centre stays on the chosen detail.
    const sculpture=$('.sculpture'),art=$('.artwork'),lens=$('.loupe');
    const clamp=n=>Math.min(.94,Math.max(.06,n));
    const point={x:.33,y:.19};
    function inspect() {
      const size=art.clientWidth*2.15;
      const radius=lens.clientWidth/2;
      lens.style.left=point.x*100+'%';
      lens.style.top=point.y*100+'%';
      lens.style.backgroundSize=size+'px auto';
      lens.style.backgroundPosition=`${radius-size*point.x}px ${radius-size*point.y}px`;
    }
    function toggleLens(enabled) {
      sculpture.classList.toggle('zoomed',enabled);
      zoom.setAttribute('aria-pressed',String(enabled));
      zoom.title=enabled?'Close magnifier':'Magnify the Yaazhi';
      if(enabled) {point.x=.33;point.y=.19;inspect()}
      update();
    }
    zoom.addEventListener('click',()=>toggleLens(!zoomed()));
    function aim(e) {
      if(!zoomed()) return;
      const r=art.getBoundingClientRect();
      point.x=clamp((e.clientX-r.left)/r.width);
      point.y=clamp((e.clientY-r.top)/r.height);
      inspect();
    }
    art.addEventListener('pointermove',aim);
    art.addEventListener('pointerdown',aim);
    window.addEventListener('resize',()=>{if(zoomed()) inspect()});
    document.addEventListener('keydown',e=>{
      if(!zoomed() || dialog.open) return;
      if(e.key==='Escape') {toggleLens(false);return}
      if(e.target!==zoom) return;
      const shift={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(!shift) return;
      e.preventDefault();
      point.x=clamp(point.x+shift[0]*.065);
      point.y=clamp(point.y+shift[1]*.065);
      inspect();
    });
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
