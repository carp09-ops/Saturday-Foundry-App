'use strict';
/* Analytics (10.1.74): League, Coaches and Compare views built from completed coach
   games. Season analysis and League intelligence fold into it, so their tables must
   survive here and their old routes must open it. */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs');
const {JSDOM}=require('jsdom');
const read=f=>fs.readFileSync(f,'utf8');
const league=read('assets/graphite/league.js'),analytics=read('assets/graphite/analytics.js');
const helpers=league.slice(league.indexOf('function recordBookGames('),league.indexOf('function intelligencePage('));

function rows(){
 // Deterministic league: three coaches over three seasons, plus one coach with a single game.
 const out=[];let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
 const teams={a:'Florida',b:'Georgia Tech',c:'West Virginia'};
 for(const pid of ['a','b','c'])for(let s=1;s<=3;s++)for(let w=1;w<=12;w++){
  const pf=14+Math.floor(rnd()*35),pa=7+Math.floor(rnd()*30)+(pid==='c'?6:0),tie=pf===pa?1:0;
  out.push({id:`g-${pid}-${s}-${w}`,status:'completed',is_bye:false,person_id:pid,season_id:'s'+s,season_number:s,week_number:w,team_id:pid+'-team',team_name:teams[pid],opponent_team:'CPU '+w,points_for:pf+tie,points_against:pa,result:pf+tie>pa?'W':'L',opponent_rank:w%4===0?w:null,home_away:w%2?'home':'away',overtime:w===6});
 }
 // One game between coaches a and b: two rows that share a game id.
 out.push({id:'h2h-1',status:'completed',is_bye:false,person_id:'a',season_id:'s3',season_number:3,week_number:13,team_id:'a-team',team_name:'Florida',opponent_team:'Georgia Tech',points_for:31,points_against:24,result:'W',home_away:'home'});
 out.push({id:'h2h-1',status:'completed',is_bye:false,person_id:'b',season_id:'s3',season_number:3,week_number:13,team_id:'b-team',team_name:'Georgia Tech',opponent_team:'Florida',points_for:24,points_against:31,result:'L',home_away:'away'});
 out.push({id:'solo-1',status:'completed',is_bye:false,person_id:'tiny',season_id:'s2',season_number:2,week_number:14,team_id:'t-team',team_name:'Rice',opponent_team:'CPU',points_for:24,points_against:16,result:'W'});
 return out;
}
function boot(history=rows()){
 const dom=new JSDOM('<!doctype html><body></body>',{runScripts:'outside-only'}),w=dom.window;
 w.eval(`
  var esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  var uid=s=>String(s),num=v=>Number(v)||0,fmt=x=>Number(x).toFixed(1),ico=()=>'';
  var title=(k,t,p='')=>'<div class="eyebrow">'+esc(k)+'</div><h1>'+esc(t)+'</h1>'+(p?'<p class="muted">'+esc(p)+'</p>':'');
  var row=(t,s)=>'<button class="row">'+esc(t)+esc(s)+'</button>',empty=t=>'<div class="empty-score">'+esc(t)+'</div>';
  var table=(h,r)=>'<table>'+r.map(x=>'<tr>'+x.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</table>';
  var statline=a=>a.map(x=>x.join(':')).join('|');
  var routes=new Set(['home','analysis','intelligence','standings','rankings','records']),route='home',went=[],renders=0;
  var content=()=>'BASE',home=()=>'<section></section><div class="quicklinks"></div>',coach=()=>'<nav class="section-jumps"><button>Honors</button></nav>',navSection=()=>'home';
  var go=r=>{went.push(r);route=r},render=()=>{renders++},historyReplace=()=>{},jumped=null,jump=id=>{jumped=id},openTeam=()=>{},openCoach=()=>{},openGame=()=>{};
  var dynasty={name:'WSB'},season={season_id:'s3',season_number:3},selectedCoach='a',myCoach=()=>'a',games=()=>[];
  var model={history:${JSON.stringify(history)},teams:[],seasons:[{season_number:1},{season_number:2},{season_number:3,is_active:true}],
   career:[{person_id:'a',coach_name:'Corey'},{person_id:'b',coach_name:'Jared'},{person_id:'c',coach_name:'<script>Saif'},{person_id:'tiny',coach_name:'Reviewer'}],
   programs:[{team_id:'a-team',team_name:'Florida',person_id:'a'},{team_id:'b-team',team_name:'Georgia Tech',person_id:'b'},{team_id:'c-team',team_name:'West Virginia',person_id:'c'},{team_id:'unc',team_name:'North Carolina',person_id:null}],
   standings:[{team_id:'a-team',team_name:'Florida',wins:9,losses:4,games_played:13,points_for:400,points_against:300},{team_id:'unc',team_name:'North Carolina',wins:0,losses:0,games_played:0,points_for:0,points_against:0}]};
  ${helpers}
  ${analytics}
 `);
 return w;
}

