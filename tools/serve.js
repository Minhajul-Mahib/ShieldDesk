// A small static server for dist/ that applies the Netlify _headers file, so the strict
// security policy can be tested locally. Usage: node tools/serve.js [port=8770]
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'dist'), port = +process.argv[2] || 8770;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
function rules() {
  const out = []; let cur = null;
  fs.readFileSync(path.join(root, '_headers'), 'utf8').split('\n').forEach(line => {
    if (!line.trim() || line.trim().startsWith('#')) return;
    if (!/^\s/.test(line)) { cur = { pattern: line.trim(), headers: [] }; out.push(cur); }
    else if (cur) { const i = line.indexOf(':'); cur.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]); }
  });
  return out;
}
const match = (pattern, url) => pattern.endsWith('*') ? url.startsWith(pattern.slice(0, -1)) : url === pattern;
http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  let file = path.join(root, url);
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  let status = 200;
  if (!fs.existsSync(file)) { file = path.join(root, '404.html'); status = 404; }
  const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' };
  rules().forEach(r => { if (match(r.pattern, url)) r.headers.forEach(([k, v]) => { headers[k] = v; }); });
  res.writeHead(status, headers); fs.createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log('dist with _headers on http://127.0.0.1:' + port));
