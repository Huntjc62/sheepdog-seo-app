/* Sheepdog SEO standalone: sign-in, and the bridge between the app and Supabase.
   The app was first built as a Claude page, which reaches storage, the signed-in person,
   connectors and downloads through window.claude.use(name). This file provides the same
   four things, backed by Supabase, so the app itself runs unchanged. */
(() => {
  'use strict';
  const CFG = window.SD_CONFIG || {};
  const PERMS = ['spend_credits', 'edit_settings', 'edit_keywords', 'download_reports', 'add_websites', 'see_plan'];
  const DEFAULTS = {
    admin: PERMS,
    manager: ['spend_credits', 'edit_settings', 'edit_keywords', 'download_reports', 'add_websites', 'see_plan'],
    editor: ['edit_keywords', 'download_reports'],
    viewer: ['download_reports'],
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const linkType = (/[#&?]type=(invite|recovery|signup|magiclink)/.exec(location.hash + location.search) || [])[1] || null;

  let ready, resolveReady;
  ready = new Promise(r => (resolveReady = r));
  const SD = window.SD = {
    sb: null, usage: null, uid: null, profile: null, isAdmin: false, ready,
    perm(name) { const p = SD.profile; if (!p) return false; if (p.role === 'admin') return true; const o = p.perms?.[name]; return typeof o === 'boolean' ? o : (DEFAULTS[p.role] || []).includes(name); },
    async fn(name, body) {
      const { data, error } = await SD.sb.functions.invoke(name, { body });
      if (error) { let m = error.message; try { const j = await error.context?.json?.(); if (j?.error) m = j.error; } catch (e) {} throw new Error(m || 'Something went wrong'); }
      if (data?.error) throw new Error(data.error);
      return data;
    },
    async signOut() { try { await SD.sb.auth.signOut(); } catch (e) {} try { localStorage.removeItem('sheepdog-seo-v1'); } catch (e) {} location.replace(location.pathname); },
    ROLE_DEFAULTS: DEFAULTS, PERMS,
  };

  /* ---------- storage: the same shape as the Claude page's db ---------- */
  const PAGE = 1000;
  async function all(q) {
    const out = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await q().range(from, from + PAGE - 1);
      if (error) throw error;
      out.push(...data);
      if (data.length < PAGE) return out;
    }
  }
  const snap = (id, data) => ({ id, exists: data != null, data: () => (data == null ? undefined : Object.freeze(data)) });
  const strip = d => { const c = JSON.parse(JSON.stringify(d)); delete c._own; return c; };
  function target(path, id) {
    if (path === 'trk') return { col: 'trk', okey: null };
    if (/^data\/users\//.test(path)) return id.startsWith('s_') ? { col: 'priv', okey: SD.uid } : { col: 'ws', okey: null };
    return null;
  }
  const ZERO = '00000000-0000-0000-0000-000000000000';
  function collection(path) {
    const known = path === 'trk' || path === 'data/users/' + SD.uid;
    return {
      async get() {
        if (!known) return { docs: [] };
        let rows;
        if (path === 'trk') rows = await all(() => SD.sb.from('docs').select('id,data').eq('col', 'trk').order('id'));
        else {
          const [ws, pv] = await Promise.all([
            all(() => SD.sb.from('docs').select('id,data,owner').eq('col', 'ws').order('id')),
            all(() => SD.sb.from('docs').select('id,data').eq('col', 'priv').eq('owner', SD.uid).order('id')),
          ]);
          rows = [...ws.map(r => (r.id.startsWith('p_') ? { id: r.id, data: { ...r.data, _own: r.owner } } : r)), ...pv];
        }
        return { docs: rows.map(r => snap(r.id, r.data)), metadata: { fromCache: false } };
      },
      doc(id) {
        const t = target(path, id);
        return {
          async get() {
            if (!t) return snap(id, null);
            let q = SD.sb.from('docs').select('data').eq('col', t.col).eq('id', id);
            if (t.col === 'priv') q = q.eq('owner', SD.uid);
            const { data, error } = await q.maybeSingle();
            if (error) throw error;
            return snap(id, data?.data ?? null);
          },
          async set(d) {
            if (!t) return;
            const row = { col: t.col, id, data: strip(d), okey: t.okey || ZERO };
            if (t.col === 'priv') row.owner = SD.uid;
            const { error } = await SD.sb.from('docs').upsert(row, { onConflict: 'col,id,okey' });
            if (error) throw new Error(/row-level security/i.test(error.message) ? 'You don’t have permission to change that.' : error.message);
          },
          async delete() {
            if (!t) return;
            let q = SD.sb.from('docs').delete().eq('col', t.col).eq('id', id);
            if (t.col === 'priv') q = q.eq('owner', SD.uid);
            const { error } = await q;
            if (error) throw error;
          },
        };
      },
    };
  }

  /* ---------- the four things the app asks for ---------- */
  const caps = {
    db: () => ({ collection, doc: p => { const i = p.lastIndexOf('/'); return collection(p.slice(0, i)).doc(p.slice(i + 1)); } }),
    user: () => ({
      id: async () => SD.uid,
      me: async () => ({ id: SD.uid, name: SD.profile.full_name || SD.profile.email, email: SD.profile.email }),
      isOwner: async () => SD.isAdmin,
      canEdit: async () => SD.isAdmin,
      can: async n => (n === 'data.write' ? SD.profile.role !== 'viewer' || SD.perm('add_websites') || SD.perm('edit_keywords') : null),
      profiles: async ids => Object.fromEntries((ids || []).map(i => [i, { id: i, name: i === SD.uid ? (SD.profile.full_name || SD.profile.email) : '' }])),
    }),
    mcp: () => ({
      async callTool(server, tool, args) {
        if (server !== 'OpenSEO') throw new Error('Only OpenSEO is connected');
        const r = await SD.fn('openseo', { tool, args });
        if (r?.usage) SD.usage = r.usage; // up-to-date meters, kept by the server
        return r;
      },
    }),
    downloads: () => ({
      async save({ filename, data }) {
        if (!SD.perm('download_reports')) throw new Error('You don’t have permission to download reports.');
        const blob = data instanceof Blob ? data : new Blob([data]);
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename || 'download';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      },
    }),
  };
  const made = {};
  window.claude = Object.freeze({ use: async name => { await ready; if (!caps[name]) return null; return (made[name] ??= caps[name]()); } });

  /* ---------- sign-in screen ---------- */
  const css = `
  #sdAuth{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:24px;background:radial-gradient(1200px 600px at 10% -10%,#2a2c7a 0,transparent 60%),#0c0d14;color:#eef0f8;font:16px/1.55 Inter,system-ui,sans-serif;overflow:auto}
  #sdAuth[hidden]{display:none}
  #sdAuth .box{width:min(420px,100%);background:#14162a;border:1px solid #262a44;border-radius:18px;padding:28px 26px;box-shadow:0 20px 60px rgba(0,0,0,.45)}
  #sdAuth img{height:42px;display:block;margin:0 0 18px}
  #sdAuth h1{font:800 26px/1.2 Archivo,Inter,sans-serif;margin:0 0 6px;color:#fff}
  #sdAuth p{margin:0 0 16px;color:#a9aec8;font-size:14.5px}
  #sdAuth label{display:block;font-size:13.5px;font-weight:600;margin:12px 0 6px}
  #sdAuth input{width:100%;box-sizing:border-box;font:inherit;padding:11px 12px;border-radius:10px;border:1px solid #33385a;background:#0c0d14;color:#eef0f8;min-height:44px}
  #sdAuth input:focus{outline:2px solid #c9a845;outline-offset:1px}
  #sdAuth button{width:100%;margin-top:18px;min-height:46px;border:0;border-radius:10px;font:600 15.5px Inter,sans-serif;background:#c9a845;color:#16130a;cursor:pointer}
  #sdAuth button[disabled]{opacity:.6;cursor:wait}
  #sdAuth .lnk{background:none;color:#c9d2ff;width:auto;min-height:36px;margin:10px 0 0;padding:0;font-weight:500;text-decoration:underline}
  #sdAuth .msg{margin-top:14px;font-size:14px;padding:10px 12px;border-radius:10px;background:#2a1a1d;color:#ffc9c9}
  #sdAuth .msg.ok{background:#16301f;color:#b8f0c8}
  #sdAuth .foot{margin-top:18px;font-size:12.5px;color:#7d83a6;text-align:center}
  #sdAuth .foot a{color:#a9aec8}`;
  let root;
  function screen(kind, note, ok) {
    if (!root) {
      const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
      root = document.createElement('div'); root.id = 'sdAuth'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
      document.body.appendChild(root);
    }
    const msg = note ? `<div class="msg${ok ? ' ok' : ''}" role="status">${esc(note)}</div>` : '';
    const head = `<img src="brand/sd-white.png" alt="Sheepdog SEO by Sheepdog Marketing">`;
    if (kind === 'signin') root.innerHTML = `<form class="box" id="sdF">${head}<h1>Sign in</h1><p>Welcome back. Sign in to see your websites’ rankings.</p>
      <label for="sdE">Email</label><input id="sdE" name="email" type="email" autocomplete="username" required>
      <label for="sdP">Password</label><input id="sdP" name="password" type="password" autocomplete="current-password" required minlength="6">
      <button>Sign in</button><button type="button" class="lnk" data-go="forgot">Forgot your password?</button>${msg}
      <div class="foot">Accounts are set up by your Sheepdog Marketing admin.<br><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/cookies">Cookies</a></div></form>`;
    else if (kind === 'forgot') root.innerHTML = `<form class="box" id="sdF">${head}<h1>Reset your password</h1><p>We’ll email you a link to choose a new one.</p>
      <label for="sdE">Email</label><input id="sdE" name="email" type="email" autocomplete="username" required>
      <button>Send reset link</button><button type="button" class="lnk" data-go="signin">Back to sign in</button>${msg}</form>`;
    else if (kind === 'setpw') root.innerHTML = `<form class="box" id="sdF">${head}<h1>${linkType === 'invite' ? 'Welcome to Sheepdog SEO' : 'Choose a new password'}</h1><p>${linkType === 'invite' ? 'Choose a password to finish setting up your account.' : 'Enter a new password for your account.'}</p>
      <label for="sdP">New password</label><input id="sdP" name="password" type="password" autocomplete="new-password" required minlength="8">
      <label for="sdP2">Type it again</label><input id="sdP2" name="password2" type="password" autocomplete="new-password" required minlength="8">
      <button>Save password</button>${msg}</form>`;
    else if (kind === 'blocked') root.innerHTML = `<div class="box">${head}<h1>No access</h1><p>${esc(note)}</p><button type="button" data-go="out">Sign out</button></div>`;
    else if (kind === 'setup') root.innerHTML = `<div class="box">${head}<h1>Almost there</h1><p>${esc(note)}</p></div>`;
    root.hidden = false;
    root.querySelector('input')?.focus();
    root.querySelector('[data-go]') && root.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => b.dataset.go === 'out' ? SD.signOut() : screen(b.dataset.go)));
    const f = root.querySelector('#sdF');
    if (f) f.addEventListener('submit', e => { e.preventDefault(); submit(kind, f); });
  }
  async function submit(kind, f) {
    const btn = f.querySelector('button'); btn.disabled = true;
    try {
      if (kind === 'signin') {
        const { error } = await SD.sb.auth.signInWithPassword({ email: f.email.value.trim().toLowerCase(), password: f.password.value });
        if (error) throw new Error(/invalid/i.test(error.message) ? 'That email and password don’t match. Try again, or reset your password.' : error.message);
        await start();
      } else if (kind === 'forgot') {
        const { error } = await SD.sb.auth.resetPasswordForEmail(f.email.value.trim().toLowerCase(), { redirectTo: location.origin + location.pathname });
        if (error) throw error;
        screen('signin', 'If that email has an account, a reset link is on its way.', true);
      } else if (kind === 'setpw') {
        if (f.password.value !== f.password2.value) throw new Error('The two passwords don’t match.');
        const { error } = await SD.sb.auth.updateUser({ password: f.password.value });
        if (error) throw error;
        history.replaceState(null, '', location.pathname);
        await start(true);
      }
    } catch (e) { screen(kind, e.message || 'Something went wrong'); }
  }

  async function start(skipPw) {
    const { data: { session } } = await SD.sb.auth.getSession();
    if (!session) return screen('signin');
    if (!skipPw && (linkType === 'invite' || linkType === 'recovery')) return screen('setpw');
    SD.uid = session.user.id;
    const { data: p, error } = await SD.sb.from('profiles').select('*').eq('id', SD.uid).maybeSingle();
    if (error) return screen('blocked', 'We couldn’t load your account. Check that the database is set up (see the README), then try again.');
    if (!p) return screen('blocked', 'Your sign-in worked, but there’s no Sheepdog SEO account for it. Ask your admin to add you.');
    if (p.status !== 'active') return screen('blocked', 'Your account has been suspended. Contact your Sheepdog Marketing admin.');
    SD.profile = p; SD.isAdmin = p.role === 'admin';
    try { SD.usage = (await SD.sb.rpc('my_usage')).data || null; } catch (e) {}
    if (root) root.hidden = true;
    document.documentElement.dataset.role = p.role;
    resolveReady();
  }

  function boot() {
    if (!window.supabase?.createClient || !CFG.url || !CFG.anonKey || /YOUR_/.test(CFG.anonKey))
      return screen('setup', 'Sheepdog SEO isn’t connected to Supabase yet. Add your project URL and anon key to config.js (see the README).');
    SD.sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    SD.sb.auth.onAuthStateChange((ev, s) => {
      if (ev === 'PASSWORD_RECOVERY') screen('setpw');
      if (ev === 'SIGNED_OUT' && SD.uid) location.replace(location.pathname);
      if (ev === 'TOKEN_REFRESHED' && !s) SD.signOut();
    });
    start().catch(e => screen('signin', e.message));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
