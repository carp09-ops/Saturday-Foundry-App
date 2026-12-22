/* Live scores read from coach streams (10.1.76).
   The stream checker reads the scoreboard about every five minutes while a coach is live. The app
   only shows that reading: it is never a result and never touches records or standings. A reading
   disappears once the game is final, the coach goes offline, or it is more than 20 minutes old. */
let liveTickBusy=false;
const liveSignature=()=>JSON.stringify([(model.liveStatus||[]).map(r=>r.person_id),liveScores.map(s=>[s.game_id,s.away_score,s.home_score,s.period,s.clock])]);
function liveScoreLine(g){const s=liveScoreFor(g);return s?`<b>${esc(g.away)} ${esc(s.away_score)}, ${esc(g.home)} ${esc(s.home_score)}</b><span>${esc([livePeriod(s),'from the stream '+liveAge(s)].filter(Boolean).join(' · '))}</span>`:''}
function liveScorePaint(){
 const stage=document.querySelector('#mainContent .watch-stage,#mainContent .watch-twitch,#mainContent .watch-slate');if(route!=='watch'||!stage)return;
 const pick=(model.coachStreams||[]).find(c=>c&&String(c.person_id)===String(liveWatchPick())),g=pick&&liveRowFor(pick.person_id)?coachMatchup(pick):null,html=g?liveScoreLine(g):'';
 let box=document.querySelector('#mainContent .sf-live-score');
 if(!html){box?.remove();return}
 if(!box){box=document.createElement('div');box.className='sf-live-score';box.setAttribute('role','status');const after=stage.closest('.watch-twitch')||stage;after.insertAdjacentElement('afterend',box)}
 if(box.innerHTML!==html)box.innerHTML=html;
}
// The same choice the Watch page makes for its main player.
function liveWatchPick(){const cs=watchCoaches(),ordered=[...cs].sort((a,b)=>(liveRowFor(b.person_id)?1:0)-(liveRowFor(a.person_id)?1:0)||String(a.coach_name).localeCompare(String(b.coach_name)));return (ordered.find(c=>String(c.person_id)===String(watchPick))||ordered.find(c=>liveRowFor(c.person_id))||ordered.find(c=>String(c.person_id)===String(myCoach()))||ordered[0])?.person_id}
async function liveScoreTick(){
 if(liveTickBusy||!session()?.access_token||!dynasty||!season?.is_active||busy||loadError||mutationPending||document.hidden||!['home','scores','watch'].includes(route))return;
 liveTickBusy=true;const id=dynasty.dynasty_id,before=liveSignature();
 try{
  const rows=await readLive(uid(id));if(dynasty?.dynasty_id!==id)return;
  const s=splitLiveRows(rows);
  // On Watch only the score line is repainted, so a playing video is never restarted.
  if(route==='watch'){const was=JSON.stringify((model.liveStatus||[]).map(r=>r.person_id)),now=JSON.stringify(s.live.map(r=>r.person_id));if(was===now)liveScorePaint();return}
  model={...model,liveStatus:s.live,recentBroadcasts:s.recents};
  if(liveSignature()===before||busy||mutationPending||!['home','scores'].includes(route)||document.querySelector('dialog[open]')||document.activeElement?.matches?.('input,select,textarea'))return;
  const top=$('screenViewport')?.scrollTop||0;render();const v=$('screenViewport');if(v&&top)v.scrollTop=top;
 }catch(e){/* the next tick tries again */}finally{liveTickBusy=false}
}
const liveScoreBaseRender=render;
render=function(){liveScoreBaseRender();try{liveScorePaint()}catch(e){}};
setInterval(liveScoreTick,60000);
