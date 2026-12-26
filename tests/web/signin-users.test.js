const { chromium } = require('playwright');
const fs = require('fs');
const B = process.env.APP_URL || 'http://localhost:8777/app.html';
process.chdir(__dirname);
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1280, height: 860 } });
  const errs = [];
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push('pageerror ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push('console ' + m.text()); });
  await ctx.route('**/vendor/supabase-2.121.0.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync('seed.js', 'utf8') + fs.readFileSync('mocksb.js', 'utf8') }));
  await ctx.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: "window.SD_CONFIG={url:'https://x.supabase.co',anonKey:'test-anon'}" }));
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  const R = {};
  const login = async (email, pw = 'pass1234') => {
    await page.goto(B); await page.waitForSelector('#sdAuth #sdE');
    await page.fill('#sdE', email); await page.fill('#sdP', pw); await page.click('#sdAuth button:not(.lnk)');
  };
  // wrong password
  await login('admin@test.local', 'wrongpass');
  await page.waitForSelector('#sdAuth .msg'); R.wrongPw = await page.textContent('#sdAuth .msg');
  await page.screenshot({ path: 'out/signin.png' });
  // admin
  await page.fill('#sdP', 'pass1234'); await page.fill('#sdE', 'admin@test.local'); await page.click('#sdAuth button:not(.lnk)');
  await page.waitForFunction(() => document.getElementById('sdAuth')?.hidden && document.querySelector('#proj option'), null, { timeout: 15000 });
  await page.waitForTimeout(800);
  R.adminSites = await page.$$eval('#proj option', o => o.map(x => x.textContent));
  R.adminUsersTab = await page.$eval('#tabs [data-tab=users]', b => !b.hidden);
  R.adminMe = await page.textContent('.sme');
  await page.click('#tabs [data-tab=users]'); await page.waitForSelector('#v-users tbody tr[data-id]');
  R.userRows = await page.$$eval('#v-users tbody tr', t => t.map(r => r.innerText.replace(/\s+/g, ' ').slice(0, 90)));
  await page.screenshot({ path: 'out/users.png', fullPage: true });
  // add user
  await page.click('[data-act=uAdd]'); await page.waitForSelector('#dlgf input[name=email]');
  await page.fill('#dlgf input[name=full_name]', 'Cara Client'); await page.fill('#dlgf input[name=email]', 'cara@client.test');
  await page.check('#dlgf input[name=role][value=viewer]');
  await page.check('#dlgf input[name=pm_add_websites]');
  await page.check('#dlgf input[name=site][value=p_cli]');
  await page.selectOption('#dlgf select[name=plan]', 'growth');
  await page.screenshot({ path: 'out/adduser.png' });
  await page.click('#dlgf button.pri'); await page.waitForTimeout(800);
  R.invite = (await page.evaluate(() => window.__calls.filter(c => c.body?.action === 'invite')))[0]?.body;
  R.rowsAfter = await page.$$eval('#v-users tbody tr', t => t.length);
  // edit editor: role change resets perms
  await page.click('#v-users tr[data-id=u-ed]'); await page.waitForSelector('#dlgf input[name=role]');
  R.edPermsBefore = await page.$$eval('#uPerms input:checked', i => i.map(x => x.name));
  await page.check('#dlgf input[name=role][value=manager]');
  R.edPermsManager = await page.$$eval('#uPerms input:checked', i => i.map(x => x.name));
  await page.uncheck('#dlgf input[name=pm_spend_credits]');
  await page.click('#dlgf button.pri'); await page.waitForTimeout(800);
  R.update = (await page.evaluate(() => window.__calls.filter(c => c.body?.action === 'update')))[0]?.body;
  // suspend needs a second click
  await page.click('#v-users tr[data-id=u-view]'); await page.waitForSelector('[data-act=uSuspend]');
  await page.click('[data-act=uSuspend]'); R.suspendConfirm = await page.textContent('[data-act=uSuspend]');
  await page.click('[data-act=uSuspend]'); await page.waitForTimeout(600);
  R.suspended = await page.evaluate(() => window.__SB.users.find(u => u.id === 'u-view').status);
  await page.evaluate(() => { window.__SB.users.find(u => u.id === 'u-view').status = 'active'; localStorage.setItem('__sbstate', JSON.stringify(window.__SB)) });
  // mobile check of users page
  await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(300);
  R.mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  await page.screenshot({ path: 'out/users-m.png', fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  // sign out
  await page.click('.sme [data-act=signOut]'); await page.waitForSelector('#sdAuth #sdE'); R.signedOut = true;
  // viewer
  await page.fill('#sdE', 'viewer@test.local'); await page.fill('#sdP', 'pass1234'); await page.click('#sdAuth button:not(.lnk)');
  await page.waitForFunction(() => document.getElementById('sdAuth')?.hidden && document.querySelector('#proj option'), null, { timeout: 15000 });
  await page.waitForTimeout(800);
  R.viewerSites = await page.$$eval('#proj option', o => o.map(x => x.textContent));
  R.viewerHidden = await page.evaluate(() => ({ users: document.querySelector('#tabs [data-tab=users]').hidden, acct: document.getElementById('sAcct').hidden, nw: document.getElementById('sNew').hidden, plan: document.querySelector('#tabs [data-tab=plan]').hidden }));
  R.viewerSync = await page.evaluate(() => document.body.innerText.match(/View only|Saved/)?.[0]);
  await page.goto(B + '#users'); await page.waitForTimeout(1200);
  R.viewerUsersPage = (await page.textContent('#v-users').catch(() => '')).slice(0, 80);
  R.viewerLocalDocs = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('sheepdog-seo')).map(k => k + ':' + (localStorage.getItem(k) || '').slice(0, 60)));
  await page.screenshot({ path: 'out/viewer.png' });
  // editor
  await page.evaluate(() => { window.__SB.session = null; localStorage.setItem('__sbstate', JSON.stringify(window.__SB)) });
  await login('editor@test.local');
  await page.waitForFunction(() => document.getElementById('sdAuth')?.hidden && document.querySelector('#proj option'), null, { timeout: 15000 });
  await page.waitForTimeout(800);
  R.editorHidden = await page.evaluate(() => ({ users: document.querySelector('#tabs [data-tab=users]').hidden, acct: document.getElementById('sAcct').hidden, nw: document.getElementById('sNew').hidden }));
  R.editorSync = await page.evaluate(() => document.body.innerText.match(/View only|Saved/)?.[0]);
  R.errs = errs;
  console.log(JSON.stringify(R, null, 1));
  await br.close();
})();
