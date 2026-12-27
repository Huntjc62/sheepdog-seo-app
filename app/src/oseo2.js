/* ---------- OpenSEO helpers ---------- */
const oc=async(t,a)=>{const p=P();const pl=(await mcp.callTool('OpenSEO',t,{projectId:p.oseo.id,...a},{cache:false})).payload;if(pl&&(pl.ok===false||pl.error)&&!pl.results&&!pl.rows&&!pl.config&&!pl.trackerId)throw{message:pl.error?.message||pl.error||pl.message||'OpenSEO couldn’t do that.'};return pl};
const needOseo=what=>{const p=P();if(viewOnly())return false;if(!mcp||!p.oseo){openDlg('Connect OpenSEO first',`<p style="margin:0">${what} uses OpenSEO. Connect this website to an OpenSEO project in Search &amp; links, then come back.</p>`,null);return false}return true};
const pick=(o,...ks)=>{for(const k of ks){const v=k.split('.').reduce((x,y)=>x==null?x:x[y],o);if(v!=null&&v!=='')return v}return null};
function findRows(o,test,depth=0){if(!o||depth>5)return[];if(Array.isArray(o)){if(o.length&&typeof o[0]==='object'&&test(o[0]))return o;return o.flatMap(x=>findRows(x,test,depth+1))}if(typeof o==='object')return Object.values(o).flatMap(v=>findRows(v,test,depth+1));return[]}

