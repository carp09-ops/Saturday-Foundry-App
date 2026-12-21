/* Watch: look for live streams now (10.1.73).
   The live checker normally runs on a timer. Opening the app or the Watch tab also asks it to look
   right away, at most once every two minutes per device, so a coach who just went live shows up
   without waiting for the next timed run. It only triggers the existing checker; it writes nothing. */
const WATCH_CHECK_KEY='sf_watch_check_v1',WATCH_CHECK_FN='/functions/v1/stream-live-check';
let watchCheck={busy:false,at:0,error:''};
function watchCheckLast(){let stored=0;try{stored=Number(localStorage.getItem(WATCH_CHECK_KEY))||0}catch(e){}return Math.max(watchCheck.at,stored)}
async function watchCheckNow(manual=false){
 const token=session()?.access_token;
 if(!token||!dynasty||!season||watchCheck.busy||mutationPending||busy||(typeof document!=='undefined'&&document.hidden))return;
 if(Date.now()-watchCheckLast()<(manual?30000:120000))return;
 watchCheck={busy:true,at:watchCheck.at,error:''};watchCheckPaint();
 try{
  await req(WATCH_CHECK_FN,{token,timeoutMs:30000});
  watchCheck={busy:false,at:Date.now(),error:''};try{localStorage.setItem(WATCH_CHECK_KEY,String(watchCheck.at))}catch(e){}
  liveRefreshAt=0;await refreshLiveStatus();
 }catch(e){watchCheck={busy:false,at:watchCheck.at,error:'Could not check for live streams just now.'}}
 watchCheckPaint();
}
function watchCheckText(){
 if(watchCheck.busy)return 'Checking for live streams…';
 if(watchCheck.error)return watchCheck.error;
 const at=watchCheckLast();if(!at)return 'Live streams are checked every few minutes.';
 const mins=Math.floor((Date.now()-at)/60000);
 return 'Checked for live streams '+(mins<1?'just now':mins===1?'a minute ago':mins<60?mins+' minutes ago':'a while ago')+'.';
}
function watchCheckPaint(){
 const main=$('mainContent');if(!main||route!=='watch'||busy||loadError)return;
 let box=main.querySelector(':scope > .sf-watch-check');
 if(!box){const anchor=main.querySelector(':scope > .watch-twitch, :scope > .watch-stage, :scope > .watch-slate');if(!anchor)return;box=document.createElement('div');box.className='sf-watch-check';box.setAttribute('role','status');main.insertBefore(box,anchor)}
 box.innerHTML=`<span>${esc(watchCheckText())}</span><button class="textlink" ${watchCheck.busy?'disabled':''} onclick="watchCheckNow(true)">Check now</button>`;
}
const watchCheckBaseRender=render;
render=function(){watchCheckBaseRender();try{watchCheckPaint()}catch(e){}};
const watchCheckBaseGo=go;
go=function(r){const out=watchCheckBaseGo.apply(this,arguments);try{if(r==='watch')watchCheckNow()}catch(e){}return out};
const watchCheckBaseLoaded=afterSeasonLoaded;
afterSeasonLoaded=function(){const out=watchCheckBaseLoaded.apply(this,arguments);try{if(typeof activeSeason==='function'&&activeSeason())watchCheckNow()}catch(e){}return out};
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(!document.hidden&&route==='watch')watchCheckNow()});
