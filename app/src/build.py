import re,sys
src=open('src/base.html').read()
css=open('src/brand.css').read()
js=open('src/tiers.js').read()+'\n'+open('src/app.js').read()
cmp=open('src/compact.js').read().replace("if(typeof module!=='undefined')module.exports=compactAudit;\n","")
n=[0]
def rep(old,new,cnt=1):
    global src
    c=src.count(old)
    if c!=cnt: sys.exit(f'count {c}!={cnt} for: {old[:90]}')
    src=src.replace(old,new)
# fonts
rep('<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@700;800&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">')
src=re.sub(r'<meta name="claude:search" content="[^"]*">','<meta name="claude:search" content="Sheepdog SEO by Sheepdog Marketing: an SEO tracker for any website with Starter, Growth and Enterprise plans. Each person adds their own websites, connected to OpenSEO, and can try a Heritage Healthcare demo account. Overview, action plan, keyword rankings, multi-location tracking, services, technical SEO audits, Search Console, Google Analytics, backlinks and branded or white-label PDF reports. Green and charcoal design with a border collie logo.">',src)
rep(':root{color-scheme:light dark;--bg:light-dark(#fff,#101418);--ink:light-dark(#101418,#e8ecf0);--sl:light-dark(#5a6573,#9ba7b4);--ln:light-dark(#e2e6ea,#27313b);--pn:light-dark(#f4f6f8,#161d24);--y:#ffd84a;--good:light-dark(#0f7046,#4cc38a);--bad:light-dark(#b3261e,#ff8a80);--fill:light-dark(rgba(16,20,24,.07),rgba(255,216,74,.12));--line:light-dark(#101418,#ffd84a)}',
    ':root{color-scheme:light dark;--bg:light-dark(#fff,#0b0c14);--ink:light-dark(#0c0d14,#eef0f8);--sl:light-dark(#4a4e66,#a9aec8);--ln:light-dark(#dfe3ee,#262a44);--pn:light-dark(#f3f5fa,#12142a);--y:#2a2c7a;--good:light-dark(#11734a,#6fd69c);--bad:light-dark(#b3261e,#ff9d9d);--fill:light-dark(rgba(42,44,122,.1),rgba(201,168,69,.16));--line:light-dark(#2a2c7a,#c9a845)}')
