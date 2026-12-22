Browser test of sign-in and the Users page, with a stand-in for Supabase (no real project needed).

```bash
python3 tests/web/make-seed.py
```

```bash
(cd web && python3 -m http.server 8777) &
```

```bash
node tests/web/signin-users.test.js
```

Needs Playwright (`npm i playwright`). Prints what it found; `"errs": []` means no page errors. Screenshots go to tests/web/out/.
