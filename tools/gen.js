// Build-time fragments: the ledger, the rules table and the counts are written into the pages as
// plain HTML, so they can be read without JavaScript (by people, search engines and AI crawlers).
// Usage: node tools/gen.js  -> JSON { html: {name: fragment}, n: {name: value} }
const L = require('../src/assets/lamps-engine.js');
const F = require('../src/assets/dns-data.js');
const D = L.data;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month = ym => MONTHS[+ym.split('-')[1] - 1] + ' ' + ym.split('-')[0];
const names = ids => ids.map(id => L.byId[id].name).join(', ');

// the smallest set of switches that reproduces a case
function wiring(inc) {
  const lv = {};
  ['u', 'p', 'x'].forEach(k => inc[k].forEach(id => {
    const c = L.byId[id];
    for (let i = 1; i < c.levels.length; i++) if (c.levels[i][k]) { lv[id] = Math.max(lv[id] || 0, i); return; }
    lv[id] = Math.max(lv[id] || 0, 1);
  }));
  return { levels: lv, approval: false };
}

const cases = D.INCIDENTS.slice().sort((a, b) => b.when.localeCompare(a.when) || a.name.localeCompare(b.name));
const lampLine = (label, ids) => '<li><span class="dot dot--lit" aria-hidden="true"></span><div><b>' + label + '</b><span>' + esc(names(ids)) + '</span></div></li>';

const incidents = cases.map(i => {
  const code = L.encode(wiring(i));
  return '<article class="case" id="' + i.id + '">' +
    '<div class="case-when"><time datetime="' + i.when + '">' + month(i.when) + '</time><span>' + esc(i.product) + '</span></div>' +
    '<div class="case-main"><h2>' + esc(i.name) + '</h2><dl class="case-steps">' +
    '<div><dt>Came in</dt><dd>' + esc(i.enter) + '</dd></div><div><dt>Took</dt><dd>' + esc(i.took) + '</dd></div><div><dt>Went out</dt><dd>' + esc(i.left) + '</dd></div></dl>' +
    '<p class="small">' + esc(i.note) + '</p></div>' +
    '<div class="case-side"><ul class="case-lamps">' + lampLine('Strangers’ words', i.u) + lampLine('Private data', i.p) + lampLine('A way out', i.x) + '</ul>' +
    '<p>Found by ' + esc(i.by) + '.' + (i.ref ? ' ' + esc(i.ref) + '.' : '') + '</p>' +
    '<p><a href="{{href:lamps/#' + code + '}}">Load this wiring in the test</a><br><a href="' + esc(i.url) + '" rel="noopener">Source: ' + esc(i.src) + '</a></p></div></article>';
}).join('\n');

const teaser = cases.slice(0, 5).map(i =>
  '<li><time datetime="' + i.when + '">' + month(i.when) + '</time><strong>' + esc(i.product) + '</strong><span><b>In:</b> ' + esc(i.enter) + ' <b>Taken:</b> ' + esc(i.took) + ' <a href="{{href:incidents/#' + i.id + '}}">' + esc(i.name) + '</a></span></li>').join('\n');

const mark = v => v === 'yes' ? '<span class="mark mark--yes"></span><span class="visually-hidden">yes</span>' : v === 'maybe' ? '<span class="mark mark--maybe"></span><span class="visually-hidden">depends</span>' : '<span class="visually-hidden">no</span>';
const rules = D.GROUPS.map(g => '<tr class="grp"><td colspan="5">' + esc(g.name) + '</td></tr>' +
  D.CONNECTIONS.filter(c => c.group === g.id).map(c => c.levels.slice(1).map((lv, i) =>
    '<tr><td>' + (i === 0 ? esc(c.name) : '') + '</td><td>' + esc(lv.label) + '</td><td>' + mark(lv.p) + '</td><td>' + mark(lv.u) + '</td><td>' + mark(lv.x) + '</td></tr>').join('')).join('')).join('\n');

const presets = D.PRESETS.map(p => {
  const r = L.evaluate(L.fromPreset(p.id));
  return '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.blurb) + '</td><td class="nowrap">' + esc(r.tag) + '</td></tr>';
}).join('\n');

// one tile per connection: its icon, its name, the lamps it can light, and a link that loads it alone
const cap = (c, k) => c.levels.some(l => l[k] === 'yes') ? '1' : c.levels.some(l => l[k] === 'maybe') ? '2' : '';
const LEG_WORD = { p: 'private data', u: 'strangers’ words', x: 'a way out' };
let solo = 0;
const tiles = D.CONNECTIONS.map(c => {
  const st = { levels: { [c.id]: c.levels.length - 1 }, approval: false };
  const hot = L.evaluate(st).level === 'alarm';
  if (hot) solo++;
  const can = ['p', 'u', 'x'].filter(k => cap(c, k)).map(k => LEG_WORD[k]);
  return '<li><a class="tile' + (hot ? ' tile--hot' : '') + '" href="{{href:lamps/#' + L.encode(st) + '}}">' +
    '<span class="icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + c.icon + '"/></svg></span><b>' + esc(c.name) + '</b>' +
    '<span class="pips" aria-hidden="true">' + ['p', 'u', 'x'].map(k => '<i class="pip"' + (cap(c, k) ? ' data-on="' + cap(c, k) + '"' : '') + '></i>').join('') + '</span>' +
    '<span class="visually-hidden">Can light ' + (can.length ? can.join(', ') : 'no lamp') + (hot ? '. All three on its own.' : '.') + '</span></a></li>';
}).join('\n');

const fp = { txt: F.TXT.length, spf: F.SPF.length, mx: F.MX.length, ns: F.NS.length, web: F.WEB.length, rua: F.RUA.length, dkim: F.DKIM.length };
const total = Object.keys(fp).reduce((n, k) => n + fp[k], 0);

console.log(JSON.stringify({
  html: { incidents, teaser, rules, presets, tiles },
  n: {
    incidents: cases.length, connections: D.CONNECTIONS.length, solo, presets: D.PRESETS.length, latest: month(cases[0].when), fingerprints: total,
    'fp-txt': fp.txt, 'fp-spf': fp.spf, 'fp-mx': fp.mx, 'fp-ns': fp.ns, 'fp-web': fp.web, 'fp-rua': fp.rua, 'fp-dkim': fp.dkim,
    subs: F.SUBS.length, 'rules-version': D.version, 'fp-version': F.version
  }
}));
