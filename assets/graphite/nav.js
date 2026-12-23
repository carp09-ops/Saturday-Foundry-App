/* Dock navigation (10.1.81). Glass look only; Classic keeps its fixed dock.
   Adds the gestures and menus around the existing tabs: the dock shrinks on scroll, tabs and Back can be
   swiped, a held tab opens its shortcuts, "+" grows into a menu with search, the account button opens a
   drawer, and a page title collapses into the top bar. It reads what the app has already loaded and calls
   functions that already exist (go, back, openTeam, loadDynasty ...). It never writes league data. */
const NAV_TABS=['home','scores','watch','standings','legacy'];
// Leaving one of these by accident would throw away typed work, so they have no swipe.
const NAV_FORMS=new Set(['result','resultreview','addgame','office','joinleague','createleague','selectteam','claimreview']);
const NAV_ICONS={
 home:'<path class="nav-fill np-b" d="M5 10.2V21h5v-6h4v6h5V10.2L12 4.6z"/><path class="np-a" d="M3 10.6 12 3l9 7.6"/>',
 scores:'<path class="nav-fill" d="M4 5h16v15H4z"/><path d="M8 3v4m8-4v4M4 10h16"/><path class="np-a" pathLength="1" d="M8 14h2m4 0h2m-8 3h2m4 0h2"/>',
 watch:'<path class="nav-fill" d="M3 6h18v12H3z"/><path class="np-a" d="M10 9.5v5l4.5-2.5z"/>',
 standings:'<path class="nav-fill np-a" d="M4 21V11h4v10z"/><path class="nav-fill np-b" d="M10 21V4h4v17z"/><path class="nav-fill np-c" d="M16 21v-8h4v8z"/><path d="M2 21h20"/>',
 legacy:'<g class="np-a"><path class="nav-fill" d="M8 3h8v7a4 4 0 0 1-8 0V3Z"/><path d="M8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 2v5m-4 2h8m-7 0v-2h6v2"/></g>'
};
let navTab=null,navLastRoute='',navY=0,navRun=0,navHeadY=0,navPopAt=0,navQuiet=false,navDrag=null,navSnaps=[],navSheet='',navHits=[],navHoldTimer=0,navHoldFired=false,navHoldAt=null,navTipDone=false;
const navMedia=q=>{try{return matchMedia(q).matches}catch(e){return false}};
const navStill=()=>navMedia('(prefers-reduced-motion: reduce)');
const navPhone=()=>window.innerWidth<=700;
const navReady=()=>!mdClassic()&&!!$('app')?.classList.contains('md-ready')&&!!season;
const navRouteOf=b=>/go\('(\w+)'\)/.exec(b?.getAttribute('onclick')||'')?.[1]||'';

