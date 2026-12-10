/* Mojo Vision. Plan (home) + initiative workspaces (chat + canvas), built from
   v2's UI pieces: nav, side chat, feed cards, pills, bars and confirmations. */
(function () {
  'use strict';
  var D = window.MojoVisionData;
  var KEY = 'mojo-vision-v3';
  var HOME = '../vision/index.html';

  /* ---------- State ---------- */
  var S = { org: 'team', person: 'jordan', resolved: {}, picks: {}, custom: [], view: 'initiative', zoom: '6w', mine: false, open: {} };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) S = Object.assign(S, saved); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- Helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function org() { return D.orgs[S.org] || D.orgs.team; }
  function people() { return org().people; }
  function person(id) { return people().filter(function (p) { return p.id === id; })[0]; }
  function me() { var p = person(S.person); if (!p) { p = person(org().first); S.person = p.id; } return p; }
  function lead() { return person(org().lead); }
  function first(n) { return n.split(' ')[0]; }
  function initials(n) { return n.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2); }
  function holderFor(seat, iid) {
    var hs = people().filter(function (p) { return p.seats.indexOf(seat) > -1; });
    if (!hs.length) return null;
    var pods = org().pods;
    if (iid && pods) {
      var pod = pods.filter(function (x) { return x.initiatives.indexOf(iid) > -1; })[0];
      var inPod = pod && hs.filter(function (p) { return p.pod === pod.name; })[0];
      if (inPod) return inPod;
      var free = hs.filter(function (p) { return !p.pod; })[0];
      if (free) return free;
    }
    return hs[0];
  }
  function routeTo(seat, iid) { return holderFor(seat, iid) || lead(); }
  function ws(id) { return D.workstreams.filter(function (w) { return w.id === id; })[0]; }
  function initiatives() { return D.initiatives.concat(S.custom || []); }
  function initiative(id) { return initiatives().filter(function (i) { return i.id === id; })[0]; }
  function assetsFor(id) { var i = initiative(id); return (i && i.assets) || D.assets[id] || {}; }
  function decision(id) { return D.decisions.filter(function (d) { return d.id === id; })[0]; }
  function parentOf(d) { return D.decisions.filter(function (x) { return x.unlocks === d.id; })[0]; }
  function isOpen(d) { if (S.resolved[d.id]) return false; if (d.hidden) { var p = parentOf(d); return !!(p && S.resolved[p.id]); } return true; }
  function openDecisions(f) { return D.decisions.filter(function (d) { return isOpen(d) && (!f || f(d)); }); }
  function mine(d) { return routeTo(d.seat, d.initiative).id === me().id; }
  function onInitiative(i, p) {
    p = p || me();
    if (p.pod && org().pods) { var pod = org().pods.filter(function (x) { return x.name === p.pod; })[0]; return !!pod && pod.initiatives.indexOf(i.id) > -1; }
    if (p.seats.indexOf('cmo') > -1) return true;
    return i.bars.some(function (b) { return routeTo(b[5], i.id).id === p.id; });
  }
  function childOpen(id) { return D.decisions.filter(function (x) { return x.hidden && parentOf(x) && parentOf(x).id === id && isOpen(x); })[0] || null; }
  function barStatus(b) { if (b[6]) { var d = decision(b[6]); if (!S.resolved[b[6]] || childOpen(b[6])) return 'decision'; return (d && d.bar) || 'active'; } return b[4]; }
  function barDecision(b) { if (!b[6]) return null; return S.resolved[b[6]] ? childOpen(b[6]) : decision(b[6]); }
  function unitFmt(m, v) { return m.unit === '$M' ? '$' + v + 'M' : m.unit === '%' ? v + '%' : v + ' ' + m.unit; }
  function metricText(m) { return (m.unit === '$M' || m.unit === '%') ? unitFmt(m, m.now) + ' of ' + unitFmt(m, m.target) : m.now + ' of ' + m.target + ' ' + m.unit; }
  function pct(m) { return m.target ? Math.min(100, Math.round(m.now / m.target * 100)) : 0; }
  function paceCls(p) { return p == null ? 'new' : p >= 100 ? 'ahead' : p < 90 ? 'behind' : 'even'; }
  function paceText(p) { return p == null ? 'Just started' : p + '% of pace'; }
  var HUE = { healthcare: '#6147ad', winback: '#0f766e', answers: '#9d174d', launch: '#0369a1' };
  function hue(id) { return HUE[id] || '#8b5cf6'; }
  function day(s) { return Date.parse(s); }
  function fmtDate(s) { return new Date(day(s) + 12 * 36e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  var TODAY = day(D.timeline.today);

  var I = {
    person: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.3-3.5 2.7-5.5 6.5-5.5s6.2 2 6.5 5.5"/></svg>',
    chev: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 4.5 3.5 3 3.5-3"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    feed: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    plan: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h7M10 13h8M6 17h5"/></svg>',
    company: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h2m4 0h2M8 12h2m4 0h2M10 21v-5h4v5"/></svg>',
    rules: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>',
    audiences: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.4-3.3 2.6-5 6-5s5.6 1.7 6 5M14.5 15.2c2.8-.3 5.4 1 6 4.8"/></svg>',
    content: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m4 18 5-4 4 3 3-2 4 3"/></svg>',
    campaigns: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/></svg>',
    paid: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>',
    aeo: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M8 11h6M11 8v6"/></svg>',
    pipeline: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18l-7 8v6l-4 2v-8Z"/></svg>',
    collapse: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>'
  };
  function av(p, cls) {
    if (!p) return '<span class="vg-av mojo ' + (cls || '') + '" title="Mojo">M</span>';
    return '<span class="vg-av ' + (cls || '') + '" title="' + esc(p.name + ' · ' + p.title) + '">' + esc(initials(p.name)) + '</span>';
  }
  function ownerChip(p) { return '<span class="mojo-card-owner" aria-label="Owner: ' + esc(p.name) + '" title="Owner: ' + esc(p.name) + '">' + I.person + '<span>' + esc(p.name) + '</span></span>'; }

  /* ---------- Feed cards (v2 markup) ---------- */
  function viz(v) {
    if (!v) return '';
    return '<div class="aud-feed-visual aud-viz" role="img" aria-label="' + esc(v.title) + '"><div class="aud-viz-title">' + esc(v.title) + '</div><div class="aud-viz-bars">' +
      v.rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><progress max="' + v.max + '" value="' + r[1] + '" class="' + (r[3] || '') + '">' + esc(r[2]) + '</progress><b>' + esc(r[2]) + '</b></div>'; }).join('') + '</div></div>';
  }
  function decisionCard(d) {
    var owner = routeTo(d.seat, d.initiative), i = initiative(d.initiative), w = ws(d.ws);
    var forMe = owner.id === me().id, pick = S.picks[d.id] || 0;
    var h = '<article class="aud-feed-item aud-decision-row" data-v-decision="' + d.id + '" data-mojo-owner="' + esc(owner.name) + '"><div class="aud-feed-main"><div class="aud-feed-meta"><span class="aud-decision-tag">Decision</span><span class="aud-feed-type">' + esc(d.type) + '</span><a class="aud-feed-byline v-byline" href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a>' + ownerChip(owner) + '</div>';
    h += '<h3><a class="aud-feed-title" href="' + HOME + '#i/' + i.id + '">' + esc(d.title) + '</a></h3><p>' + esc(d.body) + '</p>';
    if (forMe && d.options) h += '<fieldset class="aud-feed-choices"><legend>What should happen next?</legend>' + d.options.map(function (c, n) { return '<label><input type="radio" name="v-' + d.id + '" value="' + n + '"' + (n === pick ? ' checked' : '') + '><span>' + esc(c) + '</span>' + (n === 0 ? '<em>Mojo recommends</em>' : '') + '</label>'; }).join('') + '</fieldset>';
    h += '<div class="aud-feed-actions">' + (forMe ? '<button type="button" class="aud-feed-primary" data-v-do="' + d.id + '">' + esc(d.cta) + '</button>' : '<button type="button" class="aud-feed-primary v-nudge" data-v-nudge="' + d.id + '">Nudge ' + esc(first(owner.name)) + '</button>') + '<a href="' + (d.linkHref ? HOME + '#plan' : w.href) + '">' + esc(d.link) + ' →</a></div>';
    h += '<details><summary><span>Details</span>' + I.chev + '</summary><div class="aud-feed-detail"><strong>Why this is here</strong>' + esc(d.why) + '<span class="aud-feed-quiet">Source: ' + esc(d.source) + '</span></div></details>';
    h += '</div>' + viz(d.viz) + '</article>';
    return h;
  }
  function feedWrap(cards) { return '<div class="aud-content v-embed"><div class="aud-feed">' + cards + '</div></div>'; }
  function resolve(d, card) {
    var choice = d.options ? d.options[S.picks[d.id] || 0] : d.cta;
    S.resolved[d.id] = Date.now(); save();
    var to = d.handoff ? holderFor(d.handoff.seat, d.initiative) : null;
    var title = d.handoff ? (to && to.id === me().id ? 'Next one is yours' : 'Handed to ' + (to ? to.name : 'Mojo')) : 'Done. Mojo is on it';
    var detail = d.handoff ? d.handoff.text + '.' : 'You chose: ' + choice + '.';
    var meta = initiative(d.initiative).name + ' · ' + ws(d.ws).label;
    var main = $('.aud-feed-main', card);
    $$('.aud-feed-choices, .aud-feed-actions, details, .mojo-see-why-panel, .mfa-why, .mojo-see-why', main).forEach(function (n) { n.remove(); });
    main.insertAdjacentHTML('beforeend', window.MojoConfirm ? window.MojoConfirm.html({ title: title, detail: detail, meta: meta, actions: [{ label: 'Undo', kind: 'undo', attrs: 'data-v-undo="' + d.id + '"' }] }) : '<p><b>' + esc(title) + '</b> ' + esc(detail) + '</p>');
    var u = $('[data-v-undo]', card); if (u) u.addEventListener('click', function () { delete S.resolved[d.id]; save(); closePop(true); render(); });
    chatSay('<b>' + esc(title) + '.</b> ' + esc(detail));
    dirty = true; renderNav();
  }
  function wireCards(root) {
    $$('[data-v-decision]', root).forEach(function (card) {
      if (card.dataset.wired) return; card.dataset.wired = '1';
      var d = decision(card.getAttribute('data-v-decision'));
      $$('input[type=radio]', card).forEach(function (r) { r.addEventListener('change', function () { S.picks[d.id] = +r.value; save(); }); });
      var go = $('[data-v-do]', card); if (go) go.addEventListener('click', function () { resolve(d, card); });
      var n = $('[data-v-nudge]', card); if (n) n.addEventListener('click', function () { n.outerHTML = '<span class="v-nudged">✓ Nudged ' + esc(first(routeTo(d.seat, d.initiative).name)) + ' in Slack</span>'; });
    });
  }

  /* ---------- Popover ---------- */
  var dirty = false;
  function openPop(anchor, html, width) {
    closePop(true);
    var pop = document.createElement('div');
    pop.className = 'vg-pop'; pop.innerHTML = '<button type="button" class="vg-pop-x" aria-label="Close">×</button>' + html;
    document.body.appendChild(pop);
    var r = anchor.getBoundingClientRect(), pw = Math.min(width || 520, window.innerWidth - 40);
    pop.style.width = pw + 'px';
    pop.style.left = Math.max(20, Math.min(window.innerWidth - pw - 20, r.left)) + 'px';
    var top = r.bottom + 8; pop.style.top = top + 'px';
    requestAnimationFrame(function () { var ph = pop.offsetHeight; if (top + ph > window.innerHeight - 12) pop.style.top = Math.max(12, Math.min(r.top - ph - 8, window.innerHeight - ph - 12)) + 'px'; });
    wireCards(pop);
    $('.vg-pop-x', pop).addEventListener('click', function () { closePop(); });
    setTimeout(function () { document.addEventListener('mousedown', outside); }, 0);
    function outside(e) { if (!pop.contains(e.target)) { document.removeEventListener('mousedown', outside); closePop(); } }
  }
  function closePop(quiet) {
    var had = $$('.vg-pop').length; $$('.vg-pop').forEach(function (p) { p.remove(); });
    if (had && dirty && !quiet) { var c = $('.canvaspane'), sc = c.scrollTop; render(); c.scrollTop = sc; }
  }
  function openDecisionPop(anchor, id) { openPop(anchor, feedWrap(decisionCard(decision(id))), 820); }

  /* ---------- Nav (v2 nav markup, Vision items) ---------- */
  function renderNav() {
    var rail = $('.rail'), r = route(), n = openDecisions(mine).length;
    var item = function (href, label, icon, on, extra) { return '<a href="' + href + '" class="' + (on ? 'mojo-nav-active' : '') + '" aria-label="' + esc(label) + '"' + (on ? ' aria-current="page"' : '') + '>' + icon + '<span class="mojo-nav-label">' + esc(label) + '</span>' + (extra || '') + '</a>'; };
    var h = '<div class="mojo-nav-header"><a class="mojo-board-reset" href="' + HOME + '#plan" aria-label="Mojo"><img class="mojo-nav-mark" src="assets/moj-mdot.svg" alt="" aria-hidden="true"><img class="mojo-nav-wordmark" src="assets/moj-wordmark-black.svg" alt="Mojo"></a><button type="button" class="mojo-nav-toggle" aria-label="Collapse navigation" data-v-navtoggle>' + I.collapse + '</button></div>';
    h += item(HOME + '#plan', 'Plan', I.plan, r.page === 'plan');
    h += item(HOME + '#feed', 'Feed', I.feed, r.page === 'feed', n ? '<span class="v-nav-count">' + n + '</span>' : '');
    h += '<span class="v-nav-sec">Initiatives</span><div class="mojo-pinned-apps">';
    initiatives().forEach(function (i) {
      h += '<a class="mojo-pinned-app' + (r.page === 'i' && r.a === i.id ? ' mojo-nav-active' : '') + '" href="' + HOME + '#i/' + i.id + '"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><span class="mojo-nav-label">' + esc(i.name) + '</span>' + (i.metric.pace != null && i.metric.pace < 90 ? '<span class="v-nav-risk" title="Behind pace">!</span>' : '') + '</a>';
    });
    h += '<a class="mojo-pinned-app v-nav-new' + (r.page === 'new' ? ' mojo-nav-active' : '') + '" href="' + HOME + '#new">' + I.plus + '<span class="mojo-nav-label">New initiative</span></a></div>';
    h += '<span class="mojo-nav-divider"></span><span class="v-nav-sec">Workspaces</span><div class="mojo-pinned-apps">' +
      [['audiences', 'Audiences', I.audiences], ['content', 'Content', I.content], ['campaigns', 'Campaigns', I.campaigns], ['aeo', 'AEO', I.aeo], ['pipeline', 'Pipeline', I.pipeline]].map(function (x) { return '<a class="mojo-pinned-app' + (r.page === 'w' && r.a === x[0] ? ' mojo-nav-active' : '') + '" href="' + HOME + '#w/' + x[0] + '">' + x[2] + '<span class="mojo-nav-label">' + x[1] + '</span></a>'; }).join('') + '</div>';
    h += '<span class="mojo-nav-divider"></span>' + item(HOME + '#w/company', 'Company', I.company, r.page === 'w' && r.a === 'company') + item(HOME + '#w/rules', 'Rules', I.rules, r.page === 'w' && r.a === 'rules');
    h += '<span class="mojo-nav-spacer" aria-hidden="true"></span><div class="v-me-wrap"><button type="button" class="v-me" data-v-me aria-expanded="false">' + av(me()) + '<span class="mojo-nav-label"><b>' + esc(me().name) + '</b><small>' + 'Switch person or team size</small></span></button>' + meMenu() + '</div>';
    rail.innerHTML = h;
    $('[data-v-navtoggle]', rail).addEventListener('click', function () { document.body.classList.toggle('mojo-nav-expanded'); });
    var mb = $('[data-v-me]', rail), panel = $('.v-me-panel', rail);
    mb.addEventListener('click', function (e) { e.stopPropagation(); panel.hidden = !panel.hidden; mb.setAttribute('aria-expanded', !panel.hidden); });
    $$('[data-v-org]', panel).forEach(function (b) { b.addEventListener('click', function () { S.org = b.getAttribute('data-v-org'); S.person = D.orgs[S.org].first; save(); render(); }); });
    $$('[data-v-as]', panel).forEach(function (b) { b.addEventListener('click', function () { S.person = b.getAttribute('data-v-as'); save(); render(); }); });
    $('[data-v-reset]', panel).addEventListener('click', function () { S.resolved = {}; S.picks = {}; S.custom = []; S.open = {}; save(); location.reload(); });
  }
  function meMenu() {
    var o = org(), p = me();
    var h = '<div class="v-me-panel" hidden><div class="v-owner-size"><span>Team size</span><div class="aud-pill-group" role="group" aria-label="Team size">' + ['small', 'team', 'large'].map(function (k) { return '<label class="' + (S.org === k ? 'is-on' : '') + '" data-v-org="' + k + '">' + esc(D.orgs[k].label) + '</label>'; }).join('') + '</div></div><span class="v-me-h">View as</span>';
    h += o.people.map(function (x) { return '<button type="button" class="v-owner-row' + (x.id === p.id ? ' on' : '') + '" data-v-as="' + x.id + '">' + av(x) + '<span><b>' + esc(x.name) + '</b><small>' + esc(x.seats.map(function (s) { return D.seats[s].name; }).join(' · ')) + '</small></span></button>'; }).join('');
    if (o.size > o.people.length) h += '<p class="v-owner-more">+ ' + (o.size - o.people.length) + ' more teammates</p>';
    return h + '<button type="button" class="v-owner-reset" data-v-reset>Reset demo</button></div>';
  }

  /* ---------- Routing ---------- */
  function route() {
    var raw = (location.hash || '#plan').slice(1).split('?'), h = raw[0].split('/'), q = {};
    (raw[1] || '').split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[p[0]] = decodeURIComponent(p[1] || ''); });
    return { page: h[0] || 'plan', a: h[1], b: h[2], c: h[3], q: q };
  }
  var SPACE_WS = { audiences: ['audiences'], content: ['content'], campaigns: ['campaigns', 'paid'], aeo: ['aeo'], pipeline: ['pipeline'] };
  function qs(f) { var p = []; if (f.i) p.push('i=' + f.i); if (f.ws) p.push('ws=' + f.ws); return p.length ? '?' + p.join('&') : ''; }
  function setTabs(items, active, right) {
    $('#v-tabs').innerHTML = items.map(function (t) { return '<a href="' + t[0] + '"' + (t[1] === active ? ' class="on" aria-current="page"' : '') + '>' + esc(t[2]) + '</a>'; }).join('') + (right || '');
  }
  function render() {
    document.body.classList.remove("v-wide");
    dirty = false;
    var r = route();
    closeDrawer();
    var canvasPage = r.page === 'i' || r.page === 'new';
    if (canvasPage !== document.body.classList.contains('v-canvas')) document.body.classList.toggle('mojo-nav-expanded', !canvasPage);
    document.body.classList.toggle('v-canvas', canvasPage);
    renderNav();
    var feedish = r.page === 'feed' || (r.page === 'i' && r.b === 'decisions');
    document.body.classList.toggle('v-feedpage', feedish);
    document.body.classList.toggle('v-spacepage', r.page === 'w');
    if (r.page === 'i' && initiative(r.a)) renderWorkspace(r.a, r.b || 'canvas', r.c);
    else if (r.page === 'feed') renderFeed(r.a);
    else if (r.page === 'w' && D.spaces[r.a]) renderSpace(r.a);
    else if (r.page === 'new') renderNew();
    else renderPlan();
    wireCards($('#v-root'));
  }

  /* ---------- Feed: v2's feed, as-is ---------- */
  function feedPage(scope, tab, base, filt) {
    filt = filt || {};
    var wsSet = filt.ws ? (SPACE_WS[filt.ws] || [filt.ws]) : null;
    var inScope = function (d) { return (!scope || d.initiative === scope) && (!filt.i || d.initiative === filt.i) && (!wsSet || wsSet.indexOf(d.ws) >= 0); };
    var mineL = openDecisions(function (d) { return inScope(d) && mine(d); }), team = openDecisions(function (d) { return inScope(d) && !mine(d); });
    var done = Object.keys(S.resolved).map(decision).filter(function (d) { return d && inScope(d); });
    var rec = D.receipts.filter(function (r) { return (!scope || r.initiative === scope) && routeTo(r.seat, r.initiative).id === me().id; });
    var h = '<div class="mojo-feed-rail"><nav class="aud-feed-tabs" aria-label="Feed sections">' + [['you', 'For you', mineL.length], ['team', 'Team', team.length], ['done', 'Recently Completed', 0]].map(function (t) { return '<a href="' + base + '/' + t[0] + qs(filt) + '"' + (tab === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + (t[2] ? ' <span class="v-count">' + t[2] + '</span>' : '') + '</a>'; }).join('') + '</nav></div>';
    var i = scope ? initiative(scope) : null;
    var title = tab === 'team' ? 'Waiting on teammates' : tab === 'done' ? 'Recently completed' : (i ? 'Decisions for ' + i.name : greeting() + ', ' + first(me().name) + '!');
    var sub = tab === 'team' ? team.length + ' decisions are with teammates. Nudge anyone who is blocking you.' : tab === 'done' ? 'What Mojo did on its own, and what was approved.' : (mineL.length ? mineL.length + (mineL.length === 1 ? ' decision needs' : ' decisions need') + ' you.' : 'Nothing needs you.') + (i ? ' ' + metricText(i.metric) + ', ' + paceText(i.metric.pace) + '.' : ' Mojo handled ' + rec.length + ' things since yesterday.');
    h += '<div class="aud-section-head aud-feed-head"><div><h2>' + esc(title) + '</h2><p>' + esc(sub) + '</p></div></div>';
    if (!scope) h += feedFilters(tab, filt);
    else h += '<p class="v-feed-same"><span>These are the same decisions as your Feed, filtered to this initiative. Deciding here clears them there too.</span><a href="' + HOME + '#feed/' + tab + '?i=' + scope + '">Open in Feed →</a></p>';
    h += '<div class="aud-feed">';
    if (tab === 'team') h += team.map(decisionCard).join('') || '<div class="aud-feed-empty"><strong>No one is waiting on a decision.</strong></div>';
    else if (tab === 'done') {
      h += done.map(function (d) { return receiptCard(d.type, 'Approved', d.title, initiative(d.initiative), d.ws); }).join('') + rec.map(function (r) { return receiptCard(r.type, 'Done by Mojo', r.title, initiative(r.initiative), r.ws); }).join('');
      if (!done.length && !rec.length) h += '<div class="aud-feed-empty"><strong>Nothing yet.</strong></div>';
    } else h += mineL.map(decisionCard).join('') || '<div class="aud-feed-empty"><strong>Nothing needs you right now.</strong><p>Mojo is running everything else inside your rules.</p></div>';
    return h + '</div>';
  }
  function feedFilters(tab, filt) {
    var base = HOME + '#feed/' + tab;
    var chip = function (f, label, on, dot) { return '<a class="v-fchip' + (on ? ' is-on' : '') + '" href="' + base + qs(f) + '">' + (dot ? '<span class="v-nav-dot" style="background:' + dot + '"></span>' : '') + esc(label) + '</a>'; };
    var h = '<div class="v-filters"><div class="v-frow"><span class="v-flab">Initiative</span>' + chip({ ws: filt.ws }, 'All', !filt.i);
    initiatives().forEach(function (i) { h += chip({ i: i.id, ws: filt.ws }, i.name, filt.i === i.id, hue(i.id)); });
    h += '</div><div class="v-frow"><span class="v-flab">Workspace</span>' + chip({ i: filt.i }, 'All', !filt.ws);
    Object.keys(SPACE_WS).forEach(function (k) { h += chip({ i: filt.i, ws: k }, D.spaces[k].label, filt.ws === k); });
    return h + '</div></div>';
  }
  function receiptCard(type, by, title, i, w) {
    return '<article class="aud-feed-item aud-receipt-row"><div class="aud-feed-main"><div class="aud-feed-meta"><span class="aud-feed-type">' + esc(type) + '</span><span class="aud-feed-byline">' + esc(by) + ' · ' + esc(i.name) + '</span></div><h3><a class="aud-feed-title" href="' + HOME + '#i/' + i.id + '">' + esc(title) + '</a></h3><div class="aud-feed-actions"><a href="' + ws(w).href + '">Open in ' + esc(ws(w).label) + ' →</a></div></div></article>';
  }
  function renderFeed(tab) {
    $('.wtitle').textContent = 'Feed';
    document.title = 'Feed · Mojo';
    setTabs([[HOME + '#feed', 'feed', 'Feed'], [HOME + '#plan', 'plan', 'Plan']], 'feed', '<a href="' + HOME + '#w/rules" class="aud-practices-link">Best Practices</a>');
    $('#v-root').innerHTML = feedPage(null, tab || 'you', HOME + '#feed', route().q);
  }

  /* ---------- Workspaces: the v2 apps inside the Vision shell ---------- */
  var SPACE_CSS = '.rail,.topbar,.chatpane,.mojo-companion,.v2-mark,.mojo-nav-flyout{display:none!important}' +
    'body{background:#fff!important}.app{display:block!important;grid-template-columns:none!important;height:100vh!important}' +
    '.work{width:auto!important;max-width:none!important;margin:0!important;border-radius:0!important;box-shadow:none!important;height:100vh!important}' +
    '.panes{grid-template-columns:minmax(0,1fr)!important}.ms-connected{display:none!important}' +
    '.modulenav a[href="#feed"],.modulenav a[href$="#feed-insights"]{display:none!important}';
  function renderSpace(id) {
    var sp = D.spaces[id];
    var set = SPACE_WS[id], chipH = '';
    if (set) {
      var mineN = openDecisions(function (d) { return set.indexOf(d.ws) >= 0 && mine(d); }).length, teamN = openDecisions(function (d) { return set.indexOf(d.ws) >= 0 && !mine(d); }).length;
      if (mineN) chipH = '<a class="v-need" href="' + HOME + '#feed/you?ws=' + id + '"><b>' + mineN + '</b> need' + (mineN === 1 ? 's' : '') + ' you →</a>';
      else if (teamN) chipH = '<a class="v-need team" href="' + HOME + '#feed/team?ws=' + id + '">' + teamN + ' with your team →</a>';
    }
    $('.wtitle').innerHTML = esc(sp.label) + chipH;
    document.title = sp.label + ' · Mojo';
    $('#v-tabs').innerHTML = '';
    var root = $('#v-root');
    var existing = $('iframe.v-space', root);
    if (existing && existing.dataset.space === id) return;
    root.innerHTML = '<iframe class="v-space" data-space="' + id + '" title="' + esc(sp.label) + '" src="' + sp.url + '"></iframe>';
    var f = $('iframe.v-space', root);
    f.addEventListener('load', function () {
      try {
        var doc = f.contentDocument; if (!doc) return;
        var st = doc.createElement('style'); st.textContent = SPACE_CSS; doc.head.appendChild(st);
        Array.prototype.forEach.call(doc.querySelectorAll('.modulenav a[href="#feed"],.modulenav a[href$="#feed-insights"]'), function (x) { x.remove(); });
        setTimeout(function () { try { f.contentWindow.dispatchEvent(new Event('resize')); } catch (e2) {} }, 60);
        var chat = doc.getElementById('chatOn'); if (chat && chat.checked) { chat.checked = false; chat.dispatchEvent(new Event('change', { bubbles: true })); }
        doc.addEventListener('click', function (e) {
          var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
          var href = a.getAttribute('href') || '';
          if (/^(Home|FirstRun)\.html/.test(href)) { e.preventDefault(); location.hash = '#plan'; }
          else if (href === '#feed' || /HomeSystem\.html/.test(href)) { e.preventDefault(); location.hash = '#feed/you?ws=' + id; }
        }, true);
      } catch (err) {}
    });
  }

  /* ---------- Plan (home) ---------- */
  function greeting() { var hr = new Date().getHours(); return hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'; }
  function renderPlan() {
    $('.wtitle').textContent = 'Plan';
    document.title = 'Plan · Mojo';
    setTabs([[HOME + '#plan', 'plan', 'Q1 plan']], 'plan', '<button type="button" class="mojo-create-cta aud-create-cta" onclick="location.hash=\'#new\'">' + I.plus + 'New initiative</button>');
    var g = D.goal, mineList = openDecisions(mine);
    var soon = []; initiatives().forEach(function (i) { (i.milestones || []).forEach(function (m) { var t = day(m[0]); if (t >= TODAY && t <= TODAY + 14 * 864e5) soon.push([t, m[1], i]); }); });
    soon.sort(function (a, b) { return a[0] - b[0]; });
    var behind = initiatives().filter(function (i) { return i.metric.pace != null && i.metric.pace < 90; });
    var ahead = initiatives().filter(function (i) { return i.metric.pace >= 100; });
    var h = '<div class="v-plan-head"><h2>' + esc(greeting()) + ', ' + esc(first(me().name)) + '.</h2><p>The team’s quarter at a glance.</p></div>';
    h += '<div class="v-tiles">';
    h += '<section class="v-tile"><span class="v-tile-k">On track?</span><b class="v-big">$' + g.now + 'M <small>of $' + g.target + 'M pipeline</small></b><div class="v-goalbar"><i style="width:' + (g.now / g.target * 100) + '%"></i><em style="left:' + (g.now / (g.pace / 100) / g.target * 100) + '%" title="Where pace says we should be today"></em></div><p>' + g.pace + '% of pace' + (ahead.length ? ' · <span class="up">' + esc(ahead[0].name) + ' ahead</span>' : '') + (behind.length ? ' · <span class="down">' + esc(behind[0].name) + ' behind</span>' : '') + '</p></section>';
    h += '<section class="v-tile"><span class="v-tile-k">Needs you <em class="v-badge' + (mineList.length ? ' on' : '') + '">' + mineList.length + '</em></span>' + (mineList.length ? '<div class="v-needs">' + mineList.slice(0, 3).map(function (d) { return '<button type="button" class="v-need" data-v-dec="' + d.id + '"><span class="v-nav-dot" style="background:' + hue(d.initiative) + '"></span><span>' + esc(d.title) + '</span>' + I.chev + '</button>'; }).join('') + '</div>' + '<p><a class="v-tile-link" href="' + HOME + '#feed">Open your feed →</a></p>' : '<p class="v-calm">Nothing. Mojo is running the rest inside your rules.</p>') + '</section>';
    h += '<section class="v-tile"><span class="v-tile-k">Going out next 2 weeks</span><div class="v-soon">' + (soon.length ? soon.slice(0, 4).map(function (s) { return '<a href="' + HOME + '#i/' + s[2].id + '"><span class="v-date">' + new Date(s[0] + 12 * 36e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + '</span><span>' + esc(s[1]) + '</span><span class="v-nav-dot" style="background:' + hue(s[2].id) + '" title="' + esc(s[2].name) + '"></span></a>'; }).join('') : '<p class="v-calm">Nothing scheduled.</p>') + '</div></section>';
    h += '</div>' + gantt(null);
    $('#v-root').innerHTML = h;
    $$('[data-v-dec]').forEach(function (b) { b.addEventListener('click', function () { openDecisionPop(b, b.getAttribute('data-v-dec')); }); });
    wireGantt($('#v-root'));
  }

  /* ---------- Gantt: calm by default, detail on demand ---------- */
  function windowRange() { return S.zoom === 'q' ? [day('2026-11-01'), day('2027-03-31')] : [TODAY - 14 * 864e5, TODAY + 42 * 864e5]; }
  function gantt(only) {
    var range = windowRange(), T0 = range[0], T1 = range[1];
    var x = function (d) { return (Math.max(T0, Math.min(T1, day(d))) - T0) / (T1 - T0) * 100; };
    var inWin = function (a, b) { return day(b) >= T0 && day(a) <= T1; };
    var list = only ? [initiative(only)] : initiatives();
    if (S.mine && !only) list = list.filter(function (i) { return onInitiative(i); });
    var people_ = S.view === 'person' && !only;
    var h = '<div class="v-gantt-head"><h3>' + (only ? 'Plan' : 'Initiatives') + '</h3><div class="v-bp-controls">';
    if (!only) h += '<div class="aud-pill-group" role="group" aria-label="Group by">' + [['initiative', 'Initiatives'], ['person', 'People']].map(function (k) { return '<label class="' + (S.view === k[0] ? 'is-on' : '') + '" data-v-view="' + k[0] + '">' + k[1] + '</label>'; }).join('') + '</div><div class="aud-pill-group" role="group" aria-label="Filter">' + [['0', 'Everyone'], ['1', 'Mine']].map(function (k) { return '<label class="' + (String(+S.mine) === k[0] ? 'is-on' : '') + '" data-v-mine="' + k[0] + '">' + k[1] + '</label>'; }).join('') + '</div>';
    h += '<div class="aud-pill-group" role="group" aria-label="Layout">' + [['timeline', 'Timeline'], ['grid', 'Grid']].map(function (k) { return '<label class="' + ((S.layout || 'timeline') === k[0] ? 'is-on' : '') + '" data-v-layout="' + k[0] + '">' + k[1] + '</label>'; }).join('') + '</div>';
    if (S.layout === 'grid' && !only) return h + '</div></div>' + statusGrid(list);
    h += '<div class="aud-pill-group" role="group" aria-label="Zoom">' + [['6w', 'Next 6 weeks'], ['q', 'Quarter']].map(function (k) { return '<label class="' + (S.zoom === k[0] ? 'is-on' : '') + '" data-v-zoom="' + k[0] + '">' + k[1] + '</label>'; }).join('') + '</div></div></div>';
    var ticks = [], tx = x(D.timeline.today);
    if (S.zoom === 'q') ticks = [['Nov', '2026-11-01'], ['Dec', '2026-12-01'], ['Jan', '2027-01-01'], ['Feb', '2027-02-01'], ['Mar', '2027-03-01']];
    else { var t = T0 + ((8 - new Date(T0).getUTCDay()) % 7) * 864e5; for (; t < T1; t += 7 * 864e5) ticks.push([new Date(t + 12 * 36e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), new Date(t).toISOString().slice(0, 10)]); }
    h += '<div class="vg"><div class="vg-row vg-head"><div class="vg-label">' + (people_ ? 'Person' : 'Initiative') + '</div><div class="vg-status">Status</div><div class="vg-track"><div class="vg-months">' + ticks.map(function (k) { var kx = x(k[1]); return '<span style="left:' + kx + '%"' + (Math.abs(kx - tx) < 5 ? ' class="near"' : '') + '>' + k[0] + '</span>'; }).join('') + '<span class="vg-today-l" style="left:' + tx + '%">Today</span></div></div></div><div class="vg-body"><span class="vg-today" style="--t:' + (tx / 100) + '"></span>';
    var barHtml = function (i, b, n, top) {
      if (!inWin(b[2], b[3])) return '';
      var st = barStatus(b), who = holderFor(b[5], i.id), left = x(b[2]), w = Math.max(1.6, x(b[3]) - left), short = w < 16;
      return '<button type="button" class="vg-bar s-' + st + (short ? ' short' : '') + (left + w > 78 && short ? ' flip' : '') + (day(b[2]) < T0 ? ' clip-l' : '') + (day(b[3]) > T1 ? ' clip-r' : '') + '" style="left:' + left + '%;width:' + w + '%' + (top != null ? ';top:' + top + 'px;margin-top:0' : '') + '" data-v-bar="' + i.id + ':' + n + '" title="' + esc(ws(b[0]).label + ' · ' + b[1] + ' · ' + fmtDate(b[2]) + ' – ' + fmtDate(b[3])) + '">' + av(who, 'xs') + '<span class="lbl">' + esc(b[1]) + '</span></button>';
    };
    var barWord = function (i, b, n) {
      var st = barStatus(b);
      if (st === 'decision') { var d = barDecision(b), p = routeTo(d.seat, i.id); return '<button type="button" class="vg-st s-decision" data-v-bar="' + i.id + ':' + n + '">' + (p.id === me().id ? 'You decide' : esc(first(p.name)) + ' to decide') + '</button>'; }
      return '<span class="vg-st s-' + st + '">' + { done: 'Done', active: 'Running', planned: 'Planned' }[st] + '</span>';
    };
    if (people_) {
      var groups = org().pods ? org().pods.map(function (p) { return [p.name + ' pod', people().filter(function (x2) { return x2.pod === p.name; })]; }).concat([['Leadership', people().filter(function (x2) { return !x2.pod; })]]) : [[null, people()]];
      groups.forEach(function (g) {
        if (!g[1].length) return;
        if (g[0]) h += '<div class="vg-row vg-pod"><div class="vg-label">' + esc(g[0]) + '</div><div class="vg-status"></div><div class="vg-track"></div></div>';
        g[1].forEach(function (p) {
          var list2 = []; initiatives().forEach(function (i) { i.bars.forEach(function (b, n) { if (routeTo(b[5], i.id).id === p.id && barStatus(b) !== 'done' && inWin(b[2], b[3])) list2.push([i, b, n]); }); });
          var lanes = [];
          list2.sort(function (a, b) { return day(a[1][2]) - day(b[1][2]); }).forEach(function (t2) { var s = day(t2[1][2]), e = Math.max(day(t2[1][3]), s + (T1 - T0) * 0.3), ok = false; for (var k = 0; k < lanes.length; k++) if (lanes[k].end < s) { lanes[k].items.push(t2); lanes[k].end = e; ok = true; break; } if (!ok) lanes.push({ end: e, items: [t2] }); });
          var dn = openDecisions(function (d) { return routeTo(d.seat, d.initiative).id === p.id; }).length;
          h += '<div class="vg-row vg-person' + (p.id === me().id ? ' me' : '') + '"><div class="vg-label">' + av(p, 'xs') + '<span class="vg-name"><b>' + esc(p.name) + '</b><small>' + esc(p.seats.map(function (s) { return D.seats[s].name; }).join(' · ')) + '</small></span></div><div class="vg-status">' + (dn ? '<span class="vg-st s-decision">' + dn + (dn === 1 ? ' decision' : ' decisions') + '</span>' : '<span class="vg-st s-active">Clear</span>') + '<small>' + list2.length + ' in progress</small></div><div class="vg-track" style="height:' + (Math.max(1, lanes.length) * 32 + 14) + 'px">';
          lanes.forEach(function (l, k) { l.items.forEach(function (t2) { h += barHtml(t2[0], t2[1], t2[2], 9 + k * 32); }); });
          h += '</div></div>';
        });
      });
    } else {
      list.forEach(function (i) {
        var open = only ? true : !!S.open[i.id], m = i.metric, owner = routeTo(i.owner, i.id);
        var waiting = []; openDecisions(function (d) { return d.initiative === i.id; }).forEach(function (d) { var p = routeTo(d.seat, d.initiative); if (waiting.indexOf(p) < 0) waiting.push(p); });
        var wtxt = !waiting.length ? '' : waiting.length === 1 ? (waiting[0].id === me().id ? 'Waiting on you' : 'Waiting on ' + first(waiting[0].name)) : 'Waiting on ' + waiting.length + ' people';
        h += '<div class="vg-row vg-group' + (open ? ' open' : '') + '"><div class="vg-label">' + (only ? '' : '<button type="button" class="vg-toggle" data-v-open="' + i.id + '" aria-expanded="' + open + '" aria-label="Show workstreams">' + I.chev + '</button>') + '<span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><span class="vg-name"><a href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a><small>' + esc(metricText(m)) + ' · ' + esc(first(owner.name)) + '</small></span></div>';
        h += '<div class="vg-status"><span class="vg-pace ' + paceCls(m.pace) + '">' + paceWord(m.pace) + (m.pace == null ? '' : ' · ' + m.pace + '%') + '</span>' + (wtxt ? '<button type="button" class="vg-waiting" data-v-waiting="' + i.id + '">' + esc(wtxt) + '</button>' : '<small>No blockers</small>') + '</div>';
        h += '<div class="vg-track">' + (inWin(i.from, i.to) ? '<span class="vg-span ' + paceCls(m.pace) + '" style="left:' + x(i.from) + '%;width:' + (x(i.to) - x(i.from)) + '%"><i style="width:' + pct(m) + '%"></i></span>' : '');
        (i.milestones || []).forEach(function (ms) { var mx = x(ms[0]); if (day(ms[0]) < T0 || day(ms[0]) > T1) return; h += '<span class="vg-ms' + (day(ms[0]) < TODAY ? ' past' : '') + (mx > 82 ? ' r' : '') + '" style="left:' + mx + '%"><b></b><em>' + esc(ms[1]) + ' · ' + fmtDate(ms[0]) + '</em></span>'; });
        h += '</div></div>';
        if (open) NODES.forEach(function (nd) {
          var idx = []; i.bars.forEach(function (b, k) { if (b[0] === nd.id) idx.push(k); });
          if (!idx.length) return;
          var rank = { decision: 0, active: 1, planned: 2, done: 3 };
          var lead = idx.slice().sort(function (a, b) { return rank[barStatus(i.bars[a])] - rank[barStatus(i.bars[b])]; })[0];
          h += '<div class="vg-row vg-ws"><div class="vg-label"><span class="vg-ws-ic">' + I[nd.icon] + '</span>' + esc(nd.label) + '</div><div class="vg-status">' + barWord(i, i.bars[lead], lead) + '</div><div class="vg-track">' + idx.map(function (k) { return barHtml(i, i.bars[k], k); }).join('') + '</div></div>';
        });
      });
    }
    h += '</div></div>';
    if (!only) h += '<p class="v-gantt-foot">' + (people_ ? 'Each person’s work in this window.' : 'Bars show time. The fill shows progress to the target. Open a row for its workstreams.') + '</p>';
    return h;
  }
  function statusGrid(list) {
    var rank = { decision: 0, active: 1, planned: 2, done: 3 };
    var h = '<div class="vgrid"><table><thead><tr><th class="vgrid-i">Initiative</th>' + NODES.map(function (nd) { return '<th><span class="vg-ws-ic">' + I[nd.icon] + '</span><span class="vgrid-h">' + esc(nd.label) + '</span></th>'; }).join('') + '</tr></thead><tbody>';
    list.forEach(function (i) {
      var m = i.metric;
      h += '<tr><td class="vgrid-i"><span class="vg-name"><a href="' + HOME + '#i/' + i.id + '"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span> ' + esc(i.name) + '</a><small>' + esc(metricText(m)) + '</small></span><span class="vg-pace ' + paceCls(m.pace) + '">' + paceWord(m.pace) + (m.pace == null ? '' : ' · ' + m.pace + '%') + '</span></td>';
      NODES.forEach(function (nd) {
        var idx = []; i.bars.forEach(function (b, k) { if (b[0] === nd.id) idx.push(k); });
        if (!idx.length) { h += '<td><span class="vgrid-none">—</span></td>'; return; }
        var lead = idx.slice().sort(function (a, b) { return rank[barStatus(i.bars[a])] - rank[barStatus(i.bars[b])]; })[0];
        var b = i.bars[lead], st = barStatus(b), who = holderFor(b[5], i.id), d = st === 'decision' ? barDecision(b) : null;
        var word = d ? (routeTo(d.seat, i.id).id === me().id ? 'You' : first(routeTo(d.seat, i.id).name)) : { done: 'Done', active: 'Running', planned: 'Planned' }[st];
        h += '<td><button type="button" class="vgrid-cell s-' + st + '" data-v-cell="' + i.id + ':' + nd.id + ':' + (d ? d.id : '') + '" title="' + esc(b[1] + ' · ' + (d ? routeTo(d.seat, i.id).name + ' to decide' : (who ? who.name : 'Mojo'))) + '">' + (d ? av(routeTo(d.seat, i.id), 'xs') : '<i></i>') + '<span>' + esc(word) + '</span></button></td>';
      });
      h += '</tr>';
    });
    return h + '</tbody></table></div><p class="v-gantt-foot">Each cell is one workstream. Orange shows who a decision is waiting on; click it to decide.</p>';
  }
  function paceWord(p) { return p == null ? 'New' : p >= 100 ? 'Ahead' : p < 90 ? 'Behind' : 'On pace'; }
  function wireGantt(root) {
    $$('[data-v-view]', root).forEach(function (b) { b.addEventListener('click', function () { S.view = b.getAttribute('data-v-view'); save(); render(); }); });
    $$('[data-v-mine]', root).forEach(function (b) { b.addEventListener('click', function () { S.mine = b.getAttribute('data-v-mine') === '1'; save(); render(); }); });
    $$('[data-v-layout]', root).forEach(function (b) { b.addEventListener('click', function () { S.layout = b.getAttribute('data-v-layout'); save(); render(); }); });
    $$('[data-v-cell]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var k = b.getAttribute('data-v-cell').split(':'); var d = k[2] ? decision(k[2]) : null; if (d) openDecisionPop(b, d.id); else location.hash = '#i/' + k[0]; }); });
    $$('[data-v-zoom]', root).forEach(function (b) { b.addEventListener('click', function () { S.zoom = b.getAttribute('data-v-zoom'); save(); render(); }); });
    $$('[data-v-open]', root).forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-v-open'); S.open[id] = !S.open[id]; save(); render(); }); });
    $$('[data-v-waiting]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var id = b.getAttribute('data-v-waiting'); openPop(b, feedWrap(openDecisions(function (d) { return d.initiative === id; }).map(decisionCard).join('')), 820); }); });
    $$('[data-v-bar]', root).forEach(function (b) { b.addEventListener('click', function (e) {
      e.stopPropagation();
      var k = b.getAttribute('data-v-bar').split(':'), i = initiative(k[0]), bar = i.bars[+k[1]], d = barDecision(bar), w = ws(bar[0]), who = holderFor(bar[5], i.id), st = barStatus(bar);
      if (d) return openDecisionPop(b, d.id);
      openPop(b, '<div class="vg-pop-head"><span class="aud-feed-type">' + esc(w.label) + '</span><a href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a></div><h4>' + esc(bar[1]) + '</h4><p class="vg-pop-meta">' + av(who, 'xs') + ' ' + esc(who ? who.name : 'Mojo, covering') + ' · ' + fmtDate(bar[2]) + ' – ' + fmtDate(bar[3]) + '</p><p class="vg-pop-run">' + (st === 'done' ? 'Done.' : st === 'planned' ? 'Planned. Mojo drafts it when it starts.' : 'Mojo is running this inside your rules.') + '</p><div class="vg-pop-links"><a href="' + HOME + '#i/' + i.id + '">Open workspace →</a><a href="' + w.href + '">Open in ' + esc(w.label) + ' →</a></div>', 360);
    }); });
  }

  /* ---------- Initiative workspace: canvas ---------- */
  var NODES = [
    { id: 'audiences', key: 'audiences', label: 'Audience', sub: 'Accounts, buying groups, intent', icon: 'audiences' },
    { id: 'content', key: 'content', label: 'Message', sub: 'What we say, and every asset', icon: 'content' },
    { id: 'campaigns', key: 'journey', label: 'Programs', sub: 'Nurture, events, plays, handoffs', icon: 'campaigns' },
    { id: 'paid', key: 'media', label: 'Channels', sub: 'Paid media and budget', icon: 'paid' },
    { id: 'aeo', key: 'aeo', label: 'AI answers', sub: 'Search and AI answer engines', icon: 'aeo' },
    { id: 'pipeline', key: 'results', label: 'Pipeline', sub: 'Engagement to revenue', icon: 'pipeline' }
  ];
  function nodeStatus(i, id) {
    var bars = i.bars.filter(function (b) { return b[0] === id; });
    if (!bars.length) return 'idle';
    var st = bars.map(barStatus);
    if (st.indexOf('decision') > -1) return 'decision';
    if (st.indexOf('active') > -1) return 'active';
    if (st.indexOf('planned') > -1) return 'planned';
    return 'done';
  }
  var STATUS_L = { decision: 'Decision', active: 'Running', planned: 'Planned', done: 'Done', idle: 'Not used', building: 'Building…' };
  function logos(list) { return (list || []).map(function (f) { return f ? '<img src="assets/' + f + '" alt="">' : ''; }).join(''); }
  function nodeHtml(i, n, A, building) {
    var data = A[n.key], status = building || nodeStatus(i, n.id);
    var bars = i.bars.filter(function (b) { return b[0] === n.id; });
    var who = bars.length ? holderFor(bars[0][5], i.id) : null;
    var ds = building ? [] : openDecisions(function (d) { return d.initiative === i.id && d.ws === n.id; });
    var empty = !data || (data.programs && !data.programs.length) || (Array.isArray(data) && !data.length);
    var h = '<article class="v-node s-' + (status === 'building' || status === 'waiting' ? status : empty ? 'idle' : status) + (n.compact ? ' compact' : '') + '" data-v-node="' + n.id + '" tabindex="0" aria-label="' + esc(n.label) + '">';
    if (ds.length) { var dp = routeTo(ds[0].seat, i.id); h += '<button type="button" class="v-pin" data-v-pin="' + ds[0].id + '">' + av(dp, 'xs') + esc(dp.id === me().id ? 'You decide' : first(dp.name) + ' to decide') + '</button>'; }
    h += '<div class="v-node-top"><span class="v-node-ic">' + I[n.icon] + '</span><span class="v-node-k">' + esc(n.label) + '</span></div>';
    if (status === 'waiting') return h + '<p class="v-node-sub">' + esc(n.sub) + '</p></article>';
    if (status === 'building') return h + '<div class="v-node-skel"><i></i><i></i><i></i></div><div class="v-node-foot"><span class="v-st s-building">Building…</span></div></article>';
    if (empty) return h + '<p class="v-node-sub">Not part of this initiative.</p><button type="button" class="v-node-ask" data-v-askchat="Should ' + esc(i.name) + ' use ' + esc(n.label.toLowerCase()) + '?">Ask Mojo if it should be →</button></article>';
    var p = nodeParts(n.id, data, i);
    h += '<div class="v-node-hero' + (p.quote ? ' quote' : '') + '"><b>' + p.hero + '</b>' + (p.unit ? '<span>' + esc(p.unit) + '</span>' : '') + '</div>' + (p.sub ? '<p class="v-node-sub">' + p.sub + '</p>' : '') + '<div class="v-node-vis">' + p.vis + '</div>';
    h += '<div class="v-node-foot">' + (bars.length ? av(who, 'xs') + '<span class="v-who">' + esc(who ? first(who.name) : 'Mojo') + '</span>' : '') + '<span class="v-st s-' + status + '">' + STATUS_L[status] + '</span></div></article>';
    return h;
  }
  function miniRows(rows, max, color) {
    return '<div class="v-mini">' + rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><b>' + Number(r[1]).toLocaleString() + '</b><i><em style="width:' + Math.max(4, r[1] / max * 100) + '%' + (color ? ';background:' + color : '') + '"></em></i></div>'; }).join('') + '</div>';
  }
  var KIND_IC = { email: '✉', page: '▭', event: '◷', doc: '▤', video: '▶', ad: '◆' };
  function nodeParts(id, d, i) {
    if (id === 'audiences') {
      var acc = (d.accounts || []).slice(0, 5), total = parseInt(String(d.stats[0][0]).replace(/,/g, ''), 10);
      var vis = acc.length ? '<div class="v-node-logos">' + acc.map(function (a) { return window.MojoAcctLogo ? window.MojoAcctLogo(a[0]) : ''; }).join('') + (total > acc.length ? '<span>+' + (total - acc.length).toLocaleString() + '</span>' : '') + '</div>' : '';
      vis += miniRows(d.roles.slice(0, 3).map(function (r) { return [r[0], r[1]]; }), Math.max.apply(null, d.roles.map(function (r) { return r[1]; })));
      return { hero: esc(d.stats[0][0]), unit: d.stats[0][1], sub: '<span class="surge">●</span> ' + esc(d.stats[1][0] + ' ' + d.stats[1][1]), vis: vis };
    }
    if (id === 'content') {
      var ads = d.items.filter(function (x) { return x.kind === 'ad'; }).slice(0, 3);
      var vis2 = ads.length ? '<div class="v-node-thumbs">' + ads.map(function (a) { return '<img src="' + a.img + '" alt="">'; }).join('') + '</div>' : '';
      vis2 += '<ul class="v-node-list">' + d.items.filter(function (x) { return x.kind !== 'ad'; }).slice(0, 3).map(function (x) { return '<li><span class="k">' + (KIND_IC[x.kind] || '▤') + '</span><span>' + esc(x.name) + '</span><i class="d-' + x.status + '"></i></li>'; }).join('') + '</ul>';
      return { hero: '“' + esc(d.message.angle) + '”', quote: true, sub: d.items.length + ' assets · ' + d.items.filter(function (x) { return x.status === 'live'; }).length + ' live', vis: vis2 };
    }
    if (id === 'campaigns') {
      var hot = d.stages.filter(function (s) { return /ready|re-engaged|using/i.test(s[0]); })[0] || d.stages[1];
      var progs = d.programs.slice().sort(function (a, b) { return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0); });
      var vis3 = '<ul class="v-node-list">' + progs.slice(0, 4).map(function (p) { return '<li class="' + (p.isNew ? 'v-new' : '') + '" title="' + esc(p.type) + '"><i class="d-' + p.status + '"></i><span>' + esc(p.name) + '</span></li>'; }).join('') + (progs.length > 4 ? '<li class="more">+' + (progs.length - 4) + ' more</li>' : '') + '</ul>';
      var sla = d.handoffs.filter(function (x) { return x.warn; })[0];
      return { hero: String(d.programs.length), unit: 'programs', sub: esc(hot[1].toLocaleString() + ' ' + hot[0].toLowerCase()) + (sla ? ' · <span class="down">SLA missed</span>' : ''), vis: vis3 };
    }
    if (id === 'paid') {
      var best = d.channels.filter(function (c) { return c.trend === 'best'; })[0];
      return { hero: '$' + d.budget.spent + 'k', unit: 'of $' + d.budget.total + 'k', sub: best ? esc(best.name) + ' leads · ' + esc(best.cpo) + '/opp' : '', vis: '<div class="v-goalbar sm"><i style="width:' + (d.budget.spent / d.budget.total * 100) + '%"></i></div><div class="v-node-logos ch">' + logos(d.channels.map(function (c) { return c.logo; })) + '</div>' };
    }
    if (id === 'aeo') return { hero: d.share + '%', unit: 'of AI answers', sub: 'Target ' + d.target + '%', vis: '<div class="v-goalbar sm"><i style="width:' + (d.share / d.target * 100) + '%"></i></div><div class="v-node-logos ch"><img src="assets/aeo-chatgpt.svg" alt=""><img src="assets/aeo-perplexity.ico" alt=""><img src="assets/aeo-gemini.png" alt=""></div>' };
    if (id === 'pipeline') return { hero: esc(d.pipeline), unit: 'pipeline', sub: esc(d.roi + ' ' + d.roiNote), vis: miniRows(d.funnel, d.funnel[0][1], hue(i.id)) };
    return { hero: '', vis: '' };
  }
  function renderWorkspace(id, tab, sub) {
    var i = initiative(id), A = assetsFor(id);
    $('.wtitle').innerHTML = '<a href="' + HOME + '#plan" class="v-crumb">Plan</a><span class="v-crumb-sep">/</span>' + esc(i.name);
    document.title = i.name + ' · Mojo';
    var dn = openDecisions(function (d) { return d.initiative === id; }).length;
    setTabs([[HOME + '#i/' + id, 'canvas', 'Canvas'], [HOME + '#i/' + id + '/journey', 'journey', 'Journey'], [HOME + '#i/' + id + '/plan', 'plan', 'Plan'], [HOME + '#i/' + id + '/decisions', 'decisions', 'Decisions' + (dn ? ' · ' + dn : '')]], tab, '<a href="' + HOME + '#w/rules" class="aud-practices-link">Rules</a>');
    var m = i.metric, owner = routeTo(i.owner, id);
    var team = []; i.bars.forEach(function (b) { var p = holderFor(b[5], id); if (p && team.indexOf(p) < 0) team.push(p); });
    var h = '<div class="v-ihead"><div><span class="v-ikick"><span class="v-nav-dot" style="background:' + hue(id) + '"></span>Initiative · due ' + fmtDate(i.to) + '</span><h2>' + esc(i.goal) + '</h2><p>' + av(owner, 'xs') + '<span>' + esc(owner.name) + ' owns it</span><span class="v-dotsep">·</span><span class="v-team">' + team.map(function (p) { return av(p, 'xs'); }).join('') + av(null, 'xs') + '</span><span>' + team.length + (team.length === 1 ? ' person' : ' people') + ' + Mojo</span></p></div><div class="v-imetric"><b>' + esc(metricText(m)) + '</b><div class="v-goalbar"><i style="width:' + pct(m) + '%"></i></div><span class="vg-pace ' + paceCls(m.pace) + '">' + paceText(m.pace) + '</span></div></div>';
    if (tab === 'plan') h += gantt(id);
    else if (tab === 'journey') h += journey(i);
    else if (tab === 'decisions') { $('#v-root').innerHTML = feedPage(id, sub || 'you', HOME + '#i/' + id + '/decisions'); wireCards($('#v-root')); return; }
    else h += canvas(i, A);
    $('#v-root').innerHTML = h;
    wireWorkspace(i);
    wireGantt($('#v-root'));
  }
  function canvas(i, A, building) {
    var node = function (k) { return nodeHtml(i, NODES[k], A, building && building[NODES[k].id]); };
    var arrow = '<span class="v-link" aria-hidden="true"></span>', plus = '<span class="v-link v-plus" aria-hidden="true">+</span>';
    var h = '<div class="v-flow2">';
    h += '<span class="v-row-k">What we’re doing</span>';
    h += '<div class="v-row">' + node(0) + arrow + node(1) + arrow + node(2) + '</div><span class="v-link v-bridge" aria-hidden="true"></span>';
    h += '<div class="v-turn" aria-hidden="true"><svg viewBox="0 0 100 24" preserveAspectRatio="none"><path d="M83.3 0 V8 Q83.3 12 79.3 12 H20.7 Q16.7 12 16.7 16 V24" fill="none" stroke="#d4c8ea" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg><span>reaches buyers through</span></div>';
    h += '<span class="v-row-k">Where it reaches them, and what it produces</span>';
    h += '<div class="v-row">' + node(3) + plus + node(4) + arrow + node(5) + '</div></div>';
    h += '<div class="v-learnbar"><span class="v-loop-ic" aria-hidden="true">↺</span><b>Every campaign makes the next one smarter</b>' + ((i.learned || []).length ? '<em>' + esc(i.learned[0]) + '</em>' : '<em>Learnings show up here as results come in.</em>') + '</div>';
    return h;
  }
  function fitCanvas() {
    var f = $('.v-flow2'), pane = $('.canvaspane'); if (!f || !pane) { document.body.classList.remove('v-wide'); return; }
    var wide = pane.clientWidth >= 1380;
    document.body.classList.toggle('v-wide', wide);
    f.classList.toggle('one-row', wide);
  }
  window.addEventListener('resize', fitCanvas);
  function wireWorkspace(i) {
    fitCanvas();
    $$('[data-v-node]').forEach(function (n) {
      var open = function (e) { if (e.target.closest('[data-v-pin],[data-v-askchat]')) return; openDrawer(i, n.getAttribute('data-v-node')); };
      n.addEventListener('click', open); n.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(e); });
    });
    $$('[data-v-pin]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); openDecisionPop(b, b.getAttribute('data-v-pin')); }); });
  }

  /* ---------- Journey: what reaches the buyer, in order ---------- */
  var PROG_IC = { 'Sales play': 'campaigns', 'Email nurture': 'content', 'Email': 'content', 'Event': 'plan', 'Website': 'aeo', 'Direct mail': 'content', 'Paid': 'paid', 'Product': 'plan', 'CS play': 'audiences' };
  function journey(i) {
    var lanes = (D.touches || {})[i.id] || [];
    var A = assetsFor(i.id), j = A.journey;
    if (!lanes.length && j && j.programs) lanes = j.programs.map(function (p) { return { program: p.name, type: p.type, items: [['2027-01-15', 'Starts', null, null, 'planned']] }; });
    var all = []; lanes.forEach(function (l) { l.items.forEach(function (t) { all.push(day(t[0])); }); });
    if (!all.length) return '<div class="aud-feed-empty"><strong>No programs yet.</strong><p>Ask Mojo to draft one in the chat.</p></div>';
    var T0 = Math.min(TODAY - 7 * 864e5, Math.min.apply(null, all) - 3 * 864e5), T1 = Math.max(TODAY + 21 * 864e5, Math.max.apply(null, all) + 6 * 864e5);
    var x = function (t) { return (t - T0) / (T1 - T0) * 100; };
    var h = '';
    if (j && j.stages) {
      h += '<div class="vj-funnel">' + j.stages.map(function (st, n) {
        var prev = n ? j.stages[n - 1][1] : null, conv = prev ? Math.round(st[1] / prev * 100) : null;
        return (n ? '<span class="vj-conv"><b>' + (conv == null || !isFinite(conv) ? '—' : conv + '%') + '</b></span>' : '') + '<div class="vj-stage' + (/ready|re-engaged|using/i.test(st[0]) ? ' hot' : '') + '"><b>' + Number(st[1]).toLocaleString() + '</b><span>' + esc(st[0]) + '</span></div>';
      }).join('') + '</div>';
    }
    var KIND_L = { handoff: 'Handoff to sales', event: 'Event' };
    h += '<div class="vj2">';
    lanes.forEach(function (l) {
      var items = l.items.slice().sort(function (a, b) { return day(a[0]) - day(b[0]); });
      var placed = false;
      h += '<div class="vj2-lane"><div class="vj2-label"><span class="vg-ws-ic">' + I[PROG_IC[l.type] || 'campaigns'] + '</span><span class="vg-name"><b>' + esc(l.program) + '</b><small>' + esc(l.type) + '</small></span></div><div class="vj2-steps">';
      items.forEach(function (it, n) {
        var past = day(it[0]) <= TODAY, kind = it[5] || 'touch';
        if (!past && !placed) { h += '<span class="vj2-today"><span>Today</span></span>'; placed = true; }
        else if (n) h += '<span class="vj2-arrow" aria-hidden="true"></span>';
        h += '<div class="vj2-step ' + (past ? 'past' : 'future') + ' k-' + kind + '"><span class="vj2-date">' + fmtDate(it[0]) + (KIND_L[kind] ? ' · ' + KIND_L[kind] : '') + '</span><b>' + (it[2] ? '<img src="assets/' + it[2] + '" alt="">' : '') + esc(it[1]) + '</b><small>' + (it[3] != null ? '<em>' + Number(it[3]).toLocaleString() + '</em> ' + esc(it[4]) : (past ? 'Done' : 'Planned')) + '</small></div>';
      });
      if (!placed) h += '<span class="vj2-today end"><span>Today</span></span>';
      h += '</div></div>';
    });
    h += '</div><div class="vg-legend"><span><i class="vj-k"></i>Happened</span><span><i class="vj-k future"></i>Planned</span><span><i class="vj-k handoff"></i>Handoff to sales</span><span><i class="vj-k today"></i>Today</span></div>';
    return h;
  }

  /* ---------- Drawer: the detail behind a node ---------- */
  function closeDrawer() { var d = $('.v-drawer'); if (d) d.remove(); $$('.v-node.is-open').forEach(function (n) { n.classList.remove('is-open'); }); }
  function openDrawer(i, nodeId) {
    closeDrawer();
    var n = NODES.filter(function (x) { return x.id === nodeId; })[0], A = assetsFor(i.id), data = A[n.key], w = ws(n.id);
    var ds = openDecisions(function (d) { return d.initiative === i.id && d.ws === n.id; });
    var body = '';
    if (data) {
      if (n.id === 'audiences') body = audienceArea(data);
      if (n.id === 'content') body = contentArea(data);
      if (n.id === 'campaigns' && data.programs && data.programs.length) body = journeyArea(data);
      if (n.id === 'paid') body = mediaArea(data);
      if (n.id === 'aeo') body = aeoArea(data);
      if (n.id === 'pipeline') body = resultsArea(data, i);
    }
    var el = document.createElement('aside'); el.className = 'v-drawer'; el.setAttribute('aria-label', n.label);
    el.innerHTML = '<div class="v-drawer-head"><span class="v-node-ic">' + I[n.icon] + '</span><div><h3>' + esc(n.label) + '</h3><p>' + esc(i.name) + '</p></div><a href="' + w.href + '">Open in ' + esc(w.label) + ' →</a><button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body">' + (ds.length ? feedWrap(ds.map(decisionCard).join('')) : '') + (body || '<p class="v-none">Not part of this initiative yet.</p>') + '</div>';
    $('.canvaspane').appendChild(el);
    var nodeEl = $('[data-v-node="' + nodeId + '"]'); if (nodeEl) nodeEl.classList.add('is-open');
    wireCards(el);
    $('[data-v-close]', el).addEventListener('click', function () { closeDrawer(); if (dirty) render(); });
  }
  function statusChip(s) { var L = { live: 'Live', draft: 'Draft', decision: 'Needs decision', planned: 'Planned', done: 'Done', building: 'Building' }; return '<span class="v-chip c-' + s + '">' + (L[s] || s) + '</span>'; }
  function stats(list) { return '<div class="v-stats">' + list.map(function (s) { return '<div><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>'; }).join('') + '</div>'; }
  function hbars(rows, max, hot) { return '<div class="v-stages">' + rows.map(function (r) { return '<div class="v-stage' + (hot && hot.test(r[0]) ? ' hot' : '') + '"><span>' + esc(r[0]) + (r[2] ? '<small>' + esc(r[2]) + '</small>' : '') + '</span><div class="v-sbar"><i style="width:' + Math.max(3, r[1] / max * 100) + '%"></i></div><b>' + Number(r[1]).toLocaleString() + '</b></div>'; }).join('') + '</div>'; }
  function audienceArea(d) {
    var h = stats(d.stats);
    if (d.accounts.length) h += '<h4 class="v-sub-h">Target accounts</h4><div class="v-accts">' + d.accounts.map(function (a) { return '<span class="v-acct">' + (window.MojoAcctLogo ? window.MojoAcctLogo(a[0]) : '') + '<span>' + esc(a[0]) + '</span>' + (a[1] ? '<i class="surge" title="Surging">●</i>' : '') + '</span>'; }).join('') + '</div>';
    h += '<h4 class="v-sub-h">Buying group</h4>' + hbars(d.roles, Math.max.apply(null, d.roles.map(function (r) { return r[1]; })));
    return h + '<h4 class="v-sub-h">Intent topics</h4><div class="v-tags">' + d.topics.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>';
  }
  var KIND = {
    email: '<svg viewBox="0 0 120 80"><rect x="8" y="8" width="104" height="64" rx="6" fill="#fff" stroke="#d9d2e3"/><path d="M8 14l52 32 52-32" fill="none" stroke="#b8a6dc" stroke-width="2"/></svg>',
    page: '<svg viewBox="0 0 120 80"><rect x="8" y="6" width="104" height="68" rx="6" fill="#fff" stroke="#d9d2e3"/><rect x="18" y="20" width="52" height="7" rx="3" fill="#6147ad"/><rect x="18" y="33" width="70" height="4" rx="2" fill="#e2dcea"/><rect x="18" y="41" width="60" height="4" rx="2" fill="#e2dcea"/><rect x="18" y="54" width="26" height="9" rx="3" fill="#6147ad"/></svg>',
    event: '<svg viewBox="0 0 120 80"><rect x="30" y="8" width="60" height="64" rx="6" fill="#fff" stroke="#d9d2e3"/><rect x="30" y="8" width="60" height="16" rx="6" fill="#6147ad"/><text x="60" y="58" text-anchor="middle" font-family="Georgia" font-size="24" fill="#2f2a38">14</text></svg>',
    doc: '<svg viewBox="0 0 120 80"><rect x="34" y="4" width="52" height="72" rx="4" fill="#fff" stroke="#d9d2e3"/><rect x="42" y="14" width="30" height="5" rx="2" fill="#6147ad"/><rect x="42" y="26" width="36" height="3" rx="1.5" fill="#e2dcea"/><rect x="42" y="33" width="34" height="3" rx="1.5" fill="#e2dcea"/><rect x="42" y="40" width="36" height="3" rx="1.5" fill="#e2dcea"/></svg>',
    video: '<svg viewBox="0 0 120 80"><rect x="8" y="8" width="104" height="64" rx="6" fill="#2f2a38"/><circle cx="60" cy="40" r="14" fill="#fff"/><path d="M56 33l11 7-11 7z" fill="#6147ad"/></svg>'
  };
  var KIND_LABEL = { ad: 'Ad', email: 'Email', page: 'Landing page', event: 'Event', doc: 'Sales asset', video: 'Video' };
  function contentArea(d) {
    return '<div class="v-message"><span>Lead message</span><q>' + esc(d.message.angle) + '</q><p>' + esc(d.message.line) + '</p></div><div class="v-assets">' + d.items.map(function (it) {
      return '<figure class="v-asset"><div class="thumb">' + (it.kind === 'ad' ? '<img src="' + it.img + '" alt="">' : (KIND[it.kind] || KIND.doc)) + '</div><figcaption><span class="k">' + esc(KIND_LABEL[it.kind] + (it.channel ? ' · ' + it.channel : '')) + '</span><b>' + esc(it.name) + '</b><span class="row">' + statusChip(it.status) + '<small>' + esc(it.stat) + '</small></span></figcaption></figure>';
    }).join('') + '</div>';
  }
  var PROG_ICON = { 'Sales play': '◎', 'Email nurture': '✉', 'Email': '✉', 'Event': '◷', 'Website': '▭', 'Direct mail': '▣', 'Paid': '◆', 'Product': '◧', 'CS play': '◎' };
  function journeyArea(j) {
    var h = '<h4 class="v-sub-h">Programs</h4><div class="v-programs">' + j.programs.map(function (p) {
      return '<div class="v-prog' + (p.isNew ? ' v-new' : '') + '"><div class="v-prog-top"><span class="v-prog-ic" aria-hidden="true">' + (PROG_ICON[p.type] || '◆') + '</span><span class="k">' + esc(p.type) + '</span>' + statusChip(p.status) + '</div><b>' + esc(p.name) + '</b><div class="v-prog-ch">' + logos(p.ch) + '<span>' + esc(p.size) + '</span></div><small>' + esc(p.metric) + '</small></div>';
    }).join('') + '</div>';
    h += '<h4 class="v-sub-h">Lifecycle</h4>' + hbars(j.stages, j.stages[0][1], /sales-ready|re-engaged|using/i);
    h += '<h4 class="v-sub-h">Handoffs</h4><div class="v-handoffs">' + j.handoffs.map(function (x) {
      return '<div class="v-hand' + (x.warn ? ' warn' : '') + '"><div class="v-hand-path"><span>' + esc(x.from) + '</span><i aria-hidden="true">→</i><span>' + esc(x.to) + '</span><em>SLA ' + esc(x.sla) + '</em></div><b>' + esc(x.what) + '</b><div class="v-hand-met"><div class="v-sbar"><i style="width:' + x.met + '%"></i></div><span>' + x.met + '% on time · ' + esc(x.note) + '</span></div></div>';
    }).join('') + '</div><h4 class="v-sub-h">Rules Mojo follows</h4><div class="v-tags">' + j.rules.map(function (r) { return '<a href="' + HOME + '#w/rules">' + esc(r) + '</a>'; }).join('') + '</div>';
    return h;
  }
  function mediaArea(m) {
    var max = Math.max.apply(null, m.channels.map(function (c) { return c.spend; })) || 1;
    return '<div class="v-budget"><span>Budget spent</span><div class="v-goalbar"><i style="width:' + (m.budget.spent / m.budget.total * 100) + '%"></i></div><b>$' + m.budget.spent + 'k of $' + m.budget.total + 'k</b></div><div class="v-channels"><div class="v-ch v-ch-head"><span></span><span>Channel</span><span>Spend</span><span></span><span>Cost per opp</span></div>' + m.channels.map(function (c) {
      return '<div class="v-ch">' + (c.logo ? '<img src="assets/' + c.logo + '" alt="">' : '<span class="v-logo-blank"></span>') + '<b>' + esc(c.name) + '</b><div class="v-sbar"><i style="width:' + (c.spend / max * 100) + '%"></i></div><span class="spend">' + (c.spend ? '$' + c.spend + 'k' : '—') + '</span><span class="cpo t-' + c.trend + '">' + esc(c.cpo) + '</span></div>';
    }).join('') + '</div>';
  }
  var ENG = { chatgpt: ['aeo-chatgpt.svg', 'ChatGPT'], perplexity: ['aeo-perplexity.ico', 'Perplexity'], gemini: ['aeo-gemini.png', 'Gemini'] };
  var AEO_L = { cited: 'Cited', mentioned: 'Mentioned', competitor: 'Competitor first', missing: 'Missing' };
  function aeoArea(d) {
    return '<div class="v-budget"><span>Share of AI answers</span><div class="v-goalbar"><i style="width:' + (d.share / d.target * 100) + '%"></i></div><b>' + d.share + '% · target ' + d.target + '%</b></div><table class="v-aeo"><thead><tr><th>Buyer question</th>' + Object.keys(ENG).map(function (k) { return '<th><img src="assets/' + ENG[k][0] + '" alt=""> ' + ENG[k][1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      d.questions.map(function (q) { return '<tr><td>' + esc(q[0]) + '</td>' + Object.keys(ENG).map(function (k) { var s = q[1][k]; return '<td><span class="v-ans a-' + s + '">' + AEO_L[s] + '</span></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  function resultsArea(r, i) {
    var h = '<div class="v-kpis"><div><b>' + esc(r.pipeline) + '</b><span>Pipeline</span></div><div><b>' + esc(r.roi) + '</b><span>' + esc(r.roiNote) + '</span></div><div><b>' + esc(r.lift) + '</b><span>' + esc(r.liftNote) + '</span></div></div><h4 class="v-sub-h">Funnel</h4>' + hbars(r.funnel, r.funnel[0][1]);
    if (i.learned && i.learned.length) h += '<h4 class="v-sub-h">Fed back into the next campaign</h4>' + i.learned.map(function (l) { return '<div class="v-learn"><span class="v-loop-ic" aria-hidden="true">↺</span>' + esc(l) + '</div>'; }).join('');
    return h;
  }

  /* ---------- New initiative: built live from chat ---------- */
  var building = null;
  function staffNames() { var s = []; D.seatOrder.forEach(function (k) { var p = holderFor(k); if (p && s.indexOf(first(p.name)) < 0) s.push(first(p.name)); }); return s.join(', '); }
  function renderNew() {
    $('.wtitle').innerHTML = '<a href="' + HOME + '#plan" class="v-crumb">Plan</a><span class="v-crumb-sep">/</span>New initiative';
    document.title = 'New initiative · Mojo';
    setTabs([[HOME + '#new', 'canvas', 'Canvas']], 'canvas', '');
    var i = building ? building.i : { id: 'draft', name: 'New initiative', goal: 'What do you want to achieve?', bars: [], metric: { now: 0, target: 100, unit: '%', pace: null }, learned: [] };
    var st = building ? building.state : { audiences: 'waiting', content: 'waiting', campaigns: 'waiting', paid: 'waiting', aeo: 'waiting', pipeline: 'waiting' };
    var h = '<div class="v-ihead"><div><span class="v-ikick"><span class="v-nav-dot" style="background:#8b5cf6"></span>New initiative</span><h2' + (building ? '' : ' class="v-placeholder"') + '>' + esc(i.goal) + '</h2><p>' + (building ? (building.done ? 'Planned and staffed. Review it, then add it to the plan.' : 'Mojo is planning it with your team…') : 'Tell Mojo in the chat. One sentence is enough.') + '</p></div>' + (building && building.done ? '<div class="v-launch"><button type="button" class="aud-feed-primary" data-v-launch>Add to plan</button><span>Staffed with ' + esc(staffNames()) + ' + Mojo</span></div>' : '') + '</div>';
    h += canvas(i, building ? building.A : {}, st);
    $('#v-root').innerHTML = h;
    var l = $('[data-v-launch]'); if (l) l.addEventListener('click', launch);
    if (building && building.done) wireWorkspace(i);
  }
  function newChat() {
    chatReset([['mojo', 'What do you want to achieve? One sentence. I’ll plan the audience, message, programs, channels and AI answers, and staff it with your team.']]);
    chips(['Fill 300 seats for our CFO roundtables in February', 'Add $3M pipeline from EMEA manufacturing by Q2', 'Cut cost per opportunity 20% this quarter']);
  }
  function shortName(text) {
    var STOP = /^(for|our|the|a|an|in|of|to|by|with|and|from)$/i;
    var fp = text.match(/\bfor (?:our |the )?(.+?)(?: (?:in|by|this|next) .*)?$/i);
    var words = (fp ? fp[1] : text.replace(/^(fill|add|get|grow|launch|drive|win|cut)\s+/i, '')).split(/\s+/).slice(0, 4);
    while (words.length > 1 && STOP.test(words[words.length - 1])) words.pop();
    var s = words.join(' '); return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function synthAssets(text) {
    var cfo = /cfo|roundtable|event|seats/i.test(text);
    return {
      audiences: { stats: [[cfo ? '1,200' : '164', cfo ? 'finance leaders' : 'target accounts'], [cfo ? '140' : '22', cfo ? 'engaged this quarter' : 'showing intent now'], [cfo ? '86' : '610', cfo ? 'Tier 1 accounts' : 'buying-group contacts']], accounts: [['Granite Logistics', 1], ['Vantage Retail', 0], ['Orchard Foods', 1], ['Northbeam Health', 0], ['Calder Systems', 1], ['Summit Valley Care', 0]], roles: cfo ? [['CFO', 420, ''], ['VP Finance', 510, ''], ['Controller', 270, '']] : [['VP Operations', 164, ''], ['CFO', 150, ''], ['Plant manager', 296, '']], topics: cfo ? ['Budget planning 2027', 'Cost control'] : ['Downtime', 'Predictive maintenance'] },
      content: { message: { angle: cfo ? 'What peers cut, and what they kept' : 'Downtime is a revenue problem', line: 'Drafted from won-deal calls and what these buyers read.' }, items: [{ kind: 'ad', img: 'assets/acme-creative-momentum.svg', name: cfo ? 'Roundtable invite' : 'Downtime ad', channel: 'LinkedIn', status: 'draft', stat: 'Drafted by Mojo' }, { kind: 'email', name: cfo ? 'AE invite email' : 'AE intro email', status: 'draft', stat: '3-email sequence' }, { kind: cfo ? 'event' : 'page', name: cfo ? 'Roundtable page' : 'Landing page', status: 'draft', stat: 'Drafted by Mojo' }] },
      journey: { programs: cfo ? [{ name: 'AE invitations', type: 'Sales play', ch: ['salesforce.png'], status: 'draft', size: '86 accounts', metric: 'Starts Dec 15' }, { name: 'Roundtable series', type: 'Event', ch: [], status: 'draft', size: '3 cities', metric: 'Feb 4–18' }, { name: 'Reminders + SMS', type: 'Email nurture', ch: ['salesforce.png'], status: 'draft', size: 'Registrants', metric: '3 touches' }] : [{ name: 'Surging account play', type: 'Sales play', ch: ['linkedin.png', 'salesforce.png'], status: 'draft', size: '22 accounts', metric: 'Starts Jan 15' }, { name: 'Downtime nurture', type: 'Email nurture', ch: ['salesforce.png'], status: 'draft', size: '610 contacts', metric: '4 emails' }], stages: [['Targeted', cfo ? 1200 : 164], ['Engaged', 0], ['Sales-ready', 0], ['Opportunity', 0]], handoffs: [{ from: 'Mojo', to: 'SDR', what: cfo ? 'Registrant routed to SDR' : 'Sales-ready account routed', sla: '4h', met: 100, note: 'not started' }], rules: ['Sales-ready = fit + intent + 2 engaged people', 'Skip open opps and customers'] },
      media: { budget: { spent: 0, total: cfo ? 12 : 90 }, channels: [{ logo: 'linkedin.png', name: 'LinkedIn', spend: 0, cpo: 'Planned', trend: 'planned' }, { logo: 'demandbase.png', name: 'Demandbase', spend: 0, cpo: 'Planned', trend: 'planned' }] },
      aeo: { share: cfo ? 12 : 8, target: 30, questions: [[cfo ? 'CFO events on budget planning' : 'ABM for manufacturing', { chatgpt: 'missing', perplexity: 'mentioned', gemini: 'missing' }]] },
      results: { funnel: [['Targeted', cfo ? 1200 : 164], ['Engaged', 0], ['Opportunities', 0]], pipeline: '$0', roi: '—', roiNote: 'starts with first touch', lift: '10%', liftNote: 'holdout set aside' }
    };
  }
  var BUILD_MSG = {
    audiences: function (A) { return 'Found <b>' + A.audiences.stats[0][0] + ' ' + A.audiences.stats[0][1] + '</b>. ' + A.audiences.stats[1][0] + ' are ' + A.audiences.stats[1][1] + '.'; },
    content: function (A) { return 'Lead message: <b>“' + esc(A.content.message.angle) + '”</b>. Drafted ' + A.content.items.length + ' assets.'; },
    campaigns: function (A) { return '<b>' + A.journey.programs.length + ' programs</b>: ' + A.journey.programs.map(function (p) { return esc(p.name); }).join(', ') + '.'; },
    paid: function (A) { return 'Media: <b>$' + A.media.budget.total + 'k</b> on LinkedIn and Demandbase, named accounts only.'; },
    aeo: function (A) { return 'You show up in <b>' + A.aeo.share + '%</b> of AI answers for this. I’ll fix what’s missing.'; },
    pipeline: function () { return 'I’ll track results in Salesforce, with a 10% holdout so the lift is real.'; }
  };
  function guessMetric(t) {
    var m = t.match(/\$\s?(\d+(?:\.\d+)?)\s?m/i); if (m) return { now: 0, target: +m[1], unit: '$M', pace: null };
    m = t.match(/(\d+)\s?%/); if (m) return { now: 0, target: +m[1], unit: '%', pace: null };
    m = t.match(/(\d+)\s+seats/i); if (m) return { now: 0, target: +m[1], unit: 'seats', pace: null };
    return { now: 0, target: 100, unit: '%', pace: null };
  }
  function startBuild(text) {
    var A = synthAssets(text);
    var i = { id: 'n' + Date.now().toString(36), name: shortName(text), goal: text.charAt(0).toUpperCase() + text.slice(1), owner: 'demand', from: '2026-12-14', to: '2027-03-31',
      metric: guessMetric(text), share: 0, learned: [], assets: A,
      bars: [['audiences', 'Find accounts', '2026-12-14', '2026-12-28', 'active', 'demand'], ['content', 'Message + assets', '2026-12-15', '2027-01-10', 'planned', 'content'], ['campaigns', 'Programs', '2027-01-05', '2027-03-15', 'planned', 'demand'], ['paid', 'Media', '2027-01-12', '2027-03-31', 'planned', 'paid'], ['aeo', 'Answer check', '2026-12-14', '2027-01-10', 'active', 'web'], ['pipeline', 'Track pipeline', '2027-01-12', '2027-03-31', 'planned', 'cmo']],
      milestones: [['2027-01-15', 'Launch']] };
    var state = {}; NODES.forEach(function (n) { state[n.id] = 'building'; });
    building = { i: i, A: {}, state: state, done: false };
    renderNew();
    chatSay('On it. Planning <b>' + esc(i.name) + '</b>…');
    var k = 0;
    (function next() {
      if (k >= NODES.length) { building.done = true; renderNew(); chatSay('Planned and staffed with ' + esc(staffNames()) + ' + Mojo. Add it to the plan when you’re ready.'); return; }
      var n = NODES[k++];
      setTimeout(function () {
        building.A[n.key] = A[n.key]; delete building.state[n.id]; renderNew();
        var el = $('[data-v-node="' + n.id + '"]'); if (el) el.classList.add('v-pop-in');
        chatSay(BUILD_MSG[n.id](A)); next();
      }, 800);
    })();
  }
  function launch() {
    var i = building.i; S.custom = (S.custom || []).concat([i]); S.open[i.id] = true; S.view = 'initiative'; S.mine = false; save();
    building = null;
    location.hash = '#plan';
    setTimeout(function () { var rows = $$('.vg-group'); var last = rows[rows.length - 1]; if (last) { last.classList.add('v-new'); last.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 150);
  }

  /* ---------- Chat: one side pane; team thread per initiative ---------- */
  function chatBody() { return $('.chatbody'); }
  function chatReset(msgs) { var body = chatBody(); if (!body) return; body.innerHTML = ''; msgs.forEach(function (m) { msg(m[0], m[1], m[2]); }); }
  function msg(who, html, when) {
    var body = chatBody(); if (!body) return null;
    var el = document.createElement('div');
    if (who === 'me') { el.className = 'chat-polish-user'; el.innerHTML = '<small>You</small><p></p>'; el.querySelector('p').textContent = html; }
    else if (who === 'mojo') { el.className = 'v-tmsg is-mojo'; el.innerHTML = '<div class="v-tmsg-h">' + av(null, 'xs') + '<b>Mojo</b>' + (when ? '<span class="v-when">' + esc(when) + '</span>' : '') + '</div><div class="v-msg">' + html + '</div>'; }
    else { var p = routeTo(who, route().a); el.className = 'v-tmsg'; el.innerHTML = '<div class="v-tmsg-h">' + av(p, 'xs') + '<b>' + esc(p.name) + '</b>' + (when ? '<span class="v-when">' + esc(when) + '</span>' : '') + '</div><div class="v-msg">' + esc(html) + '</div>'; }
    body.append(el); body.scrollTop = body.scrollHeight;
    return el;
  }
  function chatSay(html) { return msg('mojo', html); }
  function chips(list) { var last = $$('.chatbody > *').pop(); if (window.MojoAddChatSuggestions && last) window.MojoAddChatSuggestions(last, list); }
  function teamThread(id) {
    var t = (D.threads && D.threads[id]) || [['mojo', 'I planned this initiative. Ask me anything about it, or tell me what to change.', 'Today']];
    chatReset(t.map(function (m) { return [m[0], m[0] === 'mojo' ? esc(m[1]) : m[1], m[2]]; }));
    chips(['What’s blocking this?', 'Add an executive dinner for the top 10 accounts', 'Show me the ads']);
  }
  function homeChat() {
    chatReset([['mojo', 'Ask about any initiative or teammate, or tell me something new you want to achieve.']]);
    chips(['Who is waiting on whom?', 'Are we on track for Q1?', 'Why is win-back behind?']);
  }
  function syncChat() { var r = route(); if (r.page === 'i' && initiative(r.a)) teamThread(r.a); else if (r.page === 'new') { if (!building) newChat(); } else homeChat(); }
  function reply(q) {
    var t = q.toLowerCase(), r = route(), i = r.page === 'i' ? initiative(r.a) : null;
    if (r.page === 'new' && !building) { startBuild(q); return null; }
    if (i && /dinner|direct mail|webinar|add (a|an)/.test(t)) {
      var A = assetsFor(i.id);
      if (A.journey && A.journey.programs) {
        var prog = { name: /dinner/.test(t) ? 'Executive dinner' : /mail/.test(t) ? 'Executive kit' : 'Webinar', type: /mail/.test(t) ? 'Direct mail' : 'Event', ch: [], status: 'draft', size: '10 Tier 1 accounts', metric: 'Mojo drafted the invite', isNew: true };
        A.journey.programs.push(prog);
        setTimeout(function () { renderWorkspace(i.id, 'canvas'); var n = $('[data-v-node="campaigns"]'); if (n) n.classList.add('v-pop-in'); }, 250);
        return 'Added <b>' + esc(prog.name) + '</b> for the 10 largest accounts to Programs. I drafted the invite; ' + esc(first(routeTo('content', i.id).name)) + ' should check the copy.';
      }
    }
    if (/block|waiting|whom|status/.test(t)) {
      var o = openDecisions(function (d) { return !i || d.initiative === i.id; });
      if (!o.length) return 'Nothing is blocked. Everything else is running.';
      return '<b>' + o.length + ' waiting:</b><br>' + o.slice(0, 5).map(function (d) { return '· ' + esc(first(routeTo(d.seat, d.initiative).name)) + ': ' + esc(d.title); }).join('<br>') + (o.length > 5 ? '<br>· and ' + (o.length - 5) + ' more' : '');
    }
    if (i && /\bads?\b|creative|message/.test(t)) { setTimeout(function () { openDrawer(i, 'content'); }, 200); return 'Opened Message & creative. Three ads are fatigued; the new angle is waiting on ' + esc(first(routeTo('content', i.id).name)) + '.'; }
    if (/behind|win-?back/.test(t)) return 'Win-back is at <b>82% of pace</b>: 17 of 40 re-engaged, 21 needed by now. The executive dinners on Dec 16 cover the 10 largest, which should close most of the gap.';
    if (/track|quarter|pace|pipeline|goal|q1/.test(t)) return '<b>$' + D.goal.now + 'M of $' + D.goal.target + 'M</b>, ' + D.goal.pace + '% of pace. Healthcare is ahead; win-back is behind.';
    if (/budget|spend|linkedin|google/.test(t)) return 'For surging healthcare accounts LinkedIn costs <b>$2,950</b> per opportunity and Google <b>$7,100</b>. I’d move $18k.';
    if (/^(fill|add|grow|get|launch|cut|win|drive|plan)\b/.test(t)) { building = null; location.hash = '#new'; setTimeout(function () { startBuild(q); }, 250); return null; }
    if (i) return '<b>' + esc(i.name) + ':</b> ' + esc(metricText(i.metric)) + ', ' + paceText(i.metric.pace) + '. ' + openDecisions(function (d) { return d.initiative === i.id; }).length + ' decisions open.';
    return 'Try “who is waiting on whom?” or tell me something new you want to achieve.';
  }
  function wireChat() {
    var form = $('#aud-chat-form'); if (!form || form.dataset.vision) return;
    form.dataset.vision = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault(); e.stopImmediatePropagation();
      var f = $('textarea', form), q = f.value.trim(); if (!q) return;
      msg('me', q); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true }));
      setTimeout(function () { var a = reply(q); if (a) chatSay(a); }, 420);
    }, true);
  }
  function openChat(text, send) {
    var box = $('#chatOn'); if (box && !box.checked) { box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); }
    var f = $('#aud-chat-form textarea'); if (!f) return;
    f.value = text || ''; f.dispatchEvent(new Event('input', { bubbles: true })); f.focus();
    if (send) $('#aud-chat-form').requestSubmit();
  }

  /* ---------- Boot ---------- */
  var chatReady = false, lastKey = null;
  function boot() {
    document.body.classList.add('mojo-nav-expanded');
    var box = $('#chatOn');
    try { var c = localStorage.getItem('mojo-vision-chat'); if (c === null || c === '1') { box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); } } catch (e) {}
    box.addEventListener('change', function () { setTimeout(fitCanvas, 320); try { localStorage.setItem('mojo-vision-chat', box.checked ? '1' : '0'); } catch (e) {} });
    render();
    lastKey = route().page + (route().a || '');
    window.addEventListener('hashchange', function () {
      $$('.vg-pop').forEach(function (p) { p.remove(); });
      var c = $('.canvaspane'); if (c) c.scrollTop = 0;
      if (route().page !== 'new' && building && !building.done) building = null;
      render();
      var key = route().page + (route().a || '');
      if (chatReady && key !== lastKey) syncChat();
      lastKey = key;
    });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-v-askchat]'); if (a) { e.stopPropagation(); openChat(a.getAttribute('data-v-askchat'), true); }
      var panel = $('.v-me-panel'); if (panel && !panel.hidden && !e.target.closest('.v-me-wrap')) panel.hidden = true;
    });
    var ready = function () { wireChat(); chatReady = true; syncChat(); };
    if (document.readyState === 'complete') setTimeout(ready, 80); else window.addEventListener('load', function () { setTimeout(ready, 80); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