rep('font:16px/1.55 Manrope,system-ui,sans-serif','font:16px/1.55 Inter,system-ui,sans-serif')
rep('</style><script>',css+open('src/sd.css').read()+open('src/polish.css').read()+'</style><script>')
# header
old=src[src.index('<header>'):src.index('</header>')+9]
SIDEBAR='<div class="shell"><aside class="side" id="side" aria-label="Sections">\n  <form id="sideQf" role="search" class="sq"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><input id="sideQ" type="search" placeholder="Find a keyword" aria-label="Find a keyword" autocomplete="off"></form>\n  <nav id="tabs" aria-label="Sections"><button type="button" data-tab="overview"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z"/></svg><span class="l">Overview</span><span class="nb z"></span></button><button type="button" data-tab="alerts"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/></svg><span class="l">Alerts</span><span class="nb z"></span></button><button type="button" data-tab="opps"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4h12l-2.5 4L17 12H5"/></svg><span class="l">Opportunities</span><span class="nb z"></span></button><button type="button" data-tab="improve"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/><path d="M19 15v4M17 17h4"/></svg><span class="l">Improvements</span><span class="nb z"></span></button><div class="grp" id="g1">Rankings</div><button type="button" data-tab="rankings"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16M7 16v-4M12 16V7M17 16v-7"/></svg><span class="l">Keywords</span><span class="nb z"></span></button><button type="button" data-tab="gsc"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/></svg><span class="l">Search Console</span><span class="nb z"></span></button><button type="button" data-tab="ga"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 20V13M12 20V8M18 20V4"/></svg><span class="l">Analytics</span><span class="nb z"></span></button><button type="button" data-tab="rt"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg><span class="l">Rank tracker</span><span class="nb z"></span></button><button type="button" data-tab="groups"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z"/></svg><span class="l">Keyword groups</span><span class="nb z"></span></button><button type="button" data-tab="comps"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M3 19a5 5 0 0 1 10 0M11 19a5 5 0 0 1 10 0"/></svg><span class="l">Competitors</span><span class="nb z"></span></button><button type="button" data-tab="serp"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20M7 8h6M7 11h4"/></svg><span class="l">SERP analyser</span><span class="nb z"></span></button><button type="button" data-tab="branches"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><span class="l">Locations</span><span class="nb z"></span></button><button type="button" data-tab="services"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16"/></svg><span class="l">Services</span><span class="nb z"></span></button><div class="grp" id="gR">Research</div><button type="button" data-tab="research"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19h16M7 15l3-4 3 2 4-6"/><circle cx="17" cy="7" r="1.5"/></svg><span class="l">Keyword research</span><span class="nb z"></span></button><button type="button" data-tab="content"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h3"/></svg><span class="l">Content brief</span><span class="nb z"></span></button><div class="grp" id="g2">Website</div><button type="button" data-tab="pages"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h10v16H4zM14 8h6v12h-6"/></svg><span class="l">Pages</span><span class="nb z"></span></button><button type="button" data-tab="tech"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg><span class="l">Technical SEO</span><span class="nb z"></span></button><button type="button" data-tab="data"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg><span class="l">Search &amp; links</span><span class="nb z"></span></button><div class="grp" id="g3">Reporting</div><button type="button" data-tab="reports"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/></svg><span class="l">Reports</span><span class="nb z"></span></button><button type="button" data-tab="digest"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12H3zM3 7l9 6 9-6"/></svg><span class="l">Weekly digest</span><span class="nb z"></span></button><div class="grp" id="g4">Account</div><button type="button" data-tab="plan"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/></svg><span class="l">Plans</span><span class="nb z"></span></button><button type="button" data-act="acct" id="sAcct"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg><span class="l">Account settings</span></button><button type="button" data-act="newAcct" id="sNew"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg><span class="l">Add a website</span></button></nav>\n  <div class="sidef" id="sidef"></div>\n</aside><div class="scrim" data-navx></div>'
src=src.replace(old,'''<header>
  <div class="wrap hd">
    <div class="brand"><button class="navt" id="navt" type="button" aria-controls="side" aria-expanded="false" aria-label="Open menu"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button><img class="lg-l" src="brand/sd.png" alt="Sheepdog SEO by Sheepdog Marketing" width="200" height="47"><img class="lg-d" src="brand/sd-white.png" alt="" aria-hidden="true" width="200" height="48"><div class="bt"><h1 class="vh">Sheepdog SEO</h1><div class="sync" id="sync">Connecting…</div></div></div>
    <div class="proj" id="proj"></div>
  </div>
</header>
__SIDEBAR__''')
src=src.replace('__SIDEBAR__',SIDEBAR)
rep('</main>','</main></div>')
rep('<div id="v-profile" class="view" hidden></div>\n  <div id="v-insights" class="view" hidden></div>\n','')
rep('<div id="v-rankings" class="view"></div>','<div id="bnr"></div>\n  <div id="syncBar" aria-live="polite"></div>\n  <div id="v-overview" class="view"></div>\n  <div id="v-opps" class="view" hidden></div>\n  <div id="v-improve" class="view" hidden></div>\n  <div id="v-rankings" class="view" hidden></div>\n  <div id="v-gsc" class="view" hidden></div>\n  <div id="v-ga" class="view" hidden></div>\n  <div id="v-branches" class="view" hidden></div>\n  <div id="v-services" class="view" hidden></div>\n  <div id="v-tech" class="view" hidden></div>\n  <div id="v-reports" class="view" hidden></div>\n  <div id="v-plan" class="view" hidden></div>\n  <div id="v-alerts" class="view" hidden></div>\n  <div id="v-comps" class="view" hidden></div>\n  <div id="v-serp" class="view" hidden></div>\n  <div id="v-rt" class="view" hidden></div>\n  <div id="v-groups" class="view" hidden></div>\n  <div id="v-research" class="view" hidden></div>\n  <div id="v-content" class="view" hidden></div>\n  <div id="v-pages" class="view" hidden></div>\n  <div id="v-digest" class="view" hidden></div>')
# tabs
TABS="['overview','alerts','opps','improve','rankings','gsc','ga','rt','groups','comps','serp','branches','services','research','content','pages','tech','data','reports','digest','plan']"
rep("let ui={pid:null,tab:'rankings',","let ui={pid:null,tab:'overview',band:'',br:'',af:'open',tq:'',")
rep("for(const t of['rankings','profile','insights','data'])","for(const t of TABS)")
rep("({rankings:renderRankings,profile:renderProfile,insights:renderInsights,data:renderData})[ui.tab]();","({overview:renderOverview,opps:renderOpps,rankings:renderRankings,branches:renderBranches,services:renderServices,tech:renderTech,data:renderData,reports:renderReports,profile:renderProfile,insights:renderInsights})[ui.tab]();")
rep("const SHARED=","const TABS="+TABS+";\nconst TABN={overview:'overview',opps:'opportunities',improve:'improvements',rankings:'keywords',gsc:'Search Console',ga:'Google Analytics',branches:'branches',services:'services',tech:'technical SEO',data:'search & links',reports:'reports',plan:'plans',alerts:'alerts',comps:'competitors',serp:'SERP analyser',rt:'rank tracker',groups:'keyword groups',research:'keyword research',content:'content brief',pages:'pages',digest:'weekly digest',profile:'Google profile',insights:'insights'};\nconst SHARED=")
rep("ui.tab=['rankings','profile','insights','data'].includes(h)?h:'rankings'","ui.tab=TABS.includes(h)?h:'overview'")
# rankings filters
rep("let list=ks.filter(k=>!qq||(k.kw+' '+(k.tags||'')+' '+(k.url||'')).toLowerCase().includes(qq));",
    "const BND={t3:p=>p!=null&&p<=3,p1:p=>p!=null&&p>3&&p<=10,p2:p=>p!=null&&p>10&&p<=20,far:p=>p!=null&&p>20,nr:p=>p==null,p10:p=>p!=null&&p<=10,rk:p=>p!=null,p50:p=>p!=null&&p>20&&p<=50,p100:p=>p!=null&&p>50,up:(p,c)=>c==='new'||c>0,dn:(p,c)=>c==='lost'||c<0};\n  let list=ks.filter(k=>(!qq||(k.kw+' '+(k.tags||'')+' '+(k.url||'')).toLowerCase().includes(qq))&&(!ui.band||(BND[ui.band]||(()=>true))(inf.get(k).cur,inf.get(k).chg))&&(!ui.br||(ui.br==='_none'?!brOf(k.url):brOf(k.url)===ui.br)));")
