/* ---------- branded PDF reports ---------- */
const RPT=[
 ['full','Monthly SEO report','Everything: key figures, actions, opportunities, locations, services, technical health, backlinks and rankings.',['commentary','actions','opps','branches','services','tech','links','keywords'],'rpt_full'],
 ['branch','Location report','One location’s rankings, opportunities and page health. Good for sending to a branch or franchisee.',['commentary','bkw','bopps','bpage'],'rpt_branch'],
 ['tech','Technical audit','Site health, issues with how to fix them, speed scores and pages needing work.',['commentary','tech','techall','dup'],'rpt_tech'],
 ['keywords','Keyword rankings','Every tracked keyword with position, change, search volume and ranking page.',['commentary','keywords'],''],
 ['actions','Action plan','The prioritised SEO to-do list with status, for a meeting or hand-over.',['commentary','actions','opps'],'rpt_actions'],
];
const RSEC={commentary:'Commentary',actions:'Action plan',opps:'Keyword opportunities',branches:'Branch performance',services:'Services',tech:'Technical health',techall:'All technical issues',dup:'Recycled page addresses',links:'Backlinks',keywords:'Keyword rankings',bkw:'Branch keywords',bopps:'Branch opportunities',bpage:'Branch page health'};
let dl=null,dlReady=false,pdfLib=null;
(async()=>{try{dl=await window.claude?.use?.('downloads')||null}catch(e){dl=null}dlReady=true;if(ui.tab==='reports'&&P())renderReports()})();
const RS=()=>{ui.rp??={type:'keywords',br:'',for:'',by:'',period:'',note:'',sec:null};return ui.rp};
const periodDef=()=>new Date().toLocaleDateString('en-GB',{month:'long',year:'numeric'});
const SECF={actions:'opps',opps:'opps',branches:'locations',services:'services',tech:'tech',techall:'tech',dup:'tech',links:'links',bpage:'tech'};
const secOk=k=>(!SECF[k]||has(SECF[k]))&&(k!=='branches'||BR.length)&&(k!=='services'||SV.length)&&(!['tech','techall','dup','bpage'].includes(k)||A())&&(k!=='dup'||auditStats()?.dup?.length)&&(k!=='links'||P()?.bl);
const rptOk=t=>(!t[4]||has(t[4]))&&(t[0]!=='branch'||BR.length);
function rType(){const r=RS();let t=RPT.find(x=>x[0]===r.type);if(!t||!rptOk(t)){t=RPT.find(rptOk);r.type=t[0]}if(t[0]==='branch'&&!BRN[r.br])r.br=BR[0]?.[0]||'';return t}
function rSecs(){const r=RS(),t=rType();return(r.sec&&r.sec.t===r.type?r.sec.on:t[3]).filter(secOk)}
function renderReports(){
  const r=RS(),t=rType(),on=rSecs(),B=rb();
  $('#v-reports').innerHTML=`
  ${bkCard()}
  <section class="rpw">
   <form id="rpForm" class="card rpf">
    <h2>Create a branded report</h2>
    <fieldset class="rpt"><legend>Report</legend>${RPT.map(x=>{const[k,n,d,,f]=x,ok=rptOk(x),nm=k==='branch'?LOC+' report':n;return`<label class="rpo${k===r.type?' on':''}${ok?'':' lk'}"><input type="radio" name="rtype" value="${k}"${k===r.type?' checked':''}${ok?'':' disabled'}><b>${esc(nm)}${ok?'':' '+lockTag(f||'locations')}</b><small>${esc(ok||!f||has(f)?d:`Part of the ${TIERS[need(f)].n} plan.`)}${k==='branch'&&has('locations')&&!BR.length?' Add locations in the account settings first.':''}</small></label>`}).join('')}</fieldset>
    ${r.type==='branch'?`<label><span>${esc(LOC)}</span><select id="rpBr">${[...BR].sort((a,b)=>a[1].localeCompare(b[1])).map(([s,n])=>`<option value="${s}"${s===r.br?' selected':''}>${esc(n)}</option>`).join('')}</select></label>`:''}
    <fieldset><legend>Sections</legend><div class="attrs">${t[3].map(k=>{const ok=secOk(k);return`<label${ok?'':' class="lk"'}><input type="checkbox" name="rsec" value="${k}"${on.includes(k)?' checked':''}${ok?'':' disabled'}> ${esc(secName(k))}${ok?'':SECF[k]&&!has(SECF[k])?' '+lockTag(SECF[k]):' <small class="sub">(no data yet)</small>'}</label>`}).join('')}</div></fieldset>
    <div class="grid2"><label><span>Prepared for</span><input id="rpFor" value="${esc(r.for)}" placeholder="e.g. ${esc(P()?.name||'Client')} marketing team"></label>
    <label><span>Prepared by</span><input id="rpBy" value="${esc(r.by)}" placeholder="Your name or agency"></label></div>
    <label><span>Period</span><input id="rpPer" value="${esc(r.period||periodDef())}"></label>
    <label><span>Commentary (optional)</span><textarea id="rpNote" placeholder="Your summary of the month: what changed, what you did, what's next.">${esc(r.note)}</textarea></label>
    <div class="row">${dl?'<button type="button" class="pri" data-act="rpPdf">Download PDF</button>':''}<button type="button" data-act="rpCopy">Copy summary text</button></div>
    <p class="hint" id="rpMsg">${dlReady&&!dl?'Saving files isn’t available in this view. Open the tracker in claude.ai to download PDFs; you can still copy the summary.':`${esc(B.desc)}, with today’s data from this account.`}</p>
   </form>
   <div class="rpp" aria-label="Report preview">${rpPreview()}</div>
  </section>`;
}
function rpPreview(){
  const r=RS(),t=rType(),on=rSecs(),S=stats(),as=auditStats(),B=rb(ui.bk&&ui.bk._pid===P()?.id?ui.bk:undefined);
  const title=t[0]==='branch'?`${P().name} ${BRN[r.br]}`:t[1];
  return`    <div class="pv" style="--b1:${B.hex[0]};--b2:${B.hex[1]};--b3:${B.hex[2]};--b4:${B.hex[3]}">
      <div class="pvc"${has('cobrand')&&!RO&&can('edit_settings')?' data-act="rpEditBrand" title="Edit report branding" tabindex="0" role="button"':''}>${B.prevLogo?`<img src="${esc(B.prevLogo)}" alt="" class="${B.chip?'chip':''}">`:''}<div class="pvs" aria-hidden="true"></div>
        <span class="pve">${esc(r.period||periodDef())}</span><b>${esc(title)}</b><small>${esc(P()?.domain||'')}${r.for?` · for ${esc(r.for)}`:''}</small></div>
      <div class="pvk">${(r.type==='branch'?brKpis(r.br):repKpis(S,as)).slice(0,4).map(([l,v],i)=>`<div${r.type==='branch'?(i===0?` data-br="${esc(r.br)}" tabindex="0" role="link" title="Open ${esc(BRN[r.br]||'')}"`:''):' '+goA(...[['rankings',{band:'rk'}],['rankings',{band:'p10'}],['rankings',{band:'t3'}],['opps',{to:'#oppTable'}]][i])}><small>${esc(l)}</small><b>${esc(v)}</b></div>`).join('')}</div>
      <ol class="pvl">${on.map(k=>`<li>${esc(secName(k))}</li>`).join('')}</ol>
      <div class="pvf"><span>${esc(B.foot)}</span>${B.sd?`<span class="pvsd">Powered by <img src="${esc(SDB.logoC)}" alt="Sheepdog SEO"></span>`:''}</div>
    </div>
    <p class="note">Preview of the cover and contents. The PDF is A4 with a header, footer and page numbers on every page. <b>${esc(B.mode)}</b>.</p>
`;
}
function repKpis(S,as){const p=P(),B=p.bl;return[['Keywords ranking',num(p.rkTotal||S.rk.length)],['On page 1',`${S.t10} of ${S.ks.length}`],['In the top 3',num(S.t3)],['Est. visits / month',num(S.cl)],...(has('links')?[['Websites linking',num(B?.sum?.referringDomains)]]:[]),...(has('locations')&&BR.length?[[`${LOCS} on page 1`,`${branchRows(S).filter(b=>b.t10).length} of ${BR.length}`]]:[]),...(has('tech')?[['Site health',as?.health!=null?as.health+'%':'—'],['Mobile speed',as?.mob!=null?as.mob+'/100':'—']]:[])]}
function brKpis(s){const b=branchRows().find(x=>x.s===s)||{ks:[]};const pg=b.pg,lm=lhOf(brPath(s),'mobile');return[['Keywords',num(b.ks.length)],['On page 1',num(b.t10)],['Best position',b.best==null?'—':'#'+f1(b.best)],['Est. visits / month',num(b.cl)],['Words on page',num(pg?.w)],['Images without alt',pg?`${pg.alt} of ${pg.img}`:'—'],['Mobile speed',lm?lm.p+'/100':'—'],['Server response',sec(pg?.ms)]]}
function rpRead(){const r=RS(),f=$('#rpForm');if(!f)return r;r.for=$('#rpFor').value.trim();r.by=$('#rpBy').value.trim();r.period=$('#rpPer').value.trim();r.note=$('#rpNote').value;r.sec={t:r.type,on:[...f.querySelectorAll('input[name=rsec]:checked')].map(i=>i.value)};try{localStorage.setItem(LS+'-rp',JSON.stringify({for:r.for,by:r.by}))}catch(e){}return r}
try{const x=JSON.parse(localStorage.getItem(LS+'-rp')||'{}');Object.assign(RS(),{for:x.for||'',by:x.by||''})}catch(e){}

