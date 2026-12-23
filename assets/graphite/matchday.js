/* Matchday Glass — presentation layer (10.2 beta).
   Adds the Matchday stage, the section rail, the quick-action button and the tab highlight on top of
   the existing screens. It never reads or writes league data on its own: every button calls a function
   that already exists (go, openGame, beginResult, openAddGame …). Remove this file and matchday.css from
   tools/build-site.py to return to the Graphite & Crimson presentation. */
const MD_LOOK_KEY='sf_look_v1';
function mdClassic(){try{return localStorage.getItem(MD_LOOK_KEY)==='classic'}catch(e){return false}}
function mdApplyLook(){const c=mdClassic();document.documentElement.classList.toggle('md',!c);document.querySelector('meta[name="theme-color"]')?.setAttribute('content',c?'#24262B':'#0A0F1C')}
function mdSetLook(v){try{if(v==='classic')localStorage.setItem(MD_LOOK_KEY,'classic');else localStorage.removeItem(MD_LOOK_KEY)}catch(e){}mdApplyLook();render()}
function mdLookControl(main){if(main.querySelector('.md-look'))return;const c=mdClassic(),b=(v,n,on)=>`<button class="${on?'sel':''}" aria-pressed="${on}" onclick="mdSetLook('${v}')">${n}</button>`;const html=`<section class="md-look"><div class="sectionhead"><h2>Appearance</h2></div><div class="filterbar">${b('glass','Matchday Glass',!c)}${b('classic','Classic',c)}</div><p class="muted">Saved on this device only. Classic is the Graphite &amp; Crimson look.</p></section>`;const foot=main.querySelector(':scope > .footer');if(foot)foot.insertAdjacentHTML('beforebegin',html);else main.insertAdjacentHTML('beforeend',html)}
mdApplyLook();
const MD_COLORS={'Air Force':'#003087','Akron':'#041E42','Alabama':'#9E1B32','Appalachian State':'#222222','Arizona':'#AB0520','Arizona State':'#8C1D40','Arkansas':'#9D2235','Arkansas State':'#CC092F','Army':'#2C2A29','Auburn':'#0C2340','BYU':'#002E5D','Ball State':'#BA0C2F','Baylor':'#154734','Boise State':'#0033A0','Boston College':'#98002E','Bowling Green':'#FE5000','Buffalo':'#005BBB','California':'#003262','Central Michigan':'#6A0032','Charlotte':'#046A38','Cincinnati':'#E00122','Clemson':'#F56600','Coastal Carolina':'#006F71','Colorado':'#565A5C','Colorado State':'#1E4D2B','Delaware':'#00539F','Duke':'#003087','East Carolina':'#592A8A','Eastern Michigan':'#006633','FIU':'#081E3F','Florida':'#0021A5','Florida Atlantic':'#003366','Florida International':'#081E3F','Florida State':'#782F40','Fresno State':'#DB0032','Georgia':'#BA0C2F','Georgia Southern':'#011E41','Georgia State':'#0039A6','Georgia Tech':'#B3A369','Hawai\'i':'#024731','Houston':'#C8102E','Illinois':'#E84A27','Indiana':'#990000','Iowa':'#2B2B2B','Iowa State':'#C8102E','Jacksonville State':'#CC0000','James Madison':'#450084','Kansas':'#0051BA','Kansas State':'#512888','Kennesaw State':'#B58500','Kent State':'#002664','Kentucky':'#0033A0','LSU':'#461D7C','Liberty':'#0A254E','Louisiana':'#CE181E','Louisiana Tech':'#002F8B','Louisiana-Monroe':'#840029','Louisville':'#AD0000','Marshall':'#00B140','Maryland':'#E03A3E','Memphis':'#003087','Miami':'#F47321','Miami (OH)':'#B61E2E','Michigan':'#00274C','Michigan State':'#18453B','Middle Tennessee':'#0066CC','Minnesota':'#7A0019','Mississippi State':'#660000','Missouri':'#B8860B','Missouri State':'#5E0009','NC State':'#CC0000','Navy':'#00205B','Nebraska':'#E41C38','Nevada':'#003366','New Mexico':'#BA0C2F','New Mexico State':'#8C0B42','North Carolina':'#4B9CD3','North Dakota State':'#0A5640','North Texas':'#00853E','Northern Illinois':'#BA0C2F','Northwestern':'#4E2A84','Notre Dame':'#0C2340','Ohio':'#00694E','Ohio State':'#BB0000','Oklahoma':'#841617','Oklahoma State':'#FF7300','Old Dominion':'#003057','Ole Miss':'#CE1126','Oregon':'#154733','Oregon State':'#DC4405','Penn State':'#041E42','Pittsburgh':'#003594','Purdue':'#9D8346','Rice':'#00205B','Rutgers':'#CC0033','SMU':'#0033A0','Sacramento State':'#043927','Sam Houston':'#F56423','San Diego State':'#A6192E','San Jose State':'#0055A2','South Alabama':'#00205B','South Carolina':'#73000A','South Florida':'#006747','Southern Miss':'#B38600','Southern Mississippi':'#B38600','Stanford':'#8C1515','Syracuse':'#F76900','TCU':'#4D1979','Temple':'#9D2235','Tennessee':'#FF8200','Texas':'#BF5700','Texas A&M':'#500000','Texas State':'#501214','Texas Tech':'#CC0000','Toledo':'#15397F','Troy':'#8A2432','Tulane':'#006747','Tulsa':'#002D72','UAB':'#1E6B52','UCF':'#8F7A3F','UCLA':'#2D68C4','UConn':'#000E2F','UL Monroe':'#840029','UMass':'#881C1C','UNLV':'#CF0A2C','USC':'#990000','UTEP':'#FF8200','UTSA':'#F15A22','Utah':'#CC0000','Utah State':'#0F2439','Vanderbilt':'#866D4B','Virginia':'#232D4B','Virginia Tech':'#630031','Wake Forest':'#9E7E38','Washington':'#4B2E83','Washington State':'#981E32','West Virginia':'#002855','Western Kentucky':'#C60C30','Western Michigan':'#6C4023','Wisconsin':'#C5050C','Wyoming':'#492F24'};
const mdHex=c=>/^#[0-9a-f]{6}$/i.test(String(c||''))?String(c):'';
const mdRgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
// A stage colour must carry white text: not near-black, not near-white.
const mdUsable=c=>{if(!c)return false;const v=mdRgb(c);return Math.max(...v)>=56&&Math.min(...v)<=170};
const mdFar=(a,b)=>{const x=mdRgb(a),y=mdRgb(b);return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])};
const mdShade=(c,k)=>'#'+mdRgb(c).map(v=>Math.max(0,Math.min(255,Math.round(v*k+(k>1?40:0)))).toString(16).padStart(2,'0')).join('');
function mdPalette(id){const t=teamData(id)||{};return [mdHex(t.primary_color)||MD_COLORS[t.name]||'',mdHex(t.secondary_color)].filter(mdUsable)}
function mdColor(id){const t=teamData(id)||{},p=mdHex(t.primary_color);return mdPalette(id)[0]||(p&&Math.min(...mdRgb(p))<=215?mdShade(p,1.3):'')||'#3a4152'}
// Two teams in near-identical colours get the alternate colour of one of them so the split still reads.
function mdColors(ids){const cols=ids.map(mdColor);if(ids.length===2&&mdFar(cols[0],cols[1])<80){const a=mdPalette(ids[0]).find(c=>mdFar(c,cols[1])>=80),b=mdPalette(ids[1]).find(c=>mdFar(c,cols[0])>=80);if(a)cols[0]=a;else if(b)cols[1]=b;else cols[1]=mdShade(cols[1],.45)}return cols}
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
  case'analytics':{if(anView==='coach')return solo(anTeamOf(anCoach));if(anView==='compare'){const t=anPair.map(p=>p&&anTeamOf(p)).filter(Boolean);if(t.length===2&&t[0]!==t[1])return {mode:'duo',teams:t,badge:'VS'}}return mdLeague()}
  case'rankings':{const p=typeof latestPoll==='function'?latestPoll():null;if(p){const top=[...p.entries()].sort((a,b)=>a[1]-b[1])[0];if(top){const t=(model.teams||[]).find(t=>String(t.id)===String(top[0]));if(t)return solo(t.id)}}return mdLeague()}
  case'legacy':{const t=throneState();return {mode:'throne',teams:t.held&&t.teamId?[t.teamId]:[]}}
  case'leagues':case'joinleague':case'createleague':return {mode:'brand',teams:[]};
  default:return mdLeague()}
}
const MD_RAILS=[
 {routes:['standings','rankings','teams','analytics','analysis','intelligence'],tab:'standings',items:[['Standings','standings'],['Top 25','rankings'],['Teams','teams'],['Analytics','analytics']]},
 {routes:['legacy','mycareer','trophies','records','rivalries','seasons'],tab:'legacy',items:[['League','legacy'],['My Career','mycareer'],['Trophies','trophies'],['Records','records'],['Rivalries','rivalries'],['Seasons','seasons']]}
];
const MD_TAB_OF={team:'standings',coach:'legacy',career:'legacy',seasonarchive:'legacy',result:'scores',resultreview:'scores',addgame:'scores',stories:'home',article:'home',explore:'home',market:'home'};
function mdRail(){const r=MD_RAILS.find(r=>r.routes.includes(route));if(!r)return '';return `<nav class="md-rail" aria-label="Section">${r.items.filter(([,to])=>routes.has(to)).map(([n,to])=>`<button class="${route===to?'on':''}" ${route===to?'aria-current="page"':''} onclick="go('${to}')">${esc(n)}</button>`).join('')}</nav>`}
function mdChips(ctx){
 const g=ctx.game,out=[];
 if(g){const ra=record(g.awayId),rh=record(g.homeId);if(route!=='home')out.push(esc(g.week_label||'Week '+g.week_number));if(ra.gp||rh.gp)out.push(esc(`${ra.w}–${ra.l} · ${rh.w}–${rh.l}`));if(route==='home'&&!g.final&&kickoffTime(g))out.push(esc(kickoffTime(g)));if(g.projected_network)out.push(esc(g.projected_network));else if(route==='home'&&networkShort(g))out.push(esc(networkShort(g)));if(g.final&&g.overtime)out.push('OT');const lv=liveScoreFor(g);if(lv)out.push(`<span class="md-live-score">● ${esc(lv.away_score)}–${esc(lv.home_score)}${livePeriod(lv)?' · '+esc(livePeriod(lv)):''}</span>`)}
 else if(ctx.mode==='solo'){const t=ctx.teams[0],r=record(t),p=program(t),nm=route==='team'?'':(teamData(t)?.name||'')+' ';if(r.gp)out.push(esc(`${nm}${r.w}–${r.l}`));if(p?.conference)out.push(esc(p.conference));if(p?.coach_name)out.push(esc('Coach '+p.coach_name))}
 return out.map(c=>`<span class="md-chip">${c}</span>`).join('')+(ctx.live?'<span class="md-chip md-live">● Live</span>':'');
}
function mdHomeHeadline(ctx){
 const g=ctx.game,mine=myTeam();if(!g||!mine)return '';
 const away=g.awayId===mine,me=away?g.awayId:g.homeId,them=away?g.homeId:g.awayId,rk=id=>{const r=displayRank(g,id);return r?`<small>#${r}</small> `:''},name=id=>esc(id===g.awayId?g.away:g.home)+(id&&id===model.defendingTeamId?' <i class="md-hero-crown" role="img" aria-label="Defending national champion"></i>':''),pts=id=>g.final?` <b>${esc(id===g.awayId?g.a:g.h)}</b>`:'';
 const won=g.final&&num(away?g.a:g.h)>num(away?g.h:g.a);
 const idle=!g.final&&num(g.week_number)!==num(week),status=g.final?`Week ${esc(g.week_number)} · Final${g.overtime?' · OT':''} · ${won?'Win':'Loss'}`:idle?`Week ${esc(week)} · Bye week · Next up, week ${esc(g.week_number)}`:`Week ${esc(g.week_number)} · Your next game`;
 return `<div class="md-kicker">${status}</div><button class="md-headline" onclick="openGame('${uid(g.id)}')" aria-label="Open game details"><span>${rk(me)}${name(me)}${pts(me)}</span><span class="md-dim">${g.final?'':(away?'at ':'vs ')}${rk(them)}${name(them)}${pts(them)}</span></button>`;
}
// The Home stage already names both teams, their records and the score, so the card below it for the
// same game keeps only what the stage does not show: the line, the score button and the details link.
function mdFoldCard(main,g){
 const c=main.querySelector('.sports-card'),open=c?.querySelector('.match-open');
 if(open&&uid(g.id)&&(open.getAttribute('onclick')||'').includes(uid(g.id)))c.classList.add('md-folded');
}
// Shared markup spells a few labels in capitals for Classic; the Glass look reads them in sentence case.
const MD_LABELS={'UPCOMING':'Upcoming','FINAL':'Final','YOUR TEAM':'Your team','LEAD STORY':'Lead story','THE SATURDAY REPORT':'The Saturday report','A PROGRAM IS WAITING':'A program is waiting','STATEMENT WIN':'Statement win','USER SHOWDOWN':'User showdown','POLL WATCH':'Poll watch','EXTRA FOOTBALL':'Extra football','FINAL WHISTLE':'Final whistle','NEXT UP':'Next up','PLAYOFF RESULT':'Playoff result','BOWL RESULT':'Bowl result','EVERY LEAGUE. EVERY EDITION.':'Every league. Every edition.','WEEK':'Week','FOUNDRY':'Foundry','TEAM':'Team','CONF':'Conf','OVERALL':'Overall','STREAK':'Streak'};
const MD_LABEL_RE=new RegExp('\\b('+Object.keys(MD_LABELS).sort((a,b)=>b.length-a.length).join('|').replace(/\./g,'\\.')+')(?![A-Za-z])','g');
function mdSentence(main){
 main.querySelectorAll('.cardmeta span,.eyebrow,.career-identity *,.report-score small,.report-score span,.report-art *,.table th,.table-team small,.report-edition,.report-edition *,.report-status small,.game-status,.cfp-match-label *').forEach(el=>el.childNodes.forEach(n=>{if(n.nodeType===3){const t=n.nodeValue.replace(MD_LABEL_RE,m=>MD_LABELS[m]);if(t!==n.nodeValue)n.nodeValue=t}}));
}
function mdStage(main){
 const ctx=mdContext(),stage=document.createElement('section');
 const cols=mdColors(ctx.teams);
 stage.className=`md-stage md-${ctx.mode}${route==='home'?' md-tall':''}`;
 stage.style.setProperty('--c1',cols[0]||'#c72d40');stage.style.setProperty('--c2',cols[1]||cols[0]||'#1f8f55');stage.style.setProperty('--c3',cols[2]||cols[1]||cols[0]||'#5b3fd0');
 const art=ctx.mode==='throne'?'':ctx.mode==='brand'?`<img class="md-brandmark" src="${BRAND_ASSET}foundry-shield.webp" alt="">`:ctx.teams.map((id,i)=>`<span class="md-logo md-l${i+1}">${logo(id)}</span>`).join('')+(ctx.mode==='duo'&&ctx.badge?`<span class="md-vs">${esc(ctx.badge==='FINAL'?'F':ctx.badge)}</span>`:'');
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
 if(home)mdFoldCard(main,ctx.game);
 if(home){copy.insertAdjacentHTML('beforeend',home);lead.forEach(el=>{el.classList.add('md-quiet');copy.appendChild(el)})}
 else lead.forEach(el=>copy.appendChild(el));
 // Legacy: the throne is the stage. Its scene and words move up from the page body.
 const throne=ctx.mode==='throne'?main.querySelector(':scope > .throne-card'):null;
 if(throne){stage.classList.toggle('vacant',!ctx.teams.length);stage.querySelector('.md-art').append(...throne.querySelector('.throne-scene').childNodes);lead.forEach(el=>el.classList.add('md-quiet'));copy.append(throne.querySelector('.throne-copy'));throne.remove()}
 const chips=mdChips(ctx);if(chips)copy.insertAdjacentHTML('beforeend',`<div class="md-chips">${chips}</div>`);
 const pick=main.querySelector(':scope > .welcome-line');if(pick){pick.classList.add('md-pick');copy.appendChild(pick)}
 const crumb=main.querySelector(':scope > .crumb');if(crumb){crumb.classList.add('md-crumb');stage.appendChild(crumb)}
 main.insertBefore(stage,main.firstChild);
 const rail=mdRail();if(rail)stage.insertAdjacentHTML('afterend',rail);
 if(rail){const set=MD_RAILS.find(r=>r.routes.includes(route)).routes;main.querySelectorAll('.filterbar').forEach(f=>{const bs=[...f.querySelectorAll('button')];if(bs.length&&bs.every(x=>{const m=/^go\('(\w+)'\)$/.exec(x.getAttribute('onclick')||'');return m&&set.includes(m[1])}))f.classList.add('md-dup')})}
 main.querySelector('.md-rail .on')?.scrollIntoView?.({block:'nearest',inline:'center'});

 if(route==='office'&&mdManager()){stage.insertAdjacentHTML('afterend',`<section class="md-inbox" aria-label="Needs attention">${mdInboxHtml(mdInboxItems())}</section>`);mdRollover(main)}
 if(route==='result'&&resultDraft?.mdCandidate)mdCandidateNote(main);
 if(route==='office'){const heads=[...main.querySelectorAll('.sectionhead h2')].filter(h=>!h.closest('.md-emptied'));if(heads.length>2){heads.forEach((h,i)=>{h.closest('.sectionhead').id='md-sec-'+i});(main.querySelector('.md-inbox')||stage).insertAdjacentHTML('afterend',`<nav class="section-jumps md-jumps" aria-label="Office sections">${heads.map((h,i)=>`<button onclick="mdJump('md-sec-${i}')">${esc(h.textContent)}</button>`).join('')}</nav>`)}}
}
let mdFabOpen=false,mdLastRoute='';
/* Commissioner inbox. Built only from data the app has already loaded plus a read of stream-detected
   finals. Every action opens an existing screen or form; nothing here writes to the league. */