rep('<div class="gsc" id="gscBar">${gscBar()}</div>',
    '''<div class="fchips"><div class="chips">${[['','All',ks.length],['t3','Top 3',cnt(p=>p<=3)],['p1','4–10',cnt(p=>p>3&&p<=10)],['p2','11–20',cnt(p=>p>10&&p<=20)],['far','21–100',cnt(p=>p>20)]].map(([v,l,c])=>`<button class="chip" data-band="${v}" aria-pressed="${ui.band===v}">${l} <small>${c}</small></button>`).join('')}</div>
    ${has('locations')&&BR.length?`<select id="brSel" aria-label="${esc(LOC)}" style="width:auto"><option value="">All pages</option><option value="_none"${ui.br==='_none'?' selected':''}>Not a ${esc(LOC.toLowerCase())} page</option>${BR.map(([s,n])=>`<option value="${s}"${ui.br===s?' selected':''}>${esc(n)}</option>`).join('')}</select>`:''}
    ${XBAND[ui.band]?`<button class="chip" data-band="" aria-pressed="true" title="Clear this filter">${XBAND[ui.band]} <small>${list.length}</small> <span aria-hidden="true">✕</span></button>`:''}${ui.band||ui.br||ui.q?`<span class="hint">${list.length} shown</span>`:''}</div>
    <div class="gsc" id="gscBar">${gscBar()}</div>''')
