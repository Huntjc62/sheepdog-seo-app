/* standalone (Supabase) version: who is signed in and what they may do. Inert on the Claude page. */
const ROLES={admin:['Admin','Everything, including users, plans and every website'],manager:['Manager','Runs the websites they’re given: settings, keywords and paid checks'],editor:['Editor','Works on keywords, groups and notes; no paid checks unless allowed'],viewer:['Viewer','Read-only dashboards and reports, for example a client']};
const PERM_N={spend_credits:['Use plan usage','Rank checks, research, briefs, SERP and competitor checks'],edit_settings:['Change account settings','Name, domain, services, locations, branding and the OpenSEO link'],edit_keywords:['Edit keywords and notes','Keywords, groups, timeline notes and tasks'],download_reports:['Download reports','PDFs and CSV files'],add_websites:['Add websites','Create new websites of their own'],see_plan:['See plan and usage','The Plans page and usage meters']};
const sdOn=()=>!!window.SD?.profile;
const can=n=>!sdOn()||SD.perm(n);
const isAdm=()=>sdOn()&&SD.isAdmin;
/* ---------- Sheepdog SEO: plans, accounts, demo ---------- */
const DEMO_PID='p_heritage';
const FEAT={
  opps:['Action plan & opportunities','A prioritised to-do list built from rankings, audits and backlinks, and the keywords closest to the top 3.'],
  groups:['Keyword groups & share of voice','Group keywords by service, place or theme and see your share of the clicks against competitors.'],
  research:['Keyword research','Ideas around any topic with monthly searches, difficulty, intent and cost per click.'],
  content:['Content brief & page grader','Score a page out of 100 against the pages ranking in the top 10, with a brief for improving it.'],
  rt_city:['Rank tracking by town or city','Track positions in a specific town or city as well as nationally.'],
  serp:['SERP analyser','See every place your pages show up in Google’s top 10, 25, 50 or 100 for a search, and who else is there.'],
  comps:['Competitor tracking','See who ranks for your keywords, follow your main rivals and compare keyword by keyword.'],
  services:['Services & products','Group keywords by what the business sells, see which services rank and where the gaps are.'],
  tech:['Technical SEO audits','Crawl the site for SEO problems, test speed with Lighthouse and get a fix for every issue.'],
  links:['Backlinks & Google Analytics','Referring domains, backlink trends and organic visitors from Google Analytics.'],
  rpt_full:['Monthly SEO report','The full branded PDF: key figures, actions, opportunities, technical health, backlinks and rankings.'],
  rpt_tech:['Technical audit report','A PDF of site health, every issue and speed scores.'],
  rpt_actions:['Action plan report','The prioritised to-do list as a PDF, for meetings and hand-overs.'],
  cobrand:['Your logo on reports','Put your business logo on the report cover.'],
  locations:['Multi-location tracking','Branches, stores or service areas, each with its own rankings, page health and leaderboard.'],
  rpt_branch:['Location reports','A one-location PDF to send to a branch manager or franchisee.'],
  whitelabel:['Reports in your own brand','Your logo, colours and footer throughout, with a small Sheepdog SEO mark in the corner.'],
};
const BASEF=[['Overview dashboard','Visibility headline, key figures and data freshness.'],['Keyword tracking','Positions over time, filters, charts, CSV import and export.'],['Search Console sync','Free daily positions, clicks and impressions through OpenSEO.'],['Keyword rankings report','A branded PDF of every tracked keyword.'],['Daily rank tracking','Exact Google positions on desktop and mobile, checked on a schedule (uses your monthly usage).'],['Pages & cannibalisation','Every ranking page with its keywords, and where your own pages compete for the same search.'],['Timeline notes & CSV downloads','Mark site changes on every chart and download any table.'],['Ranking alerts','Drops, wins and lost keywords flagged after every check.'],['Weekly digest','A one-page summary of the week, ready to email.']];
const EXTRA='£45';
const TIERS={
  starter:{n:'Starter',p:79,comps:0,tag:'For a local business starting out on Google',sites:1,kw:100,rtc:15000,f:[]},
  growth:{n:'Growth',p:129,comps:3,rec:1,tag:'For a business ready to grow its search traffic',sites:2,kw:1000,rtc:40000,f:['opps','comps','serp','groups','research','content','rt_city','services','tech','links','rpt_full','rpt_tech','rpt_actions','cobrand']},
  enterprise:{n:'Enterprise',p:199,comps:5,tag:'For a business with several branches or locations',sites:5,kw:5000,rtc:65000,f:['opps','comps','serp','groups','research','content','rt_city','services','tech','links','rpt_full','rpt_tech','rpt_actions','cobrand','locations','rpt_branch','whitelabel']},
  agency:{n:'Agency',comps:10,tag:'For agencies running SEO for client businesses',sites:Infinity,kw:5000,rtc:140000,custom:true,f:['opps','comps','serp','groups','research','content','rt_city','services','tech','links','rpt_full','rpt_tech','rpt_actions','cobrand','locations','rpt_branch','whitelabel'],
    more:['Everything in Enterprise','Unlimited client websites','Reports in each client’s own brand','Set-up help from the Sheepdog Marketing team','Pricing built around your client list']},
};
const TORD=['starter','growth','enterprise'];
const gbp=n=>'£'+n.toLocaleString('en-GB');
const yearly=t=>TIERS[t].p*10;
const comp=()=>!!docs.s_plan?.comp; // complimentary: set by an admin, no charge
const monthly=()=>myPlan()==='agency'?null:comp()?0:TIERS[myPlan()].p+45*extras();
let DEMO=new Set(),RO_OWN=false,RO_DEMO=true,CD=null,DBH=null,UID=null,GRANT=null,MYENQ=null,ENQS=null,GRANTS=null;
try{DEMO=new Set(JSON.parse(localStorage.getItem('sheepdog-seo-v1')||'{}').dm||[])}catch(e){}
const isDemo=()=>ui.pid===DEMO_PID;
const isDemoDoc=id=>DEMO.has(id)||id===DEMO_PID||id==='a_audit'||docs[id]?.pid===DEMO_PID;
const docRO=id=>isDemoDoc(id)?RO_DEMO:RO_OWN;
const colFor=id=>isDemoDoc(id)?CD:C;
const AGENCY_ON=false; // Agency plan hidden for now: set to true to bring back the plan, enquiries and grants
const myPlan=()=>GRANT&&AGENCY_ON?'agency':TORD.includes(docs.s_plan?.plan)?docs.s_plan.plan:'starter';
const extras=()=>Math.max(0,Math.min(50,+docs.s_plan?.extra||0));
const tier=()=>isDemo()?(TORD.includes(ui.dtier)?ui.dtier:'enterprise'):myPlan();
const has=f=>TIERS[tier()].f.includes(f);
const need=f=>TORD.find(t=>TIERS[t].f.includes(f))||'growth';
const kwCap=()=>TIERS[tier()].kw;
const siteCap=()=>myPlan()==='agency'?Infinity:TIERS[myPlan()].sites+extras();
const mainId=()=>{const m=docs.s_plan?.main;return m&&docs[m]&&m!==DEMO_PID?m:null};
const myProjects=()=>{const m=mainId();return projects().filter(p=>p.id!==DEMO_PID).sort((a,b)=>(b.id===m)-(a.id===m))};
const TABF={ga:'links',opps:'opps',improve:'opps',comps:'comps',serp:'serp',groups:'groups',research:'research',content:'content',branches:'locations',services:'services',tech:'tech'};
const LOCKI='<svg class="lki" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="3" y="7" width="10" height="7.5" rx="1.6" fill="currentColor"/></svg>';
const lockTag=f=>`<span class="lkt">${LOCKI}${esc(TIERS[need(f)].n)}</span>`;
function lockCard(f,small){
  const t=need(f);
  return`<div class="card lkc"><div class="chh"><h3>${LOCKI} ${esc(FEAT[f][0])}</h3>${lockTag(f)}</div><p class="hint">${esc(FEAT[f][1])}</p>${small?'':`<p class="hint" style="margin-top:0">Part of the ${esc(TIERS[t].n)} plan${t==='growth'?' and above':''}.</p>`}<div class="row">${upBtn(t)}<button class="sm ghost" data-tab="plan">Compare plans</button></div></div>`;
}
const upBtn=t=>isDemo()?`<button class="sm pri" data-dtier="${t}">Preview the demo on ${esc(TIERS[t].n)}</button>`:RO_OWN||(sdOn()&&!isAdm())?(billMine()&&billOpen()&&BILL.ready?`<button class="sm pri" data-act="billPick" data-t="${t}">Upgrade to ${esc(TIERS[t].n)}</button>`:''):`<button class="sm pri" data-plan="${t}">Switch to ${esc(TIERS[t].n)}</button>`;
function renderLocked(tab){
  const f=TABF[tab],t=need(f),el=$('#v-'+tab);
  const also=TIERS[t].f.filter(x=>!TIERS[tier()].f.includes(x)&&x!==f).slice(0,5);
  el.innerHTML=`<section class="lockv"><div class="lkh">${LOCKI.replace('width="13" height="13"','width="30" height="30"')}</div>
  <span class="eyebrow">${esc(TIERS[t].n)} plan</span><h2>${esc(FEAT[f][0])}</h2><p>${esc(FEAT[f][1])}</p>
  ${also.length?`<p class="hint">${esc(TIERS[t].n)} also unlocks: ${also.map(x=>esc(FEAT[x][0])).join(' · ')}.</p>`:''}
  <div class="row" style="justify-content:center">${upBtn(t)}<button class="ghost" data-tab="plan">Compare plans</button></div>
  ${isDemo()?'':`<p class="note">You’re on the ${esc(TIERS[tier()].n)} plan.</p>`}</section>`;
}
const SP=()=>docs.s_plan??={id:'s_plan',plan:'starter',extra:0};
function setPlan(t){
  if(t==='agency')return agencyDlg();
  if(!TORD.includes(t))return;if(RO_OWN){toast('View only: ask the owner for Contributor access');return}
  if(GRANT){toast('Your account is on the Agency plan');return}
  const sp=SP();sp.plan=t;sp.at=Date.now();save('s_plan');render();toast(`You’re now on ${TIERS[t].n}`);
}
function addExtra(then){
  if(RO_OWN){toast('View only: ask the owner for Contributor access');return}
  if(sdOn()&&!isAdm()){if(billMine()&&billOpen()&&BILL.ready)return billPick(myPlan(),extras()+1);openDlg('Add another website',`<p style="margin:0">Extra websites are ${EXTRA} a month each. ${billDue()?'Start your subscription first, and choose how many you need.':'Ask Sheepdog Marketing to add one for you.'}</p>`,null);return}
  openDlg('Add another website',`<p style="margin:0">Each extra website is <b>${EXTRA} a month</b> on top of your ${esc(TIERS[myPlan()].n)} plan, with the same features and ${num(TIERS[myPlan()].kw)} keywords.</p><p class="hint">${sdOn()?'This is your own admin account, so nothing is charged.':'Billing isn’t connected in this preview, so nothing is charged yet.'}</p><p class="hint" style="margin:0"${AGENCY_ON?'':' hidden'}>Managing websites for clients? The <button type="button" class="linkb" data-act="agency">Agency plan</button> suits you better.</p>`,()=>{
    const sp=SP();sp.extra=extras()+1;sp.at=Date.now();save('s_plan');render();toast(`Extra website added (${EXTRA}/month)`);if(then)setTimeout(()=>acctDlg(true),300);
  },`Add for ${EXTRA}/month`);
}
function dropExtra(){if(RO_OWN||!extras()||(sdOn()&&!isAdm()))return;if(ownProjects().length>siteCap()-1){toast('Delete a website first, then remove the add-on');return}const sp=SP();sp.extra=extras()-1;save('s_plan');render();toast('Extra website removed')}
function setDemoTier(t){if(!TORD.includes(t))return;ui.dtier=t;saveUi();render();toast(`Showing the demo as ${TIERS[t].n}`)}
/* over-limit accounts are kept but read-only */
// In the standalone version, staff can open other people's websites: only websites you added count against your plan
const ownProjects=()=>myProjects().filter(p=>!window.SD?.uid||!p._own||p._own===SD.uid);
const overLimit=p=>!!p&&p.id!==DEMO_PID&&ownProjects().includes(p)&&ownProjects().indexOf(p)>=siteCap();

