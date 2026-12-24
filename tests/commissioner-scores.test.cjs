'use strict';
/* 10.1.83: commissioners can record the final of any coach's game. Invented league data. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync('index.html','utf8');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),D=id(1),D2=id(2),S=id(3),ME=id(4),THEM=id(5),OWN=id(6),OPP=id(7),CPU=id(8),GAME=id(9),SAIF=id(20),H2H=id(21),CPUG=id(22);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function app({role='commissioner',results=[],fail}={}){
 const calls=[],classic=false;
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!/CSS stylesheet|Not implemented/.test(e.message))errors.push(e.message)});vc.on('error',(...a)=>errors.push(a.map(String).join(' ')));
 const mine={dynasty_id:D,season_id:S,season_program_id:id(10),team_id:OWN,team_name:'Florida',coach_name:'Corey',person_id:ME,conference:'SEC'};
 const map={user:{id:id(99),email:'fixture@example.invalid'},v_my_dynasties:[{dynasty_id:D,name:'Fixture <League>',role,status:'active',active_season_id:S,active_season_number:2},{dynasty_id:D2,name:'Second League',role:'member',status:'active'}],v_dynasty_seasons:[{dynasty_id:D,season_id:S,season_number:2,status:'active',is_active:true}],v_season_programs:[mine,{...mine,season_program_id:id(11),team_id:OPP,team_name:'West Virginia',coach_name:'Saif',person_id:THEM,conference:'Big 12'}],v_my_programs:[mine],v_program_standings:[],v_coach_career_stats:[{person_id:ME,coach_name:'Corey',wins:3,losses:1}],teams:[{id:OWN,name:'Florida',conference:'SEC'},{id:OPP,name:'West Virginia',conference:'Big 12'},{id:CPU,name:'Texas A&M',conference:'SEC'}],
  v_schedule_entries:[{id:GAME,dynasty_id:D,season_id:S,week_number:1,status:'scheduled',game_type:'conference',team_id:OWN,team_name:'Florida',person_id:ME,opponent_team_id:CPU,opponent_team:'Texas A&M',primary_side:'away',home_away:'away'},
   {id:SAIF,dynasty_id:D,season_id:S,week_number:1,status:'scheduled',game_type:'conference',team_id:OPP,team_name:'West Virginia',person_id:THEM,opponent_team_id:CPU,opponent_team:'Texas A&M',primary_side:'home',home_away:'home'},
   {id:H2H,dynasty_id:D,season_id:S,week_number:2,status:results.length?'completed':'scheduled',points_for:results.length?24:null,points_against:results.length?21:null,game_type:'regular',team_id:OWN,team_name:'Florida',person_id:ME,opponent_team_id:OPP,opponent_team:'West Virginia',primary_side:'home',home_away:'home',team_rank:9},
   {id:CPUG,dynasty_id:D,season_id:S,week_number:1,status:'scheduled',game_type:'regular',team_id:CPU,team_name:'Texas A&M',opponent_team_id:id(12),opponent_team:'Rice',primary_side:'home',home_away:'home'}],get_dynasty_active_week:1,get_h2h_results:{ready:true,results}};
 const dom=new JSDOM(html,{url:'https://foundry.test/index.html',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
  w.innerWidth=390;w.matchMedia=()=>({matches:true});w.HTMLElement.prototype.scrollIntoView=()=>{};w.HTMLElement.prototype.scrollTo=()=>{};w.HTMLDialogElement.prototype.showModal=()=>{};w.HTMLDialogElement.prototype.close=()=>{};w.AbortController=AbortController;w.WebSocket=class{send(){}close(){}};
  w.localStorage.setItem('cdhq_supabase_session_v1',JSON.stringify({access_token:'fixture',user:map.user}));w.localStorage.setItem('sf_graphite_context_v1',JSON.stringify({dynasty:D}));if(classic)w.localStorage.setItem('sf_look_v1','classic');
  w.fetch=async(url,o={})=>{const u=new URL(url),name=u.pathname.split('/').at(-1);if(o.method==='POST')calls.push({name,body:o.body&&JSON.parse(o.body)});const f=fail?.(name,u);if(f)return f;let d=map[name]??[];if(u.searchParams.get('id'))d=d.filter(x=>'eq.'+x.id===u.searchParams.get('id'));if(Array.isArray(d)){const o=Number(u.searchParams.get('offset')||0);d=d.slice(o,o+500)}return {ok:true,text:async()=>JSON.stringify(d)}}}});
 for(let i=0;i<80&&dom.window.eval('busy');i++)await wait(15);await wait(15);
 const w=dom.window,q=s=>w.document.querySelector(s),all=s=>[...w.document.querySelectorAll(s)];
 const enter=async(away,home,ot=false)=>{const f=q('#mainContent form');f.elements.awayScore.value=away;f.elements.homeScore.value=home;f.elements.overtime.checked=ot;w.reviewResult(f);assert.equal(w.eval('route'),'resultreview');await w.saveResult(q('#mainContent form'));await wait(20)};
 const writes=()=>calls.filter(c=>/result|submit/.test(c.name)&&!c.name.startsWith('get_'));
 return {w,q,all,errors,map,enter,writes,text:()=>q('#mainContent').textContent,route:()=>w.eval('route')};
}
const PENDING={game_id:H2H,status:'pending',version:3,submitted_by:ME,opponent_person:THEM,home_score:24,away_score:21};
test('a commissioner can record another coach’s final with the scores on the right sides',async t=>{
 const a=await app();t.after(()=>a.w.close());a.w.go('scores');assert.equal(a.all('.card-score-entry').length,2,'own game and Saif’s game, not the CPU game');
 a.w.beginResult(SAIF);assert.match(a.text(),/Enter final score/);await a.enter(17,31,true);
 assert.deepEqual(a.writes().map(c=>c.name),['commissioner_set_game_result']);const b=a.writes()[0].body;
 assert.equal(b.p_game_id,SAIF);assert.equal(b.p_home_score,31);assert.equal(b.p_away_score,17);assert.equal(b.p_overtime,true);assert.deepEqual(a.errors,[]);
});
test('a member only ever sees entry for their own game',async t=>{
 const a=await app({role:'member'});t.after(()=>a.w.close());a.w.go('scores');assert.equal(a.all('.card-score-entry').length,1);
 a.w.beginResult(SAIF);a.w.beginCorrection(SAIF);assert.equal(a.route(),'scores');a.w.openGame(SAIF);assert.doesNotMatch(a.text(),/Enter final score/);assert.equal(a.w.openCoachScores().length,0);
});
test('the commissioner’s own coach-vs-coach game still asks the other coach to confirm',async t=>{
 const a=await app();t.after(()=>a.w.close());a.w.beginCorrection(H2H);assert.equal(a.w.eval('!!resultDraft.correction'),false);
 await a.enter(21,24);assert.deepEqual(a.writes().map(c=>c.name),['submit_game_result']);
});
test('a final a coach entered first is never overwritten',async t=>{
 const a=await app();t.after(()=>a.w.close());a.w.beginResult(SAIF);a.map.v_schedule_entries.find(g=>g.id===SAIF).status='completed';
 await a.enter(17,31);assert.equal(a.writes().length,0);assert.match(a.text(),/changed while you were entering it/);
});
test('nothing is saved when the newer-result check cannot run',async t=>{
 const a=await app({fail:(n,u)=>n==='v_schedule_entries'&&u.searchParams.get('id')?{ok:false,status:500,text:async()=>'{"message":"down"}'}:null});t.after(()=>a.w.close());
 a.w.beginResult(SAIF);await a.enter(17,31);assert.equal(a.writes().length,0);assert.match(a.text(),/Nothing was saved/);
});
test('a reported coach-vs-coach final is settled through its validation record',async t=>{
 const a=await app({results:[PENDING]});t.after(()=>a.w.close());a.w.beginCorrection(H2H);assert.equal(a.w.eval('resultDraft.homeRank'),9,'keeps the rank recorded with the game');
 await a.enter(28,24);assert.deepEqual(a.writes().map(c=>c.name),['resolve_h2h_result']);const b=a.writes()[0].body;assert.equal(b.p_version,3);assert.equal(b.p_away_score,28);assert(b.p_note);
 const c=await app({results:[PENDING]});t.after(()=>c.w.close());c.w.beginCorrection(H2H);await c.enter(28,24,true);assert.deepEqual(c.writes().map(x=>x.name),['resolve_h2h_result','commissioner_set_game_result'],'overtime needs the second save');
});
test('the quick menu lists open coach games for a commissioner',async t=>{
 const a=await app();t.after(()=>a.w.close());const x=[...a.w.mdActions()].find(i=>i.name==='Enter a coach’s score');assert(x);x.fn();
 assert.match(a.q('#detailSheet').textContent,/Texas A&M at West Virginia/);assert.match(a.q('#detailSheet').textContent,/Saif/);assert.doesNotMatch(a.q('#detailSheet').textContent,/Rice/);a.q('#detailSheet .row').click();assert.equal(a.route(),'result');
});