# total count on import
rep("p.rkAt=Date.now();save(p.id);syncing=false;render();","if(typeof pl.totalCount==='number')p.rkTotal=pl.totalCount;p.rkAt=Date.now();rtSpend(Math.round(lim*1.5));save(p.id);syncing=false;render();")
# live lookup refactor
i=src.index("async function liveLookup(name){")
j=src.index("function liveFill(){")
old=src[i:j]
m=re.search(r"p\.live=(\{at:Date\.now\(\).*?\});\n",old,re.S)
assert m
obj=m.group(1)
new=f'''async function fetchLive(name){{
  const p=P();
  const pl=(await mcp.callTool('OpenSEO','get_business_profile',{{projectId:p.oseo.id,businessName:name}},{{cache:false}})).payload;
  const f=pl?.profile;if(!f)throw{{message:pl?.error?.message||pl?.message||'No Google profile found for that name. Try the exact name shown on Google Maps.'}};
  return {obj};
}}
async function liveLookup(name){{
  const p=P();const b=$('#liveBox');if(b)b.insertAdjacentHTML('beforeend','<p class="hint" id="liveWait">Looking up…</p>');
  try{{
    p.live=await fetchLive(name);
    save(p.id);renderProfile();toast('Live profile updated');
  }}catch(e){{$('#liveWait')?.remove();toast(errText(e))}}
}}
'''
src=src[:i]+new+src[j:]
# insert heritage js before events
gbp=open('src/reports.js').read()+'\n'+open('src/grow.js').read()+'\n'+open('src/serp.js').read()+'\n'+open('src/wins.js').read()+'\n'+open('src/improve.js').read()+'\n'+open('src/oseo2.js').read()+'\n'+open('src/billing.js').read()+'\n'+open('src/nav.js').read()+'\n'+open('src/brandkit.js').read()+'\n'+open('src/gsc.js').read()+'\n'+open('src/ga.js').read()+'\n'+open('src/sync.js').read()
rep("/* ---------- events ---------- */",cmp+"\n"+js+"\n"+gbp+"\n/* ---------- events ---------- */")
# click handler
rep("const t=e.target.closest('[data-act],[data-tab],tr[data-k]');if(!t)return;\n  if(t.dataset.tab){location.hash=t.dataset.tab;return}",
"""const t=e.target.closest('[data-act],[data-tab],tr[data-k],[data-br],[data-sv],[data-band],[data-af],[data-plan],[data-dtier],[data-grant]');if(!t)return;
  if(t.dataset.tab){if(dlg.open)dlg.close();if(location.hash==='#'+t.dataset.tab){ui.tab=t.dataset.tab;render()}else location.hash=t.dataset.tab;scrollTo(0,0);return}
  if(t.dataset.br!=null&&!t.dataset.act)return brDetail(t.dataset.br);
  if(t.dataset.sv!=null)return svDetail(t.dataset.sv);
  if(t.dataset.band!=null){ui.band=t.dataset.band;return renderRankings()}
  if(t.dataset.af!=null){ui.af=t.dataset.af;return renderOpps()}
  if(t.dataset.plan){if(dlg.open)dlg.close();return setPlan(t.dataset.plan)}
  if(t.dataset.dtier){if(dlg.open)dlg.close();return setDemoTier(t.dataset.dtier)}
  if(t.dataset.grant){return setGrant(t.dataset.grant,t.dataset.on==='1')}""")
rep("  else if(a==='blRun')blRun();",
"""  else if(a==='blRun')blRun();
  else if(a==='auRefresh')auRefresh(false);
  else if(a==='auRun')auRun();
  else if(a==='brKw'){dlg.close();ui.br=t.dataset.s;ui.band='';ui.q='';location.hash='rankings'}
  else if(a==='copyOpps'){const S=stats();const rows=[['Keyword','Position','Searches / mo','Extra visits at #3','Page',LOC]];S.ks.map(k=>[k,S.inf.get(k).cur]).filter(([k,c])=>c>3&&c<=20).sort((x,y)=>gainOf(y[0],y[1])-gainOf(x[0],x[1])).forEach(([k,c])=>rows.push([k.kw,c,k.vol??'',gainOf(k,c),k.url||'',BRN[brOf(k.url)]||'']));copy(rows.map(r=>r.map(c=>/[",\\n]/.test(String(c))?'"'+String(c).replace(/"/g,'""')+'"':c).join(',')).join('\\n'),'CSV')}
  else if(a==='copyBr'){const rows=[[LOC,'Page','Keywords','Top 10','Best','Est. visits / mo','Top keyword','Words','Images without alt']];branchRows().forEach(b=>rows.push([b.n,brPath(b.s),b.ks.length,b.t10,b.best??'',b.cl,b.top?.kw||'',b.pg?.w??'',b.pg?.alt??'']));copy(rows.map(r=>r.map(c=>/[",\\n]/.test(String(c))?'"'+String(c).replace(/"/g,'""')+'"':c).join(',')).join('\\n'),'CSV')}""")