/* ---------- agency: enquiries and grants ---------- */
async function loadAgency(){
  if(!AGENCY_ON)return;
  if(!DBH||!UID)return;
  try{const[g,e]=await Promise.all([DBH.collection('grants').doc(UID).get(),DBH.collection('enquiries').doc(UID).get()]);GRANT=g.exists?g.data():null;MYENQ=e.exists?e.data():null}catch(e){}
  if(!RO_DEMO){try{const[a,b]=await Promise.all([DBH.collection('enquiries').get(),DBH.collection('grants').get()]);
    ENQS=a.docs.filter(x=>x.exists).map(x=>({uid:x.id,...x.data()})).sort((x,y)=>(y.at||0)-(x.at||0));GRANTS=new Set(b.docs.filter(x=>x.exists).map(x=>x.id))}catch(e){ENQS=[]}}
  render();
}
function agencyDlg(){
  if(GRANT){toast('You’re on the Agency plan');return}
  if(!DBH||!UID||RO_OWN){openDlg('Agency plan','<p>Agency pricing is set around your client list. Ask the person who shared this page with you to get you in touch with Sheepdog Marketing.</p>',null);return}
  const m=MYENQ||{};
  openDlg('Agency plan: get in touch',`<p style="margin:0">Agency pricing is built around how many clients you manage. Tell us a little about your agency and the Sheepdog Marketing team will be in touch.</p>
  <div class="grid2"><label><span>Your name</span><input name="name" required maxlength="80" value="${esc(m.name||'')}"></label><label><span>Agency</span><input name="agency" required maxlength="100" value="${esc(m.agency||'')}"></label></div>
  <div class="grid2"><label><span>Email</span><input name="email" type="email" required maxlength="120" value="${esc(m.email||'')}"></label><label><span>Phone (optional)</span><input name="phone" type="tel" maxlength="30" value="${esc(m.phone||'')}"></label></div>
  <label><span>How many client websites?</span><select name="clients">${['1–5','6–20','21–50','More than 50'].map(x=>`<option${m.clients===x?' selected':''}>${x}</option>`).join('')}</select></label>
  <label><span>Anything else? (optional)</span><textarea name="msg" rows="3" maxlength="1000">${esc(m.msg||'')}</textarea></label>
  <p class="hint" style="margin:0">Only the Sheepdog Marketing team can read this.</p>`,fd=>{
    const d={uid:UID,name:fd.get('name').trim(),agency:fd.get('agency').trim(),email:fd.get('email').trim(),phone:fd.get('phone').trim(),clients:fd.get('clients'),msg:fd.get('msg').trim(),at:Date.now()};
    DBH.collection('enquiries').doc(UID).set(d).then(()=>{MYENQ=d;if(ENQS)ENQS=[d,...ENQS.filter(x=>x.uid!==UID)];render();toast('Thanks. Sheepdog Marketing will be in touch')}).catch(()=>toast('Couldn’t send that. Try again in a moment.'));
  },MYENQ?'Update enquiry':'Send enquiry');
}
async function setGrant(uid,on){
  if(RO_DEMO||!DBH)return;
  try{if(on)await DBH.collection('grants').doc(uid).set({plan:'agency',at:Date.now()});else await DBH.collection('grants').doc(uid).delete();
    on?GRANTS.add(uid):GRANTS.delete(uid);if(uid===UID)GRANT=on?{plan:'agency'}:null;render();toast(on?'Agency plan given':'Agency plan removed')}
  catch(e){toast('Couldn’t change that just now')}
}