test('analytics is built into the app and replaces the two old rail entries',()=>{
 const build=read('tools/build-site.py'),md=read('assets/graphite/matchday.js');
 assert.ok(build.includes("'analytics.js','matchday.js'")&&build.includes("'analytics.css'"),'analytics source is part of the build');
 assert.ok(md.includes("['Analytics','analytics']")&&!md.includes("['Analysis','analysis']")&&!md.includes("['Power','intelligence']"),'one Analytics entry in the Standings rail');
 assert.ok(read('index.html').includes('function analyticsPage('),'generated page carries the screen');
});

test('league totals count every coach game; comparisons leave out tiny samples',()=>{
 const w=boot(),all=rows(),wins=all.filter(g=>g.result==='W').length;
 const M=w.eval('anModel()');
 assert.equal(M.league.all.w,wins);assert.equal(M.league.all.n,all.length);
 assert.equal(M.league.games,all.length-1,'the shared game counts once');
 assert.equal(M.league.h2h,1);
 assert.deepEqual(Array.from(M.coaches,c=>c.pid).sort(),['a','b','c'],'the one-game coach is not ranked');
 assert.equal(w.eval('anLeftOut()'),1);
 const a=M.coaches.find(c=>c.pid==='a'),mine=all.filter(g=>g.person_id==='a');
 assert.equal(a.all.w,mine.filter(g=>g.result==='W').length);
 assert.ok(Math.abs(a.all.ppg-mine.reduce((s,g)=>s+g.points_for,0)/mine.length)<1e-9);
 assert.equal(a.one.n,mine.filter(g=>Math.abs(g.points_for-g.points_against)<=8).length);
 assert.equal(a.ranked.n,mine.filter(g=>g.opponent_rank).length);
});

test('a coach keeps one colour whatever filter is on',()=>{
 const w=boot(),before=w.eval("['a','b','c'].map(anColor).join()");
 for(const scope of ['season','ranked','close']){w.eval(`anSet('scope','${scope}')`);assert.equal(w.eval("['a','b','c'].map(anColor).join()"),before,scope)}
 assert.equal(new Set(before.split(',')).size,3,'three coaches, three colours');
 assert.equal(w.eval("anColor('tiny')"),'var(--an-other)');
});

test('expected wins are fitted to the league and net to zero',()=>{
 const w=boot(),M=w.eval('anModel()');
 assert.ok(M.exp>=1&&M.exp<=4);
 assert.ok(Math.abs(Array.from(M.coaches).reduce((s,c)=>s+c.luck,0))<0.5,'coaches net to about zero');
 const few=boot(rows().slice(0,12));
 assert.equal(few.eval('anModel().exp'),2.37,'small samples keep the stock exponent');
});

test('filters narrow every number to the chosen games',()=>{
 const w=boot(),all=rows();
 w.eval("anSet('scope','season')");assert.equal(w.eval('anModel().league.all.n'),all.filter(g=>g.season_number===3).length);
 w.eval("anSet('scope','ranked')");assert.equal(w.eval('anModel().league.all.n'),all.filter(g=>g.opponent_rank).length);
 w.eval("anSet('scope','close')");assert.equal(w.eval('anModel().league.all.n'),all.filter(g=>Math.abs(g.points_for-g.points_against)<=8).length);
 assert.ok(!w.eval('analyticsPage()').includes('Wins against expectation'),'luck is hidden inside one-score games');
});

