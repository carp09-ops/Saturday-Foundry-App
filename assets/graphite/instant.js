/* Instant open (10.1.71).
   The last league you had open is kept on the device. On launch it is shown at once and the normal
   load then runs behind it and replaces it. With no connection the kept copy stays on screen with a
   notice. Reads only: nothing here writes to the league, and the kept copy is never sent anywhere.
   It is tied to the signed-in user and the app version, is cleared on sign-out, and is only ever
   taken from the active season, so browsing the archive cannot change what opens next time. */
const INSTANT_DB='sf_instant_v1',INSTANT_STORE='league',INSTANT_KEY='last';
let quietLoad=false,quietNext=false,staleError='',instantBooted=false,instantAt=0,instantWeek=null,instantSaveTimer=0;
function instantUser(){try{const s=session();if(!s?.access_token)return '';if(s.user?.id)return String(s.user.id);return String(JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub||'')}catch(e){return ''}}
function instantDb(){return new Promise((resolve,reject)=>{try{const r=indexedDB.open(INSTANT_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(INSTANT_STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('blocked'))}catch(e){reject(e)}})}
async function instantGet(){const db=await instantDb();try{return await new Promise((resolve,reject)=>{const r=db.transaction(INSTANT_STORE).objectStore(INSTANT_STORE).get(INSTANT_KEY);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error)})}finally{db.close()}}
async function instantPut(value){const db=await instantDb();try{await new Promise((resolve,reject)=>{const t=db.transaction(INSTANT_STORE,'readwrite');if(value)t.objectStore(INSTANT_STORE).put(value,INSTANT_KEY);else t.objectStore(INSTANT_STORE).delete(INSTANT_KEY);t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}finally{db.close()}}
function instantClear(){clearTimeout(instantSaveTimer);if(typeof indexedDB==='undefined')return;instantPut(null).catch(()=>{})}
// True only for the first launch call, and only where a kept copy could exist.
function instantPending(){return !instantBooted&&typeof indexedDB!=='undefined'&&!!instantUser()}
async function instantOpen(){
 instantBooted=true;
 try{
  const user=instantUser();if(!user)return;
  const snap=await Promise.race([instantGet(),new Promise(r=>setTimeout(()=>r(null),600))]);
  if(!snap||snap.v!==SITE_VERSION||snap.user!==user||instantUser()!==user||mutationPending)return;
  const m=snap.model,d=m?.dynasties?.find(x=>x.dynasty_id===snap.dynastyId),se=m?.seasons?.find(x=>x.season_id===snap.seasonId);
  if(!d||!se||!se.is_active)return;
  const pref=preference();if(pref.dynasty&&pref.dynasty!==snap.dynastyId)return;
  model={...model,...m};dynasty=d;season=se;week=num(snap.week);instantWeek=week;
  selectedTeam=snap.selectedTeam||null;selectedCoach=snap.selectedCoach||null;conference=snap.conference||'';
  selectedGame=selectedStory=null;scope='all';route='home';trail=[];updatedAt=new Date(snap.at);instantAt=snap.at;
  busy=false;loadError='';staleError='';quietLoad=true;render();
 }catch(e){quietLoad=false}
}
// Called at the top of every load. A load the user started ends the quiet refresh; the steps the
// launch chain starts itself pass through.
function instantEnter(){instantBooted=true;if(quietLoad&&!quietNext){quietLoad=false;staleError=''}quietNext=false}
function instantDrop(){quietLoad=false;quietNext=false;staleError=''}
function beginLoad(){if(quietLoad)return;busy=true;loadError='';render()}
function loadFailed(e){
 if(quietLoad){quietLoad=false;quietNext=false;staleError=e?.message||'offline';instantMark();return}
 busy=false;loadError=e.message;render();
}
function instantKeep(){
 if(!quietLoad)return null;
 return {route,trail,scope,selectedGame,selectedStory,selectedTeam,selectedCoach,conference,week,scroll:$('screenViewport')?.scrollTop||0};
}
// The fresh league has just replaced the kept copy. Leave the person where they are.
function instantFinish(keep){
 quietLoad=false;quietNext=false;staleError='';
 const fresh={selectedTeam,selectedCoach,conference},hasGame=id=>games().some(g=>g.id===id);
 route=keep.route;trail=keep.trail;scope=keep.scope;selectedStory=keep.selectedStory;
 selectedTeam=keep.selectedTeam&&teamData(keep.selectedTeam)?keep.selectedTeam:fresh.selectedTeam;
 selectedCoach=keep.selectedCoach||fresh.selectedCoach;conference=keep.conference||fresh.conference;
 selectedGame=keep.selectedGame&&hasGame(keep.selectedGame)?keep.selectedGame:null;
 if(['game','result','resultreview'].includes(route)&&!selectedGame&&!(resultDraft&&hasGame(resultDraft.gameId))){route='home';trail=[]}
 if(keep.week!==instantWeek)week=keep.week;
 savePreference();
 const typing=document.activeElement?.matches?.('input,select,textarea')||!!document.querySelector('dialog[open]')||['result','resultreview','addgame'].includes(route);
 if(typing){instantMark();return}
 render();const v=$('screenViewport');if(v&&keep.scroll)v.scrollTop=keep.scroll;
}
function instantSave(){
 if(typeof indexedDB==='undefined')return;clearTimeout(instantSaveTimer);
 instantSaveTimer=setTimeout(()=>{
  try{
   const user=instantUser();if(!user||!dynasty||!season||busy||loadError||quietLoad||browsingArchive()||!season.is_active)return;
   const snap={v:SITE_VERSION,user,at:Date.now(),dynastyId:dynasty.dynasty_id,seasonId:season.season_id,week:model.seasonWeek??week,selectedTeam:myTeam()||null,selectedCoach:myCoach()||null,conference:program(myTeam())?.conference||'',model:JSON.parse(JSON.stringify(model))};
   instantPut(snap).catch(()=>{});
  }catch(e){}
 },1200);
}
function instantRetry(){if(quietLoad||busy||mutationPending)return;staleError='';quietLoad=true;quietNext=true;instantMark();start()}
function instantMark(){
 const app=$('app'),main=$('mainContent');if(!app)return;
 app.classList.toggle('sf-refreshing',quietLoad);
 const old=main?.querySelector(':scope > .sf-stale'),show=!!staleError&&!!session()?.access_token&&!busy&&!loadError&&!!season;
 if(!show){old?.remove();return}
 if(old||!main)return;
 const when=instantAt?new Date(instantAt).toLocaleString([], {weekday:'short',hour:'numeric',minute:'2-digit'}):'earlier';
 const html=`<div class="notice sf-stale" role="status">Can't reach the league right now. Showing it as of ${esc(when)}. <button class="textlink" onclick="instantRetry()">Try again</button></div>`,anchor=main.querySelector(':scope > .md-rail')||main.querySelector(':scope > .md-stage');
 if(anchor)anchor.insertAdjacentHTML('afterend',html);else main.insertAdjacentHTML('afterbegin',html);
}
const instantBaseRender=render;
render=function(){instantBaseRender();try{instantMark()}catch(e){}};
const instantBaseLogout=logout;
logout=async function(){if(!mutationPending){instantDrop();instantClear()}return instantBaseLogout()};
if(typeof window!=='undefined')window.addEventListener('online',()=>{if(staleError)instantRetry()});