rep("document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('tr[data-k]'))kwDetail(e.target.dataset.k)});",
    "document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;if(e.target.matches('tr[data-k]'))kwDetail(e.target.dataset.k);else if(e.target.matches('tr[data-br]'))brDetail(e.target.dataset.br)});")
rep("  else if(t.id==='kwSort')","  else if(t.id==='brSel'){ui.br=t.value;renderRankings()}\n  else if(t.dataset.task){const p=P();if(RO){toast('View only: changes aren’t saved');render();return}(p.tasks??={})[t.dataset.task]={s:t.value,at:Date.now()};save(p.id);render();toast(t.value==='done'?'Marked done':'Status updated')}\n  else if(t.id==='kwSort')")
rep("  if(!t.closest('#v-profile'))return;","  if(t.closest('#rpForm')){rpRead();const pp=$('.rpp');if(pp)pp.innerHTML=rpPreview();return}\n  if(t.id==='techQ'){ui.tq=t.value;clearTimeout(qT);qT=setTimeout(()=>{renderTech();const i=$('#techQ');i.focus();i.setSelectionRange(i.value.length,i.value.length)},250);return}\n  if(!t.closest('#v-profile'))return;")
# mcp ready: re-render overview etc
rep("mcpReady=true;updBar();if(ui.tab==='data'||ui.tab==='profile')render();","mcpReady=true;updBar();if(['data','profile','tech','gsc','ga'].includes(ui.tab))render();")
# export: keywords tab only exists in rankings; fine
# ---- reports wiring
rep("  else if(a==='auRun')auRun();","  else if(a==='auRun')auRun();\n  else if(a==='rpPdf')rpPdf();\n  else if(a==='rpCopy')copy(rpText(),'Summary');\n  else if(a==='acct'){if(!can('edit_settings'))return toast('You don’t have permission to change account settings');acctDlg(false)}\n  else if(a==='newAcct'){if(!can('add_websites'))return toast('You don’t have permission to add websites');acctDlg(true)}\n  else if(a==='agency'){if(dlg.open)dlg.close();agencyDlg()}\n  else if(a==='addExtra')addExtra(false);\n  else if(a==='dropExtra')dropExtra();\n  else if(GROW[a])GROW[a](t);")
rep("  else if(t.id==='brSel')","  else if(t.name==='rtype'){rpRead();RS().type=t.value;renderReports()}\n  else if(t.id==='rpBr'){rpRead();RS().br=t.value;renderReports()}\n  else if(t.name==='rsec'){rpRead();$('.rpp').innerHTML=rpPreview()}\n  else if(t.id==='brSel')")
rep('  openDlg(k.kw,`<svg class="chart" id="kChart" height="180"></svg>',"""  const kb=has('locations')&&k.url?brOf(k.url):null,kp=k.url?pageRowsAll().find(r=>r.u===k.url):null;
  openDlg(k.kw,`<svg class="chart" id="kChart" height="180"></svg><div class="row">${has('serp')?`<button type="button" class="sm" data-act="serpKw" data-kw="${esc(k.kw)}">See who ranks on Google for this</button>`:''}${kp?`<button type="button" class="sm" data-act="pgOpen" data-u="${esc(k.url)}">Ranking page: ${esc(k.url)}</button>`:''}${kb&&BRN[kb]?`<button type="button" class="sm" data-br="${esc(kb)}">${esc(LOC)}: ${esc(BRN[kb])}</button>`:''}${ui.tab!=='rankings'?`<button type="button" class="sm ghost" ${goA('rankings',{q:k.kw})}>Show in keyword list</button>`:''}</div>""")