function rpText(){
  const r=rpRead(),S=stats(),as=auditStats(),acts=actions().filter(a=>a.s!=='done');
  const L=[];const isB=r.type==='branch';
  L.push(`${isB?P().name+' '+BRN[r.br]:RPT.find(x=>x[0]===r.type)[1]} · ${r.period||periodDef()}`,'');
  (isB?brKpis(r.br):repKpis(S,as)).forEach(([l,v])=>L.push(`${l}: ${v}`));
  if(r.note.trim())L.push('',r.note.trim());
  if(!isB&&has('opps')){L.push('','Top actions:');acts.slice(0,5).forEach((a,i)=>L.push(`${i+1}. ${a.title}`))}
  else{const b=branchRows().find(x=>x.s===r.br);const op=b.ks.map(k=>[k,S1(k)]).filter(([k,c])=>c>3&&c<=20).sort((x,y)=>gainOf(y[0],y[1])-gainOf(x[0],x[1]));if(op.length){L.push('','Closest to the top 3:');op.slice(0,5).forEach(([k,c])=>L.push(`- ${k.kw}: #${f1(c)}, ${num(k.vol)} searches/mo`))}}
  return L.join('\n');
}

/* --- PDF --- */
async function loadPdf(){
  if(pdfLib)return pdfLib;
  const js=(src,h)=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.integrity=h;s.crossOrigin='anonymous';s.onload=ok;s.onerror=()=>no({message:'Couldn’t load the PDF tools. Check your connection and try again.'});document.head.appendChild(s)});
  if(!window.jspdf)await js('https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js','sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3');
  if(!window.autoTable&&!window.jspdf?.jsPDF?.API?.autoTable)await js('https://cdn.jsdelivr.net/npm/jspdf-autotable@5.0.8/dist/jspdf.plugin.autotable.min.js','sha384-5jk55M0XWoAw7LyhlXJe19ErOr3doBAPzxw9vahPFbvolqWa2yDk4fhHa2zuYeOa');
  const b64=async u=>{const r=await fetch(u);if(!r.ok)throw{message:'Couldn’t load '+u};const a=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
  const [fl,fr,fb]=await Promise.all(['lib/inter-light.ttf','lib/inter-regular.ttf','lib/inter-semibold.ttf'].map(b64));
  pdfLib={fl,fr,fb,b64,img:{}};return pdfLib;
}
let BC={pu:[92,77,155],nv:[51,33,115],cy:[52,187,218],pk:[243,164,187],lg:[241,243,243],ink:[31,26,58],sl:[93,88,120],ln:[227,225,236],gd:[17,119,90],bd:[179,38,30],wh:[255,255,255],am:[138,90,0]};
async function rpPdf(){
  const r=rpRead(),msg=$('#rpMsg');
  if(!r.sec.on.length){toast('Pick at least one section');return}
  const btn=$('[data-act=rpPdf]');if(btn){btn.disabled=true;btn.textContent='Building PDF…'}
  try{
    const lib=await loadPdf();await rbLoad(lib);
    const doc=buildPdf(r,lib);
    const name=`${P().name.replace(/[^A-Za-z0-9]+/g,'-')}-${r.type==='branch'?BRN[r.br].replace(/[^A-Za-z0-9]+/g,'-')+'-':''}${RPT.find(x=>x[0]===r.type)[1].replace(/[^A-Za-z]+/g,'-')}-${(r.period||periodDef()).replace(/[^A-Za-z0-9]+/g,'-')}.pdf`.replace(/-+/g,'-');
    const blob=doc.output('blob');
    try{await dl.save({filename:name,data:blob});toast('Report saved');if(msg)msg.textContent=`Saved ${name} (${Math.round(blob.size/1024)} KB, ${doc.getNumberOfPages()} pages).`}
    catch(e){if(e?.code==='declined')toast('Download cancelled');else if(e?.code==='rate_limited')toast('A save is already waiting for you to confirm');else{toast('Couldn’t save the file here');if(msg)msg.textContent='Saving files isn’t available in this view. Open the tracker in claude.ai in a browser to download.'}}
  }catch(e){toast(e?.message||'Couldn’t build the PDF')}
  finally{const b=$('[data-act=rpPdf]');if(b){b.disabled=false;b.textContent='Download PDF'}}
}
function buildPdf(r,lib){
  const RB=rb();BC={...BC,pu:RB.c[0],nv:RB.c[1],cy:RB.c[2],pk:RB.c[3]};const LW=lib.img[RB.logoW],LC=lib.img[RB.logoC]||LW;
  const {jsPDF}=window.jspdf;const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
  [['inter-light.ttf',lib.fl,'light'],['inter-regular.ttf',lib.fr,'normal'],['inter-semibold.ttf',lib.fb,'bold']].forEach(([f,d,st])=>{doc.addFileToVFS(f,d);doc.addFont(f,'Inter',st)});
  const W=210,H=297,M=16,CW=W-2*M;
  const S=stats(),as=auditStats(),p=P(),a=A(),isB=r.type==='branch',b=isB?branchRows(S).find(x=>x.s===r.br):null;
  const rTitle=isB?`${p.name} ${BRN[r.br]}`:RPT.find(x=>x[0]===r.type)[1];
  const fill=c=>doc.setFillColor(...c),col=c=>doc.setTextColor(...c),font=(st,sz)=>{doc.setFont('Inter',st);doc.setFontSize(sz)};
  const poly=(pts,c)=>{fill(c);const[x0,y0]=pts[0];const rel=[];for(let i=1;i<pts.length;i++)rel.push([pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]]);doc.lines(rel,x0,y0,[1,1],'F',true)};
  const stripes=(x,y,w,h,sw)=>{const cs=[BC.cy,BC.nv,BC.pk,BC.pu];let i=0;for(let sx=x-h;sx<x+w;sx+=sw){poly([[sx,y+h],[sx+sw,y+h],[sx+sw+h,y],[sx+h,y]],cs[i++%4])}};
  const AT=o=>{const f=window.autoTable||((d,x)=>d.autoTable(x));f(doc,Object.assign({margin:{left:M,right:M,top:30,bottom:20},styles:{font:'Inter',fontStyle:'normal',fontSize:8.6,textColor:BC.ink,cellPadding:{top:2.2,bottom:2.2,left:2.4,right:2.4},lineColor:BC.ln,lineWidth:{bottom:.2}},headStyles:{fillColor:BC.pu,textColor:BC.wh,fontStyle:'bold',fontSize:8.2},alternateRowStyles:{fillColor:[248,248,250]},theme:'plain'},o));return doc.lastAutoTable.finalY};
  let y=0;
  const newPage=()=>{doc.addPage();y=32};
  const need=h=>{if(y+h>H-22)newPage()};
  const h2=(t,eye)=>{need(24);if(eye){font('bold',7.5);col(BC.pu);doc.text(eye.toUpperCase(),M,y,{charSpace:.4});y+=6}font('light',17);col(BC.nv);doc.text(t,M,y);y+=4;fill(BC.cy);doc.rect(M,y,14,.9,'F');y+=7};
  const para=(t,sz=9.6,c=BC.ink,st='normal',w=CW)=>{font(st,sz);col(c);const ls=doc.splitTextToSize(String(t),w);ls.forEach(l=>{need(sz*.5);doc.text(l,M,y);y+=sz*.46});y+=1.5};
  const kpiGrid=(items,cols=4)=>{const gw=(CW-(cols-1)*4)/cols,gh=21;items.forEach(([l,v],i)=>{const cx=M+(i%cols)*(gw+4),cy=y+Math.floor(i/cols)*(gh+4);if(i===0){fill(BC.pu)}else fill(BC.lg);doc.roundedRect(cx,cy,gw,gh,2,2,'F');font('normal',7.4);col(i===0?BC.wh:BC.sl);doc.text(doc.splitTextToSize(l,gw-6)[0],cx+3.5,cy+6.5);font('light',16);col(i===0?BC.wh:BC.nv);doc.text(String(v),cx+3.5,cy+16)});y+=Math.ceil(items.length/cols)*(gh+4)+2};

  /* cover */
  fill(BC.nv);doc.rect(0,0,W,118,'F');
  stripes(150,0,60,118,9);
  fill(BC.nv);poly([[0,0],[150,0],[150-118*0,118],[0,118]],BC.nv);
  if(LW){const[w,h]=fitBox(LW,58,17);if(RB.chip){fill(BC.wh);doc.roundedRect(M-3,13,w+6,h+6,2,2,'F')}doc.addImage(LW.d,'PNG',M,16,w,h)}
  else{font('bold',15);col(BC.wh);doc.text(p.name,M,27)}
  const SDM=RB.sd?lib.img[SDB.logoC]:null;
  const sdMark=(yb)=>{if(!SDM)return;const[w,h]=fitBox(SDM,24,6.5);doc.addImage(SDM.d,'PNG',W-M-w,yb-h,w,h);font('normal',6.8);col(BC.sl);doc.text('Powered by',W-M-w-2,yb-h/2+1.1,{align:'right'})};
  sdMark(H-9);
  font('bold',8);col(BC.cy);doc.text((r.period||periodDef()).toUpperCase()+'  ·  SEO REPORT',M,58,{charSpace:.5});
  font('light',27);col(BC.wh);doc.splitTextToSize(rTitle,124).forEach((l,i)=>doc.text(l,M,72+i*11));
  font('normal',10);col(mix(BC.nv,BC.wh,.85));doc.text(isB?`${p.domain}${brPath(r.br)}`:p.domain,M,104);
  y=134;
  font('normal',8.4);col(BC.sl);
  const meta=[r.for&&['Prepared for',r.for],r.by&&['Prepared by',r.by],['Date',new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})]].filter(Boolean);
  meta.forEach(([l,v],i)=>{const x=M+i*60;font('normal',7.6);col(BC.sl);doc.text(l,x,y);font('bold',9.6);col(BC.ink);doc.text(doc.splitTextToSize(v,56)[0],x,y+5)});
  y+=16;
  const head=isB?`${b.t10} of ${b.ks.length} tracked keywords for ${BRN[r.br]} are on page 1 of Google${b.best!=null?`, best position #${f1(b.best)}`:''}.`:`${S.t10} of ${S.ks.length} tracked keywords are on page 1 of Google, and ${S.s20} more are on page 2. Moving the keywords at positions 4–20 into the top 3 could add about ${num(S.gain)} visits a month.`;
  font('light',14);col(BC.nv);doc.splitTextToSize(head,CW).forEach(l=>{doc.text(l,M,y);y+=6.6});y+=5;
  kpiGrid(isB?brKpis(r.br):repKpis(S,as));
  {const pool=(isB?b.ks:S.ks).map(x=>S.inf.get(x).cur);const bands=[['Top 3',v=>v!=null&&v<=3],['4–10',v=>v>3&&v<=10],['11–20',v=>v>10&&v<=20],['21–50',v=>v>20&&v<=50],['51–100',v=>v>50]].map(([l,f])=>[l,pool.filter(f).length]);const mx=Math.max(1,...bands.map(x=>x[1]));
   {font('bold',8);col(BC.pu);doc.text('WHERE TRACKED KEYWORDS RANK',M,y);y+=5;bands.forEach(([l,n],i)=>{font('normal',8.4);col(BC.ink);doc.text(l,M,y+3.4);fill(i===0?BC.cy:i===1?BC.pu:BC.ln);doc.rect(M+20,y,Math.max(.6,(CW-34)*n/mx),4,'F');font('bold',8.4);doc.text(String(n),M+20+Math.max(.6,(CW-34)*n/mx)+2,y+3.4);y+=6})}}
  y+=4;font('bold',8);col(BC.pu);doc.text('IN THIS REPORT',M,y);y+=5;font('normal',9);col(BC.ink);
  const cl=r.sec.on.filter(k=>k!=='commentary'||r.note.trim());
  cl.forEach((k,i)=>{doc.text(`${i+1}   ${secName(k)}`,M+(i%2)*90,y+Math.floor(i/2)*5.6)});  stripes(0,H-8,W,8,9);
  const secs=r.sec.on.filter(k=>k!=='commentary'||r.note.trim());let first=true;
  const start=()=>{if(first){newPage();first=false}else{y+=6}};

  for(const k of secs){
    if(k==='commentary'){if(!r.note.trim())continue;start();h2('Commentary','Summary');para(r.note.trim(),10)}
    if(k==='actions'){start();h2('Action plan','What to do next');const acts=actions();
      y=AT({startY:y,head:[['#','Action','Impact','Area','Status']],body:acts.map((x,i)=>[i+1,{content:x.title+'\n'+x.why,styles:{}},['','Low','Medium','High'][x.lvl],x.cat,(TS.find(t=>t[0]===x.s)||TS[0])[1]]),columnStyles:{0:{cellWidth:10},1:{cellWidth:108},2:{cellWidth:17},3:{cellWidth:22}},didParseCell:d=>{if(d.section==='body'&&d.column.index===1)d.cell.styles.fontSize=8.2;if(d.section==='body'&&d.column.index===2&&d.cell.raw==='High'){d.cell.styles.textColor=BC.pu;d.cell.styles.fontStyle='bold'}if(d.section==='body'&&d.column.index===4&&d.cell.raw==='Done')d.cell.styles.textColor=BC.gd}})+4}
    if(k==='opps'||k==='bopps'){start();h2(k==='bopps'?`Keywords within reach for ${BRN[r.br]}`:'Keywords within reach of the top 3','Opportunities');
      const pool=k==='bopps'?b.ks:S.ks;const sd=pool.map(x=>[x,S.inf.get(x).cur]).filter(([x,c])=>c>3&&c<=20).sort((x,z)=>gainOf(z[0],z[1])-gainOf(x[0],x[1])).slice(0,k==='bopps'?30:20);
      para(`Positions 4–20, ranked by the extra monthly visits a top-3 position would bring (search volume × the click-through difference).`,8.6,BC.sl);
      if(sd.length)y=AT({startY:y,head:[['Keyword','Now','Searches / mo','Extra visits at #3','Ranking page']],body:sd.map(([x,c])=>[x.kw,'#'+f1(c),num(x.vol),'+'+num(gainOf(x,c)),x.url||'—']),columnStyles:{1:{halign:'right'},2:{halign:'right'},3:{halign:'right',textColor:BC.gd,fontStyle:'bold'},4:{cellWidth:52,fontSize:7.6,textColor:BC.sl}}})+4;else para('No keywords at positions 4–20 right now.')}
    if(k==='branches'){start();h2(`${LOC} performance`,LOCS);const br=branchRows(S),mx=Math.max(1,...br.map(x=>x.cl));
      y=AT({startY:y,head:[[LOC,'Keywords','Top 10','Best','Est. visits / mo','','Top keyword']],body:br.map(x=>[x.n,x.ks.length,x.t10,x.best==null?'—':'#'+f1(x.best),num(x.cl),'',x.top?`${x.top.kw} (#${f1(S1(x.top))})`:'—']),columnStyles:{1:{halign:'right'},2:{halign:'right'},3:{halign:'right'},4:{halign:'right'},5:{cellWidth:26},6:{fontSize:7.6,textColor:BC.sl}},didDrawCell:d=>{if(d.section==='body'&&d.column.index===5){const v=br[d.row.index].cl;if(!v)return;fill(BC.cy);doc.rect(d.cell.x+1,d.cell.y+d.cell.height/2-1.3,Math.max(.6,(d.cell.width-2)*v/mx),2.6,'F')}}})+4}
    if(k==='services'){start();h2(p.svcLabel||'Services','What you offer');const sv=serviceRows(S);const gw=(CW-8)/3,gh=26;
      sv.forEach((s,i)=>{if(i%3===0)need(gh+4);const cx=M+(i%3)*(gw+4),cy=y;fill(BC.lg);doc.roundedRect(cx,cy,gw,gh,2,2,'F');{const ic=lib.img['brand/i-'+(SV.find(v=>v[0]===s.k)||[])[4]+'.png'];if(ic)doc.addImage(ic.d,'PNG',cx+3,cy+3,11,11);else{fill(BC.pu);doc.circle(cx+8.5,cy+8.5,5.5,'F');font('bold',9);col(BC.wh);doc.text(s.n.trim().charAt(0).toUpperCase(),cx+8.5,cy+11.6,{align:'center'})}}font('bold',8.6);col(BC.nv);doc.splitTextToSize(s.n,gw-19).slice(0,2).forEach((l,j)=>doc.text(l,cx+16,cy+7+j*4));font('normal',7.6);col(s.best==null||s.best>20?BC.bd:BC.sl);doc.text(s.best==null?'No ranking yet':`Best #${f1(s.best)} · ${s.ks.length} keyword${s.ks.length===1?'':'s'}`,cx+3,cy+20);if(s.iss.some(x=>x.s!=='info')){col(BC.am);doc.text('Page has a warning',cx+3,cy+24)}if(i%3===2||i===sv.length-1)y+=gh+4});
      const gaps=sv.filter(s=>s.best==null||s.best>20).length;y+=2;if(gaps)para(`${gaps} of ${sv.length} services have no keyword in the top 20. ${BR.length?`Adding “service + town” sections to ${LOC.toLowerCase()} pages, linked to each service page, is the quickest way to change that.`:'A dedicated, well-linked page for each one is the quickest way to change that.'}`,9)}
    if(k==='tech'&&a){start();h2(`${as.health}% of crawled pages have no warnings`,'Technical health');
      kpiGrid([['Pages crawled',num(a.crawled)],['Warnings',num(as.warn)],['Mobile speed',as.mob!=null?as.mob+'/100':'—'],['Desktop speed',as.dsk!=null?as.dsk+'/100':'—']]);
      const sm=[...(a.sum||[])].filter(s=>s.s!=='info'||r.type==='tech').sort((x,z)=>(x.s==='info')-(z.s==='info')||z.n-x.n);
      y=AT({startY:y,head:[['Issue','Severity','Pages','How to fix']],body:sm.map(s=>[s.ti,s.s==='warning'?'Warning':'Notice',s.n,a.fix?.[s.t]||'']),columnStyles:{0:{cellWidth:42,fontStyle:'bold'},1:{cellWidth:18},2:{cellWidth:13,halign:'right'},3:{fontSize:7.8,textColor:BC.sl}},didParseCell:d=>{if(d.section==='body'&&d.column.index===1&&d.cell.raw==='Warning')d.cell.styles.textColor=[138,35,70]}})+5;
      const lhp=[...new Set((a.lh||[]).map(x=>x.u))];
      if(lhp.length){need(30);font('bold',10);col(BC.nv);doc.text('Speed and Core Web Vitals (Lighthouse)',M,y);y+=3;
        const sc=v=>v==null?'—':String(v);
        y=AT({startY:y,head:[['Page','Mobile','Desktop','Access.','SEO','Mobile LCP','Server']],body:lhp.map(u=>{const m=lhOf(u,'mobile')||{},d=lhOf(u,'desktop')||{};return[u,sc(m.p),sc(d.p),sc(m.a),sc(m.s),sec(m.lcp),sec(m.ttfb)]}),columnStyles:{0:{fontSize:7.6},1:{halign:'right'},2:{halign:'right'},3:{halign:'right'},4:{halign:'right'},5:{halign:'right'},6:{halign:'right'}},didParseCell:d=>{if(d.section==='body'&&d.column.index>=1&&d.column.index<=4){const v=+d.cell.raw;if(!isNaN(v)){d.cell.styles.fontStyle='bold';d.cell.styles.textColor=v>=90?BC.gd:v>=50?BC.am:BC.bd}}}})+3;
        para('Scores 90+ are good, 50–89 need work, under 50 are poor. LCP is how long the main content takes to appear; Google’s target is 2.5 s.',7.8,BC.sl)}}
    if(k==='techall'&&a){start();h2('Every issue, page by page','Technical detail');
      y=AT({startY:y,head:[['Page','Issue','Detail']],body:(a.iss||[]).filter(i=>i.s!=='info').concat((a.iss||[]).filter(i=>i.s==='info')).map(i=>[i.u,a.ttl?.[i.t]||i.t,i.d?detTxt(i.d):'']),columnStyles:{0:{cellWidth:78,fontSize:7.4},1:{cellWidth:44},2:{fontSize:7.6,textColor:BC.sl}}})+4}
    if(k==='dup'&&as?.dup?.length){start();h2(`${as.dup.length} pages share a recycled web address`,'Content');para('Each of these pages was created by copying an older one, so its address doesn’t describe the page. Change each slug to match the title and add a 301 redirect from the old address.',9);
      y=AT({startY:y,head:[['Current address','Actual title']],body:as.dup.map(x=>[x.u,x.t||pageOf(x.u)?.t||'']),columnStyles:{0:{fontSize:7.4,cellWidth:92}}})+4}
    if(k==='links'&&p.bl){start();const B=p.bl,s=B.sum||{};h2(`${num(s.referringDomains)} websites link to ${p.domain}`,'Backlinks');
      kpiGrid([['Referring domains',num(s.referringDomains)],['Backlinks',num(s.backlinks)],['Domain rank',num(s.rank)],['Spam score',num(s.targetSpamScore)]]);
      const tr=(B.trends||[]).filter(t=>t.referringDomains!=null);if(tr.length>1){need(44);const ch=34,mx=Math.max(...tr.map(t=>t.referringDomains)),mn=Math.min(...tr.map(t=>t.referringDomains))*.9,bw=CW/tr.length;font('normal',6.8);tr.forEach((t,i)=>{const hh=(t.referringDomains-mn)/(mx-mn||1)*ch*.85+ch*.1;fill(i===tr.length-1?BC.pu:BC.cy);doc.rect(M+i*bw+bw*.18,y+ch-hh,bw*.64,hh,'F');col(BC.sl);doc.text(String(t.date).slice(2,7),M+i*bw+bw/2,y+ch+4,{align:'center'})});font('normal',7.4);doc.text('Referring domains by month',M,y-1.5);y+=ch+9}
      y=AT({startY:y,head:[['Top linking websites','Links','Rank','Spam','First seen']],body:(B.rows||[]).slice(0,15).map(x=>[x.domain,num(x.backlinks),num(x.rank),num(x.spamScore),String(x.firstSeen||'').slice(0,10)]),columnStyles:{1:{halign:'right'},2:{halign:'right'},3:{halign:'right'}}})+4}
    if(k==='keywords'||k==='bkw'){start();const pool=(k==='bkw'?b.ks:S.ks).map(x=>[x,S.inf.get(x)]).sort((x,z)=>(x[1].cur??999)-(z[1].cur??999)||(z[0].vol||0)-(x[0].vol||0));
      h2(k==='bkw'?`${pool.length} keywords for ${BRN[r.br]}`:`${pool.length} tracked keywords`,'Rankings');
      y=AT({startY:y,head:[['Keyword','Position','Change','Searches / mo','Ranking page']],body:pool.map(([x,i])=>[x.kw,posTxt(i.cur),typeof i.chg==='number'?(i.chg>0?'▲ '+f1(i.chg):i.chg<0?'▼ '+f1(-i.chg):'–'):i.chg==='new'&&i.h.length>1?'New':i.chg==='lost'?'Lost':'–',num(x.vol),x.url||'—']),columnStyles:{1:{halign:'right',fontStyle:'bold'},2:{halign:'right'},3:{halign:'right'},4:{cellWidth:56,fontSize:7.4,textColor:BC.sl}},didParseCell:d=>{if(d.section==='body'&&d.column.index===2){const t=String(d.cell.raw);if(/▲|New/.test(t))d.cell.styles.textColor=BC.gd;if(/▼|Lost/.test(t))d.cell.styles.textColor=BC.bd}}})+4}
    if(k==='bpage'){start();h2(`${LOC} page health`,'Technical');const pg=b.pg,lm=lhOf(brPath(r.br),'mobile'),ld=lhOf(brPath(r.br),'desktop'),is=issOf(brPath(r.br));
      if(!pg)para('This page wasn’t in the latest 50-page audit sample.');else{
        y=AT({startY:y,head:[['Check','Result','Target']],body:[['Page title',`${pg.t} (${pg.t.length} characters)`,'50–60 characters'],['Meta description',`${pg.md.length} characters`,'70–160'],['H1 headings',String(pg.h1),'1'],['Words on page',num(pg.w),'600+ for a local page'],['Images without alt text',`${pg.alt} of ${pg.img}`,'0'],['Server response',sec(pg.ms),'Under 0.8 s'],...(lm?[['Mobile speed score',lm.p+'/100','90+'],['Desktop speed score',(ld?.p??'—')+'/100','90+'],['Mobile LCP',sec(lm.lcp),'Under 2.5 s']]:[])],columnStyles:{0:{cellWidth:45,fontStyle:'bold'},2:{textColor:BC.sl}}})+4;
        if(is.length)para('Issues found: '+is.map(i=>a.ttl?.[i.t]||i.t).join(', ')+'.',9);
        if(b.legacy)para(`${b.legacy} keyword${b.legacy===1?'':'s'} still rank on an old address. Make sure it 301-redirects to ${brPath(r.br)}.`,9,BC.bd)}}
  }
  /* header & footer */
  const n=doc.getNumberOfPages();
  for(let i=2;i<=n;i++){doc.setPage(i);if(LC){const[w,h]=fitBox(LC,40,10.5);doc.addImage(LC.d,'PNG',M,9+(10.5-h)/2,w,h)}font('normal',8);col(BC.sl);doc.text(`${rTitle} · ${r.period||periodDef()}`,W-M,15.5,{align:'right'});
    [BC.cy,BC.nv,BC.pk,BC.pu].forEach((c,j)=>{fill(c);doc.rect(j*W/4,23,W/4,1.1,'F')});
    font('normal',7.4);col(BC.sl);doc.text(doc.splitTextToSize(RB.foot,SDM?70:110)[0],M,H-9);
    if(SDM){doc.text(`Page ${i} of ${n}${r.by?` · Prepared by ${r.by}`:''}`,W/2,H-9,{align:'center'});sdMark(H-7.4)}
    else{doc.text(`Page ${i} of ${n}`,W-M,H-9,{align:'right'});if(r.by){doc.text(`Prepared by ${r.by}`,W/2,H-9,{align:'center'})}}}
  doc.setProperties({title:`${rTitle} · ${r.period||periodDef()}`,subject:'SEO report',author:r.by||RB.name,creator:'Sheepdog SEO'});
  return doc;
}