/* ---------- daily rank tracking ---------- */
const RT=()=>P()?.rt||{trackers:[]};
const rtLabel=t=>`${t.loc?t.loc.split(',')[0]:'National'} · ${{both:'desktop & mobile',desktop:'desktop',mobile:'mobile'}[t.dev]} · ${{manual:'checked when you ask',daily:'daily',weekly:'weekly',monthly:'monthly'}[t.sched||'manual']}`;
const rtDevs=t=>t.dev==='both'?['desktop','mobile']:[t.dev];
function rtParse(r){
  const kw=pick(r,'keyword','kw','query','keywordText');const out={};
  const take=(dev,o)=>{if(o===undefined)return;if(o===null||typeof o==='number'){out[dev]={p:o};return}if(typeof o==='object'){const v=pick(o,'position','rank','pos','rankGroup','rank_group');out[dev]={p:v==null?null:+v,u:pick(o,'url','rankingUrl','relativeUrl','landingUrl','page')}}};
  if('desktop' in r||'mobile' in r){take('desktop',r.desktop);take('mobile',r.mobile)}
  if(r.positions){if(Array.isArray(r.positions))r.positions.forEach(x=>take(x.device||'desktop',x));else Object.entries(r.positions).forEach(([d,x])=>take(d,x))}
  ['desktop','mobile'].forEach(d=>{if((d+'Position') in r)take(d,{position:r[d+'Position'],url:r[d+'Url']})});
  if(!Object.keys(out).length&&('position' in r||'rank' in r))take(r.device||'desktop',r);
  return{kw,out};
}
async function rtSync(silent){
  const p=P();if(!mcp||!p?.oseo||!RT().trackers.length||docRO(p.id))return;
  let n=0;
  try{
    for(const t of RT().trackers){
      let rows=[],off=0,cfg=null;
      for(let i=0;i<10;i++){const pl=await oc('get_rank_tracker',{trackerId:t.id,limit:1000,offset:off});cfg=pl.config||cfg;const R=pl.results||{};rows.push(...(R.rows||[]));if(R.nextOffset==null)break;off=R.nextOffset}
      if(cfg){t.sched=cfg.scheduleInterval||t.sched;t.last=cfg.lastCheckedAt||t.last;t.next=cfg.nextCheckAt||null;t.queued=!!cfg.scheduledCheckQueued}
      const d=t.last?ymd(new Date(t.last)):null;if(!d)continue;
      const by=new Map(KW().map(k=>[k.kw.toLowerCase(),k]));
      rows.forEach(r=>{const{kw,out}=rtParse(r);if(!kw)return;let k=by.get(String(kw).toLowerCase());
        if(!k){if(KW().length>=kwCap())return;const id='k_'+rid();k={id,pid:p.id,kw:String(kw),url:'',loc:'',vol:null,tags:'rank tracker',created:Date.now(),hist:[]};docs[id]=k;by.set(String(kw).toLowerCase(),k)}
        let ch=false;Object.entries(out).forEach(([dev,v])=>{const key=t.id+':'+dev;const s=(k.rk??={})[key]??=[];const last=s.at(-1);if(last?.d===d&&last.p===v.p)return;const e={d,p:v.p};if(v.u)e.u=String(v.u).replace(/^https?:\/\/[^/]+/,'');s.splice(0,s.length,...s.filter(x=>x.d!==d),e);if(s.length>120)s.splice(0,s.length-120);ch=true;
          if(p.rt.main===key&&v.p!=null){setPos(k,d,v.p)}if(e.u&&!k.url)k.url=e.u});
        if(ch){save(k.id);n++}});
    }
    p.rt.syncAt=Date.now();save(p.id);if(!silent)toast(n?`Rank tracker: ${n} keyword${n===1?'':'s'} updated`:'Rank tracker is up to date');render();
  }catch(e){if(!silent)toast(errText(e))}
}
async function rtLoc(q){try{const pl=(await mcp.callTool('OpenSEO','search_serp_locations',{query:q,countryCode:'gb'},{cache:true})).payload;return(pl?.locations||[]).map(l=>l.locationName)}catch(e){return[]}}
function rtNew(){
  if(!needOseo('Rank tracking'))return;
  const n=KW().length;if(!n){toast('Add some keywords first');return}
  const city=has('rt_city');
  openDlg('Set up daily rank tracking',`<p style="margin:0">Checks Google for each keyword on a schedule and records exactly where you rank, on desktop and mobile${city?', nationally or in one town or city':''}.</p>
  <div class="grid2"><label><span>Devices</span><select name="dev"><option value="both">Desktop and mobile</option><option value="desktop">Desktop only</option><option value="mobile">Mobile only</option></select></label>
  <label><span>How often</span><select name="sched"><option value="daily">Every day</option><option value="weekly" selected>Every week</option><option value="monthly">Every month</option><option value="manual">Only when I ask</option></select></label></div>
  ${city?`<label><span>Where (leave blank for the whole country)</span><input name="loc" id="rtLocQ" list="rtLocs" maxlength="100" placeholder="Type a town or city, e.g. Coventry" autocomplete="off"><datalist id="rtLocs"></datalist></label>`:`<p class="hint" style="margin:0">Tracking by town or city is part of Growth and above.</p>`}
  <label><span>Keywords</span><select name="n">${[...new Set([10,25,50,100].filter(x=>x<n).concat(Math.min(n,500)))].map(x=>`<option value="${x}"${x===Math.min(25,n)?' selected':''}>${x>=n?`All ${x}`:`Top ${x} by search volume`}</option>`).join('')}</select></label>
  <p class="hint" style="margin:0">Next you’ll see how much of your usage each check uses before anything runs.</p>`,fd=>{rtCreate({dev:fd.get('dev'),sched:fd.get('sched'),loc:String(fd.get('loc')||'').trim(),n:+fd.get('n')});},'See the cost');
  const q=$('#rtLocQ');if(q){let tm;q.addEventListener('input',()=>{clearTimeout(tm);tm=setTimeout(async()=>{if(q.value.trim().length<3)return;const L=await rtLoc(q.value.trim());const dl_=$('#rtLocs');if(dl_)dl_.innerHTML=L.map(x=>`<option value="${esc(x)}">`).join('')},350)})}
}
async function rtCreate(o){
  const p=P();toast('Preparing the tracker…');
  try{
    let loc=null;if(o.loc){const L=await rtLoc(o.loc);loc=L.find(x=>x.toLowerCase()===o.loc.toLowerCase())||L[0];if(!loc){toast('Couldn’t find that place. Try the town or city name.');return}}
    let kws=[...KW()].sort((a,b)=>(b.vol||0)-(a.vol||0)).slice(0,o.n).map(k=>k.kw.slice(0,200));
    const devs=o.dev==='both'?2:1,mult=RT_RUNS[o.sched],left=rtLeft();
    if(mult){const need=Math.round(rtRate()*devs*kws.length*mult);if(need>left){const fit=Math.floor(left/(rtRate()*devs*mult));rtOverDlg(need,left,Math.min(fit,kws.length),n=>rtCreate({...o,n}),`Tracking ${kws.length} keywords ${o.sched}`);return}}
    const cr=await oc('create_rank_tracker',{devices:o.dev,scheduleInterval:'manual',...(loc?{locationName:loc}:{})});
    const id=cr.trackerId||cr.config?.id;if(!id)throw{message:'OpenSEO didn’t return a tracker.'};
    const t={id,dev:o.dev,loc,sched:'manual',at:Date.now(),want:o.sched};
    p.rt??={trackers:[]};p.rt.trackers.push(t);if(!p.rt.main)p.rt.main=id+':'+(o.dev==='mobile'?'mobile':'desktop');save(p.id);
    rtConfirm(t,kws,o.sched);
  }catch(e){toast(errText(e))}
}
async function rtConfirm(t,kws,sched){
  try{
    const devs=t.dev==='both'?2:1,mult=RT_RUNS[sched];
    const est=await oc('estimate_rank_tracker_cost',{trackerId:t.id,additionalKeywords:kws});
    const per=+est.costCredits||0,sch=+(est.scheduledEstimate?.costCredits??per)||per;rtLearn(sch,kws.length,devs);
    const monthly=Math.round(sch*mult),left=rtLeft(t.id);
    if(mult&&monthly>left){const fit=Math.floor(left/((sch/kws.length)*mult));rtOverDlg(monthly,left,Math.min(fit,kws.length-1),n=>rtConfirm(t,kws.slice(0,n),sched),`Tracking ${kws.length} keywords ${sched}`);return}
    openDlg('Confirm rank tracking',`<p style="margin:0"><b>${kws.length} keywords</b> · ${esc(rtLabel({...t,sched}))}</p>
    <div class="kpis k4" style="margin:0"><div class="kpi"><span>Each check</span><b>${num(sch)}</b><small>usage</small></div>${mult?`<div class="kpi"><span>About a month</span><b>${num(monthly)}</b><small>usage</small></div>`:''}<div class="kpi"><span>Your allowance left</span><b>${num(Math.max(0,left-monthly))}</b><small>of ${num(rtBudget())} a month${mult?' after this':''}</small></div></div>
    <p class="hint" style="margin:0">Adding keywords also looks up their search volume and difficulty, which doesn’t use any of your usage. ${sched==='manual'?'Nothing else is used until you press “Check now”; each check comes out of your monthly usage.':'Scheduled checks are skipped if your monthly usage runs out.'}</p>`,()=>{rtAdd(t,kws,sched,sch)},sched==='manual'?'Add keywords':'Start tracking');
  }catch(e){toast(errText(e))}
}
async function rtAdd(t,kws,sched,per){
  const p=P();toast('Adding keywords…');
  try{
    await oc('add_rank_tracking_keywords',{trackerId:t.id,keywords:kws});
    if(sched!=='manual'){await oc('set_rank_tracker_schedule',{trackerId:t.id,scheduleInterval:sched,maxEstimatedScheduledCheckCredits:Math.max(1,Math.ceil(per))});t.sched=sched}
    t.kn=kws.length;t.est=Math.round(per);save(p.id);render();toast(sched==='manual'?'Tracker ready. Press “Check now” when you want positions.':`Tracking ${kws.length} keywords ${sched}. The first check runs soon.`);
  }catch(e){toast(errText(e));render()}
}
async function rtRun(tg){
  const t=RT().trackers.find(x=>x.id===tg.dataset.id);if(!t||!needOseo('Rank tracking'))return;
  try{const est=await oc('estimate_rank_tracker_cost',{trackerId:t.id});const c=Math.ceil(+est.costCredits||0);t.est??=c;const left=rtLeft();if(c>left){openDlg('Over your rank tracking allowance',`<p style="margin:0">This check uses about <b>${num(c)}</b> of your usage, but you have <b>${num(Math.max(0,left))}</b> left this month. Your allowance resets on the 1st.</p>`,null);return}
    openDlg('Check rankings now',`<p style="margin:0">Checks ${num(est.keywordCount)} keywords on ${est.devicesCount===2?'desktop and mobile':'one device'} (${num(est.totalChecks)} searches).</p><div class="usebox">${useLine('rt',c)}</div><p class="hint" style="margin:0">Results take a few minutes; press “Refresh results” after that.</p>`,async()=>{try{await oc('run_rank_tracker',{trackerId:t.id,maxCostCredits:Math.max(1,c)});rtSpend(c);t.running=Date.now();save(P().id);render();toast('Check started')}catch(e){toast(errText(e))}},'Check now');
  }catch(e){toast(errText(e))}
}
async function rtSched(tg){
  const t=RT().trackers.find(x=>x.id===tg.dataset.id);if(!t||!needOseo('Rank tracking'))return;
  openDlg('How often to check',`<label><span>Schedule</span><select name="s">${['daily','weekly','monthly','manual'].map(s=>`<option value="${s}"${t.sched===s?' selected':''}>${{daily:'Every day',weekly:'Every week',monthly:'Every month',manual:'Only when I ask'}[s]}</option>`).join('')}</select></label>`,async fd=>{
    const s=fd.get('s');try{if(s==='manual'){await oc('set_rank_tracker_schedule',{trackerId:t.id,scheduleInterval:'manual'});t.sched=s;save(P().id);render();toast('Scheduled checks stopped');return}
      const q=await oc('set_rank_tracker_schedule',{trackerId:t.id,scheduleInterval:s});const per=+pick(q,'estimate.costCredits','scheduledEstimate.costCredits','costCredits','perCheckCredits')||0;const monthly=Math.round(per*RT_RUNS[s]),left=rtLeft(t.id);if(monthly>left){rtOverDlg(monthly,left,0,null,`Checking this tracker ${s}`);return}
      openDlg('Confirm schedule',`<p style="margin:0">Each ${s} check uses about <b>${num(per)}</b> of your tracking &amp; data usage${pick(q,'estimate.monthlyCredits','monthlyCredits')?`, about ${num(pick(q,'estimate.monthlyCredits','monthlyCredits'))} a month`:''}. Your plan includes ${num(rtBudget())} a month and you have ${num(Math.max(0,rtLeft()))} left.</p>`,async()=>{try{await oc('set_rank_tracker_schedule',{trackerId:t.id,scheduleInterval:s,maxEstimatedScheduledCheckCredits:Math.max(1,Math.ceil(per))});t.sched=s;t.est=Math.round(per);save(P().id);render();toast('Schedule updated')}catch(e){toast(errText(e))}},'Confirm');
    }catch(e){toast(errText(e))}},'Next');
}
function rtMain(tg){if(viewOnly())return;const p=P();p.rt.main=tg.dataset.key;save(p.id);render();toast('Charts and alerts now use this tracker')}
function renderRt(){
  const p=P(),T=RT().trackers,S=stats();
  const cols=T.flatMap(t=>rtDevs(t).map(dev=>({t,dev,key:t.id+':'+dev})));
  const ks=S.ks.filter(k=>k.rk&&cols.some(c=>k.rk[c.key]?.length)).sort((a,b)=>(b.vol||0)-(a.vol||0));
  const cell=(k,c)=>{const s=k.rk?.[c.key]||[];const L=s.at(-1),Pv=s.at(-2);if(!L)return'<td class="r sub">—</td>';const ch=L.p!=null&&Pv?.p!=null?Pv.p-L.p:null;return`<td class="r"><b>${L.p!=null?'#'+f1(L.p):'—'}</b>${ch?` <span class="${ch>0?'up':'down'}">${ch>0?'▲':'▼'}${f1(Math.abs(ch))}</span>`:''}${L.u?`<div class="sub">${esc(L.u)}</div>`:''}</td>`};
  const sinceSync=RT().syncAt?Math.round((Date.now()-RT().syncAt)/6e4):null;
  $('#v-rt').innerHTML=`<section><div class="chh"><div><h2>Rank tracker</h2><p class="hint" style="margin:4px 0 0">Exact Google positions checked on a schedule, on desktop and mobile${has('rt_city')?', nationally or by town or city':''}.</p></div>
   <div class="row">${T.length?`<button class="sm" data-act="rtRefresh">Refresh results</button><button class="sm" data-act="csvRt">Download CSV</button>`:''}${RO?'':'<button class="sm pri" data-act="rtNew">New tracker</button>'}</div></div>
  ${isDemo()?'':rtMeterCard()}
  ${T.length?`<div class="rtl">${T.map(t=>`<div class="card rtc"><div><b>${esc(rtLabel(t))}</b><div class="sub">${t.kn?num(t.kn)+' keywords · ':''}${t.est&&RT_RUNS[t.sched]?num(Math.round(t.est*RT_RUNS[t.sched]))+' usage a month · ':''}${t.last?'Last checked '+fmtDay(ymd(new Date(t.last))):'Not checked yet'}${t.next?' · next '+fmtDay(ymd(new Date(t.next))):''}${t.running&&!t.last?' · check running':''}</div></div>
    <div class="row">${rtDevs(t).map(dev=>{const key=t.id+':'+dev;return RT().main===key?`<span class="newt">Used in charts (${dev})</span>`:RO?'':`<button class="sm ghost" data-act="rtMain" data-key="${key}">Use ${dev} in charts</button>`}).join('')}${RO?'':`<button class="sm ghost" data-act="rtSched" data-id="${t.id}">Schedule</button><button class="sm" data-act="rtRun" data-id="${t.id}">Check now</button>`}</div></div>`).join('')}</div>`
   :`<div class="card"><p style="margin:0"><b>No rank tracker yet.</b></p><p class="hint" style="margin:6px 0 0">Search Console gives Google’s <i>average</i> position. A rank tracker checks the real results page for each keyword, so you see the exact position, the page that ranks, and the difference between desktop and mobile${has('rt_city')?' or between towns':''}. Each check uses some of your monthly usage; you’ll see how much before you start.</p></div>`}
  ${cols.length?`<div class="card" style="padding:0"><div class="scroll"><table class="stack"><thead><tr><th>Keyword</th><th class="r">Searches</th>${cols.map(c=>`<th class="r">${esc(c.t.loc?c.t.loc.split(',')[0]+' ':'')}${c.dev==='desktop'?'Desktop':'Mobile'}</th>`).join('')}</tr></thead><tbody>
   ${ks.map(k=>`<tr data-k="${esc(k.id)}" tabindex="0"><td>${esc(k.kw)}</td><td class="r">${num(k.vol)}</td>${cols.map(c=>cell(k,c)).join('')}</tr>`).join('')||`<tr><td colspan="${2+cols.length}" class="hint">No results yet. After a check finishes, press “Refresh results”.</td></tr>`}
   </tbody></table></div></div>${sinceSync!=null?`<p class="note">Results last fetched ${sinceSync<1?'just now':sinceSync<60?sinceSync+' min ago':Math.round(sinceSync/60)+' h ago'}. Fetching results is free.</p>`:''}`:''}</section>`;
  if(T.length&&mcp&&p.oseo&&(!RT().syncAt||Date.now()-RT().syncAt>3*36e5)&&!RT().syncing){p.rt.syncing=1;rtSync(true).finally(()=>{delete p.rt.syncing})}
}