function renderPlan(){
  const cur=tier(),p=P(),own=!isDemo(),n=ownProjects().length,kn=KW().length,cap=siteCap();
  const ALL=AGENCY_ON?[...TORD,'agency']:[...TORD];const AGC=AGENCY_ON;
  const fl=t=>t==='agency'?TIERS.agency.more:[`Rank tracking: about ${num(rtKw(TIERS[t].rtc,'daily'))} keywords daily or ${num(rtKw(TIERS[t].rtc,'weekly'))} weekly`,...(CAPS[t]?[`${CAPS[t].res} keyword research topics and ${CAPS[t].cb} content briefs a month`,`${CAPS[t].serp} SERP checks and ${CAPS[t].cmp} competitor checks a month`]:[]),...BASEF.map(([a])=>a),...TIERS[t].f.map(f=>FEAT[f][0])];
  const lim=t=>t==='agency'?'Unlimited client websites':`${TIERS[t].sites} website${TIERS[t].sites===1?'':'s'} · ${num(TIERS[t].kw)} keywords each`;
  const btn=t=>{
    if(t==='agency'){if(myPlan()==='agency'&&own)return'<span class="cur">Your plan</span>';if(MYENQ)return`<span class="cur">Enquiry sent ${esc(new Date(MYENQ.at).toLocaleDateString('en-GB',{day:'numeric',month:'short'}))}</span><button class="ghost" data-act="agency">Update enquiry</button>`;return'<button class="pri inv" data-act="agency">Get in touch</button>'}
    if(t===cur&&(own&&!billMine()||isDemo()))return`<span class="cur">${isDemo()?'Demo shown as this plan':'Your plan'}</span>`;
    if(isDemo())return`<button data-dtier="${t}">Show demo as ${esc(TIERS[t].n)}</button>`;
    const bb=billBtn(t,cur);if(bb)return bb;if(t===cur)return'<span class="cur">Your plan</span>';if(RO_OWN||GRANT||(sdOn()&&!isAdm()))return'';const up=TORD.indexOf(t)>TORD.indexOf(cur);return`<button class="${up?'pri':''}" data-plan="${t}">${up?'Upgrade':'Switch'} to ${esc(TIERS[t].n)}</button>`};
  const rows=[...BASEF.map(([a,d])=>[a,d,null]),...Object.entries(FEAT).map(([k,[a,d]])=>[a,d,k])];
  $('#v-plan').innerHTML=`
  <section><div class="chh"><h2>${own?`You’re on ${esc(TIERS[myPlan()].n)}`:`Plans for your business`}</h2>${own?`<span class="hint">${n} of ${cap===Infinity?'unlimited':cap} website${cap===1?'':'s'}${extras()&&myPlan()!=="agency"?` (${TIERS[myPlan()].sites} included + ${extras()} extra)`:''}${monthly()!=null?(comp()?' · no charge':` · ${gbp(monthly())} a month`):''} · ${num(kn)} of ${num(TIERS[cur].kw)} keywords on ${esc(p?.name||'this account')}</span>`:''}</div>
  ${own?billCard():''}
  ${own&&!RO_OWN?usageCard():''}
  <p class="note" style="margin:0 0 14px">Every plan is for one business. Starter includes 1 website, Growth 2 and Enterprise 5. Add more websites for ${EXTRA} a month each.</p>
  <div class="tiers${AGC?' t4':''}">${ALL.map(t=>`<div class="tier${t==='agency'?' ag':''}${t===cur&&t!=='agency'&&!GRANT?' on':''}${t==='agency'&&GRANT&&own?' on':''}"><span class="eyebrow">${esc(TIERS[t].n)}</span><p class="hint">${esc(TIERS[t].tag)}</p>${TIERS[t].rec?'<span class="rec">Most popular</span>':''}<div class="price">${t==='agency'?'Custom':gbp(TIERS[t].p)}<small>${t==='agency'?' pricing':' a month'}</small></div><span class="hint">${t==='agency'?'Get in touch for a quote':`or ${gbp(yearly(t))} a year (2 months free)`}</span><b class="lim">${lim(t)}</b>
    <ul>${fl(t).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>${btn(t)}</div>`).join('')}</div>
  <div class="card addon"><div class="grow"><b>Extra websites: ${EXTRA} a month each</b><p class="hint" style="margin:2px 0 0">For a second shop, brand or domain. Each one gets your plan’s features and keyword limit.${own&&extras()?` You have ${extras()} extra website${extras()===1?'':'s'} (${EXTRA} × ${extras()} a month).`:''}</p></div>
    ${own&&!RO_OWN&&myPlan()!=='agency'&&(!sdOn()||isAdm())?`<div class="row">${extras()?'<button class="sm ghost" data-act="dropExtra">Remove one</button>':''}<button class="sm pri" data-act="addExtra">Add a website for ${EXTRA}/month</button></div>`:''}</div>
  ${sdOn()?(isAdm()?'<p class="note">Changes you make to your own plan here are free and take effect straight away. To set a customer’s plan, use the Users page.</p>':''):'<p class="note">Billing isn’t connected in this preview, so plan changes and add-ons take effect straight away and nothing is charged.</p>'}</section>
  <section><h3 style="margin-bottom:8px">Compare plans</h3><div class="scroll"><table class="cmp"><thead><tr><th>Feature</th>${ALL.map(t=>`<th class="c">${esc(TIERS[t].n)}</th>`).join('')}</tr></thead><tbody>
  <tr><td><b>Price a month</b><div class="sub">Or pay yearly and get 2 months free.</div></td>${TORD.map(t=>`<td class="c"><b>${gbp(TIERS[t].p)}</b></td>`).join('')}${AGC?'<td class="c">Custom</td>':''}</tr>
  <tr><td><b>Websites included</b></td>${TORD.map(t=>`<td class="c">${TIERS[t].sites}</td>`).join('')}${AGC?'<td class="c">Unlimited</td>':''}</tr>
  <tr><td><b>Extra websites</b></td>${TORD.map(()=>`<td class="c">${EXTRA}/mo each</td>`).join('')}${AGC?'<td class="c">Included</td>':''}</tr>
  <tr><td><b>Rank tracking a month</b><div class="sub">Keywords checked on desktop and mobile. Shared across your websites; each extra website adds about ${num(rtKw(RT_EXTRA,'daily'))} daily.</div></td>${ALL.map(t=>`<td class="c">${num(rtKw(TIERS[t].rtc,'daily'))} daily<div class="sub">or ${num(rtKw(TIERS[t].rtc,'weekly'))} weekly</div></td>`).join('')}</tr>
${Object.keys(CAP_N).map(k=>`<tr><td><b>${CAP_N[k][0]} a month</b>${k==='res'?`<div class="sub">Shared across your websites; each extra website adds ${CAP_EXTRA.res} topics, ${CAP_EXTRA.cb} briefs, ${CAP_EXTRA.serp} SERP checks and ${CAP_EXTRA.cmp} competitor checks.</div>`:''}</td>${ALL.map(t=>`<td class="c">${CAPS[t]?num(CAPS[t][k]):'–'}</td>`).join('')}</tr>`).join('')}
  <tr><td><b>Keywords per website</b></td>${ALL.map(t=>`<td class="c">${num(TIERS[t].kw)}</td>`).join('')}</tr>
  ${rows.map(([a,d,k])=>`<tr><td><b>${esc(a)}</b><div class="sub">${esc(d)}</div></td>${ALL.map(t=>`<td class="c">${!k||TIERS[t].f.includes(k)?'<span class="yes" aria-label="Included">✓</span>':'<span class="no" aria-label="Not included">–</span>'}</td>`).join('')}</tr>`).join('')}
${AGC?`  <tr><td><b>Client websites and set-up help</b><div class="sub">For agencies managing many businesses.</div></td>${TORD.map(()=>'<td class="c"><span class="no" aria-label="Not included">–</span></td>').join('')}<td class="c"><span class="yes" aria-label="Included">✓</span></td></tr>`:''}
  </tbody></table></div></section>
  ${AGC&&!RO_DEMO?`<section class="card"><div class="chh"><h3>Agency enquiries</h3><span class="hint">Only you and editors see this</span></div>
   ${ENQS==null?'<p class="hint">Loading…</p>':ENQS.length?`<div class="scroll"><table class="stack"><thead><tr><th>Agency</th><th>Contact</th><th>Clients</th><th>Message</th><th>Sent</th><th></th></tr></thead><tbody>${ENQS.map(e=>`<tr style="cursor:default"><td><b>${esc(e.agency||'')}</b></td><td>${esc(e.name||'')}<div class="sub">${esc(e.email||'')}${e.phone?' · '+esc(e.phone):''}</div></td><td>${esc(e.clients||'')}</td><td class="sub">${esc(e.msg||'')}</td><td class="sub">${e.at?esc(new Date(e.at).toLocaleDateString('en-GB')):''}</td><td>${GRANTS?.has(e.uid)?`<button class="sm ghost" data-grant="${esc(e.uid)}" data-on="0">Remove Agency</button>`:`<button class="sm pri" data-grant="${esc(e.uid)}" data-on="1">Give Agency plan</button>`}</td></tr>`).join('')}</tbody></table></div>`:'<p class="hint" style="margin:0">No enquiries yet. When someone clicks “Get in touch” on the Agency plan, their details appear here and you can switch them to Agency once you’ve agreed a price.</p>'}</section>`:''}`;
}

function renderProj(){
  const mine=myProjects(),demo=docs[DEMO_PID];
  const m=mainId();
  $('#proj').innerHTML=`<label class="psel"><span>Account</span><select id="pSel">${mine.length?`<optgroup label="Your accounts">${mine.map(p=>`<option value="${esc(p.id)}"${p.id===ui.pid?' selected':''}>${esc(p.name)}${p.id===m?' (main)':''}${overLimit(p)?' (over plan limit)':''}</option>`).join('')}</optgroup>`:''}${demo?`<optgroup label="Demo"><option value="${DEMO_PID}"${isDemo()?' selected':''}>${esc(demo.name)} (demo)</option></optgroup>`:''}</select></label>
  <div class="row hbtn"><span class="tierb" title="Plan in use for this account">${esc(TIERS[tier()].n)}${isDemo()?' · demo':''}</span></div>`;
}
function updNav(){
  const p=P(),S=p?stats():null,as=p&&has('tech')?auditStats():null;
  const L={users:'Users',alerts:'Alerts',comps:'Competitors',serp:'SERP analyser',rt:'Rank tracker',groups:'Keyword groups',research:'Keyword research',content:'Content brief',pages:'Pages',digest:'Weekly digest',overview:'Overview',opps:'Opportunities',improve:'Improvements',rankings:'Keywords',gsc:'Search Console',ga:'Analytics',branches:LOCS,services:p?.svcLabel||'Services',tech:'Technical SEO',data:'Search & links',reports:'Reports',plan:'Plans'};
  const N={rankings:[S?.ks.length,'keywords tracked'],opps:[S?S.ks.filter(k=>{const c=S.inf.get(k).cur;return c>3&&c<=20}).length:0,'keywords at positions 4–20'],tech:[as?.warnPages,'pages need a fix'],branches:[has('locations')?LOC_N():0,'locations'],alerts:[p?unread():0,'new alerts'],comps:[p?.comp&&has('comps')?cmpPinned().length:0,'competitors followed'],users:[window.WENQ_NEW||0,'new demo requests'],improve:[p&&has('opps')?impOpen():0,'suggestions to do']};
  document.querySelectorAll('#tabs [data-tab]').forEach(b=>{
    const t=b.dataset.tab,lk=TABF[t]&&!has(TABF[t]),[n,w]=N[t]||[],e=b.querySelector('.nb');
    b.querySelector('.l').textContent=L[t];
    if(lk){e.innerHTML=LOCKI;e.className='nb lk';e.title=`Part of the ${TIERS[need(TABF[t])].n} plan`}
    else if(t==='digest'&&dgDue()){e.textContent='Due';e.className='nb hot';e.title='This week’s digest is due'}
    else{e.textContent=n?num(n):'';e.className='nb'+(n?'':' z')+((t==='alerts'||t==='users')&&n?' hot':'');e.title=n?`${num(n)} ${w}`:''}
  });
  $('#sAcct').hidden=!!RO||!can('edit_settings');$('#sNew').hidden=!!RO_OWN||!can('add_websites');
  {const u=$('#tabs [data-tab=users]');if(u)u.hidden=!isAdm();const pl=$('#tabs [data-tab=plan]');if(pl)pl.hidden=!can('see_plan')}
  const own=!isDemo(),cur=tier(),cap=siteCap(),n=ownProjects().length,kn=S?.ks.length||0,kc=TIERS[cur].kw;
  const bar=(v,m)=>`<span class="mt"><i style="width:${m===Infinity?Math.min(100,v*4):Math.min(100,Math.round(v/m*100))}%"></i></span>`;
  $('#sidef').innerHTML=own?`<div class="sfh"><b>${esc(TIERS[cur].n)} plan${comp()?' <span class="sub">· no charge</span>':''}</b>${RO?'':`<button type="button" class="linkb" data-tab="plan">${cur==='enterprise'||cur==='agency'?'Manage':'Upgrade'}</button>`}</div>
    <div class="su"><span>Websites</span><span>${n} of ${cap===Infinity?'unlimited':cap}</span></div>${bar(n,cap)}
    <div class="su"><span>Keywords</span><span>${num(kn)} of ${num(kc)}</span></div>${bar(kn,kc)}${rtMeterSide()}${CAPS[cur]?(()=>{const ks=Object.keys(CAP_N),pc=Math.max(...ks.map(k=>capOf(k)?usedOf(k)/capOf(k):0));const p2=Math.min(100,Math.round(pc*100));return`<div class="su"><span>Research &amp; checks</span><span${pc>=1?' class="lose"':''}>${p2}%</span></div><span class="mt${pc>=1?' over':pc>.85?' warn':''}" title="${ks.map(k=>`${CAP_N[k][0]}: ${usedOf(k)} of ${capOf(k)}`).join(' · ')}"><i style="width:${p2}%"></i></span>`})():''}`
   :`<div class="sfh"><b>Demo account</b></div><p class="hint" style="margin:0 0 8px">Showing ${esc(p?.name||'the demo')} on the ${esc(TIERS[cur].n)} plan.</p>${RO_OWN||!can('add_websites')?'':'<button type="button" class="sm pri" data-act="newAcct" style="width:100%">Add your own website</button>'}`;
  if(sdOn()){const pr=SD.profile;if(!can('see_plan')&&own)$('#sidef').innerHTML='';$('#sidef').insertAdjacentHTML('beforeend',`<div class="sme"><span class="av" aria-hidden="true">${esc((pr.full_name||pr.email||'?').trim()[0].toUpperCase())}</span><span class="grow"><b>${esc(pr.full_name||pr.email)}</b><span class="sub">${esc(ROLES[pr.role]?.[0]||pr.role)}</span></span><button type="button" class="linkb" data-act="signOut">Sign out</button></div>`)}
}
const LOC_N=()=>BR.length;
const navOpen=o=>{document.body.classList.toggle('navo',o);$('#navt').setAttribute('aria-expanded',o);if(o)$('#side [data-tab]')?.focus()};
$('#navt').addEventListener('click',()=>navOpen(!document.body.classList.contains('navo')));
$('#side').addEventListener('click',e=>{if(e.target.closest('[data-tab],[data-act]'))navOpen(false)});
document.querySelector('.scrim').addEventListener('click',()=>navOpen(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('navo')){navOpen(false);$('#navt').focus()}});
$('#sideQf').addEventListener('submit',e=>{e.preventDefault();const v=$('#sideQ').value.trim();ui.q=v;ui.band='';ui.br='';$('#sideQ').value='';navOpen(false);if(ui.tab==='rankings')render();else location.hash='rankings';setTimeout(()=>{const i=$('#kwQ');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},60)});
const slug=s=>String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const HEX=/^#[0-9a-f]{6}$/i;
function acctDlg(isNew){
  if(isNew){
    if(RO_OWN){toast('View only: ask the owner for Contributor access to add websites');return}
    if(ownProjects().length>=siteCap()){if(myPlan()==='agency')return;if(billMine()&&billOpen()&&BILL.ready){openDlg('Website limit reached',`<p style="margin:0">Your ${esc(TIERS[myPlan()].n)} plan includes ${siteCap()} website${siteCap()===1?'':'s'}. Each extra one is ${EXTRA} a month.</p>`,()=>{setTimeout(()=>billPick(myPlan(),extras()+1),50)},'Add a website');return}if(sdOn()&&!isAdm()){openDlg('Website limit reached',`<p style="margin:0">Your ${esc(TIERS[myPlan()].n)} plan includes ${siteCap()} website${siteCap()===1?'':'s'}. Ask your Sheepdog Marketing admin to add another for ${EXTRA} a month.</p>`,null);return}addExtra(true);return}
  }
  const p=isNew?{name:'',domain:'',locs:[],svcs:[],brand:{}}:P();if(!p)return;
  if(!isNew&&docRO(p.id)){toast('View only');return}
  const b=p.brand||{},c=b.c||['#2a2c7a','#0c0d14','#c9a845','#4a86d4'];
  const L=has('locations')||isNew&&TIERS[myPlan()].f.includes('locations'),Sv=isNew?TIERS[myPlan()].f.includes('services'):has('services');
  const cb=isNew?TIERS[myPlan()].f.includes('cobrand'):has('cobrand'),wl=isNew?TIERS[myPlan()].f.includes('whitelabel'):has('whitelabel');
  const locTxt=(p.locs||[]).map(l=>l.n+(l.path?' | '+l.path:'')).join('\n');
  const svTxt=(p.svcs||[]).map(v=>[v.n,v.words??String(v.terms||'').split('|').join(', '),v.path||''].join(' | ').replace(/( \| )+$/,'')).join('\n');
  openDlg(isNew?'Add a website':'Account settings',`
  <div class="grid2"><label><span>Business name</span><input name="name" required value="${esc(p.name)}" placeholder="e.g. Riverside Dental"></label>
  <label><span>Website</span><input name="dom" required value="${esc(p.domain)}" placeholder="example.co.uk"></label></div>${!isNew&&p.id!==mainId()&&p.id!==DEMO_PID?'<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="main"> Make this my main account (it opens first)</label>':''}
  ${isNew?'<p class="hint" style="margin:0">Next, connect it to an OpenSEO project to pull rankings, Search Console data and audits.</p>':''}
  <fieldset class="acf"><legend>${esc(p.svcLabel||'Services')} ${Sv?'':lockTag('services')}</legend>${Sv?`
   <label><span>Call them</span><select name="svl">${['Services','Products','Treatments','Courses','Categories'].map(x=>`<option${(p.svcLabel||'Services')===x?' selected':''}>${x}</option>`).join('')}</select></label>
   <label><span>One per line: name | search words, comma separated | page address</span><textarea name="svcs" rows="5" placeholder="Teeth whitening | whitening, whiten | /teeth-whitening/&#10;Dental implants | implant | /implants/">${esc(svTxt)}</textarea></label>`:'<p class="hint">Group keywords by service on the Growth plan.</p>'}</fieldset>
  <fieldset class="acf"><legend>Locations ${L?'':lockTag('locations')}</legend>${L?`
   <div class="grid2"><label><span>Call them</span><select name="ll">${['Location','Branch','Store','Clinic','Office','Area','Franchise'].map(x=>`<option${(p.locLabel||'Location')===x?' selected':''}>${x}</option>`).join('')}</select></label>
   <label><span>Location pages live under</span><input name="lb" value="${esc(p.locBase||'/locations/')}"></label></div>
   <label><span>One per line: name | page address (optional)</span><textarea name="locs" rows="5" placeholder="Bristol&#10;Bath | /areas/bath/">${esc(locTxt)}</textarea></label>`:'<p class="hint">Track branches, stores or service areas on the Enterprise plan.</p>'}</fieldset>
  <fieldset class="acf"><legend>Report branding ${cb?'':lockTag('cobrand')}</legend><p class="hint" style="margin:0 0 8px">${cb?(wl?'Your logo, colours and footer for reports':'Your logo for reports')+' are set on the Reports page, with a live preview.':'Reports carry Sheepdog SEO branding on Starter. Add your logo on Growth, or your full branding on Enterprise.'}</p>${cb&&!isNew?'<button type="button" class="sm" data-tab="reports">Open report branding</button>':''}</fieldset>
  ${isNew?'':`<div class="card"><b>Delete this website</b><p class="hint">Removes ${esc(p.name)}, its ${KW().length} keywords and saved audit from your account.</p><button type="button" class="del" data-act="delProj">Delete</button></div>`}`,(fd,f)=>{
    const name=fd.get('name').trim(),dom=fd.get('dom').trim().replace(/^https?:\/\//,'').replace(/\/.*$/,'');if(!name||!dom)return false;
    let q=p;
    if(isNew){const id=newProject(name,dom);q=docs[id]}else{q.name=name;q.domain=dom}
    if(Sv&&fd.has('svcs')){q.svcLabel=fd.get('svl');const old=new Map((q.svcs||[]).map(v=>[v.n.toLowerCase(),v]));
      q.svcs=fd.get('svcs').split('\n').map(l=>l.split('|').map(x=>x.trim())).filter(x=>x[0]).slice(0,40).map(([n,w='',pth=''])=>{const o=old.get(n.toLowerCase())||{};const ws=w.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
        return{k:o.k||slug(n)||rid(),n,words:ws.join(', '),terms:(ws.length?ws:[n.toLowerCase()]).map(reEsc).join('|'),path:pth&&!pth.startsWith('/')?'/'+pth:pth,icon:o.icon||''}})}
    if(L&&fd.has('locs')){q.locLabel=fd.get('ll');let lb=fd.get('lb').trim()||'/locations/';if(!lb.startsWith('/'))lb='/'+lb;if(!lb.endsWith('/'))lb+='/';q.locBase=lb;
      q.locs=fd.get('locs').split('\n').map(l=>l.split('|').map(x=>x.trim())).filter(x=>x[0]).slice(0,300).map(([n,pth=''])=>{let pp=pth&&!pth.startsWith('/')?'/'+pth:pth;if(pp&&!pp.endsWith('/'))pp+='/';const s=pp?pp.split('/').filter(Boolean).pop():slug(n);return{s,n,...(pp&&pp!==lb+s+'/'?{path:pp}:{})}})}
    if(cb){q.brand??={};if(fd.get('nologo'))delete q.brand.logo;if(f._logo)q.brand.logo=f._logo;
      if(wl&&fd.has('c0')){q.brand.c=[0,1,2,3].map(i=>fd.get('c'+i)).map(x=>HEX.test(x)?x:'#000000');q.brand.foot=String(fd.get('foot')||'').trim().slice(0,90);q.brand.wl=!!fd.get('wl')}}
    if(fd.get('main')||(isNew&&!mainId())){const sp=SP();if(sp.main!==q.id){sp.main=q.id;save('s_plan')}}
    save(q.id);render();toast(isNew?'Website added':'Settings saved');
    if(isNew&&mcp)setTimeout(oseoDlg,350);
  },isNew?'Add website':'Save');
  const fi=$('#lgFile');if(fi)fi.addEventListener('change',async()=>{const f=fi.files[0];if(!f)return;try{const d=await shrinkLogo(f);fi.form._logo=d;$('#lgPrev').innerHTML=`<img src="${d}" alt="New logo">`}catch(e){toast('Couldn’t read that image')}});
}
async function shrinkLogo(file){
  const url=URL.createObjectURL(file);
  try{const im=new Image();im.src=url;await im.decode();
    for(const mw of[640,480,360]){const sc=Math.min(1,mw/im.naturalWidth,(mw/3)/im.naturalHeight);const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.naturalWidth*sc));cv.height=Math.max(1,Math.round(im.naturalHeight*sc));
      cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);const d=cv.toDataURL('image/png');if(d.length<90000)return d}
    throw new Error('too big');
  }finally{URL.revokeObjectURL(url)}
}

