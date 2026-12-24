/* ==========================================================================
   Analytics (10.1.74) — one numbers destination for the league.
   League, Coaches and Compare views, computed in the browser from the completed
   coach games the app has already loaded (model.history). Nothing here writes.
   Season analysis and League intelligence fold into this screen: their tables
   (this season's scoring, power rankings, power index, luck) live on here and
   the old routes open it.
   ========================================================================== */
routes.add('analytics');
let anView='league',anScope='all',anCoach=null,anPair=[null,null],anJump=null,anMemo={src:null,len:-1,rows:[]};
const AN_SLOTS=6,AN_MIN=5,AN_CLOSE=8;
const anPct=(x,d=1)=>(x*100).toFixed(d)+'%',anF1=x=>(Math.round(x*10)/10).toFixed(1),anSigned=x=>(x>0?'+':x<0?'−':'')+anF1(Math.abs(x)),anInt=x=>(x>0?'+':x<0?'−':'')+Math.abs(Math.round(x));
const anN=v=>Number(v)||0,anOrd=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');

/* ---- data ---------------------------------------------------------------- */
function anAll(){
 const src=model.history||[];if(anMemo.src===src&&anMemo.len===src.length)return anMemo.rows;
 const rows=recordBookGames().map(g=>{const pf=Number(g.points_for),pa=Number(g.points_against);return {...g,pf,pa,m:pf-pa,res:g.result==='W'||g.result==='L'?g.result:pf>pa?'W':pf<pa?'L':''}}).filter(g=>g.res)
  .sort((a,b)=>anN(a.season_number)-anN(b.season_number)||anN(a.week_number)-anN(b.week_number));
 anMemo={src,len:src.length,rows};return rows;
}
function anScopes(){return [['all','All seasons'],['season','Season '+(season?.season_number??'')],['ranked','vs Top 25'],['close','Close games']]}
function anRows(scope=anScope){
 const all=anAll();
 if(scope==='season')return all.filter(g=>anN(g.season_number)===anN(season?.season_number));
 if(scope==='ranked')return all.filter(g=>anN(g.opponent_rank)>0);
 if(scope==='close')return all.filter(g=>Math.abs(g.m)<=AN_CLOSE);
 return all;
}
/* Coaches keep one colour slot for good: the order comes from every game on record,
   never from the filter or the standings, so a filter cannot repaint a coach. */
function anCoaches(){
 const by=new Map();
 anAll().forEach(g=>{let c=by.get(g.person_id);if(!c){c={pid:g.person_id,name:recordCoachName(g.person_id),first:anN(g.season_number)*100+anN(g.week_number),n:0};by.set(g.person_id,c)}c.n++});
 return [...by.values()].filter(c=>c.n>=AN_MIN).sort((a,b)=>a.first-b.first||a.name.localeCompare(b.name)).map((c,i)=>({...c,slot:i}));
}
function anLeftOut(){const keep=new Set(anCoaches().map(c=>c.pid));return new Set(anAll().filter(g=>!keep.has(g.person_id)).map(g=>g.person_id)).size}
function anColor(pid){const c=anCoaches().find(c=>c.pid===pid);return c&&c.slot<AN_SLOTS?`var(--an-${c.slot+1})`:'var(--an-other)'}
function anAgg(rows){let w=0,l=0,pf=0,pa=0;rows.forEach(g=>{g.res==='W'?w++:l++;pf+=g.pf;pa+=g.pa});const n=w+l;return {n,w,l,pct:n?w/n:0,pf,pa,ppg:n?pf/n:0,pag:n?pa/n:0,margin:n?(pf-pa)/n:0}}
function anSeasons(rows){return [...new Set(rows.map(g=>anN(g.season_number)))].sort((a,b)=>a-b)}
function anSplit(rows){return {all:anAgg(rows),home:anAgg(rows.filter(g=>g.home_away==='home')),away:anAgg(rows.filter(g=>g.home_away==='away')),ranked:anAgg(rows.filter(g=>anN(g.opponent_rank)>0)),one:anAgg(rows.filter(g=>Math.abs(g.m)<=AN_CLOSE))}}
function anStreaks(rows){let best=0,run=0;rows.forEach(g=>{run=g.res==='W'?run+1:0;best=Math.max(best,run)});let cur=0;const last=rows.at(-1)?.res;for(let i=rows.length-1;i>=0&&rows[i].res===last;i--)cur++;return {best,cur,last}}
function anSd(rows){if(!rows.length)return 0;const mean=rows.reduce((s,g)=>s+g.m,0)/rows.length;return Math.sqrt(rows.reduce((s,g)=>s+(g.m-mean)**2,0)/rows.length)}
function anMine(rows,pid){return rows.filter(g=>g.person_id===pid)}
function anUnique(rows){const by=new Map();rows.forEach(g=>{const k=g.id||[g.season_number,g.week_number,g.team_name,g.opponent_team].join('|');if(!by.has(k))by.set(k,[]);by.get(k).push(g)});return [...by.values()]}
function anTeamOf(pid){return (model.programs||[]).find(p=>p.person_id===pid)?.team_id||anMine(anAll(),pid).at(-1)?.team_id||null}
function anTeamName(pid){return (model.programs||[]).find(p=>p.person_id===pid)?.team_name||anMine(anAll(),pid).at(-1)?.team_name||''}
/* Expected wins: points scored and allowed (Pythagorean). The exponent is fitted to this
   league so the coaches net to zero; the stock 2.37 overrates leagues full of blowouts. */
function anExponent(rows,coaches){
 const aggs=coaches.map(c=>anAgg(anMine(rows,c.pid))).filter(a=>a.n&&a.pf>0&&a.pa>0);
 if(rows.length<30||aggs.length<2)return 2.37;
 let best=2.37,err=Infinity;
 for(let i=100;i<=400;i++){const e=i/100,d=Math.abs(aggs.reduce((s,a)=>s+a.w-a.n*a.pf**e/(a.pf**e+a.pa**e),0));if(d<err-1e-9){err=d;best=e}}
 return best;
}
function anLuck(a,e){if(!a.n||!(a.pf>0||a.pa>0))return {exp:0,luck:0};const exp=a.n*a.pf**e/(a.pf**e+a.pa**e);return {exp,luck:a.w-exp}}
function anModel(){
 const rows=anRows(),coaches=anCoaches(),e=anExponent(rows,coaches),recs=intelTeamRecs();
 const list=coaches.map(c=>{const mine=anMine(rows,c.pid),sp=anSplit(mine),st=anStreaks(mine);return {...c,color:anColor(c.pid),rows:mine,...sp,...st,sd:anSd(mine),...anLuck(sp.all,e),power:coachPower(c.pid,mine,recs),active:(model.programs||[]).some(p=>p.person_id===c.pid)}}).filter(c=>c.all.n);
 const games=anUnique(rows),league={...anSplit(rows),games:games.length,h2h:games.filter(g=>new Set(g.map(x=>x.person_id)).size>1).length,ot:games.filter(g=>g[0].overtime).length,sd:list.length?list.reduce((s,c)=>s+c.sd,0)/list.length:0};
 return {rows,coaches:list,league,seasons:anSeasons(rows),exp:e};
}

