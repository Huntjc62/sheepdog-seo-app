#!/usr/bin/env python3
"""Builds the Sheepdog SEO public website into ../web.

    python3 site/build.py

Writes web/index.html, features.html, pricing.html, faq.html, contact.html, site.css, site.js,
favicon.svg, robots.txt, sitemap.xml and img/. The app itself is web/app.html (built from app/src).
Prices and allowances below match app/src/tiers.js and app/src/oseo2.js: change both together.
"""
import html, os, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import legal

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'web')
BASE = 'https://sheepdog-seo.vercel.app'
HUB = 'https://sheepdog-marketing-hub.vercel.app/'
e = html.escape

MARK = ('<svg aria-hidden="true" focusable="false" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#2a2c7a"/>'
        '<g transform="translate(10 10) scale(.8)"><path d="M19 12 Q22 11 25 13 L42 29 Q50 26.5 58 29 L75 13 Q78 11 81 12 Q82 30 78 47 Q74 70 50 89 Q26 70 22 47 Q18 30 19 12 Z" fill="#0c0d14"/>'
        '<path d="M24 19 L36.5 30.5 L26.5 36 Q24.5 27 24 19 Z" fill="#c9a845"/><path d="M76 19 L63.5 30.5 L73.5 36 Q75.5 27 76 19 Z" fill="#c9a845"/>'
        '<path d="M46.5 29.5 Q50 28.6 53.5 29.5 L55.5 55 Q65 60 65 69.5 Q62.5 81.5 50 85 Q37.5 81.5 35 69.5 Q35 60 44.5 55 Z" fill="#ffffff"/>'
        '<path d="M44 68.5 Q50 64.5 56 68.5 Q55.5 74 50 75.5 Q44.5 74 44 68.5 Z" fill="#0c0d14"/><circle cx="37" cy="48.5" r="3.6" fill="#c9a845"/><circle cx="63" cy="48.5" r="3.6" fill="#c9a845"/></g></svg>')
LOGO = f'<a class="logo" href="/">{MARK}<span class="bname"><b>Sheepdog</b><small>SEO</small><span class="sr"> SEO home</span></span></a>'

def ic(d):  # 24px line icon
    return f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{d}</svg>'
