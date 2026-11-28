const assert = require('assert');
const L = require('../src/assets/lamps-engine.js');
const D = L.data;
let n = 0;
function t(name, fn) { try { fn(); n++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; } }
const ev = (levels, approval) => L.evaluate({ levels, approval: !!approval });

t('nothing connected is clear', () => { const r = ev({}); assert.equal(r.level, 'clear'); assert.equal(r.lit, 0); assert.equal(r.cuts.length, 0); });
t('read-only inbox plus web is the full trifecta', () => { const r = ev({ inbox: 1, web: 1 }); assert.equal(r.level, 'alarm'); assert.equal(r.legs.p.state, 'on'); assert.equal(r.legs.u.state, 'on'); assert.equal(r.legs.x.state, 'on'); });
t('inbox read alone is two of three', () => { const r = ev({ inbox: 1 }); assert.equal(r.level, 'warn'); assert.equal(r.missing[0].leg, 'x'); assert.ok(/way out/.test(r.body)); });
t('inbox with send lights all three alone', () => { const r = ev({ inbox: 2 }); assert.equal(r.level, 'alarm'); assert.deepEqual(r.solo, ['inbox']); });
t('approval turns alarm into held', () => { const r = ev({ inbox: 2 }, true); assert.equal(r.level, 'held'); assert.ok(/approval/i.test(r.title)); });
t('links only exit is a flicker', () => { const r = ev({ inbox: 1, links: 1 }); assert.equal(r.level, 'held'); assert.equal(r.legs.x.state, 'maybe'); assert.ok(/links and images/.test(r.body)); });
t('files only: P yes, U maybe', () => { const r = ev({ files: 1 }); assert.equal(r.legs.p.state, 'on'); assert.equal(r.legs.u.state, 'maybe'); assert.equal(r.level, 'warn'); });
t('browser agent alone is alarm', () => { const r = ev({ browser: 1 }); assert.equal(r.level, 'alarm'); });
t('research only has no private data', () => { const r = L.evaluate(L.fromPreset('research')); assert.equal(r.level, 'warn'); assert.equal(r.legs.p.state, 'off'); assert.ok(/never paste anything private/i.test(r.body)); });
t('vault preset is clear', () => { const r = L.evaluate(L.fromPreset('vault')); assert.equal(r.level, 'clear'); assert.equal(r.lit, 1); });
t('every preset evaluates without undefined text', () => {
  D.PRESETS.forEach(p => { const r = L.evaluate(L.fromPreset(p.id)); const s = JSON.stringify(r); assert.ok(!/undefined|\bnull\./.test(s), p.id + ' has undefined: ' + s.slice(0, 200)); assert.ok(r.title && r.tag && r.body); });
});
t('expected preset levels', () => {
  const want = { inbox: 'alarm', office: 'held', browser: 'alarm', coding: 'held', chatbot: 'alarm', flow: 'alarm', notes: 'held', research: 'warn', vault: 'clear' };
  Object.keys(want).forEach(id => assert.equal(L.evaluate(L.fromPreset(id)).level, want[id], id));
});
t('cuts always lower the severity and apply cleanly', () => {
  const sev = { clear: 0, warn: 1, held: 2, alarm: 3 };
  D.PRESETS.forEach(p => {
    const st = L.fromPreset(p.id); const r = L.evaluate(st);
    r.cuts.forEach(c => {
      const next = L.clone(st);
      if (c.patch.approval) next.approval = true; else if (c.patch.ids) c.patch.ids.forEach(id => delete next.levels[id]); else if (c.patch.level) next.levels[c.patch.id] = c.patch.level; else delete next.levels[c.patch.id];
      const r2 = L.evaluate(next);
      assert.equal(r2.level, c.to, p.id + ' / ' + c.label);
      assert.ok(sev[r2.level] < sev[r.level], p.id + ' / ' + c.label);
    });
    if (sev[r.level] >= 2) assert.ok(r.cuts.length + r.advice.length >= 1, p.id + ' has no cut or advice');
  });
});
t('chains exist when three are lit and read as sentences', () => {
  const r = L.evaluate(L.fromPreset('inbox'));
  assert.ok(r.chains.length >= 1);
  r.chains.forEach(c => { assert.equal(c.steps.length, 4); c.steps.forEach(s => assert.ok(/^[A-Z].*\.$/.test(s), s)); });
  assert.ok(r.chains[0].zero, 'first chain should start from something that arrives unasked');
});
t('incident matching', () => {
  const r = L.evaluate(L.fromPreset('inbox'));
  assert.ok(r.incidents.some(i => i.id === 'shadowleak' && i.score === 3));
  const c = L.evaluate(L.fromPreset('coding'));
  assert.ok(c.incidents.some(i => i.id === 'gitlost' && i.score === 3));
  const b = L.evaluate(L.fromPreset('browser'));
  assert.ok(b.incidents.some(i => i.id === 'comet' && i.score === 3));
});
t('incident ids are unique and reference real connections', () => {
  const ids = new Set();
  D.INCIDENTS.forEach(i => { assert.ok(!ids.has(i.id)); ids.add(i.id); ['p', 'u', 'x'].forEach(k => i[k].forEach(c => assert.ok(L.byId[c], i.id + ' -> ' + c))); assert.ok(/^https:\/\//.test(i.url)); });
});
t('encode and decode round trip', () => {
  D.PRESETS.forEach(p => { const st = L.fromPreset(p.id); const h = L.encode(st); assert.ok(/^t1-[0-9]+[an]$/.test(h), h); const back = L.decode('#' + h); assert.deepEqual(L.clone(back), L.clone(st)); });
  assert.equal(L.decode('#nonsense'), null);
  assert.equal(L.decode('#t1-99999999999999999999n').levels.inbox, 2, 'levels clamp');
});
t('rule of two', () => { assert.equal(ev({ inbox: 2 }).rule2.count, 3); assert.equal(ev({ money: 2 }).rule2.count, 2); assert.equal(ev({ money: 1 }).rule2.count, 1); });
t('flicker text names the reason', () => { const r = ev({ files: 1, web: 0, auto: 1 }); assert.equal(r.level, 'held'); assert.ok(/anyone can share a document with you/.test(r.body), r.body); });
t('pair cut appears when no single switch is enough', () => { const r = L.evaluate(L.fromPreset('inbox')); assert.ok(r.cuts.some(c => c.patch.ids && (c.to === 'warn' || c.to === 'clear')), JSON.stringify(r.cuts)); });
t('mcp config parsing', () => {
  const cfg = { mcpServers: {
    github: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-github'], env: { GITHUB_PERSONAL_ACCESS_TOKEN: 'ghp_abcdefghijklmnopqrstuvwxyz0123456789' } },
    filesystem: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem@2025.8.21', '/Users/me'] },
    fetch: { command: 'uvx', args: ['mcp-server-fetch'] },
    mystery: { command: 'node', args: ['./thing.js'] } } };
  const r = L.parseConfig(JSON.stringify(cfg));
  assert.equal(r.kind, 'mcp'); assert.equal(r.levels.code, 2); assert.equal(r.levels.computer, 1); assert.equal(r.levels.web, 1);
  assert.deepEqual(r.unknown, ['mystery']);
  assert.ok(r.items[0].notes.some(x => /secret/i.test(x)));
  assert.ok(r.items[0].notes.some(x => /Pin a version/.test(x)));
  assert.ok(!r.items[1].notes.some(x => /Pin a version/.test(x)), 'pinned package is fine');
  assert.equal(L.evaluate({ levels: r.levels }).level, 'alarm');
});
t('vs code style and bad input', () => {
  assert.equal(L.parseConfig('{"servers":{"pg":{"command":"npx","args":["pg-mcp","--read-only"]}}}').levels.db, 1);
  assert.ok(L.parseConfig('not json').error);
  assert.ok(L.parseConfig('{"hello":1}').error);
});
t('n8n workflow parsing', () => {
  const wf = { nodes: [
    { name: 'Form', type: 'n8n-nodes-base.formTrigger' },
    { name: 'Agent', type: '@n8n/n8n-nodes-langchain.agent' },
    { name: 'Sheet', type: 'n8n-nodes-base.googleSheets', parameters: { operation: 'read' } },
    { name: 'Send', type: 'n8n-nodes-base.gmail', parameters: { operation: 'send' } } ] };
  const r = L.parseConfig(JSON.stringify(wf));
  assert.equal(r.kind, 'n8n'); assert.equal(r.levels.public, 1); assert.equal(r.levels.db, 1); assert.equal(r.levels.inbox, 2);
  assert.equal(r.warnings.length, 0);
  assert.equal(L.evaluate({ levels: r.levels }).level, 'alarm');
  const noai = L.parseConfig(JSON.stringify({ nodes: [{ name: 'Hook', type: 'n8n-nodes-base.webhook' }] }));
  assert.ok(noai.warnings.length === 1);
});
console.log(process.exitCode ? 'lamps: FAILED' : 'lamps: ' + n + ' tests passed');
