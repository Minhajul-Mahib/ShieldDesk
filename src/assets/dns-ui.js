/* ShieldDesk Domain Exposure Report: the console and the report beside it. */
(function () {
  'use strict';
  var N = window.SDDns, SD = window.SD, esc = SD.esc, SAMPLE = window.SDDnsSample, F = N.data;
  var LAMPS = [
    { k: 'spoof', name: 'Open to spoofing', say: 'Can a stranger send email as you?' },
    { k: 'tools', name: 'Tools on show', say: 'Which services does your DNS name?' },
    { k: 'look', name: 'Lookalikes live', say: 'Is a near-copy of your name registered?' }
  ];
  var WORD = { on: 'lit', maybe: 'flickering', off: 'dark', alarm: 'lit' };
  var STATUS_WORD = { bad: 'Problem', warn: 'Warning', info: 'Note', good: 'Good' };
  var CAT_ORDER = ['ai', 'mail', 'work', 'pay', 'sales', 'dev', 'sec', 'host'];

  function lampsHTML() {
    return '<div class="lamps" data-boot>' + LAMPS.map(function (l) {
      return '<div class="lamp-unit" data-leg="' + l.k + '" data-state="off"><span class="lamp" aria-hidden="true"></span>' +
        '<span class="lamp-strip">' + esc(l.name) + '<span class="visually-hidden">: <span data-word>dark</span></span></span>' +
        '<span class="lamp-say">' + esc(l.say) + '</span></div>';
    }).join('') + '</div>';
  }

  function mount(consoleEl, reportEl) {
    var busy = false, last = null;
    consoleEl.innerHTML =
      '<div class="lamps-bar">' + lampsHTML() + '</div>' +
      '<div class="ticket ticket--graded" data-level="idle" aria-live="polite"><div><div class="ticket-head"><span class="ticket-title" data-title></span><span class="ticket-tag" data-tag></span></div>' +
      '<p data-body></p><p class="small" data-sub hidden></p></div><span class="stamp" data-stamp hidden></span></div>' +
      '<form class="dom-form" id="dom-form" novalidate data-live-only><label class="field" for="dom-input">Your domain or work email address' +
      '<input class="input" id="dom-input" autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="url" placeholder="yourfirm.com"></label>' +
      '<button class="key" type="submit">Run the report</button></form>' +
      '<p class="progress-line" data-progress aria-live="polite" data-live-only></p>' +
      '<label class="check" data-live-only><input type="checkbox" id="dom-look" checked><span>Also look for lookalike names<br><span class="console-note">Asks about four dozen near-spellings. A few seconds longer.</span></span></label>' +
      '<div class="row g-12" data-live-only><button type="button" class="key key--quiet" id="dom-sample">See a sample report</button></div>' +
      '<p class="console-note" data-preview-only>This preview cannot make DNS lookups, so it shows a sample for a made-up firm. On shielddeskhq.com the same page checks any domain you type.</p>';
    SD.applyMode(consoleEl);

    var input = consoleEl.querySelector('#dom-input'), lampsEl = consoleEl.querySelector('.lamps'), prog = consoleEl.querySelector('[data-progress]');

    function ticket(level, title, tag, body, sub, grade, pct) {
      var t = consoleEl.querySelector('.ticket');
      t.setAttribute('data-level', level);
      t.querySelector('[data-title]').textContent = title;
      t.querySelector('[data-tag]').textContent = tag;
      t.querySelector('[data-body]').textContent = body;
      var s = t.querySelector('[data-sub]');
      if (sub) { s.innerHTML = sub; s.hidden = false; } else s.hidden = true;
      var st = t.querySelector('[data-stamp]');
      if (grade) {
        st.innerHTML = esc(grade) + '<small>grade</small>';
        st.setAttribute('data-tone', /^[AB]/.test(grade) ? 'good' : grade === 'C' ? 'warn' : 'bad');
        st.setAttribute('aria-label', 'Controls grade ' + grade);
        st.style.setProperty('--pct', pct == null ? 100 : Math.max(4, pct));
        st.hidden = false;
      } else st.hidden = true;
    }
    function lamps(states) {
      LAMPS.forEach(function (l) {
        var unit = lampsEl.querySelector('[data-leg="' + l.k + '"]'), st = states ? states[l.k] : 'off';
        unit.setAttribute('data-state', st);
        unit.querySelector('[data-word]').textContent = WORD[st];
      });
    }
    function idle() {
      lamps(null);
      ticket('idle', 'Type your domain to begin', 'Ready', 'The report reads what any stranger can read: your public DNS. It takes about five seconds, and nothing you type is stored.', '', '');
      reportEl.innerHTML = '<section class="rep rep-empty"><h2 class="rep-h">What you will get</h2><ul class="brief">' +
        '<li>Whether a stranger can send email as you, and the exact record that stops it</li>' +
        '<li>Every outside service your DNS names, AI tools included</li>' +
        '<li>Which near-spellings of your name are registered, and which of them can send mail</li>' +
        '<li>A fix list in order, with records you can copy</li></ul>' +
        '<p class="small">About a hundred DNS questions, asked from your browser straight to Cloudflare and Google public DNS. ShieldDesk has no server in between.</p></section>';
    }

    function section(title, inner, extra) { return '<section class="rep"' + (extra || '') + '><h2 class="rep-h">' + title + '</h2>' + inner + '</section>'; }

    function render(rep, sample) {
      var h = '';
      if (sample) h += '<p class="note-bar"><strong>Sample report.</strong> ' + esc(SAMPLE.firm) + ' does not exist. The records are made up to show what a typical small office looks like.</p>';
      if (rep.partial) h += '<p class="note-bar"><strong>Some lookups did not come back.</strong> ' + rep.failed + ' of ' + rep.queries + ' questions went unanswered, so a few results may be missing. Run it again in a minute.</p>';

      /* what a stranger learns */
      var b = '<ul class="brief">' + rep.brief.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
      if (rep.brief.lures.length) b += '<p><strong>Messages dressed up as these will look normal in your inbox.</strong> Tell staff to slow down when they see one.</p><ul class="advice">' + rep.brief.lures.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
      if (rep.ai.length) b += '<p class="note-bar"><strong>AI tools are on show.</strong> A record for ' + esc(rep.ai.map(function (s) { return s.name; }).join(', ')) + ' usually means a business AI account is tied to this domain. <a href="' + SD.href('lamps/') + '">Run the Three-Lamp Test</a> on what that assistant is connected to.</p>';
      h += section('What a stranger learns in five seconds', b);

      /* fixes */
      if (rep.fixes.length) {
        h += section('Fix these, in this order', '<ol class="fixes">' + rep.fixes.map(function (x) {
          return '<li><div class="fix-body"><h3>' + esc(x.title) + '</h3><p>' + esc(x.why) + '</p>' +
            (x.record ? '<div class="record"><div class="record-meta"><span>' + esc(x.record.type) + ' record. Host: <code class="mono">' + esc(x.record.host) + '</code></span>' +
              '<button type="button" class="btn btn--small btn--ghost" data-copy="' + esc(x.record.value) + '">Copy</button></div><code>' + esc(x.record.value) + '</code></div>' : '') +
            (x.steps.length ? '<ul class="advice">' + x.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : '') +
            (x.effort ? '<span class="fix-effort">' + esc(x.effort) + '</span>' : '') + '</div></li>';
        }).join('') + '</ol><p class="small">Host <code>@</code> means the domain itself. Some DNS panels want the full name instead, such as <code>_dmarc.' + esc(rep.domain) + '</code>.</p>');
      } else h += section('Nothing to fix', '<p>Every control this report checks is in place. Run it again after you add a service, and keep the watch on lookalike names.</p>');

      /* findings */
      h += section('Everything that was checked', '<ul class="findings">' + rep.findings.map(function (x) {
        return '<li><span class="dot dot--' + x.status + '"></span><strong>' + esc(x.title) + '</strong><span class="status status--' + x.status + '">' + STATUS_WORD[x.status] + '</span><p>' + esc(x.detail) + '</p></li>';
      }).join('') + '</ul>');

      /* services */
      var groups = CAT_ORDER.map(function (c) { return { cat: c, items: rep.stack.filter(function (s) { return s.cat === c; }) }; }).filter(function (g) { return g.items.length; });
      var dead = rep.subs.filter(function (s) { return s.dangling; });
      h += section('Services your DNS names', groups.length ? '<div class="stack-groups">' + groups.map(function (g) {
        return '<div class="stack-group"><h3>' + esc(F.CATS[g.cat]) + '</h3><ul>' + g.items.map(function (s) {
          return '<li class="stack-item"><span class="jack' + (g.cat === 'ai' ? ' jack--ai' : '') + '" aria-hidden="true"></span><div>' + esc(s.name) + '<small>' + esc(s.via.join(', ')) + '</small></div></li>';
        }).join('') + '</ul></div>';
      }).join('') + '</div>' + (rep.subs.length ? '<p class="small">Subdomains seen: ' + rep.subs.map(function (s) { return esc(s.name) + (s.dangling ? ' (dead alias)' : ''); }).join(', ') + '.' + (dead.length ? '' : ' None of them points at a dead address.') + '</p>' : '') :
        '<p>Nothing beyond the basics. Your DNS gives a stranger very little to work with.</p>');

      /* lookalikes */
      var lk;
      if (rep.lookSkipped) lk = '<p>Lookalike names were not checked this time. Tick the box and run it again.</p>';
      else if (!rep.lookalikes.length) lk = '<p>None of the ' + rep.lookChecked + ' near-spellings this report tries is registered today. That can change overnight.</p>';
      else lk = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Name</th><th>How it differs</th><th>Mail</th><th>Website</th></tr></thead><tbody>' + rep.lookalikes.map(function (l) {
        return '<tr><td class="rec">' + esc(l.domain) + (l.sameNs ? '<br><span class="small">Same name servers as yours. It may be yours.</span>' : '') + '</td><td>' + esc(l.how) + '</td><td class="' + (l.mail ? 'yes' : '') + '">' + (l.mail ? 'Set up' : 'No') + '</td><td>' + (l.web ? 'Yes' : 'No') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="small">' + rep.lookChecked + ' near-spellings were tried. Registered does not mean hostile: check whether any of them are yours.</p>';
      h += section('Lookalike names', lk);

      /* score */
      h += section('How the grade adds up', '<ul class="parts">' + rep.parts.map(function (p) {
        return '<li><span>' + esc(p.label) + '</span><span class="bar"><i data-w="' + Math.round(p.got / p.max * 100) + '"></i></span><span>' + p.got + ' / ' + p.max + '</span></li>';
      }).join('') + '</ul><p class="small">' + (rep.cap ? 'Without an enforcing DMARC policy the total cannot go above ' + rep.cap + '. ' : '') + 'The grade covers controls only. Services on show and lookalike names are reported, not scored. <a href="' + SD.href('method/#domain-score') + '">How the grade works</a></p>');

      /* keep */
      h += '<section class="rep"><h2 class="rep-h">Keep it</h2><div class="row g-12"><button type="button" class="btn" id="dom-copy">Copy the report</button>' +
        '<button type="button" class="btn btn--ghost" id="dom-link" data-live-only>Copy a link</button><button type="button" class="btn btn--ghost" id="dom-print" data-live-only>Print it</button>' +
        '<button type="button" class="btn btn--ghost" id="dom-json" data-live-only>Download JSON</button></div>' +
        '<p class="small">Records change without telling you: a new lookalike, a broken SPF record, a policy someone switched back to watch-only. The Watch plan re-checks every week and writes when something moves. <a href="' + SD.href('#early') + '">Join early access</a></p></section>';

      reportEl.innerHTML = h;
      SD.applyMode(reportEl);
      if (sample) [].forEach.call(reportEl.querySelectorAll('#dom-link,#dom-json'), function (el) { el.hidden = true; });
      [].forEach.call(reportEl.querySelectorAll('[data-w]'), function (el) { el.style.width = el.getAttribute('data-w') + '%'; });
    }

    function show(rep, sample) {
      last = rep;
      if (rep.error) {
        lamps(null);
        ticket('warn', 'The lookups did not get through', 'No answer', rep.message, '', '');
        reportEl.innerHTML = '<section class="rep rep-empty"><h2 class="rep-h">Nothing came back</h2><p>Some networks block DNS over HTTPS. Try another connection, or look at the sample report to see what you would get.</p></section>';
        return;
      }
      if (!rep.exists) {
        lamps(null);
        ticket('warn', 'No such domain', 'Not found', rep.message + ' Check the spelling.', '', '');
        reportEl.innerHTML = '<section class="rep rep-empty"><h2 class="rep-h">Nothing to report</h2><p>Public DNS has no record of ' + esc(rep.domain) + '. If you typed an email address, use the part after the @ sign.</p></section>';
        return;
      }
      var st = { spoof: rep.lamps.spoof.state, tools: rep.lamps.tools.state, look: rep.lamps.look.state };
      if (st.spoof === 'on') st.spoof = 'alarm';
      lamps(st);
      ticket(rep.level, rep.title, rep.tag, rep.body, esc(rep.domain) + (sample ? ', a made-up firm' : '') + '. Controls score ' + rep.score + ' of 100. <a href="' + SD.href('method/#domain-score') + '">How the grade works</a>', rep.grade, rep.score);
      render(rep, sample);
      if (!sample) {
        SD.store.set('dom_last', { domain: rep.domain, date: rep.scannedAt.slice(0, 10), grade: rep.grade, score: rep.score, spoof: rep.lamps.spoof.state, policy: rep.mail.dmarc.policy || '',
          provider: rep.mail.provider || '', vendors: rep.stack.filter(function (s) { return s.cat !== 'host'; }).map(function (s) { return s.name; }), ai: rep.ai.map(function (s) { return s.name; }) });
        try { history.replaceState(null, '', '?d=' + encodeURIComponent(rep.domain)); } catch (e) { /* not allowed here */ }
      }
    }

    function run(domain, opts) {
      if (busy) return;
      busy = true;
      lampsEl.setAttribute('data-busy', '');
      lampsEl.removeAttribute('data-boot');
      lamps(null);
      ticket('idle', 'Reading public DNS', 'Working', 'Asking about ' + domain + '.', '', '');
      var seen = 0;
      var o = { lookalikes: opts.lookalikes, onProgress: function (done, total) { if (done - seen >= 12 || done === total) { seen = done; prog.textContent = done + ' of ' + total + ' questions answered'; } } };
      if (opts.sample) { o.resolver = N.canned(SAMPLE.zone); o.lookTlds = []; }
      N.scan(domain, o).then(function (rep) {
        busy = false; lampsEl.removeAttribute('data-busy'); prog.textContent = '';
        show(rep, !!opts.sample);
        if (opts.scroll) consoleEl.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }, function () {
        busy = false; lampsEl.removeAttribute('data-busy'); prog.textContent = '';
        show({ domain: domain, error: 'network', message: 'Something went wrong while reading the answers. Try again.' }, false);
      });
    }

    consoleEl.addEventListener('submit', function (e) {
      e.preventDefault();
      var n = N.normalize(input.value);
      if (n.error) { lamps(null); ticket('warn', n.kind === 'freemail' ? 'That is not your domain' : n.kind === 'shared' ? 'That is a shared address' : 'Check the spelling', 'Try again', n.error, '', ''); input.focus(); return; }
      input.value = n.domain;
      run(n.domain, { lookalikes: consoleEl.querySelector('#dom-look').checked, scroll: true });
    });
    consoleEl.addEventListener('click', function (e) {
      if (e.target.id === 'dom-sample') run(SAMPLE.domain, { sample: true, lookalikes: true, scroll: true });
    });
    reportEl.addEventListener('click', function (e) {
      var t = e.target, c = t.closest('[data-copy]');
      if (c) { SD.copy(c.getAttribute('data-copy'), 'Record copied'); return; }
      if (!last || !last.exists) return;
      if (t.id === 'dom-copy') SD.copy(N.summaryText(last), 'Report copied');
      if (t.id === 'dom-link') SD.copy('https://shielddeskhq.com/domain/?d=' + encodeURIComponent(last.domain), 'Link copied');
      if (t.id === 'dom-print') SD.print('<h1>Domain Exposure Report</h1><pre>' + esc(N.summaryText(last)) + '</pre>');
      if (t.id === 'dom-json') SD.download('shielddesk-' + last.domain + '.json', JSON.stringify(last, null, 1), 'application/json');
    });

    idle();
    if (SD.preview) { run(SAMPLE.domain, { sample: true, lookalikes: true }); return; }
    var asked = '';
    try { asked = new URLSearchParams(location.search).get('d') || ''; } catch (e) { /* old browser */ }
    if (asked) {
      var n = N.normalize(asked);
      if (!n.error) { input.value = n.domain; run(n.domain, { lookalikes: true }); }
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var c = document.getElementById('dom-console'), r = document.getElementById('dom-report');
    if (c && r) mount(c, r);
    /* the short form on the home page hands over to the report page */
    var quick = document.getElementById('dom-quick');
    if (quick) quick.addEventListener('submit', function (e) {
      e.preventDefault();
      var field = quick.querySelector('input'), note = document.getElementById('dom-quick-note');
      if (SD.preview) { location.href = SD.href('domain/'); return; }
      var n = N.normalize(field.value);
      if (n.error) { note.textContent = n.error; field.focus(); return; }
      location.href = SD.href('domain/') + '?d=' + encodeURIComponent(n.domain);
    });
  });
})();
