/* ShieldDesk shared page behaviour: menu, copy, toast, storage, print. */
(function () {
  'use strict';
  var meta = function (name) { var m = document.querySelector('meta[name="' + name + '"]'); return m ? m.getAttribute('content') : ''; };
  var SD = window.SD = window.SD || {};
  SD.root = meta('sd:root') || '/';
  SD.preview = meta('sd:preview') === '1';

  /* link to another page of the site, in the real site or in the preview */
  SD.href = function (path) {
    var frag = '';
    var i = path.indexOf('#');
    if (i >= 0) { frag = path.slice(i); path = path.slice(0, i); }
    if (!SD.preview) return SD.root + path + frag;
    return SD.root + path + ((path === '' || /\/$/.test(path)) ? 'index.html' : '') + frag;
  };

  SD.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  SD.store = {
    get: function (key, fallback) { try { var v = localStorage.getItem('sd_' + key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } },
    set: function (key, value) { try { localStorage.setItem('sd_' + key, JSON.stringify(value)); } catch (e) { /* private mode: carry on */ } }
  };

  var toastTimer;
  SD.toast = function (msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.setAttribute('data-show', '1');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.removeAttribute('data-show'); }, 2200);
  };

  /* must be called from a click handler */
  SD.copy = function (text, okMsg) {
    var done = function () { SD.toast(okMsg || 'Copied'); };
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '-1000px';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { SD.toast('Could not copy. Select the text and copy it by hand.'); }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  };

  /* print one block of HTML as a clean page (the real site only) */
  SD.print = function (html) {
    var area = document.getElementById('print-area');
    if (!area) return;
    area.innerHTML = html;
    document.body.classList.add('printing');
    var cleanup = function () { document.body.classList.remove('printing'); window.removeEventListener('afterprint', cleanup); };
    window.addEventListener('afterprint', cleanup);
    window.print();
  };

  /* save a text file (the real site only) */
  SD.download = function (name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  /* things that cannot work inside the preview build are hidden there, and the other way round */
  SD.applyMode = function (root) {
    [].forEach.call(root.querySelectorAll(SD.preview ? '[data-live-only]' : '[data-preview-only]'), function (el) { el.hidden = true; });
  };

  /* send a Netlify form without leaving the page (the real site only) */
  SD.sendForm = function (form, note, okMsg) {
    if (SD.preview) { note.textContent = 'This form works on shielddeskhq.com. The preview cannot send it.'; return; }
    var body = [], els = form.elements;
    for (var i = 0; i < els.length; i++) if (els[i].name && (els[i].type !== 'checkbox' || els[i].checked)) body.push(encodeURIComponent(els[i].name) + '=' + encodeURIComponent(els[i].value));
    var btn = form.querySelector('[type="submit"]');
    if (btn) btn.disabled = true;
    note.textContent = 'Sending.';
    fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.join('&') })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); note.textContent = okMsg; form.reset(); })
      .catch(function () { note.textContent = 'That did not go through. Try again in a minute.'; if (btn) btn.disabled = false; });
  };

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.querySelector('.nav-toggle'), panel = document.getElementById('nav-panel');
    if (btn && panel) btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      btn.setAttribute('aria-label', open ? 'Open menu' : 'Close menu');
      panel.hidden = open;
    });
    var current = meta('sd:nav');
    if (current) [].forEach.call(document.querySelectorAll('[data-nav="' + current + '"]'), function (a) { a.setAttribute('aria-current', 'page'); });
    SD.applyMode(document);
    [].forEach.call(document.querySelectorAll('form[data-sd-form]'), function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!f.checkValidity()) { f.reportValidity(); return; }
        SD.sendForm(f, f.querySelector('.form-note'), f.getAttribute('data-ok'));
      });
    });
    /* links like #early-tax open the early-access form with that plan chosen */
    var plan = document.getElementById('early-plan');
    var pick = function () {
      var m = /^#early-([a-z]+)$/.exec(location.hash);
      if (!m || !plan) return;
      plan.value = m[1];
      document.getElementById('early').scrollIntoView();
    };
    if (plan) { window.addEventListener('hashchange', pick); pick(); }
  });
})();
