/* Phone alerts (10.1.72). Opt-in per device from Account. The app only ever sends the sender a
   league id after a save ("something changed here"); the database decides who is told and what. */
const ALERTS_KEY='sf_alerts_v1',ALERTS_FN='/functions/v1/push-notify',ALERT_KINDS=[['score','Opponent reported a score','Your opponent entered a final for you to confirm.'],['week','Week advanced','The league moved to a new week.'],['live','A coach goes live','Someone in your league started streaming.']];
let alertsState={ready:false,on:false,busy:false,error:''};
function alertsPrefs(){try{const p=JSON.parse(localStorage.getItem(ALERTS_KEY)||'{}');return {score:p.score!==false,week:p.week!==false,live:p.live!==false}}catch(e){return {score:true,week:true,live:true}}}
function alertsSupported(){return typeof navigator!=='undefined'&&'serviceWorker' in navigator&&typeof window!=='undefined'&&'PushManager' in window&&'Notification' in window}
function alertsNeedsInstall(){try{const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);return ios&&!(navigator.standalone||matchMedia('(display-mode: standalone)').matches)}catch(e){return false}}
function alertsKeyBytes(text){const pad='='.repeat((4-text.length%4)%4),raw=atob((text+pad).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
async function alertsSubscription(){if(!alertsSupported())return null;const reg=await navigator.serviceWorker.getRegistration('/');return reg?reg.pushManager.getSubscription():null}
async function alertsRefresh(){try{const sub=await alertsSubscription();alertsState={...alertsState,ready:true,on:!!sub&&Notification.permission==='granted'}}catch(e){alertsState={...alertsState,ready:true,on:false}}alertsPaint()}
async function alertsSave(sub){const j=sub.toJSON();await readRpc('push_subscribe',{p_endpoint:j.endpoint,p_p256dh:j.keys?.p256dh,p_auth:j.keys?.auth,p_alerts:alertsPrefs(),p_user_agent:navigator.userAgent})}
async function alertsEnable(){
 if(alertsState.busy||!alertsSupported())return;alertsState={...alertsState,busy:true,error:''};alertsPaint();
 try{
  // Ask first, straight from the tap: iPhone only allows the permission prompt inside the gesture.
  const permission=await Notification.requestPermission();
  if(permission!=='granted')throw Error(permission==='denied'?'Alerts are blocked for Saturday Foundry in your phone settings.':'Alerts were not allowed.');
  const reg=await navigator.serviceWorker.register('/sw.js',{scope:'/'});await navigator.serviceWorker.ready;
  const key=(await req(ALERTS_FN,{token:session()?.access_token,retry:1}))?.publicKey;if(!key)throw Error('Alerts are not available right now.');
  const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:alertsKeyBytes(key)});
  await alertsSave(sub);alertsState={ready:true,on:true,busy:false,error:''};
 }catch(e){alertsState={...alertsState,busy:false,on:false,error:e?.message||'Alerts could not be turned on.'}}
 alertsPaint();
}
async function alertsDisable(quiet=false){
 if(alertsState.busy)return;alertsState={...alertsState,busy:true,error:''};if(!quiet)alertsPaint();
 try{const sub=await alertsSubscription();if(sub){try{await readRpc('push_unsubscribe',{p_endpoint:sub.endpoint})}catch(e){}await sub.unsubscribe()}}catch(e){}
 alertsState={ready:true,on:false,busy:false,error:''};if(!quiet)alertsPaint();
}
async function alertsToggle(kind,on){
 const p={...alertsPrefs(),[kind]:!!on};try{localStorage.setItem(ALERTS_KEY,JSON.stringify(p))}catch(e){}
 try{const sub=await alertsSubscription();if(sub)await alertsSave(sub)}catch(e){alertsState={...alertsState,error:'That change could not be saved. Try again.'}}
 alertsPaint();
}
// Tell the sender a league changed. Never blocks or fails the save that triggered it.
function alertsPoke(){try{const id=dynasty?.dynasty_id,token=session()?.access_token;if(!id||!token)return;req(ALERTS_FN,{method:'POST',body:{dynasty_id:id},token,timeoutMs:8000}).catch(()=>{})}catch(e){}}
function alertsHtml(){
 const p=alertsPrefs(),s=alertsState;let body;
 if(!alertsSupported())body=alertsNeedsInstall()?'<p class="muted">On iPhone, alerts work from the Home Screen app. In Safari tap Share, then Add to Home Screen, open Saturday Foundry from there and come back to this screen.</p>':'<p class="muted">This browser does not support alerts.</p>';
 else if(alertsNeedsInstall())body='<p class="muted">On iPhone, alerts work from the Home Screen app. In Safari tap Share, then Add to Home Screen, open Saturday Foundry from there and come back to this screen.</p>';
 else if(!s.ready)body='<p class="muted">Checking this device…</p>';
 else if(!s.on)body=`<p class="muted">Get a phone alert when your opponent reports a score, the league moves to a new week, or a coach goes live. Off until you turn it on, for this device only.</p><button class="primary" ${s.busy?'disabled':''} onclick="alertsEnable()">${s.busy?'Turning on…':'Turn on alerts'}</button>`;
 else body=`${ALERT_KINDS.map(([k,n,d])=>`<label class="sf-alert-row"><input type="checkbox" ${p[k]?'checked':''} onchange="alertsToggle('${k}',this.checked)"><span><strong>${n}</strong><small>${d}</small></span></label>`).join('')}<button class="secondary" ${s.busy?'disabled':''} onclick="alertsDisable()">Turn off alerts on this device</button>`;
 return `<div class="sectionhead"><h2>Alerts</h2></div>${body}${s.error?`<p class="error-message" role="alert">${esc(s.error)}</p>`:''}`;
}
function alertsPaint(){
 const main=$('mainContent');if(!main||route!=='account'||!session()?.access_token||busy||loadError)return;
 let box=main.querySelector(':scope > .sf-alerts');
 if(!box){box=document.createElement('section');box.className='sf-alerts';const anchor=main.querySelector(':scope > .md-look')||main.querySelector(':scope > .footer');if(anchor)main.insertBefore(box,anchor);else main.appendChild(box)}
 box.innerHTML=alertsHtml();
}
const alertsBaseRender=render;
render=function(){alertsBaseRender();try{if(route==='account'){alertsPaint();if(!alertsState.ready&&alertsSupported())alertsRefresh();else if(!alertsSupported())alertsState.ready=true}}catch(e){}};
const alertsBaseRefreshCurrent=refreshCurrent;
refreshCurrent=async function(...args){alertsPoke();return alertsBaseRefreshCurrent.apply(this,args)};
const alertsBaseLogout=logout;
logout=async function(){if(!mutationPending){try{await Promise.race([alertsDisable(true),new Promise(r=>setTimeout(r,2500))])}catch(e){}}return alertsBaseLogout()};
