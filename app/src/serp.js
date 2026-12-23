/* ---------- SERP analyser ---------- */
const SDEP=[10,25,50,100],SFETCH={10:10,25:30,50:50,100:100},SCOST={10:'about 3',30:'about 6',50:'about 8',100:'about 14'};
const serpId=(p,kw)=>'q_'+p.id.slice(2)+'_'+(slug(kw).slice(0,48)||'kw');
const serpDocs=()=>Object.values(docs).filter(d=>d?.id?.startsWith('q_')&&d.pid===ui.pid).sort((a,b)=>(b.at||0)-(a.at||0));
const myHost=()=>noWww(String(P()?.oseo?.domain||P()?.domain||'').replace(/^https?:\/\//,'').replace(/\/.*$/,'').toLowerCase());
const normT=s=>String(s||'').toLowerCase().replace(/(\.{3}|…)\s*$/,'').replace(/[^a-z0-9]+/g,' ').trim();
function serpPage(it){
  const pg=A()?.pages||[];if(!pg.length)return null;
  const de=normT(it.de),ti=normT(it.ti);
  let best=null,sc=0;
  pg.forEach(x=>{let s=0;const md=normT(x.md),t=normT(x.t);
    if(md&&de&&(de.includes(md.slice(0,60))||md.includes(de.slice(0,60))))s+=3;
    if(t&&ti.length>=12&&(t.startsWith(ti)||t.includes(ti)))s+=2;else if(t&&ti.length>=12&&ti.includes(t.slice(0,30)))s+=1;
    if(s>sc){sc=s;best=x}});
  return sc>=2?best.u:null;
}
function serpRows(q,n){
  const host=myHost(),pin=new Set(cmpPinned().map(noWww));
  return(q.items||[]).filter(i=>i.ty==='organic'&&i.pos!=null&&i.pos<=n).map(i=>{
    const dm=noWww(String(i.dom||'').toLowerCase()),pg=serpPage(i);
    const own=dm?(dm===host||dm.endsWith('.'+host)):!!pg;
    return{...i,dm,own,pg:own?pg:null,fol:!own&&pin.has(dm)};
  });
}
function serpRun(kw,view){
  const p=P();kw=String(kw||'').trim();if(!kw){toast('Enter a keyword');return}
  if(viewOnly())return;
  if(!mcp||!p.oseo){openDlg('Connect OpenSEO first','<p style="margin:0">The SERP analyser reads Google’s results through OpenSEO. Connect this website to an OpenSEO project in Search &amp; links, then come back.</p>',null);return}
  const dep=SFETCH[view]||10;
  const prev=docs[serpId(p,kw)];const free=prev&&prev.depth>=dep&&Date.now()-(prev.at||0)<12*36e5;
  if(!free&&capBlock('serp'))return;
  openDlg('Analyse Google results',`<p style="margin:0">Reads Google’s top ${view} results for <b>“${esc(kw)}”</b> and shows where your pages appear.</p>
  <div class="usebox">${free?'You read this search in the last 12 hours, so this is free. '+FREE_LINE:useLine('serp',1)}</div>${view===25?'<p class="hint" style="margin:0">Google is read in pages of 10, so this reads the top 30.</p>':''}`,()=>{runSerp(kw,view)},'Analyse');
}
async function runSerp(kw,view){
  const p=P(),dep=SFETCH[view]||10;ui.skp=ui.pid;ui.sk=kw;ui.sd=view;ui.sBusy=true;renderSerp();
  try{
    const pl=(await mcp.callTool('OpenSEO','get_serp_results',{projectId:p.oseo.id,queries:[kw],depth:dep},{cache:false})).payload;
    const r=pl?.results?.[0];
    if(!r||r.ok===false||!Array.isArray(r.items))throw{message:r?.error?.message||r?.error||pl?.error?.message||pl?.message||'OpenSEO returned no results for that keyword.'};
    const id=serpId(p,kw);const pv=docs[id];if(!(pv&&pv.depth>=dep&&Date.now()-(pv.at||0)<12*36e5))capUse('serp');
    docs[id]={id,pid:p.id,kw,depth:dep,d:today(),at:Date.now(),items:r.items.slice(0,140).map(i=>({ty:i.type,pos:i.position??null,dom:i.domain||null,ti:String(i.title||'').slice(0,160),de:String(i.description||'').slice(0,240),u:i.url||null}))};
    const old=serpDocs().slice(25);old.forEach(d=>{delete docs[d.id];save(d.id)});
    save(id);toast(`Read Google’s top ${dep} for “${kw}”`);
  }catch(e){toast(errText(e))}
  ui.sBusy=false;render();
}
function renderSerp(){
  const p=P(),S=stats(),view=SDEP.includes(+ui.sd)?+ui.sd:10;
  if(ui.skp!==p.id){ui.sk=undefined;ui.skp=p.id}
  const saved=serpDocs(),kw=ui.sk??saved[0]?.kw??'';
  const q=kw?docs[serpId(p,kw)]:null;
  const tk=S.ks.find(k=>k.kw.toLowerCase()===kw.toLowerCase()),tpos=tk?S.inf.get(tk).cur:undefined;
  const ctl=`<form class="sctl" id="serpF"><label class="grow"><span>Keyword</span><input name="kw" list="serpKws" value="${esc(kw)}" placeholder="Pick a tracked keyword or type any search" required maxlength="120"></label>
   <datalist id="serpKws">${[...S.ks].sort((a,b)=>(b.vol||0)-(a.vol||0)).slice(0,300).map(k=>`<option value="${esc(k.kw)}">`).join('')}</datalist>
   <label><span>Show</span><select id="serpD">${SDEP.map(n=>`<option value="${n}"${n===view?' selected':''}>Top ${n}</option>`).join('')}</select></label>
   ${RO?'':`<button class="pri" ${ui.sBusy?'disabled':''}>${ui.sBusy?'Reading Google…':'Analyse'}</button>`}</form>
   ${saved.length?`<div class="chips" style="margin:10px 0 0" aria-label="Saved analyses">${saved.slice(0,12).map(d=>`<button class="chip" data-act="serpOpen" data-kw="${esc(d.kw)}" aria-pressed="${d.kw===kw}">${esc(d.kw)}</button>`).join('')}</div>`:''}`;
  const head=`<div class="chh"><div><h2>SERP analyser</h2><p class="hint" style="margin:4px 0 0">See every place your website shows up in Google’s results for a search, and who else is there.</p>${capHint('serp')}</div></div>`;
  if(!q){$('#v-serp').innerHTML=`<section>${head}<div class="card">${ctl}</div><div class="card"><p style="margin:0"><b>${kw?`No analysis for “${esc(kw)}” yet.`:'Pick a keyword to analyse.'}</b></p><p class="hint" style="margin:6px 0 0">Starts with Google’s top 10, then choose 25, 50 or 100 to look deeper. Each search you analyse uses one of your monthly SERP checks.</p></div></section>`;return}
  const n=Math.min(view,q.depth),rows=serpRows(q,n),mine=rows.filter(r=>r.own);
  const pages=new Set(mine.map(r=>r.pg||'t:'+normT(r.ti))).size,best=mine.length?Math.min(...mine.map(r=>r.pos)):null;
  const doms=new Map();rows.forEach(r=>{const k=r.dm||'(site not shown)';doms.set(k,(doms.get(k)||0)+1)});
  const topD=[...doms].filter(([d])=>d!==myHost()).sort((a,b)=>b[1]-a[1]).slice(0,8);
  const lp=(q.items||[]).filter(i=>i.ty==='local_pack'),paa=(q.items||[]).filter(i=>i.ty==='people_also_ask'&&i.ti);
  const nm=normT(p.name);
  const kp=(l,v,s)=>`<div class="kpi"><span>${l}</span><b>${v}</b>${s?`<small>${s}</small>`:''}</div>`;
  const cell=pos=>{const r=rows.find(x=>x.pos===pos);const c=!r?'gap':r.own?'own':r.fol?'fol':'oth';return`<span class="sc ${c}" title="#${pos}${r?': '+esc(r.dm||r.ti):''}">${pos}</span>`};
  $('#v-serp').innerHTML=`<section>${head}<div class="card">${ctl}</div>
  ${view>q.depth?`<div class="card dgs due"><span class="grow">Showing the top ${q.depth}. Read Google’s top ${view} for “${esc(q.kw)}” to see further down.</span>${RO?'':`<button class="sm pri" data-act="serpDeeper">Read the top ${view}</button>`}</div>`:''}
  <div class="kpis k4">${kp(`Times you appear in the top ${n}`,mine.length,mine.length?`${pages} different page${pages===1?'':'s'}`:'not in these results')}${kp('Best position',best?'#'+best:'—',best?(best<=3?'top 3':best<=10?'page 1':'page '+Math.ceil(best/10)):'')}${kp('Tracker position',tk?(tpos!=null?'#'+f1(tpos):'not ranking'):'—',tk?'latest check':'keyword not tracked')}${kp('Checked',fmtDay(q.d),`top ${q.depth} read`)}</div>
  <div class="card"><div class="chh"><h3>Where you show up</h3><span class="lg"><i class="sc own"></i>You <i class="sc fol"></i>Followed competitor <i class="sc oth"></i>Others</span></div>
   ${[...Array(Math.ceil(n/10))].map((_,pgI)=>`<div class="srow"><span class="spg">Page ${pgI+1}</span><div class="strip">${[...Array(Math.min(10,n-pgI*10))].map((_,j)=>cell(pgI*10+j+1)).join('')}</div></div>`).join('')}
  </div>
  <div class="card"><h3 style="margin-bottom:8px">Your pages in these results</h3>${mine.length?`<div class="scroll"><table class="stack"><thead><tr><th class="r">Position</th><th>Page</th><th>What Google shows</th></tr></thead><tbody>${mine.map(r=>`<tr style="cursor:default"><td class="r"><b>#${r.pos}</b></td><td>${r.pg?`<a href="https://${esc(myHost())}${esc(r.pg)}" target="_blank" rel="noopener">${esc(r.pg)}</a>`:'<span class="hint">Page not matched</span>'}</td><td><b>${esc(r.ti)}</b><div class="sub">${esc(r.de)}</div></td></tr>`).join('')}</tbody></table></div>${mine.some(r=>!r.pg)?'<p class="note">Pages are matched by title and description to your latest site audit. Run a fuller audit to match more.</p>':''}`:`<p class="hint" style="margin:0">Your website isn’t in Google’s top ${n} for this search.${q.depth<100?' Try a deeper view.':''}</p>`}</div>
  <div class="g2">
   <div class="card"><h3 style="margin-bottom:8px">Who else shows up</h3>${topD.length?`<ul class="mv">${topD.map(([d,c])=>`<li><span>${esc(d)}${cmpPinned().map(noWww).includes(d)?' <span class="newt fol">Following</span>':''}</span><b>${c}×</b></li>`).join('')}</ul>`:'<p class="hint">No other websites.</p>'}</div>
   <div class="card"><h3 style="margin-bottom:8px">Search features</h3>
    ${lp.length?`<p style="margin:0 0 4px"><b>Map results (${lp.length})</b></p><ul class="mv">${lp.map(i=>`<li><span>${esc(i.ti)}</span>${nm&&normT(i.ti).includes(nm)?'<b class="newt">You</b>':''}</li>`).join('')}</ul>`:'<p class="hint" style="margin:0 0 6px">No map results.</p>'}
    ${paa.length?`<p style="margin:12px 0 4px"><b>People also ask</b></p><ul class="paa">${paa.map(i=>`<li>${esc(i.ti)}</li>`).join('')}</ul><p class="note">Answering these on your page can win extra space in the results.</p>`:''}
   </div></div>
  <div class="card" style="padding:0"><div class="chh" style="padding:14px 14px 0"><h3>All results</h3><div class="row"><span class="hint">Top ${n}</span><button class="sm" data-act="csvSerp">Download CSV</button>${has('content')&&mine.length&&!RO?`<button class="sm" data-act="cbFor" data-kw="${esc(q.kw)}" data-u="${esc(mine[0].pg||'/')}">Grade my page for this</button>`:''}</div></div><div class="scroll"><table class="stack sres"><thead><tr><th class="r">#</th><th>Website</th><th>Title</th></tr></thead><tbody>
   ${rows.map(r=>`<tr class="${r.own?'me':''}" style="cursor:default"><td class="r"><b>${r.pos}</b></td><td class="nw">${esc(r.dm||'Site not shown')}${r.own?' <span class="newt">You</span>':r.fol?' <span class="newt fol">Following</span>':''}</td><td>${esc(r.ti)}<div class="sub">${esc(r.de)}</div></td></tr>`).join('')}
  </tbody></table></div></div></section>`;
}
GROW.serpOpen=t=>{ui.skp=ui.pid;ui.sk=t.dataset.kw;renderSerp()};
GROW.serpDeeper=()=>{const q=docs[serpId(P(),ui.sk??serpDocs()[0]?.kw)];if(q)serpRun(q.kw,+ui.sd)};
GROW.serpKw=t=>{if(dlg.open)dlg.close();ui.skp=ui.pid;ui.sk=t.dataset.kw;if(location.hash==='#serp')render();else location.hash='serp'};
document.addEventListener('submit',e=>{if(e.target.id!=='serpF')return;e.preventDefault();const kw=e.target.kw.value.trim();const v=+$('#serpD').value;ui.skp=ui.pid;ui.sk=kw;ui.sd=v;const q=docs[serpId(P(),kw)];if(q&&q.depth>=SFETCH[v])return renderSerp();serpRun(kw,v)});
document.addEventListener('change',e=>{if(e.target.id!=='serpD')return;ui.sd=+e.target.value;const f=$('#serpF');ui.sk=f?.kw.value.trim()||ui.sk;renderSerp()});