/* ---- chart pieces (inline SVG; colour is identity, text stays in text tokens) --- */
function anT(x,y,s,o={}){return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}"${o.ink?' class="i"':''}${o.anchor?` text-anchor="${o.anchor}"`:''}${o.size||o.weight?` style="${o.size?`font-size:${o.size}px;`:''}${o.weight?`font-weight:${o.weight}`:''}"`:''}>${esc(s)}</text>`}
function anSvg(w,h,body,label){return `<svg class="an-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`}
function anLegend(items){return items.length>1?`<div class="an-legend">${items.map(([n,c])=>`<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}</div>`:''}
function anBarPath(x,y,w,h,r=4){r=Math.min(r,h,w/2);return `M${x.toFixed(1)},${(y+h).toFixed(1)} V${(y+r).toFixed(1)} Q${x.toFixed(1)},${y.toFixed(1)} ${(x+r).toFixed(1)},${y.toFixed(1)} H${(x+w-r).toFixed(1)} Q${(x+w).toFixed(1)},${y.toFixed(1)} ${(x+w).toFixed(1)},${(y+r).toFixed(1)} V${(y+h).toFixed(1)} Z`}
function anTicks(lo,hi,n=4){const step=[1,2,5,10,20,25,50,100].find(s=>(hi-lo)/s<=n)||Math.ceil((hi-lo)/n),out=[];for(let t=Math.ceil(lo/step)*step;t<=hi+1e-9;t+=step)out.push(t);return out}
function anLines(series,xl,o={}){
 const w=o.w||326,h=o.h||190,ymin=o.ymin??0,ymax=o.ymax??1,fmt=o.fmt||(v=>Math.round(v*100)+'%'),ticks=o.ticks||[0,.25,.5,.75,1],padR=o.padR??50,pl=38,pt=10,pb=22,pw=w-pl-padR,ph=h-pt-pb,n=xl.length;
 const X=i=>pl+(n>1?pw*i/(n-1):pw/2),Y=v=>pt+ph*(1-(v-ymin)/(ymax-ymin)),every=Math.ceil(n/8);
 let b=ticks.map(t=>`<line class="g" x1="${pl}" x2="${pl+pw}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}"/>`+anT(pl-6,Y(t)+3.5,fmt(t),{anchor:'end'})).join('');
 b+=xl.map((x,i)=>i%every===0||i===n-1?anT(X(i),h-6,x,{anchor:'middle'}):'').join('');
 const ends=[];
 series.forEach(s=>{
  const pts=s.v.map((v,i)=>v==null?null:[X(i),Y(Math.max(ymin,Math.min(ymax,v))),v,i]).filter(Boolean);
  if(pts.length>1)b+=`<polyline class="ln" style="stroke:${s.c}" points="${pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')}"/>`;
  pts.forEach((p,k)=>{b+=`<circle class="dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${k===pts.length-1?4.5:2.6}" style="fill:${s.c}"><title>${esc(s.n)} · ${esc(xl[p[3]])}: ${esc(fmt(p[2]))}</title></circle>`});
  if(pts.length&&pts.at(-1)[3]===n-1)ends.push({y:pts.at(-1)[1],x:pts.at(-1)[0],s});
 });
 if(padR>20){ends.sort((a,b)=>a.y-b.y);for(let k=1;k<ends.length;k++)if(ends[k].y-ends[k-1].y<13)ends[k].y=ends[k-1].y+13;const over=ends.length?ends.at(-1).y-(h-pb):0;if(over>0)ends.forEach(e=>e.y-=over);ends.forEach(e=>{b+=anT(Math.min(e.x+8,w-padR+8),e.y+3.5,e.s.n.length>8?e.s.n.slice(0,7)+'…':e.s.n,{ink:1})})}
 return anSvg(w,h,b,o.label||'Line chart');
}
function anSpark(vals,color='var(--accent)',w=96,h=30){
 const v=vals.filter(x=>x!=null);if(v.length<2)return '';
 const mn=Math.min(...v),mx=Math.max(...v),rng=mx-mn||1,X=i=>2+(w-8)*i/(v.length-1),Y=x=>4+(h-8)*(1-(x-mn)/rng);
 return `<svg class="an-spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${v.map((x,i)=>X(i).toFixed(1)+','+Y(x).toFixed(1)).join(' ')}"/><circle class="dot" cx="${X(v.length-1).toFixed(1)}" cy="${Y(v.at(-1)).toFixed(1)}" r="4" style="fill:${color}"/></svg>`;
}
function anDumbbell(list){
 const w=326,rh=34,h=rh*list.length+26,pl=58,pw=w-pl-34,vals=list.flatMap(c=>[c.all.ppg,c.all.pag]),lo=Math.floor(Math.min(...vals)/2)*2-2,hi=Math.ceil(Math.max(...vals)/2)*2+2,X=v=>pl+pw*(v-lo)/(hi-lo);
 let b=anTicks(lo,hi,5).map(t=>`<line class="g" x1="${X(t).toFixed(1)}" x2="${X(t).toFixed(1)}" y1="4" y2="${h-22}"/>`+anT(X(t),h-6,t,{anchor:'middle'})).join('');
 list.forEach((c,i)=>{
  const y=4+rh*i+rh/2,a=X(c.all.pag),s=X(c.all.ppg),left=Math.min(a,s),right=Math.max(a,s);
  b+=anT(0,y+4,c.name.length>8?c.name.slice(0,7)+'…':c.name,{ink:1,size:12})+`<line x1="${a.toFixed(1)}" x2="${s.toFixed(1)}" y1="${y}" y2="${y}" style="stroke:${c.color}" stroke-width="3" stroke-linecap="round" opacity=".55"/>`;
  b+=`<circle class="ring" cx="${a.toFixed(1)}" cy="${y}" r="5" style="stroke:${c.color}"><title>${esc(c.name)} allows ${anF1(c.all.pag)} per game</title></circle><circle class="dot" cx="${s.toFixed(1)}" cy="${y}" r="6" style="fill:${c.color}"><title>${esc(c.name)} scores ${anF1(c.all.ppg)} per game</title></circle>`;
  b+=anT(left-10,y+4,anF1(a<=s?c.all.pag:c.all.ppg),{anchor:'end',ink:1,weight:a<=s?520:640})+anT(right+10,y+4,anF1(a<=s?c.all.ppg:c.all.pag),{ink:1,weight:a<=s?640:520});
 });
 return anSvg(w,h,b,'Points scored and allowed per game by coach');
}
function anHist(rows,w=326,h=170){
 const edges=[[-999,-22,'22+'],[-21,-15,'15–21'],[-14,-8,'8–14'],[-7,-1,'1–7'],[1,7,'1–7'],[8,14,'8–14'],[15,21,'15–21'],[22,999,'22+']],cnt=edges.map(([a,z])=>rows.filter(g=>g.m>=a&&g.m<=z).length),mx=Math.max(1,...cnt),pt=16,pb=34,ph=h-pt-pb,bw=(w-8)/8;
 let b='';
 edges.forEach(([a,,lab],i)=>{const x=4+bw*i+1,bh=ph*cnt[i]/mx,y=pt+ph-bh;
  if(cnt[i])b+=`<path d="${anBarPath(x,y,bw-2,bh)}" class="an-bar ${a>0?'win':'loss'}"><title>${a>0?'Won':'Lost'} by ${lab}: ${cnt[i]} ${cnt[i]===1?'game':'games'}</title></path>`;
  b+=anT(x+bw/2-1,y-5,cnt[i],{anchor:'middle',ink:1})+anT(x+bw/2-1,h-20,lab,{anchor:'middle',size:9.5})});
 b+=`<line class="ax" x1="4" x2="${w-4}" y1="${pt+ph}" y2="${pt+ph}"/><line class="ax" x1="${w/2}" x2="${w/2}" y1="${pt-6}" y2="${h-14}" stroke-dasharray="2 3"/>`+anT(w/4,h-4,'Lost by',{anchor:'middle',ink:1})+anT(3*w/4,h-4,'Won by',{anchor:'middle',ink:1});
 return anSvg(w,h,b,'How many games finished at each margin');
}
function anDiverge(list,w=326){
 const rh=30,h=rh*list.length+6,pl=58,mid=pl+(w-pl-8)/2,half=(w-pl-8)/2-36,mx=Math.max(.1,...list.map(c=>Math.abs(c.luck)));
 let b=`<line class="ax" x1="${mid}" x2="${mid}" y1="0" y2="${h}"/>`;
 list.forEach((c,i)=>{const y=3+rh*i,bw=Math.max(2,half*Math.abs(c.luck)/mx),pos=c.luck>=0,x=pos?mid:mid-bw;
  b+=anT(0,y+16,c.name.length>8?c.name.slice(0,7)+'…':c.name,{ink:1,size:12})+`<rect class="an-run ${pos?'pos':'neg'}" x="${x.toFixed(1)}" y="${y+4}" width="${bw.toFixed(1)}" height="16" rx="4"><title>${esc(c.name)}: ${c.all.w} wins against ${anF1(c.exp)} expected</title></rect>`+anT(pos?mid+bw+6:mid-bw-6,y+16,anSigned(c.luck),{ink:1,size:11,weight:640,anchor:pos?'start':'end'})});
 return anSvg(w,h,b,'Wins above or below expectation by coach');
}
function anHeat(list){
 const cols=[['Overall','all'],['Home','home'],['Away','away'],['vs Top 25','ranked'],['One-score','one']];
 const cell=a=>a.n?`<td style="--a:${Math.max(.06,Math.min(.6,(a.pct-.3)/.7*.6)).toFixed(2)}" title="${a.w}–${a.l}"><b>${Math.round(a.pct*100)}%</b><small>${a.w}–${a.l}</small></td>`:'<td class="na">–</td>';
 return `<div class="an-scroll"><table class="an-heat"><thead><tr><th></th>${cols.map(c=>`<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${list.map(c=>`<tr><th><i style="background:${c.color}"></i>${esc(c.name)}</th>${cols.map(k=>cell(c[k[1]])).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function anShort(name,max=8){const n=String(name||'');if(n.length<=max)return n;const t=(model.teams||[]).find(t=>t.name===n);return t?.abbreviation||n.slice(0,max-1).trimEnd()+'…'}
function anStacked(c,w=326,h=190){
 const ss=anSeasons(c.rows),per=ss.map(s=>({s,...anAgg(c.rows.filter(g=>anN(g.season_number)===s)),team:c.rows.filter(g=>anN(g.season_number)===s).at(-1)?.team_name})),mx=Math.max(1,...per.map(p=>p.n)),pt=18,pb=40,ph=h-pt-pb,slot=w/per.length,bw=Math.min(34,slot-8),yb=pt+ph;
 let b='';
 per.forEach((p,i)=>{const x=slot*i+(slot-bw)/2,hw=ph*p.w/mx,hl=ph*p.l/mx,gap=p.l&&p.w?2:0,yt=yb-hl-hw;
  b+='<g class="an-bar">';
  if(p.l)b+=`<rect class="loss" x="${x.toFixed(1)}" y="${(yb-hl).toFixed(1)}" width="${bw}" height="${Math.max(hl,1).toFixed(1)}" rx="2"><title>Season ${p.s}: ${p.l} ${p.l===1?'loss':'losses'}</title></rect>`;
  if(p.w)b+=`<path d="${anBarPath(x,yt,bw,Math.max(hw-gap,1))}" style="fill:${c.color}"><title>Season ${p.s}: ${p.w} ${p.w===1?'win':'wins'}</title></path>`;
  b+='</g>'+anT(x+bw/2,yt-5,p.w+'–'+p.l,{anchor:'middle',ink:1,size:per.length>9?9:10.5})+anT(x+bw/2,h-24,'S'+p.s,{anchor:'middle',ink:1})+(per.length<=9?anT(x+bw/2,h-10,anShort(p.team,Math.max(5,Math.floor(slot/5.6))),{anchor:'middle',size:9.5}):'')});
 b+=`<line class="ax" x1="0" x2="${w}" y1="${yb}" y2="${yb}"/>`;
 return anSvg(w,h,b,c.name+' wins and losses by season');
}
function anRolling(c,w=326,h=150){
 const r=c.rows.map((_,i)=>{const s=c.rows.slice(Math.max(0,i-9),i+1);return s.filter(g=>g.res==='W').length/s.length});if(r.length<2)return '';
 const pl=38,pr=10,pt=10,pb=20,pw=w-pl-pr,ph=h-pt-pb,X=i=>pl+pw*i/(r.length-1),Y=v=>pt+ph*(1-v);
 let b=[0,.5,1].map(t=>`<line class="${t===.5?'ax':'g'}" x1="${pl}" x2="${pl+pw}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}"${t===.5?' stroke-dasharray="2 3"':''}/>`+anT(pl-6,Y(t)+3.5,Math.round(t*100)+'%',{anchor:'end'})).join('');
 let i=0;const ss=anSeasons(c.rows),every=Math.ceil(ss.length/8);ss.forEach((s,k)=>{const n=c.rows.filter(g=>anN(g.season_number)===s).length;if(i)b+=`<line class="g" x1="${X(i).toFixed(1)}" x2="${X(i).toFixed(1)}" y1="${pt}" y2="${pt+ph}"/>`;if(k%every===0)b+=anT(X(Math.min(r.length-1,i+n/2-.5)),h-5,'S'+s,{anchor:'middle'});i+=n});
 b+=`<polyline class="ln" style="stroke:${c.color}" points="${r.map((v,i)=>X(i).toFixed(1)+','+Y(v).toFixed(1)).join(' ')}"/><circle class="dot" cx="${X(r.length-1).toFixed(1)}" cy="${Y(r.at(-1)).toFixed(1)}" r="4.5" style="fill:${c.color}"><title>Last ten games: ${Math.round(r.at(-1)*100)}%</title></circle>`;
 return anSvg(w,h,b,c.name+' share of the last ten games won, over a career');
}
function anWeekBars(c,games,w=326,h=170){
 if(!games.length)return '';
 const mx=Math.max(1,...games.map(g=>Math.abs(g.m))),pt=18,pb=36,ph=h-pt-pb,slot=w/games.length,bw=Math.min(30,slot-6),tight=games.length>10;
 let b=`<line class="ax" x1="0" x2="${w}" y1="${pt+ph}" y2="${pt+ph}"/>`;
 games.forEach((g,i)=>{const x=slot*i+(slot-bw)/2,bh=Math.max(3,ph*Math.abs(g.m)/mx),y=pt+ph-bh,opp=String(g.opponent_team||'');
  b+=`<path d="${anBarPath(x,y,bw,bh)}" ${g.m>0?`class="an-bar" style="fill:${c.color}"`:'class="an-bar loss"'}><title>Week ${esc(g.week_number)} ${esc(opp)}: ${g.pf}–${g.pa}</title></path>`+anT(x+bw/2,y-5,anInt(g.m),{anchor:'middle',ink:1,size:tight?9:10.5})+anT(x+bw/2,h-20,(tight?'':'W')+g.week_number,{anchor:'middle',ink:1})+(tight?'':anT(x+bw/2,h-7,anShort(opp,Math.max(5,Math.floor(slot/5))),{anchor:'middle',size:8.5}))});
 return anSvg(w,h,b,c.name+' final margin by week');
}
function anBullets(c,M){
 const L=M.league,rows=[
  ['Points per game',c.all.ppg,L.all.ppg,M.coaches.map(x=>x.all.ppg),false,anF1],
  ['Points allowed',c.all.pag,L.all.pag,M.coaches.map(x=>x.all.pag),true,anF1],
  ['One-score win rate',c.one.n?c.one.pct*100:null,L.one.pct*100,M.coaches.filter(x=>x.one.n).map(x=>x.one.pct*100),false,v=>Math.round(v)+'%'],
  ['Win rate vs Top 25',c.ranked.n?c.ranked.pct*100:null,L.ranked.pct*100,M.coaches.filter(x=>x.ranked.n).map(x=>x.ranked.pct*100),false,v=>Math.round(v)+'%'],
  ['Game-to-game swing',c.sd,L.sd,M.coaches.map(x=>x.sd),true,v=>anF1(v)+' pts']];
 return rows.filter(r=>r[1]!=null).map(([lab,v,avg,all,inv,f])=>{const lo=Math.min(avg,...all),hi=Math.max(avg,...all),pad=(hi-lo||1)*.25,a=lo-pad,z=hi+pad,p=x=>Math.max(2,Math.min(100,(x-a)/(z-a)*100)),same=Math.abs(v-avg)<1e-9,good=inv?v<avg:v>avg;
  return `<div class="an-bullet"><div><span>${lab}${inv?' · lower is better':''}</span><b>${f(v)}</b></div><div class="an-track"><i style="width:${p(v).toFixed(0)}%;background:${c.color}"></i><u style="left:${p(avg).toFixed(0)}%"></u></div><small>${same?'Level with':good?'Better than':'Worse than'} the league average of ${f(avg)}</small></div>`}).join('');
}
function anTile(label,value,sub='',spark=''){return `<div class="an-tile"><span>${esc(label)}</span><b>${esc(value)}</b>${sub?`<small>${esc(sub)}</small>`:''}${spark}</div>`}
function anCard(span,heading,note,body,id=''){return `<section class="an-card an-c${span}"${id?` id="${id}"`:''}><h2>${esc(heading)}</h2>${note?`<p>${esc(note)}</p>`:''}${body}</section>`}
function anSeg(){return `<div class="an-seg" role="tablist" aria-label="Analytics view">${[['league','League'],['coach','Coaches'],['compare','Compare']].map(([v,n])=>`<button role="tab" aria-selected="${anView===v}" class="${anView===v?'on':''}" onclick="anSet('view','${v}')">${n}</button>`).join('')}</div>`}
function anChips(){return `<div class="an-chips" role="group" aria-label="Filter games">${anScopes().map(([v,n])=>`<button class="${anScope===v?'on':''}" aria-pressed="${anScope===v}" onclick="anSet('scope','${v}')">${esc(n)}</button>`).join('')}</div>`}
function anScopeNote(){return anScope==='season'?'this season':anScope==='ranked'?'against the Top 25':anScope==='close'?'in one-score games':'across every season'}

/* ---- insights: one sentence, only from recorded results ------------------- */
function anLeagueInsight(M){
 const pool=M.coaches.filter(c=>c.all.n>=AN_MIN);if(!pool.length)return '';
 const lead=[...pool].sort((a,b)=>b.all.pct-a.all.pct||b.all.n-a.all.n)[0],hot=[...M.coaches].filter(c=>c.active&&c.last==='W'&&c.cur>=3).sort((a,b)=>b.cur-a.cur)[0];
 const first=`${lead.name} owns the best win rate ${anScopeNote()} at ${anPct(lead.all.pct)}`;
 if(!hot||anScope==='ranked'||anScope==='close')return first+'.';
 return hot.pid===lead.pid?`${first} and has won ${hot.cur} in a row.`:`${first}, and ${hot.name} has won ${hot.cur} in a row.`;
}
function anCoachInsight(c){
 const last=c.rows.slice(-10),lw=last.filter(g=>g.res==='W').length,ss=anSeasons(c.rows).map(s=>({s,...anAgg(c.rows.filter(g=>anN(g.season_number)===s))})).filter(p=>p.n>=AN_MIN),best=[...ss].sort((a,b)=>b.pct-a.pct||b.w-a.w)[0];
 const tail={season:' this season',ranked:' against the Top 25',close:' decided by one score'}[anScope];
 const form=last.length<AN_MIN?'':tail?`${lw}–${last.length-lw} over the last ${last.length} games${tail}.`:`${lw}–${last.length-lw} over the last ${last.length} games, against a win rate of ${anPct(c.all.pct,0)} overall.`;
 return [form,!tail&&best&&ss.length>1?`Best season: ${best.w}–${best.l} in Season ${best.s}.`:''].filter(Boolean).join(' ');
}

/* ---- sections carried over from Season analysis and League intelligence --- */
function anSeasonTable(){
 const rows=(model.standings||[]).filter(s=>(model.programs||[]).some(p=>p.person_id&&String(p.team_id)===String(s.team_id)));if(!rows.length||!season)return '';
 return anCard(6,'Season '+season.season_number+' scoring','Each coach’s program this season, from completed games.',table(['TEAM','W–L','PPG','ALLOWED'],rows.map(s=>[`<button class="textlink" onclick="openTeam('${uid(s.team_id)}')">${esc(s.team_name)}</button>`,esc(s.wins+'–'+s.losses),num(s.games_played)?fmt(s.points_for/s.games_played):'—',num(s.games_played)?fmt(s.points_against/s.games_played):'—'])),'anSeason');
}
function anPowerCard(M){
 const keep=new Set(M.coaches.map(c=>c.pid)),spr=anScope==='all'||anScope==='season'?(seasonPowerRankings()||[]).filter(p=>keep.has(p.pid)):[],trend=m=>m==null?'<span class="trend new">NEW</span>':m>0?`<span class="trend up">▲${m}</span>`:m<0?`<span class="trend down">▼${-m}</span>`:'<span class="trend flat">—</span>';
 const bar=(pid,score)=>`<div class="an-track"><i style="width:${Math.max(2,Math.min(100,score)).toFixed(0)}%;background:${anColor(pid)}"></i></div>`;
 const season_=spr.length?`<h3>Power rankings · Season ${esc(season.season_number)}</h3>`+spr.map((p,i)=>`<div class="an-rank"><div><b>${i+1}. ${esc(recordCoachName(p.pid))}</b><small>${esc(anTeamName(p.pid))} · ${p.w}–${p.l} this season</small>${bar(p.pid,p.score)}</div><span>${trend(p.move)} <strong>${anF1(p.score)}</strong></span></div>`).join('')+'<p class="an-foot">Season power index with movement against last week.</p>':'';
 const career=anScope==='season'?'':`<h3>${anScope==='all'?'Career power index':'Power index · '+esc(anScopeNote())}</h3>`+[...M.coaches].sort((a,b)=>b.power.score-a.power.score).map((c,i)=>`<div class="an-rank"><div><b>${i+1}. ${esc(c.name)}</b><small>${c.power.w}–${c.power.l} · ${anPct(c.power.pct,0)} win rate · ${anSigned(c.power.mov)} avg margin · ${anPct(c.power.sos,0)} schedule</small>${bar(c.pid,c.power.score)}</div><span><strong>${anF1(c.power.score)}</strong></span></div>`).join('');
 return anCard(6,'Power index','Who is playing the best football, on one scale from 0 to 100.',season_+career+'<p class="an-foot">Power = 50% win rate + 30% scoring margin (scaled at ±30) + 20% strength of schedule.</p>','anPower');
}
function anBoard(M){
 const list=[...M.coaches].sort((a,b)=>b.all.pct-a.all.pct||b.all.w-a.all.w),rec=a=>a.n?a.w+'–'+a.l:'–';
 return anCard(12,'Coach leaderboard','Every number on this screen, in one table.',`<div class="an-scroll"><table class="an-board"><thead><tr><th>Coach</th><th>Record</th><th>Win rate</th><th>PPG</th><th>Allowed</th><th>Margin</th><th>One-score</th><th>vs Top 25</th><th>Best streak</th><th>Power</th><th>Trend</th></tr></thead><tbody>${list.map(c=>{const ss=anSeasons(c.rows).map(s=>anAgg(c.rows.filter(g=>anN(g.season_number)===s)).pct);return `<tr><td><button class="an-name" onclick="anOpenCoach('${uid(c.pid)}')"><i style="background:${c.color}"></i>${esc(c.name)}</button></td><td>${rec(c.all)}</td><td>${anPct(c.all.pct)}</td><td>${anF1(c.all.ppg)}</td><td>${anF1(c.all.pag)}</td><td>${anSigned(c.all.margin)}</td><td>${rec(c.one)}</td><td>${rec(c.ranked)}</td><td>${c.best}</td><td>${anF1(c.power.score)}</td><td>${anSpark(ss,c.color,80,24)||'–'}</td></tr>`}).join('')}</tbody></table></div>`,'anBoard');
}

/* ---- the three views ------------------------------------------------------ */
function anLeagueView(M){
 const L=M.league,S=M.seasons,sl=S.map(s=>'S'+s),bySeason=S.map(s=>({...anAgg(M.rows.filter(g=>anN(g.season_number)===s))})),lastS=S.at(-1),lastA=bySeason.at(-1);
 const wr=M.coaches.map(c=>({n:c.name,c:c.color,v:S.map(s=>{const a=anAgg(c.rows.filter(g=>anN(g.season_number)===s));return a.n?a.pct:null})}));
 const pts=bySeason.flatMap(a=>[a.ppg,a.pag]),ylo=Math.floor(Math.min(...pts)/10)*10,yhi=Math.ceil(Math.max(...pts)/10)*10||10;
 const out=anLeftOut(),insight=anLeagueInsight(M);
 return `<div class="an-grid">
<section class="an-card an-hero an-c4"><div><span>League win rate</span><b>${anPct(L.all.pct)}</b><small>${L.all.w}–${L.all.l} ${esc(anScopeNote())}</small></div>${S.length>1?`<div class="an-hero-side">${anSpark(bySeason.map(a=>a.pct),'var(--accent)',110,44)}<small>by season, S${S[0]} to S${lastS}</small></div>`:''}</section>
<div class="an-kpis an-c8">${anTile('Points per game',anF1(L.all.ppg),S.length>1?`Season ${lastS}: ${anF1(lastA.ppg)}`:'per coach game',anSpark(bySeason.map(a=>a.ppg)))}${anTile('Points allowed',anF1(L.all.pag),S.length>1?`Season ${lastS}: ${anF1(lastA.pag)}`:'per coach game',anSpark(bySeason.map(a=>a.pag)))}${anTile('Average margin',anSigned(L.all.margin),'points per game')}${anTile('One-score games',anPct(L.one.n/L.all.n,0),'decided by 8 or fewer')}${anTile('Win rate vs Top 25',L.ranked.n?anPct(L.ranked.pct,0):'–',L.ranked.n?`${L.ranked.w}–${L.ranked.l} against ranked teams`:'No ranked opponents yet')}${anTile('Overtime games',String(L.ot),`${L.h2h} coach-vs-coach ${L.h2h===1?'game':'games'}`)}</div>
${insight?`<div class="an-insight an-c12"><b>Insight.</b> ${esc(insight)}</div>`:''}
${S.length>1?anCard(6,'Win rate by season','Each coach’s share of games won, season by season.',anLegend(M.coaches.map(c=>[c.name,c.color]))+anLines(wr,sl,{label:'Win rate by season for each coach'}),'anTrend'):''}
${anCard(6,'Offense against defense','Points allowed (ring) and points scored (dot) per game. A wider gap is a stronger team.',anDumbbell(M.coaches))}
${anCard(6,'Where they win','Win rate by situation. A deeper cell is a higher rate.',anHeat(M.coaches)+'<p class="an-foot">Home and Away count games with a recorded venue.</p>')}
${anCard(6,'How games are decided',`Final margin of ${L.all.n} coach ${L.all.n===1?'result':'results'}. ${anPct(L.one.n/L.all.n,0)} finish within one score.`,anLegend([['Wins','var(--accent)'],['Losses','var(--an-other)']])+anHist(M.rows))}
${anPowerCard(M)}
${anScope==='close'?'':anCard(6,'Wins against expectation','The luck index: actual wins minus the wins a coach’s points scored and allowed would predict.',anDiverge([...M.coaches].sort((a,b)=>b.luck-a.luck))+`<p class="an-foot">Expected wins use points scored and allowed, with the curve fitted to this league (exponent ${M.exp.toFixed(2)}) so the coaches net to zero. Above zero, the record is better than the points say.</p>`,'anLuck')}
${anScope==='all'||anScope==='season'?anSeasonTable():''}
${S.length>1?anCard(6,'Scoring climate','League points scored and allowed per game, by season.',anLegend([['Scored','var(--accent)'],['Allowed','var(--an-other)']])+anLines([{n:'Scored',c:'var(--accent)',v:bySeason.map(a=>a.ppg)},{n:'Allowed',c:'var(--an-other)',v:bySeason.map(a=>a.pag)}],sl,{h:160,ymin:ylo,ymax:yhi,fmt:v=>String(Math.round(v)),ticks:anTicks(ylo,yhi,4),label:'League scoring by season',padR:54})):''}
${anBoard(M)}
</div>${out?`<p class="an-foot">${out} ${out===1?'coach':'coaches'} with fewer than ${AN_MIN} completed games ${out===1?'is':'are'} counted in the league totals but left out of the comparisons.</p>`:''}
<div class="an-more">${row('Conference standings','League records and the current race',`onclick="go('standings')"`)}${row('Top 25','Latest recorded national poll',`onclick="go('rankings')"`)}${routes.has('records')?row('Record book','All-time extremes, streaks and best seasons',`onclick="go('records')"`):''}</div>`;
}
function anPicker(current,key,skip=null){return `<div class="an-chips an-people" role="group" aria-label="Choose a coach">${anCoaches().filter(c=>c.pid!==skip).map(c=>`<button class="${c.pid===current?'on':''}" aria-pressed="${c.pid===current}" onclick="anSet('${key}','${uid(c.pid)}')"><i style="background:${anColor(c.pid)}"></i>${esc(c.name)}</button>`).join('')}</div>`}
function anCoachView(M){
 const c=M.coaches.find(c=>c.pid===anCoach);
 if(!c)return anPicker(anCoach,'coach')+empty('No completed games for this coach match the filter.');
 const L=M.league,active=M.coaches.filter(x=>x.active),pool=(c.active?active:M.coaches),rank=k=>[...pool].sort((a,b)=>k(b)-k(a)).findIndex(x=>x.pid===c.pid)+1,ss=anSeasons(c.rows),now=c.rows.filter(g=>anN(g.season_number)===anN(season?.season_number));
 const sig=c.rows.filter(g=>g.res==='W').sort((a,b)=>(anN(a.opponent_rank)||26)-(anN(b.opponent_rank)||26)||b.m-a.m).slice(0,4),insight=anCoachInsight(c),poolName=c.active?'active coaches':'coaches';
 return anPicker(anCoach,'coach')+`<div class="an-grid">
<section class="an-card an-hero an-c4" style="--tint:${c.color}"><div><span>${anScope==='all'?'Career win rate':'Win rate '+esc(anScopeNote())}</span><b>${anPct(c.all.pct)}</b><small>${pool.length>1?`${anOrd(rank(x=>x.all.pct))} of ${pool.length} ${poolName}`:`${c.all.w}–${c.all.l}`}</small></div>${ss.length>1?`<div class="an-hero-side">${anSpark(ss.map(s=>anAgg(c.rows.filter(g=>anN(g.season_number)===s)).pct),c.color,110,44)}<small>by season</small></div>`:''}</section>
<div class="an-kpis an-c8">${anTile('Points per game',anF1(c.all.ppg),pool.length>1?anOrd(rank(x=>x.all.ppg))+' among '+poolName:'per game')}${anTile('Points allowed',anF1(c.all.pag),'per game')}${anTile('Average margin',anSigned(c.all.margin),'points per game')}${anTile('One-score games',c.one.n?c.one.w+'–'+c.one.l:'–',c.one.n?anPct(c.one.pct,0)+' won':'None yet')}${anTile('Against the Top 25',c.ranked.n?c.ranked.w+'–'+c.ranked.l:'–',c.ranked.n?anPct(c.ranked.pct,0)+' won':'None yet')}${anTile(c.last==='L'?'Losing streak':'Winning streak',c.cur+(c.cur===1?' game':' games'),'Best winning streak: '+c.best)}</div>
${insight?`<div class="an-insight an-c12"><b>Insight.</b> ${esc(insight)}</div>`:''}
${anCard(6,'Season by season','Wins and losses each season, with the program coached.',anLegend([['Wins',c.color],['Losses','var(--an-other)']])+anStacked(c))}
${c.rows.length>=AN_MIN?anCard(6,'Form over time',anScope==='all'?'Share of the last ten games won, across every game on record.':'Share of the last ten games won, counting only games '+anScopeNote()+'.',anRolling(c)):''}
${now.length&&anScope!=='season'?anCard(6,`Season ${season.season_number}, week by week`,'Final margin in each game this season.',anWeekBars(c,now)):anScope==='season'&&c.rows.length?anCard(6,`Season ${season.season_number}, week by week`,'Final margin in each game this season.',anWeekBars(c,c.rows)):''}
${anCard(6,'Against the league average','The line marks the average across all coaches.',anBullets(c,M))}
${sig.length?anCard(6,'Signature wins','Ranked opponents first, then the widest margins.',sig.map(g=>`<div class="an-win"><span>${esc(g.team_name)} over ${anN(g.opponent_rank)?'#'+anN(g.opponent_rank)+' ':''}${esc(g.opponent_team)}<small>Season ${esc(g.season_number)} · Week ${esc(g.week_number)}</small></span><b>${g.pf}–${g.pa}</b></div>`).join('')):''}
${anCard(6,'Power and luck','The same indexes as the League view, for this coach.',statline([[anF1(c.power.score),'Power index'],[anPct(c.power.sos,0),'Schedule strength']].concat(anScope==='close'?[]:[[anSigned(c.luck),'Wins vs expected']]))+(anScope==='close'?'':`<p class="an-foot">${c.all.w} wins against ${anF1(c.exp)} expected from ${c.all.pf} points scored and ${c.all.pa} allowed.</p>`))}
</div><div class="an-more">${row('Coach profile','Honors, career journey and rivalries',`onclick="openCoach('${uid(c.pid)}')"`)}${M.coaches.length>1?row('Compare with another coach','Side by side and head to head',`onclick="anCompareWith('${uid(c.pid)}')"`):''}</div>`;
}
function anCompareView(M){
 const [a,b]=anPair.map(p=>M.coaches.find(c=>c.pid===p));
 const pick=`<div class="an-versus"><div>${anPicker(anPair[0],'a',anPair[1])}</div><span>vs</span><div>${anPicker(anPair[1],'b',anPair[0])}</div></div>`;
 if(!a||!b)return pick+empty(anCoaches().length<2?'Compare opens when two coaches have at least '+AN_MIN+' completed games.':'No completed games for these two coaches match the filter.');
 const ida=new Map(a.rows.map(g=>[g.id,g])),meet=b.rows.filter(g=>g.id&&ida.has(g.id)).map(g=>({a:ida.get(g.id),b:g})),aw=meet.filter(m=>m.a.res==='W').length,bw=meet.length-aw;
 const rec=x=>x.n?x.w+'–'+x.l:'–',metrics=[
  ['Win rate',a.all.pct,b.all.pct,v=>anPct(v),false],['Points per game',a.all.ppg,b.all.ppg,anF1,false],['Points allowed',a.all.pag,b.all.pag,anF1,true],['Average margin',a.all.margin,b.all.margin,anSigned,false],
  ['One-score win rate',a.one.n?a.one.pct:null,b.one.n?b.one.pct:null,v=>anPct(v,0),false],['Win rate vs Top 25',a.ranked.n?a.ranked.pct:null,b.ranked.n?b.ranked.pct:null,v=>anPct(v,0),false],
  ['Best winning streak',a.best,b.best,String,false],['Power index',a.power.score,b.power.score,anF1,false]].concat(anScope==='close'?[]:[['Wins vs expected',a.luck,b.luck,anSigned,false]]);
 const tape=metrics.map(([lab,x,y,f,inv])=>{const ok=x!=null&&y!=null,mx=ok?Math.max(Math.abs(x),Math.abs(y),1e-9):1,wa=x!=null?Math.max(3,Math.abs(x)/mx*100):0,wb=y!=null?Math.max(3,Math.abs(y)/mx*100):0,ax=ok&&x!==y&&(inv?x<y:x>y),bx=ok&&x!==y&&(inv?y<x:y>x);
  return `<div class="an-tape"><b class="${ax?'best':''}">${x==null?'–':f(x)}</b><div class="an-tape-mid"><span>${lab}${inv?' · lower is better':''}</span><div><i style="width:${wa.toFixed(0)}%;background:${a.color}"></i><i style="width:${wb.toFixed(0)}%;background:${b.color}"></i></div></div><b class="${bx?'best':''}">${y==null?'–':f(y)}</b></div>`}).join('');
 const S=M.seasons,series=[a,b].map(c=>({n:c.name,c:c.color,v:S.map(s=>{const g=anAgg(c.rows.filter(g=>anN(g.season_number)===s));return g.n?g.pct:null})}));
 return pick+`<div class="an-grid">
<section class="an-card an-c12 an-h2h"><div style="--tint:${a.color}"><small>${esc(a.name)}</small><b>${aw}</b><span>${rec(a.all)} overall</span></div><div class="an-h2h-mid"><span>Head to head</span><small>${meet.length?meet.length+(meet.length===1?' meeting':' meetings'):'No meetings yet'}</small></div><div style="--tint:${b.color}"><small>${esc(b.name)}</small><b>${bw}</b><span>${rec(b.all)} overall</span></div></section>
${anCard(6,'Tale of the tape',`${a.name} on the left, ${b.name} on the right. Bold marks the better number.`,anLegend([[a.name,a.color],[b.name,b.color]])+tape)}
${S.length>1?anCard(6,'Win rate by season','Share of games won each season.',anLegend([[a.name,a.color],[b.name,b.color]])+anLines(series,S.map(s=>'S'+s),{label:`Win rate by season, ${a.name} and ${b.name}`})):''}
${anCard(6,'Where they win','Win rate by situation. A deeper cell is a higher rate.',anHeat([a,b]))}
${anCard(6,'Their meetings',meet.length?'Every completed game between the two.':'',meet.length?meet.map(m=>{const open=typeof games==='function'&&games().some(g=>g.id===m.a.id),inner=`<span>${esc(m.a.team_name)} ${m.a.pf}, ${esc(m.b.team_name)} ${m.b.pf}<small>Season ${esc(m.a.season_number)} · Week ${esc(m.a.week_number)}${m.a.overtime?' · OT':''}</small></span><b>${esc(m.a.res==='W'?a.name:b.name)}</b>`;return open?`<button class="an-win" onclick="openGame('${uid(m.a.id)}')">${inner}</button>`:`<div class="an-win">${inner}</div>`}).join(''):empty('These two have not played each other in a completed game.'))}
</div>`;
}
function anDefaults(){
 const cs=anCoaches(),ids=cs.map(c=>c.pid),me=typeof myCoach==='function'?myCoach():null;
 if(!ids.includes(anCoach))anCoach=ids.includes(me)?me:ids[0]||null;
 if(!ids.includes(anPair[0]))anPair[0]=ids.includes(me)?me:ids[0]||null;
 if(!ids.includes(anPair[1])||anPair[1]===anPair[0])anPair[1]=ids.find(p=>p!==anPair[0])||null;
 if(!['league','coach','compare'].includes(anView))anView='league';
 if(!anScopes().some(s=>s[0]===anScope))anScope='all';
}
function analyticsPage(){
 anDefaults();
 const all=anAll();
 if(!all.length)return title(dynasty.name+' · Analytics','The numbers room')+empty('No completed coach games yet — analytics opens with the first final.');
 const M=anModel(),head=anView==='coach'?(c=>title('Coach analytics',c?.name||recordCoachName(anCoach),c?`${c.all.w}–${c.all.l} · ${new Set(c.rows.map(g=>g.team_name)).size} ${new Set(c.rows.map(g=>g.team_name)).size===1?'program':'programs'}`:''))(M.coaches.find(c=>c.pid===anCoach))
  :anView==='compare'?title('Head to head',anPair.map(p=>p?recordCoachName(p):'—').join(' vs '),'Two coaches, side by side.')
  :title(dynasty.name+' · Analytics','The numbers room',`${anSeasons(all).length} ${anSeasons(all).length===1?'season':'seasons'} · ${anUnique(all).length} coach games`);
 const body=!M.rows.length?empty('No completed coach games match this filter.'):anView==='coach'?anCoachView(M):anView==='compare'?anCompareView(M):anLeagueView(M);
 return head+`<div class="an an-${anView}">${anSeg()}${anChips()}${body}</div>`;
}

/* ---- navigation ----------------------------------------------------------- */
function anSet(k,v){if(k==='view')anView=v;else if(k==='scope')anScope=v;else if(k==='coach')anCoach=v;else if(k==='a')anPair[0]=v;else if(k==='b')anPair[1]=v;render()}
function anOpen(view='league'){anView=view;if(view==='coach'&&typeof myCoach==='function'&&myCoach())anCoach=myCoach();go('analytics')}
function anOpenCoach(pid){anView='coach';anCoach=pid;if(route==='analytics')render();else go('analytics')}
function anCompareWith(pid){anView='compare';anPair=[pid,anPair[1]===pid?null:anPair[1]];if(route==='analytics')render();else go('analytics')}
function anHomeTile(){
 if(!dynasty||!season)return '';
 const all=anAll();if(all.length<AN_MIN)return '';
 const me=typeof myCoach==='function'?myCoach():null,mine=me?anMine(all,me):[],own=mine.length>=AN_MIN,rows=own?mine:all,a=anAgg(rows),sp=anSpark(anSeasons(rows).map(s=>anAgg(rows.filter(g=>anN(g.season_number)===s)).pct),'var(--accent)',84,34);
 const saved=anScope;anScope='all';let line='';try{line=anLeagueInsight(anModel())}finally{anScope=saved}
 return `<button class="an-home" onclick="anOpen('${own?'coach':'league'}')" aria-label="Open analytics"><span class="an-home-top"><span><small>Analytics</small><b>${anPct(a.pct)}</b><em>${own?'Your career win rate':'League win rate'} · ${a.w}–${a.l}</em></span>${sp}</span>${line?`<span class="an-home-line">${esc(line)}</span>`:''}<span class="an-home-go">Open the numbers room ${ico('arrow')}</span></button>`;
}
const anBaseContent=content;
content=function(){
 if(dynasty&&season&&['analytics','analysis','intelligence'].includes(route))return analyticsPage();
 const out=anBaseContent();
 if(route==='mycareer'&&dynasty&&season&&typeof myCoach==='function'&&anMine(anAll(),myCoach()).length>=AN_MIN)return out+row('My analytics','Form, splits and season trends in '+dynasty.name,`onclick="anOpen('coach')"`);
 return out;
};
const anBaseHome=home;
home=function(){const out=anBaseHome(),mark='<div class="quicklinks">';let tile='';try{tile=anHomeTile()}catch(e){console.error('Analytics tile',e)}return tile&&out.includes(mark)?out.replace(mark,tile+mark):out};
const anBaseCoach=coach;
coach=function(){const out=anBaseCoach(),nav='<nav class="section-jumps">',has=anCoaches().some(c=>c.pid===selectedCoach);if(!has)return out;const btn=`<button onclick="anOpenCoach('${uid(selectedCoach)}')">Analytics</button>`,i=out.indexOf(nav),j=i<0?-1:out.indexOf('</nav>',i);return j<0?out+row('Coach analytics','Form, splits and season trends',`onclick="anOpenCoach('${uid(selectedCoach)}')"`):out.slice(0,j)+btn+out.slice(j)};
const anBaseNav=navSection;
navSection=function(){return route==='analytics'?'standings':anBaseNav()};
const anBaseGo=go;
go=function(r){if(r==='analysis'||r==='intelligence'){anView='league';anJump=r==='intelligence'?'anPower':null;r='analytics'}return anBaseGo.call(this,r)};
/* Old links and bookmarks (#analysis, #intelligence) land on the new screen. */
const anBaseRender=render;
render=function(){if((route==='analysis'||route==='intelligence')&&dynasty&&season){route='analytics';try{historyReplace()}catch(e){}}const out=anBaseRender();if(anJump&&route==='analytics'){const id=anJump;anJump=null;setTimeout(()=>{try{jump(id)}catch(e){}},80)}return out};
