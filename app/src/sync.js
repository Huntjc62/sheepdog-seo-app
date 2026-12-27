// ---------- Sync bar on every page: when the data was last synced, and a resync that shows its usage first ----------
let syncBusy=false;
const usePct=(n,of)=>of?(n/of*100<1&&n>0?'under 1%':Math.round(n/of*100)+'%'):'';
// one sentence saying what a resync uses and what will be left
function useLine(k,n=1){
  if(isDemo())return'';
  if(k==='rt'){const b=rtBudget(),l=rtLeft();return`This uses about <b>${num(n)}</b> of your ${num(b)} tracking &amp; data usage this month (${usePct(n,b)}). You’ll have <b>${num(Math.max(0,l-n))}</b> left until it resets on the 1st.`}
  const c=capOf(k),l=capLeft(k);return`This uses <b>${num(n)}</b> of your ${num(c)} ${CAP_N[k][1]} this month. You’ll have <b>${num(Math.max(0,l-n))}</b> left until it resets on the 1st.`;
}
const FREE_LINE='This doesn’t use any of your usage.';
const liveAt=pre=>{const p=P();let t=0;for(const[k,v]of (pre==='ga'?GA_CACHE:GSC_CACHE))if(k.startsWith(p.id))t=Math.max(t,v.at);return t||null};
// data sources, each with when it last synced and how to sync it again (all free)
const SYNC_SRC={
  gsc:{n:'Search Console',on:p=>!!p.oseo&&!p.gscNone,at:p=>p.gscAt,run:()=>syncGsc(true)},
  rk:{n:'Rank tracker',on:p=>!!p.oseo&&(RT().trackers||[]).length>0,at:p=>p.rt?.syncAt,run:()=>rtSync(true)},
  au:{n:'Site audit',on:p=>!!p.oseo&&has('tech'),at:()=>A()?.at,run:()=>auRefresh('force')},
  bl:{n:'Backlinks',on:p=>!!p.bl,at:p=>p.bl?.at,run:null},
  lgsc:{n:'Search Console',on:p=>!!p.oseo,at:()=>liveAt('gsc'),run:()=>{const p=P();for(const k of [...GSC_CACHE.keys()])if(k.startsWith(p.id))GSC_CACHE.delete(k)}},
  lga:{n:'Google Analytics',on:p=>!!p.oseo&&has('links'),at:()=>liveAt('ga'),run:()=>{const p=P();for(const k of [...GA_CACHE.keys()])if(k.startsWith(p.id))GA_CACHE.delete(k)}},
};
const CORE=['gsc','rk','au'];
// what each page shows; paid pages name the check a resync runs
const SYNC_PAGE={rankings:['gsc','rk'],improve:['gsc','rk','au'],tech:['au'],gsc:['lgsc'],ga:['lga'],data:['gsc','lga','bl'],
  rt:{paid:'rt'},comps:{paid:'cmp'},serp:{paid:'serp'},research:{paid:'res'},content:{paid:'cb'}};
