# The privacy policy, terms of service and cookie notice. Used by build.py.
# Business details come from business.json. If you change the terms, change "updated" there and
# TERMS_VERSION in supabase/functions/_shared/billing.ts, and email customers 30 days before a significant change.
import html, json, os
HERE = os.path.dirname(os.path.abspath(__file__))
B = json.load(open(os.path.join(HERE, 'business.json')))
e = html.escape
NAME = e(B['trading_name'])
WHO = NAME
if B['legal_name'] and B['legal_name'] != B['trading_name']:
    WHO = f'{e(B["legal_name"])}, trading as {NAME}'
if B['address']: WHO += f', {e(B["address"])}'
REG = ''
if B['company_number']: REG += f' We’re registered in England and Wales, company number {e(B["company_number"])}.'
if B['ico_number']: REG += f' Our registration number with the Information Commissioner’s Office is {e(B["ico_number"])}.'
CONTACT = f'<a href="mailto:{e(B["email"])}">{e(B["email"])}</a>' if B['email'] else 'our <a href="/contact">contact form</a>'
REACH = f'email {CONTACT}' if B['email'] else f'use {CONTACT}'
MISSING = [k for k in ('legal_name', 'address', 'email') if not B[k]]

def table(head, rows):
    return ('<div class="tbl"><table><thead><tr>' + ''.join(f'<th>{h}</th>' for h in head) + '</tr></thead><tbody>'
            + ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in rows) + '</tbody></table></div>')
ul = lambda *x: '<ul>' + ''.join(f'<li>{i}</li>' for i in x) + '</ul>'
p = lambda *x: ''.join(f'<p>{i}</p>' for i in x)

def doc(slug, title, lead, short, sections):
    links = ''.join(f'<a href="/{s}"{" aria-current=page" if s == slug else ""}>{n}</a>' for s, n in LINKS)
    toc = ''.join(f'<li><a href="#s{i}">{h}</a></li>' for i, (h, _) in enumerate(sections, 1))
    body = ''.join(f'<h2 id="s{i}">{i}. {h}</h2>{b}' for i, (h, b) in enumerate(sections, 1))
    return f'''
<div class="phero"><div class="wrap"><span class="eyebrow">Legal</span><h1>{title}</h1><p class="lead">{lead} Last updated {e(B["updated"])}.</p></div></div>
<section><div class="wrap doc">
 <nav class="docnav" aria-label="Legal pages">{links}</nav>
 <div class="short"><b>The short version.</b> {short}</div>
 <details class="toc" open><summary>On this page</summary><ol>{toc}</ol></details>
 {body}
</div></section>
'''
LINKS = [('privacy', 'Privacy Policy'), ('terms', 'Terms of Service'), ('cookies', 'Cookie Notice')]

