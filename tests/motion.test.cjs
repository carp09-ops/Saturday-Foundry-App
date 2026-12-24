'use strict';
/* 10.1.82: tile motion. Motion belongs to opening a screen; a data refresh must never replay it. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('assets/graphite/motion.css','utf8');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),D=id(1),D2=id(2),S=id(3),ME=id(4),THEM=id(5),OWN=id(6),OPP=id(7),CPU=id(8),GAME=id(9);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function app({role='commissioner',classic=false,still=false}={}){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!/CSS stylesheet|Not implemented/.test(e.message))errors.push(e.message)});vc.on('error',(...a)=>errors.push(a.map(String).join(' ')));
 const mine={dynasty_id:D,season_id:S,season_program_id:id(10),team_id:OWN,team_name:'Florida',coach_name:'Corey',person_id:ME,conference:'SEC'};
 const map={user:{id:id(99),email:'fixture@example.invalid'},v_my_dynasties:[{dynasty_id:D,name:'Fixture <League>',role,status:'active',active_season_id:S,active_season_number:2},{dynasty_id:D2,name:'Second League',role:'member',status:'active'}],v_dynasty_seasons:[{dynasty_id:D,season_id:S,season_number:2,status:'active',is_active:true}],v_season_programs:[mine,{...mine,season_program_id:id(11),team_id:OPP,team_name:'West Virginia',coach_name:'Saif',person_id:THEM,conference:'Big 12'}],v_my_programs:[mine],v_program_standings:[],v_coach_career_stats:[{person_id:ME,coach_name:'Corey',wins:3,losses:1}],teams:[{id:OWN,name:'Florida',conference:'SEC'},{id:OPP,name:'West Virginia',conference:'Big 12'},{id:CPU,name:'Texas A&M',conference:'SEC'}],
  v_schedule_entries:[{id:GAME,dynasty_id:D,season_id:S,week_number:1,status:'scheduled',game_type:'conference',team_id:OWN,team_name:'Florida',person_id:ME,opponent_team_id:CPU,opponent_team:'Texas A&M',primary_side:'away',home_away:'away'}],get_dynasty_active_week:1,get_h2h_results:{ready:true,results:[]}};
 const dom=new JSDOM(html,{url:'https://foundry.test/index.html',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
  w.innerWidth=390;w.matchMedia=q=>({matches:/reduced-motion/.test(q)?still:false});w.IntersectionObserver=class{constructor(f){this.f=f;this.on=new Set();w.__io=this}observe(e){this.on.add(e)}unobserve(e){this.on.delete(e)}disconnect(){this.on.clear()}see(e){this.f([{isIntersecting:true,target:e}],this)}};w.HTMLElement.prototype.scrollIntoView=()=>{};w.HTMLElement.prototype.scrollTo=()=>{};w.HTMLDialogElement.prototype.showModal=()=>{};w.HTMLDialogElement.prototype.close=()=>{};w.AbortController=AbortController;w.WebSocket=class{send(){}close(){}};
  w.localStorage.setItem('cdhq_supabase_session_v1',JSON.stringify({access_token:'fixture',user:map.user}));w.localStorage.setItem('sf_graphite_context_v1',JSON.stringify({dynasty:D}));if(classic)w.localStorage.setItem('sf_look_v1','classic');
  w.fetch=async url=>{const u=new URL(url);let d=map[u.pathname.split('/').at(-1)]??[];if(Array.isArray(d)){const o=Number(u.searchParams.get('offset')||0);d=d.slice(o,o+500)}return {ok:true,text:async()=>JSON.stringify(d)}}}});
 for(let i=0;i<80&&dom.window.eval('busy');i++)await wait(15);await wait(15);
 const w=dom.window,q=s=>w.document.querySelector(s),all=s=>[...w.document.querySelectorAll(s)];
 return {w,q,all,errors,tiles:()=>all('.motion-tile'),delay:e=>parseFloat(e.style.getPropertyValue('--motion-at'))};
}
const CHART='<section class="an-card" id="x"><h2>Margins</h2><svg><path class="an-bar"></path></svg></section>';
test('tiles arrive in order when a screen opens',async t=>{
 const a=await app();t.after(()=>a.w.close());a.w.go('explore');const d=a.tiles().map(a.delay);
 assert(d.length>1&&d.length<=8);d.slice(1).forEach((x,i)=>assert.ok(Math.abs(x-d[i]-45)<=1));assert(!a.tiles().some(e=>e.parentElement.closest('.motion-tile')));assert.deepEqual(a.errors,[]);
});
test('a refresh during the entrance continues it, and a later refresh does not replay it',async t=>{
 const a=await app();t.after(()=>a.w.close());a.w.go('explore');const first=a.delay(a.tiles()[0]);
 a.w.eval('motionAt-=200;render()');assert.ok(a.delay(a.tiles()[0])<=first-200,'picks up where it was');
 a.w.eval('motionAt-=2000;render()');assert.equal(a.tiles().length,0);a.w.go('home');assert(a.tiles().length>0,'the next screen opens with motion');
});
test('a page that slid in under a swipe does not animate again',async t=>{
 const a=await app();t.after(()=>a.w.close());a.w.eval("navQuiet=true;go('explore')");assert.equal(a.tiles().length,0);a.w.eval('render()');assert.equal(a.tiles().length,0);
});
test('Reduce Motion and the Classic look get no tile or chart motion',async t=>{
 for(const o of [{still:true},{classic:true}]){const a=await app(o);t.after(()=>a.w.close());a.w.eval(`analyticsPage=()=>'${CHART}'`);for(const r of ['explore','analytics']){a.w.go(r);assert.equal(a.all('.motion-tile,.motion-wait,.motion-grow').length,0)}}
});
test('each chart grows once per visit, the first time it is seen',async t=>{
 const a=await app();t.after(()=>a.w.close());a.w.eval(`analyticsPage=()=>'${CHART}'`);const card=()=>a.q('.an-card'),is=c=>card().classList.contains(c);
 a.w.go('analytics');assert(is('motion-wait'));a.w.eval('render()');assert(is('motion-wait'),'unseen charts keep waiting');
 a.w.__io.see(card());assert(is('motion-grow')&&!is('motion-wait'));
 a.w.eval("motionBars.set('Margins',performance.now()-5000);render()");assert(!is('motion-grow')&&!is('motion-wait'),'a refresh shows the finished chart');
 a.w.go('home');a.w.go('analytics');assert(is('motion-wait'),'a new visit starts over');
});
test('charts stay visible where the browser cannot report what is on screen',async t=>{
 const a=await app();t.after(()=>a.w.close());a.w.eval(`IntersectionObserver=undefined;analyticsPage=()=>'${CHART}';go('analytics')`);assert.equal(a.all('.motion-wait').length,0);
});
test('all motion rules sit behind the reduced-motion check and never animate blur',()=>{
 assert.ok(css.indexOf('html.md')>css.indexOf('@media (prefers-reduced-motion:no-preference)'));assert.doesNotMatch(css,/blur|filter/);
});
