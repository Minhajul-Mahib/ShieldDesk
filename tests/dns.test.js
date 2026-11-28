const assert = require('assert');
const N = require('../src/assets/dns-engine.js');
const S = require('../src/assets/dns-sample.js');
let n = 0;
const pending = [];
function t(name, fn) {
  pending.push(Promise.resolve().then(fn).then(() => { n++; }, e => { console.error('FAIL ' + name + '\n  ' + (e && e.message)); process.exitCode = 1; }));
}
const scan = (domain, zone, opts) => N.scan(domain, Object.assign({ resolver: N.canned(zone), random: 'fixed', now: new Date('2026-11-13T12:00:00Z') }, opts || {}));
const KEY2048 = '"v=DKIM1; k=rsa; p=' + 'A'.repeat(392) + '"';
const base = extra => Object.assign({ 'acme.test NS': ['ns1.host.test.', 'ns2.host.test.'], 'acme.test MX': ['10 mx.acme.test.'], 'acme.test A': ['192.0.2.1'] }, extra || {});

/* input */
t('normalize strips scheme, path, www and case', () => {
  assert.equal(N.normalize(' HTTPS://www.Example.com/contact?x=1 ').domain, 'example.com');
  assert.equal(N.normalize('www.example.com').trimmed, true);
  assert.equal(N.normalize('example.com.').domain, 'example.com');
});
t('normalize takes the domain out of an email address', () => { const r = N.normalize('jo@firm.co.uk'); assert.equal(r.domain, 'firm.co.uk'); assert.equal(r.fromEmail, true); });
t('normalize keeps three labels for two-part endings', () => { assert.equal(N.normalize('mail.firm.co.uk').domain, 'firm.co.uk'); assert.ok(N.normalize('co.uk').error); });
t('normalize rejects junk, IPs and single words', () => { ['', 'hello', '10.0.0.1', 'my firm.com', 'a..b.com', '-x.com'].forEach(s => assert.ok(N.normalize(s).error, s)); });
t('normalize explains free mailboxes and shared hosts', () => {
  assert.equal(N.normalize('someone@gmail.com').kind, 'freemail');
  assert.equal(N.normalize('myshop.netlify.app').kind, 'shared');
});

/* reading */
t('unquote joins split TXT strings', () => {
  assert.equal(N.unquote('"v=spf1 include:a.test" " ~all"'), 'v=spf1 include:a.test ~all');
  assert.equal(N.unquote('v=spf1 -all'), 'v=spf1 -all');
  assert.equal(N.unquote('"a\\"b"'), 'a"b');
});
t('CAA parses both the text and the hex form', () => {
  assert.deepEqual(N.parseCaa('0 issue "letsencrypt.org"'), { flags: 0, tag: 'issue', value: 'letsencrypt.org' });
  const hex = '\\# 22 00 05 69 73 73 75 65 6c 65 74 73 65 6e 63 72 79 70 74 2e 6f 72 67';
  assert.deepEqual(N.parseCaa(hex), { flags: 0, tag: 'issue', value: 'letsencrypt.org' });
});
t('SPF parser counts lookups and finds the ending', () => {
  const p = N.parseSpf('v=spf1 include:a.test include:b.test a mx ip4:192.0.2.0/24 ptr ~all');
  assert.equal(p.own, 5); assert.equal(p.all, '~'); assert.equal(p.ptr, true); assert.equal(p.ips, 1);
});

