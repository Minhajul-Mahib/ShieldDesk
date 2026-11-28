/* ShieldDesk Domain Exposure Report: open fingerprint list (v1).
   Each entry maps something visible in public DNS to the service behind it.
   Patterns come from vendors' own setup guides and from records seen in the wild.
   Licence for this data: CC BY 4.0. Corrections and additions welcome. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SDDnsData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CATS = {
    ai: 'AI tools',
    mail: 'Email',
    work: 'Workplace and identity',
    dev: 'Developer and cloud',
    sales: 'Sales and marketing',
    pay: 'Payments and commerce',
    sec: 'Security',
    host: 'DNS and web hosting'
  };

  /* TXT records at the domain itself: ownership checks that vendors ask you to publish */
  var TXT = [
    { re: /^openai-domain-verification=/i, name: 'OpenAI', cat: 'ai' },
    { re: /^anthropic-domain-verification-/i, name: 'Anthropic (Claude)', cat: 'ai' },
    { re: /^cursor-domain-verification-/i, name: 'Cursor', cat: 'ai' },
    { re: /^v=MCPv1\b/i, name: 'MCP Registry publisher key', cat: 'ai' },

    { re: /^MS=/, name: 'Microsoft 365', cat: 'work' },
    { re: /^google-site-verification=/i, name: 'Google', cat: 'work' },
    { re: /^google-gws-recovery-domain-verification=/i, name: 'Google Workspace', cat: 'work' },
    { re: /^apple-domain-verification=/i, name: 'Apple', cat: 'work' },
    { re: /^atlassian-domain-verification=/i, name: 'Atlassian', cat: 'work' },
    { re: /^atlassian-sending-domain-verification=/i, name: 'Atlassian', cat: 'work' },
    { re: /^slack-domain-verification=/i, name: 'Slack', cat: 'work' },
    { re: /^ZOOM_verify_/i, name: 'Zoom', cat: 'work' },
    { re: /^docusign=/i, name: 'Docusign', cat: 'work' },
    { re: /^adobe-idp-site-verification=/i, name: 'Adobe', cat: 'work' },
    { re: /^adobe-sign-verification=/i, name: 'Adobe Acrobat Sign', cat: 'work' },
    { re: /^dropbox-domain-verification=/i, name: 'Dropbox', cat: 'work' },
    { re: /^1password-site-verification=/i, name: '1Password', cat: 'sec' },
    { re: /^asv=/i, name: 'Asana', cat: 'work' },
    { re: /^linear-domain-verification=/i, name: 'Linear', cat: 'work' },
    { re: /^miro-verification=/i, name: 'Miro', cat: 'work' },
    { re: /^canva-site-verification=/i, name: 'Canva', cat: 'work' },
    { re: /^webexdomainverification\./i, name: 'Cisco Webex', cat: 'work' },
    { re: /^cisco-ci-domain-verification=/i, name: 'Cisco', cat: 'work' },
    { re: /^citrix-verification-code=/i, name: 'Citrix', cat: 'work' },
    { re: /^teamviewer-sso-verification=/i, name: 'TeamViewer', cat: 'work' },
    { re: /^logmein-verification-code=/i, name: 'GoTo (LogMeIn)', cat: 'work' },
    { re: /^smartsheet-site-validation=/i, name: 'Smartsheet', cat: 'work' },
    { re: /^foxit-domain-verification=/i, name: 'Foxit', cat: 'work' },
    { re: /^remote-domain-verification=/i, name: 'Remote', cat: 'work' },
    { re: /^airtable-verification=/i, name: 'Airtable', cat: 'work' },
    { re: /^protonmail-verification=/i, name: 'Proton Mail', cat: 'mail' },
    { re: /^zoho-verification=/i, name: 'Zoho', cat: 'mail' },
    { re: /^yandex-verification:/i, name: 'Yandex', cat: 'mail' },
    { re: /^yahoo-verification-key=/i, name: 'Yahoo', cat: 'mail' },
    { re: /^amazonses:/i, name: 'Amazon SES', cat: 'mail' },

    { re: /^docker-verification=/i, name: 'Docker', cat: 'dev' },
    { re: /^jetbrains-domain-verification=/i, name: 'JetBrains', cat: 'dev' },
    { re: /^postman-domain-verification=/i, name: 'Postman', cat: 'dev' },
    { re: /^gitlab-pages-verification-code=/i, name: 'GitLab Pages', cat: 'dev' },
    { re: /^mongodb-site-verification=/i, name: 'MongoDB Atlas', cat: 'dev' },
    { re: /^twilio-domain-verification=/i, name: 'Twilio', cat: 'dev' },
    { re: /^fastly-domain-delegation-/i, name: 'Fastly', cat: 'dev' },
    { re: /^status-page-domain-verification=/i, name: 'Atlassian Statuspage', cat: 'dev' },
    { re: /^loaderio=/i, name: 'Loader.io', cat: 'dev' },

    { re: /^stripe-verification=/i, name: 'Stripe', cat: 'pay' },
    { re: /^shopify-verification-code=/i, name: 'Shopify', cat: 'pay' },
    { re: /^paddle-verification=/i, name: 'Paddle', cat: 'pay' },

    { re: /^facebook-domain-verification=/i, name: 'Meta (Facebook)', cat: 'sales' },
    { re: /^linkedin-site-verification=/i, name: 'LinkedIn', cat: 'sales' },
    { re: /^pinterest-site-verification=/i, name: 'Pinterest', cat: 'sales' },
    { re: /^tiktok-developers-site-verification=/i, name: 'TikTok', cat: 'sales' },
    { re: /^klaviyo-site-verification=/i, name: 'Klaviyo', cat: 'sales' },
    { re: /^(brevo|sendinblue)-code:/i, name: 'Brevo', cat: 'sales' },
    { re: /^pardot[_\d]/i, name: 'Salesforce Account Engagement', cat: 'sales' },
    { re: /^00D[A-Za-z0-9]{12,15}=/, name: 'Salesforce', cat: 'sales' },
    { re: /^hubspot-developer-verification=/i, name: 'HubSpot', cat: 'sales' },
    { re: /^ahrefs-site-verification_/i, name: 'Ahrefs', cat: 'sales' },
    { re: /^drift-domain-verification=/i, name: 'Drift', cat: 'sales' },
    { re: /^mixpanel-domain-verify=/i, name: 'Mixpanel', cat: 'sales' },
    { re: /^trustpilot-one-time-domain-verification-/i, name: 'Trustpilot', cat: 'sales' },
    { re: /^zapier-domain-verification-challenge=/i, name: 'Zapier', cat: 'work' },

    { re: /^wiz-domain-verification=/i, name: 'Wiz', cat: 'sec' },
    { re: /^knowbe4-site-verification=/i, name: 'KnowBe4', cat: 'sec' },
    { re: /^have-i-been-pwned-verification=/i, name: 'Have I Been Pwned', cat: 'sec' },
    { re: /^h1-domain-verification=/i, name: 'HackerOne', cat: 'sec' },
    { re: /^bugcrowd-verification=/i, name: 'Bugcrowd', cat: 'sec' },
    { re: /^detectify-verification=/i, name: 'Detectify', cat: 'sec' },
    { re: /^_?globalsign-domain-verification=/i, name: 'GlobalSign', cat: 'sec' },
    { re: /^onetrust-domain-verification=/i, name: 'OneTrust', cat: 'sec' },
    { re: /^duo_sso_verification=/i, name: 'Duo', cat: 'sec' },
    { re: /^lastpass-verification-code=/i, name: 'LastPass', cat: 'sec' }

  ];

  /* include: entries inside the SPF record name everyone allowed to send mail as you */
  var SPF = [
    { m: '_spf.google.com', name: 'Google Workspace', cat: 'mail' },
    { m: 'spf.protection.outlook.com', name: 'Microsoft 365', cat: 'mail' },
    { m: 'amazonses.com', name: 'Amazon SES', cat: 'mail' },
    { m: 'sendgrid.net', name: 'Twilio SendGrid', cat: 'mail' },
    { m: 'mailgun.org', name: 'Mailgun', cat: 'mail' },
    { m: 'servers.mcsv.net', name: 'Mailchimp', cat: 'sales' },
    { m: 'spf.mandrillapp.com', name: 'Mailchimp Transactional', cat: 'sales' },
    { m: '_spf.salesforce.com', name: 'Salesforce', cat: 'sales' },
    { m: 'hubspotemail.net', name: 'HubSpot', cat: 'sales' },
    { m: 'mail.zendesk.com', name: 'Zendesk', cat: 'sales' },
    { m: 'spf.mtasv.net', name: 'Postmark', cat: 'mail' },
    { m: 'zoho.com', name: 'Zoho Mail', cat: 'mail' },
    { m: 'zohomail.com', name: 'Zoho Mail', cat: 'mail' },
    { m: 'zoho.eu', name: 'Zoho Mail', cat: 'mail' },
    { m: '_spf.protonmail.ch', name: 'Proton Mail', cat: 'mail' },
    { m: 'spf.messagingengine.com', name: 'Fastmail', cat: 'mail' },
    { m: 'spf.constantcontact.com', name: 'Constant Contact', cat: 'sales' },
    { m: 'emsd1.com', name: 'ActiveCampaign', cat: 'sales' },
    { m: 'spf.brevo.com', name: 'Brevo', cat: 'sales' },
    { m: 'spf.sendinblue.com', name: 'Brevo', cat: 'sales' },
    { m: 'mktomail.com', name: 'Adobe Marketo', cat: 'sales' },
    { m: '_spf.mlsend.com', name: 'MailerLite', cat: 'sales' },
    { m: 'spf.mailjet.com', name: 'Mailjet', cat: 'mail' },
    { m: 'relay.mailchannels.net', name: 'MailChannels', cat: 'mail' },
    { m: 'secureserver.net', name: 'GoDaddy email', cat: 'mail' },
    { m: 'emailsrvr.com', name: 'Rackspace Email', cat: 'mail' },
    { m: 'spf.titan.email', name: 'Titan Email', cat: 'mail' },
    { m: 'icloud.com', name: 'iCloud Mail', cat: 'mail' },
    { m: 'pphosted.com', name: 'Proofpoint', cat: 'sec' },
    { m: 'mimecast.com', name: 'Mimecast', cat: 'sec' },
    { m: 'email.freshdesk.com', name: 'Freshdesk', cat: 'sales' },
    { m: 'helpscoutemail.com', name: 'Help Scout', cat: 'sales' },
    { m: 'stspg-customer.com', name: 'Atlassian Statuspage', cat: 'dev' },
    { m: '_spf.atlassian.net', name: 'Atlassian', cat: 'work' },
    { m: 'shops.shopify.com', name: 'Shopify', cat: 'pay' },
    { m: '_spf.createsend.com', name: 'Campaign Monitor', cat: 'sales' },
    { m: 'spf.smtp2go.com', name: 'SMTP2GO', cat: 'mail' },
    { m: 'sparkpostmail.com', name: 'SparkPost', cat: 'mail' },
    { m: '_spf.elasticemail.com', name: 'Elastic Email', cat: 'mail' },
    { m: '_spf.qualtrics.com', name: 'Qualtrics', cat: 'sales' },
    { m: 'spf.exclaimer.net', name: 'Exclaimer', cat: 'mail' },
    { m: '_spf.mx.cloudflare.net', name: 'Cloudflare Email Routing', cat: 'mail' }
  ];

  /* where mail is delivered. kind: provider = the mailbox host, gateway = a filter in front of it */
  var MX = [
    { re: /(^|\.)google\.com$|googlemail\.com$/, name: 'Google Workspace', kind: 'provider' },
    { re: /mail\.protection\.outlook\.com$|\.mx\.microsoft$/, name: 'Microsoft 365', kind: 'provider' },
    { re: /ppe-hosted\.com$/, name: 'Proofpoint Essentials', kind: 'gateway' },
    { re: /pphosted\.com$/, name: 'Proofpoint', kind: 'gateway' },
    { re: /mimecast\.com$|mimecast\.co\.za$|mimecast-offshore\.com$/, name: 'Mimecast', kind: 'gateway' },
    { re: /barracudanetworks\.com$/, name: 'Barracuda', kind: 'gateway' },
    { re: /iphmx\.com$/, name: 'Cisco Secure Email', kind: 'gateway' },
    { re: /messagelabs\.com$/, name: 'Broadcom Email Security', kind: 'gateway' },
    { re: /trendmicro\.(com|eu)$/, name: 'Trend Micro Email Security', kind: 'gateway' },
    { re: /mailcontrol\.com$/, name: 'Forcepoint', kind: 'gateway' },
    { re: /hornetsecurity\.com$/, name: 'Hornetsecurity', kind: 'gateway' },
    { re: /mxrecord\.io$/, name: 'Cloudflare Email Security', kind: 'gateway' },
    { re: /mx\.cloudflare\.net$/, name: 'Cloudflare Email Routing', kind: 'provider' },
    { re: /zoho\.(com|eu|in)$/, name: 'Zoho Mail', kind: 'provider' },
    { re: /protonmail\.ch$/, name: 'Proton Mail', kind: 'provider' },
    { re: /messagingengine\.com$/, name: 'Fastmail', kind: 'provider' },
    { re: /secureserver\.net$/, name: 'GoDaddy email', kind: 'provider' },
    { re: /emailsrvr\.com$/, name: 'Rackspace Email', kind: 'provider' },
    { re: /icloud\.com$/, name: 'iCloud Mail', kind: 'provider' },
    { re: /titan\.email$/, name: 'Titan Email', kind: 'provider' },
    { re: /privateemail\.com$/, name: 'Namecheap Private Email', kind: 'provider' },
    { re: /hostinger\.com$/, name: 'Hostinger email', kind: 'provider' },
    { re: /ionos\.(com|de)$|1and1\.com$/, name: 'IONOS', kind: 'provider' },
    { re: /ovh\.net$/, name: 'OVH', kind: 'provider' },
    { re: /gandi\.net$/, name: 'Gandi', kind: 'provider' },
    { re: /migadu\.com$/, name: 'Migadu', kind: 'provider' },
    { re: /yandex\.(net|ru)$/, name: 'Yandex', kind: 'provider' },
    { re: /improvmx\.com$/, name: 'ImprovMX forwarding', kind: 'provider' },
    { re: /forwardemail\.net$/, name: 'Forward Email', kind: 'provider' },
    { re: /serverdata\.net$/, name: 'Intermedia', kind: 'provider' },
    { re: /mailgun\.org$/, name: 'Mailgun', kind: 'provider' }
  ];

  var NS = [
    { re: /cloudflare\.com$/, name: 'Cloudflare' },
    { re: /awsdns-/, name: 'Amazon Route 53' },
    { re: /domaincontrol\.com$/, name: 'GoDaddy' },
    { re: /googledomains\.com$|ns-cloud-[a-e]\d?\.googledomains\.com$/, name: 'Google Cloud DNS' },
    { re: /squarespacedns\.com$/, name: 'Squarespace' },
    { re: /azure-dns\./, name: 'Azure DNS' },
    { re: /registrar-servers\.com$/, name: 'Namecheap' },
    { re: /nsone\.net$/, name: 'NS1' },
    { re: /dnsimple\.com$|dnsimple-edge\./, name: 'DNSimple' },
    { re: /digitalocean\.com$/, name: 'DigitalOcean' },
    { re: /wixdns\.net$/, name: 'Wix' },
    { re: /bluehost\.com$/, name: 'Bluehost' },
    { re: /hostgator\.com$/, name: 'HostGator' },
    { re: /dreamhost\.com$/, name: 'DreamHost' },
    { re: /siteground\.net$/, name: 'SiteGround' },
    { re: /dns-parking\.com$|hostinger\.com$/, name: 'Hostinger' },
    { re: /ui-dns\.(com|de|org|biz)$/, name: 'IONOS' },
    { re: /ovh\.net$/, name: 'OVH' },
    { re: /gandi\.net$/, name: 'Gandi' },
    { re: /name\.com$/, name: 'Name.com' },
    { re: /worldnic\.com$/, name: 'Network Solutions' },
    { re: /ultradns\./, name: 'UltraDNS' },
    { re: /akam\.net$/, name: 'Akamai' },
    { re: /dynect\.net$/, name: 'Oracle Dyn' },
    { re: /vercel-dns\.com$/, name: 'Vercel' },
    { re: /linode\.com$/, name: 'Akamai (Linode)' },
    { re: /porkbun\.com$/, name: 'Porkbun' },
    { re: /dnsmadeeasy\.com$/, name: 'DNS Made Easy' },
    { re: /he\.net$/, name: 'Hurricane Electric' }
  ];

  /* where a name points (CNAME target) */
  var WEB = [
    { re: /netlify\.(app|com)$|netlifyglobalcdn\.com$/, name: 'Netlify', cat: 'host' },
    { re: /vercel-dns\.com$|vercel\.app$/, name: 'Vercel', cat: 'host' },
    { re: /github\.io$/, name: 'GitHub Pages', cat: 'host' },
    { re: /squarespace\.com$/, name: 'Squarespace', cat: 'host' },
    { re: /wixdns\.net$|wix\.com$/, name: 'Wix', cat: 'host' },
    { re: /myshopify\.com$/, name: 'Shopify', cat: 'pay' },
    { re: /webflow\.(io|com)$/, name: 'Webflow', cat: 'host' },
    { re: /wpengine\.com$|wpenginepowered\.com$/, name: 'WP Engine', cat: 'host' },
    { re: /wordpress\.com$/, name: 'WordPress.com', cat: 'host' },
    { re: /kinsta\.cloud$/, name: 'Kinsta', cat: 'host' },
    { re: /pantheonsite\.io$/, name: 'Pantheon', cat: 'host' },
    { re: /cloudfront\.net$/, name: 'Amazon CloudFront', cat: 'host' },
    { re: /azurewebsites\.net$|azureedge\.net$|trafficmanager\.net$/, name: 'Microsoft Azure', cat: 'host' },
    { re: /herokuapp\.com$|herokudns\.com$/, name: 'Heroku', cat: 'host' },
    { re: /hubspot\.net$|hs-sites\.com$|hubspotpagebuilder\.com$/, name: 'HubSpot', cat: 'sales' },
    { re: /ghs\.googlehosted\.com$/, name: 'Google', cat: 'work' },
    { re: /fastly\.net$/, name: 'Fastly', cat: 'host' },
    { re: /akamaiedge\.net$|edgekey\.net$|edgesuite\.net$/, name: 'Akamai', cat: 'host' },
    { re: /incapdns\.net$/, name: 'Imperva', cat: 'sec' },
    { re: /sucuri\.net$/, name: 'Sucuri', cat: 'sec' },
    { re: /cdn\.cloudflare\.net$/, name: 'Cloudflare', cat: 'host' },
    { re: /zendesk\.com$/, name: 'Zendesk', cat: 'sales' },
    { re: /freshdesk\.com$/, name: 'Freshdesk', cat: 'sales' },
    { re: /intercom\.help$|custom\.intercom\.help$/, name: 'Intercom', cat: 'sales' },
    { re: /helpscoutdocs\.com$/, name: 'Help Scout', cat: 'sales' },
    { re: /statuspage\.io$|stspg-customer\.com$/, name: 'Atlassian Statuspage', cat: 'dev' },
    { re: /gitbook\.io$|gitbook\.com$/, name: 'GitBook', cat: 'dev' },
    { re: /readme\.io$|readme\.com$/, name: 'ReadMe', cat: 'dev' },
    { re: /readthedocs\.io$/, name: 'Read the Docs', cat: 'dev' },
    { re: /greenhouse\.io$/, name: 'Greenhouse', cat: 'work' },
    { re: /lever\.co$/, name: 'Lever', cat: 'work' },
    { re: /bamboohr\.com$/, name: 'BambooHR', cat: 'work' },
    { re: /workable\.com$/, name: 'Workable', cat: 'work' },
    { re: /outlook\.com$|office\.com$|office365\.com$|lync\.com$|microsoftonline\.com$/, name: 'Microsoft 365', cat: 'work' },
    { re: /okta\.com$|oktapreview\.com$/, name: 'Okta', cat: 'sec' },
    { re: /auth0\.com$/, name: 'Auth0', cat: 'sec' },
    { re: /onelogin\.com$/, name: 'OneLogin', cat: 'sec' },
    { re: /sendgrid\.net$/, name: 'Twilio SendGrid', cat: 'mail' },
    { re: /mailgun\.org$/, name: 'Mailgun', cat: 'mail' },
    { re: /mcsv\.net$|list-manage\.com$/, name: 'Mailchimp', cat: 'sales' },
    { re: /klaviyomail\.com$|klaviyo\.com$/, name: 'Klaviyo', cat: 'sales' },
    { re: /ghost\.io$/, name: 'Ghost', cat: 'host' },
    { re: /medium\.com$/, name: 'Medium', cat: 'host' },
    { re: /onrender\.com$/, name: 'Render', cat: 'host' },
    { re: /fly\.dev$/, name: 'Fly.io', cat: 'host' },
    { re: /firebaseapp\.com$|web\.app$/, name: 'Firebase', cat: 'host' },
    { re: /teachable\.com$/, name: 'Teachable', cat: 'pay' },
    { re: /kajabi\.com$/, name: 'Kajabi', cat: 'pay' },
    { re: /calendly\.com$/, name: 'Calendly', cat: 'work' }
  ];

  /* who receives the DMARC reports */
  var RUA = [
    { re: /dmarcian\.(com|eu)$/, name: 'dmarcian' },
    { re: /vali\.email$/, name: 'Valimail' },
    { re: /easydmarc\.(us|eu|com)$/, name: 'EasyDMARC' },
    { re: /agari\.com$/, name: 'Agari' },
    { re: /emaildefense\.proofpoint\.com$/, name: 'Proofpoint' },
    { re: /ondmarc\.com$/, name: 'Red Sift OnDMARC' },
    { re: /powerdmarc\.com$/, name: 'PowerDMARC' },
    { re: /uriports\.com$/, name: 'URIports' },
    { re: /dmarc\.postmarkapp\.com$/, name: 'Postmark' },
    { re: /dmarcly\.com$/, name: 'DMARCLY' },
    { re: /sendmarc\.com$/, name: 'Sendmarc' },
    { re: /dmarcanalyzer\.com$|mimecastreport\.com$/, name: 'Mimecast DMARC Analyzer' },
    { re: /dmarc-reports\.cloudflare\.net$/, name: 'Cloudflare' },
    { re: /dmarc-report\.com$/, name: 'MxToolbox' },
    { re: /mailhardener\.com$/, name: 'Mailhardener' },
    { re: /dmarc\.brevo\.com$/, name: 'Brevo' },
    { re: /dmarcreport\.com$/, name: 'DMARC Report' },
    { re: /glockapps\.com$/, name: 'GlockApps' }
  ];

  /* DKIM selectors worth trying, and who usually owns them */
  var DKIM = [
    { sel: 'google', name: 'Google Workspace' }, { sel: 'selector1', name: 'Microsoft 365' }, { sel: 'selector2', name: 'Microsoft 365' },
    { sel: 'k1', name: 'Mailchimp' }, { sel: 'k2', name: 'Mailchimp' }, { sel: 'k3', name: 'Mailchimp' },
    { sel: 's1', name: 'Twilio SendGrid' }, { sel: 's2', name: 'Twilio SendGrid' },
    { sel: 'zoho', name: 'Zoho Mail' }, { sel: 'zmail', name: 'Zoho Mail' },
    { sel: 'protonmail', name: 'Proton Mail' }, { sel: 'protonmail2', name: 'Proton Mail' },
    { sel: 'fm1', name: 'Fastmail' }, { sel: 'fm2', name: 'Fastmail' },
    { sel: 'mandrill', name: 'Mailchimp Transactional' }, { sel: 'mailjet', name: 'Mailjet' },
    { sel: 'sig1', name: 'iCloud Mail' }, { sel: 'zendesk1', name: 'Zendesk' }, { sel: 'zendesk2', name: 'Zendesk' },
    { sel: 'cm', name: 'Campaign Monitor' }, { sel: 'pm', name: 'Postmark' }, { sel: 'mg', name: 'Mailgun' },
    { sel: 'kl', name: 'Klaviyo' }, { sel: 'default', name: '' }, { sel: 'dkim', name: '' }, { sel: 'mail', name: '' },
    { sel: 'smtp', name: '' }, { sel: 'key1', name: '' }
  ];

  /* names worth a look under the domain: they often point at outside services */
  var SUBS = ['www', 'mail', 'autodiscover', 'blog', 'shop', 'store', 'support', 'help', 'status', 'docs', 'app', 'portal',
    'go', 'email', 'click', 'links', 'careers', 'jobs', 'login', 'sso', 'cdn', 'api', 'dev', 'staging'];

  /* two-part public suffixes we need to recognise to find the registrable name */
  var SUFFIX2 = ['co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'me.uk', 'com.au', 'net.au', 'org.au', 'co.nz', 'co.za', 'com.br', 'com.mx',
    'co.in', 'com.sg', 'com.hk', 'co.jp', 'com.bd', 'com.pk', 'com.ng', 'co.ke', 'com.tr', 'com.ar', 'com.co', 'co.il', 'com.my', 'com.ph'];

  var LOOK_TLDS = ['com', 'co', 'net', 'org', 'io', 'us', 'biz', 'info', 'app', 'online', 'site', 'cm'];
  var LOOK_WORDS = ['login', 'secure', 'support', 'mail', 'online', 'portal', 'pay', 'inc', 'llc', 'hq'];

  return { version: 1, CATS: CATS, TXT: TXT, SPF: SPF, MX: MX, NS: NS, WEB: WEB, RUA: RUA, DKIM: DKIM, SUBS: SUBS, SUFFIX2: SUFFIX2, LOOK_TLDS: LOOK_TLDS, LOOK_WORDS: LOOK_WORDS };
});