rep("function line(svg,pts,{invert=false,fmt=v=>Math.round(v).toLocaleString(),bars=false}={}){","function line(svg,pts,{invert=false,fmt=v=>Math.round(v).toLocaleString(),bars=false}={}){const NOTES=pts[0]?.d&&!bars?notesFor():[];")
rep("    pts.forEach((p,i)=>{if(p.y!=null&&(n<=30||i===n-1))g+=","    if(NOTES.length&&n>1){const a=pts[0].d,z=pts.at(-1).d;NOTES.filter(x=>x.d>=a&&x.d<=z).forEach(x=>{const i=pts.findIndex(p=>p.d>=x.d);if(i<0)return;const xx=X(i).toFixed(1);g+=`<line class=\"anl\" x1=\"${xx}\" x2=\"${xx}\" y1=\"${m.t}\" y2=\"${m.t+ih}\"/><circle class=\"anc\" cx=\"${xx}\" cy=\"${m.t+3}\" r=\"4.5\"><title>${esc(fmtD(x.d))}: ${esc(x.t)}</title></circle>`})}\n    pts.forEach((p,i)=>{if(p.y!=null&&(n<=30||i===n-1))g+=")
rep("line($('#mainChart'),ser.map(s=>({x:fmtD(s.d),y:s[key]}))","line($('#mainChart'),ser.map(s=>({x:fmtD(s.d),d:s.d,y:s[key]}))")
rep("line($('#kChart'),i.h.map(x=>({x:fmtD(x.d),y:x.p}))","line($('#kChart'),i.h.map(x=>({x:fmtD(x.d),d:x.d,y:x.p}))")
rep('<svg class="chart" id="mainChart" height="240"></svg>','<svg class="chart" id="mainChart" height="240"></svg>${notesBar()}')
rep('<button class="ghost" data-act="export"${ks.length?\'\':\' disabled\'}>Copy as CSV</button>','<button class="ghost" data-act="export"${ks.length?\'\':\' disabled\'}>Copy as CSV</button><button class="ghost" data-act="csvKw"${ks.length?\'\':\' disabled\'}>Download CSV</button>')
rep("    rows.forEach(r=>{const[q,d]=r.keys||[];const k=get(q);if(k&&/^\\d{4}-\\d{2}-\\d{2}$/.test(d||'')&&r.position!=null)setPos(k,d,Math.round(r.position*10)/10)});","    rows.forEach(r=>{const[q,d]=r.keys||[];const k=get(q);if(k&&/^\\d{4}-\\d{2}-\\d{2}$/.test(d||'')&&r.position!=null)setPos(k,d,Math.round(r.position*10)/10)});\n    try{let pr=[],st=0;for(let i=0;i<5;i++){const pl=await call({dimensions:['query','page'],rowLimit:1000,startRow:st});pr.push(...(pl.rows||[]));if(!pl.hasMore)break;st=pl.nextStartRow??st+1000}const pm=new Map();pr.forEach(r=>{const[q,u]=r.keys||[];const k=by.get(String(q||'').toLowerCase());if(!k||!u)return;let pth=u;try{pth=new URL(u).pathname}catch(e){}(pm.get(k)||pm.set(k,[]).get(k)).push({u:pth,c:r.clicks||0,i:r.impressions||0,p:r.position!=null?Math.round(r.position*10)/10:null})});pm.forEach((a,k)=>{a.sort((x,y)=>y.i-x.i);k.pg=a.slice(0,4);if(!k.url&&a[0])k.url=a[0].u})}catch(e){}")
exec(open('src/sd_patch.py').read())
if 'web' in sys.argv[1:]:
    # Standalone version (Supabase sign-in, users and permissions). Writes ../web/app.html (the website at ../web/index.html is built by site/build.py)
    exec(open('src/web_patch.py').read())
    open('../web/app.html','w').write(src);print('web', len(src))
else:
    open('index.html','w').write(src)
print('ok',len(src))
