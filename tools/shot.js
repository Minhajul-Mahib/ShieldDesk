// Usage: node tools/shot.js <url-path> <out-prefix> [widths=390,1280] [schemes=light,dark] [fullPage=1]
// Serves nothing itself: expects a static server on http://127.0.0.1:8765
const { chromium } = require('playwright');
(async () => {
  const [, , path = '/', out = 'shot', widths = '390,1280', schemes = 'light,dark', full = '1', clicks = ''] = process.argv;
  const b = await chromium.launch();
  const errs = [];
  for (const scheme of schemes.split(',')) {
    for (const w of widths.split(',').map(Number)) {
      const p = await b.newPage({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: scheme, deviceScaleFactor: w < 600 ? 2 : 1, reducedMotion: process.env.RM ? 'reduce' : 'no-preference' });
      p.on('pageerror', e => errs.push(`${scheme}/${w}: ${e.message}`));
      p.on('console', m => { if (m.type() === 'error') errs.push(`${scheme}/${w} console: ${m.text()}`); });
      await p.goto((process.env.BASE || 'http://127.0.0.1:8765') + path, { waitUntil: 'load' });
      await p.evaluate(() => document.fonts && document.fonts.ready);
      await p.waitForTimeout(1300);
      for (const sel of clicks.split('|').filter(Boolean)) { await p.click(sel).catch(e => errs.push('click ' + sel + ': ' + e.message)); await p.waitForTimeout(250); }
      const wide = await p.evaluate(() => {
        const iw = document.documentElement.clientWidth;
        return [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > iw + 1 || r.left < -1) && !e.closest('[data-allow-overflow],.skip,.visually-hidden,.hp,.tbl-wrap,.ticker,.beams,.foot-mega,.hero-art'); }).slice(0, 6).map(e => e.tagName + '.' + String(e.className).slice(0, 40) + ' r=' + Math.round(e.getBoundingClientRect().right));
      });
      if (wide.length) errs.push(`${scheme}/${w} overflow: ${wide.join(' | ')}`);
      await p.screenshot({ path: `${out}-${scheme}-${w}.png`, fullPage: full === '1' });
      await p.close();
    }
  }
  console.log(errs.length ? 'ISSUES:\n' + errs.join('\n') : 'no issues');
  await b.close();
})();