/* ---------- keyword research ---------- */
const resDocs=()=>Object.values(docs).filter(d=>d?.id?.startsWith('r_')&&d.pid===ui.pid).sort((a,b)=>(b.at||0)-(a.at||0));
const kdCls=v=>v==null?'':v<30?'kd-e':v<60?'kd-m':'kd-h';
async function resSug(){const p=P();if(!mcp||!p.oseo||p.rsug?.at>Date.now()-864e5||ui.rsugBusy)return;ui.rsugBusy=1;try{const pl=await oc('get_suggested_keywords',{});p.rsug={at:Date.now(),list:(pl.suggestions||[]).map(s=>({k:s.keyword,r:s.reason}))};if(!RO)save(p.id);renderResearch()}catch(e){}ui.rsugBusy=0}
function resRun(seeds){
  if(!needOseo('Keyword research'))return;seeds=seeds.map(s=>s.trim()).filter(Boolean).slice(0,3);if(!seeds.length){toast('Enter a topic to research');return}
  if(capBlock('res',seeds.length))return;
  openDlg('Research keywords',`<p style="margin:0">Finds up to 150 related searches for ${seeds.map(s=>`<b>“${esc(s)}”</b>`).join(', ')}, each with monthly searches, difficulty, intent and cost per click.</p><div class="usebox">${useLine('res',seeds.length)}</div><p class="hint" style="margin:0">Results are saved, so you can come back to them for free.</p>`,async()=>{
    const p=P();ui.resBusy=1;renderResearch();
    try{const pl=await oc('research_keywords',{seeds:seeds.map(s=>({seed:s}))});
      const rows=findRows(pl,o=>'keyword' in o||'keyword_data' in o);
      const by=new Map();rows.forEach(r=>{const k=String(pick(r,'keyword','keyword_data.keyword')||'').trim();if(!k)return;const sd=String(pick(r,'seed')||seeds[0]);
        by.set(k.toLowerCase(),{k,s:sd,v:+pick(r,'searchVolume','search_volume','volume','keyword_info.search_volume','keyword_data.keyword_info.search_volume')||0,kd:pick(r,'keywordDifficulty','keyword_difficulty','difficulty','kd','keyword_properties.keyword_difficulty'),cpc:pick(r,'cpc','keyword_info.cpc'),it:pick(r,'intent','searchIntent','search_intent','mainIntent','search_intent_info.main_intent')})});
      if(!by.size)throw{message:'OpenSEO returned no keyword ideas for that topic.'};
      {const sd=seeds.join(', ');const id='r_'+p.id.slice(2)+'_'+(slug(sd).slice(0,40)||'seed');const L=[...by.values()].sort((a,b)=>b.v-a.v);
        docs[id]={id,pid:p.id,seed:sd,d:today(),at:Date.now(),rows:L.slice(0,450).map(x=>({k:x.k,v:x.v,kd:x.kd==null?null:Math.round(+x.kd),cpc:x.cpc==null?null:Math.round(+x.cpc*100)/100,it:x.it?String(x.it).toLowerCase():null}))};save(id);ui.rsel=id}
      capUse('res',seeds.length);toast(`Found ${by.size} keyword ideas`);
    }catch(e){toast(errText(e))}
    ui.resBusy=0;render();
  },'Research');
}
function resMetrics(){
  if(!needOseo('Keyword metrics'))return;const ks=KW().slice(0,700);if(!ks.length){toast('No keywords to update');return}
  openDlg('Update keyword metrics',`<p style="margin:0">Looks up monthly searches, difficulty, intent and cost per click for your ${num(ks.length)} tracked keywords.</p><p class="hint" style="margin:0">Included in your plan: this doesn’t use any of your usage.</p>`,async()=>{
    try{const pl=await oc('get_keyword_metrics',{keywords:ks.map(k=>k.kw.slice(0,80)),includeMonthlyTrends:false});const rows=findRows(pl,o=>'keyword' in o);const by=new Map(ks.map(k=>[k.kw.toLowerCase().slice(0,80),k]));let n=0;
      rows.forEach(r=>{const k=by.get(String(pick(r,'keyword')||'').toLowerCase());if(!k)return;const v=pick(r,'searchVolume','search_volume','volume');if(v!=null)k.vol=+v;const kd=pick(r,'keywordDifficulty','keyword_difficulty','difficulty','kd');if(kd!=null)k.kd=Math.round(+kd);const c=pick(r,'cpc');if(c!=null)k.cpc=Math.round(+c*100)/100;const it=pick(r,'intent','searchIntent','search_intent','mainIntent');if(it)k.it=String(it).toLowerCase();save(k.id);n++});
      render();toast(`Updated ${n} keyword${n===1?'':'s'}`)}catch(e){toast(errText(e))}},'Update');
}
function resTrack(){
  if(viewOnly())return;const d=docs[ui.rsel];if(!d)return;const sel=[...document.querySelectorAll('#v-research input[name=rk]:checked')].map(i=>i.value);if(!sel.length){toast('Tick some keywords first');return}
  const p=P(),have=new Set(KW().map(k=>k.kw.toLowerCase()));let n=0,cap=false;
  sel.forEach(kw=>{if(have.has(kw.toLowerCase()))return;if(KW().length>=kwCap()){cap=true;return}const r=d.rows.find(x=>x.k===kw)||{};const id='k_'+rid();docs[id]={id,pid:p.id,kw,url:'',loc:'',vol:r.v??null,kd:r.kd??null,cpc:r.cpc??null,it:r.it||null,tags:'research',created:Date.now(),hist:[]};save(id);have.add(kw.toLowerCase());n++});
  render();toast(`Tracking ${n} new keyword${n===1?'':'s'}${cap?`. Keyword limit reached (${num(kwCap())})`:''}`);
}
function renderResearch(){
  const p=P(),R=resDocs(),d=docs[ui.rsel]||R[0];if(d)ui.rsel=d.id;
  const f=ui.rf||{},have=new Set(KW().map(k=>k.kw.toLowerCase()));
  const rows=(d?.rows||[]).filter(r=>(!f.q||r.k.toLowerCase().includes(f.q.toLowerCase()))&&(!f.v||r.v>=f.v)&&(f.kd==null||f.kd===''||(r.kd??0)<=+f.kd)&&(!f.it||r.it===f.it)).sort((a,b)=>f.s==='kd'?(a.kd??999)-(b.kd??999):f.s==='cpc'?(b.cpc||0)-(a.cpc||0):(b.v||0)-(a.v||0));
  const its=[...new Set((d?.rows||[]).map(r=>r.it).filter(Boolean))];
  if(mcp&&p.oseo&&!p.rsug)resSug();
  $('#v-research').innerHTML=`<section><div class="chh"><div><h2>Keyword research</h2><p class="hint" style="margin:4px 0 0">Find what people search for around a topic, with monthly searches, how hard each one is to rank for, and what the searcher wants.</p>${capHint('res')}</div>
   <div class="row">${RO?'':'<button class="sm ghost" data-act="resMetrics">Update metrics for my keywords</button>'}</div></div>
  <div class="card"><form class="sctl" id="resF"><label class="grow"><span>Topics to research (up to 3, separated by commas)</span><input name="s" maxlength="200" placeholder="${esc(p.svcs?.[0]?.n||'dentist bristol')}" required></label>${RO?'':`<button class="pri"${ui.resBusy?' disabled':''}>${ui.resBusy?'Researching…':'Research'}</button>`}</form>
   ${p.rsug?.list?.length?`<div class="chips" style="margin-top:10px"><span class="hint" style="align-self:center">Start from searches you’re close on:</span>${p.rsug.list.map(s=>`<button class="chip" data-act="resSeed" data-kw="${esc(s.k)}" title="${s.r==='close_to_top_three'?'Close to the top 3':'Close to page 1'}">${esc(s.k)}</button>`).join('')}</div>`:''}
   ${R.length?`<div class="chips" style="margin-top:10px"><span class="hint" style="align-self:center">Saved:</span>${R.slice(0,10).map(x=>`<button class="chip" data-act="resOpen" data-id="${esc(x.id)}" aria-pressed="${x.id===d?.id}">${esc(x.seed)} <b>${x.rows.length}</b></button>`).join('')}</div>`:''}</div>
  ${d?`<div class="filters" style="margin:12px 0 10px"><input id="rfQ" type="search" placeholder="Filter keywords" value="${esc(f.q||'')}" aria-label="Filter keywords">
   <select id="rfV" aria-label="Minimum searches"><option value="">Any searches</option>${[10,50,100,500,1000].map(v=>`<option value="${v}"${+f.v===v?' selected':''}>${num(v)}+ searches</option>`).join('')}</select>
   <select id="rfKd" aria-label="Maximum difficulty"><option value="">Any difficulty</option>${[[29,'Easy (under 30)'],[59,'Medium (under 60)']].map(([v,l])=>`<option value="${v}"${String(f.kd)===String(v)?' selected':''}>${l}</option>`).join('')}</select>
   ${its.length?`<select id="rfIt" aria-label="Intent"><option value="">Any intent</option>${its.map(i=>`<option value="${esc(i)}"${f.it===i?' selected':''}>${esc(i[0].toUpperCase()+i.slice(1))}</option>`).join('')}</select>`:''}
   <select id="rfS" aria-label="Sort"><option value="v">Most searched</option><option value="kd"${f.s==='kd'?' selected':''}>Easiest first</option><option value="cpc"${f.s==='cpc'?' selected':''}>Highest CPC</option></select></div>
  <div class="card" style="padding:0"><div class="chh" style="padding:12px 14px 0"><span class="hint">${rows.length} of ${d.rows.length} ideas for “${esc(d.seed)}” · ${fmtDay(d.d)}</span><div class="row">${RO?'':'<button class="sm pri" data-act="resTrack">Track ticked</button>'}<button class="sm" data-act="csvRes">Download CSV</button></div></div>
   <div class="scroll"><table class="stack"><thead><tr><th style="width:34px"><input type="checkbox" id="rAll" aria-label="Tick all"></th><th>Keyword</th><th class="r">Searches / mo</th><th class="r">Difficulty</th><th>Intent</th><th class="r">CPC</th></tr></thead><tbody>
   ${rows.slice(0,300).map(r=>`<tr style="cursor:default"><td><input type="checkbox" name="rk" value="${esc(r.k)}" aria-label="Tick ${esc(r.k)}"${have.has(r.k.toLowerCase())?' disabled':''}></td><td>${esc(r.k)}${have.has(r.k.toLowerCase())?' <span class="newt fol">Tracked</span>':''}</td><td class="r">${num(r.v)}</td><td class="r">${r.kd!=null?`<span class="kd ${kdCls(r.kd)}">${r.kd}</span>`:'—'}</td><td class="sub">${esc(r.it||'—')}</td><td class="r">${r.cpc!=null?'£'+r.cpc.toFixed(2):'—'}</td></tr>`).join('')||'<tr><td colspan="6" class="hint">No ideas match these filters.</td></tr>'}
   </tbody></table></div></div><p class="note">Difficulty is 0–100: under 30 is realistic for a small business site, over 60 usually needs strong backlinks. Intent shows what the searcher wants: informational (learn), commercial (compare), transactional (buy) or navigational (a specific site).</p>`
  :`<div class="card"><p style="margin:0"><b>No research yet.</b></p><p class="hint" style="margin:6px 0 0">Enter a topic, like a service you offer, to see what people search for around it. You can then tick ideas and track them in one click.</p></div>`}</section>`;
}

