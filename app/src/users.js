/* ---------- user management (standalone version, admins only) ---------- */
let USERS=null,USITES=[],UBUSY=false,UERR='';
const permOf=(u,n)=>u.role==='admin'||(typeof u.perms?.[n]==='boolean'?u.perms[n]:(SD.ROLE_DEFAULTS[u.role]||[]).includes(n));
async function loadUsers(){if(!isAdm()||UBUSY)return;UBUSY=true;UERR='';
  try{const r=await SD.fn('admin-users',{action:'list'});USERS=r.users||[];USITES=r.sites||[]}catch(e){UERR=e.message}
  UBUSY=false;if(ui.tab==='users')renderUsers()}
function renderUsers(){
  const el=$('#v-users');if(!el)return;
  if(!isAdm()){el.innerHTML='<section class="card"><h2>Users</h2><p class="hint">Only admins can manage users.</p></section>';return}
  if(USERS==null){el.innerHTML=`<section><h2>Users</h2><p class="hint">${UERR?esc(UERR):'Loading…'}</p>${UERR?'<button class="sm" data-act="uReload">Try again</button>':''}</section>`;if(!UERR)loadUsers();return}
  const f=(ui.uf||'').toLowerCase(),L=USERS.filter(u=>!f||(u.full_name+' '+u.email).toLowerCase().includes(f));
  const cnt=r=>USERS.filter(u=>u.role===r&&u.status==='active').length;
  const siteName=id=>USITES.find(s=>s.id===id)?.name||id;
  el.innerHTML=`<section><div class="chh"><div><h2>Users</h2><p class="hint" style="margin:4px 0 0">Add people, choose their role and permissions, and pick which websites they can open.</p></div><div class="row"><button class="sm" data-act="uReload">Refresh</button><button class="sm pri" data-act="uAdd">Add user</button></div></div>
  <div class="kpis k4">${Object.keys(ROLES).map(r=>`<div class="kpi"><span>${ROLES[r][0]}s</span><b>${cnt(r)}</b><small>${esc(ROLES[r][1])}</small></div>`).join('')}</div>
  ${UERR?`<div class="bnr warn" role="alert">${esc(UERR)}</div>`:''}
  <div class="filters" style="margin:0 0 10px"><input id="uQ" type="search" placeholder="Find a person" value="${esc(ui.uf||'')}" aria-label="Find a person"></div>
  <div class="card" style="padding:0"><div class="scroll"><table class="stack"><thead><tr><th>Person</th><th>Role</th><th>Websites</th><th>Plan</th><th>Status</th><th>Last sign-in</th></tr></thead><tbody>
  ${L.map(u=>{const pl=u.plan?.plan;return`<tr data-act="uEdit" data-id="${esc(u.id)}" tabindex="0"><td><b>${esc(u.full_name||u.email)}</b>${u.id===SD.uid?' <span class="newt fol">You</span>':''}<div class="sub">${esc(u.email)}</div></td>
   <td><span class="rolep r-${esc(u.role)}">${esc(ROLES[u.role]?.[0]||u.role)}</span></td>
   <td class="sub">${u.role==='admin'||u.all_sites?'All websites':u.sites.length?esc(u.sites.slice(0,2).map(siteName).join(', '))+(u.sites.length>2?` +${u.sites.length-2}`:''):'None yet'}</td>
   <td>${pl&&TIERS[pl]?esc(TIERS[pl].n)+(u.plan.extra?` +${u.plan.extra}`:'')+(u.plan.comp?'<div class="sub">No charge</div>':''):'<span class="sub">Starter</span>'}</td>
   <td>${u.status==='suspended'?'<span class="lose"><b>Suspended</b></span>':u.confirmed?'Active':'<span class="sub">Invite sent</span>'}</td>
   <td class="sub">${u.last_sign_in_at?fmtDay(ymd(new Date(u.last_sign_in_at))):'Never'}</td></tr>`}).join('')||'<tr><td colspan="6" class="hint">No one matches.</td></tr>'}
  </tbody></table></div></div>
  <p class="note">New people get an email invite to choose their password. Roles set the starting permissions; you can switch any permission on or off per person. Admins always have every permission and can open every website.</p></section>`;
}
function userDlg(id){
  const u=id?USERS.find(x=>x.id===id):{role:'viewer',perms:{},sites:[],all_sites:false,plan:{plan:'starter',extra:0},full_name:'',email:''};if(!u)return;
  const me=u.id===SD.uid,sites=[...USITES].sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  const permBoxes=r=>Object.keys(PERM_N).map(n=>{const on=r==='admin'||(u.role===r&&typeof u.perms?.[n]==='boolean'?u.perms[n]:(SD.ROLE_DEFAULTS[r]||[]).includes(n));return`<label class="chk pm"><input type="checkbox" name="pm_${n}"${on?' checked':''}${r==='admin'?' disabled':''}> <span><b>${esc(PERM_N[n][0])}</b><span class="sub">${esc(PERM_N[n][1])}</span></span></label>`}).join('');
  openDlg(id?`Edit ${u.full_name||u.email}`:'Add a user',`
  <div class="grid2"><label><span>Name</span><input name="full_name" maxlength="80" value="${esc(u.full_name)}" placeholder="Jo Smith"></label>
  <label><span>Email</span><input name="email" type="email" ${id?'readonly':'required'} value="${esc(u.email)}" placeholder="jo@example.co.uk"></label></div>
  <fieldset class="roles"><legend>Role</legend>${Object.keys(ROLES).map(r=>`<label class="rolec"><input type="radio" name="role" value="${r}"${u.role===r?' checked':''}${me&&r!=='admin'?' disabled':''}> <span><b>${ROLES[r][0]}</b><span class="sub">${esc(ROLES[r][1])}</span></span></label>`).join('')}</fieldset>
  <fieldset><legend>Permissions</legend><div id="uPerms" class="pms">${permBoxes(u.role)}</div><p class="hint" style="margin:6px 0 0">Changing the role resets these to that role’s defaults.</p></fieldset>
  <fieldset id="uSites"><legend>Websites they can open</legend>
   <label class="chk"><input type="checkbox" name="all_sites"${u.all_sites?' checked':''}> <span><b>All websites</b>, including ones added later</span></label>
   <div class="kpick" id="uSiteList">${sites.map(s=>`<label class="chk"><input type="checkbox" name="site" value="${esc(s.id)}"${u.sites.includes(s.id)?' checked':''}> <span>${esc(s.name||s.id)} <span class="sub">${esc(s.domain||'')}</span></span></label>`).join('')||'<p class="hint">No websites yet. Add one from the sidebar first.</p>'}</div></fieldset>
  <fieldset><legend>Plan</legend><div class="grid2"><label><span>Plan</span><select name="plan">${TORD.map(t=>`<option value="${t}"${(u.plan?.plan||'starter')===t?' selected':''}>${esc(TIERS[t].n)} (${gbp(TIERS[t].p)} a month)</option>`).join('')}</select></label>
   <label><span>Extra websites (${EXTRA} a month each)</span><input name="extra" type="number" min="0" max="50" value="${+u.plan?.extra||0}"></label></div>
   <label class="chk" style="margin-top:10px"><input type="checkbox" name="comp"${u.plan?.comp?' checked':''}> <span><b>No charge</b> <span class="sub">(complimentary: same allowances, nothing to pay)</span></span></label>
   <p class="hint" style="margin:6px 0 0">Sets the allowances for the websites this person adds. Staff working on clients’ websites can stay on Starter.</p></fieldset>
  ${id&&!me?`<div class="row udanger"><button type="button" class="sm" data-act="uResend" data-id="${esc(id)}">${u.confirmed?'Send password reset':'Resend invite'}</button><button type="button" class="sm${u.status==='suspended'?'':' del'}" data-act="uSuspend" data-id="${esc(id)}" data-on="${u.status==='suspended'?0:1}">${u.status==='suspended'?'Restore access':'Suspend'}</button><button type="button" class="sm del" data-act="uRemove" data-id="${esc(id)}">Remove user</button></div>`:''}`,
  fd=>{
    const role=fd.get('role')||u.role,perms={};Object.keys(PERM_N).forEach(n=>{const d=(SD.ROLE_DEFAULTS[role]||[]).includes(n),v=!!fd.get('pm_'+n);if(role!=='admin'&&v!==d)perms[n]=v});
    const body={full_name:String(fd.get('full_name')||'').trim(),role,perms,all_sites:!!fd.get('all_sites'),sites:fd.getAll('site'),plan:fd.get('plan'),extra:Math.max(0,Math.min(50,+fd.get('extra')||0)),comp:!!fd.get('comp')};
    if(!id){body.email=String(fd.get('email')||'').trim();if(!body.email){toast('Enter their email');return false}}
    else body.id=id;
    saveUser(id?'update':'invite',body);
  },id?'Save changes':'Send invite');
  const f=$('#dlgf');
  f.addEventListener('change',e=>{if(e.target.name==='role'){u.role=e.target.value;u.perms={};$('#uPerms').innerHTML=permBoxes(e.target.value);syncSites()}if(e.target.name==='all_sites')syncSites()});
  const syncSites=()=>{const r=f.querySelector('input[name=role]:checked')?.value,all=f.all_sites.checked||r==='admin';f.querySelector('#uSiteList').style.opacity=all?.45:1;f.querySelectorAll('input[name=site]').forEach(i=>i.disabled=all)};syncSites();
}
async function saveUser(action,body){
  toast(action==='invite'?'Sending invite…':'Saving…');
  try{const r=await SD.fn('admin-users',{action,...body});toast(action==='invite'?`Invite sent to ${body.email}`:'Changes saved');
    if(body.id===SD.uid){try{const{data}=await SD.sb.from('profiles').select('*').eq('id',SD.uid).single();SD.profile=data}catch(e){}}
    await loadUsers();if(action==='update'&&body.id===SD.uid)render();}
  catch(e){toast(e.message);openDlg('Couldn’t save',`<p style="margin:0">${esc(e.message)}</p>`,null)}
}
async function userAct(action,id,extra){try{await SD.fn('admin-users',{action,id,...extra});if(dlg.open)dlg.close();toast({suspend:extra?.on?'Access suspended':'Access restored',resend:'Email sent',remove:'User removed'}[action]);await loadUsers()}catch(e){toast(e.message)}}
Object.assign(GROW,{
  uReload:()=>{USERS=null;UERR='';renderUsers()},uAdd:()=>userDlg(),uEdit:t=>userDlg(t.dataset.id),
  uResend:t=>userAct('resend',t.dataset.id),
  uSuspend:t=>{const on=t.dataset.on==='1';if(on&&!confirmIt(t,'Suspend this person? They’ll be signed out and can’t sign in until you restore access.'))return;userAct('suspend',t.dataset.id,{on})},
  uRemove:t=>{if(!confirmIt(t,'Remove this person for good? Their sign-in is deleted. Websites they added stay in the workspace.'))return;userAct('remove',t.dataset.id)},
  signOut:()=>SD.signOut(),
});
function confirmIt(t,msg){if(t.dataset.sure==='1')return true;t.dataset.sure='1';const o=t.textContent;t.textContent='Click again to confirm';t.title=msg;toast(msg);setTimeout(()=>{t.dataset.sure='';t.textContent=o},4000);return false}
document.addEventListener('input',e=>{if(e.target.id!=='uQ')return;ui.uf=e.target.value;clearTimeout(window.__uT);window.__uT=setTimeout(()=>{renderUsers();const i=$('#uQ');i.focus();i.setSelectionRange(i.value.length,i.value.length)},200)});
