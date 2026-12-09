/*
 * Mojo Vision: the data contract for the prototype.
 *
 * Everything on screen renders from these objects. In the real product each
 * one comes from live data (CRM, ad platforms, intent, call notes, AEO samples),
 * never from fixed copy. The shapes are the point:
 *
 *   Station  one of the six questions every marketing team has to answer
 *   Seat     a role on the team (CMO, Demand Gen ...). Seats, not people.
 *   Org      who holds which seats. 2 people or 30, same seats. Mojo covers
 *            any seat nobody holds.
 *   Outcome  what the marketer wants to achieve, planned across all six stations
 *   Ask      a decision Mojo needs from a seat (the handoff between people)
 *   Receipt  something Mojo did on its own, with proof
 *   Learning what a finished loop taught Mojo, fed back into the next one
 */
(function (root) {
  'use strict';

  var stations = [
    {
      id: 'who', w: 'Who', name: 'Audience & Buyer Intelligence',
      q: 'Who should I market to, and why now?',
      does: 'Finds target accounts, buying groups, intent, competitive signals and purchase readiness.',
      skills: ['Intent and surge detection', 'Buying-group mapping from CRM and engagement', 'Fit scoring against closed-won accounts', 'Competitive signal watch'],
      routines: ['Audience signal watch · daily', 'Audience freshness watch · daily', 'ICP fit review · monthly'],
      app: { label: 'Audiences', href: '../v2/AppWorkspace.html?app=audience-builder' }
    },
    {
      id: 'say', w: 'What', name: 'Content & Creative Studio',
      q: 'What should I say to them?',
      does: 'Drafts concepts, messaging, content, ad creative and channel-ready assets inside your brand rules.',
      skills: ['Message angles from won-deal calls', 'Ad and asset generation in brand', 'Resizing for every channel', 'Brand and claim checks'],
      routines: ['Creative fatigue watch · daily', 'Brand check on new assets · on upload'],
      app: { label: 'Creatives', href: '../v2/Creatives.html#library' }
    },
    {
      id: 'engage', w: 'How & when', name: 'Campaign Orchestration',
      q: 'How and when should I engage them?',
      does: 'Plans and runs coordinated buyer journeys across email, web, ads and sales outreach.',
      skills: ['Journey design by buying stage', 'Sales handoffs in Salesforce and Slack', 'Send-time and sequence tuning', 'Suppression and conflict checks'],
      routines: ['Journey progression watch · daily', 'Open-deal conflict check · before every send'],
      app: { label: 'Campaign Hub · Build', href: '../v2/CampaignLifecycle.html?view=build' }
    },
    {
      id: 'invest', w: 'Where', name: 'Advertising & Media',
      q: 'Where should I invest my media dollars?',
      does: 'Plans, launches and optimizes paid media across programmatic, CTV, paid social, search and new channels.',
      skills: ['Budget shifts by cost per opportunity', 'Pacing and frequency control', 'UTM and tracking checks', 'Cross-platform launch'],
      routines: ['Pacing watch · hourly', 'UTM checker · on launch', 'Wasted spend watch · daily'],
      app: { label: 'Campaign Hub', href: '../v2/HomeSystem.html#feed-insights' }
    },
    {
      id: 'seen', w: 'Seen', name: 'Brand & Organic Discovery',
      q: 'Am I being discovered and considered by buyers?',
      does: 'Watches how search, AI answer engines and review sites describe you, and fixes what they get wrong.',
      skills: ['AI answer sampling (ChatGPT, Gemini, Perplexity, Copilot)', 'Citation tracking', 'Page fixes for wrong or missing facts', 'Competitor share of answers'],
      routines: ['Answer watch · daily', 'Citation watch · daily', 'Claim review · weekly'],
      app: { label: 'AEO', href: '../v2/AppWorkspace.html?app=aeo' }
    },
    {
      id: 'proof', w: 'Proof', name: 'Revenue Intelligence & Measurement',
      q: 'What is working, and where should I invest next?',
      does: 'Measures engagement, buyer progression, pipeline, incrementality and revenue, then feeds it back into the loop.',
      skills: ['Pipeline and revenue attribution from CRM', 'Incrementality tests', 'Exec readouts', 'Learnings fed back to Who, What and How'],
      routines: ['Pipeline pace check · daily', 'Exec readout · Mondays'],
      app: { label: 'Strategy', href: '../v2/Strategy.html' }
    }
  ];

  var seats = {
    cmo:     { id: 'cmo',     name: 'CMO',                 focus: ['proof'],          job: 'Sets outcomes and budget. Signs off on the big moves.' },
    demand:  { id: 'demand',  name: 'Demand Gen',          focus: ['who', 'engage'],  job: 'Owns the plays: who to go after and how the journey runs.' },
    paid:    { id: 'paid',    name: 'Paid Media',          focus: ['invest'],         job: 'Runs the media: channels, budget, pacing.' },
    content: { id: 'content', name: 'Content & Creative',  focus: ['say'],            job: 'Owns the message and every asset that carries it.' },
    web:     { id: 'web',     name: 'Web & Organic',       focus: ['seen'],           job: 'Owns the site, search and how AI answers describe you.' }
  };
  var seatOrder = ['cmo', 'demand', 'paid', 'content', 'web'];

  /* Same seats, three very different teams. Seat holders route the asks.
     A seat nobody holds is covered by Mojo: it acts inside the rules and
     sends anything outside them to the org lead. */
  var orgs = {
    small: {
      id: 'small', label: '2 people', size: 2, lead: 'dana',
      blurb: 'Two people cover five seats. Mojo covers Web & Organic.',
      people: [
        { id: 'dana', name: 'Dana Kim', title: 'Head of Marketing', initials: 'DK', seats: ['cmo', 'demand', 'paid'] },
        { id: 'leo',  name: 'Leo Park', title: 'Marketing Manager', initials: 'LP', seats: ['content'] }
      ],
      counts: { cmo: 1, demand: 1, paid: 1, content: 1, web: 0 }
    },
    team: {
      id: 'team', label: '5 people', size: 5, lead: 'maya',
      blurb: 'One person per seat.',
      people: [
        { id: 'maya',   name: 'Maya Chen',     title: 'CMO',                          initials: 'MC', seats: ['cmo'] },
        { id: 'jordan', name: 'Jordan Reyes',  title: 'Demand Gen Lead',              initials: 'JR', seats: ['demand'] },
        { id: 'priya',  name: 'Priya Nair',    title: 'Digital & Paid Media',         initials: 'PN', seats: ['paid'] },
        { id: 'sam',    name: 'Sam Okafor',    title: 'Content & Creative',           initials: 'SO', seats: ['content'] },
        { id: 'ava',    name: 'Ava Lindqvist', title: 'Web & Organic',                initials: 'AL', seats: ['web'] }
      ],
      counts: { cmo: 1, demand: 1, paid: 1, content: 1, web: 1 }
    },
    large: {
      id: 'large', label: '30 people', size: 30, lead: 'maya',
      blurb: 'Pods by segment. Several people per seat; asks go to the pod that owns the outcome.',
      people: [
        { id: 'maya',   name: 'Maya Chen',     title: 'CMO',                                initials: 'MC', seats: ['cmo'] },
        { id: 'jordan', name: 'Jordan Reyes',  title: 'Demand Gen · Healthcare pod',        initials: 'JR', seats: ['demand'], pod: 'Healthcare' },
        { id: 'priya',  name: 'Priya Nair',    title: 'Paid Media · Healthcare pod',        initials: 'PN', seats: ['paid'], pod: 'Healthcare' },
        { id: 'sam',    name: 'Sam Okafor',    title: 'Content · Healthcare pod',           initials: 'SO', seats: ['content'], pod: 'Healthcare' },
        { id: 'ava',    name: 'Ava Lindqvist', title: 'Web & Organic · Brand & web pod',    initials: 'AL', seats: ['web'], pod: 'Brand & web' },
        { id: 'marcus', name: 'Marcus Bell',   title: 'Demand Gen · Enterprise pod',        initials: 'MB', seats: ['demand', 'paid'], pod: 'Enterprise' },
        { id: 'nina',   name: 'Nina Patel',    title: 'Content · Customer marketing pod',   initials: 'NP', seats: ['content', 'demand'], pod: 'Customer marketing' }
      ],
      counts: { cmo: 3, demand: 9, paid: 5, content: 9, web: 4 },
      pods: [
        { name: 'Healthcare', people: 8, outcomes: ['healthcare'] },
        { name: 'Enterprise', people: 9, outcomes: ['winback'] },
        { name: 'Customer marketing', people: 6, outcomes: ['launch'] },
        { name: 'Brand & web', people: 4, outcomes: ['answers'] },
        { name: 'Leadership', people: 3, outcomes: [] }
      ]
    }
  };

  /* Outcomes. state: done (answered, Mojo keeps it current) · working (Mojo is running it)
     · needs (a person has to decide) · idle (not part of this outcome yet) */
  var outcomes = [
    {
      id: 'healthcare',
      title: 'Add $4.2M in pipeline from mid-market healthcare by end of Q1',
      short: 'Healthcare pipeline',
      ownerSeat: 'demand', setBy: 'cmo', setOn: 'Nov 18', due: 'Mar 31',
      metric: { label: 'Pipeline sourced', now: 2.6, target: 4.2, fmt: '$M', pace: 106, paceNote: '6% ahead of pace' },
      stations: {
        who: {
          state: 'done', seat: 'demand',
          answer: '212 accounts. 38 are surging right now.',
          detail: 'Health systems and provider groups with $200M–$2B revenue, researching revenue cycle, patient engagement and two competitors. 38 spiked in the last 14 days.',
          numbers: [['212', 'accounts'], ['38', 'surging'], ['1,140', 'buying-group contacts']],
          why: ['Intent on 3 of your 5 priority topics this month', 'Match the profile of your last 14 healthcare wins in Salesforce', '6 already have an open opportunity stalled for 45+ days'],
          mojo: 'Refreshes daily. Added 9 accounts this week and dropped 4 that went cold.'
        },
        say: {
          state: 'needs', seat: 'content', ask: 'a_say_angle',
          answer: 'Three message angles drafted. One needs to lead.',
          detail: 'Built from 14 won-deal calls in Gong and the pages surging accounts read most. Three current ads are fatigued (frequency 7.2).',
          numbers: [['3', 'angles'], ['14', 'won-deal calls read'], ['3', 'fatigued ads']],
          why: ['"Denials" came up in 9 of 14 won-deal calls', 'Surging accounts read the denials guide 4× more than anything else'],
          mojo: 'Ready to build 6 assets the moment an angle is picked.'
        },
        engage: {
          state: 'working', seat: 'demand',
          answer: '4-touch journey running for 38 accounts. 11 more are waiting.',
          detail: 'Ad → email from the account\'s AE → webinar invite → SDR call. Sales owners come from Salesforce; accounts in open deals get AE approval first.',
          numbers: [['38', 'in journey'], ['14', 'meetings booked'], ['11', 'waiting to start']],
          why: ['AE-sent emails get 2.4× the replies of marketing sends', 'Webinar attendees convert to opportunity at 31%'],
          mojo: 'Pauses touches for anyone who books a meeting. Paused 6 this week.'
        },
        invest: {
          state: 'needs', seat: 'paid', ask: 'a_invest_shift',
          answer: 'Move $18k from Google search to LinkedIn.',
          detail: 'For surging accounts, LinkedIn produces an opportunity for $2,950. Google costs $7,100. Google keeps brand terms.',
          numbers: [['$86k', 'spent of $140k'], ['$2,950', 'per opp on LinkedIn'], ['$7,100', 'per opp on Google']],
          why: ['LinkedIn reaches 31 of 38 surging accounts, Google 12', 'Same result for 4 weeks running, not a one-week spike'],
          mojo: 'Paused 2 Google ad groups with no surging-account clicks ($3.1k saved).'
        },
        seen: {
          state: 'needs', seat: 'web', ask: 'a_seen_fix',
          answer: 'ChatGPT names a competitor first for "best ABM platform for healthcare".',
          detail: 'Its answer cites a 2024 review page and your old pricing page. You show up in 22% of the 60 healthcare buyer questions Mojo tracks.',
          numbers: [['22%', 'of tracked answers'], ['60', 'buyer questions'], ['2', 'pages cited wrong']],
          why: ['Perplexity and Gemini cite the same stale pricing page', 'Competitor has a healthcare comparison page; you don\'t'],
          mojo: 'Drafted fixes to 2 pages and a new comparison page.'
        },
        proof: {
          state: 'working', seat: 'cmo',
          answer: '$2.6M sourced from 41 opportunities. Cost per opp down 18%.',
          detail: 'Counted from Salesforce opportunities created after first touch, with a 10% holdout group to check the lift is real.',
          numbers: [['$2.6M', 'pipeline'], ['41', 'opportunities'], ['+34%', 'lift vs holdout']],
          why: ['Holdout accounts created pipeline at a third of the rate', 'Every number links to the Salesforce record'],
          mojo: 'Sends the exec readout every Monday.'
        }
      },
      thread: [
        { when: 'Today 9:41', who: 'mojo', station: 'invest', to: 'paid', text: 'LinkedIn is producing opportunities at less than half Google\'s cost for surging accounts. Drafted an $18k shift.' },
        { when: 'Today 8:15', who: 'mojo', station: 'say', to: 'content', text: 'Drafted 3 message angles from 14 won-deal calls. Three ads are fatigued, so this is the moment to switch.' },
        { when: 'Yesterday', who: 'web', station: 'seen', text: 'Published the healthcare FAQ. Mojo, keep an eye on Perplexity.' },
        { when: 'Yesterday', who: 'mojo', station: 'who', to: 'demand', text: '11 accounts started surging overnight. Queued them for the journey.' },
        { when: 'Mon', who: 'demand', station: 'engage', text: 'Started the journey for the first 38 accounts.' },
        { when: 'Nov 18', who: 'cmo', station: 'proof', text: 'Set the outcome: $4.2M from mid-market healthcare by end of Q1.' }
      ],
      learnings: [
        { from: 'proof', to: 'who', text: 'Accounts that visit pricing twice in a week become opportunities 3× more often. Mojo now weights it in who to target.' },
        { from: 'proof', to: 'say', text: 'Document ads beat single-image 3:1 with finance buyers. Mojo now defaults to document ads for CFO personas.' },
        { from: 'proof', to: 'engage', text: 'Emails from the account\'s AE get 2.4× the replies. Journeys now send from the AE by default.' }
      ]
    },
    {
      id: 'winback',
      title: 'Re-engage 40 stalled Tier 1 opportunities before Q1 renewals',
      short: 'Tier 1 win-back',
      ownerSeat: 'demand', setBy: 'cmo', setOn: 'Nov 30', due: 'Feb 15',
      metric: { label: 'Opportunities re-engaged', now: 17, target: 40, fmt: 'n', pace: 82, paceNote: '18% behind pace' },
      stations: {
        who: { state: 'done', seat: 'demand', answer: '40 opportunities, 9 new people in their buying groups.', detail: 'New VP Finance at 4 accounts, new CIO at 3. Mojo added them to the buying groups.', why: ['New executives are the most common reason stalled deals restart'], mojo: 'Watches for job changes daily.' },
        say: { state: 'done', seat: 'content', answer: 'Angle approved: "What changed since you last looked."', detail: 'Short release recap per account, tuned to what they evaluated before.', why: ['Built from each opportunity\'s original evaluation notes'], mojo: 'Personalized 40 one-page recaps.' },
        engage: { state: 'needs', seat: 'demand', ask: 'a_demand_winback', answer: '3 accounts re-engaged in the last 48 hours. Sales should know.', detail: 'Sales sequence + direct mail + retargeting. Re-engaged means a meeting or 3+ people active.', why: ['Speed matters: reply within a day doubles meeting rate'], mojo: 'Drafted a Slack note for each AE.' },
        invest: { state: 'working', seat: 'paid', answer: '$22k retargeting, 48% spent, on pace.', detail: 'LinkedIn and Demandbase display to the 40 buying groups only.', why: ['No spend outside named accounts'], mojo: 'Capped frequency at 5.' },
        seen: { state: 'done', seat: 'web', answer: 'Review sites and AI answers describe the new release correctly.', detail: 'Checked G2, TrustRadius and 4 AI engines.', why: ['All 12 tracked release facts match'], mojo: 'Rechecks weekly.' },
        proof: { state: 'working', seat: 'cmo', answer: '$1.1M back in motion. Behind pace.', detail: '17 of 40 re-engaged. Pace needs 21 by today.', why: ['Mojo suggests adding executive dinners for the 10 largest'], mojo: 'Flagged in Monday\'s readout.' }
      },
      thread: [
        { when: 'Today 7:30', who: 'mojo', station: 'engage', to: 'demand', text: '3 stalled opportunities just re-engaged. Drafted Slack notes for their AEs.' },
        { when: 'Mon', who: 'mojo', station: 'proof', to: 'cmo', text: 'Win-back is 18% behind pace. Suggest executive dinners for the 10 largest.' },
        { when: 'Nov 30', who: 'cmo', station: 'proof', text: 'Set the outcome: re-engage 40 stalled Tier 1 opportunities before renewals.' }
      ],
      learnings: [
        { from: 'proof', to: 'who', text: 'Stalled deals with a new executive restart 2× more often. Mojo watches job changes on every open opportunity.' }
      ]
    },
    {
      id: 'answers',
      title: 'Be the brand AI answers recommend for "ABM platform for healthcare"',
      short: 'Win AI answers',
      ownerSeat: 'web', setBy: 'cmo', setOn: 'Oct 28', due: 'Mar 31',
      metric: { label: 'Share of AI answers', now: 22, target: 40, fmt: '%', pace: 97, paceNote: 'On pace' },
      stations: {
        who: { state: 'done', seat: 'demand', answer: '60 questions healthcare buyers ask AI assistants.', detail: 'Pulled from sales calls, site search and the questions AI engines suggest.', why: ['Covers CFO, CMO and revenue-cycle leader questions'], mojo: 'Adds new questions as they show up.' },
        say: { state: 'needs', seat: 'content', ask: 'a_answers_facts', answer: '4 product pages have facts AI engines are getting wrong.', detail: 'Pricing, HIPAA scope, integrations and implementation time.', why: ['These 4 pages are cited in 70% of answers about you'], mojo: 'Drafted rewrites for all 4.' },
        engage: { state: 'idle', seat: 'demand', answer: 'Not part of this outcome yet.', detail: 'Could retarget people who arrive from AI answers.', why: [], mojo: '' },
        invest: { state: 'working', seat: 'paid', answer: 'Testing $5k of sponsored answers on Perplexity.', detail: 'Two-week test on 10 of the 60 questions.', why: ['Early: 1.9% click-through vs 0.6% on search'], mojo: 'Reports the test on Dec 18.' },
        seen: { state: 'working', seat: 'web', answer: 'Mentioned in 22% of tracked answers, up from 9%.', detail: 'ChatGPT 18%, Perplexity 31%, Gemini 20%, Copilot 19%.', why: ['Biggest jump came from the new healthcare FAQ'], mojo: 'Samples all 60 questions daily.' },
        proof: { state: 'working', seat: 'cmo', answer: 'AI-referred visits up 3.1×. 4 opportunities say "found you on ChatGPT".', detail: 'From self-reported attribution and referrer data.', why: ['AI-referred visitors book demos at 2× the site average'], mojo: '' }
      },
      thread: [
        { when: 'Today 6:02', who: 'mojo', station: 'seen', to: 'web', text: 'Share of answers is up to 22%. Perplexity moved most.' },
        { when: 'Oct 28', who: 'cmo', station: 'proof', text: 'Set the outcome: be the brand AI answers recommend for healthcare ABM.' }
      ],
      learnings: [
        { from: 'proof', to: 'say', text: 'Pages with a plain-language FAQ get cited 3× more. Mojo adds an FAQ block to every new product page draft.' }
      ]
    },
    {
      id: 'launch',
      title: 'Get 25% of customers using Acme Insights within 60 days of launch',
      short: 'Insights launch',
      ownerSeat: 'content', setBy: 'cmo', setOn: 'Nov 10', due: 'Jan 30',
      metric: { label: 'Customers using Insights', now: 11, target: 25, fmt: '%', pace: 100, paceNote: 'On pace' },
      stations: {
        who: { state: 'done', seat: 'demand', answer: '1,860 customer accounts, 420 admins to reach first.', detail: 'Admins who logged in this month, ranked by seats and product usage.', why: ['Admins turn the feature on for everyone else'], mojo: '' },
        say: { state: 'done', seat: 'content', answer: 'Launch kit approved: video, in-app tour, 3 emails, help page.', detail: 'One story: "See which accounts are about to buy."', why: ['Beta customers used that phrase unprompted'], mojo: 'Checked every asset against brand rules.' },
        engage: { state: 'working', seat: 'demand', answer: 'In-app tour live. Email 2 of 3 goes out Thursday.', detail: 'CSMs get a list of accounts that opened but didn\'t turn it on.', why: ['In-app tour drives 64% of activations so far'], mojo: '' },
        invest: { state: 'idle', seat: 'paid', answer: 'No paid media. Customers only.', detail: '', why: [], mojo: '' },
        seen: { state: 'working', seat: 'web', answer: 'Help page indexed. AI answers mention Insights in 3 of 10 checks.', detail: '', why: [], mojo: 'Rechecks daily.' },
        proof: { state: 'working', seat: 'cmo', answer: '11% using it after 3 weeks. On pace.', detail: 'Usage from product analytics, matched to accounts.', why: [], mojo: '' }
      },
      thread: [
        { when: 'Mon', who: 'content', station: 'say', text: 'Launch kit is approved and live.' },
        { when: 'Nov 10', who: 'cmo', station: 'proof', text: 'Set the outcome: 25% of customers on Insights within 60 days.' }
      ],
      learnings: [
        { from: 'proof', to: 'engage', text: 'In-app tours beat email 4:1 for feature adoption. Mojo leads with in-app for the next launch.' }
      ]
    }
  ];

  /* Asks: the handoffs. Each one targets a seat, not a person. After it's done,
     it can update a station and unlock the next ask for another seat. */
  var asks = [
    {
      id: 'a_say_angle', seat: 'content', outcome: 'healthcare', station: 'say',
      title: 'Pick the lead message for the healthcare play',
      body: 'Mojo drafted three angles from 14 won-deal calls and what surging accounts are reading. Three current ads are fatigued, so the new angle replaces them.',
      choices: [
        { id: 'denials', label: 'The cost of denials', line: 'Every denied claim costs $118 to rework. See which accounts are about to feel it.', note: 'Mojo\'s pick · came up in 9 of 14 won deals', pick: true },
        { id: 'journey', label: 'One view of the patient journey', line: 'Marketing, sales and success, finally looking at the same patient.', note: 'Strong with CMOs, weak with finance' },
        { id: 'flat', label: 'Do more with a flat budget', line: 'Same budget, 30% more pipeline. Here\'s how peers did it.', note: 'Tested well in 2025, fatigued now' }
      ],
      cta: 'Use this angle',
      done: { state: 'done', answer: 'Lead angle: "The cost of denials." 6 assets built in brand.' },
      handoff: { seat: 'paid', text: '6 new ads are ready to launch' },
      unlocks: 'a_paid_ads'
    },
    {
      id: 'a_paid_ads', seat: 'paid', outcome: 'healthcare', station: 'invest', hidden: true,
      title: 'Launch 6 new ads with the "cost of denials" angle',
      body: 'The angle was just approved. Mojo built 3 LinkedIn document ads and 3 display ads in brand. They replace the 3 fatigued ads.',
      evidence: ['Brand check passed', 'UTMs set on all 6', 'Same targeting: 212 accounts'],
      cta: 'Launch ads', alt: 'Preview first',
      handoff: { seat: 'content', text: 'Ads are live. Mojo will report on them Friday' }
    },
    {
      id: 'a_invest_shift', seat: 'paid', outcome: 'healthcare', station: 'invest',
      title: 'Move $18k from Google search to LinkedIn',
      body: 'For the 38 surging accounts, LinkedIn produces an opportunity for $2,950. Google costs $7,100. Google keeps brand terms.',
      evidence: ['4 weeks of data, not a spike', 'Under your $25k limit, so no CMO sign-off needed'],
      cta: 'Approve shift', alt: 'Shift $9k instead',
      done: { state: 'working', answer: 'Shifted $18k to LinkedIn. Pacing on plan.' },
      handoff: { seat: 'cmo', text: 'FYI: $18k moved to LinkedIn for healthcare' }
    },
    {
      id: 'a_seen_fix', seat: 'web', outcome: 'healthcare', station: 'seen',
      title: 'ChatGPT recommends a competitor first for "best ABM platform for healthcare"',
      body: 'Its answer cites a 2024 review page and your old pricing page. Mojo drafted fixes to both pages and a new healthcare comparison page.',
      evidence: ['Same stale page cited by Perplexity and Gemini', 'Competitor has a comparison page; you don\'t'],
      cta: 'Publish fixes', alt: 'Review drafts',
      done: { state: 'working', answer: 'Fixes published. Rechecking the answers daily.' },
      handoff: { seat: 'content', text: 'Check the claims on the new comparison page' },
      unlocks: 'a_content_claims'
    },
    {
      id: 'a_content_claims', seat: 'content', outcome: 'healthcare', station: 'seen', hidden: true,
      title: 'Check 3 claims on the new healthcare comparison page',
      body: 'The page is live. Mojo marked three competitor claims it couldn\'t confirm from a public source.',
      evidence: ['2 of 3 have a source on the competitor\'s site', '1 needs a customer quote or should come out'],
      cta: 'Approve with Mojo\'s edits', alt: 'Open page'
    },
    {
      id: 'a_cmo_budget', seat: 'cmo', outcome: 'healthcare', station: 'proof',
      title: 'Put $60k from the brand reserve into the healthcare play',
      body: 'Healthcare is the only play beating pace. At today\'s cost per opportunity, $60k adds about $0.9M in pipeline. The brand reserve has $140k unspent.',
      evidence: ['Over $25k, so it needs your sign-off', 'Win-back is behind and wouldn\'t use the money well yet'],
      cta: 'Approve $60k', alt: 'Approve $30k',
      done: { state: 'working', answer: '$2.6M sourced. $60k added from the brand reserve.' },
      handoff: { seat: 'paid', text: 'Maya approved $60k. Pick the channel split' },
      unlocks: 'a_paid_split'
    },
    {
      id: 'a_paid_split', seat: 'paid', outcome: 'healthcare', station: 'invest', hidden: true,
      title: 'Split the new $60k for healthcare',
      body: 'Mojo\'s split follows cost per opportunity for surging accounts. CTV is a small test for the 38 surging accounts only.',
      choices: [
        { id: 'mojo', label: 'LinkedIn 60 · Demandbase 30 · CTV 10', line: 'Adds about $0.9M at today\'s cost per opportunity.', note: 'Mojo\'s pick', pick: true },
        { id: 'safe', label: 'LinkedIn 70 · Demandbase 30', line: 'No test. About $0.85M.', note: 'Lower risk' }
      ],
      cta: 'Use this split'
    },
    {
      id: 'a_demand_journey', seat: 'demand', outcome: 'healthcare', station: 'engage',
      title: 'Start the journey for 11 accounts that started surging overnight',
      body: 'Same 4 touches as the first 38: ad → email from their AE → webinar invite → SDR call. Sales owners are already set in Salesforce.',
      evidence: ['2 are in open deals, so their AEs approve first', 'First 38 booked 14 meetings'],
      cta: 'Start journey', alt: 'See the 11',
      done: { state: 'working', answer: '4-touch journey running for 49 accounts.' },
      handoff: { seat: 'cmo', text: '11 more accounts added to the healthcare journey' }
    },
    {
      id: 'a_demand_winback', seat: 'demand', outcome: 'winback', station: 'engage',
      title: '3 stalled opportunities re-engaged. Tell their AEs?',
      body: 'Northbeam Health, Calder Systems and Ridgeway Partners each had 3+ people active in the last 48 hours. Mojo drafted a Slack note for each AE with what they looked at.',
      evidence: ['Replies within a day double the meeting rate'],
      cta: 'Send to AEs in Slack', alt: 'Edit notes',
      done: { state: 'working', answer: '20 of 40 re-engaged. AEs notified on the latest 3.' }
    },
    {
      id: 'a_answers_facts', seat: 'content', outcome: 'answers', station: 'say',
      title: 'Approve rewrites for 4 pages AI engines get wrong',
      body: 'Pricing, HIPAA scope, integrations and implementation time. These pages are cited in 70% of AI answers about Acme.',
      evidence: ['Each fix links the source it uses', 'Plain-language FAQ added to each page'],
      cta: 'Approve rewrites', alt: 'Review one by one',
      done: { state: 'done', answer: 'All 4 pages fixed. Watching for answer changes.' },
      handoff: { seat: 'web', text: '4 pages ready to publish' }
    }
  ];

  /* Receipts: what Mojo already did, per seat. */
  var receipts = [
    { seat: 'demand',  outcome: 'healthcare', station: 'who',    text: 'Refreshed the healthcare audience: added 9 accounts, dropped 4 that went cold.' },
    { seat: 'demand',  outcome: 'healthcare', station: 'engage', text: 'Paused email touch 3 for 6 people who booked meetings.' },
    { seat: 'demand',  outcome: 'winback',    station: 'who',    text: 'Added 9 new executives to stalled buying groups in Salesforce.' },
    { seat: 'paid',    outcome: 'healthcare', station: 'invest', text: 'Paused 2 Google ad groups with no surging-account clicks. Saved $3.1k.' },
    { seat: 'paid',    outcome: 'healthcare', station: 'invest', text: 'Fixed UTMs on 14 LinkedIn ads before they launched.' },
    { seat: 'paid',    outcome: 'winback',    station: 'invest', text: 'Capped display frequency at 5 for Tier 1 accounts.' },
    { seat: 'content', outcome: 'healthcare', station: 'say',    text: 'Checked 22 new assets against brand rules. Fixed 2 (logo spacing, a missing claim footnote).' },
    { seat: 'content', outcome: 'healthcare', station: 'say',    text: 'Pulled 14 won-deal call snippets into the healthcare message bank.' },
    { seat: 'web',     outcome: 'answers',    station: 'seen',   text: 'Rechecked 60 AI answers. Mentions up from 19% to 22%.' },
    { seat: 'web',     outcome: 'healthcare', station: 'seen',   text: 'Found 3 pages Perplexity cites with old pricing.' },
    { seat: 'cmo',     outcome: 'healthcare', station: 'proof',  text: 'Built Monday\'s exec readout: pipeline by outcome, spend against plan.' },
    { seat: 'cmo',     outcome: 'winback',    station: 'proof',  text: 'Flagged win-back at 82% of pace, with a fix.' }
  ];

  /* Rules every outcome follows. Lives in Best Practices today. */
  var rules = [
    'Budget moves over $25k need the CMO',
    'No outreach to accounts in open deals without the AE\'s OK',
    'Every asset passes brand voice v3 before it ships',
    'Claims about competitors need a public source'
  ];

  /* How the current prototype maps into the loop. */
  var fromToday = [
    { today: 'Campaign Hub', becomes: 'How & when · Where · Proof', note: 'Build becomes the journey in How & when, Optimize and Fix become asks in Where, Report becomes Proof.' },
    { today: 'Audiences', becomes: 'Who', note: 'One live answer to "who should we market to", reused by every outcome.' },
    { today: 'Creatives + Creative Studio', becomes: 'What', note: 'Message angles, assets and brand checks in one place, fed by won-deal calls.' },
    { today: 'AEO', becomes: 'Seen', note: 'AI answers, search and review sites, with page fixes Mojo can draft.' },
    { today: 'Strategy and Portfolio', becomes: 'Proof', note: 'Pipeline and revenue by outcome, plus what each loop learned.' },
    { today: 'App feeds and Home feed', becomes: 'Today', note: 'One feed per person, showing only the seats they hold.' },
    { today: 'Best Practices', becomes: 'Rules', note: 'Shared across the whole loop. They decide when Mojo acts and when it asks.' },
    { today: 'Routines', becomes: 'Mojo\'s always-on skills', note: 'Same routines, listed under the question they help answer.' },
    { today: 'Company', becomes: 'Context', note: 'What Mojo knows about you: ICP, products, competitors, voice.' },
    { today: 'Flying fish + chat', becomes: 'Ask Mojo, everywhere', note: 'One companion and one conversation that knows which outcome and seat you\'re in.' }
  ];

  /* Templates for planning a new outcome. */
  var plans = {
    default: {
      who: 'Mojo finds the accounts and buying groups that fit, starting with the ones showing intent now.',
      say: 'Two or three message angles, drafted from won-deal calls and what these buyers read.',
      engage: 'A 3–4 touch journey across ads, email and sales, timed to buying stage.',
      invest: 'Start on the channels with the lowest cost per opportunity for similar accounts.',
      seen: 'Check how AI answers and search describe you for this audience, and fix what\'s wrong.',
      proof: 'Track pipeline from Salesforce against a holdout group so the lift is real.'
    },
    examples: [
      { text: 'Add $3M in pipeline from manufacturing accounts in EMEA by end of Q2', short: 'EMEA manufacturing', metric: { label: 'Pipeline sourced', now: 0, target: 3, fmt: '$M' },
        answers: { who: '164 manufacturing accounts in EMEA. 22 show intent now.', say: '3 angles drafted. "Downtime is a revenue problem" leads in won deals.', engage: '4-touch journey: ad → AE email → plant-tour event → SDR call.', invest: 'LinkedIn and Demandbase display first. $90k over the quarter.', seen: 'You appear in 8% of AI answers for "ABM for manufacturing". 3 pages to fix.', proof: 'Pipeline from Salesforce with a 10% holdout. Readout every Monday.' } },
      { text: 'Fill 300 seats for our CFO roundtable series in February', short: 'CFO roundtables', metric: { label: 'Seats filled', now: 0, target: 300, fmt: 'n' },
        answers: { who: '1,200 finance leaders at Tier 1 and 2 accounts. 140 engaged this quarter.', say: 'Invite copy and a one-page agenda. Angle: "What peers cut, and what they kept."', engage: 'AE invite → reminder → SMS day-of → follow-up with the recording.', invest: '$12k LinkedIn to finance titles at named accounts only.', seen: 'Event page structured so AI answers can find it. Nothing broken.', proof: 'Seats filled, then pipeline from attendees at 30 and 90 days.' } },
      { text: 'Cut cost per opportunity 20% without losing pipeline this quarter', short: 'Efficiency', metric: { label: 'Cost per opportunity', now: 0, target: 20, fmt: '%' },
        answers: { who: 'Drop 18% of targeted accounts that never convert. Keep the rest.', say: 'Retire 9 ads that are fatigued. Reuse the 4 best performers.', engage: 'Shorten journeys from 6 touches to 4 where the last 2 add nothing.', invest: 'Move $40k from the two most expensive channels to the two cheapest.', seen: 'Organic and AI answers bring in 12% of opportunities. Protect them.', proof: 'Cost per opportunity weekly, with pipeline held steady as the check.' } }
    ]
  };

  /* The Blueprint: the company goal every outcome rolls up to, plus the
     roadmap milestones. Today is Dec 9; the quarter runs to Mar 31. */
  var goal = {
    title: 'marketing-sourced pipeline in Q1',
    period: 'FY27 Q1 · Jan 1 – Mar 31', now: 7.4, target: 12, pace: 98,
    parts: [
      { outcome: 'healthcare', now: 2.6, target: 4.2 },
      { outcome: 'winback', now: 1.1, target: 2.4 },
      { outcome: 'answers', now: 0.6, target: 1.0 },
      { outcome: 'launch', now: 0.4, target: 1.0, note: 'expansion pipeline' },
      { label: 'Always-on (inbound, events, partners)', now: 2.7, target: 3.4 }
    ]
  };
  var roadmap = {
    start: '2026-10-15', end: '2027-03-31', today: '2026-12-09',
    months: [['Oct', '2026-10-15'], ['Nov', '2026-11-01'], ['Dec', '2026-12-01'], ['Jan', '2027-01-01'], ['Feb', '2027-02-01'], ['Mar', '2027-03-01']],
    bars: {
      healthcare: { from: '2026-11-18', to: '2027-03-31' },
      winback:    { from: '2026-11-30', to: '2027-02-15' },
      answers:    { from: '2026-10-28', to: '2027-03-31' },
      launch:     { from: '2026-11-10', to: '2027-01-30' }
    },
    milestones: [
      { outcome: 'healthcare', date: '2026-12-01', label: 'Journey live, 38 accounts', station: 'engage', done: true },
      { outcome: 'healthcare', date: '2026-12-11', label: 'New ads launch', station: 'say' },
      { outcome: 'healthcare', date: '2027-01-14', label: 'Healthcare webinar', station: 'engage' },
      { outcome: 'healthcare', date: '2027-02-15', label: 'Mid-quarter budget review', station: 'proof' },
      { outcome: 'winback', date: '2026-12-04', label: 'Recaps sent to 40 accounts', station: 'say', done: true },
      { outcome: 'winback', date: '2026-12-16', label: 'Executive dinners', station: 'engage' },
      { outcome: 'winback', date: '2027-01-20', label: 'Renewal checkpoint', station: 'proof' },
      { outcome: 'answers', date: '2026-11-20', label: 'Healthcare FAQ live', station: 'seen', done: true },
      { outcome: 'answers', date: '2026-12-18', label: 'Perplexity test readout', station: 'invest' },
      { outcome: 'answers', date: '2027-02-01', label: 'Comparison pages live', station: 'say' },
      { outcome: 'launch', date: '2026-11-17', label: 'Launch day', station: 'engage', done: true },
      { outcome: 'launch', date: '2026-12-10', label: 'Email 2 of 3', station: 'engage' },
      { outcome: 'launch', date: '2027-01-30', label: '60-day adoption check', station: 'proof' }
    ]
  };

  root.MojoVisionData = {
    stations: stations, seats: seats, seatOrder: seatOrder, orgs: orgs,
    outcomes: outcomes, asks: asks, receipts: receipts, rules: rules,
    fromToday: fromToday, plans: plans, goal: goal, roadmap: roadmap
  };
})(window);