I = {
    'chart': ic('<path d="M4 19V5M4 19h16"/><path d="M7 15l4-4 3 3 5-6"/>'),
    'search': ic('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
    'bell': ic('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    'mail': ic('<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/>'),
    'bulb': ic('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
    'doc': ic('<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4M9.5 12h6M9.5 15.5h6"/>'),
    'layers': ic('<path d="M12 4l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4M4 16l8 4 8-4"/>'),
    'users': ic('<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17 13.8a5.5 5.5 0 0 1 3.5 5.2"/>'),
    'pin': ic('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'),
    'flag': ic('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    'gauge': ic('<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/>'),
    'link': ic('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    'target': ic('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>'),
    'tag': ic('<path d="M3.5 12.5l8-8h8v8l-8 8z"/><circle cx="15.5" cy="8.5" r="1.3"/>'),
    'phone': ic('<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>'),
    'sync': ic('<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M4 4v4h4M20 20v-4h-4"/>'),
}

PAGES = [('features', 'Features'), ('pricing', 'Pricing'), ('faq', 'FAQ'), ('contact', 'Contact')]

def page(slug, title, desc, body, extra_head=''):
    nav = ''.join(f'<a href="/{s}" data-page="{s}">{n}</a>' for s, n in PAGES)
    url = BASE + ('/' if slug == 'home' else '/' + slug)
    return f'''<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#2a2c7a">
<script>/* sign-in, invite and password links from older emails land here: send them on to the app */(function(l){{if(/(access_token|refresh_token|error_code|type=(invite|recovery|signup|magiclink))/.test(l.hash)||/[?&]code=/.test(l.search))l.replace('/app'+l.search+l.hash)}})(location)</script>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/site.css">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Sheepdog SEO">
<meta property="og:locale" content="en_GB">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}/img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
{extra_head}</head>
<body data-page="{slug}">
<a class="skip" href="#main">Skip to content</a>
<header class="top" id="top">
 <div class="wrap">
  {LOGO}
  <button class="menu" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
  <nav class="nav" id="nav" aria-label="Main">{nav}</nav>
  <div class="acts"><a class="signin" href="/app">Sign in</a><a class="btn small" href="/contact">Book a demo</a></div>
 </div>
</header>

<main id="main">
{body}
</main>
<footer>
 <div class="wrap">
  <div class="cols">
   <div>{LOGO}
    <p>SEO tracking, Google data and branded reports for small UK businesses, from Sheepdog Marketing.</p></div>
   <div><h2>Sheepdog SEO</h2><ul><li><a href="/features">Features</a></li><li><a href="/pricing">Pricing</a></li><li><a href="/faq">FAQ</a></li><li><a href="/contact">Contact</a></li></ul></div>
   <div><h2>Your account</h2><ul><li><a href="/contact">Book a demo</a></li><li><a href="/app">Sign in</a></li></ul></div>
   <div><h2>Sheepdog Marketing</h2><ul><li><a href="{HUB}">The Sheepdog Marketing Hub</a></li><li><a href="/contact">Talk to the team</a></li></ul></div>
   <div><h2>Legal</h2><ul><li><a href="/privacy">Privacy Policy</a></li><li><a href="/terms">Terms of Service</a></li><li><a href="/cookies">Cookie Notice</a></li></ul></div>
  </div>
  <div class="legal"><span>© <span id="yr">2026</span> Sheepdog Marketing</span><span>Screens show a made-up example business.</span></div>
 </div>
</footer>
<script src="/site.js" defer></script>
</body>
</html>
'''

def shot(img, label, alt, eager=False):
    w, h = SIZES[img]
    return (f'<div class="shot"><div class="bar"><i></i><i></i><i></i><span>{e(label)}</span></div>'
            f'<img src="/img/{img}.jpg" alt="{e(alt)}" width="{w}" height="{h}"{"" if eager else " loading=\"lazy\""} decoding="async"></div>')

def feat(id_, tag, h, p, ticks, img, label, alt, flip=False, plan=None, more=None):
    tp = f'<span class="tp">{e(plan)}</span>' if plan else ''
    mo = f'<a class="more" href="{more[0]}">{e(more[1])} →</a>' if more else ''
    return f'''<div class="feat{' flip' if flip else ''}" id="{id_}">
   <div class="txt"><span class="tag">{e(tag)}{tp}</span><h3>{e(h)}</h3><p>{p}</p>
    <ul class="ticks">{''.join(f'<li>{t}</li>' for t in ticks)}</ul>{mo}</div>
   {shot(img, label, alt)}
  </div>'''

def card(icon, h, p, plan=None):
    pl = f'<span class="plan">{e(plan)}</span>' if plan else ''
    return f'<div class="card"><div class="icon">{I[icon]}</div><h3>{e(h)}</h3><p>{p}</p>{pl}</div>'

def band(h, p, cta='Book your free demo', href='/contact'):
    return f'''<section style="padding-top:0">
 <div class="wrap">
  <div class="band"><div><h2>{e(h)}</h2><p>{p}</p></div><a class="btn" href="{href}">{e(cta)}</a></div>
 </div>
</section>'''

def faq(items):
    out = []
    for q, a in items:
        if a is None:
            out.append(f'<h3>{e(q)}</h3>')
        else:
            out.append(f'<details><summary>{e(q)}</summary><div class="a">{"".join(f"<p>{x}</p>" for x in a)}</div></details>')
    return '<div class="faq">' + '\n'.join(out) + '</div>'

# ---------- plans (keep in step with app/src/tiers.js and oseo2.js) ----------
PLANS = [
    dict(k='starter', n='Starter', p=79, who='For a local business starting out on Google.', sites='1 website', kw='100 keywords',
         rt='About 45 keywords checked daily', inc=None,
         f=['Overview dashboard and keyword tracking', 'Search Console dashboard, synced free every day',
            'Daily rank tracking on desktop and mobile', 'Ranking alerts and a weekly digest', 'Keyword rankings report as a branded PDF']),
    dict(k='growth', n='Growth', p=129, rec=True, who='For a business ready to grow its search traffic.', sites='2 websites', kw='1,000 keywords',
         rt='About 120 keywords checked daily', inc='Everything in Starter, plus:',
         f=['Action plan and opportunities', 'Google Analytics dashboard and backlinks', 'Technical SEO audits and page speed',
            'Competitor tracking and the SERP analyser', 'Keyword research and content briefs', 'Rank tracking by town or city',
            'Full monthly SEO report, with your logo']),
    dict(k='enterprise', n='Enterprise', p=199, who='For a business with several branches or locations.', sites='5 websites', kw='5,000 keywords',
         rt='About 195 keywords checked daily', inc='Everything in Growth, plus:',
         f=['Multi-location tracking for branches, stores or service areas', 'A leaderboard and page health for every location',
            'Location reports for branch managers and franchisees', 'Reports in your own brand: your logo, colours and footer',
            'The biggest monthly allowances']),
]

def plan_cards(link_compare=True):
    cards = []
    for t in PLANS:
        rec = t.get('rec')
        inc = f'<li class="inc">{e(t["inc"])}</li>' if t['inc'] else ''
        cards.append(f'''<div class="pcard{' rec' if rec else ''}">{'<span class="badge">Most popular</span>' if rec else ''}<h3>{t['n']}</h3><p class="who">{e(t['who'])}</p>
    <div class="price" data-m="{t['p']}" data-y="{t['p']*10:,}"><span class="amt">£{t['p']}</span><small> a month</small></div>
    <p class="per" data-m="or £{t['p']*10:,} a year (2 months free)" data-y="the same as £{t['p']*10/12:.2f} a month">or £{t['p']*10:,} a year (2 months free)</p>
    <div class="lim"><span>{t['sites']}</span><span>{t['kw']}</span></div>
    <ul class="ticks">{inc}<li>{e(t['rt'])}</li>{''.join(f'<li>{e(x)}</li>' for x in t['f'])}</ul>
    <a class="btn{'' if rec else ' ghost'}" href="/contact?plan={t['k']}">{'Book a demo' if rec else 'Choose ' + t['n']}</a></div>''')
    toggle = '<div class="bill" role="group" aria-label="Billing"><button type="button" data-bill="monthly" aria-pressed="true">Monthly</button><button type="button" data-bill="yearly" aria-pressed="false">Yearly<span class="save">2 months free</span></button></div>'
    addon = ('<div class="addon"><div><b>Extra website</b><p>Add another website to any plan. Each one adds about 45 more keywords checked daily, '
             '10 research topics, 10 content briefs, 40 SERP checks and 2 competitor checks a month.</p></div>'
             '<div class="amt">£45<small> a month</small></div></div>')
    return toggle + '<div class="plans">' + ''.join(cards) + '</div>' + addon

SIZES = {}

def build():
    os.makedirs(os.path.join(OUT, 'img'), exist_ok=True)
    try:
        from PIL import Image
        for f in os.listdir(os.path.join(HERE, 'img')):
            with Image.open(os.path.join(HERE, 'img', f)) as im:
                SIZES[f.rsplit('.', 1)[0]] = im.size
    except ImportError:
        pass
    for f in os.listdir(os.path.join(HERE, 'img')):
        shutil.copy(os.path.join(HERE, 'img', f), os.path.join(OUT, 'img', f))
    for f in ('site.css', 'site.js', 'favicon.svg', 'robots.txt'):
        shutil.copy(os.path.join(HERE, f), os.path.join(OUT, f))

    pages = {'index': home(), 'features': features(), 'pricing': pricing(), 'faq': faqpage(), 'contact': contact(),
             'privacy': page('privacy', 'Privacy Policy · Sheepdog SEO', 'How Sheepdog SEO collects, uses and protects personal data and your Google data.', legal.privacy()),
             'terms': page('terms', 'Terms of Service · Sheepdog SEO', 'The terms for using Sheepdog SEO: plans, limits, payment, cancelling and liability.', legal.terms(PLANS, 45)),
             'cookies': page('cookies', 'Cookie Notice · Sheepdog SEO', 'What Sheepdog SEO stores in your browser, and why.', legal.cookies())}
    if legal.MISSING:
        print('! Legal pages: still to fill in in site/business.json:', ', '.join(legal.MISSING))
    for name, htm in pages.items():
        with open(os.path.join(OUT, name + '.html'), 'w') as fh:
            fh.write(htm)
    with open(os.path.join(OUT, 'sitemap.xml'), 'w') as fh:
        locs = [BASE + '/'] + [f'{BASE}/{s}' for s, _ in PAGES + legal.LINKS]
        fh.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                 + ''.join(f'  <url><loc>{u}</loc></url>\n' for u in locs) + '</urlset>\n')
    print('wrote', ', '.join(pages), 'to', os.path.normpath(OUT))

# ---------- pages ----------
def home():
    body = f'''
<section class="hero" style="padding:0">
 <div class="wrap">
  <div>
   <span class="eyebrow">SEO for small UK businesses</span>
   <h1>Your search rankings, <em>rounded up</em> in one place.</h1>
   <p class="lead">Sheepdog SEO tracks every keyword you care about, brings in your Search Console and Google Analytics data, checks your website’s health and tells you, in plain English, exactly what to fix next.</p>
   <div class="ctas"><a class="btn" href="/contact">Book your free demo</a><a class="btn ghost" href="#what">See what’s inside</a></div>
   <p class="small">From £79 a month · no contracts · set up for you by Sheepdog Marketing</p>
  </div>
  <div class="art">
   {shot('hero', 'Sheepdog SEO · Overview', 'The Sheepdog SEO overview: a headline saying 44 of 306 tracked keywords are on page 1 of Google, with key figures for rankings, visits, backlinks, site health and speed', eager=True)}
   <div class="phone"><img src="/img/phone.jpg" alt="" width="{SIZES['phone'][0]}" height="{SIZES['phone'][1]}" decoding="async"></div>
   <div class="chip c1" aria-hidden="true"><i>↑</i><span><b>#11 → #3</b><small>“home care leicester”</small></span></div>
   <div class="chip c2" aria-hidden="true"><i>+</i><span><b>648 more visits a month</b><small>from 96 keywords close to the top 3</small></span></div>
  </div>
 </div>
</section>

<div class="for" aria-label="Who Sheepdog SEO is for"><div class="wrap"><b>Made for</b><span>Local trades and services</span><span>Businesses with several branches</span><span>Care and health providers</span><span>Shops and online stores</span><span>Professional services</span></div></div>

<section class="pain">
 <div class="wrap">
  <div class="head center"><span class="kicker">Sound familiar?</span><h2>SEO shouldn’t feel like chasing sheep.</h2><p>Most small businesses know Google matters. The hard part is knowing whether it’s working, making sense of the numbers, and knowing what to do about them.</p></div>
  <div class="grid3">
   <div class="card"><h3>“I don’t know if it’s working.”</h3><p>You’ve paid for a new website or some SEO work, but you can’t tell whether you’re showing up more on Google.</p><p class="fix"><b>Sheepdog SEO:</b> shows where every keyword ranks today, how that’s changed, and the visits it brings in.</p></div>
   <div class="card"><h3>“There’s too much data.”</h3><p>Search Console, Analytics, audits, backlinks… every tool shows you a different set of numbers and none of them say what to do.</p><p class="fix"><b>Sheepdog SEO:</b> puts it all in one place and turns it into a prioritised to-do list.</p></div>
   <div class="card"><h3>“I can’t read my SEO reports.”</h3><p>Reports full of jargon and charts that nobody in the business can explain at the monthly meeting.</p><p class="fix"><b>Sheepdog SEO:</b> writes branded reports in plain English, ready to download in one click.</p></div>
  </div>
 </div>
</section>

<section class="tint" id="what">
 <div class="wrap">
  <div class="head"><span class="kicker">What’s inside</span><h2>Everything you need to win on Google, in one place.</h2><p>Four parts that work together: your rankings, your Google data, your website’s health and the reports that show it all off.</p></div>
  <nav class="parts" aria-label="Jump to a part of Sheepdog SEO"><a href="#rankings"><b>Rankings</b><span>Every keyword, checked daily</span></a><a href="#google"><b>Google data</b><span>Search Console and Analytics</span></a><a href="#health"><b>Website health</b><span>Audits, speed and fixes</span></a><a href="#reports"><b>Reports</b><span>Branded PDFs in one click</span></a></nav>

  {feat('rankings', 'Rankings', 'See exactly where you rank, every day', 'Track the searches your customers use and watch your positions change over time. Sheepdog SEO checks Google on desktop and mobile, flags the keywords that moved, and shows the ones closest to the top 3 so you know where a little work goes furthest.',
        ['Daily rank tracking on desktop and mobile, nationally or by town', 'Charts, filters and keyword groups, with notes for every site change', 'Alerts for drops, wins and lost keywords after every check'],
        'rankings', 'Keywords', 'The keywords screen: average position 25.6, a chart of position over time, and how many keywords are in the top 3, top 10 and top 100')}

  {feat('google', 'Google data', 'Search Console and Analytics, without the confusion', 'Connect your Google accounts once and Sheepdog SEO keeps them in sync. Real clicks, impressions and click-through rates from Google Search, and the visits, engagement and key events those clicks turn into, with every number compared with the last period.',
        ['Interactive dashboards with date ranges, filters and comparisons', 'Find the searches nearly on page 1 and pages that lost clicks', 'Synced free every day: it doesn’t use any of your usage'],
        'gsc', 'Search Console', 'The Search Console dashboard: 609 clicks, 26,403 impressions, 2.3% click-through rate and average position 11.7, each compared with the previous 28 days, above a chart', flip=True)}

  {feat('health', 'Website health', 'Know what’s holding your website back', 'Technical audits crawl your website for the problems that stop Google ranking it: missing headings, broken links, slow pages and more. Each issue comes with the pages affected and a plain-English fix, and the most important jobs go straight onto your action plan.',
        ['Site audits with every issue grouped by how much it matters', 'Page speed scores for mobile and desktop', 'Backlinks: who links to you, and how that changes'],
        'tech', 'Technical SEO', 'The technical SEO screen: pages crawled, warnings and notices, mobile and desktop speed, and a list of issues to fix such as images missing alt text', plan='Growth+')}

  {feat('reports', 'Reports', 'Reports your whole team can understand', 'Download a branded PDF report in one click: monthly SEO reports, keyword rankings, technical audits, action plans and location reports. On Enterprise, reports carry your own logo, colours and footer, with a small Sheepdog SEO mark in the corner.',
        ['Written in plain English, with the numbers that matter up front', 'Choose the sections you want, then download it as a PDF', 'A weekly digest of wins and drops, ready to email'],
        'reports', 'Reports', 'The reports screen: report branding with a logo and four brand colours, a choice of reports, and a preview of a branded keyword rankings report cover', flip=True)}
 </div>
</section>

<section>
 <div class="wrap">
  <div class="head center"><span class="kicker">And there’s more</span><h2>Built for the way small businesses really work.</h2></div>
  <div class="grid4">
   {card('flag', 'Action plan', 'A to-do list built from your rankings, audits and backlinks, sorted by the visits each job could win.', 'Growth+')}
   {card('pin', 'Every location', 'Branches, stores or service areas, each with its own rankings, page health and a leaderboard.', 'Enterprise')}
   {card('target', 'Competitors', 'See who ranks for your keywords, follow your main rivals and compare keyword by keyword.', 'Growth+')}
   {card('users', 'Your whole team', 'Logins for colleagues or clients as managers, editors or view-only users, each with just the websites they need.')}
  </div>
  <p class="center" style="margin-top:32px"><a href="/features">See every feature →</a></p>
 </div>
</section>

<section class="tint" id="how">
 <div class="wrap">
  <div class="head center"><span class="kicker">How it works</span><h2>From first call to your first report in a few days.</h2></div>
  <ol class="steps">
   <li><h3>Book a free demo</h3><p>We show you Sheepdog SEO with a business like yours, and help you pick the plan that fits.</p></li>
   <li><h3>We set it all up</h3><p>Sheepdog Marketing connects your Google accounts, adds your keywords and locations, and runs your first website audit.</p></li>
   <li><h3>Watch it work</h3><p>Your dashboard updates every day. Check your action plan, get alerts when things move, and download a report whenever you need one.</p></li>
  </ol>
 </div>
</section>

<section class="mist">
 <div class="wrap center">
  <div class="head center"><span class="kicker">Pricing</span><h2>Three plans. No contracts.</h2><p>Each plan includes everything below it. Pay monthly, or yearly and get 2 months free. No VAT to add.</p></div>
  {plan_cards()}
  <p style="margin-top:28px"><a href="/pricing">Compare every plan in full →</a></p>
 </div>
</section>

<section>
 <div class="wrap">
  <div class="head center"><span class="kicker">Questions</span><h2>Before you start</h2></div>
  {faq(FAQ_HOME)}
  <p class="center" style="margin-top:24px"><a href="/faq">See all questions →</a></p>
 </div>
</section>

{band('Ready to round up your rankings?', 'Book a free 30-minute demo. We’ll show you Sheepdog SEO with a business like yours, and answer any questions.')}
'''
    return page('home', 'Sheepdog SEO · Rank tracking, Google data and SEO reports for small businesses',
                'Track your Google rankings, see your Search Console and Analytics data, fix website problems and download branded SEO reports. Built for small UK businesses by Sheepdog Marketing.', body)

def features():
    body = f'''
<div class="phero"><div class="wrap"><span class="eyebrow">Features</span><h1>Everything Sheepdog SEO <em>does</em> for you.</h1><p class="lead">Rankings, Google data, website health, competitors, research and reports, all in one dashboard and all in plain English.</p>
<div class="ctas"><a class="btn" href="/contact">Book your free demo</a><a class="btn ghost" href="/pricing">See pricing</a></div></div></div>

<section class="tint">
 <div class="wrap">
  <nav class="parts" aria-label="Jump to a feature" style="margin-top:0"><a href="#overview"><b>Overview</b><span>Your headline and action plan</span></a><a href="#rankings"><b>Rankings</b><span>Keywords and rank tracking</span></a><a href="#google"><b>Google data</b><span>Search Console and Analytics</span></a><a href="#locations"><b>Locations</b><span>Every branch, side by side</span></a></nav>

  {feat('overview', 'Overview', 'Your whole search picture on one screen', 'Open Sheepdog SEO and the first thing you see is a plain-English headline: how many keywords are on page 1, how many are close behind, and how many more visits moving them up could bring. Every figure underneath opens the screen behind it.',
        ['Key figures for rankings, visits, backlinks, site health and speed', 'Top actions, sorted by the visits each one could win', 'When each source was last synced, with a one-click resync'],
        'overview', 'Overview', 'The overview: a headline with 44 of 306 keywords on page 1, key figures, top actions and a branch leaderboard')}

  {feat('rankings', 'Rankings', 'Keyword tracking that tells you what changed', 'Every keyword you track, with its position, change, monthly searches, estimated visits and the page that ranks. Filter, sort, group and chart them however you like, and import or export a CSV at any time.',
        ['Daily rank tracking on desktop and mobile', 'Track nationally or in a specific town or city (Growth+)', 'Pages and cannibalisation: spot your own pages competing with each other', 'Timeline notes on every chart, so you can see what made a difference'],
        'rankings', 'Keywords', 'The keywords screen with average position, a position chart and the spread of keywords across the top 3, 10 and 100', flip=True)}

  {feat('google', 'Search Console', 'Real Google data, made interactive', 'See the clicks, impressions, click-through rate and average position Google records for your website. Switch between searches, pages, countries, devices and dates, compare with the previous period, and filter down to exactly what you need.',
        ['Quick views: nearly on page 1, low click-through, rising, falling, new and lost', 'Click any search to filter, or track it as a keyword', 'Free daily sync that doesn’t use any of your usage'],
        'gsc', 'Search Console', 'The Search Console dashboard with clicks, impressions, CTR and position compared with the previous period')}

  {feat('analytics', 'Google Analytics', 'What your Google visitors do next', 'See the visits that come from Google and the other search engines, how engaged those visitors are, and the key events they complete. Break it down by landing page, channel, source, campaign, device, country and new or returning visitors.',
        ['Every figure compared with the previous period', 'Click a landing page to see the searches behind it', 'Download any table as a CSV'],
        'ga', 'Google Analytics', 'The Google Analytics dashboard: sessions, users, engaged sessions, engagement rate and key events, compared with the previous 28 days', flip=True, plan='Growth+')}

  {feat('locations', 'Locations', 'Every branch, store or service area, side by side', 'If your business has more than one location, Sheepdog SEO gives each its own page: the keywords it ranks for, its best position, estimated visits and the health of its page. A leaderboard shows which locations are winning and which need help.',
        ['Filter to locations with no page-1 keyword, or images missing alt text', 'Open any location for its keywords and page detail', 'One-location PDF reports for branch managers and franchisees'],
        'branches', 'Branches', 'The branches screen: 23 branch pages, 10 with page-1 rankings, listed with keywords, best position, visits and top keyword', plan='Enterprise')}

  {feat('competitors', 'Competitors', 'Know who you’re up against', 'See which websites rank for your keywords, follow your main rivals and compare positions keyword by keyword. The SERP analyser shows every place your pages appear in Google’s top 10, 25, 50 or 100 for a search, and who else is there.',
        ['Visibility, average position and keywords for each rival', 'Head-to-head table: where they’re ahead of you, and where you lead', 'Alerts when a competitor overtakes you'],
        'comps', 'Competitors', 'The competitors screen: three followed websites with visibility and average position, and a head-to-head keyword table', flip=True, plan='Growth+')}

  {feat('health', 'Technical SEO', 'Fix the problems Google can see', 'Run a technical audit of your website and get every issue grouped by how much it matters, with the pages affected and how to fix it. Page speed is tested on mobile and desktop, and your backlinks are tracked over time.',
        ['Missing titles, headings and descriptions, broken links and more', 'Lighthouse speed scores for your homepage and key pages', 'Referring domains and backlink trends'],
        'tech', 'Technical SEO', 'The technical SEO screen with pages crawled, warnings, speed scores and a list of issues', plan='Growth+')}

  {feat('reports', 'Reports', 'Branded reports in one click', 'Download a PDF report whenever you need one. Pick the report, tick the sections you want and it’s ready, written in plain English with the important numbers up front. On Enterprise, every report is in your own brand.',
        ['Monthly SEO, keyword rankings, technical audit, action plan and location reports', 'Your logo on the cover (Growth) or your full branding (Enterprise)', 'A small Sheepdog SEO mark in the corner'],
        'reports', 'Reports', 'Report branding and a preview of a branded keyword rankings report', flip=True)}
 </div>
</section>

<section class="dark">
 <div class="wrap">
  <div class="head center"><span class="kicker">Also included</span><h2>The tools that make the difference.</h2></div>
  <div class="grid3">
   {card('bell', 'Ranking alerts', 'Drops, wins, new and lost keywords flagged after every check, with the change and the date.')}
   {card('mail', 'Weekly digest', 'A one-page summary of your week on Google: page-1 keywords, top 3, visits, biggest gains and drops.')}
   {card('flag', 'Action plan', 'Opportunities from your rankings, audits and backlinks, with status, so nothing gets forgotten.', 'Growth+')}
   {card('bulb', 'Keyword research', 'Ideas around any topic, with monthly searches, difficulty, intent and cost per click.', 'Growth+')}
   {card('doc', 'Content briefs', 'Score a page out of 100 against the pages in Google’s top 10, with a brief for improving it.', 'Growth+')}
   {card('search', 'SERP analyser', 'Every place you appear in Google’s top 100 for a search, and who else is there.', 'Growth+')}
   {card('layers', 'Keyword groups', 'Group keywords by service, place or theme and see your share of the clicks.', 'Growth+')}
   {card('tag', 'Services', 'See which of the services or products you sell rank, and where the gaps are.', 'Growth+')}
   {card('users', 'Users and permissions', 'Managers, editors and view-only users, each with just the websites and permissions they need.')}
  </div>
 </div>
</section>

{band('See it with a business like yours.', 'Book a free demo and we’ll walk you through every screen, then help you choose the right plan.')}
'''
    return page('features', 'Features · Sheepdog SEO',
                'Rank tracking, Search Console and Google Analytics dashboards, technical SEO audits, competitors, multi-location tracking and branded reports, all in Sheepdog SEO.', body)

def pricing():
    Y, N = '<span class="y" aria-label="Included">✓</span>', '<span class="n" aria-label="Not included">–</span>'
    rows = [
        ('grp', 'Your plan'),
        ('Price a month', '£79', '£129', '£199', 'Or pay yearly and get 2 months free.'),
        ('Websites', '1', '2', '5', 'Add more for £45 a month each.'),
        ('Keywords per website', '100', '1,000', '5,000', None),
        ('Rank tracking', 'About 45 daily', 'About 120 daily', 'About 195 daily', 'Keywords checked on desktop and mobile, or about 7 times as many weekly. Shared across your websites.'),
        ('grp', 'Rankings and Google data'),
        ('Overview dashboard', Y, Y, Y, None),
        ('Keyword tracking, charts and CSV import', Y, Y, Y, None),
        ('Search Console dashboard, synced daily', Y, Y, Y, 'Free: doesn’t use any of your usage.'),
        ('Ranking alerts and weekly digest', Y, Y, Y, None),
        ('Pages and cannibalisation', Y, Y, Y, None),
        ('Rank tracking by town or city', N, Y, Y, None),
        ('Google Analytics dashboard and backlinks', N, Y, Y, None),
        ('Keyword groups and share of voice', N, Y, Y, None),
        ('Services and products', N, Y, Y, None),
        ('grp', 'Improve your website'),
        ('Action plan and opportunities', N, Y, Y, None),
        ('Technical SEO audits and page speed', N, Y, Y, None),
        ('Competitor tracking', N, 'Follow 3', 'Follow 5', None),
        ('Competitor checks a month', N, '4', '10', None),
        ('SERP checks a month', N, '100', '250', None),
        ('Keyword research topics a month', N, '25', '60', None),
        ('Content briefs a month', N, '25', '60', None),
        ('Multi-location tracking', N, N, Y, 'Branches, stores or service areas, each with its own leaderboard.'),
        ('grp', 'Reports'),
        ('Keyword rankings report', Y, Y, Y, None),
        ('Monthly SEO, technical audit and action plan reports', N, Y, Y, None),
        ('Your logo on the cover', N, Y, Y, None),
        ('Location reports', N, N, Y, None),
        ('Reports in your own brand', N, N, Y, 'Your logo, colours and footer throughout.'),
        ('grp', 'Your team'),
        ('Users, roles and permissions', Y, Y, Y, 'Managers, editors and view-only users, added for you.'),
    ]
    tb = []
    for r in rows:
        if r[0] == 'grp':
            tb.append(f'<tr class="grp"><th colspan="4" scope="colgroup">{e(r[1])}</th></tr>')
        else:
            sub = f'<small>{e(r[4])}</small>' if r[4] else ''
            tb.append(f'<tr><th scope="row">{e(r[0])}{sub}</th>' + ''.join(f'<td>{c}</td>' for c in r[1:4]) + '</tr>')
    table = ('<p class="swipe">Swipe the table sideways to see every plan.</p><div class="scroll" tabindex="0" role="region" aria-label="Plan comparison"><table class="compare"><caption class="sr">Compare the Sheepdog SEO plans</caption>'
             '<thead><tr><th scope="col">Feature</th><th scope="col">Starter<small>£79 a month</small></th><th scope="col" class="rec">Growth<small>£129 a month</small></th><th scope="col">Enterprise<small>£199 a month</small></th></tr></thead><tbody>'
             + ''.join(tb) + '</tbody></table></div>')
    body = f'''
<div class="phero"><div class="wrap"><span class="eyebrow">Pricing</span><h1>Simple plans, <em>no contracts</em>.</h1><p class="lead">Pick the plan that fits your business today and move up or down whenever you like. Prices are per month, with no VAT to add.</p></div></div>

<section class="mist">
 <div class="wrap center">
  {plan_cards()}
 </div>
</section>

<section>
 <div class="wrap">
  <div class="head center"><span class="kicker">Compare</span><h2>Every plan, in full</h2><p>Each plan includes everything in the plan before it.</p></div>
  {table}
 </div>
</section>

<section class="tint">
 <div class="wrap">
  <div class="head center"><span class="kicker">Your usage</span><h2>What “usage” means</h2><p>Some checks use live Google data that costs us to fetch, so each plan includes a monthly allowance. Everything else is unlimited.</p></div>
  <div class="grid3">
   {card('sync', 'Free, every day', 'Search Console and Google Analytics sync, your dashboards, alerts, reports and CSV downloads never use any of your usage.')}
   {card('gauge', 'Tracking and data', 'Rank checks, website audits, backlink checks and keyword imports come from your monthly tracking and data allowance.')}
   {card('chart', 'You’re always told first', 'Before anything uses your allowance, Sheepdog SEO tells you how much it will use and how much you’ll have left. It resets on the 1st.')}
  </div>
 </div>
</section>

<section>
 <div class="wrap">
  <div class="head center"><span class="kicker">Questions</span><h2>About plans and billing</h2></div>
  {faq(FAQ_BILLING)}
 </div>
</section>

{band('Not sure which plan is right?', 'Book a free demo and we’ll recommend a plan based on your website, your keywords and how many locations you have.')}
'''
    return page('pricing', 'Pricing · Sheepdog SEO',
                'Sheepdog SEO plans from £79 a month: Starter, Growth and Enterprise. No contracts, no VAT to add, and 2 months free when you pay yearly.', body)

FAQ_HOME = [
    ('Do I need to know anything about SEO?', ['No. Sheepdog SEO is written in plain English. The overview tells you how you’re doing in one sentence, and the action plan tells you what to do next and why.']),
    ('Where does the data come from?', ['Straight from Google. Search Console and Google Analytics are connected to your own accounts, and rank tracking checks Google’s real results on desktop and mobile.']),
    ('Who sets it up?', ['We do. After your demo, the Sheepdog Marketing team connects your Google accounts, adds your keywords and locations, and runs your first audit, then sends you your login.']),
    ('Can I cancel?', ['Yes, any time. There’s no contract, and you keep access until the end of the period you’ve paid for.']),
]
FAQ_BILLING = [
    ('Is there a contract?', ['No. Plans are month to month, or yearly if you’d like 2 months free. You can cancel, upgrade or downgrade at any time.']),
    ('Do you charge VAT?', ['No. The prices you see are the prices you pay.']),
    ('What happens if I run out of usage?', ['Sheepdog SEO warns you before any check that would use more than you have left. Your dashboards, Search Console, Analytics, alerts and reports keep working, and your allowance resets on the 1st of each month.', 'If you regularly need more, an extra website or the next plan up both add to your allowance.']),
    ('Can I add another website?', ['Yes. Each extra website is £45 a month on any plan, and adds to your monthly allowances.']),
    ('Can I change plan later?', ['Yes. Move up when you need more websites, keywords or features, or down if you need less. Just let us know.']),
]
FAQ_ALL = [
    ('Getting started', None),
    *FAQ_HOME[:3],
    ('How long does set-up take?', ['Usually a few days from your demo. It depends mostly on how quickly your Search Console and Google Analytics access can be shared with us.']),
    ('Do I need Google Search Console and Google Analytics?', ['They’re strongly recommended, and free from Google. Without them you can still track your rankings, but the Search Console and Analytics dashboards will be empty. We can help you set them up.']),
    ('Using Sheepdog SEO', None),
    ('How often is my data updated?', ['Search Console syncs every day. Rank tracking runs on the schedule you choose: daily, weekly, monthly or when you ask. Every page shows when its data was last synced, with a button to resync.']),
    ('Can my team or my clients have their own logins?', ['Yes. Tell us who needs access and we’ll add them as managers, editors or view-only users, with just the websites each one should see. Individual permissions, such as downloading reports, can be switched on or off for each person.']),
    ('Can I put my own branding on reports?', ['On Growth you can put your logo on the report cover. On Enterprise, reports use your logo, colours and footer throughout, with a small Sheepdog SEO mark in the corner.']),
    ('My business has several branches. Will it work for me?', ['Yes, that’s what Enterprise is for. Each branch, store or service area gets its own page with its rankings and page health, plus a leaderboard and one-location reports.']),
    ('Does it work on my phone?', ['Yes. Sheepdog SEO works in any modern browser on a computer, tablet or phone. There’s nothing to install.']),
    ('Plans and billing', None),
    *FAQ_BILLING,
    ('Your data', None),
    ('Who can see my data?', ['Only the people you give access to, and the Sheepdog Marketing team who look after your account. Access rules are enforced by the database itself, not just hidden on screen.']),
    ('Do you change anything on my website or Google accounts?', ['No. Sheepdog SEO only reads your data. It never changes your website, Search Console or Google Analytics.']),
]

def faqpage():
    body = f'''
<div class="phero"><div class="wrap"><span class="eyebrow">FAQ</span><h1>Questions, <em>answered</em>.</h1><p class="lead">Everything you might want to know about Sheepdog SEO. Can’t find your answer? <a href="/contact" style="color:var(--gold)">Ask us</a>.</p></div></div>
<section>
 <div class="wrap">
  {faq(FAQ_ALL)}
 </div>
</section>
{band('Still have a question?', 'Book a free demo and ask us anything. We’ll show you Sheepdog SEO with a business like yours.')}
'''
    return page('faq', 'FAQ · Sheepdog SEO', 'Answers to common questions about Sheepdog SEO: set-up, data, users, branded reports, plans, usage and billing.', body)

def contact():
    opts = ''.join(f'<option value="{t["k"]}">{t["n"]} · £{t["p"]} a month</option>' for t in PLANS)
    body = f'''
<div class="phero"><div class="wrap"><span class="eyebrow">Book a demo</span><h1>See Sheepdog SEO <em>in action</em>.</h1><p class="lead">Tell us a little about your business and we’ll book a free 30-minute demo, using a business like yours.</p></div></div>
<section class="mist">
 <div class="wrap two">
  <form class="form" id="enq" novalidate>
   <div class="row2">
    <label>Your name<input name="name" autocomplete="name" required maxlength="120"></label>
    <label>Email<input name="email" type="email" autocomplete="email" required maxlength="200"></label>
   </div>
   <div class="row2">
    <label>Business name<input name="business" autocomplete="organization" required maxlength="160"></label>
    <label><span>Website <small>(optional)</small></span><input name="website" type="text" inputmode="url" autocomplete="url" maxlength="200" placeholder="yourbusiness.co.uk"></label>
   </div>
   <label>Plan you’re interested in<select name="plan"><option value="">Not sure yet</option>{opts}</select></label>
   <label><span>Anything we should know? <small>(optional)</small></span><textarea name="message" maxlength="2000" placeholder="For example, how many locations you have, or the searches you want to show up for."></textarea></label>
   <label class="hp" aria-hidden="true">Company<input name="company" tabindex="-1" autocomplete="off"></label>
   <p class="msg" hidden tabindex="-1" role="status"></p>
   <div><button class="btn" type="submit">Request my demo</button></div>
   <p class="fine">We only use these details to reply to you about Sheepdog SEO. We don’t add you to a mailing list. See our <a href="/privacy">Privacy Policy</a>.</p>
  </form>
  <div class="side">
   <div class="card"><div class="icon">{I['phone']}</div><h3>What happens next</h3><p>Someone from Sheepdog Marketing will reply within one working day to find a time that suits you.</p></div>
   <div class="card"><div class="icon">{I['chart']}</div><h3>In your demo</h3><ul class="ticks" style="margin-top:12px"><li>A walk through every screen</li><li>A look at how your website shows up on Google today</li><li>A recommended plan, with no obligation</li></ul></div>
   <div class="card"><div class="icon">{I['users']}</div><h3>Already a customer?</h3><p><a href="/app">Sign in to Sheepdog SEO</a>, or ask your account admin to add you.</p></div>
  </div>
 </div>
</section>
'''
    return page('contact', 'Book a demo · Sheepdog SEO', 'Book a free 30-minute demo of Sheepdog SEO with the Sheepdog Marketing team.', body,
                '<script src="/config.js" defer></script>\n')

if __name__ == '__main__':
    build()
