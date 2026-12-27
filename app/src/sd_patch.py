# Sheepdog SEO: whole-function and storage patches, run by build.py after the others
def fn(name, new):
    global src
    i = src.index('function ' + name + '(')
    k = src.index('{', i)
    d = 0
    while True:
        c = src[k]
        if c == '{': d += 1
        elif c == '}':
            d -= 1
            if d == 0: break
        k += 1
    src = src[:i] + new + src[k + 1:]

fn('render', """function render(){
  const ps=projects();
  if(ps.length&&!docs[ui.pid])ui.pid=(myProjects()[0]||ps[0]).id;
  cfg();RO=isDemo()?RO_DEMO:(RO_OWN||overLimit(P()));
  renderProj();
  const any=!!ps.length;
  $('#side').hidden=!any;
  for(const t of TABS)$('#v-'+t).hidden=!any||ui.tab!==t;
  $('#v-empty').hidden=any;
  document.querySelectorAll('#tabs [data-tab]').forEach(b=>{b.setAttribute('aria-selected',b.dataset.tab===ui.tab);if(b.dataset.tab===ui.tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  renderBnr();
  if(!any)return renderEmpty();
  updNav();
  if(TABF[ui.tab]&&!has(TABF[ui.tab])){renderLocked(ui.tab);renderSyncBar();return}
  ({overview:renderOverview,opps:renderOpps,improve:renderImprove,rankings:renderRankings,gsc:renderGsc,ga:renderGa,branches:renderBranches,services:renderServices,tech:renderTech,data:renderData,reports:renderReports,plan:renderPlan,alerts:renderAlerts,comps:renderComps,serp:renderSerp,rt:renderRt,groups:renderGroups,research:renderResearch,content:renderContent,pages:renderPages,digest:renderDigest})[ui.tab]();renderSyncBar();
}""")
i = src.index('function renderProj(){'); j = src.index('function render(){')
src = src[:i] + src[j:]

rep("const LS=SHARED?'seo-tracker-shared-v1':'seo-tracker-v1';", "const LS='sheepdog-seo-v1';")
rep("const writeLocal=()=>{try{localStorage.setItem(LS,JSON.stringify({docs,dirty:[...dirty]}))}catch(e){}};",
    "const writeLocal=()=>{try{localStorage.setItem(LS,JSON.stringify({docs,dirty:[...dirty],dm:[...DEMO]}))}catch(e){}};")
rep("let ui={pid:null,tab:'overview',", "let ui={pid:null,dtier:'enterprise',tab:'overview',")
rep("JSON.stringify({pid:ui.pid,sort:ui.sort,metric:ui.metric,chart:ui.chart})",
    "JSON.stringify({pid:ui.pid,sort:ui.sort,metric:ui.metric,chart:ui.chart,dtier:ui.dtier,rd:ui.rd})")
rep("const q={};\nfunction save(id){\n  if(RO){toast('View only: changes aren’t saved');return}\n  if(docs[id])docs[id].u=Date.now();\n  dirty.add(id);writeLocal();\n  if(!C)return;",
"""const q={};let capT=0;
function save(id){
  if(docRO(id)){toast(isDemoDoc(id)?'The demo account is view only. Add your own website to make changes.':'View only: changes aren’t saved');return}
  if(id.startsWith('k_')&&docs[id]&&!docs[id].u&&!isDemoDoc(id)&&Object.values(docs).filter(d=>d.id?.startsWith('k_')&&d.pid===docs[id].pid).length>kwCap()){delete docs[id];clearTimeout(capT);capT=setTimeout(()=>{toast(`Keyword limit reached: ${num(kwCap())} per website on ${TIERS[tier()].n}. Upgrade for more.`);render()},50);return}
  if(docs[id])docs[id].u=Date.now();
  dirty.add(id);writeLocal();
  if(!colFor(id))return;""")
rep("if(d)await C.doc(id).set(JSON.parse(JSON.stringify(d)));else await C.doc(id).delete();",
    "const col=colFor(id);if(!col)throw{code:'no_col'};if(d)await col.doc(id).set(JSON.parse(JSON.stringify(d)));else await col.doc(id).delete();")