def privacy():
    return doc('privacy', 'Privacy Policy', 'How we look after the information you trust us with.',
      'We collect what we need to answer you, run your account and show your search data. We read your Google data; we never change it, sell it or use it for advertising. Stripe handles your card, so we never see the full number. There are no advertising or tracking cookies.', [
      ('Who we are', p(
        f'Sheepdog SEO is run by {WHO} (“we”, “us”).{REG}',
        'For your account details, demo requests and payments, we decide how the information is used, which makes us the “controller” under UK data protection law (the UK GDPR and the Data Protection Act 2018).',
        'For the website and search data in a customer’s account, the customer is usually the controller and we handle it on their instructions, as their “processor”. Section 5 covers that.',
        f'For anything about this policy, {REACH}.')),
      ('What we collect', '<h3>Information you give us</h3>' + ul(
        '<b>Demo requests:</b> your name, email, business name, website, the plan you’re interested in and your message.',
        '<b>Account details:</b> your name, email address and password. Your password is stored only as a secure one-way hash; nobody here can read it.',
        '<b>Business details:</b> your websites, services, locations, logo, keywords, notes and settings.')
        + '<h3>Information created as you use Sheepdog SEO</h3>' + ul(
        '<b>Your plan:</b> which plan you’re on, how you pay, renewal dates and how much of your monthly usage you’ve used.',
        '<b>Your role:</b> which websites you can open and what you’re allowed to do.',
        '<b>Technical information:</b> when you visit or sign in, our hosting and database providers record your IP address, browser type and the time in server logs.')
        + '<h3>Information from other services</h3>' + ul(
        '<b>Google Search Console and Google Analytics:</b> if you give us access, figures about your website, such as searches, clicks, positions, visitor numbers, countries and devices. These are totals. We don’t receive the names or contact details of the people who visit your website.',
        '<b>Public search data:</b> Google rankings, backlinks, keyword data and the public content of web pages, including competitors’ pages.',
        '<b>Stripe:</b> if you pay by card, whether payments succeeded, your plan and your renewal date. We never receive your full card number or security code.')),
      ('How we use it, and why we’re allowed to', p('The law says we need a “lawful basis” for each use. Here are ours.') + table(
        ['What we do', 'Information used', 'Lawful basis'], [
        ['Reply to your demo request', 'Demo request', 'Legitimate interests: answering people who contact us'],
        ['Create and run your account', 'Account, business and plan details', 'Contract, or legitimate interests if your employer or client is our customer'],
        ['Show your rankings, search data, suggestions and reports', 'Business details, Google data, public search data', 'Contract, or our customer’s instructions'],
        ['Take payments and manage your subscription', 'Account and plan details, Stripe information', 'Contract'],
        ['Send service emails, such as invites and password resets', 'Name and email', 'Contract, or legitimate interests'],
        ['Keep accounting and tax records', 'Payment records', 'Legal obligation'],
        ['Keep the service secure and prevent misuse', 'Technical information, account details', 'Legitimate interests: protecting our customers and our service'],
        ]) + p('We don’t make decisions about you by automated means that have legal or similarly significant effects. We don’t add you to a marketing list unless you ask us to.')),
      ('Your Google data', p('When you connect Google Search Console or Google Analytics, we use the data only to show it to you, build your reports and suggest improvements to your website.') + ul(
        'We only read it. We never change anything in your Google accounts.',
        'We don’t sell it, use it for advertising or use it to train AI models.',
        'Only people with access to your website in Sheepdog SEO, and those on our team who look after your account, can see it.',
        'You can stop access at any time by removing us in your Google account’s settings, or by asking us.')),
      ('Data we handle for our customers', p(
        'If you’re a customer, you stay in charge of the data in your account. We’ll only use it to provide Sheepdog SEO to you, keep it confidential and secure, help you answer requests from individuals, tell you without undue delay if there’s a data breach that affects it, and delete or return it when you leave.',
        'The terms that cover this are in section 9 of our <a href="/terms">Terms of Service</a>.',
        'If you’ve been given a login by a business that uses Sheepdog SEO, please ask them first about how they use your information.')),
      ('Who we share it with', p('We don’t sell personal data. We use a small number of providers who handle it for us:') + ul(
        '<b>Supabase</b> stores our database, runs sign-in and sends sign-in emails.',
        '<b>Vercel</b> hosts this website and the app.',
        '<b>OpenSEO</b> connects us to Google Search Console and Google Analytics, and supplies rankings, backlinks and keyword data.',
        '<b>Stripe</b> takes card payments. It’s also a controller in its own right for some uses, such as preventing fraud; see <a href="https://stripe.com/gb/privacy">Stripe’s privacy policy</a>.',
        '<b>Google Fonts</b> supplies our typefaces. Your browser fetches them from Google, which receives your IP address to deliver them.')
        + p('We may also share information with professional advisers such as our accountant, with a buyer if the business is ever sold, or where the law requires it.')),
      ('Where your data is kept', p(
        'Our database is in Ireland, in the European Union, which the UK recognises as protecting personal data properly.',
        'Some of our providers also work from the United States and other countries. When personal data leaves the UK, it’s protected by UK adequacy regulations or by contract terms approved for the purpose. Ask us if you’d like details.')),
      ('How long we keep it', table(['Information', 'How long'], [
        ['Demo requests that don’t lead to an account', 'Up to 12 months after we last spoke'],
        ['Account, business and search data', 'While your account is open, then deleted within 30 days of you asking us to close it'],
        ['Payment and invoice records', '6 years after the end of the tax year they relate to, as UK tax law requires'],
        ['Server and security logs, and backups', 'For the short period set by our hosting providers, then overwritten'],
        ])),
      ('Your rights', p('You have the right to:') + ul(
        '<b>see</b> the personal data we hold about you and get a copy;', '<b>correct</b> anything that’s wrong;', '<b>delete</b> it, where we no longer have a reason to keep it;',
        '<b>limit</b> how we use it, for example while we look into a complaint;', '<b>object</b> to uses based on legitimate interests, and to any direct marketing;',
        '<b>move</b> it: get the data you gave us in a common format;', '<b>withdraw consent</b>, where we rely on it.')
        + p(f'To use any of these, {REACH}. It’s free, and we’ll reply within one month. We may need to check who you are first.')),
      ('Keeping it safe', p(
        'All connections are encrypted. Passwords are hashed. Rules in the database itself decide who can open each website, and the keys to our data providers never reach your browser. Stripe, which is certified to the highest card payment standard (PCI DSS Level 1), handles card details.',
        'No system is perfectly secure. If a breach puts your rights at risk, we’ll tell you and the Information Commissioner’s Office (ICO) as the law requires.')),
      ('Children', p('Sheepdog SEO is for businesses. It isn’t meant for anyone under 18, and we don’t knowingly collect their data.')),
      ('Changes to this policy', p('If the way we use your data changes, we’ll update this page and the date at the top. If a change is significant, we’ll email customers before it takes effect.')),
      ('Questions and complaints', p(
        f'If you’re unhappy with how we’ve handled your data, please tell us first: {REACH}. We’ll confirm we’ve received your complaint within 30 days and let you know the outcome without undue delay.',
        'You can also complain to the ICO at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk/make-a-complaint</a> or on 0303 123 1113.')),
    ])

