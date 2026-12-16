/*
 * Mojo Vision data. Every count, date and status here stands in for live data
 * (CRM, ad platforms, intent, call notes, AI answer samples). The shapes matter:
 *
 *   Workstream  the marketing functions every initiative runs through
 *   Seat        a role on the team. People hold seats; 2 people or 30, same seats.
 *   Initiative  what the team is driving, with a metric and a plan of workstream bars
 *   Decision    a feed card for one seat. Approving it can hand the next card to another seat.
 *   Receipt     something Mojo did on its own
 */
(function (root) {
  'use strict';

  var workstreams = [
    { id: 'audiences', label: 'Audiences',  href: '../vision/index.html#w/audiences' },
    { id: 'content',   label: 'Content',    href: '../vision/index.html#w/content' },
    { id: 'campaigns', label: 'Campaigns',  href: '../vision/index.html#w/campaigns' },
    { id: 'paid',      label: 'Ad campaigns', href: '../vision/index.html#w/media' },
    { id: 'aeo',       label: 'AEO',        href: '../vision/index.html#w/aeo' },
    { id: 'pipeline',  label: 'Pipeline',   href: '../vision/index.html#w/pipeline' }
  ];

  /* The existing v2 apps, shown inside the Vision shell. */
  var spaces = {
    audiences: { label: 'Audiences', sub: 'Target accounts, buying groups and intent', url: 'AppWorkspace.html?app=audience-builder#dashboards' },
    content:   { label: 'Content',   sub: 'Messaging, creative and every asset', url: 'Creatives.html#library' },
    campaigns: { label: 'Campaigns', sub: 'Email nurtures, events, webinars and sales plays, start to finish. Ads they use live in Ad campaigns', native: true },
    media:     { label: 'Ad campaigns', sub: 'Every ad campaign on LinkedIn, Google and Demandbase: spend, pacing and what to do next', native: true, parent: 'campaigns' },
    aeo:       { label: 'AEO',       sub: 'Visibility in search and AI answer engines', url: 'AppWorkspace.html?app=aeo#dashboards' },
    pipeline:  { label: 'Pipeline',  sub: 'Pipeline, revenue and what to fund next', url: 'Portfolio.html' },
    company:   { label: 'Company',   sub: 'ICP, brand and context every workspace uses', url: 'Company.html' },
    rules:     { label: 'Rules',     sub: 'What Mojo may do on its own, and what needs a person', url: 'BestPractices.html' },
    ops:       { label: 'Ops', sub: 'Data health, lead routing and the handoff to sales', url: null, native: true },
    audit:     { label: 'Audit log', sub: 'Every change Mojo or your team made', url: null },
    canvases:  { label: 'Canvases', sub: 'Everything you and Mojo made', url: null },
    team:      { label: 'Apps', sub: 'Agents that do the work, their limits, and more to add', url: null },
    competitors: { label: 'Competitors', sub: 'What rivals changed and how to respond', url: null },
    inbound:   { label: 'Inbound', sub: 'Replies, chats and forms answered, meetings booked', url: null },
    import:    { label: 'Bring campaigns in', sub: 'Move campaigns, lists, forms and scoring into Mojo', url: null },
    connections: { label: 'Connections', sub: 'Data sources and channels', url: 'Connections.html', parent: 'company' },
    settings:  { label: 'Action permissions', sub: 'What Mojo may do', url: 'Settings.html', parent: 'rules' }
  };

  var seats = {
    cmo:     { name: 'CMO' },
    demand:  { name: 'Demand Gen' },
    paid:    { name: 'Paid Media' },
    content: { name: 'Content' },
    web:     { name: 'Web & AEO' },
    ops:     { name: 'Marketing Ops' }
  };
  var seatOrder = ['cmo', 'demand', 'paid', 'content', 'web'];

  var orgs = {
    small: { id: 'small', label: '2 people', size: 2, lead: 'dana', first: 'dana',
      people: [
        { id: 'dana', name: 'Dana Kim', title: 'Head of Marketing', seats: ['cmo', 'demand', 'paid', 'ops'] },
        { id: 'leo',  name: 'Leo Park', title: 'Marketing Manager', seats: ['content'] }
      ] },
    team: { id: 'team', label: '6 people', size: 6, lead: 'maya', first: 'jordan',
      people: [
        { id: 'maya',   name: 'Maya Chen',     title: 'CMO',             seats: ['cmo'] },
        { id: 'jordan', name: 'Jordan Reyes',  title: 'Demand Gen',      seats: ['demand'] },
        { id: 'priya',  name: 'Pam Nair',    title: 'Paid Media',      seats: ['paid'] },
        { id: 'sam',    name: 'Sam Okafor',    title: 'Content',         seats: ['content'] },
        { id: 'ava',    name: 'Ava Lindqvist', title: 'Web & AEO',       seats: ['web'] },
        { id: 'omar',   name: 'Omar Haddad',   title: 'Marketing Ops',   seats: ['ops'] }
      ] },
    large: { id: 'large', label: '30 people', size: 30, lead: 'maya', first: 'jordan',
      people: [
        { id: 'maya',   name: 'Maya Chen',     title: 'CMO',                          seats: ['cmo'] },
        { id: 'jordan', name: 'Jordan Reyes',  title: 'Demand Gen · Healthcare',      seats: ['demand'], pod: 'Healthcare' },
        { id: 'priya',  name: 'Pam Nair',    title: 'Paid Media · Healthcare',      seats: ['paid'], pod: 'Healthcare' },
        { id: 'sam',    name: 'Sam Okafor',    title: 'Content · Healthcare',         seats: ['content'], pod: 'Healthcare' },
        { id: 'marcus', name: 'Marcus Bell',   title: 'Demand Gen · Enterprise',      seats: ['demand', 'paid'], pod: 'Enterprise' },
        { id: 'nina',   name: 'Nina Patel',    title: 'Customer Marketing',           seats: ['content', 'demand'], pod: 'Customers' },
        { id: 'ava',    name: 'Ava Lindqvist', title: 'Web & AEO · Brand',            seats: ['web'], pod: 'Brand' },
        { id: 'omar',   name: 'Omar Haddad',   title: 'Marketing Ops',                seats: ['ops'] }
      ],
      pods: [
        { name: 'Healthcare', initiatives: ['healthcare', 'priorauth'] },
        { name: 'Enterprise', initiatives: ['winback'] },
        { name: 'Brand',      initiatives: ['answers'] },
        { name: 'Customers',  initiatives: ['expansion'] }
      ] }
  };

  /* Bars: [workstream, label, from, to, status, seat, decisionId?]
     status: done · active (Mojo running) · decision (needs a person) · planned */
  var initiatives = [
    { id: 'healthcare', name: 'Healthcare pipeline', goal: '$4.2M pipeline from mid-market healthcare',
      owner: 'demand', from: '2026-11-18', to: '2027-03-31',
      metric: { now: 2.6, target: 4.2, unit: '$M', pace: 106 }, share: 2.6,
      bars: [
        ['audiences', '212 accounts · 38 surging', '2026-11-18', '2027-03-31', 'active', 'demand'],
        ['content', '"Get paid for the care you give" + 6 ads', '2026-12-01', '2026-12-18', 'decision', 'content', 'd_angle'],
        ['content', 'Webinar kit', '2026-12-19', '2027-01-12', 'planned', 'content'],
        ['campaigns', 'Surging account play', '2026-12-01', '2027-03-15', 'decision', 'demand', 'd_journey'],
        ['paid', 'LinkedIn + Demandbase', '2026-12-01', '2027-03-31', 'decision', 'paid', 'd_shift'],
        ['aeo', 'Fix healthcare answers', '2026-12-05', '2027-01-31', 'decision', 'web', 'd_answers'],
        ['pipeline', '$60k from brand reserve', '2026-12-08', '2026-12-12', 'decision', 'cmo', 'd_budget'],
        ['pipeline', 'Weekly readout', '2026-12-13', '2027-03-31', 'active', 'cmo']
      ],
      milestones: [['2026-12-11', 'New ads'], ['2027-01-14', 'Webinar'], ['2027-02-15', 'Budget review']],
      learned: ['Pricing-page visits twice a week = 3× opp rate. Now weighted in Audiences.', 'Document ads beat single image 3:1 with finance buyers.'] },
    { id: 'winback', name: 'Tier 1 win-back', goal: 'Re-engage 40 stalled Tier 1 opportunities',
      owner: 'demand', from: '2026-11-30', to: '2027-02-15',
      metric: { now: 17, target: 40, unit: 're-engaged', pace: 82 }, share: 1.1,
      bars: [
        ['audiences', '40 opps + 9 new execs', '2026-11-30', '2026-12-08', 'done', 'demand'],
        ['content', 'Personal recaps', '2026-12-01', '2026-12-06', 'done', 'content'],
        ['campaigns', 'Sales + direct mail play', '2026-12-04', '2027-02-10', 'decision', 'demand', 'd_aes'],
        ['paid', 'Retargeting · $22k', '2026-12-04', '2027-02-15', 'active', 'paid'],
        ['pipeline', 'Renewal checkpoint', '2026-11-30', '2027-02-15', 'active', 'cmo']
      ],
      milestones: [['2026-12-16', 'Exec dinners'], ['2027-01-20', 'Renewals']],
      learned: ['Stalled deals with a new exec restart 2× more often.'] },
    { id: 'answers', name: 'Win AI answers', goal: 'Be the brand AI answers recommend for denial management software',
      owner: 'web', from: '2026-11-01', to: '2027-03-31',
      metric: { now: 22, target: 40, unit: '%', pace: 97 }, share: 0.6,
      bars: [
        ['audiences', '60 buyer questions', '2026-11-01', '2026-11-15', 'done', 'demand'],
        ['content', 'Fix 4 product pages', '2026-12-08', '2026-12-22', 'decision', 'content', 'd_pages'],
        ['paid', 'Perplexity test · $5k', '2026-12-04', '2026-12-18', 'active', 'paid'],
        ['aeo', 'Daily answer watch', '2026-11-01', '2027-03-31', 'active', 'web'],
        ['pipeline', 'AI-referred pipeline', '2026-11-15', '2027-03-31', 'active', 'cmo']
      ],
      milestones: [['2026-12-18', 'Test readout'], ['2027-02-01', 'Comparison pages']],
      learned: ['Pages with a plain FAQ get cited 3× more.'] },
    { id: 'expansion', name: 'Customer expansion', goal: '$1.5M expansion pipeline from current customers',
      owner: 'demand', from: '2026-12-01', to: '2027-03-31',
      metric: { now: 0.5, target: 1.5, unit: '$M', pace: 97 }, share: 0.5,
      bars: [
        ['audiences', '1,204 customers · 86 ready to expand', '2026-12-01', '2027-03-31', 'active', 'demand'],
        ['content', 'Prior auth upgrade guide', '2026-12-07', '2026-12-18', 'decision', 'content', 'd_upgrade'],
        ['campaigns', 'Expansion play with CSMs', '2026-12-08', '2027-03-15', 'active', 'demand'],
        ['paid', 'Customer retargeting · $8k', '2027-01-05', '2027-03-31', 'planned', 'paid'],
        ['pipeline', 'Monthly expansion review', '2026-12-15', '2027-03-31', 'active', 'cmo']
      ],
      milestones: [['2026-12-17', 'QBR kit'], ['2027-02-10', 'Customer summit']],
      learned: ['Customers who hit 90% seat usage expand 4× more often. Now weighted in Audiences.'] },
    { id: 'priorauth', name: 'Prior auth launch', goal: 'Book 120 demos for Prior Auth Assist in its first quarter',
      owner: 'content', from: '2026-12-01', to: '2027-03-15',
      metric: { now: 38, target: 120, unit: 'demos booked', pace: 91 }, share: 0.4,
      bars: [
        ['audiences', '640 accounts with prior-auth pain', '2026-12-01', '2026-12-10', 'done', 'demand'],
        ['content', 'Launch kit: page, video, 5 ads', '2026-12-03', '2026-12-17', 'decision', 'content', 'd_launch'],
        ['campaigns', 'Launch webinar + sales play', '2026-12-14', '2027-02-28', 'planned', 'demand'],
        ['paid', 'Launch ads · $30k', '2026-12-15', '2027-03-15', 'planned', 'paid'],
        ['aeo', 'Prior auth answers', '2026-12-10', '2027-03-15', 'active', 'web'],
        ['pipeline', 'Demo readout', '2026-12-20', '2027-03-15', 'active', 'cmo']
      ],
      milestones: [['2026-12-15', 'Launch day'], ['2027-01-28', 'Launch webinar']],
      learned: ['Teams already using our denials product book demos at 3× the rate of net-new accounts.'] }
  ];

  var goal = { label: 'Q1 pipeline', now: 7.4, target: 12, pace: 98, other: 2.2 };

  /* Decisions: written like the Campaigns feed cards. Short. */
  var decisions = [
    { id: 'd_track', kind: 'do', mins: 10, seat: 'ops', initiative: 'healthcare', ws: 'campaigns', type: 'Alert · 6 grouped',
      title: '6 campaigns stopped recording conversions.',
      body: 'Since the Nov 3 landing page update, the tag isn’t firing on 4 healthcare and 2 win-back campaigns. Spend continues, so results look worse than they are.',
      options: ['Pause spend until the tag is fixed', 'Keep running and ask Ava to fix the tag', 'Keep running, backfill from Salesforce'],
      cta: 'Apply', link: 'See the 6 campaigns', linkHref: '#w/campaigns/optimize',
      viz: { type: 'drop', series: [34,36,31,35,33,37,34,32,3,2,4,3,3,2], at: 8, atLabel: 'Nov 3: tracking broke', title: 'Conversions recorded per day', max: 40, rows: [['Before Nov 3', 34, '34', 'base'], ['Since Nov 3', 3, '3', 'warn']] },
      why: 'Grouped into one item instead of six. Details are in the Campaigns health column.', source: 'Google Tag Manager · LinkedIn Insight Tag' },
    { id: 'd_angle', kind: 'decide', mins: 5, seat: 'content', initiative: 'healthcare', ws: 'content', type: 'Message',
      title: 'Pick the lead message for healthcare.',
      body: 'Three ads are fatigued. Mojo drafted three angles from 14 won-deal calls.',
      options: ['"Get paid for the care you give"', '"One view of the patient journey"', '"Do more with a flat budget"'],
      cta: 'Use this angle', link: 'Compare angles', linkHref: '#w/content',
      viz: { type: 'dots', of: 14, title: 'Mentioned in won-deal calls', max: 14, rows: [['Denials', 9, '9 of 14', 'base'], ['Patient journey', 4, '4 of 14', ''], ['Flat budget', 1, '1 of 14', 'warn']] },
      why: '"Denials" came up in 9 of 14 won deals, and surging accounts read the denials guide 4× more than anything else.', source: 'Gong calls · Demandbase intent',
      handoff: { seat: 'paid', text: '6 new ads are ready to launch' }, unlocks: 'd_ads', bar: 'done' },
    { id: 'd_ads', kind: 'decide', mins: 3, seat: 'paid', initiative: 'healthcare', ws: 'paid', type: 'Launch', hidden: true,
      title: '6 ads with the new angle are ready.',
      body: 'Brand check passed. UTMs set. They replace the 3 fatigued ads.',
      options: ['Launch on LinkedIn and Demandbase', 'Launch on LinkedIn only', 'Hold for review'],
      cta: 'Launch ads', link: 'Preview ads',
      viz: { type: 'limit', title: 'Frequency on current ads', max: 8, rows: [['Current ads', 7.2, '7.2', 'warn'], ['Your limit', 5, '5', 'base']] },
      why: 'Same targeting as today: 212 accounts. Swapping now avoids another week at frequency 7.2.', source: 'LinkedIn Ads · Demandbase',
      handoff: { seat: 'content', text: 'Ads are live. Results Friday' } },
    { id: 'd_shift', kind: 'decide', mins: 2, seat: 'paid', initiative: 'healthcare', ws: 'paid', type: 'Budget shift',
      title: 'Move $18k from Google to LinkedIn.',
      body: 'For surging healthcare accounts, LinkedIn costs less than half per opportunity.',
      options: ['Move $18k', 'Move $9k and test', 'Keep the split'],
      cta: 'Approve shift', link: 'Open Media',
      viz: { type: 'versus', title: 'Cost per opportunity', max: 7100, rows: [['LinkedIn', 2950, '$2,950', 'base'], ['Google', 7100, '$7,100', 'warn']] },
      why: 'Four weeks of data, not a spike. Over Mojo’s $5k limit, so it’s Pam’s call; under $25k, so no CMO sign-off needed.', source: 'LinkedIn Ads · Google Ads · Salesforce',
      handoff: { seat: 'cmo', text: 'FYI: $18k moved to LinkedIn' }, bar: 'active' },
    { id: 'd_journey', kind: 'do', mins: 5, seat: 'demand', initiative: 'healthcare', ws: 'campaigns', type: 'Campaign',
      title: '11 accounts started surging overnight.',
      body: 'Add them to the surging account play. Their AEs are already set in Salesforce.',
      options: ['Add all 11', 'Add 9, ask AEs about 2 in open deals', 'Wait a week'],
      cta: 'Add them', link: 'See the 11 accounts', linkHref: '#w/audiences?go=intent-surge',
      viz: { type: 'people', title: 'Surging account play', max: 49, rows: [['In the campaign', 38, '38', 'base'], ['New this week', 11, '11', 'warn']] },
      why: 'The first 38 booked 14 meetings. 2 of the 11 are in open deals, so their AEs approve first.', source: 'Demandbase intent · Salesforce',
      handoff: { seat: 'cmo', text: '11 more accounts in the surging account play' }, bar: 'active' },
    { id: 'd_sla', kind: 'do', mins: 3, seat: 'demand', initiative: 'healthcare', ws: 'campaigns', type: 'Handoff',
      title: '3 sales-ready accounts waited 6 hours for an SDR.',
      body: 'Northbeam, Calder and Lakeshore hit sales-ready this morning. Their SDR is out today.',
      options: ['Route to the backup SDR now', 'Send to the account\'s AE', 'Wait for the SDR'],
      cta: 'Reroute', link: 'See routing rules', linkHref: '#w/rules',
      viz: { type: 'clock', title: 'Response time vs SLA', max: 8, rows: [['Waiting', 6.2, '6.2h', 'warn'], ['SLA', 4, '4h', 'base']] },
      why: 'Accounts contacted within 4 hours of sales-ready book meetings 2.3× more often.', source: 'Salesforce routing · Mojo scoring',
      handoff: { seat: 'cmo', text: 'FYI: 3 accounts rerouted to the backup SDR' } },
    { id: 'd_answers', kind: 'review', mins: 10, seat: 'web', initiative: 'healthcare', ws: 'aeo', type: 'AI answers',
      title: 'ChatGPT names Veritas Health first for denial management software.',
      body: 'It cites your old pricing page. Mojo drafted fixes to 2 pages and a comparison page.',
      options: ['Publish all 3 fixes', 'Publish the 2 page fixes only', 'Review drafts first'],
      cta: 'Publish fixes', link: 'See the answers', linkHref: '#w/aeo?go=best-chatgpt',
      viz: { type: 'share', title: 'Share of AI answers', max: 40, rows: [['Acme', 22, '22%', 'warn'], ['Top competitor', 34, '34%', 'base']] },
      why: 'Perplexity and Gemini cite the same stale page. The competitor has a healthcare comparison page; Acme doesn\'t.', source: 'ChatGPT · Perplexity · Gemini samples',
      handoff: { seat: 'content', text: 'Check 3 claims on the new comparison page' }, unlocks: 'd_claims', bar: 'active' },
    { id: 'd_claims', kind: 'review', mins: 10, seat: 'content', initiative: 'healthcare', ws: 'aeo', type: 'Claims', hidden: true,
      title: '3 competitor claims need a source.',
      body: 'The comparison page is live. Mojo couldn\'t confirm 3 claims.',
      options: ['Use Mojo\'s edits', 'Remove the 3 claims', 'Add customer quotes'],
      cta: 'Approve edits', link: 'Open page',
      viz: { type: 'waffle', title: 'Claims on the page', max: 12, rows: [['Sourced', 9, '9', 'base'], ['Unconfirmed', 3, '3', 'warn']] },
      why: 'Your rule: claims about competitors need a public source.', source: 'Best Practices' },
    { id: 'd_budget', kind: 'decide', mins: 5, seat: 'cmo', initiative: 'healthcare', ws: 'pipeline', type: 'Budget',
      title: 'Put $60k more into healthcare.',
      body: 'It\'s the only initiative beating pace. The brand reserve has $140k unspent.',
      options: ['Approve $60k', 'Approve $30k', 'Not now'],
      cta: 'Approve', link: 'See it in Pipeline', linkHref: '#w/pipeline',
      viz: { type: 'pace', title: 'Pace by initiative', max: 110, rows: [['Healthcare', 106, '106%', 'base'], ['Win-back', 82, '82%', 'warn']] },
      why: 'At today\'s cost per opportunity, $60k adds about $0.9M in pipeline. Over $25k, so it needs the CMO; new budget over $50k, so Finance signs too.', source: 'Salesforce · ad platforms',
      handoff: { seat: 'paid', text: 'Split the new $60k across channels' }, unlocks: 'd_split', bar: 'done' },
    { id: 'd_split', kind: 'decide', mins: 3, seat: 'paid', initiative: 'healthcare', ws: 'paid', type: 'Budget', hidden: true,
      title: 'Split the new $60k.',
      body: 'Mojo\'s split follows cost per opportunity for surging accounts.',
      options: ['LinkedIn 60 · Demandbase 30 · CTV 10', 'LinkedIn 70 · Demandbase 30'],
      cta: 'Use this split', link: 'Open Media',
      viz: { type: 'versus', title: 'Expected added pipeline', max: 1, rows: [['With CTV test', 0.9, '$0.9M', 'base'], ['Without', 0.85, '$0.85M', '']] },
      why: 'CTV is a small test aimed only at the 38 surging accounts.', source: 'Ad platforms' },
    { id: 'd_aes', kind: 'do', mins: 3, seat: 'demand', initiative: 'winback', ws: 'campaigns', type: 'Sales handoff',
      title: '3 stalled deals just woke up.',
      body: 'Northbeam Health, Calder Systems and Ridgeway each had 3+ people active in 48 hours.',
      options: ['Send AEs a Slack note now', 'Add to Friday\'s pipeline review'],
      cta: 'Notify AEs', link: 'See their activity', linkHref: '#i/winback/journey',
      viz: { type: 'target', title: 'Re-engaged opportunities', max: 40, rows: [['Re-engaged', 17, '17', 'base'], ['Pace needs', 21, '21', 'warn']] },
      why: 'Replies within a day double the meeting rate. Win-back is 18% behind pace.', source: 'Demandbase engagement · Salesforce',
      bar: 'active' },
    { id: 'd_pages', kind: 'review', mins: 15, seat: 'content', initiative: 'answers', ws: 'content', type: 'Page fixes',
      title: 'AI engines get 4 product pages wrong.',
      body: 'Pricing, HIPAA scope, integrations, implementation time.',
      options: ['Approve all 4 rewrites', 'Review one by one'],
      cta: 'Approve rewrites', link: 'See the 4 pages', linkHref: '#w/content?go=a-pricing-page',
      viz: { type: 'share', title: 'AI answers citing these pages', max: 100, rows: [['These 4 pages', 70, '70%', 'warn'], ['All other pages', 30, '30%', 'base']] },
      why: 'Each rewrite links its source. A plain-language FAQ is added to each page.', source: 'AI answer samples',
      handoff: { seat: 'web', text: '4 pages ready to publish' }, bar: 'done' },
    { id: 'd_upgrade', kind: 'review', mins: 10, seat: 'content', initiative: 'expansion', ws: 'content', type: 'Content',
      title: 'The prior auth upgrade guide is ready for 86 customers.',
      body: 'A 6-page guide on adding Prior Auth Assist, with each customer’s own denial numbers filled in.',
      options: ['Approve and send to CSMs', 'Review the draft first'],
      cta: 'Approve guide', link: 'See the draft', linkHref: '#i/expansion/content',
      viz: { type: 'share', title: 'Customers ready to expand', max: 100, rows: [['Above 90% seat usage', 62, '53', 'base'], ['Asked about prior auth', 38, '33', 'base']] },
      why: 'Customers above 90% seat usage expand 4× more often. 86 are there now.', source: 'Product usage · Gainsight',
      bar: 'decision' },
    { id: 'd_launch', kind: 'review', mins: 20, seat: 'content', initiative: 'priorauth', ws: 'content', type: 'Launch kit',
      title: 'Approve the Prior Auth Assist launch kit before Dec 15.',
      body: 'Launch page, a 90-second video and 5 ads. Product signed off on the claims Tuesday.',
      options: ['Approve the kit', 'Approve the page, hold the ads', 'Send back with notes'],
      cta: 'Approve kit', link: 'See the kit', linkHref: '#i/priorauth/content',
      why: 'Launch day is Dec 15. Ads need 2 days in LinkedIn review.', source: 'Launch plan · Product sign-off',
      handoff: { seat: 'paid', text: '5 launch ads ready to traffic' }, bar: 'decision' }
  ];

  var receipts = [
    { seat: 'demand',  initiative: 'healthcare', ws: 'audiences', type: 'Audience',   title: 'Added 9 surging accounts, dropped 4 that went cold.' },
    { seat: 'demand',  initiative: 'healthcare', ws: 'campaigns', type: 'Campaign',    title: 'Paused emails for 6 people who booked meetings.' },
    { seat: 'paid',    initiative: 'healthcare', ws: 'paid',      type: 'Spend',      title: 'Paused 2 Google ad groups. Saved $3.1k.' },
    { seat: 'paid',    initiative: 'healthcare', ws: 'paid',      type: 'Tracking',   title: 'Fixed UTMs on 14 LinkedIn ads before launch.' },
    { seat: 'content', initiative: 'healthcare', ws: 'content',   type: 'Brand check', title: 'Fixed 2 of 22 new assets (logo spacing, footnote).' },
    { seat: 'web',     initiative: 'answers',    ws: 'aeo',       type: 'AI answers', title: 'Mentions up from 19% to 22% across 60 questions.' },
    { seat: 'cmo',     initiative: 'healthcare', ws: 'pipeline',  type: 'Readout',    title: 'Built Monday\'s exec readout.' },
    { seat: 'cmo',     initiative: 'winback',    ws: 'pipeline',  type: 'Pace',       title: 'Flagged win-back at 82% of pace.' }
  ];

  var timeline = { start: '2026-11-01', end: '2027-03-31', today: '2026-12-09' };

  /* The real marketing work inside each initiative, by area.
     status: live · draft · decision · planned · done */
  var assets = {
    healthcare: {
      audiences: {
        stats: [['212', 'target accounts'], ['38', 'surging now'], ['1,140', 'buying-group contacts']],
        lists: [
          ['Mid-market healthcare ICP', 'Base list', 212, '1,140 contacts', 'Every campaign', 'Fresh · 2 days', '78% LinkedIn match', '$2.6M pipeline, 41 opps'],
          ['Surging this week', 'Intent', 38, '204 contacts', 'Surging account play · LinkedIn', 'Updates daily', 'Demandbase intent', '14 meetings'],
          ['Revenue-cycle buying group', 'Roles', 188, '640 contacts', 'Denials nurture · Webinar', 'Fresh · 4 days', 'CFO, VP Rev Cycle, CIO', '8 opps'],
          ['Pricing-page visitors', 'Website', 27, '61 contacts', 'Retargeting on LinkedIn + Demandbase', 'Updates hourly', 'Visited twice in 14 days', '5 meetings'],
          ['Webinar registrants', 'Event', 41, '88 contacts', 'Attendees to SDR', 'Live', 'Denials in 2027', 'Event Jan 14'],
          ['Tier 1 executives', 'Named', 20, '20 contacts', 'Executive kit', 'Hand-picked by AEs', 'Direct mail addresses checked', 'Kit ships Jan 20']
        ],
        exclude: [['Open opportunities', 31], ['Current customers', 1204], ['Competitors', 12]],
        accounts: [['Northbeam Health', 1], ['Calder Health System', 1], ['Ridgeway Medical', 1], ['Summit Valley Care', 1], ['Bayside Physicians', 0], ['Clearwater Health', 1], ['Pinecrest Medical', 0], ['Harbor Point Health', 1], ['Meridian Care', 0], ['Oakline Health', 1], ['Westfield Clinics', 0], ['Lakeshore Health', 1]],
        roles: [['CFO', 212, 'Economic buyer'], ['VP Revenue Cycle', 188, 'Champion'], ['CIO', 161, 'Technical'], ['Dir. Patient Access', 140, 'User'], ['Procurement', 96, 'Blocker']],
        topics: ['Denials management', 'Revenue cycle automation', 'Patient engagement', 'Prior authorization', 'Competitor: Veritas Health', 'Competitor: ClaimPath']
      },
      content: {
        message: { angle: 'Get paid for the care you give', line: 'Most denied claims can be recovered. See how much your team is leaving unpaid.', decision: 'd_angle' },
        items: [
          { kind: 'ad', img: 'assets/acme-creative-buyers.svg', name: 'Every buyer. One flow.', channel: 'LinkedIn', status: 'live', stat: 'Frequency 7.2 · fatigued' },
          { kind: 'ad', img: 'assets/acme-creative-handoff.svg', name: 'Clean handoffs', channel: 'Demandbase', status: 'live', stat: 'CTR 0.41%' },
          { kind: 'ad', img: 'assets/acme-creative-momentum.svg', name: 'Keep momentum', channel: 'LinkedIn', status: 'live', stat: 'CTR 0.38%' },
          { kind: 'email', name: 'AE intro: get paid for the care you give', status: 'draft', stat: '3-email sequence' },
          { kind: 'page', name: 'Healthcare landing page', status: 'live', stat: '4.1% conversion' },
          { kind: 'event', name: 'Webinar: Denials in 2027', status: 'planned', stat: 'Jan 14 · 41 registered' },
          { kind: 'doc', name: 'Sales one-pager + talk track', status: 'draft', stat: 'For 6 AEs' },
          { kind: 'doc', name: 'Case study: Lakeshore Health', status: 'live', stat: 'Read by 22 accounts' }
        ]
      },
      journey: {
        programs: [
          { name: 'Surging account play', type: 'Sales play', ch: ['linkedin.png', 'salesforce.png', 'gong.svg'], status: 'live', size: '38 accounts', metric: '14 meetings' },
          { name: 'Denials nurture', type: 'Email nurture', ch: ['salesforce.png'], status: 'live', size: '1,140 contacts', metric: '38% open · 6% reply' },
          { name: 'Webinar: Denials in 2027', type: 'Event', ch: ['linkedin.png'], status: 'building', size: 'Jan 14', metric: '41 registered' },
          { name: 'Healthcare web experience', type: 'Website', ch: [], status: 'live', size: '212 accounts', metric: '4.1% convert' },
          { name: 'Executive kit', type: 'Direct mail', ch: [], status: 'planned', size: '20 Tier 1', metric: 'Ships Jan 20' }
        ],
        stages: [['Aware', 212], ['Engaged', 118], ['Sales-ready', 61], ['Accepted', 55], ['Meeting', 52], ['Opportunity', 41]],
        handoffs: [
          { from: 'Mojo', to: 'SDR', what: 'Sales-ready account routed', sla: '4h', met: 92, note: '3 waited 6h+', warn: true },
          { from: 'SDR', to: 'AE', what: 'Meeting booked and accepted', sla: '24h', met: 100, note: 'All 52 accepted' },
          { from: 'AE', to: 'Mojo', what: 'Closed-lost back to nurture', sla: '7d', met: 100, note: '6 recycled' }
        ],
        rules: ['Sales-ready = fit + intent + 2 engaged people', 'Route by Salesforce territory', 'Skip open opps and customers', 'Max 3 touches a week per person']
      },
      media: {
        budget: { spent: 86, total: 140 },
        channels: [
          { logo: 'linkedin.png', name: 'LinkedIn', spend: 52, cpo: '$2,950', trend: 'best', decision: 'd_shift' },
          { logo: 'demandbase.png', name: 'Demandbase', spend: 24, cpo: '$3,400', trend: 'good' },
          { logo: 'google-ads.svg', name: 'Google Ads', spend: 10, cpo: '$7,100', trend: 'worst' },
          { logo: null, name: 'CTV', spend: 0, cpo: 'Test planned', trend: 'planned' }
        ]
      },
      aeo: {
        share: 22, target: 40,
        questions: [
          ['Best denial management software', { chatgpt: 'competitor', perplexity: 'mentioned', gemini: 'competitor' }],
          ['How to reduce claim denials with marketing data', { chatgpt: 'mentioned', perplexity: 'cited', gemini: 'mentioned' }],
          ['Acme vs Veritas Health for health systems', { chatgpt: 'competitor', perplexity: 'competitor', gemini: 'missing' }],
          ['Revenue cycle software for mid-size hospitals', { chatgpt: 'missing', perplexity: 'mentioned', gemini: 'missing' }]
        ],
        decision: 'd_answers'
      },
      results: {
        funnel: [['Targeted', 212], ['Engaged', 118], ['Meetings', 52], ['Opportunities', 41]],
        pipeline: '$2.6M', roi: '30×', roiNote: 'pipeline per $1 spent', lift: '+34%', liftNote: 'vs 10% holdout',
        decision: 'd_budget'
      }
    },
    winback: {
      audiences: { lists: [['Closed-lost Tier 1', 'Named', 40, '212 contacts', 'Personal recap · Retargeting', 'Fresh · 1 day', 'Lost in the last 18 months', '9 back in pipeline'], ['New executives', 'Job change', 9, '9 contacts', 'Executive dinners', 'Updates daily', 'From LinkedIn job changes', '6 accepted dinner'], ['Woke up this week', 'Intent', 3, '14 contacts', 'Wake-up alerts', 'Updates daily', 'Demandbase intent', '3 alerts to AEs']], exclude: [['Open opportunities', 6]], stats: [['40', 'stalled opportunities'], ['9', 'new executives'], ['3', 'woke up this week']],
        accounts: [['Northbeam Health', 1], ['Calder Systems', 1], ['Ridgeway Partners', 1], ['Granite Logistics', 0], ['Vantage Retail', 0], ['Orchard Foods', 0]],
        roles: [['New VP Finance', 4, 'Re-entry point'], ['New CIO', 3, 'Re-entry point'], ['Original champion', 31, 'Still there']], topics: ['Renewal', 'Budget planning 2027'] },
      content: { message: { angle: 'What changed since you last looked', line: 'A one-page recap per account, tuned to what they evaluated.' },
        items: [{ kind: 'doc', name: '40 personal recaps', status: 'done', stat: 'Sent Dec 4' }, { kind: 'event', name: 'Executive dinners', status: 'planned', stat: 'Dec 16 · 10 accounts' }, { kind: 'email', name: 'AE follow-up', status: 'live', stat: '38% reply rate' }] },
      journey: { programs: [{ name: 'Personal recap', type: 'Sales play', ch: ['salesforce.png'], status: 'live', size: '40 opps', metric: '38% reply' }, { name: 'Executive dinners', type: 'Event', ch: [], status: 'building', size: '10 accounts', metric: 'Dec 16' }, { name: 'Buying-group retargeting', type: 'Paid', ch: ['linkedin.png', 'demandbase.png'], status: 'live', size: '31 accounts', metric: '$22k' }],
        stages: [['Stalled', 40], ['Engaged', 26], ['Re-engaged', 17], ['Meeting', 12], ['Back in pipeline', 9]],
        handoffs: [{ from: 'Mojo', to: 'AE', what: 'Wake-up alert in Slack', sla: '1h', met: 100, note: '17 sent' }, { from: 'AE', to: 'Mojo', what: 'No reply after 2 weeks', sla: '14d', met: 100, note: '5 back to nurture' }],
        rules: ['Only the account\'s own AE reaches out', 'No touches during active negotiations'] },
      media: { budget: { spent: 10.5, total: 22 }, channels: [{ logo: 'linkedin.png', name: 'LinkedIn', spend: 6, cpo: '$2,950', trend: 'best' }, { logo: 'demandbase.png', name: 'Demandbase', spend: 4.5, cpo: '$2,300', trend: 'good' }] },
      results: { funnel: [['Stalled', 40], ['Engaged', 26], ['Re-engaged', 17], ['Back in pipeline', 9]], pipeline: '$1.1M', roi: '105×', roiNote: 'pipeline per $1 spent', lift: '82%', liftNote: 'of pace' }
    },
    answers: {
      audiences: { stats: [['60', 'buyer questions'], ['4', 'AI engines'], ['3', 'buyer roles']], accounts: [], roles: [['CFO questions', 22, ''], ['CMO questions', 19, ''], ['Rev cycle questions', 19, '']], topics: ['ABM for healthcare', 'Intent data', 'Claim denials'] },
      content: { message: { angle: 'Plain answers, with sources', line: 'Every product page gets an FAQ that answer engines can quote.' },
        items: [{ kind: 'page', name: 'Pricing page', status: 'decision', stat: 'Cited with old prices' }, { kind: 'page', name: 'HIPAA scope', status: 'decision', stat: 'Facts out of date' }, { kind: 'page', name: 'Healthcare FAQ', status: 'live', stat: 'Cited 3× more' }, { kind: 'page', name: 'Comparison page', status: 'planned', stat: 'Feb 1' }] },
      journey: [],
      media: { budget: { spent: 9.6, total: 17 }, channels: [{ logo: 'linkedin.png', name: 'LinkedIn', spend: 6.4, cpo: '$6,400', trend: 'watch' }, { logo: null, name: 'Perplexity sponsored', spend: 3.2, cpo: '1.9% CTR', trend: 'good' }] },
      aeo: { share: 22, target: 40, questions: [['Best denial management software', { chatgpt: 'competitor', perplexity: 'mentioned', gemini: 'competitor' }], ['How to reduce claim denials', { chatgpt: 'cited', perplexity: 'cited', gemini: 'mentioned' }], ['Denial management software pricing', { chatgpt: 'mentioned', perplexity: 'mentioned', gemini: 'missing' }]] },
      results: { funnel: [['AI-referred visits', 1840], ['Demo requests', 31], ['Opportunities', 4]], pipeline: '$0.6M', roi: '3.1×', roiNote: 'AI-referred visits', lift: '2×', liftNote: 'demo rate vs site' }
    },
    expansion: {
      audiences: { stats: [['1,204', 'customers'], ['86', 'ready to expand'], ['410', 'champions']],
        lists: [['Ready to expand', 'Usage', 86, '410 contacts', 'Expansion play · Upgrade guide', 'Updates daily', 'Above 90% seat usage', '$0.5M pipeline, 9 opps'], ['Asked about prior auth', 'Intent', 33, '96 contacts', 'Upgrade guide', 'Updates daily', 'Support tickets and QBR notes', '4 meetings'], ['Renewing in Q1', 'Renewal', 140, '520 contacts', 'QBR kit', 'Fresh · 1 day', 'From Salesforce renewals', 'QBRs start Dec 17']],
        accounts: [['Lakeshore Health', 1], ['Northbeam Health', 1], ['Bayside Physicians', 1], ['Clearwater Health', 0]],
        roles: [['Champion', 86, 'Daily user'], ['CFO', 74, 'Signs the upgrade'], ['CSM', 12, 'Our side']], topics: ['Prior authorization', 'Seat usage', 'Renewal'] },
      content: { message: { angle: 'You’re already saving on denials. Here’s the next 20%.', line: 'Each customer sees their own numbers.' },
        items: [{ kind: 'doc', name: 'Prior auth upgrade guide', status: 'decision', stat: 'Ready for review' }, { kind: 'doc', name: 'QBR kit', status: 'planned', stat: 'Dec 17' }, { kind: 'email', name: 'CSM intro email', status: 'live', stat: '44% opened' }] },
      journey: { programs: [{ name: 'Expansion play', type: 'Sales play', ch: ['salesforce.png'], status: 'live', size: '86 customers', metric: '9 opps' }, { name: 'QBR kit', type: 'Email nurture', ch: [], status: 'building', size: '140 renewals', metric: 'Dec 17' }, { name: 'Customer retargeting', type: 'Paid', ch: ['linkedin.png'], status: 'planned', size: '1,204 customers', metric: 'Jan 5' }],
        stages: [['Ready to expand', 86], ['Engaged', 40], ['Sales-ready', 16], ['Accepted', 13], ['Opportunity', 9]], handoffs: [{ from: 'Mojo', to: 'CSM', what: 'Ready-to-expand alert', sla: '1d', met: 96, note: '24 sent' }], rules: ['CSM reaches out first, never sales', 'No upsell during an open support escalation'] },
      media: { budget: { spent: 0.8, total: 8 }, channels: [{ logo: 'linkedin.png', name: 'LinkedIn', spend: 0.8, cpo: '—', trend: 'new' }] },
      results: { funnel: [['Ready to expand', 86], ['Engaged', 41], ['Meeting', 17], ['Opportunities', 9]], pipeline: '$0.5M', roi: '62×', roiNote: 'pipeline per $1 spent', lift: '94%', liftNote: 'of pace' }
    },
    priorauth: {
      audiences: { stats: [['640', 'target accounts'], ['112', 'denials customers'], ['2,300', 'contacts']],
        lists: [['Prior-auth pain', 'Intent', 640, '2,300 contacts', 'Launch ads · Launch webinar', 'Updates daily', 'Researching prior authorization', '24 demos'], ['Denials customers', 'Customers', 112, '480 contacts', 'Launch email · CSM play', 'Fresh · 1 day', 'Already use the denials product', '14 demos']],
        accounts: [['Ridgeway Medical', 1], ['Summit Valley Care', 1], ['Harbor Point Health', 0]],
        roles: [['VP Revenue Cycle', 410, 'Champion'], ['Dir. Patient Access', 360, 'User'], ['CFO', 300, 'Economic buyer']], topics: ['Prior authorization', 'Payer rules', 'Patient access'] },
      content: { message: { angle: 'Prior auth in minutes, not days', line: 'Show the before and after on one real request.' },
        items: [{ kind: 'page', name: 'Launch page', status: 'decision', stat: 'Ready for review' }, { kind: 'doc', name: '90-second video', status: 'decision', stat: 'Ready for review' }, { kind: 'ad', name: '5 launch ads', status: 'decision', stat: 'Ready for review' }, { kind: 'event', name: 'Launch webinar', status: 'planned', stat: 'Jan 28' }] },
      journey: { programs: [{ name: 'Launch email to customers', type: 'Email nurture', ch: [], status: 'scheduled', size: '480 contacts', metric: 'Dec 15' }, { name: 'Launch ads', type: 'Paid', ch: ['linkedin.png', 'demandbase.png'], status: 'building', size: '640 accounts', metric: 'Dec 15' }, { name: 'Launch webinar', type: 'Event', ch: [], status: 'planned', size: '640 accounts', metric: 'Jan 28' }],
        stages: [['First launch wave', 160], ['Engaged', 84], ['Sales-ready', 44], ['Accepted', 38], ['Opportunity', 26]], handoffs: [{ from: 'Mojo', to: 'SDR', what: 'Demo request', sla: '2h', met: 92, note: '38 booked' }], rules: ['Customers hear about it before the public launch'] },
      media: { budget: { spent: 2.1, total: 30 }, channels: [{ logo: 'linkedin.png', name: 'LinkedIn', spend: 1.4, cpo: '—', trend: 'new' }, { logo: 'demandbase.png', name: 'Demandbase', spend: 0.7, cpo: '—', trend: 'new' }] },
      results: { funnel: [['First launch wave', 160], ['Engaged', 84], ['Demos booked', 38], ['Opportunities', 26]], pipeline: '$0.4M', roi: '19×', roiNote: 'pipeline per $1 spent', lift: '91%', liftNote: 'of pace' }
    }
  };

  /* Touches: what reaches the buyer, in order. [date, label, channel logo, count, unit, kind]
     kind: touch · event · handoff */
  var touches = {
    healthcare: [
      { program: 'Surging account play', type: 'Sales play', items: [['2026-12-01', 'LinkedIn document ad', 'linkedin.png', 212, 'reached'], ['2026-12-03', 'Email from their AE', 'salesforce.png', 96, 'opened'], ['2026-12-08', 'SDR call', 'gong.svg', 14, 'meetings', 'handoff'], ['2026-12-11', 'New denials ads', 'linkedin.png', null, 'planned'], ['2026-12-18', 'AE follow-up', 'salesforce.png', null, 'planned']] },
      { program: 'Denials nurture', type: 'Email nurture', items: [['2026-12-02', 'Email 1: The $118 claim', null, 1140, 'sent'], ['2026-12-09', 'Email 2: Peer benchmark', null, 1102, 'sent'], ['2026-12-16', 'Email 3: Denials guide', null, null, 'planned'], ['2027-01-06', 'Email 4: Webinar invite', null, null, 'planned']] },
      { program: 'Webinar: Denials in 2027', type: 'Event', items: [['2026-12-12', 'Invites', 'linkedin.png', 41, 'registered'], ['2027-01-07', 'Reminder + SMS', null, null, 'planned'], ['2027-01-14', 'Webinar', null, null, 'planned', 'event'], ['2027-01-15', 'Attendees to SDR', 'gong.svg', null, 'planned', 'handoff']] },
      { program: 'Healthcare web experience', type: 'Website', items: [['2026-12-01', 'Healthcare hero for 212 accounts', null, 212, 'accounts'], ['2026-12-10', 'Denials guide gated', null, 31, 'downloads']] },
      { program: 'Executive kit', type: 'Direct mail', items: [['2027-01-20', 'Kit ships to 20 Tier 1', null, null, 'planned'], ['2027-01-22', 'AE call within 48h', 'salesforce.png', null, 'planned', 'handoff']] }
    ],
    winback: [
      { program: 'Personal recap', type: 'Sales play', items: [['2026-12-04', 'Recap from the AE', 'salesforce.png', 40, 'sent'], ['2026-12-09', 'AE follow-up', 'salesforce.png', 26, 'engaged'], ['2026-12-10', 'Wake-up alerts', 'slack.svg', 17, 're-engaged', 'handoff']] },
      { program: 'Executive dinners', type: 'Event', items: [['2026-12-10', 'Invites to 10 largest', null, 10, 'invited'], ['2026-12-16', 'Dinner', null, null, 'planned', 'event'], ['2026-12-18', 'AE next step', 'salesforce.png', null, 'planned', 'handoff']] },
      { program: 'Buying-group retargeting', type: 'Paid', items: [['2026-12-04', 'LinkedIn + Demandbase', 'linkedin.png', 31, 'reached'], ['2027-01-05', 'New-year refresh', 'demandbase.png', null, 'planned']] }
    ],
    expansion: [
      { program: 'Expansion play', type: 'Sales play', items: [['2026-12-08', 'Ready-to-expand alerts to CSMs', 'slack.svg', 24, 'sent', 'handoff'], ['2026-12-11', 'CSM intro email', 'salesforce.png', 86, 'sent'], ['2026-12-18', 'Upgrade guide from the CSM', 'salesforce.png', null, 'planned'], ['2027-01-12', 'Expansion call', 'gong.svg', null, 'planned', 'handoff']] },
      { program: 'QBR kit', type: 'Email nurture', items: [['2026-12-17', 'QBR kit to 140 renewals', null, null, 'planned'], ['2027-01-14', 'QBR follow-up', null, null, 'planned']] },
      { program: 'Customer retargeting', type: 'Paid', items: [['2027-01-05', 'Upgrade ads to customers', 'linkedin.png', null, 'planned']] }
    ],
    priorauth: [
      { program: 'Launch email to customers', type: 'Email nurture', items: [['2026-12-14', 'Early look for customers', null, null, 'planned'], ['2026-12-15', 'Launch email', null, null, 'planned']] },
      { program: 'Launch ads', type: 'Paid', items: [['2026-12-15', '5 launch ads go live', 'linkedin.png', null, 'planned'], ['2027-01-05', 'Retarget launch-page visitors', 'demandbase.png', null, 'planned']] },
      { program: 'Launch webinar', type: 'Event', items: [['2026-12-21', 'Webinar invites', 'linkedin.png', null, 'planned'], ['2027-01-28', 'Launch webinar', null, null, 'planned', 'event'], ['2027-01-29', 'Attendees to SDR', 'gong.svg', null, 'planned', 'handoff']] }
    ]
  };

  /* Team thread per initiative: people and Mojo in one conversation. */
  var threads = {
    healthcare: [
      ['cmo', 'Set the goal: $4.2M from mid-market healthcare by end of Q1.', 'Nov 18'],
      ['mojo', 'Planned the audiences, content, campaigns, media and AEO. 212 accounts to start.', 'Nov 18'],
      ['demand', 'The surging account play is live for the first 38 accounts.', 'Mon'],
      ['mojo', '11 more accounts started surging overnight. Three ads are fatigued, so I drafted new angles from 14 won-deal calls.', '8:15'],
      ['paid', 'LinkedIn is doing the work here. Show me the numbers on Google?', '9:02'],
      ['mojo', 'LinkedIn: $2,950 per opportunity. Google: $7,100. I drafted an $18k shift for you.', '9:03']
    ],
    winback: [
      ['cmo', 'Set the goal: re-engage 40 stalled Tier 1 opportunities before renewals.', 'Nov 30'],
      ['mojo', '9 of the 40 have a new executive. Starting there.', 'Dec 1'],
      ['mojo', 'Win-back is 18% behind pace. Suggest executive dinners for the 10 largest.', 'Mon']
    ],
    answers: [
      ['cmo', 'Set the goal: be the brand AI answers recommend for denial management software.', 'Oct 28'],
      ['web', 'Healthcare FAQ is live. Watch Perplexity.', 'Nov 20'],
      ['mojo', 'Share of answers is up to 22%. Perplexity moved most.', '6:02']
    ]
  };

  /* Performance: what's working, per asset and per campaign. Benchmarks are Acme's own last-two-quarter medians. */
  // [metric, value, benchmark, unit ('%','x','n'), trend (8 weeks, oldest first), accounts engaged, pipeline influenced $k, stage, roles, verdict, why, next]
  var contentPerf = {
    'Every buyer. One flow.': ['CTR', 0.21, 0.35, '%', [0.52, 0.5, 0.46, 0.41, 0.34, 0.29, 0.24, 0.21], 64, 180, 'Aware', ['CFO', 'VP Revenue Cycle'], 'not', 'Shown 7.2 times per person. Clicks fell 60% in four weeks: the audience has seen it too often.', 'Swap in the new “get paid for the care you give” angle for surging accounts.'],
    'Clean handoffs': ['CTR', 0.41, 0.35, '%', [0.36, 0.38, 0.39, 0.4, 0.42, 0.41, 0.42, 0.41], 88, 420, 'Aware', ['VP Revenue Cycle', 'CIO'], 'working', 'Above benchmark for six weeks, and 31 of the accounts that clicked now have meetings.', 'Give it more of the LinkedIn budget.'],
    'Keep momentum': ['CTR', 0.36, 0.35, '%', [0.41, 0.4, 0.39, 0.38, 0.37, 0.37, 0.36, 0.36], 52, 210, 'Aware', ['Dir. Patient Access'], 'watch', 'At benchmark but slipping a little each week. Frequency is 4.1.', 'Plan a refresh for early January.'],
    'AE intro: get paid for the care you give': ['Reply rate', null, 6, '%', [], 0, 0, 'Consider', ['CFO'], 'notlive', 'Draft. Waiting on the lead message decision.', 'Pick the lead message, then Mojo sends it to 6 AEs for review.'],
    'Healthcare landing page': ['Conversion', 4.1, 2.6, '%', [2.9, 3.1, 3.4, 3.6, 3.8, 3.9, 4.0, 4.1], 118, 960, 'Consider', ['VP Revenue Cycle', 'Dir. Patient Access'], 'working', 'Converts 58% better than your average page. Visitors from surging accounts convert at 7%.', 'Point the new denials ads here.'],
    'Webinar: Denials in 2027': ['Registered', 41, 150, 'n', [4, 9, 15, 21, 27, 32, 37, 41], 33, 0, 'Consider', ['VP Revenue Cycle', 'CFO'], 'watch', '41 of 150 registrations with five weeks to go. Pace needs to double.', 'Add the webinar to the LinkedIn retargeting and ask AEs to invite their top 10.'],
    'Sales one-pager + talk track': ['Used in deals', null, null, 'n', [], 0, 0, 'Decide', ['CFO', 'Procurement'], 'notlive', 'Draft. AEs have asked for it in 4 deal reviews.', 'Approve it so AEs can use it before the January calls.'],
    'Case study: Lakeshore Health': ['Accounts read', 22, 10, 'n', [3, 5, 8, 11, 14, 17, 20, 22], 22, 1100, 'Decide', ['CFO', 'CIO', 'Procurement'], 'working', 'Read by 22 accounts; 9 of them opened an opportunity. The most-read asset in deals that moved forward.', 'Send it to every account at the meeting stage.'],
    '40 personal recaps': ['Reply rate', 43, 15, '%', [0, 0, 12, 25, 33, 38, 41, 43], 17, 1100, 'Decide', ['CFO', 'VP Revenue Cycle'], 'working', '17 of 40 stalled accounts replied. Nearly 3× your usual reply rate.', 'Do the same for the next 40 closed-lost accounts.'],
    'Executive dinners': ['Accepted', 6, 10, 'n', [0, 0, 0, 1, 2, 4, 5, 6], 6, 0, 'Decide', ['CFO'], 'new', '6 of 10 invited executives accepted. Dinner is Dec 16.', 'Ask the AEs to confirm the last 4 by Friday.'],
    'AE follow-up': ['Reply rate', 38, 12, '%', [22, 26, 30, 33, 35, 36, 38, 38], 15, 300, 'Decide', ['VP Revenue Cycle'], 'working', 'Replies at 3× benchmark because each email names what the buyer evaluated last time.', 'Keep it. Use the same pattern in the healthcare sequence.'],
    'Pricing page': ['AI answers correct', 1, 4, 'n', [2, 2, 2, 1, 1, 1, 1, 1], 0, 0, 'Decide', ['CFO', 'Procurement'], 'not', 'ChatGPT and Gemini quote last year’s prices from it. 3 of 4 pricing answers are wrong.', 'Update the pricing facts and ask the engines to re-crawl.'],
    'HIPAA scope': ['Times cited', 0, 3, 'n', [1, 1, 0, 0, 0, 0, 0, 0], 0, 0, 'Decide', ['CIO'], 'not', 'Facts are out of date, so answer engines stopped citing it. CIOs ask this before every security review.', 'Have Ava confirm the current scope, then republish.'],
    'Healthcare FAQ': ['Times cited', 12, 4, 'n', [3, 4, 5, 6, 8, 9, 11, 12], 41, 380, 'Consider', ['VP Revenue Cycle', 'CIO'], 'working', 'Cited 3× more than any other page since it got plain answers with sources. 410 visits from AI answers.', 'Add the same Q&A format to the pricing and HIPAA pages.'],
    'Comparison page': ['Comparison answers', 1, 4, 'n', [], 0, 0, 'Decide', ['CFO', 'Procurement'], 'notlive', 'Not live yet. Only 1 of 4 comparison answers mentions you today.', 'Publish by Feb 1 as planned.'],
    'Launch video': ['Watched to the end', 24, 55, '%', [31, 29, 27, 26, 25, 24, 24, 24], 210, 90, 'Adopt', ['Admins'], 'not', '2,140 views, but most people stop at 0:40, before the demo starts.', 'Cut a 45-second version that opens on the demo.'],
    'Help page': ['Visits', 1300, 900, 'n', [80, 120, 160, 170, 180, 190, 200, 200], 160, 0, 'Adopt', ['Admins', 'Users'], 'working', '1,300 visits and the second most common path to turning it on.', 'Link it from the in-app tour.'],
    'Launch emails 1–3': ['Open rate', 41, 35, '%', [44, 42, 41, 41, 40, 41, 41, 41], 520, 120, 'Adopt', ['Admins'], 'working', 'Opens above benchmark; clicks at 3.2%. Email 2 goes out Thursday.', 'Keep sending. Test a shorter subject on email 3.'],
    'In-app tour': ['Share of activations', 64, 40, '%', [40, 46, 51, 55, 58, 61, 63, 64], 205, 160, 'Adopt', ['Users'], 'working', '64% of everyone who turned it on came through the tour.', 'Show it to the 140 admins who opened it but haven’t turned it on.']
  };
  // [opps, pipeline $k, cost per opp, verdict, why]
  var programPerf = {
    'Surging account play': [22, 1300, '$1,900', 'working', '14 meetings in three weeks from 38 accounts. Your best campaign this quarter.'],
    'Denials nurture': [8, 520, '$650', 'working', 'Opens above benchmark; replies at 6% vs 4% usual.'],
    'Webinar: Denials in 2027': [0, 0, '—', 'watch', 'Registrations need to double to hit 150 by Jan 14.'],
    'Healthcare web experience': [11, 780, '$1,100', 'working', 'Converts 4.1% of target-account visitors, 58% above your average.'],
    'Executive kit': [0, 0, '—', 'new', 'Ships Jan 20 to 20 Tier 1 executives.'],
    'Personal recap': [9, 1100, '$420', 'working', '17 of 40 stalled deals replied; 9 are back in pipeline.'],
    'Executive dinners': [0, 0, '—', 'new', '6 of 10 accepted. Dinner Dec 16.'],
    'Buying-group retargeting': [3, 240, '$3,500', 'watch', 'Reaching the buying group, but cost per opp is above your $3,000 limit.'],
    'In-app tour': [0, 160, '—', 'working', 'Drives 64% of activations.'],
    'Launch emails': [0, 120, '—', 'working', 'Opens above benchmark.'],
    'CSM nudge': [0, 0, '—', 'watch', '48-hour follow-up is missed 1 time in 3.']
  };
  // Q1 pipeline by where it came from (sums to goal.now = $7.4M)
  var pipelineMix = {
    channels: [['LinkedIn', 2.1, 'linkedin.png'], ['Sales plays (AE + SDR)', 1.7, 'salesforce.png'], ['Website + AI answers', 1.3, null], ['Email', 0.9, null], ['Demandbase', 0.8, 'demandbase.png'], ['Events', 0.4, null], ['Google Ads', 0.2, 'google-ads.svg']],
    sourced: 3.1, influenced: 4.3,
    funnel: [['Target accounts', 2560], ['Engaged', 980], ['Meetings', 214], ['Opportunities', 142], ['Won so far', 11]],
    fund: [
      ['Move $18k from Google to LinkedIn', 'LinkedIn costs $2,950 per opportunity for healthcare. Google costs $7,100.', 'paid', 'd_shift'],
      ['Run the personal-recap play on the next 40 closed-lost accounts', '$420 per opportunity, your cheapest this quarter.', 'campaigns', null],
      ['Fix the pricing and HIPAA pages before more budget goes to AEO', 'AI answers quote old prices; CIOs can’t find current scope.', 'aeo', null]
    ]
  };

  /* Requests between teammates: first-class, with a due date */
  var requests = [
    { id: 'r_email5', from: 'demand', to: 'content', initiative: 'healthcare', ws: 'content', title: 'Email 5: a case study for the denials nurture', body: 'The nurture runs out after Email 4 on Jan 6. A short Lakeshore story keeps the 1,102 contacts warm into the webinar.', due: '2026-12-12', mins: 90 },
    { id: 'r_creative', from: 'paid', to: 'content', initiative: 'healthcare', ws: 'content', title: 'New creative for the tired “Every buyer” ad', body: 'Frequency is 7.2 and clicks fell 60%. Two versions on the cost-of-denials angle, same sizes.', due: '2026-12-15', mins: 60 },
    { id: 'r_gate', from: 'demand', to: 'web', initiative: 'healthcare', ws: 'aeo', title: 'Gate the denials guide on the healthcare page', body: 'Email 3 links to it on Dec 16. Form fields: name, work email, role.', due: '2026-12-11', mins: 30 },
    { id: 'r_recovery', from: 'cmo', to: 'demand', initiative: 'winback', ws: 'campaigns', title: 'A recovery plan for win-back before Tuesday', body: 'We’re at 82% of pace. One page: what changes, what it costs, when we’re back on pace.', due: '2026-12-15', mins: 45 },
    { id: 'r_caps', from: 'content', to: 'paid', initiative: 'healthcare', ws: 'media', title: 'Frequency caps for the new denials ads', body: 'Launching Dec 11. Keep it under 4 a week so we don’t tire this one too.', due: '2026-12-11', mins: 15 },
    { id: 'r_hipaa', from: 'web', to: 'content', initiative: 'answers', ws: 'content', title: 'Confirm the current HIPAA scope wording', body: 'Answer engines stopped citing the page. I need the current scope before I republish.', due: '2026-12-14', mins: 20 }
  ];
  /* FYIs: worth knowing, nothing to do */
  var fyis = [
    { seats: ['demand', 'content'], initiative: 'healthcare', text: 'Email 2 went to 1,102 contacts: 41% opened, 6% replied.' },
    { seats: ['demand', 'content', 'cmo'], initiative: 'healthcare', text: 'Webinar registrations reached 41 of 150.' },
    { seats: ['paid', 'cmo'], initiative: 'healthcare', text: 'LinkedIn holds at $2,950 per opportunity; Google is $7,100.' },
    { seats: ['cmo', 'demand'], initiative: 'healthcare', text: 'Healthcare passed $2.6M, ahead of pace.' },
    { seats: ['web', 'content'], initiative: 'answers', text: 'Perplexity now cites the healthcare FAQ.' },
    { seats: ['content', 'demand'], initiative: 'healthcare', text: 'The Lakeshore case study was read by 3 more accounts.' },
    { seats: ['paid', 'web'], initiative: 'answers', text: 'Perplexity sponsored answers spent $3.2k at 1.9% CTR.' },
    { seats: ['demand', 'cmo'], initiative: 'expansion', text: '24 customers crossed 90% seat usage this week. CSMs have the list.' },
    { seats: ['content', 'demand', 'cmo'], initiative: 'priorauth', text: '38 demos booked for Prior Auth Assist before launch day.' }
  ];
  /* The week's brief, one per role, written by Mojo from last week's results */
  var brief = {
    week: 'Week of Dec 7',
    cmo: { head: 'Healthcare is pulling ahead. Give it $60k more.', tags: ['Pipeline', 'Win-back', 'Media'], last: ['Q1 pipeline rose $0.5M to $7.4M; healthcare drove $0.4M of it.', 'Win-back slipped to 82% of pace: 17 of 40 accounts re-engaged.', '60% of the media budget is spent with only 25% of the quarter gone, mostly on LinkedIn.'], rec: ['Approve $60k more for healthcare', 'It returns 30× per media dollar and is ahead of pace. Win-back gets its recovery plan Tuesday.', 'd_budget'] },
    demand: { head: 'Six campaigns stopped counting conversions. Fix that first.', tags: ['Surging accounts', 'Tracking', 'Handoffs'], last: ['The surging account play booked 14 meetings from 38 accounts.', '6 healthcare campaigns stopped recording conversions on Nov 3.', 'Handoffs to SDRs ran 92% on time; 3 accounts waited over 6 hours.'], rec: ['Fix conversion tracking on the 6 campaigns first', 'Until it’s fixed, healthcare results are undercounted by about 30 conversions a week.', 'd_track'] },
    paid: { head: 'LinkedIn is doing the work. Move $18k off Google.', tags: ['Spend', 'Creative', 'Pacing'], last: ['Spent $11.2k. LinkedIn brought opportunities at $2,950 each, Google at $7,100.', 'The “Every buyer” ad reached frequency 7.2 and its clicks fell 60%.', '60% of the budget is spent with only 25% of the quarter gone.'], rec: ['Move $18k from Google to LinkedIn', 'Same accounts at a third of the cost per opportunity, and it slows the overspend.', 'd_shift'] },
    content: { head: 'Three campaigns are waiting on one call: the healthcare message.', tags: ['Case study', 'Creative', 'Requests'], last: ['The Lakeshore case study reached 3 more accounts; 9 readers now have opportunities.', 'The “Every buyer” ad is tired: clicks down 60% in four weeks.', 'Two requests came in: Email 5 from Jordan and new creative from Pam.'], rec: ['Pick the healthcare lead message today', 'Three campaigns and the new ads are waiting on it.', 'd_angle'] },
    web: { head: 'Veritas Health is named first for denial management software. Publish the fixes.', tags: ['AI answers', 'Competitors', 'Website'], last: ['Share of AI answers held at 22%. Perplexity now cites the healthcare FAQ.', 'ChatGPT and Gemini still name a competitor first for “best denial management software”.', 'The healthcare page converts at 4.1%, up from 3.6%.'], rec: ['Publish the answer fixes for denial management software', 'It’s the most-asked buyer question, and a competitor is named first in 2 of 3 engines.', 'd_answers'] },
    ops: { head: '12 leads aren’t reaching Salesforce. Fix them before Monday’s routing.', tags: ['Sync', 'Email health', 'Duplicates'], last: ['Salesforce synced 41,208 records; 12 leads failed because Company was empty.', 'Mojo merged 180 duplicates it was sure about. 34 need a look.', 'Bounce rate held at 0.8%. DMARC still isn’t enforced.'], rec: ['Fill Company for the 12 leads from their email domains', 'Until they sync, routing can’t send them to an SDR.', 'd_none', '#w/ops'] }
  };
  root.MojoVisionData = { workstreams: workstreams, seats: seats, seatOrder: seatOrder, orgs: orgs,
    initiatives: initiatives, goal: goal, decisions: decisions, receipts: receipts, timeline: timeline, assets: assets, threads: threads, spaces: spaces, touches: touches, contentPerf: contentPerf, programPerf: programPerf, pipelineMix: pipelineMix, requests: requests, fyis: fyis, brief: brief };
})(window);
