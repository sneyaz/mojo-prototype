/* Mojo Vision. Renders Home (team feed + Blueprint) and initiative workspaces
   into the v2 shell, using v2's own feed cards, chat pane and confirmations. */
(function () {
  'use strict';
  var D = window.MojoVisionData;
  var KEY = 'mojo-vision-v2';
  var HOME = '../vision/index.html';

  /* ---------- State ---------- */
  var S = { org: 'team', person: 'jordan', resolved: {}, picks: {}, custom: [], view: 'initiative', mine: false, collapsed: {} };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) S = Object.assign(S, saved); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  try { if (!localStorage.getItem('mojo-board-app-seen-v1')) localStorage.setItem('mojo-board-app-seen-v1', '["campaigns","aeo","audience-builder"]'); } catch (e) {}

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
  /* A bar's live status: decisions flip it once resolved. */
  function barStatus(b) {
    if (b[6]) {
      var d = decision(b[6]);
      if (!S.resolved[b[6]]) return 'decision';
      if (childOpen(b[6])) return 'decision';
      return (d && d.bar) || 'active';
    }
    return b[4];
  }
  function barDecision(b) {
    if (!b[6]) return null;
    if (!S.resolved[b[6]]) return decision(b[6]);
    return childOpen(b[6]);
  }
  function metricText(m) {
    var f = function (v) { return m.unit === '$M' ? '$' + v + 'M' : m.unit === '%' ? v + '%' : v + ' ' + m.unit; };
    return f(m.now) + ' of ' + f(m.target);
  }
  function pct(m) { return m.target ? Math.min(100, Math.round(m.now / m.target * 100)) : 0; }
  function paceCls(p) { return p == null ? '' : p >= 100 ? 'ahead' : p < 90 ? 'behind' : 'even'; }
  var HUE = { healthcare: '#6147ad', winback: '#0f766e', answers: '#9d174d', launch: '#0369a1' };
  function hue(id) { return HUE[id] || '#9b6bd6'; }

  var PERSON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.3-3.5 2.7-5.5 6.5-5.5s6.2 2 6.5 5.5"/></svg>';
  var CHEV = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 4.5 3.5 3 3.5-3"/></svg>';
  var PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  function av(p, cls) {
    if (!p) return '<span class="vg-av mojo ' + (cls || '') + '" title="Mojo">M</span>';
    return '<span class="vg-av ' + (cls || '') + '" title="' + esc(p.name + ' · ' + p.title) + '">' + esc(initials(p.name)) + '</span>';
  }
  function ownerChip(p) { return '<span class="mojo-card-owner" aria-label="Owner: ' + esc(p.name) + '" title="Owner: ' + esc(p.name) + '">' + PERSON + '<span>' + esc(p.name) + '</span></span>'; }

  /* ---------- Feed cards (v2 markup) ---------- */
  function viz(v) {
    if (!v) return '';
    return '<div class="aud-feed-visual aud-viz" role="img" aria-label="' + esc(v.title) + '"><div class="aud-viz-title">' + esc(v.title) + '</div><div class="aud-viz-bars">' +
      v.rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><progress max="' + v.max + '" value="' + r[1] + '" class="' + (r[3] || '') + '">' + esc(r[2]) + '</progress><b>' + esc(r[2]) + '</b></div>'; }).join('') + '</div></div>';
  }
  function decisionCard(d, o) {
    o = o || {};
    var owner = routeTo(d.seat, d.initiative), i = initiative(d.initiative), w = ws(d.ws);
    var forMe = owner.id === me().id;
    var pick = S.picks[d.id] || 0;
    var h = '<article class="aud-feed-item aud-decision-row" data-v-decision="' + d.id + '" data-mojo-owner="' + esc(owner.name) + '"><div class="aud-feed-main"><div class="aud-feed-meta"><span class="aud-decision-tag">Decision</span><span class="aud-feed-type">' + esc(d.type) + '</span>' + (o.hideInitiative ? '' : '<a class="aud-feed-byline v-byline" href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a>') + ownerChip(owner) + '</div>';
    h += '<h3><a class="aud-feed-title" href="' + HOME + '#i/' + i.id + '/' + d.ws + '">' + esc(d.title) + '</a></h3><p>' + esc(d.body) + '</p>';
    if (forMe && d.options) {
      h += '<fieldset class="aud-feed-choices"><legend>What should happen next?</legend>' + d.options.map(function (c, n) {
        return '<label><input type="radio" name="v-' + d.id + '" value="' + n + '"' + (n === pick ? ' checked' : '') + '><span>' + esc(c) + '</span>' + (n === 0 ? '<em>Mojo recommends</em>' : '') + '</label>';
      }).join('') + '</fieldset>';
    }
    h += '<div class="aud-feed-actions">';
    h += forMe ? '<button type="button" class="aud-feed-primary" data-v-do="' + d.id + '">' + esc(d.cta) + '</button>' : '<button type="button" class="aud-feed-primary v-nudge" data-v-nudge="' + d.id + '">Nudge ' + esc(first(owner.name)) + '</button>';
    h += '<a href="' + (d.linkHref ? HOME + d.linkHref : w.href) + '">' + esc(d.link) + ' →</a></div>';
    h += '<details><summary><span>Details</span>' + CHEV + '</summary><div class="aud-feed-detail"><strong>Why this is here</strong>' + esc(d.why) + '<span class="aud-feed-quiet">Source: ' + esc(d.source) + '</span></div></details>';
    h += '</div>' + viz(d.viz) + '</article>';
    return h;
  }
  function confirmHtml(title, detail, meta, id) {
    var actions = [{ label: 'Open Blueprint', href: HOME + '#blueprint' }, { label: 'Undo', kind: 'undo', attrs: 'data-v-undo="' + id + '"' }];
    if (window.MojoConfirm) return window.MojoConfirm.html({ title: title, detail: detail, meta: meta, actions: actions });
    return '<div class="mcf" role="status"><div class="mcf-body"><strong class="mcf-title">' + esc(title) + '</strong><p class="mcf-detail">' + esc(detail) + '</p></div></div>';
  }
  function resolve(d, card) {
    var choice = d.options ? d.options[S.picks[d.id] || 0] : d.cta;
    S.resolved[d.id] = Date.now(); save();
    var to = d.handoff ? holderFor(d.handoff.seat, d.initiative) : null;
    var title = d.handoff ? (to && to.id === me().id ? 'Next one is yours' : 'Handed to ' + (to ? to.name : 'Mojo')) : 'Done. Mojo is on it';
    var detail = d.handoff ? d.handoff.text + '.' : 'You chose: ' + choice + '.';
    var meta = initiative(d.initiative).name + ' · ' + ws(d.ws).label;
    if (card) {
      var main = $('.aud-feed-main', card);
      $$('.aud-feed-choices, .aud-feed-actions, details, .mojo-see-why-panel, .mfa-why', main).forEach(function (n) { n.remove(); });
      main.insertAdjacentHTML('beforeend', confirmHtml(title, detail, meta, d.id));
      card.classList.add('v-resolved');
      var u = $('[data-v-undo]', card);
      if (u) u.addEventListener('click', function () { delete S.resolved[d.id]; save(); closePop(); render(); });
    }
    navCount();
    dirty = true;
    if (to && to.id === me().id) setTimeout(function () { closePop(); render(); }, 1600);
  }
  function wireCards(root) {
    $$('[data-v-decision]', root).forEach(function (card) {
      var d = decision(card.getAttribute('data-v-decision'));
      $$('input[type=radio]', card).forEach(function (r) { r.addEventListener('change', function () { S.picks[d.id] = +r.value; save(); }); });
      var go = $('[data-v-do]', card); if (go) go.addEventListener('click', function () { resolve(d, card); });
      var nudge = $('[data-v-nudge]', card);
      if (nudge) nudge.addEventListener('click', function () {
        var p = routeTo(d.seat, d.initiative);
        nudge.outerHTML = '<span class="v-nudged">✓ Nudged ' + esc(first(p.name)) + ' in Slack</span>';
      });
    });
  }

  /* ---------- Routing ---------- */
  var dirty = false;
  function route() {
    var h = (location.hash || '#feed').slice(1).split('/');
    return { page: h[0] || 'feed', a: h[1], b: h[2] };
  }
  function setTabs(items, active, right) {
    var nav = $('#v-tabs');
    nav.innerHTML = items.map(function (t) { return '<a href="' + t[0] + '"' + (t[1] === active ? ' class="on" aria-current="page"' : '') + '>' + esc(t[2]) + '</a>'; }).join('') + (right || '');
  }
  function setTitle(html) { $('.wtitle').innerHTML = html; }

  function render() {
    dirty = false;
    var r = route(), root = $('#v-root');
    document.body.classList.toggle('v-wide', r.page === 'blueprint' || r.page === 'i');
    if (r.page === 'i' && initiative(r.a)) return renderInitiative(r.a, r.b || 'overview');
    setTitle('Home');
    document.title = 'Home · Mojo';
    var right = '<a href="BestPractices.html" class="aud-practices-link">Best Practices</a><button type="button" class="mojo-create-cta aud-create-cta" data-v-new>' + PLUS + 'New initiative</button>';
    setTabs([[HOME + '#feed', 'feed', 'Feed'], [HOME + '#blueprint', 'blueprint', 'Blueprint']], r.page === 'blueprint' ? 'blueprint' : 'feed', right);
    if (r.page === 'blueprint') root.innerHTML = blueprint(null);
    else root.innerHTML = feed(r.page === 'feed' ? (r.a || 'you') : 'you');
    after(root);
  }
  function after(root) {
    $$('[data-v-decrow]', root).forEach(function (row) { var btn = $('.v-dec-btn', row), card = $('.v-dec-card', row); btn.addEventListener('click', function () { card.hidden = !card.hidden; btn.setAttribute('aria-expanded', !card.hidden); row.classList.toggle('open', !card.hidden); }); });
    wireCards(root); wireOwner(root); wireBlueprint(root);
    $$('[data-v-new]').forEach(function (b) { b.onclick = newInitiative; });
    navCount(); syncNav();
  }

  /* ---------- Home feed ---------- */
  function greeting() { var h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }
  function ownerControl() {
    var p = me(), o = org();
    var h = '<div class="mojo-owner-control v-owner"><span class="mojo-owner-label">Viewing as</span><div class="mojo-owner-select-wrap"><button class="mojo-owner-trigger" type="button" aria-expanded="false" data-v-owner><span class="mojo-owner-trigger-value"><svg class="mojo-owner-person" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.3-3.5 2.7-5.5 6.5-5.5s6.2 2 6.5 5.5"/></svg><span>' + esc(p.name) + '</span></span>' + CHEV + '</button>';
    h += '<div class="mojo-owner-options v-owner-panel" hidden><div class="v-owner-size"><span>Team size</span><div class="aud-pill-group" role="group" aria-label="Team size">' + ['small', 'team', 'large'].map(function (k) { return '<label class="' + (S.org === k ? 'is-on' : '') + '" data-v-org="' + k + '">' + esc(D.orgs[k].label) + '</label>'; }).join('') + '</div></div>';
    h += o.people.map(function (x) { return '<button type="button" class="v-owner-row' + (x.id === p.id ? ' on' : '') + '" data-v-as="' + x.id + '">' + av(x) + '<span><b>' + esc(x.name) + '</b><small>' + esc(x.seats.map(function (s) { return D.seats[s].name; }).join(' · ')) + '</small></span></button>'; }).join('');
    if (o.size > o.people.length) h += '<p class="v-owner-more">+ ' + (o.size - o.people.length) + ' more teammates</p>';
    h += '<button type="button" class="v-owner-reset" data-v-reset>Reset demo</button></div></div></div>';
    return h;
  }
  function wireOwner(root) {
    var t = $('[data-v-owner]', root); if (!t) return;
    var panel = $('.v-owner-panel', root);
    t.addEventListener('click', function (e) { e.stopPropagation(); panel.hidden = !panel.hidden; t.setAttribute('aria-expanded', !panel.hidden); });
    document.addEventListener('click', function (e) { if (!panel.contains(e.target)) panel.hidden = true; });
    $$('[data-v-org]', panel).forEach(function (b) { b.addEventListener('click', function () { S.org = b.getAttribute('data-v-org'); S.person = D.orgs[S.org].first; save(); render(); }); });
    $$('[data-v-as]', panel).forEach(function (b) { b.addEventListener('click', function () { S.person = b.getAttribute('data-v-as'); save(); render(); }); });
    $('[data-v-reset]', panel).addEventListener('click', function () { S.resolved = {}; S.picks = {}; S.custom = []; save(); render(); });
  }
  function feed(tab) {
    var p = me(), mineList = openDecisions(mine), team = openDecisions(function (d) { return !mine(d); });
    var covered = D.seatOrder.filter(function (s) { return !holderFor(s); });
    var h = '<div class="mojo-feed-rail"><nav class="aud-feed-tabs" aria-label="Feed sections">' +
      [['you', 'For you', mineList.length], ['team', 'Team', team.length], ['done', 'Recently Completed', 0]].map(function (t) { return '<a href="' + HOME + '#feed/' + t[0] + '"' + (tab === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + (t[2] ? ' <span class="v-count">' + t[2] + '</span>' : '') + '</a>'; }).join('') + '</nav></div>';
    var head = tab === 'team' ? ['What the team is deciding', team.length + ' decisions are with teammates.']
      : tab === 'done' ? ['Recently completed', 'What Mojo did on its own, and what was approved.']
      : [greeting() + ', ' + first(p.name) + '!', (mineList.length ? mineList.length + (mineList.length === 1 ? ' decision needs' : ' decisions need') + ' you. ' : 'Nothing needs you. ') + 'Mojo handled ' + receiptsFor(p).length + ' things since yesterday.'];
    h += '<div class="aud-section-head aud-feed-head"><div><h2>' + esc(head[0]) + '</h2><p>' + esc(head[1]) + '</p></div>' + ownerControl() + '</div>';
    h += '<div class="aud-feed">';
    if (tab === 'you') {
      if (covered.length && p.id === org().lead) h += '<div class="v-covered">' + av(null) + '<span>No one holds <b>' + covered.map(function (s) { return D.seats[s].name; }).join(', ') + '</b>. Mojo covers it inside your rules and sends you anything outside them.</span></div>';
      h += pulseCard(p);
      h += mineList.map(function (d) { return decisionCard(d); }).join('');
      if (!mineList.length) h += '<div class="aud-feed-empty"><strong>Nothing needs you right now.</strong><p>Mojo is running everything else inside your rules.</p><a href="' + HOME + '#blueprint">Open the Blueprint →</a></div>';
    } else if (tab === 'team') {
      h += team.map(function (d) { return decisionCard(d); }).join('') || '<div class="aud-feed-empty"><strong>No one is waiting on a decision.</strong></div>';
    } else {
      var done = Object.keys(S.resolved).map(decision).filter(Boolean);
      h += done.map(function (d) { return receiptCard(d.type, 'Approved', d.title, initiative(d.initiative), d.ws); }).join('');
      h += receiptsFor(p).map(function (r) { return receiptCard(r.type, 'Done by Mojo', r.title, initiative(r.initiative), r.ws); }).join('');
    }
    return h + '</div>';
  }
  function receiptsFor(p) { return D.receipts.filter(function (r) { return routeTo(r.seat, r.initiative).id === p.id; }); }
  function receiptCard(type, by, title, i, w) {
    return '<article class="aud-feed-item aud-receipt-row"><div class="aud-feed-main"><div class="aud-feed-meta"><span class="aud-feed-type">' + esc(type) + '</span><span class="aud-feed-byline">' + esc(by) + ' · ' + esc(i.name) + '</span></div><h3><a class="aud-feed-title" href="' + HOME + '#i/' + i.id + '/' + w + '">' + esc(title) + '</a></h3><div class="aud-feed-actions"><a href="' + ws(w).href + '">Open in ' + esc(ws(w).label) + ' →</a></div></div></article>';
  }
  function pulseCard(p) {
    var list = initiatives().filter(function (i) { return onInitiative(i, p); });
    if (!list.length) return '';
    var behind = list.filter(function (i) { return i.metric.pace != null && i.metric.pace < 90; });
    var ahead = list.filter(function (i) { return i.metric.pace >= 100; });
    var title = (ahead.length ? ahead[0].name + ' is ahead.' : 'Your initiatives are on pace.') + (behind.length ? ' ' + behind[0].name + ' is behind.' : '');
    var rows = list.map(function (i) { return '<div><span>' + esc(i.name) + '</span><progress max="100" value="' + pct(i.metric) + '" class="' + (i.metric.pace != null && i.metric.pace < 90 ? 'warn' : 'base') + '">' + pct(i.metric) + '%</progress><b>' + pct(i.metric) + '%</b></div>'; }).join('');
    return '<article class="aud-feed-item v-pulse"><div class="aud-feed-main"><div class="aud-feed-meta"><span class="aud-feed-type">Initiatives</span><span class="aud-feed-byline">Your ' + list.length + ' initiatives</span></div><h3><a class="aud-feed-title" href="' + HOME + '#blueprint">' + esc(title) + '</a></h3><p>Progress to each target.</p><div class="aud-feed-actions"><a href="' + HOME + '#blueprint">Open Blueprint →</a></div></div><div class="aud-feed-visual aud-viz" role="img" aria-label="Progress to target"><div class="aud-viz-title">Progress to target</div><div class="aud-viz-bars">' + rows + '</div></div></article>';
  }

  /* ---------- Blueprint (Gantt) ---------- */
  var T0 = Date.parse(D.timeline.start), T1 = Date.parse(D.timeline.end), TODAY = Date.parse(D.timeline.today);
  function x(d) { return Math.max(0, Math.min(100, (Date.parse(d) - T0) / (T1 - T0) * 100)); }
  function monthsHead() {
    var m = [['Nov', '2026-11-01'], ['Dec', '2026-12-01'], ['Jan', '2027-01-01'], ['Feb', '2027-02-01'], ['Mar', '2027-03-01']];
    return '<div class="vg-months">' + m.map(function (k) { return '<span style="left:' + x(k[1]) + '%">' + k[0] + '</span>'; }).join('') + '<span class="vg-today-l" style="left:' + x(D.timeline.today) + '%">Today</span></div>';
  }
  function barHtml(i, b, n, top) {
    var st = barStatus(b), who = holderFor(b[5], i.id);
    var left = x(b[2]), w = Math.max(1.4, x(b[3]) - left);
    var d = barDecision(b);
    var label = b[1], short = w < 20;
    return '<button type="button" class="vg-bar s-' + st + (short ? ' short' : '') + '" style="left:' + left + '%;width:' + w + '%;--h:' + hue(i.id) + (top != null ? ';top:' + top + 'px' : '') + '" data-v-bar="' + i.id + ':' + n + '" title="' + esc(ws(b[0]).label + ' · ' + b[1] + ' · ' + (who ? who.name : 'Mojo') + (st === 'decision' && d ? ' · waiting on ' + routeTo(d.seat, d.initiative).name : '')) + '">' + av(who, 'xs') + '<span class="lbl">' + esc(label) + '</span></button>';
  }
  function blueprint(only) {
    var g = D.goal, list = only ? [initiative(only)] : initiatives();
    if (S.mine && !only) list = list.filter(function (i) { return onInitiative(i); });
    var h = '';
    if (!only) {
      h += '<div class="aud-section-head aud-feed-head v-bp-head"><div><h2>Q1 Blueprint</h2><p>$' + g.now + 'M of $' + g.target + 'M pipeline · ' + g.pace + '% of pace · ' + openDecisions().length + ' decisions open</p></div>' +
        '<div class="v-bp-controls"><div class="aud-pill-group" role="group" aria-label="Group by">' + [['initiative', 'By initiative'], ['person', 'By person']].map(function (k) { return '<label class="' + (S.view === k[0] ? 'is-on' : '') + '" data-v-view="' + k[0] + '">' + k[1] + '</label>'; }).join('') + '</div>' +
        '<div class="aud-pill-group" role="group" aria-label="Filter"><label class="' + (S.mine ? '' : 'is-on') + '" data-v-mine="0">Everyone</label><label class="' + (S.mine ? 'is-on' : '') + '" data-v-mine="1">Mine</label></div>' + ownerControl() + '</div></div>';
      h += '<div class="vg-rollup" role="img" aria-label="Pipeline roll-up">' + D.initiatives.map(function (i) { return '<span style="width:' + (i.share / g.target * 100) + '%;background:' + hue(i.id) + '" title="' + esc(i.name + ': $' + i.share + 'M') + '"></span>'; }).join('') + '<span style="width:' + (g.other / g.target * 100) + '%;background:#d8d2de" title="Always-on: $' + g.other + 'M"></span><i style="left:' + (g.now / (g.pace / 100) / g.target * 100) + '%" title="Where pace says we should be today"></i></div>';
      h += '<div class="vg-rollup-legend">' + D.initiatives.map(function (i) { return '<a href="' + HOME + '#i/' + i.id + '"><i style="background:' + hue(i.id) + '"></i>' + esc(i.name) + ' <b>$' + i.share + 'M</b></a>'; }).join('') + '<span><i style="background:#d8d2de"></i>Always-on <b>$' + g.other + 'M</b></span><span class="vg-target"><i></i>Pace today</span></div>';
    }
    h += '<div class="vg"><div class="vg-row vg-head"><div class="vg-label"></div><div class="vg-track">' + monthsHead() + '</div></div><div class="vg-body"><span class="vg-today" style="--t:' + (x(D.timeline.today) / 100) + '"></span>';
    if (S.view === 'person' && !only) h += personRows();
    else list.forEach(function (i) { h += initiativeRows(i, !!only); });
    h += '</div></div><div class="vg-legend"><span><i class="s-active"></i>Mojo is running it</span><span><i class="s-decision"></i>Waiting on a decision</span><span><i class="s-done"></i>Done</span><span><i class="s-planned"></i>Planned</span><span><b class="vg-ms-key"></b>Milestone</span></div>';
    return h;
  }
  function initiativeRows(i, expanded) {
    var open = expanded || !S.collapsed[i.id];
    var owner = routeTo(i.owner, i.id), m = i.metric;
    var dec = i.bars.filter(function (b) { return barStatus(b) === 'decision'; }).length;
    var h = '<div class="vg-row vg-group' + (open ? ' open' : '') + '" data-v-group="' + i.id + '"><div class="vg-label">' + (expanded ? '' : '<button type="button" class="vg-toggle" data-v-collapse="' + i.id + '" aria-expanded="' + open + '" aria-label="Show workstreams">' + CHEV + '</button>') + '<a href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a>' + av(owner, 'xs') + (dec ? '<span class="vg-dec" title="' + dec + ' waiting on a decision">' + dec + '</span>' : '') + '</div>';
    h += '<div class="vg-track"><span class="vg-span" style="left:' + x(i.from) + '%;width:' + (x(i.to) - x(i.from)) + '%;--h:' + hue(i.id) + '"><i style="width:' + pct(m) + '%"></i></span><span class="vg-pace ' + paceCls(m.pace) + '" style="left:min(calc(' + x(i.to) + '% + 6px), calc(100% - 40px))">' + (m.pace == null ? 'New' : m.pace + '%') + '</span>';
    (i.milestones || []).forEach(function (ms) { h += '<span class="vg-ms' + (Date.parse(ms[0]) < TODAY ? ' past' : '') + '" style="left:' + x(ms[0]) + '%" title="' + esc(ms[1]) + '"><b></b><em>' + esc(ms[1]) + '</em></span>'; });
    h += '</div></div>';
    if (open) {
      D.workstreams.forEach(function (w) {
        var bars = i.bars.map(function (b, n) { return [b, n]; }).filter(function (bn) { return bn[0][0] === w.id; });
        if (!bars.length) return;
        bars.forEach(function (bn, k) { h += '<div class="vg-row vg-ws' + (k ? ' cont' : '') + '"><div class="vg-label">' + (k ? '' : '<a href="' + HOME + '#i/' + i.id + '/' + w.id + '">' + esc(w.label) + '</a>') + '</div><div class="vg-track">' + barHtml(i, bn[0], bn[1]) + '</div></div>'; });
      });
    }
    return h;
  }
  function personRows() {
    var h = '', o = org();
    var groups = o.pods ? o.pods.map(function (p) { return [p.name, people().filter(function (x) { return x.pod === p.name; })]; }).concat([['Leadership', people().filter(function (x) { return !x.pod; })]]) : [[null, people()]];
    groups.forEach(function (g) {
      if (!g[1].length) return;
      if (g[0]) h += '<div class="vg-row vg-pod"><div class="vg-label">' + esc(g[0]) + ' pod</div><div class="vg-track"></div></div>';
      g[1].forEach(function (p) {
        var bars = [];
        initiatives().forEach(function (i) { i.bars.forEach(function (b, n) { if (routeTo(b[5], i.id).id === p.id && barStatus(b) !== 'done') bars.push([i, b, n]); }); });
        var dec = openDecisions(function (d) { return routeTo(d.seat, d.initiative).id === p.id; }).length;
        var lanes = [];
        bars.sort(function (a, b) { return Date.parse(a[1][2]) - Date.parse(b[1][2]); }).forEach(function (t) {
          var s = Date.parse(t[1][2]), e = Math.max(Date.parse(t[1][3]), s + 32 * 864e5), placed = false;
          for (var k = 0; k < lanes.length; k++) { if (lanes[k].end < s) { lanes[k].items.push(t); lanes[k].end = e; placed = true; break; } }
          if (!placed) lanes.push({ end: e, items: [t] });
        });
        h += '<div class="vg-row vg-person' + (p.id === me().id ? ' me' : '') + '"><div class="vg-label">' + av(p, 'xs') + '<span><b>' + esc(p.name) + '</b><small>' + esc(p.seats.map(function (s) { return D.seats[s].name; }).join(' · ')) + '</small></span>' + (dec ? '<span class="vg-dec">' + dec + '</span>' : '') + '</div><div class="vg-track" style="height:' + (Math.max(1, lanes.length) * 32 + 12) + 'px">';
        lanes.forEach(function (l, k) { l.items.forEach(function (t) { h += barHtml(t[0], t[1], t[2], 8 + k * 32); }); });
        h += '</div></div>';
      });
    });
    var cov = D.seatOrder.filter(function (s) { return !holderFor(s); });
    if (cov.length) h += '<div class="vg-row vg-person"><div class="vg-label">' + av(null, 'xs') + '<span><b>Mojo</b><small>Covering ' + esc(cov.map(function (s) { return D.seats[s].name; }).join(', ')) + '</small></span></div><div class="vg-track"></div></div>';
    return h;
  }
  function wireBlueprint(root) {
    $$('[data-v-view]', root).forEach(function (b) { b.addEventListener('click', function () { S.view = b.getAttribute('data-v-view'); save(); render(); }); });
    $$('[data-v-mine]', root).forEach(function (m) { m.addEventListener('click', function () { S.mine = m.getAttribute('data-v-mine') === '1'; save(); render(); }); });
    $$('[data-v-collapse]', root).forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-v-collapse'); S.collapsed[id] = !S.collapsed[id]; save(); render(); }); });
    $$('[data-v-bar]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); openBar(b); }); });
  }
  function fmtDate(s) { return new Date(Date.parse(s) + 12 * 36e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function openBar(btn) {
    closePop();
    var k = btn.getAttribute('data-v-bar').split(':'), i = initiative(k[0]), b = i.bars[+k[1]], w = ws(b[0]);
    var d = barDecision(b), who = holderFor(b[5], i.id), st = barStatus(b);
    var pop = document.createElement('div');
    pop.className = 'vg-pop';
    pop.innerHTML = '<div class="vg-pop-head"><span class="aud-feed-type">' + esc(w.label) + '</span><a href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a><button type="button" aria-label="Close" data-v-close>×</button></div>' +
      (d ? '<div class="aud-feed">' + decisionCard(d, { hideInitiative: true }) + '</div>' :
        '<h4>' + esc(b[1]) + '</h4><p class="vg-pop-meta">' + av(who, 'xs') + ' ' + esc(who ? who.name : 'Mojo, covering') + ' · ' + fmtDate(b[2]) + ' – ' + fmtDate(b[3]) + '</p><p class="vg-pop-run">' + (st === 'done' ? 'Done.' : st === 'planned' ? 'Planned. Mojo drafts it when it starts.' : 'Mojo is running this inside your rules.') + '</p><div class="vg-pop-links"><a href="' + HOME + '#i/' + i.id + '/' + w.id + '">See the work →</a><a href="' + w.href + '">Open in ' + esc(w.label) + ' →</a></div>');
    document.body.appendChild(pop);
    var r = btn.getBoundingClientRect(), pw = Math.min(d ? 640 : 380, window.innerWidth - 40);
    pop.style.width = pw + 'px';
    pop.style.left = Math.max(20, Math.min(window.innerWidth - pw - 20, r.left)) + 'px';
    var top = r.bottom + 8; pop.style.top = top + 'px';
    requestAnimationFrame(function () { var ph = pop.offsetHeight; if (top + ph > window.innerHeight - 12) pop.style.top = Math.max(12, Math.min(r.top - ph - 8, window.innerHeight - ph - 12)) + 'px'; });
    wireCards(pop);
    $('[data-v-close]', pop).addEventListener('click', closePop);
    setTimeout(function () { document.addEventListener('mousedown', outside); }, 0);
    function outside(e) { if (!pop.contains(e.target)) { document.removeEventListener('mousedown', outside); closePop(); } }
  }
  function closePop() {
    var had = $$('.vg-pop').length;
    $$('.vg-pop').forEach(function (p) { p.remove(); });
    if (had && dirty) { var c = $('.canvaspane'), sc = c.scrollTop; render(); c.scrollTop = sc; }
  }

  /* ---------- Initiative workspace ---------- */
  var AREAS = [
    ['audiences', 'Audiences', 'Accounts, buying groups and intent'],
    ['content', 'Content & creative', 'Message, ads, emails, pages, events, sales assets'],
    ['campaigns', 'Programs & journeys', 'Nurture, events, sales plays, the lifecycle and every handoff'],
    ['paid', 'Media', 'Channels, budget and cost per opportunity'],
    ['aeo', 'Search & AI answers', 'How buyers find and compare you'],
    ['pipeline', 'Pipeline & results', 'Engagement to revenue, and what Mojo learned']
  ];
  function renderInitiative(id, sub) {
    var i = initiative(id), root = $('#v-root');
    document.title = i.name + ' · Mojo';
    setTitle('<a href="' + HOME + '#blueprint" class="v-crumb">Blueprint</a><span class="v-crumb-sep">/</span>' + esc(i.name));
    var tab = ['feed', 'plan'].indexOf(sub) > -1 ? sub : 'overview';
    var n = openDecisions(function (d) { return d.initiative === id; }).length;
    setTabs([[HOME + '#i/' + id, 'overview', 'Overview'], [HOME + '#i/' + id + '/feed', 'feed', 'Feed' + (n ? ' · ' + n : '')], [HOME + '#i/' + id + '/plan', 'plan', 'Plan']], tab, '<a href="BestPractices.html" class="aud-practices-link">Best Practices</a>');
    var m = i.metric, owner = routeTo(i.owner, id);
    var team = []; i.bars.forEach(function (b) { var p = holderFor(b[5], id); if (p && team.indexOf(p) < 0) team.push(p); });
    var h = '<div class="v-ihead"><div><h2>' + esc(i.goal) + '</h2><p>' + av(owner, 'xs') + ' <span>' + esc(owner.name) + ' owns it</span><span class="v-dotsep">·</span><span class="v-team">' + team.map(function (p) { return av(p, 'xs'); }).join('') + av(null, 'xs') + '</span><span>' + team.length + (team.length === 1 ? ' person' : ' people') + ' + Mojo</span></p></div><div class="v-imetric"><b>' + esc(metricText(m)) + '</b><div class="v-ibar"><i style="width:' + pct(m) + '%;background:' + hue(id) + '"></i></div><span class="vg-pace ' + paceCls(m.pace) + '">' + (m.pace == null ? 'Just started' : m.pace + '% of pace') + '</span></div></div>';
    if (tab === 'feed') {
      var ds = openDecisions(function (d) { return d.initiative === id; });
      h += '<div class="aud-feed v-narrow">' + (ds.map(function (d) { return decisionCard(d, { hideInitiative: true }); }).join('') || '<div class="aud-feed-empty"><strong>No open decisions.</strong><p>Mojo is running everything else.</p></div>') + '</div>';
    } else if (tab === 'plan') {
      h += blueprint(id);
    } else {
      h += '<div class="v-areas"><div class="mojo-feed-rail"><nav class="aud-feed-tabs" aria-label="Areas">' + AREAS.map(function (a) { var dn = openDecisions(function (d) { return d.initiative === id && d.ws === a[0]; }).length; return '<a href="' + HOME + '#i/' + id + '/' + a[0] + '"' + (sub === a[0] ? ' aria-current="page"' : '') + '>' + a[1] + (dn ? ' <span class="v-count">' + dn + '</span>' : '') + '</a>'; }).join('') + '</nav></div><div class="v-area-list">';
      var A = D.assets[id] || {};
      AREAS.forEach(function (a) { h += area(i, a, A); });
      h += '</div></div>';
    }
    root.innerHTML = h;
    after(root);
    var c = $('.canvaspane');
    var target = AREAS.some(function (a) { return a[0] === sub; }) && $('#area-' + sub);
    if (target) setTimeout(function () { target.scrollIntoView({ block: 'start' }); }, 30); else c.scrollTop = 0;
  }
  function statusChip(s) {
    var L = { live: 'Live', draft: 'Draft', decision: 'Needs decision', planned: 'Planned', done: 'Done' };
    return '<span class="v-chip c-' + s + '">' + (L[s] || s) + '</span>';
  }
  function area(i, a, A) {
    var w = ws(a[0]), data = A[{ audiences: 'audiences', content: 'content', campaigns: 'journey', paid: 'media', aeo: 'aeo', pipeline: 'results' }[a[0]]];
    var bars = i.bars.filter(function (b) { return b[0] === a[0]; });
    var who = bars.length ? holderFor(bars[0][5], i.id) : null;
    var h = '<section class="v-area" id="area-' + a[0] + '"><div class="v-area-head"><div><h3>' + esc(a[1]) + '</h3><p>' + esc(a[2]) + '</p></div>' + (bars.length ? '<span class="who">' + av(who, 'xs') + esc(who ? first(who.name) : 'Mojo') + '</span>' : '') + '<a href="' + w.href + '">Open in ' + esc(w.label) + ' →</a></div>';
    var ds = openDecisions(function (d) { return d.initiative === i.id && d.ws === a[0]; });
    if (ds.length) h += '<div class="v-dec-rows">' + ds.map(function (d) { var o = routeTo(d.seat, d.initiative); return '<div class="v-dec-row" data-v-decrow="' + d.id + '"><button type="button" class="v-dec-btn" aria-expanded="false"><span class="aud-decision-tag">Decision</span><b>' + esc(d.title) + '</b><span class="v-dec-who">' + av(o, 'xs') + esc(o.id === me().id ? 'You' : first(o.name)) + '</span><span class="v-dec-open">' + (o.id === me().id ? 'Decide' : 'View') + CHEV + '</span></button><div class="aud-feed v-dec-card" hidden>' + decisionCard(d, { hideInitiative: true }) + '</div></div>'; }).join('') + '</div>';
    if (!data || (Array.isArray(data) && !data.length) || (data.programs && !data.programs.length)) return h + '<p class="v-none">Not part of this initiative yet. <button type="button" class="v-ask" data-v-askchat="Should ' + esc(i.name) + ' use ' + esc(w.label) + '?">Ask Mojo</button></p></section>';
    if (a[0] === 'audiences') h += audienceArea(data);
    if (a[0] === 'content') h += contentArea(data);
    if (a[0] === 'campaigns') h += journeyArea(data);
    if (a[0] === 'paid') h += mediaArea(data);
    if (a[0] === 'aeo') h += aeoArea(data);
    if (a[0] === 'pipeline') h += resultsArea(data, i);
    return h + '</section>';
  }
  function stats(list) { return '<div class="v-stats">' + list.map(function (s) { return '<div><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>'; }).join('') + '</div>'; }
  function audienceArea(d) {
    var h = stats(d.stats) + '<div class="v-grid2">';
    if (d.accounts.length) h += '<div class="v-panel"><h4>Target accounts</h4><div class="v-accts">' + d.accounts.map(function (a) { return '<span class="v-acct">' + (window.MojoAcctLogo ? window.MojoAcctLogo(a[0]) : '') + '<span>' + esc(a[0]) + '</span>' + (a[1] ? '<i class="surge" title="Surging">●</i>' : '') + '</span>'; }).join('') + '</div><small class="v-foot"><i class="surge">●</i> surging this week</small></div>';
    var max = Math.max.apply(null, d.roles.map(function (r) { return r[1]; }));
    h += '<div class="v-panel"><h4>Buying group</h4><div class="v-stages">' + d.roles.map(function (r) { return '<div class="v-stage"><span>' + esc(r[0]) + (r[2] ? '<small>' + esc(r[2]) + '</small>' : '') + '</span><div class="v-sbar"><i style="width:' + (r[1] / max * 100) + '%"></i></div><b>' + r[1].toLocaleString() + '</b></div>'; }).join('') + '</div>';
    h += '<h4 class="v-h4-gap">Intent topics</h4><div class="v-tags">' + d.topics.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div></div>';
    return h + '</div>';
  }
  var KIND = {
    email: '<svg viewBox="0 0 120 80"><rect x="8" y="8" width="104" height="64" rx="6" fill="#fff" stroke="#d9d2e3"/><path d="M8 14l52 32 52-32" fill="none" stroke="#b8a6dc" stroke-width="2"/><rect x="22" y="56" width="40" height="5" rx="2.5" fill="#e7e1ef"/></svg>',
    page: '<svg viewBox="0 0 120 80"><rect x="8" y="6" width="104" height="68" rx="6" fill="#fff" stroke="#d9d2e3"/><rect x="8" y="6" width="104" height="10" rx="5" fill="#efeaf6"/><rect x="18" y="24" width="52" height="7" rx="3" fill="#6147ad"/><rect x="18" y="36" width="70" height="4" rx="2" fill="#e2dcea"/><rect x="18" y="44" width="60" height="4" rx="2" fill="#e2dcea"/><rect x="18" y="56" width="26" height="9" rx="3" fill="#6147ad"/></svg>',
    event: '<svg viewBox="0 0 120 80"><rect x="30" y="8" width="60" height="64" rx="6" fill="#fff" stroke="#d9d2e3"/><rect x="30" y="8" width="60" height="16" rx="6" fill="#6147ad"/><text x="60" y="58" text-anchor="middle" font-family="Georgia" font-size="24" fill="#2f2a38">14</text><text x="60" y="20" text-anchor="middle" font-family="Arial" font-size="8" fill="#fff" font-weight="700">JAN</text></svg>',
    doc: '<svg viewBox="0 0 120 80"><rect x="34" y="4" width="52" height="72" rx="4" fill="#fff" stroke="#d9d2e3"/><rect x="42" y="14" width="30" height="5" rx="2" fill="#6147ad"/><rect x="42" y="26" width="36" height="3" rx="1.5" fill="#e2dcea"/><rect x="42" y="33" width="34" height="3" rx="1.5" fill="#e2dcea"/><rect x="42" y="40" width="36" height="3" rx="1.5" fill="#e2dcea"/><rect x="42" y="52" width="20" height="14" rx="2" fill="#efeaf6"/></svg>',
    video: '<svg viewBox="0 0 120 80"><rect x="8" y="8" width="104" height="64" rx="6" fill="#2f2a38"/><circle cx="60" cy="40" r="14" fill="#fff"/><path d="M56 33l11 7-11 7z" fill="#6147ad"/></svg>'
  };
  var KIND_LABEL = { ad: 'Ad', email: 'Email', page: 'Landing page', event: 'Event', doc: 'Sales asset', video: 'Video' };
  function contentArea(d) {
    var h = '<div class="v-message"><span>Lead message</span><q>' + esc(d.message.angle) + '</q><p>' + esc(d.message.line) + '</p></div>';
    h += '<div class="v-assets">' + d.items.map(function (it) {
      var thumb = it.kind === 'ad' ? '<img src="' + it.img + '" alt="">' : (KIND[it.kind] || KIND.doc);
      return '<figure class="v-asset"><div class="thumb">' + thumb + '</div><figcaption><span class="k">' + esc(KIND_LABEL[it.kind] + (it.channel ? ' · ' + it.channel : '')) + '</span><b>' + esc(it.name) + '</b><span class="row">' + statusChip(it.status) + '<small>' + esc(it.stat) + '</small></span></figcaption></figure>';
    }).join('') + '</div>';
    return h;
  }
  function logo(f) { return f ? '<img src="assets/' + f + '" alt="">' : '<span class="v-logo-blank"></span>'; }
  var PROG_ICON = { 'Sales play': '◎', 'Email nurture': '✉', 'Email': '✉', 'Event': '◷', 'Website': '▭', 'Direct mail': '▣', 'Paid': '◆', 'Product': '◧', 'CS play': '◎' };
  function journeyArea(j) {
    var h = '<h4 class="v-sub-h">Programs</h4><div class="v-programs">' + j.programs.map(function (p) {
      return '<div class="v-prog"><div class="v-prog-top"><span class="v-prog-ic" aria-hidden="true">' + (PROG_ICON[p.type] || '◆') + '</span><span class="k">' + esc(p.type) + '</span>' + statusChip(p.status) + '</div><b>' + esc(p.name) + '</b><div class="v-prog-ch">' + p.ch.map(function (c) { return '<img src="assets/' + c + '" alt="">'; }).join('') + '<span>' + esc(p.size) + '</span></div><small>' + esc(p.metric) + '</small></div>';
    }).join('') + '<button type="button" class="v-prog add" data-v-askchat="Draft a new program for this initiative">' + PLUS + '<span>New program</span></button></div>';
    var max = j.stages[0][1];
    h += '<div class="v-grid2 v-jgrid"><div class="v-panel"><h4>Lifecycle</h4><div class="v-stages">' + j.stages.map(function (st, n) {
      return '<div class="v-stage' + (/sales-ready/i.test(st[0]) ? ' hot' : '') + '"><span>' + esc(st[0]) + '</span><div class="v-sbar"><i style="width:' + Math.max(3, st[1] / max * 100) + '%"></i></div><b>' + st[1].toLocaleString() + '</b></div>';
    }).join('') + '</div></div>';
    h += '<div class="v-panel"><h4>Handoffs</h4><div class="v-handoffs">' + j.handoffs.map(function (x) {
      return '<div class="v-hand' + (x.warn ? ' warn' : '') + '"><div class="v-hand-path"><span>' + esc(x.from) + '</span><i aria-hidden="true">→</i><span>' + esc(x.to) + '</span><em>SLA ' + esc(x.sla) + '</em></div><b>' + esc(x.what) + '</b><div class="v-hand-met"><div class="v-sbar"><i style="width:' + x.met + '%"></i></div><span>' + x.met + '% on time · ' + esc(x.note) + '</span></div></div>';
    }).join('') + '</div><h4 class="v-h4-gap">Rules Mojo follows</h4><div class="v-tags">' + j.rules.map(function (r) { return '<a href="BestPractices.html">' + esc(r) + '</a>'; }).join('') + '</div></div></div>';
    return h;
  }
  function mediaArea(m) {
    var max = Math.max.apply(null, m.channels.map(function (c) { return c.spend; })) || 1;
    var h = '<div class="v-budget"><span>Budget spent</span><div class="v-ibar"><i style="width:' + (m.budget.spent / m.budget.total * 100) + '%"></i></div><b>$' + m.budget.spent + 'k of $' + m.budget.total + 'k</b></div>';
    h += '<div class="v-channels"><div class="v-ch v-ch-head"><span></span><span>Channel</span><span>Spend</span><span></span><span>Cost per opp</span></div>' + m.channels.map(function (c) {
      return '<div class="v-ch">' + logo(c.logo) + '<b>' + esc(c.name) + '</b><div class="v-ch-bar"><i style="width:' + (c.spend / max * 100) + '%"></i></div><span class="spend">' + (c.spend ? '$' + c.spend + 'k' : '—') + '</span><span class="cpo t-' + c.trend + '">' + esc(c.cpo) + '</span></div>';
    }).join('') + '</div>';
    return h;
  }
  var ENG = { chatgpt: ['aeo-chatgpt.svg', 'ChatGPT'], perplexity: ['aeo-perplexity.ico', 'Perplexity'], gemini: ['aeo-gemini.png', 'Gemini'] };
  var AEO_L = { cited: 'Cited as source', mentioned: 'Mentioned', competitor: 'Competitor first', missing: 'Not mentioned' };
  function aeoArea(d) {
    var h = '<div class="v-budget"><span>Share of AI answers</span><div class="v-ibar"><i style="width:' + (d.share / d.target * 100) + '%"></i></div><b>' + d.share + '% · target ' + d.target + '%</b></div>';
    h += '<table class="v-aeo"><thead><tr><th>Buyer question</th>' + Object.keys(ENG).map(function (k) { return '<th><img src="assets/' + ENG[k][0] + '" alt=""> ' + ENG[k][1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      d.questions.map(function (q) { return '<tr><td>' + esc(q[0]) + '</td>' + Object.keys(ENG).map(function (k) { var s = q[1][k]; return '<td><span class="v-ans a-' + s + '">' + AEO_L[s] + '</span></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    return h;
  }
  function resultsArea(r, i) {
    var max = r.funnel[0][1];
    var h = '<div class="v-results"><div class="v-funnel">' + r.funnel.map(function (f) { return '<div><span>' + esc(f[0]) + '</span><div class="v-fbar"><i style="width:' + Math.max(3, f[1] / max * 100) + '%;background:' + hue(i.id) + '"></i></div><b>' + f[1].toLocaleString() + '</b></div>'; }).join('') + '</div>';
    h += '<div class="v-kpis"><div><b>' + esc(r.pipeline) + '</b><span>Pipeline</span></div><div><b>' + esc(r.roi) + '</b><span>' + esc(r.roiNote) + '</span></div><div><b>' + esc(r.lift) + '</b><span>' + esc(r.liftNote) + '</span></div></div></div>';
    if (i.learned && i.learned.length) h += '<div class="v-learned"><h4>Fed back into the next campaign</h4>' + i.learned.map(function (l) { return '<div class="v-learn"><span class="v-loop" aria-hidden="true">↺</span>' + esc(l) + '</div>'; }).join('') + '</div>';
    return h;
  }

  /* ---------- Chat (v2 side pane) ---------- */
  function openChat(text, send) {
    var box = $('#chatOn'); if (box && !box.checked) { box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); }
    var f = $('#aud-chat-form textarea'); if (!f) return;
    f.value = text || ''; f.dispatchEvent(new Event('input', { bubbles: true })); f.focus();
    if (send) $('#aud-chat-form').requestSubmit();
  }
  function bubble(html, who) {
    var body = $('.chatbody'); if (!body) return null;
    var el = document.createElement('div');
    el.className = who === 'me' ? 'chat-polish-user' : 'bubble chat-polish-assistant';
    el.innerHTML = '<small>' + (who === 'me' ? 'You' : 'Mojo') + '</small><div class="v-msg">' + html + '</div>';
    body.append(el); body.scrollTop = body.scrollHeight;
    return el;
  }
  var pending = null;
  function reply(q) {
    var t = q.toLowerCase(), r = route();
    if (/^plan a new initiative|^new initiative|^plan /.test(t)) {
      var name = q.replace(/^(plan a new initiative|new initiative|plan)\s*:?\s*/i, '').trim() || 'New initiative';
      pending = name;
      var staff = []; D.seatOrder.forEach(function (s) { var p = holderFor(s); if (p && staff.indexOf(first(p.name)) < 0) staff.push(first(p.name)); });
      return '<b>Plan for "' + esc(name) + '"</b><ul class="v-plan"><li><b>Audiences</b> accounts that fit, surging first</li><li><b>Content</b> 3 angles from won deals, then ads and emails</li><li><b>Journey</b> ad → AE email → event → SDR</li><li><b>Media</b> cheapest cost per opp first</li><li><b>AI answers</b> check how you show up</li><li><b>Pipeline</b> Salesforce, with a holdout</li></ul>Staffed with ' + esc(staff.join(', ')) + ' + Mojo.<div class="v-chat-actions"><button type="button" class="aud-feed-primary" data-v-add>Add to Blueprint</button></div>';
    }
    if (/waiting|blocked|whom|who is doing|status/.test(t)) {
      var o = openDecisions();
      return '<b>' + o.length + ' decisions are open.</b><br>' + o.slice(0, 5).map(function (d) { return '· ' + esc(first(routeTo(d.seat, d.initiative).name)) + ': ' + esc(d.title); }).join('<br>') + (o.length > 5 ? '<br>· and ' + (o.length - 5) + ' more' : '') + '<br><a href="' + HOME + '#blueprint/person">See it by person</a>';
    }
    if (/track|quarter|pace|pipeline|goal|q1/.test(t)) return '<b>$' + D.goal.now + 'M of $' + D.goal.target + 'M</b>, ' + D.goal.pace + '% of pace. Healthcare is ahead (106%). Win-back is behind (82%); the Dec 16 executive dinners should help.';
    if (/budget|spend|linkedin|google|media/.test(t)) return 'For surging healthcare accounts LinkedIn costs <b>$2,950</b> per opportunity and Google <b>$7,100</b>. I\'d move $18k.';
    if (/\bads?\b|creative|message|angle|content/.test(t)) return 'Three healthcare ads are fatigued (frequency 7.2). "The cost of denials" came up in 9 of 14 won deals, so it\'s my pick to lead.';
    if (/\bai\b|chatgpt|answer|aeo|search/.test(t)) return 'Acme shows up in <b>22%</b> of 60 tracked healthcare questions. ChatGPT names a competitor first because it cites the old pricing page. Fixes are drafted.';
    if (r.page === 'i') { var i = initiative(r.a); return '<b>' + esc(i.name) + ':</b> ' + esc(metricText(i.metric)) + '. ' + openDecisions(function (d) { return d.initiative === i.id; }).length + ' decisions open.'; }
    return 'Ask about any initiative or teammate. Try "who is waiting on whom?" or "plan a new initiative: …"';
  }
  function wireChat() {
    var form = $('#aud-chat-form'); if (!form || form.dataset.vision) return;
    form.dataset.vision = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = $('textarea', form), q = f.value.trim(); if (!q) return;
      bubble(esc(q), 'me'); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true }));
      setTimeout(function () {
        var el = bubble(reply(q));
        var add = el && $('[data-v-add]', el);
        if (add) add.addEventListener('click', function () { addInitiative(pending); add.outerHTML = '<span class="v-nudged">✓ Added to the Blueprint</span>'; });
      }, 450);
    });
    var first = $('.chatbody .chat-polish-assistant');
    if (window.MojoAddChatSuggestions && first) window.MojoAddChatSuggestions(first, ['Who is waiting on whom?', 'Are we on track for Q1?', 'Plan a new initiative: fill 300 seats for our CFO roundtables']);
  }
  function newInitiative() { openChat('Plan a new initiative: '); }
  function addInitiative(name) {
    var id = 'n' + Date.now().toString(36), lane = function (w, label, from, to, st, seat) { return [w, label, from, to, st, seat]; };
    var STOP = /^(for|our|the|a|an|in|of|to|by|with|and|from)$/i;
    var forPart = name.match(/\bfor (?:our |the )?(.+?)(?: (?:in|by|this|next) .*)?$/i);
    var words = (forPart ? forPart[1] : name.replace(/^(fill|add|get|grow|launch|drive|win|cut)\s+/i, '')).split(/\s+/).slice(0, 4);
    while (words.length > 1 && STOP.test(words[words.length - 1])) words.pop();
    var short = words.join(' ');
    S.custom = (S.custom || []).concat([{ id: id, name: short.charAt(0).toUpperCase() + short.slice(1), goal: name.charAt(0).toUpperCase() + name.slice(1), owner: me().seats[0] === 'cmo' ? 'demand' : me().seats[0], from: '2026-12-14', to: '2027-03-31',
      metric: { now: 0, target: 100, unit: '%', pace: null }, share: 0,
      bars: [lane('audiences', 'Find accounts', '2026-12-14', '2026-12-28', 'active', 'demand'), lane('content', 'Draft 3 angles', '2026-12-21', '2027-01-15', 'planned', 'content'), lane('campaigns', 'Journey', '2027-01-15', '2027-03-31', 'planned', 'demand'), lane('paid', 'Launch media', '2027-01-15', '2027-03-31', 'planned', 'paid'), lane('aeo', 'Answer check', '2026-12-14', '2027-01-10', 'active', 'web'), lane('pipeline', 'Track pipeline', '2027-01-15', '2027-03-31', 'planned', 'cmo')],
      milestones: [['2027-01-15', 'Launch']], learned: [] }]);
    save();
    S.view = 'initiative';
    if (location.hash !== '#blueprint') location.hash = '#blueprint'; else render();
    setTimeout(function () { var rows = $$('.vg-group'); var last = rows[rows.length - 1]; if (last) { last.classList.add('v-new'); last.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 80);
  }

  /* ---------- Left nav: Home → Vision, plus Blueprint ---------- */
  function navCount() {
    var n = openDecisions(mine).length;
    $$('.rail a.v-home-link').forEach(function (a) { var c = $('.v-nav-count', a); if (!c) { c = document.createElement('span'); c.className = 'v-nav-count'; a.append(c); } c.textContent = n || ''; c.hidden = !n; });
  }
  function patchNav() {
    var rail = $('.rail'); if (!rail || rail.dataset.vision) return;
    var home = $$('.rail a').filter(function (a) { return /^\s*Home\s*$/.test(($('.mojo-nav-label', a) || {}).textContent || ''); })[0];
    if (!home) return;
    rail.dataset.vision = '1';
    home.href = HOME + '#feed'; home.classList.add('v-home-link');
    var bp = home.cloneNode(true);
    bp.classList.remove('v-home-link');
    bp.href = HOME + '#blueprint';
    $('.mojo-nav-label', bp).textContent = 'Blueprint';
    var svg = $('svg', bp); if (svg) svg.innerHTML = '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h7M10 13h8M6 17h5"/>';
    bp.classList.add('v-bp-link');
    home.after(bp);
    syncNav(); navCount();
  }
  function syncNav() {
    var r = route(), home = $('.rail a.v-home-link'), bp = $('.rail a.v-bp-link');
    if (!home) return;
    $$('.rail a').forEach(function (a) { a.classList.remove('mojo-nav-active'); a.removeAttribute('aria-current'); });
    var on = r.page === 'blueprint' || r.page === 'i' ? bp : home;
    if (on) { on.classList.add('mojo-nav-active'); on.setAttribute('aria-current', 'page'); }
  }

  /* ---------- Boot ---------- */
  function boot() {
    if (location.hash === '#blueprint/person') { S.view = 'person'; save(); history.replaceState(null, '', '#blueprint'); }
    render();
    window.addEventListener('hashchange', function () {
      if (location.hash === '#blueprint/person') { S.view = 'person'; save(); history.replaceState(null, '', '#blueprint'); }
      $$('.vg-pop').forEach(function (p) { p.remove(); }); var c = $('.canvaspane'); if (c) c.scrollTop = 0; render();
    });
    document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-v-askchat]'); if (a) openChat(a.getAttribute('data-v-askchat'), true); });
    var tries = 0; (function wait() { patchNav(); if (!$('.rail').dataset.vision && tries++ < 80) setTimeout(wait, 50); })();
    new MutationObserver(function () { if (!$('.rail').dataset.vision) patchNav(); }).observe($('.rail'), { childList: true });
    var box = $('#chatOn');
    try { var c = localStorage.getItem('mojo-vision-chat'); if (c === null || c === '1') { box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); } } catch (e) {}
    box.addEventListener('change', function () { try { localStorage.setItem('mojo-vision-chat', box.checked ? '1' : '0'); } catch (e) {} });
    if (document.readyState === 'complete') wireChat(); else window.addEventListener('load', function () { setTimeout(wireChat, 50); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