let mdCand={key:'',rows:[],at:0,busy:false},mdRollStep=1;
const mdManager=()=>typeof canManage==='function'&&canManage()&&!!dynasty;
const mdCoachName=id=>(model.programs||[]).find(p=>String(p.person_id)===String(id))?.coach_name||'a coach';
function mdLoadCandidates(){
 if(!mdManager()||typeof read!=='function')return;
 const key=String(dynasty.dynasty_id);
 if(mdCand.busy||(mdCand.key===key&&Date.now()-mdCand.at<60000))return;
 mdCand.busy=true;
 read('stream_score_candidates','dynasty_id=eq.'+encodeURIComponent(key)+'&accepted_at=is.null&order=captured_at.desc&limit=20','id,game_id,person_id,season_id,week_number,home_score,away_score,overtime,evidence,stream_url,captured_at')
  .then(rows=>{mdCand={key,rows:Array.isArray(rows)?rows:[],at:Date.now(),busy:false};mdInboxPaint()})
  .catch(()=>{mdCand={key,rows:[],at:Date.now(),busy:false}});
}
function mdInboxItems(){
 if(!mdManager()||!season||typeof activeSeason!=='function'||!activeSeason())return [];
 const out=[],listed=new Set(),all=new Map(games().filter(g=>!g.is_bye).map(g=>[g.id,g])),coached=new Set(mdCoached().map(String)),nm=g=>`${g.away} at ${g.home}`;
 for(const c of (mdCand.key===String(dynasty.dynasty_id)?mdCand.rows:[])){const g=all.get(c.game_id);if(!g||g.final||String(c.season_id)!==String(season.season_id)||listed.has(g.id))continue;listed.add(g.id);
  out.push({tone:'live',count:true,title:`Stream final detected: ${g.away} ${num(c.away_score)}, ${g.home} ${num(c.home_score)}${c.overtime?' (OT)':''}`,sub:`Week ${g.week_number} · from ${mdCoachName(c.person_id)}'s stream · not saved until you review it`,act:'Review',fn:`mdReviewCandidate('${uid(c.id)}')`})}
 for(const v of (typeof h2hMeta==='object'&&h2hMeta?.results||[])){const g=all.get(v.game_id);if(!g||listed.has(g.id))continue;
  if(v.status==='disputed'){listed.add(g.id);out.push({tone:'warn',count:true,title:`Disputed final: ${nm(g)}`,sub:`Week ${g.week_number} · the two coaches reported different scores`,act:'Resolve',fn:`beginCorrection('${uid(g.id)}')`})}
  else if(v.status==='pending'){listed.add(g.id);out.push({tone:'info',title:`Waiting for the second coach: ${nm(g)}`,sub:`Week ${g.week_number} · one coach has reported this game`,act:'Open',fn:`openGame('${uid(g.id)}')`})}}
 const wk=[...all.values()].filter(g=>num(g.week_number)===num(week)&&(coached.has(String(g.homeId))||coached.has(String(g.awayId)))),open=wk.filter(g=>!g.final);
 for(const g of open){if(listed.has(g.id))continue;listed.add(g.id);const who=[g.awayId,g.homeId].filter(id=>coached.has(String(id))).map(id=>program(id)?.coach_name).filter(Boolean).join(' and ');
  out.push({tone:'info',title:`No final yet: ${nm(g)}`,sub:`Week ${g.week_number}${who?' · waiting on '+who:''}`,act:'Enter final',fn:`beginCorrection('${uid(g.id)}')`})}
 if(wk.length&&!open.length)out.push({tone:'go',title:`Week ${num(week)} is complete`,sub:`All ${wk.length} coach game${wk.length===1?' is':'s are'} final`,act:`Set week ${num(week)+1}`,fn:'mdNextWeek()'});
 return out;
}
function mdInboxHtml(items){return `<div class="md-inbox-head"><h2>Needs attention</h2>${items.length?`<span>${items.length}</span>`:''}</div>${items.map(i=>`<div class="md-inbox-row tone-${i.tone}"><div><b>${esc(i.title)}</b><small>${esc(i.sub)}</small></div><button class="secondary" onclick="${i.fn}">${esc(i.act)}</button></div>`).join('')||'<p class="md-clear">All clear. Nothing needs you right now.</p>'}`}
function mdInboxPaint(){
 if(mdClassic())return;
 const items=mdInboxItems(),n=items.filter(i=>i.count).length,btn=document.querySelector('.commish-shortcut');
 if(btn){btn.querySelector('.md-badge')?.remove();if(n)btn.insertAdjacentHTML('beforeend',`<span class="md-badge" aria-label="${n} need review">${n}</span>`)}
 const box=document.querySelector('#mainContent .md-inbox');if(box)box.innerHTML=mdInboxHtml(items);
}
function mdNextWeek(){const f=document.getElementById('activeWeek');if(!f)return;f.value=num(week)+1;f.scrollIntoView({block:'center'});f.focus({preventScroll:true})}
function mdReviewCandidate(id){
 const c=mdCand.rows.find(x=>String(x.id)===String(id)),g=c&&games().find(g=>g.id===c.game_id);
 if(!c||!g||g.final||!mdManager()||typeof beginCorrection!=='function')return;
 beginCorrection(g.id);
 if(resultDraft&&resultDraft.gameId===g.id&&route==='result'){resultDraft.away=String(num(c.away_score));resultDraft.home=String(num(c.home_score));resultDraft.overtime=!!c.overtime;resultDraft.mdCandidate=c.id;render()}
}
function mdCandidateNote(main){
 const c=mdCand.rows.find(x=>String(x.id)===String(resultDraft?.mdCandidate));if(!c||main.querySelector('.md-cand'))return;
 const when=c.captured_at?new Date(c.captured_at).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'',link=/^https:\/\/(www\.)?(twitch\.tv|youtube\.com|youtu\.be)\//i.test(String(c.stream_url||''))?c.stream_url:'';
 const html=`<section class="md-cand"><b>Detected from ${esc(mdCoachName(c.person_id))}'s stream${when?' · '+esc(when):''}</b><p>${esc(c.evidence||'')}</p><p class="muted">The score below is filled in from the stream. Check it, then review and save as usual. Nothing is saved until you confirm.</p><div class="md-cand-acts"><button type="button" class="secondary" onclick="mdCandidateFrame('${uid(c.id)}',this)">Show captured frame</button>${link?`<a class="secondary" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Open stream</a>`:''}</div><div class="md-cand-frame"></div></section>`;
 (main.querySelector('.md-stage')||main.firstElementChild)?.insertAdjacentHTML('afterend',html);
}
function mdCandidateFrame(id,btn){
 const box=btn.closest('.md-cand')?.querySelector('.md-cand-frame');if(!box||!uid(id))return;btn.disabled=true;
 read('stream_score_candidates','id=eq.'+encodeURIComponent(id),'image_data').then(rows=>{let d=String(rows?.[0]?.image_data||'');if(d&&!d.startsWith('data:'))d='data:image/jpeg;base64,'+d;
  if(/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+\/=]+$/.test(d)){const img=new Image();img.alt='Frame captured from the stream';img.src=d;box.replaceChildren(img)}else{box.textContent='The captured frame is not available.';btn.disabled=false}})
  .catch(()=>{box.textContent='Could not load the captured frame.';btn.disabled=false});
}
/* Start next season as three steps over the existing form. The submit button, its checks and its
   confirmation are the existing ones; the steps only arrange and summarise what is already there. */