test('league view keeps what Season analysis and League intelligence showed',()=>{
 const w=boot();w.eval("route='analytics'");
 const out=w.eval('analyticsPage()');
 for(const part of ['The numbers room','Season 3 scoring','Power index','Power rankings · Season 3','Career power index','Power = 50% win rate + 30% scoring margin','Wins against expectation','Coach leaderboard','Where they win'])assert.ok(out.includes(part),part);
 assert.ok(out.includes('Florida')&&!out.includes('North Carolina'),'vacated programs stay out of the season table');
 assert.ok(!out.includes('<script>Saif')&&out.includes('&lt;script&gt;Saif'),'names are escaped');
 assert.ok(!out.includes('Reviewer'),'tiny-sample coach is not charted');
});

test('coach and compare views render, and head to head comes from shared games',()=>{
 const w=boot();
 w.eval("anSet('view','coach');anSet('coach','b')");let out=w.eval('analyticsPage()');
 for(const part of ['Coach analytics','Jared','Season by season','Form over time','Against the league average','Signature wins'])assert.ok(out.includes(part),part);
 w.eval("anSet('view','compare');anSet('a','a');anSet('b','b')");out=w.eval('analyticsPage()');
 assert.ok(out.includes('Tale of the tape')&&out.includes('1 meeting')&&out.includes('Florida 31, Georgia Tech 24'),'the one meeting is listed');
 w.eval("anSet('b','c')");assert.ok(w.eval('analyticsPage()').includes('No meetings yet'));
});

test('old routes and links open the new screen',async()=>{
 const w=boot();
 w.eval("go('analysis')");assert.equal(w.eval('went.at(-1)'),'analytics');
 w.eval("go('intelligence')");assert.equal(w.eval('went.at(-1)'),'analytics');w.eval('render()');await new Promise(r=>setTimeout(r,140));assert.equal(w.eval('jumped'),'anPower','Power links land on the power card');
 w.eval("route='analysis'");assert.ok(w.eval('content()').includes('The numbers room'),'a bookmarked #analysis still resolves');
 w.eval("route='intelligence';render()");assert.equal(w.eval('route'),'analytics');
 w.eval("route='analytics'");assert.equal(w.eval('navSection()'),'standings');
 w.eval("route='home'");assert.equal(w.eval('content()'),'BASE','other screens are untouched');
});

test('entry points: Home tile and coach profile link',()=>{
 const w=boot();
 const home=w.eval('home()');assert.ok(home.indexOf('an-home')>0&&home.indexOf('an-home')<home.indexOf('quicklinks'),'tile sits above the quick links');
 assert.ok(home.includes('Your career win rate'));
 assert.ok(/section-jumps">.*Analytics<\/button><\/nav>/.test(w.eval('coach()')),'coach profile gets an Analytics jump');
 w.eval("selectedCoach='tiny'");assert.ok(!w.eval('coach()').includes('Analytics'),'no link without enough games');
});

test('empty league explains itself instead of drawing empty charts',()=>{
 const w=boot([]);w.eval("route='analytics'");
 const out=w.eval('analyticsPage()');
 assert.ok(out.includes('analytics opens with the first final')&&!out.includes('<svg'));
 assert.equal(w.eval('anHomeTile()'),'');
});

test('coach profile shows the program logo large in the Glass look (10.1.75)',()=>{
 const md=read('assets/graphite/matchday.js'),css=read('assets/graphite/matchday.css');
 assert.ok(md.includes("if(ready&&route==='coach')mdCoachFeature(main)"),'coach profile is decorated after render');
 assert.ok(/\.coach-feature\.md-program \.mini-program \.team-logo:not\(\.football-art\)\{width:min\(150px,100%\)/.test(css),'logo is large, not the 21px chip');
 assert.ok(read('assets/graphite/site.css').includes('.mini-program img{width:21px;height:21px}'),'Classic keeps its compact program link');
});
