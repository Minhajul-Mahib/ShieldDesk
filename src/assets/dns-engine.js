/* ShieldDesk Domain Exposure Report: the engine.
   It asks public DNS (over HTTPS, straight from the visitor's browser) what any stranger
   can ask, and explains the answers. No server of ours is involved. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dns-data.js'));
  else root.SDDns = factory(root.SDDnsData);
})(typeof self !== 'undefined' ? self : this, function (F) {
  'use strict';

  var T = { A: 1, NS: 2, CNAME: 5, SOA: 6, MX: 15, TXT: 16, AAAA: 28, DS: 43, CAA: 257 };

  /* addresses that belong to a host, not to the person typing */
  var SHARED = ['netlify.app', 'github.io', 'vercel.app', 'pages.dev', 'web.app', 'firebaseapp.com', 'herokuapp.com', 'wixsite.com',
    'myshopify.com', 'blogspot.com', 'wordpress.com', 'squarespace.com', 'weebly.com', 'godaddysites.com', 'carrd.co', 'webflow.io',
    'onrender.com', 'fly.dev', 'azurewebsites.net', 'square.site'];
  var FREEMAIL = ['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'yahoo.com', 'ymail.com', 'aol.com',
    'icloud.com', 'me.com', 'mac.com', 'proton.me', 'protonmail.com', 'gmx.com', 'mail.com', 'zoho.com', 'yandex.com', 'comcast.net',
    'verizon.net', 'att.net', 'sbcglobal.net', 'bellsouth.net', 'cox.net', 'charter.net'];

  function endsWithDomain(host, d) { return host === d || host.slice(-(d.length + 1)) === '.' + d; }

  /* ---------- input ---------- */
  function splitDomain(domain) {
    var labels = domain.split('.');
    var two = labels.slice(-2).join('.');
    var n = F.SUFFIX2.indexOf(two) >= 0 ? 3 : 2;
    return { name: labels[labels.length - n] || '', suffix: labels.slice(-(n - 1)).join('.'), depth: n };
  }

  function normalize(input) {
    var s = String(input == null ? '' : input).trim().toLowerCase();
    if (!s) return { error: 'Type a domain, like yourfirm.com.' };
    var fromEmail = false;
    s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').split(/[\/?#]/)[0];
    var at = s.lastIndexOf('@');
    if (at >= 0) { s = s.slice(at + 1); fromEmail = true; }
    s = s.replace(/:\d+$/, '').replace(/\.$/, '');
    try { s = new URL('http://' + s).hostname; } catch (e) { return { error: 'That does not look like a domain. Try something like yourfirm.com.' }; }
    if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(s)) return { error: 'That does not look like a domain. Try something like yourfirm.com.' };
    for (var i = 0; i < SHARED.length; i++) {
      if (endsWithDomain(s, SHARED[i])) return { kind: 'shared', error: 'That address belongs to ' + SHARED[i] + ', which hosts many sites. Email protection is set on a domain you own, like yourfirm.com.' };
    }
    var parts = splitDomain(s), labels = s.split('.');
    if (labels.length < parts.depth) return { error: 'That is a domain ending, not a domain. Add the name in front of it.' };
    var apex = labels.slice(-parts.depth).join('.');
    if (FREEMAIL.indexOf(apex) >= 0) {
      return { kind: 'freemail', error: (fromEmail ? 'That address is at ' : 'That is ') + apex + ', a mailbox provider’s own domain. There is nothing in it you can change, and clients cannot tell your mail from a copy. A domain of your own is the first fix.' };
    }
    return { domain: apex, host: s, trimmed: s !== apex, fromEmail: fromEmail };
  }

  /* ---------- reading answers ---------- */
  function unquote(data) {
    var s = String(data);
    if (s.charAt(0) !== '"') return s;
    var out = '', m, re = /"((?:[^"\\]|\\.)*)"/g;
    while ((m = re.exec(s))) out += m[1].replace(/\\(\d{3})/g, function (_, d) { return String.fromCharCode(+d); }).replace(/\\(.)/g, '$1');
    return out;
  }
  function hostOf(data) { return String(data).trim().toLowerCase().replace(/\.$/, ''); }
  function parseCaa(data) {
    var s = String(data).trim();
    if (s.indexOf('\\#') === 0) {
      var hex = s.split(/\s+/).slice(2).join(''), bytes = [];
      for (var i = 0; i + 1 < hex.length; i += 2) bytes.push(parseInt(hex.substr(i, 2), 16));
      if (bytes.length < 3) return null;
      var tl = bytes[1];
      return { flags: bytes[0], tag: String.fromCharCode.apply(null, bytes.slice(2, 2 + tl)).toLowerCase(), value: String.fromCharCode.apply(null, bytes.slice(2 + tl)) };
    }
    var m = /^(\d+)\s+([a-z0-9]+)\s+"?([^"]*)"?$/i.exec(s);
    return m ? { flags: +m[1], tag: m[2].toLowerCase(), value: m[3] } : null;
  }
  function tags(text) {
    var out = {};
    text.split(';').forEach(function (part) {
      var i = part.indexOf('=');
      if (i < 0) return;
      var k = part.slice(0, i).trim().toLowerCase();
      if (k && !(k in out)) out[k] = part.slice(i + 1).trim();
    });
    return out;
  }
  function match(list, host) { for (var i = 0; i < list.length; i++) if (list[i].re.test(host)) return list[i]; return null; }

  /* ---------- asking ---------- */
  function makeResolver(opts) {
    opts = opts || {};
    var g = typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : {});
    var f = opts.fetch || (typeof g.fetch === 'function' ? g.fetch.bind(g) : null);
    var endpoints = opts.endpoints || [
      { url: 'https://cloudflare-dns.com/dns-query', headers: { accept: 'application/dns-json' } },
      { url: 'https://dns.google/resolve', headers: {} }
    ];
    var timeout = opts.timeout || 6000, cache = {}, turn = 0, stats = { queries: 0, failed: 0 };
    function ask(ep, name, type) {
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, timeout);
      var stop = function () { clearTimeout(timer); };
      return f(ep.url + '?name=' + encodeURIComponent(name) + '&type=' + type, { headers: ep.headers, signal: ctl ? ctl.signal : undefined, credentials: 'omit', referrerPolicy: 'no-referrer' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          stop();
          if (typeof j.Status !== 'number') throw new Error('Unexpected answer');
          return { status: j.Status, answers: (j.Answer || []).map(function (a) { return { name: hostOf(a.name || ''), type: a.type, data: a.data }; }) };
        }, function (e) { stop(); throw e; });
    }
    function resolve(name, type) {
      var key = name + ' ' + type;
      if (cache[key]) return cache[key];
      if (!f) return Promise.resolve({ status: -1, answers: [], failed: true });
      var first = endpoints[turn % endpoints.length], second = endpoints[(turn + 1) % endpoints.length];
      turn++; stats.queries++;
      return (cache[key] = ask(first, name, type).catch(function () { return ask(second, name, type); })
        .catch(function () { stats.failed++; return { status: -1, answers: [], failed: true }; }));
    }
    resolve.stats = stats;
    return resolve;
  }

  /* A resolver that answers from a fixed table: for the sample report and for tests.
     zone: { 'name TYPE': [data, ...] | [[TYPE, data], ...] | { status: 3, answers: [[TYPE, data]] } } */
  function canned(zone) {
    var names = Object.keys(zone).map(function (k) { return k.split(' ')[0]; });
    function known(name) { for (var i = 0; i < names.length; i++) if (names[i] === name || names[i].slice(-(name.length + 1)) === '.' + name) return true; return false; }
    var byNum = {}; Object.keys(T).forEach(function (k) { byNum[T[k]] = k; });
    var resolve = function (name, type) {
      resolve.stats.queries++;
      var hit = zone[name + ' ' + byNum[type]];
      if (!hit) return Promise.resolve({ status: known(name) ? 0 : 3, answers: [] });
      var status = 0, list = hit;
      if (!Array.isArray(hit)) { status = hit.status; list = hit.answers || []; }
      return Promise.resolve({ status: status, answers: list.map(function (a) { return Array.isArray(a) ? { name: name, type: T[a[0]], data: a[1] } : { name: name, type: type, data: a }; }) });
    };
    resolve.stats = { queries: 0, failed: 0 };
    return resolve;
  }

  function pool(items, limit, fn) {
    var i = 0, out = new Array(items.length);
    function next() { if (i >= items.length) return Promise.resolve(); var k = i++; return Promise.resolve(fn(items[k], k)).then(function (v) { out[k] = v; return next(); }); }
    var runners = [];
    for (var n = 0; n < Math.min(limit, items.length); n++) runners.push(next());
    return Promise.all(runners).then(function () { return out; });
  }

  /* ---------- SPF ---------- */
  function parseSpf(text) {
    var out = { text: text, all: null, includes: [], redirect: null, own: 0, ptr: false, ips: 0, unknown: [] };
    text.split(/\s+/).slice(1).forEach(function (term) {
      if (!term) return;
      var q = /^[+\-~?]/.test(term) ? term.charAt(0) : '+', body = (q === term.charAt(0) ? term.slice(1) : term).toLowerCase();
      if (body === 'all') out.all = q;
      else if (body.indexOf('include:') === 0) { out.includes.push(body.slice(8)); out.own++; }
      else if (body.indexOf('redirect=') === 0) { out.redirect = body.slice(9); out.own++; }
      else if (/^(a|mx)([:\/]|$)/.test(body)) out.own++;
      else if (/^ptr([:]|$)/.test(body)) { out.own++; out.ptr = true; }
      else if (body.indexOf('exists:') === 0) out.own++;
      else if (/^ip[46]:/.test(body)) out.ips++;
      else if (!/^(exp|ra|rp|rr)=/.test(body)) out.unknown.push(term);
    });
    return out;
  }
  function spfOf(texts) { return texts.filter(function (t) { return /^v=spf1(\s|$)/i.test(t); }); }

  /* count the DNS lookups a receiver must make, following includes */
  function spfWalk(spf, ask, state, depth) {
    var total = spf.own, nextNames = spf.includes.slice();
    if (spf.redirect) nextNames.push(spf.redirect);
    if (depth > 5) return Promise.resolve({ lookups: total, all: spf.all });
    var all = spf.all;
    return nextNames.reduce(function (chain, name) {
      return chain.then(function () {
        if (state.seen[name] || state.fetched >= 24) return;
        state.seen[name] = 1; state.fetched++;
        return ask(name, 'TXT').then(function (r) {
          var recs = spfOf(r.answers.filter(function (a) { return a.type === T.TXT; }).map(function (a) { return unquote(a.data); }));
          if (!recs.length) { state.broken.push(name); return; }
          var child = parseSpf(recs[0]);
          return spfWalk(child, ask, state, depth + 1).then(function (sub) {
            total += sub.lookups;
            if (name === spf.redirect && !all) all = sub.all;
          });
        });
      });
    }, Promise.resolve()).then(function () { return { lookups: total, all: all }; });
  }

  /* ---------- lookalike names ---------- */
  var TWINS = [['o', '0'], ['0', 'o'], ['l', '1'], ['1', 'l'], ['i', 'l'], ['l', 'i'], ['i', '1'], ['m', 'rn'], ['rn', 'm'], ['w', 'vv'], ['vv', 'w'],
    ['s', '5'], ['g', 'q'], ['q', 'g'], ['u', 'v'], ['v', 'u'], ['c', 'k'], ['k', 'c'], ['d', 'cl'], ['cl', 'd'], ['e', '3'], ['a', '4'], ['b', 'd'], ['n', 'm']];
  var KIND_WORD = { tld: 'different ending', twin: 'look-alike character', drop: 'one letter missing', swap: 'two letters swapped', 'double': 'one letter doubled', extra: 'extra word', hyphen: 'added hyphen' };

  function spread(arr, cap) {
    if (arr.length <= cap) return arr;
    var out = [], step = arr.length / cap;
    for (var i = 0; i < cap; i++) out.push(arr[Math.floor(i * step)]);
    return out;
  }
  function lookalikeCandidates(domain, o) {
    o = o || {};
    var parts = splitDomain(domain), name = parts.name, suffix = parts.suffix;
    var tlds = o.tlds || F.LOOK_TLDS, words = o.words || F.LOOK_WORDS, max = o.max || 48;
    var seen = {}, buckets = { tld: [], twin: [], drop: [], swap: [], 'double': [], extra: [], hyphen: [] };
    seen[domain] = 1;
    function add(n, kind, sfx) {
      var full = n + '.' + (sfx || suffix);
      if (seen[full] || !/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(n) || n.length < 3 || /--/.test(n)) return;
      seen[full] = 1; buckets[kind].push({ domain: full, kind: kind, how: KIND_WORD[kind] });
    }
    var i;
    tlds.forEach(function (t) { if (t !== suffix) add(name, 'tld', t); });
    TWINS.forEach(function (pair) {
      var from = 0, at;
      while ((at = name.indexOf(pair[0], from)) >= 0) { add(name.slice(0, at) + pair[1] + name.slice(at + pair[0].length), 'twin'); from = at + 1; }
    });
    if (name.length >= 5) for (i = 0; i < name.length; i++) add(name.slice(0, i) + name.slice(i + 1), 'drop');
    for (i = 0; i < name.length - 1; i++) if (name.charAt(i) !== name.charAt(i + 1)) add(name.slice(0, i) + name.charAt(i + 1) + name.charAt(i) + name.slice(i + 2), 'swap');
    for (i = 0; i < name.length; i++) if (name.charAt(i) !== '-') add(name.slice(0, i + 1) + name.charAt(i) + name.slice(i + 1), 'double');
    words.forEach(function (w) { add(name + '-' + w, 'extra'); add(name + w, 'extra'); });
    add(/s$/.test(name) ? name.slice(0, -1) : name + 's', 'extra');
    if (name.indexOf('-') < 0) for (i = 2; i < name.length - 1; i++) add(name.slice(0, i) + '-' + name.slice(i), 'hyphen');
    var caps = { tld: 9, twin: 9, drop: 8, swap: 7, 'double': 5, extra: 7, hyphen: 3 }, out = [];
    ['tld', 'twin', 'drop', 'swap', 'double', 'extra', 'hyphen'].forEach(function (k) { out = out.concat(spread(buckets[k], caps[k])); });
    return out.slice(0, max);
  }

  /* ---------- the scan ---------- */
  var AMBIGUOUS_SEL = { s1: 1, s2: 1, k1: 1, k2: 1, k3: 1, cm: 1, pm: 1, mg: 1, sig1: 1, kl: 1 };

  function scan(domain, opts) {
    opts = opts || {};
    var q = opts.resolver || makeResolver(), done = 0, total = 0, failed = 0;
    var now = opts.now || new Date();
    function ask(name, type) {
      total++;
      return q(name, T[type]).then(function (r) {
        done++; if (r.failed) failed++;
        if (opts.onProgress) opts.onProgress(done, total);
        return r;
      });
    }
    function of(r, type) { return r.answers.filter(function (a) { return a.type === T[type]; }); }
    function texts(r) { return of(r, 'TXT').map(function (a) { return unquote(a.data); }); }

    return ask(domain, 'NS').then(function (nsr) {
      if (nsr.failed) return { domain: domain, error: 'network', message: 'The DNS lookups did not get through. Check your connection, or try again in a minute.' };
      if (nsr.status === 3) return { domain: domain, exists: false, scannedAt: now.toISOString(), message: domain + ' is not registered, or has no DNS at all.' };

      var selectors = opts.dkimSelectors || F.DKIM, subNames = opts.subs === false ? [] : F.SUBS;
      var wildLabel = 'sd-check-' + (opts.random || Math.random().toString(36).slice(2, 10));
      var jobs = [
        ['mx', domain, 'MX'], ['txt', domain, 'TXT'], ['dmarc', '_dmarc.' + domain, 'TXT'], ['mta', '_mta-sts.' + domain, 'TXT'],
        ['tls', '_smtp._tls.' + domain, 'TXT'], ['bimi', 'default._bimi.' + domain, 'TXT'], ['caa', domain, 'CAA'], ['ds', domain, 'DS'],
        ['a', domain, 'A'], ['agent', '_agent.' + domain, 'TXT'], ['dk', '_domainkey.' + domain, 'TXT'], ['wild', wildLabel + '.' + domain, 'A']
      ];
      selectors.forEach(function (s) { jobs.push(['dkim:' + s.sel, s.sel + '._domainkey.' + domain, 'TXT']); });
      subNames.forEach(function (s) { jobs.push(['sub:' + s, s + '.' + domain, 'A']); });

      return pool(jobs, opts.concurrency || 10, function (j) { return ask(j[1], j[2]); }).then(function (results) {
        var R = {}; jobs.forEach(function (j, i) { R[j[0]] = results[i]; });
        var rep = { domain: domain, exists: true, scannedAt: now.toISOString() };
        var stack = {}, order = [];
        function note(name, cat, via, evidence) {
          if (!name) return;
          var e = stack[name];
          if (!e) { e = stack[name] = { name: name, cat: cat, via: [], evidence: [] }; order.push(name); }
          if (e.via.indexOf(via) < 0) e.via.push(via);
          if (evidence && e.evidence.indexOf(evidence) < 0) e.evidence.push(evidence);
        }

        /* name servers */
        var nsHosts = of(nsr, 'NS').map(function (a) { return hostOf(a.data); }).sort();
        var nsHit = nsHosts.map(function (h) { return match(F.NS, h); }).filter(Boolean)[0];
        if (nsHit) note(nsHit.name, 'host', 'name servers', nsHosts[0]);

        /* mail routing */
        var mx = of(R.mx, 'MX').map(function (a) {
          var p = String(a.data).trim().split(/\s+/);
          return { pri: +p[0], host: hostOf(p[1] || '') };
        }).sort(function (a, b) { return a.pri - b.pri; });
        var nullMx = mx.length === 1 && (mx[0].host === '' || mx[0].host === '.');
        var usesMail = mx.length > 0 && !nullMx;
        var provider = null, gateway = null;
        mx.forEach(function (m) {
          var hit = match(F.MX, m.host);
          m.vendor = hit ? hit.name : ''; m.kind = hit ? hit.kind : '';
          if (hit && hit.kind === 'provider' && !provider) provider = hit.name;
          if (hit && hit.kind === 'gateway' && !gateway) gateway = hit.name;
          if (hit) note(hit.name, hit.kind === 'gateway' ? 'sec' : 'mail', 'mail routing (MX)', m.host);
        });

        /* TXT at the domain: SPF and ownership tokens */
        var apexTxt = texts(R.txt), spfRecs = spfOf(apexTxt);
        apexTxt.forEach(function (t) {
          for (var i = 0; i < F.TXT.length; i++) {
            var hit = F.TXT[i].re.exec(t);
            if (hit) { note(F.TXT[i].name, F.TXT[i].cat, 'ownership record (TXT)', /^00D/.test(hit[0]) ? '00D…' : hit[0].replace(/[=:_-]+$/, '').slice(0, 40)); break; }
          }
        });
        var spf = { present: spfRecs.length > 0, count: spfRecs.length, record: spfRecs[0] || '', all: null, lookups: 0, includes: [], ptr: false, broken: [] };
        var parsedSpf = spfRecs.length === 1 ? parseSpf(spfRecs[0]) : null;
        if (parsedSpf) {
          spf.includes = parsedSpf.includes; spf.ptr = parsedSpf.ptr; spf.all = parsedSpf.all; spf.redirect = parsedSpf.redirect;
          parsedSpf.includes.concat(parsedSpf.redirect ? [parsedSpf.redirect] : []).forEach(function (inc) {
            for (var i = 0; i < F.SPF.length; i++) if (endsWithDomain(inc, F.SPF[i].m)) { note(F.SPF[i].name, F.SPF[i].cat, 'allowed sender (SPF)', inc); break; }
          });
          if (!provider) {
            if (parsedSpf.includes.indexOf('_spf.google.com') >= 0) provider = 'Google Workspace';
            else if (parsedSpf.includes.indexOf('spf.protection.outlook.com') >= 0) provider = 'Microsoft 365';
          }
        }

        /* DMARC */
        var dmarcRecs = texts(R.dmarc).filter(function (t) { return /^v=DMARC1(\s*;|$)/i.test(t.trim()); });
        var dm = { present: dmarcRecs.length > 0, count: dmarcRecs.length, record: dmarcRecs[0] || '', policy: null, tags: {}, rua: [], obsolete: [], testing: false, partial: false };
        if (dmarcRecs.length === 1) {
          dm.tags = tags(dmarcRecs[0]);
          var p = (dm.tags.p || '').toLowerCase();
          dm.policy = /^(none|quarantine|reject)$/.test(p) ? p : null;
          dm.sp = (dm.tags.sp || '').toLowerCase() || null;
          dm.np = (dm.tags.np || '').toLowerCase() || null;
          dm.testing = (dm.tags.t || '').toLowerCase() === 'y';
          dm.pct = dm.tags.pct != null && dm.tags.pct !== '' ? +dm.tags.pct : null;
          dm.partial = dm.testing || (dm.pct != null && dm.pct < 100);
          ['pct', 'rf', 'ri'].forEach(function (k) { if (k in dm.tags) dm.obsolete.push(k); });
          dm.rua = (dm.tags.rua || '').split(',').map(function (u) { return u.trim().replace(/^mailto:/i, '').replace(/!.*$/, ''); }).filter(Boolean);
          dm.rua.forEach(function (addr) {
            var host = addr.split('@')[1] || '';
            var hit = match(F.RUA, host);
            if (hit) note(hit.name, 'sec', 'receives your DMARC reports', host);
          });
        }

        /* DKIM */
        var dkim = { found: [], tree: R.dk.failed ? 'unknown' : (R.dk.status === 3 ? 'none' : 'exists'), tried: selectors.length, weak: [] };
        selectors.forEach(function (s) {
          var r = R['dkim:' + s.sel], keyTxt = texts(r).filter(function (t) { return /(^|;)\s*p=/i.test(t) || /v=DKIM1/i.test(t); })[0];
          var cname = of(r, 'CNAME').map(function (a) { return hostOf(a.data); }).pop();
          if (!keyTxt && !cname) return;
          var item = { sel: s.sel, vendor: '', target: cname || '', key: !!keyTxt, revoked: false };
          if (keyTxt) {
            var kt = tags(keyTxt), pk = (kt.p || '').replace(/\s+/g, '');
            item.revoked = pk === '';
            if (pk && (kt.k || 'rsa').toLowerCase() === 'rsa' && pk.length < 300) { item.weak = true; dkim.weak.push(s.sel); }
          }
          var viaTarget = cname ? (match(F.WEB, cname) || (/onmicrosoft\.com$/.test(cname) ? { name: 'Microsoft 365' } : null)) : null;
          if (viaTarget) item.vendor = viaTarget.name;
          else if (s.name && !AMBIGUOUS_SEL[s.sel]) item.vendor = s.name;
          if (item.vendor) note(item.vendor, 'mail', 'signing key (DKIM)', s.sel + '._domainkey');
          dkim.found.push(item);
        });
        dkim.ok = dkim.found.some(function (k) { return k.key && !k.revoked; });

        /* transport and extras */
        var mta = texts(R.mta).filter(function (t) { return /^v=STSv1/i.test(t); })[0] || '';
        var tls = texts(R.tls).filter(function (t) { return /^v=TLSRPTv1/i.test(t); })[0] || '';
        var bimi = texts(R.bimi).filter(function (t) { return /^v=BIMI1/i.test(t); })[0] || '';
        var caa = of(R.caa, 'CAA').map(function (a) { return parseCaa(a.data); }).filter(Boolean);
        var issuers = caa.filter(function (c) { return c.tag === 'issue' || c.tag === 'issuewild'; }).map(function (c) { return c.value.split(';')[0].trim(); }).filter(Boolean);
        var dnssec = of(R.ds, 'DS').length > 0;
        var agent = texts(R.agent).filter(function (t) { return /^v=aid1/i.test(t); })[0] || '';
        if (agent) note('Agent discovery record (AID)', 'ai', 'agent record (_agent TXT)', '_agent');

        /* subdomains */
        var wildOn = R.wild.status === 0 && R.wild.answers.length > 0;
        var wildSig = wildOn ? R.wild.answers.map(function (a) { return a.type + ':' + hostOf(a.data); }).sort().join('|') : '';
        var subs = [];
        subNames.forEach(function (s) {
          var r = R['sub:' + s];
          if (r.failed) return;
          var cn = of(r, 'CNAME').map(function (a) { return hostOf(a.data); });
          var sig = r.answers.map(function (a) { return a.type + ':' + hostOf(a.data); }).sort().join('|');
          if (wildOn && sig === wildSig) return;
          if (r.status === 3 && cn.length) { subs.push({ name: s, fqdn: s + '.' + domain, target: cn[cn.length - 1], vendor: (match(F.WEB, cn[cn.length - 1]) || {}).name || '', dangling: true }); return; }
          if (r.status !== 0 || !r.answers.length) return;
          var target = cn.length ? cn[0] : '', hit = null;
          for (var i = 0; i < cn.length && !hit; i++) hit = match(F.WEB, cn[i]);
          if (target && endsWithDomain(target, domain)) { if (!hit) target = ''; }
          subs.push({ name: s, fqdn: s + '.' + domain, target: target, vendor: hit ? hit.name : '', dangling: false });
          if (hit) note(hit.name, hit.cat, 'subdomain', s + '.' + domain);
        });
        var dangling = subs.filter(function (s) { return s.dangling; });

        rep.mail = { usesMail: usesMail, nullMx: nullMx, mx: mx, provider: provider, gateway: gateway, spf: spf, dmarc: dm, dkim: dkim, mtaSts: !!mta, tlsRpt: !!tls, bimi: !!bimi };
        rep.dns = { ns: nsHosts, host: nsHit ? nsHit.name : '', dnssec: dnssec, caa: issuers, hasCaa: caa.length > 0, wildcard: wildOn, website: of(R.a, 'A').length > 0 };
        rep.subs = subs;
        rep.agent = agent;

        var spfJob = parsedSpf ? spfWalk(parsedSpf, ask, { seen: {}, fetched: 0, broken: spf.broken }, 0).then(function (w) { spf.lookups = w.lookups; if (!spf.all) spf.all = w.all; }) : Promise.resolve();

        return spfJob.then(function () {
          if (opts.lookalikes === false) return [];
          var cands = lookalikeCandidates(domain, { tlds: opts.lookTlds, max: opts.maxLookalikes });
          rep.lookChecked = cands.length;
          return pool(cands, opts.concurrency || 10, function (c) {
            return ask(c.domain, 'NS').then(function (r) {
              var ns = of(r, 'NS').map(function (a) { return hostOf(a.data); }).sort();
              if (r.status !== 0 || !ns.length) return null;
              c.sameNs = ns.join('|') === nsHosts.join('|') && nsHosts.length > 0;
              return Promise.all([ask(c.domain, 'MX'), ask(c.domain, 'A')]).then(function (two) {
                var m = of(two[0], 'MX').filter(function (a) { return !/^\d+\s+\.?$/.test(String(a.data).trim()); });
                c.mail = m.length > 0; c.web = of(two[1], 'A').length > 0;
                return c;
              });
            });
          }).then(function (list) { return list.filter(Boolean); });
        }).then(function (looks) {
          rep.lookalikes = looks.sort(function (a, b) { return (b.mail - a.mail) || (a.sameNs - b.sameNs) || a.domain.localeCompare(b.domain); });
          rep.lookSkipped = opts.lookalikes === false;
          rep.stack = order.map(function (n) { return stack[n]; }).filter(function (s) { return !(s.name === 'Google' && stack['Google Workspace']); });
          rep.ai = rep.stack.filter(function (s) { return s.cat === 'ai'; });
          rep.queries = total; rep.failed = failed; rep.partial = failed > 0;
          return explain(rep);
        });
      });
    });
  }

  /* ---------- turning facts into a verdict ---------- */
  function hostLabel(domain, sub) { return sub ? sub + '.' + domain : domain; }

  function upgradeDmarc(dm, policy, domain) {
    var t = dm.tags, parts = ['v=DMARC1', 'p=' + policy];
    if (t.sp && policy !== 'reject') parts.push('sp=' + t.sp);
    parts.push('rua=' + (t.rua || 'mailto:dmarc@' + domain));
    if (t.ruf) parts.push('ruf=' + t.ruf);
    ['adkim', 'aspf', 'fo'].forEach(function (k) { if (t[k]) parts.push(k + '=' + t[k]); });
    return parts.join('; ');
  }

  function explain(rep) {
    var d = rep.domain, m = rep.mail, dm = m.dmarc, spf = m.spf, dk = m.dkim, f = [], fixes = [];
    function add(id, status, title, detail) { f.push({ id: id, status: status, title: title, detail: detail }); }
    function fix(id, title, why, record, steps, effort) { fixes.push({ id: id, title: title, why: why, record: record || null, steps: steps || [], effort: effort || '' }); }
    var mailWord = m.usesMail ? 'mail' : 'mail (this domain does not receive any)';

    /* DMARC */
    var dmarcScore = 0, enforce = 'none';
    if (!dm.present) {
      add('dmarc', 'bad', 'No DMARC record', 'Nothing tells inboxes what to do with a message that fakes your address, so most will deliver it.');
      fix('dmarc', m.usesMail ? 'Publish a DMARC record' : 'Lock the domain with DMARC', m.usesMail ? 'Start in watch mode so nothing breaks. The reports show every service that sends as you. After two to four weeks, move to quarantine, then reject.' : 'This domain sends no mail, so it can refuse everything straight away.',
        { host: '_dmarc', type: 'TXT', value: m.usesMail ? 'v=DMARC1; p=none; rua=mailto:dmarc@' + d : 'v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s' },
        m.usesMail ? ['Add the record at your DNS host.', 'Make sure the dmarc@ mailbox exists, or point rua at a free report reader.', 'Come back in two weeks and tighten the policy.'] : ['Add the record at your DNS host.'], '10 minutes');
    } else if (dm.count > 1) {
      add('dmarc', 'bad', 'More than one DMARC record', 'Receivers ignore DMARC completely when they find ' + dm.count + ' records. Keep one and delete the rest.');
      fix('dmarc', 'Delete the extra DMARC record', 'With two records, receivers act as if you had none.', null, ['Open the TXT records for _dmarc.' + d + '.', 'Keep the one you want and remove the others.'], '5 minutes');
    } else if (!dm.policy) {
      add('dmarc', 'bad', 'The DMARC record has no valid policy', 'It needs p=none, p=quarantine or p=reject. Without one, receivers skip it.');
      fix('dmarc', 'Repair the DMARC policy', 'A record with no policy does nothing.', { host: '_dmarc', type: 'TXT', value: upgradeDmarc(dm, 'none', d) }, [], '5 minutes');
    } else if (dm.policy === 'none') {
      dmarcScore = 10;
      add('dmarc', 'bad', 'DMARC is set to watch only', 'p=none collects reports and blocks nothing. A fake message from your address is still delivered.');
      fix('dmarc', 'Move DMARC from watching to quarantine', 'Once the reports show only your own services, tell inboxes to send fakes to spam. Reject comes after that.',
        { host: '_dmarc', type: 'TXT', value: upgradeDmarc(dm, 'quarantine', d) }, ['Read two weeks of reports first.', 'Fix any service of yours that fails, then change the record.'], '10 minutes, after reading reports');
    } else {
      enforce = dm.partial ? 'partial' : 'full';
      dmarcScore = dm.policy === 'reject' ? 35 : 28;
      if (dm.partial) dmarcScore = Math.round(dmarcScore * 0.7);
      if (dm.policy === 'reject') add('dmarc', dm.partial ? 'warn' : 'good', dm.partial ? 'DMARC rejects only some fakes' : 'DMARC rejects fakes', dm.partial ? 'The policy is reject, but ' + (dm.testing ? 't=y marks it as a test' : 'pct=' + dm.pct + ' applies it to part of the mail') + ', so some fakes still get through.' : 'Inboxes are told to refuse mail that fails the checks. This is the finish line.');
      else add('dmarc', dm.partial ? 'warn' : 'good', dm.partial ? 'DMARC sends only some fakes to spam' : 'DMARC sends fakes to spam', dm.partial ? 'The policy is quarantine, but ' + (dm.testing ? 't=y marks it as a test' : 'pct=' + dm.pct + ' applies it to part of the mail') + '.' : 'p=quarantine is working protection. p=reject is stronger: fakes are refused outright.');
      if (dm.partial) fix('dmarc', 'Apply the DMARC policy to all mail', 'A partial policy lets a share of fakes through.', { host: '_dmarc', type: 'TXT', value: upgradeDmarc(dm, dm.policy, d) }, [], '5 minutes');
      else if (dm.policy === 'quarantine') fix('dmarc', 'Finish the job: move DMARC to reject', 'Quarantine puts fakes in spam, where some people still open them. Reject refuses them.', { host: '_dmarc', type: 'TXT', value: upgradeDmarc(dm, 'reject', d) }, [], '5 minutes');
    }
    if (dm.present && dm.count === 1 && dm.policy) {
      if (!dm.rua.length) { add('dmarc-rua', 'warn', 'DMARC has no report address', 'Without rua= you cannot see who is sending as you, or whether your own mail is failing.'); dmarcScore = Math.max(0, dmarcScore - 3); }
      if (dm.sp === 'none' && dm.policy !== 'none') { add('dmarc-sp', 'warn', 'Subdomains are left open', 'sp=none switches the policy off for names like billing.' + d + '.'); dmarcScore = Math.max(0, dmarcScore - 5); if (enforce === 'full') enforce = 'partial'; }
      if (dm.obsolete.length) add('dmarc-old', 'info', 'Old DMARC tags: ' + dm.obsolete.join(', '), 'The 2026 revision of DMARC (RFC 9989) dropped these. Newer receivers ignore them' + (dm.obsolete.indexOf('pct') >= 0 ? '; t=y is the new way to mark a test.' : '.'));
      if (dm.policy === 'reject' && !dm.np && !dm.partial) add('dmarc-np', 'info', 'Consider np=reject', 'The 2026 revision added np=, a policy for subdomains that do not exist. It costs nothing to add.');
    }

    /* SPF */
    var spfScore = 0;
    if (!spf.present) {
      add('spf', 'bad', 'No SPF record', 'There is no public list of the servers allowed to send ' + mailWord + '.');
      var spfValue = !m.usesMail ? 'v=spf1 -all' : m.provider === 'Google Workspace' ? 'v=spf1 include:_spf.google.com ~all' : m.provider === 'Microsoft 365' ? 'v=spf1 include:spf.protection.outlook.com -all' : 'v=spf1 include:YOUR-MAIL-PROVIDER ~all';
      fix('spf', m.usesMail ? 'Publish an SPF record' : 'Publish an empty SPF record', m.usesMail ? 'SPF lists who may send as you. ' + (m.provider ? 'Your mail is with ' + m.provider + ', so start with theirs and add any newsletter or invoicing service you use.' : 'Ask your mail provider for the exact include: value.') : 'It says nobody sends mail from this domain.',
        { host: '@', type: 'TXT', value: spfValue }, [], '10 minutes');
    } else if (spf.count > 1) {
      add('spf', 'bad', 'More than one SPF record', 'Receivers treat ' + spf.count + ' SPF records as an error and ignore them all. Merge them into one.');
      fix('spf', 'Merge the SPF records into one', 'Two SPF records cancel each other out.', null, ['Copy every include: and ip4: from both records into one record that starts with v=spf1 and ends with a single ~all.', 'Delete the other record.'], '10 minutes');
    } else {
      var a = spf.all;
      if (a === '+') { add('spf', 'bad', 'SPF allows the whole internet', 'The record ends in +all, which approves every server on earth to send as you.'); fix('spf', 'Change +all to ~all', '+all defeats the record.', { host: '@', type: 'TXT', value: spf.record.replace(/\+?all\b/i, '~all') }, [], '5 minutes'); }
      else if (a === '?') { spfScore = 8; add('spf', 'warn', 'SPF gives no opinion', 'The record ends in ?all, which tells receivers nothing about mail from other servers.'); fix('spf', 'Change ?all to ~all', '?all is the same as having no rule.', { host: '@', type: 'TXT', value: spf.record.replace(/\?all\b/i, '~all') }, [], '5 minutes'); }
      else if (!a) { spfScore = 8; add('spf', 'warn', 'SPF has no ending rule', 'Without ~all or -all at the end, mail from unlisted servers is treated as neutral.'); }
      else { spfScore = a === '-' ? 20 : 19; add('spf', 'good', 'SPF lists your senders', (spf.includes.length ? spf.includes.length + ' outside service' + (spf.includes.length === 1 ? '' : 's') + ' allowed. ' : '') + 'Ends in ' + a + 'all.'); }
      if (spf.lookups > 10) { spfScore = Math.min(spfScore, 8); add('spf-lookups', 'bad', 'SPF needs ' + spf.lookups + ' lookups; the limit is 10', 'Receivers stop at ten and treat the record as broken, so real mail can fail. Remove services you no longer use.'); fix('spf-lookups', 'Trim the SPF record below ten lookups', 'Past ten lookups, receivers give up and your real mail can fail.', null, ['Remove include: entries for services you no longer send through.', 'Ask a remaining provider whether a smaller include exists.'], '20 minutes'); }
      else if (spf.lookups >= 9) add('spf-lookups', 'warn', 'SPF is at ' + spf.lookups + ' of 10 lookups', 'One more service and the record breaks.');
      if (spf.ptr) add('spf-ptr', 'warn', 'SPF uses ptr', 'The ptr mechanism is slow and discouraged. Many receivers skip it.');
      if (spf.broken.length) add('spf-broken', 'warn', 'An SPF include leads nowhere', spf.broken.join(', ') + ' has no SPF record of its own. That counts as an error at strict receivers.');
    }

    /* DKIM */
    var dkimScore = 0;
    if (!m.usesMail) dkimScore = 15;
    else if (dk.ok) {
      dkimScore = dk.weak.length ? 11 : 15;
      add('dkim', 'good', 'DKIM signing keys found', 'Published under: ' + dk.found.filter(function (k) { return k.key && !k.revoked; }).map(function (k) { return k.sel; }).join(', ') + '.');
      if (dk.weak.length) add('dkim-weak', 'warn', 'A DKIM key is short', 'The key under ' + dk.weak.join(', ') + ' looks like 1024 bits. Ask the provider to rotate to 2048.');
    } else if (dk.tree === 'none') {
      add('dkim', 'bad', 'No DKIM keys published', 'Nothing exists under _domainkey.' + d + ', so no service signs mail as this domain.');
      fix('dkim', 'Turn on DKIM signing', 'A signature proves a message really came through your provider and was not altered.', null,
        m.provider === 'Google Workspace' ? ['Google Admin console: Apps, Google Workspace, Gmail, Authenticate email.', 'Generate a 2048-bit key, add the TXT record it shows, then press Start authentication.'] :
        m.provider === 'Microsoft 365' ? ['Microsoft Defender portal: Email and collaboration, Policies, Email authentication settings, DKIM.', 'Select the domain, publish the two CNAME records it shows, then switch signing on.'] :
        ['Find “DKIM” or “email authentication” in your mail provider’s settings.', 'Publish the record it gives you and switch signing on.'], '15 minutes');
    } else {
      dkimScore = 8;
      add('dkim', 'info', 'DKIM could not be confirmed', dk.tree === 'exists' ? 'Keys exist under _domainkey, but not under the ' + dk.tried + ' common names this check tries. Each sender picks its own name, so this is not proof of a problem.' : 'The lookup did not complete.');
    }

    /* transport */
    var transport = 0;
    if (!m.usesMail) transport = 8;
    else {
      if (m.mtaSts) { transport += 5; add('mta', 'good', 'MTA-STS is published', 'Other mail servers are told to refuse unencrypted delivery to you. The policy file itself is not checked here.'); }
      else add('mta', 'info', 'No MTA-STS', 'Optional. It stops an attacker on the network from downgrading mail to you into plain text.');
      if (m.tlsRpt) transport += 3;
      else if (m.mtaSts) add('tlsrpt', 'info', 'No TLS reporting address', 'Add a _smtp._tls record to hear about failed encrypted deliveries.');
    }

    /* DNS hygiene */
    var dns = rep.dns, dnssecScore = dns.dnssec ? 8 : 0, caaScore = dns.hasCaa ? 6 : 0;
    if (dns.dnssec) add('dnssec', 'good', 'DNSSEC is on', 'Answers about this domain are signed, so they cannot be quietly swapped in transit.');
    else { add('dnssec', 'info', 'DNSSEC is off', 'Answers about this domain are not signed. At most DNS hosts it is one switch.'); fix('dnssec', 'Switch on DNSSEC', 'Signed answers cannot be forged on the way to the person asking.', null, [dns.host ? 'In ' + dns.host + ', find DNSSEC and enable it.' : 'In your DNS host, find DNSSEC and enable it.', 'If your registrar is a different company, paste the DS record it shows into the registrar.'], '10 minutes'); }
    if (dns.hasCaa) add('caa', 'good', 'CAA limits who can issue certificates', dns.caa.length ? 'Allowed: ' + dns.caa.join(', ') + '.' : 'Issuing is restricted.');
    else add('caa', 'info', 'No CAA record', 'Any certificate authority may issue a certificate for this domain. A CAA record narrows that to the ones you use.');
    var dangling = rep.subs.filter(function (s) { return s.dangling; });
    var dangScore = dangling.length ? 0 : 8;
    dangling.forEach(function (s) {
      add('dangling-' + s.name, 'bad', s.fqdn + ' points at something that no longer exists', 'It is an alias for ' + s.target + ', which has no DNS. If someone else can claim that name at the provider, they can publish their own page on your subdomain.');
    });
    if (dangling.length) fix('dangling', 'Remove the dead alias' + (dangling.length > 1 ? 'es' : ''), 'A dead alias can be claimed by someone else and used to host a page under your name.', null, dangling.map(function (s) { return 'Delete the CNAME for ' + s.fqdn + ' (it points to ' + s.target + '), or recreate the service it pointed to.'; }), '5 minutes');
    if (!m.usesMail && !m.nullMx) fix('nullmx', 'Say plainly that this domain takes no mail', 'A “null MX” record tells senders not to try, and makes fakes easier to spot.', { host: '@', type: 'MX', value: '0 .' }, [], '5 minutes');

    /* score */
    var parts = [
      { id: 'dmarc', label: 'DMARC', got: dmarcScore, max: 35 }, { id: 'spf', label: 'SPF', got: spfScore, max: 20 }, { id: 'dkim', label: 'DKIM', got: dkimScore, max: 15 },
      { id: 'transport', label: 'Encrypted delivery', got: transport, max: 8 }, { id: 'dnssec', label: 'DNSSEC', got: dnssecScore, max: 8 },
      { id: 'caa', label: 'CAA', got: caaScore, max: 6 }, { id: 'dangling', label: 'No dead aliases', got: dangScore, max: 8 }
    ];
    var score = parts.reduce(function (n, p) { return n + p.got; }, 0), cap = null;
    if (!dm.present || dm.count > 1 || !dm.policy) cap = 54; else if (dm.policy === 'none') cap = 62;
    if (cap != null && score > cap) score = cap;
    var grade = score >= 95 ? 'A+' : score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : score >= 40 ? 'D' : 'F';

    /* lamps */
    var spoofState = enforce === 'full' ? 'off' : enforce === 'partial' ? 'maybe' : 'on';
    if (spf.present && spf.count === 1 && spf.all === '+') spoofState = 'on';
    var spoofLine = spoofState === 'on' ? 'Anyone can send email as @' + d + ', and most inboxes will deliver it.' : spoofState === 'maybe' ? 'Some email faking @' + d + ' is stopped, some still gets through.' : 'Email faking @' + d + ' is ' + (dm.policy === 'reject' ? 'refused' : 'sent to spam') + ' by inboxes that check.';
    var named = rep.stack.filter(function (s) { return s.cat !== 'host'; }), ai = rep.ai;
    var toolState = (named.length >= 6 || ai.length) ? 'on' : named.length ? 'maybe' : 'off';
    var toolLine = named.length ? 'A stranger can name ' + named.length + ' service' + (named.length === 1 ? '' : 's') + ' you use' + (ai.length ? ', including ' + ai.length + ' AI tool' + (ai.length === 1 ? '' : 's') : '') + '.' : 'Public DNS names no outside services beyond the basics.';
    var looks = rep.lookalikes || [], hot = looks.filter(function (l) { return l.mail && !l.sameNs; }), cool = looks.filter(function (l) { return !(l.mail && !l.sameNs); });
    var lookState = rep.lookSkipped ? 'off' : hot.length ? 'on' : looks.length ? 'maybe' : 'off';
    var lookLine = rep.lookSkipped ? 'Lookalike names were not checked.' : looks.length ? looks.length + ' of ' + rep.lookChecked + ' lookalike names ' + (looks.length === 1 ? 'is' : 'are') + ' registered' + (hot.length ? '. ' + hot.length + ' can send and receive mail.' : ', none set up for mail.') : 'None of ' + rep.lookChecked + ' lookalike names is registered.';
    rep.lamps = { spoof: { state: spoofState, line: spoofLine }, tools: { state: toolState, line: toolLine }, look: { state: lookState, line: lookLine } };

    var level = spoofState === 'on' ? 'alarm' : (spoofState === 'maybe' || lookState === 'on' || dangling.length) ? 'warn' : 'clear';
    rep.level = level;
    rep.title = spoofState === 'on' ? 'Anyone can send email as you' : spoofState === 'maybe' ? 'Partly protected' : lookState === 'on' ? 'Your address is guarded. Lookalikes are not' : 'Your address is hard to fake';
    rep.tag = level === 'alarm' ? 'Open' : level === 'warn' ? 'Watch' : 'Guarded';
    rep.body = [spoofLine, toolLine, lookLine].join(' ');

    if (looks.length) fix('lookalikes', hot.length ? 'Deal with the lookalike names' : 'Keep an eye on the lookalike names', hot.length ? 'A lookalike with mail set up is what invoice fraud and fake client portals are built on.' : 'A registered lookalike is not proof of bad intent, but it is where an attack would start.', null,
      ['Check whether any of them are yours.', 'Tell staff and clients the exact spelling of your real address.', hot.length ? 'Report an abusive one to its registrar (a WHOIS lookup shows which) and consider registering the closest free spellings yourself.' : 'Consider registering the closest free spellings yourself.'], '15 minutes');
    if (named.length >= 4) fix('stale', 'Clear out ownership records you no longer need', 'Each one tells a stranger which service’s name will look normal in your inbox.', null, ['Go through the list of services below.', 'Delete the TXT record of any you have stopped using. Most services only need the record during setup.'], '15 minutes');

    /* what a stranger learns */
    var by = {}; rep.stack.forEach(function (s) { (by[s.cat] = by[s.cat] || []).push(s.name); });
    var lines = [];
    if (m.provider || m.gateway) lines.push('Mail is hosted by ' + (m.provider || 'a provider hidden behind a filter') + (m.gateway ? ', filtered by ' + m.gateway : '') + '.');
    else if (!m.usesMail) lines.push('The domain does not receive mail.');
    var others = (by.mail || []).filter(function (n) { return n !== m.provider; });
    if (others.length) lines.push('Also sends mail through ' + list(others) + '.');
    if (by.sales) lines.push('Marketing and support run on ' + list(by.sales) + '.');
    if (by.work) lines.push('Staff work in ' + list(by.work) + '.');
    if (by.ai) lines.push('AI tools: ' + list(by.ai) + '.');
    if (by.pay) lines.push('Money moves through ' + list(by.pay) + '.');
    if (by.dev) lines.push('Builds with ' + list(by.dev) + '.');
    if (by.sec) lines.push('Security tools on show: ' + list(by.sec) + '.');
    if (by.host) lines.push('DNS and web: ' + list(by.host) + '.');
    var lures = [];
    rep.stack.forEach(function (s) { var l = lureFor(s); if (l && lures.indexOf(l) < 0) lures.push(l); });
    rep.brief = { lines: lines, lures: lures.slice(0, 6) };

    var rank = { bad: 0, warn: 1, info: 2, good: 3 };
    rep.findings = f.map(function (x, i) { x.i = i; return x; }).sort(function (a, b) { return (rank[a.status] - rank[b.status]) || (a.i - b.i); });
    var fixRank = ['dmarc', 'spf', 'spf-lookups', 'dkim', 'dangling', 'lookalikes', 'nullmx', 'stale', 'dnssec'];
    rep.fixes = fixes.sort(function (a, b) { return fixRank.indexOf(a.id) - fixRank.indexOf(b.id); });
    rep.score = score; rep.grade = grade; rep.cap = cap; rep.parts = parts;
    return rep;
  }

  function list(arr) {
    var a = arr.filter(function (v, i) { return arr.indexOf(v) === i; });
    return a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  }
  var LURES = {
    'Google Workspace': 'A Google sign-in alert, or a shared Doc', 'Microsoft 365': 'A Microsoft 365 password notice, or a shared file',
    'Docusign': 'A Docusign envelope waiting for a signature', 'Slack': 'A Slack sign-in or workspace invite', 'Atlassian': 'A Jira or Confluence mention',
    'Zoom': 'A Zoom invite or recording link', 'Dropbox': 'A Dropbox shared file', 'Adobe Acrobat Sign': 'An Adobe Sign document to approve',
    'Intuit': 'A QuickBooks invoice or payment notice', 'Stripe': 'A Stripe payout or account-review notice', 'Shopify': 'A Shopify order or billing notice',
    'OpenAI': 'A ChatGPT seat, billing or API key notice', 'Anthropic (Claude)': 'A Claude seat, billing or API key notice', 'Cursor': 'A Cursor seat or billing notice'
  };
  function lureFor(s) {
    if (LURES[s.name]) return LURES[s.name];
    if (s.cat === 'pay') return 'A ' + s.name + ' invoice or account notice';
    if (s.cat === 'work' && s.name !== 'Google' && s.name !== 'Apple') return 'A ' + s.name + ' sign-in or sharing notice';
    return '';
  }

  /* ---------- text out ---------- */
  function summaryText(rep) {
    if (!rep.exists) return 'ShieldDesk Domain Exposure Report\n' + rep.domain + '\n' + (rep.message || '');
    var L = ['ShieldDesk Domain Exposure Report', rep.domain + ', ' + rep.scannedAt.slice(0, 10), '',
      'Verdict: ' + rep.title + ' (controls grade ' + rep.grade + ', ' + rep.score + '/100)', rep.body, '', 'Findings:'];
    rep.findings.forEach(function (x) { L.push('[' + x.status.toUpperCase() + '] ' + x.title + '. ' + x.detail); });
    if (rep.stack.length) { L.push('', 'Services visible in public DNS:'); rep.stack.forEach(function (s) { L.push('- ' + s.name + ' (' + s.via.join(', ') + ')'); }); }
    if (rep.lookalikes && rep.lookalikes.length) { L.push('', 'Registered lookalike names:'); rep.lookalikes.forEach(function (l) { L.push('- ' + l.domain + ' (' + l.how + (l.mail ? ', mail set up' : '') + (l.sameNs ? ', same name servers as yours' : '') + ')'); }); }
    if (rep.fixes.length) { L.push('', 'What to do, in order:'); rep.fixes.forEach(function (x, i) { L.push((i + 1) + '. ' + x.title + (x.record ? '\n   ' + x.record.type + ' record, host ' + x.record.host + ': ' + x.record.value : '')); }); }
    L.push('', 'Read from public DNS only. Nothing was sent to or stored by ShieldDesk.', 'https://shielddeskhq.com/domain/');
    return L.join('\n');
  }
  var CSV_HEAD = ['domain', 'grade', 'score', 'spoofable', 'dmarc', 'spf', 'dkim', 'mail_provider', 'mail_filter', 'ai_tools', 'services_visible', 'dnssec', 'note'];
  function csvRow(rep) {
    if (!rep.exists) return [rep.domain, '', '', '', '', '', '', '', '', '', '', '', rep.error ? 'lookup failed' : 'not registered'];
    var m = rep.mail;
    return [rep.domain, rep.grade, rep.score, rep.lamps.spoof.state === 'on' ? 'yes' : rep.lamps.spoof.state === 'maybe' ? 'partly' : 'no',
      !m.dmarc.present ? 'missing' : m.dmarc.count > 1 ? 'duplicate' : (m.dmarc.policy || 'invalid') + (m.dmarc.partial ? ' (partial)' : ''),
      !m.spf.present ? 'missing' : m.spf.count > 1 ? 'duplicate' : (m.spf.all || '') + 'all' + (m.spf.lookups > 10 ? ' (over 10 lookups)' : ''),
      !m.usesMail ? 'n/a' : m.dkim.ok ? 'found' : m.dkim.tree === 'none' ? 'none' : 'not confirmed',
      m.provider || (m.usesMail ? 'unknown' : 'no mail'), m.gateway || '', rep.ai.map(function (s) { return s.name; }).join('; '),
      rep.stack.length, rep.dns.dnssec ? 'on' : 'off', rep.partial ? 'some lookups failed' : ''];
  }
  function csv(rows) {
    return [CSV_HEAD].concat(rows).map(function (r) { return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(','); }).join('\n');
  }

  return { normalize: normalize, scan: scan, makeResolver: makeResolver, canned: canned, lookalikeCandidates: lookalikeCandidates,
    parseSpf: parseSpf, parseCaa: parseCaa, unquote: unquote, summaryText: summaryText, csvRow: csvRow, csv: csv, CSV_HEAD: CSV_HEAD, KIND_WORD: KIND_WORD, data: F };
});
