/* ---------- report branding editor (Reports page) ----------
   Growth: the customer's logo on Sheepdog SEO's design.
   Enterprise: the customer's logo, colours and footer throughout, with a small
   "Powered by Sheepdog SEO" mark in the corner of every page. */
const BK_LBL=[['Main colour','Headings, highlights and the first figure'],['Cover background','The cover band; white text sits on it'],['Accent','Small labels and underlines'],['Highlight','Charts and the stripe pattern']];
const bkCan=()=>!RO&&can('edit_settings');
function bkDraft(){const p=P();if(!p)return{};if(!ui.bk||ui.bk._pid!==p.id){const b=JSON.parse(JSON.stringify(p.brand||{}));if(!Array.isArray(b.c)||b.c.length!==4)b.c=[...SDB.hex];b._pid=p.id;ui.bk=b}return ui.bk}
const bkDirty=()=>{const p=P(),d=ui.bk;if(!p||!d||d._pid!==p.id)return false;const{_pid,...x}=d;return JSON.stringify(x)!==JSON.stringify({...(p.brand||{}),c:Array.isArray(p.brand?.c)&&p.brand.c.length===4?p.brand.c:SDB.hex})};
const lum=h=>{const [r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
function bkCard(){
  if(!has('cobrand'))return`<section class="card bk"><div class="chh"><div><h2>Report branding ${lockTag('cobrand')}</h2><p class="hint" style="margin:4px 0 0">Reports carry Sheepdog SEO branding on ${esc(TIERS[myPlan()].n)}. Put your logo on them on Growth, or your full branding on Enterprise.</p></div></div></section>`;
  const b=bkDraft(),wl=has('whitelabel'),ed=bkCan(),on=b.wl!==false,lc=okImg(b.logo)?b.logo:okImg(b.logoC)?b.logoC:null,lw=okImg(b.logoW)?b.logoW:null;
  const R=rb(),st=R.sd?`<span class="newt">${wl&&R.hex!==SDB.hex?'Your branding is on':'Your logo is on'}</span>`:'<span class="newt fol">Sheepdog SEO branding</span>';
  const dis=ed?'':' disabled';
  // Once saved, the panel folds down to one line so the report builder stays near the top
  if(R.sd&&!ui.bkOpen&&!bkDirty())return`<section class="card bk bkmin"><div class="bkrow">${lc?`<span class="bkth"><img src="${esc(lc)}" alt="${esc(P().name)} logo"></span>`:''}<span class="grow"><b>Report branding</b> ${st}<small class="sub">${wl&&R.hex!==SDB.hex?'Your logo, colours and footer, with a small “Powered by Sheepdog SEO” mark.':'Your logo on Sheepdog SEO’s design.'}</small></span>${wl&&R.hex!==SDB.hex?`<span class="bksw" aria-hidden="true">${R.hex.map(h=>`<i style="background:${esc(h)}"></i>`).join('')}</span>`:''}${ed?'<button type="button" class="sm" data-act="bkOpen">Edit branding</button>':''}</div></section>`;
  return`<section class="card bk"><form id="bkForm" onsubmit="return false">
  <div class="chh"><div><h2>Report branding</h2><p class="hint" style="margin:4px 0 0">${wl?'Your logo, colours and footer on every report, with a small “Powered by Sheepdog SEO” mark in the corner.':'Your logo on the report cover and page headers, on Sheepdog SEO’s design. Your own colours come with Enterprise '+lockTag('whitelabel')+'.'}</p></div>${st}</div>
  <div class="bkg">
   <div class="bkl">
    <div class="bklg"><div class="bkpv"><span>Logo</span>${lc?`<img src="${esc(lc)}" alt="Your logo">`:'<em>No logo</em>'}</div>
     ${ed?`<label class="filel"><input type="file" id="bkLogo" accept="image/png,image/jpeg,image/webp"><span class="sm">${lc?'Replace':'Upload'} logo</span></label>${b.logo?'<button type="button" class="sm ghost" data-act="bkDel" data-k="logo">Remove</button>':''}`:''}</div>
    <div class="bklg"><div class="bkpv dark" style="--bkd:${esc(HEX.test(b.c?.[1])?b.c[1]:'#0c0d14')}"><span>On the cover</span>${lw?`<img src="${esc(lw)}" alt="Your logo for dark backgrounds">`:lc?`<img src="${esc(lc)}" alt="" class="chip">`:'<em>No logo</em>'}</div>
     ${ed?`<label class="filel"><input type="file" id="bkLogoW" accept="image/png,image/jpeg,image/webp"><span class="sm">${lw?'Replace':'Add'} light version</span></label>${b.logoW&&/^data:/.test(b.logoW)?'<button type="button" class="sm ghost" data-act="bkDel" data-k="logoW">Remove</button>':''}`:''}</div>
    <p class="hint" style="margin:0">PNG with a transparent background works best. Without a light version, your logo sits on a white tab on the dark cover.</p>
   </div>
   ${wl?`<div class="bkc">
    <div class="bkcols">${BK_LBL.map(([l,d],i)=>`<label class="bkcol"><input type="color" name="c${i}" value="${HEX.test(b.c?.[i])?b.c[i]:SDB.hex[i]}"${dis}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div>
    ${HEX.test(b.c?.[1])&&lum(b.c[1])>.35?'<p class="bkw" role="status">The cover background is quite light, so the white title on it will be hard to read. Pick a darker colour.</p>':''}
    <div class="row">${ed&&lc?'<button type="button" class="sm" data-act="bkMatch">Match colours to my logo</button>':''}${ed?'<button type="button" class="sm ghost" data-act="bkDefault">Start from Sheepdog colours</button>':''}</div>
    <label><span>Footer line</span><input name="foot" maxlength="90" value="${esc(b.foot||'')}" placeholder="${esc(P().name)} · your tagline or web address"${dis}></label>
    <label class="chk"><input type="checkbox" name="wl"${on?' checked':''}${dis}> <span>Use my branding on reports <small class="sub">(untick to go back to Sheepdog SEO’s design)</small></span></label>
   </div>`:''}
  </div>
  ${ed?`<div class="row"><button type="button" class="pri" data-act="bkSave"${bkDirty()?'':' disabled'}>Save branding</button>${bkDirty()?'<button type="button" class="ghost" data-act="bkUndo">Undo changes</button><span class="hint">Unsaved changes: the preview shows them</span>':R.sd?'<button type="button" class="ghost" data-act="bkClose">Done</button>':''}</div>`:'<p class="hint" style="margin:0">Only people who can change account settings can edit the branding.</p>'}
  </form></section>`;
}
function bkRefresh(){const c=$('.bk');if(c)c.outerHTML=bkCard();const pp=$('.rpp');if(pp)pp.innerHTML=rpPreview()}
// Up to four colours that stand out in the logo, from most to least used
async function bkPalette(src){
  const im=new Image();im.src=src;await im.decode();
  const s=Math.min(1,96/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.naturalWidth*s));cv.height=Math.max(1,Math.round(im.naturalHeight*s));
  const cx=cv.getContext('2d');cx.drawImage(im,0,0,cv.width,cv.height);const d=cx.getImageData(0,0,cv.width,cv.height).data,m=new Map();
  for(let i=0;i<d.length;i+=4){const[r,g,b,a]=[d[i],d[i+1],d[i+2],d[i+3]];if(a<200)continue;if(r>238&&g>238&&b>238)continue;const k=(r>>4)<<8|(g>>4)<<4|(b>>4);const e=m.get(k)||{n:0,r:0,g:0,b:0};e.n++;e.r+=r;e.g+=g;e.b+=b;m.set(k,e)}
  const hex=([r,g,b])=>'#'+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
  const cols=[...m.values()].sort((x,y)=>y.n-x.n).map(e=>[e.r/e.n,e.g/e.n,e.b/e.n]);
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),sat=([r,g,b])=>{const mx=Math.max(r,g,b),mn=Math.min(r,g,b);return mx?(mx-mn)/mx:0};
  const pick=[];for(const c of cols){if(pick.every(p=>dist(p,c)>70))pick.push(c);if(pick.length>=4)break}
  if(!pick.length)return null;
  const main=pick.find(c=>sat(c)>.3)||pick[0];
  const darkest=[...pick].sort((a,b)=>lum(hex(a))-lum(hex(b)))[0];
  const dark=lum(hex(darkest))<.08&&dist(darkest,main)>40?darkest:main.map(v=>v*.45);
  const rest=pick.filter(c=>c!==main&&c!==darkest);
  const accent=rest[0]||main.map(v=>v+(255-v)*.45),hi=rest[1]||main.map(v=>v+(255-v)*.7);
  return[main,dark,accent,hi].map(hex);
}
async function bkFile(input,key){
  const f=input.files?.[0];if(!f)return;
  try{const d=await shrinkLogo(f);const b=bkDraft();b[key]=d;if(key==='logo')delete b.logoC;
    // A first logo also sets matching colours, which the customer can then adjust
    if(key==='logo'&&has('whitelabel')&&!P().brand?.logo&&!P().brand?.logoC){const pal=await bkPalette(d).catch(()=>null);if(pal){b.c=pal;b.wl=true}}
    bkRefresh();toast(key==='logo'?'Logo added: press Save branding to keep it':'Light version added: press Save branding to keep it')}
  catch(e){toast('Couldn’t use that image. Try a PNG or JPG under about 2 MB.')}
}
Object.assign(GROW,{
  bkSave:()=>{if(!bkCan())return;const p=P(),d=bkDraft();const{_pid,...b}=d;b.c=(b.c||SDB.hex).map(x=>HEX.test(x)?x:'#000000');b.foot=String(b.foot||'').trim().slice(0,90);if(b.wl===undefined)b.wl=true;p.brand=b;save(p.id);ui.bk=null;ui.bkOpen=false;bkRefresh();toast('Report branding saved')},
  bkUndo:()=>{ui.bk=null;bkRefresh()},
  bkOpen:()=>{ui.bkOpen=true;bkRefresh();$('#bkForm input,#bkForm button')?.focus()},
  bkClose:()=>{ui.bkOpen=false;ui.bk=null;bkRefresh()},
  bkDel:t=>{const b=bkDraft();delete b[t.dataset.k];if(t.dataset.k==='logo')delete b.logoC;bkRefresh()},
  bkDefault:()=>{const b=bkDraft();b.c=[...SDB.hex];bkRefresh()},
  bkMatch:async()=>{const b=bkDraft(),src=okImg(b.logo)?b.logo:b.logoC;try{const pal=await bkPalette(src);if(!pal)return toast('Couldn’t find colours in that logo');b.c=pal;b.wl=true;bkRefresh();toast('Colours matched to your logo')}catch(e){toast('Couldn’t read that logo')}},
});
document.addEventListener('input',e=>{const f=e.target.closest?.('#bkForm');if(!f||e.target.type==='file')return;const b=bkDraft(),t=e.target;
  if(/^c[0-3]$/.test(t.name))b.c[+t.name[1]]=t.value;else if(t.name==='foot')b.foot=t.value;else if(t.name==='wl')b.wl=t.checked;else return;
  const pp=$('.rpp');if(pp)pp.innerHTML=rpPreview();
  const sb=$('[data-act=bkSave]');if(sb)sb.disabled=!bkDirty();
  if(t.type==='checkbox'){clearTimeout(window.__bkT);window.__bkT=setTimeout(bkRefresh,250)}});
document.addEventListener('change',e=>{if(e.target.id==='bkLogo')bkFile(e.target,'logo');else if(e.target.id==='bkLogoW')bkFile(e.target,'logoW');else if(e.target.closest?.('#bkForm')&&/^c[0-3]$/.test(e.target.name))bkRefresh()});
