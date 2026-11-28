#!/usr/bin/env python3
"""Build the ShieldDesk site.

  python3 build.py            -> dist/     (the real site: upload this folder to Netlify)
                                 preview/  (same pages with relative links, for previewing without a server)

Source lives in src/. Pages are plain HTML with a one-line JSON header comment.
No dependencies beyond Python 3.
"""
import base64, hashlib, json, os, re, shutil, subprocess, sys
from datetime import date

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
SITE = 'https://shielddeskhq.com'


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)


def asset_hash():
    h = hashlib.sha256()
    for base, _, files in sorted(os.walk(os.path.join(SRC, 'assets'))):
        for name in sorted(files):
            with open(os.path.join(base, name), 'rb') as f:
                h.update(f.read())
    return h.hexdigest()[:8]


_GEN = None


def gen():
    """Fragments written at build time from the data modules (tools/gen.js)."""
    global _GEN
    if _GEN is None:
        res = subprocess.run(['node', 'tools/gen.js'], cwd=ROOT, capture_output=True, text=True)
        if res.returncode:
            sys.exit('gen failed: ' + res.stderr)
        _GEN = json.loads(res.stdout)
    return _GEN


def fill(text):
    """Resolve {{gen:x}} and {{n:x}} before links are expanded."""
    g = gen()
    text = re.sub(r'\{\{gen:([\w-]+)\}\}', lambda m: g['html'][m.group(1)], text)
    return re.sub(r'\{\{n:([\w-]+)\}\}', lambda m: str(g['n'][m.group(1)]), text)


def expand(text, mode, prefix, version, depth=0):
    """Resolve {{include:x}}, {{href:x}}, {{asset:x}}, {{root}}, {{year}}."""
    def include(m):
        return expand(read(os.path.join(SRC, 'partials', m.group(1) + '.html')), mode, prefix, version, depth + 1)
    text = re.sub(r'\{\{include:([\w-]+)\}\}', include, text)

    def href(m):
        path = m.group(1)
        frag = ''
        if '#' in path:
            path, frag = path.split('#', 1)
            frag = '#' + frag
        if mode == 'dist':
            return '/' + path + frag
        return prefix + path + ('index.html' if (path == '' or path.endswith('/')) else '') + frag
    text = re.sub(r'\{\{href:([^}]*)\}\}', href, text)

    def asset(m):
        name = m.group(1)
        if mode == 'dist':
            return '/assets/' + name + '?v=' + version
        if name == 'site.css':
            name = 'site.preview.css'
        return prefix + 'assets/' + name
    text = re.sub(r'\{\{asset:([^}]*)\}\}', asset, text)
    text = text.replace('{{root}}', '/' if mode == 'dist' else (prefix or './'))
    text = text.replace('{{year}}', str(date.today().year))
    return text


ORG = {'@type': 'Organization', 'name': 'ShieldDesk', 'url': SITE, 'logo': SITE + '/assets/favicon.svg'}
CC_BY = 'https://creativecommons.org/licenses/by/4.0/'


