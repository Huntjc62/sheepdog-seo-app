// A small in-memory stand-in for supabase-js, for browser tests only.
(() => {
  const ZERO='00000000-0000-0000-0000-000000000000';
  const S = window.__SB = JSON.parse(localStorage.getItem('__sbstate') || 'null') || window.__SBSEED;
  const save = () => localStorage.setItem('__sbstate', JSON.stringify(S));
  const me = () => S.session && S.users.find(u => u.id === S.session.uid);
  window.__calls = JSON.parse(sessionStorage.getItem('__calls') || '[]');
  const visible = (row) => { // rough RLS for reads
    const u = me(); if (!u || u.status !== 'active') return false;
    if (row.col === 'trk') return true;
    if (row.col === 'priv') return row.owner === u.id || u.role === 'admin';
    return u.role === 'admin' || u.all_sites || (S.access[u.id] || []).includes(row.site);
  };
  function q(table) {
    const f = []; let one = null, op = 'select', payload = null, rng = null;
    const api = {
      select() { return api; }, order() { return api; }, limit() { return api; },
      update(row) { op = 'update'; payload = row; return api; },
      eq(k, v) { f.push(r => (k.includes('->') ? true : r[k] === v)); return api; },
      like(k, v) { const re = new RegExp('^' + v.replace(/\\_/g, '_').replace(/%/g, '.*') + '$'); f.push(r => re.test(r[k])); return api; },
      range(a, b) { rng = [a, b]; return api; },
      maybeSingle() { one = 'maybe'; return api; }, single() { one = 'single'; return api; },
      upsert(row) { op = 'upsert'; payload = row; return api; },
      delete() { op = 'delete'; return api; },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); },
    };
    function run() {
      if (table === 'site_enquiries') {
        S.enq ||= [{ id: 1, created_at: '2026-12-26T10:15:00Z', name: 'Sam Example', email: 'sam@example.com', business: 'Example Plumbing', website: 'exampleplumbing.co.uk', plan: 'growth', message: 'We cover 3 towns.', page: '/contact', status: 'new' }, { id: 2, created_at: '2026-12-20T09:00:00Z', name: 'Alex Test', email: 'alex@example.com', business: 'Test Cafe', website: '', plan: '', message: '', page: '/contact', status: 'contacted' }];
        if (me()?.role !== 'admin') return { data: [], error: null };
        const rows = S.enq.filter(r => f.every(g => g(r)));
        if (op === 'update') { rows.forEach(r => Object.assign(r, payload)); save(); return { error: null }; }
        if (op === 'delete') { S.enq = S.enq.filter(r => !rows.includes(r)); save(); return { error: null }; }
        return { data: rows.map(r => ({ ...r })), error: null };
      }
      if (table === 'profiles') {
        let rows = S.users.filter(u => u.id === me()?.id || me()?.role === 'admin').filter(r => f.every(g => g(r)));
        return { data: one ? rows[0] || null : rows, error: null };
      }
      if (op === 'upsert') {
        const u = me(); const r = { ...payload }; r.okey = r.col === 'priv' ? r.owner : ZERO;
        if (u.role === 'viewer' && !(r.col === 'priv' && r.id !== 's_plan')) return { error: { message: 'new row violates row-level security policy for table "docs"' } };
        if (r.col === 'priv' && r.id === 's_plan' && u.role !== 'admin') return { error: { message: 'new row violates row-level security policy' } };
        if (r.col === 'ws') r.site = r.id.startsWith('p_') ? r.id : r.data.pid || ('p_' + r.id.slice(2).split('_')[0]);
        const i = S.docs.findIndex(d => d.col === r.col && d.id === r.id && d.okey === r.okey);
        if (i >= 0) { r.owner = S.docs[i].owner; S.docs[i] = r; } else { if (r.col === 'ws') r.owner = u.id; S.docs.push(r); if (r.col==='ws'&&r.id.startsWith('p_')) (S.access[u.id] ||= []).push(r.id); }
        window.__calls.push({ write: r.col + '/' + r.id }); sessionStorage.setItem('__calls', JSON.stringify(window.__calls)); save(); return { data: null, error: null };
      }
      let rows = S.docs.filter(visible).filter(r => f.every(g => g(r)));
      if (op === 'delete') { S.docs = S.docs.filter(d => !rows.includes(d)); save(); return { error: null }; }
      if (rng) rows = rows.slice(rng[0], rng[1] + 1);
      rows = rows.map(r => ({ ...r }));
      return { data: one ? rows[0] || null : rows, error: null };
    }
    return api;
  }
  const listeners = [];
  window.supabase = { createClient: () => ({
    auth: {
      async getSession() { return { data: { session: S.session ? { user: { id: S.session.uid } } : null } }; },
      async signInWithPassword({ email, password }) {
        const u = S.users.find(x => x.email === email);
        if (!u || password !== 'pass1234') return { error: { message: 'Invalid login credentials' } };
        S.session = { uid: u.id }; save(); return { data: {}, error: null };
      },
      async signOut() { S.session = null; save(); },
      onAuthStateChange(cb) { listeners.push(cb); return { data: { subscription: { unsubscribe() {} } } }; },
      async resetPasswordForEmail() { return { error: null }; },
      async updateUser() { return { error: null }; },
    },
    from: q,
    rpc: async n => ({ data: n === 'my_usage' ? (window.__USAGE || null) : null, error: null }),
    functions: { async invoke(name, { body }) {
      window.__calls.push({ fn: name, body }); sessionStorage.setItem('__calls', JSON.stringify(window.__calls));
      if (name === 'admin-users') {
        if (body.action === 'list') return { data: { users: S.users.map(u => ({ ...u, sites: S.access[u.id] || [], plan: S.docs.find(d => d.col==='priv'&&d.id==='s_plan'&&d.owner===u.id)?.data || null, confirmed: u.id !== 'u-new', last_sign_in_at: '2026-12-20T10:00:00Z' })), sites: S.docs.filter(d => d.col === 'ws' && d.id.startsWith('p_')).map(d => ({ id: d.id, owner: d.owner, name: d.data.name, domain: d.data.domain })) }, error: null };
        if (body.action === 'invite') { const id = 'u-new'; S.users.push({ id, email: body.email, full_name: body.full_name, role: body.role, perms: body.perms, all_sites: body.all_sites, status: 'active' }); S.access[id] = body.sites; save(); return { data: { ok: true, id }, error: null }; }
        if (body.action === 'update') { const u = S.users.find(x => x.id === body.id); Object.assign(u, { full_name: body.full_name, role: body.role, perms: body.perms, all_sites: body.all_sites }); S.access[body.id] = body.sites; save(); return { data: { ok: true }, error: null }; }
        if (body.action === 'suspend') { S.users.find(x => x.id === body.id).status = body.on ? 'suspended' : 'active'; save(); return { data: { ok: true }, error: null }; }
        return { data: { ok: true }, error: null };
      }
      if (name === 'billing') { // a pretend Stripe
        const u = me(), B = (S.bill ||= { key: true, ready: false, subs: {} }), sub = B.subs[u.id] || null, doc = S.docs.find(d => d.col === 'priv' && d.id === 's_plan' && d.owner === u.id);
        const st = () => ({ data: { ready: B.ready, mode: 'test', ...(u.role === 'admin' ? { key: B.key } : {}), sub: B.subs[u.id] || null }, error: null });
        const put = b => { B.subs[u.id] = { plan: b.plan, extra: b.extra, billing: b.billing, status: 'active', renews: '2027-01-28T10:00:00Z', ends: null }; doc.data = { ...doc.data, plan: b.plan, extra: b.extra, due: false }; save(); };
        if (body.action === 'status' || body.action === 'refresh') { if (body.action === 'refresh' && B.paid) { put(B.paid); B.paid = null; } return st(); }
        if (body.action === 'setup') { B.ready = true; save(); return { data: { done: ['Added Starter'], ...st().data }, error: null }; }
        if (body.action === 'checkout') { B.paid = body; save(); return { data: { url: location.pathname + '?checkout=success' }, error: null }; }
        if (body.action === 'portal') return { data: { url: location.pathname + '?billing=back' }, error: null };
        if (body.action === 'preview') return { data: { due: body.plan === 'enterprise' ? 6532 : 0, total: body.plan === 'enterprise' ? 6532 : -4000, at: 1 }, error: null };
        if (body.action === 'change') { put(body); return { data: { ok: true, ...st().data }, error: null }; }
      }
      if (name === 'openseo') return { data: { payload: { ok: false, error: 'not in test' } }, error: null };
    } },
  }) };
})();
