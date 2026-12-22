/* Legacy (10.1.78): the throne, the chase, the trophy shelf and the league's long-run numbers.
   Everything here is read from data the app has already loaded. A coach sits the throne only when a
   national championship is on record for them; otherwise it stands empty. */
const TIER_LABELS=['The Standard','The Challenger','The Hunter','The Wildcard'];
function isNattyT(t){return /national/i.test(String(t.type||''))||/national championship/i.test(String(t.name||''))}
function isConfT(t){return /conference_championship/i.test(String(t.type||''))}
function isBowlT(t){return /bowl_championship/i.test(String(t.type||''))}
function isHeismanT(t){return /heisman/i.test(String(t.type||''))}
const plural=(n,word)=>`${n} ${word}${n===1?'':'s'}`;
function legacyCareerRows(){return [...(model.career||[])].filter(c=>c.coach_name).sort((a,b)=>Number(b.wins||0)-Number(a.wins||0))}
function legacyActiveSeasonRow(){const ss=[...(model.seasons||[])].sort((a,b)=>Number(a.season_number||0)-Number(b.season_number||0));return ss.find(s=>s.is_active)||ss[ss.length-1]||null}
function legacySeasonDone(s){return ['completed','archived'].includes(String(s.status))}
function legacyDoneCount(){return (model.seasons||[]).filter(legacySeasonDone).length}
function legacyKey(x){return String(x?.person_id||x?.coach_name||'')}
function coachBadge(personId){const p=(model.programs||[]).find(x=>String(x.person_id)===String(personId));return leagueBadge(p||null)}
function legacyTeamId(name){return (model.teams||[]).find(t=>t.name===name)?.id||(model.programs||[]).find(p=>p.team_name===name)?.team_id||null}
/* The recorded title game for a season, or null when it has no score. */
function legacyFinal(seasonId){
 const f=(model.titleFinals||[]).find(g=>g.season_id===seasonId);
 if(!f||f.points_for==null||f.points_against==null||Number(f.points_for)===Number(f.points_against)){
  // Early seasons were saved without home and away sides; the coach's own game log still has the final.
  const g=(model.history||[]).find(g=>g.game_type==='national_championship'&&g.season_id===seasonId&&g.points_for!=null&&g.points_against!=null&&Number(g.points_for)!==Number(g.points_against));
  if(!g)return null;const won=Number(g.points_for)>Number(g.points_against),me={id:g.team_id,name:g.team_name},them={id:g.opponent_team_id,name:g.opponent_team},w=won?me:them,l=won?them:me;
  return {loserCoach:!won&&g.person_id?recordCoachName(g.person_id):'',winId:w.id,loseId:l.id,winner:w.name||'Champion',loser:l.name||'',hi:Math.max(Number(g.points_for),Number(g.points_against)),lo:Math.min(Number(g.points_for),Number(g.points_against))};
 }
 const home=Number(f.points_for)>Number(f.points_against),win=home?f.team_id:f.opponent_team_id,lose=home?f.opponent_team_id:f.team_id;
 const ours=(model.history||[]).find(g=>g.game_type==='national_championship'&&g.season_id===seasonId&&g.person_id&&g.team_id===lose);
 return {loserCoach:ours?recordCoachName(ours.person_id):'',winId:win,loseId:lose,winner:teamData(win)?.name||'Champion',loser:teamData(lose)?.name||'',hi:Math.max(Number(f.points_for),Number(f.points_against)),lo:Math.min(Number(f.points_for),Number(f.points_against))};
}
/* Who won each season: a league coach when the trophy room says so, otherwise the recorded final. */
function legacyChampion(s){
 const t=(model.trophies||[]).find(t=>isNattyT(t)&&(t.season_id?t.season_id===s.season_id:Number(t.season_number)===Number(s.season_number))),f=legacyFinal(s.season_id);
 if(t)return {coach:t.coach_name||'',personId:t.person_id||null,team:t.team_name||f?.winner||'',teamId:legacyTeamId(t.team_name)||f?.winId||null,final:f};
 return f?{coach:'',personId:null,team:f.winner,teamId:f.winId,final:f}:null;
}
function throneState(){
 const nattys=(model.trophies||[]).filter(isNattyT).sort((a,b)=>Number(b.season_number)-Number(a.season_number)),last=nattys[0];
 const doneList=(model.seasons||[]).filter(legacySeasonDone).sort((a,b)=>Number(b.season_number)-Number(a.season_number)),done=doneList.length,latest=doneList[0]||null;
 if(!last)return {held:false,done,latest,champion:latest?legacyChampion(latest):null};
 const s=(model.seasons||[]).find(s=>last.season_id?s.season_id===last.season_id:Number(s.season_number)===Number(last.season_number))||{season_id:last.season_id,season_number:last.season_number},c=legacyChampion(s);
 return {held:true,done,latest,key:legacyKey(last),personId:last.person_id||null,coach:last.coach_name||'Champion',team:last.team_name||c?.team||'',teamId:c?.teamId||null,season:Number(last.season_number),titles:nattys.filter(t=>legacyKey(t)===legacyKey(last)),final:c?.final||null,since:latest?Math.max(0,Number(latest.season_number)-Number(last.season_number)):0};
}
function throneArt(){
 const t=throneState();
 return `<div class="throne-art${t.held?'':' vacant'}"><i class="throne-light"></i><img class="throne-seat" src="${BRAND_ASSET}throne.webp" alt="">${t.held&&t.teamId?`<span class="throne-medal">${logo(t.teamId,t.team)}</span>`:'<span class="throne-medal open"></span>'}</div>`;
}
function throneCopy(){
 const t=throneState(),coaches=legacyCareerRows(),chips=list=>`<div class="throne-chips">${list.filter(Boolean).map(c=>`<span>${esc(c)}</span>`).join('')}</div>`;
 if(t.held){
  const c=coaches.find(c=>legacyKey(c)===t.key),years=[...new Set(t.titles.map(x=>'S'+x.season_number))].join(' · ');
  const status=t.since?`${plural(t.since,'season')} since the last coronation`:'Defending champion';
  return `<div class="throne-kicker">On the throne</div><button class="throne-name" ${t.personId?`onclick="openCoach('${uid(t.personId)}')" aria-label="Open ${esc(t.coach)}'s coach page"`:'disabled'}>${esc(t.coach)}</button><p class="throne-line"><b>${esc(t.team)}</b> · Season ${esc(t.season)} national champion${t.final?`<br>${esc(t.final.hi)}–${esc(t.final.lo)} over ${esc(t.final.loser)}`:''}</p>${chips([t.titles.length>1?`${t.titles.length} national titles (${years})`:'1 national title',c?`${Number(c.wins||0)}–${Number(c.losses||0)} all-time`:'',status])}<p class="throne-tag">Everybody else is chasing.</p>`;
 }
 if(t.done){
  const ch=t.champion;
  return `<div class="throne-kicker">The throne is empty</div><div class="throne-name">Unclaimed</div><p class="throne-line">${plural(t.done,'completed season')}, ${plural(coaches.length,'coach').replace('coachs','coaches')}, and <b>nobody has taken the throne</b>.${ch?`<br>Season ${esc(t.latest.season_number)} went to ${esc(ch.team)}${ch.final?`, ${esc(ch.final.hi)}–${esc(ch.final.lo)} over ${esc(ch.final.loser)}`:''}.`:''}</p>${chips(['0 national titles',`${(model.trophies||[]).filter(isConfT).length} conference titles`])}<p class="throne-tag">Who gets there first?</p>`;
 }
 const act=legacyActiveSeasonRow();
 return `<div class="throne-kicker">The throne awaits</div><div class="throne-name">Season ${esc(act?.season_number||1)}</div><p class="throne-line">Every dynasty starts 0–0. The first banner${act?` of season ${esc(act.season_number)}`:''} will be the first line of this league's story.</p><p class="throne-tag">Come back after the confetti.</p>`;
}
function throneHTML(){return `<section class="throne-card" aria-label="The throne"><div class="throne-scene" aria-hidden="true">${throneArt()}</div><div class="throne-copy">${throneCopy()}</div></section>`}
/* The chase: four rungs to the crown, each lit only by something on record. */
function chaseRows(){
 const t=throneState(),all=model.trophies||[],finals=(model.history||[]).filter(g=>g.game_type==='national_championship'&&g.person_id&&g.points_for!=null&&g.points_against!=null);
 return legacyCareerRows().filter(c=>!(t.held&&legacyKey(c)===t.key)).map(c=>{
  const k=legacyKey(c),mine=all.filter(x=>legacyKey(x)===k),conf=mine.filter(isConfT).length,bowl=mine.filter(isBowlT).length,titles=mine.filter(isNattyT),trips=finals.filter(g=>String(g.person_id)===String(c.person_id)),lost=trips.filter(g=>Number(g.points_for)<Number(g.points_against)).sort((a,b)=>Number(b.season_number)-Number(a.season_number))[0];
  const rungs=[conf>0,bowl>0,trips.length>0||titles.length>0,titles.length>0],gp=Number(c.games_played||0)||Number(c.wins||0)+Number(c.losses||0);
  const note=titles.length?`Wore it in ${titles.map(x=>'S'+x.season_number).join(', ')}. Wants it back.`:lost?`Fell in the Season ${lost.season_number} final, ${lost.points_against}–${lost.points_for} to ${lost.opponent_team}`:conf?`${plural(conf,'conference title')}, no title game on record`:bowl?`${plural(bowl,'bowl win')}, still after a conference title`:'Still after a first team trophy';
  return {c,rungs,note,score:[titles.length,trips.length,conf,bowl,gp?Number(c.wins||0)/gp*Math.min(1,gp/20):0]};
 }).sort((a,b)=>{for(let i=0;i<a.score.length;i++)if(a.score[i]!==b.score[i])return b.score[i]-a.score[i];return 0});
}
function chaseHTML(){
 const rows=chaseRows();if(!rows.length)return '';const names=['Conf title','Bowl win','Title game','Crown'];
 return section('The chase')+`<div class="chase">${rows.map((r,i)=>`<button class="chase-row" onclick="openCoach('${uid(r.c.person_id)}')"><span class="chase-pos">${i+1}</span>${coachBadge(r.c.person_id)}<span class="chase-id"><b>${esc(r.c.coach_name)}</b><small>${esc(r.note)}</small></span><span class="chase-rungs" role="img" aria-label="${esc(names.map((n,j)=>`${n}: ${r.rungs[j]?'yes':'not yet'}`).join(', '))}">${names.map((n,j)=>`<i class="${r.rungs[j]?'lit':''}${j===3?' crown':''}"><em>${n}</em></i>`).join('')}</span></button>`).join('')}</div>`;
}
const honorWeight=t=>isNattyT(t)?0:isConfT(t)?1:isHeismanT(t)?2:3;
function shelfHTML(items){
 return `<div class="shelf" tabindex="0" role="group" aria-label="Trophies">${items.slice(0,8).map(t=>`<button class="shelf-item${isNattyT(t)?' crown':''}" onclick="showHonor('${uid(t.id)}')"><span class="shelf-case">${trophyImage(t)||fallbackArt()}</span><strong>${esc(trophyName(t))}</strong><small>S${esc(t.season_number)} · ${esc(t.coach_name||t.recipient_name||t.team_name||'')}</small>${trophyFinalMarkup(t)}</button>`).join('')}</div>`;
}
function trophyRoomHTML(){
 const all=(model.trophies||[]).filter(t=>!isBowlHonor(t)).sort((a,b)=>honorWeight(a)-honorWeight(b)||Number(b.season_number)-Number(a.season_number)),bowls=(model.trophies||[]).filter(isBowlHonor);
 return section('The trophy room','trophies',all.length+bowls.length>1?`All ${all.length+bowls.length} honors`:'All honors')+(all.length?shelfHTML(all):empty('No honors have been recorded here yet.'))+(bowls.length?section('Bowl Game Collection','trophies','View bowls')+shelfHTML(bowls):'');
}
/* Career leaders and the all-time tiers are one list: record, win rate, margin and ranked wins, and each opens the coach. */
function tiersHTML(){
 const rows=legacyCareerRows();if(!rows.length)return '';
 return section('All-time tiers')+rows.map((c,i)=>{
  const w=Number(c.wins||0),l=Number(c.losses||0),gp=Number(c.games_played||0)||w+l,pct=gp?(w/gp*100):0,pd=Number(c.point_differential||0);
  const label=TIER_LABELS[Math.min(i,TIER_LABELS.length-1)],small=gp>0&&gp<20;
  return `<button class="tier-card${i?'':' top'}" onclick="openCoach('${uid(c.person_id)}')"><span class="tier-head"><span class="tier-rank">${i+1}</span>${coachBadge(c.person_id)}<span class="tier-id"><b>${esc(c.coach_name)}</b><span>${label}${small?' · <em>small sample</em>':''}</span></span><span class="tier-record"><b>${w}–${l}</b><small>Record</small></span></span><span class="tier-meter" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,pct)).toFixed(1)}%"></i></span><span class="tier-stats"><span><small>Win %</small><b>${pct.toFixed(1)}</b></span><span><small>Point diff</small><b class="${pd>=0?'pos':'neg'}">${pd>0?'+':''}${pd}</b></span><span><small>Ranked wins</small><b>${Number(c.ranked_wins||0)}</b></span></span></button>`;
 }).join('');
}
function lastTrophySeason(key,pred){let best=null;(model.trophies||[]).forEach(t=>{if(legacyKey(t)===key&&pred(t)){const n=Number(t.season_number);if(best===null||n>best)best=n}});return best}
function droughtsHTML(){
 const coaches=legacyCareerRows();if(!coaches.length)return '';
 const act=legacyActiveSeasonRow(),actN=act?Number(act.season_number):0,done=legacyDoneCount();
 const txt=last=>last===null?'Never':actN-last<=0?'Defending':plural(actN-last,'season'),tone=last=>last===null?'never':actN-last<=0?'hot':actN-last>=3?'cold':'';
 const cell=(name,last)=>`<span class="drought-cell ${tone(last)}"><small>${name}</small><b>${txt(last)}</b></span>`;
 const league=(model.trophies||[]).some(isNattyT)?'':`<div class="drought-row league"><span class="drought-coach"><i class="throne-mini" aria-hidden="true"></i><b>The League</b></span><span class="drought-wait">National title: ${plural(done,'season')} and still waiting</span></div>`;
 return section('The droughts')+`<div class="drought-card">${league}${coaches.map(c=>{const k=legacyKey(c);return `<div class="drought-row"><span class="drought-coach">${coachBadge(c.person_id)}<b>${esc(c.coach_name)}</b></span>${cell('Conf title',lastTrophySeason(k,isConfT))}${cell('Bowl win',lastTrophySeason(k,isBowlT))}${cell('Natl title',lastTrophySeason(k,isNattyT))}</div>`}).join('')}</div>`;
}
function milestonesHTML(){
 const coaches=legacyCareerRows();if(!coaches.length)return '';
 const hCount={};(model.trophies||[]).forEach(t=>{if(isHeismanT(t)){const k=legacyKey(t);hCount[k]=(hCount[k]||0)+1}});
 const R=30,LEN=2*Math.PI*R,cards=coaches.map(c=>{
  const w=Number(c.wins||0),m=Math.ceil((w+1)/10)*10,h=hCount[legacyKey(c)]||0,pct=Math.min(1,w/m);
  return `<div class="ms-card"><span class="ms-ring"><svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="${R}"/><circle class="on" cx="36" cy="36" r="${R}" stroke-dasharray="${(LEN*pct).toFixed(1)} ${LEN.toFixed(1)}"/></svg>${coachBadge(c.person_id)}</span><b>${esc(c.coach_name)}</b><strong>${m-w} to go</strong><small>${w} of ${m} career wins</small>${h?`<small class="ms-heisman">${h}× Heisman, #${h+1} within reach</small>`:''}</div>`;
 }).join('');
 const first=(model.trophies||[]).some(isNattyT)?'':`<div class="ms-card league"><i class="throne-mini" aria-hidden="true"></i><span><b>First national title</b><small>The whole league is waiting · 0 of 1 · ${plural(legacyDoneCount(),'season')} gone</small></span><strong>Unclaimed</strong></div>`;
 return section('Milestone watch')+`<div class="ms-grid">${first}${cards}</div>`;
}
/* Every season, with whoever won it. Opens the season, exactly as before. */
function seasonsLineHTML(){
 return section('Every season leaves a story','seasons','Season archive')+`<div class="reigns">${(model.seasons||[]).map(s=>{
  const c=legacyChampion(s),live=!legacySeasonDone(s),name=c?c.team:live?'In progress':'No title game on record',sub=c?[c.coach?c.coach:'Outside the league',c.final?`${c.final.hi}–${c.final.lo} over ${c.final.loserCoach?c.final.loserCoach+"'s ":''}${c.final.loser}`:''].filter(Boolean).join(' · '):live?'The crown is up for grabs':'Season '+s.status;
  return `<button class="reign${c?.coach?' ours':''}${live?' live':''}" onclick="loadSeason('${uid(s.season_id)}')"><span class="reign-no"><small>Season</small><b>${esc(s.season_number)}</b></span><span class="reign-logo">${c?.teamId?logo(c.teamId,c.team):'<i></i>'}</span><span class="reign-id"><b>${esc(name)}</b><small>${esc(sub)}</small></span>${ico('arrow')}</button>`}).join('')}</div>`;
}
function legacy(){return title(dynasty.name,'Legacy')+`${throneHTML()}${chaseHTML()}<!--career-entry-->${trophyRoomHTML()}${tiersHTML()}${droughtsHTML()}${milestonesHTML()}${seasonsLineHTML()}<p class="sport-note">Honors and career records belong to the selected dynasty.</p>`}
