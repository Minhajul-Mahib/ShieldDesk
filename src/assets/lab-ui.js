/* ShieldDesk bulk lab: many domains, one table. For IT providers. */
(function () {
  'use strict';
  var N = window.SDDns, SD = window.SD, esc = SD.esc, SAMPLE = window.SDDnsSample, F = N.data;
  var MAX = 25;
  var QUICK = ['google', 'selector1', 'selector2', 'k1', 'k2', 's1', 's2', 'default', 'dkim', 'mail', 'zoho', 'protonmail', 'fm1', 'mandrill'];
  var SELECTORS = F.DKIM.filter(function (s) { return QUICK.indexOf(s.sel) >= 0; });

  function mount(consoleEl, outEl) {
    var busy = false, reps = [], isSample = false;
    consoleEl.innerHTML =
      '<label class="field" for="lab-text" data-live-only>Client domains, one per line (up to ' + MAX + ')' +
      '<textarea class="textarea" id="lab-text" spellcheck="false" autocapitalize="none" placeholder="clientone.com&#10;clienttwo.com&#10;clientthree.com"></textarea></label>' +
      '<div class="row g-12" data-live-only><button type="button" class="key" id="lab-go">Scan the list</button><button type="button" class="key key--quiet" id="lab-sample">Show a sample table</button></div>' +
      '<p class="progress-line" data-progress aria-live="polite" data-live-only></p>' +
      '<p class="console-note" data-live-only>The quick pass asks about thirty DNS questions per domain, from your browser. Lookalikes and subdomains are in each full report.</p>' +
      '<p class="console-note" data-preview-only>This preview cannot make DNS lookups, so the table is a sample of five made-up firms. On shielddeskhq.com you paste your own list.</p>';
    SD.applyMode(consoleEl);
    var text = consoleEl.querySelector('#lab-text'), prog = consoleEl.querySelector('[data-progress]');

    function tone(g) { return /^[AB]/.test(g) ? 'good' : g === 'C' ? 'warn' : 'bad'; }
    function render(done, skipped) {
      var ok = reps.filter(function (r) { return r.exists; });
      var rows = reps.map(function (r) {
        var c = N.csvRow(r);
        if (!r.exists) return '<tr><td class="rec">' + esc(r.domain) + '</td><td colspan="7">' + (r.error ? 'The lookups did not get through.' : 'Not registered, or no DNS.') + '</td></tr>';
        var name = isSample ? esc(r.domain) : '<a href="' + SD.href('domain/') + '?d=' + encodeURIComponent(r.domain) + '">' + esc(r.domain) + '</a>';
        return '<tr><td class="rec">' + name + '</td><td class="grade-cell" data-tone="' + tone(r.grade) + '">' + esc(r.grade) + '</td><td class="' + (c[3] === 'yes' ? 'yes' : '') + '">' + (c[3] === 'yes' ? 'Yes' : c[3] === 'partly' ? 'Partly' : 'No') + '</td>' +
          '<td>' + esc(c[4]) + '</td><td>' + esc(c[5]) + '</td><td>' + esc(c[6]) + '</td><td>' + esc(c[7]) + (c[8] ? '<br><span class="small">behind ' + esc(c[8]) + '</span>' : '') + '</td><td>' + (c[9] ? esc(c[9]) : '<span class="small">None seen</span>') + '</td></tr>';
      }).join('');
      var sum = '';
      if (done && ok.length) {
        var spoof = ok.filter(function (r) { return r.lamps.spoof.state === 'on'; }).length, part = ok.filter(function (r) { return r.lamps.spoof.state === 'maybe'; }).length;
        var ai = ok.filter(function (r) { return r.ai.length; }).length, worst = ok[0];
        sum = '<p class="lede">' + ok.length + ' domain' + (ok.length === 1 ? '' : 's') + '. ' + (spoof ? spoof + ' can be spoofed today' : 'None can be spoofed outright') + (part ? ', ' + part + ' only partly protected' : '') + '. ' +
          (ai ? ai + (ai === 1 ? ' has' : ' have') + ' AI tools tied to the domain. ' : '') + (worst.grade !== 'A+' ? 'Start with ' + esc(worst.domain) + ', grade ' + esc(worst.grade) + '.' : '') + '</p>';
      }
      outEl.innerHTML =
        (isSample ? '<p class="note-bar"><strong>Sample table.</strong> These five firms do not exist. The records are made up to show the spread you find in a typical client book.</p>' : '') +
        (skipped && skipped.length ? '<p class="note-bar"><strong>Skipped.</strong> ' + skipped.map(esc).join(' ') + '</p>' : '') + sum +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Domain</th><th>Grade</th><th>Spoofable</th><th>DMARC</th><th>SPF</th><th>DKIM</th><th>Mail</th><th>AI tools on the domain</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        (done ? '<div class="row g-12"><button type="button" class="btn" id="lab-copy">Copy as CSV</button><button type="button" class="btn btn--ghost" id="lab-dl" data-live-only>Download CSV</button></div>' +
          '<p class="small">Worst first. ' + (isSample ? 'On the live site each name opens its full report.' : 'Each name opens its full report, with fixes, services and lookalikes.') + ' AI tools on a domain are a reason to run the <a href="' + SD.href('lamps/') + '">Three-Lamp Test</a> with that client.</p>' : '');
      SD.applyMode(outEl);
      if (isSample) { var dl = outEl.querySelector('#lab-dl'); if (dl) dl.hidden = true; }
    }

    function run(domains, sample, skipped) {
      if (busy || !domains.length) return;
      busy = true; reps = []; isSample = sample;
      var resolver = sample ? N.canned(SAMPLE.zone) : N.makeResolver(), i = 0;
      function next() {
        if (i >= domains.length) {
          busy = false; prog.textContent = '';
          reps.sort(function (a, b) { return (a.exists ? a.score : -1) - (b.exists ? b.score : -1); });
          render(true, skipped);
          return;
        }
        prog.textContent = 'Scanning ' + (i + 1) + ' of ' + domains.length + ': ' + domains[i];
        N.scan(domains[i], { resolver: resolver, lookalikes: false, subs: false, dkimSelectors: SELECTORS }).then(function (rep) {
          if (rep.error) rep.exists = false;
          reps.push(rep); i++; render(false, skipped); next();
        }, function () { reps.push({ domain: domains[i], exists: false, error: 'network' }); i++; next(); });
      }
      next();
    }

    consoleEl.addEventListener('click', function (e) {
      if (e.target.id === 'lab-sample') { run(SAMPLE.lab, true); return; }
      if (e.target.id !== 'lab-go') return;
      var seen = {}, list = [], skipped = [];
      text.value.split(/[\s,;]+/).forEach(function (line) {
        if (!line) return;
        var n = N.normalize(line);
        if (n.error) { skipped.push(line + ': not a domain you can scan.'); return; }
        if (seen[n.domain]) return;
        seen[n.domain] = 1;
        if (list.length < MAX) list.push(n.domain); else if (list.length === MAX && !seen['#max']) { seen['#max'] = 1; skipped.push('Only the first ' + MAX + ' were scanned.'); }
      });
      if (!list.length) { prog.textContent = 'Paste at least one domain.'; text.focus(); return; }
      run(list, false, skipped);
    });
    outEl.addEventListener('click', function (e) {
      if (e.target.id === 'lab-copy') SD.copy(N.csv(reps.map(N.csvRow)), 'Table copied as CSV');
      if (e.target.id === 'lab-dl') SD.download('shielddesk-lab-' + new Date().toISOString().slice(0, 10) + '.csv', N.csv(reps.map(N.csvRow)), 'text/csv');
    });

    if (SD.preview) run(SAMPLE.lab, true);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var c = document.getElementById('lab-console'), o = document.getElementById('lab-out');
    if (c && o) mount(c, o);
  });
})();
