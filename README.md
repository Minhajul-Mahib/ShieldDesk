<p align="center"><img src="docs/preview.png" alt="ShieldDesk Three-Lamp Test: three red lamps for private data, strangers' words and a way out" width="720"></p>

# ShieldDesk

**Free security checks for small teams with no IT department.** Live at **[shielddeskhq.com](https://shielddeskhq.com)**.

Small businesses are connecting AI assistants to their inbox and files, and few have checked what a stranger could make those assistants do. ShieldDesk answers that in plain English, in the browser, with nothing uploaded.

## The tools

| Tool | What it does |
| --- | --- |
| **[Three-Lamp Test](https://shielddeskhq.com/lamps/)** | You switch on what an AI assistant is connected to: inbox, files, web search and so on. Three lamps show whether it has private data, reads outsiders' words and has a way to send data out: Simon Willison's [lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/). It finds the cheapest connection to cut and the real incident with the same wiring. It also reads Claude Desktop, Cursor and VS Code MCP configs and n8n exports. |
| **[Domain Exposure Report](https://shielddeskhq.com/domain/)** | Reads public DNS over HTTPS to check SPF, DKIM, DMARC (including the 2026 revision, RFC 9989), DNSSEC, CAA, dead aliases, registered lookalike domains, and which services and AI tools a domain's records reveal. |
| **[Incident ledger](https://shielddeskhq.com/incidents/)** | 11 public cases where prompt injection made an AI assistant leak data (EchoLeak, ShadowLeak, ForcedLeak, GitLost and others), each mapped to the three lamps, with sources. |
| **[Bulk lab](https://shielddeskhq.com/lab/)** | The domain check for a list of client domains, for IT providers. |
| **[Tax office plan builder](https://shielddeskhq.com/tax/)** | A written information security plan (WISP) based on the FTC Safeguards Rule and IRS Publications 4557 and 5708, with a section on AI tools. |

## How it is built

- Plain HTML, CSS and JavaScript: no framework, no backend and no tracking. A small Python script builds the static site.
- Both checks run entirely in the visitor's browser. The domain report talks only to Cloudflare and Google public DNS.
- A strict Content Security Policy per page: no inline scripts, and no network access beyond what each tool needs.
- 48 unit tests for the lamp rules and the DNS engine, plus browser checks for every page.

## Open data

The rules and data behind the tools are published as JSON under **CC BY 4.0**:
[rules.json](https://shielddeskhq.com/data/rules.json) ·
[incidents.json](https://shielddeskhq.com/data/incidents.json) ·
[fingerprints.json](https://shielddeskhq.com/data/fingerprints.json).
Corrections and new cases are welcome as issues or pull requests.

## Credits

The lethal trifecta was named by [Simon Willison](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/) (June 2025). The [Agents Rule of Two](https://ai.meta.com/blog/practical-ai-agent-security/) is from Meta (October 2025). Every incident in the ledger links to the researchers who found it.

## License

Code: MIT. Data: CC BY 4.0. Fonts: SIL Open Font License (see `src/assets/fonts/`).

---

## Development

Static site for shielddeskhq.com. No framework, no bundler, no tracking.

### Build

    python3 build.py

- `dist/` is the real site. Upload this folder (or its zip) to Netlify.
- `preview/` is the same site with relative links, for previewing from a plain file server.

Needs Python 3 and Node (Node is only used to write the data files and the ledger at build time).

### Check before you publish

    node tests/lamps.test.js      # rules of the Three-Lamp Test
    node tests/dns.test.js        # the domain report engine, against a made-up DNS zone
    node tools/serve.js &         # dist/ with the real security headers, on port 8770
    (cd preview && python3 -m http.server 8766 --bind 127.0.0.1 &)
    node tools/check.js           # every page, both builds: errors, policy violations, broken links, overflow
    node tools/flow.js            # clicks through the tools with DNS answers from the sample zone

`check.js` and `flow.js` need Playwright (`npm i -g playwright`).

### Where things are

    src/pages/**/index.html   one file per page; the first line is a JSON header (title, description, scripts)
    src/partials/             header and footer
    src/assets/site.css       the whole design system (one dark theme)
    src/assets/fx.js          motion: header, scroll reveals, counters, cursor glow
    src/partials/logo.html    the logo, redrawn as a vector
    src/assets/lamps-data.js  connections, presets and the incident ledger   <- add a case here
    src/assets/lamps-engine.js  verdicts, fixes, share codes, config reader
    src/assets/dns-data.js    DNS fingerprints                               <- add a service here
    src/assets/dns-engine.js  the domain scan and its scoring
    src/assets/dns-sample.js  the made-up zone behind the sample report
    src/static/               _headers, _redirects, robots.txt, llms.txt, security.txt
    tools/gen.js              writes the ledger and rule tables into the pages at build time

### Common changes

**Add an incident.** Append an object to `INCIDENTS` in `lamps-data.js` (copy an existing one). `u`, `p` and `x` are the
connection ids that carried strangers' words, private data and the way out. Rebuild: the ledger page, the home page
teaser, `incidents.json` and the "it has happened" matches in the test all update.

**Add a DNS fingerprint.** Append to `TXT`, `SPF`, `MX`, `NS`, `WEB` or `RUA` in `dns-data.js`. Only add patterns you
have seen in a vendor's setup guide or in a real record.

**Add a connection to the test.** Append to `CONNECTIONS` in `lamps-data.js`. Order matters: share links store one
digit per connection, so only ever add at the end.

**Change a price or plan.** `src/pages/index.html` (section `pricing`), `src/pages/tax/index.html`, `src/pages/lab/index.html`.

### Rules the pages follow

- No inline scripts and no `style=""` attributes. The security policy in `src/static/_headers` blocks both.
- The tools never call a ShieldDesk server. The domain report talks only to cloudflare-dns.com and dns.google.
- Forms are Netlify Forms (`early-access`, `wisp-reminders`). Turn on form detection in the Netlify dashboard.
- Fonts are self-hosted (Archivo and Martian Mono, SIL Open Font License; licence files are in `src/assets/fonts/`).

### Licence of the data

`dist/data/*.json` is published under CC BY 4.0.