def terms(plans, extra):
    vat = f'Our VAT number is {e(B["vat_number"])}. VAT is added to these prices.' if B['vat_number'] else 'We’re not registered for VAT, so no VAT is added. If that changes, we’ll tell you at least 30 days before it affects what you pay.'
    return doc('terms', 'Terms of Service', 'What you get, what you pay and how to leave.',
      'Sheepdog SEO is for businesses. Subscriptions renew each month or year until you cancel, which you can do at any time; you keep access until the end of the period you’ve paid for. Each plan has monthly limits. Nobody can guarantee a position on Google, and we don’t.', [
      ('About us and these terms', p(
        f'Sheepdog SEO is run by {WHO} (“we”, “us”).{REG} To get in touch, {REACH}.',
        'These terms, with our <a href="/privacy">Privacy Policy</a> and <a href="/cookies">Cookie Notice</a>, are the agreement between us and the business that uses Sheepdog SEO (“you”). By starting a subscription or using your account, you agree to them. If you do that for a business, you confirm you’re allowed to.',
        'Sheepdog SEO is meant for people acting for a business, including sole traders. If you’re legally a consumer, nothing in these terms takes away your consumer rights.')),
      ('Your account', ul(
        'You must be 18 or over and give us accurate details.', 'Each login is for one person. Ask us to add a login for anyone else who needs one.',
        'Keep your password safe. You’re responsible for what people do with the logins on your account, unless it’s our fault.',
        'Tell us straight away if you think someone else has got in.')),
      ('Plans and prices', table(['Plan', 'Monthly', 'Yearly (2 months free)', 'Websites included'],
        [[t['n'], f'£{t["p"]}', f'£{t["p"]*10:,}', t['sites']] for t in plans] + [['Extra website, on any plan', f'£{extra}', f'£{extra*10}', '1 more each']])
        + p(f'Prices are in pounds sterling. {vat}',
        'What each plan includes is on our <a href="/pricing">pricing page</a>. If we agreed a different price or set-up with you in writing, that applies instead.',
        'We may change our prices. We’ll email you at least 30 days before a new price applies to your next renewal, so you can cancel first if you’d rather not continue.')),
      ('Monthly limits', p(
        'Each plan includes a monthly allowance for rank tracking and data, and for things like keyword research, content briefs, SERP checks and competitor checks. The Plans page in the app shows your limits and what you’ve used.',
        'Allowances reset on the 1st of each month (UTC) and don’t carry over. When one runs out, those checks pause until it resets or you move to a bigger plan. We never charge you extra for going over.')),
      ('Paying and renewing', ul(
        'Card payments are taken by Stripe at the start of each month or year. By subscribing, you authorise us to charge your card through Stripe.',
        '<b>Your subscription renews automatically</b> at the price then in force until you cancel.',
        'If a card payment fails, Stripe tries again over the following days and you keep access meanwhile. If it still can’t be taken, paid checks and scheduled rank tracking stop until it is.',
        'If we invoice you instead, please pay by the date on the invoice. We may pause checks if an invoice is overdue and we’ve reminded you.')),
      ('Changing your plan', p(
        'You can change plan, or the number of extra websites, on the Plans page. Changes start straight away. If you move up, you pay the difference for the rest of the period you’ve paid for. If you move down, what you haven’t used is credited towards your next bills.',
        'If you have more websites than your new plan includes, the extra ones become view only. If your scheduled rank tracking no longer fits your allowance, the largest schedules are switched to “Only when I ask”.')),
      ('Cancelling', p(
        'You can cancel at any time under “Manage billing” on the Plans page, or by contacting us. You keep access until the end of the period you’ve paid for. We don’t refund the unused part of a month or year, unless section 11 or 14 applies or the law says we must.',
        'You can download your reports and keyword lists before you leave. Ask us to close your account and we’ll delete your data as our <a href="/privacy">Privacy Policy</a> describes.')),
      ('Your websites and Google data', ul(
        'Only add websites you own or have permission to manage, and only connect Google accounts you’re allowed to share.',
        'Your data stays yours. You give us permission to use it to provide Sheepdog SEO to you.',
        'We only read your Google data. We don’t change your website or your Google accounts.')),
      ('Personal data we handle for you', p('Where the data in your account includes personal data, such as your team’s names and emails, you’re the controller and we’re your processor. We will:') + ul(
        'use it only to provide Sheepdog SEO and on your documented instructions, which include these terms and your settings;',
        'make sure everyone with access keeps it confidential, and protect it with suitable security;',
        'use the providers listed in our <a href="/privacy">Privacy Policy</a>, under contracts that protect it to the same standard. We’ll tell you before we add or replace one, so you can object, and we’re responsible for what they do;',
        'only send it outside the UK with the safeguards the law requires;',
        'help you answer requests from individuals, and with security, breach reports and impact assessments;',
        'tell you without undue delay if we find out about a breach that affects it;',
        'delete or return it when you leave, unless the law says we must keep it;',
        'give you the information you reasonably need to check we’re doing this, and allow audits by arrangement.')
        + p('This covers account details, contact details and usage of your team, for as long as you have an account.')),
      ('Fair use', p('Please don’t:') + ul(
        'break the law or anyone else’s rights through Sheepdog SEO;', 'try to get around your plan’s limits, or into data you’re not allowed to see;',
        'test our security without our permission, or copy the service or its data in bulk by automated means;', 'resell Sheepdog SEO or share logins outside your business, unless we’ve agreed to it.')),
      ('Keeping it running, and changes', p(
        'We’ll provide Sheepdog SEO with reasonable care and skill, and aim to keep it available at all times. It may sometimes be unavailable for maintenance or for reasons we don’t control, including problems at Google or our data providers.',
        'We keep improving it, so features may change. If we remove something important from your plan, we’ll tell you at least 30 days before, and you can cancel and get a refund for any paid time you haven’t used.')),
      ('No guaranteed results', p(
        'Rankings, search volumes, difficulty scores, traffic estimates and suggestions are there to guide you. They come from Google and other providers, and can be estimates, delayed or different from what you see yourself.',
        'Google decides where websites appear. We don’t promise any position, amount of traffic, enquiries or sales. Please check that a change suits your business before you make it.')),
      ('Our liability', p(
        'Nothing in these terms limits our liability for death or injury caused by our negligence, for fraud, or for anything else that can’t be limited by law.',
        'Otherwise, we’re not liable for lost profit, revenue, business, goodwill or data, or for indirect or consequential loss. Our total liability to you in any 12 months is limited to what you paid us for Sheepdog SEO in those 12 months.')),
      ('Pausing or closing accounts', p(
        'We may pause or close your account if you seriously or repeatedly break these terms. Where it’s reasonable, we’ll warn you first and give you a chance to put it right. If we close it because you broke these terms, we don’t refund the current period. If we close it for any other reason, we’ll refund paid time you haven’t used.')),
      ('Our content and brand', p(
        'The software, design, text and the Sheepdog name and logo belong to us or our licensors. You can use the reports you create in any way you like for your business.',
        'Google, Search Console and Google Analytics are trademarks of Google LLC. Sheepdog SEO isn’t endorsed by or connected with Google.')),
      ('Changes to these terms', p('We may update these terms, for example when the law or the service changes. We’ll email you at least 30 days before a significant change. If you don’t accept it, you can cancel before it applies.')),
      ('Complaints and the law', p(
        f'If something’s gone wrong, please {REACH} and we’ll do our best to fix it quickly.',
        'The law of England and Wales applies to these terms, and its courts deal with any dispute. If part of these terms can’t be enforced, the rest still applies.')),
    ])