/* ---- Every render: icons, the sliding highlight, the top-bar title ------------------------------- */
function navDecorate(){
 const app=$('app');if(!app)return;
 // A live-score refresh replaces the page under the finger, and a removed page sends no more touch events.
 if(navDrag&&!navDrag.done&&!navDrag.view.isConnected){navDrag=null;app.classList.remove('nav-dragging','nav-drag-tab','nav-drag-back')}
 if(!navReady()){app.classList.remove('nav-min','nav-titled');navTab=null;navLastRoute='';if(navSheet)navClose(false);return}
 const moved=navLastRoute!==route;
 if(moved){navLastRoute=route;app.classList.remove('nav-min','nav-titled');navY=navRun=0;if(navSheet)navClose(false)}
 const main=$('mainContent'),dock=app.querySelector('.bottomnav');
 if(navQuiet){main?.classList.remove('md-enter');navQuiet=false}
 if(dock){
  dock.querySelectorAll('button').forEach(b=>{const r=navRouteOf(b),svg=b.querySelector('.icon');if(NAV_ICONS[r]&&svg){svg.innerHTML=NAV_ICONS[r];svg.dataset.nav=r}b.setAttribute('aria-haspopup','menu')});
  // Each render rebuilds the dock, so the highlight starts where it was and then slides to the new tab.
  const i=Number(dock.style.getPropertyValue('--md-i'))||0;
  if(navTab!==null&&navTab!==i){dock.classList.add('nav-still');dock.style.setProperty('--md-i',navTab);void dock.offsetWidth;dock.classList.remove('nav-still');dock.style.setProperty('--md-i',i);if(!navPopAt)navPopAt=Date.now()}
  navTab=i;
  const age=Date.now()-navPopAt,on=dock.querySelector('button.on');
  if(navPopAt&&age<700&&on){on.classList.add('nav-pop');on.style.setProperty('--nav-age',-age+'ms')}else navPopAt=0;
 }
 const avatar=app.querySelector('.mast .avatar');
 if(avatar){avatar.setAttribute('onclick','navDrawer()');avatar.setAttribute('aria-label','Leagues and account');avatar.setAttribute('aria-haspopup','dialog')}
 navTitle(app,main);
 const v=$('screenViewport');if(v)navScroll(v,true);
 navTip();
}
function navHead(){return $('mainContent')?.querySelector('.md-stage .md-headline')||$('mainContent')?.querySelector('.md-stage h1:not(.md-quiet)')||$('mainContent')?.querySelector('.md-stage .throne-copy')||null}
function navTitleText(){
 const head=navHead();if(route==='legacy')return 'Legacy';if(!head)return dynasty?.name||'Saturday Foundry';
 if(head.matches('.md-headline')){const g=mdFeatured(),mine=myTeam();if(g)return g.awayId===mine?`${g.away} at ${g.home}`:`${g.home} vs ${g.away}`}
 return head.textContent.trim();
}
function navTitle(app,main){
 const brand=app.querySelector('.mast .brand-home');if(!brand||!main)return;
 const crumb=!!main.querySelector('.crumb');
 brand.insertAdjacentHTML('afterend',`<div class="nav-title">${crumb?`<button class="nav-title-back" onclick="back()" aria-label="Back">${ico('back')}</button>`:''}<button class="nav-title-text" onclick="navTop()" aria-label="${esc(navTitleText())}, back to top">${esc(navTitleText())}</button></div>`);
}
function navTop(){$('screenViewport')?.scrollTo?.({top:0,behavior:navStill()?'auto':'smooth'})}

/* ---- Scroll: the dock shrinks going down and returns going up; the title moves into the bar -------- */
function navSetMin(on){$('app')?.classList.toggle('nav-min',!!on&&navPhone());navRun=0}
function navScroll(v,first=false){
 const app=$('app');if(!app||!navReady())return;
 const y=Math.max(0,Math.min(v.scrollTop,Math.max(0,v.scrollHeight-v.clientHeight))),d=y-navY;navY=y;
 const head=navHead(),stage=head?.closest('.md-stage');
 if(head){
  // The head shrinks as it scrolls, so its resting place is measured only at the top or on a new page.
  if(first&&y<2||!navHeadY)navHeadY=Math.max(90,head.getBoundingClientRect().bottom-v.getBoundingClientRect().top+y-64);
  stage.style.setProperty('--nav-p',Math.min(1,y/navHeadY).toFixed(3));
  app.classList.toggle('nav-titled',y>navHeadY);
 }
 if(first||navDrag)return;
 if(d&&Math.sign(d)!==Math.sign(navRun))navRun=0;
 navRun+=d;
 if(y<80)navSetMin(false);else if(navRun>28)navSetMin(true);else if(navRun<-22)navSetMin(false);
}
document.addEventListener('scroll',e=>{if(e.target?.id==='screenViewport')navScroll(e.target)},{capture:true,passive:true});