/* whole scans */
t('unregistered domain', async () => { const r = await scan('nothing.test', {}); assert.equal(r.exists, false); assert.ok(/not registered/.test(r.message)); });
t('bare domain: everything missing, spoofable, capped grade', async () => {
  const r = await scan('acme.test', base(), { lookalikes: false });
  assert.equal(r.lamps.spoof.state, 'on'); assert.equal(r.level, 'alarm'); assert.equal(r.grade, 'F');
  assert.ok(r.score <= 54);
  assert.equal(r.findings[0].status, 'bad');
  assert.deepEqual(r.fixes.slice(0, 3).map(f => f.id), ['dmarc', 'spf', 'dkim']);
  assert.equal(r.fixes[0].record.value, 'v=DMARC1; p=none; rua=mailto:dmarc@acme.test');
  assert.equal(r.mail.dkim.tree, 'none');
});
t('p=none is still spoofable and suggests quarantine keeping rua', async () => {
  const r = await scan('acme.test', base({ '_dmarc.acme.test TXT': ['"v=DMARC1; p=none; rua=mailto:r@acme.test; pct=100; ri=86400"'], 'acme.test TXT': ['"v=spf1 ip4:192.0.2.0/24 ~all"'] }), { lookalikes: false });
  assert.equal(r.lamps.spoof.state, 'on');
  assert.ok(r.score <= 62);
  const fx = r.fixes.find(f => f.id === 'dmarc');
  assert.equal(fx.record.value, 'v=DMARC1; p=quarantine; rua=mailto:r@acme.test');
  assert.ok(r.findings.some(f => f.id === 'dmarc-old' && /pct, ri/.test(f.title)));
});
t('full protection reads as guarded with a top grade', async () => {
  const z = base({
    'acme.test TXT': ['"v=spf1 include:_spf.google.com -all"'], '_spf.google.com TXT': ['"v=spf1 ip4:192.0.2.0/24 ~all"'],
    'acme.test MX': ['1 aspmx.l.google.com.'], '_dmarc.acme.test TXT': ['"v=DMARC1; p=reject; rua=mailto:r@acme.test; np=reject"'],
    'google._domainkey.acme.test TXT': [KEY2048], '_mta-sts.acme.test TXT': ['"v=STSv1; id=1"'], '_smtp._tls.acme.test TXT': ['"v=TLSRPTv1; rua=mailto:t@acme.test"'],
    'acme.test DS': ['1 13 2 00'], 'acme.test CAA': ['\\# 22 00 05 69 73 73 75 65 6c 65 74 73 65 6e 63 72 79 70 74 2e 6f 72 67']
  });
  const r = await scan('acme.test', z, { lookalikes: false });
  assert.equal(r.lamps.spoof.state, 'off'); assert.equal(r.level, 'clear'); assert.equal(r.score, 100); assert.equal(r.grade, 'A+');
  assert.equal(r.mail.provider, 'Google Workspace'); assert.deepEqual(r.dns.caa, ['letsencrypt.org']);
  assert.equal(r.mail.spf.lookups, 1);
  assert.ok(!r.findings.some(f => f.status === 'bad'));
});
t('quarantine with pct is partial', async () => {
  const r = await scan('acme.test', base({ '_dmarc.acme.test TXT': ['"v=DMARC1; p=quarantine; pct=25; rua=mailto:r@acme.test"'] }), { lookalikes: false });
  assert.equal(r.lamps.spoof.state, 'maybe'); assert.equal(r.level, 'warn');
  assert.equal(r.fixes.find(f => f.id === 'dmarc').record.value, 'v=DMARC1; p=quarantine; rua=mailto:r@acme.test');
});
t('t=y marks a test under the 2026 rules', async () => {
  const r = await scan('acme.test', base({ '_dmarc.acme.test TXT': ['"v=DMARC1; p=reject; t=y; rua=mailto:r@acme.test"'] }), { lookalikes: false });
  assert.equal(r.mail.dmarc.testing, true); assert.equal(r.lamps.spoof.state, 'maybe');
});
t('two SPF records and two DMARC records are errors', async () => {
  const r = await scan('acme.test', base({ 'acme.test TXT': ['"v=spf1 -all"', '"v=spf1 include:x.test ~all"'], '_dmarc.acme.test TXT': ['"v=DMARC1; p=reject"', '"v=DMARC1; p=none"'] }), { lookalikes: false });
  assert.ok(r.findings.some(f => f.id === 'spf' && /More than one/.test(f.title)));
  assert.ok(r.findings.some(f => f.id === 'dmarc' && /More than one/.test(f.title)));
  assert.equal(r.lamps.spoof.state, 'on');
});
t('+all beats a reject policy', async () => {
  const r = await scan('acme.test', base({ 'acme.test TXT': ['"v=spf1 +all"'], '_dmarc.acme.test TXT': ['"v=DMARC1; p=reject; rua=mailto:r@acme.test"'] }), { lookalikes: false });
  assert.equal(r.lamps.spoof.state, 'on');
});
t('SPF lookups are counted through includes', async () => {
  const z = base({ 'acme.test TXT': ['"v=spf1 include:a.test include:b.test ~all"'] });
  z['a.test TXT'] = ['"v=spf1 include:a1.test include:a2.test include:a3.test include:a4.test ~all"'];
  z['b.test TXT'] = ['"v=spf1 include:b1.test include:b2.test include:b3.test include:b4.test mx ~all"'];
  ['a1', 'a2', 'a3', 'a4', 'b1', 'b2', 'b3', 'b4'].forEach(k => { z[k + '.test TXT'] = ['"v=spf1 ip4:192.0.2.0/24 ~all"']; });
  const r = await scan('acme.test', z, { lookalikes: false });
  assert.equal(r.mail.spf.lookups, 11);
  assert.ok(r.findings.some(f => f.id === 'spf-lookups' && f.status === 'bad'));
});
t('a missing include is reported', async () => {
  const r = await scan('acme.test', base({ 'acme.test TXT': ['"v=spf1 include:gone.test ~all"'] }), { lookalikes: false });
  assert.ok(r.findings.some(f => f.id === 'spf-broken' && /gone\.test/.test(f.detail)));
});
t('a domain with no mail gets the lock-down advice', async () => {
  const r = await scan('acme.test', { 'acme.test NS': ['ns1.host.test.'], 'acme.test A': ['192.0.2.1'] }, { lookalikes: false });
  assert.equal(r.mail.usesMail, false);
  assert.equal(r.fixes.find(f => f.id === 'dmarc').record.value, 'v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s');
  assert.equal(r.fixes.find(f => f.id === 'spf').record.value, 'v=spf1 -all');
  assert.ok(r.fixes.some(f => f.id === 'nullmx'));
});
t('short DKIM keys and Microsoft selectors are recognised', async () => {
  const z = base({ 'selector1._domainkey.acme.test TXT': [['CNAME', 'selector1-acme-test._domainkey.acme.onmicrosoft.com.'], ['TXT', '"v=DKIM1; k=rsa; p=' + 'A'.repeat(216) + '"']] });
  const r = await scan('acme.test', z, { lookalikes: false });
  assert.equal(r.mail.dkim.ok, true); assert.deepEqual(r.mail.dkim.weak, ['selector1']);
  assert.ok(r.stack.some(s => s.name === 'Microsoft 365'));
});
t('wildcard answers are not counted as subdomains', async () => {
  const z = base({ 'sd-check-fixed.acme.test A': ['192.0.2.9'] });
  ['www', 'blog', 'shop'].forEach(s => { z[s + '.acme.test A'] = ['192.0.2.9']; });
  z['status.acme.test A'] = [['CNAME', 'acme.statuspage.io.'], ['A', '192.0.2.77']];
  const r = await scan('acme.test', z, { lookalikes: false });
  assert.equal(r.dns.wildcard, true); assert.deepEqual(r.subs.map(s => s.name), ['status']);
});
t('lookalike candidates are valid, unique and capped', () => {
  const c = N.lookalikeCandidates('harborlight.com');
  assert.ok(c.length > 30 && c.length <= 48);
  assert.equal(new Set(c.map(x => x.domain)).size, c.length);
  assert.ok(c.every(x => /^[a-z0-9-]+\.[a-z.]+$/.test(x.domain) && x.domain !== 'harborlight.com'));
  assert.ok(c.some(x => x.domain === 'harborlight.co') && c.some(x => x.domain === 'harboriight.com'));
  assert.ok(N.lookalikeCandidates('firm.co.uk').some(x => x.domain === 'flrm.co.uk'));
});