function mdRollover(main){
 const panel=main.querySelector('#rolloverPanel'),form=panel?.closest('form');if(!form||form.dataset.mdSteps)return;form.dataset.mdSteps='1';form.classList.add('md-wizard');
 const mk=n=>{const d=document.createElement('div');d.className='md-step';d.dataset.step=n;return d},s=[mk(1),mk(2),mk(3)],year=form.querySelector('#rolloverYear');
 [...form.children].forEach(k=>{if(k===panel)s[1].appendChild(k);else if(year&&(k===year||k.matches('label[for="rolloverYear"]')||k.contains(year)))s[0].appendChild(k);else s[2].appendChild(k)});
 s[0].insertAdjacentHTML('beforeend','<p class="muted">Leave the year blank to use the next year automatically.</p>');
 s[1].insertAdjacentHTML('afterbegin','<p class="muted">Choose Stay or Change for every coach. Earlier seasons and career history are kept.</p>');
 s[2].insertAdjacentHTML('afterbegin','<div id="mdRollSummary" class="md-roll-summary"></div>');
 form.insertAdjacentHTML('afterbegin','<ol class="md-steps" aria-label="Steps"><li>Season</li><li>Coaches</li><li>Review</li></ol>');
 form.append(...s);
 form.insertAdjacentHTML('beforeend','<p class="error-message md-step-msg" aria-live="polite"></p><div class="md-step-nav"><button type="button" class="secondary" data-back onclick="mdRollGo(-1,this.form)">Back</button><button type="button" class="primary" data-next onclick="mdRollGo(1,this.form)">Next</button></div>');
 mdRollShow(form);
}
function mdRollShow(form){
 form.querySelectorAll('.md-step').forEach(d=>{d.hidden=Number(d.dataset.step)!==mdRollStep});
 form.querySelectorAll('.md-steps li').forEach((li,i)=>{li.classList.toggle('on',i+1===mdRollStep);li.classList.toggle('done',i+1<mdRollStep);if(i+1===mdRollStep)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current')});
 const back=form.querySelector('[data-back]'),next=form.querySelector('[data-next]');if(back)back.hidden=mdRollStep===1;if(next)next.hidden=mdRollStep===3;
}
function mdRollGo(d,form){
 if(!form)return;const msg=form.querySelector('.md-step-msg'),say=t=>{if(msg)msg.textContent=t};say('');
 if(d>0&&mdRollStep===1){const raw=form.elements.rolloverYear?.value.trim()||'',y=Number(raw);if(raw&&(!Number.isInteger(y)||y<2020||y>2100))return say('Enter a valid four-digit season year.')}
 if(d>0&&mdRollStep===2){const sel=[...form.querySelectorAll('select[data-rollover-coach]')];if(!sel.length)return say('Coach assignments are still loading. Try again in a moment.');if(sel.some(x=>!x.value))return say('Select Stay or Change for every coach.');
  const seen=new Set();for(const x of sel){if(seen.has(x.value))return say('Two coaches cannot take the same program.');seen.add(x.value)}
  const raw=form.elements.rolloverYear?.value.trim()||'',auto=form.elements.rolloverYear?.placeholder||'';
  const rows=sel.map(x=>{const lab=form.querySelector(`label[for="${x.id}"]`)?.textContent||'',who=lab.split(' — ')[0]||'Coach',opt=x.selectedOptions[0]?.textContent||'',stay=/^Stay/.test(opt),team=opt.replace(/^(Stay|Change) · /,'').replace(/ · currently .*$/,'');return `<div class="md-roll-row${stay?'':' move'}"><b>${esc(who)}</b><span>${stay?'Stays at':'Moves to'} ${esc(team)}</span></div>`}).join('');
  const box=form.querySelector('#mdRollSummary');if(box)box.innerHTML=`<div class="md-roll-row head"><b>Season ${num(season?.season_number)+1}</b><span>${esc(raw||(auto?auto+' (automatic)':'Year set automatically'))}</span></div>${rows}<p class="muted">Nothing is created yet. Starting the season asks you to confirm, and this season stays in the archive unchanged.</p>`}
 mdRollStep=Math.max(1,Math.min(3,mdRollStep+d));mdRollShow(form);form.querySelector('.md-steps')?.scrollIntoView({block:'nearest'});
}
function mdJump(id){document.getElementById(id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}
function mdToggleFab(force){mdFabOpen=typeof force==='boolean'?force:!mdFabOpen;const f=document.querySelector('.md-fab'),m=document.querySelector('.md-menu');if(f){f.classList.toggle('open',mdFabOpen);f.setAttribute('aria-expanded',String(mdFabOpen))}if(m)m.classList.toggle('open',mdFabOpen)}
function mdAct(fn){mdToggleFab(false);fn()}
function mdFab(app){
 const mine=myTeam(),mineGame=mine?teamGames(mine).find(g=>typeof scoreEntryAllowed==='function'&&scoreEntryAllowed(g)):null,items=[];
 if(mineGame)items.push(['Enter final score',`mdAct(()=>beginResult('${uid(mineGame.id)}'))`,'scores']);
 if(mine&&typeof activeSeason==='function'&&activeSeason()&&typeof openAddGame==='function')items.push(['Add a matchup','mdAct(()=>openAddGame())','scores']);
 items.push(['Analytics',"mdAct(()=>go('analytics'))",'chart'],['The Saturday report',"mdAct(()=>go('stories'))",'bell'],['Explore the Foundry',"mdAct(()=>go('explore'))",'search'],['Teams & coaches',"mdAct(()=>go('teams'))",'teams'],['My Career',"mdAct(()=>go('mycareer'))",'legacy']);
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
/* Coach profile: the program block gets the Home treatment, a large logo on a team-colour wash. */
function mdCoachFeature(main){
 const card=main.querySelector('.coach-feature'),p=(model.programs||[]).find(p=>p.person_id===selectedCoach);
 if(!card||!p||card.classList.contains('md-program'))return;
 card.classList.add('md-program');card.style.setProperty('--c1',mdColors([p.team_id])[0]||'#c72d40');
}
function mdDecorate(){
 const app=$('app'),main=$('mainContent');if(!app||!main)return;
 const signedIn=!!session()?.access_token,ready=signedIn&&!busy&&!loadError;
 if(ready&&route==='account')mdLookControl(main);
 if(mdClassic()){app.classList.remove('md-ready','md-scrolled');return}
 app.classList.toggle('md-ready',ready);
 app.classList.toggle('md-scrolled',($('screenViewport')?.scrollTop||0)>150);
 if(ready&&!main.querySelector('.md-stage'))mdStage(main);
 if(ready)mdSentence(main);
 if(ready&&route==='coach')mdCoachFeature(main);
 if(ready&&season&&!app.querySelector('.md-fab'))mdFab(app);
 mdTabs();
 if(ready){mdLoadCandidates();mdInboxPaint()}
 if(mdLastRoute!==route){mdLastRoute=route;mdFabOpen=false;if(route!=='office')mdRollStep=1;main.classList.add('md-enter')}
}
const mdBaseRender=render;
render=function(){mdBaseRender();try{mdDecorate()}catch(e){console.error('Matchday layer',e)}};
document.addEventListener('pointermove',e=>{const s=e.target.closest?.('.md-stage');if(!s||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const r=s.getBoundingClientRect();s.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5).toFixed(3));s.style.setProperty('--my',((e.clientY-r.top)/r.height-.5).toFixed(3))},{passive:true});
document.addEventListener('scroll',e=>{if(e.target?.id==='screenViewport')$('app')?.classList.toggle('md-scrolled',e.target.scrollTop>150)},{capture:true,passive:true});
document.addEventListener('click',e=>{if(mdFabOpen&&!e.target.closest?.('.md-fab,.md-menu'))mdToggleFab(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mdFabOpen)mdToggleFab(false)});