/* ---- Dock taps ------------------------------------------------------------------------------------ */
document.addEventListener('click',e=>{
 const b=e.target.closest?.('.bottomnav button');if(!b||mdClassic())return;
 const stop=()=>{e.preventDefault();e.stopPropagation()};
 if(navHoldFired){navHoldFired=false;return stop()}
 if($('app').classList.contains('nav-min')){stop();return navSetMin(false)}
 if(navSheet==='hold')navClose(false);
 navPopAt=Date.now();
 if(navRouteOf(b)===route&&navY>40){stop();b.classList.remove('nav-pop');void b.offsetWidth;b.style.setProperty('--nav-age','0ms');b.classList.add('nav-pop');navTop()}
},true);
// A keyboard user who tabs into the shrunken dock gets the whole dock back.
document.addEventListener('focusin',e=>{if(e.target.closest?.('.bottomnav')&&e.target.matches(':focus-visible'))navSetMin(false)});

/* ---- Overlays: one at a time, outside #app so a live-score refresh cannot close them ---------------- */
function navLayer(){
 let l=$('navLayer');if(l)return l;
 document.body.insertAdjacentHTML('beforeend',`<div id="navLayer"><div class="nav-scrim"></div>
 <section class="nav-panel" role="dialog" aria-modal="true" aria-label="Quick actions and search"><div class="nav-list" aria-live="polite"></div><div class="nav-foot"><label class="nav-search">${ico('search')}<input type="search" enterkeyhint="go" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Search the league" aria-label="Search teams, coaches, games and screens"></label><button class="nav-x" aria-label="Close"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div></section>
 <div class="nav-hold" role="menu"></div>
 <aside class="nav-drawer" role="dialog" aria-modal="true" aria-label="Leagues and account"></aside><button class="nav-shield" aria-label="Close menu"></button></div>`);
 l=$('navLayer');
 l.querySelector('.nav-x').addEventListener('click',()=>navClose());
 l.querySelector('.nav-shield').addEventListener('click',()=>navClose());
 l.querySelector('.nav-scrim').addEventListener('click',()=>{if(navHoldFired){navHoldFired=false;return}navClose()});
 const input=l.querySelector('input');
 input.addEventListener('input',()=>navResults(input.value));
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();navPick(0)}});
 l.addEventListener('click',e=>{const b=e.target.closest('[data-hit]');if(b)navPick(Number(b.dataset.hit))});
 return l;
}
function navOpen(kind){
 const l=navLayer();navSheet=kind;l.className='nav-on-'+kind;document.documentElement.classList.toggle('nav-out',kind==='drawer');
 // The page behind a full overlay must not be reachable; a held tab keeps the dock usable.
 $('app').inert=kind!=='hold';navSetMin(false);navLift();
}
function navClose(refocus=true){
 const was=navSheet;navSheet='';navHits=[];navHoldAt=null;mdFabOpen=false;
 const l=$('navLayer');if(l){l.className='';l.querySelector('input')?.blur();l.querySelector('.bottomnav')?.remove()}
 document.documentElement.classList.remove('nav-out');const app=$('app');if(app)app.inert=false;
 app?.querySelector('.md-fab')?.setAttribute('aria-expanded','false');
 if(refocus&&was)(was==='drawer'?app?.querySelector('.mast .avatar'):was==='menu'?app?.querySelector('.md-fab'):null)?.focus?.({preventScroll:true});
}
function navPick(i){const h=navHits[i];if(!h)return;navClose(false);h.fn()}
// iOS slides the keyboard over fixed elements, so the search row is lifted by the keyboard's height.
function navLift(){const l=$('navLayer'),vv=window.visualViewport;if(!l||!vv)return;const kb=Math.max(0,Math.round(window.innerHeight-vv.height-vv.offsetTop));l.style.setProperty('--nav-kb',(navSheet==='menu'&&kb>80?kb:0)+'px');l.style.setProperty('--nav-vh',Math.round(vv.height)+'px');l.classList.toggle('nav-typing',navSheet==='menu'&&kb>80)}
window.visualViewport?.addEventListener('resize',navLift);window.visualViewport?.addEventListener('scroll',navLift);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&navSheet)navClose()});
const navRow=(h,i)=>`<button data-hit="${i}" ${navSheet==='hold'?'role="menuitem"':''}>${h.art||(h.icon?ico(h.icon):'')}<span><b>${esc(h.name)}</b>${h.sub?`<small>${esc(h.sub)}</small>`:''}</span>${h.live?'<em>Live</em>':''}</button>`;

