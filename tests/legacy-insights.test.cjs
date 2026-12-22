const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const PETE=id(1),COREY=id(2),SAIF=id(3),ARMY=id(11),TTU=id(12),MIA=id(13),S=[0,1,2,3,4].map(n=>id(20+n));
function page(over={}){
 const model={career:[{person_id:PETE,coach_name:'Pete',wins:58,losses:3,games_played:61,point_differential:2569,ranked_wins:11},{person_id:COREY,coach_name:'Corey',wins:46,losses:8,games_played:54,point_differential:1117,ranked_wins:2},{person_id:SAIF,coach_name:'Saif',wins:41,losses:13,games_played:54,point_differential:-5,ranked_wins:5}],
  seasons:[4,3,2,1].map(n=>({season_id:S[n],season_number:n,status:n===4?'active':'completed',is_active:n===4})),
  trophies:[{id:id(31),type:'conference_championship',name:'Big 12 Championship',season_number:4,season_id:S[4],person_id:SAIF,coach_name:'Saif'},{id:id(32),type:'national_championship',name:'National Championship',season_number:3,season_id:S[3],person_id:PETE,coach_name:'Pete',team_name:'Army'},{id:id(33),type:'heisman',name:'Heisman Trophy',season_number:3,person_id:PETE,coach_name:'Pete'}],
  titleFinals:[{season_id:S[3],team_id:ARMY,opponent_team_id:MIA,points_for:50,points_against:17},{season_id:S[2],team_id:ARMY,opponent_team_id:TTU,points_for:20,points_against:34}],
  history:[{game_type:'national_championship',season_id:S[2],season_number:2,person_id:PETE,team_id:ARMY,points_for:20,points_against:34,opponent_team:'Texas Tech'}],
  teams:[{id:ARMY,name:'Army'},{id:TTU,name:'Texas Tech'},{id:MIA,name:'Miami'}],programs:[],...over};
 const ctx=vm.createContext({model,dynasty:{name:'Test'},BRAND_ASSET:'b/',esc:v=>String(v??''),uid:x=>x,logo:(i,n)=>`<img alt="${n}">`,leagueBadge:()=>'<img>',teamData:i=>model.teams.find(t=>t.id===i)||{},section:t=>`<h2>${t}</h2>`,title:(a,b)=>`<h1>${b}</h1>`,empty:t=>t,ico:()=>'',trophyImage:()=>'',fallbackArt:()=>'<img src="football">',trophyName:t=>t.name,trophyFinalMarkup:()=>'',isBowlHonor:t=>/bowl/.test(t.type),recordCoachName:i=>model.career.find(c=>c.person_id===i)?.coach_name||'Coach'});
 vm.runInContext(read('assets/graphite/legacy.js'),ctx);return {ctx,html:ctx.legacy()};
}
test('Legacy keeps every section and every stat it had before the redesign',()=>{
 const {html}=page();
 for(const t of ['The chase','The trophy room','All-time tiers','The droughts','Milestone watch','Every season leaves a story'])assert(html.includes(`<h2>${t}</h2>`),t);
 for(const v of ['58–3','95.1','+2569','Ranked wins</small><b>11','The Standard','The Challenger','The Hunter','2 to go','58 of 60 career wins','1× Heisman, #2 within reach','Conf title','Bowl win'])assert(html.includes(v),v);
 for(const s of S.slice(1))assert(html.includes(`loadSeason('${s}')`),'every season still opens');
 for(const c of [PETE,COREY,SAIF])assert(html.includes(`openCoach('${c}')`),'every coach still opens');
 assert(!html.includes('legacy-room'),'the old static banner is gone');
});
test('the throne seats the last coach to win it all, with the real final',()=>{
 const {ctx,html}=page(),t=ctx.throneState();
 assert.equal(t.coach,'Pete');assert.equal(t.titles.length,1);assert.equal(t.since,0);
 assert(html.includes('Season 3 national champion')&&html.includes('50–17 over Miami')&&html.includes('Defending champion'));
 assert(html.includes("34–20 over Pete's Army"),'a season won by an outside team says who fell in the final');
 const chase=ctx.chaseRows().map(r=>r.c.coach_name);assert.deepEqual([...chase],['Saif','Corey'],'the champion is not chasing himself; a conference title outranks none');
});
test("titles are counted for the coach on the throne, not for the whole league",()=>{
 const base=page().ctx.model.trophies,{ctx}=page({trophies:[...base,{id:id(40),type:'national_championship',season_number:1,season_id:S[1],person_id:COREY,coach_name:'Corey',team_name:'Miami'}]});
 assert.equal(ctx.throneState().titles.length,1);assert.equal(ctx.chaseRows()[0].c.coach_name,'Corey');assert.match(ctx.chaseRows()[0].note,/Wore it in S1/);
});
test('with no title on record the throne is empty and names who won instead',()=>{
 const {html}=page({trophies:[],history:[]});
 assert(html.includes('throne-art vacant')&&html.includes('nobody has taken the throne')&&html.includes('First national title')&&html.includes('3 seasons and still waiting'));
 assert(html.includes('Season 3 went to Army, 50–17 over Miami'));
});
test('a brand new league and a title game without a score are handled',()=>{
 const fresh=page({career:[],trophies:[],history:[],titleFinals:[],seasons:[{season_id:S[1],season_number:1,status:'active',is_active:true}]}).html;
 assert(fresh.includes('The throne awaits'));assert(!/undefined|NaN|null/.test(fresh));
 const blank=page({trophies:[],history:[],titleFinals:[{season_id:S[3],team_id:null,opponent_team_id:null,points_for:null,points_against:null}]}).html;
 assert(blank.includes('No title game on record'));assert(!/undefined|NaN/.test(blank));
});
test('a final saved without home and away sides still shows, from the coach\'s own game log',()=>{
 const {html}=page({trophies:[],titleFinals:[{season_id:S[3],team_id:null,opponent_team_id:null,points_for:null,points_against:null}],history:[{game_type:'national_championship',season_id:S[3],season_number:3,person_id:COREY,team_id:ARMY,team_name:'Army',points_for:24,points_against:45,opponent_team_id:TTU,opponent_team:'Texas Tech'}]});
 assert(html.includes("45–24 over Corey's Army"));assert(html.includes('Fell in the Season 3 final, 45–24 to Texas Tech'));
});
test('a bowl trophy without its own artwork gets the football, and lights the bowl rung',()=>{
 const {ctx,html}=page({trophies:[{id:id(50),type:'bowl_championship',name:'Bowl Game',season_number:2,season_id:S[2],person_id:COREY,coach_name:'Corey'}]});
 assert(html.includes('<img src="football">'));assert.equal(ctx.chaseRows().find(r=>r.c.coach_name==='Corey').rungs[1],true);
});
