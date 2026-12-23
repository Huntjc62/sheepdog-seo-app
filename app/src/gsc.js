// ---------- Search Console dashboard: live Google data through OpenSEO (free) ----------
const GSR=[['last_7_days','7 days',7],['last_28_days','28 days',28],['last_3_months','3 months',91],['last_6_months','6 months',182],['last_12_months','12 months',365],['last_16_months','16 months',486]];
const GSM=[['c','Clicks','clicks','#4a86d4'],['i','Impressions','impressions','#7b5cd6'],['ctr','Average CTR','ctr','#11937a'],['pos','Average position','position','#d98a1a']];
const GSD=[['query','Queries'],['page','Pages'],['country','Countries'],['device','Devices'],['searchAppearance','Search appearance'],['date','Dates']];
const GSV=[['','All'],['near','Almost page 1'],['lowctr','Low click rate'],['up','Gaining'],['down','Losing'],['new','New'],['lost','Lost']];
const GSTY=[['web','Web'],['image','Image'],['video','Video'],['news','News']];
const GSCN={gbr:'United Kingdom',usa:'United States',irl:'Ireland',ind:'India',can:'Canada',aus:'Australia',nzl:'New Zealand',deu:'Germany',fra:'France',esp:'Spain',ita:'Italy',nld:'Netherlands',bel:'Belgium',pol:'Poland',rou:'Romania',prt:'Portugal',pak:'Pakistan',nga:'Nigeria',zaf:'South Africa',phl:'Philippines',are:'United Arab Emirates',sgp:'Singapore',swe:'Sweden',che:'Switzerland',bgd:'Bangladesh',ken:'Kenya',gha:'Ghana',lka:'Sri Lanka',mys:'Malaysia',bra:'Brazil',mex:'Mexico',jpn:'Japan',chn:'China',hkg:'Hong Kong',zzz:'Unknown region'};
const GSC_CACHE=new Map();let gsSeq=0,gsData=null;
const GS=()=>ui.gs??={r:'last_28_days',t:'web',dim:'query',m:{c:1,i:1},f:[],b:'',v:'',q:'',s:'clicks',dir:-1,n:50,cmp:true,from:'',to:''};
const gsDay=d=>d.toISOString().slice(0,10);
function gsDates(){
  const g=GS();let s,e;
  if(g.r==='custom'&&g.from&&g.to&&g.from<=g.to){s=new Date(g.from+'T12:00:00Z');e=new Date(g.to+'T12:00:00Z')}
  else{const n=(GSR.find(r=>r[0]===g.r)||GSR[1])[2];e=new Date();e.setUTCHours(12,0,0,0);e.setUTCDate(e.getUTCDate()-2);s=new Date(e);s.setUTCDate(s.getUTCDate()-n+1)}
  const len=Math.round((e-s)/864e5)+1,pe=new Date(s);pe.setUTCDate(pe.getUTCDate()-1);const ps=new Date(pe);ps.setUTCDate(ps.getUTCDate()-len+1);
  const oldest=new Date();oldest.setUTCDate(oldest.getUTCDate()-486);
  return{s:gsDay(s),e:gsDay(e),ps:gsDay(ps),pe:gsDay(pe),len,canCmp:ps>=oldest}
}
function gsFilters(){
  const g=GS(),f=g.f.map(x=>({dimension:x.d,operator:x.o||'equals',expression:x.e}));
  if(g.b&&!g.f.some(x=>x.d==='query'))f.push({dimension:'brandedClassification',operator:'equals',expression:g.b});
  return f.slice(0,5);
}
async function gsq(a){
  const p=P(),args={projectId:p.oseo.id,type:GS().t,...a},key=p.id+JSON.stringify(args),hit=GSC_CACHE.get(key);
  if(hit&&Date.now()-hit.at<36e5)return hit.v;
  const pl=(await mcp.callTool('OpenSEO','get_search_console_performance',args,{cache:false})).payload;
  if(pl&&pl.ok===false){const e=new Error(pl.error||pl.message||'Search Console isn’t connected');e.none=/connect/i.test(pl.reason||'')||pl.connectionRequired||!!pl.connectUrl;e.url=pl.connectUrl;throw e}
  GSC_CACHE.set(key,{at:Date.now(),v:pl});return pl;
}
const gsLbl=(d,k)=>{k=String(k??'');if(d==='page')return host(k)||k;if(d==='country')return GSCN[k.toLowerCase()]||k.toUpperCase();if(d==='device')return k.charAt(0)+k.slice(1).toLowerCase();if(d==='searchAppearance')return k.replace(/_/g,' ').toLowerCase().replace(/^./,c=>c.toUpperCase());if(d==='date')return fmtD(k);if(d==='brandedClassification')return k==='BRANDED'?'Branded':'Not branded';return k};
const gsTot=rows=>{let c=0,i=0,wp=0,wi=0;(rows||[]).forEach(r=>{c+=r.clicks||0;i+=r.impressions||0;if(r.position!=null){wp+=r.position*(r.impressions||0);wi+=r.impressions||0}});return{c,i,ctr:i?c/i:null,pos:wi?wp/wi:null}};
const gsFmt=(m,v)=>v==null?'—':m==='ctr'?(v*100).toFixed(1)+'%':m==='pos'?v.toFixed(1):num(Math.round(v));
function gsChg(m,a,b,small){
  if(a==null||b==null)return'';
  if(m==='pos'){const d=a-b;if(Math.abs(d)<.05)return small?'':'<small class="gsz">no change</small>';const good=d<0;return`<small class="${good?'up':'down'}">${good?'▲':'▼'} ${Math.abs(d).toFixed(1)}</small>`}
  if(m==='ctr'){const d=(a-b)*100;if(Math.abs(d)<.05)return small?'':'<small class="gsz">no change</small>';return`<small class="${d>0?'up':'down'}">${d>0?'▲':'▼'} ${Math.abs(d).toFixed(1)} pts</small>`}
  if(!b)return a?`<small class="up">new</small>`:'';const d=(a-b)/b*100;if(Math.abs(d)<.5)return small?'':'<small class="gsz">no change</small>';return`<small class="${d>0?'up':'down'}">${d>0?'▲':'▼'} ${Math.abs(d)>=999?'999+':Math.round(Math.abs(d))}%</small>`;
}
function renderGsc(){
  const p=P(),g=GS(),box=$('#v-gsc');if(!box)return;
  const conn=!!(mcp&&p?.oseo)&&!RO,dt=gsDates();
  const head=`<div class="chh"><div><h2>Search Console</h2><p class="hint" style="margin:4px 0 0">How ${esc(p?.oseo?.domain||p?.name||'your website')} performs in Google Search: real clicks, impressions, click rate and position, straight from Google. Free: doesn’t use any of your usage.</p></div>${conn?`<div class="row"><button type="button" class="sm" data-act="gsCsv">Download CSV</button><button type="button" class="sm ghost" data-act="gsRefresh">Refresh</button></div>`:''}</div>`;
  if(!conn){box.innerHTML=`<section>${head}<div class="card"><p class="hint" style="margin:0">${RO?'Live Search Console data shows for your own accounts.':`Connect this website to OpenSEO, with Google Search Console connected there, to see this dashboard. <button type="button" class="linkb" data-act="oseo">Connect OpenSEO</button>`}</p></div></section>`;return}
  const fl=gsFilters();
  box.innerHTML=`<section>${head}
  <div class="gsbar">
    <div class="chips" role="group" aria-label="Date range">${GSR.map(([v,l])=>`<button type="button" class="chip" data-act="gsR" data-v="${v}" aria-pressed="${g.r===v}">${l}</button>`).join('')}<button type="button" class="chip" data-act="gsR" data-v="custom" aria-pressed="${g.r==='custom'}">Custom</button></div>
    ${g.r==='custom'?`<span class="gscus"><input type="date" id="gsFrom" aria-label="From" value="${esc(g.from||dt.s)}"> to <input type="date" id="gsTo" aria-label="To" value="${esc(g.to||dt.e)}"></span>`:''}
    <label class="gsck"><input type="checkbox" id="gsCmp"${g.cmp&&dt.canCmp?' checked':''}${dt.canCmp?'':' disabled'}> Compare with the previous ${dt.len} days</label>
  </div>
  <div class="gsbar">
    <select id="gsType" aria-label="Search type" style="width:auto">${GSTY.map(([v,l])=>`<option value="${v}"${g.t===v?' selected':''}>Search type: ${l}</option>`).join('')}</select>
    <select id="gsBrand" aria-label="Branded searches" style="width:auto"><option value="">All searches</option><option value="NON_BRANDED"${g.b==='NON_BRANDED'?' selected':''}>Not branded</option><option value="BRANDED"${g.b==='BRANDED'?' selected':''}>Branded only</option></select>
    ${g.f.map((x,i)=>`<button type="button" class="chip gsf" data-act="gsUnf" data-i="${i}" aria-pressed="true" title="Remove this filter">${esc({query:'Query',page:'Page',country:'Country',device:'Device',searchAppearance:'Appearance'}[x.d]||x.d)} ${x.o==='contains'?'contains':x.o==='notContains'?'doesn’t contain':x.o==='notEquals'?'is not':'is'} <b>${esc(gsLbl(x.d,x.e))}</b> <span aria-hidden="true">✕</span></button>`).join('')}
    ${g.f.length<4?`<button type="button" class="chip" data-act="gsAddF">+ Add filter</button>`:''}${g.f.length||g.b?`<button type="button" class="linkb" data-act="gsClr">Clear all</button>`:''}
    ${g.b&&g.f.some(x=>x.d==='query')?'<span class="hint">Google can’t combine branded and query filters, so branded is ignored for now.</span>':''}
  </div>
  <div id="gsBody"><div class="kpis k4">${GSM.map(([k,l])=>`<div class="kpi gsk"><span>${l}</span><b class="sk">&nbsp;</b></div>`).join('')}</div><p class="hint">Loading Search Console…</p></div></section>`;
  gsLoad(fl,dt);
}
async function gsLoad(fl,dt){
  const g=GS(),seq=++gsSeq,cmp=g.cmp&&dt.canCmp;
  const base={dimensions:['date'],rowLimit:1000,...(fl.length?{filters:fl}:{})};
  const dim=g.dim,tb={dimensions:[dim],rowLimit:1000,...(fl.length?{filters:fl}:{})};
  try{
    const [cs,ps,ct,pt]=await Promise.all([gsq({...base,startDate:dt.s,endDate:dt.e}),cmp?gsq({...base,startDate:dt.ps,endDate:dt.pe}):null,dim==='date'?null:gsq({...tb,startDate:dt.s,endDate:dt.e}),cmp&&dim!=='date'?gsq({...tb,startDate:dt.ps,endDate:dt.pe}):null]);
    if(seq!==gsSeq||!$('#gsBody'))return;
    gsData={dt,cmp,dim,series:(cs?.rows||[]).slice().sort((a,b)=>a.keys[0]<b.keys[0]?-1:1),prevSeries:(ps?.rows||[]).slice().sort((a,b)=>a.keys[0]<b.keys[0]?-1:1),rows:dim==='date'?(cs?.rows||[]):(ct?.rows||[]),prev:dim==='date'?(ps?.rows||[]):(pt?.rows||[]),more:!!ct?.hasMore};
    gsDraw();
  }catch(e){
    if(seq!==gsSeq)return;const b=$('#gsBody');if(!b)return;
    b.innerHTML=e.none?`<div class="card"><p class="hint" style="margin:0">Search Console isn’t connected for ${esc(P().oseo.domain||'this website')} in OpenSEO yet.${linkOut(e.url,'Connect it in OpenSEO')}</p></div>`:`<div class="card"><p class="hint" style="margin:0">Couldn’t load Search Console: ${esc(errText(e))} <button type="button" class="linkb" data-act="gsRefresh">Try again</button></p></div>`;
  }
}
function gsMerged(){
  const d=gsData,g=GS();if(!d)return[];
  const pm=new Map((d.prev||[]).map(r=>[r.keys[0],r]));
  if(d.dim==='date'){const out=d.rows.map(r=>({k:r.keys[0],c:r.clicks||0,i:r.impressions||0,ctr:r.ctr??0,pos:r.position??null}));return gsSortFilter(out)}
  const seen=new Set();let out=d.rows.map(r=>{const k=r.keys[0],q=pm.get(k);seen.add(k);return{k,c:r.clicks||0,i:r.impressions||0,ctr:r.ctr??0,pos:r.position??null,p:q?{c:q.clicks||0,i:q.impressions||0,ctr:q.ctr??0,pos:q.position??null}:(d.cmp?{c:0,i:0,ctr:0,pos:null,none:1}:null)}});
  if(g.v==='lost')out=[...pm.values()].filter(r=>!seen.has(r.keys[0])).map(r=>({k:r.keys[0],c:0,i:0,ctr:0,pos:null,lost:1,p:{c:r.clicks||0,i:r.impressions||0,ctr:r.ctr??0,pos:r.position??null}}));
  return gsSortFilter(out);
}
function gsSortFilter(out){
  const g=GS(),q=g.q.trim().toLowerCase(),d=gsData;
  if(q)out=out.filter(r=>gsLbl(d.dim,r.k).toLowerCase().includes(q)||String(r.k).toLowerCase().includes(q));
  if(d.dim!=='date'){
    if(g.v==='near')out=out.filter(r=>r.pos!=null&&r.pos>=4&&r.pos<=20&&r.i>=5);
    if(g.v==='lowctr'){const im=out.map(r=>r.i).sort((a,b)=>b-a),cut=Math.max(20,im[Math.floor(im.length/4)]||0);out=out.filter(r=>r.pos!=null&&r.pos<=20&&r.i>=cut&&r.ctr<ctr(r.pos)*.6)}
    if(g.v==='up')out=out.filter(r=>r.p&&!r.p.none&&r.c>r.p.c);
    if(g.v==='down')out=out.filter(r=>r.p&&!r.p.none&&r.c<r.p.c);
    if(g.v==='new')out=out.filter(r=>r.p?.none);
  }
  const key={k:r=>String(r.k).toLowerCase(),clicks:r=>r.lost?r.p.c:r.c,impressions:r=>r.lost?r.p.i:r.i,ctr:r=>r.ctr,position:r=>r.pos??999,dc:r=>r.p?r.c-r.p.c:0,dpos:r=>r.p&&r.pos!=null&&r.p.pos!=null?r.p.pos-r.pos:-999}[g.s]||(r=>r.c);
  return out.slice().sort((a,b)=>{const x=key(a),y=key(b);return(x<y?-1:x>y?1:0)*g.dir||(b.i-a.i)});
}
function gsDraw(){
  const d=gsData,g=GS(),b=$('#gsBody');if(!d||!b)return;
  const T=gsTot(d.series),PT=d.cmp?gsTot(d.prevSeries):null,ed=!RO;
  if(!Object.values(g.m).some(Boolean))g.m={c:1};
  const tracked=new Map(KW().map(k=>[k.kw.toLowerCase(),k]));
  const rows=gsMerged(),shown=rows.slice(0,g.n),dim=d.dim,cl=['query','page','country','device','searchAppearance'].includes(dim);
  const th=(k,l,n)=>`<th${n?' class="n"':''} aria-sort="${g.s===k?(g.dir>0?'ascending':'descending'):'none'}"><button type="button" class="thb" data-act="gsSort" data-k="${k}">${l}<span aria-hidden="true">${g.s===k?(g.dir>0?' ▲':' ▼'):''}</span></button></th>`;
  const viewN=dim==='date'?[]:GSV;
  b.innerHTML=`<div class="kpis k4 gsks">${GSM.map(([k,l,,col])=>{const on=!!g.m[k];return`<button type="button" class="kpi gsk${on?' on':''}" data-act="gsM" data-m="${k}" aria-pressed="${on}" style="--gc:${col}" title="${on?'Hide':'Show'} ${l.toLowerCase()} on the chart"><span>${l}</span><b>${gsFmt(k,T[k])}</b>${PT?gsChg(k,T[k],PT[k]):''}<small class="gsz">${PT?`was ${gsFmt(k,PT[k])}`:''}</small></button>`}).join('')}</div>
  <div class="gsch"><svg class="chart" id="gsChart" height="260" role="img" aria-label="Daily Search Console trend"></svg><div class="gstip" id="gsTip" hidden></div></div>
  <p class="hint" style="margin:4px 0 14px">${esc(fmtD(d.dt.s))} to ${esc(fmtD(d.dt.e))}${d.cmp?` · dashed line: previous ${d.dt.len} days`:''} · Google’s last two or three days are still filling in. Select a figure above to show or hide it.</p>
  <div class="gstabs" role="tablist">${GSD.map(([k,l])=>`<button type="button" role="tab" class="gst" data-act="gsDim" data-v="${k}" aria-selected="${dim===k}">${l}</button>`).join('')}</div>
  <div class="gsbar" style="margin-top:10px">
    <input type="search" id="gsQ" placeholder="Search these ${esc(GSD.find(x=>x[0]===dim)[1].toLowerCase())}" value="${esc(g.q)}" aria-label="Search the table" style="max-width:280px">
    ${viewN.length?`<div class="chips" role="group" aria-label="Show">${viewN.filter(([v])=>d.cmp||!['up','down','new','lost'].includes(v)).filter(([v])=>dim==='query'||dim==='page'||!['near','lowctr'].includes(v)).map(([v,l])=>`<button type="button" class="chip" data-act="gsV" data-v="${v}" aria-pressed="${g.v===v}" title="${esc({near:'Average position 4 to 20: a small push puts them on page 1',lowctr:'Shown often on page 1 or 2 but clicked less than usual for that position: improve the title and description',up:'More clicks than the previous period',down:'Fewer clicks than the previous period',new:'Not seen in the previous period',lost:'Had impressions in the previous period, none now'}[v]||'')}">${l}</button>`).join('')}</div>`:''}
    <span class="hint">${num(rows.length)} ${rows.length===1?'row':'rows'}${d.more?' (Google’s top 1,000)':''}${cl?' · select a row to filter the whole dashboard by it':''}</span>
  </div>
  ${rows.length?`<div class="scroll"><table class="gstb"><thead><tr>${th('k',{query:'Query',page:'Page',country:'Country',device:'Device',searchAppearance:'Appearance',date:'Date'}[dim])}${th('clicks','Clicks',1)}${d.cmp&&dim!=='date'?th('dc','Change',1):''}${th('impressions','Impressions',1)}${th('ctr','CTR',1)}${th('position','Position',1)}${d.cmp&&dim!=='date'?th('dpos','Moved',1):''}${dim==='query'||dim==='page'?'<th><span class="vh">Actions</span></th>':''}</tr></thead><tbody>
  ${shown.map(r=>{const tk=dim==='query'?tracked.get(String(r.k).toLowerCase()):null;const pd=r.p&&!r.p.none;
    return`<tr${cl?` data-act="gsRow" data-k2="${esc(r.k)}" tabindex="0" title="Filter the dashboard by this ${dim==='searchAppearance'?'appearance':dim}"`:' style="cursor:default"'}>
    <td class="gskey">${dim==='page'?`<span style="overflow-wrap:anywhere">${esc(gsLbl(dim,r.k))}</span>`:esc(gsLbl(dim,r.k))}${r.lost?' <span class="newt">lost</span>':r.p?.none&&d.cmp?' <span class="newt fol">new</span>':''}${tk?` <button type="button" class="newt gstk" data-act="kwOpen" data-k="${esc(tk.id)}" title="Open this tracked keyword">tracked</button>`:''}</td>
    <td class="n">${num(r.lost?r.p.c:r.c)}</td>${d.cmp&&dim!=='date'?`<td class="n">${r.lost?`<small class="down">−${num(r.p.c)}</small>`:pd?(r.c-r.p.c?`<small class="${r.c>r.p.c?'up':'down'}">${r.c>r.p.c?'+':'−'}${num(Math.abs(r.c-r.p.c))}</small>`:'<small class="gsz">0</small>'):''}</td>`:''}
    <td class="n">${num(r.lost?r.p.i:r.i)}</td><td class="n">${r.lost?'—':gsFmt('ctr',r.ctr)}</td><td class="n">${r.lost?gsFmt('pos',r.p.pos):r.pos==null?'—':`<span class="${r.pos<=3?'gsp3':r.pos<=10?'gsp10':''}">${r.pos.toFixed(1)}</span>`}</td>
    ${d.cmp&&dim!=='date'?`<td class="n">${pd&&r.pos!=null&&r.p.pos!=null?gsChg('pos',r.pos,r.p.pos,1):''}</td>`:''}
    ${dim==='query'?`<td class="n">${!tk&&ed&&can_('edit_keywords')?`<button type="button" class="sm ghost gsb" data-act="gsTrack" data-q="${esc(r.k)}">Track</button>`:''}${has('serp')?`<button type="button" class="sm ghost gsb" data-act="serpKw" data-kw="${esc(r.k)}" title="See who ranks on Google for this">SERP</button>`:''}</td>`:dim==='page'?`<td class="n">${/^https?:\/\//.test(r.k)?`<a class="gsb" href="${esc(r.k)}" target="_blank" rel="noopener" data-act="gsOut" title="Open the page">Open ↗</a>`:''}</td>`:''}
    </tr>`}).join('')}</tbody></table></div>
  ${rows.length>g.n?`<div class="row" style="justify-content:center;margin-top:10px"><button type="button" class="sm" data-act="gsMore">Show ${num(Math.min(100,rows.length-g.n))} more</button><span class="hint">Showing ${num(g.n)} of ${num(rows.length)}</span></div>`:''}`
  :`<p class="hint">${g.q||g.v?'Nothing matches. Try another search or view.':'No data for this period and filter.'}</p>`}`;
  chart($('#gsChart'),()=>gsPlot($('#gsChart')));renderSyncBar();
}
const can_=n=>typeof can==='function'?can(n):true;
function gsPlot(svg){
  const d=gsData,g=GS();if(!svg||!d)return;
  const W=svg.clientWidth||800,H=260,L=46,R=46,Tp=12,B=28,pw=W-L-R,ph=H-Tp-B;
  const days=[];{const s=new Date(d.dt.s+'T12:00:00Z');for(let i=0;i<d.dt.len;i++){const x=new Date(s);x.setUTCDate(s.getUTCDate()+i);days.push(gsDay(x))}}
  const by=new Map(d.series.map(r=>[r.keys[0],r]));
  const pdays=[];if(d.cmp){const s=new Date(d.dt.ps+'T12:00:00Z');for(let i=0;i<d.dt.len;i++){const x=new Date(s);x.setUTCDate(s.getUTCDate()+i);pdays.push(gsDay(x))}}
  const pby=new Map(d.prevSeries.map(r=>[r.keys[0],r]));
  const val=(r,k)=>!r?(k==='ctr'||k==='pos'?null:0):k==='c'?r.clicks||0:k==='i'?r.impressions||0:k==='ctr'?r.ctr??null:r.position??null;
  const on=GSM.filter(([k])=>g.m[k]),n=days.length,X=i=>L+(n<=1?pw/2:i*pw/(n-1));
  let out='';
  // grid
  for(let j=0;j<=4;j++){const y=Tp+ph*j/4;out+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="var(--ln)"/>`}
  const step=Math.max(1,Math.ceil(n/Math.max(2,Math.floor(pw/80))));
  days.forEach((dd,i)=>{if(i%step===0||i===n-1&&n<=10)out+=`<text x="${X(i)}" y="${H-8}" text-anchor="middle" font-size="11" fill="var(--sl)">${esc(fmtD(dd))}</text>`});
  on.forEach(([k,,,col],si)=>{
    const vs=days.map(dd=>val(by.get(dd),k)),pv=d.cmp?pdays.map(dd=>val(pby.get(dd),k)):[];
    const all=[...vs,...pv].filter(v=>v!=null);if(!all.length)return;
    let lo=k==='pos'?Math.min(...all):0,hi=Math.max(...all);if(hi===lo)hi=lo+1;
    const Y=v=>k==='pos'?Tp+(v-lo)/(hi-lo)*ph:Tp+ph-(v-lo)/(hi-lo)*ph;
    const path=a=>{let s='',pen=false;a.forEach((v,i)=>{if(v==null){pen=false;return}s+=(pen?'L':'M')+X(i).toFixed(1)+','+Y(v).toFixed(1);pen=true});return s};
    if(d.cmp)out+=`<path d="${path(pv)}" fill="none" stroke="${col}" stroke-width="1.5" stroke-dasharray="4 4" opacity=".55"/>`;
    out+=`<path d="${path(vs)}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>`;
    if(si<2){const x=si===0?L-6:W-R+6,a=si===0?'end':'start';[0,.5,1].forEach(f=>{const v=k==='pos'?lo+(hi-lo)*f:hi-(hi-lo)*f;out+=`<text x="${x}" y="${Tp+ph*f+4}" text-anchor="${a}" font-size="11" fill="${col}">${esc(k==='ctr'?(v*100).toFixed(1)+'%':k==='pos'?v.toFixed(1):num(Math.round(v)))}</text>`})}
  });
  out+=`<line id="gsX" x1="0" x2="0" y1="${Tp}" y2="${Tp+ph}" stroke="var(--sl)" stroke-dasharray="2 3" visibility="hidden"/><rect x="${L}" y="${Tp}" width="${pw}" height="${ph}" fill="transparent" id="gsHit"/>`;
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=out;
  const tip=$('#gsTip'),hit=svg.querySelector('#gsHit'),xl=svg.querySelector('#gsX');
  const show=i=>{const dd=days[i],r=by.get(dd),pr=d.cmp?pby.get(pdays[i]):null;xl.setAttribute('x1',X(i));xl.setAttribute('x2',X(i));xl.setAttribute('visibility','visible');
    tip.innerHTML=`<b>${esc(new Date(dd+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'}))}</b>${GSM.filter(([k])=>g.m[k]).map(([k,l,,col])=>`<div><i style="background:${col}"></i>${l}: <b>${gsFmt(k,val(r,k))}</b>${pr?` <span class="gsz">was ${gsFmt(k,val(pr,k))}</span>`:''}</div>`).join('')}`;
    tip.hidden=false;const bx=svg.getBoundingClientRect(),x=X(i)*bx.width/W;tip.style.left=Math.min(Math.max(0,x+12),bx.width-tip.offsetWidth)+'px';tip.style.top='8px';if(x+12+tip.offsetWidth>bx.width)tip.style.left=Math.max(0,x-12-tip.offsetWidth)+'px'};
  const idx=e=>{const bx=svg.getBoundingClientRect(),x=(e.clientX-bx.left)*W/bx.width;return Math.max(0,Math.min(n-1,Math.round((x-L)/(pw/Math.max(1,n-1)))))};
  hit.addEventListener('pointermove',e=>show(idx(e)));
  hit.addEventListener('pointerleave',()=>{tip.hidden=true;xl.setAttribute('visibility','hidden')});
}
function gsAddF(){
  openDlg('Add a filter',`<div class="grid2"><label><span>Filter by</span><select name="d"><option value="query">Query</option><option value="page">Page</option><option value="country">Country (3-letter code, e.g. gbr)</option><option value="device">Device</option></select></label>
  <label><span>Match</span><select name="o"><option value="contains">Contains</option><option value="notContains">Doesn’t contain</option><option value="equals">Is exactly</option><option value="notEquals">Is not</option></select></label></div>
  <label><span>Text</span><input name="e" required placeholder="e.g. care home, /locations/, mobile"></label>`,fd=>{
    const e=String(fd.get('e')||'').trim();if(!e)return;let dm=fd.get('d');let ex=e;if(dm==='device')ex=e.toUpperCase();if(dm==='country')ex=e.toLowerCase();
    GS().f.push({d:dm,o:fd.get('o'),e:ex});GS().n=50;saveUi();renderGsc();
  },'Add filter');
}
function gsCsv(){
  const d=gsData;if(!d)return;const dim=GSD.find(x=>x[0]===d.dim)[1];
  const rows=[[dim,'Clicks','Impressions','CTR %','Position',...(d.cmp&&d.dim!=='date'?['Previous clicks','Previous impressions','Previous position']:[])]];
  gsMerged().forEach(r=>rows.push([d.dim==='date'?r.k:r.k,r.lost?0:r.c,r.lost?0:r.i,r.lost?'':(r.ctr*100).toFixed(2),r.pos==null?'':r.pos.toFixed(1),...(d.cmp&&d.dim!=='date'?[r.p?.c??'',r.p?.i??'',r.p?.pos==null?'':r.p.pos.toFixed(1)]:[])]));
  csvOut(`search-console-${d.dim}-${d.dt.s}-to-${d.dt.e}`,rows);
}
Object.assign(GROW,{
  gsR:t=>{const g=GS();g.r=t.dataset.v;if(g.r==='custom'&&!g.from){const d=gsDates();g.from=d.s;g.to=d.e}g.n=50;saveUi();renderGsc()},
  gsM:t=>{const g=GS();g.m[t.dataset.m]=!g.m[t.dataset.m];saveUi();gsDraw()},
  gsDim:t=>{const g=GS();g.dim=t.dataset.v;g.q='';g.n=50;g.s=g.dim==='date'?'k':'clicks';g.dir=g.dim==='date'?1:-1;if(g.dim==='date'||!['query','page'].includes(g.dim)&&['near','lowctr'].includes(g.v))g.v='';saveUi();renderGsc()},
  gsV:t=>{GS().v=t.dataset.v;GS().n=50;saveUi();gsDraw()},
  gsSort:t=>{const g=GS(),k=t.dataset.k;if(g.s===k)g.dir=-g.dir;else{g.s=k;g.dir=k==='k'||k==='position'?1:-1}saveUi();gsDraw()},
  gsMore:()=>{GS().n+=100;gsDraw()},
  gsRow:t=>{const g=GS(),dm=gsData?.dim,k=t.dataset.k2;if(!dm||dm==='date')return;g.f=g.f.filter(x=>!(x.d===dm&&(x.o||'equals')==='equals'));g.f.push({d:dm,o:'equals',e:k});if(dm==='query')g.dim='page';else if(dm==='page')g.dim='query';else g.dim='query';g.v='';g.q='';g.n=50;g.s='clicks';g.dir=-1;saveUi();renderGsc();$('#v-gsc')?.scrollIntoView({block:'start',behavior:'smooth'})},
  gsUnf:t=>{GS().f.splice(+t.dataset.i,1);saveUi();renderGsc()},
  gsClr:()=>{const g=GS();g.f=[];g.b='';saveUi();renderGsc()},
  gsAddF,gsCsv,gsOut:()=>{},
  gsRefresh:()=>{const p=P();for(const k of GSC_CACHE.keys())if(k.startsWith(p.id))GSC_CACHE.delete(k);renderGsc()},
  gsTrack:t=>{if(viewOnly())return;const q=t.dataset.q,p=P();if(KW().some(k=>k.kw.toLowerCase()===q.toLowerCase()))return toast('Already tracked');if(KW().length>=kwCap())return toast(`Keyword limit reached (${num(kwCap())})`);
    const r=gsData?.rows.find(x=>x.keys[0]===q),id='k_'+rid();docs[id]={id,pid:p.id,kw:q,url:'',loc:'',vol:null,tags:'search console',created:Date.now(),hist:[],...(r?{gsc:{clicks:r.clicks||0,impr:r.impressions||0,ctr:r.ctr||0,pos:r.position??null}}:{})};save(id);updNav?.();gsDraw();toast(`Tracking “${q}”`)},
});
document.addEventListener('change',e=>{const t=e.target,g=ui.gs;if(!g||!t.id?.startsWith('gs'))return;
  if(t.id==='gsCmp'){g.cmp=t.checked;saveUi();renderGsc()}
  else if(t.id==='gsType'){g.t=t.value;if(g.t!=='web'&&g.b)g.b='';saveUi();renderGsc()}
  else if(t.id==='gsBrand'){g.b=t.value;saveUi();renderGsc()}
  else if(t.id==='gsFrom'||t.id==='gsTo'){g[t.id==='gsFrom'?'from':'to']=t.value;if(g.from&&g.to&&g.from<=g.to){saveUi();renderGsc()}}
});
document.addEventListener('input',e=>{if(e.target.id!=='gsQ')return;GS().q=e.target.value;GS().n=50;clearTimeout(window.__gsT);window.__gsT=setTimeout(()=>{gsDraw();const i=$('#gsQ');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},250)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('tr[data-act="gsRow"]')){e.preventDefault();GROW.gsRow(e.target)}});
