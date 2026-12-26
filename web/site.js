// Sheepdog SEO public website: phone menu, the current page in the menu, the monthly/yearly price switch
// and the demo request form (saved to Supabase, where only admins can read it).
(() => {
  const top = document.getElementById('top'), btn = top && top.querySelector('.menu');
  if (btn) btn.addEventListener('click', () => {
    const open = top.classList.toggle('open');
    btn.setAttribute('aria-expanded', open);
    btn.textContent = open ? 'Close' : 'Menu';
  });
  if (btn) document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && top.classList.contains('open')) { btn.click(); btn.focus(); } });
  if (top) { const sc = () => top.classList.toggle('scrolled', scrollY > 8); addEventListener('scroll', sc, { passive: true }); sc(); }
  const page = document.body.dataset.page;
  document.querySelectorAll('.nav a').forEach((a) => { if (a.dataset.page === page) a.setAttribute('aria-current', 'page'); });
  const yr = document.getElementById('yr'); if (yr) yr.textContent = new Date().getFullYear();

  // Already signed in to the app on this device? Then "Sign in" becomes "Open Sheepdog SEO".
  try {
    if (Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k))) {
      document.querySelectorAll('.acts .signin').forEach((a) => { a.textContent = 'Open Sheepdog SEO'; });
    }
  } catch (e) { /* storage blocked: leave it */ }

  // Prices: data-m (monthly) and data-y (yearly) on each .price; yearly is 10 x monthly.
  const set = (b) => {
    document.querySelectorAll('.bill button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.bill === b));
    document.querySelectorAll('[data-m]').forEach((p) => {
      const amt = p.querySelector('.amt'), sm = p.querySelector('small');
      if (amt) amt.textContent = '£' + p.dataset[b === 'yearly' ? 'y' : 'm'];
      if (sm) sm.textContent = b === 'yearly' ? ' a year' : ' a month';
    });
    document.querySelectorAll('.per').forEach((p) => { p.textContent = b === 'yearly' ? p.dataset.y : p.dataset.m; });
  };
  const bill = document.querySelector('.bill'), said = document.createElement('span');
  if (bill) { said.className = 'sr'; said.setAttribute('role', 'status'); bill.after(said); }
  document.querySelectorAll('.bill button').forEach((x) => x.addEventListener('click', () => { set(x.dataset.bill); said.textContent = `Showing ${x.dataset.bill} prices.`; }));

  // Demo request form.
  const f = document.getElementById('enq');
  if (!f) return;
  const q = new URLSearchParams(location.search);
  if (q.get('plan') && f.plan.querySelector(`option[value="${CSS.escape(q.get('plan'))}"]`)) f.plan.value = q.get('plan');
  const msg = f.querySelector('.msg'), go = f.querySelector('button[type=submit]');
  const show = (t, ok) => { msg.hidden = false; msg.className = 'msg ' + (ok ? 'ok' : 'err'); msg.textContent = t; msg.focus(); };
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (f.company.value) return; // the hidden field only a bot fills in
    if (!f.reportValidity()) return;
    const cfg = window.SD_CONFIG;
    if (!cfg) { show('Sorry, the form isn’t working right now. Please try again later.', false); return; }
    const body = {
      name: f.name.value.trim(), email: f.email.value.trim().toLowerCase(), business: f.business.value.trim(),
      website: f.website.value.trim(), plan: f.plan.value, message: f.message.value.trim(), page: location.pathname,
    };
    go.disabled = true; go.textContent = 'Sending…';
    try {
      const r = await fetch(cfg.url + '/rest/v1/site_enquiries', {
        method: 'POST',
        headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(r.status);
      f.reset();
      show('Thanks, we’ve got your request. Someone from Sheepdog Marketing will be in touch within one working day to book your demo.', true);
    } catch (err) {
      show('Sorry, that didn’t send. Please check your details and try again.', false);
    } finally { go.disabled = false; go.textContent = 'Request my demo'; }
  });
})();
