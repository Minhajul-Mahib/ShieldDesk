// Loads every page in both builds, at two widths and both colour schemes, and reports
// script errors, policy violations, broken links between pages and sideways overflow.
const { chromium } = require('playwright');
const PAGES = ['/', '/lamps/', '/domain/', '/incidents/', '/method/', '/lab/', '/tax/', '/404.html'];
(async () => {
  const b = await chromium.launch(), issues = [];
  for (const [label, base, suffix] of [['live', 'http://127.0.0.1:8770', ''], ['preview', 'http://127.0.0.1:8766', 'index.html']]) {
    for (const page of PAGES) {
      const path = label === 'preview' && page.endsWith('/') ? page + suffix : page;
      for (const scheme of ['light', 'dark']) for (const w of [390, 1280]) {
        const p = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: scheme, reducedMotion: scheme === 'dark' ? 'reduce' : 'no-preference' });
        const tag = `${label} ${path} ${scheme}/${w}`;
        p.on('pageerror', e => issues.push(`${tag}: ${e.message}`));
        p.on('console', m => { if (m.type() === 'error') issues.push(`${tag} console: ${m.text().slice(0, 220)}`); });
        const resp = await p.goto(base + path, { waitUntil: 'load' });
        if (!resp.ok() && page !== '/404.html') issues.push(`${tag}: HTTP ${resp.status()}`);
        await p.waitForTimeout(500);
        const r = await p.evaluate(() => {
          const iw = document.documentElement.clientWidth;
          const wide = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > iw + 1 || r.left < -1) && !e.closest('.skip,.visually-hidden,.hp,.tbl-wrap,.ticker,.beams,.foot-mega,.hero-art'); }).slice(0, 4).map(e => e.tagName + '.' + String(e.className).slice(0, 30));
          const links = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => !/^(https?:|mailto:|#)/.test(h));
          const unstyled = getComputedStyle(document.body).fontFamily.indexOf('SD Archivo') < 0;
          const h1 = document.querySelectorAll('h1').length;
          return { wide, links: [...new Set(links)], unstyled, h1, scroll: document.documentElement.scrollWidth > iw + 1 };
        });
        if (r.wide.length || r.scroll) issues.push(`${tag} overflow: ${r.wide.join(' | ')}`);
        if (r.unstyled) issues.push(`${tag}: stylesheet missing`);
        if (r.h1 !== 1) issues.push(`${tag}: ${r.h1} h1 elements`);
        if (scheme === 'light' && w === 1280) for (const h of r.links) {
          const u = new URL(h, base + path); u.hash = '';
          const ok = await p.request.get(u.href).then(x => x.ok(), () => false);
          if (!ok) issues.push(`${tag}: broken link ${h}`);
        }
        await p.close();
      }
    }
  }
  console.log(issues.length ? 'ISSUES (' + issues.length + '):\n' + [...new Set(issues)].join('\n') : 'all pages clean');
  await b.close();
})();