def cookies():
    return doc('cookies', 'Cookie Notice', 'What we store in your browser, and why.',
      'We only store what’s needed to keep you signed in, remember your display choices and take payments safely. There are no advertising, analytics or tracking cookies, so there’s no cookie banner.', [
      ('What cookies are', p(
        'Cookies are small files a website saves in your browser. Websites can also save information in similar ways, called local and session storage. This notice covers all of them, and calls them “cookies” for short.',
        'UK rules say a website must ask before using cookies, unless they’re needed for something you’ve asked for or simply remember how you like things to look. Everything below falls into those groups, which is why we don’t ask.')),
      ('This website', p('The public pages, such as our home and pricing pages, don’t save anything in your browser. If you’re already signed in to the app on the same device, they notice that so the menu can say “Open Sheepdog SEO”.')),
      ('The Sheepdog SEO app', table(['Name', 'Type', 'What it does', 'How long it lasts'], [
        ['<code>sb-…-auth-token</code>', 'Local storage, from our sign-in provider, Supabase', 'Keeps you signed in', 'Until you sign out'],
        ['<code>sheepdog-seo-v1-ui</code>', 'Local storage', 'Remembers which website you had open and how you like tables and charts shown', 'Until you clear your browser’s storage'],
        ['<code>sheepdog-seo-v1-rp</code>', 'Local storage', 'Remembers who your reports are prepared for and by, if you fill that in', 'Until you clear your browser’s storage'],
        ])),
      ('Payment pages', p('When you subscribe or open your billing page, you go to secure pages run by Stripe. Stripe sets its own cookies there, for example <code>__stripe_mid</code> and <code>__stripe_sid</code>, to process payments and prevent fraud. See <a href="https://stripe.com/gb/legal/cookies-policy">Stripe’s cookie policy</a>.')),
      ('Fonts', p('Our typefaces come from Google Fonts. It doesn’t set cookies, but your browser sends Google your IP address to fetch them. See our <a href="/privacy">Privacy Policy</a>.')),
      ('Your choices', p('You can see and delete cookies in your browser’s settings. If you block the sign-in one, you won’t be able to stay signed in. The ICO has a <a href="https://ico.org.uk/for-the-public/online/cookies/">guide to cookies</a>.')),
      ('Changes', p(f'If we ever want to use cookies that need your permission, such as analytics, we’ll ask first and update this page. Questions? Please {REACH}.')),
    ])