/* ---------- report branding ---------- */
const SDB={name:'Sheepdog SEO',hex:['#2a2c7a','#0c0d14','#c9a845','#4a86d4'],logoW:'brand/sd-white.png',logoC:'brand/sd.png'};
const okImg=u=>typeof u==='string'&&(/^brand\/[a-z0-9-]+\.png$/.test(u)||/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(u));
function rb(bo){
  const p=P()||{},b=bo||p.brand||{},rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const lw=okImg(b.logoW)?b.logoW:null,lc=okImg(b.logo)?b.logo:okImg(b.logoC)?b.logoC:null;
  let o;
  if(has('whitelabel')&&b.wl!==false&&Array.isArray(b.c)&&b.c.length===4&&b.c.every(x=>HEX.test(x)))
    o={hex:b.c,logoW:lw||lc,logoC:lc||lw,chip:!lw&&!!lc,foot:b.foot||p.name,name:p.name,sd:true,mode:`${p.name} branding, with a small Sheepdog SEO mark`,desc:`The PDF uses ${p.name}’s ${lc||lw?'logo, ':''}colours and footer, with “Powered by Sheepdog SEO” in the corner`};
  else if(has('cobrand')&&(lw||lc))
    o={hex:SDB.hex,logoW:lw||lc,logoC:lc||lw,chip:!lw,foot:`${p.name} · SEO report by Sheepdog SEO`,name:p.name,sd:true,mode:'Co-branded: your logo with Sheepdog SEO colours',desc:`The PDF has ${p.name}’s logo on Sheepdog SEO’s design`};
  else o={hex:SDB.hex,logoW:SDB.logoW,logoC:SDB.logoC,chip:false,foot:'Sheepdog SEO · by Sheepdog Marketing',name:'Sheepdog SEO',mode:has('cobrand')?'Sheepdog SEO branding. Add a logo in Settings to put it on the cover':'Sheepdog SEO branding',desc:'The PDF uses Sheepdog SEO’s design and Inter type'};
  o.c=o.hex.map(rgb);o.prevLogo=o.logoW;return o;
}
async function rbLoad(lib){
  const B=rb(),want=[B.logoW,B.logoC,...(B.sd?[SDB.logoC,SDB.logoW]:[]),...SV.filter(v=>v[4]).map(v=>`brand/i-${v[4]}.png`)].filter(Boolean);
  await Promise.all(want.map(async u=>{if(lib.img[u])return;try{const d=u.startsWith('data:')?u:'data:image/png;base64,'+await lib.b64(u);const im=new Image();im.src=d;await im.decode();lib.img[u]={d,w:im.naturalWidth,h:im.naturalHeight}}catch(e){}}));
}
const fitBox=(im,mw,mh)=>{const s=Math.min(mw/im.w,mh/im.h);return[im.w*s,im.h*s]};
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
const secName=k=>({branches:`${LOC} performance`,bkw:`${LOC} keywords`,bopps:`${LOC} opportunities`,bpage:`${LOC} page health`,services:P()?.svcLabel||'Services'})[k]||RSEC[k];
function renderBnr(){
  const e=$('#bnr');if(!e)return;const p=P();
  const bb=typeof billBnr==='function'?billBnr():'';
  if(!p){e.innerHTML=bb;return}
  if(isDemo())e.innerHTML=`<div class="bnr"><span class="grow"><b>Demo account.</b> Real data for ${esc(p.name)}, shown as the ${esc(TIERS[tier()].n)} plan${RO_DEMO?'. It’s view only.':'. You can edit it because you manage this page.'}</span><span class="chips">${TORD.map(t=>`<button class="chip" data-dtier="${t}" aria-pressed="${tier()===t}">${esc(TIERS[t].n)}</button>`).join('')}</span>${RO_OWN||!can('add_websites')?'':'<button class="sm pri" data-act="newAcct">Add your own website</button>'}</div>`;
  else if(overLimit(p))e.innerHTML=`<div class="bnr warn"><span class="grow"><b>${esc(p.name)} is over your plan’s website limit,</b> so it’s view only. Add an extra website for ${EXTRA} a month, or delete one you no longer need.</span><button class="sm pri" data-act="addExtra">Add a website for ${EXTRA}/month</button><button class="sm del" data-act="delProj">Delete this website</button></div>`;
  else if(RO_OWN)e.innerHTML=`<div class="bnr"><span class="grow"><b>View only.</b> Ask the page owner for Contributor access to add your own websites.</span></div>`;
  else e.innerHTML='';
  if(bb)e.insertAdjacentHTML('afterbegin',bb);
}
