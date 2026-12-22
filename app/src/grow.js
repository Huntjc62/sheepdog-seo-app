/* ---------- alerts, weekly digest, competitors ---------- */
const WDAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const addDays=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return ymd(d)};
const fmtDay=s=>s?new Date(s+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'}):'';
const posAt=(k,d)=>{let r;for(const h of (k.hist||[])){if(h.d<=d)r=h;else break}return r};
const pos=v=>v==null?'not ranking':'#'+f1(v);
const noWww=d=>String(d||'').replace(/^www\./,'');
const viewOnly=()=>{if(!RO)return false;toast(isDemo()?'The demo account is view only. Add your own website to change settings.':'View only: changes aren’t saved');return true};

/* ----- alerts ----- */
const AL_DEF={drop:3,vol:0,wins:true};
const alCfg=()=>({...AL_DEF,...(P()?.al||{})});
function cmpAhead(cp,c,S){
  const by=new Map(S.ks.map(k=>[k.kw.toLowerCase(),k]));const out=[];
  Object.entries(c.pos||{}).forEach(([kw,cpos])=>{const k=by.get(kw);if(!k)return;const me=S.inf.get(k).cur;if(cpos!=null&&(me==null||cpos<me))out.push({k,me,them:cpos})});
  return out.sort((a,b)=>(b.k.vol||0)-(a.k.vol||0));
}
function alerts(){
  const p=P();if(!p)return[];
  const c=alCfg(),out=[],S=stats();
  S.ks.forEach(k=>{
    if((k.vol||0)<c.vol)return;
    const h=k.hist||[];if(h.length<2)return;
    const L=h.at(-1),Pv=h.at(-2),cur=L.p,pv=Pv.p,d=L.d;
    const add=(ty,lv,t,w)=>out.push({key:`${k.id}:${d}:${ty}`,ty,lv,t,w,d,k});
    if(pv!=null&&cur==null)add('lost',3,`“${k.kw}” no longer ranks`,`Was #${f1(pv)} on ${fmtDay(Pv.d)}. Not in the top 100 on ${fmtDay(d)}.`);
    else if(pv!=null&&cur!=null){
      if(pv<=10&&cur>10)add('out10',3,`“${k.kw}” dropped off page 1`,`#${f1(pv)} → #${f1(cur)} between ${fmtDay(Pv.d)} and ${fmtDay(d)}.`);
      else if(cur-pv>=c.drop)add('drop',cur<=10?2:1,`“${k.kw}” fell ${f1(cur-pv)} places`,`#${f1(pv)} → #${f1(cur)} between ${fmtDay(Pv.d)} and ${fmtDay(d)}.`);
      else if(c.wins&&pv>10&&cur<=10)add('in10',0,`“${k.kw}” reached page 1`,`#${f1(pv)} → #${f1(cur)}.`);
      else if(c.wins&&pv>3&&cur<=3)add('top3',0,`“${k.kw}” moved into the top 3`,`#${f1(pv)} → #${f1(cur)}.`);
      else if(c.wins&&pv-cur>=c.drop)add('rise',0,`“${k.kw}” climbed ${f1(pv-cur)} places`,`#${f1(pv)} → #${f1(cur)}.`);
    }else if(pv==null&&cur!=null&&c.wins&&cur<=20)add('new',0,`“${k.kw}” started ranking`,`Now #${f1(cur)}.`);
  });
  const a=has('tech')?A():null;
  if(a?.pw!=null){const as=auditStats();if(as&&as.warn!==a.pw)out.push({key:`tech:${a.auditId||a.pd}`,ty:'tech',lv:as.warn>a.pw?2:0,t:`Technical warnings ${as.warn>a.pw?'rose':'fell'} to ${num(as.warn)}`,w:`${as.warn>a.pw?'Up':'Down'} from ${num(a.pw)} in the previous audit.`,d:a.pd||today(),tab:'tech'})}
  const cp=p.comp;
  if(cp&&has('comps'))cmpPinned().forEach(dm=>{const c=cp.list.find(x=>x.d===dm);if(!c)return;const ah=cmpAhead(cp,c,S);if(!ah.length)return;const t=ah[0];
    out.push({key:`cmp:${dm}:${cp.at}`,ty:'cmp',lv:1,t:`${noWww(dm)} is ahead of you on ${ah.length} keyword${ah.length===1?'':'s'}`,w:`Biggest: “${t.k.kw}” (them #${f1(t.them)}, you ${pos(t.me)}). From the check on ${fmtDay(cp.d)}.`,d:cp.d,tab:'comps'})});
  return out.sort((x,y)=>(y.d>x.d)-(y.d<x.d)||y.lv-x.lv);
}
const seenSet=()=>new Set((ui.rd||{})[ui.pid]||[]);
const unread=()=>{const s=seenSet();return alerts().filter(a=>!s.has(a.key)).length};
function alSeen(){const all=alerts().map(a=>a.key);(ui.rd??={})[ui.pid]=all.slice(0,500);saveUi();render();toast('All alerts marked as read')}
function alSet(){
  if(viewOnly())return;const c=alCfg(),p=P();
  openDlg('Alert settings',`<label><span>Flag a keyword when it moves at least</span><select name="drop">${[1,2,3,5,10].map(n=>`<option value="${n}"${c.drop===n?' selected':''}>${n} place${n===1?'':'s'}</option>`).join('')}</select></label>
  <label><span>Only keywords with at least this many searches a month</span><select name="vol">${[0,10,50,100,500].map(n=>`<option value="${n}"${c.vol===n?' selected':''}>${n?num(n):'Any volume'}</option>`).join('')}</select></label>
  <label class="chk"><input type="checkbox" name="wins"${c.wins?' checked':''}> Show good news too (climbs, page 1, top 3)</label>
  <p class="hint" style="margin:0">Drops off page 1 and lost keywords are always flagged.</p>`,fd=>{p.al={drop:+fd.get('drop'),vol:+fd.get('vol'),wins:!!fd.get('wins')};save(p.id);render();toast('Alert settings saved')});
}
const AL_IC={3:'bad',2:'warn',1:'info',0:'good'};
function renderAlerts(){
  const all=alerts(),s=seenSet(),f=ui.alf||'all',c=alCfg();
  const L=all.filter(a=>f==='all'||(f==='bad'?a.lv>0:a.lv===0));
  const n=all.filter(a=>!s.has(a.key)).length,checked=KW().filter(k=>(k.hist||[]).length>1).length;
  $('#v-alerts').innerHTML=`<section><div class="chh"><div><h2>Alerts</h2><p class="hint" style="margin:4px 0 0">Each keyword’s latest check compared with the one before. Moves of ${c.drop}+ places${c.vol?`, keywords with ${num(c.vol)}+ searches`:''}.</p></div>
   <div class="row">${all.length?'<button class="sm ghost" data-act="csvAlerts">Download CSV</button>':''}${n?'<button class="sm" data-act="alSeen">Mark all as read</button>':''}<button class="sm ghost" data-act="alSet">Alert settings</button></div></div>
   <div class="chips" role="group" aria-label="Show" style="margin:6px 0 14px">${[['all','All',all.length],['bad','Problems',all.filter(a=>a.lv>0).length],['good','Wins',all.filter(a=>a.lv===0).length]].map(([v,l,c])=>`<button class="chip" data-act="alF" data-v="${v}" aria-pressed="${f===v}">${l} <b>${c}</b></button>`).join('')}</div>
   ${L.length?`<div class="card" style="padding:0"><table class="alt"><tbody>${L.map(a=>`<tr ${a.k?`data-k="${esc(a.k.id)}"`:`data-tab="${a.tab}"`} data-alk="${esc(a.key)}" tabindex="0"><td class="ai"><span class="ad ${AL_IC[a.lv]}" aria-label="${['Good news','Low','Medium','High'][a.lv]}"></span></td><td><b>${esc(a.t)}</b>${s.has(a.key)?'':' <span class="newt">New</span>'}<div class="sub">${esc(a.w)}</div></td><td class="sub r nw">${fmtDay(a.d)}</td></tr>`).join('')}</tbody></table></div>`
   :`<div class="card"><p style="margin:0"><b>${all.length?'Nothing in this view.':'No alerts right now.'}</b></p><p class="hint" style="margin:6px 0 0">${checked?'No keyword has moved enough to flag since its last check.':'Alerts start once keywords have been checked at least twice. Search Console sync and OpenSEO imports each add a check.'}</p></div>`}
  </section>`;
}

/* ----- weekly digest ----- */
function digest(){
  const p=P(),S=stats(),end=today(),start=addDays(end,-7);
  const rows=S.ks.map(k=>{const cur=S.inf.get(k).cur,h0=posAt(k,start);return{k,cur,then:h0?.p,has0:!!h0}});
  const old=rows.filter(r=>r.has0),hasPrev=old.length>0;
  const t10=S.t10,t10then=old.filter(r=>r.then!=null&&r.then<=10).length,t10now=old.filter(r=>r.cur!=null&&r.cur<=10).length;
  const t3=S.t3,visThen=Math.round(old.reduce((s,r)=>s+kcl(r.k,r.then),0)),visNow=Math.round(old.reduce((s,r)=>s+kcl(r.k,r.cur),0));
  const mv=old.filter(r=>r.then!=null&&r.cur!=null&&r.then!==r.cur).map(r=>({...r,d:r.then-r.cur}));
  const gains=mv.filter(r=>r.d>0).sort((a,b)=>b.d*(b.k.vol||1)-a.d*(a.k.vol||1)).slice(0,5);
  const drops=mv.filter(r=>r.d<0).sort((a,b)=>a.d*(a.k.vol||1)-b.d*(b.k.vol||1)).slice(0,5);
  const lost=old.filter(r=>r.then!=null&&r.cur==null),fresh=rows.filter(r=>r.cur!=null&&(!r.has0||r.then==null)&&(r.k.hist||[]).length>1);
  const al=alerts().filter(a=>a.d>start);
  const acts=has('opps')?actions().filter(a=>a.s!=='done').slice(0,3):[];
  let comp='';if(p.comp&&has('comps')){const c=cmpPinned().map(d=>p.comp.list.find(x=>x.d===d)).filter(Boolean).map(c=>[c,cmpAhead(p.comp,c,S).length]).sort((a,b)=>b[1]-a[1])[0];if(c&&c[1])comp=`${noWww(c[0].d)} was ahead of you on ${c[1]} keyword${c[1]===1?'':'s'} at the last check (${fmtDay(p.comp.d)}).`}
  return{p,S,start,end,hasPrev,t10,t10then,t10now,t3,visThen,visNow,gains,drops,lost,fresh,al,acts,comp,as:has('tech')?auditStats():null};
}
const chgTxt=(n,o,unit='')=>{const d=n-o;return d?`${d>0?'up':'down'} ${num(Math.abs(d))}${unit}`:'no change'};
function digestText(D=digest()){
  const L=[`${D.p.name}: weekly SEO digest, ${fmtDay(D.start)} to ${fmtDay(D.end)}`,''];
  L.push(`Page 1 keywords: ${num(D.t10)}${D.hasPrev?` (${chgTxt(D.t10now,D.t10then)} on last week)`:''}`,`Top 3 keywords: ${num(D.t3)}`,`Estimated visits a month from tracked keywords: ${num(D.S.cl)}${D.hasPrev?` (${chgTxt(D.visNow,D.visThen)})`:''}`);
  if(!D.hasPrev)L.push('','This is the first digest, so there is nothing to compare with yet. Next week shows the changes.');
  if(D.gains.length){L.push('','Biggest gains:');D.gains.forEach(r=>L.push(`- ${r.k.kw}: #${f1(r.then)} → #${f1(r.cur)}`))}
  if(D.drops.length){L.push('','Biggest drops:');D.drops.forEach(r=>L.push(`- ${r.k.kw}: #${f1(r.then)} → #${f1(r.cur)}`))}
  if(D.lost.length)L.push('',`No longer ranking: ${D.lost.slice(0,5).map(r=>r.k.kw).join(', ')}${D.lost.length>5?` and ${D.lost.length-5} more`:''}`);
  if(D.al.length)L.push('',`Alerts this week: ${D.al.filter(a=>a.lv>0).length} problems, ${D.al.filter(a=>a.lv===0).length} wins.`);
  if(D.comp)L.push('',`Competitors: ${D.comp}`);
  if(D.as?.health!=null)L.push('',`Site health: ${D.as.health}% of crawled pages have no warnings.`);
  if(D.acts.length){L.push('','This week’s top actions:');D.acts.forEach((a,i)=>L.push(`${i+1}. ${a.title}`))}
  L.push('','Sent from Sheepdog SEO by Sheepdog Marketing');
  return L.join('\n');
}
const dgCfg=()=>({to:'',day:1,sent:'',...(P()?.dg||{})});
const dgLast=()=>{const c=dgCfg(),d=new Date();d.setHours(12);while(d.getDay()!==c.day)d.setDate(d.getDate()-1);return ymd(d)};
const dgDue=()=>{const p=P();if(!p||isDemo()||RO)return false;return(dgCfg().sent||'')<dgLast()};
function dgMail(){
  const D=digest(),c=dgCfg();let body=digestText(D);if(body.length>1800)body=body.slice(0,1780)+'\n…';
  const to=c.to.split(/[\s,;]+/).filter(x=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)).map(encodeURIComponent).join(',');
  location.href=`mailto:${to}?subject=${encodeURIComponent(`${D.p.name}: weekly SEO digest, ${fmtDay(D.end)}`)}&body=${encodeURIComponent(body)}`;
  if(!RO&&!isDemo())setTimeout(()=>openDlg('Did you send it?','<p style="margin:0">Mark this week’s digest as sent so Sheepdog SEO stops reminding you until next week.</p>',()=>{dgSent()},'Mark as sent'),600);
}
function dgSent(){if(viewOnly())return;const p=P();p.dg={...dgCfg(),sent:today()};save(p.id);render();toast('Marked as sent')}
function dgSet(){
  if(viewOnly())return;const c=dgCfg(),p=P();
  openDlg('Weekly digest settings',`<label><span>Send to (email addresses, separated by commas)</span><input name="to" type="text" inputmode="email" maxlength="400" value="${esc(c.to)}" placeholder="you@business.co.uk, manager@business.co.uk"></label>
  <label><span>Remind me on</span><select name="day">${WDAYS.map((d,i)=>`<option value="${i}"${c.day===i?' selected':''}>${d}</option>`).join('')}</select></label>
  <p class="hint" style="margin:0">These addresses are saved with this website in your private account. On the day you choose, the digest shows as due in the sidebar.</p>`,fd=>{p.dg={...c,to:fd.get('to').trim(),day:+fd.get('day')};save(p.id);render();toast('Digest settings saved')});
}
function renderDigest(){
  const D=digest(),c=dgCfg(),own=!isDemo(),due=dgDue();
  const li=(r)=>`<li data-act="kwOpen" data-k="${esc(r.k.id)}" tabindex="0" role="link"><span>${esc(r.k.kw)}</span><b>#${f1(r.then)} → #${f1(r.cur)}</b></li>`;
  const kp=(l,v,s,g)=>`<div class="dk"${g?' '+goA(...g):''}><span>${l}</span><b>${v}</b>${s?`<small>${s}</small>`:''}</div>`;
  $('#v-digest').innerHTML=`<section><div class="chh"><div><h2>Weekly digest</h2><p class="hint" style="margin:4px 0 0">A one-page summary of the last 7 days to send to yourself, your team or your boss.</p></div>
   <div class="row"><button class="sm pri" data-act="dgMail">Open in email app</button><button class="sm" data-act="dgCopy">Copy text</button>${own&&!RO?`<button class="sm ghost" data-act="dgSet">Settings</button>`:''}</div></div>
   ${own?`<div class="card dgs${due?' due':''}"><span class="grow">${due?`<b>This week’s digest is due.</b> `:''}${c.to?`Goes to ${esc(c.to)}`:'No recipients yet: add them in Settings.'} · Reminder every ${WDAYS[c.day]} · ${c.sent?`Last marked sent ${fmtDay(c.sent)}`:'Not sent yet'}</span>${!RO&&due?'<button class="sm" data-act="dgSent">Mark as sent</button>':''}</div>`:''}
   <p class="note" style="margin:0 0 12px">Automatic sending needs an email service, which isn’t connected yet. For now, “Open in email app” starts an email with the digest filled in.</p>
   <article class="dg" aria-label="Digest preview">
    <header><img src="brand/sd-white.png" alt="Sheepdog SEO" width="150" height="35"><span>${fmtDay(D.start)} – ${fmtDay(D.end)}</span></header>
    <div class="dgb"><h3>${esc(D.p.name)}: your week on Google</h3>
    ${D.hasPrev?'':'<p class="hint">This is the first digest, so there’s nothing to compare with yet. Next week shows what changed.</p>'}
    <div class="dks">${kp('Page 1 keywords',num(D.t10),D.hasPrev?chgTxt(D.t10now,D.t10then):'',['rankings',{band:'p10'}])}${kp('Top 3',num(D.t3),'',['rankings',{band:'t3'}])}${kp('Est. visits / month',num(D.S.cl),D.hasPrev?chgTxt(D.visNow,D.visThen):'',['opps',{to:'#oppTable'}])}</div>
    ${D.gains.length||D.drops.length?`<div class="dgc">${D.gains.length?`<div><h4 class="up">Biggest gains</h4><ul class="mv">${D.gains.map(li).join('')}</ul></div>`:''}${D.drops.length?`<div><h4 class="dn">Biggest drops</h4><ul class="mv">${D.drops.map(li).join('')}</ul></div>`:''}</div>`:D.hasPrev?'<p>No keyword moved this week.</p>':''}
    ${D.lost.length?`<p><b>No longer ranking:</b> ${D.lost.slice(0,5).map(r=>esc(r.k.kw)).join(', ')}${D.lost.length>5?` and ${D.lost.length-5} more`:''}</p>`:''}
    ${D.al.length?`<p><b>Alerts this week:</b> ${D.al.filter(a=>a.lv>0).length} problems and ${D.al.filter(a=>a.lv===0).length} wins. <button class="linkb" data-tab="alerts">See alerts</button></p>`:''}
    ${D.comp?`<p><b>Competitors:</b> ${esc(D.comp)}</p>`:''}
    ${D.as?.health!=null?`<p><b>Site health:</b> ${D.as.health}% of crawled pages have no warnings.</p>`:''}
    ${D.acts.length?`<h4>This week’s top actions</h4><ol class="dga">${D.acts.map(a=>`<li>${esc(a.title)}</li>`).join('')}</ol>`:''}
    </div><footer>Sent from Sheepdog SEO by Sheepdog Marketing</footer></article></section>`;
}