i = src.index("/* ---------- connect to private account storage ---------- */"); j = src.index("})();", i) + 5
src = src[:i] + """/* ---------- connect: shared demo account + this person's private accounts ---------- */
(async()=>{
  const cl=window.claude;if(!cl?.use){setSync('local');dbDone=true;return}
  try{
    const [d,u]=await Promise.all([cl.use('db'),cl.use('user')]);
    if(!d){setSync('local');dbDone=true;return}
    const id=u?await u.id():null;
    let cw=null,ce=null;try{cw=await u?.can?.('data.write')}catch(e){}try{ce=await u?.canEdit?.()}catch(e){}
    RO_OWN=!id||cw===false;RO_DEMO=ce!==true;
    const cd=d.collection('trk'),cp=id?d.collection('data/users/'+id):null;
    const t=setTimeout(()=>setSync('slow'),10000);
    let sd,sp;try{[sd,sp]=await Promise.all([cd.get(),cp?cp.get():Promise.resolve(null)])}finally{clearTimeout(t)}
    const remote={},dm=new Set();
    sd.docs.forEach(s=>{if(s.exists){remote[s.id]=JSON.parse(JSON.stringify(s.data()));dm.add(s.id)}});
    sp?.docs.forEach(s=>{if(s.exists&&!dm.has(s.id))remote[s.id]=JSON.parse(JSON.stringify(s.data()))});
    const demoish=k=>dm.has(k)||k==='a_audit'||k===DEMO_PID||docs[k]?.pid===DEMO_PID;
    const pend=[...dirty].filter(k=>!(demoish(k)?RO_DEMO:RO_OWN));
    DEMO=dm;dirty=new Set(pend);
    pend.forEach(k=>{if(docs[k])remote[k]=docs[k];else delete remote[k]});
    docs=remote;C=cp;CD=cd;writeLocal();DBH=d;UID=id;{const mn=mainId();if(mn)ui.pid=mn;else if(ui.pid===DEMO_PID&&myProjects().length)ui.pid=myProjects()[0].id}
    if(dlg.open)dlg.close();
    render();setSync('ok',RO_OWN?'View only':'Saved to your account');
    pend.forEach(k=>flush(k));
    dbDone=true;syncGsc(false);loadAgency();
  }catch(e){setSync('local');dbDone=true}
})();""" + src[j:]

rep("const pr=[...pages.values()].sort((a,b)=>b.cl-a.cl||b.n-a.n).slice(0,40);\n  const conn=!!(mcp&&p.oseo);",
    "const pr=[...pages.values()].sort((a,b)=>b.cl-a.cl||b.n-a.n).slice(0,40);\n  const conn=!!(mcp&&p.oseo)&&!RO;")
rep("""  <section class="card" id="gaD"><h3>Google Analytics</h3><p class="hint">${conn?'Loading…':'Connect OpenSEO to see organic visitors and landing pages.'}</p></section>
  <section class="card" id="blD"></section>`;
  renderBl();
  if(conn){loadGscD();loadGa()}""", """  ${has('links')?`<section class="card" id="gaD"><h3>Google Analytics</h3><p class="hint">${conn?'Loading…':RO?'Live Google Analytics data shows for your own accounts.':'Connect OpenSEO to see organic visitors and landing pages.'}</p></section>
  <section class="card" id="blD"></section>`:lockCard('links')}`;
  if(has('links'))renderBl();
  if(conn){loadGscD();if(has('links'))loadGa()}""")
rep("<section class=\"card\" id=\"gscD\"><h3>Search Console detail</h3><p class=\"hint\">${conn?'Loading…':'Connect OpenSEO to see clicks, impressions and positions by page, device and country.'}</p></section>",
    "<section class=\"card\" id=\"gscD\"><h3>Search Console detail</h3><p class=\"hint\">${conn?'Loading…':RO?'Live Search Console data shows for your own accounts.':'Connect OpenSEO to see clicks, impressions and positions by page, device and country.'}</p></section>")
rep("const box=$('#blD');if(!box)return;const p=P(),B=p.bl,conn=!!(mcp&&p.oseo);",
    "const box=$('#blD');if(!box)return;const p=P(),B=p.bl,conn=!!(mcp&&p.oseo)&&!RO;")
rep("  if(!mcp||!p?.oseo||syncing||!dbDone)return;", "  if(!mcp||!p?.oseo||syncing||!dbDone||docRO(p.id))return;")
rep("function gscBar(){\n  const p=P();",
    "function gscBar(){\n  const p=P();\n  if(isDemo()&&RO_DEMO)return`<span class=\"hint\">Demo account: rankings were imported ${p?.rkAt?ago(p.rkAt):'earlier'}. Add your own website to sync live data from OpenSEO.</span>`;\n  if(RO)return'<span class=\"hint\">View only.</span>';")
rep("${projects().map(x=>`<option value=\"${esc(x.id)}\"${x.id===ui.pid&&same?' selected':''}>This tracker’s project: ${esc(x.name)}</option>`).join('')}",
    "${myProjects().map(x=>`<option value=\"${esc(x.id)}\"${x.id===ui.pid&&same?' selected':''}>Existing account: ${esc(x.name)}</option>`).join('')}")
rep("if(fd.get('tp')==='new'||!docs[fd.get('tp')])newProject(x.name&&!/^https?:/.test(x.name)?x.name:(x.domain||x.name),x.domain||'');else{ui.pid=fd.get('tp');saveUi()}",
    "if(fd.get('tp')==='new'||!docs[fd.get('tp')]){if(myProjects().length>=siteCap()){toast('Website limit reached for your plan');return}newProject(x.name&&!/^https?:/.test(x.name)?x.name:(x.domain||x.name),x.domain||'')}else{ui.pid=fd.get('tp');saveUi()}")
rep(">A new tracker project</option>", ">A new account</option>")
