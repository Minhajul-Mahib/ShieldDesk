/* Page-to-page transitions are a nicety. When the browser skips one, it rejects a promise
   nobody is waiting on: mark those as handled so the console stays clean. Loaded in the head
   so it is in place before the first paint. */
(function () {
  'use strict';
  function quiet(e) {
    var t = e && e.viewTransition;
    if (!t) return;
    ['ready', 'finished', 'updateCallbackDone'].forEach(function (k) { if (t[k] && t[k].catch) t[k].catch(function () {}); });
  }
  window.addEventListener('pagereveal', quiet);
  window.addEventListener('pageswap', quiet);
})();
