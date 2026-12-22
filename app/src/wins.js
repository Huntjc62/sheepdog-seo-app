/* ---------- CSV downloads ---------- */
const csvCell=c=>{const s=c==null?'':String(c);return/[",\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s};
async function csvOut(name,rows){
  const text='\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\n');
  const fn=`${slug(P()?.name||'sheepdog-seo')}-${name}-${today()}.csv`;
  if(dl){try{await dl.save({filename:fn,data:new Blob([text],{type:'text/csv'})});toast(`Saved ${fn}`);return}catch(e){}}
  copy(text.slice(1),'CSV');
}
function kwCsvRows(list=KW()){
  const gs=groupsAll();
  const rows=[['Keyword','Position','Previous','Change','Best','Last checked','Search volume','Difficulty','Intent','CPC','Target page','Pages Google shows','Search Console clicks','Search Console impressions','Groups','Tags']];
  list.forEach(k=>{const i=kinfo(k);rows.push([k.kw,i.cur??'',i.pv??'',typeof i.chg==='number'?i.chg:i.chg||'',i.best??'',i.last||'',k.vol??'',k.kd??'',k.it||'',k.cpc??'',k.url||'',(k.pg||[]).map(x=>x.u).join(' | '),k.gsc?.clicks??'',k.gsc?.impr??'',gs.filter(g=>g.has(k)).map(g=>g.n).join(' | '),k.tags||''])});
  return rows;
}

/* ---------- timeline notes (annotations) ---------- */
function notesFor(){
  const p=P();if(!p)return[];const out=(p.notes||[]).map(n=>({...n,own:1}));
  const a=has('tech')?A():null;if(a?.pd||a?.at)out.push({id:'auto-au',d:a.pd||ymd(new Date(a.at)),t:'Site audit',auto:1});
  if(p.comp?.d&&has('comps'))out.push({id:'auto-cp',d:p.comp.d,t:'Competitor check',auto:1});
  (p.rt?.trackers||[]).forEach(t=>{if(t.at)out.push({id:'auto-rt'+t.id,d:ymd(new Date(t.at)),t:'Rank tracker started',auto:1})});
  return out.sort((x,y)=>x.d<y.d?-1:1);
}
function noteDlg(id){
  if(viewOnly())return;const p=P(),n=(p.notes||[]).find(x=>x.id===id)||{d:today(),t:''};
  openDlg(id?'Edit note':'Add a note to the timeline',`<p class="hint" style="margin:0">Mark things that might move your rankings, like a new homepage, a Google update or a price change. Notes show as gold markers on every ranking chart.</p>
  <div class="grid2"><label><span>Date</span><input name="d" type="date" required value="${esc(n.d)}"></label><label><span>What happened</span><input name="t" required maxlength="80" value="${esc(n.t)}" placeholder="New homepage went live"></label></div>
  ${id?`<button type="button" class="sm del" data-act="noteDel" data-id="${esc(id)}">Delete note</button>`:''}`,fd=>{
    const d=fd.get('d'),t=String(fd.get('t')).trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!t)return false;
    p.notes=(p.notes||[]).filter(x=>x.id!==id);p.notes.push({id:id||'n'+rid(),d,t});p.notes.sort((a,b)=>a.d<b.d?-1:1);save(p.id);render();toast('Note saved')},'Save note');
}
function noteDel(t){const p=P();if(viewOnly())return;p.notes=(p.notes||[]).filter(x=>x.id!==t.dataset.id);save(p.id);if(dlg.open)dlg.close();render();toast('Note deleted')}
function notesBar(){
  const ns=notesFor().slice(-8).reverse();
  return`<div class="nbar"><span class="hint"><i class="ndot"></i>Timeline notes</span>${ns.map(n=>n.auto?`<span class="nchip auto">${fmtDay(n.d)} · ${esc(n.t)}</span>`:`<button class="nchip" data-act="noteEdit" data-id="${esc(n.id)}">${fmtDay(n.d)} · ${esc(n.t)}</button>`).join('')}${RO?'':'<button class="sm ghost" data-act="noteAdd">Add note</button>'}</div>`;
}

