// End-to-end checks of the live build, with DNS answers served from the sample zone.
const { chromium } = require('playwright');
const N = require('../src/assets/dns-engine.js'), S = require('../src/assets/dns-sample.js');
const BASE = 'http://127.0.0.1:8770';
(async () => {
  const b = await chromium.launch(), issues = [], canned = N.canned(S.zone);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/cloudflare-dns\.com|dns\.google/, async route => {
    const u = new URL(route.request().url());
    const r = await canned(u.searchParams.get('name'), +u.searchParams.get('type'));
    route.fulfill({ status: 200, contentType: 'application/dns-json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ Status: r.status, Answer: r.answers.map(a => ({ name: a.name + '.', type: a.type, TTL: 300, data: a.data })) }) });
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => issues.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') issues.push('console: ' + m.text().slice(0, 240)); });
  const ok = (cond, msg) => { if (!cond) issues.push('FAILED: ' + msg); };
  const text = sel => p.locator(sel).first().innerText();

  try {
  // home: quick form hands over to the report, which runs by itself
  await p.goto(BASE + '/');
  await p.fill('#dom-quick-input', 'https://www.Harborlight.example/contact');
  await p.click('#dom-quick button');
  await p.waitForURL(/\/domain\/\?d=harborlight\.example/);
  await p.waitForSelector('.fixes');
  ok((await text('.ticket-title')) === 'Anyone can send email as you', 'domain verdict title: ' + await text('.ticket-title'));
  ok((await text('.stamp')).startsWith('D'), 'grade stamp');
  ok((await p.locator('.fixes > li').count()) === 5, 'five fixes');
  ok((await p.locator('#dom-report .tbl tbody tr').count()) === 3, 'lookalike rows: ' + await p.locator('#dom-report .tbl tbody tr').count());
  await p.click('.record [data-copy]');
  await p.waitForSelector('.toast[data-show="1"]');
  // a bad entry explains itself
  await p.fill('#dom-input', 'someone@gmail.com'); await p.click('#dom-form button');
  ok((await text('.ticket-title')) === 'That is not your domain', 'freemail message');
  // sample button
  await p.click('#dom-sample'); await p.waitForSelector('.note-bar');
  ok(/Sample report/.test(await text('#dom-report')), 'sample banner');

  // tax page picks up the domain result
  await p.goto(BASE + '/tax/');
  ok(/harborlight\.example, grade D, open to spoofing/.test(await text('#w-checks')), 'tax page reads the domain result: ' + await text('#w-checks'));
  await p.click('[data-q="mfa"] [data-v="y"]');
  await p.click('[data-ev="mfa"]');
  ok((await text('#r-score')) === '15', 'checklist score after one proven yes: ' + await text('#r-score'));
  await p.fill('#w-firm', 'Harborlight Tax & Books');
  ok(/Harborlight Tax & Books Written Information Security Plan/.test(await text('#policy h3')), 'plan title follows the form');
  await p.click('#w-vendors-fill', { timeout: 3000 });
  ok(/OpenAI/.test(await p.inputValue('#w-vendors')), 'vendors filled from the report');

  // lamps: presets, a cut, a pasted config, then the plan mentions it
  await p.goto(BASE + '/lamps/');
  await p.click('.preset[data-preset="inbox"]');
  ok((await text('#lamps-console .ticket-title')) === 'All three are lit.', 'inbox preset is alarm');
  await p.click('#lamps-report [data-cut="0"]');
  ok((await text('#lamps-console .ticket-title')) !== 'All three are lit.', 'a cut changes the verdict');
  await p.click('#paste-box summary');
  await p.fill('#paste-text', JSON.stringify({ mcpServers: { gmail: { command: 'npx', args: ['-y', '@acme/gmail-mcp'] }, fetch: { command: 'uvx', args: ['mcp-server-fetch'] } } }));
  await p.click('#paste-go');
  ok(/2 servers read/.test(await text('#paste-out')), 'config parsed: ' + await text('#paste-out'));
  ok(/^#t1-/.test(await p.evaluate(() => location.hash)), 'share code in the address');
  await p.goto(BASE + '/tax/');
  ok(/Three-Lamp Test\. Result:/.test(await text('#policy')), 'plan includes the lamp result');

  // lab
  await p.goto(BASE + '/lab/');
  await p.fill('#lab-text', 'millbrook-cpa.example\nquayside-books.example, harborlight.example\nnot a domain\nx@gmail.com');
  await p.click('#lab-go');
  await p.waitForSelector('#lab-copy');
  ok((await p.locator('#lab-out tbody tr').count()) === 3, 'three lab rows');
  ok(/Skipped/.test(await text('#lab-out')), 'skipped lines are reported');
  ok((await text('#lab-out tbody tr:first-child td:first-child')) === 'harborlight.example', 'worst first');

  // early access: plan from the address, then send
  await p.goto(BASE + '/#early-it');
  ok((await p.inputValue('#early-plan')) === 'it', 'plan chosen from the link');
  await p.fill('#early-email', 'test@example.com');
  await p.click('#early button[type=submit]');
  await p.waitForFunction(() => /on the list/.test(document.querySelector('#early .form-note').textContent), null, { timeout: 5000 }).catch(() => issues.push('FAILED: early form confirmation'));

  // incident link loads its wiring
  await p.goto(BASE + '/incidents/');
  await p.click('#echoleak a[href*="lamps"]');
  await p.waitForSelector('#lamps-console .ticket-title');
  ok(/held|approval|flicker|Three|All/i.test(await text('#lamps-console .ticket-title')), 'incident wiring loads');
  ok((await p.locator('.conn[data-on="1"]').count()) === 4, 'four switches on for EchoLeak: ' + await p.locator('.conn[data-on="1"]').count());

  } catch (e) { issues.push('STOPPED: ' + e.message.split('\n')[0] + ' | store: ' + await p.evaluate(() => JSON.stringify(Object.keys(localStorage).map(k => k + '=' + localStorage.getItem(k).slice(0, 160))))); }
  console.log(issues.length ? 'ISSUES:\n' + issues.join('\n') : 'all flows pass');
  await b.close();
})();