function paidInfo(kind){
  const p=P();
  if(kind==='rt'){const T=RT().trackers||[];const last=Math.max(0,...T.map(t=>+new Date(t.last||0)||0));return{n:'Rankings checked',at:last||null,has:T.length>0,what:'a fresh ranking check',cost:T.reduce((s,t)=>s+(+t.est||0),0)}}
  if(kind==='cmp')return{n:'Competitors checked',at:p.comp?.at,has:!!p.comp,what:'the competitor check again'};
  if(kind==='serp'){const d=docs[serpId(p,ui.sk??serpDocs()[0]?.kw)];return{n:d?`Google results for “${d.kw}” read`:'Google results read',at:d?.at,has:!!d,what:'this search again',d}}
  if(kind==='res'){const d=docs[ui.rsel]||resDocs()[0];return{n:d?`Research for “${d.seed}”`:'Keyword research',at:d?.at,has:!!d,what:'this research again',d}}
  if(kind==='cb'){const d=(ui.cbk&&docs[cbId(p,ui.cbk)])||cbDocs()[0];return{n:d?`Brief for “${d.kw}”`:'Content brief',at:d?.at,has:!!d,what:'this brief again',d}}
}
function renderSyncBar(){
  const box=$('#syncBar');if(!box)return;const p=P();
  if(!p||['users'].includes(ui.tab)||(typeof TABF!=='undefined'&&TABF[ui.tab]&&!has(TABF[ui.tab]))){box.innerHTML='';return}
  const conn=!!(mcp&&p.oseo);
  if(!conn){box.innerHTML=`<div class="syncb"><span class="sdot off"></span><span><b>Not synced</b> <span class="hint">· this website isn’t connected to its Google data yet</span></span>${RO?'':`<button type="button" class="sm" data-act="oseo">Connect</button>`}</div>`;return}
  const spec=SYNC_PAGE[ui.tab]||CORE;
  let items=[],paid=null;
  if(spec.paid){paid=paidInfo(spec.paid);items=[{n:paid.n,at:paid.at}];if(spec.paid==='rt'&&p.rt?.syncAt)items.push({n:'results fetched',at:p.rt.syncAt})}
  else items=spec.map(k=>SYNC_SRC[k]).filter(s=>s.on(p)).map(s=>({n:s.n,at:s.at(p)}));
  const ats=items.map(i=>+i.at||0).filter(Boolean),newest=ats.length?Math.max(...ats):0,oldest=ats.length?Math.min(...ats):0;
  const age=newest?Date.now()-oldest:Infinity,cls=!newest?'off':age<864e5?'':age<7*864e5?'warn':'old';
  const canPay=!paid||can('spend_credits');
  if(paid&&!paid.has){box.innerHTML=`<div class="syncb"><span class="sdot off"></span><span class="synct"><b>Not run yet</b></span><span class="syncd">Results show here once you run your first check</span></div>`;return}
  const btn=RO?'':`<button type="button" class="sm syncbtn" data-act="resync"${syncBusy?' disabled':''}${canPay?'':' disabled title="You don’t have permission to run checks that use your plan’s usage"'} title="${paid?'Shows how much of your usage this uses before anything runs':'Free: doesn’t use any of your usage'}"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" class="${syncBusy?'spin':''}"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>${syncBusy?'Syncing…':'Resync'}</button>`;
  box.innerHTML=`<div class="syncb"><span class="sdot ${cls}"></span><span class="synct">${newest?`Data last synced <b>${esc(ago(newest))}</b>`:'<b>Not synced yet</b>'}</span>${items.length>1||paid?`<span class="syncd">${items.map(i=>`${esc(i.n)} ${i.at?esc(ago(+i.at)):'not yet'}`).join(' · ')}</span>`:''}${paid?`<span class="syncd">Resync uses some of your usage</span>`:''}${btn}</div>`;
}
async function resync(){
  if(syncBusy||viewOnly())return;const p=P();if(!mcp||!p.oseo)return oseoDlg?.();
  const spec=SYNC_PAGE[ui.tab]||CORE;
  if(spec.paid)return paidResync(spec.paid);
  const src=spec.map(k=>SYNC_SRC[k]).filter(s=>s.on(p)&&s.run);
  if(!src.length){toast('Nothing to sync on this page yet');return}
  syncBusy=true;renderSyncBar();
  try{for(const s of src){try{await s.run()}catch(e){}}}finally{syncBusy=false}
  render();toast('Resynced. This didn’t use any of your usage.');
}
async function paidResync(kind){
  const p=P(),I=paidInfo(kind);
  if(!can('spend_credits'))return toast('You don’t have permission to run checks that use your plan’s usage');
  if(kind==='rt'){
    const T=RT().trackers||[];
    if(!T.length){syncBusy=true;renderSyncBar();try{await rtSync(false)}finally{syncBusy=false;renderSyncBar()}return}
    openDlg('Resync rankings','<p class="hint" style="margin:0">Working out how much of your usage this needs…</p>',null);
    let cost=0,kw=0;try{for(const t of T){const est=await oc('estimate_rank_tracker_cost',{trackerId:t.id});const c=Math.ceil(+est.costCredits||0);t.est=c;cost+=c;kw+=+est.keywordCount||0}}catch(e){dlg.close();return toast(errText(e))}
    const left=rtLeft();
    if(!isDemo()&&cost>left){openDlg('Not enough usage left',`<p style="margin:0">A fresh ranking check needs about <b>${num(cost)}</b> of your rank tracking usage, but you have <b>${num(Math.max(0,left))}</b> left this month. Your usage resets on the 1st.</p><p class="hint" style="margin:0">You can still fetch the latest results from your scheduled checks for free.</p>`,()=>{rtSync(false)},'Fetch latest results (free)');return}
    openDlg('Resync rankings',`<p style="margin:0">Runs a fresh Google ranking check for <b>${num(kw)}</b> keyword${kw===1?'':'s'} now, then brings the results in. Results take a few minutes.</p><div class="usebox">${useLine('rt',cost)}</div>`,async()=>{
      syncBusy=true;renderSyncBar();
      try{for(const t of T){await oc('run_rank_tracker',{trackerId:t.id,maxCostCredits:Math.max(1,t.est||1)});t.running=Date.now()}rtSpend(cost);save(p.id);toast('Ranking check started. Results in a few minutes.');setTimeout(()=>rtSync(true),180000)}
      catch(e){toast(errText(e))}finally{syncBusy=false;render()}
    },'Resync now');
    return;
  }
  if(kind==='cmp'){
    if(!p.comp)return cmpRun();if(capBlock('cmp'))return;const n=p.comp.kws?.length||25;
    openDlg('Resync competitors',`<p style="margin:0">Checks Google again for your top <b>${num(n)}</b> keyword${n===1?'':'s'} to see who ranks against you now.</p><div class="usebox">${useLine('cmp',1)}</div>`,()=>{runCmp(n)},'Resync now');return;
  }
  if(kind==='serp'){
    const d=I.d;if(!d)return toast('Analyse a search first');const view=+ui.sd||d.depth||10,dep=SFETCH[view]||10;
    const free=d.depth>=dep&&Date.now()-(d.at||0)<12*36e5;
    if(!free&&capBlock('serp'))return;
    openDlg('Resync Google results',`<p style="margin:0">Reads Google’s top ${view} for <b>“${esc(d.kw)}”</b> again.</p><div class="usebox">${free?'This search was read in the last 12 hours, so reading it again is free. '+FREE_LINE:useLine('serp',1)}</div>`,()=>{runSerp(d.kw,view)},'Resync now');return;
  }
  if(kind==='res'){const d=I.d;if(!d)return toast('Research a topic first');return resRun([d.seed])}
  if(kind==='cb'){const d=I.d;if(!d)return toast('Grade a page first');return cbStart(d.kw,d.url)}
}
Object.assign(GROW,{resync});
setInterval(()=>{if(document.visibilityState==='visible')renderSyncBar()},60000);