/* the sample report that ships with the site */
t('sample report tells the intended story', async () => {
  const r = await scan(S.domain, S.zone, { lookTlds: [] });
  assert.equal(r.title, 'Anyone can send email as you'); assert.equal(r.grade, 'D'); assert.equal(r.score, 44);
  assert.equal(r.mail.provider, 'Google Workspace'); assert.equal(r.dns.host, 'Cloudflare');
  assert.deepEqual(r.ai.map(s => s.name), ['OpenAI']);
  ['Mailchimp', 'Twilio SendGrid', 'Docusign', 'Zoom', 'Stripe', 'Atlassian', 'Microsoft 365', 'Zendesk', 'Ghost', 'Microsoft Azure'].forEach(v => assert.ok(r.stack.some(s => s.name === v), v));
  assert.equal(r.subs.filter(s => s.dangling).length, 1);
  assert.deepEqual(r.lookalikes.map(l => l.domain), ['harboriight.example', 'harborlight-login.example', 'harborligt.example']);
  assert.equal(r.lamps.look.state, 'on'); assert.equal(r.lamps.tools.state, 'on');
  assert.equal(r.mail.spf.lookups, 3); assert.equal(r.mail.spf.broken.length, 0);
  assert.ok(r.lookalikes.every(l => /\.example$/.test(l.domain)));
  assert.ok(r.brief.lures.length >= 4);
  const text = N.summaryText(r);
  assert.ok(!/undefined|null|NaN/.test(text), text);
  assert.ok(!/undefined|NaN/.test(JSON.stringify(r)));
});
t('every lab sample scans and exports to CSV', async () => {
  const rows = [];
  for (const d of S.lab) { const r = await scan(d, S.zone, { lookalikes: false, subs: false }); rows.push(N.csvRow(r)); }
  const grades = rows.map(r => r[1]);
  assert.deepEqual(grades, ['D', 'A+', 'D', 'F', 'C']);
  assert.equal(rows[4][9], 'Anthropic (Claude)'); assert.equal(rows[4][3], 'partly'); assert.equal(rows[3][7], 'GoDaddy email');
  const out = N.csv(rows);
  assert.equal(out.split('\n').length, 6); assert.ok(out.startsWith('domain,grade,score'));
});
t('the resolver falls back to the second endpoint and reports failure', async () => {
  const calls = [];
  const good = N.makeResolver({ fetch: (url) => { calls.push(url); return url.indexOf('cloudflare') >= 0 ? Promise.reject(new Error('down')) : Promise.resolve({ ok: true, json: () => Promise.resolve({ Status: 0, Answer: [{ name: 'A.test.', type: 16, data: '"x"' }] }) }); } });
  const r = await good('a.test', 16);
  assert.equal(r.answers[0].name, 'a.test'); assert.equal(calls.length, 2);
  await good('a.test', 16); assert.equal(calls.length, 2, 'cached');
  const bad = N.makeResolver({ fetch: () => Promise.reject(new Error('offline')) });
  assert.equal((await bad('a.test', 16)).failed, true);
  const rep = await N.scan('a.test', { resolver: bad });
  assert.equal(rep.error, 'network');
});

Promise.all(pending).then(() => console.log(process.exitCode ? 'dns: FAILED' : 'dns: ' + n + ' tests passed'));
