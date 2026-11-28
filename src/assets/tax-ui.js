/* ShieldDesk for tax offices: the Security Six checklist and the written plan (WISP) builder.
   Everything is kept in this browser. Nothing is uploaded. */
(function () {
  'use strict';
  var SD = window.SD, esc = SD.esc, L = window.SDLamps;
  var $ = function (s) { return document.querySelector(s); };
  var fmt = function (d) { return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }); };
  var today = function () { return fmt(new Date()); };
  var inDays = function (n) { return fmt(new Date(Date.now() + n * 864e5)); };

  var Q = [
    { id: 'av', six: 1, w: 10, t: 'Antivirus or EDR runs on every computer', h: 'Including seasonal and home laptops.', pf: 'Screenshot or export from your antivirus console listing every computer as protected.' },
    { id: 'fw', six: 1, w: 8, t: 'The firewall is on for every computer and the office router', h: '', pf: 'Screenshot of the firewall setting on each computer and of your router admin page.' },
    { id: 'mfa', six: 1, w: 14, t: 'MFA is on for tax software, email and cloud storage', h: 'App or key based, not only text messages.', pf: 'Screenshot of the MFA settings in your tax software, email admin and cloud storage.' },
    { id: 'backup', six: 1, w: 10, t: 'Client data is backed up, and a restore was tested', h: 'Keep one copy offline or immutable.', pf: 'Backup report plus a dated note of your last successful restore test.' },
    { id: 'enc', six: 1, w: 10, t: 'Every drive with client data is encrypted', h: 'BitLocker on Windows, FileVault on Mac.', pf: 'Screenshot showing BitLocker or FileVault turned on for each computer.' },
    { id: 'vpn', six: 1, w: 6, t: 'Remote work goes through a VPN or a secure remote tool', h: 'Answer Yes if nobody works remotely.', pf: 'Name of your VPN or remote tool and who has access, or a note that nobody works remotely.' },
    { id: 'qi', six: 0, w: 10, t: 'One named person is in charge of security', h: 'The rule calls this the qualified individual.', pf: 'The signed plan naming this person, with the date they took the role.' },
    { id: 'train', six: 0, w: 10, t: 'Everyone with client data had security training this year', h: 'Keep attendance records.', pf: 'Training certificates or a dated attendance sheet signed by each person.' },
    { id: 'vend', six: 0, w: 8, t: 'You have a list of vendors that touch client data', h: 'Tax software, e-sign, cloud storage, IT help.', pf: 'A vendor list with each contract or security page saved.' },
    { id: 'dmarc', six: 0, w: 6, t: 'Your email domain is protected from spoofing', h: '', pf: 'Your ShieldDesk domain report showing an enforced DMARC policy.' }
  ];
  var SOFT = ['Drake Tax', 'UltraTax CS', 'Lacerte', 'ProSeries', 'ProConnect', 'TaxAct Professional', 'ATX', 'TaxSlayer Pro', 'CCH Axcess', 'TaxWise', 'Other'];
  var PLACES = ['Tax software (cloud or hosted)', 'Office computers', 'Cloud drive (Google Drive, OneDrive, Dropbox)', 'Client portal or e-sign tool', 'Paper files in the office'];

  function mount() {
    var ans = SD.store.get('tax_ans', {}), ev = SD.store.get('tax_ev', {});
    var w = SD.store.get('tax_wisp', { firm: '', qi: '', staff: '', soft: 0, places: [0, 1], small: true, remote: false, vendors: '' });
    var dom = SD.store.get('dom_last', null), lampState = SD.store.get('lamps', null), lampAt = SD.store.get('lamps_at', '');
    var lamp = lampState && lampAt && L ? L.evaluate(lampState) : null;

    /* the domain report answers the last question by itself */
    if (dom) {
      var ok = dom.spoof === 'off';
      ans.dmarc = ok ? 'y' : 'n';
      if (ok) ev.dmarc = dom.date; else delete ev.dmarc;
    }
    var save = function () { SD.store.set('tax_ans', ans); SD.store.set('tax_ev', ev); };
    var status = function (id) { return ans[id] === 'y' ? (ev[id] ? 'In place (proof on file ' + ev[id] + ')' : 'In place') : 'Planned: to be completed by ' + inDays(30); };

    function renderQ() {
      $('#qlist').innerHTML = Q.map(function (q) {
        var hint = q.id === 'dmarc' ? (dom ? 'Filled in from your domain report for ' + dom.domain + ', ' + dom.date + '.' : 'Run the domain report and this fills itself in.') : q.h;
        return '<div class="q"><div class="q-text"><strong>' + esc(q.t) + '</strong><span><span class="q-src">' + (q.six ? 'Security Six.' : 'Safeguards Rule.') + '</span> ' + esc(hint) + '</span></div>' +
          '<div class="choice" role="group" aria-label="' + esc(q.t) + '" data-q="' + q.id + '">' + [['y', 'Yes'], ['n', 'No'], ['u', 'Not sure']].map(function (c) {
            return '<button type="button" data-v="' + c[0] + '" aria-pressed="' + (ans[q.id] === c[0]) + '">' + c[1] + '</button>';
          }).join('') + '</div>' +
          (ans[q.id] === 'y' ? '<div class="proof"><span>' + esc(q.pf) + '</span><button type="button" class="btn btn--small' + (ev[q.id] ? '' : ' btn--ghost') + '" data-ev="' + q.id + '" aria-pressed="' + !!ev[q.id] + '">' + (ev[q.id] ? 'Proof saved ' + esc(ev[q.id]) : 'Mark proof saved') + '</button></div>' : '') + '</div>';
      }).join('');
      var total = Q.reduce(function (a, q) { return a + q.w; }, 0);
      var got = Q.reduce(function (a, q) { return a + (ans[q.id] === 'y' ? (ev[q.id] ? q.w : q.w / 2) : 0); }, 0);
      var score = Math.round(got / total * 100), answered = Q.filter(function (q) { return ans[q.id]; }).length;
      $('#r-score').textContent = score;
      $('#r-bar').style.width = score + '%';
      $('#q-count').textContent = answered + ' of ' + Q.length + ' answered. Saved on this device only.';
      var gaps = Q.filter(function (q) { return ans[q.id] && ans[q.id] !== 'y'; }).sort(function (a, b) { return (b.six - a.six) || (b.w - a.w); }).map(function (q) { return esc(q.t); });
      var noproof = Q.filter(function (q) { return ans[q.id] === 'y' && !ev[q.id]; }).map(function (q) { return '<strong>Needs proof:</strong> ' + esc(q.t); });
      var all = gaps.concat(noproof);
      $('#r-gaps').innerHTML = !answered ? '<li>Answer the questions to see your gaps.</li>' : all.length ? all.slice(0, 5).map(function (x) { return '<li>' + x + '</li>'; }).join('') : '<li>Every safeguard is a proven yes. Your plan matches your office.</li>';
    }

    function renderChecks() {
      var d = dom ? '<strong>Domain report:</strong> ' + esc(dom.domain) + ', grade ' + esc(dom.grade) + ', ' + (dom.spoof === 'off' ? 'protected from spoofing' : dom.spoof === 'maybe' ? 'partly protected from spoofing' : 'open to spoofing') + ' (' + esc(dom.date) + '). <a href="' + SD.href('domain/') + '">Run it again</a>'
        : '<strong>Domain report:</strong> not run yet. <a href="' + SD.href('domain/') + '">Check your email domain</a>';
      var l = lamp ? '<strong>AI assistant check:</strong> ' + esc(lamp.title) + ' (' + esc(lampAt) + '). <a href="' + SD.href('lamps/') + '">Open the test</a>'
        : '<strong>AI assistant check:</strong> not run yet. <a href="' + SD.href('lamps/') + '">Run the Three-Lamp Test</a>';
      var v = dom && dom.vendors && dom.vendors.length ? '<p><button type="button" class="btn btn--small btn--ghost" id="w-vendors-fill">Add the ' + dom.vendors.length + ' services from your domain report to the vendor list</button></p>' : '';
      $('#w-checks').innerHTML = '<h3>Your two check results</h3><p>' + d + '</p><p>' + l + '</p>' + v + '<p class="small">Both results are read from this browser and written into the plan. Run a check, then come back to this page.</p>';
    }

    function renderPlan() {
      var f = esc(w.firm || '[Firm name]'), qi = esc(w.qi || '[Qualified individual]'), n = esc(w.staff || '[number]'), soft = esc(SOFT[w.soft] || 'Other');
      var places = w.places.map(function (i) { return PLACES[i]; });
      var vendors = (w.vendors || SOFT[w.soft] + ', email provider').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      var safe = [['mfa', 'Multi-factor authentication on tax software, email and cloud storage'], ['av', 'Antivirus or EDR on every computer'], ['fw', 'Firewalls on every computer and the office router'],
        ['enc', 'Full-disk encryption on every device holding client data'], ['backup', 'Backups with an offline or immutable copy and a tested restore'],
        ['vpn', 'Secure remote access' + (w.remote ? ' through a VPN or approved remote tool' : ' (no remote work at this time)')], ['dmarc', 'Email authentication (SPF, DKIM, DMARC) to stop spoofing of our domain']];
      var ai = 'Staff use only AI tools approved by the qualified individual, signed in with business accounts. Taxpayer information is never entered into personal or free AI accounts, and a person reviews all AI output before it is used for a client. ';
      if (lamp) {
        var conns = L.data.CONNECTIONS.filter(function (c) { return L.levelOf(lampState, c.id); }).map(function (c) { return c.name + ' (' + c.levels[L.levelOf(lampState, c.id)].label.toLowerCase() + ')'; });
        ai += 'The connections of the office AI assistant were reviewed on ' + esc(lampAt) + ' with the ShieldDesk Three-Lamp Test. Result: ' + esc(lamp.title) + ' ' + (conns.length ? 'Connected: ' + esc(conns.join(', ')) + '. ' : 'Nothing is connected. ') +
          'The assistant ' + (lampState.approval ? 'asks a person before it sends, posts or pays. ' : 'is not set to ask before it acts. ') + 'The review is repeated every quarter and whenever a connection is added.';
      } else ai += 'Before any AI assistant is connected to email, files or client records, the qualified individual reviews what it can read, what outsiders can put in front of it, and how it could send data out.';
      $('#policy').innerHTML = '<h3>' + f + ' Written Information Security Plan</h3><p class="doc-meta">Version 1. Effective ' + today() + '. Review due ' + inDays(365) + '.</p>' +
        '<h4>1. Purpose and scope</h4><p>This plan protects the confidentiality, integrity and availability of client information collected by ' + f + ' while preparing tax returns, as required by the FTC Safeguards Rule (16 CFR Part 314) and described in IRS Publications 4557 and 5708. It covers all ' + n + ' people with access to client data, all devices, and all vendors listed below.</p>' +
        '<h4>2. Qualified individual</h4><p>' + qi + ' is responsible for overseeing, carrying out and enforcing this plan, and reports on it to the owner' + (w.small ? '' : ' in writing at least once a year') + '.</p>' +
        '<h4>3. Client information we hold and where</h4><p>Names, addresses, Social Security numbers, dates of birth, income records, bank account details and copies of identity documents.</p><ul>' + (places.length ? places.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') : '<li>[List where client files are stored]</li>') + '</ul><p>Primary tax software: ' + soft + '.</p>' +
        '<h4>4. Risk assessment</h4><p>Main risks: phishing and impersonation of the IRS or clients, stolen passwords, ransomware, lost or stolen devices, vendor breaches, and AI tools that are tricked into disclosing data.' + (w.small ? ' As an office with fewer than 5,000 clients on file, the risk assessment is kept in this summary form.' : ' A written risk assessment with criteria for rating each risk is kept as an attachment to this plan.') + '</p>' +
        '<h4>5. Safeguards</h4><ul>' + safe.map(function (s) { return '<li><strong>' + esc(s[1]) + '.</strong> ' + esc(status(s[0])) + '</li>'; }).join('') +
        '<li><strong>Access control.</strong> Each person uses their own login and sees only the client data their role needs. Access is removed the day someone leaves.</li>' +
        '<li><strong>AI tools.</strong> ' + ai + '</li>' +
        '<li><strong>Disposal.</strong> Client records are securely deleted or shredded no later than two years after last use, unless law or business needs require keeping them longer.</li></ul>' +
        '<h4>6. Staff training</h4><p>Everyone with access to client data completes security awareness training at least once a year, covering phishing, passwords, AI tools and this plan. Status: ' + esc(status('train')) + '.</p>' +
        '<h4>7. Service providers</h4><p>We choose vendors that can protect client data, require it in our agreements, and review them yearly. Status: ' + esc(status('vend')) + '.</p><ul>' + vendors.map(function (v) { return '<li>' + esc(v) + '</li>'; }).join('') + '</ul>' +
        '<h4>8. Incident response</h4><ol><li>Disconnect affected devices from the network. Do not turn them off.</li><li>Call the qualified individual, then IT support.</li><li>Report data theft to the IRS through the local Stakeholder Liaison and to the state tax agency.</li><li>If information on 500 or more clients is affected, notify the FTC within 30 days of discovery, and notify clients as state law requires.</li><li>Record what happened, what was done, and what will change.</li></ol>' +
        '<h4>9. Monitoring, testing and updates</h4><p>The qualified individual reviews this plan at least once a year, before PTIN renewal, and whenever the office, staff, software, AI tools or vendors change. Email security is re-checked monthly.</p>' +
        '<p class="doc-meta">Approved by ____________________ Title ____________ Date __________</p><p class="doc-meta">Prepared with ShieldDesk, shielddeskhq.com. A starting draft based on public FTC and IRS guidance, not legal advice.</p>';
    }

    /* form */
    $('#w-soft').innerHTML = SOFT.map(function (s, i) { return '<option value="' + i + '">' + esc(s) + '</option>'; }).join('');
    $('#w-places').insertAdjacentHTML('beforeend', PLACES.map(function (s, i) { return '<label class="tick"><input type="checkbox" data-place="' + i + '"><span>' + esc(s) + '</span></label>'; }).join(''));
    function fillForm() {
      $('#w-firm').value = w.firm; $('#w-qi').value = w.qi; $('#w-staff').value = w.staff; $('#w-soft').value = String(w.soft);
      $('#w-small').checked = !!w.small; $('#w-remote').checked = !!w.remote; $('#w-vendors').value = w.vendors;
      [].forEach.call(document.querySelectorAll('[data-place]'), function (el) { el.checked = w.places.indexOf(+el.getAttribute('data-place')) >= 0; });
    }
    function readForm() {
      w = { firm: $('#w-firm').value.trim(), qi: $('#w-qi').value.trim(), staff: $('#w-staff').value.trim(), soft: +$('#w-soft').value,
        places: [].map.call(document.querySelectorAll('[data-place]:checked'), function (el) { return +el.getAttribute('data-place'); }),
        small: $('#w-small').checked, remote: $('#w-remote').checked, vendors: $('#w-vendors').value };
      SD.store.set('tax_wisp', w);
      var hid = $('#rem-firm'); if (hid) hid.value = w.firm;
      renderPlan();
    }
    $('#w-form').addEventListener('input', readForm);
    $('#w-form').addEventListener('submit', function (e) { e.preventDefault(); });

    $('#qlist').addEventListener('click', function (e) {
      var pb = e.target.closest('button[data-ev]');
      if (pb) { var pid = pb.getAttribute('data-ev'); if (ev[pid]) delete ev[pid]; else ev[pid] = today(); save(); renderQ(); renderPlan(); return; }
      var b = e.target.closest('button[data-v]');
      if (!b) return;
      var id = b.parentElement.getAttribute('data-q');
      ans[id] = b.getAttribute('data-v');
      if (ans[id] !== 'y') delete ev[id];
      save(); renderQ(); renderPlan();
      var again = document.querySelector('[data-q="' + id + '"] [data-v="' + ans[id] + '"]'); if (again) again.focus();
    });
    document.addEventListener('click', function (e) {
      if (e.target.id === 'w-copy') SD.copy($('#policy').innerText, 'Plan copied');
      if (e.target.id === 'w-print') SD.print($('#policy').innerHTML);
      if (e.target.id === 'w-vendors-fill') {
        var have = $('#w-vendors').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        dom.vendors.forEach(function (v) { if (have.indexOf(v) < 0) have.push(v); });
        $('#w-vendors').value = have.join(', ');
        readForm(); SD.toast('Vendor list updated');
      }
    });

    save(); fillForm(); renderQ(); renderChecks(); renderPlan();
    var hid = $('#rem-firm'); if (hid) hid.value = w.firm;
  }

  document.addEventListener('DOMContentLoaded', function () { if (document.getElementById('qlist')) mount(); });
})();
