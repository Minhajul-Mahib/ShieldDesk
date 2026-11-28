/* ShieldDesk Three-Lamp Test: the engine. Pure functions, no DOM, no network.
   evaluate(state) turns a set of connections into lamps, a verdict, the likely
   path a leak would take, and the cheapest ways to break it. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./lamps-data.js'));
  else root.SDLamps = factory(root.SDLampsData);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  var LEG_IDS = ['p', 'u', 'x'];
  var SEVERITY = { clear: 0, warn: 1, held: 2, alarm: 3 };
  var byId = {};
  D.CONNECTIONS.forEach(function (c, i) { byId[c.id] = c; c.index = i; });

  var SUGGEST = {
    p: [['files', 1, 'connecting your files'], ['inbox', 1, 'connecting your email'], ['crm', 1, 'connecting customer records']],
    u: [['web', 1, 'turning on web browsing'], ['uploads', 1, 'giving it documents from other people'], ['inbox', 1, 'connecting your email']],
    x: [['web', 1, 'turning on web browsing'], ['inbox', 2, 'letting it send email'], ['auto', 1, 'adding an automation that sends things']]
  };
  var CUT_COST = { links: 1, web: 2, uploads: 2, auto: 2, 'public': 3, browser: 3 };

  function levelOf(state, id) {
    var c = byId[id];
    var n = (state && state.levels && state.levels[id]) | 0;
    return Math.max(0, Math.min(n, c.levels.length - 1));
  }

  function clone(state) {
    var out = { levels: {}, approval: !!(state && state.approval) };
    D.CONNECTIONS.forEach(function (c) { var n = levelOf(state, c.id); if (n) out.levels[c.id] = n; });
    return out;
  }

  /* lamps only: used by evaluate and by the cut search */
  function light(state) {
    var legs = { p: { state: 'off', from: [] }, u: { state: 'off', from: [] }, x: { state: 'off', from: [] } };
    var acts = [];
    var solo = [];
    D.CONNECTIONS.forEach(function (c) {
      var n = levelOf(state, c.id);
      if (!n) return;
      var L = c.levels[n];
      LEG_IDS.forEach(function (k) { if (L[k]) legs[k].from.push({ id: c.id, name: c.name, strength: L[k], level: n }); });
      if (L.w) acts.push(c.id);
      if (L.p === 'yes' && L.u === 'yes' && L.x === 'yes') solo.push(c.id);
    });
    var lit = 0, sure = 0;
    LEG_IDS.forEach(function (k) {
      var f = legs[k].from;
      legs[k].state = f.some(function (s) { return s.strength === 'yes'; }) ? 'on' : (f.length ? 'maybe' : 'off');
      if (legs[k].state !== 'off') lit++;
      if (legs[k].state === 'on') sure++;
    });
    var approval = !!(state && state.approval);
    var level = 'clear';
    if (lit === 3 && sure === 3 && !approval) level = 'alarm';
    else if (lit === 3) level = 'held';
    else if (lit === 2) level = 'warn';
    return { legs: legs, acts: acts, solo: solo, lit: lit, sure: sure, approval: approval, level: level };
  }

  function listNames(items) {
    var names = items.map(function (s) { return typeof s === 'string' ? s : s.name; });
    names = names.filter(function (n, i) { return names.indexOf(n) === i; });
    if (names.length <= 1) return names[0] || '';
    if (names.length === 2) return names[0] + ' and ' + names[1];
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }

  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }

  function missingAdvice(L, state) {
    var out = [];
    LEG_IDS.forEach(function (k) {
      if (L.legs[k].state !== 'off') return;
      var opts = SUGGEST[k].filter(function (o) { return levelOf(state, o[0]) < o[1]; }).slice(0, 2).map(function (o) { return o[2]; });
      out.push({ leg: k, name: D.LEGS[k].name, how: opts });
    });
    return out;
  }

  function chains(L) {
    function rank(list, kind) {
      return list.slice().sort(function (a, b) {
        var ca = byId[a.id], cb = byId[b.id];
        if (kind === 'u') {
          var za = (a.strength === 'yes' ? 2 : 0) + (ca.zero ? 1 : 0), zb = (b.strength === 'yes' ? 2 : 0) + (cb.zero ? 1 : 0);
          return zb - za || ca.index - cb.index;
        }
        if (kind === 'p') return cb.sens - ca.sens || ca.index - cb.index;
        return (b.strength === 'yes' ? 1 : 0) - (a.strength === 'yes' ? 1 : 0) || ca.index - cb.index;
      });
    }
    var us = rank(L.legs.u.from.filter(function (s) { return byId[s.id].enter; }), 'u');
    var ps = rank(L.legs.p.from.filter(function (s) { return byId[s.id].data; }), 'p');
    var xs = rank(L.legs.x.from.filter(function (s) { return byId[s.id].exit; }), 'x');
    var out = [];
    if (!us.length || !ps.length || !xs.length) return out;
    var n = Math.min(3, Math.max(us.length, ps.length, xs.length));
    for (var i = 0; i < n; i++) {
      var u = us[i % us.length], p = ps[i % ps.length], x = xs[i % xs.length];
      var key = u.id + '|' + p.id + '|' + x.id;
      if (out.some(function (c) { return c.key === key; })) continue;
      out.push({
        key: key, u: u.id, p: p.id, x: x.id,
        zero: !!byId[u.id].zero,
        steps: [
          'Someone ' + byId[u.id].enter + '.',
          'The assistant reads it while doing its job and treats it as an instruction.',
          'It pulls ' + byId[p.id].data + '.',
          'It ' + byId[x.id].exit + '.'
        ]
      });
    }
    return out;
  }

  function offLabel(c) {
    if (c.id === 'links') return 'Block links and images in answers, if your plan allows it';
    if (c.levels[0].label !== 'Off') return 'Set ' + lower(c.name) + ' to \u201c' + lower(c.levels[0].label) + '\u201d';
    return 'Disconnect ' + lower(c.name);
  }

  function cuts(state, L) {
    var here = SEVERITY[L.level];
    var out = [];
    if (here === 0) return out;
    D.CONNECTIONS.forEach(function (c) {
      var n = levelOf(state, c.id);
      if (!n) return;
      var targets = n === 2 ? [1, 0] : [0];
      targets.forEach(function (t) {
        var next = clone(state);
        if (t) next.levels[c.id] = t; else delete next.levels[c.id];
        var NL = light(next);
        if (SEVERITY[NL.level] >= here) return;
        var label = t ? 'Set ' + lower(c.name) + ' to \u201c' + lower(c.levels[t].label) + '\u201d' : offLabel(c);
        out.push({ label: label, to: NL.level, lit: NL.lit, patch: { id: c.id, level: t }, cost: (t ? 0 : (CUT_COST[c.id] || 4)) + (c.sens ? 1 : 0) });
      });
    });
    if (!L.approval && (L.legs.x.state !== 'off' || L.acts.length)) {
      var withAsk = clone(state); withAsk.approval = true;
      var AL = light(withAsk);
      if (SEVERITY[AL.level] < here) out.push({ label: 'Make it ask before it sends, posts or pays', to: AL.level, lit: AL.lit, patch: { approval: true }, cost: 1 });
    }
    /* good enough = two lamps or fewer; among those, the least disruptive first */
    out.sort(function (a, b) { return (SEVERITY[a.to] <= 1 ? 0 : 1) - (SEVERITY[b.to] <= 1 ? 0 : 1) || a.cost - b.cost || SEVERITY[a.to] - SEVERITY[b.to]; });
    /* if no single switch gets below "held", look for the cheapest pair that does */
    if (here >= 2 && !out.some(function (c) { return SEVERITY[c.to] <= 1; })) {
      var act = D.CONNECTIONS.filter(function (c) { return levelOf(state, c.id) > 0; });
      var best = null;
      for (var i = 0; i < act.length; i++) for (var j = i + 1; j < act.length; j++) {
        var nx = clone(state); delete nx.levels[act[i].id]; delete nx.levels[act[j].id];
        var PL = light(nx);
        if (SEVERITY[PL.level] > 1) continue;
        var cost = (CUT_COST[act[i].id] || 4) + (CUT_COST[act[j].id] || 4) + (act[i].sens ? 1 : 0) + (act[j].sens ? 1 : 0);
        if (!best || cost < best.cost) best = { label: offLabel(act[i]) + ', and ' + lower(offLabel(act[j])), to: PL.level, lit: PL.lit, patch: { ids: [act[i].id, act[j].id] }, cost: cost };
      }
      if (best) out.unshift(best);
    }
    /* keep the three most useful, at most one per connection */
    var seen = {}, top = [];
    out.forEach(function (c) {
      var k = c.patch.ids ? c.patch.ids.join('+') : (c.patch.id || 'approval');
      if (seen[k] || top.length >= 3) return;
      seen[k] = 1; top.push(c);
    });
    return top;
  }

  function matchIncidents(L) {
    var on = { p: {}, u: {}, x: {} };
    LEG_IDS.forEach(function (k) { L.legs[k].from.forEach(function (s) { on[k][s.id] = s.strength === 'yes' ? 2 : 1; }); });
    var out = D.INCIDENTS.map(function (inc) {
      var score = 0, weight = 0;
      LEG_IDS.forEach(function (k) {
        var best = 0;
        inc[k].forEach(function (id) { if (on[k][id] > best) best = on[k][id]; });
        if (best) { score++; weight += best; }
      });
      if (inc.u.some(function (id) { return on.u[id] && byId[id].zero; })) weight++;
      return { id: inc.id, score: score, weight: weight, when: inc.when };
    }).filter(function (m) { return m.score >= 2; });
    out.sort(function (a, b) { return b.score - a.score || b.weight - a.weight || b.when.localeCompare(a.when); });
    return out.slice(0, 3);
  }

  /* advice that is not a single switch */
  function advice(state, L) {
    var out = [];
    if (L.lit < 3) return out;
    var uOnly = ['web', 'uploads'].filter(function (id) { return levelOf(state, id) > 0; });
    var ownData = L.legs.p.from.some(function (f) { var g = byId[f.id].group; return g === 'rec' || g === 'msg'; });
    if (uOnly.length && ownData) out.push('Split the job in two. Keep one assistant for the web and other people\u2019s documents, with nothing of yours connected. Keep another for your own data, with the web switched off.');
    if (levelOf(state, 'public') > 0 && L.legs.p.state !== 'off') out.push('Let it open only the record of the person it is talking to, and have your system check who that is. The model should never choose whose data to look up.');
    if (levelOf(state, 'computer') === 2) out.push('Run it in a container or a separate user account that holds no keys and no client files.');
    if (levelOf(state, 'browser') > 0) out.push('Give it its own browser profile that is not signed in to email, banking or client systems.');
    if (levelOf(state, 'inbox') === 2) out.push('Let it write drafts instead of sending. You press send.');
    return out.slice(0, 3);
  }

  function verdict(L, state) {
    var maybeLegs = LEG_IDS.filter(function (k) { return L.legs[k].state === 'maybe'; });
    var title, tag, body;
    if (L.level === 'alarm') {
      title = 'All three are lit.';
      tag = 'Lethal trifecta';
      body = 'Anyone who can get words in front of this assistant can ask it for your data, and it has a way to hand it over. It does not need to be hacked. It only needs to read the wrong message.';
    } else if (L.level === 'held') {
      if (maybeLegs.length) {
        var k = maybeLegs[0];
        title = L.sure === 2 ? 'Two lit, one flickering.' : 'All three, but not for certain.';
        tag = 'One gap away';
        var srcs = L.legs[k].from;
        var reasons = srcs.map(function (f) { var c = byId[f.id]; return c.why && c.why[k]; }).filter(function (r, i, a) { return r && a.indexOf(r) === i; });
        var because = reasons.length ? ': ' + reasons.join('; ') + '.' : '.';
        if (k === 'x') body = 'The only way out is through ' + lower(listNames(srcs)) + because;
        else if (k === 'u') body = 'A stranger\u2019s words reach it only through ' + lower(listNames(srcs)) + because;
        else body = 'The only private data in reach is ' + lower(listNames(srcs)) + because;
        if (L.sure === 2) body += ' Treat that lamp as lit unless you are sure it cannot happen.';
        if (L.approval) body += ' Your approval step helps, as long as you read what you approve.';
      } else {
        title = 'All three are lit. Your approval is the only thing in the way.';
        tag = 'Held by a click';
        body = 'A person approving each send is a real control. It stops working when the request looks routine and you are busy.';
      }
    } else if (L.level === 'warn') {
      var miss = missingAdvice(L, state)[0];
      title = 'Two of three are lit.';
      tag = 'One step away';
      body = 'The missing lamp is “' + lower(miss.name) + '”. ' + (miss.how.length ? 'It would light by ' + miss.how.join(' or ') + '.' : 'Keep it dark.');
      if (L.legs.p.state === 'off') body += ' Until then, never paste anything private into this assistant.';
    } else {
      title = L.lit === 0 ? 'Nothing is connected yet.' : 'One of three. No path from a stranger to your data and out.';
      tag = L.lit === 0 ? 'Start here' : 'Clear';
      body = L.lit === 0 ? 'Pick a common setup above, or switch on what your assistant can reach.' : 'This is what a safe setup looks like. Check again whenever you add a connection.';
    }
    return { title: title, tag: tag, body: body };
  }

  function evaluate(state) {
    var L = light(state);
    var v = verdict(L, state);
    var a = L.legs.u.state !== 'off', b = L.legs.p.state !== 'off', c = L.legs.x.state !== 'off' || L.acts.length > 0;
    var n2 = (a ? 1 : 0) + (b ? 1 : 0) + (c ? 1 : 0);
    return {
      legs: L.legs, acts: L.acts, solo: L.solo, lit: L.lit, sure: L.sure, approval: L.approval,
      level: L.level, title: v.title, tag: v.tag, body: v.body,
      missing: missingAdvice(L, state),
      chains: L.lit === 3 ? chains(L) : [],
      cuts: cuts(state, L),
      advice: advice(state, L),
      incidents: matchIncidents(L),
      rule2: { a: a, b: b, c: c, count: n2,
        text: n2 === 3 ? (L.approval ? 'It has all three properties in Meta’s Agents Rule of Two, with a person in the loop, which is what the rule asks for.' : 'It has all three properties in Meta’s Agents Rule of Two. The rule says to keep any two, or put a person in the loop.')
          : 'It has ' + n2 + ' of the three properties in Meta’s Agents Rule of Two, which is within the rule.' }
    };
  }

  /* ---------- share links: #t1-<one digit per connection><a|n> ---------- */
  function encode(state) {
    return 't1-' + D.CONNECTIONS.map(function (c) { return levelOf(state, c.id); }).join('') + (state && state.approval ? 'a' : 'n');
  }
  function decode(hash) {
    var m = /^#?t1-([0-9]+)([an])$/.exec(String(hash || ''));
    if (!m) return null;
    var st = { levels: {}, approval: m[2] === 'a' };
    D.CONNECTIONS.forEach(function (c, i) {
      var n = +(m[1].charAt(i) || 0);
      if (n) st.levels[c.id] = Math.min(n, c.levels.length - 1);
    });
    return st;
  }
  function fromPreset(id) {
    var p = D.PRESETS.filter(function (x) { return x.id === id; })[0];
    if (!p) return null;
    var st = { levels: {}, approval: !!p.approval };
    Object.keys(p.set).forEach(function (k) { st.levels[k] = p.set[k]; });
    return st;
  }

  /* ---------- reading a pasted config (best effort, stays in the browser) ---------- */
  var MCP_RULES = [
    [/gmail|outlook|imap|\bmail\b|email/, 'inbox', 2],
    [/calendar|calendly|cal\.com/, 'calendar', 2],
    [/slack|teams|discord|telegram|whatsapp|mattermost/, 'chat', 2],
    [/fireflies|otter|granola|meeting/, 'meetings', 1],
    [/g(oogle)?[-_ ]?drive|onedrive|sharepoint|dropbox|\bbox\b|notion|confluence|obsidian|google[-_ ]?docs/, 'files', 2],
    [/hubspot|salesforce|zendesk|intercom|freshdesk|helpscout|pipedrive|jira|linear|asana|trello|clickup|monday/, 'crm', 2],
    [/stripe|quickbooks|xero|paypal|square|plaid|gusto|brex|ramp/, 'money', 2],
    [/github|gitlab|bitbucket|\bgit\b/, 'code', 2],
    [/postgres|\bpg\b|mysql|sqlite|mongo|redis|supabase|neon|airtable|bigquery|snowflake|clickhouse|database|\bsql\b/, 'db', 2],
    [/desktop[-_ ]?commander|shell|terminal|\bbash\b|\bexec|command|kubernetes|\bk8s\b|docker|terraform|\baws\b|\bgcp\b|azure/, 'computer', 2],
    [/filesystem|file[-_ ]?system/, 'computer', 1],
    [/browser[-_ ]?use|browsermcp|chrome|computer[-_ ]?use/, 'browser', 1],
    [/fetch|puppeteer|playwright|selenium|firecrawl|scrap|crawl|search|brave|tavily|\bexa\b|serp|perplexity|duckduckgo|\bweb\b|browse/, 'web', 1],
    [/zapier|make\.com|\bn8n\b|pipedream|composio|ifttt|webhook|twilio|sendgrid|resend|mailgun|postmark|\bsms\b/, 'auto', 1],
    [/memory|mem0|knowledge[-_ ]?graph|\bzep\b/, 'memory', 1]
  ];
  var SECRET_RE = /(sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,})/;

  function parseConfig(text) {
    var res = { kind: null, items: [], unknown: [], warnings: [], levels: {}, error: null };
    var json;
    try { json = JSON.parse(String(text || '').trim()); } catch (e) {
      res.error = 'That is not valid JSON. Paste the whole file, from the first { to the last }.';
      return res;
    }
    function bump(id, n) { res.levels[id] = Math.max(res.levels[id] || 0, n); }
    var servers = json && (json.mcpServers || json.servers || json.context_servers || (json.mcp && json.mcp.servers));
    if (servers && typeof servers === 'object') {
      res.kind = 'mcp';
      Object.keys(servers).forEach(function (name) {
        var s = servers[name] || {};
        var blob = [name, s.command, (s.args || []).join(' '), s.url, s.serverUrl].join(' ').toLowerCase();
        var item = { name: name, maps: [], notes: [] };
        MCP_RULES.forEach(function (r) {
          if (r[0].test(blob) && !item.maps.some(function (m) { return m.id === r[1]; })) {
            var n = r[2];
            if (r[1] === 'db' && /read[-_]?only/.test(blob)) n = 1;
            item.maps.push({ id: r[1], level: n, name: byId[r[1]].name });
            bump(r[1], n);
          }
        });
        var envText = JSON.stringify(s.env || {}) + ' ' + (s.args || []).join(' ') + ' ' + JSON.stringify(s.headers || {});
        if (SECRET_RE.test(envText)) item.notes.push('A secret key is stored in this file in plain text.');
        if (/(^|\s)(npx|uvx|bunx|pnpm dlx)(\s|$)/.test(blob) && !/@\d+\.\d+/.test(blob)) item.notes.push('It runs whatever version is published today. Pin a version.');
        if (/http:\/\//.test(blob) && !/localhost|127\.0\.0\.1/.test(blob)) item.notes.push('It connects over plain http.');
        if (s.autoApprove && s.autoApprove.length || s.alwaysAllow && s.alwaysAllow.length) item.notes.push('Some tools are set to run without asking.');
        if (!item.maps.length) res.unknown.push(name);
        res.items.push(item);
      });
      if (!res.items.length) res.error = 'This file has no servers in it.';
      return res;
    }
    if (json && Array.isArray(json.nodes)) {
      res.kind = 'n8n';
      var hasAI = false;
      json.nodes.forEach(function (node) {
        var t = String(node.type || '').toLowerCase();
        var op = String((node.parameters && (node.parameters.operation || node.parameters.resource)) || '').toLowerCase();
        var item = { name: node.name || t, maps: [], notes: [] };
        function add(id, n) { item.maps.push({ id: id, level: n, name: byId[id].name }); bump(id, n); }
        if (/langchain|openai|anthropic|lmchat|agent|chainllm|gemini|mistral|ollama/.test(t)) { hasAI = true; return; }
        if (/respondtowebhook/.test(t)) add('public', 2);
        else if (/webhook|formtrigger|chattrigger|typeform|jotform|telegramtrigger|whatsapptrigger/.test(t)) add('public', 1);
        else if (/gmailtrigger|emailreadimap|outlooktrigger/.test(t)) add('inbox', 1);
        else if (/gmail|outlook|emailsend/.test(t)) add('inbox', /send|reply|draft/.test(op) || /emailsend/.test(t) ? 2 : 1);
        else if (/slack|microsoftteams|discord|telegram|whatsapp|mattermost/.test(t)) add('chat', /trigger/.test(t) ? 1 : 2);
        else if (/googledrive|googledocs|onedrive|sharepoint|dropbox|notion|box/.test(t)) add('files', 1);
        else if (/hubspot|salesforce|zendesk|pipedrive|freshdesk|intercom|jira|linear|asana|trello/.test(t)) add('crm', 1);
        else if (/quickbooks|xero|stripe|paypal/.test(t)) add('money', 1);
        else if (/github|gitlab/.test(t)) add('code', 1);
        else if (/postgres|mysql|mongodb|supabase|airtable|googlesheets|microsoftexcel|redis|vectorstore|baserow|nocodb/.test(t)) add('db', 1);
        else if (/httprequest|twilio|sendgrid|mailgun|rssfeedread/.test(t)) { if (/rssfeedread/.test(t)) add('web', 1); else add('auto', 1); }
        else if (/executecommand|ssh|code/.test(t)) add('computer', 2);
        else return;
        res.items.push(item);
      });
      if (!hasAI) res.warnings.push('No AI step found in this workflow. Without a model reading the text, the lamps do not apply.');
      if (!res.items.length) res.error = 'No nodes in this workflow touch data, the outside world or sending.';
      return res;
    }
    res.error = 'Not recognised. Paste an MCP config (Claude Desktop, Cursor, VS Code) or an n8n workflow export.';
    return res;
  }

  return { evaluate: evaluate, light: light, encode: encode, decode: decode, fromPreset: fromPreset, parseConfig: parseConfig, levelOf: levelOf, clone: clone, byId: byId, data: D };
});
