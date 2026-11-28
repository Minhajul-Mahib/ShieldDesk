/* ShieldDesk Domain Exposure Report: a made-up zone for the sample report.
   Every name here ends in .example, which can never be registered (RFC 2606), and every
   address is from the ranges reserved for documentation. Nothing here describes a real firm. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SDDnsSample = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var KEY = '"v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA' + new Array(58).join('sAmPl3') + 'IDAQAB"';
  var CF = ['dana.ns.cloudflare.com.', 'rick.ns.cloudflare.com.'];
  var OTHER = ['ns1.registrar-park.example.', 'ns2.registrar-park.example.'];
  var GOOGLE_MX = ['1 aspmx.l.google.com.', '5 alt1.aspmx.l.google.com.', '5 alt2.aspmx.l.google.com.'];

  var zone = {
    /* the senders these firms allow */
    '_spf.google.com TXT': ['"v=spf1 ip4:192.0.2.0/24 ~all"'],
    'servers.mcsv.net TXT': ['"v=spf1 ip4:198.51.100.0/24 ~all"'],
    'sendgrid.net TXT': ['"v=spf1 ip4:203.0.113.0/24 ~all"'],
    'spf.protection.outlook.com TXT': ['"v=spf1 ip4:192.0.2.128/25 -all"'],
    'secureserver.net TXT': ['"v=spf1 ip4:198.51.100.128/25 -all"'],

    /* Harborlight Tax & Books: the full sample */
    'harborlight.example NS': CF,
    'harborlight.example MX': GOOGLE_MX,
    'harborlight.example A': ['192.0.2.10'],
    'harborlight.example TXT': [
      '"v=spf1 include:_spf.google.com include:servers.mcsv.net include:sendgrid.net ~all"',
      '"google-site-verification=sample-0000000000000000000000000000000000000"',
      '"openai-domain-verification=dv-sample0000000000000000000000"',
      '"MS=ms00000000"',
      '"docusign=00000000-0000-0000-0000-000000000000"',
      '"ZOOM_verify_sample00000000000000000"',
      '"stripe-verification=sample0000000000000000000000000000000000000000000000000000000000"',
      '"atlassian-domain-verification=sample000000000000000000000000000000000000000000000000000000"'
    ],
    '_dmarc.harborlight.example TXT': ['"v=DMARC1; p=none; rua=mailto:dmarc@harborlight.example; pct=100"'],
    'google._domainkey.harborlight.example TXT': [KEY],
    'www.harborlight.example A': [['CNAME', 'harborlight.example.'], ['A', '192.0.2.10']],
    'portal.harborlight.example A': [['CNAME', 'sample-portal.azurewebsites.net.'], ['A', '192.0.2.44']],
    'blog.harborlight.example A': [['CNAME', 'sample-blog.ghost.io.'], ['A', '192.0.2.61']],
    'support.harborlight.example A': [['CNAME', 'sample-firm.zendesk.com.'], ['A', '192.0.2.70']],
    'status.harborlight.example A': { status: 3, answers: [['CNAME', 'sample-old-status.herokuapp.com.']] },
    /* three lookalikes, on the same made-up ending */
    'harboriight.example NS': OTHER,
    'harboriight.example MX': ['10 mail.harboriight.example.'],
    'harboriight.example A': ['203.0.113.9'],
    'harborlight-login.example NS': OTHER,
    'harborlight-login.example A': ['203.0.113.23'],
    'harborligt.example NS': OTHER,

    /* four more made-up firms for the bulk lab */
    'millbrook-cpa.example NS': CF,
    'millbrook-cpa.example MX': ['0 millbrook-cpa-example.mail.protection.outlook.com.'],
    'millbrook-cpa.example A': ['192.0.2.21'],
    'millbrook-cpa.example TXT': ['"v=spf1 include:spf.protection.outlook.com -all"', '"MS=ms11111111"'],
    '_dmarc.millbrook-cpa.example TXT': ['"v=DMARC1; p=reject; rua=mailto:reports@millbrook-cpa.example; np=reject"'],
    'selector1._domainkey.millbrook-cpa.example TXT': [['CNAME', 'selector1-millbrook-cpa-example._domainkey.sample.onmicrosoft.com.'], ['TXT', KEY]],
    'millbrook-cpa.example DS': ['2371 13 2 0000000000000000000000000000000000000000000000000000000000000000'],
    'millbrook-cpa.example CAA': ['0 issue "letsencrypt.org"'],
    '_mta-sts.millbrook-cpa.example TXT': ['"v=STSv1; id=20260901"'],
    '_smtp._tls.millbrook-cpa.example TXT': ['"v=TLSRPTv1; rua=mailto:tls@millbrook-cpa.example"'],

    'oak-and-ledger.example NS': OTHER,
    'oak-and-ledger.example MX': GOOGLE_MX,
    'oak-and-ledger.example A': ['192.0.2.31'],
    'oak-and-ledger.example TXT': ['"v=spf1 include:_spf.google.com ~all"'],
    'google._domainkey.oak-and-ledger.example TXT': [KEY],

    'ninthstreettax.example NS': ['ns57.domaincontrol.com.', 'ns58.domaincontrol.com.'],
    'ninthstreettax.example MX': ['0 smtp.secureserver.net.', '10 mailstore1.secureserver.net.'],
    'ninthstreettax.example A': ['192.0.2.41'],
    'ninthstreettax.example TXT': ['"google-site-verification=sample-1111111111111111111111111111111111111"'],

    'quayside-books.example NS': CF,
    'quayside-books.example MX': GOOGLE_MX,
    'quayside-books.example A': ['192.0.2.51'],
    'quayside-books.example TXT': ['"v=spf1 include:_spf.google.com ~all"', '"anthropic-domain-verification-sample0=sample00000000000000000000"'],
    '_dmarc.quayside-books.example TXT': ['"v=DMARC1; p=quarantine; pct=50; rua=mailto:dmarc@quayside-books.example"'],
    'google._domainkey.quayside-books.example TXT': [KEY]
  };

  return {
    domain: 'harborlight.example',
    firm: 'Harborlight Tax & Books',
    lab: ['harborlight.example', 'millbrook-cpa.example', 'oak-and-ledger.example', 'ninthstreettax.example', 'quayside-books.example'],
    zone: zone
  };
});