def structured(meta):
    """schema.org data for the pages where it helps."""
    kind, url = meta.get('ld'), SITE + meta['path']
    if kind == 'home':
        return {'@context': 'https://schema.org', '@graph': [dict(ORG, **{'@id': SITE + '/#org'}),
                {'@type': 'WebSite', 'name': 'ShieldDesk', 'url': SITE, 'publisher': {'@id': SITE + '/#org'}}]}
    if kind == 'app':
        return {'@context': 'https://schema.org', '@type': 'WebApplication', 'name': meta['title'], 'url': url, 'description': meta.get('desc', ''),
                'applicationCategory': 'SecurityApplication', 'operatingSystem': 'Any', 'browserRequirements': 'Requires JavaScript',
                'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'}, 'creator': ORG}
    if kind == 'dataset':
        return {'@context': 'https://schema.org', '@type': 'Dataset', 'name': meta.get('ld_name', meta['title']), 'url': url, 'description': meta.get('desc', ''),
                'license': CC_BY, 'isAccessibleForFree': True, 'creator': ORG, 'dateModified': date.today().isoformat(),
                'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'application/json', 'contentUrl': SITE + '/data/' + f} for f in meta.get('ld_files', [])]}
    return None


def page_shell(meta, body, mode, prefix, version, is_preview_index):
    title = meta['title'] if mode == 'preview' else meta.get('seo', meta['title'] + ' | ShieldDesk')
    desc = meta.get('desc', '')
    path = meta['path']
    scripts = ''.join('<script src="{{asset:%s}}"></script>\n' % s for s in ['ui.js'] + meta.get('scripts', []) + ['fx.js'])
    nav_current = meta.get('nav', '')
    head_common = (
        '<title>%s</title>\n' % title
        + ('<meta name="claude:viewport-fit-sides" content="cover">\n' if mode == 'preview' else '')
        + '<meta name="description" content="%s">\n' % desc.replace('"', '&quot;')
        + '<meta name="sd:root" content="{{root}}">\n'
        + ('<meta name="sd:preview" content="1">\n' if mode == 'preview' else '')
        + '<meta name="sd:nav" content="%s">\n' % nav_current
        + ('<meta name="robots" content="noindex">\n' if meta.get('noindex') else '')
    )
    if mode == 'dist':
        og_title = meta.get('og', meta['title'])
        head_common += (
            '<link rel="canonical" href="%s%s">\n' % (SITE, path)
            + '<meta property="og:type" content="website">\n<meta property="og:site_name" content="ShieldDesk">\n'
            + '<meta property="og:title" content="%s">\n' % og_title.replace('"', '&quot;')
            + '<meta property="og:description" content="%s">\n' % desc.replace('"', '&quot;')
            + '<meta property="og:url" content="%s%s">\n' % (SITE, path)
            + '<meta property="og:image" content="%s/assets/og.png">\n' % SITE
            + '<meta name="twitter:card" content="summary_large_image">\n'
            + '<meta name="theme-color" content="#030705">\n'
            + '<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">\n'
            + '<link rel="preload" href="/assets/fonts/archivo-latin-var.woff2" as="font" type="font/woff2" crossorigin>\n'
        )
        ld = structured(meta)
        if ld:
            head_common += '<script type="application/ld+json">%s</script>\n' % json.dumps(ld, ensure_ascii=False).replace('</', '<\\/')
    head_common += '<link rel="stylesheet" href="{{asset:site.css}}">\n<script src="{{asset:boot.js}}"></script>\n'
    inner = (
        '<a class="skip" href="#main">Skip to content</a>\n<div class="scroll-bar" aria-hidden="true"><i></i></div>\n'
        + '{{include:header}}\n<main id="main">\n' + fill(body) + '\n</main>\n{{include:footer}}\n'
        + '<div class="toast" id="toast" role="status" aria-live="polite"></div>\n<div id="print-area"></div>\n'
        + scripts
    )
    if is_preview_index:
        # The preview host wraps the entry page in its own document skeleton.
        doc = head_common + inner
    else:
        doc = (
            '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
            + head_common + '</head>\n<body>\n' + inner + '</body>\n</html>\n'
        )
    return expand(doc, mode, prefix, version)


def pages():
    out = []
    base = os.path.join(SRC, 'pages')
    for folder, _, files in os.walk(base):
        for name in files:
            if not name.endswith('.html'):
                continue
            full = os.path.join(folder, name)
            rel = os.path.relpath(full, base).replace(os.sep, '/')
            text = read(full)
            m = re.match(r'\s*<!--(\{.*?\})-->\s*', text, re.S)
            if not m:
                sys.exit('Missing JSON header in ' + rel)
            meta = json.loads(m.group(1))
            out.append((rel, meta, text[m.end():]))
    return sorted(out)


def inline_fonts_css(css):
    """Preview only: embed the two font files so the preview needs no font host."""
    def repl(m):
        with open(os.path.join(SRC, 'assets', m.group(1)), 'rb') as f:
            return 'url("data:font/woff2;base64,%s")' % base64.b64encode(f.read()).decode()
    return re.sub(r'url\("(fonts/[^"]+\.woff2)"\)', repl, css)


def export_data(out_dir):
    """Write the open data files from the JS modules, so there is one source of truth."""
    js = (
        "const L=require('./src/assets/lamps-data.js');"
        "let F={};try{F=require('./src/assets/dns-data.js')}catch(e){}"
        "const strip=o=>JSON.parse(JSON.stringify(o,(k,v)=>v instanceof RegExp?v.source:v));"
        "console.log(JSON.stringify({rules:{version:L.version,licence:'CC BY 4.0',source:'https://shielddeskhq.com/method/',legs:L.LEGS,groups:L.GROUPS,connections:L.CONNECTIONS.map(c=>{const d=Object.assign({},c);delete d.icon;delete d.index;return d}),presets:L.PRESETS},"
        "incidents:{licence:'CC BY 4.0',source:'https://shielddeskhq.com/incidents/',incidents:L.INCIDENTS},"
        "fingerprints:F.version?strip({version:F.version,licence:'CC BY 4.0',source:'https://shielddeskhq.com/method/',txt:F.TXT,spf:F.SPF,mx:F.MX,ns:F.NS,web:F.WEB,rua:F.RUA,dkim:F.DKIM}):null}))"
    )
    res = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
    if res.returncode:
        sys.exit('data export failed: ' + res.stderr)
    data = json.loads(res.stdout)
    for name in ('rules', 'incidents', 'fingerprints'):
        if data.get(name):
            write(os.path.join(out_dir, 'data', name + '.json'), json.dumps(data[name], indent=1, ensure_ascii=False) + '\n')


def build(mode):
    out = os.path.join(ROOT, 'dist' if mode == 'dist' else 'preview')
    shutil.rmtree(out, ignore_errors=True)
    version = asset_hash()
    # assets
    shutil.copytree(os.path.join(SRC, 'assets'), os.path.join(out, 'assets'))
    if mode == 'preview':
        css = read(os.path.join(SRC, 'assets', 'site.css'))
        write(os.path.join(out, 'assets', 'site.preview.css'), inline_fonts_css(css))
        os.remove(os.path.join(out, 'assets', 'site.css'))
        for extra in ('og.png',):
            if os.path.exists(os.path.join(out, 'assets', extra)):
                os.remove(os.path.join(out, 'assets', extra))
        shutil.rmtree(os.path.join(out, 'assets', 'fonts'))
    # static files (dist only: headers, redirects, robots, security.txt ...)
    if mode == 'dist':
        static = os.path.join(SRC, 'static')
        for folder, _, files in os.walk(static):
            for name in files:
                full = os.path.join(folder, name)
                rel = os.path.relpath(full, static)
                if name.endswith(('.png', '.ico', '.jpg', '.pdf', '.woff2')):
                    os.makedirs(os.path.dirname(os.path.join(out, rel)), exist_ok=True)
                    shutil.copyfile(full, os.path.join(out, rel))
                    continue
                text = read(full).replace('{{today}}', date.today().isoformat()).replace('{{expires}}', '%d-12-31T23:59:59Z' % (date.today().year + 1))
                write(os.path.join(out, rel), text)
    # the family app is a self-contained page: it ships as it is, in both builds
    family = os.path.join(SRC, 'family', 'index.html')
    if os.path.exists(family):
        page = read(family)
        if not page.lstrip().lower().startswith('<!doctype'):
            # it was written as a bare page: give it a document head and the small reset it expects
            page = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
                    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
                    '<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}'
                    'body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>\n' + page)
        write(os.path.join(out, 'family', 'index.html'), page)
    export_data(out)
    count = 0
    for rel, meta, body in pages():
        depth = rel.count('/')
        prefix = '../' * depth
        html = page_shell(meta, body, mode, prefix, version, mode == 'preview' and rel == 'index.html')
        left = re.findall(r'\{\{[^}]*\}\}', html)
        if left:
            sys.exit('Unresolved placeholders in %s: %s' % (rel, left[:3]))
        write(os.path.join(out, rel), html)
        count += 1
    if mode == 'dist':
        urls = ''.join('  <url><loc>%s%s</loc><lastmod>%s</lastmod></url>\n' % (SITE, m['path'], date.today().isoformat()) for _, m, _ in pages() if not m.get('noindex'))
        if os.path.exists(family):
            urls += '  <url><loc>%s/family/</loc></url>\n' % SITE
        write(os.path.join(out, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '</urlset>\n')
    return out, count


if __name__ == '__main__':
    for mode in ('dist', 'preview'):
        out, count = build(mode)
        size = sum(os.path.getsize(os.path.join(b, f)) for b, _, fs in os.walk(out) for f in fs)
        print('%s: %d pages, %.0f KB -> %s' % (mode, count, size / 1024, out))
