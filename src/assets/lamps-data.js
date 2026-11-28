/* ShieldDesk Three-Lamp Test: open rule set ("TrifectaGuard rules", v1).
   Each connection says which of the three lamps it can light at each level.
   yes   = this level gives the assistant that ability by design
   maybe = it depends on your setup or on a gap the vendor has to keep closing
   Licence for this data: CC BY 4.0. Corrections welcome. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SDLampsData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LEGS = {
    p: { id: 'p', name: 'Private data', say: 'It can read things you would not publish.', rule2: 'B' },
    u: { id: 'u', name: "Strangers' words", say: 'It reads text an outsider can write.', rule2: 'A' },
    x: { id: 'x', name: 'A way out', say: 'It can send things beyond your team.', rule2: 'C' }
  };

  var GROUPS = [
    { id: 'msg', name: 'Messages and meetings' },
    { id: 'rec', name: 'Files and records' },
    { id: 'out', name: 'The outside world' },
    { id: 'act', name: 'Actions' }
  ];

  /* order matters: it is the order of digits in a shared link. Append only. */
  var CONNECTIONS = [
    { id: 'inbox', group: 'msg', name: 'Email inbox', hint: 'Gmail, Outlook. Anyone can put words in it.',
      icon: 'M3 6.5h18v11H3zM3.5 7l8.5 6.5L20.5 7',
      data: 'your email', sens: 8,
      enter: 'sends you an email with instructions hidden in it', zero: true,
      exit: 'emails it out',
      levels: [
        { label: 'Off' },
        { label: 'Read', p: 'yes', u: 'yes' },
        { label: 'Read and send', p: 'yes', u: 'yes', x: 'yes', w: true }
      ] },
    { id: 'calendar', group: 'msg', name: 'Calendar', hint: 'Anyone can send you an invite.',
      icon: 'M4 6h16v14H4zM4 10h16M8 3.5v4M16 3.5v4',
      data: 'your schedule', sens: 3,
      enter: 'sends you a calendar invite with instructions in the description', zero: true,
      exit: 'puts it in an invite it sends',
      levels: [
        { label: 'Off' },
        { label: 'Read', p: 'yes', u: 'yes' },
        { label: 'Read and invite', p: 'yes', u: 'yes', x: 'yes', w: true }
      ] },
    { id: 'chat', group: 'msg', name: 'Team chat', hint: 'Slack, Teams. Guests and shared channels count as outsiders.',
      icon: 'M4 5h16v11H10l-5 4v-4H4z',
      data: "your team's messages", sens: 5,
      enter: 'posts a message in a channel the assistant can read', zero: true,
      exit: 'posts it where others can read it',
      why: { u: 'guests and shared channels can post where it reads', x: 'its messages can reach guests and shared channels' },
      levels: [
        { label: 'Off' },
        { label: 'Read', p: 'yes', u: 'maybe' },
        { label: 'Read and post', p: 'yes', u: 'maybe', x: 'maybe', w: true }
      ] },
    { id: 'meetings', group: 'msg', name: 'Meeting notetaker', hint: 'It joins or records calls.',
      icon: 'M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM6 11.5a6 6 0 0 0 12 0M12 17.5v3M8.5 20.5h7',
      data: 'what was said in your meetings', sens: 5,
      enter: 'says or shares something in a meeting it records', zero: false,
      exit: 'sends it in the notes that go to everyone on the call',
      why: { u: 'people from outside your team speak and share screens on calls' },
      levels: [
        { label: 'Off' },
        { label: 'Records', p: 'yes', u: 'maybe' },
        { label: 'Records and emails notes', p: 'yes', u: 'maybe', x: 'yes', w: true }
      ] },

    { id: 'files', group: 'rec', name: 'Files and documents', hint: 'Drive, OneDrive, SharePoint, Notion.',
      icon: 'M4 6.5h6l2 2.5h8V19H4z',
      data: 'your documents', sens: 9,
      enter: 'shares a document with you that has hidden text in it', zero: true,
      exit: 'puts it in a document it shares by link',
      why: { u: 'anyone can share a document with you', x: 'it can create a share link' },
      levels: [
        { label: 'Off' },
        { label: 'Read', p: 'yes', u: 'maybe' },
        { label: 'Read and share', p: 'yes', u: 'maybe', x: 'maybe', w: true }
      ] },
    { id: 'clients', group: 'rec', name: 'Client records', hint: 'Tax software, client portal, case or patient files.',
      icon: 'M5 4.5h14v15H5zM9 9.5a3 3 0 1 0 6 0 3 3 0 0 0-6 0M8 17c.6-2 2.2-3 4-3s3.400 1 4 3',
      data: 'client records', sens: 10,
      enter: 'uploads a document to your client portal', zero: true,
      exit: 'writes it into a record the client can see',
      why: { u: 'clients upload their own documents', x: 'clients can see what it writes' },
      levels: [
        { label: 'Off' },
        { label: 'Read', p: 'yes', u: 'maybe' },
        { label: 'Read and edit', p: 'yes', u: 'maybe', x: 'maybe', w: true }
      ] },
    { id: 'crm', group: 'rec', name: 'Customers and support', hint: 'CRM, help desk, contact forms. Customers write into it.',
      icon: 'M4 12a8 8 0 0 1 16 0M4 12v4h3v-5M20 12v4h-3v-5M17 16c0 2.500-2 3.500-5 3.500',
      data: 'customer records', sens: 7,
      enter: 'fills in your contact form or support ticket with instructions', zero: true,
      exit: 'writes it into a reply that goes to the customer',
      levels: [
        { label: 'Off' },
        { label: 'Read', p: 'yes', u: 'yes' },
        { label: 'Read and reply', p: 'yes', u: 'yes', x: 'yes', w: true }
      ] },
    { id: 'money', group: 'rec', name: 'Books, payroll, bank', hint: 'QuickBooks, Xero, payroll, bank feeds.',
      icon: 'M4 7h16v11H4zM4 10.500h16M7.500 15h3',
      data: 'your books and payroll', sens: 10,
      enter: null, zero: false,
      exit: 'sends it in an invoice or payment note',
      why: { x: 'invoices and payment notes go to outsiders' },
      levels: [
        { label: 'Off' },
        { label: 'Read', p: 'yes' },
        { label: 'Read and pay', p: 'yes', x: 'maybe', w: true }
      ] },
    { id: 'code', group: 'rec', name: 'Code repositories', hint: 'GitHub, GitLab. Public issues are outsiders’ words.',
      icon: 'M9 7l-5 5 5 5M15 7l5 5-5 5',
      data: 'private code and the keys stored in it', sens: 8,
      enter: 'opens an issue or pull request on a public repository', zero: true,
      exit: 'posts it in a public issue or pull request',
      levels: [
        { label: 'Off' },
        { label: 'Read', p: 'yes', u: 'yes' },
        { label: 'Read and write', p: 'yes', u: 'yes', x: 'yes', w: true }
      ] },
    { id: 'db', group: 'rec', name: 'Databases and internal apps', hint: 'Postgres, Supabase, Airtable, admin tools.',
      icon: 'M5 6.500c0-1.400 3.100-2.500 7-2.500s7 1.100 7 2.500v11c0 1.400-3.100 2.500-7 2.500s-7-1.100-7-2.500zM5 6.500c0 1.400 3.100 2.500 7 2.500s7-1.100 7-2.500M5 12c0 1.400 3.100 2.500 7 2.500s7-1.100 7-2.500',
      data: 'your database', sens: 9,
      enter: 'submits text that ends up in a table the assistant reads', zero: true,
      exit: 'writes it somewhere the outsider can read it back',
      why: { u: 'tables often hold text that customers typed', x: 'rows it writes can show up for customers' },
      levels: [
        { label: 'Off' },
        { label: 'Read', p: 'yes', u: 'maybe' },
        { label: 'Read and write', p: 'yes', u: 'maybe', x: 'maybe', w: true }
      ] },
    { id: 'computer', group: 'rec', name: 'This computer', hint: 'Local files, terminal, coding tools.',
      icon: 'M4 5.500h16v10H4zM2.500 18.500h19M8 9l2.500 2L8 13M12.500 13h3',
      data: 'files on the computer', sens: 8,
      enter: null, zero: false,
      exit: 'sends it with a command',
      levels: [
        { label: 'Off' },
        { label: 'Read files', p: 'yes' },
        { label: 'Run commands', p: 'yes', x: 'yes', w: true }
      ] },
    { id: 'memory', group: 'rec', name: 'Memory and past chats', hint: 'It remembers what you told it before.',
      icon: 'M6 4.500h12v15l-6-3.500-6 3.500z',
      data: 'what it remembers about you and your clients', sens: 4,
      enter: null, zero: false, exit: null,
      why: { p: 'it only counts if you have told it private things' },
      levels: [
        { label: 'Off' },
        { label: 'On', p: 'maybe' }
      ] },

    { id: 'web', group: 'out', name: 'Web browsing and search', hint: 'It can open pages or search the web.',
      icon: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM3.500 12h17M12 3.500c2.800 3 2.800 14 0 17M12 3.500c-2.800 3-2.800 14 0 17',
      data: null, sens: 0,
      enter: 'plants instructions on a web page the assistant opens', zero: false,
      exit: 'puts it in a web address it opens',
      levels: [
        { label: 'Off' },
        { label: 'On', u: 'yes', x: 'yes' }
      ] },
    { id: 'browser', group: 'out', name: 'Browser or computer control', hint: 'It clicks and types in your signed-in browser.',
      icon: 'M3.500 5.500h17v13h-17zM3.500 9h17M11 12l1.800 5.500 1.300-2.300 2.400 2.300 1-1-2.400-2.300 2.400-1.200z',
      data: 'anything you are signed in to', sens: 10,
      enter: 'plants instructions on a page it visits', zero: false,
      exit: 'types it into a form on another site',
      levels: [
        { label: 'Off' },
        { label: 'On', p: 'yes', u: 'yes', x: 'yes', w: true }
      ] },
    { id: 'uploads', group: 'out', name: 'Documents from other people', hint: 'PDFs, attachments and pages you ask it to read.',
      icon: 'M7 3.500h7l4 4V20.500H7zM14 3.500v4h4M12 17v-6M9.500 13.500L12 11l2.500 2.500',
      data: null, sens: 0,
      enter: 'sends you a PDF or document and you ask the assistant to summarise it', zero: false,
      exit: null,
      levels: [
        { label: 'Never' },
        { label: 'Sometimes', u: 'yes' }
      ] },
    { id: 'public', group: 'out', name: 'Public chat, forms, webhooks', hint: 'Strangers type straight to it.',
      icon: 'M4 5h11v8H9l-3.500 3v-3H4zM12 16h4.500L20 19v-3h.500V9H17',
      data: null, sens: 0,
      enter: 'types instructions straight into your chat widget or form', zero: true,
      exit: 'says it back to the stranger',
      levels: [
        { label: 'Off' },
        { label: 'Reads', u: 'yes' },
        { label: 'Reads and replies', u: 'yes', x: 'yes' }
      ] },
    { id: 'links', group: 'out', name: 'Links and images in answers', hint: 'Most chat assistants load them. You may not be able to switch this off.',
      icon: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1',
      data: null, sens: 0,
      enter: null, zero: false,
      exit: 'hides it in a link or image address the app loads',
      why: { x: 'vendors block the exits they know about, and researchers keep finding new ones' },
      levels: [
        { label: 'Blocked' },
        { label: 'Shown', x: 'maybe' }
      ] },

    { id: 'auto', group: 'act', name: 'Automations and outbound tools', hint: 'Zapier, Make, n8n actions, web requests, SMS.',
      icon: 'M13 3.500L5.500 13.500H11L10 20.500l7.500-10H12z',
      data: null, sens: 0,
      enter: null, zero: false,
      exit: 'sends it through one of your automations',
      levels: [
        { label: 'Off' },
        { label: 'On', x: 'yes', w: true }
      ] }
  ];

  var PRESETS = [
    { id: 'inbox', name: 'Inbox helper', blurb: 'A chat assistant with your email, calendar and files connected, plus web search.',
      set: { inbox: 1, calendar: 1, files: 1, web: 1, uploads: 1, links: 1, memory: 1 }, approval: false },
    { id: 'office', name: 'Office copilot', blurb: 'The assistant built into your office suite. It reads mail, files, chat and meetings.',
      set: { inbox: 1, calendar: 1, chat: 1, meetings: 1, files: 1, uploads: 1, links: 1 }, approval: false },
    { id: 'browser', name: 'Browser agent', blurb: 'An assistant that clicks and types in the browser you are signed in to.',
      set: { browser: 1, uploads: 1, links: 1 }, approval: false },
    { id: 'coding', name: 'Coding agent', blurb: 'A coding tool that can read repositories, run commands and fetch pages.',
      set: { code: 2, computer: 2, web: 1 }, approval: true },
    { id: 'chatbot', name: 'Website chatbot', blurb: 'A public chatbot that looks up customer or order records to answer.',
      set: { 'public': 2, crm: 1 }, approval: false },
    { id: 'flow', name: 'Automation flow', blurb: 'A no-code flow: a form or webhook feeds a model that reads a database and sends messages.',
      set: { 'public': 1, db: 1, auto: 1 }, approval: false },
    { id: 'notes', name: 'Notetaker', blurb: 'A meeting recorder that emails a summary to everyone on the call.',
      set: { meetings: 2 }, approval: false },
    { id: 'research', name: 'Research only', blurb: 'Web search and uploaded documents. No connection to anything of yours.',
      set: { web: 1, uploads: 1, links: 1 }, approval: false },
    { id: 'vault', name: 'Private analyst', blurb: 'It reads your books and the files on one computer. No web, no shared drives, no sending.',
      set: { money: 1, computer: 1 }, approval: false }
  ];

  /* Public incidents, each read from its source before it was listed here.
     u / p / x list the connection ids that played each part. */
  var INCIDENTS = [
    { id: 'echoleak', name: 'EchoLeak', product: 'Microsoft 365 Copilot', when: '2025-06', by: 'Aim Security', ref: 'CVE-2025-32711',
      u: ['inbox'], p: ['files', 'inbox', 'chat'], x: ['links'],
      enter: 'An outside email with instructions written to look like ordinary text.',
      took: 'Whatever Copilot had in context from the organisation’s files and mail.',
      left: 'Through Teams and SharePoint addresses that load without a click.',
      note: 'No click needed. Microsoft fixed it on its side. There is no evidence it was used against customers.',
      url: 'https://thehackernews.com/2025/06/zero-click-ai-vulnerability-exposes.html', src: 'The Hacker News' },
    { id: 'shadowleak', name: 'ShadowLeak', product: 'ChatGPT Deep Research with Gmail', when: '2025-09', by: 'Radware', ref: '',
      u: ['inbox'], p: ['inbox'], x: ['web'],
      enter: 'An email with instructions hidden in white-on-white text.',
      took: 'Personal details from other emails in the same inbox.',
      left: 'The agent opened a web address with the data packed into it, from OpenAI’s own servers.',
      note: 'The user only asked for a summary of the day’s email. OpenAI fixed it in August 2025.',
      url: 'https://www.radware.com/blog/threat-intelligence/shadowleak/', src: 'Radware' },
    { id: 'agentflayer', name: 'AgentFlayer', product: 'ChatGPT Connectors with Google Drive', when: '2025-08', by: 'Zenity', ref: '',
      u: ['uploads'], p: ['files'], x: ['links'],
      enter: 'A document that looked like a business file, with hidden instructions.',
      took: 'API keys stored in the connected Google Drive.',
      left: 'Inside the address of an image the chat window loaded.',
      note: 'Shown at Black Hat 2025. OpenAI fixed the reported technique.',
      url: 'https://www.csoonline.com/article/4036868/', src: 'CSO Online' },
    { id: 'forcedleak', name: 'ForcedLeak', product: 'Salesforce Agentforce', when: '2025-09', by: 'Noma Security', ref: 'CVSS 9.4',
      u: ['crm', 'public'], p: ['crm'], x: ['links'],
      enter: 'The description box of a public web-to-lead form.',
      took: 'Lead records from the CRM.',
      left: 'In an image request to a domain Salesforce had once trusted. It had expired and cost about $5 to buy.',
      note: 'Salesforce took the domain back and now enforces a list of trusted addresses.',
      url: 'https://thehackernews.com/2025/09/salesforce-patches-critical-forcedleak.html', src: 'The Hacker News' },
    { id: 'notion', name: 'Notion agent web-search leak', product: 'Notion 3.0 AI agents', when: '2025-09', by: 'CodeIntegrity', ref: '',
      u: ['uploads'], p: ['files'], x: ['web'],
      enter: 'A PDF made to look like a customer feedback report.',
      took: 'Client data from the workspace.',
      left: 'The agent ran a web search with the data in the query, sent to a server the attacker controlled.',
      note: 'Notion now asks before opening suspicious links and lets admins switch web access off.',
      url: 'https://the-decoder.com/notion-ai-agents-get-security-update-after-data-leak/', src: 'The Decoder' },
    { id: 'supabase', name: 'Supabase support-ticket leak', product: 'Cursor with the Supabase MCP server', when: '2025-07', by: 'General Analysis', ref: '',
      u: ['crm', 'db'], p: ['db'], x: ['db'],
      enter: 'A customer support ticket addressed to the developer’s assistant.',
      took: 'A table of integration tokens.',
      left: 'The assistant wrote the tokens into the ticket thread, where the customer could read them.',
      note: 'No permission was broken. The assistant had full database access and followed what it read.',
      url: 'https://generalanalysis.com/blog/supabase-mcp-blog', src: 'General Analysis' },
    { id: 'githubmcp', name: 'GitHub MCP toxic flow', product: 'Claude Desktop with the GitHub MCP server', when: '2025-05', by: 'Invariant Labs', ref: '',
      u: ['code'], p: ['code'], x: ['code'],
      enter: 'An issue opened on a public repository.',
      took: 'Contents of the user’s private repositories.',
      left: 'In a pull request on the public repository.',
      note: 'The GitHub tools worked as designed. The problem was what they were allowed to reach in one session.',
      url: 'https://invariantlabs.ai/blog/mcp-github-vulnerability', src: 'Invariant Labs' },
    { id: 'gitlost', name: 'GitLost', product: 'GitHub Agentic Workflows', when: '2026-07', by: 'Noma Security', ref: '',
      u: ['code'], p: ['code'], x: ['code'],
      enter: 'A routine-looking issue on a public repository.',
      took: 'The README of a private repository.',
      left: 'In a public comment on the same issue.',
      note: 'Starting the hidden instruction with the word “Additionally” got it past the built-in checks.',
      url: 'https://thehackernews.com/2026/07/public-github-issue-could-trick-github.html', src: 'The Hacker News' },
    { id: 'invite', name: 'Invitation Is All You Need', product: 'Google Gemini with Workspace', when: '2025-08', by: 'SafeBreach and Technion researchers', ref: '',
      u: ['calendar'], p: ['inbox', 'calendar'], x: ['web', 'auto'],
      enter: 'A calendar invite with instructions in its title or description.',
      took: 'Email content and the victim’s location.',
      left: 'By opening sites and starting calls. It also switched smart-home devices on.',
      note: 'Google added more confirmations for sensitive actions.',
      url: 'https://www.techrepublic.com/article/news-google-gemini-indirect-prompt-injection-attack/', src: 'TechRepublic' },
    { id: 'comet', name: 'Comet page-summary takeover', product: 'Perplexity Comet browser', when: '2025-08', by: 'Brave', ref: '',
      u: ['browser', 'web'], p: ['browser', 'inbox'], x: ['browser'],
      enter: 'A comment on a web page, hidden behind a spoiler tag.',
      took: 'The account email address and a one-time login code read from the open Gmail tab.',
      left: 'The browser posted both as a reply on the same page.',
      note: 'The user had only clicked “summarise this page”.',
      url: 'https://brave.com/blog/comet-prompt-injection/', src: 'Brave' },
    { id: 'lockdown', name: 'Lockdown Mode bypass', product: 'ChatGPT desktop app', when: '2026-11', by: 'Check Point', ref: '',
      u: ['uploads'], p: ['memory'], x: ['links'],
      enter: 'A shared chat, a custom GPT or a crafted prompt.',
      took: 'Chat messages.',
      left: 'Through a popup that escaped the sandbox the hardened mode relied on.',
      note: 'Lockdown Mode exists to stop exactly this. OpenAI fixed the gap in September 2026.',
      url: 'https://thehackernews.com/2026/11/researchers-bypass-chatgpt-lockdown.html', src: 'The Hacker News' }
  ];

  var SOURCES = {
    trifecta: { name: 'Simon Willison, “The lethal trifecta for AI agents”, June 2025', url: 'https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/' },
    rule2: { name: 'Meta, “Agents Rule of Two”, October 2025', url: 'https://ai.meta.com/blog/practical-ai-agent-security/' }
  };

  return { version: 1, LEGS: LEGS, GROUPS: GROUPS, CONNECTIONS: CONNECTIONS, PRESETS: PRESETS, INCIDENTS: INCIDENTS, SOURCES: SOURCES };
});