/* ---- "+" grows into a menu; its last row is search ------------------------------------------------- */
function navMenu(){
 if(navSheet==='menu')return navClose();
 navOpen('menu');const l=navLayer();l.querySelector('input').value='';navResults('');
 mdFabOpen=true;$('app').querySelector('.md-fab')?.setAttribute('aria-expanded','true');
 l.querySelector('.nav-x').focus({preventScroll:true});
}
function navScreens(){
 const s=[['Scores','scores','schedule results week'],['Watch','watch','stream live twitch youtube'],['Standings','standings','conference race'],['Top 25','rankings','poll rankings'],['Teams & coaches','teams','programs'],['Analytics','analytics','stats numbers power rankings'],['Legacy','legacy','champions throne'],['My Career','mycareer','record'],['Trophy room','trophies','honors awards championships'],['Record book','records','streaks'],['Rivalries','rivalries','head to head'],['Season archive','seasons','history past'],['The Saturday report','stories','news'],['Explore the Foundry','explore','tools'],['Change league','leagues','dynasty'],['Account and settings','account','sign out appearance alerts notifications']];
 const out=s.filter(x=>routes.has(x[1])).map(([name,r,more])=>({name,sub:'Screen',more,rank:2,icon:NAV_TABS.includes(r)?r:'arrow',fn:()=>go(r)}));
 out.push({name:'Lines & predictions',sub:'Screen',more:'vegas odds spread',rank:2,icon:'chart',fn:()=>openMarket()});
 if(canManage())out.push({name:'League office',sub:'Screen',more:'commissioner commish week invite',rank:2,icon:'standings',fn:()=>go('office')});
 return out;
}
function navFind(q){
 const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9&]+/g,' ').trim(),words=norm(q).split(' ').filter(Boolean);if(!words.length)return [];
 const coached=(model.programs||[]).filter(p=>p.person_id),seen=new Set(),all=[];
 const team=id=>{if(!id||seen.has(id))return;seen.add(id);const t=teamData(id),r=record(id),p=coached.find(p=>p.team_id===id);all.push({name:t.name,sub:[p?.coach_name&&'Coach '+p.coach_name,r.gp?`${r.w}–${r.l}`:'',t.conference].filter(Boolean).join(' · ')||'Team',more:t.abbreviation,rank:p?5:3,kind:'team',art:logo(id,t.name),fn:()=>openTeam(id)})};
 coached.forEach(p=>{team(p.team_id);all.push({name:p.coach_name,sub:'Coach, '+p.team_name,rank:6,kind:'coach',art:logo(p.team_id,p.team_name),fn:()=>openCoach(p.person_id)})});
 const gs=games().filter(g=>!g.is_bye&&g.homeId&&g.awayId);gs.forEach(g=>{team(g.homeId);team(g.awayId)});
 const human=id=>coached.some(p=>p.team_id===id)?1:0;
 gs.forEach(g=>all.push({name:`${g.away} at ${g.home}`,sub:`${g.week_label||'Week '+g.week_number}${g.final?` · Final ${g.a}–${g.h}`:''}`,more:'week '+g.week_number,rank:1+(human(g.homeId)+human(g.awayId))/2-Math.min(.9,Math.abs(num(g.week_number)-num(week))/20),kind:'game',icon:'scores',fn:()=>openGame(g.id)}));
 all.push(...navScreens());
 const cap={team:5,coach:4,game:5,screen:5},used={};
 return all.map(h=>{const name=norm(h.name),text=(name+' '+norm(h.sub)+' '+norm(h.more)).split(' ');if(!words.every(w=>text.some(t=>t.startsWith(w))))return null;return {...h,score:h.rank+(name.startsWith(words.join(' '))?10:words.every(w=>name.split(' ').some(t=>t.startsWith(w)))?4:0)-(h.kind==='game'?6:0)}}).filter(Boolean).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).filter(h=>{const k=h.kind||'screen';used[k]=(used[k]||0)+1;return used[k]<=cap[k]}).slice(0,12);
}
function navResults(q){
 const list=navLayer().querySelector('.nav-list'),typed=!!q.trim();
 navHits=typed?navFind(q):mdActions();list.scrollTop=0;
 list.innerHTML=navHits.map(navRow).join('')||`<p>Nothing in this league matches “${esc(q.trim())}”.</p>`;
}