/* ---------- pages + cannibalisation ---------- */
const NOPG='(no page recorded)';
function pageRowsAll(S=stats()){
  const m=new Map();
  S.ks.forEach(k=>{const u=k.url||NOPG;const e=m.get(u)||m.set(u,{u,ks:[],t10:0,t3:0,best:null,cl:0,vol:0,top:null,clicks:0}).get(u);const c=S.inf.get(k).cur;e.ks.push(k);e.vol+=k.vol||0;e.clicks+=k.gsc?.clicks||0;
    if(c!=null){if(c<=10)e.t10++;if(c<=3)e.t3++;e.best=e.best==null?c:Math.min(e.best,c);e.cl+=kcl(k,c);if(!e.top||(k.vol||0)>(e.top.vol||0))e.top=k}});
  return[...m.values()].map(e=>({...e,cl:Math.round(e.cl),pg:e.u===NOPG?null:pageOf(e.u),iss:e.u===NOPG?[]:issOf(e.u).filter(i=>i.s!=='info').length})).sort((a,b)=>(a.u===NOPG)-(b.u===NOPG)||b.cl-a.cl||b.ks.length-a.ks.length);
}
const STOP=new Set('a an the and or for of in on at to near me my with by from best top uk is are what how who'.split(' '));
const normKw=s=>String(s).toLowerCase().replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(w=>w&&!STOP.has(w)).map(w=>w.length>3&&w.endsWith('ies')?w.slice(0,-3)+'y':w.length>3&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w).sort().join(' ');
function cannibal(S=stats()){
  const out=[];
  S.ks.forEach(k=>{const pg=(k.pg||[]).filter(x=>x.i>=5);if(pg.length<2)return;const tot=pg.reduce((s,x)=>s+x.i,0);const sp=pg.filter(x=>x.i/tot>=.15);if(sp.length<2)return;
    out.push({ty:'gsc',kw:k.kw,k,pages:sp.map(x=>({u:x.u,pos:x.p,note:`${num(x.i)} impressions, ${num(x.c)} clicks`})),why:'Google shows more than one of your pages for this search, so they split the clicks and neither ranks as well as one strong page would.'})});
  serpDocs().forEach(q=>{const r=serpRows(q,20).filter(x=>x.own);if(r.length<2)return;if(out.some(o=>o.kw.toLowerCase()===q.kw.toLowerCase()))return;
    out.push({ty:'serp',kw:q.kw,k:S.ks.find(k=>k.kw.toLowerCase()===q.kw.toLowerCase()),pages:r.map(x=>({u:x.pg||x.ti,pos:x.pos,note:'from the SERP analyser'})),why:`Two or more of your pages appear in Google’s top 20 (checked ${fmtDay(q.d)}). That can be fine for a brand search, but for anything else it usually means competing pages.`})});
  const grp=new Map();S.ks.forEach(k=>{if(!k.url)return;const c=S.inf.get(k).cur;if(c==null||c>30)return;const n=normKw(k.kw);if(!n)return;(grp.get(n)||grp.set(n,[]).get(n)).push(k)});
  grp.forEach(ks=>{const us=new Set(ks.map(k=>k.url));if(us.size<2)return;if(ks.some(k=>out.some(o=>o.k===k)))return;
    out.push({ty:'sim',kw:ks.map(k=>k.kw).join(' / '),k:ks[0],pages:ks.map(k=>({u:k.url,pos:S.inf.get(k).cur,note:`for “${k.kw}”`})),why:'These searches mean the same thing but land on different pages. Pick one page to own the topic.'})});
  return out;
}
function renderPages(){
  const S=stats(),rows=pageRowsAll(S),cb=cannibal(S),pf=ui.pf||'';
  const L=rows.filter(r=>!pf||r.u.toLowerCase().includes(pf.toLowerCase()));
  $('#v-pages').innerHTML=`<section><div class="chh"><div><h2>Pages</h2><p class="hint" style="margin:4px 0 0">Every page that ranks for your keywords, with its rankings, visits and technical issues.</p></div><div class="row"><button class="sm" data-act="csvPages">Download CSV</button></div></div>
  ${cb.length?`<div class="card cannib"><div class="chh"><h3>Possible keyword cannibalisation <span class="nbc">${cb.length}</span></h3></div>
   <p class="hint" style="margin:0 0 8px">Where your own pages compete for the same search. Fix: pick one page to target the search, then merge or redirect the weaker page, or rewrite it to target a different search, and link from it to the main page.</p>
   ${cb.slice(0,12).map(c=>`<div class="cbi"><div><b>${esc(c.kw)}</b> <span class="newt fol">${{gsc:'Search Console',serp:'SERP analyser',sim:'Similar searches'}[c.ty]}</span><div class="sub">${esc(c.why)}</div></div><ul class="mv">${c.pages.map(x=>`<li><span>${esc(x.u)}</span><b>${x.pos!=null?'#'+f1(x.pos):'—'} <small class="sub">${esc(x.note)}</small></b></li>`).join('')}</ul></div>`).join('')}
   ${cb.length>12?`<p class="hint">And ${cb.length-12} more in the CSV.</p>`:''}</div>`:`<div class="card"><p style="margin:0"><b>No keyword cannibalisation found.</b></p><p class="hint" style="margin:6px 0 0">Checked Search Console page data, your SERP analyses and similar searches that land on different pages.${KW().some(k=>k.pg)?'':' Search Console page data appears after the next sync.'}</p></div>`}
  <div class="filters" style="margin:14px 0 10px"><input id="pgQ" type="search" placeholder="Filter pages" value="${esc(pf)}" aria-label="Filter pages"></div>
  <div class="card" style="padding:0"><div class="scroll"><table class="stack"><thead><tr><th>Page</th><th class="r">Keywords</th><th class="r">Top 10</th><th class="r">Best</th><th class="r">Est. visits / mo</th><th>Top keyword</th><th class="r">Words</th><th class="r">Issues</th></tr></thead><tbody>
  ${L.map(r=>`<tr data-act="pgOpen" data-u="${esc(r.u)}" tabindex="0"><td><b>${esc(r.u)}</b>${r.pg?.t?`<div class="sub">${esc(r.pg.t)}</div>`:''}</td><td class="r">${r.ks.length}</td><td class="r">${r.t10}</td><td class="r">${r.best!=null?'#'+f1(r.best):'—'}</td><td class="r">${num(r.cl)}</td><td>${esc(r.top?.kw||'—')}</td><td class="r">${r.pg?num(r.pg.w):'—'}</td><td class="r">${has('tech')&&r.pg?(r.iss?`<b class="lose">${r.iss}</b>`:'0'):'—'}</td></tr>`).join('')||'<tr><td colspan="8" class="hint">No pages match.</td></tr>'}
  </tbody></table></div></div><p class="note">Pages come from each keyword’s target page and Search Console. Words and issues come from your latest site audit.</p></section>`;
}
function pgOpen(t){
  const u=t.dataset.u,r=pageRowsAll().find(x=>x.u===u);if(!r)return;const S=stats();
  openDlg(u,`${r.pg?`<p class="hint" style="margin:0">${esc(r.pg.t||'')}${r.pg.md?`<br>${esc(r.pg.md)}`:''}</p>`:''}
  <div class="scroll"><table class="stack"><thead><tr><th>Keyword</th><th class="r">Position</th><th class="r">Searches</th><th class="r">Est. visits</th></tr></thead><tbody>${[...r.ks].sort((a,b)=>(S.inf.get(a).cur??999)-(S.inf.get(b).cur??999)).map(k=>{const c=S.inf.get(k).cur;return`<tr data-k="${esc(k.id)}" tabindex="0"><td>${esc(k.kw)}</td><td class="r">${c!=null?'#'+f1(c):'—'}</td><td class="r">${num(k.vol)}</td><td class="r">${num(Math.round(kcl(k,c)))}</td></tr>`}).join('')}</tbody></table></div>
  ${has('content')&&u!==NOPG&&r.top?`<div class="row"><button type="button" class="sm pri" data-act="cbFor" data-kw="${esc(r.top.kw)}" data-u="${esc(u)}">Grade this page for “${esc(r.top.kw)}”</button></div>`:''}`,null);
}