/* ----- competitors ----- */
const cmpCap=()=>TIERS[tier()].comps||0;
function cmpPinned(){const p=P(),cp=p?.comp;const pin=(p?.cmpPin||[]).slice(0,cmpCap());if(pin.length||!cp)return pin;return cp.list.filter(c=>!(p.cmpHide||[]).includes(c.d)).slice(0,Math.min(3,cmpCap())).map(c=>c.d)}
function cmpRun(){
  const p=P();if(viewOnly())return;
  if(!mcp||!p.oseo){openDlg('Connect OpenSEO first','<p style="margin:0">Competitor checks use OpenSEO. Connect this website to an OpenSEO project in Search &amp; links, then come back.</p>',null);return}
  const n=KW().length;if(!n){toast('Add some keywords first');return}
  if(capBlock('cmp'))return;
  const opts=[...[10,25,50].filter(x=>x<n),Math.min(n,100)];
  openDlg('Check your competitors',`<p style="margin:0">Looks at Google’s results for your highest-volume keywords and finds the websites that show up most, with their position on each keyword.</p>
  <label><span>How many keywords to check</span><select name="n">${[...new Set(opts)].map(x=>`<option value="${x}"${x===Math.min(25,n)?' selected':''}>${x===n?`All ${x}`:`Top ${x}`} by search volume</option>`).join('')}</select></label>
  <p class="hint" style="margin:0">Uses OpenSEO credits: a one-keyword check used 12 credits, and checking more keywords costs more. Check your balance in OpenSEO first.</p>`,fd=>{runCmp(+fd.get('n'))},'Run check');
}
async function runCmp(n){
  const p=P();if(!(n>0))return;const kws=[...KW()].sort((a,b)=>(b.vol||0)-(a.vol||0)).slice(0,n).map(k=>k.kw.slice(0,120));
  const dom=String(p.oseo.domain||p.domain||'').replace(/^https?:\/\//,'').replace(/\/.*$/,'').replace(/^www\./,'');
  toast('Checking competitors…');
  try{
    const pl=(await mcp.callTool('OpenSEO','find_serp_competitors',{projectId:p.oseo.id,keywords:kws,limit:20,resultTypes:['organic'],...(dom?{excludeDomains:[dom,'www.'+dom]}:{})},{cache:false})).payload;
    const L=pl?.competitors;if(!Array.isArray(L))throw{message:pl?.error?.message||pl?.error||pl?.message||'OpenSEO returned no competitor data.'};
    const list=L.filter(c=>c?.domain&&noWww(c.domain)!==dom).map(c=>{const ps={};Object.entries(c.keywords_positions||{}).forEach(([k,v])=>{const a=(Array.isArray(v)?v:[v]).map(Number).filter(x=>x>0);if(a.length)ps[k.toLowerCase()]=Math.min(...a)});
      return{d:String(c.domain),avg:+c.avg_position||null,vis:+c.visibility||0,etv:Math.round(+c.etv||0),n:+c.keywords_count||Object.keys(ps).length,pos:ps}});
    p.comp={d:today(),at:Date.now(),kws:kws.map(k=>k.toLowerCase()),list};save(p.id);capUse('cmp');render();toast(`Found ${list.length} competitor${list.length===1?'':'s'}`);
  }catch(e){toast(errText(e))}
}
function cmpPin(t){
  const p=P(),d=t.dataset.d;if(viewOnly())return;
  const cur=cmpPinned();let pin=[...cur];
  if(pin.includes(d))pin=pin.filter(x=>x!==d);else{if(pin.length>=cmpCap()){toast(`Your plan follows up to ${cmpCap()} competitors. Unfollow one first${tier()==='growth'?', or move to Enterprise for 5':''}.`);return}pin.push(d)}
  p.cmpPin=pin;save(p.id);render();
}
function cmpHide(t){const p=P(),d=t.dataset.d;if(viewOnly())return;p.cmpHide=[...new Set([...(p.cmpHide||[]),d])];p.cmpPin=cmpPinned().filter(x=>x!==d);save(p.id);render();toast(`${noWww(d)} hidden. Directories and marketplaces are often worth hiding.`)}
function cmpUnhide(){const p=P();if(viewOnly())return;p.cmpHide=[];save(p.id);render()}
function cmpAdd(){
  if(viewOnly())return;
  openDlg('Follow a competitor',`<label><span>Their website</span><input name="d" required maxlength="120" placeholder="competitor.co.uk"></label><p class="hint" style="margin:0">Positions show after the next competitor check, for the keywords you track.</p>`,fd=>{
    const d=String(fd.get('d')).trim().toLowerCase().replace(/^https?:\/\//,'').replace(/\/.*$/,'');if(!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)){toast('Enter a website address like competitor.co.uk');return false}
    const p=P(),pin=cmpPinned();if(pin.some(x=>noWww(x)===noWww(d))){toast('Already following');return}if(pin.length>=cmpCap()){toast(`Your plan follows up to ${cmpCap()} competitors. Unfollow one first.`);return false}
    const ex=p.comp?.list.find(c=>noWww(c.d)===noWww(d));p.cmpPin=[...pin,ex?ex.d:d];save(p.id);render();toast(`Following ${noWww(d)}`)},'Follow');
}
function renderComps(){
  const p=P(),cp=p.comp,S=stats(),hide=new Set(p.cmpHide||[]),pin=cmpPinned(),cap=cmpCap(),f=ui.hf||'all';
  const vis=(cp?.list||[]).filter(c=>!hide.has(c.d));
  const by=new Map(S.ks.map(k=>[k.kw.toLowerCase(),k]));
  const head=`<div class="chh"><div><h2>Competitors</h2><p class="hint" style="margin:4px 0 0">${cp?`Last checked ${fmtDay(cp.d)} across ${cp.kws.length} keyword${cp.kws.length===1?'':'s'}. Following ${pin.length} of ${cap}.`:'Who else shows up on Google for the keywords you track.'}</p>${capHint('cmp')}</div>
   <div class="row">${RO?'':`<button class="sm ghost" data-act="cmpAdd">Follow a website</button><button class="sm pri" data-act="cmpRun">${cp?'Check again':'Check competitors'}</button>`}</div></div>`;
  if(!cp){$('#v-comps').innerHTML=`<section>${head}<div class="card"><p style="margin:0"><b>No competitor check yet.</b></p><p class="hint">Run a check to see which websites rank for your keywords, how visible they are, and where they’re ahead of you. Then follow up to ${cap} of them to compare keyword by keyword and get alerts when they pull ahead.</p>${p.cmpPin?.length?`<p class="hint" style="margin:0">Following: ${p.cmpPin.map(d=>esc(noWww(d))).join(', ')}. Positions appear after the first check.</p>`:''}</div></section>`;return}
  const F=pin.map(d=>cp.list.find(c=>c.d===d)||{d,pos:{},missing:true});
  const rows=cp.kws.map(kw=>{const k=by.get(kw),me=k?S.inf.get(k).cur:null;const th=F.map(c=>c.pos[kw]??null);const best=th.filter(x=>x!=null);const behind=best.some(x=>me==null||x<me),ahead=me!=null&&th.every(x=>x==null||me<x);return{kw,k,me,th,behind,ahead}});
  const R=rows.filter(r=>f==='all'||(f==='behind'?r.behind:r.ahead));
  $('#v-comps').innerHTML=`<section>${head}
  <div class="card" style="padding:0"><div class="scroll"><table class="stack cmpt"><thead><tr><th>Website</th><th class="r">Visibility</th><th class="r">Avg position</th><th class="r">Your keywords</th><th class="r">Ahead of you on</th><th></th></tr></thead><tbody>
  ${vis.map(c=>{const ah=cmpAhead(cp,c,S).length,on=pin.includes(c.d);return`<tr style="cursor:default"><td><b>${esc(noWww(c.d))}</b>${on?' <span class="newt fol">Following</span>':''}</td><td class="r">${Math.round(c.vis*100)}%</td><td class="r">${c.avg!=null?'#'+f1(Math.round(c.avg*10)/10):'—'}</td><td class="r">${num(c.n)}</td><td class="r">${ah?`<b class="lose">${ah}</b>`:'0'}</td><td class="r nw">${RO?'':`<button class="sm${on?' ghost':''}" data-act="cmpPin" data-d="${esc(c.d)}">${on?'Unfollow':'Follow'}</button> <button class="sm ghost" data-act="cmpHide" data-d="${esc(c.d)}" aria-label="Hide ${esc(noWww(c.d))}">Hide</button>`}</td></tr>`}).join('')||'<tr><td colspan="6" class="hint">No competitors found in the last check.</td></tr>'}
  </tbody></table></div>${hide.size?`<p class="hint" style="margin:10px 14px">${hide.size} hidden. <button class="linkb" data-act="cmpUnhide">Show all</button></p>`:''}</div></section>
  <section><div class="chh"><h3>Head to head <button class="sm ghost" data-act="csvH2h">Download CSV</button></h3><div class="chips" role="group" aria-label="Show">${[['all','All',rows.length],['behind','They’re ahead',rows.filter(r=>r.behind).length],['ahead','You lead',rows.filter(r=>r.ahead).length]].map(([v,l,c])=>`<button class="chip" data-act="hF" data-v="${v}" aria-pressed="${f===v}">${l} <b>${c}</b></button>`).join('')}</div></div>
  ${F.length?`<div class="card" style="padding:0"><div class="scroll"><table class="stack h2h"><thead><tr><th>Keyword</th><th class="r">Searches</th><th class="r">You</th>${F.map(c=>`<th class="r">${esc(noWww(c.d))}</th>`).join('')}</tr></thead><tbody>
  ${R.map(r=>`<tr ${r.k?`data-k="${esc(r.k.id)}" tabindex="0"`:'style="cursor:default"'}><td>${esc(r.k?.kw||r.kw)}</td><td class="r">${num(r.k?.vol)}</td><td class="r"><b>${r.me!=null?'#'+f1(r.me):'—'}</b></td>${r.th.map(x=>`<td class="r ${x!=null&&(r.me==null||x<r.me)?'lose':x!=null?'win':''}">${x!=null?'#'+x:'—'}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${3+F.length}" class="hint">Nothing in this view.</td></tr>`}
  </tbody></table></div></div><p class="note">Red means the competitor is ahead of you. “—” means not in the top 100 when checked.${F.some(c=>c.missing)?' Websites you follow that weren’t in the last check show positions after the next one.':''}</p>`:`<p class="hint">Follow a competitor above to compare keyword by keyword.</p>`}</section>`;
}
const GROW={alSeen,alSet,alF:t=>{ui.alf=t.dataset.v;renderAlerts()},dgMail,dgCopy:()=>copy(digestText(),'Digest'),dgSent,dgSet,cmpRun,cmpPin,cmpHide,cmpUnhide,cmpAdd,hF:t=>{ui.hf=t.dataset.v;renderComps()}};