/* ---- Hold a tab for its shortcuts ------------------------------------------------------------------ */
function navShortcuts(tab){
 const mine=myTeam(),me=myCoach(),out=[],to=(name,r)=>routes.has(r)&&out.push({name,fn:()=>go(r)});
 if(tab==='home'){if(mine)out.push({name:'My team',sub:teamData(mine).name,fn:()=>openTeam(mine)});if(me)out.push({name:'My coach page',fn:()=>openCoach(me)});to('The Saturday report','stories');to('Explore the Foundry','explore')}
 if(tab==='scores'){out.push(...mdActions().filter(a=>a.score));if(mine)out.push({name:'My schedule',sub:teamData(mine).name,fn:()=>openTeam(mine)});out.push({name:'Lines & predictions',fn:()=>openMarket()})}
 if(tab==='watch')watchCoaches().map(c=>({c,live:!!liveRowFor(c.person_id)})).sort((a,b)=>b.live-a.live).slice(0,6).forEach(({c,live})=>out.push({name:c.coach_name,sub:c.current_team_name||'',live,fn:()=>{go('watch');selectWatch(c.person_id)}}));
 const rail=MD_RAILS.find(r=>r.tab===tab);if(rail)rail.items.forEach(([n,r])=>to(n,r));
 return out;
}
function navHold(button){
 const items=navShortcuts(navRouteOf(button));if(!items.length||mutationPending)return false;
 navOpen('hold');navHits=items;const l=navLayer(),box=l.querySelector('.nav-hold'),r=button.getBoundingClientRect(),dock=button.closest('.bottomnav').getBoundingClientRect(),w=Math.min(248,window.innerWidth-20),left=Math.max(10,Math.min(window.innerWidth-w-10,r.left+r.width/2-w/2));
 box.innerHTML=items.map(navRow).join('');
 box.style.cssText=`width:${w}px;left:${left}px;bottom:${Math.round(window.innerHeight-dock.top+10)}px;transform-origin:${Math.round(r.left+r.width/2-left)}px calc(100% + 30px)`;
 l.querySelector('.bottomnav')?.remove();const copy=button.closest('.bottomnav').cloneNode(true),n=[...button.parentElement.children].indexOf(button);
 copy.setAttribute('aria-hidden','true');copy.inert=true;copy.classList.remove('md-none');copy.style.setProperty('--md-i',n);[...copy.children].forEach((b,i)=>{b.classList.toggle('held',i===n);b.classList.toggle('on',i===n);b.classList.remove('nav-pop')});l.insertBefore(copy,box);
 return true;
}
document.addEventListener('pointerdown',e=>{
 navHoldFired=false;clearTimeout(navHoldTimer);
 const b=e.target.closest?.('.bottomnav button');if(!b||e.button||!navReady()||navSheet||$('app').classList.contains('nav-min'))return;
 navHoldAt={x:e.clientX,y:e.clientY};navHoldTimer=setTimeout(()=>{if(b.isConnected&&navHold(b)){navHoldFired=true;try{navigator.vibrate?.(8)}catch(x){}}},380);
},{passive:true});
const navUnder=e=>document.elementFromPoint?.(e.clientX,e.clientY)?.closest?.('.nav-hold [data-hit]')||null;
document.addEventListener('pointermove',e=>{
 if(navHoldFired&&navSheet==='hold'){const at=navUnder(e);$('navLayer').querySelectorAll('.nav-hold .at').forEach(x=>x!==at&&x.classList.remove('at'));at?.classList.add('at');return}
 if(navHoldAt&&Math.hypot(e.clientX-navHoldAt.x,e.clientY-navHoldAt.y)>10){clearTimeout(navHoldTimer);navHoldAt=null}
},{passive:true});
document.addEventListener('pointerup',e=>{clearTimeout(navHoldTimer);navHoldAt=null;if(navHoldFired&&navSheet==='hold'){const at=navUnder(e);if(at)navPick(Number(at.dataset.hit))}},{passive:true});
document.addEventListener('pointercancel',()=>{clearTimeout(navHoldTimer);navHoldAt=null},{passive:true});
// Right-click and the keyboard menu key reach the same shortcuts.
document.addEventListener('contextmenu',e=>{const b=e.target.closest?.('.bottomnav button');if(!b||!navReady())return;e.preventDefault();clearTimeout(navHoldTimer);if(!navSheet&&navHold(b)&&!navHoldAt)$('navLayer').querySelector('.nav-hold button')?.focus()});

