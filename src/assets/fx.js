/* ShieldDesk motion: header, scroll progress, reveal on scroll, counters, cursor glow.
   Everything here is decoration. The pages work the same with this file missing. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  document.addEventListener('DOMContentLoaded', function () {
    var head = document.querySelector('.site-head'), bar = document.querySelector('.scroll-bar i');
    var last = window.scrollY, ticking = false;

    /* the header steps aside on the way down and returns on the way up */
    function onScroll() {
      var y = window.scrollY, menuOpen = !!document.querySelector('.nav-toggle[aria-expanded="true"]');
      var inHead = head && head.contains(document.activeElement);
      if (y < 140 || menuOpen || inHead) root.classList.remove('head-up');
      else if (y > last + 6) root.classList.add('head-up');
      else if (y < last - 6) root.classList.remove('head-up');
      root.classList.toggle('is-scrolled', y > 8);
      if (bar) {
        var h = root.scrollHeight - window.innerHeight;
        bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')';
      }
      last = y; ticking = false;
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();

    /* counters */
    function count(el) {
      var to = +el.getAttribute('data-count'), t0 = 0, dur = 1300;
      if (reduce || !to) { el.textContent = to.toLocaleString('en-US'); return; }
      function step(t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(to * e).toLocaleString('en-US');
        if (p < 1) requestAnimationFrame(step);
      }
      el.textContent = '0';
      requestAnimationFrame(step);
    }

    /* things below the fold arrive as you reach them; what is already on screen is left alone */
    if (!reduce && 'IntersectionObserver' in window) {
      var vh = window.innerHeight;
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-in');
          [].forEach.call(e.target.querySelectorAll('[data-count]'), count);
          if (e.target.hasAttribute('data-count')) count(e.target);
          io.unobserve(e.target);
        });
      }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
      var sel = '.sec-head,.cell,.stat,.tiles > li,.cols3 > *,.plan,.teaser li,.case,.disc,.defs > div,.steps3 li,.annot,.files,.path,.cta,.tbl-wrap,.prose,.qlist,.meter,.ticker';
      [].forEach.call(document.querySelectorAll(sel), function (el) {
        if (el.closest('.console,.report,.doc,#lab-out') || (el.parentElement && el.parentElement.closest('.reveal'))) return;
        if (el.getBoundingClientRect().top < vh * 0.94) return;
        var i = [].indexOf.call(el.parentNode.children, el);
        el.style.setProperty('--d', Math.min(i, 5) * 80 + 'ms');
        el.classList.add('reveal');
        io.observe(el);
      });
    } else {
      [].forEach.call(document.querySelectorAll('[data-count]'), function (el) { el.textContent = (+el.getAttribute('data-count')).toLocaleString('en-US'); });
    }

    /* the numbers in the hero count up once, as the page settles */
    [].forEach.call(document.querySelectorAll('.hero [data-count]'), function (el) { setTimeout(function () { count(el); }, reduce ? 0 : 650); });

    /* a soft light follows the pointer across cards */
    if (window.matchMedia && window.matchMedia('(hover:hover)').matches) {
      var pending = null;
      document.addEventListener('pointermove', function (e) {
        if (pending) return;
        pending = requestAnimationFrame(function () {
          pending = null;
          var c = e.target && e.target.closest ? e.target.closest('.cell,.card') : null;
          if (!c) return;
          var r = c.getBoundingClientRect();
          c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
          c.style.setProperty('--my', (e.clientY - r.top) + 'px');
        });
      }, { passive: true });
    }

    /* the verdict blinks once when it changes */
    if (!reduce && 'MutationObserver' in window) {
      var mo = new MutationObserver(function (list) {
        list.forEach(function (m) {
          var t = m.target;
          t.classList.remove('is-changed');
          void t.offsetWidth;
          t.classList.add('is-changed');
        });
      });
      [].forEach.call(document.querySelectorAll('.ticket'), function (t) { mo.observe(t, { attributes: true, attributeFilter: ['data-level'] }); });
    }
  });
})();
