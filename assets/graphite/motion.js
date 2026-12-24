/* ==========================================================================
   Tile motion (10.1.82). The app rebuilds the page on every data refresh, so motion
   is tied to opening a screen, never to a render. A refresh that lands mid-entrance
   picks the motion up where it was; any later refresh shows the page as it stands.
   ========================================================================== */
const MOTION_TILES='.sports-card,.market-card,.story-card,.news-row,.league-choice,.program-choice,.recent-row,.team-directory-row,.career-trophy,.career-chapter,.row,.trophygrid button,.chase-row,.reign,.tier-card,.shelf-item,.drought-card,.ms-card,.week-progress,.home-bye,.an-home,.an-hero,.an-tile,.an-insight,.an-card,.office-list-row';
const MOTION_MAX=8,MOTION_STEP=45,MOTION_TILE_MS=420,MOTION_BAR_MS=600;
let motionRoute='',motionAt=0,motionSkip=false,motionBars=new Map(),motionWatch=null;
function motionOff(){return mdClassic()||navStill()}
// The first tiles on screen, outermost only, in reading order.
function motionTiles(main){
 const floor=window.innerHeight||900,out=[];
 for(const el of main.querySelectorAll(MOTION_TILES)){
  if(el.closest('.md-stage')||el.parentElement.closest(MOTION_TILES))continue;
  const r=el.getBoundingClientRect();if(r.bottom<0)continue;if(r.top>floor)break;
  out.push(el);if(out.length===MOTION_MAX)break;
 }
 return out;
}
function motionArrive(main,age){
 const tiles=motionTiles(main);if(!tiles.length)return;
 main.classList.add('motion-in');
 tiles.forEach((el,i)=>{
  el.classList.add('motion-tile');el.style.setProperty('--motion-at',Math.round(i*MOTION_STEP-age)+'ms');
  let host=el;while(host.parentElement&&host.parentElement!==main)host=host.parentElement;if(host!==el)host.classList.add('motion-host');
 });
}
/* Each chart grows the first time it is seen in a visit. Its title is its identity across renders. */
function motionCharts(main,now){
 motionWatch?.disconnect();motionWatch=null;
 if(route!=='analytics'||typeof IntersectionObserver!=='function')return;
 const wait=[];
 for(const card of main.querySelectorAll('.an-card')){
  if(!card.querySelector('.an-bar,.an-run,.an-track i,.an-tape-mid i'))continue;
  const key=card.querySelector('h2')?.textContent||card.id;if(!key)continue;
  const seen=motionBars.get(key);
  if(seen===undefined){card.classList.add('motion-wait');wait.push([card,key])}
  else if(now-seen<MOTION_BAR_MS)motionGrow(card,now-seen);
 }
 if(!wait.length)return;
 const keys=new Map(wait);
 motionWatch=new IntersectionObserver((entries,o)=>{for(const e of entries)if(e.isIntersecting){o.unobserve(e.target);motionBars.set(keys.get(e.target),performance.now());motionGrow(e.target,0)}},{root:$('screenViewport'),rootMargin:'0px 0px -90px 0px'});
 wait.forEach(([card])=>motionWatch.observe(card));
}
function motionGrow(card,age){card.style.setProperty('--motion-at',-Math.round(age)+'ms');card.classList.remove('motion-wait');card.classList.add('motion-grow')}
function motionDecorate(swiped){
 const main=$('mainContent');
 if(!main||!$('app')?.classList.contains('md-ready')||motionOff()){motionRoute='';motionWatch?.disconnect();motionWatch=null;return}
 const now=performance.now();
 if(motionRoute!==route){motionRoute=route;motionAt=now;motionSkip=swiped;motionBars=new Map()}
 // After a swipe the page has already slid in under the finger, so its tiles stay put.
 if(!motionSkip&&now-motionAt<MOTION_MAX*MOTION_STEP+MOTION_TILE_MS)motionArrive(main,now-motionAt);
 motionCharts(main,now);
}
const motionBaseRender=render;
render=function(){const swiped=navQuiet;motionBaseRender();try{motionDecorate(swiped)}catch(e){console.error('Motion layer',e);document.querySelectorAll('.motion-wait').forEach(x=>x.classList.remove('motion-wait'))}};
