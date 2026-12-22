/* ---------- per-account locations, services, audit, action plan ---------- */
/* per-account set-up: locations and services come from the account's settings */
let BR=[],SOON=[],BRN={},SV=[],LOC='Location',LOCS='Locations';
const plural=w=>/(s|sh|ch|x|z)$/i.test(w)?w+'es':w+'s';
function cfg(){
  const p=P()||{};
  BR=(p.locs||[]).map(l=>[l.s,l.n,l.path||'']);BRN=Object.fromEntries(BR);SOON=(p.soon||[]).map(l=>[l.s,l.n]);
  SV=(p.svcs||[]).map(v=>{let re;try{re=new RegExp(v.terms||'(?!)','i')}catch(e){re=/(?!)/}return[v.k,v.n,v.path||'',re,v.icon||'']});
  LOC=p.locLabel||'Location';LOCS=plural(LOC);
}
const aid=(pid=ui.pid)=>pid===DEMO_PID?'a_audit':'a_'+String(pid||'').slice(2);
const A=()=>docs[aid()]||null;
const svPath=s=>s;
const locBase=()=>P()?.locBase||'/locations/';
const brPath=s=>(BR.find(x=>x[0]===s)||[])[2]||locBase()+s+'/';
const siteUrl=pth=>'https://'+(P()?.domain||'example.com').replace(/^https?:\/\//,'').replace(/\/$/,'')+pth;
function brOf(url){
  if(!url||!BR.length)return null;const u=String(url).replace(/^https?:\/\/[^/]+/,'');
  for(const[s]of BR){const pth=brPath(s);if(u===pth||u.startsWith(pth))return s}
  const lg=P()?.locLegacy||'',b=locBase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const m=new RegExp(b+(lg?'(?:'+lg.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')?':'')+'([^/?#]+)').exec(u);if(!m)return null;const s=m[1];
  return BRN[s]?s:(BR.find(([b])=>s.startsWith(b))||[])[0]||null;
}
const isLegacy=u=>{const lg=P()?.locLegacy;return!!lg&&String(u||'').includes(locBase()+lg)};
const kcl=(k,p)=>(k.vol||0)*ctr(p);
const gainOf=(k,cur)=>cur!=null&&cur>3&&cur<=20?Math.round((k.vol||0)*(ctr(3)-ctr(cur))):0;
const pageOf=pth=>A()?.pages?.find(x=>x.u===pth)||null;
const lhOf=(pth,dv)=>A()?.lh?.find(x=>x.u===pth&&x.dv===dv)||null;
const issOf=pth=>(A()?.iss||[]).filter(i=>i.u===pth);
const scoreCls=v=>v==null?'':v>=90?'sc-g':v>=50?'sc-m':'sc-b';
const scoreTag=v=>v==null?'<span class="flat">—</span>':`<span class="scr ${scoreCls(v)}">${v}</span>`;
const sec=ms=>ms==null?'—':(ms/1000).toFixed(1)+' s';
const sevTag=s=>`<span class="sev sev-${s==='warning'?'w':s==='error'||s==='critical'?'e':'i'}">${s==='warning'?'Warning':s==='error'||s==='critical'?'Error':'Notice'}</span>`;
const icon=k=>{const v=SV.find(x=>x[0]===k);return v?.[4]?`<img class="svi" src="brand/i-${esc(v[4])}.png" alt="" width="48" height="48">`:`<span class="svi svl" aria-hidden="true">${esc((v?.[1]||'?').trim().charAt(0).toUpperCase())}</span>`};
const kwLink=pth=>`<a href="${esc(siteUrl(pth))}" target="_blank" rel="noopener">${esc(pth)}</a>`;

function stats(){
  const ks=KW(),inf=new Map(ks.map(k=>[k,kinfo(k)]));
  const rk=ks.filter(k=>inf.get(k).cur!=null);
  const t3=rk.filter(k=>inf.get(k).cur<=3).length,t10=rk.filter(k=>inf.get(k).cur<=10).length,s20=rk.filter(k=>{const c=inf.get(k).cur;return c>10&&c<=20}).length;
  const cl=Math.round(rk.reduce((s,k)=>s+kcl(k,inf.get(k).cur),0));
  const gain=Math.round(ks.reduce((s,k)=>s+gainOf(k,inf.get(k).cur),0));
  return{ks,inf,rk,t3,t10,s20,cl,gain};
}
function branchRows(S=stats()){
  const m=new Map(BR.map(([s,n])=>[s,{s,n,ks:[],t10:0,best:null,cl:0,vol:0,top:null,legacy:0}]));
  S.ks.forEach(k=>{const b=brOf(k.url);if(!b)return;const e=m.get(b),c=S.inf.get(k).cur;e.ks.push(k);e.vol+=k.vol||0;if(isLegacy(k.url))e.legacy++;
    if(c!=null){if(c<=10)e.t10++;e.best=e.best==null?c:Math.min(e.best,c);e.cl+=kcl(k,c);if(!e.top||(k.vol||0)>(e.top.vol||0))e.top=k}});
  return[...m.values()].map(e=>{const pg=pageOf(brPath(e.s));return{...e,cl:Math.round(e.cl),pg,lh:lhOf(brPath(e.s),'mobile')}}).sort((a,b)=>b.cl-a.cl||b.ks.length-a.ks.length||a.n.localeCompare(b.n));
}
function serviceRows(S=stats()){
  return SV.map(([k,n,slug,re])=>{
    const ks=S.ks.filter(x=>re.test(x.kw.toLowerCase())||(!!slug&&(x.url||'').includes(slug)));
    const rk=ks.filter(x=>S.inf.get(x).cur!=null);
    const best=rk.length?Math.min(...rk.map(x=>S.inf.get(x).cur)):null;
    const inMap=!!A()?.map?.some(u=>u.u===svPath(slug));
    return{k,n,slug,ks,best,t10:rk.filter(x=>S.inf.get(x).cur<=10).length,vol:ks.reduce((s,x)=>s+(x.vol||0),0),cl:Math.round(rk.reduce((s,x)=>s+kcl(x,S.inf.get(x).cur),0)),pg:pageOf(svPath(slug)),iss:issOf(svPath(slug)),inMap};
  });
}
function auditStats(){
  const a=A();if(!a)return null;
  const warnPages=new Set((a.iss||[]).filter(i=>i.s!=='info').map(i=>i.u));
  const n=a.pages?.length||a.crawled||0;
  const mob=(a.lh||[]).filter(x=>x.dv==='mobile'),dsk=(a.lh||[]).filter(x=>x.dv==='desktop');
  const av=(l,f)=>l.length?Math.round(l.reduce((s,x)=>s+(x[f]||0),0)/l.length):null;
  const dup=(a.pages||a.map||[]).filter(x=>/(-2)+\/$/.test(x.u));
  const home=lhOf('/','mobile');
  return{n,warnPages:warnPages.size,health:n?Math.round((n-warnPages.size)/n*100):null,warn:(a.sum||[]).filter(s=>s.s!=='info').reduce((t,s)=>t+s.n,0),info:(a.sum||[]).filter(s=>s.s==='info').reduce((t,s)=>t+s.n,0),mob:av(mob,'p'),dsk:av(dsk,'p'),mobLcp:av(mob,'lcp'),home,dup,slow:[...(a.pages||[])].sort((x,y)=>(y.ms||0)-(x.ms||0))[0]};
}

/* ---------- action plan ---------- */
const TS=[['todo','To do'],['doing','In progress'],['done','Done']];
function actions(){
  const S=stats(),a=A(),as=auditStats(),p=P(),out=[];
  const add=(key,lvl,title,why,tab,cat)=>out.push({key,lvl,title,why,tab,cat});
  const sd=S.ks.map(k=>({k,c:S.inf.get(k).cur,g:gainOf(k,S.inf.get(k).cur)})).filter(x=>x.g>0).sort((x,y)=>y.g-x.g);
  sd.slice(0,5).forEach(({k,c,g})=>add('kw:'+k.kw,g>=40?3:2,`Push “${k.kw}” from #${f1(c)} into the top 3`,`${num(k.vol)} searches a month. Worth about ${num(g)} extra visits a month at position 3. Strengthen ${!k.url||k.url==='/'?'the homepage':k.url}: add the phrase to the title and H1, answer it in a section, and link to it from related pages.`,'opps','Rankings'));
  if(as&&has('tech')){
    if(as.mob!=null&&as.mob<50)add('tech:mobile',3,`Speed up mobile pages (average Lighthouse score ${as.mob}/100)`,`Mobile pages take about ${sec(as.mobLcp)} to show their main content. Google expects under 2.5 s. Compress and resize hero images, lazy-load images below the fold and defer non-essential scripts.`,'tech','Technical');
    if(as.home?.ttfb>2000)add('tech:ttfb',3,`Fix the homepage server response (${sec(as.home.ttfb)})`,`The homepage takes ${sec(as.home.ttfb)} before it sends anything; under 0.8 s is good. Turn on full-page caching for the homepage and check slow plugins or database queries.`,'tech','Technical');
    const alt=(a.iss||[]).filter(i=>i.t==='images-missing-alt');
    if(alt.length)add('tech:alt',2,`Add alt text to ${num(alt.reduce((s,i)=>s+(i.d?.imagesMissingAlt||0),0))} images on ${alt.length} page${alt.length===1?'':'s'}`,`Images without alt text miss out on image search and fail accessibility checks. If the pages share a template, one fix covers them all. Describe what each image shows; leave decorative images with alt="".`,'tech','Technical');
    if(as.dup.length>2)add('tech:slugs',2,`Give ${as.dup.length} pages proper web addresses`,`Pages such as ${as.dup[0].u} were made by copying another page, so the address doesn’t describe them. Google reads the address as a topic signal. Change each slug to match its title and add a 301 redirect from the old one.`,'tech','Technical');
    const thin=(a.iss||[]).filter(i=>i.t==='missing-h1'||i.t==='missing-meta-description').map(i=>i.u);
    if(thin.length)add('tech:noindex',1,`Fix ${new Set(thin).size} pages with no H1 or meta description`,`Give each page a clear H1 and a 70–160 character meta description. Set pages that shouldn’t appear in Google (author, account, tag pages) to noindex.`,'tech','Technical');
    {const mh=(a.iss||[]).filter(i=>i.t==='multiple-h1');if(mh.length)add('tech:h1',1,`Use one H1 on ${mh.length} page${mh.length===1?'':'s'}`,`${mh.slice(0,3).map(i=>i.u).join(', ')}${mh.length>3?' and more':''} ${mh.length===1?'has':'have'} more than one H1 heading. Keep the main topic as the H1 and make the others H2s.`,'tech','Technical')}
    const tl=(a.iss||[]).filter(i=>i.t==='title-too-long').length;if(tl)add('tech:titles',1,`Shorten ${tl} page titles to under 60 characters`,'Longer titles get cut off in Google. Put the main phrase first and drop the brand name suffix where space is short.','tech','Content');
  }
  const leg=S.ks.filter(k=>isLegacy(k.url));
  if(leg.length&&has('locations'))add('seo:legacy',2,`Check old ${LOC.toLowerCase()} addresses still ranking (${leg.length} keywords)`,`Google still shows old addresses such as ${leg[0].url}. Make sure each one 301-redirects to the current ${locBase()} page so its ranking passes over.`,'branches',LOCS);
  const sv=serviceRows(S).filter(s=>!s.ks.some(x=>{const c=S.inf.get(x).cur;return c!=null&&c<=20}));
  if(sv.length&&has('services'))add('sv:gap',2,`Build rankings for ${sv.length} services with no page-1 or page-2 keywords`,`${sv.slice(0,4).map(s=>s.n).join(', ')}${sv.length>4?' and more':''}. ${BR.length?`Add service sections to ${LOC.toLowerCase()} pages (for example “${sv[0].n.toLowerCase()} in ${BR[0][1]}”) and link them to the service page.`:'Give each one a dedicated page that answers what people search for, and link to it from the homepage and related pages.'}`,'services','Content');
  const weak=branchRows(S).filter(b=>b.t10===0);
  if(weak.length&&has('locations'))add('br:weak',2,`Lift ${weak.length} ${(weak.length===1?LOC:LOCS).toLowerCase()} with no top-10 keywords`,`${weak.slice(0,5).map(b=>b.n).join(', ')}${weak.length>5?'…':''}. Give each page unique local content (areas covered, team, local reviews).`,'branches',LOCS);
  if(p?.gscNone!==false&&!p?.gscAt)add('data:gsc',1,'Connect Google Search Console in OpenSEO','Real clicks, impressions and positions for every search, free and automatic. This tracker syncs it every time it opens.','data','Data');
  const st=k=>p?.tasks?.[k]?.s||'todo';
  return out.map(x=>({...x,s:st(x.key)})).sort((x,y)=>(x.s==='done')-(y.s==='done')||y.lvl-x.lvl);
}
const lvlTag=l=>`<span class="imp imp${l}">${['','Low','Medium','High'][l]} impact</span>`;
function taskSel(key,s){return`<select class="tsel" data-task="${esc(key)}" aria-label="Status"${RO?' disabled':''}>${TS.map(([v,l])=>`<option value="${v}"${v===s?' selected':''}>${l}</option>`).join('')}</select>`}
function actionList(list){return`<ol class="acts2">${list.map(x=>`<li class="${x.s==='done'?'done':''}"><div class="grow"><div class="ah">${lvlTag(x.lvl)}<span class="tag">${esc(x.cat)}</span></div><b>${esc(x.title)}</b><p>${esc(x.why)}</p><button class="sm ghost" data-tab="${esc(x.tab)}">Open ${esc(TABN[x.tab]||'')}</button></div>${taskSel(x.key,x.s)}</li>`).join('')}</ol>`}

/* ---------- overview ---------- */
function renderOverview(){
  const p=P(),S=stats(),as=auditStats(),acts=actions(),br=branchRows(S),B=p.bl;
  const total=p.rkTotal||null;
  const ring=(v,lbl)=>{const R=34,Lc=2*Math.PI*R;return`<div class="ringw"><svg viewBox="0 0 84 84" class="ring2" aria-hidden="true"><circle cx="42" cy="42" r="${R}" fill="none" stroke="var(--ln)" stroke-width="9"/><circle cx="42" cy="42" r="${R}" fill="none" stroke="${v>=90?'var(--good)':v>=50?'var(--cy)':'var(--pk2)'}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(v||0)/100*Lc} ${Lc}" transform="rotate(-90 42 42)"/></svg><b>${v??'—'}</b><span>${esc(lbl)}</span></div>`};
  const open=acts.filter(a=>a.s!=='done'),done=acts.length-open.length;
  const bmax=Math.max(1,...br.map(b=>b.cl));
  const k=(l,v,s='',g)=>g?`<button type="button" class="kpi go" ${goA(...g)}><span>${l}</span><b>${v}</b>${s?`<small>${s}</small>`:''}<em class="goa" aria-hidden="true">→</em></button>`:`<div class="kpi"><span>${l}</span><b>${v}</b>${s?`<small>${s}</small>`:''}</div>`;
  $('#v-overview').innerHTML=`
  <section class="hero"><div class="hero-t">
    <span class="eyebrow">Search visibility · ${esc(p.domain)}</span>
    <h2>${S.t10} of your ${S.ks.length} tracked keywords are on page 1 of Google, and ${S.s20} more are close behind</h2>
    <p>Moving the ${S.s20+S.ks.filter(x=>{const c=S.inf.get(x).cur;return c>3&&c<=10}).length} keywords at positions 4–20 into the top 3 could bring about <b>${num(S.gain)} more visits a month</b>, on top of the roughly ${num(S.cl)} these keywords bring in now.</p>
    <div class="row"><button class="pri inv" data-tab="opps">See the opportunities</button><button class="ghost inv2" data-tab="tech">Technical health</button></div>
  </div><div class="hero-s" aria-hidden="true"></div></section>
  <section class="kpis k8">
    ${k('Keywords ranking in Google',num(total||S.rk.length),total?`top ${S.ks.length} tracked here`:'',['rankings',{band:'rk'}])}
    ${k('In the top 3',num(S.t3),`${S.ks.length?Math.round(S.t3/S.ks.length*100):0}% of tracked`,['rankings',{band:'t3'}])}
    ${k('On page 1',num(S.t10),`${num(S.s20)} more on page 2`,['rankings',{band:'p10'}])}
    ${k('Est. visits / month',num(S.cl),'from tracked keywords',['opps',{to:'#oppTable'}])}
    ${!has('links')?k('Websites linking to you',lockTag('links')):k('Websites linking to you',num(B?.sum?.referringDomains),B?`${num(B.sum.backlinks)} links · rank ${num(B.sum.rank)}`:'',['data',{to:'#blD'}])}
    ${has('locations')&&BR.length?k(`${LOCS} on page 1`,`${br.filter(b=>b.t10).length}<small style="display:inline;font-size:16px"> / ${BR.length}</small>`,'with a top-10 keyword',['branches',{}]):k('Keywords tracked',num(S.ks.length),`of ${num(kwCap())} on your plan`,['rankings',{band:''}])}
    ${!has('tech')?k('Site health',lockTag('tech'))+k('Mobile speed',lockTag('tech')):k('Site health',as?.health!=null?as.health+'%':'—',as?`${as.warnPages} of ${as.n} pages need a fix`:'',['tech',{to:'#techIss'}])
    +k('Mobile speed',as?.mob!=null?as.mob+'/100':'—',as?`desktop ${as.dsk}/100`:'',['tech',{to:'#techSpeed'}])}
  </section>
  <section class="ov2">
    ${!has('opps')?lockCard('opps'):`<div class="card"><div class="chh"><h2>Top actions</h2><span class="hint">${done} of ${acts.length} done</span></div>
      ${actionList(open.slice(0,6))}
      <button data-tab="opps">See the full action plan (${acts.length})</button>
    </div>`}
    <div class="side2">
      ${has('locations')&&BR.length?`<div class="card"><div class="chh"><h3>${esc(LOC)} leaderboard</h3><button class="sm ghost" data-tab="branches">All ${BR.length}</button></div>
        <div class="lb">${br.slice(0,10).map((b,i)=>`<button class="lbr" data-br="${esc(b.s)}"><span class="lbn">${i+1}</span><span class="grow"><b>${esc(b.n)}</b><i style="width:${b.cl/bmax*100}%"></i></span><span class="n">${num(b.cl)}<small>visits/mo</small></span></button>`).join('')}</div>
        <p class="note">Estimated monthly visits from the tracked keywords each ${esc(LOC.toLowerCase())} page ranks for.</p></div>`:''}
      ${has('tech')?`<div class="card"><div class="chh"><h3>Scores</h3><button class="sm ghost" data-tab="tech">Technical SEO</button></div><div class="rings"><div ${goA('tech',{to:'#techIss'})}>${ring(as?.health,'Site health')}</div><div ${goA('tech',{to:'#techSpeed'})}>${ring(as?.mob,'Mobile speed')}</div><div ${goA('tech',{to:'#techSpeed'})}>${ring(as?.dsk,'Desktop speed')}</div><div ${goA('tech',{to:'#techSpeed'})}>${ring(as?Math.round((lhOf('/','mobile')?.s??0)):null,'SEO basics')}</div></div></div>`:lockCard('tech',true)}
    </div>
  </section>
  ${has('services')&&SV.length?`<section class="card"><div class="chh"><h3>${esc(P().svcLabel||'Services')} at a glance</h3><button class="sm ghost" data-tab="services">Services</button></div>
    <div class="svs">${serviceRows(S).map(s=>`<button class="svb" data-sv="${esc(s.k)}">${icon(s.k)}<span>${esc(s.n)}</span><small>${s.best==null?'<span class="down">No ranking yet</span>':`Best #${f1(s.best)} · ${s.ks.length} kw`}</small></button>`).join('')}</div>
  </section>`:''}
  <section class="card"><h3 style="margin-bottom:8px">Where this data comes from</h3>
    <ul class="fresh">
      <li ${goA('rankings',{band:''})}><b>Keyword rankings</b><span>OpenSEO ranking database, ${p.rkAt?ago(p.rkAt):'not imported yet'}</span></li>
      <li ${goA('tech',{})}><b>Technical audit</b><span>${A()?`${num(A().crawled)} pages crawled, ${esc(String(A().done||'').slice(0,10))||ago(A().at)}`:'No audit yet'}</span></li>
      <li ${goA('data',{to:'#blD'})}><b>Backlinks</b><span>${B?ago(B.at):'Not checked'}</span></li>
      
      <li ${goA('gsc',{})}><b>Search Console</b><span>${p.gscAt&&!p.gscNone?'Synced '+ago(p.gscAt):`Not connected${p.gscUrl?linkOut(p.gscUrl,'Connect'):''}`}</span></li>
      <li ${goA(has('links')?'ga':'plan',{})}><b>Google Analytics</b><span>${has('links')?'Open the dashboard':'Growth and Enterprise'}</span></li>
    </ul>
  </section>`;
}

/* ---------- opportunities ---------- */
function renderOpps(){
  const p=P(),S=stats(),acts=actions();
  const sd=S.ks.map(k=>({k,c:S.inf.get(k).cur,g:gainOf(k,S.inf.get(k).cur)})).filter(x=>x.g>0||(x.c>3&&x.c<=20)).sort((x,y)=>y.g-x.g);
  const sv=serviceRows(S),br=branchRows(S);
  const f=ui.af||'open';
  const list=acts.filter(a=>f==='all'||(f==='open'?a.s!=='done':a.s===f));
  $('#v-opps').innerHTML=`
  <section><div class="chh"><h2>Action plan</h2><div class="chips">${[['open','Open'],['doing','In progress'],['done','Done'],['all','All']].map(([v,l])=>`<button class="chip" data-af="${v}" aria-pressed="${f===v}">${l} <small>${v==='all'?acts.length:v==='open'?acts.filter(a=>a.s!=='done').length:acts.filter(a=>a.s===v).length}</small></button>`).join('')}</div></div>
  <p class="note" style="margin:0 0 12px">Built from the rankings, audit and backlinks data. Set each one’s status as you go${RO?' (view only for you)':''}.</p>
  ${list.length?actionList(list):'<p class="hint">Nothing here.</p>'}</section>
  <section><div class="chh"><h2>${sd.length} keywords within reach of the top 3</h2><button class="sm" data-act="copyOpps">Copy as CSV</button></div>
  <p class="note" style="margin:0 0 10px">Positions 4–20, ranked by the extra monthly visits a top-3 position would bring (search volume × the click-through-rate difference).</p>
  <div class="scroll"><table class="stack" id="oppTable"><thead><tr><th>Keyword</th><th class="n">Now</th><th class="n">Searches / mo</th><th class="n">Extra visits at #3</th><th>Ranking page</th>${has('locations')&&BR.length?`<th>${esc(LOC)}</th>`:''}</tr></thead><tbody>
  ${sd.map(({k,c,g})=>`<tr data-k="${esc(k.id)}" tabindex="0"><td class="kw">${esc(k.kw)}</td><td class="n pos">${posTxt(c)}</td><td class="n">${num(k.vol)}</td><td class="n"><b class="up">+${num(g)}</b></td><td class="sub">${esc(k.url||'—')}${isLegacy(k.url)?' <span class="sev sev-w">old address</span>':''}</td>${has('locations')&&BR.length?`<td>${esc(BRN[brOf(k.url)]||'—')}</td>`:''}</tr>`).join('')}
  </tbody></table></div></section>
  <section class="grid2">
   ${has('services')&&SV.length?`<div class="card"><h3 style="margin-bottom:8px">${esc(P().svcLabel||'Service')} gaps</h3><p class="note" style="margin:0 0 8px">Services with no keyword in the top 20.</p>
   <ul class="plain">${sv.filter(s=>!s.ks.some(x=>{const c=S.inf.get(x).cur;return c!=null&&c<=20})).map(s=>`<li>${icon(s.k)}<span class="grow"><b>${esc(s.n)}</b><small class="sub">${s.ks.length?`${s.ks.length} keyword${s.ks.length===1?'':'s'}, best #${f1(s.best)}`:'No tracked keywords'}</small></span><a href="${esc(siteUrl(svPath(s.slug)))}" target="_blank" rel="noopener" class="sm">Page</a></li>`).join('')||'<li>None</li>'}</ul></div>`:''}
   ${has('locations')&&BR.length?`<div class="card"><h3 style="margin-bottom:8px">${esc(LOCS)} with no page-1 keyword</h3><p class="note" style="margin:0 0 8px">Local pages that don’t yet rank in the top 10 for a tracked keyword.</p>
   <ul class="plain">${br.filter(b=>b.t10===0).map(b=>`<li><span class="grow"><button class="linkb" data-br="${esc(b.s)}">${esc(b.n)}</button><small class="sub">${b.ks.length?`${b.ks.length} keyword${b.ks.length===1?'':'s'}, best #${f1(b.best)}`:'No tracked keywords'}</small></span></li>`).join('')||'<li>None</li>'}</ul></div>`:''}
  </section>`;
}

/* ---------- branches ---------- */
function renderBranches(){
  const br=branchRows(),p=P();
  if(!BR.length){$('#v-branches').innerHTML=`<section class="card"><h2>No ${esc(LOCS.toLowerCase())} set up yet</h2><p class="hint">If ${esc(p.name)} has several ${esc(LOCS.toLowerCase())}, branches or areas with their own pages, list them in the account settings. Each one then gets its own rankings, page health and report.</p>${RO?'':'<button class="pri" data-act="acct">Add '+esc(LOCS.toLowerCase())+'</button>'}</section>`;return}
  const tot=br.reduce((s,b)=>s+b.cl,0);
  // Summary boxes filter the table; column headings sort it
  const BF={t10:['With a page-1 keyword',b=>b.t10>0],none:['No page-1 keyword',b=>!b.t10],legacy:['Old address still ranking',b=>!!b.legacy],alt:['Images missing alt text',b=>(b.pg?.alt||0)>0]};
  const f=BF[ui.brf]?ui.brf:'',sk=String(ui.brs||'').replace('-',''),dir=String(ui.brs||'').startsWith('-')?-1:1;
  const SK={n:b=>b.n.toLowerCase(),kw:b=>-b.ks.length,t10:b=>-b.t10,best:b=>b.best??999,cl:b=>-b.cl,w:b=>-(b.pg?.w??-1),alt:b=>-(b.pg?.alt??-1)};
  let rows=f?br.filter(BF[f][1]):br;
  if(SK[sk])rows=[...rows].sort((x,y)=>{const a=SK[sk](x),c=SK[sk](y);return(a<c?-1:a>c?1:0)*dir});
  const th=(k,l,cl='')=>`<th${cl?` class="${cl}"`:''} aria-sort="${sk===k?(dir>0?'ascending':'descending'):'none'}"><button type="button" class="thb" data-act="brSort" data-k="${k}">${l}<span aria-hidden="true">${sk===k?(dir>0?' ▲':' ▼'):''}</span></button></th>`;
  $('#v-branches').innerHTML=`
  <section><div class="chh"><h2>${BR.length} ${esc(LOC.toLowerCase())} pages, ${br.filter(b=>b.t10).length} with page-1 rankings</h2><button class="sm" data-act="copyBr">Copy as CSV</button></div>
  <p class="note" style="margin:0 0 12px">Each ${esc(LOC.toLowerCase())}’s page, the tracked keywords it ranks for and its audit results. Select one for its keywords and page detail; select a box or heading to filter or sort.</p>
  <div class="kpis k4">${Object.entries(BF).map(([k,[l,fn]])=>`<button type="button" class="kpi go${f===k?' on':''}" data-act="brF" data-v="${k}" aria-pressed="${f===k}"><span>${l}</span><b>${br.filter(fn).length}</b><small>${f===k?'Showing these · select again for all':'Show these'}</small></button>`).join('')}</div>
  ${f?`<p class="hint" style="margin:-6px 0 10px">Showing ${rows.length} of ${br.length} · <button type="button" class="linkb" data-act="brF" data-v="${f}">Show all</button></p>`:''}
  <div class="scroll"><table class="stack" id="brTable"><thead><tr>${th('n',esc(LOC))}${th('kw','Keywords','n')}${th('t10','Top 10','n')}${th('best','Best','n')}${th('cl','Est. visits / mo','n')}<th>Top keyword</th>${th('w','Words','n')}${th('alt','Images no alt','n')}</tr></thead><tbody>
  ${rows.map(b=>`<tr data-br="${esc(b.s)}" tabindex="0"><td><b>${esc(b.n)}</b><div class="sub">${esc(brPath(b.s))}${b.legacy?' · <span class="sev sev-w">old address ranking</span>':''}</div></td><td class="n">${b.ks.length}</td><td class="n">${b.t10}</td><td class="n pos">${b.best==null?'—':f1(b.best)}</td><td class="n">${num(b.cl)}${tot?`<div class="sub">${Math.round(b.cl/tot*100)}%</div>`:''}</td><td class="sub">${b.top?`${esc(b.top.kw)} (#${f1(S1(b.top))})`:'—'}</td><td class="n">${num(b.pg?.w)}</td><td class="n">${b.pg?(b.pg.alt?`<span class="down">${b.pg.alt}</span>/${b.pg.img}`:'0'):'—'}</td></tr>`).join('')}
  </tbody></table></div></section>
  ${SOON.length?`<section class="card"><h3 style="margin-bottom:6px">Coming soon</h3><p class="hint" style="margin:0">${SOON.map(([s,n])=>`${esc(n)} (${esc('/'+s+'/')})`).join(' · ')}. Once these open, move them to ${esc(locBase())} pages.</p></section>`:''}`;
}
const S1=k=>kinfo(k).cur;
function brDetail(s){
  const b=branchRows().find(x=>x.s===s);if(!b)return;
  const pg=b.pg,lm=lhOf(brPath(s),'mobile'),ld=lhOf(brPath(s),'desktop'),is=issOf(brPath(s));
  const ks=[...b.ks].sort((x,y)=>(S1(x)??999)-(S1(y)??999));
  openDlg(`${P().name} ${b.n}`,`
  <p style="margin:0"><a href="${esc(siteUrl(brPath(s)))}" target="_blank" rel="noopener">${esc(brPath(s))}</a></p>
  <div class="kpis k4"><div class="kpi"><span>Keywords</span><b>${b.ks.length}</b></div><div class="kpi"><span>Top 10</span><b>${b.t10}</b></div><div class="kpi"><span>Best</span><b>${b.best==null?'—':f1(b.best)}</b></div><div class="kpi"><span>Visits / mo</span><b>${num(b.cl)}</b></div></div>
  ${ks.length?`<div class="scroll"><table><thead><tr><th>Keyword</th><th class="n">Position</th><th class="n">Searches</th></tr></thead><tbody>${ks.map(k=>`<tr data-k="${esc(k.id)}" tabindex="0"><td>${esc(k.kw)}${isLegacy(k.url)?` <span class="sev sev-w">${esc(k.url)}</span>`:''}</td><td class="n pos">${posTxt(S1(k))}</td><td class="n">${num(k.vol)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="hint">No tracked keywords land on this page yet.</p>'}
  <h3>Page health</h3>
  ${pg?`<ul class="stats"><li>Title <b class="sub" style="font-size:13px">${esc(pg.t)} (${pg.t.length})</b></li><li>Words <b>${num(pg.w)}</b></li><li>Meta description <b>${pg.md.length} chars</b></li><li>Images without alt <b class="${pg.alt?'down':''}">${pg.alt}/${pg.img}</b></li><li>Server response <b>${sec(pg.ms)}</b></li><li>Internal links <b>${num(pg.lk)}</b></li>${lm?`<li>Mobile speed ${scoreTag(lm.p)}</li><li>Desktop speed ${scoreTag(ld?.p)}</li><li>Mobile LCP <b>${sec(lm.lcp)}</b></li><li>Accessibility ${scoreTag(lm.a)}</li>`:''}</ul>${is.length?`<p class="hint">${is.map(i=>esc(A().ttl[i.t]||i.t)).join(' · ')}</p>`:''}`:'<p class="hint">Not in the latest audit sample.</p>'}
  <div class="row"><button type="button" class="sm" data-act="brKw" data-s="${esc(s)}">Show in keyword list</button>${has('tech')&&A()?`<button type="button" class="sm" ${goA('tech',{to:'#techPages',tq:brPath(s)})}>Page in the technical audit</button>`:''}${has('opps')?`<button type="button" class="sm ghost" ${goA('opps',{to:'#oppTable'})}>Opportunities</button>`:''}</div>`,null);
}
/* ---------- services ---------- */
function renderServices(){
  const S=stats(),sv=serviceRows(S),p=P();
  if(!SV.length){$('#v-services').innerHTML=`<section class="card"><h2>No services or products set up yet</h2><p class="hint">List what ${esc(p.name)} sells, the words people use when they search for each one, and the page for it. Keywords are then grouped by service so you can see which ones rank and which have gaps.</p>${RO?'':'<button class="pri" data-act="acct">Add services</button>'}</section>`;return}
  $('#v-services').innerHTML=`
  <section><div class="chh"><h2>${sv.filter(s=>s.best!=null&&s.best<=10).length} of ${sv.length} ${esc((p.svcLabel||'Services').toLowerCase())} rank on page 1</h2></div>
  <p class="note" style="margin:0 0 14px">Keywords are matched to a service by what they mention (the search words set for each in the account settings) or by landing on its page.</p>
  <div class="svg">${sv.map(s=>`<button class="svc" data-sv="${esc(s.k)}">
    <div class="svh">${icon(s.k)}<div><b>${esc(s.n)}</b><small class="sub">${esc(svPath(s.slug))}</small></div></div>
    <ul class="mini"><li><span>Keywords</span><b>${s.ks.length}</b></li><li><span>Best</span><b>${s.best==null?'—':'#'+f1(s.best)}</b></li><li><span>Searches / mo</span><b>${num(s.vol)}</b></li></ul>
    ${s.best==null||s.best>20?'<span class="sev sev-w">Gap: no top-20 keyword</span>':s.t10?'<span class="sev sev-g">On page 1</span>':'<span class="sev sev-i">Page 2</span>'}
    ${s.iss.filter(i=>i.s!=='info').map(i=>`<span class="sev sev-w">${esc(A().ttl[i.t]||i.t)}</span>`).join('')}
  </button>`).join('')}</div></section>`;
}
function svDetail(key){
  const S=stats(),s=serviceRows(S).find(x=>x.k===key);if(!s)return;
  const ks=[...s.ks].sort((x,y)=>(S.inf.get(x).cur??999)-(S.inf.get(y).cur??999));
  const pg=s.pg,lm=lhOf(svPath(s.slug),'mobile');
  openDlg(s.n,`<div class="svh">${icon(s.k)}<a href="${esc(siteUrl(svPath(s.slug)))}" target="_blank" rel="noopener">${esc(svPath(s.slug))}</a></div>
  ${ks.length?`<div class="scroll"><table><thead><tr><th>Keyword</th><th class="n">Position</th><th class="n">Searches</th><th>Page</th></tr></thead><tbody>${ks.map(k=>`<tr data-k="${esc(k.id)}" tabindex="0"><td>${esc(k.kw)}</td><td class="n pos">${posTxt(S.inf.get(k).cur)}</td><td class="n">${num(k.vol)}</td><td class="sub">${esc(k.url||'')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="hint">No tracked keywords for this service yet. Import more rankings, or add target keywords like “'+esc(s.n.toLowerCase())+' near me” by hand.</p>'}
  ${pg?`<h3>Service page</h3><ul class="stats"><li>Words <b>${num(pg.w)}</b></li><li>H1 headings <b class="${pg.h1!==1?'down':''}">${pg.h1}</b></li><li>Meta description <b>${pg.md.length} chars</b></li><li>Server response <b>${sec(pg.ms)}</b></li>${lm?`<li>Mobile speed ${scoreTag(lm.p)}</li><li>Mobile LCP <b>${sec(lm.lcp)}</b></li>`:''}</ul>`:'<p class="hint">This page wasn’t in the latest audit sample of 50 pages.</p>'}
  <p class="hint">Idea: add a “${esc(s.n)} in [town]” section to each branch page, linking here, to rank locally for this service.</p>`,null);
}

/* ---------- technical SEO ---------- */
function renderTech(){
  const a=A(),as=auditStats(),conn=!!(mcp&&P().oseo);
  const btns=conn&&!RO?`<div class="row"><button class="sm" data-act="auRefresh">Refresh from OpenSEO</button><button class="sm" data-act="auRun">Run a new audit</button></div>`:'';
  if(!a){$('#v-tech').innerHTML=`<section class="card"><h2>No audit yet</h2><p class="hint">Run a site audit to check every page for SEO problems and test speed with Lighthouse.</p>${btns}</section>`;return}
  const q=(ui.tq||'').toLowerCase();
  const pages=(a.pages||[]).filter(x=>!q||(x.u+' '+x.t).toLowerCase().includes(q));
  const lhp=[...new Set((a.lh||[]).map(x=>x.u))];
  const sum=[...(a.sum||[])].sort((x,y)=>(x.s==='info')-(y.s==='info')||y.n-x.n);
  $('#v-tech').innerHTML=`
  <section><div class="chh"><h2>${as.health}% of crawled pages have no warnings</h2>${btns}</div>
  <p class="note" style="margin:0 0 12px">Audit of ${num(a.crawled)} pages${a.done?` on ${esc(new Date(a.done).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}))}`:''}${a.stop==='crawl-page-limit'?' (stopped at the free plan’s 50-page limit)':''}.${linkOut(a.link,'Open in OpenSEO')}</p>
  <div class="kpis"><button type="button" class="kpi go" ${goA('tech',{to:'#techPages'})}><span>Pages crawled</span><b>${num(a.crawled)}</b><em class="goa" aria-hidden="true">→</em></button><button type="button" class="kpi go" ${goA('tech',{to:'#techIss'})}><span>Warnings</span><b>${num(as.warn)}</b><em class="goa" aria-hidden="true">→</em></button><button type="button" class="kpi go" ${goA('tech',{to:'#techIss'})}><span>Notices</span><b>${num(as.info)}</b><em class="goa" aria-hidden="true">→</em></button><button type="button" class="kpi go" ${goA('tech',{to:'#techSpeed'})}><span>Mobile speed avg.</span><b>${as.mob??'—'}</b><em class="goa" aria-hidden="true">→</em></button><button type="button" class="kpi go" ${goA('tech',{to:'#techSpeed'})}><span>Desktop speed avg.</span><b>${as.dsk??'—'}</b><em class="goa" aria-hidden="true">→</em></button><div class="kpi"><span>Homepage response</span><b>${sec(pageOf('/')?.ms)}</b></div></div></section>
  <section id="techIss"><h3 style="margin-bottom:8px">Issues to fix</h3><div class="iss">${sum.map(s=>{const rows=(a.iss||[]).filter(i=>i.t===s.t);return`<details><summary>${sevTag(s.s)}<b class="grow">${esc(s.ti)}</b><span class="cnt">${s.n} page${s.n===1?'':'s'}</span></summary>
    <div class="fix"><b>How to fix:</b> ${esc(a.fix?.[s.t]||'')}</div>
    <ul class="urls">${rows.map(i=>`<li>${kwLink(i.u)}${i.d?` <span class="sub">${esc(detTxt(i.d))}</span>`:''}</li>`).join('')}</ul></details>`}).join('')}</div></section>
  ${as.dup.length?`<section class="card warnc"><h3 style="margin-bottom:6px">${as.dup.length} pages share a recycled web address</h3><p class="hint" style="margin:0 0 8px">These pages were made by copying another page, so their address ends in “-2” and doesn’t describe what’s on them.</p><div class="scroll">${tbl([['Address',r=>`<span class="sub">${esc(r.u)}</span>`],['Actual title',r=>esc(r.t||pageOf(r.u)?.t||'')]],as.dup,'')}</div></section>`:''}
  ${lhp.length?`<section id="techSpeed"><h3 style="margin-bottom:8px">Speed and Core Web Vitals (Lighthouse)</h3><div class="scroll"><table class="stack"><thead><tr><th>Page</th><th class="n">Mobile</th><th class="n">Desktop</th><th class="n">Accessibility</th><th class="n">Best practice</th><th class="n">SEO</th><th class="n">Mobile LCP</th><th class="n">Server (TTFB)</th></tr></thead><tbody>
  ${lhp.map(u=>{const m=lhOf(u,'mobile')||{},d=lhOf(u,'desktop')||{};return`<tr style="cursor:default"><td class="sub">${kwLink(u)}</td><td class="n">${scoreTag(m.p)}</td><td class="n">${scoreTag(d.p)}</td><td class="n">${scoreTag(m.a)}</td><td class="n">${scoreTag(m.bp)}</td><td class="n">${scoreTag(m.s)}</td><td class="n ${m.lcp>4000?'down':''}">${sec(m.lcp)}</td><td class="n ${m.ttfb>1800?'down':''}">${sec(m.ttfb)}</td></tr>`}).join('')}
  </tbody></table></div><p class="note">Scores 90+ are good, 50–89 need work, under 50 are poor. LCP is how long the main content takes to appear; Google’s target is 2.5 s.</p></section>`:''}
  <section id="techPages"><div class="tools"><h3 class="grow">All crawled pages (${(a.pages||[]).length})</h3><input id="techQ" type="search" placeholder="Filter pages" value="${esc(ui.tq||'')}" aria-label="Filter pages"></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Page</th><th class="n">Status</th><th class="n">Title length</th><th class="n">Meta length</th><th class="n">H1</th><th class="n">Words</th><th class="n">No alt</th><th class="n">Response</th></tr></thead><tbody>
  ${pages.map(x=>`<tr style="cursor:default"><td><div class="sub">${kwLink(x.u)}</div><div style="font-size:14px">${esc(x.t)}</div></td><td class="n">${x.st}</td><td class="n ${x.t.length>60?'down':''}">${x.t.length}</td><td class="n ${!x.md||x.md.length>160||x.md.length<70?'down':''}">${x.md.length||'none'}</td><td class="n ${x.h1!==1?'down':''}">${x.h1}</td><td class="n">${num(x.w)}</td><td class="n ${x.alt?'down':''}">${x.alt}</td><td class="n ${x.ms>1500?'down':''}">${sec(x.ms)}</td></tr>`).join('')}
  </tbody></table></div></section>`;
}
function detTxt(d){
  if(d.imagesMissingAlt!=null)return`${d.imagesMissingAlt} of ${d.imagesTotal} images`;
  if(d.h1Count!=null)return`${d.h1Count} H1s`;
  if(d.responseTimeMs!=null)return sec(d.responseTimeMs);
  if(d.title)return`${d.length} chars: “${d.title}”`;
  if(d.description)return`${d.length} chars`;
  return'';
}
async function auRefresh(silent){
  const p=P();if(!mcp||!p?.oseo)return;
  if(!silent)toast('Fetching the latest audit…');
  try{
    const c=(t,x={})=>mcp.callTool('OpenSEO',t,{projectId:p.oseo.id,...x},{cache:false}).then(r=>r.payload);
    const st=await c('get_audit_status');const S=st?.status;
    if(!S)throw{message:st?.error?.message||'No audit found for this site yet.'};
    if(S.status!=='completed'){toast(`Audit ${S.status==='failed'?'failed':'still running'}: ${S.pagesCrawled||0} of ${S.pagesTotal||'?'} pages${S.lighthouseTotal?`, Lighthouse ${S.lighthouseCompleted}/${S.lighthouseTotal}`:''}`);if(S.status!=='failed'&&S.status!=='refused')setTimeout(()=>auRefresh(true),45000);return}
    if(A()?.auditId===S.id&&silent!=='force'){if(!silent)toast('Already showing the latest audit');return}
    const[iss,pg,lh]=await Promise.all([c('get_audit_issues',{auditId:S.id,limit:400}),c('get_audit_pages',{auditId:S.id,limit:1000}),c('get_audit_lighthouse',{auditId:S.id})]);
    const pas=auditStats();const snap=compactAudit(st,iss,pg,lh,null);snap.map=A()?.map;snap.pw=pas?.warn??null;snap.pd=today();
    snap.id=aid();docs[aid()]=snap;save(aid());render();toast('Audit updated');
  }catch(e){toast(errText(e))}
}
function auRun(){
  const p=P();
  openDlg('Run a new site audit',`<p style="margin:0">Crawls up to 50 pages of <b>${esc(p.domain)}</b>, checks each for SEO problems and runs Lighthouse speed tests on a sample. It takes a few minutes; this page picks up the results when it’s done.</p><p class="hint" style="margin:0">Uses about 40 OpenSEO credits.</p>`,()=>{(async()=>{
    try{const r=(await mcp.callTool('OpenSEO','run_site_audit',{projectId:p.oseo.id,url:'https://'+p.domain+'/',maxPages:50,runLighthouse:true},{cache:false})).payload;
      if(r?.error)throw{message:r.error.message||String(r.error)};toast('Audit started. Results in a few minutes.');setTimeout(()=>auRefresh(true),60000)}catch(e){toast(errText(e))}
  })()},'Run audit (uses credits)');
}
