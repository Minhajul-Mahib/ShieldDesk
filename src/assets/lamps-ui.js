/* ShieldDesk Three-Lamp Test: the console and the report beside it. */
(function () {
  'use strict';
  var L = window.SDLamps, D = L.data, SD = window.SD, esc = SD.esc;
  var LEG_IDS = ['p', 'u', 'x'];
  var STATE_WORD = { on: 'lit', maybe: 'flickering', off: 'dark', alarm: 'lit' };
  var LEVEL_NAME = { alarm: 'alarm', held: 'warn', warn: 'warn', clear: 'clear' };

  function icon(path) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>'; }
  function monthName(ym) { var p = ym.split('-'); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+p[1] - 1] + ' ' + p[0]; }
  function incidentById(id) { return D.INCIDENTS.filter(function (i) { return i.id === id; })[0]; }
  function litCount(n) { return n === 0 ? 'no lamps' : n === 1 ? 'one lamp' : n === 2 ? 'two lamps' : 'three lamps'; }

  function lampsHTML(boot) {
    return '<div class="lamps"' + (boot ? ' data-boot' : '') + '>' + LEG_IDS.map(function (k) {
      return '<div class="lamp-unit" data-leg="' + k + '" data-state="off"><span class="lamp" aria-hidden="true"></span>' +
        '<span class="lamp-strip">' + esc(D.LEGS[k].name) + '<span class="visually-hidden">: <span data-word>dark</span></span></span>' +
        '<span class="lamp-say">' + esc(D.LEGS[k].say) + '</span></div>';
    }).join('') + '</div>';
  }

  function ticketHTML() {
    return '<div class="ticket" data-level="warn" aria-live="polite"><div class="ticket-head"><span class="ticket-title" data-title></span><span class="ticket-tag" data-tag></span></div><p data-body></p><p class="small" data-seen hidden></p></div>';
  }

  function paintLamps(root, r) {
    LEG_IDS.forEach(function (k) {
      var unit = root.querySelector('.lamp-unit[data-leg="' + k + '"]');
      if (!unit) return;
      var st = r.level === 'alarm' ? 'alarm' : r.legs[k].state;
      unit.setAttribute('data-state', st);
      unit.querySelector('[data-word]').textContent = STATE_WORD[st];
    });
  }

  function paintTicket(root, r) {
    var t = root.querySelector('.ticket');
    if (!t) return;
    t.setAttribute('data-level', LEVEL_NAME[r.level]);
    t.querySelector('[data-title]').textContent = r.title;
    t.querySelector('[data-tag]').textContent = r.tag;
    t.querySelector('[data-body]').textContent = r.body;
    var seen = t.querySelector('[data-seen]');
    var top = r.incidents.filter(function (m) { return m.score === 3; })[0];
    if (top) {
      var inc = incidentById(top.id);
      seen.innerHTML = 'Same wiring as <a href="' + SD.href('incidents/#' + inc.id) + '">' + esc(inc.name) + '</a>, ' + esc(inc.product) + ', ' + monthName(inc.when) + '.';
      seen.hidden = false;
    } else seen.hidden = true;
  }

  /* ---------- the small console on the home page ---------- */
  function mountHero(root) {
    var ids = ['inbox', 'office', 'browser', 'coding', 'chatbot'];
    var current = 'inbox';
    root.innerHTML = lampsHTML(true) + '<hr>' +
      '<div class="stack g-10"><span class="console-title" id="hero-presets-label">Pick a common setup</span>' +
      '<div class="presets" role="group" aria-labelledby="hero-presets-label">' + ids.map(function (id) {
        var p = D.PRESETS.filter(function (x) { return x.id === id; })[0];
        return '<button type="button" class="preset" data-preset="' + id + '" aria-pressed="false">' + esc(p.name) + '</button>';
      }).join('') + '</div><p class="console-note" data-blurb></p></div>' +
      ticketHTML() +
      '<div class="row g-12"><a class="key" data-go href="' + SD.href('lamps/') + '">Check your own setup</a><a class="key key--quiet" href="' + SD.href('incidents/') + '">See it happen to others</a></div>';
    function paint() {
      var st = L.fromPreset(current), r = L.evaluate(st);
      paintLamps(root, r); paintTicket(root, r);
      root.querySelector('[data-blurb]').textContent = D.PRESETS.filter(function (x) { return x.id === current; })[0].blurb;
      [].forEach.call(root.querySelectorAll('.preset'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-preset') === current)); });
      root.querySelector('[data-go]').setAttribute('href', SD.href('lamps/#' + L.encode(st)));
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('.preset');
      if (!b) return;
      current = b.getAttribute('data-preset');
      paint();
    });
    paint();
  }

  /* ---------- the full test ---------- */
  function mountFull(consoleEl, reportEl) {
    var saved = L.decode(location.hash) || SD.store.get('lamps', null) || L.fromPreset('inbox');
    var state = L.clone(saved);
    var meta = SD.store.get('lamps_meta', { name: '', who: '' });

    var rows = D.GROUPS.map(function (g) {
      return '<div class="conn-group"><div class="conn-group-name">' + esc(g.name) + '</div>' +
        D.CONNECTIONS.filter(function (c) { return c.group === g.id; }).map(function (c) {
          return '<div class="conn" data-conn="' + c.id + '" data-on="0"><div class="conn-main"><span class="conn-jack">' + icon(c.icon) + '</span>' +
            '<div><div class="conn-name">' + esc(c.name) + ' <span class="pips" aria-hidden="true"><i class="pip" data-pip="p"></i><i class="pip" data-pip="u"></i><i class="pip" data-pip="x"></i></span></div>' +
            '<div class="conn-hint">' + esc(c.hint) + '</div></div></div>' +
            '<div class="seg" role="radiogroup" aria-label="' + esc(c.name) + '">' + c.levels.map(function (lv, i) {
              return '<label><input type="radio" name="conn-' + c.id + '" id="conn-' + c.id + '-' + i + '" value="' + i + '"><span>' + esc(lv.label) + '</span></label>';
            }).join('') + '</div></div>';
        }).join('') + '</div>';
    }).join('');

    consoleEl.innerHTML =
      '<div class="lamps-bar">' + lampsHTML(true) + '</div>' + ticketHTML() +
      '<div class="stack g-10"><span class="console-title" id="presets-label">Start from a common setup</span>' +
      '<div class="presets" role="group" aria-labelledby="presets-label">' + D.PRESETS.map(function (p) {
        return '<button type="button" class="preset" data-preset="' + p.id + '" aria-pressed="false">' + esc(p.name) + '</button>';
      }).join('') + '<button type="button" class="preset" data-preset="" aria-pressed="false">Start empty</button></div>' +
      '<p class="console-note" data-blurb></p></div><hr>' +
      '<div><div class="console-title">What it is connected to</div><p class="console-note">The three dots beside each name show which lamps that connection feeds: private data, strangers’ words, a way out.</p>' + rows + '</div><hr>' +
      '<label class="check"><input type="checkbox" id="lamps-approval"><span>It always asks me before it sends, posts or pays.<br><span class="console-note">A real control, as long as you read what you approve.</span></span></label>' +
      '<details class="disc" id="paste-box"><summary>Paste a config instead</summary><div class="stack g-12">' +
      '<p>For Claude Desktop, Cursor or VS Code MCP configs and n8n workflow exports. It is read here in your browser and never sent anywhere. Best effort: check the result.</p>' +
      '<label class="visually-hidden" for="paste-text">Config or workflow JSON</label><textarea class="textarea" id="paste-text" spellcheck="false" placeholder=\'{ "mcpServers": { ... } }\'></textarea>' +
      '<div class="row g-12"><button type="button" class="key" id="paste-go">Read it</button></div><div id="paste-out" class="stack g-8" aria-live="polite"></div></div></details>';

    reportEl.innerHTML =
      '<section class="rep" data-rep="chain" hidden><h2 class="rep-h">How a leak would go</h2><ol class="flow" data-flow></ol><p class="small" data-more hidden></p></section>' +
      '<section class="rep" data-rep="cuts" hidden><h2 class="rep-h">Cheapest ways to break it</h2><ul class="cuts" data-cuts></ul><ul class="advice" data-advice></ul></section>' +
      '<section class="rep" data-rep="feeds"><h2 class="rep-h">What feeds each lamp</h2><dl class="feeds" data-feeds></dl></section>' +
      '<section class="rep" data-rep="seen" hidden><h2 class="rep-h">It has happened</h2><ul class="seen" data-seen-list></ul></section>' +
      '<section class="rep"><h2 class="rep-h">Keep a record</h2><p class="small">Check again every quarter and whenever you add a connection. A dated record is what an auditor, an insurer or a client will ask for.</p>' +
      '<div class="rec-form"><label class="field" for="rec-name">Which assistant<input class="input" id="rec-name" placeholder="ChatGPT on the front-desk PC"></label>' +
      '<label class="field" for="rec-who">Checked by<input class="input" id="rec-who" placeholder="Your name"></label></div>' +
      '<div class="row g-12"><button type="button" class="btn" id="rec-copy">Copy the record</button><button type="button" class="btn btn--ghost" id="rec-print" data-live-only>Print it</button><button type="button" class="btn btn--ghost" id="rec-link">Copy a link to this setup</button></div>' +
      '<p class="small" data-rule2></p></section>';

    var nameEl = reportEl.querySelector('#rec-name'), whoEl = reportEl.querySelector('#rec-who');
    nameEl.value = meta.name || ''; whoEl.value = meta.who || '';
    if (SD.preview) reportEl.querySelector('#rec-print').hidden = true;

    function presetMatch() {
      var here = L.encode(state);
      var m = D.PRESETS.filter(function (p) { return L.encode(L.fromPreset(p.id)) === here; })[0];
      return m ? m.id : (Object.keys(state.levels).length === 0 && !state.approval ? '' : null);
    }

    function recordText(r) {
      var lines = ['ShieldDesk Three-Lamp Test', new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })];
      if (nameEl.value.trim()) lines.push('Assistant: ' + nameEl.value.trim());
      if (whoEl.value.trim()) lines.push('Checked by: ' + whoEl.value.trim());
      lines.push('');
      LEG_IDS.forEach(function (k) {
        var st = r.level === 'alarm' ? 'on' : r.legs[k].state;
        lines.push(D.LEGS[k].name + ': ' + (st === 'on' ? 'LIT' : st === 'maybe' ? 'FLICKERING' : 'dark') + (r.legs[k].from.length ? ' (' + r.legs[k].from.map(function (f) { return f.name; }).join(', ') + ')' : ''));
      });
      lines.push('Asks before acting: ' + (state.approval ? 'yes' : 'no'));
      lines.push('', 'Verdict: ' + r.title + ' ' + r.body);
      if (r.cuts.length) { lines.push('', 'Ways to break it:'); r.cuts.forEach(function (c, i) { lines.push((i + 1) + '. ' + c.label + ' (leaves ' + litCount(c.lit) + ')'); }); }
      r.advice.forEach(function (a) { lines.push('- ' + a); });
      lines.push('', 'Connections:');
      D.CONNECTIONS.forEach(function (c) { var n = L.levelOf(state, c.id); if (n) lines.push('- ' + c.name + ': ' + c.levels[n].label); });
      lines.push('', 'Open this setup: https://shielddeskhq.com/lamps/#' + L.encode(state), 'Review again in three months, or sooner if a connection changes.');
      return lines.join('\n');
    }

    function paint(first) {
      var r = L.evaluate(state);
      paintLamps(consoleEl, r); paintTicket(consoleEl, r);
      /* rows */
      D.CONNECTIONS.forEach(function (c) {
        var row = consoleEl.querySelector('[data-conn="' + c.id + '"]');
        var n = L.levelOf(state, c.id), lv = c.levels[n];
        row.setAttribute('data-on', n ? '1' : '0');
        row.querySelector('#conn-' + c.id + '-' + n).checked = true;
        LEG_IDS.forEach(function (k) { var pip = row.querySelector('[data-pip="' + k + '"]'); if (lv[k]) pip.setAttribute('data-on', lv[k] === 'yes' ? '1' : '2'); else pip.removeAttribute('data-on'); });
      });
      consoleEl.querySelector('#lamps-approval').checked = !!state.approval;
      var pm = presetMatch();
      [].forEach.call(consoleEl.querySelectorAll('.preset'), function (b) { b.setAttribute('aria-pressed', String(pm !== null && b.getAttribute('data-preset') === pm)); });
      var blurb = pm ? D.PRESETS.filter(function (p) { return p.id === pm; })[0].blurb : (pm === '' ? 'Nothing connected. Switch on what your assistant can reach.' : 'Your own setup.');
      consoleEl.querySelector('[data-blurb]').textContent = blurb;

      /* report: chain */
      var chainBox = reportEl.querySelector('[data-rep="chain"]');
      if (r.chains.length) {
        var c0 = r.chains[0], legOf = ['u', null, 'p', 'x'];
        reportEl.querySelector('[data-flow]').innerHTML = c0.steps.map(function (s, i) {
          return '<li' + (legOf[i] ? ' data-leg="' + legOf[i] + '"' : '') + '><span>' + esc(s) + '</span>' + (legOf[i] ? '<em>' + esc(D.LEGS[legOf[i]].name) + '</em>' : '') + '</li>';
        }).join('');
        var more = reportEl.querySelector('[data-more]');
        if (r.chains.length > 1) { more.textContent = 'Other routes: ' + r.chains.slice(1).map(function (c) { return L.byId[c.u].name + ' in, ' + L.byId[c.x].name.toLowerCase() + ' out'; }).join('; ') + '.'; more.hidden = false; } else more.hidden = true;
        chainBox.hidden = false;
      } else chainBox.hidden = true;

      /* report: cuts */
      var cutBox = reportEl.querySelector('[data-rep="cuts"]');
      if (r.cuts.length || r.advice.length) {
        reportEl.querySelector('[data-cuts]').innerHTML = r.cuts.map(function (c, i) {
          return '<li><div><strong>' + esc(c.label) + '.</strong><span class="small"> Leaves ' + litCount(c.lit) + (c.to === 'held' ? ', one held back' : '') + '.</span></div><button type="button" class="btn btn--small btn--ghost" data-cut="' + i + '">Try it</button></li>';
        }).join('');
        reportEl.querySelector('[data-advice]').innerHTML = r.advice.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('');
        cutBox.hidden = false;
      } else cutBox.hidden = true;

      /* report: feeds */
      reportEl.querySelector('[data-feeds]').innerHTML = LEG_IDS.map(function (k) {
        var st = r.legs[k].state;
        return '<div><dt><span class="dot dot--' + (st === 'off' ? 'off' : st === 'maybe' ? 'maybe' : (r.level === 'alarm' ? 'alarm' : 'lit')) + '"></span>' + esc(D.LEGS[k].name) + '</dt><dd>' +
          (r.legs[k].from.length ? r.legs[k].from.map(function (f) { return esc(f.name) + (f.strength === 'maybe' ? ' <span class="small">(depends)</span>' : ''); }).join(', ') : '<span class="small">Nothing. Keep it that way if you can.</span>') + '</dd></div>';
      }).join('');

      /* report: incidents */
      var seenBox = reportEl.querySelector('[data-rep="seen"]');
      if (r.incidents.length) {
        reportEl.querySelector('[data-seen-list]').innerHTML = r.incidents.map(function (m) {
          var inc = incidentById(m.id);
          return '<li><a href="' + SD.href('incidents/#' + inc.id) + '"><strong>' + esc(inc.name) + '</strong></a> <span class="small">' + esc(inc.product) + ', ' + monthName(inc.when) + (m.score === 3 ? '. Same three ingredients as this setup.' : '. Two of the same ingredients.') + '</span><br>' + esc(inc.enter) + ' ' + esc(inc.left) + '</li>';
        }).join('');
        seenBox.hidden = false;
      } else seenBox.hidden = true;

      reportEl.querySelector('[data-rule2]').innerHTML = esc(r.rule2.text) + ' <a href="' + SD.href('method/#rule-of-two') + '">What that means</a>';

      SD.store.set('lamps', state);
      if (!first) SD.store.set('lamps_at', new Date().toISOString().slice(0, 10));
      if (!first || location.hash) { try { history.replaceState(null, '', '#' + L.encode(state)); } catch (e) { /* preview frame */ } }
      mountFull.last = r;
    }

    consoleEl.addEventListener('change', function (e) {
      var t = e.target;
      if (t.name && t.name.indexOf('conn-') === 0) {
        var id = t.name.slice(5), n = +t.value;
        if (n) state.levels[id] = n; else delete state.levels[id];
        paint();
      } else if (t.id === 'lamps-approval') { state.approval = t.checked; paint(); }
    });
    consoleEl.addEventListener('click', function (e) {
      var b = e.target.closest('.preset');
      if (b) { var id = b.getAttribute('data-preset'); state = id ? L.fromPreset(id) : { levels: {}, approval: false }; paint(); return; }
      if (e.target.id === 'paste-go') {
        var res = L.parseConfig(consoleEl.querySelector('#paste-text').value);
        var out = consoleEl.querySelector('#paste-out');
        if (res.error) { out.innerHTML = '<p class="paste-err">' + esc(res.error) + '</p>'; return; }
        state = { levels: res.levels, approval: false };
        out.innerHTML = '<p><strong>' + res.items.length + (res.kind === 'mcp' ? ' servers' : ' nodes') + ' read.</strong> The switches above now match.</p><ul class="paste-list">' +
          res.items.map(function (it) {
            return '<li><strong>' + esc(it.name) + '</strong>: ' + (it.maps.length ? it.maps.map(function (m) { return esc(m.name); }).join(', ') : 'not recognised. Treat it as able to do anything until you know.') +
              it.notes.map(function (n) { return '<br><span class="paste-note">' + esc(n) + '</span>'; }).join('') + '</li>';
          }).join('') + '</ul>' + res.warnings.map(function (w) { return '<p class="paste-note">' + esc(w) + '</p>'; }).join('');
        paint();
        consoleEl.querySelector('.lamps-bar').scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    });
    reportEl.addEventListener('click', function (e) {
      var r = mountFull.last, t = e.target;
      var cut = t.closest('[data-cut]');
      if (cut) {
        var c = r.cuts[+cut.getAttribute('data-cut')];
        if (c.patch.approval) state.approval = true;
        else if (c.patch.ids) c.patch.ids.forEach(function (id) { delete state.levels[id]; });
        else if (c.patch.level) state.levels[c.patch.id] = c.patch.level; else delete state.levels[c.patch.id];
        paint(); SD.toast('Applied. Look at the lamps.');
        if (window.matchMedia && window.matchMedia('(max-width:980px)').matches) consoleEl.scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      }
      if (t.id === 'rec-copy') SD.copy(recordText(r), 'Record copied');
      if (t.id === 'rec-link') SD.copy('https://shielddeskhq.com/lamps/#' + L.encode(state), 'Link copied');
      if (t.id === 'rec-print') SD.print('<h1>Three-Lamp Test record</h1><pre>' + esc(recordText(r)) + '</pre><p>Signature ______________________ Date ____________</p>');
    });
    reportEl.addEventListener('input', function () { SD.store.set('lamps_meta', { name: nameEl.value, who: whoEl.value }); });
    window.addEventListener('hashchange', function () { var s = L.decode(location.hash); if (s && L.encode(s) !== L.encode(state)) { state = s; paint(); } });
    paint(true);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var hero = document.getElementById('lamps-hero');
    if (hero) mountHero(hero);
    var full = document.getElementById('lamps-console'), rep = document.getElementById('lamps-report');
    if (full && rep) mountFull(full, rep);
  });
})();