/* ---------- keyword groups + share of voice ---------- */
const sovOf=(ks,posFn)=>{let me=0,max=0;ks.forEach(k=>{const w=k.vol||1;max+=w*ctr(1);me+=w*ctr(posFn(k))});return max?me/max:0};
function groupsAll(){
  const p=P();if(!p)return[];const out=[];
  const brand=normKw(p.name).split(' ').filter(w=>w.length>2&&!['ltd','limited','services','group'].includes(w));
  if(brand.length)out.push({id:'auto-brand',n:'Brand',auto:1,words:[brand[0]]});
  if(has('services'))SV.forEach(([k,n,,re])=>out.push({id:'auto-sv-'+k,n,auto:1,re}));
  if(has('locations'))BR.forEach(([s,n])=>out.push({id:'auto-br-'+s,n:n,auto:1,words:[n.toLowerCase()],loc:1}));
  (p.groups||[]).forEach(g=>out.push({...g}));
  return out.map(g=>({...g,has:k=>{const l=k.kw.toLowerCase();if(g.kws?.includes(k.id))return true;if(g.re)return g.re.test(l);if(g.words?.length&&g.words.some(w=>w&&l.includes(w)))return true;if(!g.auto&&(k.tags||'').toLowerCase().split(',').map(x=>x.trim()).includes(g.n.toLowerCase()))return true;return false}}));
}
function groupStats(g,S=stats()){
  const ks=S.ks.filter(k=>g.has(k));const cur=k=>S.inf.get(k).cur;
  const at=n=>{const d=addDays(today(),-n);return k=>posAt(k,d)?.p};
  const rk=ks.filter(k=>cur(k)!=null);
  const comps=(P().comp&&has('comps'))?cmpPinned().map(d=>P().comp.list.find(c=>c.d===d)).filter(Boolean).map(c=>{const chk=ks.filter(k=>P().comp.kws.includes(k.kw.toLowerCase()));return{d:c.d,n:chk.length,sov:chk.length?sovOf(chk,k=>c.pos[k.kw.toLowerCase()]??null):null,me:chk.length?sovOf(chk,cur):null}}):[];
  return{ks,n:ks.length,t10:rk.filter(k=>cur(k)<=10).length,avg:rk.length?rk.reduce((s,k)=>s+cur(k),0)/rk.length:null,vol:ks.reduce((s,k)=>s+(k.vol||0),0),sov:sovOf(ks,cur),trend:[84,56,28,14,7,0].map(n=>{if(!n)return sovOf(ks,cur);const d=addDays(today(),-n);const kk=ks.filter(k=>posAt(k,d));return kk.length?sovOf(kk,at(n)):0}),comps};
}
const pctS=v=>v==null?'—':(v*100<10?(Math.round(v*1000)/10):Math.round(v*100))+'%';
function trendBars(t){const mx=Math.max(...t,.0001);return`<span class="tb" aria-label="Share of voice over 12 weeks">${t.map((v,i)=>`<i style="height:${Math.max(6,Math.round(v/mx*100))}%" title="${['12 weeks ago','8 weeks ago','4 weeks ago','2 weeks ago','1 week ago','Now'][i]}: ${pctS(v)}"></i>`).join('')}</span>`}
function renderGroups(){
  const S=stats(),gs=groupsAll().map(g=>({g,s:groupStats(g,S)})).filter(x=>x.s.n||!x.g.auto);
  const all=groupStats({has:()=>true},S);
  $('#v-groups').innerHTML=`<section><div class="chh"><div><h2>Keyword groups</h2><p class="hint" style="margin:4px 0 0">Share of voice is the share of all possible clicks for a group’s searches that you win, based on each keyword’s position and search volume.</p></div>
   <div class="row"><button class="sm" data-act="csvGroups">Download CSV</button>${RO?'':'<button class="sm pri" data-act="grpAdd">New group</button>'}</div></div>
  <div class="kpis k4"><div class="kpi"><span>Share of voice, all keywords</span><b>${pctS(all.sov)}</b><small>${pctS(all.trend[3])} two weeks ago</small></div><div class="kpi"><span>Groups</span><b>${gs.length}</b><small>${gs.filter(x=>x.g.auto).length} set up automatically</small></div><div class="kpi"><span>Keywords in a group</span><b>${num(new Set(gs.flatMap(x=>x.s.ks)).size)}</b><small>of ${num(S.ks.length)}</small></div><div class="kpi"><span>Strongest group</span><b style="font-size:20px">${esc([...gs].sort((a,b)=>b.s.sov-a.s.sov)[0]?.g.n||'—')}</b></div></div>
  <div class="card" style="padding:0"><div class="scroll"><table class="stack"><thead><tr><th>Group</th><th class="r">Keywords</th><th class="r">Top 10</th><th class="r">Avg position</th><th class="r">Searches / mo</th><th class="r">Share of voice</th><th>12 weeks</th>${has('comps')?'<th>Against competitors</th>':''}</tr></thead><tbody>
  ${gs.sort((a,b)=>b.s.sov-a.s.sov).map(({g,s})=>`<tr data-act="grpOpen" data-id="${esc(g.id)}" tabindex="0"><td><b>${esc(g.n)}</b>${g.auto?' <span class="newt fol">Auto</span>':''}</td><td class="r">${s.n}</td><td class="r">${s.t10}</td><td class="r">${s.avg!=null?f1(Math.round(s.avg*10)/10):'—'}</td><td class="r">${num(s.vol)}</td><td class="r"><b>${pctS(s.sov)}</b></td><td>${trendBars(s.trend)}</td>${has('comps')?`<td class="sub">${s.comps.filter(c=>c.n).map(c=>`${esc(noWww(c.d))} ${pctS(c.sov)}`).join(' · ')||'—'}</td>`:''}</tr>`).join('')||'<tr><td colspan="8" class="hint">No groups yet.</td></tr>'}
  </tbody></table></div></div>
  <p class="note">Brand${has('services')?', service':''}${has('locations')?' and location':''} groups are made automatically from your account settings. New groups can match words in a keyword (“dentist, dental”), a tag, or keywords you pick.</p></section>`;
}
function grpOpen(t){
  const g=groupsAll().find(x=>x.id===t.dataset.id);if(!g)return;const S=stats(),s=groupStats(g,S);
  openDlg(g.n,`<div class="kpis k4" style="margin:0">${[['Share of voice',pctS(s.sov)],['Keywords',s.n],['Top 10',s.t10],['Searches / mo',num(s.vol)]].map(([l,v])=>`<div class="kpi"><span>${l}</span><b>${v}</b></div>`).join('')}</div>
  ${s.comps.filter(c=>c.n).length?`<p class="hint" style="margin:0">On the ${s.comps[0].n} keyword${s.comps[0].n===1?'':'s'} in the last competitor check: you ${pctS(s.comps[0].me)}, ${s.comps.filter(c=>c.n).map(c=>`${esc(noWww(c.d))} ${pctS(c.sov)}`).join(', ')}.</p>`:''}
  <div class="scroll" style="max-height:340px"><table class="stack"><thead><tr><th>Keyword</th><th class="r">Position</th><th class="r">Searches</th></tr></thead><tbody>${s.ks.sort((a,b)=>(b.vol||0)-(a.vol||0)).map(k=>{const c=S.inf.get(k).cur;return`<tr data-k="${esc(k.id)}" tabindex="0"><td>${esc(k.kw)}</td><td class="r">${c!=null?'#'+f1(c):'—'}</td><td class="r">${num(k.vol)}</td></tr>`}).join('')||'<tr><td colspan="3" class="hint">No keywords match yet.</td></tr>'}</tbody></table></div>
  ${!g.auto&&!RO?`<div class="row"><button type="button" class="sm" data-act="grpEdit" data-id="${esc(g.id)}">Edit group</button><button type="button" class="sm del" data-act="grpDel" data-id="${esc(g.id)}">Delete group</button></div>`:''}`,null);
}
function grpDlg(id){
  if(viewOnly())return;const p=P(),g=(p.groups||[]).find(x=>x.id===id)||{n:'',words:[],kws:[]};
  const ks=[...KW()].sort((a,b)=>a.kw.localeCompare(b.kw));
  openDlg(id?'Edit group':'New keyword group',`<label><span>Group name</span><input name="n" required maxlength="40" value="${esc(g.n)}" placeholder="Emergency dentist"></label>
  <label><span>Include keywords containing any of these words (comma separated)</span><input name="w" maxlength="200" value="${esc((g.words||[]).join(', '))}" placeholder="emergency, urgent, same day"></label>
  <details${g.kws?.length?' open':''}><summary style="cursor:pointer;font-weight:600;min-height:32px">Or pick keywords (${ks.length})</summary><div class="kpick">${ks.map(k=>`<label class="chk"><input type="checkbox" name="k" value="${esc(k.id)}"${g.kws?.includes(k.id)?' checked':''}> ${esc(k.kw)}</label>`).join('')}</div></details>
  <p class="hint" style="margin:0">Keywords tagged with the group name are included too.</p>`,fd=>{
    const n=String(fd.get('n')).trim();if(!n)return false;const words=String(fd.get('w')).split(',').map(x=>x.trim().toLowerCase()).filter(Boolean).slice(0,20);const kws=fd.getAll('k');
    if(!words.length&&!kws.length){toast('Add some words or pick keywords');return false}
    p.groups=(p.groups||[]).filter(x=>x.id!==id);p.groups.push({id:id||'g'+rid(),n,words,kws});save(p.id);render();toast('Group saved')},'Save group');
}
function grpDel(t){const p=P();if(viewOnly())return;p.groups=(p.groups||[]).filter(x=>x.id!==t.dataset.id);save(p.id);if(dlg.open)dlg.close();render();toast('Group deleted')}

