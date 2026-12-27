# Applied only for the standalone build (python3 src/build.py web).
USERS_BTN='<button type="button" data-tab="users" hidden><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 13.6c3 .1 5.5 2 5.5 5"/></svg><span class="l">Users</span><span class="nb z"></span></button>'
rep('<button type="button" data-act="acct" id="sAcct">', USERS_BTN+'<button type="button" data-act="acct" id="sAcct">')
rep("const TABS=['overview',", "const TABS=['users','overview',")
rep("pages:renderPages,digest:renderDigest})[ui.tab]();", "pages:renderPages,digest:renderDigest,users:renderUsers})[ui.tab]();")
rep('  <div id="v-plan" class="view" hidden></div>', '  <div id="v-plan" class="view" hidden></div>\n  <div id="v-users" class="view" hidden></div>')
rep("const TABN={", "const TABN={users:'users',")
# Data lives in Supabase; never keep another person's websites in this browser
rep("docs=j.docs||{};dirty=new Set(j.dirty||[])", "docs={};dirty=new Set()")
rep("const writeLocal=()=>{try{localStorage.setItem(LS,JSON.stringify({docs,dirty:[...dirty],dm:[...DEMO]}))}catch(e){}};", "const writeLocal=()=>{};")
rep("render();setSync('ok',RO_OWN?'View only':'Saved to your account');", "render();setSync('ok',RO_OWN?'View only':'Saved');")
# the user management screen
rep("\nfromHash();render();\n", "\n"+open('src/users.js').read()+"\nfromHash();render();\n")
# sign-in and the Supabase bridge load first
rep("<script>new MutationObserver(", '<script src="config.js"></script>\n<script src="vendor/supabase-2.121.0.js"></script>\n<script src="sd-auth.js"></script>\n<script>new MutationObserver(')
src=src.replace("<title>", "<meta name=\"robots\" content=\"noindex\">\n<title>", 1)
src=src.replace('</style>', open('src/web.css').read()+'</style>',1)
# No shared demo in the standalone version: Heritage Healthcare is a real client website here
rep("const DEMO_PID='p_heritage';", "const DEMO_PID='p__none';")
# card payments: load once the person's plan is known
rep("dbDone=true;syncGsc(false);loadAgency();", "dbDone=true;syncGsc(false);loadAgency();billReturn();")
