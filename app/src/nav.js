/* ---------- click-through: figures and boxes open the section behind them ---------- */
// Filters the Keywords page can be opened with that have no chip of their own
const XBAND={p10:'Top 10',rk:'Ranking in Google',p50:'21–50',p100:'51–100',nr:'Not ranking',up:'Improved',dn:'Declined'};
const GO_N={rankings:'Keywords',gsc:'Search Console',ga:'Google Analytics',opps:'Opportunities',improve:'Improvements',tech:'Technical SEO',data:'Search & links',branches:TABN?.branches||'Branches'};
// Attributes that make an element open a section: goA('rankings',{band:'t3',sort:'chg',to:'#id'})
function goA(tab,o={}){
  return `data-go="${esc(tab)}"${o.band!=null?` data-gband="${esc(o.band)}"`:''}${o.sort?` data-gsort="${esc(o.sort)}"`:''}${o.to?` data-gto="${esc(o.to)}"`:''}${o.q!=null?` data-gq="${esc(o.q)}"`:''}${o.tq!=null?` data-gtq="${esc(o.tq)}"`:''} title="Open ${esc(o.band&&XBAND[o.band]?XBAND[o.band]+' keywords':GO_N[tab]||tab)}"`;
}
function go(tab,o={}){
  if(dlg.open)dlg.close();
  if(o.band!=null){ui.band=o.band;ui.q='';ui.br=''}
  if(o.q!=null){ui.q=o.q;ui.band='';ui.br=''}
  if(o.tq!=null)ui.tq=o.tq;
  if(o.sort)ui.sort=o.sort;
  ui.tab=TABS.includes(tab)?tab:'overview';
  if(location.hash!=='#'+ui.tab)history.pushState(null,'','#'+ui.tab);
  saveUi?.();render();navOpen?.(false);
  const to=o.to||(tab==='rankings'&&(o.band!=null||o.q!=null)?'.fchips':null);
  requestAnimationFrame(()=>{const el=to&&document.querySelector('#v-'+ui.tab+' '+to);
    if(el){el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),1400)}
    else scrollTo({top:0})});
}
function goFrom(t){const d=t.dataset;go(d.go,{band:d.gband,sort:d.gsort,to:d.gto,q:d.gq,tq:d.gtq})}
document.addEventListener('click',e=>{const t=e.target.closest('[data-go]');if(!t||e.target.closest('a,input,select,textarea'))return;e.preventDefault();goFrom(t)});
// Non-button items (list rows, chart bars) work from the keyboard too
document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const t=e.target.closest?.('[data-go]');if(!t||t.tagName==='BUTTON')return;e.preventDefault();goFrom(t)});
new MutationObserver(()=>{for(const el of document.querySelectorAll('[data-go]:not(button):not([tabindex])')){el.tabIndex=0;el.setAttribute('role','link')}}).observe(document.body,{childList:true,subtree:true});

// Opening an alert marks it as read
document.addEventListener('click',e=>{const t=e.target.closest?.('[data-alk]');if(!t)return;const s=(ui.rd??={})[ui.pid]??=[];if(!s.includes(t.dataset.alk)){s.unshift(t.dataset.alk);s.length=Math.min(s.length,500);saveUi();setTimeout(()=>{if(ui.tab==='alerts')renderAlerts();updNav()},0)}},true);
Object.assign(GROW,{kwOpen:t=>kwDetail(t.dataset.k),
  brF:t=>{ui.brf=ui.brf===t.dataset.v?'':t.dataset.v;renderBranches()},
  brSort:t=>{const k=t.dataset.k;ui.brs=ui.brs===k?'-'+k:k;renderBranches()},
  rpEditBrand:()=>{ui.bkOpen=true;bkRefresh();$('.bk')?.scrollIntoView({behavior:'smooth',block:'start'})}});
