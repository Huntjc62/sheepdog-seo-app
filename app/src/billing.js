/* ---------- card payments (standalone version). Stripe takes the money; the server decides the plan. ---------- */
let BILL=null,BILL_BUSY=false,BILL_WAIT=false,BILL_ERR='';
const bDay=d=>d?new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}):'';
const pence=n=>'£'+(Math.abs(n)/100).toLocaleString('en-GB',{minimumFractionDigits:n%100?2:0,maximumFractionDigits:2});
const billOpen=()=>!!BILL?.sub&&['active','trialing','past_due','unpaid','paused'].includes(BILL.sub.status);
/* pays (or should pay) by card: not staff, not invoiced, not free */
const billMine=()=>sdOn()&&!isAdm()&&can('see_plan')&&!comp()&&docs.s_plan?.bill==='card';
const billDue=()=>billMine()&&docs.s_plan.due===true;
const billCost=(t,x,b)=>(TIERS[t].p+45*x)*(b==='yearly'?10:1);
async function billLoad(action='status'){
  if(!sdOn()||!can('see_plan')||BILL_BUSY)return;BILL_BUSY=true;
  try{BILL=await SD.fn('billing',{action});BILL_ERR=''}catch(e){BILL_ERR=e.message}
  BILL_BUSY=false;renderBnr();if(ui.tab==='plan'&&projects().length)renderPlan()}
