/* ---------- improvements: content to improve and content to create ----------
   Worked out in the browser from data the account already holds (tracked keywords, Search Console,
   the site audit, competitors, SERP checks, research and content briefs). Uses no usage.
   Each suggestion's status is kept on the website's record in p.imp[id] = {s, at}. */
const IMP_ST=[['todo','To do'],['doing','In progress'],['done','Done'],['hide','Hidden']];
const IMP_Q=/^(how|what|why|when|where|who|which|can|could|do|does|is|are|should|will|much|cost of)\b|\?$/i;
const IMP_ISS={'missing-h1':'add an H1 heading','multiple-h1':'use one H1 heading','missing-meta-description':'write a meta description','meta-description-too-long':'shorten the meta description to under 155 characters','meta-description-too-short':'expand the meta description to 120–155 characters','title-too-long':'shorten the title to under 60 characters','title-too-short':'make the title more descriptive','images-missing-alt':'add alt text to images','heading-order-skip':'put headings in order (H2 before H3)','slow-response':'speed up the page'};
const impPath=u=>{if(!u)return'';try{if(/^https?:\/\//i.test(u))return new URL(u).pathname}catch(e){}return String(u)};
const impHas=(txt,kw)=>{const t=String(txt||'').toLowerCase(),w=normKw(kw);return!!w&&w.split(' ').every(x=>t.includes(x))};
const impKey=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,80);
const impEst=n=>Math.max(0,Math.round(n||0));
const impVol=k=>k?.vol||(k?.gsc?.impr?Math.round(k.gsc.impr/3):0); // monthly searches, or Search Console impressions a month
const impCl=(k,pos)=>impVol(k)*ctr(pos);
const pName=u=>u==='/'?'your homepage':u;

function improveList(){
  const p=P();if(!p)return[];
  const S=stats(),a=A(),out=[],seen=new Set();
  const add=o=>{if(seen.has(o.id))return;seen.add(o.id);out.push(o)};
  const cur=k=>S.inf.get(k)?.cur;
  const tracked=new Map(S.ks.map(k=>[k.kw.toLowerCase(),k]));
  const pg=pth=>pth?pageOf(impPath(pth)):null;

  /* 1. pages with keywords close to the top 3: grouped by page */
  const near=new Map();
  S.ks.forEach(k=>{const c=cur(k);if(!k.url||c==null||c<=3||c>20)return;const u=impPath(k.url);(near.get(u)||near.set(u,[]).get(u)).push(k)});
  near.forEach((ks,u)=>{
    ks.sort((x,y)=>gainOf(y,cur(y))-gainOf(x,cur(x)));const g=ks.reduce((s,k)=>s+gainOf(k,cur(k)),0);if(g<=0&&ks.length<2)return;
    const top=ks[0],P_=pg(u),steps=[];
    if(P_&&!impHas(P_.t,top.kw))steps.push(`Put “${top.kw}” near the start of the page title${P_.t?` (now: “${P_.t}”)`:''}.`);
    if(P_&&P_.h1===0)steps.push(`Add one H1 heading that includes “${top.kw}”.`);
    else steps.push(`Make sure the H1 heading includes “${top.kw}” or a close variation.`);
    if(ks.length>1)steps.push(`Add a short section (H2) for each of these searches: ${ks.slice(1,5).map(k=>`“${k.kw}”`).join(', ')}.`);
    if(P_&&P_.w!=null&&P_.w<800)steps.push(`The page has about ${num(P_.w)} words. Expand it with useful detail: what you offer, prices or how it works, areas covered, and answers to common questions.`);
    steps.push('Link to this page from 2–3 related pages on your website, using the search phrase in the link text.');
    add({id:'near:'+impKey(u),kind:'update',cat:'Close to the top 3',title:`Push ${pName(u)} up for “${top.kw}”${ks.length>1?` and ${ks.length-1} more`:''}`,
      why:`${ks.length} keyword${ks.length===1?' ranks':'s rank'} between #4 and #20 on this page${ks.length?`, best #${f1(Math.min(...ks.map(cur)))}`:''}. Moving into the top 3 is where most clicks are.`,
      steps,kws:ks.slice(0,6).map(k=>k.kw),url:u,gain:impEst(g),effort:P_&&!impHas(P_.t,top.kw)?'Quick':'Medium',src:'Rankings'});
  });

  /* 2. low click-through: plenty of impressions, few clicks for the position */
  const lowc=new Map();
  S.ks.forEach(k=>{const gs=k.gsc;if(!gs||gs.impr<100||gs.pos==null||gs.pos>10)return;const exp=ctr(Math.max(1,Math.round(gs.pos)));if(!(gs.ctr<exp*.6))return;
    const u=impPath(k.url)||'';(lowc.get(u)||lowc.set(u,[]).get(u)).push({k,gs,exp,g:gs.impr/3*(exp-gs.ctr)})});
  lowc.forEach((L,u)=>{L.sort((x,y)=>y.g-x.g);const g=L.reduce((s,x)=>s+x.g,0),t=L[0],P_=pg(u);
    add({id:'ctr:'+impKey(u||t.k.kw),kind:'update',cat:'Low click-through',title:`Rewrite the Google listing${u?` for ${pName(u)}`:''} to win more clicks for “${t.k.kw}”`,
      why:`Shown ${num(t.gs.impr)} times in Google over 3 months at about #${f1(t.gs.pos)}, but only ${(t.gs.ctr*100).toFixed(1)}% clicked. Pages at that position usually get about ${(t.exp*100).toFixed(0)}%.`,
      steps:[`Write a title under 60 characters that starts with “${t.k.kw}” and gives a reason to click (a benefit, a price, “near you”, a year).${P_?.t?` Now: “${P_.t}”.`:''}`,
        `Write a meta description of 120–155 characters that answers the search and ends with a call to action.${P_?.md?` Now: “${P_.md}”.`:''}`,
        'Check the page shows your business name, location and anything that makes you stand out (reviews, accreditations, same-day service).'],
      kws:L.slice(0,6).map(x=>x.k.kw),url:u,gain:impEst(g),effort:'Quick',src:'Search Console'})});

  /* 3. falling keywords: lost 3+ places in the last 4 weeks */
  const fall=new Map(),ago=ymd(new Date(Date.now()-28*864e5));
  S.ks.forEach(k=>{const c=cur(k);if(c==null||c>30)return;const h=S.inf.get(k).h.filter(x=>x.p!=null&&x.d<=ago);const then=h.at(-1)?.p;if(then==null||c-then<3)return;
    const u=impPath(k.url)||'';(fall.get(u)||fall.set(u,[]).get(u)).push({k,then,c})});
  fall.forEach((L,u)=>{L.sort((x,y)=>(y.k.vol||0)-(x.k.vol||0));const t=L[0];const g=L.reduce((s,x)=>s+kcl(x.k,x.then)-kcl(x.k,x.c),0);
    add({id:'fall:'+impKey(u||t.k.kw),kind:'update',cat:'Falling',title:`Refresh ${u?pName(u):`the page for “${t.k.kw}”`}: ${L.length} keyword${L.length===1?'':'s'} slipping`,
      why:`“${t.k.kw}” went from #${f1(t.then)} to #${f1(t.c)} in the last 4 weeks${L.length>1?`, along with ${L.length-1} more`:''}. Pages that go stale often slide while competitors update theirs.`,
      steps:['Update the content: new facts, prices, photos, examples and the date it was last reviewed.','Compare it with the pages now ranking above you and add anything useful they cover that you don’t.','Check nothing broke: the page loads, still has its title and H1, and isn’t blocked from Google.',...(has('serp')?['Run the SERP analyser for this search to see who overtook you.']:[])],
      kws:L.slice(0,6).map(x=>x.k.kw),url:u,gain:impEst(g),effort:'Medium',src:'Rankings'})});

  /* 4. on-page problems on pages that rank (from the site audit) */
  if(a?.iss?.length){
    const rankU=new Map();S.ks.forEach(k=>{const c=cur(k);if(!k.url||c==null||c>30)return;const u=impPath(k.url);rankU.set(u,(rankU.get(u)||0)+kcl(k,c)+(k.vol||0)*.02)});
    const byU=new Map();a.iss.forEach(i=>{if(!IMP_ISS[i.t]||!rankU.has(i.u))return;(byU.get(i.u)||byU.set(i.u,new Set()).get(i.u)).add(i.t)});
    [...byU].sort((x,y)=>rankU.get(y[0])-rankU.get(x[0])).slice(0,15).forEach(([u,ts])=>{
      const L=[...ts],imp=L.some(t=>/h1|title|meta-description/.test(t));
      add({id:'fix:'+impKey(u),kind:'update',cat:'On-page fixes',title:`Fix ${L.length} on-page problem${L.length===1?'':'s'} on ${pName(u)}`,
        why:`This page already ranks for tracked keywords, so tidying its basics can lift it further. Found in the site audit.`,
        steps:L.map(t=>IMP_ISS[t].charAt(0).toUpperCase()+IMP_ISS[t].slice(1)+'.'),url:u,kws:[],gain:impEst(rankU.get(u)*(imp?.08:.03)),effort:'Quick',src:'Site audit'})});
    /* thin pages that rank */
    (a.pages||[]).filter(x=>x.w!=null&&x.w<300&&rankU.has(x.u)&&!byU.has(x.u)).slice(0,8).forEach(x=>add({id:'thin:'+impKey(x.u),kind:'update',cat:'Thin content',
      title:`Add more to ${x.u} (about ${num(x.w)} words)`,why:'Pages with very little text find it hard to rank. This one already gets some visibility, so more depth should help.',
      steps:['Aim for at least 600–800 useful words.','Answer the questions customers ask before buying or booking.','Add photos with descriptive alt text, and a clear call to action.'],url:x.u,kws:[],gain:impEst(rankU.get(x.u)*.1),effort:'Medium',src:'Site audit'}));
  }

  /* 5. pages competing with each other */
  try{cannibal(S).slice(0,10).forEach(c=>add({id:'can:'+impKey(c.kw),kind:'update',cat:'Competing pages',title:`Pick one page to rank for “${c.kw.split(' / ')[0]}”`,
    why:c.why,steps:[`Choose the strongest of: ${c.pages.map(x=>x.u).filter(Boolean).slice(0,4).join(', ')}.`,'Move the best content from the others onto it, then either point the others at it with a 301 redirect or rewrite them for a different search.','Update internal links so they all point to the page you chose.'],
    kws:[c.kw.split(' / ')[0]],url:impPath(c.pages[0]?.u),gain:impEst((c.k?.vol||0)*.05),effort:'Bigger',src:'Rankings'}))}catch(e){}

  /* 6. content briefs that scored low */
  (typeof cbDocs==='function'?cbDocs():[]).forEach(d=>{let sc=null;try{sc=grade(d).score}catch(e){}if(sc==null||sc>=75)return;
    const miss=(d.terms||[]).filter(t=>!t.inY).slice(0,8).map(t=>t.w);const k=tracked.get(String(d.kw).toLowerCase());
    add({id:'cb:'+impKey(d.kw),kind:'update',cat:'Content brief',title:`Bring ${impPath(d.url)||'your page'} up to scratch for “${d.kw}” (scored ${sc}/100)`,
      why:`Your content brief compared this page with the pages ranking in Google’s top 10 on ${fmtDay(d.d)}.`,
      steps:[...(miss.length?[`Cover these topics the top pages mention: ${miss.join(', ')}.`]:[]),...((d.paa||[]).length?[`Answer these questions on the page: ${d.paa.slice(0,4).map(q=>`“${q}”`).join(' ')}.`]:[]),'Open the brief for the full checklist.'],
      kws:[d.kw],url:impPath(d.url),gain:impEst(k?gainOf(k,cur(k))||kcl(k,3)*.3:0),effort:'Medium',src:'Content brief',brief:d.kw})});

  /* 7. People also ask questions from SERP checks: add an FAQ to the ranking page */
  (typeof serpDocs==='function'?serpDocs():[]).forEach(q=>{const paa=(q.items||[]).filter(i=>i.ty==='people_also_ask'&&i.ti).map(i=>i.ti);if(!paa.length)return;
    const k=tracked.get(String(q.kw).toLowerCase()),u=impPath(k?.url);
    add({id:'paa:'+impKey(q.kw),kind:u?'update':'create',cat:'Questions in Google',title:u?`Add an FAQ to ${pName(u)} answering what people ask about “${q.kw}”`:`Write a guide answering what people ask about “${q.kw}”`,
      why:`Google shows a “People also ask” box for this search (checked ${fmtDay(q.d)}). Clear answers can win that space as well as the normal listing.`,
      steps:[`Answer each question in 2–4 sentences under its own heading: ${paa.slice(0,6).map(x=>`“${x}”`).join(' ')}.`,'Put the answer in the first sentence, then add detail.','Add FAQ structured data (schema) so Google can read the questions and answers.'],
      kws:[q.kw],url:u,gain:impEst(k?impVol(k)*.04:0),effort:'Quick',src:'SERP analyser'})});

  /* ----- content to create ----- */
  /* 8. searches with no page that ranks well */
  const gap=S.ks.filter(k=>{const c=cur(k),gi=k.gsc?.impr||0;return(c==null||c>30)&&!k.url&&((k.vol||0)>=20||gi>=50)&&!IMP_Q.test(k.kw)})
    .sort((x,y)=>((y.vol||0)+(y.gsc?.impr||0)/3)-((x.vol||0)+(x.gsc?.impr||0)/3));
  const grp=new Map();gap.forEach(k=>{const n=normKw(k.kw)||k.kw.toLowerCase();(grp.get(n)||grp.set(n,[]).get(n)).push(k)});
  [...grp.values()].slice(0,20).forEach(ks=>{const k=ks[0],c=cur(k);
    const lb=has('locations')&&BR.length?BR.find(([s,n])=>impHas(k.kw,n)):null,sv=has('services')&&SV.length?SV.find(x=>x[3]?.test?.(k.kw.toLowerCase())):null;
    add({id:'new:'+impKey(k.kw),kind:'create',cat:lb?'Location page':sv?'Service page':'New page',title:`Create a page for “${k.kw}”${ks.length>1?` (and ${ks.length-1} similar)`:''}`,
      why:`${k.vol?`About ${num(k.vol)} searches a month. `:''}${k.gsc?.impr?`Google already showed you ${num(k.gsc.impr)} times for it in 3 months, `:''}but no page of yours ranks well (${c==null?'not in the top 100':'#'+f1(c)}). A page made for this search gives Google something to rank.`,
      steps:[`Title and H1 built around “${k.kw}”.`,lb?`Make it specific to ${lb[1]}: the area covered, local contact details, the team, local reviews and nearby places.`:sv?`Cover the ${sv[1]} service in full: who it’s for, what’s included, prices or how to get a quote, and FAQs.`:'Cover the topic fully: what it is, who it’s for, how it works, costs and FAQs.',
        'Link to it from your menu or a related page, and back to your main service pages.',...(has('content')?['Run a content brief for this search to see what the top pages cover.']:[])],
      kws:ks.slice(0,6).map(x=>x.kw),url:'',gain:impEst(impCl(k,5)),effort:'Bigger',src:k.gsc?.impr?'Search Console':'Rankings',brief:k.kw,serp:k.kw})});

  /* 9. question searches: a guide or FAQ */
  const qs=S.ks.filter(k=>IMP_Q.test(k.kw)&&(cur(k)==null||cur(k)>10)).sort((x,y)=>((y.vol||0)+(y.gsc?.impr||0))-((x.vol||0)+(x.gsc?.impr||0)));
  if(qs.length)add({id:'qs:all',kind:'create',cat:'Questions people ask',title:`Write guides answering ${qs.length} question${qs.length===1?'':'s'} people search for`,
    why:'Question searches are great for blog posts and FAQ pages. They bring in people early in their decision, and good answers can show up in Google’s answer boxes.',
    steps:[`Start with: ${qs.slice(0,6).map(k=>`“${k.kw}”`).join(', ')}.`,'Use the question as the H1 or an H2, and answer it in the first 2 sentences.','Link each guide to the service page it relates to.'],
    kws:qs.slice(0,8).map(k=>k.kw),url:'',gain:impEst(qs.slice(0,8).reduce((s,k)=>s+impCl(k,5),0)),effort:'Medium',src:'Rankings'});

  /* 10. competitor gaps */
  if(p.comp&&has('comps')){const F=(typeof cmpPinned==='function'?cmpPinned():[]);
    (p.comp.kws||[]).forEach(kw=>{const k=tracked.get(kw),me=k?cur(k):null;if(me!=null&&me<=10)return;
      const ahead=F.map(d=>p.comp.list.find(c=>c.d===d)).filter(c=>c&&c.pos?.[kw]!=null&&c.pos[kw]<=10);if(!ahead.length)return;
      add({id:'cmp:'+impKey(kw),kind:k?.url?'update':'create',cat:'Competitor gap',title:`${k?.url?'Improve':'Create'} a page to compete with ${noWww(ahead[0].d)} for “${kw}”`,
        why:`${ahead.map(c=>`${noWww(c.d)} is #${c.pos[kw]}`).join(', ')}; you’re ${me==null?'not in the top 100':'#'+f1(me)}.`,
        steps:[`Look at ${noWww(ahead[0].d)}’s page for this search: what it covers, how long it is and how it’s laid out.`,'Make yours more useful: more detail, clearer prices or steps, photos, reviews and FAQs.',...(k?.url?[`Update ${impPath(k.url)} with it.`]:['Publish it as its own page and link to it from related pages.'])],
        kws:[kw],url:impPath(k?.url),gain:impEst(k?impCl(k,5):0),effort:'Bigger',src:'Competitors',serp:kw})})}

  /* 11. research ideas that aren't tracked yet */
  const ideas=[];(typeof resDocs==='function'?resDocs():[]).slice(0,5).forEach(d=>(d.rows||[]).forEach(r=>{if(!r.k||tracked.has(r.k.toLowerCase())||(r.v||0)<30||(r.kd!=null&&r.kd>35))return;if(!ideas.some(x=>x.k===r.k))ideas.push(r)}));
  ideas.sort((x,y)=>(y.v||0)/((y.kd??20)+10)-(x.v||0)/((x.kd??20)+10)).slice(0,10).forEach(r=>add({id:'res:'+impKey(r.k),kind:'create',cat:'Keyword idea',title:`New content idea: “${r.k}”`,
    why:`About ${num(r.v)} searches a month${r.kd!=null?`, difficulty ${r.kd}/100 (${r.kd<=15?'easy':'fairly easy'})`:''}${r.it?`, ${r.it} intent`:''}. From your keyword research.`,
    steps:[r.it==='informational'?'Write a helpful guide or blog post that answers it fully.':'Create or extend a service page that targets it.','Track it so you can see when it starts ranking.'],
    kws:[r.k],url:'',gain:impEst((r.v||0)*ctr(5)),effort:'Medium',src:'Keyword research',track:r.k,serp:r.k}));

  /* 12. services and locations with nothing on page 1 */
  if(has('services')&&SV.length)serviceRows(S).filter(s=>!s.ks.some(x=>{const c=cur(x);return c!=null&&c<=10})).slice(0,6).forEach(s=>add({id:'svc:'+impKey(s.k),kind:s.pg?'update':'create',cat:'Service page',
    title:s.pg?`Strengthen your ${s.n} page`:`Create a page for ${s.n}`,why:s.ks.length?`${s.ks.length} tracked keyword${s.ks.length===1?'':'s'}, none on page 1 (best ${s.best==null?'not ranking':'#'+f1(s.best)}).`:'No tracked keywords rank for this service yet.',
    steps:[s.pg?`Expand ${svPath(s.slug)}${s.pg.w!=null?` (about ${num(s.pg.w)} words)`:''} with who it’s for, what’s included, prices or quotes, and FAQs.`:`Create ${svPath(s.slug)||'a dedicated page'} for it.`,'Use the main search phrase in the title, H1 and first paragraph.','Link to it from the homepage and from location pages.'],
    kws:s.ks.slice(0,5).map(x=>x.kw),url:s.pg?svPath(s.slug):'',gain:impEst(s.ks.reduce((t,x)=>t+impCl(x,5),0)),effort:s.pg?'Medium':'Bigger',src:'Services'}));
  if(has('locations')&&BR.length)branchRows(S).filter(b=>!b.t10).slice(0,8).forEach(b=>add({id:'loc:'+impKey(b.s),kind:b.pg?'update':'create',cat:'Location page',
    title:b.pg?`Make the ${b.n} page more local`:`Create a page for ${b.n}`,why:b.ks.length?`${b.ks.length} tracked keyword${b.ks.length===1?'':'s'} for ${b.n}, none in the top 10.`:`No tracked keywords for ${b.n} yet.`,
    steps:[`Mention ${b.n} and the nearby areas you cover in the title, H1 and text.`,'Add the local address and phone number, the local team, photos and reviews from local customers.',...(b.pg?.alt?[`Add alt text to ${b.pg.alt} image${b.pg.alt===1?'':'s'}.`]:[]),...(b.pg&&b.pg.w!=null&&b.pg.w<600?[`Expand the text (about ${num(b.pg.w)} words now).`]:[])],
    kws:b.ks.slice(0,5).map(k=>k.kw),url:b.pg?brPath(b.s):'',gain:impEst(b.ks.reduce((t,x)=>t+impCl(x,5),0)),effort:'Medium',src:LOCS}));

  const st=p.imp||{};
  out.forEach(o=>{o.s=st[o.id]?.s||'todo';o.score=o.gain*(o.effort==='Quick'?1.6:o.effort==='Medium'?1.15:1)});
  return out.sort((x,y)=>y.score-x.score);
}
const impOpen=()=>{try{return improveList().filter(o=>o.s==='todo'||o.s==='doing').length}catch(e){return 0}};

function renderImprove(){
  const el=$('#v-improve'),p=P();if(!el)return;
  if(!p){el.innerHTML='';return}
  const all=improveList(),k=ui.imk||'all',s=ui.ims||'open',q=(ui.imq||'').toLowerCase();
  const vis=o=>s==='open'?o.s==='todo'||o.s==='doing':o.s===s;
  const L=all.filter(o=>(k==='all'||o.kind===k||(k==='quick'&&o.effort==='Quick'))&&vis(o)&&(!q||[o.title,o.why,o.url,...o.kws].join(' ').toLowerCase().includes(q)));
  const open=all.filter(o=>o.s==='todo'||o.s==='doing'),sum=f=>open.filter(f).reduce((t,o)=>t+o.gain,0);
  const box=(v,l,n,sub)=>`<button type="button" class="kpi go${k===v?' on':''}" data-act="imK" data-v="${v}" aria-pressed="${k===v}"><span>${l}</span><b>${num(n)}</b><small>${sub}</small></button>`;
  const ed=!RO&&can('edit_keywords');
  const card=o=>`<article class="card imp" data-id="${esc(o.id)}">
   <div class="imph"><span class="impk ${o.kind}">${o.kind==='create'?'New content':'Improve a page'}</span><span class="impc">${esc(o.cat)}</span><span class="impe e-${o.effort.toLowerCase()}">${esc(o.effort)}</span>${o.gain?`<span class="impg" title="Estimated extra visits a month">+${num(o.gain)} visits / mo</span>`:''}</div>
   <h3>${esc(o.title)}</h3><p class="hint" style="margin:4px 0 10px">${esc(o.why)}</p>
   <ol class="imps">${o.steps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
   ${o.kws.length?`<div class="impw">${o.kws.map(w=>{const kk=KW().find(x=>x.kw.toLowerCase()===w.toLowerCase());return kk?`<button type="button" class="chip sm" data-act="kwOpen" data-k="${esc(kk.id)}">${esc(w)} <b>${posTxt(S1(kk))}</b></button>`:`<span class="chip sm">${esc(w)}</span>`}).join('')}</div>`:''}
   <div class="row impa">
    ${o.url?`<a class="sm btn-l" href="${esc(siteUrl(o.url))}" target="_blank" rel="noopener">Open page</a>`:''}
    ${(o.brief||o.kws[0])&&has('content')&&can('spend_credits')?`<button class="sm" data-act="imBrief" data-kw="${esc(o.brief||o.kws[0])}" data-url="${esc(o.url||'')}">Content brief</button>`:''}
    ${(o.serp||o.kws[0])&&has('serp')?`<button class="sm" data-act="imSerp" data-kw="${esc(o.serp||o.kws[0])}">See Google results</button>`:''}
    ${o.track&&ed&&!KW().some(x=>x.kw.toLowerCase()===o.track.toLowerCase())?`<button class="sm" data-act="imTrack" data-kw="${esc(o.track)}">Track keyword</button>`:''}
    <span class="grow"></span>
    <select class="imsel" data-id="${esc(o.id)}" aria-label="Status"${ed?'':' disabled'}>${IMP_ST.map(([v,l])=>`<option value="${v}"${o.s===v?' selected':''}>${l}</option>`).join('')}</select>
   </div></article>`;
  el.innerHTML=`<section><div class="chh"><div><h2>Improvements</h2><p class="hint" style="margin:4px 0 0">Content to improve and content to create to help ${esc(p.name)} rank higher and take up more space in Google. Worked out from your rankings, Search Console, site audit and competitor data, and sorted by the extra visits each could bring. Free: this doesn’t use any of your usage.</p></div><div class="row"><button class="sm" data-act="imCsv">Copy as CSV</button></div></div>
  <div class="kpis k4">${box('all','All suggestions',open.length,`About +${num(sum(()=>1))} visits / mo`)}${box('update','Improve existing pages',open.filter(o=>o.kind==='update').length,`+${num(sum(o=>o.kind==='update'))} visits / mo`)}${box('create','Create new content',open.filter(o=>o.kind==='create').length,`+${num(sum(o=>o.kind==='create'))} visits / mo`)}${box('quick','Quick wins',open.filter(o=>o.effort==='Quick').length,'Small changes, fast to make')}</div>
  <div class="filters" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:12px 0 14px"><div class="chips" role="group" aria-label="Status">${[['open','To do'],['done','Done'],['hide','Hidden']].map(([v,l])=>`<button class="chip" data-act="imS" data-v="${v}" aria-pressed="${s===v}">${l} <b>${v==='open'?open.length:all.filter(o=>o.s===v).length}</b></button>`).join('')}</div>
   <input id="imQ" type="search" placeholder="Find a page or keyword" value="${esc(ui.imq||'')}" aria-label="Find a suggestion" style="max-width:280px"></div>
  ${L.length?`<div class="impl">${L.slice(0,ui.imn||30).map(card).join('')}</div>${L.length>(ui.imn||30)?`<p style="text-align:center;margin-top:14px"><button data-act="imMore">Show ${num(Math.min(30,L.length-(ui.imn||30)))} more</button></p>`:''}`
   :`<div class="card"><p class="hint" style="margin:0">${all.length?'Nothing here. Try another filter.':'No suggestions yet. They appear once Search Console has synced, keywords have positions, or a site audit has run.'}</p></div>`}
  <p class="note">Visits are estimates from monthly searches and typical click-through rates. Suggestions update as your data does; mark them done as you go.</p></section>`;
}
Object.assign(GROW,{
  imK:t=>{ui.imk=ui.imk===t.dataset.v&&t.dataset.v!=='all'?'all':t.dataset.v;ui.imn=30;renderImprove()},
  imS:t=>{ui.ims=t.dataset.v;ui.imn=30;renderImprove()},
  imMore:()=>{ui.imn=(ui.imn||30)+30;renderImprove()},
  imBrief:t=>cbStart(t.dataset.kw,t.dataset.url?siteUrl(t.dataset.url):undefined),
  imSerp:t=>{ui.skp=ui.pid;ui.sk=t.dataset.kw;location.hash='serp'},
  imTrack:t=>{if(viewOnly())return;const q=t.dataset.kw,p=P();if(KW().some(k=>k.kw.toLowerCase()===q.toLowerCase()))return toast('Already tracked');if(KW().length>=kwCap())return toast(`Keyword limit reached (${num(kwCap())})`);
    const id='k_'+rid();docs[id]={id,pid:p.id,kw:q,url:'',loc:'',vol:null,tags:'improvements',created:Date.now(),hist:[]};save(id);updNav();renderImprove();toast(`Tracking “${q}”`)},
  imCsv:()=>{const rows=[['Type','Category','Suggestion','Why','Steps','Keywords','Page','Est. extra visits / mo','Effort','Status']];
    improveList().forEach(o=>rows.push([o.kind==='create'?'New content':'Improve a page',o.cat,o.title,o.why,o.steps.join(' | '),o.kws.join('; '),o.url,o.gain,o.effort,IMP_ST.find(x=>x[0]===o.s)[1]]));
    copy(rows.map(r=>r.map(c=>{c=String(c??'');if(/^[=+\-@]/.test(c))c="'"+c;return/[",\n]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}).join(',')).join('\n'),'CSV')},
});
document.addEventListener('change',e=>{const t=e.target;if(!t.classList?.contains('imsel'))return;if(viewOnly()){renderImprove();return}
  const p=P();(p.imp||={})[t.dataset.id]={s:t.value,at:Date.now()};save(p.id);updNav();renderImprove();toast(t.value==='done'?'Marked done':t.value==='hide'?'Hidden':'Status updated')});
document.addEventListener('input',e=>{if(e.target.id!=='imQ')return;ui.imq=e.target.value;clearTimeout(window.__iT);window.__iT=setTimeout(()=>{renderImprove();const i=$('#imQ');i.focus();i.setSelectionRange(i.value.length,i.value.length)},200)});