/* ---------- content brief + page grader ---------- */
const cbDocs=()=>Object.values(docs).filter(d=>d?.id?.startsWith('c_')&&d.pid===ui.pid).sort((a,b)=>(b.at||0)-(a.at||0));
const cbId=(p,kw)=>'c_'+p.id.slice(2)+'_'+(slug(kw).slice(0,48)||'kw');
const STW=new Set('a an the and or but for of in on at to from by with as is are was were be been it its this that these those you your we our us they their them i me my he she his her not no yes can will would should could do does did have has had more most very just so than then there here what which who when where why how all any each few other some such only own same too also into out up down over under again about if because while until both between through during before after above below off once further per get got make made use used using one two three new free best top near me uk www com co'.split(' '));
const toks=s=>String(s||'').toLowerCase().replace(/\[[^\]]*\]\([^)]*\)/g,' ').replace(/https?:\S+/g,' ').replace(/[^a-z0-9' ]+/g,' ').split(/\s+/).filter(w=>w.length>2&&!STW.has(w)&&!/^\d+$/.test(w));
function termsOf(text){const t=toks(text),out=new Map();t.forEach((w,i)=>{out.set(w,(out.get(w)||0)+1);if(i&&t[i-1]!==w){const b=t[i-1]+' '+w;out.set(b,(out.get(b)||0)+1)}});return out}
const h3Of=md=>(String(md||'').match(/^###\s+(.+)$/gm)||[]).map(x=>x.replace(/^###\s+/,'').trim()).slice(0,30);
const pgCompact=(pl,md)=>{const s=pl?.seo||{};return{t:s.title||'',md:s.metaDescription||'',h1:(s.h1||[]).slice(0,5),h2:(s.h2||[]).slice(0,30),h3:h3Of(md),wc:+s.wordCount||0,il:+s.internalLinks||0,img:+s.images||0,alt:+s.imagesMissingAlt||0,schema:(s.schemaTypes||[]).slice(0,8),url:pl?.finalUrl||pl?.url||''}};
function cbStart(kw,url){
  if(!needOseo('The content brief'))return;if(capBlock('cb'))return;
  const p=P(),S=stats();kw=kw||ui.cbk||'';const k=S.ks.find(x=>x.kw.toLowerCase()===String(kw).toLowerCase());
  const host=myHost();const def=url||(k?.url?`https://${host}${k.url}`:`https://${host}/`);
  openDlg('Content brief and page grader',`<p style="margin:0">Reads the pages ranking in Google’s top 10 for a search, then grades your page against them and writes a brief for improving it.</p>
  <label><span>Search to target</span><input name="kw" required maxlength="120" list="serpKws" value="${esc(kw)}" placeholder="emergency dentist bristol"></label>
  <label><span>Your page (full address)</span><input name="u" type="url" required maxlength="300" value="${esc(def)}"></label>
  <label><span>Compare with</span><select name="n"><option value="3">The top 3 pages</option><option value="5" selected>The top 5 pages</option></select></label>
  <div class="usebox">${useLine('cb',1)}</div>`,fd=>{cbRun(String(fd.get('kw')).trim(),String(fd.get('u')).trim(),+fd.get('n'))},'Grade my page');
}
async function cbRun(kw,url,n){
  const p=P();if(!/^https?:\/\//.test(url)){toast('Enter the full page address, starting https://');return}
  const brf=sdOn()?{brief:kw.toLowerCase().slice(0,80)}:{};let why=null;
  ui.cbk=kw;ui.cbBusy=1;if(location.hash!=='#content')location.hash='content';else renderContent();
  try{
    let q=docs[serpId(p,kw)];
    if(!q||!(q.items||[]).some(i=>i.u)||q.d<addDays(today(),-7)){const pl=await oc('get_serp_results',{queries:[kw],depth:10,...brf});const r=pl?.results?.[0];if(!r||r.ok===false||!Array.isArray(r.items))throw{message:r?.error?.message||r?.error||'OpenSEO returned no results for that search.'};
      const id=serpId(p,kw);docs[id]=q={id,pid:p.id,kw,depth:10,d:today(),at:Date.now(),items:r.items.slice(0,140).map(i=>({ty:i.type,pos:i.position??null,dom:i.domain||null,ti:String(i.title||'').slice(0,160),de:String(i.description||'').slice(0,240),u:i.url||null}))};save(id)}
    const host=myHost();
    const org=(q.items||[]).filter(i=>i.ty==='organic'&&i.u&&noWww(String(i.dom||'').toLowerCase())!==host).slice(0,n);
    const sc=async u=>{try{return await oc('scrape_page',{url:u,maxChars:12000,...brf})}catch(e){if(u===url)why=e;return null}};
    const [mine,...cs]=await Promise.all([sc(url),...org.map(i=>sc(i.u))]);
    if(!mine?.seo)throw{message:/limit|plan/i.test(why?.message||'')?why.message:'Couldn’t read your page. Check the address is public.'};
    const comps=cs.map((c,i)=>c?.seo?{dom:noWww(org[i].dom||''),pos:org[i].pos,...pgCompact(c,c.content),_c:c.content}:null).filter(Boolean);
    const me=pgCompact(mine,mine.content);
    const mt=termsOf([me.t,me.md,...me.h1,...me.h2,mine.content].join(' '));
    const cnt=new Map();comps.forEach(c=>{const t=termsOf([c.t,...c.h1,...c.h2,...c.h3,c._c].join(' '));t.forEach((v,w)=>{const e=cnt.get(w)||{w,pages:0,n:0};e.pages++;e.n+=v;cnt.set(w,e)})});
    const kwT=new Set(toks(kw));
    const terms=[...cnt.values()].filter(e=>e.pages>=Math.min(2,comps.length)&&!e.w.split(' ').every(w=>kwT.has(w))).sort((a,b)=>b.pages-a.pages||b.n-a.n).slice(0,40).map(e=>({w:e.w,pg:e.pages,inY:mt.has(e.w)}));
    const id=cbId(p,kw);
    docs[id]={id,pid:p.id,kw,url,d:today(),at:Date.now(),me,comps:comps.map(({_c,...c})=>c),terms,paa:(q.items||[]).filter(i=>i.ty==='people_also_ask'&&i.ti).map(i=>i.ti).slice(0,8)};save(id);capUse('cb');toast('Page graded');
  }catch(e){toast(errText(e))}
  ui.cbBusy=0;render();
}
function grade(d){
  const kw=d.kw.toLowerCase(),kt=toks(kw),me=d.me,has_=s=>kt.length&&kt.every(w=>String(s||'').toLowerCase().includes(w));
  const wcs=d.comps.map(c=>c.wc).filter(Boolean).sort((a,b)=>a-b),med=wcs.length?wcs[Math.floor(wcs.length/2)]:0;
  const h2s=d.comps.map(c=>c.h2.length).sort((a,b)=>a-b),h2m=h2s.length?h2s[Math.floor(h2s.length/2)]:0;
  const cov=d.terms.length?d.terms.filter(t=>t.inY).length/d.terms.length:1;
  const C=[
    ['Search in the page title',15,has_(me.t)?1:0,`Put “${d.kw}” (or its main words) near the start of the title.`],
    ['Search in the main heading (H1)',10,me.h1.some(h=>has_(h))?1:0,'Use the search’s main words in the H1.'],
    ['Search in the meta description',10,has_(me.md)?1:0,me.md?'Mention the search in the meta description.':'Add a meta description of 70–160 characters that mentions the search.'],
    ['Title length 30–60 characters',5,me.t.length>=30&&me.t.length<=60?1:0,`It’s ${me.t.length} characters.`],
    ['Meta description 70–160 characters',5,me.md.length>=70&&me.md.length<=160?1:0,me.md?`It’s ${me.md.length} characters.`:'There isn’t one.'],
    ['Enough content',15,med?Math.min(1,me.wc/(med*.8)):1,`${num(me.wc)} words; the top pages’ median is ${num(med)}.`],
    ['Covers the topics the top pages cover',25,cov,`${Math.round(cov*100)}% of the ${d.terms.length} common terms appear on your page.`],
    ['Enough subheadings',5,h2m?Math.min(1,me.h2.length/Math.max(1,h2m*.5)):1,`${me.h2.length} H2s; the top pages’ median is ${h2m}.`],
    ['Images have alt text',5,me.img?(me.alt?Math.max(0,1-me.alt/me.img):1):1,me.img?`${me.alt} of ${me.img} images have no alt text.`:'No images on the page.'],
    ['Links to other pages on your site',5,Math.min(1,me.il/3),`${me.il} internal links; aim for at least 3 relevant ones.`],
  ];
  const score=Math.round(C.reduce((s,[,w,v])=>s+w*v,0));
  return{score,C,med,h2m,cov};
}
function briefText(d,g=grade(d)){
  const p=P(),miss=d.terms.filter(t=>!t.inY).slice(0,20).map(t=>t.w);const tl=`${d.kw.replace(/\b\w/g,c=>c.toUpperCase())} | ${p.name}`;
  const heads=[...new Set(d.comps.flatMap(c=>c.h2))].slice(0,12);
  return[`Content brief: ${d.kw}`,`Page: ${d.url}`,`Current grade: ${g.score}/100`,'',`Suggested title: ${tl.length>60?d.kw:tl}`,`Target length: about ${num(Math.round(Math.max(g.med,600)/50)*50)} words`,'',
    'Fix first:',...g.C.filter(c=>c[2]<.8).sort((a,b)=>b[1]*(1-b[2])-a[1]*(1-a[2])).map(c=>`- ${c[0]}: ${c[3]}`),'',
    miss.length?'Topics and terms to cover: '+miss.join(', '):'',d.paa.length?'\nQuestions to answer:\n'+d.paa.map(x=>'- '+x).join('\n'):'',
    heads.length?'\nSubheadings the top pages use:\n'+heads.map(x=>'- '+x).join('\n'):''].join('\n');
}
function renderContent(){
  const p=P(),L=cbDocs(),d=(ui.cbk&&docs[cbId(p,ui.cbk)])||L[0];if(d)ui.cbk=d.kw;
  const head=`<div class="chh"><div><h2>Content brief</h2><p class="hint" style="margin:4px 0 0">Grade a page against the pages already ranking for a search, then get a brief for improving it.</p>${capHint('cb')}</div><div class="row">${d?'<button class="sm" data-act="cbCopy">Copy brief</button><button class="sm" data-act="csvCb">Download CSV</button>':''}${RO?'':`<button class="sm pri" data-act="cbNew"${ui.cbBusy?' disabled':''}>${ui.cbBusy?'Reading pages…':'Grade a page'}</button>`}</div></div>
   ${L.length?`<div class="chips" style="margin:0 0 12px">${L.slice(0,10).map(x=>`<button class="chip" data-act="cbOpen" data-kw="${esc(x.kw)}" aria-pressed="${x.kw===d?.kw}">${esc(x.kw)} <b>${grade(x).score}</b></button>`).join('')}</div>`:''}`;
  if(!d){$('#v-content').innerHTML=`<section>${head}<div class="card"><p style="margin:0"><b>${ui.cbBusy?'Reading Google’s top pages…':'No briefs yet.'}</b></p><p class="hint" style="margin:6px 0 0">Pick a search and one of your pages. Sheepdog SEO reads the pages that rank in the top 10, scores yours out of 100 on 10 checks, and lists the topics, questions and subheadings to add.</p></div></section>`;return}
  const g=grade(d),miss=d.terms.filter(t=>!t.inY),got=d.terms.filter(t=>t.inY),me=d.me;
  const ring=`<div class="ring" style="--v:${g.score}"><b>${g.score}</b><small>/100</small></div>`;
  const heads=[...new Map(d.comps.flatMap(c=>c.h2.map(h=>[h.toLowerCase(),{h,dom:c.dom}]))).values()].slice(0,16);
  $('#v-content').innerHTML=`<section>${head}
  <div class="card cbh">${ring}<div class="grow"><h3 style="margin:0 0 4px">“${esc(d.kw)}”</h3><p class="sub" style="margin:0"><a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.url)}</a></p><p class="hint" style="margin:6px 0 0">Compared with ${d.comps.length} top page${d.comps.length===1?'':'s'} on ${fmtDay(d.d)}: ${d.comps.map(c=>`#${c.pos} ${esc(c.dom)}`).join(', ')}.</p></div>${RO?'':`<button class="sm" data-act="cbRe">Grade again</button>`}</div>
  <div class="g2"><div class="card"><h3 style="margin-bottom:8px">Checks</h3><ul class="chk2">${g.C.map(([l,w,v,t])=>`<li class="${v>=.8?'ok':v>=.4?'mid':'bad'}"><span class="ci" aria-hidden="true">${v>=.8?'✓':v>=.4?'!':'✕'}</span><div><b>${esc(l)}</b> <span class="sub">${Math.round(w*v)}/${w}</span><div class="sub">${esc(t)}</div></div></li>`).join('')}</ul></div>
   <div class="card"><h3 style="margin-bottom:8px">Your page against the top pages</h3><table class="stack cmpm"><thead><tr><th></th><th class="r">You</th><th class="r">Top pages (median)</th></tr></thead><tbody>
    <tr><td>Words</td><td class="r">${num(me.wc)}</td><td class="r">${num(g.med)}</td></tr><tr><td>H2 subheadings</td><td class="r">${me.h2.length}</td><td class="r">${g.h2m}</td></tr><tr><td>Topic coverage</td><td class="r">${Math.round(g.cov*100)}%</td><td class="r">—</td></tr></tbody></table>
    <p style="margin:12px 0 4px"><b>Title:</b> ${esc(me.t||'(none)')}</p><p style="margin:0"><b>Meta description:</b> ${esc(me.md||'(none)')}</p>
    <p style="margin:4px 0 0"><b>H1:</b> ${esc(me.h1.join(' · ')||'(none)')}</p></div></div>
  <div class="g2"><div class="card"><h3 style="margin-bottom:6px">Topics to cover</h3><p class="hint" style="margin:0 0 8px">Words and phrases used by at least two of the top pages. Gold ones are missing from your page.</p><div class="terms">${miss.map(t=>`<span class="term miss" title="On ${t.pg} top pages">${esc(t.w)}</span>`).join('')}${got.map(t=>`<span class="term" title="On ${t.pg} top pages">${esc(t.w)}</span>`).join('')}</div></div>
   <div class="card"><h3 style="margin-bottom:6px">Questions to answer</h3>${d.paa.length?`<ul class="paa">${d.paa.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="note">From Google’s “People also ask”. Answer them in short sections with the question as a subheading.</p>`:'<p class="hint">Google showed no “People also ask” questions for this search.</p>'}
    <h3 style="margin:14px 0 6px">Subheadings the top pages use</h3><ul class="mv">${heads.map(x=>`<li><span>${esc(x.h)}</span><b class="sub">${esc(x.dom)}</b></li>`).join('')||'<li><span class="hint">None found.</span></li>'}</ul></div></div></section>`;
}

Object.assign(GROW,{
  rtNew,rtRun,rtSched,rtMain,rtRefresh:()=>rtSync(false),
  csvRt:()=>{const T=RT().trackers,cols=T.flatMap(t=>rtDevs(t).map(dev=>({t,dev,key:t.id+':'+dev})));const rows=[['Keyword','Searches',...cols.flatMap(c=>[`${c.t.loc?c.t.loc.split(',')[0]+' ':''}${c.dev} position`,`${c.dev} page`,'Checked'])]];KW().filter(k=>k.rk).forEach(k=>rows.push([k.kw,k.vol??'',...cols.flatMap(c=>{const L=k.rk[c.key]?.at(-1);return[L?.p??'',L?.u||'',L?.d||'']})]));csvOut('rank-tracker',rows)},
  resSeed:t=>{const i=$('#resF input[name=s]');if(i){i.value=t.dataset.kw;i.focus()}},resOpen:t=>{ui.rsel=t.dataset.id;renderResearch()},resTrack,resMetrics,
  csvRes:()=>{const d=docs[ui.rsel];if(!d)return;const rows=[['Keyword','Searches / mo','Difficulty','Intent','CPC (£)','Topic']];d.rows.forEach(r=>rows.push([r.k,r.v,r.kd??'',r.it||'',r.cpc??'',d.seed]));csvOut('keyword-research-'+slug(d.seed),rows)},
  cbNew:()=>cbStart(ui.cbk),cbRe:()=>{const d=docs[cbId(P(),ui.cbk)];if(d)cbStart(d.kw,d.url)},cbOpen:t=>{ui.cbk=t.dataset.kw;renderContent()},
  cbFor:t=>{if(dlg.open)dlg.close();cbStart(t.dataset.kw,`https://${myHost()}${t.dataset.u}`)},
  cbCopy:()=>{const d=docs[cbId(P(),ui.cbk)];if(d)copy(briefText(d),'Brief')},
  csvCb:()=>{const d=docs[cbId(P(),ui.cbk)];if(!d)return;const g=grade(d);const rows=[['Content brief',d.kw],['Page',d.url],['Grade',g.score+'/100'],[],['Check','Points','Out of','Advice'],...g.C.map(([l,w,v,t])=>[l,Math.round(w*v),w,t]),[],['Term','On how many top pages','On your page'],...d.terms.map(t=>[t.w,t.pg,t.inY?'yes':'no']),[],['Question to answer'],...d.paa.map(x=>[x])];csvOut('content-brief-'+slug(d.kw),rows)},
});
document.addEventListener('submit',e=>{if(e.target.id!=='resF')return;e.preventDefault();resRun(String(e.target.s.value).split(','))});
document.addEventListener('change',e=>{const id=e.target.id;if(id==='rAll'){document.querySelectorAll('#v-research input[name=rk]:not(:disabled)').forEach(i=>i.checked=e.target.checked);return}
  const m={rfV:'v',rfKd:'kd',rfIt:'it',rfS:'s'}[id];if(m){(ui.rf??={})[m]=e.target.value;renderResearch()}});
document.addEventListener('input',e=>{if(e.target.id!=='rfQ')return;(ui.rf??={}).q=e.target.value;clearTimeout(window.__rfT);window.__rfT=setTimeout(()=>{renderResearch();const i=$('#rfQ');i.focus();i.setSelectionRange(i.value.length,i.value.length)},250)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('tr[data-act]'))e.target.click()});

/* ---------- rank tracking allowance ---------- */
var RT_EXTRA=15000;
var RT_RUNS={daily:30,weekly:4.33,monthly:1,manual:0};
function rtRate(){const r=+docs.s_usage?.rate;return r>=1&&r<=60?r:5.5}
function rtBudget(){const t=myPlan();return(TIERS[t].rtc||0)+(t==='agency'?0:extras()*RT_EXTRA)}
function rtKw(credits,sched,devs=2){const v=Math.max(0,credits)/(rtRate()*devs*RT_RUNS[sched]);return sched==='daily'?Math.floor(v/5)*5||Math.floor(v):Math.floor(v/50)*50||Math.floor(v)}
function rtUsage(exceptId){
  const list=[];let sched=0;const V=srvU();
  myProjects().forEach(p=>(p.rt?.trackers||[]).forEach(t=>{if(t.id===exceptId)return;const m=Math.round((+t.est||0)*(RT_RUNS[t.sched]||0));sched+=m;list.push({p,t,m})}));
  if(V)sched=(V.trackers||[]).reduce((s,t)=>s+(t.id===exceptId?0:+t.m||0),0);
  const U=V||docs.s_usage,man=U?.m===usageM()?(+U.man||0):0;
  return{sched,man,used:sched+man,list};
}
function rtLeft(exceptId){return rtBudget()-rtUsage(exceptId).used}
/* signed in: the server keeps the usage figures (see supabase/functions/_shared/usage.ts), so the browser only shows them */
const srvU=()=>sdOn()&&SD.usage||null;
const usageM=()=>srvU()?new Date().toISOString().slice(0,7):today().slice(0,7);
function usageMonth(){const U=docs.s_usage??={id:'s_usage'};const m=today().slice(0,7);if(U.m!==m){U.m=m;U.man=0;U.res=0;U.cb=0;U.serp=0;U.cmp=0}return U}
function rtSpend(c){if(srvU()){updNav();return}const U=usageMonth();U.man=(+U.man||0)+Math.round(c);save('s_usage')}
/* monthly limits: research, briefs, SERP checks, competitor checks */
var CAPS={growth:{res:25,cb:25,serp:100,cmp:4},enterprise:{res:60,cb:60,serp:250,cmp:10},agency:{res:150,cb:150,serp:600,cmp:25}};
var CAP_EXTRA={res:10,cb:10,serp:40,cmp:2};
var CAP_N={res:['Keyword research','research topics'],cb:['Content briefs','content briefs'],serp:['SERP checks','SERP analyser checks'],cmp:['Competitor checks','competitor checks']};
function capOf(k){const t=myPlan(),c=CAPS[t];if(!c)return 0;return c[k]+(t==='agency'?0:extras()*CAP_EXTRA[k])}
function usedOf(k){const U=srvU()||docs.s_usage;return U?.m===usageM()?(+U[k]||0):0}
function capLeft(k){return capOf(k)-usedOf(k)}
function capUse(k,n=1){if(isDemo())return;if(srvU()){updNav();return}const U=usageMonth();U[k]=(+U[k]||0)+n;save('s_usage');updNav()}
function capBlock(k,n=1){
  if(isDemo()||capLeft(k)>=n)return false;
  const c=capOf(k),nx=TORD[TORD.indexOf(myPlan())+1];
  openDlg(`Monthly limit reached`,`<p style="margin:0">You’ve used <b>${num(usedOf(k))} of ${num(c)}</b> ${CAP_N[k][1]} this month${n>1?`, and this needs ${n}`:''}. Your allowance resets on the 1st.</p>
  <p class="hint" style="margin:0">${myPlan()!=='agency'?`Each extra website adds ${CAP_EXTRA[k]} a month${nx&&CAPS[nx]?`, and ${esc(TIERS[nx].n)} includes ${num(CAPS[nx][k])}`:''}.`:'Get in touch if you need more.'}</p>`,null);
  return true;
}
function capHint(k){if(isDemo()||!CAPS[myPlan()])return'';const u=usedOf(k),c=capOf(k);return`<span class="caph${u>=c?' full':''}">${num(u)} of ${num(c)} ${CAP_N[k][1]} used this month</span>`}
function usageCard(){
  const rows=[['Tracking & data',rtUsage().used,rtBudget(),'']];
  if(CAPS[myPlan()])Object.keys(CAP_N).forEach(k=>rows.push([CAP_N[k][0],usedOf(k),capOf(k),'']));
  return`<div class="card usec"><div class="chh"><h3 style="margin:0">Usage this month</h3><span class="hint">Resets on the 1st · shared across your websites</span></div>
  <div class="useg">${rows.map(([l,u,c,unit])=>{const pc=c?Math.min(100,Math.round(u/c*100)):0;return`<div><div class="su"><span>${esc(l)}</span><span${u>c?' class="lose"':''}>${num(u)} of ${num(c)}${unit?' '+unit:''}</span></div><span class="mt${u>c?' over':pc>85?' warn':''}"><i style="width:${pc}%"></i></span></div>`}).join('')}</div>
  ${CAPS[myPlan()]?'':`<p class="hint" style="margin:8px 0 0">Keyword research, content briefs, SERP checks and competitor checks come with Growth and above.</p>`}</div>`;
}
function rtLearn(per,kn,devs){if(!per||!kn)return;const r=per/(kn*devs);if(r<1||r>60)return;const U=docs.s_usage??={id:'s_usage'};U.rate=Math.round(r*100)/100;save('s_usage')}
function rtMeterSide(){
  const b=rtBudget(),u=rtUsage().used,pc=b?Math.min(100,Math.round(u/b*100)):0;
  return`<div class="su"><span>Tracking &amp; data</span><span${u>b?' class="lose"':''}>${pc}%</span></div><span class="mt${u>b?' over':u>b*.85?' warn':''}" title="${num(u)} of ${num(b)} used this month"><i style="width:${pc}%"></i></span>`;
}
function rtOverDlg(need,left,fitN,onFit,what){
  openDlg('Over your rank tracking allowance',`<p style="margin:0">${esc(what)} would use about <b>${num(need)}</b> of your usage a month, but your ${esc(TIERS[myPlan()].n)} plan has <b>${num(Math.max(0,left))}</b> left this month.</p>
  <p class="hint" style="margin:0">Try fewer keywords, a weekly or monthly schedule, or one device instead of two. ${myPlan()!=='agency'?`Each extra website adds ${num(RT_EXTRA)} usage a month${myPlan()!=='enterprise'?', and a bigger plan adds more':''}.`:''}</p>`,fitN>0&&onFit?()=>onFit(fitN):null,fitN>0&&onFit?`Track ${num(fitN)} keywords instead`:undefined);
}
function rtMeterCard(){
  const b=rtBudget(),U=rtUsage(),left=b-U.used,pc=b?Math.min(100,Math.round(U.used/b*100)):0;
  return`<div class="card rtm"><div class="chh"><div><h3 style="margin:0">Rank tracking allowance</h3><p class="hint" style="margin:2px 0 0">${esc(TIERS[myPlan()].n)} plan: ${num(b)} tracking &amp; data usage a month, shared across your websites${extras()&&myPlan()!=='agency'?` (includes ${num(extras()*RT_EXTRA)} for ${extras()} extra website${extras()===1?'':'s'})`:''}. Resets on the 1st.</p></div><b class="${left<0?'lose':''}" style="font-size:22px">${pc}%</b></div>
   <span class="mt big${left<0?' over':pc>85?' warn':''}"><i style="width:${pc}%"></i></span>
   <div class="rtmr"><span>Scheduled checks <b>${num(U.sched)}</b> a month</span><span>Manual checks this month <b>${num(U.man)}</b></span><span>${left>=0?`Left: <b>${num(left)}</b>, about ${num(rtKw(left,'daily'))} keywords daily or ${num(rtKw(left,'weekly'))} weekly`:`<b class="lose">Over by ${num(-left)}</b>. Switch a tracker to weekly or manual.`}</span></div>
   ${U.list.length>1||U.list.some(x=>x.p.id!==ui.pid)?`<details><summary style="cursor:pointer;min-height:32px;font-weight:600">By tracker</summary><ul class="mv">${U.list.map(x=>`<li><span>${esc(x.p.name)} · ${esc(rtLabel(x.t))}</span><b>${num(x.m)} / mo</b></li>`).join('')}</ul></details>`:''}</div>`;
}
