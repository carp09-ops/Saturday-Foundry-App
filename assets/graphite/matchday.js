/* Matchday Glass — presentation layer (10.2 beta).
   Adds the Matchday stage, the section rail, the quick-action button and the tab highlight on top of
   the existing screens. It never reads or writes league data on its own: every button calls a function
   that already exists (go, openGame, beginResult, openAddGame …). Remove this file and matchday.css from
   tools/build-site.py to return to the Graphite & Crimson presentation. */
const MD_COLORS={'Air Force':'#003087','Akron':'#041E42','Alabama':'#9E1B32','Appalachian State':'#222222','Arizona':'#AB0520','Arizona State':'#8C1D40','Arkansas':'#9D2235','Arkansas State':'#CC092F','Army':'#2C2A29','Auburn':'#0C2340','BYU':'#002E5D','Ball State':'#BA0C2F','Baylor':'#154734','Boise State':'#0033A0','Boston College':'#98002E','Bowling Green':'#FE5000','Buffalo':'#005BBB','California':'#003262','Central Michigan':'#6A0032','Charlotte':'#046A38','Cincinnati':'#E00122','Clemson':'#F56600','Coastal Carolina':'#006F71','Colorado':'#565A5C','Colorado State':'#1E4D2B','Delaware':'#00539F','Duke':'#003087','East Carolina':'#592A8A','Eastern Michigan':'#006633','FIU':'#081E3F','Florida':'#0021A5','Florida Atlantic':'#003366','Florida International':'#081E3F','Florida State':'#782F40','Fresno State':'#DB0032','Georgia':'#BA0C2F','Georgia Southern':'#011E41','Georgia State':'#0039A6','Georgia Tech':'#B3A369','Hawai\'i':'#024731','Houston':'#C8102E','Illinois':'#E84A27','Indiana':'#990000','Iowa':'#2B2B2B','Iowa State':'#C8102E','Jacksonville State':'#CC0000','James Madison':'#450084','Kansas':'#0051BA','Kansas State':'#512888','Kennesaw State':'#B58500','Kent State':'#002664','Kentucky':'#0033A0','LSU':'#461D7C','Liberty':'#0A254E','Louisiana':'#CE181E','Louisiana Tech':'#002F8B','Louisiana-Monroe':'#840029','Louisville':'#AD0000','Marshall':'#00B140','Maryland':'#E03A3E','Memphis':'#003087','Miami':'#F47321','Miami (OH)':'#B61E2E','Michigan':'#00274C','Michigan State':'#18453B','Middle Tennessee':'#0066CC','Minnesota':'#7A0019','Mississippi State':'#660000','Missouri':'#B8860B','Missouri State':'#5E0009','NC State':'#CC0000','Navy':'#00205B','Nebraska':'#E41C38','Nevada':'#003366','New Mexico':'#BA0C2F','New Mexico State':'#8C0B42','North Carolina':'#4B9CD3','North Dakota State':'#0A5640','North Texas':'#00853E','Northern Illinois':'#BA0C2F','Northwestern':'#4E2A84','Notre Dame':'#0C2340','Ohio':'#00694E','Ohio State':'#BB0000','Oklahoma':'#841617','Oklahoma State':'#FF7300','Old Dominion':'#003057','Ole Miss':'#CE1126','Oregon':'#154733','Oregon State':'#DC4405','Penn State':'#041E42','Pittsburgh':'#003594','Purdue':'#9D8346','Rice':'#00205B','Rutgers':'#CC0033','SMU':'#0033A0','Sacramento State':'#043927','Sam Houston':'#F56423','San Diego State':'#A6192E','San Jose State':'#0055A2','South Alabama':'#00205B','South Carolina':'#73000A','South Florida':'#006747','Southern Miss':'#B38600','Southern Mississippi':'#B38600','Stanford':'#8C1515','Syracuse':'#F76900','TCU':'#4D1979','Temple':'#9D2235','Tennessee':'#FF8200','Texas':'#BF5700','Texas A&M':'#500000','Texas State':'#501214','Texas Tech':'#CC0000','Toledo':'#15397F','Troy':'#8A2432','Tulane':'#006747','Tulsa':'#002D72','UAB':'#1E6B52','UCF':'#8F7A3F','UCLA':'#2D68C4','UConn':'#000E2F','UL Monroe':'#840029','UMass':'#881C1C','UNLV':'#CF0A2C','USC':'#990000','UTEP':'#FF8200','UTSA':'#F15A22','Utah':'#CC0000','Utah State':'#0F2439','Vanderbilt':'#866D4B','Virginia':'#232D4B','Virginia Tech':'#630031','Wake Forest':'#9E7E38','Washington':'#4B2E83','Washington State':'#981E32','West Virginia':'#002855','Western Kentucky':'#C60C30','Western Michigan':'#6C4023','Wisconsin':'#C5050C','Wyoming':'#492F24'};
function mdColor(id){const t=teamData(id)||{},c=String(t.primary_color||'');if(/^#[0-9a-f]{6}$/i.test(c))return c;return MD_COLORS[t.name]||'#3a4152'}
function mdCoached(){return (model.programs||[]).filter(p=>p.person_id&&p.team_id).map(p=>p.team_id)}
function mdLeague(){const mine=season?myTeam():null,ids=[mine,...mdCoached().filter(x=>x!==mine)].filter(Boolean).slice(0,3);return ids.length>2?{mode:'trio',teams:ids}:ids.length===2?{mode:'duo',teams:ids,badge:''}:ids.length?{mode:'solo',teams:ids}:{mode:'brand',teams:[]}}
function mdGame(g){return g&&!g.is_bye&&g.homeId&&g.awayId?{mode:'duo',teams:[g.awayId,g.homeId],badge:g.final?'FINAL':'AT',game:g}:null}
function mdFeatured(){const mine=myTeam();if(!mine)return null;const gs=teamGames(mine).filter(g=>!g.is_bye);return gs.find(g=>num(g.week_number)===num(week))||gs.find(g=>!g.final)||gs.filter(g=>g.final).at(-1)||null}
function mdMarquee(){const gs=games().filter(g=>!g.is_bye&&num(g.week_number)===num(week)&&g.homeId&&g.awayId);if(!gs.length)return null;const rk=(g,id)=>{const r=displayRank(g,id);return r?26-r:0};return gs.map(g=>({g,s:rk(g,g.homeId)+rk(g,g.awayId)+(rk(g,g.homeId)&&rk(g,g.awayId)?20:0)+(mdCoached().includes(g.homeId)||mdCoached().includes(g.awayId)?3:0)})).sort((a,b)=>b.s-a.s)[0].g}
function mdContext(){
 if(!dynasty||!season)return {mode:'brand',teams:[]};
 const solo=id=>id?{mode:'solo',teams:[id]}:mdLeague();
 switch(route){
  case'home':return mdGame(mdFeatured())||solo(myTeam());
  case'game':return mdGame(games().find(g=>g.id===selectedGame))||mdLeague();
  case'result':case'resultreview':return mdGame(games().find(g=>g.id===resultDraft?.gameId))||mdLeague();
  case'scores':return mdGame(mdMarquee())||mdLeague();
  case'team':return solo(selectedTeam);
  case'coach':case'career':return solo((model.programs||[]).find(p=>p.person_id===selectedCoach)?.team_id);
  case'mycareer':case'selectteam':case'claimreview':case'addgame':return solo(myTeam());
  case'watch':{const live=(model.programs||[]).find(p=>p.person_id&&liveRowFor(p.person_id));if(live){const g=teamGames(live.team_id).find(g=>!g.is_bye&&num(g.week_number)===num(week));return {...(mdGame(g)||solo(live.team_id)),live:true}}return mdLeague()}
  case'standings':case'analysis':return solo(myTeam());
  case'rankings':{const p=typeof latestPoll==='function'?latestPoll():null;if(p){const top=[...p.entries()].sort((a,b)=>a[1]-b[1])[0];if(top){const t=(model.teams||[]).find(t=>String(t.id)===String(top[0]));if(t)return solo(t.id)}}return mdLeague()}
  case'leagues':case'joinleague':case'createleague':return {mode:'brand',teams:[]};
  default:return mdLeague()}
}
const MD_RAILS=[
 {routes:['standings','rankings','teams','analysis','intelligence'],tab:'standings',items:[['Standings','standings'],['Top 25','rankings'],['Teams','teams'],['Analysis','analysis'],['Power','intelligence']]},
 {routes:['legacy','mycareer','trophies','records','rivalries','seasons'],tab:'legacy',items:[['League','legacy'],['My Career','mycareer'],['Trophies','trophies'],['Records','records'],['Rivalries','rivalries'],['Seasons','seasons']]}
];
const MD_TAB_OF={team:'standings',coach:'legacy',career:'legacy',seasonarchive:'legacy',result:'scores',resultreview:'scores',addgame:'scores',stories:'home',article:'home',explore:'home',market:'home'};
function mdRail(){const r=MD_RAILS.find(r=>r.routes.includes(route));if(!r)return '';return `<nav class="md-rail" aria-label="Section">${r.items.filter(([,to])=>routes.has(to)).map(([n,to])=>`<button class="${route===to?'on':''}" ${route===to?'aria-current="page"':''} onclick="go('${to}')">${esc(n)}</button>`).join('')}</nav>`}
function mdChips(ctx){
 const g=ctx.game,out=[];
 if(g){const ra=record(g.awayId),rh=record(g.homeId);if(route!=='home')out.push(esc(g.week_label||'Week '+g.week_number));if(ra.gp||rh.gp)out.push(esc(`${ra.w}–${ra.l} · ${rh.w}–${rh.l}`));if(g.projected_network)out.push(esc(g.projected_network));if(g.final&&g.overtime)out.push('OT')}
 else if(ctx.mode==='solo'){const t=ctx.teams[0],r=record(t),p=program(t),nm=route==='team'?'':(teamData(t)?.name||'')+' ';if(r.gp)out.push(esc(`${nm}${r.w}–${r.l}`));if(p?.conference)out.push(esc(p.conference));if(p?.coach_name)out.push(esc('Coach '+p.coach_name))}
 return out.map(c=>`<span class="md-chip">${c}</span>`).join('')+(ctx.live?'<span class="md-chip md-live">● Live</span>':'');
}
function mdHomeHeadline(ctx){
 const g=ctx.game,mine=myTeam();if(!g||!mine)return '';
 const away=g.awayId===mine,me=away?g.awayId:g.homeId,them=away?g.homeId:g.awayId,rk=id=>{const r=displayRank(g,id);return r?`<small>#${r}</small> `:''},name=id=>esc(id===g.awayId?g.away:g.home),pts=id=>g.final?` <b>${esc(id===g.awayId?g.a:g.h)}</b>`:'';
 const won=g.final&&num(away?g.a:g.h)>num(away?g.h:g.a);
 const status=g.final?`Week ${esc(g.week_number)} · Final${g.overtime?' · OT':''} · ${won?'Win':'Loss'}`:`Week ${esc(g.week_number)} · Your next game`;
 return `<div class="md-kicker">${status}</div><button class="md-headline" onclick="openGame('${uid(g.id)}')" aria-label="Open game details"><span>${rk(me)}${name(me)}${pts(me)}</span><span class="md-dim">${g.final?'':(away?'at ':'vs ')}${rk(them)}${name(them)}${pts(them)}</span></button>`;
}
function mdStage(main){
 const ctx=mdContext(),stage=document.createElement('section');
 const cols=ctx.teams.map(mdColor);
 stage.className=`md-stage md-${ctx.mode}${route==='home'?' md-tall':''}`;
 stage.style.setProperty('--c1',cols[0]||'#c72d40');stage.style.setProperty('--c2',cols[1]||cols[0]||'#1f8f55');stage.style.setProperty('--c3',cols[2]||cols[1]||cols[0]||'#5b3fd0');
 const art=ctx.mode==='brand'?`<img class="md-brandmark" src="${BRAND_ASSET}foundry-shield.webp" alt="">`:ctx.teams.map((id,i)=>`<span class="md-logo md-l${i+1}">${logo(id)}</span>`).join('')+(ctx.mode==='duo'&&ctx.badge?`<span class="md-vs">${esc(ctx.badge==='FINAL'?'F':ctx.badge)}</span>`:'');
 stage.innerHTML=`<div class="md-art" aria-hidden="true">${art}</div><div class="md-fade" aria-hidden="true"></div><div class="md-copy"></div>`;
 const copy=stage.querySelector('.md-copy');
 // The page's own eyebrow, title and intro move into the stage so every screen keeps its words.
 const lead=[];let n=main.firstElementChild;
 while(n&&n.matches('.crumb,.notice,.archive-banner,.welcome-line,.postseason-banner'))n=n.nextElementSibling;
 let host=n,src=null;if(host&&!host.matches('.eyebrow,h1')){const h=host.querySelector(':scope > h1, :scope > * > h1');if(h){src=h.parentElement;n=src.firstElementChild;while(n&&!n.matches('.eyebrow,h1'))n=n.nextElementSibling}}
 while(n&&lead.length<3&&(n.matches('.eyebrow')||n.tagName==='H1'||(n.matches('p.muted')&&lead.some(x=>x.tagName==='H1')))){lead.push(n);n=n.nextElementSibling}
 if(src&&host.matches('.team-header'))host.classList.add('md-emptied');
 if(!lead.length&&host){const sh=host.matches('.sectionhead')?host:host.querySelector(':scope > .sectionhead:first-child'),h2=sh?.querySelector('h2');if(h2){copy.insertAdjacentHTML('beforeend',`<div class="eyebrow">${esc(dynasty?.name||'Saturday Foundry')}</div><h1>${esc(h2.textContent)}</h1>`);if(!sh.querySelector('button'))sh.classList.add('md-emptied')}}
 const home=route==='home'?mdHomeHeadline(ctx):'';
 if(home){copy.insertAdjacentHTML('beforeend',home);lead.forEach(el=>{el.classList.add('md-quiet');copy.appendChild(el)})}
 else lead.forEach(el=>copy.appendChild(el));
 const chips=mdChips(ctx);if(chips)copy.insertAdjacentHTML('beforeend',`<div class="md-chips">${chips}</div>`);
 const pick=main.querySelector(':scope > .welcome-line');if(pick){pick.classList.add('md-pick');copy.appendChild(pick)}
 const crumb=main.querySelector(':scope > .crumb');if(crumb){crumb.classList.add('md-crumb');stage.appendChild(crumb)}
 main.insertBefore(stage,main.firstChild);
 const rail=mdRail();if(rail)stage.insertAdjacentHTML('afterend',rail);
 if(rail){const set=MD_RAILS.find(r=>r.routes.includes(route)).routes;main.querySelectorAll('.filterbar').forEach(f=>{const bs=[...f.querySelectorAll('button')];if(bs.length&&bs.every(x=>{const m=/^go\('(\w+)'\)$/.exec(x.getAttribute('onclick')||'');return m&&set.includes(m[1])}))f.classList.add('md-dup')})}
 main.querySelector('.md-rail .on')?.scrollIntoView?.({block:'nearest',inline:'center'});
 if(route==='office'){const heads=[...main.querySelectorAll('.sectionhead h2')].filter(h=>!h.closest('.md-emptied'));if(heads.length>2){heads.forEach((h,i)=>{h.closest('.sectionhead').id='md-sec-'+i});stage.insertAdjacentHTML('afterend',`<nav class="section-jumps md-jumps" aria-label="Office sections">${heads.map((h,i)=>`<button onclick="mdJump('md-sec-${i}')">${esc(h.textContent)}</button>`).join('')}</nav>`)}}
}
let mdFabOpen=false,mdLastRoute='';
function mdJump(id){document.getElementById(id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}
function mdToggleFab(force){mdFabOpen=typeof force==='boolean'?force:!mdFabOpen;const f=document.querySelector('.md-fab'),m=document.querySelector('.md-menu');if(f){f.classList.toggle('open',mdFabOpen);f.setAttribute('aria-expanded',String(mdFabOpen))}if(m)m.classList.toggle('open',mdFabOpen)}
function mdAct(fn){mdToggleFab(false);fn()}
function mdFab(app){
 const mine=myTeam(),mineGame=mine?teamGames(mine).find(g=>typeof scoreEntryAllowed==='function'&&scoreEntryAllowed(g)):null,items=[];
 if(mineGame)items.push(['Enter final score',`mdAct(()=>beginResult('${uid(mineGame.id)}'))`,'scores']);
 if(mine&&typeof activeSeason==='function'&&activeSeason()&&typeof openAddGame==='function')items.push(['Add a matchup','mdAct(()=>openAddGame())','scores']);
 items.push(['The Saturday report',"mdAct(()=>go('stories'))",'bell'],['Explore the Foundry',"mdAct(()=>go('explore'))",'search'],['Teams & coaches',"mdAct(()=>go('teams'))",'teams'],['My Career',"mdAct(()=>go('mycareer'))",'legacy']);
 if(typeof canManage==='function'&&canManage())items.push(['League office',"mdAct(()=>go('office'))",'standings']);
 app.insertAdjacentHTML('beforeend',`<div class="md-menu${mdFabOpen?' open':''}" role="menu" aria-label="Quick actions">${items.filter(i=>routes.has(i[1].match(/go\('(\w+)'\)/)?.[1]||'home')).map(([n,a,i])=>`<button role="menuitem" onclick="${a}">${ico(i)}<span>${esc(n)}</span></button>`).join('')}</div><button class="md-fab${mdFabOpen?' open':''}" onclick="mdToggleFab()" aria-expanded="${mdFabOpen}" aria-label="Quick actions"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>`);
}
function mdTabs(){
 document.querySelectorAll('.bottomnav,.desktopnav').forEach(nav=>{
  const bs=[...nav.querySelectorAll('button')];let i=bs.findIndex(b=>b.classList.contains('on'));
  const want=MD_TAB_OF[route]||MD_RAILS.find(r=>r.routes.includes(route))?.tab;
  if(want){const j=bs.findIndex(b=>(b.getAttribute('onclick')||'').includes(`'${want}'`));if(j>=0&&j!==i){bs[i]?.classList.remove('on');bs[j].classList.add('on');i=j}}
  nav.style.setProperty('--md-n',bs.length||1);nav.style.setProperty('--md-i',Math.max(i,0));nav.classList.toggle('md-none',i<0);
 });
}
function mdDecorate(){
 const app=$('app'),main=$('mainContent');if(!app||!main)return;
 const signedIn=!!session()?.access_token,ready=signedIn&&!busy&&!loadError;
 document.documentElement.classList.add('md');
 app.classList.toggle('md-ready',ready);
 app.classList.toggle('md-scrolled',($('screenViewport')?.scrollTop||0)>150);
 if(ready&&!main.querySelector('.md-stage'))mdStage(main);
 if(ready&&season&&!app.querySelector('.md-fab'))mdFab(app);
 mdTabs();
 if(mdLastRoute!==route){mdLastRoute=route;mdFabOpen=false;main.classList.add('md-enter')}
}
const mdBaseRender=render;
render=function(){mdBaseRender();try{mdDecorate()}catch(e){console.error('Matchday layer',e)}};
document.addEventListener('pointermove',e=>{const s=e.target.closest?.('.md-stage');if(!s||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const r=s.getBoundingClientRect();s.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5).toFixed(3));s.style.setProperty('--my',((e.clientY-r.top)/r.height-.5).toFixed(3))},{passive:true});
document.addEventListener('scroll',e=>{if(e.target?.id==='screenViewport')$('app')?.classList.toggle('md-scrolled',e.target.scrollTop>150)},{capture:true,passive:true});
document.addEventListener('click',e=>{if(mdFabOpen&&!e.target.closest?.('.md-fab,.md-menu'))mdToggleFab(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mdFabOpen)mdToggleFab(false)});
