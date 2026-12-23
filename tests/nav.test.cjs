'use strict';
/* 10.1.81: dock navigation. Runs the built page with the app's own functions and invented league data. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('assets/graphite/nav.css','utf8');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),D=id(1),D2=id(2),S=id(3),ME=id(4),THEM=id(5),OWN=id(6),OPP=id(7),CPU=id(8),GAME=id(9);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function app({role='commissioner',classic=false}={}){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!/CSS stylesheet|Not implemented/.test(e.message))errors.push(e.message)});vc.on('error',(...a)=>errors.push(a.map(String).join(' ')));
 const mine={dynasty_id:D,season_id:S,season_program_id:id(10),team_id:OWN,team_name:'Florida',coach_name:'Corey',person_id:ME,conference:'SEC'};
 const map={user:{id:id(99),email:'fixture@example.invalid'},v_my_dynasties:[{dynasty_id:D,name:'Fixture <League>',role,status:'active',active_season_id:S,active_season_number:2},{dynasty_id:D2,name:'Second League',role:'member',status:'active'}],v_dynasty_seasons:[{dynasty_id:D,season_id:S,season_number:2,status:'active',is_active:true}],v_season_programs:[mine,{...mine,season_program_id:id(11),team_id:OPP,team_name:'West Virginia',coach_name:'Saif',person_id:THEM,conference:'Big 12'}],v_my_programs:[mine],v_program_standings:[],v_coach_career_stats:[{person_id:ME,coach_name:'Corey',wins:3,losses:1}],teams:[{id:OWN,name:'Florida',conference:'SEC'},{id:OPP,name:'West Virginia',conference:'Big 12'},{id:CPU,name:'Texas A&M',conference:'SEC'}],
  v_schedule_entries:[{id:GAME,dynasty_id:D,season_id:S,week_number:1,status:'scheduled',game_type:'conference',team_id:OWN,team_name:'Florida',person_id:ME,opponent_team_id:CPU,opponent_team:'Texas A&M',primary_side:'away',home_away:'away'}],get_dynasty_active_week:1,get_h2h_results:{ready:true,results:[]}};
 const dom=new JSDOM(html,{url:'https://foundry.test/index.html',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
  w.innerWidth=390;w.matchMedia=()=>({matches:true});w.HTMLElement.prototype.scrollIntoView=()=>{};w.HTMLElement.prototype.scrollTo=()=>{};w.HTMLDialogElement.prototype.showModal=()=>{};w.HTMLDialogElement.prototype.close=()=>{};w.AbortController=AbortController;w.WebSocket=class{send(){}close(){}};
  w.localStorage.setItem('cdhq_supabase_session_v1',JSON.stringify({access_token:'fixture',user:map.user}));w.localStorage.setItem('sf_graphite_context_v1',JSON.stringify({dynasty:D}));if(classic)w.localStorage.setItem('sf_look_v1','classic');
  w.fetch=async url=>{const u=new URL(url);let d=map[u.pathname.split('/').at(-1)]??[];if(Array.isArray(d)){const o=Number(u.searchParams.get('offset')||0);d=d.slice(o,o+500)}return {ok:true,text:async()=>JSON.stringify(d)}}}});
 for(let i=0;i<80&&dom.window.eval('busy');i++)await wait(15);await wait(15);
 const w=dom.window,q=s=>w.document.querySelector(s),all=s=>[...w.document.querySelectorAll(s)];
 const fire=(type,x,y,target=q('#mainContent h1')||q('#mainContent'))=>{const e=new w.Event(type,{bubbles:true,cancelable:true});e.touches=type==='touchend'?[]:[{clientX:x,clientY:y}];target.dispatchEvent(e);return e};
 const swipe=async(a,b,target)=>{fire('touchstart',a,400,target);for(let i=1;i<=6;i++)fire('touchmove',a+(b-a)*i/6,400,target);fire('touchend',0,0,target);await wait(20)};
 return {w,q,all,errors,fire,swipe,route:()=>w.eval('route')};
}
test('swipes move between the five tabs in dock order and stop at both ends',async t=>{
 const a=await app();t.after(()=>a.w.close());
 for(const want of ['scores','watch','standings','legacy','legacy']){await a.swipe(300,60);assert.equal(a.route(),want)}
 await a.swipe(60,300);assert.equal(a.route(),'standings');a.w.go('home');await a.swipe(60,300);assert.equal(a.route(),'home');
 assert.equal(a.q('.nav-side'),null);assert.deepEqual(a.errors,[]);
});
test('a page under a tab swipes back one step, and only to the right',async t=>{
 const a=await app();t.after(()=>a.w.close());a.w.openTeam(OWN);a.w.openGame(GAME);
 await a.swipe(300,60);assert.equal(a.route(),'game');await a.swipe(60,300);assert.equal(a.route(),'team');await a.swipe(60,300);assert.equal(a.route(),'home');
});
test('typed work, screen edges and vertical scrolling are never treated as a swipe',async t=>{
 const a=await app();t.after(()=>a.w.close());
 a.w.beginResult(GAME);await a.swipe(60,300);assert.equal(a.route(),'result');a.w.go('office');await a.swipe(60,300);assert.equal(a.route(),'office');
 a.w.go('home');await a.swipe(380,60);assert.equal(a.route(),'home','the browser owns the outer edge');
 a.fire('touchstart',200,500);a.fire('touchmove',204,440);const e=a.fire('touchmove',80,300);a.fire('touchend');assert.equal(e.defaultPrevented,false);assert.equal(a.route(),'home');
});
test('a refresh in the middle of a swipe cancels it and the next swipe works',async t=>{
 const a=await app();t.after(()=>a.w.close());a.fire('touchstart',300,400);a.fire('touchmove',200,400);assert(a.q('#app').classList.contains('nav-dragging'));
 a.w.eval('render()');assert(!a.q('#app').classList.contains('nav-dragging'));await a.swipe(300,60);assert.equal(a.route(),'scores');
});
test('every action the old quick menu had is still offered, and the office only to commissioners',async t=>{
 const a=await app();t.after(()=>a.w.close());a.q('.md-fab').click();
 const names=a.all('.nav-list b').map(b=>b.textContent);
 assert.deepEqual(names,['Enter final score','Add a matchup','Analytics','The Saturday report','Explore the Foundry','Teams & coaches','My Career','League office']);
 assert.equal(a.q('#app').inert,true);a.w.eval('render()');assert.equal(a.w.eval('navSheet'),'menu','a live refresh leaves the menu open');
 a.w.document.dispatchEvent(new a.w.KeyboardEvent('keydown',{key:'Escape'}));assert.equal(a.w.eval('navSheet'),'');assert.equal(a.q('#app').inert,false);
 const m=await app({role:'member'});t.after(()=>m.w.close());m.q('.md-fab').click();assert(!m.all('.nav-list b').some(b=>b.textContent==='League office'));assert(!m.w.navFind('office').length);
});
test('search finds teams, coaches, games and screens, and shows typed text as text',async t=>{
 const a=await app();t.after(()=>a.w.close());const f=q=>[...a.w.navFind(q)].map(h=>h.name);
 assert.equal(f('flor')[0],'Florida');assert.equal(f('saif')[0],'Saif');assert(f('texas').includes('Florida at Texas A&M'));assert.equal(f('trophy')[0],'Trophy room');assert.deepEqual(f('zzz'),[]);
 a.q('.md-fab').click();const i=a.q('.nav-search input');i.value='<b>zz';i.dispatchEvent(new a.w.Event('input'));assert.equal(a.q('.nav-list b'),null);assert.match(a.q('.nav-list').textContent,/<b>zz/);
 i.value='west';i.dispatchEvent(new a.w.Event('input'));i.dispatchEvent(new a.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));assert.equal(a.route(),'team');assert.equal(a.w.eval('selectedTeam'),OPP);
});
test('holding a tab opens the same places as its section rail',async t=>{
 const a=await app();t.after(()=>a.w.close());const names=r=>[...a.w.navShortcuts(r)].map(x=>x.name);
 assert.deepEqual(names('legacy'),['League','My Career','Trophies','Records','Rivalries','Seasons']);assert.deepEqual(names('standings'),['Standings','Top 25','Teams','Analytics']);
 a.w.navHold(a.all('.bottomnav button')[4]);assert.equal(a.all('.nav-hold button').length,6);a.all('.nav-hold button')[3].click();assert.equal(a.route(),'records');assert.equal(a.q('#navLayer .bottomnav'),null);
});
test('the account button opens the drawer with every league, and account stays reachable',async t=>{
 const a=await app();t.after(()=>a.w.close());a.q('.mast .avatar').click();
 assert.equal(a.all('.nav-league').length,2);assert.equal(a.q('.nav-league b').textContent,'Fixture <League>');assert.equal(a.q('.nav-league').getAttribute('aria-current'),'true');
 a.all('.nav-place').at(-1).click();assert.equal(a.route(),'account');assert.equal(a.w.document.documentElement.classList.contains('nav-out'),false);
});
test('the highlight and icons survive a rebuild and Classic keeps its own dock',async t=>{
 const a=await app();t.after(()=>a.w.close());assert(a.q('.bottomnav .on .nav-fill'));a.w.go('legacy');assert.equal(a.q('.bottomnav').style.getPropertyValue('--md-i'),'4');assert(a.q('.bottomnav .on').classList.contains('nav-pop'));assert.equal(a.q('.nav-title-text').textContent,'Legacy');
 const c=await app({classic:true});t.after(()=>c.w.close());assert.equal(c.q('.nav-fill'),null);assert.match(c.q('.mast .avatar').getAttribute('onclick'),/go\('account'\)/);await c.swipe(300,60);assert.equal(c.route(),'home');
});
test('styles are complete, limited to the Glass look, and load last',()=>{
 for(const f of ['matchday','polish','nav']){const t=fs.readFileSync(`assets/graphite/${f}.css`,'utf8').replace(/\/\*[\s\S]*?\*\//g,'');let d=0;for(const c of t){if(c==='{')d++;if(c==='}')d--;assert(d>=0&&d<=2,f+' has an unclosed rule')}assert.equal(d,0,f)}
 assert(fs.readFileSync('tools/build-site.py','utf8').includes("'polish.css','nav.css'"));
 for(const m of css.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/(?:^|[}\n{])\s*([^{}@]+)\{/g)){const s=m[1].trim();if(/^(from|to|[\d.]+%)/.test(s))continue;assert.match(s,/^html[^ ]*(\.md|:not\(\.md\))/,s)}
});