/* ---- Drawer: leagues and account ------------------------------------------------------------------- */
function navDrawer(){
 if(navSheet==='drawer')return navClose();
 const mine=myTeam(),me=(model.programs||[]).find(p=>p.person_id===myCoach()),r=mine?record(mine):null,need=canManage()?mdInboxItems().filter(i=>i.count).length:0;
 navHits=[];const add=h=>{navHits.push(h);return navHits.length-1};
 const link=(name,fn,sub='',badge=0)=>`<button class="nav-place" data-hit="${add({fn})}"><span><b>${esc(name)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span>${badge?`<i aria-label="${badge} need review">${badge}</i>`:''}</button>`;
 const leagues=(model.dynasties||[]).map(d=>{const p=leagueTeam(d),here=d.dynasty_id===dynasty.dynasty_id;return `<button class="nav-league" data-hit="${add({fn:()=>here&&!browsingArchive()?go('home'):loadDynasty(d.dynasty_id)})}" ${here?'aria-current="true"':''}>${leagueBadge(p)}<span><b>${esc(d.name)}</b><small>${esc([p?.team_name,d.active_season_number&&'Season '+d.active_season_number].filter(Boolean).join(', ')||'No team selected')}</small></span></button>`}).join('');
 const hits=navHits;navOpen('drawer');navHits=hits;
 navLayer().querySelector('.nav-drawer').innerHTML=`<header>${mine?logo(mine,teamData(mine).name):`<img src="${BRAND_ASSET}foundry-shield.webp" alt="">`}<h2>${esc(me?.coach_name||'Your Foundry')}</h2><p>${esc(mine?[teamData(mine).name,r.gp?`${r.w}–${r.l}`:''].filter(Boolean).join(', '):dynasty.name)}</p></header>
 <h3>Leagues</h3><div class="nav-leagues">${leagues}</div>
 <nav aria-label="Account and league">${mine?link('My team',()=>openTeam(mine)):''}${myCoach()?link('My Career',()=>go('mycareer')):''}${canManage()?link('League office',()=>go('office'),'',need):''}${link('Season archive',()=>go('seasons'))}${link('Explore the Foundry',()=>go('explore'))}${link('Account and settings',()=>go('account'))}</nav>`;
 navLayer().querySelector('.nav-league[aria-current],.nav-place')?.focus({preventScroll:true});
}

