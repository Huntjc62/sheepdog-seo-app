// ---------- Google Analytics dashboard: live GA4 data through OpenSEO (free) ----------
const GAR=[['7','7 days',7],['28','28 days',28],['90','3 months',90],['180','6 months',180],['365','12 months',365]];
const GAM=[['sessions','Sessions','#4a86d4','n'],['activeUsers','Users','#7b5cd6','n'],['engagedSessions','Engaged sessions','#11937a','n'],['engagementRate','Engagement rate','#d98a1a','pct'],['keyEvents','Key events','#c2417a','n']];
const GAT=[['landing','Landing pages'],['pages','Pages'],['channel','Channels'],['source','Sources'],['campaign','Campaigns'],['device','Devices'],['country','Countries'],['newret','New vs returning'],['events','Key events']];
const GA_CACHE=new Map();let gaSeq=0,gaData=null;
const GA=()=>ui.ga??={r:'28',ch:'organic_search',tab:'landing',m:{sessions:1,activeUsers:1},cmp:true,q:'',v:'',s:'',dir:-1,n:50,from:'',to:''};
function gaDates(){
  const g=GA();let s,e;
  if(g.r==='custom'&&g.from&&g.to&&g.from<=g.to){s=new Date(g.from+'T12:00:00Z');e=new Date(g.to+'T12:00:00Z')}
  else{const n=(GAR.find(r=>r[0]===g.r)||GAR[1])[2];e=new Date();e.setUTCHours(12,0,0,0);e.setUTCDate(e.getUTCDate()-1);s=new Date(e);s.setUTCDate(s.getUTCDate()-n+1)}
  const len=Math.round((e-s)/864e5)+1,pe=new Date(s);pe.setUTCDate(pe.getUTCDate()-1);const ps=new Date(pe);ps.setUTCDate(ps.getUTCDate()-len+1);
  return{s:gsDay(s),e:gsDay(e),ps:gsDay(ps),pe:gsDay(pe),len,weekly:len>93}
}
async function gaq(tool,a){
  const p=P(),args={projectId:p.oseo.id,...a},key=p.id+tool+JSON.stringify(args),hit=GA_CACHE.get(key);
  if(hit&&Date.now()-hit.at<36e5)return hit.v;
  const pl=(await mcp.callTool('OpenSEO',tool,args,{cache:false})).payload;
  if(pl?.status==='error'||pl?.ok===false){const er=pl.error||{};const e=new Error(er.message||pl.message||'Google Analytics isn’t available');e.none=er.code==='analytics_not_connected'||/not.connected/i.test(er.code||'');e.url=er.actionUrl||pl.connectUrl;throw e}
  GA_CACHE.set(key,{at:Date.now(),v:pl});return pl;
}
const gaFmt=(t,v)=>v==null?'—':t==='pct'?(v*100).toFixed(1)+'%':t==='time'?gaTime(v):t==='gbp'?'£'+num(Math.round(v)):num(Math.round(v));
const gaTime=s=>{s=Math.round(s||0);return s<60?s+'s':Math.floor(s/60)+'m '+String(s%60).padStart(2,'0')+'s'};
function gaChg(t,a,b){
  if(a==null||b==null)return'';
  if(t==='pct'){const d=(a-b)*100;if(Math.abs(d)<.05)return'<small class="gsz">no change</small>';return`<small class="${d>0?'up':'down'}">${d>0?'▲':'▼'} ${Math.abs(d).toFixed(1)} pts</small>`}
  if(!b)return a?'<small class="up">new</small>':'<small class="gsz">no change</small>';const d=(a-b)/b*100;if(Math.abs(d)<.5)return'<small class="gsz">no change</small>';return`<small class="${d>0?'up':'down'}">${d>0?'▲':'▼'} ${Math.abs(d)>=999?'999+':Math.round(Math.abs(d))}%</small>`;
}
const gaWk=w=>{w=String(w);if(/^\d{8}$/.test(w))return fmtD(w.slice(0,4)+'-'+w.slice(4,6)+'-'+w.slice(6));return'Week '+(+w.slice(4))};
// what each tab fetches, its key, label and columns: [field, heading, type]
const GAX={
  landing:{tool:'get_analytics_organic_landing_pages',a:()=>({limit:1000}),prev:1,org:1,key:r=>r.landingPage,lbl:'Landing page',page:1,cols:[['sessions','Sessions','n'],['activeUsers','Users','n'],['engagementRate','Engagement','pct'],['keyEvents','Key events','n'],['purchaseRevenue','Revenue','gbp']]},
  pages:{tool:'get_google_analytics_page_performance',a:g=>({limit:1000,channel:g.ch}),prev:1,key:r=>r.pagePath,lbl:'Page',page:1,cols:[['screenPageViews','Views','n'],['activeUsers','Users','n'],['avgEng','Avg. time engaged','time'],['keyEvents','Key events','n']],map:r=>({...r,avgEng:r.activeUsers?r.userEngagementDuration/r.activeUsers:0})},
  channel:{tool:'get_analytics_traffic_acquisition',a:()=>({breakdown:'channel_group',comparePreviousPeriod:true,limit:100}),all:1,cmpIn:1,key:r=>r.sessionDefaultChannelGroup,lbl:'Channel',cols:[['sessions','Sessions','n'],['activeUsers','Users','n'],['engagementRate','Engagement','pct'],['keyEvents','Key events','n']]},
  source:{tool:'get_analytics_traffic_acquisition',a:()=>({breakdown:'source_medium',limit:500}),all:1,prev:1,key:r=>[r.sessionSourceMedium||[r.sessionSource,r.sessionMedium].filter(Boolean).join(' / ')||'(not set)'][0],lbl:'Source / medium',cols:[['sessions','Sessions','n'],['activeUsers','Users','n'],['engagementRate','Engagement','pct'],['keyEvents','Key events','n']]},
  campaign:{tool:'get_analytics_traffic_acquisition',a:()=>({breakdown:'campaign',limit:500}),all:1,prev:1,key:r=>r.sessionCampaignName||r.campaignName||'(not set)',lbl:'Campaign',cols:[['sessions','Sessions','n'],['activeUsers','Users','n'],['engagementRate','Engagement','pct'],['keyEvents','Key events','n']]},
  device:{tool:'get_google_analytics_audience_breakdown',a:g=>({breakdown:'device',channel:g.ch,comparePreviousPeriod:true}),cmpIn:1,key:r=>r.deviceCategory,lbl:'Device',cols:[['activeUsers','Users','n'],['sessions','Sessions','n'],['engagementRate','Engagement','pct'],['keyEvents','Key events','n']]},
  country:{tool:'get_google_analytics_audience_breakdown',a:g=>({breakdown:'country',channel:g.ch,limit:250}),prev:1,key:r=>r.country||r.countryId||'(not set)',lbl:'Country',cols:[['activeUsers','Users','n'],['sessions','Sessions','n'],['engagementRate','Engagement','pct'],['keyEvents','Key events','n']]},
  newret:{tool:'get_google_analytics_audience_breakdown',a:g=>({breakdown:'new_vs_returning',channel:g.ch,comparePreviousPeriod:true}),cmpIn:1,key:r=>r.newVsReturning||'(not set)',lbl:'Visitor',cols:[['activeUsers','Users','n'],['sessions','Sessions','n'],['engagementRate','Engagement','pct'],['keyEvents','Key events','n']]},
  events:{tool:'get_analytics_conversions',a:g=>({breakdown:'event',channel:g.ch,comparePreviousPeriod:true,limit:200}),cmpIn:1,key:r=>r.eventName,lbl:'Key event',cols:[['keyEvents','Count','n'],['totalUsers','Users','n']]},
};
const gaKeyLbl=(t,k)=>{k=String(k??'');if(t==='device'||t==='newret')return k.charAt(0).toUpperCase()+k.slice(1);return k||'(not set)'};
function renderGa(){
  const p=P(),g=GA(),box=$('#v-ga');if(!box)return;
  const conn=!!(mcp&&p?.oseo)&&!RO,dt=gaDates();
  const head=`<div class="chh"><div><h2>Google Analytics</h2><p class="hint" style="margin:4px 0 0">What visitors do once they reach ${esc(p?.oseo?.domain||p?.name||'your website')}: visits, engagement and key events, live from Google Analytics. Free: doesn’t use any of your usage.</p></div>${conn?`<div class="row"><button type="button" class="sm" data-act="gaCsv">Download CSV</button><button type="button" class="sm ghost" data-act="gaRefresh">Refresh</button></div>`:''}</div>`;
  if(!conn){box.innerHTML=`<section>${head}<div class="card"><p class="hint" style="margin:0">${RO?'Live Google Analytics data shows for your own accounts.':`Connect this website to OpenSEO, with Google Analytics connected there, to see this dashboard. <button type="button" class="linkb" data-act="oseo">Connect OpenSEO</button>`}</p></div></section>`;return}
  const X=GAX[g.tab];
  box.innerHTML=`<section>${head}
  <div class="gsbar">
    <div class="chips" role="group" aria-label="Date range">${GAR.map(([v,l])=>`<button type="button" class="chip" data-act="gaR" data-v="${v}" aria-pressed="${g.r===v}">${l}</button>`).join('')}<button type="button" class="chip" data-act="gaR" data-v="custom" aria-pressed="${g.r==='custom'}">Custom</button></div>
    ${g.r==='custom'?`<span class="gscus"><input type="date" id="gaFrom" aria-label="From" value="${esc(g.from||dt.s)}"> to <input type="date" id="gaTo" aria-label="To" value="${esc(g.to||dt.e)}"></span>`:''}
    <label class="gsck"><input type="checkbox" id="gaCmp"${g.cmp?' checked':''}> Compare with the previous ${dt.len} days</label>
  </div>
  <div id="gaBody"><div class="kpis gsks gak">${GAM.map(([,l])=>`<div class="kpi gsk"><span>${l}</span><b class="sk">&nbsp;</b></div>`).join('')}</div><p class="hint">Loading Google Analytics…</p></div></section>`;
  gaLoad(dt);
}
async function gaLoad(dt){
  const g=GA(),seq=++gaSeq,X=GAX[g.tab],cmp=g.cmp;
  const ov=(s,e)=>gaq('get_analytics_organic_overview',{startDate:s,endDate:e,trend:dt.weekly?'weekly':'daily'});
  const tb=(s,e)=>gaq(X.tool,{...X.a(g),startDate:s,endDate:e});
  try{
    const [cur,prv,t,tp]=await Promise.all([ov(dt.s,dt.e),cmp?ov(dt.ps,dt.pe):null,tb(dt.s,dt.e),cmp&&X.prev?tb(dt.ps,dt.pe):null]);
    if(seq!==gaSeq||!$('#gaBody'))return;
    const m=X.map||(r=>r);
    const rows=(t?.rows||[]).map(m);let prev=null;
    if(cmp&&X.prev)prev=new Map((tp?.rows||[]).map(m).map(r=>[X.key(r),r]));
    if(cmp&&X.cmpIn){prev=new Map((t?.comparison?.rows||[]).map(r=>{const o={};for(const[k,v]of Object.entries(r.metrics||{}))o[k]=v?.previous;const d=r.dimensions||{};return[X.key(d),{...d,...o}]}))}
    gaData={dt,cmp,tab:g.tab,cur,prv,rows,prev,total:t?.totalRowCount??rows.length,src:cur?.source?.propertyDisplayName||''};
    gaDraw();
  }catch(e){
    if(seq!==gaSeq)return;const b=$('#gaBody');if(!b)return;
    b.innerHTML=`<div class="card"><p class="hint" style="margin:0">${e.none?`Google Analytics isn’t connected for ${esc(P().oseo.domain||'this website')} in OpenSEO yet.${linkOut(e.url,'Connect it in OpenSEO')}`:`Couldn’t load Google Analytics: ${esc(errText(e))} <button type="button" class="linkb" data-act="gaRefresh">Try again</button>`}</p></div>`;
  }
}
const gaCols=()=>{const d=gaData,X=GAX[d.tab];return X.cols.filter(c=>c[0]!=='purchaseRevenue'||d.rows.some(r=>r.purchaseRevenue>0))};
function gaRowsView(){
  const d=gaData,g=GA(),X=GAX[d.tab];if(!d)return[];
  const seen=new Set();
  let out=d.rows.map(r=>{const k=X.key(r);seen.add(k);const p=d.prev?d.prev.get(k)||(d.cmp?{none:1}:null):null;return{k,r,p}});
  if(g.v==='lost'&&d.prev)out=[...d.prev.entries()].filter(([k])=>!seen.has(k)).map(([k,p])=>({k,r:{},p,lost:1}));
  const q=g.q.trim().toLowerCase();if(q)out=out.filter(x=>String(x.k).toLowerCase().includes(q));
  const f0=X.cols[0][0];
  if(g.v==='up')out=out.filter(x=>x.p&&!x.p.none&&(x.r[f0]||0)>(x.p[f0]||0));
  if(g.v==='down')out=out.filter(x=>x.p&&!x.p.none&&(x.r[f0]||0)<(x.p[f0]||0));
  if(g.v==='new')out=out.filter(x=>x.p?.none);
  if(g.v==='low')out=out.filter(x=>(x.r.sessions||x.r.activeUsers||0)>=10&&x.r.engagementRate!=null&&x.r.engagementRate<.5);
  const s=g.s||f0,val=x=>s==='k'?String(x.k).toLowerCase():s==='chg'?(x.r[f0]||0)-(x.p&&!x.p.none?x.p[f0]||0:0):(x.lost?x.p[s]:x.r[s])??-1;
  return out.slice().sort((a,b)=>{const x=val(a),y=val(b);return(x<y?-1:x>y?1:0)*(g.s?g.dir:-1)});
}
function gaDraw(){
  const d=gaData,g=GA(),b=$('#gaBody');if(!d||!b)return;
  const X=GAX[d.tab],C=d.cur?.current||{},PV=d.cmp?(d.cur?.previous||d.prv?.current||null):null;
  if(!Object.values(g.m).some(Boolean))g.m={sessions:1};
  const rows=gaRowsView(),shown=rows.slice(0,g.n),f0=X.cols[0][0],hasCmp=!!d.prev;
  const views=[['','All'],...(hasCmp?[['up','Gaining'],['down','Losing'],['new','New'],['lost','Lost']]:[]),...(gaCols().some(c=>c[0]==='engagementRate')?[['low','Low engagement']]:[])];
  const th=(k,l,n)=>`<th${n?' class="n"':''} aria-sort="${(g.s||f0)===k?(g.s?(g.dir>0?'ascending':'descending'):'descending'):'none'}"><button type="button" class="thb" data-act="gaSort" data-k="${k}">${l}<span aria-hidden="true">${(g.s||f0)===k?(g.s&&g.dir>0?' ▲':' ▼'):''}</span></button></th>`;
  const host_=String(d.src||P().oseo?.domain||'').replace(/^https?:\/\//,'').replace(/\/$/,'');
  const chOpt=!X.org&&!X.all;
  b.innerHTML=`<div class="kpis gsks gak">${GAM.map(([k,l,col,t])=>{const on=!!g.m[k];return`<button type="button" class="kpi gsk${on?' on':''}" data-act="gaM" data-m="${k}" aria-pressed="${on}" style="--gc:${col}" title="${on?'Hide':'Show'} ${l.toLowerCase()} on the chart"><span>${l}</span><b>${gaFmt(t,C[k])}</b>${PV?gaChg(t,C[k],PV[k]):''}<small class="gsz">${PV?`was ${gaFmt(t,PV[k])}`:''}</small></button>`}).join('')}</div>
  <div class="gsch"><svg class="chart" id="gaChart" height="260" role="img" aria-label="Organic search visits over time"></svg><div class="gstip" id="gaTip" hidden></div></div>
  <p class="hint" style="margin:4px 0 14px">Visits from Google and other search engines (organic search), ${esc(fmtD(d.dt.s))} to ${esc(fmtD(d.dt.e))}${d.dt.weekly?', by week':', by day'}${d.cmp?` · dashed line: previous ${d.dt.len} days`:''}. Select a figure above to show or hide it.${C.purchaseRevenue?` Revenue from search: <b>£${num(Math.round(C.purchaseRevenue))}</b>.`:''}</p>
  <div class="gstabs" role="tablist">${GAT.map(([k,l])=>`<button type="button" role="tab" class="gst" data-act="gaTab" data-v="${k}" aria-selected="${d.tab===k}">${l}</button>`).join('')}</div>
  <div class="gsbar" style="margin-top:10px">
    <input type="search" id="gaQ" placeholder="Search ${esc(GAT.find(x=>x[0]===d.tab)[1].toLowerCase())}" value="${esc(g.q)}" aria-label="Search the table" style="max-width:260px">
    ${chOpt?`<select id="gaCh" aria-label="Traffic" style="width:auto"><option value="organic_search"${g.ch==='organic_search'?' selected':''}>Organic search only</option><option value="all"${g.ch==='all'?' selected':''}>All traffic</option></select>`:`<span class="newt fol">${X.org?'Organic search':'All traffic'}</span>`}
    ${views.length>1?`<div class="chips" role="group" aria-label="Show">${views.map(([v,l])=>`<button type="button" class="chip" data-act="gaV" data-v="${v}" aria-pressed="${g.v===v}" title="${esc({up:'More than the previous period',down:'Less than the previous period',new:'Not seen in the previous period',lost:'Seen in the previous period, not now',low:'At least 10 visits, and fewer than half of them engaged'}[v]||'')}">${l}</button>`).join('')}</div>`:''}
    <span class="hint">${num(rows.length)} ${rows.length===1?'row':'rows'}${d.total>d.rows.length?` of ${num(d.total)}`:''}${X.page?' · select a page to see its Google searches':''}</span>
  </div>
  ${rows.length?`<div class="scroll"><table class="gstb"><thead><tr>${th('k',X.lbl)}${gaCols().map(([k,l],i)=>th(k,l,1)+(i===0&&hasCmp?th('chg','Change',1):'')).join('')}${X.page?'<th><span class="vh">Actions</span></th>':''}</tr></thead><tbody>
  ${shown.map(x=>{const pd=x.p&&!x.p.none;return`<tr${X.page?` data-act="gaRow" data-u="${esc(x.k)}" tabindex="0" title="See the Google searches that lead to this page"`:' style="cursor:default"'}>
    <td class="gskey"><span style="overflow-wrap:anywhere">${esc(gaKeyLbl(d.tab,x.k))}</span>${x.lost?' <span class="newt">lost</span>':x.p?.none?' <span class="newt fol">new</span>':''}</td>
    ${gaCols().map(([k,,t],i)=>{const v=x.lost?x.p[k]:x.r[k];let c=`<td class="n">${gaFmt(t,v)}</td>`;if(i===0&&hasCmp){const a=x.lost?0:x.r[k]||0,p0=pd?x.p[k]||0:x.lost?x.p[k]||0:null;c+=`<td class="n">${p0==null?'':a-p0?`<small class="${a>p0?'up':'down'}">${a>p0?'+':'−'}${num(Math.abs(Math.round(a-p0)))}</small>`:'<small class="gsz">0</small>'}</td>`}return c}).join('')}
    ${X.page?`<td class="n">${host_&&String(x.k).startsWith('/')?`<a class="gsb" href="https://${esc(host_)}${esc(x.k)}" target="_blank" rel="noopener" data-act="gsOut" title="Open the page">Open ↗</a>`:''}</td>`:''}</tr>`}).join('')}</tbody></table></div>
  ${rows.length>g.n?`<div class="row" style="justify-content:center;margin-top:10px"><button type="button" class="sm" data-act="gaMore">Show ${num(Math.min(100,rows.length-g.n))} more</button><span class="hint">Showing ${num(g.n)} of ${num(rows.length)}</span></div>`:''}`
  :`<p class="hint">${g.q||g.v?'Nothing matches. Try another search or view.':d.tab==='events'?'No key events in this period. Mark the actions that matter (enquiries, calls, form sends) as key events in Google Analytics to see them here.':'No data for this period.'}</p>`}`;
  chart($('#gaChart'),()=>gaPlot($('#gaChart')));renderSyncBar();
}
function gaPlot(svg){
  const d=gaData,g=GA();if(!svg||!d)return;
  const W=svg.clientWidth||800,H=260,L=46,R=46,Tp=12,B=28,pw=W-L-R,ph=H-Tp-B;
  const tr=d.cur?.trend||[],pt=d.cmp?(d.prv?.trend||[]):[],kf=r=>r.date||r.yearWeek;
  let pts;
  if(d.dt.weekly)pts=tr.map(r=>({lab:gaWk(kf(r)),r}));
  else{const by=new Map(tr.map(r=>[kf(r),r]));pts=[];const s=new Date(d.dt.s+'T12:00:00Z');for(let i=0;i<d.dt.len;i++){const x=new Date(s);x.setUTCDate(s.getUTCDate()+i);const k=gsDay(x).replace(/-/g,'');pts.push({lab:fmtD(gsDay(x)),day:gsDay(x),r:by.get(k)||{}})}}
  let ppts=d.dt.weekly?pt:[];if(!d.dt.weekly&&d.cmp){const by=new Map(pt.map(r=>[kf(r),r]));const s=new Date(d.dt.ps+'T12:00:00Z');for(let i=0;i<d.dt.len;i++){const x=new Date(s);x.setUTCDate(s.getUTCDate()+i);ppts.push(by.get(gsDay(x).replace(/-/g,''))||{})}}
  const n=pts.length,X=i=>L+(n<=1?pw/2:i*pw/(n-1)),on=GAM.filter(([k])=>g.m[k]);
  let out='';
  for(let j=0;j<=4;j++){const y=Tp+ph*j/4;out+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="var(--ln)"/>`}
  const step=Math.max(1,Math.ceil(n/Math.max(2,Math.floor(pw/80))));
  pts.forEach((p,i)=>{if(i%step===0)out+=`<text x="${X(i)}" y="${H-8}" text-anchor="middle" font-size="11" fill="var(--sl)">${esc(p.lab)}</text>`});
  on.forEach(([k,,col,t],si)=>{
    const vs=pts.map(p=>p.r[k]??(t==='pct'?null:0)),pv=ppts.map(r=>r[k]??(t==='pct'?null:0));
    const all=[...vs,...pv].filter(v=>v!=null);if(!all.length)return;
    let hi=Math.max(...all);if(!hi)hi=1;const Y=v=>Tp+ph-v/hi*ph;
    const path=a=>{let s='',pen=false;a.forEach((v,i)=>{if(v==null||i>=n){pen=false;return}s+=(pen?'L':'M')+X(i).toFixed(1)+','+Y(v).toFixed(1);pen=true});return s};
    if(d.cmp&&pv.length)out+=`<path d="${path(pv)}" fill="none" stroke="${col}" stroke-width="1.5" stroke-dasharray="4 4" opacity=".55"/>`;
    out+=`<path d="${path(vs)}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>`;
    if(si<2){const x=si===0?L-6:W-R+6,a=si===0?'end':'start';[0,.5,1].forEach(f=>out+=`<text x="${x}" y="${Tp+ph*f+4}" text-anchor="${a}" font-size="11" fill="${col}">${esc(gaFmt(t,hi*(1-f)))}</text>`)}
  });
  out+=`<line id="gaX" x1="0" x2="0" y1="${Tp}" y2="${Tp+ph}" stroke="var(--sl)" stroke-dasharray="2 3" visibility="hidden"/><rect x="${L}" y="${Tp}" width="${pw}" height="${ph}" fill="transparent" id="gaHit"/>`;
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=out;
  const tip=$('#gaTip'),hit=svg.querySelector('#gaHit'),xl=svg.querySelector('#gaX');
  const show=i=>{const p=pts[i],pr=ppts[i];xl.setAttribute('x1',X(i));xl.setAttribute('x2',X(i));xl.setAttribute('visibility','visible');
    tip.innerHTML=`<b>${esc(p.day?new Date(p.day+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'}):p.lab)}</b>${on.map(([k,l,col,t])=>`<div><i style="background:${col}"></i>${l}: <b>${gaFmt(t,p.r[k]??(t==='pct'?null:0))}</b>${pr?` <span class="gsz">was ${gaFmt(t,pr[k]??(t==='pct'?null:0))}</span>`:''}</div>`).join('')}`;
    tip.hidden=false;const bx=svg.getBoundingClientRect(),x=X(i)*bx.width/W;let l=x+12;if(l+tip.offsetWidth>bx.width)l=Math.max(0,x-12-tip.offsetWidth);tip.style.left=l+'px';tip.style.top='8px'};
  const idx=e=>{const bx=svg.getBoundingClientRect(),x=(e.clientX-bx.left)*W/bx.width;return Math.max(0,Math.min(n-1,Math.round((x-L)/(pw/Math.max(1,n-1)))))};
  hit.addEventListener('pointermove',e=>show(idx(e)));
  hit.addEventListener('pointerleave',()=>{tip.hidden=true;xl.setAttribute('visibility','hidden')});
}
function gaCsv(){
  const d=gaData;if(!d)return;const X=GAX[d.tab],hasCmp=!!d.prev;
  const rows=[[X.lbl,...gaCols().map(c=>c[1]+(c[2]==='pct'?' %':c[2]==='time'?' (seconds)':'')),...(hasCmp?gaCols().map(c=>'Previous '+c[1].toLowerCase()):[])]];
  gaRowsView().forEach(x=>{const v=(o,c)=>o?.[c[0]]==null?'':c[2]==='pct'?(o[c[0]]*100).toFixed(1):Math.round(o[c[0]]*100)/100;rows.push([x.k,...gaCols().map(c=>x.lost?'':v(x.r,c)),...(hasCmp?gaCols().map(c=>x.p&&!x.p.none?v(x.p,c):''):[])])});
  csvOut(`google-analytics-${d.tab}-${d.dt.s}-to-${d.dt.e}`,rows);
}
Object.assign(GROW,{
  gaR:t=>{const g=GA();g.r=t.dataset.v;if(g.r==='custom'&&!g.from){const d=gaDates();g.from=d.s;g.to=d.e}g.n=50;saveUi();renderGa()},
  gaM:t=>{const g=GA();g.m[t.dataset.m]=!g.m[t.dataset.m];saveUi();gaDraw()},
  gaTab:t=>{const g=GA();g.tab=t.dataset.v;g.q='';g.v='';g.s='';g.n=50;saveUi();renderGa()},
  gaV:t=>{GA().v=t.dataset.v;GA().n=50;saveUi();gaDraw()},
  gaSort:t=>{const g=GA(),k=t.dataset.k;if(g.s===k)g.dir=-g.dir;else{g.s=k;g.dir=k==='k'?1:-1}saveUi();gaDraw()},
  gaMore:()=>{GA().n+=100;gaDraw()},
  gaCsv,
  gaRefresh:()=>{const p=P();for(const k of GA_CACHE.keys())if(k.startsWith(p.id))GA_CACHE.delete(k);renderGa()},
  // a page's Google searches: open the Search Console dashboard filtered to it
  gaRow:t=>{const u=t.dataset.u;if(!u)return;const s=GS();s.f=[{d:'page',o:'contains',e:u.replace(/\/$/,'')||'/'}];s.dim='query';s.v='';s.q='';s.n=50;s.s='clicks';s.dir=-1;saveUi();go('gsc',{})},
});
document.addEventListener('change',e=>{const t=e.target,g=ui.ga;if(!g||!t.id?.startsWith('ga'))return;
  if(t.id==='gaCmp'){g.cmp=t.checked;saveUi();renderGa()}
  else if(t.id==='gaCh'){g.ch=t.value;saveUi();renderGa()}
  else if(t.id==='gaFrom'||t.id==='gaTo'){g[t.id==='gaFrom'?'from':'to']=t.value;if(g.from&&g.to&&g.from<=g.to){saveUi();renderGa()}}
});
document.addEventListener('input',e=>{if(e.target.id!=='gaQ')return;GA().q=e.target.value;GA().n=50;clearTimeout(window.__gaT);window.__gaT=setTimeout(()=>{gaDraw();const i=$('#gaQ');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},250)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('tr[data-act="gaRow"]')){e.preventDefault();GROW.gaRow(e.target)}});