Object.assign(GROW,{
  noteAdd:()=>noteDlg(),noteEdit:t=>noteDlg(t.dataset.id),noteDel,
  pgOpen,csvPages:()=>{const rows=[['Page','Title','Keywords','Top 10','Top 3','Best position','Est. visits / mo','Search volume','Search Console clicks','Top keyword','Words','Issues']];pageRowsAll().forEach(r=>rows.push([r.u,r.pg?.t||'',r.ks.length,r.t10,r.t3,r.best??'',r.cl,r.vol,r.clicks,r.top?.kw||'',r.pg?.w??'',r.iss]));
    const cb=cannibal();if(cb.length){rows.push([],['Possible cannibalisation','Source','Page','Position','Detail']);cb.forEach(c=>c.pages.forEach(x=>rows.push([c.kw,c.ty,x.u,x.pos??'',x.note])))}csvOut('pages',rows)},
  grpOpen,grpAdd:()=>grpDlg(),grpEdit:t=>{if(dlg.open)dlg.close();grpDlg(t.dataset.id)},grpDel,
  csvGroups:()=>{const S=stats(),rows=[['Group','Keywords','Top 10','Avg position','Searches / mo','Share of voice %','12 weeks ago %','4 weeks ago %','1 week ago %']];groupsAll().forEach(g=>{const s=groupStats(g,S);if(!s.n)return;rows.push([g.n,s.n,s.t10,s.avg!=null?Math.round(s.avg*10)/10:'',s.vol,Math.round(s.sov*1000)/10,Math.round(s.trend[0]*1000)/10,Math.round(s.trend[2]*1000)/10,Math.round(s.trend[4]*1000)/10])});csvOut('keyword-groups',rows)},
  csvKw:()=>csvOut('keywords',kwCsvRows()),
  csvAlerts:()=>{const rows=[['Date','Alert','Detail','Keyword']];alerts().forEach(a=>rows.push([a.d,a.t,a.w,a.k?.kw||'']));csvOut('alerts',rows)},
  csvH2h:()=>{const p=P(),cp=p.comp;if(!cp)return;const S=stats(),F=cmpPinned(),by=new Map(S.ks.map(k=>[k.kw.toLowerCase(),k]));const rows=[['Keyword','Searches','You',...F.map(noWww)]];cp.kws.forEach(kw=>{const k=by.get(kw);rows.push([kw,k?.vol??'',k?S.inf.get(k).cur??'':'',...F.map(d=>p.comp.list.find(c=>c.d===d)?.pos[kw]??'')])});csvOut('competitors',rows)},
  csvSerp:()=>{const q=docs[serpId(P(),ui.sk??serpDocs()[0]?.kw)];if(!q)return;const rows=[['Position','Type','Website','Title','Description','Yours']];serpRows(q,q.depth).forEach(r=>rows.push([r.pos,'organic',r.dm,r.ti,r.de,r.own?'yes':'']));(q.items||[]).filter(i=>i.ty!=='organic').forEach(i=>rows.push(['',i.ty,i.dom||'',i.ti,i.de,'']));csvOut('serp-'+slug(q.kw),rows)},
});
document.addEventListener('input',e=>{if(e.target.id!=='pgQ')return;ui.pf=e.target.value;clearTimeout(window.__pgT);window.__pgT=setTimeout(()=>{renderPages();const i=$('#pgQ');i.focus();i.setSelectionRange(i.value.length,i.value.length)},250)});