/* ---- Swipe: between the five tabs, and back from any page under them --------------------------------- */
function navSideScroller(el,stop){for(;el&&el!==stop;el=el.parentElement){if(el.matches('input,select,textarea,iframe,video,canvas,[contenteditable]'))return true;if(el.scrollWidth>el.clientWidth+4&&/auto|scroll/.test(getComputedStyle(el).overflowX))return true}return false}
function navSide(main,scroll=0){
 const box=document.createElement('div');box.className='viewport nav-side';box.inert=true;box.setAttribute('aria-hidden','true');
 main.querySelectorAll('iframe,video,script').forEach(x=>x.remove());main.removeAttribute('id');main.classList.remove('md-enter');box.append(main);$('app').append(box);box.scrollTop=scroll;
 const strip=main.querySelector('.weekstrip'),on=strip?.querySelector('.selected');if(on)strip.scrollLeft=on.offsetLeft-(strip.clientWidth-on.offsetWidth)/2;return box;
}
// The neighbouring tab, built by the app's own page functions so the real page is what slides in.
function navPreview(r){
 if(r==='home'&&browsingArchive())return null;
 const keep=route,t=document.createElement('template');
 try{route=r;t.innerHTML=`<main class="content page-${r}">${content()}</main>`;const main=t.content.firstElementChild;mdStage(main);mdSentence(main);return navSide(main)}
 catch(e){return null}finally{route=keep}
}
document.addEventListener('touchstart',e=>{
 if(navDrag){if(!navDrag.done)navSettle(false);return}
 const v=$('screenViewport'),t=e.touches[0];
 if(!v||!navReady()||!navPhone()||e.touches.length!==1||navSheet||mutationPending||busy||!v.contains(e.target)||$('detailSheet')?.open)return;
 // The outer edges belong to the browser's own back and forward swipes.
 if(t.clientX<22||t.clientX>window.innerWidth-22||navSideScroller(e.target,v))return;
 navDrag={x:t.clientX,y:t.clientY,at:e.timeStamp,lastX:t.clientX,v:0,w:window.innerWidth,view:v,mode:'',form:NAV_FORMS.has(route)};
},{passive:true});
document.addEventListener('touchmove',e=>{
 const g=navDrag;if(!g||g.done)return;
 if(e.touches.length!==1||!g.view.isConnected){if(g.mode)navSettle(false);else navDrag=null;return}
 const t=e.touches[0],dx=t.clientX-g.x,dy=t.clientY-g.y;
 if(!g.mode){
  if(Math.abs(dy)>8&&Math.abs(dy)*1.3>=Math.abs(dx)){navDrag=null;return}
  if(Math.abs(dx)<=9)return;
  // On a form a sideways swipe does nothing at all, including the browser's own history swipe.
  if(g.form){if(e.cancelable)e.preventDefault();return}
  if(NAV_TABS.includes(route)){g.mode='tab';g.i=NAV_TABS.indexOf(route);g.sides={};navSetMin(false)}
  else if(dx>0){g.mode='back';const s=navSnaps[trail.length-1];g.side=s?navSide(s.main.cloneNode(true),s.scroll):null}
  else{navDrag=null;return}
  $('app').classList.add('nav-dragging','nav-drag-'+g.mode);$('app').querySelector('.bottomnav')?.classList.add('nav-still');
 }
 if(e.cancelable)e.preventDefault();
 const dt=Math.max(1,e.timeStamp-g.at);g.v=.7*(t.clientX-g.lastX)/dt+.3*g.v;g.at=e.timeStamp;g.lastX=t.clientX;g.dx=dx;navMove(g,dx);
},{passive:false});
function navMove(g,dx){
 if(navStill())return;
 if(g.mode==='back'){const x=Math.max(0,dx);g.view.style.transform=`translate3d(${x}px,0,0)`;if(g.side){g.side.style.transform=`translate3d(${(x-g.w)*.28}px,0,0)`;g.side.style.setProperty('--nav-dim',((1-x/g.w)*.5).toFixed(3))}return}
 const step=dx<0?1:-1,next=NAV_TABS[g.i+step],x=next?dx:dx*.22;
 if(next&&!(step in g.sides))g.sides[step]=navPreview(next);
 for(const k in g.sides){const s=g.sides[k];if(s)s.style.transform=Number(k)===step?`translate3d(${x+step*g.w}px,0,0)`:'translate3d(200%,0,0)'}
 g.view.style.transform=`translate3d(${x}px,0,0)`;
 $('app').querySelector('.bottomnav')?.style.setProperty('--md-i',(g.i-x/g.w).toFixed(3));
}
function navSettle(ok=true){
 const g=navDrag;if(!g||g.done)return;if(!g.mode){navDrag=null;return}
 g.done=true;const dx=g.dx||0,step=dx<0?1:-1,next=g.mode==='tab'?NAV_TABS[g.i+step]:dx>0;
 const flick=Math.abs(g.v)>.45&&Math.sign(g.v)===Math.sign(dx)&&Math.abs(dx)>24,commit=ok&&!!next&&!mutationPending&&(Math.abs(dx)>g.w*.32&&Math.sign(g.v)!==-Math.sign(dx)||flick);
 const app=$('app'),dock=app.querySelector('.bottomnav');app.classList.add('nav-settle');dock?.classList.remove('nav-still');
 const to=commit?Math.sign(dx)*g.w:0;
 if(!navStill()){g.view.style.transform=`translate3d(${to}px,0,0)`;
  if(g.side){g.side.style.transform=`translate3d(${commit?0:-g.w*.28}px,0,0)`;g.side.style.setProperty('--nav-dim',commit?0:.5)}
  const s=g.sides?.[step];if(s)s.style.transform=`translate3d(${commit?0:step*g.w}px,0,0)`}
 if(g.mode==='tab'){const i=commit?g.i+step:g.i;dock?.style.setProperty('--md-i',i);if(commit){navTab=i;navPopAt=Date.now()}}
 const from=route;
 setTimeout(()=>{
  navDrag=null;app.classList.remove('nav-dragging','nav-drag-tab','nav-drag-back','nav-settle');
  if(commit&&route===from&&!mutationPending&&!busy){navQuiet=!navStill();if(g.mode==='back')back();else go(next)}
  // Covers a cancelled swipe, and the case where the app declined to move.
  app.querySelectorAll('.nav-side').forEach(x=>x.remove());const v=$('screenViewport');if(v)v.style.transform='';
 },navStill()?0:250);
}
document.addEventListener('touchend',()=>{if(navDrag&&!navDrag.done)navSettle(true)},{passive:true});
document.addEventListener('touchcancel',()=>{if(navDrag&&!navDrag.done)navSettle(false)},{passive:true});
// Keep a picture of the page being left, so swiping back uncovers it. The last three are enough.
const navBaseGo=go;
go=function(r){
 const depth=trail.length,main=$('mainContent');let snap=null;
 if(navReady()&&navPhone()&&main&&!busy&&!NAV_TABS.includes(r))snap={main:main.cloneNode(true),scroll:$('screenViewport')?.scrollTop||0};
 const out=navBaseGo.apply(this,arguments);
 navSnaps.length=Math.min(navSnaps.length,trail.length);if(trail.length>depth)navSnaps[depth]=snap;if(trail.length>3)navSnaps[trail.length-4]=null;
 return out;
};

/* ---- Said once per phone, because a held tab and a swipe leave no visible trace ----------------------- */
function navTip(){
 if(navTipDone||!navPhone()||route!=='home'||!('ontouchstart' in window))return;navTipDone=true;
 try{if(localStorage.getItem('sf_nav_tip_v1'))return;localStorage.setItem('sf_nav_tip_v1','1')}catch(e){return}
 setTimeout(()=>{if(navSheet||!navReady())return;document.body.insertAdjacentHTML('beforeend','<p class="nav-tip" role="status">Swipe to change tabs. Hold a tab for shortcuts.</p>');const el=document.querySelector('.nav-tip'),off=()=>el.remove();document.addEventListener('pointerdown',off,{once:true,passive:true});setTimeout(off,7000)},1200);
}
const navBaseRender=render;
render=function(){navHeadY=0;navBaseRender();try{navDecorate()}catch(e){console.error('Navigation layer',e)}};