function billBnr(){
  if(BILL_WAIT)return'<div class="bnr" role="status"><span class="grow"><b>Setting up your subscription…</b> Stripe is confirming your payment. This usually takes a few seconds.</span></div>';
  if(!billMine())return'';
  const s=BILL?.sub;
  if(billOpen()&&['past_due','unpaid'].includes(s.status))return`<div class="bnr warn"><span class="grow"><b>Your last payment didn’t go through.</b> ${s.status==='unpaid'?'Checks are paused until it does.':'We’ll keep trying your card. Update it to avoid losing access.'}</span><button class="sm pri" data-act="billPortal">Update card</button></div>`;
  if(billDue())return`<div class="bnr warn"><span class="grow"><b>${s&&s.status!=='none'?'Your subscription has ended.':'Your subscription hasn’t started yet.'}</b> You can still look around, but checks that use your plan are paused.</span>${BILL&&!BILL.ready?'<span class="hint">Card payments open soon</span>':`<button class="sm pri" data-act="billPick" data-t="${esc(myPlan())}">${s&&s.status!=='none'?'Restart subscription':'Start subscription'}</button>`}</div>`;
  if(billOpen()&&s.ends)return`<div class="bnr"><span class="grow"><b>Your subscription ends on ${esc(bDay(s.ends))}.</b> You keep full access until then.</span><button class="sm" data-act="billPortal">Keep my subscription</button></div>`;
  return'';
}
function billCard(){
  if(!sdOn()||!can('see_plan'))return'';
  if(isAdm()){
    const B=BILL;if(!B)return BILL_ERR?`<div class="card" style="margin:0 0 14px"><h3>Card payments</h3><p class="hint">${esc(BILL_ERR)}</p></div>`:'';
    const live=B.mode==='live';
    return`<div class="card" id="billCard" style="margin:0 0 14px"><div class="chh"><h3 style="margin:0">Card payments</h3>${B.key?`<span class="${B.ready?'yes':'hint'}">${B.ready?(live?'Live: taking real payments':'Test mode: no real money'):'Not set up yet'}</span>`:'<span class="hint">Off</span>'}</div>
    ${!B.key?`<p class="hint">To switch these on, add your Stripe secret key in Supabase, under Edge Functions, Secrets, with the name <b>STRIPE_SECRET_KEY</b>. Start with a test key (sk_test_…). Then come back and refresh this page.</p>`
     :`<p class="hint">${B.ready?'Choose “By card” for someone on the Users page and they can subscribe here. Run set-up again if you change prices or switch to your live key.':'Your key is in place. Set-up adds the plans, prices, billing pages and update messages to Stripe for you. It’s safe to run more than once.'}</p><div class="row"><button class="sm ${B.ready?'':'pri'}" data-act="billSetup">${B.ready?'Run set-up again':`Set up Stripe (${live?'live':'test'} mode)`}</button></div>`}</div>`}
  if(!billMine())return comp()||!docs.s_plan?.bill?'':'<p class="note" style="margin:0 0 14px">Sheepdog Marketing invoices you for this plan. To change it, <a href="/contact">get in touch</a>.</p>';
  const s=BILL?.sub;
  if(!billOpen())return'';
  return`<div class="card" style="margin:0 0 14px"><div class="chh"><h3 style="margin:0">Your subscription</h3><button class="sm" data-act="billPortal">Manage billing</button></div>
  <p style="margin:6px 0 0"><b>${esc(TIERS[s.plan]?.n||'')}</b>${s.extra?` with ${s.extra} extra website${s.extra===1?'':'s'}`:''}, paid ${s.billing==='yearly'?'yearly':'monthly'} by card. ${s.ends?`Ends on ${esc(bDay(s.ends))}.`:`Renews on ${esc(bDay(s.renews))}.`}</p>
  <p class="hint" style="margin:4px 0 0">Update your card, download invoices or cancel under “Manage billing”.</p></div>`;
}
function billBtn(t,cur){
  if(!billMine()||!BILL?.ready||isDemo())return'';
  if(!billOpen())return`<button class="${t===cur?'pri':''}" data-act="billPick" data-t="${t}">Subscribe to ${esc(TIERS[t].n)}</button>`;
  if(t===cur)return`<span class="cur">Your plan</span><button class="ghost" data-act="billPick" data-t="${t}">Change websites or billing</button>`;
  return`<button class="${TORD.indexOf(t)>TORD.indexOf(cur)?'pri':''}" data-act="billPick" data-t="${t}">${TORD.indexOf(t)>TORD.indexOf(cur)?'Upgrade':'Switch'} to ${esc(TIERS[t].n)}</button>`;
}
/* choose plan, websites and billing; then pay on Stripe, or see what a change costs today */
function billPick(t,x){
  if(!TORD.includes(t))t='starter';
  const open=billOpen(),s=BILL?.sub,b=open?s.billing:'monthly';x=x??(open?s.extra:extras());
  openDlg(open?'Change your subscription':'Start your subscription',`<label><span>Plan</span><select name="plan">${TORD.map(k=>`<option value="${k}"${k===t?' selected':''}>${esc(TIERS[k].n)} · ${gbp(TIERS[k].p)} a month</option>`).join('')}</select></label>
  <div class="grid2"><label><span>Pay</span><select name="billing"><option value="monthly"${b==='monthly'?' selected':''}>Monthly</option><option value="yearly"${b==='yearly'?' selected':''}>Yearly (2 months free)</option></select></label>
  <label><span>Extra websites</span><input name="extra" type="number" min="0" max="50" step="1" value="${x}"></label></div>
  <div class="usebox" id="billSum" aria-live="polite"></div>
  <p class="hint" style="margin:0">${open?'Next you’ll see exactly what you’d pay today before anything changes.':'You’ll pay on Stripe’s secure page. It renews automatically until you cancel, which you can do at any time.'} See our <a href="/terms" target="_blank" rel="noopener">Terms of Service</a> and <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</p>`,fd=>{
    const w={plan:fd.get('plan'),billing:fd.get('billing'),extra:Math.max(0,Math.min(50,Math.floor(+fd.get('extra')||0)))};
    open?billPreview(w):billGo('checkout',w,'Opening the payment page…');
  },open?'See what it costs':'Continue to payment');
  const f=$('#dlgf'),sum=()=>{const k=f.plan.value,n=Math.max(0,Math.min(50,Math.floor(+f.extra.value||0))),y=f.billing.value,sites=TIERS[k].sites+n,own=ownProjects().length;
    $('#billSum').innerHTML=`<b>${gbp(billCost(k,n,y))} a ${y==='yearly'?'year':'month'}</b> for ${sites} website${sites===1?'':'s'}${own>sites?`. <b class="lose">You have ${own}, so ${own-sites} would become view only.</b>`:''}`};
  f.addEventListener('input',sum);sum();
}
async function billGo(action,body,msg){toast(msg);try{const r=await SD.fn('billing',{action,...body});if(!r.url)throw new Error('Stripe didn’t open. Please try again.');location.assign(r.url)}catch(e){openDlg('Couldn’t open billing',`<p style="margin:0">${esc(e.message)}</p>`,null)}}
async function billPreview(w){
  toast('Working out the cost…');
  try{const r=await SD.fn('billing',{action:'preview',...w});
    const less=rtUsage().sched>(TIERS[w.plan].rtc+RT_EXTRA*w.extra);
    openDlg('Confirm the change',`<p style="margin:0"><b>${esc(TIERS[w.plan].n)}</b>${w.extra?` with ${w.extra} extra website${w.extra===1?'':'s'}`:''}: ${gbp(billCost(w.plan,w.extra,w.billing))} a ${w.billing==='yearly'?'year':'month'}, starting now.</p>
    <div class="usebox">${r.due>0?`You’ll pay <b>${pence(r.due)}</b> today, after taking off what you’ve already paid for the rest of this period.`:r.total<0?`Nothing to pay today. <b>${pence(r.total)}</b> goes towards your next bills.`:'Nothing to pay today.'}</div>
    ${less?'<p class="hint" style="margin:0">Your scheduled rank tracking is bigger than this plan’s allowance, so the largest schedules will be switched to “Only when I ask”.</p>':''}`,()=>{billChange({...w,at:r.at})},r.due>0?`Pay ${pence(r.due)} and change`:'Confirm change');
  }catch(e){openDlg('Can’t make that change',`<p style="margin:0">${esc(e.message)}</p>`,null)}
}
async function billChange(w){
  toast('Changing your plan…');
  try{const r=await SD.fn('billing',{action:'change',...w});
    if(!r.ok){openDlg('One more step',`<p style="margin:0">Your bank needs you to confirm this payment, or your card was declined. Your plan changes once it’s paid; until then nothing is different.</p>${r.pay_url?`<p style="margin:0"><a href="${esc(r.pay_url)}" target="_blank" rel="noopener">Finish the payment on Stripe</a></p>`:''}`,null);return}
    BILL=r;await billPlan();render();toast(`You’re now on ${TIERS[myPlan()].n}`);
  }catch(e){openDlg('Couldn’t change your plan',`<p style="margin:0">${esc(e.message)}</p>`,null)}
}
/* read the plan back from the server; only Stripe's updates can change it */
async function billPlan(){try{const{data}=await SD.sb.from('docs').select('data').eq('col','priv').eq('id','s_plan').eq('owner',SD.uid).maybeSingle();if(data?.data)docs.s_plan={...data.data}}catch(e){}}
async function billReturn(){
  const q=new URLSearchParams(location.search),c=q.get('checkout'),b=q.get('billing');if(!c&&!b)return billLoad();
  history.replaceState(null,'',location.pathname+location.hash);
  if(c==='cancelled'){toast('No payment was taken');return billLoad()}
  if(b)return billLoad('refresh').then(billPlan).then(()=>render());
  BILL_WAIT=true;renderBnr();
  for(let i=0;i<8;i++){await billLoad('refresh');await billPlan();if(billOpen()&&!billDue())break;await new Promise(r=>setTimeout(r,2500))}
  BILL_WAIT=false;render();
  if(billOpen()&&!billDue())openDlg('You’re all set',`<p style="margin:0">Your <b>${esc(TIERS[myPlan()].n)}</b> plan is on. A receipt is on its way from Stripe.</p>`,null);
  else openDlg('Still confirming',`<p style="margin:0">Stripe hasn’t confirmed your payment yet. You don’t need to pay again: refresh this page in a few minutes. If it still isn’t on, <a href="/contact">contact us</a>.</p>`,null);
}
async function billSetup(){
  toast('Setting up Stripe. This takes a few seconds…');
  try{const r=await SD.fn('billing',{action:'setup'});BILL=r;renderPlan();openDlg('Stripe is ready',`<p style="margin:0">${r.done.length?'Added to your Stripe account:':'Everything was already in place.'}</p>${r.done.length?`<ul style="margin:0;padding-left:20px">${r.done.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}<p class="hint" style="margin:0">${r.mode==='live'?'This is live mode, so customers will be charged for real.':'This is test mode. Try it with card number 4242 4242 4242 4242, any future date and any security code.'}</p>`,null)}
  catch(e){openDlg('Couldn’t set up Stripe',`<p style="margin:0">${esc(e.message)}</p>`,null)}
}
Object.assign(GROW,{billPick:t=>billPick(t.dataset.t,t.dataset.x==null?undefined:+t.dataset.x),billPortal:()=>billGo('portal',{},'Opening your billing page…'),billSetup});
