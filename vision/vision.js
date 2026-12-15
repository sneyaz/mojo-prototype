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
  if (!saved) S.needsSetup = true;
  if (S.lv !== 3) { S.layout = 'timeline'; S.home = {}; S.lv = 3; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- Helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function org() { return D.orgs[S.org] || D.orgs.team; }
  function people() { var inv = (S.invited || {})[S.org || org().id] || []; return inv.length ? org().people.concat(inv) : org().people; }
  function person(id) { return people().filter(function (p) { return p.id === id; })[0]; }
  function me() { var p = person(S.person); if (!p) { p = person(org().first); S.person = p.id; } return p; }
  function lead() { return person(org().lead); }
  function first(n) { return n.split(' ')[0]; }
  function initials(n) { return n.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2); }
  function holderFor(seat, iid) {
    var ov = iid && S.assign && S.assign[iid] && S.assign[iid][seat];
    if (ov) return ov === 'mojo' ? null : (person(ov) || null);
    if (iid) {
      var ci = (S.custom || []).filter(function (x) { return x.id === iid; })[0] || (building && building.i.id === iid ? building.i : null);
      if (ci && ci.assign && ci.assign[seat]) return ci.assign[seat] === 'mojo' ? null : (person(ci.assign[seat]) || null);
    }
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
  function initiatives() { var ed = S.iniEdit || {}; return D.initiatives.filter(function (i) { return !(ed[i.id] && ed[i.id].drop); }).concat(S.custom || []).map(function (i) { var e = ed[i.id]; if (!e) return i; var o = {}; ['name', 'goal', 'to'].forEach(function (k) { if (e[k]) o[k] = e[k]; }); return Object.keys(o).length ? Object.assign({}, i, o) : i; }); }
  function initiative(id) { return initiatives().filter(function (i) { return i.id === id; })[0]; }
  function rawAssetsFor(id) { var i = initiative(id) || (typeof building !== 'undefined' && building && building.i && building.i.id === id ? building.i : null); return (i && i.assets) || D.assets[id] || {}; }
  function assetsFor(id) { return progOverlay(id, rawAssetsFor(id)); }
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
    calendar: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="3.5" width="11" height="10" rx="2"/><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3"/></svg>',
    clock: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/></svg>',
    check: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7"/></svg>',
    brief: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h6l2.5 2.5v8.5H4z"/><path d="M6 7h4.5M6 9.5h4.5"/></svg>',
    system: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="3.5" cy="8" r="1.8"/><circle cx="12.5" cy="4" r="1.8"/><circle cx="12.5" cy="12" r="1.8"/><path d="M5.2 7.2 10.8 4.6M5.2 8.8l5.6 2.6"/></svg>',
    person: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.3-3.5 2.7-5.5 6.5-5.5s6.2 2 6.5 5.5"/></svg>',
    layout: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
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
    chatnav: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5Z"/></svg>',
    reports: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8.5L19 7.5V21H6z"/><path d="M14 3v5h5M9.5 17v-2.5M12.5 17v-6M15.5 17v-4"/></svg>',
    collapse: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>'
  };
  var AV_COL = ['#7c5cc4', '#2f7d6d', '#c2610f', '#3d6fb4', '#a23b6b', '#5d7a2f', '#8a4fb8', '#b2453a'];
  var AV_FIX = { 'Maya Chen': '#c2610f', 'Jordan Reyes': '#7c5cc4', 'Priya Nair': '#2f7d6d', 'Sam Okafor': '#3d6fb4', 'Ava Lindqvist': '#a23b6b', 'Marcus Bell': '#5d7a2f', 'Dana Kim': '#8a4fb8', 'Leo Park': '#0e7490', 'Nina Patel': '#b2453a' };
  function avColor(n) { if (AV_FIX[n]) return AV_FIX[n]; var h = 0; for (var k = 0; k < n.length; k++) h = (h * 31 + n.charCodeAt(k)) >>> 0; return AV_COL[h % AV_COL.length]; }
  function av(p, cls) {
    if (!p) return '<span class="vg-av mojo ' + (cls || '') + '" title="Mojo">M</span>';
    return '<span class="vg-av ' + (cls || '') + '" style="--avc:' + avColor(p.name) + '" title="' + esc(p.name + ' · ' + p.title) + '">' + esc(initials(p.name)) + '</span>';
  }
  function ownerChip(p) { return '<span class="mojo-card-owner" aria-label="Owner: ' + esc(p.name) + '" title="Owner: ' + esc(p.name) + '">' + I.person + '<span>' + esc(p.name) + '</span></span>'; }

  /* ---------- Feed cards (v2 markup) ---------- */
  function vizBox(v, inner, cls) { return '<div class="aud-feed-visual aud-viz vz ' + (cls || '') + '" role="img" aria-label="' + esc(v.title) + '"><div class="aud-viz-title">' + esc(v.title) + '</div>' + inner + '</div>'; }
  function viz(v) {
    if (!v) return '';
    var R = v.rows || [], W = R.filter(function (r) { return r[3] === 'warn'; })[0], B = R.filter(function (r) { return r[3] === 'base'; })[0] || R[0];
    if (v.type === 'drop') { var mx = Math.max.apply(null, v.series), n = v.series.length, X = function (k) { return 4 + k * (292 / (n - 1)); }, Y = function (y) { return 64 - y / mx * 54; }, pts = v.series.map(function (y, k) { return X(k) + ',' + Y(y); }); return vizBox(v, '<div class="vz-drop"><svg viewBox="0 0 300 72" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts.slice(0, v.at).join(' ') + '" class="ok"/><polyline points="' + pts.slice(v.at - 1).join(' ') + '" class="bad"/><line x1="' + X(v.at - 0.5) + '" x2="' + X(v.at - 0.5) + '" y1="0" y2="72"/></svg><span class="vz-at" style="left:' + (X(v.at - 0.5) / 3) + '%">' + esc(v.atLabel) + '</span><div class="vz-kv"><span>' + R.map(function (r) { return '<b class="' + r[3] + '">' + esc(r[2]) + '</b> ' + esc(r[0].charAt(0).toLowerCase() + r[0].slice(1)); }).join('</span><span>') + '</span></div></div>'); }
    if (v.type === 'limit' || v.type === 'target') { var mx2 = v.max, lim = v.type === 'limit' ? B : W, val = v.type === 'limit' ? W : B, over = v.type === 'limit'; return vizBox(v, '<div class="vz-lim"><div class="vz-big"><b class="' + (over ? 'warn' : '') + '">' + esc(val[2]) + '</b><span>' + esc(val[0].toLowerCase()) + '</span></div><div class="vz-track"><i class="' + (over ? 'warn' : 'base') + '" style="width:' + Math.min(100, val[1] / mx2 * 100) + '%"></i><s style="left:' + (lim[1] / mx2 * 100) + '%"><em>' + esc(lim[0]) + ' ' + esc(lim[2]) + '</em></s></div><p class="vz-cap">' + (over ? esc(Math.round((val[1] / lim[1] - 1) * 100)) + '% over your limit' : esc(lim[1] - val[1]) + ' short of where pace needs to be') + '</p></div>'); }
    if (v.type === 'versus') { var a1 = R[0], b1 = R[1], hi = Math.max(a1[1], b1[1]), lo = Math.min(a1[1], b1[1]); return vizBox(v, '<div class="vz-vs"><div class="' + (a1[3] || '') + '"><b>' + esc(a1[2]) + '</b><span>' + esc(a1[0]) + '</span></div><em>' + (hi / lo >= 1.3 ? (Math.round(hi / lo * 10) / 10) + '× the cost' : '+' + (/M$/.test(a1[2]) ? '$' + Math.round((hi - lo) * 100) / 100 + 'M' : Math.round(hi - lo))) + '</em><div class="' + (b1[3] || '') + '"><b>' + esc(b1[2]) + '</b><span>' + esc(b1[0]) + '</span></div></div>'); }
    if (v.type === 'clock') { var mx3 = v.max, sla = B, wt = W; return vizBox(v, '<div class="vz-lim vz-clock"><div class="vz-big"><b class="warn">' + esc(wt[2]) + '</b><span>waiting, against a ' + esc(sla[2]) + ' goal</span></div><div class="vz-track"><i class="base" style="width:' + (sla[1] / mx3 * 100) + '%"></i><i class="warn over" style="left:' + (sla[1] / mx3 * 100) + '%;width:' + ((wt[1] - sla[1]) / mx3 * 100) + '%"></i><s style="left:' + (sla[1] / mx3 * 100) + '%"><em>Goal ' + esc(sla[2]) + '</em></s></div></div>'); }
    if (v.type === 'share') { var tot = 0, segs = R.map(function (r) { tot += r[1]; return r; }); if (tot < 100) segs = segs.concat([['Everyone else', 100 - tot, (100 - tot) + '%', 'rest']]); return vizBox(v, '<div class="vz-share"><div class="vz-bar">' + segs.map(function (r) { return '<i class="' + (r[3] || 'rest') + '" style="flex:' + r[1] + '"></i>'; }).join('') + '</div><div class="vz-leg">' + segs.map(function (r) { return '<span><i class="' + (r[3] || 'rest') + '"></i>' + esc(r[0]) + ' <b>' + esc(r[2]) + '</b></span>'; }).join('') + '</div></div>'); }
    if (v.type === 'waffle' || v.type === 'people' || v.type === 'dots') { var cells = []; if (v.type === 'dots') return vizBox(v, '<div class="vz-dots">' + R.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><span class="vz-dr">' + Array.apply(null, Array(v.of)).map(function (x, k) { return '<i class="' + (k < r[1] ? (r[3] === 'warn' ? 'warn' : 'on') : '') + '"></i>'; }).join('') + '</span><b>' + esc(r[2]) + '</b></div>'; }).join('') + '</div>'); var tot2 = v.type === 'people' ? R[0][1] : R.reduce(function (s2, r) { return s2 + r[1]; }, 0); var nw = v.type === 'people' ? R[1][1] : (W ? W[1] : 0); for (var k = 0; k < tot2; k++) cells.push(k >= tot2 - nw ? 'warn' : 'on'); return vizBox(v, '<div class="vz-waf ' + v.type + '"><div class="vz-cells">' + cells.map(function (c) { return '<i class="' + c + '"></i>'; }).join('') + '</div><div class="vz-leg">' + R.map(function (r) { return '<span><i class="' + (r[3] === 'warn' ? 'warn' : 'on') + '"></i>' + esc(r[0]) + ' <b>' + esc(r[2]) + '</b></span>'; }).join('') + '</div></div>'); }
    if (v.type === 'pace') return vizBox(v, '<div class="vz-pace">' + R.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><span class="vz-track"><i class="' + (r[1] >= 100 ? 'ok' : 'warn') + '" style="width:' + Math.min(100, r[1] / v.max * 100) + '%"></i><s style="left:' + (100 / v.max * 100) + '%"></s></span><b class="' + (r[1] >= 100 ? 'ok' : 'warn') + '">' + esc(r[2]) + '</b></div>'; }).join('') + '<p class="vz-cap">Line marks 100% of pace</p></div>');
    return '<div class="aud-feed-visual aud-viz" role="img" aria-label="' + esc(v.title) + '"><div class="aud-viz-title">' + esc(v.title) + '</div><div class="aud-viz-bars">' +
      v.rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><progress max="' + v.max + '" value="' + r[1] + '" class="' + (r[3] || '') + '">' + esc(r[2]) + '</progress><b>' + esc(r[2]) + '</b></div>'; }).join('') + '</div></div>';
  }
  function decisionCard(d) {
    var owner = routeTo(d.seat, d.initiative), i = initiative(d.initiative), w = ws(d.ws);
    var forMe = owner.id === me().id, pick = S.picks[d.id] || 0;
    var h = '<article class="aud-feed-item aud-decision-row" data-v-decision="' + d.id + '" data-mojo-owner="' + esc(owner.name) + '"><div class="aud-feed-main"><div class="aud-feed-meta"><span class="aud-decision-tag">Decision</span><span class="aud-feed-type">' + esc(d.type) + '</span><a class="aud-feed-byline v-byline" href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a>' + ownerChip(owner) + '</div>';
    h += '<h3><a class="aud-feed-title" href="' + HOME + '#i/' + i.id + '">' + esc(d.title) + '</a></h3><p>' + esc(d.body) + '</p>' + dqHtml(d);
    if (forMe && d.options) h += '<fieldset class="aud-feed-choices"><legend>What should happen next?</legend>' + d.options.map(function (c, n) { return '<label><input type="radio" name="v-' + d.id + '" value="' + n + '"' + (n === pick ? ' checked' : '') + '><span>' + esc(c) + '</span>' + (n === 0 ? '<em>Mojo recommends</em>' : '') + '</label>'; }).join('') + '</fieldset>';
    h += '<div class="aud-feed-actions">' + (forMe ? '<button type="button" class="aud-feed-primary" data-v-do="' + d.id + '">' + esc(d.cta) + '</button>' : '<button type="button" class="aud-feed-primary v-nudge" data-v-nudge="' + d.id + '">Nudge ' + esc(first(owner.name)) + '</button>') + '<a href="' + (d.linkHref ? HOME + d.linkHref + (d.initiative && /^#w\//.test(d.linkHref) ? (d.linkHref.indexOf('?') > -1 ? '&' : '?') + 'from=' + d.initiative : '') : w.href + (d.initiative ? '?from=' + d.initiative : '')) + '">' + esc(d.link) + ' →</a></div>';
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
    if (d.handoff && to) { var g0 = HAND_GO[d.handoff.seat] || ['#feed', 'Open feed']; vToast('<b>' + esc(title) + ':</b> ' + esc(d.handoff.text) + '. <a href="' + HOME + g0[0] + '">' + g0[1] + ' →</a>'); }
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
  function openDecisionPop(anchor, id) { openPop(anchor, '<div class="v-decpop">' + feedWrap(decisionCard(decision(id))) + '</div>', 600); }

  /* ---------- Nav (v2 nav markup, Vision items) ---------- */
  /* Hover labels for the collapsed sidebar (fixed-position, so the rail's scrolling never clips them) */
  var tipEl = null, tipMute = null;
  function hideTip() { if (tipEl) tipEl.style.display = 'none'; }
  function wireTips(rail) {
    if (rail.dataset.tips) return; rail.dataset.tips = '1';
    rail.addEventListener('mouseover', function (e) {
      var a = e.target.closest('[data-tip]'); if (!a || !rail.contains(a) || a === tipMute) return;
      var expanded = document.body.classList.contains('mojo-nav-expanded'); if (expanded && !a.hasAttribute('data-v-navtoggle')) { hideTip(); return; }
      if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'v-tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
      var c = a.querySelector('.v-nav-count'), r = a.getBoundingClientRect();
      tipEl.innerHTML = esc(a.getAttribute('data-tip')) + (c && c.textContent ? '<span>' + esc(c.textContent) + '</span>' : '');
      tipEl.style.display = 'flex'; tipEl.style.top = Math.round(r.top + r.height / 2) + 'px'; tipEl.style.left = Math.round(r.right + 10) + 'px';
    });
    rail.addEventListener('mouseleave', hideTip);
    rail.addEventListener('mouseout', function (e) { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('[data-tip]')) hideTip(); });
    rail.addEventListener('click', function (e) { hideTip(); tipMute = e.target.closest('[data-tip]'); });
    rail.addEventListener('mouseout', function (e) { if (tipMute && !tipMute.contains(e.relatedTarget)) tipMute = null; });
  }
  function renderNav() {
    var rail = $('.rail'), r = route(), n = queueItems().length;
    var item = function (href, label, icon, on, extra) { return '<a href="' + href + '" class="' + (on ? 'mojo-nav-active' : '') + '" data-tip="' + esc(label) + '" aria-label="' + esc(label) + '"' + (on ? ' aria-current="page"' : '') + '>' + icon + '<span class="mojo-nav-label">' + esc(label) + '</span>' + (extra || '') + '</a>'; };
    var h = '<div class="mojo-nav-header"><a class="mojo-board-reset" href="' + HOME + '#start" aria-label="Run first-time setup" data-tip="Run first-time setup" data-v-logosetup><img class="mojo-nav-mark" src="assets/moj-mdot.svg" alt="" aria-hidden="true"><img class="mojo-nav-wordmark" src="assets/moj-wordmark-' + (document.documentElement.classList.contains('v-dark') ? 'white' : 'black') + '.svg" alt="Mojo"></a><button type="button" class="mojo-nav-toggle" aria-label="Collapse navigation" data-v-navtoggle>' + I.collapse + '</button></div>';
    var chatOn = !!($('#chatOn') || {}).checked;
    h += '<a href="#" role="button" class="v-searchnav" data-v-search data-tip="Search everything" aria-label="Search everything">' + SRCH_IC + '<span class="mojo-nav-label">Search</span></a>';
    h += '<a href="#" role="button" class="v-chatnav' + (chatOn ? ' mojo-nav-active' : '') + '" data-v-chatnav data-tip="Chat" aria-label="Chat" aria-pressed="' + chatOn + '">' + I.chatnav + '<span class="mojo-nav-label">Chat</span></a>';
    h += item(HOME + '#plan', 'Home', I.plan, r.page === 'plan' || r.page === 'system');
    h += item(HOME + '#feed', 'Feed', I.feed, r.page === 'feed', n ? '<span class="v-nav-count">' + n + '</span>' : '');
    h += item(HOME + '#signals', 'Routines', I.signal, r.page === 'signals') + item(HOME + '#reports', 'Reports', I.reports, r.page === 'reports');
    h += '<span class="v-nav-sec">Initiatives<a class="v-nav-secadd" href="' + HOME + '#new" aria-label="New initiative" data-tip="New initiative">' + I.plus + '</a></span><div class="mojo-pinned-apps">';
    var inis = initiatives(), iniTop = inis.slice(0, 3), iniRest = inis.slice(3);
    if (r.page === 'i' && iniRest.some(function (i) { return i.id === r.a; })) { iniTop.push(iniRest.filter(function (i) { return i.id === r.a; })[0]); iniRest = iniRest.filter(function (i) { return i.id !== r.a; }); }
    var iniOpen = !!S.iniMore;
    iniTop.concat(iniOpen ? iniRest : []).forEach(function (i) {
      h += '<a class="mojo-pinned-app' + (r.page === 'i' && r.a === i.id ? ' mojo-nav-active' : '') + '" href="' + HOME + '#i/' + i.id + '" data-tip="' + esc(i.name) + (i.metric.pace != null && i.metric.pace < 90 ? ' · behind pace' : '') + '"><span class="v-ini" style="--c:' + hue(i.id) + '">' + esc(i.name.replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase()) + '</span><span class="mojo-nav-label">' + esc(i.name) + '</span>' + (i.metric.pace != null && i.metric.pace < 90 ? '<span class="v-nav-risk" title="Behind pace">!</span>' : '') + '</a>';
    });
    if (iniRest.length) h += '<button type="button" class="mojo-pinned-app v-nav-more v-nav-inimore" data-v-inimore data-tip="' + (iniOpen ? 'Show fewer' : iniRest.length + ' more initiatives') + '" aria-expanded="' + iniOpen + '">' + I.chev + '<span class="v-more-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="mojo-nav-label">' + (iniOpen ? 'Show fewer' : iniRest.length + ' more') + '</span></button>';
    /* New initiative lives on the section header and on Plan */
    var WSL = { audiences: ['Audiences', I.audiences], content: ['Content', I.content], campaigns: ['Campaigns', I.campaigns], media: ['Ad campaigns', I.paid], aeo: ['AEO', I.aeo], pipeline: ['Pipeline', I.pipeline] };
    WSL.canvases = ['Canvases', I.canvases]; WSL.team = ['Apps', I.team]; WSL.ops = ['Ops', I.rules]; WSL.competitors = ['Competitors', I.compet]; WSL.inbound = ['Inbound', I.inbound]; /* Same order for every role, so the nav never reshuffles. Roles change what a page opens on, not the nav. */ var pins = ['canvases', 'team', 'campaigns', 'audiences', 'content', 'aeo', 'pipeline', 'ops', 'competitors', 'inbound'].filter(function (k) { return WSL[k]; }); pins = pins.concat(Object.keys(WSL).filter(function (k) { return pins.indexOf(k) < 0 && k !== 'media'; })); var rest = pins.slice(5); pins = pins.slice(0, 5);
    var wsA = function (k) { return '<a class="mojo-pinned-app' + ((r.page === 'w' && (r.a === k || (k === 'campaigns' && r.a === 'media'))) || (k === 'signals' && r.page === 'signals') ? ' mojo-nav-active' : '') + '" href="' + HOME + (k === 'signals' ? '#signals' : k === 'campaigns' && lens() === 'paid' ? '#w/media/list' : '#w/' + k) + '" data-tip="' + WSL[k][0] + '" title="' + esc(((D.spaces || {})[k] || {}).sub || '') + '">' + WSL[k][1] + '<span class="mojo-nav-label">' + WSL[k][0] + '</span></a>'; };
    /* See less: the list stays in one fixed order; it only collapses when you ask, and stays open while you're in a workspace below the fold */
    var inRest = rest.some(function (k) { return r.page === 'w' && (r.a === k || (k === 'campaigns' && r.a === 'media')); }), moreOpen = !S.navLess || inRest;
    h += '<span class="mojo-nav-divider"></span><span class="v-nav-sec">Your workspaces</span><div class="mojo-pinned-apps">' + pins.map(wsA).join('') +
      (rest.length ? rest.map(function (k) { return wsA(k).replace('<a class="mojo-pinned-app', '<a' + (moreOpen ? '' : ' hidden') + ' class="mojo-pinned-app v-nav-restitem'); }).join('') + (inRest ? '' : '<button type="button" class="mojo-pinned-app v-nav-more v-nav-seeless" data-v-navmore data-tip="' + (moreOpen ? 'See less' : rest.length + ' more workspaces') + '" aria-expanded="' + !!moreOpen + '">' + I.chev + '<span class="v-more-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="mojo-nav-label">' + (moreOpen ? 'See less' : 'See ' + rest.length + ' more') + '</span></button>') : '') + '</div>';
    h += '<span class="mojo-nav-divider"></span>' + item(HOME + '#w/company', 'Settings', I.company, r.page === 'w' && ['company', 'connections', 'rules', 'settings'].indexOf(r.a) > -1);
    h += '<span class="mojo-nav-spacer" aria-hidden="true"></span><div class="v-me-wrap"><button type="button" class="v-me" data-v-me data-tip="' + esc(me().name) + ', ' + esc(LENSES[lens()].label) + ' view" aria-expanded="false">' + av(me()) + '<span class="mojo-nav-label"><b>' + esc(me().name) + '</b><small>' + esc(LENSES[lens()].label) + ' view · switch</small></span></button>' + meMenu() + '</div>';
    rail.innerHTML = h;
    $('[data-v-navtoggle]', rail).addEventListener('click', function (e) { var open = document.body.classList.toggle('mojo-nav-expanded'); try { localStorage.setItem('mojo-vision-navclosed', open ? '0' : '1'); } catch (e2) {} hideTip(); e.currentTarget.setAttribute('data-tip', document.body.classList.contains('mojo-nav-expanded') ? 'Collapse sidebar' : 'Expand sidebar'); });
    var im = $('[data-v-inimore]', rail); if (im) im.addEventListener('click', function () {
      if (!document.body.classList.contains('mojo-nav-expanded') && !S.iniMore) { hideTip(); openPop(im, '<div class="vn-popl v-navfly"><b>More initiatives</b>' + iniRest.map(function (i) { return '<a href="' + HOME + '#i/' + i.id + '"><span class="v-ini" style="--c:' + hue(i.id) + '">' + esc(i.name.charAt(0).toUpperCase()) + '</span><span>' + esc(i.name) + '</span></a>'; }).join('') + '</div>', 240); $$('.vg-pop .v-navfly a').forEach(function (a) { a.addEventListener('click', function () { closePop(true); }); }); return; }
      S.iniMore = !S.iniMore; save(); renderNav(); });
    var nm = $('[data-v-navmore]', rail); if (nm) nm.addEventListener('click', function () { hideTip();
      S.navLess = !S.navLess; save(); renderNav(); });
    $('[data-v-navtoggle]', rail).setAttribute('data-tip', document.body.classList.contains('mojo-nav-expanded') ? 'Collapse sidebar' : 'Expand sidebar');
    var lg = $('[data-v-logosetup]', rail); if (lg) lg.addEventListener('click', function (e) { e.preventDefault(); S.setup = null; frStart(); });
    wireTips(rail);
    setupLight();
    var cn = $('[data-v-chatnav]', rail); if (cn) cn.addEventListener('click', function (e) { e.preventDefault(); var box = $('#chatOn'); if (!box) return; box.checked = !box.checked; box.dispatchEvent(new Event('change', { bubbles: true })); });
    if (!renderNav.chatSync) { renderNav.chatSync = true; var bx = $('#chatOn'); if (bx) bx.addEventListener('change', function () { var a = $('[data-v-chatnav]'); if (a) { a.classList.toggle('mojo-nav-active', bx.checked); a.setAttribute('aria-pressed', bx.checked); } }); }
    var mb = $('[data-v-me]', rail), panel = $('.v-me-panel', rail);
    mb.addEventListener('click', function (e) { e.stopPropagation(); panel.hidden = !panel.hidden; mb.setAttribute('aria-expanded', !panel.hidden); });
    $$('[data-v-org]', panel).forEach(function (b) { b.addEventListener('click', function () { S.org = b.getAttribute('data-v-org'); S.person = D.orgs[S.org].first; save(); render(); }); });
    $$('[data-v-as]', panel).forEach(function (b) { b.addEventListener('click', function () { S.person = b.getAttribute('data-v-as'); S.lens = null; var sk = me().seats[0]; S.mine = ['paid', 'content', 'web'].indexOf(sk) > -1; S.layout = sk === 'cmo' ? 'overview' : 'timeline'; save(); render(); }); });
    $$('[data-v-lensk]', panel).forEach(function (b) { b.addEventListener('click', function () { if (route().page !== 'plan') location.hash = '#plan'; setLens(b.getAttribute('data-v-lensk')); }); });
    $('[data-v-headless]', panel).addEventListener('click', function () { panel.hidden = true; openHeadless(); });
    $('[data-v-setup]', panel).addEventListener('click', function () { panel.hidden = true; S.setup = null; S.needsSetup = false; save(); location.hash = '#start'; });
    $('[data-v-reset]', panel).addEventListener('click', function () { S.resolved = {}; S.picks = {}; S.custom = []; S.open = {}; save(); location.reload(); });
  }
  function meMenu() {
    var o = org(), p = me(), cur = lens();
    var h = '<div class="v-me-panel" hidden><span class="v-me-h">Show the plan for</span><div class="v-me-roles">' + Object.keys(LENSES).map(function (k) {
      var holder = holderFor(k);
      return '<button type="button" class="v-me-role' + (k === cur ? ' on' : '') + '" data-v-lensk="' + k + '"><span class="v-lens-ic">' + I[LENS_IC[k]] + '</span><span><b>' + esc(LENSES[k].label) + (p.seats.indexOf(k) > -1 ? '<em>your role</em>' : '') + '</b><small>' + esc(LENSES[k].title) + ' · ' + (holder ? esc(first(holder.name)) : 'Mojo covers') + '</small></span></button>';
    }).join('') + '</div><span class="v-me-h">You are</span>';
    h += o.people.map(function (x) { return '<button type="button" class="v-owner-row' + (x.id === p.id ? ' on' : '') + '" data-v-as="' + x.id + '">' + av(x) + '<span><b>' + esc(x.name) + '</b><small>' + esc(x.seats.map(function (s) { return D.seats[s].name; }).join(' · ')) + '</small></span></button>'; }).join('');
    if (o.size > o.people.length) h += '<p class="v-owner-more">+ ' + (o.size - o.people.length) + ' more teammates</p>';
    h += '<div class="v-owner-size"><span>Team size</span><div class="aud-pill-group" role="group" aria-label="Team size">' + ['small', 'team', 'large'].map(function (k) { return '<label class="' + (S.org === k ? 'is-on' : '') + '" data-v-org="' + k + '">' + esc(D.orgs[k].label) + '</label>'; }).join('') + '</div></div>';
    return h + '<button type="button" class="v-owner-reset" data-v-headless>Use Mojo from Slack, Claude or your agents</button><button type="button" class="v-owner-reset" data-v-setup>Run first-time setup</button><button type="button" class="v-owner-reset" data-v-reset>Reset demo</button></div>';
  }


  /* ---------- Search: one box for everything, plus "ask Mojo" ---------- */
  var SRCH_IC = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg>';
  var SRCH_T = [['all', 'Everything'], ['ini', 'Initiatives'], ['prog', 'Campaigns'], ['content', 'Content'], ['aud', 'Audiences'], ['acct', 'Accounts'], ['person', 'People'], ['dec', 'Decisions'], ['report', 'Reports']];
  var SRCH_G = { ini: 'Initiatives', prog: 'Campaigns', content: 'Content', aud: 'Audiences', acct: 'Accounts', person: 'People', dec: 'Decisions', report: 'Reports', page: 'Pages' };
  var SRCH_L = { ini: 'Initiative', prog: 'Campaign', content: 'Content', aud: 'Audience', acct: 'Account', person: 'Person', dec: 'Decision', report: 'Report', page: 'Page' };
  function srchIndex() {
    var out = [], add = function (t, name, meta, go, extra) { out.push({ t: t, name: name, meta: meta || '', go: go, x: extra || [] }); };
    [['Home', '#plan', 'Your week, by initiative'], ['Feed', '#feed', 'What needs you'], ['Big picture', '#system', 'How the six areas connect'], ['Reports', '#reports', 'Every report'], ['Routines', '#signals', 'What runs on a signal or a schedule'], ['Follow-up jobs', '#signals/jobs', 'Scoring, routing and nurture, done by signals'], ['Weekly wraps', '#reports/wraps', 'Friday updates'], ['Settings', '#w/company', 'Company, connected tools and rules'], ['Rules', '#w/rules', 'Settings: what Mojo may do on its own'], ['Data health', '#w/ops', 'Settings: sync, stages, scoring, email health, consent'], ['Audit log', '#w/audit', 'Settings: every change Mojo or your team made'], ['Bring campaigns in', '#w/import', 'Settings: move campaigns, lists and forms into Mojo'], ['Connected tools', '#w/connections', 'Settings: every tool Mojo reads']].concat([['Audiences', 'audiences'], ['Content', 'content'], ['Campaigns', 'campaigns'], ['Ad campaigns', 'media'], ['AEO', 'aeo'], ['Pipeline', 'pipeline']].map(function (w) { return [w[0], '#w/' + w[1], 'Workspace']; })).forEach(function (x) { add('page', x[0], x[2], x[1]); });
    initiatives().forEach(function (i) {
      var A = assetsFor(i.id), own = holderFor(i.owner, i.id);
      add('ini', i.name, metricText(i.metric) + ' · ' + paceText(i.metric.pace), '#i/' + i.id, [['Owner', own ? own.name : 'Mojo'], ['Due', fmtDate(i.to)], ['Open decisions', String(openDecisions(function (d) { return d.initiative === i.id; }).length)]]);
      ((A.journey || {}).programs || []).forEach(function (pg) { add('prog', pg.name, pg.type + ' · ' + i.name, function () { programDrawer(i.id, pg.name); }, [['Status', pg.status], ['Reaches', pg.size || '—'], ['Result', pg.metric || '—']]); });
      ((A.audiences || {}).lists || []).forEach(function (l) { add('aud', l[0], Number(l[2]).toLocaleString() + ' accounts · ' + i.name, '#w/audiences?go=' + audGo(l[0]), [['Kind', l[1]], ['Contacts', l[3]], ['Used by', l[4]], ['Freshness', l[5]]]); });
      ((A.audiences || {}).accounts || []).forEach(function (a) { if (!out.some(function (o) { return o.t === 'acct' && o.name === a[0]; })) add('acct', a[0], (a[1] ? 'Surging now · ' : '') + i.name, '#acct/' + slugify(a[0]), [['Initiative', i.name], ['Intent', a[1] ? 'Surging this week' : 'Steady']]); });
    });
    allAssets().forEach(function (a) { add('content', a.it.name, (a.it.kind || 'Asset') + ' · ' + a.i.name, '#w/content?go=' + a.key, [['Status', a.it.status || '—'], ['Initiative', a.i.name], ['Working?', a.p ? ({ working: 'Yes', not: 'No', watch: 'Watching' }[a.p[9]] || '—') : '—']]); });
    people().forEach(function (pp) { add('person', pp.name, pp.title, '#feed/team', [['Seats', pp.seats.map(function (k) { return D.seats[k] ? D.seats[k].name : k; }).join(', ') || '—'], ['Waiting on them', String(openDecisions(function (d) { return routeTo(d.seat, d.initiative).id === pp.id; }).length + requests(function (r) { return rqTo(r).id === pp.id; }).length)]]); });
    openDecisions().forEach(function (d) { var o = routeTo(d.seat, d.initiative); add('dec', d.title.replace(/\.$/, ''), (o.id === me().id ? 'You decide' : first(o.name) + ' decides') + ' · ' + (initiative(d.initiative) ? initiative(d.initiative).name : ''), function (b) { openDecisionPop(b, d.id); }, [['Why', d.body]]); });
    rptAll().forEach(function (r) { add('report', r.name, r.period || 'Report', '#reports/' + r.id, [['Answers', r.q || r.name]]); });
    return out;
  }
  function srchScore(o, words) {
    var n = o.name.toLowerCase(), m = o.meta.toLowerCase(), sc = 0;
    for (var k = 0; k < words.length; k++) { var w = words[k]; if (n.indexOf(w) === 0) sc += 6; else if (n.indexOf(' ' + w) > -1) sc += 4; else if (n.indexOf(w) > -1) sc += 3; else if (m.indexOf(w) > -1) sc += 1; else return 0; }
    return sc + (o.t === 'page' ? 1 : 0) + (o.t === 'ini' ? 2 : 0);
  }
  function srchMark(text, words) { var t = esc(text); words.forEach(function (w) { if (w.length < 2) return; t = t.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); }); return t; }
  function askChat(q) {
    var box = $('#chatOn'); if (box && !box.checked) box.click();
    setTimeout(function () { var f = $('#aud-chat-form'), ta = f && $('textarea', f); if (!ta) return; ta.value = q; ta.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }, 120);
  }
  function openSearch(pre) {
    if ($('.vsr-ov')) return;
    var ov = document.createElement('div'); ov.className = 'vsr-ov';
    ov.innerHTML = '<div class="vsr" role="dialog" aria-label="Search Mojo"><div class="vsr-in">' + SRCH_IC + '<input type="text" placeholder="Search initiatives, campaigns, content, accounts, people… or ask Mojo" aria-label="Search or ask"><kbd>esc</kbd></div><div class="vsr-tabs" role="tablist">' + SRCH_T.map(function (t, k) { return '<button type="button" role="tab" data-st="' + t[0] + '"' + (k ? '' : ' class="on" aria-selected="true"') + '>' + t[1] + '</button>'; }).join('') + '</div><div class="vsr-body"><div class="vsr-list" role="listbox"></div><aside class="vsr-prev"></aside></div><footer class="vsr-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move <kbd>↵</kbd> open <kbd>tab</kbd> filter</span><button type="button" class="vsr-hl" data-v-headless>' + I.chatnav + 'Mojo is headless too: ask this from Slack, Claude or your own agents →</button></footer></div>';
    document.body.appendChild(ov);
    var inp = $('input', ov), list = $('.vsr-list', ov), prev = $('.vsr-prev', ov), idx = srchIndex(), on = 0, rows = [], typ = 'all';
    var close = function () { ov.remove(); document.removeEventListener('keydown', esc2, true); };
    var esc2 = function (e) { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    document.addEventListener('keydown', esc2, true);
    var go = function (r, el) {
      if (r.ask) { close(); askChat(r.q); return; }
      var S2 = JSON.parse(sessionStorage.getItem('mojo-recent-search') || '[]').filter(function (x) { return x !== r.name; }); S2.unshift(r.name); sessionStorage.setItem('mojo-recent-search', JSON.stringify(S2.slice(0, 5)));
      close(); if (typeof r.go === 'function') r.go(el || $('[data-v-search]') || document.body); else location.hash = r.go;
    };
    var isQ = function (q) { return /\?\s*$/.test(q) || /^(what|why|how|which|who|when|where|is|are|should|can|do|does|show|compare|tell)\b/i.test(q); };
    var draw = function () {
      var qv = inp.value.trim(), words = qv.toLowerCase().split(/\s+/).filter(Boolean), h = '';
      if (!qv) {
        var rec = JSON.parse(sessionStorage.getItem('mojo-recent-search') || '[]').map(function (n) { return idx.filter(function (o) { return o.name === n; })[0]; }).filter(Boolean);
        rows = rec.map(function (o) { return Object.assign({ grp: 'Recent' }, o); });
        rows = rows.concat((ROLE_CHIPS[lens()] || []).slice(0, 2).map(function (q) { return { ask: 1, q: q, grp: 'Ask Mojo' }; }));
        rows = rows.concat(idx.filter(function (o) { return (typ === 'all' ? o.t === 'ini' || o.t === 'dec' : o.t === typ); }).slice(0, typ === 'all' ? 6 : 40).map(function (o) { return Object.assign({ grp: typ === 'all' ? 'Jump to' : SRCH_G[typ] }, o); }));
      } else {
        var hits = idx.filter(function (o) { return typ === 'all' || o.t === typ; }).map(function (o) { return [srchScore(o, words), o]; }).filter(function (x) { return x[0]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, typ === 'all' ? 14 : 40).map(function (x) { return Object.assign({ grp: SRCH_G[x[1].t] }, x[1]); });
        if (typ === 'all') { var order = ['Initiatives', 'Decisions', 'Campaigns', 'Content', 'Audiences', 'Accounts', 'People', 'Reports', 'Pages']; hits.sort(function (a, b) { return order.indexOf(a.grp) - order.indexOf(b.grp); }); hits.forEach(function (x) { if (x.grp === 'Persons' || x.grp === 'Personle') x.grp = 'People'; if (x.grp === 'Contents') x.grp = 'Content'; }); }
        var ask = { ask: 1, q: qv, grp: 'Ask Mojo' };
        rows = isQ(qv) || !hits.length ? [ask].concat(hits) : hits.concat([ask]);
      }
      rows.forEach(function (x) { if (x.grp === 'Contents') x.grp = 'Content'; if (x.grp === 'Persons' || x.grp === 'Personle') x.grp = 'People'; });
      on = Math.max(0, Math.min(on, rows.length - 1));
      var last = '';
      rows.forEach(function (r, k) {
        if (r.grp !== last) { h += '<span class="vsr-g">' + esc(r.grp) + '</span>'; last = r.grp; }
        h += '<button type="button" role="option" class="vsr-r' + (k === on ? ' on' : '') + (r.ask ? ' ask' : '') + '" data-k="' + k + '"><span class="vsr-ic t-' + (r.ask ? 'ask' : r.t) + '">' + (r.ask ? I.chatnav : SRCH_TI[r.t] || '') + '</span><span class="vsr-tx"><b>' + (r.ask ? 'Ask Mojo: “' + esc(r.q) + '”' : srchMark(r.name, words)) + '</b><small>' + (r.ask ? 'Mojo answers from all your connected data, with sources' : srchMark(r.meta, words)) + '</small></span>' + (k === on ? '<kbd>↵</kbd>' : '') + '</button>';
      });
      if (!rows.length) h = '<p class="vsr-none">Nothing matches. Press enter to ask Mojo instead.</p>';
      list.innerHTML = h;
      var cur = rows[on];
      prev.innerHTML = !cur ? '' : cur.ask ? '<span class="vsr-pt">Ask Mojo</span><b class="vsr-pn">' + esc(cur.q) + '</b><p class="vsr-pd">Mojo reads across every connected tool to answer, and shows where each number came from.</p><div class="vsr-pa"><span class="vsr-src"><img src="assets/salesforce.png" alt=""><img src="assets/demandbase.png" alt=""><img src="assets/linkedin.png" alt=""><img src="assets/asana-clean.svg" alt=""></span></div>' : '<span class="vsr-pt">' + esc(SRCH_L[cur.t]) + '</span><b class="vsr-pn">' + esc(cur.name) + '</b><p class="vsr-pd">' + esc(cur.meta) + '</p>' + (cur.x.length ? '<dl class="vsr-kv">' + cur.x.map(function (kv) { return '<div><dt>' + esc(kv[0]) + '</dt><dd>' + esc(kv[1]) + '</dd></div>'; }).join('') + '</dl>' : '') + '<div class="vsr-pa"><button type="button" class="vsr-open" data-act="open">Open</button><button type="button" class="vsr-askb" data-act="ask">Ask Mojo about this</button></div>';
      $$('.vsr-r', list).forEach(function (b) { b.addEventListener('click', function () { go(rows[+b.getAttribute('data-k')], b); }); b.addEventListener('mousemove', function () { var k = +b.getAttribute('data-k'); if (k !== on) { on = k; draw(); } }); });
      var ob = $('[data-act=open]', prev); if (ob) ob.addEventListener('click', function () { go(cur); });
      var ab = $('[data-act=ask]', prev); if (ab) ab.addEventListener('click', function () { close(); askChat('Tell me about ' + cur.name); });
      var onEl = $('.vsr-r.on', list); if (onEl) onEl.scrollIntoView({ block: 'nearest' });
    };
    var setTyp = function (t) { typ = t; $$('.vsr-tabs button', ov).forEach(function (b) { var y = b.getAttribute('data-st') === t; b.classList.toggle('on', y); b.setAttribute('aria-selected', y); }); on = 0; draw(); inp.focus(); };
    $$('.vsr-tabs button', ov).forEach(function (b) { b.addEventListener('click', function () { setTyp(b.getAttribute('data-st')); }); });
    inp.addEventListener('input', function () { on = 0; draw(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); on = Math.min(rows.length - 1, on + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); on = Math.max(0, on - 1); draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (rows[on]) go(rows[on]); else if (inp.value.trim()) { close(); askChat(inp.value.trim()); } }
      else if (e.key === 'Tab') { e.preventDefault(); var ks = SRCH_T.map(function (t) { return t[0]; }), n = (ks.indexOf(typ) + (e.shiftKey ? -1 : 1) + ks.length) % ks.length; setTyp(ks[n]); }
    });
    $('[data-v-headless]', ov).addEventListener('click', function () { close(); openHeadless(); });
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
    if (pre) inp.value = pre;
    draw(); inp.focus();
  }
  var SRCH_TI = {
    page: '<svg viewBox="0 0 20 20"><path d="M5 3h7l3 3v11H5z"/><path d="M12 3v3h3"/></svg>',
    ini: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5"/><circle cx="10" cy="10" r="2.5"/></svg>',
    prog: '<svg viewBox="0 0 20 20"><path d="M3 8v4l9 4V4z"/><path d="M12 7h3a2 2 0 0 1 0 6h-3"/></svg>',
    content: '<svg viewBox="0 0 20 20"><rect x="3" y="4" width="14" height="12" rx="2"/><path d="m3 13 4-4 4 4 2-2 4 4"/></svg>',
    aud: '<svg viewBox="0 0 20 20"><circle cx="7.5" cy="7" r="2.8"/><path d="M2.5 16a5 5 0 0 1 10 0"/><circle cx="14" cy="8" r="2.2"/><path d="M13 12.5a4 4 0 0 1 4.5 3.5"/></svg>',
    acct: '<svg viewBox="0 0 20 20"><rect x="4" y="3" width="12" height="14" rx="1.5"/><path d="M7.5 7h1M11.5 7h1M7.5 10.5h1M11.5 10.5h1M9 17v-3h2v3"/></svg>',
    person: '<svg viewBox="0 0 20 20"><circle cx="10" cy="7" r="3.2"/><path d="M4 17a6 6 0 0 1 12 0"/></svg>',
    dec: '<svg viewBox="0 0 20 20"><path d="M10 3v5M10 8l-5 5M10 8l5 5"/><circle cx="5" cy="15" r="2"/><circle cx="15" cy="15" r="2"/></svg>',
    report: '<svg viewBox="0 0 20 20"><path d="M4 16V9M9 16V5M14 16v-4"/><path d="M2.5 16.5h15"/></svg>'
  };
  /* ---------- Headless: Mojo without the UI ---------- */
  function openHeadless() {
    if ($('.vsr-ov')) return;
    var ov = document.createElement('div'); ov.className = 'vsr-ov vhl-ov';
    var row = function (img, t, d, code, btn) { return '<div class="vhl-r"><img src="assets/' + img + '" alt=""><div><b>' + t + '</b><p>' + d + '</p>' + (code ? '<div class="vhl-code"><code>' + esc(code) + '</code><button type="button" data-copy="' + esc(code) + '">Copy</button></div>' : '') + '</div>' + (btn ? '<button type="button" class="vhl-btn" data-hl-on>' + btn + '</button>' : '') + '</div>'; };
    ov.innerHTML = '<div class="vsr vhl" role="dialog" aria-label="Use Mojo anywhere"><header class="vhl-h"><div><span class="vhl-k">Headless</span><h2>Use Mojo without opening Mojo</h2><p>Everything you can do here works from the tools you already live in. Same plan, same rules, same approvals. Mojo still asks before anything goes out.</p></div><button type="button" class="vg-pop-x" data-hl-x aria-label="Close">×</button></header><div class="vhl-list">' +
      row('slack.svg', 'Slack', 'Type <code>/mojo</code> in any channel. Ask questions, approve decisions, get the Friday wrap posted for you.', '/mojo what’s waiting on me?', 'Add to Slack') +
      row('aeo-claude.ico', 'Claude, ChatGPT and Cursor (MCP)', 'Add Mojo as an MCP server and any AI assistant can read your plan and request changes, inside your rules.', 'https://mcp.mojo.demandbase.com/sse', '') +
      row('moj-mdot.svg', 'Your own agents (API)', 'Every number, decision and action in Mojo has an API. Build your own workflows on top.', 'curl -H "Authorization: Bearer $MOJO_KEY" https://api.mojo.demandbase.com/v1/decisions?status=open', 'Create API key') +
      row('microsoftteams.svg', 'Email and Teams', 'Reply to Mojo’s Monday brief to approve or ask follow-ups. Works in Microsoft Teams too.', '', 'Turn on') +
      '</div><footer class="vhl-f">Approvals, rules and audit history are the same everywhere. <a href="' + HOME + '#w/rules">See your rules →</a></footer></div>';
    document.body.appendChild(ov);
    var close = function () { ov.remove(); };
    $('[data-hl-x]', ov).addEventListener('click', close);
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
    $$('[data-copy]', ov).forEach(function (b) { b.addEventListener('click', function () { try { navigator.clipboard.writeText(b.getAttribute('data-copy')); } catch (e) {} b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1400); }); });
    $$('[data-hl-on]', ov).forEach(function (b) { b.addEventListener('click', function () { b.textContent = 'Connected'; b.disabled = true; b.classList.add('ok'); }); });
  }
  document.addEventListener('keydown', function (e) {
    var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openSearch(); }
    else if (e.key === '/' && !typing) { e.preventDefault(); openSearch(); }
  });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-v-search]'); if (b && !b.closest('.vsr-ov')) { e.preventDefault(); openSearch(); } });

  /* ---------- Routing ---------- */
  function route() {
    var raw = (location.hash || '#plan').slice(1).split('?'), h = raw[0].split('/'), q = {};
    (raw[1] || '').split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[p[0]] = decodeURIComponent(p[1] || ''); });
    return { page: h[0] || 'plan', a: h[1], b: h[2], c: h[3], q: q };
  }
  var SPACE_WS = { audiences: ['audiences'], content: ['content'], campaigns: ['campaigns'], media: ['paid'], aeo: ['aeo'], pipeline: ['pipeline'] };
  function qs(f) { var p = []; if (f.i) p.push('i=' + f.i); if (f.ws) p.push('ws=' + f.ws); return p.length ? '?' + p.join('&') : ''; }
  function setTabs(items, active, right) {
    document.body.classList.toggle('v-notabs', !items.length && !right);
    $('#v-tabs').innerHTML = items.map(function (t) { return '<a href="' + t[0] + '"' + (t[1] === active ? ' class="on" aria-current="page"' : '') + '>' + esc(t[2]) + '</a>'; }).join('') + (right || '');
  }
  function chatCloseBtn() {
    var head = $('.chatpane .chathead'); if (!head || $('.v-chat-x', head)) return;
    var x = document.createElement('button'); x.type = 'button'; x.className = 'v-chat-x'; x.setAttribute('aria-label', 'Close chat'); x.title = 'Close chat'; x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    x.addEventListener('click', function () { var box = $('#chatOn'); if (box && box.checked) { box.checked = false; box.dispatchEvent(new Event('change', { bubbles: true })); } });
    head.appendChild(x);
  }
  function render() {
    try { if (route().page !== 'plan' && frLight.chat) { frLight.chat = 0; var cb0 = $('#chatOn'); if (cb0) { cb0.checked = true; cb0.dispatchEvent(new Event('change', { bubbles: true })); } } } catch (e) {}
    try { if (route().page !== 'plan') { document.body.classList.remove('v-fr'); $$('.rail .v-lit').forEach(function (a) { a.classList.remove('v-lit'); }); } } catch (e) {}
    setTimeout(chatCloseBtn, 0); setTimeout(chatCloseBtn, 600);
    wireOwn(); wireGo(); document.body.classList.remove('v-hastabs');
    document.body.classList.remove("v-wide");
    /* Workspace-only page states must not leak onto Plan, initiatives or reports (they hide the tab bar) */
    if (route().page !== 'w') document.body.classList.remove('v-nativespace', 'v-spacepage');
    clearInterval(ghostTimer);
    dirty = false;
    var r = route();
    if (r.page === 'start' && r.a !== 'classic') { S.setup = null; S.needsSetup = false; S.fr = { stage: 0, roles: [] }; save(); location.replace(HOME + '#plan'); return; }
    if (S.needsSetup) { S.needsSetup = false; S.fr = { stage: 0, roles: [] }; save(); }
    document.body.classList.toggle('v-setup', r.page === 'start');
    if (r.page !== 'start' && (fxPrev || fxDragged)) fxUndock();
    closeDrawer();
    var canvasPage = r.page === 'i' || r.page === 'new';
    document.body.classList.toggle('v-canvas', canvasPage);
    renderNav();
    var feedish = r.page === 'feed' || (r.page === 'i' && r.b === 'decisions');
    document.body.classList.toggle('v-feedpage', feedish);
    document.body.classList.toggle('v-spacepage', r.page === 'w');
    if (r.page === 'start') renderSetup();
    else if (r.page === 'i' && initiative(r.a)) renderWorkspace(r.a, r.b || 'canvas', r.c);
    else if (r.page === 'feed') renderFeed(r.a);
    else if (r.page === 'w' && D.spaces[r.a]) renderSpace(r.a, r.b);
    else if (r.page === 'new') renderNew();
    else if (r.page === 'system') renderSystem();
    else if (r.page === 'reports') renderReports(r.a);
    else if (r.page === 'acct') renderAccount(r.a);
    else if (r.page === 'signals') renderSignals(r.a);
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
    h += '<div class="aud-section-head aud-feed-head"><div><h2>' + esc(title) + '</h2><p>' + esc(sub) + '</p></div>' + (!scope ? feedFilters(tab, filt) : '') + '</div>';
    if (scope) h += '<p class="v-feed-same"><span>These are the same decisions as your feed, filtered to this initiative. Deciding here clears them there too.</span><a href="' + HOME + '#feed/' + tab + '?i=' + scope + '">Open in queue →</a></p>';
    h += '<div class="aud-feed">';
    if (tab === 'team') h += team.map(decisionCard).join('') || '<div class="aud-feed-empty"><strong>No one is waiting on a decision.</strong></div>';
    else if (tab === 'done') {
      h += done.map(function (d) { return receiptCard(d.type, 'Approved', d.title, initiative(d.initiative), d.ws); }).join('') + rec.map(function (r) { return receiptCard(r.type, 'Done by Mojo', r.title, initiative(r.initiative), r.ws); }).join('');
      if (!done.length && !rec.length) h += '<div class="aud-feed-empty"><strong>Nothing yet.</strong></div>';
    } else h += mineL.map(decisionCard).join('') || '<div class="aud-feed-empty"><strong>Nothing needs you right now.</strong><p>Mojo is running everything else inside your rules.</p></div>';
    return h + '</div>';
  }
  /* ---------- Queue: what needs you, sorted by kind, that reaches zero ---------- */
  var QKINDS = { decide: ['Decide', 'Your call, in place'], 'do': ['Do', 'Act, or open the page that does it'], review: ['Review', 'Check someone’s work'] };
  function mins(m) { if (m < 60) return m + ' min'; var h = Math.floor(m / 60), r = Math.round((m % 60) / 5) * 5; return h + ' h' + (r ? ' ' + r + ' min' : ''); }
  function dueText(d) { var t = day(d), n = Math.round((t - TODAY) / 864e5), wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(t).getUTCDay()]; return n < 0 ? 'overdue since ' + fmtDate(d) : n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : 'due ' + wd + ' ' + fmtDate(d); }
  function rqState(r) { return (S.rq || {})[r.id] || {}; }
  function rqOpen(r) { var st = rqState(r).st; return st !== 'done' && st !== 'declined'; }
  function rqFrom(r) { return routeTo(r.from, r.initiative); }
  function rqTo(r) { return routeTo(r.to, r.initiative); }
  function requests(f) { return (D.requests || []).filter(function (r) { var a = rqFrom(r), b = rqTo(r); return a && b && a.id !== b.id && rqOpen(r) && (!f || f(r)); }); }
  function rqDue(r) { return rqState(r).due || r.due; }
  function fyisForMe() { var seats = me().seats; return (D.fyis || []).filter(function (f, n) { return !(S.fyiDone || {})[n] && f.seats.some(function (k) { return seats.indexOf(k) > -1; }); }).map(function (f) { return f; }); }
  function queueItems(filt) {
    filt = filt || {};
    var wsSet = filt.ws ? (SPACE_WS[filt.ws] || [filt.ws]) : null, ok = function (x) { return (!filt.i || x.initiative === filt.i) && (!wsSet || wsSet.indexOf(x.ws) >= 0); };
    var out = [];
    openDecisions(function (d) { return mine(d) && ok(d); }).forEach(function (d) { out.push({ kind: d.kind || 'decide', mins: d.mins || 5, d: d }); });
    requests(function (r) { return rqTo(r).id === me().id && ok(r); }).forEach(function (r) { out.push({ kind: 'do', mins: r.mins, r: r }); });
    return out;
  }
  function queueSummary(items) {
    var c = { decide: 0, 'do': 0, review: 0 }, m = 0; items.forEach(function (x) { c[x.kind]++; m += x.mins; });
    var parts = []; if (c.decide) parts.push(c.decide + ' to decide'); if (c['do']) parts.push(c['do'] + ' to do'); if (c.review) parts.push(c.review + ' to review');
    return { c: c, m: m, text: parts.length ? parts.join(', ') + '. About ' + mins(m) + '.' : '' };
  }
  function nextDue() {
    var mineReq = requests(function (r) { return rqTo(r).id === me().id; }).map(function (r) { return [day(rqDue(r)), r.title]; });
    var touches = []; Object.keys(D.touches || {}).forEach(function (iid) { (D.touches[iid] || []).forEach(function (l) { l.items.forEach(function (it) { if (day(it[0]) > TODAY) touches.push([day(it[0]), it[1] + ' (' + initiative(iid).name + ')']); }); }); });
    var all = mineReq.concat(touches).sort(function (a, b) { return a[0] - b[0]; });
    return all[0] ? fmtDate(isoDay(all[0][0])) + ': ' + all[0][1] : '';
  }
  function requestCard(r, view) {
    var from = rqFrom(r), to = rqTo(r), i = initiative(r.initiative), st = rqState(r), due = rqDue(r), late = day(due) < TODAY, w = ws(r.ws);
    var h = '<article class="aud-feed-item aud-decision-row v-req" data-feed-aligned="true" data-mins="' + (r.mins || 10) + '" data-v-req="' + r.id + '"><div class="aud-feed-main"><div class="aud-feed-meta"><span class="aud-decision-tag v-req-tag">Request</span><span class="v-from">' + av(view === 'waiting' ? to : from, 'xs') + (view === 'waiting' ? 'To ' + esc(first(to.name)) : 'From ' + esc(first(from.name))) + '</span><a class="aud-feed-byline v-byline" href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a><span class="v-due' + (late ? ' late' : day(due) - TODAY <= 864e5 ? ' soon' : '') + '">' + I.calendar + esc(dueText(due)) + '</span></div>';
    h += '<h3><span class="aud-feed-title">' + esc(r.title) + '</span></h3><p>' + esc(r.body) + '</p>';
    h += '<div class="aud-feed-actions">';
    if (view === 'waiting') h += (st.st === 'accepted' ? '<span class="v-req-st">' + I.check + ' Accepted by ' + esc(first(to.name)) + '</span>' : st.st === 'moved' ? '<span class="v-req-st warn">' + esc(first(to.name)) + ' suggested ' + esc(fmtDate(due)) + '</span>' : '<span class="v-req-st idle">Not accepted yet</span>') + '<button type="button" class="aud-feed-primary v-nudge" data-v-rnudge="' + r.id + '">Nudge ' + esc(first(to.name)) + '</button>';
    else if (st.st === 'accepted' || st.st === 'moved') h += '<button type="button" class="aud-feed-primary" data-v-rdo="done">Mark done</button><a href="' + w.href + '?from=' + i.id + '">Open ' + esc(w.label) + ' →</a>';
    else h += '<button type="button" class="aud-feed-primary" data-v-rdo="accept">Accept</button><button type="button" class="v-req-alt" data-v-rdo="move">Suggest another date</button><button type="button" class="v-req-alt" data-v-rdo="decline">Decline</button>';
    h += '<button type="button" class="mojo-see-why" data-v-rwhy="' + r.id + '" aria-expanded="false">See why</button></div></div></article>';
    return h;
  }
  function kindHead(k, list) { var m = list.reduce(function (s2, x) { return s2 + x.mins; }, 0); return '<div class="v-qh"><b>' + QKINDS[k][0] + '</b><span class="v-count">' + list.length + '</span><small>' + QKINDS[k][1] + ' · about ' + mins(m) + '</small></div>'; }
  function withMins(html, x) { return x.mins ? html.replace('<article class="aud-feed-item', '<article data-mins="' + x.mins + '" class="aud-feed-item') : html; }
  /* See why carries the time it takes; requests get a See why too */
  document.addEventListener('click', function (e) {
    var rb = e.target.closest && e.target.closest('[data-v-rwhy]');
    if (rb) { e.preventDefault(); var r = requests().filter(function (x) { return x.id === rb.getAttribute('data-v-rwhy'); })[0]; if (r && window.MojoSeeWhy) { var f = rqFrom(r), to = rqTo(r), i = initiative(r.initiative); window.MojoSeeWhy.open({ title: r.title, reason: r.body, source: 'Asked by ' + f.name + ' for ' + (i ? i.name : 'this initiative') + ', due ' + dueText(rqDue(r)), triggerType: 'Mojo Brain', triggerReason: first(f.name) + ' asked ' + (to.id === me().id ? 'you' : first(to.name)) + ' for this', nextStep: to.id === me().id ? 'Accept it, suggest another date, or decline' : 'Nudge ' + first(to.name) + ' if it’s holding things up' }, rb); } }
    var b = e.target.closest && e.target.closest('.mojo-see-why');
    if (!b) return;
    setTimeout(function () { var card = b.closest('[data-mins]'), ans = b.parentElement && b.parentElement.nextElementSibling; if (!card || !ans || !ans.classList.contains('mojo-why-answer') || $('.v-why-time', ans)) return; var dl = $('dl', ans); if (dl) dl.insertAdjacentHTML('beforeend', '<dt class="v-why-time">Your time</dt><dd>About ' + mins(+card.getAttribute('data-mins')) + '</dd>'); }, 30);
  }, false);
  function queuePage(tab, filt) {
    filt = filt || {};
    var items = queueItems(filt), sum = queueSummary(items), base = HOME + '#feed';
    var waitDec = openDecisions(function (d) { return !mine(d) && (!filt.i || d.initiative === filt.i); }), waitReq = requests(function (r) { return rqFrom(r).id === me().id && (!filt.i || r.initiative === filt.i); });
    var lead = me().seats.indexOf('cmo') > -1 || me().id === org().lead;
    var tabs = [['you', 'For you', items.length], ['waiting', 'Waiting on others', waitReq.length + (lead ? waitDec.length : 0)]].concat(lead && people().length > 2 ? [['team', 'Team', 0]] : []).concat([['done', 'Done', 0]]);
    var h = '<div class="mojo-feed-rail"><nav class="aud-feed-tabs" aria-label="Feed sections">' + tabs.map(function (t) { return '<a href="' + base + '/' + t[0] + qs(filt) + '"' + (tab === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + (t[2] ? ' <span class="v-count">' + t[2] + '</span>' : '') + '</a>'; }).join('') + '</nav></div>';
    var title = tab === 'waiting' ? 'Waiting on others' : tab === 'team' ? 'What’s on each person’s plate' : tab === 'done' ? 'Done' : 'Your feed';
    var sub = tab === 'waiting' ? 'What you asked for, and decisions sitting with teammates. Nudge anyone holding you up.' : tab === 'team' ? 'How much is on each person’s plate, and anything overdue.' : tab === 'done' ? 'What you finished, and what Mojo did on its own.' : (sum.text || '');
    h += '<div class="aud-section-head aud-feed-head"><div><h2>' + esc(title) + '</h2><p>' + esc(sub) + '</p></div>' + (tab !== 'team' ? feedFilters(tab, filt) : '') + '</div><div class="aud-feed v-queue">';
    if (tab === 'you') {
      if (lens() === 'ops') { var ow = []; Object.keys(OPS_AREA).forEach(function (k) { OPS_AREA[k].forEach(function (r) { if (r[0] === 'warn') ow.push([k, r]); }); }); h += '<section class="vpp-card vopc vopc-feed"><h3 class="v-sub-h">Ops checks across every area <small>' + ow.length + ' need a look. Mojo fixes what it’s sure about and lists the rest here.</small><a href="' + HOME + '#w/ops">Data health →</a></h3>' + ow.slice(0, 5).map(function (x) { var r = x[1]; return '<div class="vopc-r"><i class="warn"></i><span><small>' + esc(D.spaces[x[0]].label) + '</small>' + esc(r[1]) + '</span><a href="' + HOME + r[3] + '">' + esc(r[2]) + ' →</a></div>'; }).join('') + (ow.length > 5 ? '<a class="vopc-more" href="' + HOME + '#w/ops">' + (ow.length - 5) + ' more in Data health →</a>' : '') + '</section>'; }
      if (!items.length) h += '<div class="v-clear"><span class="v-clear-ic">' + I.check + '</span><strong>You’re clear.</strong><p>Mojo is running everything else inside your rules.' + (nextDue() ? ' Next thing due: ' + esc(nextDue()) + '.' : '') + '</p></div>';
      ['decide', 'do', 'review'].forEach(function (k) {
        var list = items.filter(function (x) { return x.kind === k; }); if (!list.length) return;
        h += '<section class="v-qsec">' + kindHead(k, list) + list.map(function (x) { return x.r ? requestCard(x.r, 'you') : withMins(decisionCard(x.d), x); }).join('') + '</section>';
      });
      var fy = fyisForMe().filter(function (f) { return !filt.i || f.initiative === filt.i; });
      if (fy.length) h += '<details class="v-fyi"><summary><b>FYI</b><span class="v-count">' + fy.length + '</span><small>Worth knowing, nothing to do</small>' + I.chev + '</summary><ul>' + fy.map(function (f) { var n = (D.fyis || []).indexOf(f); return '<li><span class="v-nav-dot" style="background:' + hue(f.initiative) + '"></span><span>' + esc(f.text) + '</span><a href="' + HOME + '#i/' + f.initiative + '">' + esc(initiative(f.initiative).name) + '</a><button type="button" data-fyi="' + n + '" aria-label="Dismiss">×</button></li>'; }).join('') + '</ul></details>';
    } else if (tab === 'waiting') {
      if (waitReq.length) h += '<section class="v-qsec"><div class="v-qh"><b>Your requests</b><span class="v-count">' + waitReq.length + '</span><small>What you asked teammates for</small></div>' + waitReq.map(function (r) { return requestCard(r, 'waiting'); }).join('') + '</section>';
      if (waitDec.length) h += '<section class="v-qsec"><div class="v-qh"><b>Decisions with teammates</b><span class="v-count">' + waitDec.length + '</span><small>Holding up shared work</small></div>' + waitDec.map(decisionCard).join('') + '</section>';
      if (!waitReq.length && !waitDec.length) h += '<div class="v-clear"><strong>No one is holding you up.</strong></div>';
    } else if (tab === 'team') {
      h += '<div class="vq-team">' + people().map(function (p) {
        var ds = D.decisions.filter(function (d) { return isOpen(d) && routeTo(d.seat, d.initiative).id === p.id; }), rs = requests(function (r) { return rqTo(r).id === p.id; });
        var c = { decide: 0, 'do': rs.length, review: 0 }, m = rs.reduce(function (s2, r) { return s2 + r.mins; }, 0), late = rs.filter(function (r) { return day(rqDue(r)) < TODAY; }).length;
        ds.forEach(function (d) { c[d.kind || 'decide']++; m += d.mins || 5; });
        var n = ds.length + rs.length, load = m >= 180 ? 'heavy' : m >= 60 ? 'busy' : 'light';
        return '<div class="v-team-r">' + av(p, 'sm') + '<span class="v-team-n"><b>' + esc(p.name) + (p.id === me().id ? ' (you)' : '') + ' <small>' + esc(p.title) + '</small></b><span class="v-team-c">' + ['decide', 'do', 'review'].map(function (k) { return '<span' + (c[k] ? '' : ' class="z"') + '><b>' + c[k] + '</b> ' + QKINDS[k][0].toLowerCase() + '</span>'; }).join('') + '</span><span class="v-team-load l-' + load + '"><i style="width:' + Math.min(100, m / 240 * 100) + '%"></i></span></span><span class="v-team-m">' + (n ? 'about ' + mins(m) : 'clear') + (late ? ' · <em>' + late + ' overdue</em>' : '') + '</span>' + (n && p.id !== me().id ? '<button type="button" class="vt-btn" data-nudge="' + p.id + '">Nudge</button>' : '<span></span>') + '</div>';
      }).join('') + '</div><p class="v-team-note">Load counts open decisions and requests, at Mojo’s time estimates. Over about 3 hours shows as heavy.</p>';
    } else {
      var done = Object.keys(S.resolved).map(decision).filter(function (d) { return d && (!filt.i || d.initiative === filt.i); });
      var rqDone = (D.requests || []).filter(function (r) { return rqState(r).st === 'done' && rqTo(r).id === me().id; });
      var rec = D.receipts.filter(function (r) { return routeTo(r.seat, r.initiative).id === me().id && (!filt.i || r.initiative === filt.i); });
      h += done.map(function (d) { return receiptCard(d.type, 'Approved', d.title, initiative(d.initiative), d.ws); }).join('') + rqDone.map(function (r) { return receiptCard('Request', 'Done', r.title, initiative(r.initiative), r.ws); }).join('') + rec.map(function (r) { return receiptCard(r.type, 'Done by Mojo', r.title, initiative(r.initiative), r.ws); }).join('');
      if (!done.length && !rec.length && !rqDone.length) h += '<div class="aud-feed-empty"><strong>Nothing yet.</strong></div>';
    }
    return h + '</div>';
  }
  function wireQueue() {
    $$('[data-v-req]').forEach(function (card) {
      var r = (D.requests || []).filter(function (x) { return x.id === card.getAttribute('data-v-req'); })[0]; if (!r) return;
      $$('[data-v-rdo]', card).forEach(function (b) { b.addEventListener('click', function () {
        var a = b.getAttribute('data-v-rdo'), st = (S.rq = S.rq || {}), from = rqFrom(r);
        if (a === 'accept') { st[r.id] = { st: 'accepted' }; chatSay('Accepted. I told ' + esc(first(from.name)) + ' it’s on your list for ' + esc(fmtDate(r.due)) + '.'); }
        if (a === 'done') { st[r.id] = { st: 'done' }; chatSay('Marked done. ' + esc(first(from.name)) + ' has it now.'); }
        if (a === 'decline') { st[r.id] = { st: 'declined' }; chatSay('Declined. I let ' + esc(first(from.name)) + ' know and offered to draft it myself.'); }
        if (a === 'move') { var nd = isoDay(day(r.due) + 3 * 864e5); st[r.id] = { st: 'moved', due: nd }; chatSay('I asked ' + esc(first(from.name)) + ' if ' + esc(fmtDate(nd)) + ' works instead. It’s on your list for that day.'); }
        save(); dirty = true; render();
      }); });
      var nb = $('[data-v-rnudge]', card); if (nb) nb.addEventListener('click', function () { nb.outerHTML = '<span class="v-nudged">✓ Nudged ' + esc(first(rqTo(r).name)) + ' in Slack</span>'; });
    });
    $$('[data-fyi]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); S.fyiDone = S.fyiDone || {}; S.fyiDone[b.getAttribute('data-fyi')] = 1; save(); b.closest('li').remove(); var c = $('.v-fyi .v-count'); if (c) c.textContent = $$('.v-fyi li').length; }); });
    $$('.vq-team [data-nudge]').forEach(function (b) { b.addEventListener('click', function () { var p = person(b.getAttribute('data-nudge')); b.textContent = 'Nudged'; b.disabled = true; chatSay('I nudged <b>' + esc(first(p.name)) + '</b> in Slack with a link to their feed.'); }); });
  }
  function feedFilters(tab, filt) {
    var i = filt.i ? initiative(filt.i) : null, w = filt.ws ? D.spaces[filt.ws] : null;
    return '<div class="v-fdrops"><button type="button" class="v-fdrop' + (i ? ' on' : '') + '" data-fdrop="i">' + (i ? '<span class="v-nav-dot" style="background:' + hue(i.id) + '"></span>' + esc(i.name) : 'All initiatives') + I.chev + '</button><button type="button" class="v-fdrop' + (w ? ' on' : '') + '" data-fdrop="ws">' + (w ? esc(w.label) : 'All workspaces') + I.chev + '</button>' + (i || w ? '<a class="v-fclear" href="' + HOME + '#feed/' + tab + '">Clear</a>' : '') + '</div>';
  }
  function wireFeedFilters(tab) {
    var filt = route().q;
    $$('[data-fdrop]').forEach(function (b) { b.addEventListener('click', function () {
      var k = b.getAttribute('data-fdrop'), opts;
      if (k === 'i') opts = [[null, 'All initiatives', null]].concat(initiatives().map(function (i) { return [i.id, i.name, hue(i.id), openDecisions(function (d) { return d.initiative === i.id; }).length]; }));
      else opts = [[null, 'All workspaces', null]].concat(Object.keys(SPACE_WS).map(function (s2) { return [s2, D.spaces[s2].label, null, openDecisions(function (d) { return SPACE_WS[s2].indexOf(d.ws) > -1; }).length]; }));
      openPop(b, '<div class="v-fopts">' + opts.map(function (o) { var f = { i: filt.i, ws: filt.ws }; f[k] = o[0]; var on = (filt[k] || null) === o[0]; return '<a class="v-fopt' + (on ? ' on' : '') + '" href="' + HOME + '#feed/' + tab + qs(f) + '">' + (o[2] ? '<span class="v-nav-dot" style="background:' + o[2] + '"></span>' : '') + '<span>' + esc(o[1]) + '</span>' + (o[3] ? '<em>' + o[3] + '</em>' : '') + (on ? '<b>✓</b>' : '') + '</a>'; }).join('') + '</div>', 260);
      $$('.vg-pop .v-fopt').forEach(function (a) { a.addEventListener('click', function () { closePop(true); }); });
    }); });
  }
  function receiptCard(type, by, title, i, w) {
    return '<article class="aud-feed-item aud-receipt-row"><div class="aud-feed-main"><div class="aud-feed-meta"><span class="aud-feed-type">' + esc(type) + '</span><span class="aud-feed-byline">' + esc(by) + ' · ' + esc(i.name) + '</span></div><h3><a class="aud-feed-title" href="' + HOME + '#i/' + i.id + '">' + esc(title) + '</a></h3><div class="aud-feed-actions"><a href="' + ws(w).href + '">Open in ' + esc(ws(w).label) + ' →</a></div></div></article>';
  }
  function renderFeed(tab) {
    $('.wtitle').innerHTML = '<span class="v-cur">Feed</span>';
    document.title = 'Feed · Mojo';
    if (tab === 'team' && !(me().seats.indexOf('cmo') > -1 || me().id === org().lead)) tab = 'you';
    $('#v-tabs').innerHTML = '';
    $('#v-root').innerHTML = queuePage(tab === 'team' || tab === 'waiting' || tab === 'done' ? tab : 'you', route().q);
    wireFeedFilters(tab || 'you'); wireQueue();
  }

  /* ---------- Workspaces: the v2 apps inside the Vision shell ---------- */
  var SPACE_CSS = 'html body .mcp-structure-label,html body .mg-drag-handle,html body .mg-pool-columns,html body .mg-pool-columns *,html body [class*="mg-"] span,html body .mcp-col-head span,html body [class*=group-head] span{text-transform:none!important;letter-spacing:0!important;font-weight:600!important;font-size:12px!important;color:#7a64b0!important}html body .ml-area{text-transform:none!important;letter-spacing:0!important;background:none!important;padding:0!important;font:600 12px Inter,sans-serif!important;color:#5b3fa0!important}.rail,.topbar,.chatpane,.mojo-companion,.v2-mark,.mojo-nav-flyout{display:none!important}' +
    '[data-tip],.mpa-drift,.mpa-did,.mpe-chlist small,.mpa-ch-pending,.pd-tip,.map-info,.mce-picked,.dbo-tip,.dba-table thead th span[data-tip]{cursor:inherit!important}a[data-tip],button[data-tip]{cursor:pointer!important}' +
    'html body .modulenav .mojo-create-cta,html body .modulenav .aud-create-cta{margin-left:auto!important;margin-right:0!important;background:#fff!important;color:#4e3590!important;border:1px solid #dcd2e6!important;box-shadow:none!important}' +
    'html body .modulenav .mojo-create-cta:hover,html body .modulenav .aud-create-cta:hover{background:#f8f5fb!important;border-color:#c7b6d9!important;color:#4e3590!important}' +
    'html body .modulenav .mojo-create-cta svg,html body .modulenav .mojo-create-cta svg *{color:#4e3590!important;stroke:#4e3590!important;fill:none!important}' +
    'body{background:#fff!important}.app{display:block!important;grid-template-columns:none!important;height:100vh!important}' +
    '.work{width:auto!important;max-width:none!important;margin:0!important;border-radius:0!important;box-shadow:none!important;height:100vh!important}' +
    '.panes{grid-template-columns:minmax(0,1fr)!important}.ms-connected{display:none!important}' +
    '.modulenav a[href="#feed"],.modulenav a[href$="#feed-insights"]{display:none!important}';
  /* Any link inside an embedded original page becomes the matching Vision page, so the nav, header and tabs always match what's on screen. Returns null to let the page handle it itself. */
  function v2Route(href, id, sub) {
    if (!href || /^(https?:|mailto:|javascript:)/.test(href) || /\.(pptx|pdf|csv|xlsx)(\?|#|$)/.test(href)) return null;
    var enc = function (u) { return 'p=' + encodeURIComponent(u); };
    var file = href.split(/[?#]/)[0], here = sub || '';
    if (!file) { if (/^#best-practices/.test(href)) return '#w/rules'; if (/^#feed/.test(href)) return '#feed/you?ws=' + id; return null; }
    var t = null;
    if (/^(Home|FirstRun)\.html$/.test(file)) t = ['plan'];
    else if (file === 'HomeSystem.html') t = /#feed/.test(href) && id !== 'company' ? ['feed/you'] : ['w', 'campaigns', ''];
    else if (file === 'Strategy.html') t = ['w', 'campaigns', 'plan'];
    else if (file === 'CampaignLifecycle.html') t = ['w', 'campaigns', /view=optimize/.test(href) ? 'optimize' : 'build'];
    else if (file === 'Portfolio.html') t = id === 'pipeline' ? ['w', 'pipeline', 'results', 'review'] : ['w', 'campaigns', 'report'];
    else if (file === 'Creatives.html') t = ['w', 'content', 'build'];
    else if (file === 'AppWorkspace.html') { var hk = /#build/.test(href) ? 'build' : /#strategy/.test(href) ? 'improve' : ''; t = /app=aeo/.test(href) ? ['w', 'aeo', hk] : /app=audience/.test(href) ? ['w', 'audiences', hk] : null; }
    else if (file === 'BestPractices.html') t = ['w', 'rules', ''];
    else if (file === 'Company.html') t = ['w', 'company', ''];
    else if (file === 'Connections.html') t = ['w', 'connections', ''];
    else if (file === 'Settings.html') t = ['w', 'settings', ''];
    if (!t) return null;
    if (t[0] !== 'w') return '#' + t[0];
    if (t[1] === id && t[2] === here && (t[3] || '') === (route().q.s || '')) return null;
    if (t[1] === id && t[2] === here && file === 'AppWorkspace.html') return null;
    return '#w/' + t[1] + (t[2] ? '/' + t[2] : '') + '?' + (t[3] ? 's=' + t[3] + '&' : '') + (/#feed/.test(href) || file === 'HomeSystem.html' ? '' : enc(href));
  }
  function wsScope(id, fromI) { var tb = route().b; return SPACE_WS[id] ? scopeBar({ fromI: fromI || null, noRange: tb === 'optimize', note: tb === 'optimize' ? 'What’s waiting is always as of today.' : fromI ? '' : 'Pick one initiative to narrow everything on this page.' }) : ''; }
  function renderSpace(id, sub) {
    if (sub == null) sub = route().b;
    var sp = D.spaces[id];
    var set = SPACE_WS[id], chipH = '';
    if (set) {
      var mineN = openDecisions(function (d) { return set.indexOf(d.ws) >= 0 && mine(d); }).length, teamN = openDecisions(function (d) { return set.indexOf(d.ws) >= 0 && !mine(d); }).length;
      if (mineN) chipH = '<a class="v-needchip" href="' + HOME + '#feed/you?ws=' + id + '"><b>' + mineN + '</b> need' + (mineN === 1 ? 's' : '') + ' you →</a>';
      else if (teamN) chipH = '<a class="v-needchip team" href="' + HOME + '#feed/team?ws=' + id + '">' + teamN + ' with your team →</a>';
    }
    var q = route().q, fromI = q.from ? initiative(q.from) : null;
    wireGo();
    var par = sp.parent ? D.spaces[sp.parent] : null;
    $('.wtitle').innerHTML = zoomBar([['Q1 2027', '#plan']].concat(fromI ? [[fromI.name, '#i/' + fromI.id]] : []).concat(par ? [[par.label, '#w/' + sp.parent + (fromI ? '?from=' + fromI.id : '')]] : []).concat([[sp.label, null, fromI ? '' : 'All initiatives']]), chipH);
    document.title = sp.label + ' · Mojo';
    $('#v-tabs').innerHTML = '';
    var root = $('#v-root');
    document.body.classList.remove('v-hastabs');
    /* Ops is a workspace: data health, and lead routing with the handoffs it feeds */
    if (id === 'ops') { $('.wtitle').innerHTML = zoomBar([['Q1 2027', '#plan'], ['Ops', null, 'All initiatives']]); document.body.classList.add('v-hastabs'); setTabs([[HOME + '#w/ops', 'main', 'Data health'], [HOME + '#w/ops/routing', 'routing', 'Lead routing and handoffs'], [HOME + '#w/ops/jobs', 'jobs', 'Who does what'], [HOME + '#w/ops/activity', 'activity', 'Activity'], [HOME + '#w/ops/rules', 'rules', 'Routines and rules']], ['routing', 'rules', 'jobs', 'activity'].indexOf(sub) > -1 ? sub : 'main'); document.body.classList.remove('v-spacepage'); document.body.classList.add('v-nativespace'); root.innerHTML = sub === 'routing' ? routingView(q) : sub === 'rules' ? adRoutines() : sub === 'jobs' ? jobsPage() : sub === 'activity' ? activityPage() : opsPage(); wireOps(root); wireAccounts(root); if (sub === 'routing') wireRouting(root); if (sub === 'jobs') wireJobs(root); if (sub === 'activity') { wireFacets(root); wireActivity(root); } wireFb(root); return; }
    if (['company', 'connections', 'rules', 'settings', 'audit', 'import'].indexOf(id) > -1) { $('.wtitle').innerHTML = '<span class="v-cur">Settings</span>'; document.body.classList.add('v-hastabs'); setTabs([[HOME + '#w/company', 'company', 'Company'], [HOME + '#w/connections', 'connections', 'Connected tools'], [HOME + '#w/rules', 'rules', 'Rules'], [HOME + '#w/audit', 'audit', 'Audit log'], [HOME + '#w/import', 'import', 'Bring campaigns in']], id === 'settings' ? 'rules' : id); }
    if (id === 'company' || id === 'connections' || id === 'rules' || id === 'settings') { document.body.classList.remove('v-spacepage'); document.body.classList.add('v-nativespace'); root.innerHTML = id === 'company' ? companyPage() : id === 'connections' ? connectionsPage() : rulesPage(); wireSettings(root); return; }
    if (id === 'ops' || id === 'audit') { document.body.classList.remove('v-spacepage'); document.body.classList.add('v-nativespace'); root.innerHTML = id === 'ops' ? opsPage() : auditPage(); wireOps(root); return; }
    if (id === 'team' || id === 'competitors' || id === 'inbound') { document.body.classList.remove('v-spacepage'); document.body.classList.add('v-nativespace'); root.innerHTML = id === 'team' ? agentsPage() : id === 'competitors' ? competitorsPage() : inboundPage(); wireAgents(root); return; }
    if (id === 'canvases') { document.body.classList.remove('v-spacepage'); document.body.classList.add('v-nativespace'); root.innerHTML = canvasesPage(q); wireCanvases(root); return; }
    if (id === 'import') { document.body.classList.remove('v-spacepage'); document.body.classList.add('v-nativespace'); root.innerHTML = importPage(); wireImport(root); return; }
    /* Every workspace: Overview (this week) · Build (make and launch) · Improve (fix) · Results (what's working). Old tab names still resolve. */
    if ((id === 'campaigns' && sub === 'ads') || (id === 'media' && sub === 'list')) { location.replace(HOME + '#w/campaigns?type=ad' + (q.ch ? '&ch=' + q.ch : '') + (q.from ? '&from=' + q.from : '')); return; }
    if (id === 'pipeline' && !sub) { location.replace(HOME + '#w/pipeline/path' + (q.from ? '?from=' + q.from : '')); return; }
    if (id === 'content' && !sub && !q.go) { location.replace(HOME + '#w/content/library' + (q.from ? '?from=' + q.from : '')); return; }
    if (id === 'pipeline' && sub === 'handoffs') { location.replace(HOME + '#w/ops/routing'); return; }
    if ((id === 'media' && sub === 'routines') || id === 'routines-rules') { location.replace(HOME + '#w/ops/rules'); return; }
    if (id === 'media' && sub === 'build') { location.replace(HOME + '#w/campaigns/build'); return; }
    var ALIAS = { 'campaigns/results': ['report'], 'campaigns/improve': ['optimize'], 'pipeline/review': ['results', 'review'] };
    if (id === 'campaigns' && sub === 'build' && q.s === 'ideas') { sub = 'plan'; delete q.s; }
    if (id === 'campaigns' && sub === 'results') { sub = 'report'; if (q.s === 'report') delete q.s; }
    /* Campaigns keeps the old app's lifecycle tabs (Plan · Build · Live · Results). Each tab says what Mojo did and the next step. */
    if (id === 'campaigns' && sub !== 'c') {
      var cfq = q.from ? '?from=' + q.from : '', cfa = q.from ? '&from=' + q.from : '';
      if (sub === 'optimize') { location.replace(HOME + '#w/campaigns?st=needs' + cfa); return; }
      if (!sub && (q.st === 'suggested' || q.st === 'none')) { location.replace(HOME + '#w/campaigns/plan' + cfq); return; }
      if (!sub && (q.st === 'building' || q.st === 'ready')) { location.replace(HOME + '#w/campaigns/build?s=' + (q.st === 'ready' ? 'ready' : 'progress') + cfa); return; }
      var ctab = sub === 'plan' ? 'plan' : sub === 'build' ? 'build' : sub === 'report' ? 'res' : 'live';
      document.body.classList.remove('v-spacepage'); document.body.classList.add('v-nativespace', 'v-hastabs');
      setTabs([[HOME + '#w/campaigns/plan' + cfq, 'plan', 'Plan'], [HOME + '#w/campaigns/build' + cfq, 'build', 'Build'], [HOME + '#w/campaigns' + cfq, 'live', 'Live'], [HOME + '#w/campaigns/report' + cfq, 'res', 'Results']], ctab, '<span class="vcs-right"><button type="button" class="vcs-bp" onclick="location.hash=\'#w/rules\'">Best practices</button><button type="button" class="mojo-create-cta aud-create-cta" onclick="location.hash=\'#w/campaigns/build?create=1\'">' + I.plus + 'Create new campaign</button></span>');
      root.innerHTML = ctab === 'plan' ? campPlan(q) : ctab === 'build' ? (q.e ? nurtureEditor(q) : campaignBuild(q)) : ctab === 'res' ? campResultsPage(q) : campAll(q);
      if (ctab === 'live') { wireFacets(root); wireCampAll(root); } else wireNativeTabs(root, q);
      wireLift(root);
      return;
    }
    var al = ALIAS[id + '/' + (sub || '')]; if (al) { sub = al[0]; if (al[1]) q.s = al[1]; }
    if (id === 'content' && q.go) sub = /^a-/.test(q.go) ? 'results' : 'build';
    var AUD = 'AppWorkspace.html?app=audience-builder', AEO = 'AppWorkspace.html?app=aeo';
    var TABS = {
      audiences: [['', 'Overview', null], ['accounts', 'Accounts', null], ['build', 'Build', null], ['improve', 'Optimize', null], ['results', 'Results', null]],
      content: [['library', 'All content', null], ['build', 'Build', null], ['improve', 'Optimize', null], ['results', 'Results', null]],
      campaigns: [['', 'Overview', null], ['plan', 'Plan', null], ['build', 'Build', null], ['ads', 'Ad campaigns', null], ['optimize', 'Optimize', null], ['report', 'Results', null, [['', 'Summary', null], ['lift', 'What really works', null], ['impact', 'Impact', null], ['delivery', 'Delivery', null], ['quarter', 'Quarterly review', null]]]],
      media: [['', 'Overview', null], ['list', 'Ad campaigns', null], ['build', 'Build', null], ['improve', 'Optimize', null], ['results', 'Results', null], ['routines', 'Routines and rules', null]],
      aeo: [['', 'Buyer questions', null], ['build', 'Build', null], ['improve', 'Optimize', null], ['results', 'Results', null]],
      pipeline: [['path', 'Path to sales', null], ['improve', 'Optimize', null], ['results', 'Results', null]]
    }, tabs = TABS[id], cur = null, tabSrc = null, subNav = '', curSub = null;
    var audN = id === 'audiences' && q.n ? audByslug(q.n) : null;
    var adN = id === 'media' && (sub === 'ad') && q.c ? adBy(q.c) : null, cpN = id === 'campaigns' && sub === 'c' && q.c ? campBy(q.c) : null, ciN = id === 'content' && sub === 'item' && q.a ? assetBy(q.a) : null, aqN = id === 'aeo' && sub === 'q' && q.q ? aeoQBy(q.q) : null;
    if (aqN) { tabs = [['q', 'Overview', null], ['q?s=sales', 'Sales handoff', null]]; }
    if (ciN) { tabs = [['item', 'Overview', null], ['item?s=sales', 'Sales handoff', null]]; }
    if (cpN) { tabs = [['c', 'Overview', null], ['c?s=steps', 'Steps', null], ['c?s=sales', 'Sales handoff', null]]; }
    if (adN) { tabs = [['ad', 'Overview', null], ['ad?s=creatives', 'Creatives', null], ['ad?s=results', 'Results', null], ['ad?s=optimize', 'Optimize', null]]; }
    if (audN) { tabs = [['list', 'Overview', null], ['accounts', 'Accounts', null], ['build', 'Build', null], ['results', 'Results', null]]; if (!sub) sub = 'list'; }
    if (tabs) {
      cur = tabs.filter(function (t) { return t[0] === (adN || cpN || ciN || aqN ? (adN ? 'ad' : cpN ? 'c' : ciN ? 'item' : 'q') + (q.s ? '?s=' + q.s : '') : (sub || '')); })[0] || tabs[0];
      var CTA = { audiences: ['Create new audience', '#w/audiences/build'], content: ['Add content', '#w/content/build'], campaigns: ['Create new campaign', '#w/campaigns/build?create=1'] }[id];
      var cta = CTA ? '<button type="button" class="mojo-create-cta aud-create-cta" onclick="location.hash=\'' + CTA[1] + '\'">' + I.plus + CTA[0] + '</button>' : '';
      document.body.classList.add('v-hastabs');
      var fq = audN ? '?n=' + q.n : q.from ? '?from=' + q.from : '';
      setTabs(tabs.map(function (t) { return [HOME + '#w/' + id + (t[0] ? '/' + t[0] : '') + (adN || cpN ? (t[0].indexOf('?') > -1 ? '&' : '?') + 'c=' + q.c : ciN ? (t[0].indexOf('?') > -1 ? '&' : '?') + 'a=' + q.a : aqN ? (t[0].indexOf('?') > -1 ? '&' : '?') + 'q=' + q.q : fq), t[0] || 'main', t[1]]; }), cur[0] || 'main', cta);
      if (cur[3]) {
        curSub = cur[3].filter(function (x) { return x[0] === (q.s || ''); })[0] || cur[3][0];
        subNav = '<nav class="v-subnav" aria-label="' + esc(cur[1]) + ' views">' + cur[3].map(function (x) { return '<a href="' + HOME + '#w/' + id + '/' + cur[0] + (x[0] ? '?s=' + x[0] + (q.from ? '&from=' + q.from : '') : fq) + '"' + (x === curSub ? ' aria-current="page"' : '') + '>' + esc(x[1]) + '</a>'; }).join('') + '</nav>';
      }
      /* Ad campaigns live inside Campaigns: same tab bar, with their own views underneath */
      if (id === 'media' && !adN) {
        var MS = [['', 'Spend and pacing'], ['improve', 'Optimize'], ['results', 'Results']];
        setTabs([['plan', 'Plan'], ['build', 'Build'], ['', 'Live'], ['report', 'Results']].map(function (t) { return [HOME + '#w/campaigns' + (t[0] ? '/' + t[0] : '') + fq, t[0] || 'live', t[1]]; }), 'live', '<button type="button" class="mojo-create-cta aud-create-cta" onclick="location.hash=\'#w/campaigns/build?create=1\'">' + I.plus + 'Create new campaign</button>');
        subNav = '<nav class="v-subnav" aria-label="Ad campaign views">' + MS.map(function (x) { return '<a href="' + HOME + '#w/media' + (x[0] ? '/' + x[0] : '') + fq + '"' + ((sub || '') === x[0] ? ' aria-current="page"' : '') + '>' + x[1] + '</a>'; }).join('') + '</nav>';
      }
      var want = curSub ? curSub[2] : cur[2];
      tabSrc = want ? (q.p && q.p.split(/[?#]/)[0] === want.split(/[?#]/)[0] ? q.p : id === 'content' && q.go ? goUrl('content', q.go) : (id === 'audiences' || id === 'aeo') && q.go && !cur[0] ? goUrl(id, q.go) : want) : null;
    }
    if (tabs && !tabSrc && !(id === 'campaigns' && !cur[0])) {
      document.body.classList.remove('v-spacepage'); document.body.classList.add('v-nativespace');
      root.innerHTML = (adN || cpN || audN || ciN || aqN || (id === 'pipeline' && cur[0] === 'path') ? '' : wsScope(id, fromI)) + subNav + (!cur[0] ? opsChecks(id) : '') + nativeTab(id, adN ? 'ad' : cpN ? 'c' : ciN ? 'item' : aqN ? 'q' : cur[0], q); if (adN) { crumb3(adN[1], '#w/media/list', 'Ad campaigns', adN[0]); wireAds(root); } wireFacets(root); wireAudZoom(root); if (cpN) crumb3(cpN.i.id, '#w/campaigns', 'Campaigns', cpN.p.name); if (ciN) crumb3(ciN.i.id, '#w/content', 'Content', ciN.it.name); if (aqN) crumb3(aqN.i.id, '#w/aeo', 'AEO', aqN.q[0]); if (id === 'media' && !adN) wireAds(root); if (audN && cur[0] !== 'list') $('.wtitle').innerHTML = '<a class="v-crumb" href="' + HOME + '#w/audiences">Audiences</a><span class="v-crumb-sep">/</span><a class="v-crumb" href="' + HOME + '#w/audiences/list?n=' + q.n + '">' + esc(audN[1][0]) + '</a><span class="v-crumb-sep">/</span><span class="v-cur">' + esc(cur[1]) + '</span>'; wireScope(root); if (cur[0] === "optimize" || (cur[0] === "improve" && (id === "audiences" || id === "aeo"))) wireCards(root); wireAccounts(root); wireNativeTabs(root, q);
      if (id === 'content') { wireContent(); if (q.go && /^a-/.test(q.go)) { try { history.replaceState(null, '', location.href.replace(/([?&])go=[^&]*&?/, '$1').replace(/[?&]$/, '')); } catch (e) {} } if (q.go && /^a-/.test(q.go)) setTimeout(function () { openAsset(q.go); var r0 = $('.vcp-tr[data-asset="' + q.go + '"]'); if (r0) r0.scrollIntoView({ block: 'center' }); }, 40); }
      wireLift(root);
      $$('[data-v-dec]', root).forEach(function (b) { b.addEventListener('click', function () { openDecisionPop(b, b.getAttribute('data-v-dec')); }); });
      $$('[data-progjump]', root).forEach(function (r0) { var go3 = function () { location.hash = r0.getAttribute('data-progjump'); }; r0.addEventListener('click', go3); r0.addEventListener('keydown', function (e) { if (e.key === 'Enter') go3(); }); });
      $$('[data-askcreative]', root).forEach(function (b) { b.addEventListener('click', function () { var who = routeTo('content', b.getAttribute('data-i')); b.outerHTML = '<span class="v-req-st">' + I.check + ' Asked ' + esc(first(who.name)) + '</span>'; chatSay('I sent <b>' + esc(first(who.name)) + '</b> a request for new creative, due in 3 days. It’s in their feed and in your Waiting on others.'); }); });
      return;
    }
    if (sp.native && !tabSrc) { document.body.classList.remove('v-spacepage'); document.body.classList.add('v-nativespace'); root.innerHTML = nativeSpace(id); if (id === 'campaigns' && !sub) root.insertAdjacentHTML('afterbegin', '<p class="vwsl">Every campaign, start to finish: email nurtures, events, webinars, sales plays and the LinkedIn, Google and Demandbase ad campaigns behind them. <a href="' + HOME + '#w/media/list">Ad campaigns →</a> <a href="' + HOME + '#w/campaigns/channels">Where they run →</a></p>'); if (lens() === 'ops' && !sub) root.insertAdjacentHTML('afterbegin', opsChecks(id));
      $$('[data-progjump]', root).forEach(function (r0) { var go2 = function () { var t2 = document.getElementById(r0.getAttribute('data-progjump')); if (t2) { t2.scrollIntoView({ block: 'center', behavior: 'smooth' }); t2.classList.remove('v-flash'); void t2.offsetWidth; t2.classList.add('v-flash'); } }; r0.addEventListener('click', go2); r0.addEventListener('keydown', function (e) { if (e.key === 'Enter') go2(); }); });
      if (q.go) setTimeout(function () { var t = document.getElementById('go-' + q.from + '-' + q.go) || $('[id$="-' + q.go + '"]'); if (t) { t.scrollIntoView({ block: 'center' }); t.classList.add('v-flash'); setTimeout(function () { t.classList.remove('v-flash'); }, 2400); } }, 60); $$('[data-v-dec]', root).forEach(function (b) { b.addEventListener('click', function () { openDecisionPop(b, b.getAttribute('data-v-dec')); }); }); return; }
    document.body.classList.remove('v-nativespace');
    var existing = $('iframe.v-space', root);
    var src = tabSrc || (q.p && q.p.split(/[?#]/)[0] === sp.url.split(/[?#]/)[0] ? q.p : goUrl(id, q.go));
    if (existing && existing.dataset.space === id && existing.dataset.src === src) return;
    root.innerHTML = wsScope(id, fromI) + subNav + '<iframe class="v-space' + (subNav ? ' has-sub' : '') + '" data-space="' + id + '" data-src="' + esc(src) + '" title="' + esc(sp.label) + '" src="' + esc(src) + '"></iframe>';
    var f = $('iframe.v-space', root); wireScope(root);
    f.addEventListener('load', function () {
      try {
        var doc = f.contentDocument; if (!doc) return;
        var st = doc.createElement('style'); st.textContent = SPACE_CSS; doc.head.appendChild(st);
        Array.prototype.forEach.call(doc.querySelectorAll('.modulenav a[href="#feed"],.modulenav a[href$="#feed-insights"],.mojo-practices-nav'), function (x) { x.remove(); });
        if (id === 'pipeline' || id === 'rules' || id === 'campaigns' || id === 'audiences' || id === 'aeo') Array.prototype.forEach.call(doc.querySelectorAll('.modulenav'), function (x) { x.style.display = 'none'; });
        if (id === 'audiences' || id === 'aeo') try { f.contentWindow.addEventListener('hashchange', function () { var hh = f.contentWindow.location.hash, k = /^#build/.test(hh) ? 'build' : /^#strategy/.test(hh) ? 'improve' : /^#dashboards/.test(hh) ? 'main' : null; if (k) $$('#v-tabs a').forEach(function (a) { var on = a.getAttribute('href').replace(/\?.*/, '').split('#w/' + id)[1].replace('/', '') === (k === 'main' ? '' : k); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); }); } catch (e3) {}
        if (id === 'aeo') { var ren = function () { Array.prototype.forEach.call(doc.querySelectorAll('a[href="#build"]'), function (a) { if (a.textContent.trim() === 'Content') a.textContent = 'Pages to fix'; }); }; ren(); try { new (f.contentWindow.MutationObserver)(ren).observe(doc.body, { childList: true, subtree: true }); } catch (e2) {} }
        if (id === 'campaigns' && q.create) setTimeout(function () { var c = doc.querySelector('.mojo-create-cta'); if (c) c.click(); }, 300);
        Array.prototype.forEach.call(doc.querySelectorAll('a,button'), function (x) { if (/^\s*Best Practices\s*$/i.test(x.textContent)) x.style.display = 'none'; });
        if (id === 'rules') Array.prototype.forEach.call(doc.querySelectorAll('h1'), function (h1) { if (/^best practices$/i.test(h1.textContent.trim())) h1.textContent = 'Rules'; });
        Array.prototype.forEach.call(doc.querySelectorAll('a,button'), function (x) { if (/^\s*All practices\s*/.test(x.textContent)) x.firstChild && (x.firstChild.textContent = x.firstChild.textContent.replace('All practices', 'All rules')); });
        if (id === 'company') Array.prototype.forEach.call(doc.querySelectorAll('h2'), function (h2) { if (/organizes campaigns/i.test(h2.textContent)) { var c = h2.closest('section') || h2.parentElement.parentElement; if (c) c.style.display = 'none'; } });
        setTimeout(function () { try { f.contentWindow.dispatchEvent(new Event('resize')); } catch (e2) {} }, 60);
        var chat = doc.getElementById('chatOn'); if (chat && chat.checked) { chat.checked = false; chat.dispatchEvent(new Event('change', { bubbles: true })); }
        doc.addEventListener('click', function (e) {
          var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
          var href = a.getAttribute('href') || '';
          var to = v2Route(href, id, sub);
          if (to) { e.preventDefault(); location.hash = to; }
        }, true);
      } catch (err) {}
    });
  }

  function progCards(programs) {
    return '<div class="v-programs v-programs2">' + programs.map(function (p) {
      var t = PT[p.type] || ['play', '#6147ad', SV('<circle cx="12" cy="12" r="7"/>')], isDate = /^[A-Z][a-z]{2} \d/.test(p.size), resDate = /^(Ships|Email \d|Dec|Jan|Feb|Mar)/.test(p.metric);
      return '<div class="v-prog2 v-go" style="--pc:' + t[1] + '"' + progAt(p.name) + '><div class="v-prog2-top"><span class="v-prog2-ic">' + t[2] + '</span><span class="v-prog2-type">' + esc(p.type) + '</span>' + statusChip(p.status) + '</div><b class="v-prog2-name">' + esc(p.name) + '</b><dl class="v-prog2-facts"><div><dt>' + (isDate ? RI.when : RI.who) + '</dt><dd>' + esc(p.size) + '</dd></div><div><dt>' + (resDate ? RI.when : RI.res) + '</dt><dd>' + esc(p.metric) + '</dd></div></dl><div class="v-prog2-via"><span>Runs on</span>' + (p.ch && p.ch.length ? logos(p.ch) : '<em>Mojo</em>') + '</div></div>';
    }).join('') + '</div>';
  }
  /* ---------- Content: what's working, what isn't, what's missing ---------- */
  var VERD = { working: ['Working', 'ok'], watch: ['Watch', 'warn'], not: ['Not working', 'bad'], notlive: ['Not live yet', 'idle'], 'new': ['Too early to tell', 'idle'] };
  var STAGES = ['Aware', 'Consider', 'Decide', 'Adopt'];
  function verdChip(v) { var x = VERD[v] || VERD.notlive; return '<span class="vcp-v v-' + x[1] + '">' + x[0] + '</span>'; }
  function allAssets() {
    var out = [];
    initiatives().forEach(function (i) { var c = assetsFor(i.id).content; if (!c || !c.items) return; c.items.forEach(function (it) { var p = (D.contentPerf || {})[it.name]; out.push({ i: i, it: it, p: p, key: 'a-' + slugify(it.name) }); }); });
    return out;
  }
  function pfmt(v, u) { if (v == null) return '—'; return u === '%' ? (v < 1 ? v.toFixed(2) : Math.round(v)) + '%' : Number(v).toLocaleString(); }
  function pdiff(p) { if (!p || p[1] == null || !p[2]) return ''; var d = Math.round((p[1] - p[2]) / p[2] * 100); return '<span class="vcp-d ' + (d >= 5 ? 'up' : d <= -5 ? 'down' : 'flat') + '">' + (d > 0 ? '+' : '') + d + '%</span>'; }
  function cspark(arr, w, hgt, bench) {
    if (!arr || arr.length < 2) return '<span class="vcp-nospark">—</span>';
    var mx = Math.max.apply(null, arr.concat(bench != null ? [bench] : [])), mn = Math.min.apply(null, arr.concat(bench != null ? [bench] : [])), r = (mx - mn) || 1;
    var pts = arr.map(function (v, k) { return (k / (arr.length - 1) * (w - 4) + 2).toFixed(1) + ',' + (hgt - 3 - (v - mn) / r * (hgt - 6)).toFixed(1); });
    var up = arr[arr.length - 1] >= arr[0], last = pts[pts.length - 1].split(',');
    var bl = bench != null ? '<line x1="2" x2="' + (w - 2) + '" y1="' + (hgt - 3 - (bench - mn) / r * (hgt - 6)).toFixed(1) + '" y2="' + (hgt - 3 - (bench - mn) / r * (hgt - 6)).toFixed(1) + '" class="b"/>' : '';
    return '<svg class="vcp-spark ' + (up ? 'up' : 'down') + '" viewBox="0 0 ' + w + ' ' + hgt + '" width="' + w + '" height="' + hgt + '" aria-hidden="true">' + bl + '<polyline points="' + pts.join(' ') + '"/><circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.5"/></svg>';
  }
  function kindIc(it) { return it.kind === 'ad' && it.img ? '<img class="vcp-thumb" src="' + it.img + '" alt="">' : '<span class="vcp-kic">' + (CI[KIND_CI[it.kind] || 'doc'] || '') + '</span>'; }
  function nativeContent(q, part) {
    var all = allAssets(), cf = S.cf = S.cf || { v: 'all', i: 'all', st: 'all' };
    var cnt = { working: 0, watch: 0, not: 0, notlive: 0, 'new': 0 }, pipe = 0, live = 0;
    all.forEach(function (a) { var v = a.p ? a.p[9] : 'notlive'; cnt[v]++; if (a.p) pipe += a.p[6]; if (a.it.status === 'live' || a.it.status === 'done') live++; });
    var h = '<div class="v-ns vcp">';
    if (part === 'results') h += '<div class="vcp-kpis">' + [['all', all.length, 'assets', live + ' live'], ['working', cnt.working, 'working', 'beating benchmark'], ['watch', cnt.watch, 'to watch', 'slipping or behind'], ['not', cnt.not, 'not working', 'fix or retire'], ['notlive', cnt.notlive + cnt['new'], 'not live yet', 'or too early']].map(function (k) {
      return '<button type="button" class="vcp-k k-' + k[0] + (cf.v === k[0] ? ' on' : '') + '" data-cf-v="' + k[0] + '"><b>' + k[1] + '</b><span>' + k[2] + '</span><small>' + k[3] + '</small></button>';
    }).join('') + '<div class="vcp-k vcp-k-pipe"><b>$' + (pipe / 1000).toFixed(1) + 'M</b><span>pipeline influenced</span><small>this quarter, by accounts that engaged</small></div></div>';
    var bad = all.filter(function (a) { return a.p && a.p[9] === 'not'; });
    if (part === 'improve' && bad.length) h += '<h3 class="v-sub-h vcp-h">Fix these first</h3><div class="vcp-fix">' + bad.map(function (a) {
      return '<article class="vcp-fixc" data-asset="' + a.key + '" tabindex="0" role="button">' + kindIc(a.it) + '<div><span class="vcp-fixk"><span class="v-nav-dot" style="background:' + hue(a.i.id) + '"></span>' + esc(a.i.name) + '</span><b>' + esc(a.it.name) + '</b><p>' + esc(a.p[10]) + '</p><p class="vcp-next"><em>Mojo suggests</em> ' + esc(a.p[11]) + '</p></div><span class="vcp-fixm"><b>' + pfmt(a.p[1], a.p[3]) + '</b><small>' + esc(a.p[0]) + '</small>' + pdiff(a.p) + '</span></article>';
    }).join('') + '</div>';
    var inits = initiatives();
    if (part === 'results') h += '<div class="vcp-bar"><h3 class="v-sub-h vcp-h">Every asset</h3><div class="vcp-filters"><select data-cf-i aria-label="Initiative"><option value="all">All initiatives</option>' + inits.map(function (i) { return '<option value="' + i.id + '"' + (cf.i === i.id ? ' selected' : '') + '>' + esc(i.name) + '</option>'; }).join('') + '</select><select data-cf-st aria-label="Buying stage"><option value="all">Every stage</option>' + STAGES.map(function (s2) { return '<option' + (cf.st === s2 ? ' selected' : '') + '>' + s2 + '</option>'; }).join('') + '</select></div></div>';
    var rows = all.filter(function (a) { var v = a.p ? a.p[9] : 'notlive'; return (cf.v === 'all' || v === cf.v || (cf.v === 'notlive' && v === 'new')) && (cf.i === 'all' || a.i.id === cf.i) && (cf.st === 'all' || (a.p && a.p[7] === cf.st)); });
    var order = { not: 0, watch: 1, working: 2, 'new': 3, notlive: 4 };
    rows.sort(function (a, b) { var va = a.p ? a.p[9] : 'notlive', vb = b.p ? b.p[9] : 'notlive'; return order[va] - order[vb] || ((b.p ? b.p[6] : 0) - (a.p ? a.p[6] : 0)); });
    if (part === 'results') h += '<div class="vcp-table"><div class="vcp-tr vcp-th"><span>Asset</span><span>Stage</span><span>Result</span><span>Last 8 weeks</span><span>Accounts</span><span>Pipeline</span><span>Verdict</span></div>' + (rows.length ? rows.map(function (a) {
      var p = a.p || ['', null, null, 'n', [], 0, 0, '—', [], 'notlive'];
      return '<div class="vcp-tr" data-asset="' + a.key + '" tabindex="0" role="button">' +
        '<span class="vcp-name">' + kindIc(a.it) + '<span><b>' + esc(a.it.name) + '</b><small><span class="v-nav-dot" style="background:' + hue(a.i.id) + '"></span>' + esc(a.i.name) + ' · ' + esc(KIND_LABEL[a.it.kind] + (a.it.channel ? ' · ' + a.it.channel : '')) + '</small></span></span>' +
        '<span class="vcp-st">' + esc(p[7]) + '</span>' +
        '<span class="vcp-res"><b>' + pfmt(p[1], p[3]) + '</b> ' + pdiff(p) + '<small>' + esc(p[0] || '') + (p[2] != null && p[1] != null ? ' · usual ' + pfmt(p[2], p[3]) : '') + '</small></span>' +
        '<span>' + cspark(p[4], 92, 26, p[1] != null ? p[2] : null) + '</span>' +
        '<span class="vcp-num">' + (p[5] ? Number(p[5]).toLocaleString() : '—') + '</span>' +
        '<span class="vcp-num">' + (p[6] ? '$' + (p[6] >= 1000 ? (p[6] / 1000).toFixed(1) + 'M' : p[6] + 'k') : '—') + '</span>' +
        '<span>' + verdChip(p[9]) + '</span></div>';
    }).join('') : '<div class="vcp-empty">Nothing matches these filters.</div>') + '</div>';
    // gaps: roles x stages, live assets only
    var roles = ['CFO', 'VP Revenue Cycle', 'CIO', 'Dir. Patient Access', 'Procurement'], grid = {};
    all.forEach(function (a) { if (!a.p || !(a.it.status === 'live' || a.it.status === 'done')) return; a.p[8].forEach(function (r) { grid[r + '|' + a.p[7]] = (grid[r + '|' + a.p[7]] || 0) + 1; }); });
    if (part === 'improve') h += '<h3 class="v-sub-h vcp-h">What buyers can’t find yet <small>Live assets for each person in the healthcare buying group, by stage</small></h3><div class="vcp-gaps"><div class="vcp-gr vcp-gh"><span></span>' + STAGES.slice(0, 3).map(function (s2) { return '<span>' + s2 + '</span>'; }).join('') + '</div>' + roles.map(function (r) {
      return '<div class="vcp-gr"><span class="vcp-role">' + esc(r) + '</span>' + STAGES.slice(0, 3).map(function (s2) { var n = grid[r + '|' + s2] || 0; return n ? '<span class="vcp-gc has">' + n + ' asset' + (n === 1 ? '' : 's') + '</span>' : '<button type="button" class="vcp-gc gap" data-gap="' + esc(r + '|' + s2) + '">Gap <em>Draft one</em></button>'; }).join('') + '</div>';
    }).join('') + '</div>';
    return h + '</div>';
  }
  /* ---------- One piece of content: how it's doing, what to do, which campaigns use it, what sales did ---------- */
  function assetBy(key) { return allAssets().filter(function (x) { return x.key === key; })[0] || null; }
  function assetHref(key) { return HOME + '#w/content/item?a=' + key; }
  var KIND_PROG = { ad: ['Paid', 'Sales play'], email: ['Email nurture', 'Sales play'], page: ['Website'], event: ['Event'], doc: ['Sales play', 'Direct mail'], video: ['Paid'] };
  function contentItemPage(q) {
    var a = assetBy(q.a); if (!a) return '<div class="v-ns"><p class="v-none">That piece isn’t in the library anymore. <a href="' + HOME + '#w/content">See all content →</a></p></div>';
    var p = a.p || ['Result', null, null, 'n', [], 0, 0, '—', [], 'notlive', 'No results yet.', ''], i = a.i, it = a.it, s = q.s || '';
    var used = ((assetsFor(i.id).journey || {}).programs || []).filter(function (x) { return (KIND_PROG[it.kind] || []).indexOf(x.type) > -1; });
    var accts = acctsFor(i.id, it.name), eng = +p[5] || 0, counts = pathCounts(Math.max(Math.round(eng * 2.4), 12), Math.round(eng * .08), eng);
    var h = '<div class="v-ns vci"><header class="vcp1-h"><span class="vcp1-ic vci-ic">' + ((typeof KIND_CI !== 'undefined' && CI[KIND_CI[it.kind]]) || I.content) + '</span><div><span class="vcp1-k">' + esc(KIND_LABEL[it.kind] + (it.channel ? ' · ' + it.channel : '')) + statusChip(it.status) + '</span><h2>' + esc(it.name) + '</h2></div></header>';
    if (!s) {
      h += '<div class="vci-top"><div class="vci-thumb">' + (it.kind === 'ad' && it.img ? '<img src="' + it.img + '" alt="">' : (KIND[it.kind] || KIND.doc)) + '</div><div class="vci-res"><span class="vci-k">' + esc(p[0] || 'Result') + '</span><b>' + pfmt(p[1], p[3]) + '</b>' + (p[2] != null && p[1] != null ? '<small>Your usual: ' + pfmt(p[2], p[3]) + ' ' + pdiff(p) + '</small>' : '<small>' + esc(it.stat || '') + '</small>') + (p[4] && p[4].length > 1 ? '<div class="vci-spark">' + cspark(p[4], 360, 70, p[2]) + '<div class="vcp-bigspark-l"><span>8 weeks ago</span><span>This week</span></div></div>' : '') + '</div></div>';
      h += '<section class="vcp1-how"><h3 class="v-sub-h">How it’s doing ' + verdChip(p[9]) + '</h3><p>' + esc(p[10]) + '</p><div class="vna-kpis">' + [[esc(p[7] || '—'), 'buying stage'], [esc((p[8] || []).join(', ') || '—'), 'speaks to'], [eng ? eng.toLocaleString() : '—', 'accounts engaged'], [used.length || '—', used.length === 1 ? 'campaign uses it' : 'campaigns use it']].map(function (x) { return '<div><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('') + '</div></section>';
      h += p[11] ? nextBox(esc(p[11]), '#w/content/improve?from=' + i.id, p[9] === 'notlive' ? 'Get it ready' : 'Review the change') : nextBox(p[9] === 'working' ? 'It’s working. Leave it running and reuse it in the next campaign.' : 'Nothing to do yet. Results show up once it goes out.', '#w/campaigns/plan', 'Plan the next campaign');
      if (used.length) h += '<section class="vcp1-uses"><h3 class="v-sub-h">Campaigns that use it</h3>' + used.map(function (x) { var f = (D.programPerf || {})[x.name] || []; return '<a href="' + campHref(i.id, x.name) + '"><b>' + esc(x.name) + '</b><span>' + esc(x.type) + (f[4] ? ' · ' + esc(f[4]) : '') + '</span></a>'; }).join('') + '</section>';
      h += salesPath(accts, { iid: i.id, counts: counts }) + '<p class="vsp-link"><a href="' + assetHref(a.key) + '&s=sales">See each account sales got after seeing it →</a></p>';
    } else {
      h += '<p class="vcp1-lead">Accounts that engaged with this piece and then went to sales. It shows timing, not cause: most accounts saw several pieces first.</p>' + salesPath(accts, { iid: i.id, rows: 12, counts: counts });
    }
    return h + pointer([['The initiative this belongs to:', '#i/' + i.id, i.name], ['Everything in the library:', '#w/content', 'Content']]) + '</div>';
  }
  function openAsset(key) {
    if (assetBy(key)) { closeDrawer(); location.href = assetHref(key); return; }
    var a = allAssets().filter(function (x) { return x.key === key; })[0]; if (!a) return;
    closeDrawer();
    var p = a.p || ['', null, null, 'n', [], 0, 0, '—', [], 'notlive', 'No results yet.', ''], i = a.i;
    var cb = i.bars.filter(function (b) { return b[0] === 'content'; })[0], ow = cb ? holderFor(cb[5], i.id) : null, lib = contentGo(a.it);
    var h = '<div class="v-drawer-head"><span class="v-node-ic">' + I.content + '</span><div><h3>' + esc(a.it.name) + '</h3><p>' + esc(i.name) + ' · ' + esc(KIND_LABEL[a.it.kind] + (a.it.channel ? ' · ' + a.it.channel : '')) + '</p></div>' + verdChip(p[9]) + '<button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body vt-body">';
    if (a.it.kind === 'ad' && a.it.img) h += '<img class="vcp-hero-img" src="' + a.it.img + '" alt="">';
    h += '<div class="vt-result"><b>' + pfmt(p[1], p[3]) + '</b><span>' + esc(p[0] || 'Result') + (p[2] != null && p[1] != null ? '<small>Your usual: ' + pfmt(p[2], p[3]) + ' ' + pdiff(p) + '</small>' : '') + '</span></div>';
    if (p[4] && p[4].length > 1) h += '<div class="vcp-bigspark">' + cspark(p[4], 420, 90, p[2]) + '<div class="vcp-bigspark-l"><span>8 weeks ago</span><span>' + (p[2] != null ? '<i></i>Your usual' : '') + '</span><span>This week</span></div></div>';
    h += '<div class="vcp-why"><h5>Why</h5><p>' + esc(p[10]) + '</p>' + (p[11] ? '<h5>Mojo suggests</h5><p>' + esc(p[11]) + '</p><div class="vt-acts"><button type="button" class="vt-btn primary" data-ado>Do it</button><button type="button" class="vt-btn" data-aask>Ask Mojo</button></div>' : '') + '</div>';
    h += '<dl class="vt-facts"><div><dt>Stage</dt><dd>' + esc(p[7]) + '</dd></div><div><dt>Speaks to</dt><dd>' + esc((p[8] || []).join(', ') || '—') + '</dd></div><div><dt>Accounts engaged</dt><dd>' + (p[5] ? Number(p[5]).toLocaleString() : '—') + '</dd></div><div><dt>Pipeline influenced</dt><dd>' + (p[6] ? '$' + (p[6] >= 1000 ? (p[6] / 1000).toFixed(1) + 'M' : p[6] + 'k') : '—') + '</dd></div><div><dt>Owner</dt><dd>' + (cb ? ownBtn(i.id, cb[5], 'content', ow ? av(ow, 'xs') + '<span>' + esc(ow.name) + '</span>' : av(null, 'xs') + '<span>Mojo</span>') : '—') + '</dd></div></dl>';
    h += '<div class="vt-links">' + (lib ? '<a href="' + HOME + '#w/content/library?go=' + lib + '">Open the creative in the library ↗</a>' : '') + '<a href="' + HOME + '#i/' + i.id + '">Open ' + esc(i.name) + ' ↗</a></div></div>';
    var el = document.createElement('aside'); el.className = 'v-drawer vt-drawer'; el.innerHTML = h; $('.canvaspane').appendChild(el);
    $$('[data-asset].is-sel').forEach(function (n) { n.classList.remove('is-sel'); }); $$('[data-asset="' + key + '"]').forEach(function (n) { n.classList.add('is-sel'); });
    $('[data-v-close]', el).addEventListener('click', function () { closeDrawer(); $$('[data-asset].is-sel').forEach(function (n) { n.classList.remove('is-sel'); }); });
    var d1 = $('[data-ado]', el); if (d1) d1.addEventListener('click', function () { d1.textContent = 'Started'; d1.disabled = true; chatSay('On it: ' + esc(p[11].replace(/\.$/, '')) + ' for <b>' + esc(a.it.name) + '</b>. I’ll put the draft in ' + (ow && ow.id !== me().id ? esc(first(ow.name)) + '’s' : 'your') + ' Feed for review.'); });
    var d2 = $('[data-aask]', el); if (d2) d2.addEventListener('click', function () { var ta = $('.chatfoot textarea'); if (ta) { ta.value = 'About “' + a.it.name + '”: '; ta.focus(); } });
    wireOwn();
  }
  function wireContent() {
    $$('[data-cf-v]').forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-cf-v'); S.cf.v = S.cf.v === v ? 'all' : v; save(); renderSpace('content'); }); });
    var si = $('[data-cf-i]'); if (si) si.addEventListener('change', function () { S.cf.i = si.value; save(); renderSpace('content'); });
    var ss = $('[data-cf-st]'); if (ss) ss.addEventListener('change', function () { S.cf.st = ss.value; save(); renderSpace('content'); });
    $$('[data-asset]').forEach(function (r) { var o = function () { openAsset(r.getAttribute('data-asset')); }; r.addEventListener('click', o); r.addEventListener('keydown', function (e) { if (e.key === 'Enter') o(); }); });
    $$('[data-gap]').forEach(function (b) { b.addEventListener('click', function () { var g = b.getAttribute('data-gap').split('|'); chatSay('Here’s what I’d make for the <b>' + esc(g[0]) + '</b> at the <b>' + esc(g[1].toLowerCase()) + '</b> stage: a one-page answer to the question they ask most at that point, built from your won-deal calls. Want me to draft it?'); chips(['Draft it', 'Show me the calls first']); }); });
  }
  /* ---------- Pipeline: this quarter, where it came from, what to fund next ---------- */
  function money(m) { return '$' + (Math.round(m * 10) / 10) + 'M'; }
  function nativePipeline(part) {
    var g = D.goal, gm = goalModel(), mix = D.pipelineMix || {}, short = g.target - gm.proj;
    var h = '<div class="v-ns vpp">' + (part === 'results' ? nextUp('pipeline') : '');
    if (part === 'overview') h += '<section class="vpp-hero"><div><span class="vpp-k">Q1 pipeline so far</span><b class="vpp-big">' + money(g.now) + ' <small>of ' + money(g.target) + ' goal</small></b><div class="v-goalbar vpp-bar"><i style="width:' + Math.min(100, g.now / g.target * 100) + '%"></i><em style="left:' + (gm.f * 100) + '%"></em></div><p class="vpp-say">' + (g.pace >= 100 ? 'On pace.' : g.pace >= 95 ? 'Close to pace.' : 'Behind pace.') + ' You’re at <b>' + g.pace + '%</b> of where you should be today, with ' + Math.round((1 - gm.f) * 100) + '% of the quarter left. At this rate you finish near <b>' + money(gm.proj) + '</b>' + (short > 0.05 ? ', about ' + money(short) + ' short.' : ', at or above goal.') + '</p></div>' +
      '<div class="vpp-side"><div><b>' + money(mix.sourced) + '</b><span>sourced by marketing</span></div><div><b>' + money(mix.influenced) + '</b><span>influenced (sales-sourced, marketing touched)</span></div><div><b>' + (mix.funnel ? mix.funnel[3][1] : '') + '</b><span>opportunities · $' + Math.round(g.now * 1000 / (mix.funnel ? mix.funnel[3][1] : 1)) + 'k average</span></div></div></section>';
    var rows = initiatives().map(function (i) { var r = assetsFor(i.id).results || {}, m = assetsFor(i.id).media; return { i: i, v: parseFloat(String(r.pipeline || '0').replace(/[^0-9.]/g, '')) || 0, roi: r.roi, roiN: r.roiNote, spend: m ? m.budget.spent : 0 }; });
    rows.push({ i: null, v: Math.round((g.now - rows.reduce(function (s2, r) { return s2 + r.v; }, 0)) * 10) / 10 });
    var mx = Math.max.apply(null, rows.map(function (r) { return r.v; })) || 1;
    var iniH = '<section class="vpp-card"><h3 class="v-sub-h">By initiative</h3>' + rows.map(function (r) {
      var hl = r.i ? health(r.i.metric.pace) : null;
      return '<' + (r.i ? 'a href="' + HOME + '#i/' + r.i.id + '/flow"' : 'div') + ' class="vpp-row"><span class="vpp-n">' + (r.i ? '<span class="v-nav-dot" style="background:' + hue(r.i.id) + '"></span>' + esc(r.i.name) : '<span class="v-nav-dot" style="background:#c7c0cd"></span>Everything else') + '<small>' + (r.i ? esc((r.spend ? '$' + r.spend + 'k spent · ' : '') + (r.roi ? r.roi + ' ' + r.roiN : '')) : 'Inbound, partners and sales-sourced deals marketing touched') + '</small></span><span class="vpp-b"><i style="width:' + (r.v / mx * 100) + '%;background:' + (r.i ? hue(r.i.id) : '#c7c0cd') + '"></i></span><b>' + money(r.v) + '</b>' + (hl ? '<span class="vg3-health h-' + hl[0] + '">' + HIC[hl[0]] + esc(hl[1]) + '</span>' : '<span></span>') + '</' + (r.i ? 'a' : 'div') + '>';
    }).join('') + '</section>';
    var cmx = Math.max.apply(null, (mix.channels || []).map(function (c) { return c[1]; })) || 1;
    var chH = '<section class="vpp-card"><h3 class="v-sub-h">By channel <small>first and last touch, shared evenly</small></h3>' + (mix.channels || []).map(function (c) {
      return '<div class="vpp-row ch"><span class="vpp-n">' + (c[2] ? '<img src="assets/' + c[2] + '" alt="">' : '<span class="vpp-noic"></span>') + esc(c[0]) + '</span><span class="vpp-b"><i style="width:' + (c[1] / cmx * 100) + '%"></i></span><b>' + money(c[1]) + '</b><span class="vpp-pct">' + Math.round(c[1] / g.now * 100) + '%</span></div>';
    }).join('') + '</section>';
    if (part === 'overview') h += iniH;
    if (part === 'results') h += chH;
    if (mix.funnel && part === 'results') {
      var f0 = mix.funnel[0][1];
      h += '<section class="vpp-card"><h3 class="v-sub-h">From target account to won</h3><div class="vpp-fun">' + mix.funnel.map(function (s2, n) { var prev = n ? mix.funnel[n - 1][1] : null; return '<div class="vpp-fs"><span>' + esc(s2[0]) + '</span><b>' + Number(s2[1]).toLocaleString() + '</b><i style="height:' + Math.max(6, Math.sqrt(s2[1] / f0) * 100) + '%"></i><small>' + (prev ? Math.round(s2[1] / prev * 100) + '% of previous' : '&nbsp;') + '</small></div>'; }).join('') + '</div></section>';
    }
    if (part === 'improve') h += '<section class="vpp-card"><h3 class="v-sub-h">What to fund next</h3><ol class="vpp-fund">' + (mix.fund || []).map(function (f, n) { return '<li><span class="vpp-fn">' + (n + 1) + '</span><span><b>' + esc(f[0]) + '</b><small>' + esc(f[1]) + '</small></span>' + (f[3] && decision(f[3]) && isOpen(decision(f[3])) ? '<button type="button" class="vt-btn" data-v-dec="' + f[3] + '">Review</button>' : '<a class="vt-btn" href="' + HOME + '#w/' + (f[2] === 'paid' ? 'media' : f[2]) + '">Open ' + esc(D.spaces[f[2] === 'paid' ? 'media' : f[2]].label) + '</a>') + '</li>'; }).join('') + '</ol></section>';
    return h + '</div>';
  }
  function programTable() {
    var rows = [];
    initiatives().forEach(function (i) { var j = assetsFor(i.id).journey; if (!j || !j.programs) return; j.programs.forEach(function (p) { rows.push({ i: i, p: p, f: (D.programPerf || {})[p.name] || [0, 0, '—', 'new', ''] }); }); });
    var order = { working: 0, watch: 1, not: 2, 'new': 3, notlive: 4 };
    rows.sort(function (a, b) { return b.f[1] - a.f[1] || order[a.f[3]] - order[b.f[3]]; });
    return '<section class="v-ns-sec"><div class="v-ns-h"><b class="vpp-t">How each campaign is doing</b><small>Ranked by pipeline. Click one for its details.</small></div><div class="vcp-table vpg"><div class="vcp-tr vcp-th"><span>Campaign</span><span>Reaches</span><span>Result</span><span>Opps</span><span>Pipeline</span><span>Cost per opp</span><span>Verdict</span></div>' + rows.map(function (r) {
      var t = PT[r.p.type] || ['play', '#6147ad', ''];
      return '<div class="vcp-tr" data-v-prog="' + esc(r.i.id + '::' + r.p.name) + '" tabindex="0" role="button" title="' + esc(r.f[4]) + '"><span class="vcp-name"><span class="vpg-ic" style="color:' + t[1] + '">' + t[2] + '</span><span><b>' + esc(r.p.name) + '</b><small><span class="v-nav-dot" style="background:' + hue(r.i.id) + '"></span>' + esc(r.i.name) + ' · ' + esc(r.p.type) + '</small></span></span><span class="vcp-st">' + esc(r.p.size) + '</span><span class="vcp-st">' + esc(r.p.metric) + '</span><span class="vcp-num">' + (r.f[0] || '—') + '</span><span class="vcp-num">' + (r.f[1] ? '$' + (r.f[1] >= 1000 ? (r.f[1] / 1000).toFixed(1) + 'M' : r.f[1] + 'k') : '—') + '</span><span class="vcp-num">' + esc(r.f[2]) + '</span><span>' + verdChip(r.f[3]) + '</span></div>';
    }).join('') + '</div></section>';
  }
  /* ---------- Scope: which initiatives and which dates a page is showing ---------- */
  var RANGES = { q: ['Q1 2027 so far', 1], '30d': ['Last 30 days', .72], lq: ['Q4 2026', 1.12], '6m': ['Last 6 months', 2.4] };
  function scopeS() { S.scope = S.scope || { i: 'all', r: 'q' }; if (S.scope.i !== 'all' && !initiatives().some(function (x) { return x.id === S.scope.i; })) S.scope.i = 'all'; return S.scope; }
  function scopedInis() { var sc = scopeS(); return sc.i === 'all' ? initiatives() : initiatives().filter(function (x) { return x.id === sc.i; }); }
  function inScope(iid) { var sc = scopeS(); return sc.i === 'all' || iid === sc.i; }
  function rangeDates(k) {
    var t = TODAY, f = function (d) { return fmtDate(new Date(d).toISOString().slice(0, 10)); };
    if (k === '30d') return f(t - 30 * 864e5) + ' – ' + f(t);
    if (k === 'lq') return 'Aug 1 – Oct 31';
    if (k === '6m') return f(t - 182 * 864e5) + ' – ' + f(t);
    return 'Nov 1 – today, ends Mar 31';
  }
  function scopeBar(o) {
    o = o || {}; var sc = scopeS(), ini = sc.i === 'all' ? null : initiative(sc.i), n = initiatives().length;
    if (o.fromI !== undefined) ini = o.fromI;
    return '<div class="v-scope" role="group" aria-label="What this page shows"><span class="v-scope-l">Showing</span><button type="button" class="v-scope-b" data-v-scope="i"' + (o.fromI !== undefined ? ' data-scope-ws="1"' : '') + '>' + (ini ? '<span class="v-nav-dot" style="background:' + hue(ini.id) + '"></span>' + esc(ini.name) : 'All ' + n + ' initiatives') + '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></button>' + (o.noRange ? '' : '<span class="v-scope-sep">·</span><button type="button" class="v-scope-b" data-v-scope="r">' + RANGES[sc.r][0] + '<small>' + esc(rangeDates(sc.r)) + '</small><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></button>') + (o.note ? '<span class="v-scope-n">' + o.note + '</span>' : '') + '</div>';
  }
  function wireScope(root) {
    $$('[data-v-scope]', root).forEach(function (b) { b.addEventListener('click', function (e) {
      e.stopPropagation(); var k = b.getAttribute('data-v-scope'), sc = scopeS(), ws = b.hasAttribute('data-scope-ws');
      var curI = ws ? (route().q.from || 'all') : sc.i;
      var opts = k === 'i' ? [['all', 'All initiatives', 'Everything in the plan, added together']].concat(initiatives().map(function (x) { return [x.id, x.name, metricText(x.metric)]; })) : Object.keys(RANGES).map(function (r) { return [r, RANGES[r][0], rangeDates(r)]; });
      openPop(b, '<div class="vn-popl v-scope-pop"><b>' + (k === 'i' ? 'Which initiatives?' : 'Which dates?') + '</b><p>' + (k === 'i' ? 'Numbers on this page add up only what you pick.' : 'Totals like spend and pipeline cover these dates. What’s waiting on people is always as of today.') + '</p>' + opts.map(function (x) { var on = k === 'i' ? curI === x[0] : sc.r === x[0]; return '<button type="button" class="vn-opt' + (on ? ' on' : '') + '" data-sv="' + x[0] + '">' + (k === 'i' && x[0] !== 'all' ? '<span class="v-nav-dot" style="background:' + hue(x[0]) + '"></span>' : '') + '<span><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small></span>' + (on ? '<em>✓</em>' : '') + '</button>'; }).join('') + '</div>', 300);
      $$('.vg-pop [data-sv]').forEach(function (o2) { o2.addEventListener('click', function () {
        var v = o2.getAttribute('data-sv'); closePop(true);
        if (k === 'i' && ws) { var r = route(), q = Object.assign({}, r.q); if (v === 'all') delete q.from; else q.from = v; var qs2 = Object.keys(q).map(function (kk) { return kk + '=' + encodeURIComponent(q[kk]); }).join('&'); location.hash = '#w/' + r.a + (r.b ? '/' + r.b : '') + (qs2 ? '?' + qs2 : ''); return; }
        if (k === 'i') sc.i = v; else sc.r = v; save(); render();
      }); });
    }); });
  }
  /* ---------- Big picture: the six areas as one flow, and this week's bottleneck ---------- */
  function areaStats() {
    var sc = scopeS(), fac = RANGES[sc.r][1], one = sc.i !== 'all' ? initiative(sc.i) : null;
    var all = allAssets().filter(function (a) { return inScope(a.i.id); }), notW = all.filter(function (a) { return a.p && a.p[9] === 'not'; }), g = D.goal, gm = goalModel(), mix = D.pipelineMix || {};
    var progs = 0, live = 0; scopedInis().forEach(function (i) { var j = assetsFor(i.id).journey; (j && j.programs || []).forEach(function (p) { progs++; if (p.status === 'live') live++; }); });
    var sp = 0, tot = 0; scopedInis().forEach(function (i) { var m = assetsFor(i.id).media; if (m) { sp += m.budget.spent; tot += m.budget.total; } });
    var ahead = Math.round((sp / tot - gm.f) * 100);
    var dec = function (ws2) { return openDecisions(function (d) { return d.ws === ws2 && inScope(d.initiative); }); };
    var reqTo = function (seat) { return requests(function (r) { return r.to === seat && inScope(r.initiative); }); };
    var aud1 = one && assetsFor(one.id).audiences, accts = one ? (aud1 && aud1.stats ? aud1.stats[0][0] : '—') : (mix.funnel ? mix.funnel[0][1] : 0).toLocaleString();
    var pipeNow = one ? (one.metric.unit === '$M' || /\$/.test(metricText(one.metric)) ? metricText(one.metric).split(' of ')[0] : metricText(one.metric).split(' of ')[0]) : '$' + (Math.round(g.now * fac * 10) / 10) + 'M';
    var pipeOf = one ? (metricText(one.metric).split(' of ')[1] ? 'of ' + metricText(one.metric).split(' of ')[1] : '') : sc.r === 'q' ? 'of $' + g.target + 'M' : 'sourced';
    sp = Math.round(sp * (sc.r === 'q' ? 1 : fac) * 10) / 10;
    var A = [
      { k: 'audiences', ws: 'audiences', label: 'Audiences', ic: I.audiences, big: String(accts), unit: 'target accounts', sub: one && aud1 && aud1.stats[1] ? aud1.stats[1][0] + ' surging now' : '38 surging now', d: dec('audiences'), r: [], x: [] },
      { k: 'content', ws: 'content', label: 'Content', ic: I.content, big: String(all.length), unit: 'assets', sub: all.filter(function (a) { return a.p && a.p[9] === 'working'; }).length + ' working, ' + notW.length + ' not', d: dec('content'), r: reqTo('content'), x: notW },
      { k: 'campaigns', ws: 'campaigns', label: 'Campaigns', ic: I.campaigns, big: String(progs), unit: 'campaigns', sub: live + ' running, ' + weekTouches(TODAY, TODAY + 4 * 864e5) + ' touches this week', d: dec('campaigns'), r: reqTo('demand'), x: [] },
      { k: 'media', ws: 'paid', label: 'Ad campaigns', ic: I.paid, big: '$' + Math.round(sp * 10) / 10 + 'k', unit: sc.r === 'q' ? 'of $' + tot + 'k' : 'spent', sub: sc.r !== 'q' ? 'In ' + RANGES[sc.r][0].toLowerCase() : Math.abs(ahead) <= 5 ? 'On pace' : Math.abs(ahead) + ' points ' + (ahead > 0 ? 'ahead of' : 'behind') + ' pace', d: dec('paid'), r: reqTo('paid'), x: notW.filter(function (a) { return a.it.kind === 'ad'; }) },
      { k: 'aeo', ws: 'aeo', label: 'AEO', ic: I.aeo, big: '22%', unit: 'of AI answers', sub: 'Goal 40% by end of Q1', d: dec('aeo'), r: reqTo('web'), x: [] },
      { k: 'pipeline', ws: 'pipeline', label: 'Pipeline', ic: I.pipeline, big: pipeNow, unit: pipeOf, sub: one ? paceText(one.metric.pace) : sc.r === 'q' ? g.pace + '% of pace' : 'Sourced in ' + RANGES[sc.r][0].toLowerCase(), d: dec('pipeline'), r: [], x: [] }
    ];
    A.forEach(function (a) { a.load = a.d.length * 2 + a.r.length + a.x.length; });
    return A;
  }
  function bottleneck(A) {
    var b = A.slice().sort(function (x, y) { return y.load - x.load; })[0]; if (!b || !b.load) return null;
    var parts = []; if (b.d.length) parts.push(b.d.length + ' decision' + (b.d.length === 1 ? '' : 's')); if (b.r.length) parts.push(b.r.length + ' request' + (b.r.length === 1 ? '' : 's'));
    var lead = b.k === 'content' && decision('d_angle') && isOpen(decision('d_angle')) ? ' The healthcare lead message alone holds up 3 campaigns and the Dec 11 ad launch.' : '';
    return { a: b, text: '<b>' + esc(b.label) + ' is this week’s bottleneck.</b> ' + (parts.length ? parts.join(' and ') + (parts.length > 1 || (b.d.length + b.r.length) > 1 ? ' are' : ' is') + ' waiting there' : '') + (b.x.length ? (parts.length ? ', and ' : '') + b.x.length + ' asset' + (b.x.length === 1 ? ' isn’t' : 's aren’t') + ' working' : '') + '.' + lead };
  }
  function systemFlow(compact) {
    var A = areaStats(), bn = bottleneck(A), card = function (a) {
      var issues = a.d.length + a.r.length + a.x.length, isB = bn && bn.a === a;
      return '<a class="vsys-n' + (isB ? ' is-b' : '') + '" href="' + HOME + '#w/' + a.k + '"><span class="vsys-h">' + a.ic + '<span>' + a.label + '</span>' + (isB ? '<em>Bottleneck</em>' : '') + '</span><b>' + esc(a.big) + ' <small>' + esc(a.unit) + '</small></b><span class="vsys-sub">' + esc(a.sub) + '</span><span class="vsys-st ' + (issues ? 'warn' : 'ok') + '">' + (issues ? issues + ' need' + (issues === 1 ? 's' : '') + ' attention' : 'Running smoothly') + '</span></a>';
    };
    var by = {}; A.forEach(function (a) { by[a.k] = a; });
    var h = (bn ? '<p class="vsys-b">' + bn.text + ' <a href="' + HOME + '#w/' + bn.a.k + '">Open ' + esc(bn.a.label) + ' →</a></p>' : '') + '<div class="vsys' + (compact ? ' compact' : '') + '"><div class="vsys-col">' + card(by.audiences) + '</div><span class="vsys-arrow" aria-hidden="true"></span><div class="vsys-col">' + card(by.content) + '</div><span class="vsys-arrow" aria-hidden="true"></span><div class="vsys-col vsys-stack">' + card(by.campaigns) + card(by.media) + card(by.aeo) + '</div><span class="vsys-arrow" aria-hidden="true"></span><div class="vsys-col">' + card(by.pipeline) + '</div></div>';
    return h;
  }
  function renderSystem() {
    $('.wtitle').innerHTML = zoomBar([['Q1 2027', null, 'Home']]);
    document.title = 'Big picture · Mojo';
    setTabs([[HOME + '#plan', 'plan', 'This week'], [HOME + '#system', 'system', 'Big picture']], 'system');
    var h = '<div class="v-ns vsys-page"><div class="vsys-intro"><h2>How it all fits together</h2><p>Who you reach, what you say, how and where it reaches them, and what it produces. Click an area to work in it.</p>' + scopeBar({ note: 'Totals cover these dates. What’s waiting is as of today.' }) + '</div>' + systemFlow(false);
    if (scopeS().i === 'all') h += '<section class="vsys-by"><h3 class="v-sub-h">By initiative <small>Each initiative across the same six areas</small></h3>' + statusGrid(scopedInis()) + '</section>';
    h += '</div>';
    $('#v-root').innerHTML = h; wireScope($('#v-root'));
    wireGantt($('#v-root')); wireIniZoom();
    $$('[data-v-dec]').forEach(function (b) { b.addEventListener('click', function () { openDecisionPop(b, b.getAttribute('data-v-dec')); }); });
  }
  /* ---------- Native tabs for the four-tab workspaces ---------- */
  function nativeTab(id, key, q) {
    if (id === 'content' && key === 'item') return contentItemPage(q);
    if (id === 'content' && key === 'library') return contentLibrary();
    if (id === 'aeo' && key === 'q') return aeoQPage(q);
    if (id === 'content' && key === 'build') return q.f ? formEditor() : contentBuild();
    if (id === 'content') return key ? nativeContent(q, key) : contentOverview();
    if (id === 'audiences' && key === 'accounts') return accountsList(q);
    if (id === 'campaigns' && key === 'c') return campPage(q);
    if (id === 'campaigns' && key === 'plan') return campPlan(q);
    if (id === 'campaigns' && key === 'channels') return channelsView();
    if (id === 'pipeline' && key === 'path') return pathZoom(q);
    if (id === 'pipeline' && key === 'handoffs') return handoffList(q);
    if (id === 'pipeline') return nativePipeline(key || 'overview');
    if (id === 'campaigns' && key === 'optimize') return areaQueue(id, q);
    if (id === 'campaigns' && (key === 'results' || key === 'report')) return '<div class="v-ns vcr">' + campResults(q || {}) + '</div>';
    if (id === 'campaigns' && key === 'build' && q.e) return nurtureEditor(q);
    if (id === 'content' && key === 'build' && q.f) return formEditor();
    if (id === 'campaigns' && key === 'build') return campaignBuild(q);
    if (id === 'audiences' && key === 'list') return audienceDetail(q.n);
    if (id === 'audiences' && !key) return audienceOverview();
    if (id === 'audiences' && key === 'build') return audScope(q, 'build') + audienceBuild();
    if ((id === 'audiences' || id === 'aeo') && key === 'improve') return areaQueue(id, q);
    if (id === 'aeo' && !key) return aeoOverview();
    if (id === 'aeo' && key === 'build') return aeoBuild();
    if (id === 'media' && key === 'list') return adList(q);
    if (id === 'media' && key === 'ad') return adPage(q);
    if (id === 'media' && key === 'routines') return adRoutines();
    if (id === 'media') return mediaTab(key);
    if (id === 'audiences' && key === 'results') return audScope(q, 'results') + audienceResults(q && q.n);
    if (id === 'aeo' && key === 'results') return aeoResults();
    return '';
  }
  /* one feed, filtered: an area shows the same cards as the Feed, never its own kind */
  function decRow(d) { var p2 = routeTo(d.seat, d.initiative); return '<div class="vc-drow"><span class="vc-dec-dot"></span>' + av(p2, 'xs') + '<span class="vc-dec-who">' + esc(p2.id === me().id ? 'You decide' : first(p2.name) + ' to decide') + '</span><span class="vc-dec-t">' + esc(d.title) + ' <small>· ' + esc(initiative(d.initiative).name) + '</small></span><button type="button" class="vc-dec-go" data-v-dec="' + d.id + '">' + (p2.id === me().id ? 'Decide' : 'View') + '</button></div>'; }
  /* Optimize: a count and a short list that opens the same decisions as the Feed; the Feed stays the one queue */
  function areaQueue(id, q) {
    var wsSet = SPACE_WS[id] || [id], lab = (D.spaces[id] || {}).label || id, okI = function (iid) { return !q.from || iid === q.from; };
    var ds = openDecisions(function (d) { return wsSet.indexOf(d.ws) > -1 && okI(d.initiative); });
    var mineD = ds.filter(mine);
    var did = (D.receipts || []).filter(function (r) { return wsSet.indexOf(r.ws) > -1 && okI(r.initiative); });
    var h = '<div class="v-ns vopt">' + wsHead('Optimize', ds.length ? ds.length + (ds.length === 1 ? ' call' : ' calls') + ' in ' + esc(lab) + ' ' + (ds.length === 1 ? 'is' : 'are') + ' waiting on a person' + (mineD.length ? ', ' + mineD.length + ' on you' : '') + '. They live in your Feed; decide here or there, it’s the same item.' : 'Nothing in ' + esc(lab) + ' is waiting on a person.', '<a class="vie-obtn" href="' + HOME + '#feed">Open your Feed</a>');
    if (ds.length) h += '<section class="vpp-card vc-decs2 vopt-list">' + ds.map(decRow).join('') + '</section>';
    if (did.length) h += '<section class="vpp-card vopt-did"><h3 class="v-sub-h">What Mojo changed on its own <small>Inside your rules. Undo anything.</small></h3>' + did.map(function (r) { return '<div class="vopt-r">' + I.check + '<span><b>' + esc(r.title) + '</b><small>' + esc(r.type) + ' · ' + esc(initiative(r.initiative) ? initiative(r.initiative).name : '') + '</small></span><button type="button" class="vr-link">Undo</button></div>';  }).join('') + '</section>';
    return h + pointer([['How each campaign is doing:', '#w/' + id, 'Overview']]) + '</div>';
  }
  /* Where to go next, as previews: each card shows a taste of what's on the other side, not just a link */
  function pvSpark(arr, bad) { if (!arr || arr.length < 2) return ''; var mx = Math.max.apply(null, arr), mn = Math.min.apply(null, arr), r = (mx - mn) || 1; return '<svg class="v-nc-sp' + (bad ? ' bad' : '') + '" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + arr.map(function (v, k) { return (k / (arr.length - 1) * 100).toFixed(1) + ',' + (25 - (v - mn) / r * 22).toFixed(1); }).join(' ') + '"/></svg>'; }
  function pvBar(f, label) { return '<span class="v-nc-bar"><i style="width:' + Math.max(3, Math.min(100, f * 100)) + '%"></i></span>' + (label ? '<span class="v-nc-bl">' + label + '</span>' : ''); }
  function pvFor(href) {
    var h = href.split('?')[0], A = allAssets(), pf = function (a) { var p = a.p; return !p || a.it.status !== 'live' ? 'new' : p[9] === 'not' ? 'tired' : p[9] === 'working' ? 'working' : 'watch'; };
    var money = function (v) { return v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v / 1e3) + 'k'; };
    if (/^#w\/content\/results/.test(h)) { var wk = A.filter(function (a) { return pf(a) === 'working'; }), best = wk[0]; return { big: wk.length + ' working', small: 'of ' + A.filter(function (a) { return pf(a) !== 'new'; }).length + ' live pieces', viz: best ? pvSpark(best.p[4]) : '', line: best ? 'Best: “' + best.it.name + '”' : '' }; }
    if (/^#w\/content\/improve/.test(h)) { var tr = A.filter(function (a) { return pf(a) === 'tired'; }), t0 = tr[0]; return { big: tr.length + (tr.length === 1 ? ' piece' : ' pieces') + ' tired', small: 'replacements drafted', viz: t0 ? pvSpark(t0.p[4], 1) : '', line: t0 ? '“' + t0.it.name + '”: ' + String(t0.p[10]).split('. ')[0].toLowerCase() : '' }; }
    if (/^#w\/content/.test(h)) { var dr = A.filter(function (a) { return /draft|building|decision/.test(a.it.status); }); return { big: A.length + ' pieces', small: dr.length + ' drafts waiting for review', line: dr[0] ? 'Next up: “' + dr[0].it.name + '”' : '' }; }
    if (/^#w\/campaigns\/plan/.test(h)) { var ids = IDEAS.filter(function (d) { return !(S.ideaSkip || {})[d[1]] && !(S.ideaAdded || {})[d[1]]; }); return { big: ids.length + ' ideas from Mojo', small: 'from what’s already working', line: ids[0] ? ids[0][1] + ' · expects ' + ids[0][7] : '' }; }
    if (/^#w\/campaigns\/build/.test(h)) { var rd = readyRows(); return { big: rd.length + ' ready to launch', small: 'checked for tracking, budget and audience', line: rd[0] ? rd[0][1] : '' }; }
    if (/^#w\/campaigns\/report|^#w\/media\/results/.test(h)) { var pipe = ADS.reduce(function (t, a) { return t + (a[10] || 0); }, 0), top = ADS.slice().sort(function (a, b) { return (b[10] || 0) - (a[10] || 0); })[0]; return { big: money(pipe), small: 'pipeline from ad campaigns', viz: pvSpark([.3, .38, .41, .5, .56, .63, .71, .8]), line: top ? 'Most pipeline: ' + top[0] : '' }; }
    if (/^#w\/media/.test(h)) { var sp = ADS.reduce(function (t, a) { return t + a[3]; }, 0), bu = ADS.reduce(function (t, a) { return t + a[4]; }, 0); return { big: money(sp), small: 'of ' + money(bu) + ' ad budget spent', viz: pvBar(sp / bu, Math.round(sp / bu * 100) + '%'), line: 'Pacing to land on budget by Mar 31' }; }
    if (/^#w\/campaigns$/.test(h)) { var rows = campRows().filter(function (r) { return r.st === 'live' || r.st === 'needs'; }), nd = rows.filter(function (r) { return r.st === 'needs'; }); return { big: rows.length + ' live', small: nd.length + ' slipping, fixes drafted', viz: pvBar((rows.length - nd.length) / rows.length, 'on plan'), line: nd[0] ? 'Slipping: ' + nd[0].name : '' }; }
    if (/^#w\/audiences/.test(h)) { var ac = acctAll(), su = ac.filter(function (a) { return a.surging; }), tp = ac.slice().sort(function (a, b) { return b.score - a.score; })[0]; return { big: audRows().length + ' audiences', small: su.length + ' accounts surging this week', viz: '<span class="v-nc-dots">' + ac.slice(0, 14).map(function (a) { return '<i class="s-' + slugify(a.stage) + '"></i>'; }).join('') + '</span>', line: tp ? 'Hottest: ' + tp.name + ' · ' + tp.stage : '' }; }
    if (/^#w\/aeo/.test(h)) { var ae = assetsFor('answers').aeo || {}, sh = ae.share || 22, tg = ae.target || 40; return { big: sh + '%', small: 'of AI answers name you · goal ' + tg + '%', viz: pvBar(sh / tg, Math.round(sh / tg * 100) + '% of goal'), line: AEO_FIX.length + ' page fixes drafted' }; }
    if (/^#w\/pipeline/.test(h)) { var t5 = [0, 0, 0, 0, 0]; initiatives().forEach(function (i) { (iniCounts(i.id) || []).forEach(function (v, k) { t5[k] += +v || 0; }); }); if (!t5[0]) return null; return { big: t5[4] + ' opportunities', small: 'from ' + t5[0] + ' target accounts', viz: '<span class="v-nc-fun">' + t5.map(function (v) { return '<i style="height:' + Math.max(8, v / t5[0] * 100) + '%"></i>'; }).join('') + '</span>', line: t5[3] + ' accepted by sales' }; }
    if (/^#w\/ops\/activity/.test(h)) { var ar = actRows(), ao = ar.filter(function (r) { return r.how === 'own'; }).length; return { big: ar.length + ' actions', small: 'in the last 48 hours · ' + ao + ' on its own', viz: pvBar(ao / ar.length, 'within your rules'), line: 'Latest: ' + ar[0].what }; }
    if (/^#w\/ops\/jobs/.test(h)) { var jn = (S.jobs || [1, 1, 0, 1, 0, 1]).reduce(function (a, b) { return a + b; }, 0); return { big: jn + ' of 6 jobs', small: 'run on Mojo; the rest in your tools', line: 'Change any job, any time' }; }
    if (/^#w\/ops\/routing/.test(h)) { var fb = fbRows(); return { big: fb.length + ' changes from sales feedback', small: 'what AEs said, and what Mojo changed', line: '“' + fb[0].said + '”' }; }
    if (/^#w\/ops\/rules|^#w\/rules/.test(h)) return { big: 'Your rules', small: 'what Mojo does alone, and what needs a yes', line: 'Budget moves over your limit always wait for you' };
    if (/^#w\/ops/.test(h)) return { big: 'Data health', small: 'what Mojo can see, and the handoff to sales', line: 'Lead routing, sales handoffs, routines' };
    var im = h.match(/^#i\/([^/]+)/); if (im) { var ii = initiative(im[1]); if (ii) { var c = iniCounts(ii.id); if (!c) return null; return { big: c[4] + ' opportunities', small: 'from ' + c[0] + ' target accounts', viz: pvBar(c[1] / Math.max(1, c[0]), Math.round(c[1] / Math.max(1, c[0]) * 100) + '% engaged'), line: ii.name }; } }
    return null;
  }
  function pointer(links) {
    return '<section class="v-next"><h3 class="v-sub-h">Where to go next</h3><div class="v-next-g">' + links.map(function (l) {
      var pv = null; try { pv = pvFor(l[1]); } catch (e) { pv = null; }
      return '<a class="v-nc" href="' + HOME + l[1] + '"><small>' + esc(String(l[0]).replace(/:\s*$/, '')) + '</small><b>' + esc(l[2]) + ' <span>→</span></b>' + (pv ? '<span class="v-nc-pv"><span class="v-nc-big">' + esc(pv.big) + '</span><span class="v-nc-sm">' + esc(pv.small || '') + '</span>' + (pv.viz || '') + (pv.line ? '<span class="v-nc-ln">' + esc(pv.line) + '</span>' : '') + '</span>' : '') + '</a>';
    }).join('') + '</div></section>';
  }
  /* ---------- Faceted filters: combine groups; every option shows how many rows it would leave ---------- */
  function facetBar(groups) {
    return '<div class="vfx" data-fx>' + groups.filter(function (g) { return g.opts.length > 1; }).map(function (g) { return '<div class="vfx-g"><span class="vpz-fk">' + esc(g.label) + '</span>' + [['', 'All']].concat(g.opts).map(function (o) { return '<button type="button" class="vpz-f' + ((g.sel || '') === o[0] ? ' on' : '') + '" data-fk="' + g.k + '" data-fv="' + esc(o[0]) + '">' + esc(o[1]) + ' <span></span></button>'; }).join('') + '</div>'; }).join('') + '<div class="vfx-foot"><span data-fx-n></span><button type="button" class="vfx-clear" data-fx-clear hidden>Clear filters</button></div></div>';
  }
  function wireFacets(root) {
    var bar = $('[data-fx]', root); if (!bar) return; var sel = {}, rows = $$('[data-fx-row]', root);
    /* Compact: each filter group becomes one dropdown that keeps its live counts */
    bar.classList.add('vfx-compact');
    $$('.vfx-g', bar).forEach(function (g) {
      if (g.classList.contains('vfx-dd')) return; var lab = $('.vpz-fk', g), opts = $$('.vpz-f', g); if (!lab || !opts.length) return;
      g.classList.add('vfx-dd'); var tr = document.createElement('button'); tr.type = 'button'; tr.className = 'vfx-tr'; tr.setAttribute('aria-haspopup', 'true'); tr.setAttribute('aria-expanded', 'false');
      tr.innerHTML = '<span class="vfx-tk">' + esc(lab.textContent) + '</span><b class="vfx-tv"></b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
      var menu = document.createElement('div'); menu.className = 'vfx-menu'; menu.hidden = true; menu.setAttribute('role', 'menu');
      opts.forEach(function (o) { o.setAttribute('role', 'menuitemradio'); menu.appendChild(o); }); g.innerHTML = ''; g.appendChild(tr); g.appendChild(menu);
    });
    var closeAll = function (except) { $$('.vfx-menu', bar).forEach(function (m) { if (m !== except) { m.hidden = true; m.previousSibling.setAttribute('aria-expanded', 'false'); } }); };
    bar.addEventListener('click', function (e) { var t = e.target.closest('.vfx-tr'); if (t) { var m = t.nextSibling; closeAll(m); m.hidden = !m.hidden; t.setAttribute('aria-expanded', String(!m.hidden)); return; } if (e.target.closest('.vfx-menu .vpz-f')) setTimeout(function () { closeAll(); }, 0); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.vfx-dd')) closeAll(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
    $$('.vpz-f.on', bar).forEach(function (b) { sel[b.getAttribute('data-fk')] = b.getAttribute('data-fv'); });
    var match = function (r, s) { return Object.keys(s).every(function (k) { return !s[k] || (' ' + (r.getAttribute('data-f-' + k) || '') + ' ').indexOf(' ' + s[k] + ' ') > -1; }); };
    var apply = function () {
      rows.forEach(function (r) { r.hidden = !match(r, sel); });
      $$('.vpz-f', bar).forEach(function (b) { var s2 = {}; Object.keys(sel).forEach(function (k) { s2[k] = sel[k]; }); s2[b.getAttribute('data-fk')] = b.getAttribute('data-fv'); var n = rows.filter(function (r) { return match(r, s2); }).length; b.querySelector('span').textContent = n; b.classList.toggle('on', (sel[b.getAttribute('data-fk')] || '') === b.getAttribute('data-fv')); b.classList.toggle('none', !n); });
      $$('.vfx-dd', bar).forEach(function (g) { var on = $('.vpz-f.on', g), v = on ? on.getAttribute('data-fv') : ''; var t = $('.vfx-tv', g); t.textContent = v ? (on.childNodes[0].textContent || '').trim() : 'All'; g.classList.toggle('set', !!v); });
      var shown = rows.filter(function (r) { return !r.hidden; });
      $('[data-fx-n]', bar).textContent = 'Showing ' + shown.length + ' of ' + rows.length; $('[data-fx-clear]', bar).hidden = !Object.keys(sel).some(function (k) { return sel[k]; });
      var sum = function (k) { return shown.reduce(function (a, r) { return a + (+r.getAttribute('data-v-' + k) || 0); }, 0); };
      $$('[data-fx-sum]', root).forEach(function (e) { var k = e.getAttribute('data-fx-sum'), v = k === 'ctr' ? (sum('i') ? (sum('c') / sum('i') * 100).toFixed(2) + '%' : '—') : sum(k), f = e.getAttribute('data-fx-fmt'); e.textContent = k === 'ctr' ? v : f === 'k$' ? '$' + (v >= 1e3 ? Math.round(v / 1e3) + 'k' : v) : f === 'k' ? (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'k' : v) : v.toLocaleString(); });
      var empty = $('[data-fx-empty]', root); if (empty) empty.hidden = !!shown.length;
    };
    var sync = function () { if (!bar.hasAttribute('data-fx-url')) return; var parts = location.hash.split('?'), qs = {}; (parts[1] || '').split('&').forEach(function (kv) { if (kv) { var x = kv.split('='); qs[x[0]] = x[1]; } }); Object.keys(sel).forEach(function (k) { if (sel[k]) qs[k] = sel[k]; else delete qs[k]; }); if (qs.ini) delete qs.from; var str = Object.keys(qs).map(function (k) { return k + '=' + qs[k]; }).join('&'); try { history.replaceState(null, '', location.pathname + location.search + parts[0] + (str ? '?' + str : '')); } catch (e2) {} };
    bar.addEventListener('click', function (e) { var b = e.target.closest('.vpz-f'); if (b) { var k = b.getAttribute('data-fk'), v = b.getAttribute('data-fv'); sel[k] = v && sel[k] === v && b.hasAttribute('data-fx-toggle') ? '' : v; apply(); sync(); } if (e.target.closest('[data-fx-clear]')) { sel = {}; apply(); sync(); } });
    apply();
  }
  var AD_STATUS = { 'Q4 Enterprise Pipeline': ['tired', 'waiting', 'pacing'], 'Healthcare CFO: get paid': ['good'], '2026-Q4-Customer-TryIt-NA': ['tired'], 'GO Prep': ['pacing'], 'Q4 Pipeline Search': ['pacing'], 'Enterprise Retargeting': ['pacing'], 'AI answers: comparison': ['waiting'], '2026-Q4-EMEA-TAL-ABX': [], '2026-Q4-ENT-TAL-NA-ABX': [] };
  function adOwner(a) { var o = holderFor('paid', a[1]); return o ? o.id : ''; }
  /* Content: every piece in one list, filterable */
  function contentLibrary() {
    var all = allAssets(), K = {}, O = {}, IN = {};
    all.forEach(function (a) { K[a.it.kind] = 1; IN[a.i.id] = 1; var o = holderFor('content', a.i.id); if (o) O[o.id] = o; });
    var perf = function (a) { var p = a.p; return !p || a.it.status !== 'live' ? 'new' : p[9] === 'not' ? 'tired' : p[9] === 'working' ? 'working' : 'watch'; };
    var h = '<div class="v-ns vcl">' + wsHead('All content', 'Every email, ad, page, event and sales asset across your initiatives. Combine filters to find what needs work; each count shows what a filter would leave.');
    var cDraft = all.filter(function (a) { return a.it.status === 'draft' || a.it.status === 'building' || a.it.status === 'decision'; }).length, cTired = all.filter(function (a) { return perf(a) === 'tired'; }).length, cReq = requests(function (r) { return r.to === 'content'; });
    h += mojoBrief('This week Mojo drafted <b>' + cDraft + ' pieces</b> for review and flagged <b>' + cTired + ' that stopped working</b>, with replacements written from what’s winning.' + (cReq.length ? ' <b>' + cReq.length + (cReq.length === 1 ? ' request' : ' requests') + '</b> from teammates ' + (cReq.length === 1 ? 'is' : 'are') + ' waiting on content.' : ''), cDraft ? '<a href="' + HOME + '#w/content/build">Review ' + cDraft + ' drafts →</a>' : cTired ? '<a href="' + HOME + '#w/content/improve">Replace what’s tired →</a>' : '');
    h += facetBar([{ k: 'kind', label: 'Type', opts: Object.keys(K).map(function (k) { return [k, KIND_LABEL[k] || k]; }) }, { k: 'ini', label: 'Initiative', opts: Object.keys(IN).map(function (id) { return [id, initiative(id).name]; }) }, { k: 'owner', label: 'Owner', opts: Object.keys(O).map(function (id) { return [id, first(O[id].name)]; }) }, { k: 'st', label: 'Status', opts: [['live', 'Live'], ['decision', 'Waiting on a decision'], ['draft', 'In draft'], ['planned', 'Planned']] }, { k: 'perf', label: 'How it’s doing', opts: [['working', 'Working'], ['tired', 'Tired'], ['watch', 'Watch'], ['new', 'Not live yet']] }]);
    h += '<div class="vcl-list">' + all.map(function (a) { var o = holderFor('content', a.i.id), st = a.it.status === 'building' ? 'draft' : a.it.status, pf = perf(a); return '<a class="vcl-r" data-fx-row data-f-kind="' + a.it.kind + '" data-f-ini="' + a.i.id + '" data-f-owner="' + (o ? o.id : '') + '" data-f-st="' + st + '" data-f-perf="' + pf + '" href="' + assetHref(a.key) + '">' + kindIc(a.it) + '<span class="vcl-n"><b>' + esc(a.it.name) + '</b><small><span class="v-nav-dot" style="background:' + hue(a.i.id) + '"></span>' + esc(a.i.name) + ' · ' + esc(KIND_LABEL[a.it.kind] || a.it.kind) + '</small></span><span class="vcl-s">' + esc(a.it.stat || '') + '</span><span class="vcl-p p-' + pf + '">' + ({ working: 'Working', tired: 'Tired', watch: 'Watch', 'new': 'Not live yet' })[pf] + '</span><span class="vcl-o">' + (o ? av(o, 'xs') + esc(first(o.name)) : '') + '</span></a>'; }).join('') + '<p class="vie-empty" data-fx-empty hidden>Nothing matches these filters. <button type="button" class="vfx-clear" onclick="this.closest(\'.vcl\').querySelector(\'[data-fx-clear]\').click()">Clear filters</button></p></div>';
    return h + pointer([['What’s working and what isn’t:', '#w/content/results', 'Results'], ['What to fix:', '#w/content/improve', 'Optimize']]) + '</div>';
  }
  function contentOverview() {
    var all = allAssets(), by = { decision: [], draft: [], planned: [], live: 0 };
    all.forEach(function (a) { var st = a.it.status; if (st === 'decision') by.decision.push(a); else if (st === 'draft' || st === 'building') by.draft.push(a); else if (st === 'planned') by.planned.push(a); else by.live++; });
    var reqs = requests(function (r) { return r.to === 'content'; }).sort(function (a, b) { return day(rqDue(a)) - day(rqDue(b)); });
    var h = '<div class="v-ns vco"><p class="vco-sum"><b>' + by.live + '</b> live<span>·</span><b>' + by.decision.length + '</b> waiting on a decision<span>·</span><b>' + by.draft.length + '</b> in draft<span>·</span><b>' + by.planned.length + '</b> planned<span>·</span><b>' + reqs.length + '</b> requests</p>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Requests for content <small>From teammates, by due date</small></h3>' + (reqs.length ? reqs.map(function (r) { var f = rqFrom(r), st = rqState(r).st, dd = rqDue(r); return '<a class="vco-row" href="' + HOME + '#feed">' + av(f, 'xs') + '<span class="vco-n"><b>' + esc(r.title) + '</b><small>From ' + esc(first(f.name)) + ' · ' + esc(initiative(r.initiative).name) + ' · about ' + mins(r.mins) + '</small></span><span class="vco-st">' + (st === 'accepted' ? 'Accepted' : st === 'moved' ? 'New date asked' : 'Not accepted') + '</span><span class="v-due' + (day(dd) < TODAY ? ' late' : day(dd) - TODAY <= 864e5 ? ' soon' : '') + '">' + I.calendar + esc(dueText(dd)) + '</span></a>'; }).join('') : '<p class="v-calm">No open requests.</p>') + '</section>';
    var grp = function (title, sub, list) { if (!list.length) return ''; return '<section class="vpp-card"><h3 class="v-sub-h">' + title + ' <small>' + sub + '</small></h3>' + list.map(function (a) { return '<a class="vco-row" href="' + HOME + '#w/content?go=' + a.key + '">' + kindIc(a.it) + '<span class="vco-n"><b>' + esc(a.it.name) + '</b><small><span class="v-nav-dot" style="background:' + hue(a.i.id) + '"></span>' + esc(a.i.name) + ' · ' + esc(KIND_LABEL[a.it.kind] || '') + '</small></span><span class="vco-st">' + esc(a.it.status === 'decision' ? 'Needs a decision' : a.it.status === 'planned' ? 'Planned' : 'Draft') + '</span></a>'; }).join('') + '</section>'; };
    h += '<div class="vpp-cols">' + grp('Waiting on a decision', 'Holding up campaigns', by.decision) + grp('In draft', 'Being made now', by.draft) + '</div>' + grp('Planned', 'Not started', by.planned);
    return h + pointer([['What’s working and what isn’t:', '#w/content/results', 'Results'], ['What to fix and what’s missing:', '#w/content/improve', 'Improve']]) + '</div>';
  }
  /* ---------- Ad campaigns: every ad campaign, one page per campaign, routines and rules ---------- */
  var ADS = [
    ['GO Prep', 'healthcare', 'google', 4800, 15000, 31200, 260, 7, 3, 1, 20, 'Check $10,200 before moving budget', 'Flight ended Dec 4 at 32% spent'],
    ['Q4 Pipeline Search', 'healthcare', 'google', 5200, 15000, 64800, 870, 12, 4, 0, 0, 'Check $9,800 before moving budget', 'Flight ended Dec 4 at 35% spent'],
    ['Q4 Enterprise Pipeline', 'healthcare', 'linkedin', 28000, 31000, 179960, 1718, 22, 38, 9, 560, 'Review delivery', '90% spent; frequency is 7.2'],
    ['Healthcare CFO: get paid', 'healthcare', 'linkedin', 24000, 36000, 126400, 1710, 27, 41, 9, 620, 'Keep: best cost per opportunity', 'Best performer this quarter'],
    ['Healthcare surging accounts', 'healthcare', 'demandbase', 24000, 40000, 1320000, 980, 11, 38, 7, 520, 'Keep: reaches the 38 surging accounts', 'Steady on the surging accounts'],
    ['2026-Q4-Customer-TryIt-NA', 'winback', 'demandbase', 2700, 4000, 292100, 321, 3, 14, 1, 60, 'Test a wider audience', 'Reaching the same 120 accounts every week'],
    ['2026-Q4-EMEA-TAL-ABX', 'winback', 'demandbase', 800, 2000, 83500, 78, 1, 4, 0, 0, 'Test a wider audience', 'Low reach outside the UK'],
    ['2026-Q4-ENT-TAL-NA-ABX', 'winback', 'demandbase', 1000, 2500, 106300, 73, 0, 3, 0, 0, 'Check audience and ads', '42% of impressions went outside your lists'],
    ['Enterprise Retargeting', 'winback', 'linkedin', 6000, 13500, 42000, 390, 6, 6, 2, 90, 'Check $7,500 before moving budget', 'Adds little once intent is accounted for'],
    ['AI answers: comparison', 'answers', 'linkedin', 6400, 12000, 41200, 520, 9, 14, 1, 60, 'Swap in the new comparison page', 'Clicks land on an old page']
  ];
  var ADCH = { google: ['Google Ads', 'google-ads.svg'], linkedin: ['LinkedIn Ads', 'linkedin.png'], demandbase: ['Demandbase Ads', 'demandbase.png'] };
  /* ---------- Detail pages share one frame: where you are, what it means, what to do next, what sales did ---------- */
  /* One zoom spine: Q1 › Initiative › Item. Replaces tabs and breadcrumbs; each level is a click out. */
  function zoomBar(levels, extra) {
    var up = levels.length > 1 ? levels[levels.length - 2][1] : null;
    return '<nav class="v-zoom" aria-label="Where you are">' + (up ? '<a class="v-zo" href="' + HOME + up + '" title="Zoom out to ' + esc(levels[levels.length - 2][0]) + '" aria-label="Zoom out">' + SV('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>') + '</a>' : '<span class="v-zo off">' + SV('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>') + '</span>') + levels.map(function (l, k) { var last = k === levels.length - 1; return (k ? '<span class="v-zs">›</span>' : '') + (last ? '<span class="v-zc">' + esc(l[0]) + (l[2] ? '<em>' + esc(l[2]) + '</em>' : '') + '</span>' : '<a class="v-zl" href="' + HOME + l[1] + '">' + esc(l[0]) + '</a>'); }).join('') + '</nav>' + (extra || '');
  }
  var ZTYPE = { 'Campaigns': 'Campaign', 'Ad campaigns': 'Ad campaign', 'Audiences': 'Audience', 'Content': 'Content', 'AEO': 'Buyer question' };
  function crumb3(iid, wsHref, wsLabel, name) {
    var i = initiative(iid), t = $('.wtitle'); if (!t) return;
    t.innerHTML = zoomBar([['Q1 2027', '#plan']].concat(i ? [[i.name, '#i/' + i.id]] : []).concat([[name, null, ZTYPE[wsLabel] || wsLabel]]));
  }
  function acctsFor(iid, seed) {
    var s = hsh(seed || ''), all = acctAll().filter(function (a) { return a.inis.indexOf(iid) > -1; });
    var pick = all.filter(function (a) { return (hsh(a.slug) + s) % 4 !== 0; });
    return pick.length >= 4 ? pick : all;
  }
  var REJ = ['Timing: budget isn’t set until Q3', 'Already in talks with a competitor', 'Too small for an AE', 'Wrong contact: needs the CFO'];
  function rejWhy(a) { return REJ[hsh(a.slug + 'r') % REJ.length]; }
  function handState(a) { var st = (S.hand || {})[a.slug]; if (st) return st; if (a.stage === 'Opportunity') return 'accepted'; if (a.stage !== 'Sales-ready') return ''; var k = hsh(a.slug) % 7; return k === 0 ? 'rejected' : k === 1 ? 'nurture' : 'waiting'; }
  function salesPath(accts, o) {
    o = o || {};
    var hq = '#w/pipeline/handoffs' + (o.iid ? '?from=' + o.iid : '');
    var eng = accts.filter(function (a) { return a.stage !== 'Aware'; }), sent = accts.filter(function (a) { return a.stage === 'Sales-ready' || a.stage === 'Opportunity'; });
    var acc = sent.filter(function (a) { return handState(a) === 'accepted'; }), opp = accts.filter(function (a) { return a.stage === 'Opportunity'; });
    var wait = sent.filter(function (a) { return handState(a) === 'waiting'; }), late = wait.filter(function (a) { return a.waitH > 4; });
    var c = o.counts || [accts.length, eng.length, sent.length, acc.length, opp.length];
    var steps = [[c[0], 'target accounts'], [c[1], 'engaged'], [c[2], 'sent to sales'], [c[3], 'accepted by an AE'], [c[4], 'opportunities']];
    var say = late.length ? '<b class="warn">' + late.length + (late.length === 1 ? ' account has' : ' accounts have') + ' waited over 4 hours for an AE.</b> Nudge the AE before the interest cools. <a href="' + HOME + hq + '">See who’s waiting →</a>'
      : wait.length ? wait.length + ' waiting for an AE, all inside the 4-hour goal.'
      : (o.counts ? c[2] : sent.length) ? 'Sales picked up every account sent to them.'
      : 'Nothing has gone to sales yet. An account goes once it fits, shows intent and has 2 people engaged.';
    var h = '<section class="vsp"><div class="vsp-h"><h3 class="v-sub-h">Path to sales <small>From first touch to an opportunity in Salesforce</small></h3><a href="' + HOME + hq + '">Every handoff →</a></div>';
    var rejL = sent.filter(function (a) { return handState(a) === 'rejected'; }), recL = sent.filter(function (a) { return handState(a) === 'nurture'; });
    var back = c[2] - c[3], nRej = o.counts ? (back > 0 ? Math.max(1, Math.round(back * .6)) : 0) : rejL.length, nRec = o.counts ? Math.max(0, back - nRej) : recL.length;
    var why = {}, pool = rejL.length ? rejL : accts; for (var wk = 0; wk < nRej; wk++) { var rr = rejWhy(pool[wk % pool.length] || { slug: 'x' + wk }).split(':')[0]; why[rr] = (why[rr] || 0) + 1; }
    var loop = nRej || nRec ? '<p class="vsp-loop"><b>Sales sent ' + (nRej + nRec) + ' back.</b> ' + (nRej ? nRej + ' rejected (' + Object.keys(why).map(function (k) { return k.toLowerCase() + (why[k] > 1 ? ' ×' + why[k] : ''); }).join(', ') + ')' : '') + (nRej && nRec ? ' · ' : '') + (nRec ? nRec + ' recycled to nurture' : '') + '. Mojo uses the reasons to tighten what counts as sales-ready.</p>' : '';
    h += '<ol class="vsp-steps">' + steps.map(function (s, k) { return '<li' + (k === 2 ? ' class="key"' : '') + '><b>' + Number(s[0]).toLocaleString() + '</b><span>' + s[1] + '</span></li>'; }).join('') + '</ol><p class="vsp-say">' + say + '</p>' + loop;
    if (o.rows && sent.length) {
      h += '<div class="vsp-t"><div class="vsp-r vsp-hd"><span>Account sales got</span><span class="vsp-why">Why it went to sales</span><span class="vsp-ae">AE</span><span>Status</span></div>' + sent.slice(0, o.rows).map(function (a) {
        var st = handState(a), lbl = st === 'accepted' ? (a.stage === 'Opportunity' ? 'Opportunity' : 'Accepted') : st === 'waiting' ? 'Waiting ' + a.waitH + 'h' : st === 'sent' ? 'Sent' : st === 'nurture' ? 'Recycled to nurture' : st === 'rejected' ? 'Rejected: ' + rejWhy(a).split(':')[0].toLowerCase() : '—';
        return '<a class="vsp-r" href="' + HOME + '#acct/' + a.slug + '"><span class="vsp-a">' + acctLogo(a) + '<b>' + esc(a.name) + '</b></span><span class="vsp-why">' + (st === 'rejected' ? '<span class="vsp-fb"><q>' + esc(rejWhy(a)) + '</q> said ' + esc(first(a.ae)) + '. <b>Mojo changed:</b> ' + esc(REJ_FIX[rejWhy(a)] || 'its readiness scoring') + '</span>' : esc(a.why)) + '</span><span class="vsp-ae">' + esc(a.ae) + '</span><span class="vsp-st s-' + st + (st === 'waiting' && a.waitH > 4 ? ' late' : '') + '" title="' + (st === 'rejected' ? esc(rejWhy(a)) : '') + '">' + lbl + '</span></a>';
      }).join('') + '</div>' + (o.counts && c[2] > Math.min(sent.length, o.rows) ? '<p class="vsp-more">Showing the ' + Math.min(sent.length, o.rows) + ' most recent of ' + c[2] + '. <a href="' + HOME + hq + '">See all of them →</a></p>' : sent.length > o.rows ? '<p class="vsp-more"><a href="' + HOME + hq + '">All ' + sent.length + ' accounts sales got →</a></p>' : '');
    }
    return h + '</section>';
  }
  function pathCounts(R, O, E, sr) {
    R = Math.max(R || 0, O || 0); O = O || 0;
    var sent = Math.max(Math.round(O * 1.3), Math.round(R * (sr || .22))), eng = Math.max(E || Math.round(R * .6), sent + 2);
    if (eng > R) R = eng; var acc = Math.min(sent, Math.max(O, Math.round(sent * .88)));
    return [R, eng, sent, acc, O];
  }
  function iniCounts(iid) { var st = ((assetsFor(iid).journey || {}).stages) || []; var g = function (re) { var x = st.filter(function (s) { return re.test(s[0]); })[0]; return x ? +x[1] : null; }; return st.length >= 4 ? [st[0][1], g(/engaged|re-engaged/i) || st[1][1], g(/sales-ready/i) || st[2][1], g(/accepted/i) || st[3][1], g(/opportunit/i) || st[st.length - 1][1]] : null; }
  function campCounts(iid, p, f) {
    var num = function (t) { var m = String(t || '').replace(/,/g, '').match(/\d+/); return m ? +m[0] : 0; }, ic = iniCounts(iid) || [];
    var R = /account|tier/i.test(p.size) ? num(p.size) : /regist/i.test(p.metric) ? num(p.metric) : /opps/i.test(p.size) ? num(p.size) : ic[0] || 40;
    var hh = hsh(p.name);
    return pathCounts(R, f[0] || 0, Math.round(R * (.48 + (hh % 17) / 100)), .14 + (hh % 13) / 100);
  }
  function nextBox(text, href, label) { return '<div class="vnx1"><span class="vnx1-k">What to do next</span><p>' + text + (href ? ' <a href="' + HOME + href + '">' + esc(label) + ' →</a>' : '') + '</p></div>'; }

  /* ---------- One campaign: what it is, how it's doing, its steps, and what sales did with it ---------- */
  function campBy(c) { var k = String(c || '').split('~'), i = initiative(k[0]); if (!i) return null; var p = ((assetsFor(i.id).journey || {}).programs || []).filter(function (x) { return slugify(x.name) === k[1]; })[0]; if (!p) Object.keys(S.ideaAdded || {}).forEach(function (n) { if (S.ideaAdded[n] === i.id && slugify(n) === k[1]) p = ideaProg(n); }); return p ? { i: i, p: p } : null; }
  function campHref(iid, name) { return HOME + '#w/campaigns/c?c=' + iid + '~' + slugify(name); }
  var CP_KINDS = { 'Sales play': ['doc', 'email'], 'Email nurture': ['email'], 'Event': ['event'], 'Website': ['page'], 'Paid': ['ad'], 'Direct mail': ['doc'] };
  function campPage(q) {
    var cp = campBy(q.c); if (!cp) return '<div class="v-ns"><p class="v-none">That campaign isn’t on the plan anymore. <a href="' + HOME + '#w/campaigns">See every campaign →</a></p></div>';
    var i = cp.i, p = cp.p, s = q.s || '', f = (D.programPerf || {})[p.name] || [0, 0, '—', 'new', ''], t = PT[p.type] || ['play', '#6147ad', ''];
    var lane = ((D.touches || {})[i.id] || []).filter(function (l) { return l.program === p.name; })[0], steps = lane ? lane.items.slice().sort(function (a, b) { return day(a[0]) - day(b[0]); }) : [];
    var upcoming = steps.filter(function (it) { return day(it[0]) >= TODAY; }), done = steps.length - upcoming.length, accts = acctsFor(i.id, p.name), href = campHref(i.id, p.name);
    var h = '<div class="v-ns vcp1"><header class="vcp1-h"><span class="vcp1-ic" style="color:' + t[1] + '">' + t[2] + '</span><div><span class="vcp1-k">' + esc(p.type) + statusChip(p.status) + '</span><h2>' + esc(p.name) + '</h2></div></header>';
    if (!s) {
      h += '<div class="vcp1-story">' + progStory(i.id, p) + '</div>';
      if (p.status !== 'live') h += buildChecklist(i, p);
      h += '<section class="vcp1-how"><h3 class="v-sub-h">How it’s doing ' + verdChip(f[3]) + '</h3><p>' + esc(f[4]) + '</p><div class="vna-kpis">' + [[p.size, 'reach'], [p.metric, 'so far'], [f[0] || '—', 'opportunities'], [f[1] ? rfmt(f[1], '$k') : '—', 'pipeline'], [f[2], 'cost per opportunity']].map(function (x) { return '<div><b>' + esc(String(x[0])) + '</b><span>' + x[1] + '</span></div>'; }).join('') + '</div></section>';
      var nx = upcoming[0] ? ' Next up: ' + esc(upcoming[0][1]) + ' on ' + esc(fmtDate(upcoming[0][0])) + '.' : '';
      h += f[3] === 'working' ? nextBox('It’s working, so keep it running.' + nx, '#w/campaigns/c?c=' + i.id + '~' + slugify(p.name) + '&s=steps', 'See the steps')
        : f[3] === 'watch' || f[3] === 'not' ? nextBox(esc(f[4]) + ' Look at what Mojo would change before it costs more.', '#w/campaigns/optimize?from=' + i.id, 'Review changes')
        : nextBox('It hasn’t started.' + nx + ' Check the steps before it goes out.', '#w/campaigns/c?c=' + i.id + '~' + slugify(p.name) + '&s=steps', 'Check the steps');
      h += salesPath(accts, { iid: i.id, counts: campCounts(i.id, p, f) }) + '<p class="vsp-link"><a href="' + href + '&s=sales">See each account sales got from this campaign →</a></p>';
    } else if (s === 'steps') {
      h += '<p class="vcp1-lead">' + (steps.length ? done + ' of ' + steps.length + ' steps done. Each step goes out on its date unless you pause it.' : 'No steps yet.') + ' <a href="' + HOME + '#i/' + i.id + '/journey">Change the steps in the journey →</a></p>';
      if (steps.length) h += '<ol class="vpd-steps vcp1-steps">' + steps.map(function (it, k) { var past = day(it[0]) < TODAY; return '<li class="' + (past ? 'done' : it === upcoming[0] ? 'next' : '') + '"><span class="vpd-dot"></span><span class="vpd-d">' + esc(fmtDate(it[0])) + '</span><span class="vpd-t">' + (it[2] ? '<img src="assets/' + it[2] + '" alt="">' : '') + esc(it[1]) + '</span></li>'; }).join('') + '</ol>';
      var kinds = CP_KINDS[p.type] || [], items = (((assetsFor(i.id).content || {}).items) || []).filter(function (it) { return kinds.indexOf(it.kind) > -1; });
      var ads = ADS.filter(function (a) { return a[1] === i.id && (p.ch || []).some(function (c) { return c.indexOf(a[2]) === 0; }); });
      if (items.length) h += '<section class="vcp1-uses"><h3 class="v-sub-h">Content it sends</h3>' + items.map(function (it) { return '<a href="' + HOME + '#w/content?go=a-' + slugify(it.name) + '&from=' + i.id + '"><b>' + esc(it.name) + '</b><span>' + statusChip(it.status) + esc(it.stat) + '</span></a>'; }).join('') + '</section>';
      if (ads.length) h += '<section class="vcp1-uses"><h3 class="v-sub-h">Ad campaigns behind it</h3>' + ads.map(function (a) { return '<a href="' + adHref(a) + '"><b><img src="assets/' + ADCH[a[2]][1] + '" alt="">' + esc(a[0]) + '</b><span>$' + a[3].toLocaleString() + ' spent · ' + esc(a[11]) + '</span></a>'; }).join('') + '</section>';
    } else {
      h += '<p class="vcp1-lead">Accounts this campaign warmed up enough to hand to sales. Each one goes to the AE in Slack and Salesforce with the buying group and talking points. The goal is an answer within 4 hours.</p>' + salesPath(accts, { iid: i.id, rows: 12, counts: campCounts(i.id, p, f) });
    }
    return h + pointer([['The initiative this belongs to:', '#i/' + i.id, i.name], ['Every campaign side by side:', '#w/campaigns', 'Campaigns']]) + '</div>';
  }
  function adBy(sl) { return ADS.filter(function (a) { return slugify(a[0]) === sl; })[0] || null; }
  function adHref(a) { return HOME + '#w/media/ad?c=' + slugify(a[0]); }
  function adList(q) {
    var f = (q && q.ch) || '', fi = (q && q.from) || '', inI = function (a) { return inScope(a[1]) || a[1] === fi; }, list = ADS.filter(inI), tot = { s: 0, i: 0, c: 0 };
    list.forEach(function (a) { tot.s += a[3]; tot.i += a[5]; tot.c += a[6]; });
    var k = function (n) { return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n); };
    var h = '<div class="v-ns vad2">' + wsHead('Ad campaigns', (function () { var n2 = ADS.filter(inI).length; return (n2 === ADS.length ? 'All ' + n2 : n2 + ' of ' + ADS.length) + ' ad campaigns across LinkedIn, Google and Demandbase, with the one thing to do next on each. Click one for its page and what sales did with it.'; })());
    h += '<div class="vna-kpis">' + [['$' + k(tot.s), 'spent', 's', 'k$'], [k(tot.i), 'impressions', 'i', 'k'], [tot.c.toLocaleString(), 'clicks', 'c', ''], [(tot.c / tot.i * 100).toFixed(2) + '%', 'click-through rate', 'ctr', '']].map(function (x) { return '<div><b data-fx-sum="' + x[2] + '" data-fx-fmt="' + x[3] + '">' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('') + '</div>';
    var owners = {}; ADS.filter(inI).forEach(function (a) { var o = holderFor('paid', a[1]); if (o) owners[o.id] = o; });
    h += facetBar([{ k: 'ch', label: 'Channel', sel: f, opts: [['linkedin', 'LinkedIn'], ['google', 'Google Ads'], ['demandbase', 'Demandbase']] }, { k: 'ini', label: 'Initiative', sel: fi, opts: initiatives().filter(function (i) { return ADS.some(function (a) { return a[1] === i.id; }); }).map(function (i) { return [i.id, i.name]; }) }, { k: 'owner', label: 'Owner', opts: Object.keys(owners).map(function (id) { return [id, first(owners[id].name)]; }) }, { k: 'st', label: 'Status', opts: [['tired', 'Tired creative'], ['waiting', 'Waiting on someone'], ['pacing', 'Pacing issue'], ['good', 'Doing well']] }]);
    h += '<div class="vadt"><div class="vadt-r vna-h"><span>Campaign</span><span>Spend</span><span>Impressions</span><span>Clicks</span><span>CTR</span><span>Next step</span></div>' + list.map(function (a) { var i = initiative(a[1]), pc = Math.round(a[3] / a[4] * 100); return '<a class="vadt-r" data-fx-row data-f-ch="' + a[2] + '" data-f-ini="' + a[1] + '" data-f-owner="' + adOwner(a) + '" data-f-st="' + (AD_STATUS[a[0]] || []).join(' ') + '" data-v-s="' + a[3] + '" data-v-i="' + a[5] + '" data-v-c="' + a[6] + '" href="' + adHref(a) + '"><span class="vadt-n"><img src="assets/' + ADCH[a[2]][1] + '" alt="' + ADCH[a[2]][0] + '"><span><b>' + esc(a[0]) + '</b><small><span class="v-nav-dot" style="background:' + hue(a[1]) + '"></span>' + esc(i ? i.name : '') + '</small></span></span><span class="vadt-sp"><b>$' + a[3].toLocaleString() + '</b><i><s style="width:' + pc + '%"></s></i><small>' + pc + '% of $' + k(a[4]) + '</small></span><span>' + a[5].toLocaleString() + '</span><span>' + a[6].toLocaleString() + '</span><span>' + (a[6] / a[5] * 100).toFixed(2) + '%</span><span class="vadt-nx"><b>' + esc(a[11]) + ' →</b><small>' + esc(a[12]) + '</small></span></a>'; }).join('') + '</div><p class="vcr-note">Each platform’s numbers use its own reporting, over the same complete days. Demandbase counts accounts reached, so its click-through rate isn’t comparable to LinkedIn’s or Google’s.</p>';
    return h + pointer([['Spend and pacing across all of them:', '#w/media', 'Overview'], ['Checks that run on every ad campaign:', '#w/ops/rules', 'Routines and rules']]) + '</div>';
  }
  function adPage(q) {
    var a = adBy(q.c) || ADS[0], s = q.s || '', i = initiative(a[1]), ch = ADCH[a[2]], pc = Math.round(a[3] / a[4] * 100), cpo = a[9] ? Math.round(a[3] / a[9]) : 0;
    var accs = acctAll().filter(function (x) { return x.inis.indexOf(a[1]) > -1; }).slice(0, Math.min(6, a[8]));
    var h = '<div class="v-ns vad2">';
    if (s === 'creatives') {
      var ads0 = allAssets().filter(function (x) { return x.it.kind === 'ad' && x.it.img; }), mineA = ads0.filter(function (x) { return x.i.id === a[1]; }), ads = (mineA.length ? mineA : ads0).slice(0, 4), cw = holderFor('content', a[1]);
      h += '<p class="vadc-lead">These creatives live in Content, so there’s one copy of each. Open one to see how it does everywhere it runs.' + (cw ? ' ' + esc(first(cw.name)) + ' owns them.' : '') + ' <a href="' + HOME + '#w/content?from=' + a[1] + '">All creatives in Content →</a></p>';
      h += '<div class="vadc">' + ads.map(function (x, n) { var pf = x.p && x.p[0] === 'CTR' ? x.p : null, ctr = pf ? pf[1] : [0.92, 0.61, 1.12, 0.38][n], tired = pf ? pf[9] === 'not' : ctr < 0.5; return '<section class="vadc-c' + (tired ? ' tired' : '') + '"><a class="vadc-open" href="' + assetHref(x.key) + '"><img src="' + x.it.img + '" alt=""><b>' + esc(x.it.name) + '</b></a><span>' + ctr.toFixed(2) + '% click-through' + (tired ? ' · tired: ' + esc(pf ? pf[10].split(':')[0].replace(/\.$/, '') : 'clicks down 41% in 2 weeks') : '') + '</span>' + (tired ? '<a href="#" data-ad-rev="Message|Retire “' + esc(x.it.name) + '” and swap in a fresh version|Clicks back near 0.9% within a week">Swap it →</a>' : '') + '</section>'; }).join('') + '</div>';
      return h + '</div>';
    }
    if (s === 'results') return h + liftView().replace('Most touches <b>look</b>', 'Parts of ' + esc(a[0]) + ' <b>look</b>') + '</div>';
    if (s === 'optimize') {
      var ops = [['Budget', a[11], a[12]], ['Audience', 'Exclude accounts already in an open opportunity', 'Sales is already talking to them; saves about 8% of spend'], ['Message', 'Retire the ad with falling clicks', 'Click-through down 41% in two weeks']];
      h += '<section class="vpp-card"><h3 class="v-sub-h">What Mojo would change <small>Each one opens a review first. Nothing changes until you confirm.</small></h3>' + ops.map(function (o) { return '<div class="vadx"><span>' + o[0] + '</span><div><b>' + esc(o[1]) + '</b><small>' + esc(o[2]) + '</small></div><a href="#" data-ad-rev="' + esc(o[0] + '|' + o[1] + '|' + o[2]) + '">Review →</a></div>'; }).join('') + '</section>';
      return h + '</div>';
    }
    h += '<p class="vadp-lead">' + (a[2] === 'google' ? 'Search ads on Google' : a[2] === 'linkedin' ? 'Sponsored content on LinkedIn' : 'Account-based display on Demandbase') + ' for ' + esc(i ? i.name : '') + '. It spent <b>$' + a[3].toLocaleString() + '</b> of <b>$' + a[4].toLocaleString() + '</b>. ' + esc(a[12]) + '.</p>';
    h += '<div class="vadp-k"><div class="vadp-sp"><span class="vadp-l">Spent <small>' + ch[0] + '</small></span><b>$' + a[3].toLocaleString() + '</b><small>' + pc + '% of $' + a[4].toLocaleString() + ' · $' + (a[4] - a[3]).toLocaleString() + ' left</small><i class="vadp-bar"><s style="width:' + pc + '%"></s></i><div class="vadp-m">' + [['Impressions', a[5] >= 1e6 ? (a[5] / 1e6).toFixed(1) + 'M' : (a[5] / 1e3).toFixed(1) + 'K'], ['Clicks', a[6].toLocaleString()], ['CTR', (a[6] / a[5] * 100).toFixed(2) + '%'], ['Conversions', a[7]]].map(function (m) { return '<span><small>' + m[0] + '</small><b>' + m[1] + '</b></span>'; }).join('') + '</div></div>' + [['Engaged accounts', a[8], 'Visited your site after a click', 'Demandbase site visits'], ['Opportunities', a[9], 'Opened after engagement', 'Salesforce'], ['Pipeline', a[10] ? '$' + a[10] + 'K' : '—', cpo ? '$' + cpo.toLocaleString() + ' per opportunity' : 'None yet', 'Salesforce']].map(function (m) { return '<div><span class="vadp-l">' + m[0] + '</span><b>' + m[1] + '</b><small>' + m[2] + '</small><em>via ' + m[3] + '</em></div>'; }).join('') + '</div>';
    h += salesPath(acctsFor(a[1], a[0]), { iid: a[1], counts: pathCounts(Math.max(a[8] * 3, 12), a[9], a[8]) });
    h += '<div class="vadp-two"><div>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Accounts that visited after a click <small>Shows timing, not cause</small><a href="' + HOME + '#w/audiences/accounts?from=' + a[1] + '">See the audience →</a></h3>' + (accs.length ? '<div class="vadt vadt-a"><div class="vadt-r vna-h"><span>Account</span><span>Last visit</span><span>Stage</span><span>Opportunity</span></div>' + accs.map(function (x, n) { return '<a class="vadt-r" href="' + acctHref(x.name) + '"><span class="vadt-n">' + acctLogo(x) + '<b>' + esc(x.name) + '</b></span><span>' + ['Today', 'Yesterday', '3 days ago', '4 days ago', '1 week ago', '2 weeks ago'][n] + '</span><span>' + esc(x.stage) + '</span><span>' + (/Opportunity/.test(x.stage) ? '$25K' : '—') + '</span></a>'; }).join('') + '</div>' : '<p class="vcr-note">No target accounts have visited after a click yet.</p>') + '<p class="vcr-note">From Demandbase and Salesforce.</p></section>';
    var days = [3600, 3750, 3890, 3800, 3970, 4080, 4200].map(function (v) { return Math.round(v * a[3] / 27290); }), mx = Math.max.apply(null, days);
    h += '<section class="vpp-card"><h3 class="v-sub-h">Spend by day <small>Last 7 days · ' + ch[0] + '</small></h3><div class="vadd">' + days.map(function (v, n) { return '<div><small>$' + v.toLocaleString() + '</small><i style="height:' + Math.round(v / mx * 100) + '%" class="' + (n === 6 ? 'now' : '') + '"></i><span>' + ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'][n] + '</span></div>'; }).join('') + '</div></section></div>';
    h += '<aside class="vpp-card vadp-read"><h3 class="v-sub-h">Mojo’s read</h3><p>' + esc(a[12]) + '. ' + (pc < 60 ? 'Check results before moving the rest.' : 'Delivery is on plan.') + '</p><div class="vadp-dec"><small>Next step</small><b>' + esc(a[11]) + '</b><a href="#" data-ad-rev="Budget|' + esc(a[11]) + '|' + esc(a[12]) + '">Review →</a></div><a class="vie-lnk" href="#" data-ad-ask>Ask Mojo about this campaign →</a></aside></div>';
    return h + '</div>';
  }
  var AD_ROUT = [['UTM checker', 'Every link in every ad, daily', 'All 214 links tagged; fixed 6 on its own this week', 'ok'], ['Pacing watch', 'Every flight, daily', '3 flights ended under half spent: $90k unused', 'warn'], ['Creative fatigue', 'Every ad, nightly', '2 ads tired; swaps drafted for you', 'warn'], ['Conversion tracking', 'Every campaign, hourly', 'Broke on 6 campaigns Nov 3; Mojo found the tag', 'warn'], ['Audience overlap', 'Weekly', '31% overlap between two LinkedIn audiences; merge drafted', 'ok'], ['Naming convention', 'When a campaign is created', '31 of 33 follow it', 'ok']];
  var AD_SRC = [['Google Ads', 'google-ads.svg', '9 campaigns · conversions import', 'Synced 12 min ago', 'Conversions for 2 campaigns aren’t importing'], ['LinkedIn Ads', 'linkedin.png', '6 campaigns · company-level reach', 'Synced 8 min ago', 'Reports companies, not your account list'], ['Demandbase Ads', 'demandbase.png', '5 campaigns · account-level reach', 'Synced 1 hour ago', '']];
  var AD_RULES = [['Frequency cap', 'Pause an ad when a person sees it more than 5 times a week', 'Mojo does it'], ['Budget pacing', 'Flag when spend is 15% ahead of or behind the calendar', 'Mojo warns'], ['UTM rules', 'utm_source, utm_medium and utm_campaign on every link', 'Mojo fixes'], ['Naming', 'Quarter-Region-Segment-Tactic, e.g. 2026-Q4-EMEA-TAL-ABX', 'Mojo warns'], ['New claims in ads', 'Brand and legal review before launch', 'Needs a person']];
  function adRoutines() {
    var h = '<div class="v-ns vad2">' + wsHead('Routines and rules for ads', 'What Mojo checks on every ad campaign, where the data comes from, and the rules it holds every campaign to.');
    h += '<section class="vpp-card"><h3 class="v-sub-h">Routines <small>Running on every ad campaign</small><a href="' + HOME + '#routines">All routines →</a></h3>' + AD_ROUT.map(function (r) { return '<div class="vadr"><i class="' + r[3] + '"></i><span><b>' + esc(r[0]) + '</b><small>' + esc(r[1]) + '</small></span><span>' + esc(r[2]) + '</span>' + (r[3] === 'warn' ? '<a href="' + HOME + '#feed">See it in the Feed →</a>' : '<em>All clear</em>') + '</div>'; }).join('') + '</section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Where the numbers come from</h3><div class="vads">' + AD_SRC.map(function (s) { return '<div class="vads-c"><img src="assets/' + s[1] + '" alt=""><b>' + s[0] + '</b><small>' + s[2] + '</small><span>' + s[3] + '</span>' + (s[4] ? '<em>' + esc(s[4]) + '</em>' : '<em class="ok">Complete</em>') + '</div>'; }).join('') + '</div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Best practices <small>Your team’s rules for every ad campaign</small><a href="' + HOME + '#w/rules">Change them →</a></h3>' + AD_RULES.map(function (r) { return '<div class="vadr vadr2"><span><b>' + esc(r[0]) + '</b><small>' + esc(r[1]) + '</small></span><em class="' + (/does|fixes/.test(r[2]) ? 'auto' : /warns/.test(r[2]) ? 'warn' : 'you') + '">' + r[2] + '</em></div>'; }).join('') + '</section>';
    return h + '</div>';
  }
  function wireAds(root) {
    $$('[data-ad-rev]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); var v = b.getAttribute('data-ad-rev').split('|'); openDrawerHtml('<div class="v-drawer-head"><div><h3>Review this change</h3><p>' + esc(v[0]) + ' · nothing happens until you confirm</p></div><button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body vie vrv"><h4 class="vrv-t">' + esc(v[1]) + '</h4><section><span class="vnx-k">What to expect</span><p>' + esc(v[2]) + '. Mojo checks in 2 weeks against accounts it held back.</p></section>' + whyHtml(v[0]) + '<p class="vrv-safe">You can undo it for 24 hours. It goes in the audit log either way.</p></div><div class="v-drawer-foot"><button type="button" class="vt-btn" data-v-close>Cancel</button><button type="button" class="vt-btn primary" data-ad-go>Make this change</button></div>', function (el) { $$('[data-v-close]', el).forEach(function (x) { x.addEventListener('click', closeDrawer); }); $('[data-ad-go]', el).addEventListener('click', function () { closeDrawer(); b.outerHTML = '<em class="vin-sent">Done. Mojo will report back in 2 weeks</em>'; }); }); }); });
    var ask = $('[data-ad-ask]', root); if (ask) ask.addEventListener('click', function (e) { e.preventDefault(); askChat('What should I do about this ad campaign?'); });
  }
  function mediaTab(key) {
    var parts = paidTiles().split(SEPX), h = '<div class="v-ns">';
    if (!key) {
      var alerts = [], g = goalModel(), sp = 0, tot = 0;
      initiatives().forEach(function (i) { var m = assetsFor(i.id).media; if (m) { sp += m.budget.spent; tot += m.budget.total; } });
      var d = Math.round((sp / tot - g.f) * 100);
      if (Math.abs(d) > 5) alerts.push(['warn', (d > 0 ? 'Spending faster than the quarter is passing' : 'Spending slower than the quarter is passing'), d > 0 ? 'At this rate it runs out before March.' : 'Some budget may go unspent.', '#w/media/improve', 'Rebalance']);
      allAssets().filter(function (a) { return a.it.kind === 'ad' && a.p && a.p[9] === 'not'; }).forEach(function (a) { alerts.push(['bad', '“' + a.it.name + '” is tired', a.p[10], '#w/media/improve', 'Refresh']); });
      var tr = decision('d_track'); if (tr && isOpen(tr)) alerts.push(['bad', 'Conversion tracking stopped on 6 campaigns', 'Results look worse than they are until it’s fixed.', '#w/campaigns/improve', 'Fix']);
      h += '<section class="vmw"><h3 class="v-sub-h">What’s wrong <small>' + (alerts.length ? alerts.length + ' things need attention' : 'Nothing right now') + '</small></h3>' + alerts.map(function (a) { return '<div class="vmw-r s-' + a[0] + '"><i></i><span><b>' + esc(a[1]) + '</b><small>' + esc(a[2]) + '</small></span><a href="' + HOME + a[3] + '">' + esc(a[4]) + ' →</a></div>'; }).join('') + '</section>';
      h += '<div class="v-home-grid v-g2"><div class="v-mod">' + parts[0] + '</div><div class="v-mod">' + parts[1] + '</div></div>';
      return h + '</div>';
    }
    if (key === 'build') {
      var up = []; Object.keys(D.touches || {}).forEach(function (iid) { (D.touches[iid] || []).forEach(function (l) { l.items.forEach(function (it) { if (/linkedin|google|demandbase/.test(it[2] || '') && day(it[0]) > TODAY) up.push([day(it[0]), it, iid, l.program]); }); }); });
      up.sort(function (a, b) { return a[0] - b[0]; });
      h += '<section class="vpp-card"><h3 class="v-sub-h">Going live on paid channels <small>Next launches, by date</small></h3>' + (up.length ? up.map(function (u) { return (function () { var d = new Date(u[0] + 12 * 36e5), dd = Math.round((u[0] - TODAY) / 864e5), ch = /linkedin/.test(u[1][2]) ? 'LinkedIn' : /google/.test(u[1][2]) ? 'Google Ads' : 'Demandbase'; return '<a class="vgl-r" href="' + HOME + '#i/' + u[2] + '/journey"><span class="vgl-d"><small>' + d.toLocaleDateString('en-US', { month: 'short' }) + '</small><b>' + d.getDate() + '</b></span><span class="vgl-n"><b>' + esc(u[1][1]) + '</b><small><span class="v-nav-dot" style="background:' + hue(u[2]) + '"></span>' + esc(initiative(u[2]).name) + ' · ' + esc(u[3]) + '</small></span><span class="vgl-ch"><img src="assets/' + u[1][2] + '" alt="">' + ch + '</span><span class="vgl-in">' + (dd <= 1 ? 'Tomorrow' : 'In ' + dd + ' days') + '</span><span class="vgl-go">Preview →</span></a>'; })(); }).join('') : '<p class="v-calm">Nothing scheduled.</p>') + '</section>';
      initiatives().forEach(function (i) { var m = assetsFor(i.id).media; if (!m) return; GO.from = i.id; GO.native = true; h += '<section class="v-ns-sec"><div class="v-ns-h"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><a href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a><small>$' + m.budget.spent + 'k of $' + m.budget.total + 'k</small></div><div class="v-ns-card">' + mediaArea(m) + '</div></section>'; });
      GO.native = false; return h + '</div>';
    }
    if (key === 'improve') {
      var ads = allAssets().filter(function (a) { return a.it.kind === 'ad' && a.p && (a.p[9] === 'not' || a.p[9] === 'watch'); });
      h += '<section class="vpp-card"><h3 class="v-sub-h">Tired creative <small>Ads slipping below your usual results</small></h3>' + ads.map(function (a) { return '<div class="vco-row">' + kindIc(a.it) + '<span class="vco-n"><b>' + esc(a.it.name) + ' ' + verdChip(a.p[9]) + '</b><small>' + esc(a.p[10]) + '</small></span><button type="button" class="vt-btn" data-askcreative data-i="' + a.i.id + '">Ask ' + esc(first(routeTo('content', a.i.id).name)) + ' for new creative</button></div>'; }).join('') + '</section>';
      var decs = openDecisions(function (d2) { return d2.ws === 'paid'; });
      h += '<section class="vpp-card"><h3 class="v-sub-h">Rebalance spend <small>Moves Mojo recommends</small></h3>' + (decs.length ? decs.map(function (d2) { var who = routeTo(d2.seat, d2.initiative); return '<div class="vco-row"><span class="v-nav-dot" style="background:' + hue(d2.initiative) + '"></span><span class="vco-n"><b>' + esc(d2.title) + '</b><small>' + esc(d2.body) + '</small></span><button type="button" class="vie-lnk vdec-l" data-v-dec="' + d2.id + '">' + (who.id === me().id ? 'Decide →' : 'See it →') + '</button></div>'; }).join('') : '<p class="v-calm">Spend is where it should be.</p>') + '</section>';
      return h + '</div>';
    }
    var mix = D.pipelineMix || {}, cmx = Math.max.apply(null, (mix.channels || []).map(function (c) { return c[1]; })) || 1;
    h += '<div class="vpp-cols"><div class="v-mod">' + parts[1] + '</div><section class="vpp-card"><h3 class="v-sub-h">Pipeline by channel <small>This quarter</small></h3>' + (mix.channels || []).map(function (c) { return '<div class="vpp-row ch"><span class="vpp-n">' + (c[2] ? '<img src="assets/' + c[2] + '" alt="">' : '<span class="vpp-noic"></span>') + esc(c[0]) + '</span><span class="vpp-b"><i style="width:' + (c[1] / cmx * 100) + '%"></i></span><b>' + money(c[1]) + '</b><span class="vpp-pct">' + Math.round(c[1] / D.goal.now * 100) + '%</span></div>'; }).join('') + '</section></div>';
    return h + '</div>';
  }
  /* engaged %, meeting %, opps, pipeline $M, cost per opp; null = too early to judge */
  var AUD_RES = { 'Mid-market healthcare ICP': [56, 6, 41, 2.6, 2900], 'Surging this week': [89, 37, 9, 1.3, 1900], 'Revenue-cycle buying group': [61, 9, 8, 0.6, 3400], 'Pricing-page visitors': [100, 19, 4, 0.3, 1600], 'Closed-lost Tier 1': [65, 30, 9, 1.1, 4200], 'Woke up this week': [100, 33, 1, 0.1, 900], 'Webinar registrants': null, 'Tier 1 executives': null, 'New executives': null };
  function audienceResults(hl) {
    var rows = []; initiatives().forEach(function (i) { var a = assetsFor(i.id).audiences; (a && a.lists || []).forEach(function (l) { rows.push({ i: i, l: l, r: AUD_RES[l[0]] }); }); });
    var judged = rows.filter(function (x) { return x.r; }).map(function (x) { x.per = x.r[3] * 1000 / x.l[2]; return x; }).sort(function (a, b) { return b.per - a.per; });
    var mx = Math.max.apply(null, judged.map(function (x) { return x.per; }).concat([1]));
    var verdict = function (x) { if (!x.r) return ['Too early', '']; return x.r[1] >= 25 ? ['Working', 'ok'] : x.r[1] >= 9 ? ['Watch', 'mid'] : ['Broad, low yield', 'warn']; };
    var h = '<div class="v-ns var2">' + nextUp('audres');
    h += '<section class="vpp-card"><h3 class="v-sub-h">Pipeline per 100 accounts <small>Which lists are worth reaching. Bigger isn’t better.</small></h3><div class="var2-bars">' + judged.map(function (x) { return '<a class="var2-b vna-go' + (hl && slugify(x.l[0]) === hl ? ' hl' : '') + '" href="' + audHref(x.l[0]) + '"><span class="var2-n"><span class="v-nav-dot" style="background:' + hue(x.i.id) + '"></span>' + esc(x.l[0]) + '</span><span class="var2-tr"><i style="width:' + Math.max(2, x.per / mx * 100) + '%"></i></span><b>' + (x.per * 100 >= 1000 ? '$' + (Math.round(x.per) / 10) + 'M' : '$' + Math.round(x.per * 100) + 'k') + '</b></a>'; }).join('') + '</div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">From reached to pipeline <small>This quarter, every audience</small></h3><div class="var2-t"><div class="var2-r vna-h"><span>Audience</span><span>Accounts</span><span>Engaged</span><span>Booked a meeting</span><span>Opps</span><span>Cost per opp</span><span>Verdict</span></div>' + rows.map(function (x) {
      var r = x.r, v = verdict(x), bar = function (p) { return '<span class="var2-m"><i style="width:' + p + '%"></i></span><em>' + p + '%</em>'; };
      return '<a class="var2-r vna-go' + (hl && slugify(x.l[0]) === hl ? ' hl' : '') + '" href="' + audHref(x.l[0]) + '"><span class="vna-n"><span class="v-nav-dot" style="background:' + hue(x.i.id) + '"></span><span><b>' + esc(x.l[0]) + '</b><small>' + esc(x.l[1]) + ' · ' + esc(x.i.name) + '</small></span></span><span class="vna-num">' + Number(x.l[2]).toLocaleString() + '</span><span class="var2-c">' + (r ? bar(r[0]) : '<small>—</small>') + '</span><span class="var2-c">' + (r ? bar(r[1]) : '<small>' + esc(x.l[7]) + '</small>') + '</span><span class="vna-num">' + (r ? r[2] : '—') + '</span><span>' + (r && r[4] ? '$' + r[4].toLocaleString() : '—') + '</span><span class="var2-v ' + v[1] + '">' + v[0] + '</span></a>';
    }).join('') + '</div></section>';
    return h + pointer([['Every target account:', '#w/audiences/accounts', 'Accounts'], ['Change who’s in a list:', '#w/audiences/build', 'Build']]) + '</div>';
  }
  function aeoResults() {
    var w = webTiles(), t = w[0].split(SEPX);
    return '<div class="v-ns"><div class="v-home-grid v-g2"><div class="v-mod">' + t[0] + '</div><div class="v-mod">' + t[1] + '</div></div><div class="v-mod-full">' + w[1] + '</div></div>';
  }
  var OPS_AREA = {
    campaigns: [['warn', '6 campaigns stopped recording conversions on Nov 3', 'Fix tracking', '#feed'], ['warn', '4 campaigns have no matching Salesforce campaign', 'Create them', '#w/ops'], ['ok', 'UTMs on 96% of links; 3 are missing a campaign tag', 'See the 3', '#w/ops'], ['ok', 'Names follow your convention on 31 of 33 campaigns']],
    audiences: [['warn', 'LinkedIn match rate dropped from 84% to 78%', 'Add 214 company pages', '#w/ops'], ['warn', '34 possible duplicate contacts across these lists', 'Review them', '#w/ops'], ['ok', 'EU contacts without consent are left out automatically (2,040)'], ['ok', 'Every list refreshed in the last 2 days']],
    pipeline: [['warn', 'Mojo → SDR handoff is at 92%, below your 95% goal', 'See routing', '#w/pipeline/handoffs'], ['warn', '$0.4M of pipeline has no campaign attached', 'Attach with Mojo’s matches', '#w/ops'], ['ok', 'Lifecycle stages write to Salesforce every hour'], ['ok', 'Scoring re-checked against won deals on Dec 1: still predictive']],
    media: [['warn', 'Google Ads conversions aren’t importing to Salesforce for 2 campaigns', 'Fix the import', '#w/ops'], ['ok', 'Spend syncs hourly from 3 ad platforms'], ['ok', 'No campaign is over its budget cap']],
    content: [['warn', 'Demo form: 12 submissions missing Company', 'Fill from email domain', '#w/ops'], ['ok', 'Every form maps to Salesforce fields'], ['ok', 'Spam filter blocked 41 junk submissions this week']],
    aeo: [['warn', '2 pages have no structured data, so AI answers can’t read their facts', 'See the 2 pages', '#w/aeo/improve'], ['ok', 'AI answer tracking ran today across 4 engines']]
  };
  function opsChecks(id) {
    var rows = OPS_AREA[id]; if (!rows || lens() !== 'ops') return '';
    var n = rows.filter(function (r) { return r[0] === 'warn'; }).length;
    return '<section class="vpp-card vopc"><h3 class="v-sub-h">Ops checks <small>' + (n ? n + ' need' + (n === 1 ? 's' : '') + ' a look' : 'All clear') + ' · data, tracking and sync for this area</small><a href="' + HOME + '#w/ops">Data health →</a></h3>' + rows.map(function (r) { return '<div class="vopc-r"><i class="' + r[0] + '"></i><span>' + esc(r[1]) + '</span>' + (r[2] ? '<a href="' + HOME + r[3] + '">' + esc(r[2]) + ' →</a>' : '<em>OK</em>') + '</div>'; }).join('') + '</section>';
  }
  /* ---------- Campaign results views, carried over from the original campaign report ---------- */
  var CR_Q = { target: 6400, reached: 5312, engaged: 1378, opps: 57, pipeline: 2.1, goal: 2.5, spend: 304, budget: 350, costGoal: 5000 };
  var CR_CH = [['LinkedIn Ads', 'linkedin.png', 104, null, 'LinkedIn reports companies, not your target-account list.', 0, 26, 1.05], ['Demandbase Ads', 'demandbase.png', 130, 5312, '', 1192, 13, 0.485], ['Google Ads', 'google-ads.svg', 70, null, 'Google Ads doesn’t report accounts. Mojo links search clicks to accounts through site visits.', 186, 18, 0.565]];
  var CR_KIND = { exp: ['Saw the ad', 'The ad platform reported the ad was shown to this account.'], assoc: ['Lined up in time', 'Ad exposure matched to Salesforce accounts. It shows timing, not cause.'], eng: ['Engaged', 'An identified account clicked or visited your site.'] };
  var CR_FIND = [['318 of 412 accounts reached on both Demandbase and LinkedIn never clicked LinkedIn. A click report counts none of that reach.', 'assoc', '#w/campaigns/channels'], ['42% of Demandbase impressions went to accounts outside your target lists.', 'exp', '#w/audiences'], ['Reached accounts spent 41 days in Evaluation on average, against 58 for target accounts no ad reached.', 'assoc', '#w/pipeline'], ['CTV used a third of spend but lines up with 5% of pipeline.', 'assoc', '#w/media'], ['61% of stalled Evaluation accounts had fewer than three buyer roles engaged.', 'eng', '#w/audiences']];
  var CR_DEL = [['Demandbase Ads', 'demandbase.png', 50664, 49294176, 29131, 'Demandbase summary', 'Demandbase reports this total itself.'], ['Google Ads', 'google-ads.svg', 42159, 105059, 5408, 'Mojo sum', 'Mojo added up the campaign-level numbers from Google Ads.'], ['LinkedIn Ads', 'linkedin.png', 28013, 179960, 1718, 'Mojo sum', 'Mojo added up the campaign-level numbers from LinkedIn Ads.']];
  var CR_QTR = [['Pipeline from target accounts', '~$1.8M', '$2.1M', '+18%', 85, 100, '$2.5M goal', ''], ['Target accounts reached', '~4.9K', '5,312', '+9%', 92, 100, 'of 6,400', ''], ['Spend', '~$327K', '$304K', '−7%', 100, 93, 'of $350K budget', 'mid'], ['Cost per opportunity', '~$6.0K', '~$5.3K', '−12%', 100, 88, '$5K goal', '']];
  var CR_EVID = [['Pipeline from target accounts', 'The account match lines Q4 campaigns up with $2.1M in pipeline.', 'Demandbase accounts and Salesforce opportunities', 'Confirm the account match and compare against the holdout.'], ['Cost per opportunity', '$304K in spend over 57 opportunities is about $5.3K each.', 'Ad platform spend and Salesforce opportunities', 'Confirm which opportunities can be linked to campaigns.'], ['CTV pacing', 'CTV used 33% of spend and lines up with 5% of pipeline.', 'Demandbase Ads delivery and Salesforce', 'Confirm final spend and flight dates before cutting it.'], ['Buying-group coverage', '61% of stalled Evaluation accounts had fewer than three roles engaged.', 'Demandbase buying groups and journey stages', 'Find the missing roles before adding spend.']];
  function crKind(k) { return '<span class="vcr-kind ' + k + '" tabindex="0" title="' + esc(CR_KIND[k][1]) + '">' + esc(CR_KIND[k][0]) + '</span>'; }
  function crMoney(m) { return m >= 1 ? '$' + (Math.round(m * 100) / 100) + 'M' : '$' + Math.round(m * 1000) + 'k'; }
  function campResults(q) {
    var v = q.s || '';
    if (v === 'impact') {
      var Q = CR_Q, pct = function (a, b) { return Math.round(a / b * 100); };
      var h = '<p class="vcr-answer">Your ads reached <b>' + pct(Q.reached, Q.target) + '% of target accounts</b>. Those accounts went on to open <b>' + Q.opps + ' opportunities</b> worth <b>$' + Q.pipeline + 'M</b> in pipeline, at about $5.3k each against a $5k goal.</p>';
      var m = function (val, lab, sub, bar, k) { return '<div class="vcr-m"><b>' + val + '</b><span>' + lab + '</span>' + (bar != null ? '<i class="vcr-bar"><s style="width:' + Math.min(100, bar * 100) + '%"></s></i>' : '') + '<small>' + sub + '</small>' + (k ? crKind(k) : '') + '</div>'; };
      h += '<div class="vcr-two"><section class="vpp-card"><h3 class="v-sub-h">Reach <small>Did we reach and move the right accounts?</small></h3><div class="vcr-ms">' + m(Q.reached.toLocaleString(), 'target accounts saw your ads', pct(Q.reached, Q.target) + '% of ' + Q.target.toLocaleString(), Q.reached / Q.target, 'exp') + m(Q.engaged.toLocaleString(), 'of them engaged', pct(Q.engaged, Q.reached) + '% of those reached', Q.engaged / Q.reached, 'eng') + '</div></section><section class="vpp-card"><h3 class="v-sub-h">Outcome <small>What it lines up with in Salesforce</small></h3><div class="vcr-ms">' + m(Q.opps, 'opportunities', 'from reached accounts', null, 'assoc') + m('$' + Q.pipeline + 'M', 'pipeline', 'of a $' + Q.goal + 'M goal', Q.pipeline / Q.goal, 'assoc') + '</div></section></div>';
      h += '<section class="vpp-card"><h3 class="v-sub-h">By channel <small>Cheapest opportunity first. Blank where a platform can’t report it, with the reason.</small></h3><div class="vcr-t"><div class="vcr-r vna-h"><span>Channel</span><span>Spend</span><span>Accounts reached</span><span>Engaged</span><span>Opps</span><span>Pipeline</span><span>Cost per opp</span></div>' + CR_CH.slice().sort(function (a, b) { return a[2] / a[6] - b[2] / b[6]; }).map(function (c, n) { var cpo = Math.round(c[2] * 1000 / c[6]); return '<div class="vcr-r"><span class="vcr-ch"><img src="assets/' + c[1] + '" alt="">' + c[0] + '</span><span>$' + c[2] + 'k</span><span>' + (c[3] ? c[3].toLocaleString() : '<em class="vcr-na" title="' + esc(c[4]) + '">Not reported</em>') + '</span><span>' + (c[5] ? c[5].toLocaleString() : '—') + '</span><span>' + c[6] + '</span><span>' + crMoney(c[7]) + '</span><span class="' + (cpo > 5000 ? 'warn' : 'ok') + '">$' + cpo.toLocaleString() + (n === 0 ? ' <small>best</small>' : '') + '</span></div>'; }).join('') + '</div><p class="vcr-note">Each number keeps its platform’s own reporting window; Mojo doesn’t blend them.</p></section>';
      h += '<section class="vpp-card"><h3 class="v-sub-h">What Mojo noticed <small>Each finding says how sure it is</small></h3><div class="vcr-legend">' + Object.keys(CR_KIND).map(function (k) { return crKind(k) + '<span>' + esc(CR_KIND[k][1]) + '</span>'; }).join('') + '</div>' + CR_FIND.map(function (f) { return '<div class="vcr-f"><p>' + esc(f[0]) + '</p>' + crKind(f[1]) + '<a href="' + HOME + f[2] + '">Look closer →</a></div>'; }).join('') + '</section>';
      return h;
    }
    if (v === 'lift') return liftView();
    if (v === 'delivery') {
      var tot = CR_DEL.reduce(function (t, c) { return [t[0] + c[2], t[1] + c[3], t[2] + c[4]]; }, [0, 0, 0]);
      var h2 = '<div class="vna-kpis">' + [['$' + Math.round(tot[0] / 1000) + 'k', 'spent'], [(tot[1] / 1e6).toFixed(1) + 'M', 'impressions'], [tot[2].toLocaleString(), 'clicks'], ['$' + (tot[0] / tot[2]).toFixed(2), 'average cost per click']].map(function (k) { return '<div><b>' + k[0] + '</b><span>' + k[1] + '</span></div>'; }).join('') + '</div>';
      h2 += '<section class="vpp-card"><h3 class="v-sub-h">Delivery by platform <small>Same complete days for every platform</small></h3><div class="vcr-t vcr-del"><div class="vcr-r vna-h"><span>Platform</span><span>Spend</span><span>Share</span><span>Impressions</span><span>Clicks</span><span>CTR</span><span>Where the number comes from</span></div>' + CR_DEL.map(function (c) { return '<div class="vcr-r"><span class="vcr-ch"><img src="assets/' + c[1] + '" alt="">' + c[0] + '</span><span>$' + Math.round(c[2] / 1000) + 'k</span><span><i class="vcr-bar sm"><s style="width:' + Math.round(c[2] / tot[0] * 100) + '%"></s></i>' + Math.round(c[2] / tot[0] * 100) + '%</span><span>' + c[3].toLocaleString() + '</span><span>' + c[4].toLocaleString() + '</span><span>' + (c[4] / c[3] * 100).toFixed(2) + '%</span><span class="vcr-src" title="' + esc(c[6]) + '">' + esc(c[5]) + '</span></div>'; }).join('') + '</div><p class="vcr-note">Demandbase reports reach to accounts, so its click-through rate isn’t comparable to LinkedIn’s or Google’s. Compare cost per opportunity in Impact instead.</p></section>';
      return h2;
    }
    if (v === 'quarter') {
      var h3 = '<p class="vcr-answer">Q4 beat Q3 on every measure except spend, which came in <b>$46k under budget</b>. Cost per opportunity is close to the $5k goal but not there yet.</p><section class="vpp-card"><h3 class="v-sub-h">Q4 against Q3</h3><div class="vcr-qs">' + CR_QTR.map(function (r) { return '<div class="vcr-q"><span class="vcr-qn">' + esc(r[0]) + '<small>' + esc(r[6]) + '</small></span><div class="vcr-qb"><span><i style="width:' + r[4] + '%"></i><em>Q3 ' + r[1] + '</em></span><span class="now ' + r[7] + '"><i style="width:' + r[5] + '%"></i><em>Q4 ' + r[2] + '</em></span></div><b class="' + (r[7] || 'ok') + '">' + r[3] + '</b></div>'; }).join('') + '</div></section>';
      h3 += '<section class="vpp-card"><h3 class="v-sub-h">Before you repeat it <small>What each number rests on, and what to check first</small></h3><div class="vcr-ev">' + CR_EVID.map(function (e) { return '<div class="vcr-e"><b>' + esc(e[0]) + '</b><p>' + esc(e[1]) + '</p><dl><dt>From</dt><dd>' + esc(e[2]) + '</dd><dt>Check first</dt><dd>' + esc(e[3]) + '</dd></dl></div>'; }).join('') + '</div></section>';
      return h3;
    }
    return nextUp('campaigns') + programTable();
  }
  function nativeSpace(id) {
    var h = '<div class="v-ns">';
    var decs = openDecisions(function (d) { return SPACE_WS[id].indexOf(d.ws) >= 0; });
    if (decs.length) h += '<section class="vc-decs2 v-ns-decs">' + decs.map(function (d) { var p2 = routeTo(d.seat, d.initiative); return '<div class="vc-drow"><span class="vc-dec-dot"></span>' + av(p2, 'xs') + '<span class="vc-dec-who">' + esc(p2.id === me().id ? 'You decide' : first(p2.name) + ' to decide') + '</span><span class="vc-dec-t">' + esc(d.title) + ' <small>· ' + esc(initiative(d.initiative).name) + '</small></span><button type="button" class="vc-dec-go" data-v-dec="' + d.id + '">' + (p2.id === me().id ? 'Decide' : 'View') + '</button></div>'; }).join('') + '</section>';
    if (id === 'campaigns') {
      h += goingOut() + programTable();
      initiatives().forEach(function (i) {
        var j = assetsFor(i.id).journey; if (!j || !j.programs || !j.programs.length) return; GO.from = i.id; GO.native = true;
        h += '<section class="v-ns-sec"><div class="v-ns-h"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><a href="' + HOME + '#i/' + i.id + '/journey">' + esc(i.name) + '</a><small>' + j.programs.length + ' campaigns</small><a class="v-ns-more" href="' + HOME + '#i/' + i.id + '/journey">See the journey →</a></div>' + progCards(j.programs) + '</section>';
      });
    } else if (id === 'media') {
      var parts = paidTiles().split(SEPX);
      h += '<div class="v-home-grid v-g2"><div class="v-mod">' + parts[0] + '</div><div class="v-mod">' + parts[1] + '</div></div>';
      initiatives().forEach(function (i) {
        var m = assetsFor(i.id).media; if (!m) return; GO.from = i.id; GO.native = true;
        h += '<section class="v-ns-sec"><div class="v-ns-h"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><a href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a><small>$' + m.budget.spent + 'k of $' + m.budget.total + 'k</small></div><div class="v-ns-card">' + mediaArea(m) + '</div></section>';
      });
    }
    GO.native = false;
    return h + '</div>';
  }

  /* ---------- Reports: one library; each role sees its own first ---------- */
  var CAD = { weekly: ['Every Friday', 'Fri Dec 11'], monthly: ['First of the month', 'Fri Jan 1'], quarterly: ['After each quarter', 'Mon Jan 4'], none: ['Not scheduled', ''] };
  var RAREA = [['pipeline', 'Pipeline'], ['campaigns', 'Campaigns'], ['media', 'Ad campaigns'], ['content', 'Content'], ['aeo', 'AEO'], ['custom', 'Made by your team']];
  var RIC = { pipeline: 'pipeline', media: 'paid', campaigns: 'campaigns', content: 'content', aeo: 'aeo', audiences: 'audiences', custom: 'brief' };
  var PAST_WRAPS = [
    ['Week of Nov 30', 'Fri Dec 4', 'Marketing update, week of Nov 30\n\nPipeline: $6.9M of the $12M Q1 goal, 97% of pace. On track to finish near $11.2M.\n\nWhat moved\n• Healthcare added $0.6M; the surging account play booked 9 meetings.\n• The personal-recap play went out to 40 closed-lost accounts.\n• Perplexity started citing the healthcare FAQ.\n\nDecided this week\n• Launch the denials nurture to 212 accounts\n• Cap the “Every buyer” ad at 5 views per person\n\nWatching\n• Tier 1 win-back is at 84% of pace\n\nComing up\n• Dec 7: Healthcare retargeting (Healthcare pipeline)\n• Dec 9: Email 2 (Tier 1 win-back)'],
    ['Week of Nov 23', 'Wed Nov 25', 'Marketing update, week of Nov 23\n\nPipeline: $6.2M of the $12M Q1 goal, 96% of pace. On track to finish near $11.0M.\n\nWhat moved\n• Short week. LinkedIn costs fell 12% while competitors paused.\n• The healthcare landing page passed 4% conversion.\n\nDecided this week\n• Move the webinar to Jan 14\n\nWatching\n• Webinar registrations are behind\n\nComing up\n• Nov 30: Personal recaps (Tier 1 win-back)'],
    ['Week of Nov 16', 'Fri Nov 20', 'Marketing update, week of Nov 16\n\nPipeline: $5.4M of the $12M Q1 goal, 95% of pace. On track to finish near $10.8M.\n\nWhat moved\n• Set the Q1 goal: $12M, with $4.2M from mid-market healthcare.\n• Planned the healthcare audiences, content, campaigns, media and AEO.\n\nDecided this week\n• Start with 212 healthcare accounts\n\nWatching\n• Nothing behind pace\n\nComing up\n• Nov 23: Healthcare landing page (Healthcare pipeline)']
  ];
  function rfmt(v, u) {
    if (v == null || v === '') return '—';
    if (u === '$M') return '$' + (Math.round(v * 10) / 10) + 'M';
    if (u === '$k') return v >= 1000 ? '$' + (Math.round(v / 100) / 10) + 'M' : '$' + (Math.round(v * 10) / 10) + 'k';
    if (u === '$') return '$' + Math.round(v).toLocaleString();
    if (u === '%') return (v && v < 1 ? v.toFixed(2) : Math.round(v * 10) / 10) + '%';
    if (u === 'h') return v + ' h';
    if (u === 'x') return Math.round(v) + '×';
    return Number(v).toLocaleString();
  }
  function rdelta(now, prev, u, better) {
    if (prev == null || now == null) return '';
    var d, txt, raw = now - prev;
    if (u === '%') { d = Math.abs(raw) < 1 ? Math.round(raw * 100) / 100 : Math.round(raw * 10) / 10; txt = (d > 0 ? '+' : '') + d + ' pts'; }
    else if (!prev) { d = now > 0 ? 1 : 0; txt = d ? 'New' : 'No change'; }
    else { d = Math.round(raw / prev * 100); txt = (d > 0 ? '+' : '') + d + '%'; }
    var cls = !better || !d ? 'flat' : (d > 0) === (better > 0) ? 'good' : 'bad';
    return '<span class="vr-d ' + cls + '">' + (d ? txt : 'No change') + '</span>';
  }
  function reportDefs() {
    var g = D.goal, gm = goalModel(), mix = D.pipelineMix || {}, inits = initiatives();
    var pv = function (s) { return parseFloat(String(s || '0').replace(/[^0-9.]/g, '')) || 0; };
    var prevI = { healthcare: 1.7, winback: 1.3, answers: 0.3, launch: 0 };
    var iniRows = inits.map(function (i) { return [i.name, pv((assetsFor(i.id).results || {}).pipeline), prevI[i.id] != null ? prevI[i.id] : 0, hue(i.id), '#i/' + i.id + '/flow']; }).concat([['Everything else', g.other, 2.8, '#c7c0cd']]);
    var sp = 0, tot = 0, spRows = []; inits.forEach(function (i) { var m = assetsFor(i.id).media, r = assetsFor(i.id).results || {}; if (m) { sp += m.budget.spent; tot += m.budget.total; spRows.push(['<span class="v-nav-dot" style="background:' + hue(i.id) + '"></span>' + esc(i.name), rfmt(m.budget.spent, '$k'), rfmt(m.budget.total, '$k'), esc(r.pipeline || '—'), esc(r.roi ? r.roi + ' ' + (r.roiNote || '') : '—')]); } });
    var ahead = Math.round((sp / tot - gm.f) * 100);
    var progs = []; inits.forEach(function (i) { var j = assetsFor(i.id).journey; (j && j.programs || []).forEach(function (p) { var f = (D.programPerf || {})[p.name]; if (f) progs.push([i, p, f]); }); });
    progs.sort(function (a, b) { return b[2][1] - a[2][1]; });
    var pOpps = progs.reduce(function (s, x) { return s + x[2][0]; }, 0), pPipe = progs.reduce(function (s, x) { return s + x[2][1]; }, 0), pWork = progs.filter(function (x) { return x[2][3] === 'working'; }).length;
    var assets = allAssets().filter(function (a) { return a.p && a.p[6]; }).sort(function (a, b) { return b.p[6] - a.p[6]; });
    var notW = allAssets().filter(function (a) { return a.p && a.p[9] === 'not'; });
    var ads = allAssets().filter(function (a) { return a.it.kind === 'ad' && a.p && a.p[4] && a.p[4].length; });
    var chPrev = { 'LinkedIn': 1.5, 'Sales plays (AE + SDR)': 1.5, 'Website + AI answers': 0.8, 'Email': 0.8, 'Demandbase': 0.6, 'Events': 0.5, 'Google Ads': 0.4 };
    var PCOL = ['#5b3fa0', '#1d7a4c', '#c2410c', '#2f5f9e'];
    var fPrev = [2400, 860, 170, 118, 9], fun = mix.funnel || [];
    var rate = function (a, b) { return Math.round(a / b * 100); };
    return [
      { id: 'board', name: 'Monthly board update', area: 'pipeline', roles: ['cmo', 'demand'], owner: 'cmo', q: 'Are we on track for Q1, and what’s driving it?', period: 'Quarter to date vs the same point last quarter', sched: { cad: 'monthly', to: 'Exec team (email)' }, sent: ['Dec 1', 'Nov 1', 'Oct 1'],
        read: 'Pipeline is <b>' + rfmt(g.now, '$M') + '</b> of the ' + rfmt(g.target, '$M') + ' goal, ' + g.pace + '% of pace, and on track to finish near ' + rfmt(gm.proj, '$M') + '. Healthcare is the reason: <b>$2.6M</b>, up from $1.7M at this point last quarter. Win-back is the soft spot at 82% of pace. Cost per opportunity fell 17% as more budget moved to LinkedIn.',
        kpis: [['Pipeline', g.now, 6.1, '$M', 1], ['Sourced by marketing', mix.sourced, 2.6, '$M', 1], ['Cost per opportunity', 2.4, 2.9, '$k', -1], ['Win rate', 24, 22, '%', 1]],
        chart: { type: 'bars', title: 'Pipeline by initiative', note: 'Quarter to date, against the same point last quarter', unit: '$M', nowL: 'This quarter', prevL: 'Last quarter', rows: iniRows },
        src: [['Pipeline overview', '#w/pipeline'], ['Big picture', '#system']] },
      { id: 'mojo', name: 'What Mojo did this month', area: 'pipeline', roles: ['cmo', 'ops', 'demand'], owner: 'cmo', q: 'What did Mojo do for us, and what is it worth?', period: 'November, compared with October', sched: { cad: 'monthly', to: 'Maya (email)' }, sent: ['Dec 1', 'Nov 1'],
        read: 'Mojo took <b>412 actions</b> in November inside your rules, and your team approved 38 more it suggested. That saved about <b>64 hours</b>. Campaigns Mojo ran or changed influenced <b>$1.9M</b> of pipeline. Your team undid 6 actions; each one is in the audit log with the reason. 5 of the 14 campaigns from your marketing automation tool now run in Mojo, and 5 more run side by side.',
        kpis: [['Actions Mojo took', 412, 288, '', 1], ['Hours saved', 64, 41, 'h', 1], ['Pipeline influenced', 1.9, 1.2, '$M', 1], ['Undone by your team', 6, 9, '', -1]],
        table: { title: 'Your stack, and how much of its work runs in Mojo', cols: ['Kind of tool', 'What it does for you', 'Now in Mojo', 'Still there'], num: [], rows: [['Marketing automation', 'Nurture emails, lists, forms, scoring', '5 of 14 campaigns, 5 more side by side', 'Newsletter, partner webhook, 2 others'], ['Webinar platform', 'Webinars', 'Registration and follow-up', 'Hosting the webinar'], ['CRM', 'Opportunities and sales activity', 'Campaign membership written back', 'Stays: it’s your system of record, and Mojo keeps it accurate'], ['Ad platforms', 'Ads', 'Audiences, budgets and creative tests', 'Stays: Mojo runs them through the API']] },
        src: [['Audit log', '#w/audit'], ['Bring campaigns in', '#w/import']] },
      { id: 'roi', name: 'Spend and return', area: 'media', roles: ['cmo', 'paid'], owner: 'paid', q: 'Where is the money going, and what is it buying?', period: 'Quarter to date', sched: { cad: 'weekly', to: '#marketing' }, sent: ['Dec 4', 'Nov 27', 'Nov 20'], act: 'd_budget',
        read: 'You’ve spent <b>' + rfmt(Math.round(sp), '$k') + '</b> of ' + rfmt(tot, '$k') + ' with ' + (ahead > 0 ? 'less' : 'more') + ' of the quarter gone. At this rate it runs out before March. Healthcare is the best use of the money at 30× pipeline per dollar. Win-back returns more per dollar, but it’s small.',
        kpis: [['Media spent', Math.round(sp), 82, '$k', 0], ['Pipeline per $1 spent', g.now * 1000 / sp, 61, 'x', 1], ['Budget used', Math.round(sp / tot * 100), null, '%', 0, 'The calendar is at ' + Math.round(gm.f * 100) + '%']],
        table: { title: 'By initiative', cols: ['Initiative', 'Spent', 'Budget', 'Pipeline', 'Return'], num: [1, 2, 3], rows: spRows },
        src: [['Media results', '#w/media/results'], ['What to fund next', '#w/pipeline/improve']] },
      { id: 'attribution', name: 'Sourced and influenced pipeline', area: 'pipeline', roles: ['cmo', 'demand', 'paid', 'ops'], owner: 'demand', q: 'Which channels create pipeline, and which help close it?', period: 'Quarter to date vs last quarter', sched: { cad: 'monthly', to: '#marketing' }, sent: ['Dec 1', 'Nov 1'],
        read: 'LinkedIn is now the top channel at <b>$2.1M</b>, up from $1.5M. Google Ads fell to $0.2M; it reaches the same accounts at a much higher cost. Website and AI answers grew fastest, mostly from the healthcare FAQ and landing page.',
        kpis: [['Sourced by marketing', mix.sourced, 2.6, '$M', 1], ['Influenced', mix.influenced, 3.5, '$M', 1], ['Share sourced', Math.round(mix.sourced / g.now * 100), 43, '%', 1]],
        chart: { type: 'bars', title: 'Pipeline by channel', note: 'First and last touch, shared evenly', unit: '$M', nowL: 'This quarter', prevL: 'Last quarter', rows: (mix.channels || []).map(function (c) { return [c[0], c[1], chPrev[c[0]] || 0]; }) },
        src: [['Pipeline results', '#w/pipeline/results']] },
      { id: 'programs', name: 'Campaign performance', area: 'campaigns', roles: ['demand', 'cmo'], owner: 'demand', q: 'Which campaigns are producing, and which aren’t?', period: 'Quarter to date', sched: { cad: 'weekly', to: '#demand-gen' }, sent: ['Dec 4', 'Nov 27'],
        read: 'The surging account play is your best campaign: <b>22 opportunities</b> and $1.3M in three weeks. Personal recaps are the cheapest at $420 per opportunity. Buying-group retargeting is above your $3,000 limit, and webinar registrations need to double by Jan 14.',
        kpis: [['Opportunities from campaigns', pOpps, 41, 'n', 1], ['Pipeline from campaigns', pPipe / 1000, 3.4, '$M', 1], ['Campaigns working', pWork, null, 'n', 0, 'of ' + progs.length + ' campaigns']],
        table: { title: 'Every campaign', cols: ['Campaign', 'Initiative', 'Opps', 'Pipeline', 'Cost per opp', 'Verdict'], num: [2, 3, 4], rows: progs.map(function (x) { return [esc(x[1].name), '<span class="v-nav-dot" style="background:' + hue(x[0].id) + '"></span>' + esc(x[0].name), x[2][0] || '—', x[2][1] ? rfmt(x[2][1], '$k') : '—', esc(x[2][2]), verdChip(x[2][3])]; }), links: progs.map(function (x) { return '#w/campaigns?go=prog-' + slugify(x[1].name) + '&from=' + x[0].id; }) },
        src: [['Campaigns overview', '#w/campaigns'], ['Campaigns report', '#w/campaigns/report']] },
      { id: 'funnel', name: 'Funnel by stage', area: 'pipeline', roles: ['demand', 'cmo', 'ops'], owner: 'demand', q: 'Where do accounts drop out?', period: 'Quarter to date vs last quarter', sched: { cad: 'none', to: '' }, sent: [],
        read: 'More accounts are reaching meetings: <b>22%</b> of engaged accounts, up from 20%. The weak step is meeting to opportunity, which slipped to 66%. Most of that is win-back, where meetings aren’t turning into deals yet.',
        kpis: fun.length ? [['Target accounts engaged', rate(fun[1][1], fun[0][1]), rate(fPrev[1], fPrev[0]), '%', 1], ['Engaged to meeting', rate(fun[2][1], fun[1][1]), rate(fPrev[2], fPrev[1]), '%', 1], ['Meeting to opportunity', rate(fun[3][1], fun[2][1]), rate(fPrev[3], fPrev[2]), '%', 1]] : [],
        chart: { type: 'funnel', title: 'From target account to won', note: 'Each step as a share of the one before', rows: fun.map(function (f, k) { return [f[0], f[1], fPrev[k]]; }) },
        src: [['Pipeline results', '#w/pipeline/results'], ['Audiences', '#w/audiences/results']] },
      { id: 'datahealth', name: 'Data health', area: 'pipeline', roles: ['ops'], owner: 'demand', q: 'Is the data clean enough to trust the numbers?', period: 'This week vs last week', sched: { cad: 'weekly', to: 'Jordan (email)' }, sent: ['Dec 7', 'Nov 30'],
        read: 'Cleaner than last week: <b>99.97%</b> of records synced and Mojo merged 180 duplicates. Two things still need a person: 12 leads with an empty Company field, and the LinkedIn match rate slipping to 78%.',
        kpis: [['Records syncing cleanly', 99.97, 99.81, '%', 1], ['Duplicates merged', 180, 96, 'n', 1], ['Fields mapped', 46, 44, 'n', 1]],
        chart: { type: 'bars', title: 'Sync health by tool', note: 'Share of records that synced without an error', unit: '%', nowL: 'This week', prevL: 'Last week', rows: [['Salesforce', 99.9, 99.7], ['Marketo', 100, 99.8], ['Demandbase', 100, 100], ['LinkedIn match', 78, 84], ['Google Ads', 100, 100]] },
        src: [['Data health', '#w/ops'], ['Audit log', '#w/audit']] },
      { id: 'routing', name: 'Lead routing and lifecycle', area: 'pipeline', roles: ['ops', 'demand'], owner: 'demand', q: 'Are leads moving through stages and reaching the right person?', period: 'Last 30 days vs the 30 before', sched: { cad: 'weekly', to: '#revops' }, sent: ['Dec 4', 'Nov 27'],
        read: 'Routing is healthy: <b>98%</b> of leads reached an owner in under an hour. Engaged to sales-ready conversion rose to 21% after the scoring change on Nov 18. $0.4M of pipeline still has no campaign attached.',
        kpis: [['Routed in under an hour', 98, 95, '%', 1], ['Engaged → sales-ready', 21, 17, '%', 1], ['Pipeline with no campaign', 0.4, 0.7, '$M', -1]],
        chart: { type: 'bars', title: 'Accounts by lifecycle stage', note: 'Where accounts sit today', unit: 'n', nowL: 'Today', prevL: '30 days ago', rows: [['Aware', 1480, 1530], ['Engaged', 690, 640], ['Considering', 250, 228], ['Sales-ready', 98, 81], ['Opportunity', 41, 36]] },
        src: [['Lifecycle stages', '#w/ops'], ['Handoffs', '#w/pipeline/handoffs']] },
      { id: 'handoffs', name: 'Speed to sales', area: 'campaigns', roles: ['ops', 'demand', 'cmo'], owner: 'demand', q: 'Are sales-ready accounts followed up fast enough?', period: 'Last 30 days vs the 30 before', sched: { cad: 'weekly', to: '#sales-marketing' }, sent: ['Dec 4', 'Nov 27'],
        read: '<b>92%</b> of sales-ready accounts got a call within 4 hours, up from 88%. The 3 misses were healthcare accounts that surged overnight and waited 6 hours for an SDR.',
        kpis: [['Followed up within 4 hours', 92, 88, '%', 1], ['Median time to first call', 2.6, 3.9, 'h', -1], ['Missed the window', 3, 7, 'n', -1]],
        chart: { type: 'bars', title: 'On time, by handoff', note: 'Share handed off inside the window your rules set', unit: '%', nowL: 'Last 30 days', prevL: 'The 30 before', rows: [['Mojo → SDR', 92, 88], ['SDR → AE', 100, 96], ['AE → Mojo', 100, 100], ['Mojo → AE', 100, 94]] },
        src: [['Handoff rules', '#w/rules'], ['Your feed', '#feed']] },
      { id: 'channels', name: 'Channel spend and pacing', area: 'media', roles: ['paid', 'cmo'], owner: 'paid', q: 'Which channels are worth the money this month?', period: 'Dec 1–10 vs Nov 1–10', sched: { cad: 'weekly', to: '#paid-media' }, sent: ['Dec 4', 'Nov 27', 'Nov 20'], act: 'd_shift',
        read: 'LinkedIn holds at <b>$2,950</b> per opportunity. Google got more expensive at $7,100 for the same accounts. Moving $18k from Google to LinkedIn is waiting on a call.',
        kpis: [['Spent this month', 16.1, 14.2, '$k', 0], ['LinkedIn cost per opp', 1900, 2950, '$', -1], ['Google cost per opp', 7100, 6400, '$', -1]],
        table: { title: 'By channel', cols: ['Channel', 'Spent', 'Opps', 'Cost per opp', 'Frequency', 'Verdict'], num: [1, 2, 3, 4], rows: [['<img class="vr-logo" src="assets/linkedin.png" alt="">LinkedIn', '$11.8k', 4, '$2,950', '3.1', verdChip('working')], ['<img class="vr-logo" src="assets/google-ads.svg" alt="">Google Ads', '$7.1k', 1, '$7,100', '—', verdChip('not')], ['<img class="vr-logo" src="assets/demandbase.png" alt="">Demandbase', '$1.4k', 0, '—', '4.8', verdChip('watch')]] },
        src: [['Media overview', '#w/media'], ['Rebalance spend', '#w/media/improve']] },
      { id: 'creative', name: 'Creative health', area: 'media', roles: ['paid', 'content'], owner: 'paid', q: 'Which ads are wearing out?', period: 'Last 8 weeks', sched: { cad: 'weekly', to: '#paid-media' }, sent: ['Dec 4', 'Nov 27'],
        read: '“Every buyer. One flow.” is worn out: shown 7.2 times per person, with clicks down 60% since October. “Clean handoffs” is holding above benchmark. “Keep momentum” is starting to slip.',
        kpis: [['Click rate, all ads', 0.33, 0.43, '%', 1], ['Ads above benchmark', 1, 3, 'n', 1], ['Ads worn out', 1, 0, 'n', -1]],
        chart: { type: 'lines', title: 'Click rate by ad', note: 'Weekly. The dashed line is your benchmark.', unit: '%', goal: 0.35, goalL: 'Benchmark', labels: ['Oct 19', '', '', '', '', '', '', 'Dec 7'], series: ads.map(function (a, k) { return { name: a.it.name, data: a.p[4], color: PCOL[k % 4] }; }) },
        src: [['Tired creative', '#w/media/improve'], ['Content results', '#w/content/results']] },
      { id: 'content', name: 'Content that moved pipeline', area: 'content', roles: ['content', 'demand', 'cmo'], owner: 'content', q: 'Which content is actually driving pipeline?', period: 'Quarter to date', sched: { cad: 'monthly', to: '#marketing' }, sent: ['Dec 1', 'Nov 1'],
        read: (assets[0] ? 'The ' + esc(assets[0].it.name) + ' and ' + esc(assets[1].it.name.toLowerCase()) + ' each touched <b>' + rfmt(assets[0].p[6], '$k') + '</b> in pipeline. ' : '') + (notW.length ? notW.length + ' pieces aren’t working: ' + notW.map(function (a) { return esc(a.it.name.replace(/\.$/, '')); }).join(', ') + '.' : ''),
        kpis: [['Pieces that touched pipeline', assets.length, null, 'n', 0, 'of ' + allAssets().length + ' pieces'], ['Working', allAssets().filter(function (a) { return a.p && a.p[9] === 'working'; }).length, null, 'n', 0, 'beating their benchmark'], ['Not working', notW.length, null, 'n', 0, 'need a fix or a retire']],
        table: { title: 'Ranked by pipeline touched', note: 'A deal can count for several pieces', cols: ['Content', 'Initiative', 'Accounts reached', 'Pipeline touched', 'Verdict'], num: [2, 3], rows: assets.slice(0, 8).map(function (a) { return [esc(a.it.name), '<span class="v-nav-dot" style="background:' + hue(a.i.id) + '"></span>' + esc(a.i.name), a.p[5] || '—', rfmt(a.p[6], '$k'), verdChip(a.p[9])]; }), links: assets.slice(0, 8).map(function (a) { return '#w/content?go=' + a.key; }) },
        src: [['Content results', '#w/content/results']] },
      { id: 'aeo', name: 'Share of AI answers', area: 'aeo', roles: ['web', 'cmo', 'content'], owner: 'web', q: 'Are we showing up when buyers ask AI?', period: 'Last 8 weeks', sched: { cad: 'weekly', to: '#web-aeo' }, sent: ['Dec 4', 'Nov 27'], act: 'd_answers',
        read: 'You’re named in <b>22%</b> of AI answers, up from 14% eight weeks ago. The goal is 40% by the end of Q1. Perplexity now cites the healthcare FAQ. ChatGPT and Gemini still name a competitor first for “best denial management software”.',
        kpis: [['Share of AI answers', 22, 14, '%', 1], ['Competitor named first', 58, 64, '%', -1], ['Visits from AI answers', 1840, 1310, 'n', 1]],
        chart: { type: 'lines', title: 'Share of AI answers', note: 'Weekly, across ChatGPT, Perplexity, Gemini and Copilot', unit: '%', goal: 40, goalL: 'Q1 goal', labels: ['Oct 19', '', '', '', '', '', '', 'Dec 7'], series: [{ name: 'You', data: [14, 15, 16, 18, 19, 20, 22, 22], color: '#5b3fa0' }, { name: 'Top competitor', data: [31, 31, 30, 30, 29, 29, 28, 28], color: '#a39cad' }] },
        table: { title: 'By engine', cols: ['Engine', 'Your share', 'Change', 'Names you first'], num: [1, 2], rows: [['ChatGPT', '18%', '+4 pts', 'No'], ['Perplexity', '31%', '+9 pts', 'Yes'], ['Gemini', '17%', '+5 pts', 'No'], ['Copilot', '22%', '+6 pts', 'Sometimes']] },
        src: [['AEO results', '#w/aeo/results']] },
      { id: 'pages', name: 'Page fixes and what they did', area: 'aeo', roles: ['web', 'content'], owner: 'web', q: 'Did the page fixes work?', period: 'Since each fix shipped', sched: { cad: 'none', to: '' }, sent: [],
        read: 'Both fixes that shipped worked. The healthcare FAQ went from 4 to <b>12 citations</b>, and the landing page now converts at 4.1%. The pricing and HIPAA pages are still wrong in AI answers; HIPAA is waiting on Sam’s scope wording.',
        kpis: [['Fixes shipped', 2, null, 'n', 0, 'both improved'], ['Waiting on a fix', 3, null, 'n', 0, 'pricing, HIPAA, comparison'], ['Pricing answers correct', 1, 4, 'n', 1]],
        table: { title: 'Each page', cols: ['Page', 'What changed', 'Before', 'After', 'Verdict'], rows: [['Healthcare FAQ', 'Added sourced answers', '4 citations', '12 citations', verdChip('working')], ['Healthcare landing page', 'Plain-language FAQ block', '2.6% convert', '4.1% convert', verdChip('working')], ['Pricing page', 'Not fixed yet', '3 of 4 wrong', '3 of 4 wrong', verdChip('not')], ['HIPAA scope', 'Waiting on wording', '3 citations', '0 citations', verdChip('not')], ['Comparison page', 'Drafted', '—', '—', verdChip('notlive')]] },
        src: [['Pages to fix', '#w/aeo/build'], ['Content results', '#w/content/results']] }
    ];
  }
  function rptAll() {
    var base = reportDefs();
    return base.concat((S.myReports || []).map(function (m) { return { id: m.id, name: m.name, area: 'custom', roles: [m.lens], owner: m.seat, q: m.parts.map(function (p) { var x = base.filter(function (b) { return b.id === p; })[0]; return x ? x.name : ''; }).filter(Boolean).join(' · '), period: 'Each section uses its own period', sched: { cad: m.cad, to: m.to }, sent: [], parts: m.parts, custom: true }; }));
  }
  function rpt(id) { return rptAll().filter(function (r) { return r.id === id; })[0]; }
  function rSched(r) { var s = (S.rsched || {})[r.id]; return s || r.sched || { cad: 'none', to: '' }; }
  function rRow(r) {
    var s = rSched(r), k = r.kpis && r.kpis[0];
    return '<a class="vr-row" href="' + HOME + '#reports/' + r.id + '"><span class="vr-ic">' + (I[RIC[r.area]] || I.brief) + '</span><span class="vr-n"><b>' + esc(r.name) + '</b><small>' + esc(r.q) + '</small></span><span class="vr-k">' + (k ? '<b>' + rfmt(k[1], k[3]) + rdelta(k[1], k[2], k[3], k[4]) + '</b><small>' + esc(k[0]) + '</small>' : '') + '</span><span class="vr-s">' + (s.cad !== 'none' ? esc(CAD[s.cad][0]) + (s.paused ? ' · paused' : '') + '<small>to ' + esc(s.to) + '</small>' : '<small>Not scheduled</small>') + '</span></a>';
  }
  function rBars(c) {
    var mx = Math.max.apply(null, c.rows.map(function (r) { return Math.max(r[1], r[2] || 0); })) || 1;
    return '<div class="vr-legend"><span><i class="now"></i>' + esc(c.nowL || 'This period') + '</span><span><i class="prev"></i>' + esc(c.prevL || 'Last period') + '</span></div><div class="vr-bars">' + c.rows.map(function (r) {
      var tag = r[4] ? 'a href="' + HOME + r[4] + '"' : 'div';
      return '<' + tag + ' class="vr-br"><span class="vr-bl">' + (r[3] ? '<span class="v-nav-dot" style="background:' + r[3] + '"></span>' : '') + esc(r[0]) + '</span><span class="vr-bt"><i class="now" style="width:' + (r[1] / mx * 100) + '%' + (r[3] ? ';background:' + r[3] : '') + '"></i><i class="prev" style="width:' + ((r[2] || 0) / mx * 100) + '%"></i></span><b>' + rfmt(r[1], c.unit) + '</b>' + (rdelta(r[1], r[2], c.unit, 1) || '<span></span>') + '</' + (r[4] ? 'a' : 'div') + '>';
    }).join('') + '</div>';
  }
  function rLines(c) {
    var W = 680, H = 210, L = 48, R = 20, T = 14, B = 26, all = [], n = c.series[0].data.length;
    c.series.forEach(function (s) { all = all.concat(s.data); }); if (c.goal != null) all.push(c.goal);
    var raw = Math.max.apply(null, all) * 1.05, mag = Math.pow(10, Math.floor(Math.log10(raw))), mx = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(function (k) { return k * mag; }).filter(function (v) { return v >= raw; })[0], mn = 0;
    var x = function (k) { return L + k / (n - 1) * (W - L - R); }, y = function (v) { return T + (1 - (v - mn) / (mx - mn)) * (H - T - B); };
    var s = '<svg class="vr-line" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(c.title) + '">';
    [0, 0.5, 1].forEach(function (t) { var v = mn + (mx - mn) * t, yy = y(v).toFixed(1); s += '<line class="g" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"/><text x="' + (L - 8) + '" y="' + (+yy + 4) + '" text-anchor="end">' + rfmt(Math.round(v * 100) / 100, c.unit) + '</text>'; });
    if (c.goal != null) { var gy = y(c.goal).toFixed(1); s += '<line class="goal" x1="' + L + '" x2="' + (W - R) + '" y1="' + gy + '" y2="' + gy + '"/><text class="gl" x="' + (L + 4) + '" y="' + (gy - 6) + '" text-anchor="start">' + esc(c.goalL || 'Goal') + ' ' + rfmt(c.goal, c.unit) + '</text>'; }
    c.series.forEach(function (sr) { var pts = sr.data.map(function (v, k) { return x(k).toFixed(1) + ',' + y(v).toFixed(1); }); s += '<polyline points="' + pts.join(' ') + '" style="stroke:' + sr.color + '"/><circle cx="' + x(n - 1).toFixed(1) + '" cy="' + y(sr.data[n - 1]).toFixed(1) + '" r="3.5" style="fill:' + sr.color + '"/>'; });
    (c.labels || []).forEach(function (lb, k) { if (lb) s += '<text x="' + x(k).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (k ? 'end' : 'start') + '">' + esc(lb) + '</text>'; });
    s += '</svg>';
    var leg = '<div class="vr-sl">' + c.series.map(function (sr) { var a = sr.data[0], z = sr.data[sr.data.length - 1]; return '<span><i style="background:' + sr.color + '"></i>' + esc(sr.name) + '<b>' + rfmt(z, c.unit) + '</b>' + rdelta(z, a, c.unit, 1) + '</span>'; }).join('') + '</div>';
    return leg + s;
  }
  function rFunnel(c) {
    var f0 = c.rows[0][1];
    return '<div class="vr-fun">' + c.rows.map(function (r, k) {
      var p = k ? c.rows[k - 1] : null, now = p ? Math.round(r[1] / p[1] * 100) : null, was = p && p[2] ? Math.round(r[2] / p[2] * 100) : null;
      return '<div class="vr-fr"><span class="vr-bl">' + esc(r[0]) + '</span><span class="vr-bt"><i class="now" style="width:' + Math.max(1.5, Math.sqrt(r[1] / f0) * 100) + '%"></i></span><b>' + Number(r[1]).toLocaleString() + '</b><span class="vr-fc">' + (p ? now + '% of previous ' + rdelta(now, was, '%', 1) : '') + '</span></div>';
    }).join('') + '</div>';
  }
  function rTable(t) {
    var num = t.num || [];
    return '<table class="vr-t"><thead><tr>' + t.cols.map(function (c, k) { return '<th' + (num.indexOf(k) > -1 ? ' class="n"' : '') + '>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + t.rows.map(function (row, ri) {
      var link = t.links && t.links[ri];
      return '<tr' + (link ? ' class="go" data-r-go="' + esc(link) + '" tabindex="0"' : '') + '>' + row.map(function (cell, k) { return '<td' + (num.indexOf(k) > -1 ? ' class="n"' : '') + '>' + cell + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }
  function rKpis(r) {
    if (!r.kpis || !r.kpis.length) return '';
    return '<div class="vr-kpis">' + r.kpis.map(function (k) { return '<div class="vr-kpi"><span>' + esc(k[0]) + '</span><b>' + rfmt(k[1], k[3]) + '</b><small>' + (k[2] != null ? rdelta(k[1], k[2], k[3], k[4]) + ' from ' + rfmt(k[2], k[3]) : esc(k[5] || '')) + '</small></div>'; }).join('') + '</div>';
  }
  function reportBody(r) {
    var h = '<section class="vr-read"><span class="vr-lab">Mojo’s read</span><p>' + r.read + '</p>';
    var ad = r.act && decision(r.act);
    if (ad && isOpen(ad)) { var who = routeTo(ad.seat, ad.initiative); h += '<button type="button" class="vr-act" data-v-dec="' + ad.id + '">' + (who.id === me().id ? 'Decide: ' : 'Waiting on ' + esc(first(who.name)) + ': ') + esc(ad.title.replace(/\.$/, '')) + ' →</button>'; }
    h += '</section>' + rKpis(r);
    if (r.chart) { var c = r.chart; h += '<section class="vr-card"><h3>' + esc(c.title) + '</h3><p class="vr-note">' + esc(c.note || '') + '</p>' + (c.type === 'bars' ? rBars(c) : c.type === 'lines' ? rLines(c) : rFunnel(c)) + '</section>'; }
    if (r.table) h += '<section class="vr-card"><h3>' + esc(r.table.title) + '</h3>' + (r.table.note ? '<p class="vr-note">' + esc(r.table.note) + '</p>' : '') + rTable(r.table) + '</section>';
    return h;
  }
  function renderReports(a) {
    var all = rptAll(), r = a && ['all', 'scheduled', 'wraps'].indexOf(a) < 0 ? rpt(a) : null;
    if (r) { renderReport(r); return; }
    var tab = ['all', 'scheduled', 'wraps'].indexOf(a) > -1 ? a : 'you', L = lens();
    $('.wtitle').innerHTML = '<span class="v-cur">Reports</span>';
    document.title = 'Reports · Mojo';
    setTabs([[HOME + '#reports', 'you', 'For you'], [HOME + '#reports/all', 'all', 'All reports'], [HOME + '#reports/wraps', 'wraps', 'Weekly wraps']], tab, '<button type="button" class="mojo-create-cta aud-create-cta" data-r-new>' + I.plus + 'New report</button>');
    var h = '<div class="v-ns vr-lib">' + scopeBar({ note: 'Every report below uses these.' });
    if (tab === 'you') {
      var mine = all.filter(function (x) { return x.roles.indexOf(L) > -1; }).sort(function (x, y) { return (x.custom ? -1 : x.roles.indexOf(L)) - (y.custom ? -1 : y.roles.indexOf(L)); });
      h += '<p class="vr-intro">The reports a ' + esc(LENSES[L].label.toLowerCase().replace('cmo', 'CMO')) + ' lead usually needs, with what changed since last time. <a href="' + HOME + '#reports/all">Browse all ' + all.length + ' →</a></p>';
      h += '<div class="vr-list">' + mine.map(rRow).join('') + '</div>';
      h += '<div class="vr-wrapcta"><span><b>This week’s wrap is ready.</b> Mojo drafted it from your week.</span><button type="button" class="vr-link" data-v-wrap>Review and post →</button></div>';
    } else if (tab === 'all') {
      RAREA.forEach(function (ar) { var list = all.filter(function (x) { return x.area === ar[0]; }); if (!list.length) return; h += '<section class="vr-group"><h3>' + esc(ar[1]) + '</h3><div class="vr-list">' + list.map(rRow).join('') + '</div></section>'; });
    } else if (tab === 'scheduled') { location.replace(HOME + '#signals/checks'); return;
    } else if (tab === '__sched_unused') {
      var sch = all.filter(function (x) { return rSched(x).cad !== 'none'; }), un = all.filter(function (x) { return rSched(x).cad === 'none'; });
      h += '<p class="vr-intro">Mojo refreshes the numbers, writes the read and sends each one on schedule.</p><section class="vr-card"><table class="vr-t"><thead><tr><th>Report</th><th>How often</th><th>Sent to</th><th>Next send</th><th></th></tr></thead><tbody>' + sch.map(function (x) { var s = rSched(x); return '<tr class="go" data-r-go="#reports/' + x.id + '" tabindex="0"><td><b>' + esc(x.name) + '</b></td><td>' + esc(CAD[s.cad][0]) + '</td><td>' + esc(s.to) + '</td><td>' + (s.paused ? '<span class="vr-paused">Paused</span>' : esc(CAD[s.cad][1])) + '</td><td class="n"><button type="button" class="vr-link" data-r-pause="' + x.id + '">' + (s.paused ? 'Resume' : 'Pause') + '</button></td></tr>'; }).join('') + '</tbody></table></section>';
      if (un.length) h += '<p class="vr-intro">Not scheduled: ' + un.map(function (x) { return '<a href="' + HOME + '#reports/' + x.id + '">' + esc(x.name) + '</a>'; }).join(', ') + '.</p>';
    } else {
      h += '<p class="vr-intro">Every Friday, Mojo drafts a short update from the week. You edit it and post it.</p><div class="vr-list">';
      h += '<button type="button" class="vr-row w" data-v-wrap><span class="vr-ic">' + I.brief + '</span><span class="vr-n"><b>' + esc(D.brief.week) + '</b><small>' + esc(D.brief[L].last[0]) + '</small></span><span class="vr-s"><span class="vr-draft">Draft</span><small>Ready to post</small></span></button>';
      PAST_WRAPS.forEach(function (w, k) { var first2 = (w[2].split('What moved\n')[1] || '').split('\n')[0].replace(/^•\s*/, ''); h += '<button type="button" class="vr-row w" data-wrap-past="' + k + '"><span class="vr-ic">' + I.brief + '</span><span class="vr-n"><b>' + esc(w[0]) + '</b><small>' + esc(first2) + '</small></span><span class="vr-s">Posted ' + esc(w[1]) + '<small>to #marketing</small></span></button>'; });
      h += '</div>';
    }
    $('#v-root').innerHTML = h + '</div>';
    wireReports(null);
  }
  function renderReport(r) {
    var s = rSched(r), own = routeTo(r.owner);
    $('.wtitle').innerHTML = '<a class="v-crumb" href="' + HOME + '#reports">Reports</a><span class="v-crumb-sep">/</span><span class="v-cur">' + esc(r.name) + '</span>';
    document.title = r.name + ' · Mojo';
    $('#v-tabs').innerHTML = '';
    var h = '<div class="v-ns vr-page"><header class="vr-head"><div><h2 class="vr-q">' + esc(r.custom ? r.name : r.q) + '</h2><p class="vr-meta">' + esc(r.period) + '<span>·</span>' + av(own, 'xs') + esc(own.id === me().id ? 'You own this' : first(own.name) + ' owns this') + '<span>·</span>' + (s.cad !== 'none' ? esc(CAD[s.cad][0]) + ' to ' + esc(s.to) + (s.paused ? ' (paused)' : '') : 'Not scheduled') + '</p></div><div class="vr-acts"><button type="button" class="vt-btn" data-r-sched>' + I.calendar + (s.cad !== 'none' ? 'Schedule' : 'Schedule it') + '</button><button type="button" class="vt-btn" data-r-share>Share</button><button type="button" class="vt-btn" data-r-export>Export</button></div></header>';
    h += scopeBar({ note: 'Mojo’s read and the numbers update with what you pick.' });
    if (r.custom) {
      r.parts.forEach(function (p) { var x = rpt(p); if (x) h += '<section class="vr-part"><h3 class="vr-ph"><a href="' + HOME + '#reports/' + x.id + '">' + esc(x.name) + '</a><small>' + esc(x.period) + '</small></h3>' + reportBody(x) + '</section>'; });
      h += '<footer class="vr-src"><button type="button" class="vr-link danger" data-r-del>Delete this report</button></footer>';
    } else {
      h += reportBody(r) + nextUp(r.id === 'mojo' ? 'mojo' : r.area === 'aeo' ? 'answers' : r.area === 'campaigns' || r.area === 'media' ? 'campaigns' : 'pipeline', true);
      h += '<footer class="vr-src"><span>The details: ' + r.src.map(function (x) { return '<a href="' + HOME + x[1] + '">' + esc(x[0]) + ' →</a>'; }).join(' ') + '</span>' + (r.sent && r.sent.length ? '<span>Sent ' + r.sent.join(', ') + '</span>' : '') + '</footer>';
    }
    $('#v-root').innerHTML = h + '</div>';
    wireReports(r);
  }
  function rText(r) {
    var parts = r.custom ? r.parts.map(rpt).filter(Boolean) : [r];
    return r.name + '\n' + parts.map(function (x) { return (r.custom ? '\n' + x.name + '\n' : '\n') + x.read.replace(/<[^>]+>/g, '') + '\n' + (x.kpis || []).map(function (k) { return '• ' + k[0] + ': ' + rfmt(k[1], k[3]) + (k[2] != null ? ' (was ' + rfmt(k[2], k[3]) + ')' : ''); }).join('\n'); }).join('\n');
  }
  function rCsv(r) {
    var q = function (v) { v = String(v == null ? '' : v).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&'); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [], parts = r.custom ? r.parts.map(rpt).filter(Boolean) : [r];
    parts.forEach(function (x) {
      lines.push(q(x.name)); lines.push('Measure,Now,Before');
      (x.kpis || []).forEach(function (k) { lines.push([q(k[0]), q(rfmt(k[1], k[3])), q(k[2] != null ? rfmt(k[2], k[3]) : '')].join(',')); });
      if (x.chart && x.chart.rows) { lines.push(''); lines.push(q(x.chart.title) + ',Now,Before'); x.chart.rows.forEach(function (row) { lines.push([q(row[0]), row[1], row[2] == null ? '' : row[2]].join(',')); }); }
      if (x.table) { lines.push(''); lines.push(x.table.cols.map(q).join(',')); x.table.rows.forEach(function (row) { lines.push(row.map(q).join(',')); }); }
      lines.push('');
    });
    return lines.join('\n');
  }
  function rSchedPop(anchor, r) {
    var s = rSched(r);
    openPop(anchor, '<div class="vn-popl vr-pop"><b>Schedule this report</b><p>Mojo refreshes the numbers, writes the read and sends it.</p><div class="vr-opts">' + Object.keys(CAD).map(function (k) { return '<label class="vr-opt"><input type="radio" name="vr-cad" value="' + k + '"' + (s.cad === k ? ' checked' : '') + '><span>' + esc(CAD[k][0]) + (CAD[k][1] ? '<small>Next: ' + esc(CAD[k][1]) + '</small>' : '') + '</span></label>'; }).join('') + '</div><label class="vr-f">Send to<input type="text" value="' + esc(s.to || '#marketing') + '" placeholder="#channel or email"></label><div class="v-wrap-a"><button type="button" class="vt-btn primary" data-s-save>Save</button></div></div>', 360);
    $('.vg-pop [data-s-save]').addEventListener('click', function () {
      var cad = ($('.vg-pop input[name="vr-cad"]:checked') || {}).value || 'none', to = $('.vg-pop .vr-f input').value.trim() || '#marketing';
      S.rsched = S.rsched || {}; S.rsched[r.id] = { cad: cad, to: to }; save(); closePop(true); render();
    });
  }
  function rSharePop(anchor, r) {
    openPop(anchor, '<div class="vn-popl vr-pop"><b>Share</b><p>Everyone on the team can already open it in Reports.</p><button type="button" class="vr-menu" data-sh="link">Copy link</button><button type="button" class="vr-menu" data-sh="text">Copy as text for Slack or email</button><label class="vr-f">Post to a channel<span class="vr-inl"><input type="text" value="#marketing"><button type="button" class="vt-btn primary" data-sh="post">Post</button></span></label></div>', 340);
    $$('.vg-pop [data-sh]').forEach(function (b) { b.addEventListener('click', function () {
      var k = b.getAttribute('data-sh');
      if (k === 'post') { var ch = $('.vg-pop .vr-f input').value.trim() || '#marketing'; closePop(true); chatSay('Posted <b>' + esc(r.name) + '</b> to <b>' + esc(ch) + '</b>, with Mojo’s read and the headline numbers. Replies there show up here.'); return; }
      try { navigator.clipboard.writeText(k === 'link' ? location.href : rText(r)); } catch (x) {}
      b.textContent = 'Copied';
    }); });
  }
  function rExportPop(anchor, r) {
    openPop(anchor, '<div class="vn-popl vr-pop"><b>Export</b><button type="button" class="vr-menu" data-ex="csv">Download the numbers (CSV)</button><button type="button" class="vr-menu" data-ex="pdf">Print or save as PDF</button></div>', 300);
    $$('.vg-pop [data-ex]').forEach(function (b) { b.addEventListener('click', function () {
      if (b.getAttribute('data-ex') === 'pdf') { closePop(true); setTimeout(function () { window.print(); }, 50); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rCsv(r)], { type: 'text/csv' })); a.download = slugify(r.name) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
      b.textContent = 'Downloaded';
    }); });
  }
  function rNewPop(anchor) {
    var base = reportDefs();
    openPop(anchor, '<div class="vn-popl vr-pop"><b>New report</b><p>Pick what goes in it. Each section keeps its own numbers and read.</p><label class="vr-f">Name<input type="text" class="vr-name" placeholder="e.g. Healthcare weekly"></label><div class="vr-picks">' + RAREA.slice(0, 5).map(function (ar) { var list = base.filter(function (x) { return x.area === ar[0]; }); return '<div class="vr-pg"><span>' + esc(ar[1]) + '</span>' + list.map(function (x) { return '<label class="vr-opt"><input type="checkbox" value="' + x.id + '"><span>' + esc(x.name) + '</span></label>'; }).join('') + '</div>'; }).join('') + '</div><label class="vr-f">How often<select class="vr-cad">' + Object.keys(CAD).map(function (k) { return '<option value="' + k + '"' + (k === 'weekly' ? ' selected' : '') + '>' + esc(CAD[k][0]) + '</option>'; }).join('') + '</select></label><label class="vr-f">Send to<input type="text" class="vr-to" value="#marketing"></label><p class="vr-err" hidden>Pick at least one section.</p><div class="v-wrap-a"><button type="button" class="vt-btn primary" data-n-make>Create report</button></div></div>', 440);
    $('.vg-pop [data-n-make]').addEventListener('click', function () {
      var parts = $$('.vg-pop .vr-picks input:checked').map(function (c) { return c.value; });
      if (!parts.length) { $('.vg-pop .vr-err').hidden = false; return; }
      var id = 'my' + Date.now().toString(36), nm = $('.vg-pop .vr-name').value.trim() || 'My report';
      S.myReports = (S.myReports || []).concat([{ id: id, name: nm, parts: parts, cad: $('.vg-pop .vr-cad').value, to: $('.vg-pop .vr-to').value.trim() || '#marketing', lens: lens(), seat: lens() === 'web' ? 'web' : lens() }]);
      save(); closePop(true); location.hash = '#reports/' + id;
    });
  }
  function wireReports(r) {
    wireScope($("#v-root"));
    var root = $('#v-root');
    $$('[data-r-go]', root).forEach(function (el) { var go = function () { location.hash = el.getAttribute('data-r-go'); }; el.addEventListener('click', function (e) { if (e.target.closest('button,a')) return; go(); }); el.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); }); });
    $$('[data-v-dec]', root).forEach(function (b) { b.addEventListener('click', function () { openDecisionPop(b, b.getAttribute('data-v-dec')); }); });
    $$('[data-v-wrap]', root).forEach(function (b) { b.addEventListener('click', function () { wrapPop(b); }); });
    $$('[data-wrap-past]', root).forEach(function (b) { b.addEventListener('click', function () { var w = PAST_WRAPS[+b.getAttribute('data-wrap-past')]; wrapPop(b, w[2], w[1]); }); });
    $$('[data-r-pause]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var x = rpt(b.getAttribute('data-r-pause')), s = rSched(x); S.rsched = S.rsched || {}; S.rsched[x.id] = { cad: s.cad, to: s.to, paused: !s.paused }; save(); render(); }); });
    var nb = $('[data-r-new]'); if (nb) nb.addEventListener('click', function () { rNewPop(nb); });
    if (!r) return;
    var b1 = $('[data-r-sched]', root), b2 = $('[data-r-share]', root), b3 = $('[data-r-export]', root), b4 = $('[data-r-del]', root);
    if (b1) b1.addEventListener('click', function () { rSchedPop(b1, r); });
    if (b2) b2.addEventListener('click', function () { rSharePop(b2, r); });
    if (b3) b3.addEventListener('click', function () { rExportPop(b3, r); });
    if (b4) b4.addEventListener('click', function () { S.myReports = (S.myReports || []).filter(function (m) { return m.id !== r.id; }); save(); location.hash = '#reports'; });
  }

  /* ================= First-time setup: Mojo does the work, you approve it ================= */
  var CONNECT = [
    ['demandbase', 'Demandbase', 'demandbase.png', 'Target accounts, intent and ABM ads', true, [[1146, 'target accounts'], [212, 'showing healthcare intent']], ['audiences']],
    ['salesforce', 'Salesforce', 'salesforce.png', 'Pipeline and opportunities', true, [[7.4, 'in Q1 pipeline', '$M'], [41, 'open opportunities']], ['pipeline']],
    ['linkedin', 'LinkedIn Ads', 'linkedin.png', 'Campaigns, spend and creative', true, [[6, 'campaigns running'], [62, 'spent this quarter', '$k']], ['media', 'campaigns']],
    ['google', 'Google Ads', 'google-ads.svg', 'Search campaigns and spend', false, [[3, 'search campaigns'], [24, 'spent this quarter', '$k']], ['media', 'campaigns']],
    ['ga4', 'Google Analytics', 'ga4-clean.svg', 'Website visits and conversions', false, [[18400, 'site visits this month'], [1840, 'came from AI answers']], ['aeo', 'content']],
    ['slack', 'Slack', 'slack.svg', 'Where Mojo checks in with you and the team', true, [[5, 'teammates found'], [2, 'channels to post in']], []],
    ['gong', 'Gong', 'gong.svg', 'What buyers say on sales calls', false, [[212, 'calls mention “denials”']], []],
    ['marketo', 'Marketo', 'marketo-mono.svg', 'Campaigns, emails and lists. Mojo can build and send through it.', false, [[14, 'campaigns running'], [9800, 'people in nurture']], ['campaigns', 'content']],
    ['hubspot', 'HubSpot', 'hubspot-mono.svg', 'Emails, forms and lists, if your team uses it', false, [[6, 'active workflows'], [4200, 'contacts']], ['campaigns']],
    ['zoom', 'Zoom', 'zoom-mono.svg', 'Webinars and who showed up', false, [[3, 'webinars this quarter'], [41, 'registered for Jan 14']], ['campaigns']],
    ['asana', 'Asana', 'asana-clean.svg', 'Your team’s tasks and due dates. Syncs both ways.', false, [[38, 'open marketing tasks'], [4, 'overdue']], ['content', 'campaigns']]
  ];
  var UNPLACED = [['GO Prep', 'Google Ads · $27k', 'healthcare'], ['Enterprise Retargeting', 'LinkedIn · $18k', 'winback'], ['2026-Q4-eBook-ConnectedGTM', 'Demandbase · $9k', '']];
  var SETUP_RULES = [['pause', 'Pause ads that are wasting money', 'Up to $2k a week. Mojo tells you after.', true], ['move', 'Move budget between campaigns', 'Up to $5k at a time, inside the initiative’s budget.', true], ['launch', 'Send emails, publish pages or launch campaigns', 'Mojo always asks first.', false]];
  var FX_FIND = {
    marketo: ['14 campaigns running', 'tags', [['Denials nurture', 'working'], ['Q4 webinar follow-up', 'watch'], ['Legacy newsletter', 'not']], 'Mojo can keep sending through Marketo, or send from Mojo. Your call, per campaign.'],
    hubspot: ['6 active workflows', 'kv', [['Contacts', '4,200'], ['Forms on your site', '11']], 'Form fills become signals, and Mojo can enroll people in your workflows.'],
    zoom: ['3 webinars this quarter', 'kv', [['Registered for Jan 14', '41'], ['Showed up last time', '58%']], 'Who registered and who showed up goes straight into the journey.'],
    asana: ['38 open marketing tasks', 'kv', [['Due this week', '9'], ['Overdue', '4'], ['Tied to an initiative', '31 of 38']], 'Tasks show up on your timeline, and anything Mojo asks of a person becomes an Asana task.'],
    demandbase: ['2,560 target accounts', 'bars', [['Lakeshore Health', 92], ['Brightline Medical', 88], ['Northwell Partners', 81]], '212 of them are showing healthcare intent this week.'],
    salesforce: ['$7.4M in Q1 pipeline', 'money', [['Healthcare', 2.6], ['Everything else', 3.1], ['Tier 1 win-back', 1.1], ['AI answers', 0.6]], '41 open opportunities. You’re at 98% of pace.'],
    linkedin: ['6 campaigns running', 'tags', [['Healthcare denials · video', 'working'], ['Every buyer. One flow.', 'not'], ['Win-back recap', 'watch']], '$64k spent this quarter, at $2,950 per opportunity.'],
    google: ['3 search campaigns', 'tags', [['GO Prep', 'not'], ['Q4 Pipeline Search', 'watch']], '$10k spent, at $7,100 per opportunity.'],
    ga4: ['18,400 site visits this month', 'kv', [['Came from AI answers', '1,840'], ['Healthcare page converts at', '4.1%']], ''],
    slack: ['Your team is here', 'people', [], 'Mojo will check in with each of you, and post the Friday wrap in #marketing.'],
    gong: ['“Denials” came up on 212 calls', 'quote', [['“Our biggest headache is denials, not lead volume.”', 'VP Revenue Cycle, Lakeshore Health']], '']
  };
  function fxTotals(done) { var ids = done.map(function (c) { return c[0]; }), t = []; if (ids.indexOf('demandbase') > -1) t.push('2,560 accounts'); if (ids.indexOf('salesforce') > -1) t.push('$7.4M pipeline'); var cps = (ids.indexOf('linkedin') > -1 ? 6 : 0) + (ids.indexOf('google') > -1 ? 3 : 0); if (cps) t.push(cps + ' campaigns'); return t.join(' · '); }
  function fxFind(c) {
    var f = FX_FIND[c[0]], h = '<div class="fx-find" data-fx-find="' + c[0] + '"><div class="fx-find-h"><img src="assets/' + c[2] + '" alt=""><span>Read ' + esc(c[1]) + '</span><em>' + I.check + '</em></div><b class="fx-find-t">' + esc(f[0]) + '</b>';
    if (f[1] === 'bars') h += '<div class="fx-art">' + f[2].map(function (r) { return '<div class="fx-bar"><span class="fx-acc">' + (window.MojoAcctLogo ? window.MojoAcctLogo(r[0]) : '') + esc(r[0]) + '</span><i><s style="width:' + r[1] + '%"></s></i><b>' + r[1] + '</b></div>'; }).join('') + '<small class="fx-art-h">Intent score</small></div>';
    if (f[1] === 'money') { var mx = Math.max.apply(null, f[2].map(function (r) { return r[1]; })); h += '<div class="fx-art">' + f[2].map(function (r) { return '<div class="fx-bar"><span>' + esc(r[0]) + '</span><i><s style="width:' + (r[1] / mx * 100) + '%"></s></i><b>$' + r[1] + 'M</b></div>'; }).join('') + '</div>'; }
    if (f[1] === 'tags') h += '<div class="fx-art">' + f[2].map(function (r) { return '<div class="fx-row"><span>' + esc(r[0]) + '</span>' + verdChip(r[1]) + '</div>'; }).join('') + '</div>';
    if (f[1] === 'kv') h += '<div class="fx-art">' + f[2].map(function (r) { return '<div class="fx-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') + '</div>';
    if (f[1] === 'people') { var tm = people().filter(function (p) { return p.id !== me().id; }); h += joinCard(tm, 'Your team is in Slack', whoLine(tm, tm.length === 1 ? 'is here' : 'are here') + ' Mojo is also here.', '', 'mini'); }
    if (f[1] === 'quote') h += '<blockquote class="fx-q">' + esc(f[2][0][0]) + '<cite>' + esc(f[2][0][1]) + '</cite></blockquote>';
    return h + (f[3] ? '<p class="fx-find-n">' + esc(f[3]) + '</p>' : '') + '</div>';
  }
  function setupS() { S.setup = S.setup || { step: 0, conn: {}, place: {}, rules: { pause: true, move: true, launch: false } }; return S.setup; }
  /* ---------- First run inside the product: two moments, then everything else waits in the product ---------- */
  var FR_TOOLS = ['demandbase', 'salesforce', 'linkedin', 'google', 'slack', 'marketo'];
  var FR_FOUND = { demandbase: [['2,560', 'target accounts'], ['38', 'surging this week']], salesforce: [['$7.4M', 'in pipeline'], ['41', 'open opportunities']], linkedin: [['4', 'LinkedIn campaigns'], ['$64k', 'spent this quarter']], google: [['3', 'search campaigns']], slack: [['5', 'teammates found']], marketo: [['14', 'nurture campaigns'], ['9,800', 'people in nurture']] };
  var FR_BUSY = { demandbase: 'Reading accounts and intent', salesforce: 'Reading pipeline and opportunities', linkedin: 'Reading campaigns and spend', google: 'Reading campaigns and spend', slack: 'Finding your team', marketo: 'Reading campaigns and lists' };
  function frCount(root) { $$('.vfr-st.new b[data-n]', root).forEach(function (b) { var raw = b.getAttribute('data-n'), m = raw.match(/^([^0-9]*)([0-9,.]+)(.*)$/); if (!m) return; var to = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length, t0 = performance.now(); var tick = function (t) { var k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3), v = to * e; b.textContent = m[1] + (dec ? v.toFixed(dec) : Math.round(v).toLocaleString()) + m[3]; if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }); }
  var FR_READ = { demandbase: 'Demandbase: 2,560 target accounts, 38 surging this week', salesforce: 'Salesforce: $7.4M in pipeline, 41 open opportunities', linkedin: 'LinkedIn: 4 campaigns, $64k spent this quarter', google: 'Google Ads: 3 search campaigns', slack: 'Slack: found 5 teammates and #marketing', marketo: 'Marketo: 14 campaigns, 9,800 people in nurture' };
  function frStrip() {
    var f = S.fr, nm = first(me().name), c = CONNECT.filter(function (x) { return FR_TOOLS.indexOf(x[0]) > -1; });
    if (f.stage === 0) {
      var roles = f.roles || [];
      return '<section class="vfr"><div class="vfr-h"><span class="vops-mojo vfr-m">M</span><div><h2>Hi ' + esc(nm) + '. What do you do?</h2><p>Pick everything you cover. This page rearranges itself as you pick; the first one leads.</p></div></div><div class="vfr-roles">' + Object.keys(LENSES).map(function (k) { var on = roles.indexOf(k) > -1; return '<button type="button" class="vfr-role' + (on ? ' on' : '') + '" data-fr-role="' + k + '" aria-pressed="' + on + '"><span class="vfr-art">' + ROLE_ART[k] + '</span><b>' + esc(LENSES[k].label) + '</b><small>' + esc(LENSES[k].title) + '</small></button>'; }).join('') + '</div><div class="vfr-foot"><button type="button" class="vt-btn primary" data-fr-next' + (roles.length ? '' : ' disabled') + '>That’s me</button><button type="button" class="vie-lnk" data-fr-skip>Skip, show me a demo</button></div></section>';
    }
    if (f.stage === 1) {
      var done = f.done || [], busy = f.busy, going = busy || done.length;
      if (!going) return '<section class="vfr"><div class="vfr-h"><span class="vops-mojo vfr-m">M</span><div><h2>Connect your tools and I’ll fill this page in.</h2><p>Read-only to start. Nothing changes in these tools until you say so.</p></div></div><div class="vfr-tools">' + c.map(function (x) { var off = (f.skip || {})[x[0]]; return '<button type="button" class="vfr-tool pick' + (off ? ' off' : ' on') + '" data-fr-tool="' + x[0] + '" aria-pressed="' + !off + '"><img src="assets/' + x[2] + '" alt="">' + esc(x[1]) + (off ? '' : I.check) + '</button>'; }).join('') + '</div><div class="vfr-foot">' + (function () { var n = c.filter(function (x) { return !(f.skip || {})[x[0]]; }).length; return '<button type="button" class="vt-btn primary" data-fr-conn' + (n ? '' : ' disabled') + '>' + (n === c.length ? 'Connect all ' + n : 'Connect ' + n) + '</button><span class="vfr-hint">Click a tool to leave it out. You can add more later in Settings.</span>'; })() + '</div></section>';
      var list = c.filter(function (x) { return !(f.skip || {})[x[0]]; }), found = [];
      done.forEach(function (k, n) { (FR_FOUND[k] || []).forEach(function (st) { found.push([st[0], st[1], k, n === done.length - 1 && f.fresh === k]); }); });
      return '<section class="vfr vfr-go"><div class="vfr-h"><span class="vops-mojo vfr-m' + (busy ? ' pulse' : '') + '">M</span><div><h2>' + (busy ? 'Reading your tools…' : 'Almost done…') + '</h2><p>Read-only. This page fills in as I go.</p></div><span class="vfr-cnt">' + done.length + ' of ' + list.length + '</span></div><div class="vfr-read"><ul class="vfr-tl">' + list.map(function (x) { var ok = done.indexOf(x[0]) > -1, now = busy === x[0]; return '<li class="' + (ok ? 'ok' : now ? 'now' : 'wait') + '"><img src="assets/' + x[2] + '" alt=""><span><b>' + esc(x[1]) + '</b><small>' + (ok ? esc((FR_FOUND[x[0]] || [[ '', 'Connected']]).map(function (st) { return st[0] + ' ' + st[1]; }).join(' · ')) : now ? esc(FR_BUSY[x[0]] || 'Reading') + '<i class="vfr-dots"><i></i><i></i><i></i></i>' : 'Waiting') + '</small>' + (now ? '<span class="vfr-scan"></span>' : '') + '</span><em>' + (ok ? I.check : '') + '</em></li>'; }).join('') + '</ul><div class="vfr-found"><span class="vfr-fk">What I found so far</span><div class="vfr-stats">' + (found.length ? found.map(function (st) { return '<div class="vfr-st' + (st[3] ? ' new' : '') + '"><img src="assets/' + (CONNECT.filter(function (x) { return x[0] === st[2]; })[0] || [0, 0, ''])[2] + '" alt=""><b data-n="' + esc(st[0]) + '">' + esc(st[0]) + '</b><small>' + esc(st[1]) + '</small></div>'; }).join('') : '<p class="vfr-wait">Numbers show up here as each tool finishes.</p>') + '</div></div></div></section>';
    }
    var todo = [['Place 3 campaigns I wasn’t sure about', 'Pick the initiative each belongs to', 'sort'], ['Invite your team', 'I found 5 people in Slack', 'team'], ['Check your Q1 goal', 'I read $12M of pipeline from Salesforce', 'goal'], ['Get your brief every Monday', 'In Slack or email', 'brief']];
    return '<section class="vfr done"><div class="vfr-h"><span class="vops-mojo vfr-m">M</span><div><h2>You’re set up. I found 3 initiatives and 5 things that need a person.</h2><p>Finish these whenever you like. They’ll wait here and in your feed.</p></div><button type="button" class="vie-x" data-fr-close aria-label="Dismiss">×</button></div><div class="vfr-todo">' + todo.map(function (t) { var dn = (f.todo || {})[t[2]]; return (/^#/.test(t[2]) ? '<a href="' + HOME + t[2] + '" ' : '<button type="button" ') + 'class="vfr-t' + (dn ? ' ok' : '') + '" data-fr-todo="' + t[2] + '"><i>' + (dn ? I.check : '') + '</i><span><b>' + esc(t[0]) + '</b><small>' + esc(t[1]) + '</small></span>' + (/^#/.test(t[2]) ? '</a>' : '</button>'); }).join('') + '</div></section>';
  }
  function frPreview() {
    if (S.fr.stage === 1 && (S.fr.busy || (S.fr.done || []).length)) return '';
    var bars = function (k, w) { var o = ''; for (var x = 0; x < k; x++) o += '<i style="width:' + w[x % w.length] + '%"></i>'; return o; };
    return '<section class="vfr-sk" aria-label="This page fills in once your tools are connected"><div class="vfr-sk-goal"><span>Q1 goal</span><b></b><em><s></s></em></div><div class="vfr-sk-two"><div><span>Initiatives</span>' + bars(3, [78, 62, 70]) + '</div><div><span>Needs you</span>' + bars(3, [88, 70, 80]) + '</div></div><div class="vfr-sk-two"><div><span>Campaigns</span>' + bars(2, [66, 54]) + '</div><div><span>Path to sales</span><div class="vfr-sk-path">' + '<u></u><u></u><u></u><u></u>' + '</div></div></div></section>';
  }
  function frLight() {
    var on = !!S.fr && S.fr.stage < 2 && route().page === 'plan'; document.body.classList.toggle('v-fr', on);
    var cbx = $('#chatOn'); if (cbx) { if (on && cbx.checked) { cbx.checked = false; cbx.dispatchEvent(new Event('change', { bubbles: true })); frLight.chat = 1; } else if (!on && frLight.chat) { frLight.chat = 0; cbx.checked = true; cbx.dispatchEvent(new Event('change', { bubbles: true })); } }
    if (!on) { $$('.rail .v-lit').forEach(function (a) { a.classList.remove('v-lit'); }); $$('.rail .v-frhide').forEach(function (a) { a.classList.remove('v-frhide'); }); $$('.rail .v-fr-hint').forEach(function (x) { x.remove(); }); return; }
    var lit = {}; (S.fr.done || []).forEach(function (k) { var c = CONNECT.filter(function (x) { return x[0] === k; })[0]; if (c) c[6].forEach(function (w) { lit[w] = 1; }); });
    $$('.rail a').forEach(function (a) { var href = a.getAttribute('href') || '', m = href.match(/#w\/([a-z]+)/); a.classList.toggle('v-lit', /#plan$/.test(href) || !!(m && lit[m[1]]) || (S.fr.done || []).length >= (S.fr.total || FR_TOOLS.length)); });
    /* First run: only show what exists yet. Workspaces appear as each tool connects; initiatives come after. */
    var anyWs = false;
    $$('.rail a, .rail .v-nav-more').forEach(function (a) { var href = a.getAttribute('href') || '', m = href.match(/#w\/([a-z]+)/), hide = (m && !a.classList.contains('v-lit')) || /#i\/|#new$|#feed|#signals|#reports/.test(href) || a.classList.contains('v-nav-more') || a.classList.contains('v-nav-restitem'); if (m && !hide) anyWs = true; a.classList.toggle('v-frhide', !!hide); });
    $$('.rail .v-nav-sec').forEach(function (sec) { var t = sec.textContent || ''; if (/Initiatives/.test(t) && !sec.nextElementSibling.classList.contains('v-fr-hint')) sec.insertAdjacentHTML('afterend', '<span class="v-fr-hint">Mojo finds these in your tools</span>'); if (/workspaces/i.test(t)) sec.classList.toggle('v-frhide', !anyWs); });
  }
  function frDone(k, msg) { S.fr.todo = S.fr.todo || {}; S.fr.todo[k] = 1; save(); closeDrawer(); renderPlan(); vToast(msg); }
  function frTeamDrawer() {
    var ppl = people().filter(function (p) { return p.id !== me().id; }).slice(0, 5);
    openDrawerHtml('<div class="vfs"><header><span class="vfr-k">Setup</span><h3>Invite your team</h3><p>Found in #marketing on Slack. Mojo guessed each person’s role from their title; change any that are wrong.</p></header><div class="vft">' + ppl.map(function (p) { var r = (p.seats || [])[0] || 'demand'; return '<label class="vft-r"><input type="checkbox" checked>' + av(p, 'sm') + '<span><b>' + esc(p.name) + '</b><small>' + esc(p.title || '') + '</small></span><select class="vpd-sel">' + Object.keys(LENSES).map(function (k) { return '<option' + (k === r ? ' selected' : '') + '>' + esc(LENSES[k].label) + '</option>'; }).join('') + '</select></label>'; }).join('') + '</div><p class="vft-n">They get a Slack message with a link. Nothing else changes for them until they open it.</p><div class="vfs-f"><button type="button" class="vt-btn primary" data-ft-go>Invite</button></div></div>', function (el) { $('[data-ft-go]', el).addEventListener('click', function () { var n = $$('.vft input:checked', el).length; frDone('team', 'Invited ' + n + ' people in Slack.'); }); });
  }
  function frGoalDrawer() {
    openDrawerHtml('<div class="vfs"><header><span class="vfr-k">Setup</span><h3>Is this your Q1 goal?</h3><p>Mojo read it from the Q1 marketing target in Salesforce. Every page measures pace against it.</p></header><div class="vfg"><label>Pipeline from marketing<input type="text" class="vpd-in" value="$12M" data-fg></label><label>By<input type="text" class="vpd-in" value="Mar 31, 2027" readonly></label><small>Today: $7.4M, 97% of where you should be.</small></div><div class="vfs-f"><button type="button" class="vt-btn primary" data-fg-go>That’s right</button></div></div>', function (el) { $('[data-fg-go]', el).addEventListener('click', function () { frDone('goal', 'Q1 goal set to ' + esc($('[data-fg]', el).value) + '.'); }); });
  }
  function frSortDrawer() {
    var pick = S.frSort = S.frSort || {}; UNPLACED.forEach(function (u) { if (!(u[0] in pick)) pick[u[0]] = u[2] || ''; });
    var opts = initiatives().map(function (i) { return [i.id, i.name, hue(i.id)]; });
    var body = function () { return '<div class="vfs"><header><span class="vfr-k">Setup</span><h3>Where do these belong?</h3><p>Mojo wasn’t sure about these 3. Its best guess is picked; change any that are wrong.</p></header>' + UNPLACED.map(function (u) { var g = u[2]; return '<div class="vfs-c"><b>' + esc(u[0]) + '</b><small>' + esc(u[1]) + (g ? ' · Mojo guessed ' + esc((initiative(g) || {}).name || '') : ' · Mojo had no guess') + '</small><div class="vfs-o">' + opts.map(function (o) { return '<button type="button" data-fs="' + esc(u[0]) + '|' + o[0] + '"' + (pick[u[0]] === o[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '><i style="background:' + o[2] + '"></i>' + esc(o[1]) + '</button>'; }).join('') + '<button type="button" data-fs="' + esc(u[0]) + '|none"' + (pick[u[0]] === 'none' ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>None of these</button></div></div>'; }).join('') + '<div class="vfs-f"><button type="button" class="vt-btn primary" data-fs-done>Done</button></div></div>'; };
    var wire = function (el) { $$('[data-fs]', el).forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-fs').split('|'); pick[v[0]] = v[1]; save(); el.innerHTML = body(); wire(el); }); }); var d = $('[data-fs-done]', el); if (d) d.addEventListener('click', function () { S.fr.todo = S.fr.todo || {}; S.fr.todo.sort = 1; save(); closeDrawer(); renderPlan(); vToast('Placed 3 campaigns. Their results now count toward those initiatives.'); }); };
    openDrawerHtml(body(), function (el) { var c = $('.vfs', el) ? $('.vfs', el).parentNode : el; wire(c); });
  }
  function frStart() { S.fr = { stage: 0, roles: [] }; S.needsSetup = false; save(); if (location.hash === '#plan') render(); else location.hash = '#plan'; }
  function wireFr(root) {
    if (!S.fr) return;
    $$('[data-fr-role]', root).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-fr-role'), rs = S.fr.roles = S.fr.roles || [], at = rs.indexOf(k); if (at > -1) rs.splice(at, 1); else rs.push(k); if (rs.length) S.lens = rs[0]; save(); renderNav(); renderPlan(); }); });
    var nx = $('[data-fr-next]', root); if (nx) nx.addEventListener('click', function () { S.fr.stage = 1; save(); renderNav(); renderPlan(); });
    var sk = $('[data-fr-skip]', root); if (sk) sk.addEventListener('click', function () { S.fr = null; save(); renderNav(); renderPlan(); });
    $$('[data-fr-tool]', root).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-fr-tool'); S.fr.skip = S.fr.skip || {}; if (S.fr.skip[k]) delete S.fr.skip[k]; else S.fr.skip[k] = 1; save(); renderPlan(); }); });
    var cn = $('[data-fr-conn]', root); if (cn) cn.addEventListener('click', function () {
      var q = FR_TOOLS.filter(function (k) { return !(S.fr.skip || {})[k]; }); S.fr.done = []; S.fr.total = q.length;
      var step = function () { if (!S.fr) return; var k = q.shift(); if (!k) { S.fr.busy = null; S.fr.stage = 2; save(); renderNav(); renderPlan(); return; } S.fr.busy = k; S.fr.fresh = null; renderPlan(); setTimeout(function () { if (!S.fr) return; S.fr.done.push(k); S.fr.fresh = k; S.fr.busy = null; save(); renderNav(); renderPlan(); setTimeout(step, 350); }, 900); };
      step();
    });
    var cl = $('[data-fr-close]', root); if (cl) cl.addEventListener('click', function () { S.fr = null; save(); renderNav(); renderPlan(); });
    $$('button[data-fr-todo]', root).forEach(function (b) { b.addEventListener('click', function (e) { var k = b.getAttribute('data-fr-todo'); S.fr.todo = S.fr.todo || {}; if (k === 'sort') { e.stopPropagation(); frSortDrawer(); return; } if (k === 'brief') { e.stopPropagation(); S.fr.todo.brief = 1; save(); briefSendPop(b); } if (k === 'team') { e.stopPropagation(); frTeamDrawer(); } if (k === 'goal') { e.stopPropagation(); frGoalDrawer(); } }); });
    $$('a[data-fr-todo]', root).forEach(function (a) { a.addEventListener('click', function () { S.fr.todo = S.fr.todo || {}; S.fr.todo[a.getAttribute('data-fr-todo')] = 1; save(); }); });
  }
  /* ---------- Canvases: everything you and Mojo made, in one place ---------- */
  I.search = I.search || '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  I.canvases = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>';
  var CV_AGO = ['12 min ago', '1 hour ago', '3 hours ago', 'Yesterday', '2 days ago', 'Dec 8', 'Dec 4', 'Nov 30', 'Nov 21', 'Nov 14'];
  /* ---------- Mojo team: competitors, inbound, and the agents behind them ---------- */
  I.compet = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  I.inbound = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/></svg>';
  I.team = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 14h.01M15 14h.01M2 14h2M20 14h2"/></svg>';
  var COMP = [
    { name: 'ClaimPath', change: 'Cut list price 10% on their mid-market plan', when: 'Tuesday', src: 'their pricing page', kind: 'Pricing', means: '3 of your open opportunities listed ClaimPath as the alternative. Expect “can you match?” in the next calls.', next: [['Talking points for the 3 AEs', 'Sent to their Slack once you approve'], ['A value ad for accounts comparing you', 'Total cost over 3 years, not list price']], who: 'Jordan' },
    { name: 'Veritas Health', change: 'Started LinkedIn ads to 41 of your target accounts', when: 'Since Dec 9', src: 'LinkedIn ad library and Demandbase', kind: 'Ads', means: 'They’re running a “denials in 30 days” claim to the same CFOs you’re reaching. Your proof is stronger: 31% fewer denials at Lakeshore.', next: [['Lead with the Lakeshore result in those 41 accounts', 'Swap the first ad they see'], ['Add a comparison page', 'So AI answers have something to cite']], who: 'Priya' },
    { name: 'ClaimPath', change: '6 new G2 reviews, average 3.4 stars', when: 'This week', src: 'G2', kind: 'Reviews', means: 'Four mention slow onboarding. That’s your strength: median go-live is 21 days.', next: [['Add “live in 21 days” to the comparison page', 'Content draft ready'], ['Ask 2 happy customers for G2 reviews', 'Mojo picked who and drafted the ask']], who: 'Sam' },
    { name: 'Veritas Health', change: 'Now named first by ChatGPT for “denial management software”', when: 'Yesterday', src: 'AI answer checks', kind: 'AI answers', means: 'ChatGPT cites their 2024 analyst report. Your newer FAQ isn’t being picked up yet.', next: [['Update your FAQ with the 2026 benchmark', 'AEO fix drafted'], ['See every answer that changed', 'In AEO']], who: 'Ava' }
  ];
  var INB = [
    ['Marcus Shah', 'CFO · Calder Health System', 'Email reply', 'Can we see pricing for 3 hospitals?', 'held', 'Pricing for more than 2 sites needs an AE. Mojo drafted a reply that offers a call with Hannah tomorrow at 10 or 2.', '2 min ago'],
    ['Priya Nguyen', 'CIO · Calder Health System', 'Website chat', 'Does it integrate with Epic?', 'auto', 'Answered from your approved integration FAQ and shared the Epic guide. She asked for a technical call; booked with the solutions engineer for Thursday.', '14 min ago'],
    ['Dana Ortiz', 'Director of Patient Access · Lakeshore', 'Demo form', 'Demo request', 'auto', 'Booked with Lee (Lakeshore’s AE) for Wednesday 11:00. Logged in Salesforce with the pages she read.', '38 min ago'],
    ['Sam Whitfield', 'VP Finance · Northbeam', 'LinkedIn lead form', 'Downloaded the denials guide', 'auto', 'Sent the guide and the Northbeam-sized case study. Added to the nurture; no meeting asked for yet.', '1 hour ago'],
    ['Unknown visitor', 'Someone at Harbor Point', 'Website chat', 'Are you HIPAA compliant?', 'auto', 'Answered with your security page and BAA summary. Visitor left; Harbor Point marked as researching.', '2 hours ago'],
    ['Kim Alvarez', 'Controller · Ridgeway', 'Email reply', 'Not a fit right now, maybe Q3', 'auto', 'Thanked them, paused all ads and emails to Kim until July, and set a reminder for Lee.', '3 hours ago']
  ];
  var AGENTS = [
    ['plan', 'Budget planner', 'Turns each initiative’s goal into a plan by channel, and re-plans every night on what turned into pipeline.', 'Moves up to $5k a week between channels on its own; bigger moves go to Priya, over $25k to Maya', ['Moved $2k from display to LinkedIn', 'Re-planned Tier 1 win-back after 3 deals closed'], '$18k moved to better channels this month', '#w/media'],
    ['compet', 'Competitor watch', 'Watches rivals’ pricing pages, ads, G2 reviews, job posts and AI answers, and drafts your response the same day.', 'Drafts only; you approve anything that goes out', ['Spotted ClaimPath’s price cut Tuesday', 'Found Veritas ads in 41 of your accounts'], '4 changes caught this week', '#w/competitors'],
    ['ads', 'Ad writer', 'Writes ads in your buyers’ words, one version per buying-group role, in your brand voice.', 'Drafts only; brand and legal review new claims', ['3 new denials ads, one per role', 'Retired 2 tired headlines'], '14 ads drafted this month', '#w/content'],
    ['launch', 'Launcher', 'Takes one approved plan live everywhere: LinkedIn, Demandbase, Google, email and your website.', 'Launches only what you approved; shows every change before it happens', ['“New denials ads” scheduled for Dec 15'], '6 launches, 0 rollbacks', '#w/campaigns'],
    ['inbound', 'Inbound replies', 'Answers email replies, website chat and forms within minutes from your approved answers, and books meetings with the right AE.', 'Answers from approved content only; pricing and contracts go to a person', ['Booked Dana Ortiz with Lee for Wednesday', 'Held a 3-hospital pricing question for Hannah'], '9 meetings booked this week', '#w/inbound'],
    ['adjust', 'Nightly optimizer', 'Every night: matches spend to pipeline, pauses what isn’t working, and shifts budget to what is, inside your limits.', 'Pauses and shifts within limits; tells you after', ['Paused 2 tired ads', 'Flagged an SDR delay to Jordan'], '$9k of wasted spend stopped this month', '#w/campaigns/optimize'],
    ['report', 'Reporter', 'Writes your Monday brief, weekly wrap and month-end reports from live numbers, with sources.', 'Drafts; you post', ['Drafted this Friday’s wrap for #marketing'], '6 hours of reporting saved this month', '#reports'],
    ['data', 'Data steward', 'Keeps Salesforce, Marketo and your ad platforms in sync: duplicates, missing fields, broken tracking.', 'Fixes what it’s sure about; asks about the rest', ['Merged 180 duplicates', 'Found broken tracking on 6 campaigns'], '99.97% of records syncing cleanly', '#w/ops']
  ];
  var AG_IC = { plan: '<svg viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="m7 14 4-4 4 4 5-6"/></svg>', compet: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>', ads: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>', launch: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>', inbound: '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>', adjust: '<svg viewBox="0 0 24 24"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>', report: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>', data: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/></svg>' };
  function agentsPage() {
    var off = S.agOff || {};
    var h = '<div class="v-ns vag"><header class="vcv-h"><div><h2>Apps</h2><p>Each app is an agent with one job. It works between your decisions, inside limits you set, and keeps a record you can check. Turn any of them off, or add more below.</p></div><a class="vt-btn vcv-new" href="' + HOME + '#w/rules">Change the rules</a></header>';
    h += mojoBrief('Each job can run on a Mojo app or in a tool you already use, like Canva for creative or your SDR team for replies. Mojo’s decisions on who, what and where reach either one.', '<a href="' + HOME + '#w/ops/jobs">Choose Mojo or your tool, per job →</a>');
    h += '<div class="vag-sum"><div><b>' + (AGENTS.length - Object.keys(off).length) + ' of ' + AGENTS.length + '</b><small>agents on</small></div><div><b>212</b><small>actions this week</small></div><div><b>7</b><small>waiting for your OK</small></div><div><b>0</b><small>undone by your team</small></div><a href="' + HOME + '#w/audit">Every action, with receipts →</a></div>';
    h += '<div class="vag-grid">' + AGENTS.map(function (a) { var on = !off[a[0]]; return '<section class="vag-c' + (on ? '' : ' off') + '"><header><span class="vag-ic">' + AG_IC[a[0]] + '</span><b>' + esc(a[1]) + '</b><label class="vag-tg"><input type="checkbox" data-ag="' + a[0] + '"' + (on ? ' checked' : '') + ' aria-label="' + esc(a[1]) + ' on"><i></i></label></header><p>' + esc(a[2]) + '</p><div class="vag-lim"><span>Limits</span>' + esc(a[3]) + '</div><div class="vag-last"><span>Lately</span><ul>' + a[4].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div><footer><em>' + esc(a[5]) + '</em><a href="' + HOME + a[6] + '">See its work →</a></footer></section>'; }).join('') + '</div>';
    var MORE = [['Event follow-up', 'Writes and sends follow-ups after webinars and events, by who attended and what they asked.', 'From your event tool'], ['Win/loss notes', 'Reads closed deals and call notes, and tells you why you win and lose, by competitor.', 'From Salesforce and Gong'], ['Partner co-marketing', 'Finds accounts your partners share with you and drafts joint campaigns.', 'From your partner list'], ['Translation', 'Turns approved ads, emails and pages into other languages, in your voice.', 'Brand review included']];
    var added = S.appsAdded || {};
    h += '<h3 class="vcp-h" style="margin-top:34px">Add more <small>From Mojo and partners. Each one starts in “ask first” mode.</small></h3><div class="vag-grid vag-more">' + MORE.map(function (m) { var on = added[m[0]]; return '<section class="vag-c vag-m"><header><span class="vag-ic">' + AG_IC.report + '</span><b>' + esc(m[0]) + '</b></header><p>' + esc(m[1]) + '</p><footer><em class="mut">' + esc(m[2]) + '</em>' + (on ? '<span class="vin-sent">Added</span>' : '<a href="#" data-app-add="' + esc(m[0]) + '">Add →</a>') + '</footer></section>'; }).join('') + '</div></div>';
    return h;
  }
  var COMPS = [['ClaimPath', 'CP', '#c26a32', 'Your most common alternative', 64, 18, '3 open deals against them'], ['Veritas Health', 'VH', '#2c6fb8', 'Loudest in ads and AI answers', 41, 34, 'In 41 of your target accounts'], ['Northwind RCM', 'NW', '#5a6b85', 'Quiet this week', 72, 9, 'Nothing new']];
  var COMP_IC = { Pricing: '<svg viewBox="0 0 24 24"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>', Ads: '<svg viewBox="0 0 24 24"><path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>', Reviews: '<svg viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>', 'AI answers': '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' };
  function compMini(c) {
    if (c.kind === 'Pricing') return '<div class="vcm-mini"><span class="was">$4.10</span><i>→</i><b>$3.69</b><small>per claim · you: $3.95</small></div>';
    if (c.kind === 'Ads') return '<div class="vcm-mini"><span class="vcm-dots">' + Array.apply(null, Array(24)).map(function (x, k) { return '<i class="' + (k < 10 ? 'on' : '') + '"></i>'; }).join('') + '</span><small>41 of 98 surging accounts</small></div>';
    if (c.kind === 'Reviews') return '<div class="vcm-mini"><span class="vcm-stars">' + [5, 4, 3, 3, 2, 3].map(function (v) { return '<i style="height:' + (v * 6) + 'px"></i>'; }).join('') + '</span><b>3.4</b><small>avg of 6 new · you: 4.6</small></div>';
    return '<div class="vcm-mini"><span class="vcm-rank"><em class="them">1st</em><em>2nd</em><em class="you">3rd</em></span><small>“denial management software” · you’re 3rd</small></div>';
  }
  function competitorsPage() {
    var h = '<div class="v-ns vcx"><header class="vcv-h"><div><h2>Competitors</h2><p>What your rivals changed this week, what it means for your deals, and the response Mojo drafted. Nothing goes out until you approve it.</p></div><button type="button" class="vt-btn vcv-new" data-cp-add>' + I.plus + 'Watch a competitor</button></header>';
    h += '<div class="vcx-3"><section class="vcx-c"><span class="vcx-k">Head to head <small>Deals won this year</small></span>' + COMPS.map(function (c) { return '<div class="vcx-wr"><span><i class="vcx-mono" style="background:' + c[2] + '">' + c[1] + '</i>vs ' + esc(c[0]) + '</span><span class="vcx-bar"><i style="width:' + c[4] + '%" class="' + (c[4] < 50 ? 'lo' : '') + '"></i></span><b class="' + (c[4] < 50 ? 'lo' : '') + '">' + c[4] + '%</b></div>'; }).join('') + '<p class="vcx-note">You lose most often to Veritas. Their deals stall on proof, not price.</p></section>';
    h += '<section class="vcx-c"><span class="vcx-k">Share of AI answers <small>For your 12 tracked questions</small></span><div class="vcx-stack"><i style="flex:22;background:#6b4bc4"></i>' + COMPS.map(function (c) { return '<i style="flex:' + c[5] + ';background:' + c[2] + '"></i>'; }).join('') + '<i style="flex:17;background:#e6e0d6"></i></div><div class="vcx-leg"><span><i style="background:#6b4bc4"></i>You <b>22%</b></span>' + COMPS.map(function (c) { return '<span><i style="background:' + c[2] + '"></i>' + esc(c[0]) + ' <b>' + c[5] + '%</b></span>'; }).join('') + '</div><p class="vcx-note">Veritas is cited first in 6 of 12. Your FAQ update closes most of the gap.</p></section>';
    h += '<section class="vcx-c"><span class="vcx-k">Price per claim <small>Mid-market list price</small></span><div class="vcx-px"><span class="vcx-line"></span>' + [['ClaimPath', 3.69, '#c26a32', 'CP', 4.10], ['You', 3.95, '#6b4bc4', 'You'], ['Veritas', 4.40, '#2c6fb8', 'VH'], ['Northwind', 4.75, '#5a6b85', 'NW']].map(function (p) { var x = (p[1] - 3.4) / 1.6 * 100; return '<span class="vcx-pt' + (p[0] === 'You' ? ' you' : '') + '" style="left:' + x + '%"><i style="background:' + p[2] + '">' + p[3] + '</i><small>$' + p[1].toFixed(2) + '</small>' + (p[4] ? '<em>was $' + p[4].toFixed(2) + '</em>' : '') + '</span>'; }).join('') + '</div><p class="vcx-note">ClaimPath now undercuts you by 7%. Lead with total cost: your go-live is 3× faster.</p></section></div>';
    h += '<div class="vcx-who">' + COMPS.map(function (c) { return '<div class="vcx-co"><i class="vcx-mono lg" style="background:' + c[2] + '">' + c[1] + '</i><span><b>' + esc(c[0]) + '</b><small>' + esc(c[3]) + '</small></span><em>' + esc(c[6]) + '</em></div>'; }).join('') + '</div>';
    h += '<h3 class="vcp-h">What changed this week <small>Watched: pricing pages, ads, G2, job posts and AI answers</small></h3><div class="vcx-grid">' + COMP.map(function (c) { var co = COMPS.filter(function (x) { return x[0] === c.name; })[0]; return '<section class="vcx-ch"><div class="vcx-top"><span class="vcx-kic">' + (COMP_IC[c.kind] || '') + '</span><span class="vcx-kind">' + c.kind + '</span><i class="vcx-mono" style="background:' + co[2] + '">' + co[1] + '</i><span class="vcx-when">' + esc(c.when) + '</span></div><h4>' + esc(c.change) + '</h4>' + compMini(c) + '<p><b>For you:</b> ' + esc(c.means) + '</p><div class="vcx-next">' + c.next.map(function (x) { return '<a href="' + HOME + '#feed/you"><b>' + esc(x[0]) + ' →</b><small>' + esc(x[1]) + '</small></a>'; }).join('') + '</div></section>'; }).join('') + '</div>';
    return h + '</div>';
  }
  function inboundPage() {
    var held = INB.filter(function (x) { return x[4] === 'held'; }), auto = INB.filter(function (x) { return x[4] !== 'held'; });
    var OUT = { 'Website chat': ['Meeting booked', 'ok'], 'Demo form': ['Meeting booked', 'ok'], 'LinkedIn lead form': ['Added to nurture', ''], 'Email reply': ['Paused until July', 'mut'] };
    var conv = function (x, n) { var held2 = x[4] === 'held', o = held2 ? ['Waiting for Hannah', 'warn'] : /HIPAA/.test(x[3]) ? ['Answered', ''] : (OUT[x[2]] || ['Answered', '']); return '<section class="vib-c' + (held2 ? ' held' : '') + '"><div class="vib-h">' + av({ name: x[0] }, 'sm') + '<span><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></span><span class="vib-ch">' + esc(x[2]) + '</span><span class="vib-t">' + esc(x[6]) + '</span></div><div class="vib-them">' + esc(x[3]) + '</div><div class="vib-me' + (held2 ? ' draft' : '') + '"><span class="vops-mojo">M</span><p>' + esc(x[5]) + '</p></div><div class="vib-f"><em class="' + o[1] + '">' + o[0] + '</em>' + (held2 ? '<a href="#" data-in-send>Review and send →</a>' : '<a href="' + HOME + '#w/audit">See the full thread →</a>') + '</div></section>'; };
    var h = '<div class="v-ns vcx vin"><header class="vcv-h"><div><h2>Inbound</h2><p>Every reply, chat and form gets an answer within minutes, from answers you approved. Ready buyers get a meeting with the right AE, logged in Salesforce. Pricing and contracts wait for a person.</p></div><a class="vt-btn vcv-new" href="' + HOME + '#w/rules">Approved answers</a></header>';
    var spark = [3.1, 2.6, 2.2, 1.9, 1.7, 1.5, 1.4], mx = 3.4, pts = spark.map(function (v, k) { return (k * 30 + 4) + ',' + (46 - v / mx * 40); }).join(' ');
    h += '<div class="vcx-3"><section class="vcx-c"><span class="vcx-k">Time to answer <small>Median, last 7 days</small></span><div class="vib-big"><b>1.4 min</b><small>Goal: under 5 min</small></div><svg class="vib-sp" viewBox="0 0 190 50" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts + '"/></svg><p class="vcx-note">Before Mojo, replies to nurture emails waited 19 hours on average.</p></section>';
    h += '<section class="vcx-c"><span class="vcx-k">From conversation to meeting <small>This week</small></span>' + [['Conversations', 186, 100], ['Asked a real question', 64, 34], ['Ready to talk to sales', 13, 7], ['Meetings booked', 9, 5]].map(function (f) { return '<div class="vib-fn"><span>' + f[0] + '</span><span class="vcx-bar"><i style="width:' + Math.max(4, f[2]) + '%"></i></span><b>' + f[1] + '</b></div>'; }).join('') + '<p class="vcx-note">4 of the 13 ready buyers chose a later date; Mojo will remind them.</p></section>';
    h += '<section class="vcx-c"><span class="vcx-k">Where they come from</span><div class="vcx-stack">' + [[82, '#6b4bc4'], [61, '#2f8f6a'], [31, '#c26a32'], [12, '#2c6fb8']].map(function (c) { return '<i style="flex:' + c[0] + ';background:' + c[1] + '"></i>'; }).join('') + '</div><div class="vcx-leg col">' + [['Email replies', 82, '#6b4bc4'], ['Website chat', 61, '#2f8f6a'], ['Forms', 31, '#c26a32'], ['LinkedIn lead forms', 12, '#2c6fb8']].map(function (c) { return '<span><i style="background:' + c[2] + '"></i>' + c[0] + ' <b>' + c[1] + '</b></span>'; }).join('') + '</div></section></div>';
    h += '<h3 class="vcp-h">Waiting for a person <small>Mojo drafted the reply; it goes out when you or the AE approve it</small></h3><div class="vib-list">' + held.map(conv).join('') + '</div>';
    h += '<h3 class="vcp-h">Answered by Mojo today <small>Newest first</small></h3><div class="vcx-grid">' + auto.map(conv).join('') + '</div>';
    return h + '</div>';
  }
  function wireAgents(root) {
    $$('[data-app-add]', root).forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); var k = a.getAttribute('data-app-add'); S.appsAdded = S.appsAdded || {}; S.appsAdded[k] = 1; save(); render(); vToast(esc(k) + ' added. It asks before doing anything until you change its limits.'); }); });
    $$('[data-ag]', root).forEach(function (c) { c.addEventListener('change', function () { var k = c.getAttribute('data-ag'), a = AGENTS.filter(function (x) { return x[0] === k; })[0]; S.agOff = S.agOff || {}; if (c.checked) delete S.agOff[k]; else S.agOff[k] = 1; save(); render(); vToast(esc(a[1]) + (c.checked ? ' is back on.' : ' is off. Its work now comes to you as drafts.'), function () { if (c.checked) S.agOff[k] = 1; else delete S.agOff[k]; save(); render(); }); }); });
    $$('[data-in-send]', root).forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); var r = a.closest('.vin-r') || a.closest('.vib-c'); openDrawerHtml('<div class="vfs"><header><span class="vfr-k">Reply to Marcus Shah</span><h3>Review before it goes out</h3><p>Sent from Hannah Lee’s address, logged in Salesforce on Calder Health System.</p></header><div class="vin-draft">Hi Marcus,<br><br>Happy to put pricing together for all three hospitals. It depends on claim volume at each site, so the quickest way is a 20-minute call. I have tomorrow at 10:00 or 2:00 PT. Would either work?<br><br>In the meantime, here is how Lakeshore priced a similar 3-site rollout.<br><br>Hannah</div><div class="vfs-f"><button type="button" class="vie-lnk" data-in-x>Not now</button><button type="button" class="vt-btn primary" data-in-go>Send as Hannah</button></div></div>', function (el) { $('[data-in-x]', el).addEventListener('click', closeDrawer); $('[data-in-go]', el).addEventListener('click', function () { closeDrawer(); r.classList.remove('held'); var lk = r.querySelector('[data-in-send]'); if (lk) lk.outerHTML = '<em class="vin-sent">Sent as Hannah</em>'; vToast('Sent to Marcus from Hannah. Logged in Salesforce.'); }); }); }); });
    var cp = $('[data-cp-add]', root); if (cp) cp.addEventListener('click', function () { askChat('Watch a new competitor for me'); });
  }
  function canvasAll() {
    var out = [], inis = initiatives(), team = people().filter(function (p) { return p.id !== me().id; }), by = function (n) { return n % 3 === 0 ? 'Mojo' : n % 3 === 1 ? 'You' : first((team[n % (team.length || 1)] || me()).name); };
    (S.newAud || []).forEach(function (x) { var i = initiative(x.ini); out.push({ k: 'aud-' + slugify(x.l[0]), t: x.l[0], type: 'Audience', i: i, href: audHref(x.l[0]), by: 'You', ago: 'Just now', n: 0 }); });
    inis.forEach(function (i, n) { out.push({ k: 'plan-' + i.id, t: i.name + ' plan', type: 'Plan', i: i, href: HOME + '#i/' + i.id + '/plan', by: by(n), ago: CV_AGO[(n * 2 + 1) % 10] }); out.push({ k: 'jr-' + i.id, t: i.name + ' journey', type: 'Journey', i: i, href: HOME + '#i/' + i.id + '/journey', by: by(n + 1), ago: CV_AGO[(n * 2 + 3) % 10] }); });
    rptAll().slice(0, 6).forEach(function (r, n) { out.push({ k: 'rp-' + r.id, t: r.name, type: 'Report', i: null, href: HOME + '#reports/' + r.id, by: by(n), ago: CV_AGO[n % 10], sub: r.q }); });
    audRows().slice(0, 4).forEach(function (r, n) { if (!out.some(function (o) { return o.k === 'aud-' + slugify(r[1][0]); })) out.push({ k: 'aud-' + slugify(r[1][0]), t: r[1][0], type: 'Audience', i: r[0], href: audHref(r[1][0]), by: by(n + 2), ago: CV_AGO[(n + 4) % 10] }); });
    out.push({ k: 'em-1', t: 'Denials nurture, email 2', type: 'Email', i: inis[0], href: HOME + '#w/campaigns/build?e=1', by: 'Mojo', ago: '3 hours ago' });
    out.push({ k: 'fm-1', t: 'Denials guide download form', type: 'Form', i: inis[0], href: HOME + '#w/content/build?f=1', by: 'You', ago: 'Dec 4' });
    out.push({ k: 'br-1', t: 'Monday brief, Dec 7', type: 'Brief', i: null, href: HOME + '#plan', by: 'Mojo', ago: 'Dec 7' });
    return out;
  }
  var CV_TYPES = ['Report', 'Plan', 'Journey', 'Audience', 'Email', 'Form', 'Brief'];
  function cvThumb(c) {
    var t = c.type, h = c.i ? hue(c.i.id) : '#6b4bc4', x = hsh(c.k);
    if (t === 'Report') return '<div class="vcv-th rep">' + [0, 1, 2, 3, 4, 5].map(function (k) { return '<i style="height:' + (20 + ((x >> k) % 7) * 10) + '%"></i>'; }).join('') + '</div>';
    if (t === 'Journey') return '<div class="vcv-th jr"><i></i><s></s><i></i><s></s><i></i><s></s><i></i></div>';
    if (t === 'Audience') return '<div class="vcv-th aud">' + [0, 1, 2, 3].map(function (k) { return '<span><i style="background:' + ['#c9b8ef', '#f4c8a8', '#b7dcc6', '#c3d4f2'][(x + k) % 4] + '"></i><b style="width:' + (40 + (x >> k) % 40) + '%"></b></span>'; }).join('') + '</div>';
    if (t === 'Email' || t === 'Brief') return '<div class="vcv-th doc"><b></b><i></i><i></i><i style="width:70%"></i><em style="background:' + h + '"></em></div>';
    if (t === 'Form') return '<div class="vcv-th form"><i></i><i></i><i></i><em style="background:' + h + '"></em></div>';
    return '<div class="vcv-th plan"><span style="background:' + h + ';width:62%"></span><span style="width:44%"></span><span style="width:80%"></span><span style="width:30%"></span></div>';
  }
  function cvFolders() { if (!S.cvFolders) { var a = canvasAll(); S.cvFolders = [{ id: 'f1', name: 'Q1 board prep', items: a.filter(function (c) { return c.type === 'Report'; }).slice(0, 3).map(function (c) { return c.k; }) }, { id: 'f2', name: 'Healthcare launch', items: a.filter(function (c) { return c.i && c.i.id === (D.initiatives[0] || {}).id; }).slice(0, 4).map(function (c) { return c.k; }) }]; } return S.cvFolders; }
  function canvasesPage(q) {
    var del = S.cvDel || {}, all = canvasAll().filter(function (c) { return !del[c.k]; }), pins = S.cvPin || {}, term = (S.cvQ || '').toLowerCase(), scope = S.cvScope || 'org', view = S.cvView || 'list', fl = cvFolders(), fo = q.cfo ? fl.filter(function (x) { return x.id === q.cfo; })[0] : null;
    var auth = function (c) { return c.by === 'You' ? me().name : c.by === 'Mojo' ? 'Mojo' : (people().filter(function (p) { return first(p.name) === c.by; })[0] || { name: c.by }).name; };
    var star = function (c, cls) { return '<button type="button" class="vcv-star' + (pins[c.k] ? ' on' : '') + (cls ? ' ' + cls : '') + '" data-cv-pin="' + c.k + '" aria-pressed="' + !!pins[c.k] + '" aria-label="' + (pins[c.k] ? 'Unstar' : 'Star') + ' ' + esc(c.t) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg></button>'; };
    var list = all.filter(function (c) { return (scope === 'org' || c.by === 'You') && (!fo || fo.items.indexOf(c.k) > -1) && (!term || (c.t + ' ' + c.type + ' ' + (c.i ? c.i.name : '') + ' ' + auth(c)).toLowerCase().indexOf(term) > -1); });
    var h = '<div class="v-ns vcv"><header class="vcv-h"><div><h2>' + (fo ? '<a href="' + HOME + '#w/canvases">Canvases</a><span class="vcv-sep">/</span>' + esc(fo.name) : 'Canvases') + '</h2><p>' + (fo ? fo.items.length + ' canvas' + (fo.items.length === 1 ? '' : 'es') + ' in this folder.' : 'Reports, plans, audiences and drafts you and Mojo have made. Anything you make in chat is saved here.') + '</p></div><div class="vcv-hr"><label class="vcv-q' + (S.cvQ ? ' open' : '') + '">' + I.search + '<input type="search" placeholder="Find a canvas" value="' + esc(S.cvQ || '') + '" data-cv-q aria-label="Find a canvas"></label><button type="button" class="vt-btn vcv-new" data-cv-new>' + I.plus + 'New</button></div></header>';
    if (!fo && !term) {
      var rec = all.slice(0, 8);
      h += '<section class="vcv-sec"><div class="vcv-sh"><h3>Recent</h3><span class="vcv-arr"><button type="button" data-cv-scroll="-1" aria-label="Earlier">←</button><button type="button" data-cv-scroll="1" aria-label="Later">→</button></span></div><div class="vcv-rec" data-cv-rec>' + rec.map(function (c) { return '<a class="vcv-rc" href="' + c.href + '"><span class="vcv-rk"><i>' + I.canvases + '</i>' + c.type + star(c) + '</span><b>' + esc(c.t) + '</b><small>' + esc(auth(c)) + ' · Edited ' + esc(/^[A-Z][a-z]{2} \d/.test(c.ago) ? c.ago : c.ago.toLowerCase()) + '</small></a>'; }).join('') + '</div></section>';
      h += '<section class="vcv-sec"><div class="vcv-sh"><h3>Folders</h3><button type="button" class="vt-btn vcv-nf" data-cv-nf>' + I.plus + 'New folder</button></div><div class="vcv-fold">' + fl.map(function (f) { var firstC = all.filter(function (c) { return f.items.indexOf(c.k) > -1; })[0]; return '<a class="vcv-fc" href="' + HOME + '#w/canvases?cfo=' + f.id + '"><div class="vcv-fct"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></i>' + (firstC ? '<span class="vcv-fpeek"><b>' + esc(firstC.type) + '</b><s></s><s></s></span>' : '') + '</div><div class="vcv-fcb"><b>' + esc(f.name) + '</b><small>' + f.items.length + ' canvas' + (f.items.length === 1 ? '' : 'es') + '</small></div></a>'; }).join('') + '</div></section>';
    }
    h += '<div class="vcv-bar"><div class="vcv-seg" role="tablist">' + [['org', 'Org'], ['mine', 'Mine']].map(function (x) { return '<button type="button" role="tab" aria-selected="' + (scope === x[0]) + '" data-cv-scope="' + x[0] + '"' + (scope === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div><span class="vcv-n">' + list.length + ' shown</span><div class="vcv-sel" hidden><b data-cv-n></b><button type="button" class="vie-lnk" data-cv-move>Move to folder</button><button type="button" class="vie-lnk vcv-del" data-cv-delsel>Delete</button></div><div class="vcv-view">' + [['list', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>'], ['grid', I.canvases]].map(function (x) { return '<button type="button" data-cv-view="' + x[0] + '" aria-label="' + x[0] + ' view"' + (view === x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + x[1] + '</button>'; }).join('') + '</div></div>';
    if (!list.length) return h + '<div class="vcv-empty"><b>No canvases here yet</b><p>' + (scope === 'mine' ? 'Switch to Org to see what your team made, or ask Mojo to make one.' : 'Ask Mojo for a report or plan in chat and it shows up here.') + '</p></div></div>';
    if (view === 'grid') h += '<div class="vcv-grid">' + list.map(function (c) { return '<a class="vcv-c" href="' + c.href + '">' + cvThumb(c) + '<div class="vcv-b"><b>' + esc(c.t) + '</b><small><span class="vcv-ty">' + c.type + '</span>' + (c.i ? '<span class="v-nav-dot" style="background:' + hue(c.i.id) + '"></span>' + esc(c.i.name) : 'Across initiatives') + '</small><em>' + esc(auth(c)) + ' · ' + esc(c.ago) + '</em></div>' + star(c, 'vcv-pin') + '</a>'; }).join('') + '</div>';
    else h += '<div class="vcv-t"><div class="vcv-r vcv-th0"><span><input type="checkbox" data-cv-all aria-label="Select all"></span><span></span><span>Name</span><span>Kind</span><span>Author</span><span>Last updated</span><span></span></div>' + list.map(function (c) { return '<div class="vcv-r"><span><input type="checkbox" value="' + c.k + '" aria-label="Select ' + esc(c.t) + '"></span>' + star(c) + '<a class="vcv-nm" href="' + c.href + '"><i>' + I.canvases + '</i>' + esc(c.t) + (c.i ? '<small><span class="v-nav-dot" style="background:' + hue(c.i.id) + '"></span>' + esc(c.i.name) + '</small>' : '') + '</a><span>' + c.type + '</span><span>' + esc(auth(c)) + '</span><span>' + esc(c.ago) + '</span><button type="button" class="vcv-trash" data-cv-del="' + c.k + '" aria-label="Delete ' + esc(c.t) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg></button></div>'; }).join('') + '</div>';
    return h + '</div>';
  }
  function wireCanvases(root) {
    var rr = function () { var cp = $('.canvaspane'), sc = cp && cp.scrollTop; render(); if (cp) cp.scrollTop = sc; };
    $$('[data-cv-pin]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var k = b.getAttribute('data-cv-pin'); S.cvPin = S.cvPin || {}; if (S.cvPin[k]) delete S.cvPin[k]; else S.cvPin[k] = 1; save(); rr(); }); });
    var qi = $('[data-cv-q]', root); if (qi) { qi.addEventListener('input', function () { S.cvQ = qi.value; var p = qi.selectionStart; render(); var n = $('[data-cv-q]'); if (n) { n.focus(); n.setSelectionRange(p, p); } }); $('.vcv-q', root).addEventListener('click', function () { $('.vcv-q', root).classList.add('open'); qi.focus(); }); }
    var nw = $('[data-cv-new]', root); if (nw) nw.addEventListener('click', function () { askChat('Make me a new canvas'); });
    $$('[data-cv-scroll]', root).forEach(function (b) { b.addEventListener('click', function () { var r = $('[data-cv-rec]', root); r.scrollBy({ left: +b.getAttribute('data-cv-scroll') * r.clientWidth * 0.8, behavior: 'smooth' }); }); });
    $$('[data-cv-scope]', root).forEach(function (b) { b.addEventListener('click', function () { S.cvScope = b.getAttribute('data-cv-scope'); save(); rr(); }); });
    $$('[data-cv-view]', root).forEach(function (b) { b.addEventListener('click', function () { S.cvView = b.getAttribute('data-cv-view'); save(); rr(); }); });
    var delK = function (ks) { S.cvDel = S.cvDel || {}; ks.forEach(function (k) { S.cvDel[k] = 1; }); save(); rr(); vToast('Deleted ' + (ks.length === 1 ? '1 canvas' : ks.length + ' canvases') + '.', function () { ks.forEach(function (k) { delete S.cvDel[k]; }); save(); rr(); }); };
    $$('[data-cv-del]', root).forEach(function (b) { b.addEventListener('click', function () { delK([b.getAttribute('data-cv-del')]); }); });
    var sel = function () { return $$('.vcv-t input[value]', root).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }); }, bar = $('.vcv-sel', root);
    var upd = function () { var s = sel(); if (!bar) return; bar.hidden = !s.length; $('.vcv-n', root).hidden = !!s.length; $('[data-cv-n]', bar).textContent = s.length + ' selected'; };
    $$('.vcv-t input[value]', root).forEach(function (c) { c.addEventListener('change', upd); });
    var al = $('[data-cv-all]', root); if (al) al.addEventListener('change', function () { $$('.vcv-t input[value]', root).forEach(function (c) { c.checked = al.checked; }); upd(); });
    var ds = $('[data-cv-delsel]', root); if (ds) ds.addEventListener('click', function () { delK(sel()); });
    var mv = $('[data-cv-move]', root); if (mv) mv.addEventListener('click', function (e) { e.stopPropagation(); var s = sel(); openPop(mv, '<div class="vsa"><h4>Move ' + s.length + ' to…</h4>' + cvFolders().map(function (f) { return '<button type="button" class="vsa-pick" data-cv-to="' + f.id + '"><b>' + esc(f.name) + '</b><small>' + f.items.length + ' canvases</small></button>'; }).join('') + '</div>', 260); $$('[data-cv-to]', $('.vg-pop') || document).forEach(function (p) { p.addEventListener('click', function () { var f = cvFolders().filter(function (x) { return x.id === p.getAttribute('data-cv-to'); })[0]; s.forEach(function (k) { if (f.items.indexOf(k) < 0) f.items.push(k); }); save(); closePop(true); rr(); vToast('Moved ' + s.length + ' to “' + esc(f.name) + '”.'); }); }); });
    var nf = $('[data-cv-nf]', root); if (nf) nf.addEventListener('click', function (e) { e.stopPropagation(); openPop(nf, '<div class="vsa"><h4>New folder</h4><label>Name<input type="text" data-cv-fn placeholder="e.g. Board meeting"></label><div class="vsa-f"><button type="button" class="vie-lnk" data-sa-x>Cancel</button><button type="button" class="vt-btn primary" data-cv-fgo>Create</button></div></div>', 280); var pop = $('.vg-pop') || document, inp = $('[data-cv-fn]', pop); inp.focus(); $('[data-sa-x]', pop).addEventListener('click', function () { closePop(true); }); var go = function () { var n = inp.value.trim(); if (!n) return inp.focus(); cvFolders().push({ id: 'f' + Date.now(), name: n, items: [] }); save(); closePop(true); rr(); }; $('[data-cv-fgo]', pop).addEventListener('click', go); inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') go(); }); });
  }
  /* ---------- Role spot illustrations (setup) ---------- */
  var ROLE_ART = {
    cmo: '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="1.5" width="61" height="61" rx="15" fill="#f8f6f2" stroke="#ebe5db"/><circle cx="26" cy="32" r="12" stroke="#e4dcf3" stroke-width="5"/><path d="M26 20a12 12 0 1 1-11.4 15.7" stroke="#6b4bc4" stroke-width="5"/><path d="M42 40l5-6 4 3 5-9" stroke="#2b2140" stroke-width="1.8"/><circle cx="56" cy="28" r="1.8" fill="#2b2140"/></svg>',
    demand: '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="1.5" width="61" height="61" rx="15" fill="#f8f6f2" stroke="#ebe5db"/><rect x="13" y="16" width="38" height="6" rx="3" fill="#efe2d4"/><rect x="17" y="26" width="30" height="6" rx="3" fill="#e3c9ae"/><rect x="21" y="36" width="22" height="6" rx="3" fill="#d4a57c"/><rect x="25" y="46" width="14" height="6" rx="3" fill="#c26a32"/></svg>',
    paid: '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="1.5" width="61" height="61" rx="15" fill="#f8f6f2" stroke="#ebe5db"/><path d="M14 48h36" stroke="#2b2140" stroke-width="1.6"/><rect x="16" y="30" width="7" height="18" rx="2" fill="#bcd0ea"/><rect x="28.5" y="22" width="7" height="26" rx="2" fill="#2c6fb8"/><rect x="41" y="36" width="7" height="12" rx="2" fill="#bcd0ea"/><path d="M12 26h40" stroke="#2b2140" stroke-width="1.4" stroke-dasharray="2 3"/></svg>',
    content: '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="1.5" width="61" height="61" rx="15" fill="#f8f6f2" stroke="#ebe5db"/><rect x="17" y="12" width="30" height="40" rx="4" fill="#fff" stroke="#2b2140" stroke-width="1.6"/><path d="M23 21h14" stroke="#2b2140" stroke-width="2.4"/><path d="M23 28h18M23 33h18M23 38h12" stroke="#c2b8a8" stroke-width="1.8"/><rect x="23" y="43" width="16" height="4" rx="2" fill="#c9962e"/></svg>',
    web: '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="1.5" width="61" height="61" rx="15" fill="#f8f6f2" stroke="#ebe5db"/><path d="M14 18a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H26l-7 6v-6h-1a4 4 0 0 1-4-4z" fill="#fff" stroke="#2b2140" stroke-width="1.6"/><path d="M21 23h22M21 29h16" stroke="#c2b8a8" stroke-width="1.8"/><rect x="36" y="44" width="16" height="8" rx="4" fill="#2f8f6a"/><path d="M40 48h8" stroke="#fff" stroke-width="1.6"/></svg>',
    ops: '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="1.5" width="61" height="61" rx="15" fill="#f8f6f2" stroke="#ebe5db"/><circle cx="18" cy="22" r="5" fill="#fff" stroke="#2b2140" stroke-width="1.6"/><circle cx="46" cy="22" r="5" fill="#fff" stroke="#2b2140" stroke-width="1.6"/><circle cx="32" cy="44" r="6" fill="#5a6b85"/><path d="M23 22h18M21 26l8 13M43 26l-8 13" stroke="#b9b2a6" stroke-width="1.6"/><path d="M29.5 44l2 2 3.5-4" stroke="#fff" stroke-width="1.8"/></svg>'
  };



  function rolePreview(roles) {
    var L = roles[0]; if (!L || !LENSES[L]) return '<aside class="fx-prev empty"><p>Pick a role and Mojo shows you the front page you’ll get.</p></aside>';
    var b = (D.brief || {})[L] || {}, n = myNumber(), W = D.spaces || {};
    var pins = (PINS[L] || []).map(function (k) { var sp = (typeof spaceBy === 'function' ? spaceBy(k) : null); return sp ? sp.name : k === 'aeo' ? 'AEO' : k.charAt(0).toUpperCase() + k.slice(1); });
    return '<aside class="fx-prev" data-k="' + L + '"><div class="fx-prev-k"><span>Your front page</span><small>' + esc(LENSES[L].label) + ' view</small></div>' +
      '<div class="fx-prev-page"><small class="fx-prev-wk">Plan · ' + esc((D.brief.week || '').replace('Week', 'week')) + '</small>' +
      '<p class="fx-prev-big">The big thing this week</p><h3>' + esc(b.head || LENSES[L].title) + '</h3>' +
      '<div class="fx-prev-num"><span>' + esc(n.label) + '</span><b>' + esc(n.val) + ' <small>' + esc(n.of) + '</small></b><i><em style="width:' + Math.round(Math.min(1, n.pct) * 100) + '%"></em></i></div>' +
      '<ul>' + (b.last || []).slice(0, 3).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' +
      '<p class="fx-prev-pins">Pinned in your nav: <b>' + esc(pins.join(', ')) + '</b>' + (roles.length > 1 ? '. Your ' + esc(roles.slice(1).map(function (r) { return LENSES[r].label; }).join(' and ')) + ' view is one click away.' : '.') + '</p></aside>';
  }
  function connVal(v) { return v[2] === '$M' ? '$' + v[0] + 'M' : v[2] === '$k' ? '$' + v[0] + 'k' : Number(v[0]).toLocaleString(); }
  function setupLight() {
    if (!document.body.classList.contains('v-setup')) return;
    var st = setupS(), lit = {}, step = st.step;
    CONNECT.forEach(function (c) { if (st.conn[c[0]] === 2) c[6].forEach(function (w) { lit[w] = 1; }); });
    if (step >= 3) lit.content = 1;
    $$('.rail a, .rail .mojo-pinned-app').forEach(function (a) {
      var href = a.getAttribute('href') || '', on = false, m = href.match(/#w\/([a-z]+)/);
      if (m) on = !!lit[m[1]] || (m[1] === 'company' || m[1] === 'rules') && step >= 4;
      else if (/#i\//.test(href) || /#new/.test(href)) on = step >= 3;
      else on = step >= 5;
      a.classList.toggle('v-lit', on);
      var pk = false; if (step === 0 && !st.q) { pk = /#plan$/.test(href) || (m && (PINS[lens()] || []).indexOf(m[1]) > -1); }
      a.classList.toggle('v-peek', pk && !on);
    });
  }
  function setupChat(off) { var box = $('#chatOn'); if (!box) return; if (off) { if (box.checked) { box.checked = false; setupChat.was = true; } } else if (setupChat.was) { box.checked = true; setupChat.was = false; } }
  var fxKoi = null, fxKois = [];
  var FX_REACT = {
    ops: 'Marketing ops! I’ll keep the data clean and the syncs flowing <span>and only ask you about the things I’m not sure of.</span>',
    cmo: 'The CMO! I’ll keep the whole quarter in one view <span>and only bring you the big calls.</span>',
    demand: 'Demand gen, love it. I’ll keep your campaigns moving <span>and tell you the moment something gets stuck.</span>',
    paid: 'Paid and digital! I’ll watch every dollar <span>and tell you where the next one should go.</span>',
    content: 'Content, my favorite. I’ll track what’s due <span>and show you which pieces are actually working.</span>',
    web: 'Web and AEO! I’ll check what AI answers say about you <span>every single day, so you don’t have to.</span>'
  };
  var FX_TEAM = {
    small: 'Small team, big plans. <span>I’ll cover the seats nobody has, and you approve what goes out.</span>',
    team: 'A proper crew. <span>I’ll send each decision to whoever owns it, so nothing waits on the wrong person.</span>',
    large: 'A big team! <span>I’ll keep everyone’s work connected, so you see one plan instead of 30.</span>'
  };
  var FX_SIZES = [['s', 'small', 'Just me, or a few of us', 'About 1 to 3 people · everyone wears most of the hats', 2, ''], ['m', 'team', 'A small team', 'About 4 to 10 · roughly one person per channel', 5, ''], ['g', 'large', 'A growing team', 'About 11 to 25 · a few specialists per area', 5, '+'], ['l', 'large', 'A big team', '25 or more · pods, managers and specialists', 5, '+']];
  var FX_SIZE = { small: ['Just a few of us', 'you wear most of the hats'], team: ['A small team', 'one person per channel or so'], large: ['A big team', 'pods, managers and specialists'] };
  var SEAT_SRC = { cmo: ['salesforce.png', 'Approves budgets in Salesforce'], demand: ['salesforce.png', 'Owns 41 campaigns in Salesforce'], paid: ['linkedin.png', 'Admin on LinkedIn Ads'], content: ['slack.svg', 'Posts drafts in #content on Slack'], web: ['ga4-clean.svg', 'Admin on Google Analytics'] };
  function fxCount(el) {
    if (!el) return; var txt = el.textContent, m = txt.match(/[\d.,]+/); if (!m) return;
    var to = parseFloat(m[0].replace(/,/g, '')), dec = (m[0].split('.')[1] || '').length, t0 = performance.now();
    var step = function (now) { var p = Math.min(1, (now - t0) / 900), v = to * (1 - Math.pow(1 - p, 3)); el.textContent = txt.replace(m[0], dec ? v.toFixed(dec) : Math.round(v).toLocaleString()); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function fxCelebrate(root) {
    var say = $('.fx-done-say', root); if (!say) return;
    fxHop(); setTimeout(fxHop, 650);
    var cmp = fxComp(), cr = cmp ? cmp.getBoundingClientRect() : say.getBoundingClientRect();
    var box = document.createElement('div'), C = ['#6b4bc4', '#f28c3f', '#2f9a62', '#b39cf0', '#e0b43a', '#d2537a'];
    box.className = 'fx-confetti'; box.style.left = (cr.left + cr.width / 2) + 'px'; box.style.top = (cr.top + cr.height / 2) + 'px';
    for (var n = 0; n < 34; n++) { var a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 170, i = document.createElement('i'); i.style.cssText = '--dx:' + Math.round(Math.cos(a) * d) + 'px;--dy:' + Math.round(Math.sin(a) * d * .7 - 40) + 'px;--r:' + Math.round(Math.random() * 540 - 270) + 'deg;background:' + C[n % C.length] + ';animation-delay:' + Math.round(Math.random() * 120) + 'ms'; box.appendChild(i); }
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); if (fxKoi) fxKoi.set({ state: 'idle' }); }, 1800);
  }
  var fxLine = null;
  function fxSay(html, cls, hop) { fxLine = { html: html, hop: !!hop }; return ''; }
  /* the real floating companion guides setup: it swims to the bubble, and stays draggable */
  var fxPrev = null, fxDragged = false;
  function fxComp() { return $('.mojo-companion'); }
  function fxDock(tries) {
    var c = fxComp();
    if (!c) { if ((tries || 0) < 20) setTimeout(function () { fxDock((tries || 0) + 1); }, 150); return; }
    if (!c.dataset.fxWired) {
      c.dataset.fxWired = 1;
      c.addEventListener('pointerdown', function (e) { if (document.body.classList.contains('v-setup') && !e.target.closest('.fx-gbub')) { fxDragged = true; c.classList.remove('fx-guide'); } }, true);
      window.addEventListener('pointerup', function () { if (document.body.classList.contains('v-setup')) setTimeout(fxFlip, 0); });
      window.addEventListener('resize', function () { if (document.body.classList.contains('v-setup')) fxDock(); });
    }
    var cp = $('.canvaspane');
    if (cp && !cp.dataset.fxScroll) { cp.dataset.fxScroll = 1; cp.addEventListener('scroll', function () { if (!document.body.classList.contains('v-setup')) return; clearTimeout(fxDock.t); fxDock.t = setTimeout(fxDock, 60); }, { passive: true }); }
    if (!document.body.classList.contains('v-setup')) return;
    var b = $('.fx-gbub', c);
    if (!b) { b = document.createElement('div'); b.className = 'fx-gbub'; b.setAttribute('role', 'status'); c.appendChild(b); }
    if (fxLine && b.getAttribute('data-html') !== fxLine.html) {
      b.setAttribute('data-html', fxLine.html); b.hidden = false;
      b.innerHTML = '<p>' + fxLine.html + '</p><button type="button" class="fx-gbub-x" aria-label="Hide Mojo’s tip"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg></button>';
      b.classList.remove('in', 'tuck'); void b.offsetWidth; b.classList.add('in');
      clearTimeout(fxDock.tuck); if (!$('#v-root > .fx.fx-ask')) fxDock.tuck = setTimeout(function () { b.classList.add('tuck'); }, 7000);
      $('.fx-gbub-x', b).addEventListener('click', function (e) { e.stopPropagation(); b.hidden = true; });
    }
    if (!fxPrev) fxPrev = { left: c.style.left, top: c.style.top, right: c.style.right, bottom: c.style.bottom };
    if (false) {
      var col = $('#v-root > .fx'), head = $('#v-root > .fx h1'), cr = col ? col.getBoundingClientRect() : null, hr = head ? head.getBoundingClientRect() : null, top0 = cp ? cp.getBoundingClientRect().top : 0, x, y;
      if (cr && hr && innerWidth - cr.right >= 280 && hr.bottom > top0 && hr.top < innerHeight - 160) { x = cr.right + 20; y = Math.max(top0 + 150, hr.top + 110); }
      else { var fb = $('.fx-foot.fx-float'); x = innerWidth - c.offsetWidth - 28; y = innerHeight - c.offsetHeight - 22 - (fb ? fb.offsetHeight + 6 : 0); }
      c.classList.add('fx-guide'); c.style.left = x + 'px'; c.style.top = Math.min(y, innerHeight - c.offsetHeight - 22 - ($('.fx-foot.fx-float') ? $('.fx-foot.fx-float').offsetHeight + 6 : 0)) + 'px'; c.style.right = 'auto'; c.style.bottom = 'auto';
    }
    fxFlip();
  }
  function fxPinBar() {
    var bar = $('.fx-foot.fx-float'), cp = $('.canvaspane'), col = $('#v-root > .fx'); if (!bar || !cp) return;
    var r = cp.getBoundingClientRect(), c = col ? col.getBoundingClientRect() : r;
    bar.style.left = r.left + 'px'; bar.style.width = r.width + 'px';
    bar.style.paddingLeft = Math.max(20, c.left - r.left) + 'px'; bar.style.paddingRight = Math.max(20, r.right - c.right) + 'px';
    if (!fxPinBar.w) { fxPinBar.w = 1; window.addEventListener('resize', fxPinBar); }
  }
  function fxFlip() { var c = fxComp(); if (!c) return; var r = c.getBoundingClientRect(); c.classList.toggle('fx-bub-l', r.left + 252 > innerWidth); c.classList.toggle('fx-bub-down', r.top < 190); }
  function fxUndock() {
    var c = fxComp(); if (!c) return; c.classList.remove('fx-guide', 'fx-hop', 'fx-bub-l', 'fx-bub-down'); $$('.fx-gbub', c).forEach(function (x) { x.remove(); }); fxLine = null;

    fxPrev = null; fxDragged = false;
  }
  function fxHop() { var c = fxComp(); if (!c) return; c.classList.remove('fx-hop'); void c.offsetWidth; c.classList.add('fx-hop'); setTimeout(function () { c.classList.remove('fx-hop'); }, 800); }
  function fxPoint(key, hold) {
    var a = $('.rail a[href*="#w/' + key + '"]'); if (!a) return;
    $$('.fx-coach').forEach(function (x) { x.remove(); }); $$('.fx-pointed').forEach(function (x) { x.classList.remove('fx-pointed'); });
    a.classList.add('fx-pointed');
    var r = a.getBoundingClientRect(), tip = document.createElement('div');
    tip.className = 'fx-coach'; tip.innerHTML = '<svg viewBox="0 0 40 16" aria-hidden="true"><path d="M38 8H4M10 2 3 8l7 6"/></svg><span>Your team and seats live here</span>';
    tip.style.left = (r.right + 10) + 'px'; tip.style.top = (r.top + r.height / 2) + 'px';
    document.body.appendChild(tip);
    clearTimeout(fxPoint.t); fxPoint.t = setTimeout(function () { tip.remove(); a.classList.remove('fx-pointed'); }, hold || 2600);
  }
  var GOAL_M = [['pipe', 'Q1 pipeline', 'e.g. $12M or $250k', '$12M', '$'], ['rev', 'Q1 revenue', 'e.g. $3M or $400k', '$3M', '$'], ['opps', 'New opportunities', 'e.g. 120', '120', ''], ['mtgs', 'Meetings booked', 'e.g. 300', '300', ''], ['seats', 'Event seats filled', 'e.g. 300', '300', '']];
  function goalParse(raw) { var m = String(raw || '').replace(/[,\s$]/g, '').match(/^(\d*\.?\d+)([kmb])?/i); if (!m) return 0; var n = parseFloat(m[1]), u = (m[2] || '').toLowerCase(); return n * (u === 'k' ? 1e3 : u === 'm' ? 1e6 : u === 'b' ? 1e9 : 1); }
  function goalNote(st) {
    var g = GOAL_M.filter(function (x) { return x[0] === (st.gm || 'pipe'); })[0], v = goalParse(st.goalRaw || g[3]);
    if (!v) return 'Type an amount like ' + esc(g[3]) + '. Thousands or millions both work.';
    var nice = g[4] ? '$' + (v >= 1e6 ? (Math.round(v / 1e5) / 10) + ' million' : v >= 1e3 ? Math.round(v / 1e3).toLocaleString() + ' thousand' : v.toLocaleString()) : Math.round(v).toLocaleString();
    if (g[0] === 'pipe') { var proj = goalModel().proj * 1e6, pc = Math.round(proj / v * 100); return '<b>' + nice + '</b>. At today’s pace you’d reach ' + rfmt(proj / 1e6, '$M') + ', ' + (pc >= 100 ? 'which clears it.' : 'about ' + pc + '% of it.') + ' Salesforce says you have ' + rfmt(D.goal.now, '$M') + ' so far.'; }
    return '<b>' + nice + '</b>. Mojo tracks this from ' + (g[0] === 'rev' ? 'closed-won deals in Salesforce' : g[0] === 'seats' ? 'event registrations' : 'Salesforce') + ' and tells you each week if you’re on pace.';
  }
  function renderSetup() {
    var st = setupS(), step = st.step, L = lens();
    setupChat(true);
    $('.wtitle').innerHTML = '<span class="v-cur">Set up Mojo</span>'; document.title = 'Set up · Mojo'; $('#v-tabs').innerHTML = '';
    var q = st.q || 0, pct = step === 0 ? (q ? 20 : 8) : step === 1 ? 42 : step === 2 ? 64 : 86;
    var bar = '<div class="fx-top fx-stepper"><ol>' + ['You', 'Connect tools', 'Initiatives', 'Big picture'].map(function (t, k) { return '<li class="' + (k < step ? 'done' : k === step ? 'on' : '') + '"><i>' + (k < step ? I.check : k + 1) + '</i><span>' + t + '</span></li>'; }).join('') + '</ol><button type="button" class="fx-skipx" data-fx-skip>Skip setup</button></div>';
    var h = '<div class="fx' + (step === 1 || step >= 4 ? ' wide' : '') + (step === 0 ? ' fx-ask' : '') + (step === 0 && !q ? ' fx-rolestep' : '') + '">' + (step < 4 ? bar : '');
    if (step === 0 && !q) {
      var picked = st.rolePicked, nm = first(me().name); if (picked && st.roles && !st.roles.length) picked = 1;
      var roles = st.roles && st.roles.length ? st.roles : [L];
      h += '<h1 class="fx-q">What do you do on your team?</h1><p class="fx-sub">Pick everything you cover. On a small team that’s often a few. The first one you pick sets your front page.</p>';
      h += fxSay(picked && roles.length > 1 ? 'You wear ' + (roles.length === 2 ? 'two' : roles.length === 3 ? 'three' : 'a lot of') + ' hats! <span>I’ll put ' + esc(LENSES[roles[0]].label.toLowerCase().replace('cmo', 'the CMO view')) + ' up front and keep the rest one click away.</span>' : picked ? FX_REACT[roles[0]] : 'Hi ' + esc(nm) + '! I’m Mojo. I do the setup work, you approve what matters. <span>Looks like you work in <b>' + esc(LENSES[L].label.toLowerCase().replace('cmo', 'the CMO seat')) + '</b>. Did I get that right?</span>', 'big', picked);
      h += '<div class="fx-rolecols"><div class="fx-opts" role="group" aria-label="Your roles">' + Object.keys(LENSES).map(function (k) { var on = roles.indexOf(k) > -1; return '<button type="button" role="checkbox" aria-checked="' + on + '" class="fx-opt multi' + (on ? ' on' : '') + '" data-fx-role="' + k + '"><span class="fx-opt-ic fx-art">' + ROLE_ART[k] + '</span><span class="fx-opt-t"><b>' + esc(LENSES[k].label) + (on && roles[0] === k && roles.length > 1 ? '<em class="fx-front">Front page</em>' : '') + '</b><small>' + esc(LENSES[k].title) + '</small></span><i class="fx-radio fx-check" aria-hidden="true">' + I.check + '</i></button>'; }).join('') + '</div>' + rolePreview(picked ? roles : [L]) + '</div>';
      h += '<footer class="fx-foot fx-dock"><button type="button" class="fx-skip" data-fx-skip>Skip, use a demo account</button><button type="button" class="vt-btn primary fx-go" data-fx-q="1"' + (roles.length ? '' : ' disabled') + '>' + (picked ? 'Continue' : 'Yes, that’s me') + '</button></footer>';
    } else if (step === 0) {
      var tp = st.teamPicked;
      h += '<h1 class="fx-q">How big is your marketing team?</h1><p class="fx-sub">Mojo sends each decision to whoever owns it, and covers the seats nobody has.</p>';
      h += fxSay(tp ? (st.size === 'g' ? 'A growing team! <span>I’ll keep everyone’s work connected as you add people.</span>' : FX_TEAM[S.org]) : 'Nice! Now, how many of you are there? <span>Pick the closest. You can add people later.</span>', 'big', tp);
      var tsz = st.size || { small: 's', team: 'm', large: 'l' }[S.org] || 'm';
      h += '<div class="fx-opts" role="radiogroup" aria-label="Team size">' + FX_SIZES.map(function (z) { var o = D.orgs[z[1]], on = tsz === z[0], pp = o.people.slice(0, z[4]); return '<button type="button" role="radio" aria-checked="' + on + '" class="fx-opt' + (on ? ' on' : '') + '" data-fx-size="' + z[0] + '" data-fx-org="' + z[1] + '"><span class="fx-opt-ppl v-team">' + pp.map(function (x) { return av(x, 'xs'); }).join('') + (z[5] ? '<em>' + z[5] + '</em>' : '') + '</span><span class="fx-opt-t"><b>' + z[2] + '</b><small>' + z[3] + '</small></span><i class="fx-radio" aria-hidden="true">' + I.check + '</i></button>'; }).join('') + '</div>';
      h += '<footer class="fx-foot fx-dock"><button type="button" class="fx-back" data-fx-q="0">Back</button><button type="button" class="vt-btn primary fx-go" data-fx-next>Continue</button></footer>';
    } else if (step === 1) {
      var done = CONNECT.filter(function (c) { return st.conn[c[0]] === 2; }), busy = CONNECT.filter(function (c) { return st.conn[c[0]] === 1; }), ready = st.conn.demandbase === 2 && st.conn.salesforce === 2;
      var recs = CONNECT.filter(function (c) { return c[4]; }), more = CONNECT.filter(function (c) { return !c[4]; }), recLeft = recs.filter(function (c) { return !st.conn[c[0]]; }).length;
      var tile = function (c) { var s2 = st.conn[c[0]] || 0; return '<button type="button" class="fx-tile' + (s2 === 2 ? ' ok' : s2 === 1 ? ' busy' : '') + '" data-fx-conn="' + c[0] + '"' + (s2 ? ' disabled' : '') + '><img src="assets/' + c[2] + '" alt=""><span><b>' + esc(c[1]) + '</b><small>' + esc(c[3]) + '</small></span><em>' + (s2 === 2 ? I.check + 'Connected' : s2 === 1 ? '<i></i>Connecting' : 'Connect') + '</em></button>'; };
      h += '<p class="fx-live"><span class="fx-pulse"></span>' + (done.length ? 'Mojo has read ' + done.length + ' of ' + CONNECT.length + ' tools' : 'Read-only to start. Takes about 20 seconds.') + '</p><h1>Connect your tools. Mojo does the reading.</h1><p class="fx-sub">It won’t change anything in these tools until you say so.</p><div class="fx-two">';
      h += '<div><div class="fx-grouph"><h3>Recommended for ' + esc(LENSES[L].label.toLowerCase().replace('cmo', 'CMOs')) + '</h3></div><div class="fx-tiles">' + recs.map(tile).join('') + '</div><div class="fx-grouph"><h3>Also useful</h3></div><div class="fx-tiles">' + more.map(tile).join('') + '</div></div>';
      h += '<aside class="fx-work"><div class="fx-work-h"><span class="fx-live-dot' + (busy.length ? ' on' : '') + '"></span><span><b>Mojo at work</b><small>' + (busy.length ? 'Reading ' + esc(busy.map(function (c) { return c[1]; }).join(', ')) + '…' : done.length ? fxTotals(done) : 'Waiting for a tool') + '</small></span></div><div class="fx-stream">';
      if (!done.length && !busy.length) h += '<div class="fx-idle"><div class="fx-logos">' + CONNECT.map(function (c) { return '<img src="assets/' + c[2] + '" alt="">'; }).join('') + '</div><p>Connect a tool and Mojo starts reading. You’ll see what it finds, right here, as it finds it.</p></div>';
      var readRows = busy.map(function (c) { return '<div class="fx-read"><img src="assets/' + c[2] + '" alt=""><span>Reading ' + esc(c[1]) + '…</span><i class="fx-shim"></i></div>'; }).join('');
      st.order = (st.order || []).concat(CONNECT.filter(function (c) { return st.conn[c[0]] === 2 && (st.order || []).indexOf(c[0]) < 0; }).map(function (c) { return c[0]; }));
      h += st.order.map(function (id) { return CONNECT.filter(function (c) { return c[0] === id; })[0]; }).filter(function (c) { return c && st.conn[c[0]] === 2; }).map(function (c) { return fxFind(c); }).join('') + readRows;
      h += '</div></aside></div>';
      h += '<footer class="fx-foot fx-float"><button type="button" class="fx-back" data-fx-back>Back</button><span class="fx-float-n"><span><b>' + done.length + ' of ' + CONNECT.length + '</b> connected</span>' + (ready ? '' : '<small>Demandbase and Salesforce are needed to continue</small>') + '</span>' + (recLeft ? '<button type="button" class="vt-btn fx-allb" data-fx-all>Connect all ' + recLeft + '</button>' : '') + '<button type="button" class="vt-btn primary fx-go" data-fx-next' + (ready ? '' : ' disabled') + '>Continue</button></footer>';
    } else if (step === 2) {
      var ed = S.iniEdit || {}, all = D.initiatives, many = all.length > 6, showAll = st.iniAll || !many, kept = all.filter(function (i) { return !(ed[i.id] || {}).drop; }).length;
      h += '<h1>I grouped two quarters of campaigns into ' + all.length + ' initiatives.</h1><p class="fx-sub">Give them a once-over. Rename, reassign or drop anything that isn’t right.</p>';
      h += '<div class="fx-itab"><div class="fx-itab-h"><span>Initiative</span><span>Goal</span><span>Owner</span><span>What Mojo found</span><span>Keep</span></div>' + all.slice(0, showAll ? all.length : 6).map(function (i) {
        var e = ed[i.id] || {}, A = D.assets[i.id] || {}, owner = holderFor(i.owner, i.id), progs = ((A.journey || {}).programs || []).length, auds = ((A.audiences || {}).lists || []).length, drop = !!e.drop;
        return '<div class="fx-irow' + (drop ? ' off' : '') + '"><span class="fx-iname"><span class="v-ini" style="--c:' + hue(i.id) + '">' + esc((e.name || i.name).charAt(0)) + '</span><input class="fx-name" data-fx-name="' + i.id + '" value="' + esc(e.name || i.name) + '" aria-label="Initiative name"' + (drop ? ' disabled' : '') + '></span><span class="fx-igoal"><b>' + esc(metricText(i.metric).replace(/^.* of /, '')) + '</b><small>by ' + esc(fmtDate(i.to)) + '</small><i class="fx-ibar" title="' + Math.round(i.metric.now / i.metric.target * 100) + '% there, ' + (i.metric.pace || 0) + '% of pace"><s style="width:' + Math.min(100, Math.round(i.metric.now / i.metric.target * 100)) + '%;background:' + ((i.metric.pace || 0) >= 95 ? '#2f9e6a' : (i.metric.pace || 0) >= 85 ? '#d29a1e' : '#d2691e') + '"></s></i></span><span class="fx-iown">' + (drop ? '<small>—</small>' : ownBtn(i.id, i.owner, 'this initiative', (owner ? av(owner, 'xs') + esc(first(owner.name)) : 'Mojo'))) + '</span><span class="fx-ifound"><span class="fx-ichs">' + (function () { var seen = []; ((A.journey || {}).programs || []).forEach(function (pg) { (pg.ch || []).forEach(function (c) { if (seen.indexOf(c) < 0) seen.push(c); }); }); return seen.slice(0, 5).map(function (c) { return '<img src="assets/' + c + '" alt="">'; }).join(''); })() + '</span><button type="button" class="fx-iexpb" data-fx-iexp="' + i.id + '"' + (progs ? '' : ' disabled') + '>' + progs + ' campaigns' + (auds ? ' · ' + auds + ' audiences' : '') + (progs ? '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg>' : '') + '</button><small>' + esc(metricText(i.metric).split(' of ')[0]) + ' so far</small></span><button type="button" class="fx-ikeep" role="switch" aria-checked="' + !drop + '" aria-label="Keep ' + esc(e.name || i.name) + '" data-fx-drop="' + i.id + '"><i></i></button></div>' + (((A.journey || {}).programs || []).length ? '<div class="fx-iexp" data-fx-iexpbox="' + i.id + '" hidden>' + ((A.journey || {}).programs || []).map(function (pg) { return '<div><span class="fx-ichs">' + (pg.ch || []).slice(0, 3).map(function (c) { return '<img src="assets/' + c + '" alt="">'; }).join('') + '</span><b>' + esc(pg.name) + '</b><small>' + esc(pg.type) + ' · ' + esc(pg.size || '') + '</small><em class="st-' + esc(pg.status) + '">' + esc(pg.metric || pg.status) + '</em></div>'; }).join('') + '</div>' : '');
      }).join('') + (many && !showAll ? '<button type="button" class="fx-imore" data-fx-iall>Show ' + (all.length - 6) + ' more initiatives</button>' : '') + '<div class="fx-itab-f">' + kept + ' of ' + all.length + ' kept</div></div>';
      var sk = st.sortK || 0, U = UNPLACED, cur = U[sk];
      h += '<section class="fx-sec fx-sortsec"><div class="fx-sorth"><h3>' + (cur ? 'Help me place ' + U.length + ' campaigns I wasn’t sure about' : 'All ' + U.length + ' campaigns placed') + '</h3><span class="fx-sortn">' + U.map(function (u, k) { return '<i class="' + (k < sk ? 'done' : k === sk ? 'on' : '') + '"></i>'; }).join('') + '</span></div>';
      if (cur) {
        var guess = cur[2], opts = all.filter(function (i) { return !(ed[i.id] || {}).drop; });
        opts.sort(function (x, y) { return (y.id === guess) - (x.id === guess); });
        var shown = opts.slice(0, 4), rest = opts.slice(4);
        var nI = st.newInis || [], seen = st.sortMax || 0;
        var gI = initiative(guess), gName = guess === 'out' ? 'Leave it out' : gI ? ((ed[gI.id] || {}).name || gI.name) : guess;
        h += '<div class="fx-swipe"><div class="fx-sortstack" data-left="' + Math.min(2, U.length - sk - 1) + '"><div class="fx-sortcard fx-tcard" data-k="' + sk + '" data-guess="' + esc(guess) + '"><span class="fx-stamp yes">' + (guess === 'out' ? 'Leave out' : esc(gName)) + '</span><span class="fx-stamp no">Leave out</span><small class="fx-tc-n">' + (sk + 1) + ' of ' + U.length + '</small><b class="fx-tc-t">' + esc(cur[0]) + '</b><span class="fx-tc-m">' + esc(cur[1]) + '</span><div class="fx-tc-g"><span>Mojo thinks it belongs in</span>' + (gI ? '<em><span class="v-ini" style="--c:' + hue(gI.id) + '">' + esc(gName.charAt(0)) + '</span>' + esc(gName) + '</em>' : '<em>Leave it out</em>') + '</div></div></div>';
        h += '<div class="fx-tbtns"><button type="button" class="fx-tb no" data-fx-sort="out" aria-label="Leave it out">' + I.x2 + '</button>' + (sk ? '<button type="button" class="fx-tb back" data-fx-sk="' + (sk - 1) + '" aria-label="Go back">' + I.undo2 + '</button>' : '') + '<button type="button" class="fx-tb yes" data-fx-sort="' + esc(guess) + '" aria-label="Yes, ' + esc(gName) + '">' + I.check + '</button></div>';
        h += '<p class="fx-thint">Swipe right or press → to agree. Swipe left or press ← to leave it out. <button type="button" class="fx-sortlink" data-fx-else>Somewhere else</button></p>';
        h += '<div class="fx-sortopts" data-fx-elsebox hidden>' + opts.filter(function (i) { return i.id !== guess; }).map(function (i) { return '<button type="button" class="fx-sorto" data-fx-sort="' + i.id + '"><span class="v-ini" style="--c:' + hue(i.id) + '">' + esc(((ed[i.id] || {}).name || i.name).charAt(0)) + '</span>' + esc((ed[i.id] || {}).name || i.name) + '</button>'; }).join('') + nI.map(function (n) { return '<button type="button" class="fx-sorto" data-fx-sort="new:' + esc(n) + '"><span class="v-ini" style="--c:#8a7fa3">' + esc(n.charAt(0).toUpperCase()) + '</span>' + esc(n) + '<em class="nw">New</em></button>'; }).join('') + '<button type="button" class="fx-sortlink" data-fx-sortnew>Not listed? Make a new initiative for it</button></div><form class="fx-sortform" data-fx-sortform hidden><input type="text" placeholder="Name a new initiative, like “Partner co-marketing”" aria-label="New initiative name"><button type="submit" class="vt-btn primary">Add and place it</button><button type="button" class="fx-back" data-fx-sortcancel>Cancel</button></form></div>';
      } else {
        h += '<div class="fx-sorted">' + U.map(function (u, k) { var v = st.place[k] != null ? st.place[k] : u[2], nw = /^new:/.test(v) ? v.slice(4) : null, i = !nw && v !== 'out' && initiative(v); return '<div><span><b>' + esc(u[0]) + '</b><small>' + esc(u[1]) + '</small></span><em>' + (i ? '<span class="v-ini" style="--c:' + hue(i.id) + '">' + esc(i.name.charAt(0)) + '</span>' + esc(i.name) : nw ? '<span class="v-ini" style="--c:#8a7fa3">' + esc(nw.charAt(0).toUpperCase()) + '</span>' + esc(nw) + ' <i class="fx-nw">New</i>' : 'Left out') + '</em></div>'; }).join('') + '<button type="button" class="fx-back" data-fx-resort>Change these</button></div>';
      }
      h += '</section>';
      h += '<footer class="fx-foot"><button type="button" class="fx-back" data-fx-back>Back</button><button type="button" class="vt-btn primary fx-go" data-fx-next>These look right</button></footer>';
    } else if (step === 3) {
      var gm = goalModel();
      h += '<h1>Here’s the big picture. Does it look right?</h1><p class="fx-sub">Check the goal, how the work connects, and what Mojo may do on its own.</p>';
      h += '<section class="fx-sec fx-goal"><h3>The goal everything rolls up to</h3><div class="fx-goalrow"><label class="fx-gsel"><select data-fx-gm aria-label="What you measure">' + GOAL_M.map(function (g) { return '<option value="' + g[0] + '"' + ((st.gm || 'pipe') === g[0] ? ' selected' : '') + '>' + g[1] + '</option>'; }).join('') + '</select></label><span>of</span><label class="fx-money"><input type="text" data-fx-goal value="' + esc(st.goalRaw || '$12M') + '" placeholder="' + (GOAL_M.filter(function (g) { return g[0] === (st.gm || 'pipe'); })[0][2]) + '" aria-label="Goal amount"></label><span>by Mar 31</span></div><p class="fx-note fx-gnote" data-fx-gnote>' + goalNote(st) + '</p></section>';
      h += '<section class="fx-sec"><h3>How the work connects</h3><div class="fx-flow">' + systemFlow(true) + '</div></section>';
      h += '<section class="fx-sec"><h3>Who does what</h3><p class="fx-note fx-team-why">I matched your team from the tools you connected. Each person shows where I found them, so you can check me.</p><div class="fx-team2">' + fxSeats().map(function (k, n) { var p = holderFor(k), src = SEAT_SRC[k]; return '<div class="fx-mate" style="animation-delay:' + (n * 120) + 'ms"><span class="fx-mate-seat">' + esc(D.seats[k].name) + '</span>' + (p ? '<span class="fx-mate-p">' + av(p, 'sm') + '<span><b>' + esc(p.name) + '</b><small><img src="assets/' + src[0] + '" alt="">' + esc(src[1]) + '</small></span></span>' : '<span class="fx-mate-p none"><span class="vg-av mojo sm">M</span><span><b>Nobody yet</b><small>Mojo covers this seat and asks you before anything goes out</small></span></span>') + '</div>'; }).join('') + '</div><p class="fx-note">Someone wrong or missing? You can fix it any time in <button type="button" class="fx-pointer" data-fx-point="company">Settings</button>, at the bottom of the left menu.</p></section>';
      h += '<section class="fx-sec"><h3>What Mojo can do without asking</h3><div class="fx-rules">' + SETUP_RULES.map(function (r) { var on = st.rules[r[0]]; return '<label class="fx-rule"><span><b>' + esc(r[1]) + '</b><small>' + esc(r[2]) + '</small></span>' + (r[0] === 'launch' ? '<span class="fx-always">' + I.check + 'Always asks</span>' : '<span class="fx-swl"><input type="checkbox" class="fx-cb" data-fx-rule="' + r[0] + '"' + (on ? ' checked' : '') + '><span class="fx-swi" aria-hidden="true"></span></span>') + '</label>'; }).join('') + '</div></section>';
      h += '<footer class="fx-foot"><button type="button" class="fx-back" data-fx-back>Back</button><button type="button" class="vt-btn primary fx-go" data-fx-next>Approve and turn it on</button></footer>';
    } else {
      var items = ['Home', 'Feed', 'Weekly brief', 'Big picture', 'Reports'], bL = D.brief[L] || {}, n0 = myNumber(), q0 = queueItems().slice(0, 3);
      h += '<div class="fx-done"><div class="fx-done-say"></div><h1 class="fx-done-h">Building your plan…</h1><p class="fx-sub fx-done-s">Mojo is putting together your week from what you approved.</p>';
      var tw = weekTouches(TODAY, TODAY + 6 * 864e5), DET = [initiatives().length + ' initiatives · ' + tw + ' touches this week', queueItems().length + ' things waiting for you', 'Ready every Monday at 8am', rfmt(D.goal.now, '$M') + ' of ' + rfmt(D.goal.target, '$M') + ' and how it connects', reportDefs().length + ' reports, kept up to date'];
      var log = '<aside class="fx-log"><div class="fx-log-h"><span class="fx-live-dot on"></span><b>Mojo is building</b></div><ol>' + items.map(function (x, k) { return '<li class="fx-chip" data-k="' + k + '"><i></i><span><b>' + esc(x) + '</b><small>' + esc(DET[k]) + '</small></span></li>'; }).join('') + '</ol></aside>';
      h += '<div class="fx-build"><div class="fx-prev"><div class="fx-prev-bar"><span></span><span></span><span></span><b>Plan · ' + esc(first(me().name)) + '’s week</b></div><div class="fx-prev-in">';
      h += '<div class="fx-p fx-p-num" data-p="0"><small>' + esc(n0.label) + '</small><b>' + esc(n0.val) + '</b><span>' + esc(n0.of) + '</span>' + (n0.pct != null ? '<i><s style="width:' + Math.min(100, n0.pct * 100) + '%"></s></i>' : '') + bspark(n0.spark, n0.down) + '</div>';
      h += '<div class="fx-p fx-p-big" data-p="2"><small>The big thing this week</small><b>' + esc(bL.head || '') + '</b></div>';
      h += '<div class="fx-p fx-p-feed" data-p="1"><small>Your feed · ' + queueItems().length + ' things</small>' + q0.map(function (x) { var t = x.d ? x.d.title : x.r.title; return '<div><em>' + esc((QKINDS[x.kind] || QKINDS.decide)[0]) + '</em>' + esc(t.replace(/\.$/, '')) + '</div>'; }).join('') + '</div>';
      h += '<div class="fx-p fx-p-ini" data-p="3"><small>Initiatives</small>' + initiatives().map(function (i) { return '<div><span class="v-ini" style="--c:' + hue(i.id) + '">' + esc(i.name.charAt(0)) + '</span>' + esc(i.name) + '<em class="' + paceCls(i.metric.pace) + '">' + esc(paceText(i.metric.pace)) + '</em></div>'; }).join('') + '</div>';
      h += '</div></div>' + log + '</div><div class="fx-end" hidden><button type="button" class="vt-btn primary fx-final" data-fx-finish>Open your plan →</button><button type="button" class="fx-back" data-fx-invite>Invite your team</button></div></div>';
    }
    if (step === 1) { var nDone = CONNECT.filter(function (c) { return st.conn[c[0]] === 2; }).length; fxSay(nDone >= CONNECT.length ? 'That’s everything I need. Nice work! <span>Take a look at what I found, then keep going.</span>' : nDone ? 'Ooh, good stuff. <span>Watch the dark panel. I’ll show you everything I find as I read.</span>' : 'Connect a tool and I’ll start reading. <span>Read-only. I won’t change a thing until you say so.</span>', '', nDone >= CONNECT.length); }
    if (step === 2) fxSay((st.sortK || 0) >= UNPLACED.length ? 'All sorted. You’re fast. <span>Rename or drop anything that still looks off.</span>' : 'I grouped your campaigns. <span>Then help me place the ' + UNPLACED.length + ' I wasn’t sure about, below.</span>', '', (st.sortK || 0) >= UNPLACED.length);
    if (step === 3) fxSay('Last check! <span>Nothing goes out to buyers without your OK. That one’s always on.</span>', '');
    if (step === 4) fxSay('Putting your week together… <span>This takes a few seconds.</span>', '');
    fxKoi = null;
    var oldStream = $('.fx-stream'), oldTop = oldStream ? oldStream.scrollTop : 0;
    $('#v-root').innerHTML = h + '</div>';
    var ns = $('.fx-stream'); if (ns) { ns.scrollTop = oldTop; requestAnimationFrame(function () { ns.scrollTo({ top: ns.scrollHeight, behavior: oldStream ? 'smooth' : 'auto' }); }); }
    setTimeout(function () { fxDock(); if (fxLine && fxLine.hop) fxHop(); }, 30);
    fxPinBar();
    fxKois.forEach(function (k) { k.stop(); }); fxKois = [];
    if (window.MojoCompanions) $$('[data-fx-koi]').forEach(function (ke, n) { var m = window.MojoCompanions.mount(ke, { name: 'koi', color: 'orange', state: ke.getAttribute('data-fx-koi') || 'idle', scale: +ke.getAttribute('data-sc') || 4, glow: false, bounds: 'sprite' }); fxKois.push(m); if (!n) fxKoi = m; });
    wireSetup();
    setupLight();
  }
  function fxSeats() { return ['cmo', 'demand', 'paid', 'content', 'web']; }
  function wireSetup() {
    var st = setupS(), root = $('#v-root'), go = function (n) { st.step = n; save(); renderNav(); renderSetup(); var cp = $('.canvaspane'); if (cp) cp.scrollTop = 0; };
    $$('[data-fx-role]', root).forEach(function (b) { b.addEventListener('click', function () {
      var k = b.getAttribute('data-fx-role'), rs = (st.roles && st.roles.length ? st.roles : (st.rolePicked ? [] : [lens()])).slice(), at = rs.indexOf(k);
      if (!st.rolePicked) rs = [];
      if (at > -1) rs.splice(at, 1); else rs.push(k);
      st.roles = rs; st.rolePicked = 1; if (rs.length) { S.lens = rs[0]; if (me().seats.indexOf(rs[0]) < 0) { var wh = people().filter(function (p) { return p.seats.indexOf(rs[0]) > -1; })[0]; if (wh) S.person = wh.id; } } save(); renderNav(); renderSetup(); }); });
    $$('[data-fx-q]', root).forEach(function (b) { b.addEventListener('click', function () { st.q = +b.getAttribute('data-fx-q'); if (st.q === 1) st.rolePicked = 1; save(); renderSetup(); var cp = $('.canvaspane'); if (cp) cp.scrollTop = 0; }); });
    if (st.step === 0 && $('.fx-say.hop', root)) setTimeout(function () { if (fxKoi) fxKoi.set({ state: 'idle' }); }, 1600);
    $$('[data-fx-org]', root).forEach(function (b) { b.addEventListener('click', function () { S.org = b.getAttribute('data-fx-org'); st.size = b.getAttribute('data-fx-size'); st.teamPicked = 1; delete S.person; me(); save(); renderNav(); renderSetup(); }); });
    var nx = $('[data-fx-next]', root); if (nx) nx.addEventListener('click', function () { go(st.step + 1); });
    var bk = $('[data-fx-back]', root); if (bk) bk.addEventListener('click', function () { go(st.step - 1); });
    $$('[data-fx-skip]', root).forEach(function (sk) { sk.addEventListener('click', function () { fxUndock(); setupChat(false); S.needsSetup = false; S.setupDone = 1; save(); location.hash = '#plan'; }); });
    var connect = function (id, delay) {
      st.conn[id] = 1; save(); renderSetup();
      setTimeout(function () { st.conn[id] = 2; st.order = (st.order || []).filter(function (x) { return x !== id; }).concat([id]); save(); if (route().page !== 'start' || st.step !== 1) return; renderSetup(); countUp(id); }, delay || 1100);
    };
    $$('[data-fx-conn]', root).forEach(function (b) { b.addEventListener('click', function () { connect(b.getAttribute('data-fx-conn')); }); });
    var all = $('[data-fx-all]', root); if (all) all.addEventListener('click', function () { var k = 0; CONNECT.forEach(function (c) { if (c[4] && !st.conn[c[0]]) { (function (id, d) { setTimeout(function () { connect(id, 900); }, d); })(c[0], k * 650); k++; } }); });
    $$('[data-fx-name]', root).forEach(function (inp) { inp.addEventListener('change', function () { var id = inp.getAttribute('data-fx-name'); S.iniEdit = S.iniEdit || {}; S.iniEdit[id] = S.iniEdit[id] || {}; S.iniEdit[id].name = inp.value.trim() || null; save(); renderNav(); setupLight(); }); });
    $$('[data-fx-drop]', root).forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-fx-drop'); S.iniEdit = S.iniEdit || {}; S.iniEdit[id] = S.iniEdit[id] || {}; S.iniEdit[id].drop = !S.iniEdit[id].drop; save(); renderNav(); renderSetup(); }); });
    $$('[data-fx-sort]', root).forEach(function (b) { b.addEventListener('click', function () { fxSortTo(b.getAttribute('data-fx-sort')); }); });
    $$('[data-fx-sk]', root).forEach(function (b) { b.addEventListener('click', function () { var to = +b.getAttribute('data-fx-sk'); if (to < 0) return; var c = $('.fx-sortcard', root); st.sortK = to; save(); var back = c && to < (+c.getAttribute('data-k')); if (c) c.classList.add(back ? 'turnr' : 'turn'); setTimeout(function () { var cp = $('.canvaspane'), sc = cp && cp.scrollTop; renderSetup(); if (cp) cp.scrollTop = sc; var n = $('.fx-sortcard'); if (n) n.classList.add(back ? 'turnin-r' : 'turnin'); }, 280); }); });
    var snew = $('[data-fx-sortnew]', root), sform = $('[data-fx-sortform]', root);
    if (snew && sform) {
      snew.addEventListener('click', function () { sform.hidden = false; snew.hidden = true; $('.fx-sortopts', root).hidden = true; $('input', sform).focus(); });
      $('[data-fx-sortcancel]', sform).addEventListener('click', function () { sform.hidden = true; snew.hidden = false; $('.fx-sortopts', root).hidden = false; });
      sform.addEventListener('submit', function (e) { e.preventDefault(); var v = $('input', sform).value.trim(); if (!v) return; st.newInis = (st.newInis || []).filter(function (x) { return x !== v; }).concat([v]); save(); fxSortTo('new:' + v); });
    }
    var ssel = $('[data-fx-sortsel]', root); if (ssel) ssel.addEventListener('change', function () { if (ssel.value) fxSortTo(ssel.value); });
    var rs = $('[data-fx-resort]', root); if (rs) rs.addEventListener('click', function () { st.sortK = 0; st.sortMax = UNPLACED.length; save(); renderSetup(); });
    $$('[data-fx-point]', root).forEach(function (b) { var k = b.getAttribute('data-fx-point'); b.addEventListener('mouseenter', function () { fxPoint(k); }); b.addEventListener('click', function () { fxPoint(k, 4000); }); });
    $$('[data-fx-iexp]', root).forEach(function (b) { b.addEventListener('click', function () { var bx = $('[data-fx-iexpbox="' + b.getAttribute('data-fx-iexp') + '"]', root); if (bx) { bx.hidden = !bx.hidden; b.classList.toggle('open', !bx.hidden); } }); });
    var ia = $('[data-fx-iall]', root); if (ia) ia.addEventListener('click', function () { st.iniAll = 1; save(); renderSetup(); });
    function fxSortTo(v) { var c = $('.fx-tcard', root); st.place[st.sortK || 0] = v; st.sortK = (st.sortK || 0) + 1; st.sortMax = Math.max(st.sortMax || 0, st.sortK); save();
      if (c) { var dir = v === 'out' ? -1 : 1; c.classList.add(dir > 0 ? 'go-yes' : 'go-no'); c.style.transition = 'transform .35s ease-in, opacity .35s'; c.style.transform = 'translateX(' + (dir * 640) + 'px) rotate(' + (dir * 18) + 'deg)'; c.style.opacity = '0';
        setTimeout(function () { var cp = $('.canvaspane'), sc = cp && cp.scrollTop; renderSetup(); if (cp) cp.scrollTop = sc; var n = $('.fx-tcard, .fx-sorted'); if (n) n.classList.add('rise'); }, 330); } else renderSetup(); }
    (function () {
      var c = $('.fx-tcard', root); if (!c) return;
      var x0 = null, dx = 0;
      c.addEventListener('pointerdown', function (e) { x0 = e.clientX; dx = 0; c.setPointerCapture(e.pointerId); c.style.transition = 'none'; });
      c.addEventListener('pointermove', function (e) { if (x0 == null) return; dx = e.clientX - x0; c.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 22) + 'deg)'; c.classList.toggle('go-yes', dx > 40); c.classList.toggle('go-no', dx < -40); });
      var end = function () { if (x0 == null) return; x0 = null; if (dx > 110) fxSortTo(c.getAttribute('data-guess')); else if (dx < -110) fxSortTo('out'); else { c.style.transition = 'transform .3s cubic-bezier(.3,1.4,.5,1)'; c.style.transform = ''; c.classList.remove('go-yes', 'go-no'); } };
      c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
      if (!fxSortTo.keys) { fxSortTo.keys = 1; document.addEventListener('keydown', function (e) { var cc = $('.fx-tcard'); if (!cc || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return; if (e.key === 'ArrowRight') { e.preventDefault(); var y = $('.fx-tb.yes'); if (y) y.click(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); var nn = $('.fx-tb.no'); if (nn) nn.click(); } }); }
      var eb = $('[data-fx-else]', root), box = $('[data-fx-elsebox]', root); if (eb && box) eb.addEventListener('click', function () { box.hidden = !box.hidden; });
    })();
    $$('[data-fx-place]', root).forEach(function (sel) { sel.addEventListener('change', function () { st.place[sel.getAttribute('data-fx-place')] = sel.value; save(); }); });
    var gi = $('[data-fx-goal]', root); if (gi) { var gn = $('[data-fx-gnote]', root); gi.addEventListener('input', function () { st.goalRaw = gi.value; var v = goalParse(gi.value); st.goal = v && (st.gm || 'pipe') === 'pipe' ? v / 1e6 : null; save(); if (gn) gn.innerHTML = goalNote(st); }); }
    var gm2 = $('[data-fx-gm]', root); if (gm2) gm2.addEventListener('change', function () { st.gm = gm2.value; var g = GOAL_M.filter(function (x) { return x[0] === st.gm; })[0]; st.goalRaw = g[3]; save(); renderSetup(); });
    $$('[data-fx-rule]', root).forEach(function (c) { c.addEventListener('change', function () { st.rules[c.getAttribute('data-fx-rule')] = c.checked; save(); }); });
    if (st.step === 4) {
      var NAVK = ['#plan', '#feed', '#plan', '#system', '#reports'];
      $$('.fx-chip', root).forEach(function (c, k) { setTimeout(function () { c.classList.add('on'); var pv = $('.fx-p[data-p="' + k + '"]', root); if (pv) { pv.classList.add('on'); if (k === 0) fxCount($('.fx-p-num b', pv)); } $$('.rail a[href$="' + NAVK[k] + '"]').forEach(function (a) { a.classList.add('v-lit'); }); }, 500 + k * 650); });
      setTimeout(function () { st.step = 5; save(); renderNav(); setupLight(); var lh = $('.fx-log-h', root); if (lh) { lh.classList.add('done'); $('b', lh).textContent = 'All built'; } fxSay('We did it, ' + esc(first(me().name)) + '! <span>Your brief will be waiting every Monday. Drag me anywhere, or click me to chat.</span>', '', true); fxDock(); fxCelebrate(root); var t = $('.fx-done-h'), sb = $('.fx-done-s'), e = $('.fx-end'); if (t) t.textContent = 'You’re all set, ' + first(me().name) + '.'; if (sb) sb.textContent = 'This is your week. Mojo keeps it up to date, and nothing goes out without your OK.'; if (e) { e.hidden = false; var f = $('[data-fx-finish]'); if (f) f.focus(); } }, 500 + 5 * 650);
      var fin = $('[data-fx-finish]', root); if (fin) fin.addEventListener('click', function () { fxUndock(); setupChat(false); S.needsSetup = false; S.setupDone = 1; S.setup.step = 0; save(); location.hash = '#plan'; });
      var inv = $('[data-fx-invite]', root); if (inv) inv.addEventListener('click', function () { inv.textContent = 'Invites sent to ' + (people().length - 1) + ' teammates'; inv.disabled = true; });
    }
  }
  function countUp(id) {
    var nb = $('[data-fx-find="' + id + '"]'); if (nb) nb.classList.add('new');
    return;
    var c = CONNECT.filter(function (x) { return x[0] === id; })[0]; if (!c) return;
    $$('.fx-found [data-count]').forEach(function (el) {
      var li = el.closest('li'); if (!li || li.querySelector('img').getAttribute('src') !== 'assets/' + c[2]) return;
      li.classList.add('new');
      var to = +el.getAttribute('data-count'), u = el.getAttribute('data-unit'), t0 = performance.now();
      var step = function (now) { var p = Math.min(1, (now - t0) / 700), v = to * (1 - Math.pow(1 - p, 3)); el.textContent = u === '$M' ? '$' + v.toFixed(1) + 'M' : u === '$k' ? '$' + Math.round(v) + 'k' : Math.round(v).toLocaleString(); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }

  /* ---------- Plan (home) ---------- */
  function greeting() { var hr = new Date().getHours(); return hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'; }
  /* ---------- Role views: same plan, different front page per job ---------- */
  var LENSES = {
    cmo: { label: 'CMO', title: 'The quarter at a glance', sub: 'Pipeline, efficiency and risk across every initiative.' },
    demand: { label: 'Demand gen', title: 'Your campaigns this week', sub: 'What reaches buyers, who’s sales-ready and what’s stuck.' },
    paid: { label: 'Paid & digital', title: 'Channels and spend', sub: 'Where the money goes and what it buys.' },
    content: { label: 'Content', title: 'Messages and assets', sub: 'What’s due, what’s working and what teammates need from you.' },
    web: { label: 'Web & AEO', title: 'AI answers and the website', sub: 'Where buyers find you, and where they find a competitor instead.' },
    ops: { label: 'Marketing ops', title: 'Data and plumbing', sub: 'Sync, lifecycle stages, scoring, email health and consent.' },
  };
  var PINS = { ops: ['pipeline', 'audiences', 'campaigns'], cmo: ['pipeline', 'media', 'campaigns'], demand: ['campaigns', 'media', 'audiences', 'content'], paid: ['media', 'campaigns', 'content'], content: ['content', 'campaigns', 'aeo'], web: ['aeo', 'content', 'campaigns'] };
  var LENS_IC = { ops: 'plan', cmo: 'plan', demand: 'campaigns', paid: 'paid', content: 'content', web: 'aeo' };
  function lens() { return (S.lens && LENSES[S.lens]) ? S.lens : me().seats[0]; }
  /* Picking a role makes you that seat's person: their greeting, feed and nudges. One person can hold several seats (a 2-person team). */
  function setLens(k) { if (me().seats.indexOf(k) < 0) { var who = people().filter(function (p) { return p.seats.indexOf(k) > -1; })[0]; if (who) S.person = who.id; } S.lens = k; S.mine = ['paid', 'content', 'web'].indexOf(k) > -1; S.layout = 'timeline'; save(); render(); }
  function lensPop(anchor) {
    var cur = lens();
    openPop(anchor, '<div class="vn-popl"><b>Show the plan for</b><p>Same plan and decisions. Each role gets the front page it needs.</p>' + Object.keys(LENSES).map(function (k) {
      var holder = holderFor(k);
      return '<button type="button" class="vn-opt v-lens-opt' + (k === cur ? ' on' : '') + '" data-l="' + k + '"><span class="v-lens-ic">' + I[LENS_IC[k]] + '</span><span><b>' + esc(LENSES[k].label) + (me().seats.indexOf(k) > -1 ? ' <em>your role</em>' : '') + '</b><small>' + esc(LENSES[k].title) + (holder ? ' · ' + esc(first(holder.name)) : ' · Mojo covers') + '</small></span></button>';
    }).join('') + '</div>', 340);
    $$('.vg-pop [data-l]').forEach(function (b) { b.addEventListener('click', function () { closePop(true); setLens(b.getAttribute('data-l')); }); });
  }
  /* charts */
  var Q0 = day('2026-11-01'), Q1 = day('2027-03-31');
  function goalModel() {
    var g = D.goal, f = (TODAY - Q0) / (Q1 - Q0), exp = g.now / (g.pace / 100), s0 = (exp - g.target * f) / (1 - f);
    var rate = (g.now - s0) / (TODAY - Q0), proj = g.target * g.pace / 100; /* "98% of pace" means finishing near 98% of the goal */
    return { s0: s0, proj: proj, f: f };
  }
  function trendSvg(o) {
    // o: { w, h, t0, t1, y0, y1, start, now, target, proj, label }
    var W = o.w, H = o.h, P = 4;
    var X = function (t) { return P + (t - o.t0) / (o.t1 - o.t0) * (W - 2 * P); }, Y = function (v) { return H - 16 - (v - o.y0) / (o.y1 - o.y0) * (H - 26); };
    var pts = [], n = 12;
    for (var k = 0; k <= n; k++) { var t = o.t0 + (TODAY - o.t0) * k / n, e = Math.pow(k / n, 1.25), v = o.start + (o.now - o.start) * e + (k && k < n ? Math.sin(k * 1.7) * (o.y1 - o.y0) * 0.012 : 0); pts.push([X(t), Y(v)]); }
    var line = pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    var last = pts[pts.length - 1], tx = X(o.t1), ok = o.proj >= o.target;
    var months = [], d = new Date(o.t0); d.setUTCDate(1);
    for (; d.getTime() <= o.t1; d.setUTCMonth(d.getUTCMonth() + 1)) if (d.getTime() >= o.t0) months.push([X(d.getTime()), d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })]);
    return '<svg class="v-trend" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
      '<line x1="' + P + '" x2="' + (W - P) + '" y1="' + Y(o.target) + '" y2="' + Y(o.target) + '" class="tg"/>' +
      '<line x1="' + X(o.t0) + '" y1="' + Y(o.start) + '" x2="' + tx + '" y2="' + Y(o.target) + '" class="pc"/>' +
      '<polygon points="' + pts[0][0] + ',' + (H - 16) + ' ' + line + ' ' + last[0] + ',' + (H - 16) + '" class="ar"/>' +
      '<polyline points="' + line + '" class="ln"/>' +
      '<line x1="' + last[0] + '" y1="' + last[1] + '" x2="' + tx + '" y2="' + Y(Math.min(o.y1, o.proj)) + '" class="pj ' + (ok ? 'ok' : 'short') + '"/>' +
      '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="3.5" class="dt"/>' +
      '<line x1="' + last[0] + '" x2="' + last[0] + '" y1="6" y2="' + (H - 16) + '" class="td"/>' +
      months.map(function (m) { return '<text x="' + m[0] + '" y="' + (H - 3) + '">' + m[1] + '</text>'; }).join('') + '</svg>';
  }
  function goalTile(wide) {
    var g = D.goal, m = goalModel(), short = g.target - m.proj;
    var behind = initiatives().filter(function (i) { return i.metric.pace != null && i.metric.pace < 90; }), ahead = initiatives().filter(function (i) { return i.metric.pace >= 100; });
    return '<section class="v-tile v-tile-goal' + (wide ? ' wide' : '') + '"><div class="v-tg-top"><div><span class="v-tile-k">On track?</span><b class="v-big">$' + g.now + 'M <small>of $' + g.target + 'M pipeline</small></b><p class="v-tg-say">On pace for <b class="' + (short > 0 ? 'down' : 'up') + '">$' + m.proj.toFixed(1) + 'M</b> by Mar 31' + (short > 0 ? ', $' + short.toFixed(1) + 'M short.' : '.') + '</p></div><div class="v-tg-legend"><span><i class="ln"></i>Actual</span><span><i class="pc"></i>Pace</span><span><i class="pj"></i>Projected</span></div></div>' +
      trendSvg({ w: wide ? 640 : 340, h: wide ? 150 : 110, t0: Q0, t1: Q1, y0: Math.floor(m.s0) - 0.4, y1: g.target + 0.6, start: m.s0, now: g.now, target: g.target, proj: m.proj }) +
      '<div class="v-tg-chips">' + ahead.map(function (i) { return '<a href="' + HOME + '#i/' + i.id + '" class="v-tg-chip up"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span>' + esc(i.name) + ' · ahead</a>'; }).join('') + behind.map(function (i) { return '<a href="' + HOME + '#i/' + i.id + '" class="v-tg-chip down"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span>' + esc(i.name) + ' · ' + i.metric.pace + '% of pace</a>'; }).join('') + '</div></section>';
  }
  function needsTile(filter) {
    var list = openDecisions(function (d) { return mine(d) && (!filter || filter(d)); });
    return '<section class="v-tile"><span class="v-tile-k">Needs you <em class="v-badge' + (list.length ? ' on' : '') + '">' + list.length + '</em></span>' + (list.length ? '<div class="v-needs">' + list.slice(0, 3).map(function (d) { return '<button type="button" class="v-need" data-v-dec="' + d.id + '"><span class="v-nav-dot" style="background:' + hue(d.initiative) + '"></span><span>' + esc(d.title) + '</span>' + I.chev + '</button>'; }).join('') + '</div><p><a class="v-tile-link" href="' + HOME + '#feed">Open your feed →</a></p>' : '<p class="v-calm">Nothing. Mojo is running the rest inside your rules.</p>') + '</section>';
  }
  function blockersTile() {
    var by = {}; openDecisions().forEach(function (d) { var p = routeTo(d.seat, d.initiative); if (p.id === me().id) return; (by[p.id] = by[p.id] || { p: p, n: 0, t: d.title }).n++; });
    var list = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.n - a.n; });
    var total = list.reduce(function (a, x) { return a + x.n; }, 0);
    return '<section class="v-tile vt-quiet"><div class="vt-head"><span class="v-tile-k">Waiting on people</span>' + (total ? '<span class="vt-meta">' + total + ' open across ' + list.length + '</span>' : '') + '</div>' + (list.length ? '<div class="v-block">' + list.slice(0, 3).map(function (x) { return '<div class="v-block-r">' + av(x.p, 'xs') + '<span><b>' + esc(first(x.p.name)) + '</b><small>' + esc(x.t.replace(/\.$/, '')) + (x.n > 1 ? '<i> and ' + (x.n - 1) + ' more</i>' : '') + '</small></span><button type="button" class="v-nudge" data-nudge="' + x.p.id + '">Nudge</button></div>'; }).join('') + '</div>' + (list.length > 3 ? '<p class="v-tile-foot"><a class="v-tile-link" href="' + HOME + '#feed/team">And ' + (list.length - 3) + ' more →</a></p>' : '') : '<p class="v-calm">Nobody is waiting on a call.</p>') + '</section>';
  }
  function bars(rows, fmt) { var max = Math.max.apply(null, rows.map(function (r) { return r.v; })) || 1; return '<div class="v-hb">' + rows.map(function (r) { return '<div class="v-hb-r"><span class="v-hb-l">' + (r.logo ? '<img src="assets/' + r.logo + '" alt="">' : r.dot ? '<span class="v-nav-dot" style="background:' + r.dot + '"></span>' : '') + esc(r.l) + '</span><div class="v-hb-b"><i class="' + (r.cls || '') + '" style="width:' + Math.max(3, r.v / max * 100) + '%"></i></div><b class="' + (r.cls || '') + '">' + esc(fmt ? fmt(r) : r.v) + '</b></div>'; }).join('') + '</div>'; }
  function cmoTiles() {
    var eff = initiatives().map(function (i) { var r = assetsFor(i.id).results; return r && /×/.test(r.roi) && /\$1/.test(r.roiNote) ? { l: i.name, v: parseFloat(r.roi), dot: hue(i.id), cls: parseFloat(r.roi) > 20 ? 'good' : '' } : null; }).filter(Boolean);
    var spent = 0, total = 0; initiatives().forEach(function (i) { var m = assetsFor(i.id).media; if (m) { spent += m.budget.spent; total += m.budget.total; } });
    var risks = [];
    initiatives().forEach(function (i) { if (i.metric.pace != null && i.metric.pace < 90) risks.push(['behind', i, esc(i.name) + ' is at ' + i.metric.pace + '% of pace']); var j = assetsFor(i.id).journey; (j && j.handoffs || []).forEach(function (x) { if (x.warn) risks.push(['sla', i, esc(x.to) + ' follow-up: ' + esc(x.note)]); }); });
    var blocked = openDecisions(); var by = {}; blocked.forEach(function (d) { var p = routeTo(d.seat, d.initiative); by[p.id] = (by[p.id] || 0) + 1; });
    return goalTile(true) + '<!--§-->' + '<section class="v-tile"><span class="v-tile-k">Pipeline per $1 of media</span>' + bars(eff, function (r) { return r.v + '×'; }) + '<p class="v-tile-foot">$' + spent + 'k of $' + total + 'k media spent · ' + Math.round(spent / total * 100) + '% of budget, ' + Math.round(goalModel().f * 100) + '% of the quarter</p></section>' + '<!--§-->' +
      '<section class="v-tile"><span class="v-tile-k">Risks</span><div class="v-risks">' + risks.slice(0, 3).map(function (r) { return '<a href="' + HOME + '#i/' + r[1].id + '" class="v-risk ' + r[0] + '"><span class="v-nav-dot" style="background:' + hue(r[1].id) + '"></span><span>' + r[2] + '</span></a>'; }).join('') + '</div><p class="v-tile-foot">' + blocked.length + ' decisions open · ' + Object.keys(by).map(function (id) { var p = person(id); return p ? av(p, 'xs') : ''; }).join('') + '</p></section>';
  }
  function myInits() { return initiatives().filter(function (i) { return routeTo(i.owner, i.id).id === me().id || onInitiative(i); }); }
  function demandTiles() {
    var mineI = myInits(), hand = [];
    mineI.forEach(function (i) { var j = assetsFor(i.id).journey; (j && j.handoffs || []).forEach(function (x) { hand.push([i, x]); }); });
    var h = '<section class="v-tile"><span class="v-tile-k">Your initiatives</span><div class="v-myi">' + mineI.slice(0, 4).map(function (i) { return '<a href="' + HOME + '#i/' + i.id + '"><span class="v-myi-n"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span>' + esc(i.name) + '</span><span class="vg-pace ' + paceCls(i.metric.pace) + '">' + paceWord(i.metric.pace) + '</span><div class="v-goalbar sm"><i style="width:' + pct(i.metric) + '%;background:' + hue(i.id) + '"></i></div><small>' + esc(metricText(i.metric)) + '</small></a>'; }).join('') + '</div></section>';
    h += '<!--§-->' + '<section class="v-tile"><span class="v-tile-k">Handoffs to sales</span>' + bars(hand.slice(0, 4).map(function (p) { return { l: p[1].from + ' → ' + p[1].to, v: p[1].met, dot: hue(p[0].id), cls: p[1].warn ? 'bad' : 'good' }; }), function (r) { return r.v + '%'; }) + '<p class="v-tile-foot">Share handed off on time. Misses go straight to your feed.</p><a class="v-tile-more" href="' + HOME + '#w/pipeline/handoffs">Open sales handoffs →</a></section>';
    return h + '<!--§-->' + needsTile();
  }
  function goingOut() {
    var d0 = new Date(TODAY); var dow = (d0.getUTCDay() + 6) % 7; var wk0 = TODAY - dow * 864e5; // Monday of this week
    var weeks = [0, 1, 2].map(function (n) { var a1 = wk0 + n * 7 * 864e5; return { a: a1, b: a1 + 7 * 864e5, items: [] }; });
    initiatives().forEach(function (i) { ((D.touches || {})[i.id] || []).forEach(function (l) { l.items.forEach(function (it) { var t = day(it[0]); weeks.forEach(function (w) { if (t >= w.a && t < w.b) w.items.push([t, it, l.program, i]); }); }); }); });
    if (!weeks.some(function (w) { return w.items.length; })) return '';
    var lab = ['This week', 'Next week', 'Week after'];
    var h = '<section class="v-go2"><div class="v-gantt-head"><h3>What reaches buyers next</h3><span class="v-go-sub">Every touch across every campaign</span></div><div class="v-go2-cols">';
    weeks.forEach(function (w, n) {
      w.items.sort(function (x, y) { return x[0] - y[0]; });
      h += '<div class="v-go2-col"><div class="v-go2-h"><b>' + lab[n] + '</b><span>' + fmtDate(new Date(w.a).toISOString().slice(0, 10)) + ' – ' + fmtDate(new Date(w.b - 864e5).toISOString().slice(0, 10)) + '</span><em>' + w.items.length + '</em></div>';
      if (!w.items.length) h += '<p class="v-go2-none">Nothing scheduled.</p>';
      w.items.slice(0, 7).forEach(function (x) {
        var past = x[0] <= TODAY, k = x[1][5] || 'touch', isToday = Math.abs(x[0] - TODAY) < 864e5 / 2;
        h += '<a class="v-go2-i' + (past ? ' past' : '') + (k === 'handoff' ? ' hand' : '') + '" href="' + HOME + '#i/' + x[3].id + '/journey" title="' + esc(x[2]) + '"><span class="v-go2-d">' + (isToday ? 'Today' : new Date(x[0] + 12 * 36e5).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })) + '</span><span class="v-go2-ic">' + (x[1][2] ? '<img src="assets/' + x[1][2] + '" alt="">' : '<i></i>') + '</span><span class="v-go2-t"><b>' + esc(x[1][1]) + '</b><small><span class="v-nav-dot" style="background:' + hue(x[3].id) + '"></span>' + esc(x[3].name) + (k === 'handoff' ? ' · handoff to sales' : '') + '</small></span>' + (past ? '<span class="v-go2-ok">✓</span>' : '') + '</a>';
      });
      if (w.items.length > 7) h += '<p class="v-go2-none">+' + (w.items.length - 7) + ' more</p>';
      h += '</div>';
    });
    return h + '</div></section>';
  }
  function paidTiles() {
    var ch = {}, spent = 0, total = 0, per = [];
    initiatives().forEach(function (i) { var m = assetsFor(i.id).media; if (!m) return; spent += m.budget.spent; total += m.budget.total; per.push({ l: i.name, v: m.budget.spent, t: m.budget.total, dot: hue(i.id) }); m.channels.forEach(function (c) { var k = c.name; if (!ch[k]) ch[k] = { l: c.name, logo: c.logo, v: 0, cpo: c.cpo, trend: c.trend }; ch[k].v += c.spend; if (c.trend === 'best') { ch[k].cpo = c.cpo; ch[k].trend = 'best'; } }); });
    var chs = Object.keys(ch).map(function (k) { var c = ch[k]; c.cls = c.trend === 'best' ? 'good' : c.trend === 'worst' || c.trend === 'bad' ? 'bad' : ''; return c; }).filter(function (c) { return c.v; }).sort(function (a, b) { return b.v - a.v; });
    var h = '<section class="v-tile"><span class="v-tile-k">Spend pacing</span><b class="v-big">$' + spent + 'k <small>of $' + total + 'k</small></b><div class="v-goalbar"><i style="width:' + (spent / total * 100) + '%"></i><em style="left:' + (goalModel().f * 100) + '%" title="Where the quarter is"></em></div>' + (function () { var f = goalModel().f, sp = spent / total, d = Math.round((sp - f) * 100), best = chs.filter(function (c) { return c.cls === 'good'; })[0] || chs[0], worst = chs.filter(function (c) { return c.cls === 'bad'; })[0]; return '<p class="v-pace-say">' + Math.round(sp * 100) + '% spent with ' + Math.round(f * 100) + '% of the quarter gone: ' + (Math.abs(d) <= 5 ? '<b>on pace</b>.' : d > 0 ? '<b class="warn">spending faster than the quarter is passing</b>, so the budget runs out early.' : '<b class="warn">spending slower than the quarter is passing</b>, so budget may go unspent.') + (best ? ' Next dollar: <b>' + esc(best.l) + '</b> (' + esc(best.cpo) + ' per opp)' + (worst ? ', not ' + esc(worst.l) + ' (' + esc(worst.cpo) + ').' : '.') : '') + '</p>'; })() + '<div class="v-split">' + per.map(function (p) { return '<span title="' + esc(p.l) + '"><span class="v-nav-dot" style="background:' + p.dot + '"></span>' + esc(p.l.split(' ')[0]) + ' $' + p.v + 'k<small>/' + p.t + 'k</small></span>'; }).join('') + '</div></section>';
    var mxv = Math.max.apply(null, chs.map(function (c) { return c.v; })) || 1;
    h += '<!--§-->' + '<section class="v-tile vt-quiet vch"><div class="vt-head"><span class="v-tile-k">Where the money goes</span><span class="vt-meta">Spent · cost per opportunity</span></div><div class="vch-rows">' + chs.slice(0, 5).map(function (c) { var ck = /linkedin/i.test(c.l) ? 'linkedin' : /google/i.test(c.l) ? 'google' : /demandbase/i.test(c.l) ? 'demandbase' : '', nAd = ck ? ADS.filter(function (x) { return x[2] === ck; }).length : 0; return (ck ? '<a class="vch-r vch-a ' + c.cls + '" href="' + HOME + '#w/media/list?ch=' + ck + '" title="See the ' + nAd + ' ' + esc(c.l) + ' ad campaigns">' : '<div class="vch-r ' + c.cls + '">') + '<span class="vch-n">' + (c.logo ? '<img src="assets/' + c.logo + '" alt="">' : '<span class="vch-dot"></span>') + '<b>' + esc(c.l) + '</b>' + (c.cls === 'good' ? '<em class="good">Best value</em>' : c.cls === 'bad' ? '<em class="bad">Costly</em>' : '') + '</span><span class="vch-bar"><i style="width:' + Math.max(4, c.v / mxv * 100) + '%"></i></span><span class="vch-v">$' + c.v + 'k</span><span class="vch-c">' + esc(c.cpo) + '</span>' + (ck ? '</a>' : '</div>'); }).join('') + '</div><a class="vch-more" href="' + HOME + '#w/media/list">See the ad campaigns in each channel →</a></section>';
    return h + '<!--§-->' + needsTile();
  }
  function contentTiles() {
    var items = [], msgs = [];
    initiatives().forEach(function (i) { var c = assetsFor(i.id).content; if (!c) return; msgs.push([i, c.message]); c.items.forEach(function (x) { items.push([i, x]); }); });
    var cnt = { live: 0, draft: 0, decision: 0, planned: 0 }; items.forEach(function (x) { cnt[x[1].status] = (cnt[x[1].status] || 0) + 1; });
    var tot = items.length || 1;
    var h = '<section class="v-tile"><span class="v-tile-k">Assets in flight</span><b class="v-big">' + items.length + ' <small>assets across ' + msgs.length + ' initiatives</small></b><div class="v-stack-bar">' + [['live', 'Live'], ['decision', 'Needs decision'], ['draft', 'Draft'], ['planned', 'Planned']].map(function (k) { return cnt[k[0]] ? '<i class="s-' + k[0] + '" style="flex:' + cnt[k[0]] + '" title="' + k[1] + '"></i>' : ''; }).join('') + '</div><div class="v-split">' + [['live', 'Live'], ['decision', 'Needs decision'], ['draft', 'Draft'], ['planned', 'Planned']].map(function (k) { return cnt[k[0]] ? '<span><i class="v-sw s-' + k[0] + '"></i>' + k[1] + ' ' + cnt[k[0]] + '</span>' : ''; }).join('') + '</div></section>';
    h += '<!--§-->' + '<section class="v-tile"><span class="v-tile-k">Lead messages</span><div class="v-msgs">' + msgs.slice(0, 4).map(function (m) { return '<a href="' + HOME + '#i/' + m[0].id + '"><span class="v-nav-dot" style="background:' + hue(m[0].id) + '"></span><q>' + esc(m[1].angle) + '</q><small>' + esc(m[0].name) + '</small></a>'; }).join('') + '</div></section>';
    h += '<!--§-->' + needsTile();
    var gal = '<section class="v-gal-sec"><div class="v-gantt-head"><h3>Asset board</h3><span class="v-go-sub">Everything you’re making, by initiative</span></div><div class="v-gal">' + items.slice(0, 12).map(function (x) { var it = x[1]; return '<a class="v-gal-i" href="' + HOME + '#i/' + x[0].id + '"><div class="thumb">' + (it.kind === 'ad' ? '<img src="' + it.img + '" alt="">' : (KIND[it.kind] || KIND.doc)) + '</div><span class="k"><span class="v-nav-dot" style="background:' + hue(x[0].id) + '"></span>' + esc(KIND_LABEL[it.kind] || 'Asset') + '</span><b>' + esc(it.name) + '</b>' + statusChip(it.status) + '</a>'; }).join('') + '</div></section>';
    return [h, gal];
  }
  function webTiles() {
    var rows = [], qs_ = [], eng = { chatgpt: [0, 0], perplexity: [0, 0], gemini: [0, 0] };
    initiatives().forEach(function (i) { var a = assetsFor(i.id).aeo; if (!a) return; rows.push({ l: i.name, v: a.share, t: a.target, dot: hue(i.id), cls: a.share >= a.target * 0.8 ? 'good' : '' }); a.questions.forEach(function (q) { qs_.push([i, q]); Object.keys(eng).forEach(function (k) { eng[k][1]++; if (q[1][k] === 'cited' || q[1][k] === 'mentioned') eng[k][0]++; }); }); });
    var miss = qs_.filter(function (q) { return /missing|competitor/.test(q[1][1].chatgpt + q[1][1].perplexity + q[1][1].gemini); });
    var h = '<section class="v-tile"><span class="v-tile-k">Share of AI answers</span>' + bars(rows, function (r) { return r.v + '% / ' + r.t + '%'; }) + '</section>';
    h += '<!--§-->' + '<section class="v-tile"><span class="v-tile-k">By engine</span><div class="v-engines">' + Object.keys(eng).map(function (k) { var e = eng[k], p = e[1] ? Math.round(e[0] / e[1] * 100) : 0; return '<div><img src="assets/' + ENG[k][0] + '" alt=""><b>' + p + '%</b><small>' + ENG[k][1] + '</small><div class="v-goalbar sm"><i style="width:' + p + '%"></i></div></div>'; }).join('') + '</div><p class="v-tile-foot">' + miss.length + ' of ' + qs_.length + ' buyer questions show a competitor or nobody.</p></section>';
    h += '<!--§-->' + needsTile();
    var tbl = '<section class="v-gal-sec"><div class="v-gantt-head"><h3>Buyer questions to win</h3><span class="v-go-sub">Across all initiatives</span></div><table class="v-aeo v-aeo-all"><thead><tr><th>Buyer question</th><th>Initiative</th>' + Object.keys(ENG).map(function (k) { return '<th><img src="assets/' + ENG[k][0] + '" alt=""> ' + ENG[k][1] + '</th>'; }).join('') + '</tr></thead><tbody>' + qs_.map(function (q) { return '<tr><td>' + esc(q[1][0]) + '</td><td><span class="v-nav-dot" style="background:' + hue(q[0].id) + '"></span> ' + esc(q[0].name) + '</td>' + Object.keys(ENG).map(function (k) { var s = q[1][1][k]; return '<td><span class="v-ans a-' + s + '">' + AEO_L[s] + '</span></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></section>';
    return [h, tbl];
  }
  /* Overview: one rich card per initiative */
  function overview(list) {
    return '<div class="v-ov">' + list.map(function (i) {
      var m = i.metric, owner = routeTo(i.owner, i.id), from = day(i.from || '2026-11-01'), to = day(i.to), f = Math.max(0.05, Math.min(1, (TODAY - from) / (to - from)));
      var proj = m.pace == null ? m.now : m.now / f;
      var waiting = []; openDecisions(function (d) { return d.initiative === i.id; }).forEach(function (d) { var p = routeTo(d.seat, d.initiative); if (waiting.indexOf(p) < 0) waiting.push(p); });
      var nextM = (i.milestones || []).filter(function (x) { return day(x[0]) >= TODAY; })[0];
      var nextT = null; ((D.touches || {})[i.id] || []).forEach(function (l) { l.items.forEach(function (it) { if (day(it[0]) > TODAY && (!nextT || day(it[0]) < day(nextT[0]))) nextT = it; }); });
      var A = assetsFor(i.id), j = A.journey, r = A.results;
      return '<article class="v-ov-card" style="--c:' + hue(i.id) + '"><a class="v-ov-cover" href="' + HOME + '#i/' + i.id + '" aria-label="Open ' + esc(i.name) + '"></a><div class="v-ov-top"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><b>' + esc(i.name) + '</b><span class="vg-pace ' + paceCls(m.pace) + '">' + paceWord(m.pace) + (m.pace == null ? '' : ' · ' + m.pace + '%') + '</span></div>' +
        '<div class="v-ov-mid"><div><b class="v-ov-num">' + (function () { var t = metricText(m), k = t.indexOf(' of '); return k > 0 ? esc(t.slice(0, k)) + '<small>' + esc(t.slice(k + 1)) + '</small>' : esc(t); })() + '</b></div>' + trendSvg({ w: 230, h: 84, t0: from, t1: to, y0: 0, y1: m.target * 1.08, start: 0, now: m.now, target: m.target, proj: proj }) + '</div>' +
        
        (j && j.stages ? '<div class="v-ov-fun">' + j.stages.slice(0, 5).map(function (s, k) { return '<span style="--w:' + Math.max(18, 100 - k * 16) + '%"><b>' + Number(s[1]).toLocaleString() + '</b>' + esc(s[0]) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="v-ov-foot"><span class="v-team">' + av(owner, 'xs') + '</span>' + (waiting.length ? '<button type="button" class="vg-waiting" data-v-waiting="' + i.id + '">Waiting on ' + (waiting.length === 1 ? (waiting[0].id === me().id ? 'you' : first(waiting[0].name)) : waiting.length + ' people') + '</button>' : '<small>No blockers</small>') + '<span class="v-ov-next">' + (nextT ? 'Next: ' + esc(nextT[1]) + ' · ' + fmtDate(nextT[0]) : nextM ? 'Next: ' + esc(nextM[1]) + ' · ' + fmtDate(nextM[0]) : '') + '</span>' + (r ? '<span class="v-ov-roi">' + esc(r.pipeline) + '</span>' : '') + '</div></article>';
    }).join('') + '</div>';
  }
  function barWordFor(st) { return { decision: 'needs a decision', active: 'running', planned: 'planned', done: 'done', idle: 'not used' }[st] || st; }
  /* Homepage modules: each role starts with its own set; anyone can customize */
  var SEPX = '<!--§-->';
  /* ---------- The week's brief, and the homepage in three levels ---------- */
  function weekTouches(from, to) { var n = 0; Object.keys(D.touches || {}).forEach(function (iid) { (D.touches[iid] || []).forEach(function (l) { l.items.forEach(function (it) { var t = day(it[0]); if (t >= from && t <= to) n++; }); }); }); return n; }
  var WINS = {
    ops: ['Your dedupe rule cleaned 180 records', 'Mojo merged them on its own using your rule, and routing errors fell to 12 this week.'],
    cmo: ['Healthcare is at 106% of pace', '$2.6M of its $4.2M goal, at 30× pipeline per media dollar. It’s the strongest initiative this quarter.'],
    demand: ['Your surging account play is the best campaign this quarter', '22 opportunities and $1.3M in three weeks, from 38 accounts.'],
    paid: ['Mojo stopped $9k of wasted spend this month', 'It paused 4 losing ads and 2 Google ad groups. LinkedIn holds at $2,950 per opportunity; Google is $7,100.'],
    content: ['Your Lakeshore case study touched $1.1M in pipeline', 'More than any other piece this quarter. Sales used it in 9 deals.'],
    web: ['Your FAQ fix tripled AI citations', 'The healthcare FAQ went from 4 to 12 citations, and share of AI answers is up to 22%.']
  };
  function myNumber() {
    var L = lens(), g = D.goal;
    if (L === 'ops') return { label: 'Records syncing cleanly', val: '99.97%', of: 'of 41,208 this week', pct: 0.9997, delta: 'up from 99.81% last week', spark: [99.2, 99.5, 99.6, 99.8, 99.9, 99.9, 99.97, 99.97], note: '12 leads failed on an empty Company field.', href: '#w/ops' };
    if (L === 'cmo') return { label: 'Q1 pipeline', val: '$' + g.now + 'M', of: 'of $' + g.target + 'M goal', pct: g.now / g.target, pace: g.pace, spark: [4.1, 4.6, 5.0, 5.4, 6.2, 6.9, 7.2, 7.4], note: 'On track to finish near ' + rfmt(goalModel().proj, '$M') + '.', href: '#reports/board' };
    if (L === 'demand') return { label: 'Pipeline sourced by marketing', val: '$3.1M', of: 'of $5M Q1 goal', pct: 0.62, pace: 96, spark: [1.6, 1.8, 2.0, 2.2, 2.5, 2.7, 2.9, 3.1], note: 'Campaigns added $0.4M this week, mostly from surging accounts.', href: '#reports/attribution' };
    if (L === 'paid') return { label: 'LinkedIn cost per opportunity', val: '$2,950', of: 'limit: under $3,000', delta: 'flat for 4 weeks; Google is $7,100', spark: [3.4, 3.3, 3.2, 3.1, 3.0, 2.95, 2.95, 2.95], down: true, note: '60% of the budget is spent with 25% of the quarter gone, so watch pacing.', href: '#reports/channels' };
    if (L === 'content') return { label: 'Pipeline touched by content', val: '$2.4M', of: 'this quarter', delta: '$0.5M more this week', spark: [0.9, 1.1, 1.3, 1.5, 1.7, 1.9, 2.1, 2.4], note: 'Case studies and recaps are doing most of the work.', href: '#reports/content' };
    return { label: 'Share of AI answers', val: '22%', of: 'of 40% Q1 goal', pct: 0.55, pace: 92, spark: [14, 15, 16, 18, 19, 20, 22, 22], note: 'Perplexity now cites the healthcare FAQ.', href: '#reports/aeo' };
  }
  function bspark(a, down) {
    var W = 150, H = 44, mx = Math.max.apply(null, a), mn = Math.min.apply(null, a), rg = (mx - mn) || 1;
    var pts = a.map(function (v, k) { return (k / (a.length - 1) * (W - 6) + 3).toFixed(1) + ',' + (H - 4 - (v - mn) / rg * (H - 10)).toFixed(1); });
    var last = pts[pts.length - 1].split(',');
    return '<svg class="vt-spark' + (down ? ' down' : '') + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><polyline points="' + pts.join(' ') + '"/><circle cx="' + last[0] + '" cy="' + last[1] + '" r="3"/></svg>';
  }
  function numRow() {
    var n = myNumber();
    return '<a class="vb-num" href="' + HOME + n.href + '"><span class="vb-num-l">' + esc(n.label) + '</span><span class="vb-num-v"><b>' + esc(n.val) + '</b><small>' + esc(n.of) + '</small></span>' + (n.pct != null ? '<span class="vb-num-bar"><i style="width:' + Math.min(100, n.pct * 100) + '%"></i></span>' : '') + (n.pace != null ? '<em class="' + (n.pace >= 95 ? 'ok' : 'warn') + '">' + n.pace + '% of pace</em>' : n.delta ? '<em class="ok">' + esc(n.delta) + '</em>' : '') + bspark(n.spark, n.down) + '</a>';
  }
  function winCard() {
    var L = lens(), w = WINS[L], boss = L === 'cmo' ? null : routeTo('cmo'), to = boss && boss.id !== me().id ? first(boss.name) : L === 'cmo' ? 'the exec team' : '#marketing', sent = (S.winSent || {})[L], wrapped = (S.winWrap || {})[L];
    return '<section class="vp-card vw-win"><div><span class="vw-win-l">A win to share</span><b>' + esc(w[0]) + '</b><small>' + esc(w[1]) + '</small></div><div class="vw-win-a">' + (sent ? '<span class="vw-ok">✓ Sent to ' + esc(to) + '</span>' : '<button type="button" class="vt-btn primary" data-w-send>' + (to.charAt(0) === '#' ? 'Post to ' : 'Send to ') + esc(to) + '</button>') + (wrapped ? '<span class="vw-ok">✓ In your Friday wrap</span>' : '<button type="button" class="vt-btn" data-w-wrap>Add to Friday wrap</button>') + '</div></section>';
  }
  /* Slack-style "who's here" card: stacked square avatars + Mojo, title, who-sees-it line, split action */
  var JC_COL = ['#7c5cc4', '#2f7d6d', '#b4581a', '#3d6fb4', '#a23b6b', '#5d6b2f'];
  function jcAv(p, k) { return '<span class="vjc-av" style="background:' + avColor(p.name) + ';z-index:' + (10 - k) + '">' + esc(initials(p.name)) + '</span>'; }
  function whoLine(ppl, verb) { var n = ppl.map(function (p) { return first(p.name); }); return (n.length <= 2 ? n.join(' and ') : n.slice(0, 2).join(', ') + ' and ' + (n.length - 2) + ' more ' + (n.length - 2 === 1 ? 'person' : 'people')) + ' ' + verb + '.'; }
  function joinCard(ppl, title, sub, actions, cls) {
    return '<div class="vjc' + (cls ? ' ' + cls : '') + '"><div class="vjc-m"><div class="vjc-avs">' + ppl.slice(0, 3).map(jcAv).join('') + '<span class="vjc-av mojo" style="z-index:1">M</span></div><b class="vjc-t">' + title + '</b><small class="vjc-s">' + sub + '</small></div>' + (actions ? '<div class="vjc-a">' + actions + '</div>' : '') + '</div>';
  }
  var HAND_GO = { paid: ['#w/campaigns/build', 'Open Build'], demand: ['#w/campaigns/build', 'Open Build'], content: ['#w/content/build', 'Open Content'], web: ['#w/aeo/build', 'Open AEO'], ops: ['#w/ops', 'Open Ops'], cmo: ['#plan', 'Open Home'] };
  /* After a decision: who has it now, and where to watch it move */
  function handLine(d) {
    if (!d) return '';
    if (!d.handoff) return '<p class="vb-hand"><span class="vops-mojo vb-hand-m">M</span><span><b>Mojo is on it.</b> You’ll see the result in your feed.</span></p>';
    var to = holderFor(d.handoff.seat, d.initiative), g = HAND_GO[d.handoff.seat] || ['#feed', 'Open feed'], mineNext = to && to.id === me().id;
    return '<p class="vb-hand">' + (to ? av(to, 'xs') : '') + '<span><b>' + (mineNext ? 'Next one is yours:' : 'Handed to ' + esc(first(to ? to.name : 'Mojo')) + ':') + '</b> ' + esc(d.handoff.text) + '.</span><a href="' + HOME + g[0] + '">' + g[1] + ' →</a></p>';
  }
  /* CMO home: did sales take what marketing sent? */
  function salesLoopStrip() {
    var t = [0, 0, 0, 0, 0]; initiatives().forEach(function (i) { var c = iniCounts(i.id); if (c) c.forEach(function (v, k) { t[k] += +v || 0; }); });
    if (!t[2]) return ''; var back = t[2] - t[3], rej = back > 0 ? Math.max(1, Math.round(back * .6)) : 0, rec = Math.max(0, back - rej), pct = Math.round(t[3] / t[2] * 100);
    return '<a class="vp-loop" href="' + HOME + '#w/pipeline/path?top=1"><span class="vp-l">Handoffs to sales this quarter</span><span class="vp-loop-n"><b>' + pct + '%</b> accepted</span><span class="vp-loop-s">' + t[2] + ' sent · ' + t[3] + ' accepted · ' + rej + ' rejected · ' + rec + ' recycled to nurture · ' + t[4] + ' became opportunities</span><em>See why →</em></a>';
  }

  /* ---------- CMO home: Maya's day. The one call only she can make on top, then what her day holds. ---------- */
  function cmoDay(b, d, n) {
    var open = d && isOpen(d), h = '';
    h += '<section class="vmd-call' + (open ? '' : ' done') + '">' + (open ? '<span class="vp-l">The one call only you can make</span><h2 class="vb-h">' + esc(d.title) + '</h2><p class="vb-why">' + esc(b.rec[1]) + ' ' + esc((DQ[d.id] || [])[4] ? 'Expected: ' + DQ[d.id][4].charAt(0).toLowerCase() + DQ[d.id][4].slice(1) + '.' : '') + '</p>' + dqHtml(d) + '<div class="vmd-acts">' + (d.options || []).map(function (o, k) { return '<button type="button" class="' + (k ? 'vmd-alt' : 'vt-btn primary') + '" data-md-pick="' + k + '">' + esc(o) + '</button>'; }).join('') + '<button type="button" class="vmd-alt" data-v-dec="' + d.id + '">See the evidence →</button></div><p class="vmd-who">Finance (Rob) co-signs anything over $50k. Mojo asks him in Slack the moment you approve.</p>' : '<span class="vp-l">The one call only you can make</span><h2 class="vb-h">' + I.check + 'You decided: ' + esc(d ? d.options[(S.picks || {})[d.id] || 0].replace(/^Approve /, '') : '') + ' more for healthcare</h2><p class="vb-why">Mojo asked Rob in Finance to co-sign and will split the money across LinkedIn, Demandbase and a CTV test inside your limits.</p>') + '</section>';
    var day = [['10:00', 'Pipeline review with Dana Whitfield, VP Sales', 'Mojo prepared one shared revenue view for both of you: pipeline, handoffs accepted, and what sales sent back.', '#reports/attribution', 'Open the shared view'],
      ['Thu', 'Board update', 'The headline, chart and three bullets are drafted, with every number linked to its source.', '#reports/board', 'Review the draft'],
      ['Fri', S.wrapPosted ? 'Revenue update sent' : 'Revenue update to sales leadership', S.wrapPosted ? 'Dana and the sales leaders have it. Their replies come back to Mojo.' : 'Drafted from the week, with what sales told us and what changes next.', '', S.wrapPosted ? 'View it' : 'Review and send']];
    h += '<section class="vmd-day"><span class="vp-l">Your day</span>' + day.map(function (x) { return '<div class="vmd-r"><span class="vmd-t">' + x[0] + '</span><div><b>' + esc(x[1]) + '</b><p>' + esc(x[2]) + '</p></div>' + (x[3] ? '<a href="' + HOME + x[3] + '">' + x[4] + ' →</a>' : '<button type="button" class="vmd-link" data-v-wrap>' + x[4] + ' →</button>') + '</div>'; }).join('') + '</section>';
    h += '<a class="vp-card vp-num vmd-num" href="' + HOME + n.href + '"><span class="vp-l">' + esc(n.label) + '</span><span class="vp-num-v"><b>' + esc(n.val) + '</b><small>' + esc(n.of) + '</small></span>' + (n.pct != null ? '<span class="vb-num-bar"><i style="width:' + Math.min(100, n.pct * 100) + '%"></i></span>' : '') + '<span class="vmd-note">' + esc(n.note || '') + '</span></a>';
    return '<div class="vmd">' + h + '</div>' + salesLoopStrip();
  }
  function briefBlock() {
    var L = lens(), b = (D.brief || {})[L]; if (!b) return '';
    var d = decision(b.rec[2]), done = d && !isOpen(d), mineDec = d && mine(d), n = myNumber();
    var h = '<div class="vp-top"><header class="vp-kick"><h1>' + esc(greeting()) + ', ' + esc(first(me().name)) + '</h1><span>Your brief for the ' + esc(D.brief.week.replace('Week', 'week')) + ' · <button type="button" class="v-briefsend" data-v-briefsend>' + (S.briefCh === 'email' ? 'Emailed to you Mondays' : S.briefCh === 'off' ? 'Get it on Mondays' : 'Sent to you in Slack Mondays') + '</button></span>' + periodBtn() + '</header>' + periodNote();
    var team = people().filter(function (p) { return p.id !== me().id; });
    if (L === 'cmo') return h + cmoDay(b, d, n) + '</div>';
    h += S.wrapPosted ? joinCard(team, 'Friday wrap sent to the CMO and sales leadership', whoLine(team, team.length === 1 ? 'has seen it' : 'have seen it') + ' Replies show up here.', '<button type="button" class="vjc-btn ghost" data-v-wrap>View it</button>', 'done') : joinCard(team, 'Send your Friday wrap to the CMO and sales leadership', whoLine(team, team.length === 1 ? 'will see it' : 'will see it') + ' Mojo drafted it, leading with your win: ' + esc(WINS[L][0].replace(/^Your /, 'your ').replace(/^You /, 'you ')) + '.', '<span class="vjc-split"><button type="button" class="vjc-btn" data-v-wrap>Review and post</button><button type="button" class="vjc-btn vjc-caret" data-wrap-more aria-label="More ways to share"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></button></span>');
    h += '<div class="vp-grid">';
    h += '<section class="vp-card vp-big"><span class="vp-l">The big thing this week</span>';
    if (done) { h += '<h2 class="vb-h">' + I.check + 'You’ve handled the big one this week.</h2><p class="vb-why"><b>Done:</b> ' + esc(b.rec[0]) + '.</p>'; h += handLine(d); }
    else h += '<h2 class="vb-h">' + esc(b.head || b.rec[0]) + '</h2><p class="vb-why"><b>Why it matters:</b> ' + esc(b.rec[1]) + '</p>' + (d ? '<button type="button" class="vb-go" data-v-dec="' + d.id + '">' + (mineDec ? esc(b.rec[0]) : 'See it, and nudge ' + esc(first(routeTo(d.seat, d.initiative).name))) + ' →</button>' : b.rec[3] ? '<a class="vb-go" href="' + HOME + b.rec[3] + '">' + esc(b.rec[0]) + ' →</a>' : '');
    h += '<details class="vp-lw"><summary><span>What happened last week</span><em>' + b.last.length + ' updates</em><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></summary><ul>' + b.last.map(function (x, k) { return '<li><span class="vb-tag">' + esc((b.tags || [])[k] || '') + '</span><span class="vp-lw-t">' + esc(x) + '</span></li>'; }).join('') + '</ul></details></section>';
    h += '<a class="vp-card vp-num" href="' + HOME + n.href + '"><span class="vp-l">' + esc(n.label) + '</span><span class="vp-num-v"><b>' + esc(n.val) + '</b><small>' + esc(n.of) + '</small></span>' + (n.pct != null ? '<span class="vb-num-bar"><i style="width:' + Math.min(100, n.pct * 100) + '%"></i></span>' : '') + '<span class="vp-num-f">' + (n.pace != null ? '<em class="' + (n.pace >= 95 ? 'ok' : 'warn') + '">' + n.pace + '% of pace</em>' : n.delta ? '<em class="ok">' + esc(n.delta) + '</em>' : '') + bspark(n.spark, n.down) + '</span><span class="vp-num-n">' + esc(n.note) + '</span></a>';
    h += '</div>' + (L === 'cmo' ? salesLoopStrip() : '') + '</div>';
    return h;
  }
  function wrapText() {
    var L = lens(), b = D.brief[L], g = D.goal, gm = goalModel();
    var decided = Object.keys(S.resolved).map(decision).filter(Boolean).map(function (d) { return '• ' + d.title.replace(/\.$/, ''); });
    var behind = initiatives().filter(function (i) { return i.metric.pace != null && i.metric.pace < 90; }).map(function (i) { return '• ' + i.name + ' is at ' + i.metric.pace + '% of pace'; });
    var next = []; Object.keys(D.touches || {}).forEach(function (iid) { (D.touches[iid] || []).forEach(function (l) { l.items.forEach(function (it) { var t = day(it[0]); if (t > TODAY && t <= TODAY + 9 * 864e5) next.push([t, '• ' + fmtDate(it[0]) + ': ' + it[1] + ' (' + initiative(iid).name + ')']); }); }); });
    next.sort(function (a, b2) { return a[0] - b2[0]; });
    return 'Revenue update for marketing and sales, ' + D.brief.week.replace('Week', 'week') + '\n\nPipeline: $' + g.now + 'M of the $' + g.target + 'M Q1 goal, ' + g.pace + '% of pace. On track to finish near $' + (Math.round(gm.proj * 10) / 10) + 'M.\n\nWhat moved\n' + '• ' + WINS[L][0] + '\n' + b.last.map(function (x) { return '• ' + x; }).join('\n') + '\n\nDecided this week\n' + (decided.length ? decided.join('\n') : '• Nothing yet') + '\n\nWatching\n' + (behind.length ? behind.join('\n') : '• Nothing behind pace') + '\n\nWhat sales told us\n' + fbRows().slice(0, 3).map(function (f) { return '• ' + f.who + ' on ' + f.acct + ': “' + f.said + '” → ' + f.change; }).join('\n') + '\n\nComing up\n' + next.slice(0, 4).map(function (x) { return x[1]; }).join('\n');
  }
  function wrapHtml(t) {
    var blocks = t.replace(/\r/g, '').split(/\n\s*\n/), g = D.goal, h = '';
    var title = (blocks.shift() || '').split('\n')[0];
    h += '<header class="vw-h"><span class="vw-av">M</span><div><b>' + esc(title.replace(/,.*$/, '')) + '</b><small>' + esc((title.split(',')[1] || '').trim().replace(/^w/, 'W')) + ' · from ' + esc(me().name) + '</small></div></header>';
    blocks.forEach(function (bk) {
      var lines = bk.split('\n').filter(function (x) { return x.trim(); }); if (!lines.length) return;
      if (/^Pipeline:/i.test(lines[0])) {
        var pct = Math.min(100, Math.round(g.now / g.target * 100));
        h += '<section class="vw-goal"><div class="vw-goal-n"><b>$' + g.now + 'M</b><span>of $' + g.target + 'M Q1 goal</span><em class="' + (g.pace >= 95 ? 'ok' : 'warn') + '">' + g.pace + '% of pace</em></div><div class="vw-bar"><i style="width:' + pct + '%"></i></div><p>' + esc(lines.join(' ').replace(/^Pipeline:\s*/i, '').replace(/^.*?of pace\.\s*/i, '')) + '</p></section>';
        return;
      }
      var head = /^[•\-]/.test(lines[0]) ? '' : lines.shift(), key = head.toLowerCase();
      var cls = /decided/.test(key) ? 'done' : /watch/.test(key) ? 'watch' : /next|coming/.test(key) ? 'next' : 'moved', lastD = '';
      h += '<section class="vw-sec vw-' + cls + '">' + (head ? '<h4>' + esc(head) + '</h4>' : '') + '<ul>' + lines.map(function (l) {
        var x = l.replace(/^[•\-]\s*/, ''), empty = /^nothing/i.test(x);
        if (cls === 'next') { var m = x.match(/^([A-Z][a-z]{2} \d{1,2}):\s*(.*?)(?:\s*\(([^)]+)\))?$/); if (m) { var sd = m[1] === lastD; lastD = m[1]; return '<li' + (sd ? ' class="vw-same"' : '') + '><span class="vw-d">' + (sd ? '' : esc(m[1])) + '</span><span>' + esc(m[2]) + (m[3] ? '<small>' + esc(m[3]) + '</small>' : '') + '</span></li>'; } }
        return '<li' + (empty ? ' class="vw-none"' : '') + '><span>' + esc(x) + '</span></li>';
      }).join('') + '</ul></section>';
    });
    return h;
  }
  function wrapPop(anchor, text, posted) {
    var t = text || wrapText();
    openPop(anchor, '<div class="vn-popl v-wrap"><div class="vw-top"><div><b>Friday wrap</b><p>' + (posted ? 'Sent to the CMO and sales leadership in #revenue on ' + esc(posted) + '.' : 'Mojo drafted this from the week. It goes to the CMO and sales leadership as one shared revenue view.') + '</p></div>' + (posted ? '' : '<button type="button" class="vw-edit" data-wrap-edit>Edit</button>') + '</div><div class="vw-card">' + wrapHtml(t) + '</div><textarea class="v-wrap-t" rows="18" hidden>' + esc(t) + '</textarea><div class="v-wrap-a">' + (posted ? '' : '<button type="button" class="vt-btn primary" data-wrap-post>Send to CMO and sales leadership</button>') + '<button type="button" class="vt-btn" data-wrap-copy>Copy</button>' + (posted ? '' : '<a class="vw-hist" href="' + HOME + '#reports/wraps">Past wraps →</a>') + '</div></div>', 520);
    var ta = $('.vg-pop .v-wrap-t'), card = $('.vg-pop .vw-card'), eb = $('.vg-pop [data-wrap-edit]');
    if (eb) eb.addEventListener('click', function () {
      var editing = !ta.hidden;
      if (editing) { card.innerHTML = wrapHtml(ta.value); ta.hidden = true; card.hidden = false; eb.textContent = 'Edit'; }
      else { ta.hidden = false; card.hidden = true; eb.textContent = 'Preview'; ta.focus(); }
    });
    $('.vg-pop [data-wrap-copy]').addEventListener('click', function (e) { try { navigator.clipboard.writeText(ta.value); } catch (x) {} e.currentTarget.textContent = 'Copied'; });
    if ($('.vg-pop [data-wrap-post]')) $('.vg-pop [data-wrap-post]').addEventListener('click', function () { closePop(true); S.wrapPosted = 1; save(); if (route().page === 'plan') renderPlan(); chatSay('Sent your Friday wrap to the CMO and sales leadership in <b>#revenue</b>. Their replies come back to Mojo and show up on the plan.'); });
  }
  function queueTile() {
    var q = queueItems(), sum = queueSummary(q), wait = requests(function (r) { return rqFrom(r).id === me().id; }).length;
    var row = function (x) { var t = x.d ? x.d.title : x.r.title, k = QKINDS[x.kind][0], ini = initiative(x.d ? x.d.initiative : x.r.initiative), sub = x.d ? (ini ? ini.name : '') + (x.d.type ? ' · ' + x.d.type : '') : 'From ' + first(rqFrom(x.r).name) + ' · ' + dueText(rqDue(x.r)); return (x.d ? '<button type="button" class="v-qrow v-qrow2" data-v-dec="' + x.d.id + '">' : '<a class="v-qrow v-qrow2" href="' + HOME + '#feed">') + '<span class="v-qdot" style="background:' + (ini ? hue(ini.id) : '#a58ce8') + '"></span><span class="v-qmain"><span class="v-qt">' + esc(t.replace(/\.$/, '')) + '</span><small>' + esc(sub) + '</small></span><span class="v-qm">' + mins(x.mins) + '</span><span class="v-qgo">' + k + ' →</span>' + (x.d ? '</button>' : '</a>'); };
    var total = q.reduce(function (a, x) { return a + (x.mins || 0); }, 0);
    return '<section class="v-tile vt-quiet"><div class="vt-head"><span class="v-tile-k">Your feed</span>' + (q.length ? '<span class="vt-meta">' + q.length + (q.length === 1 ? ' item' : ' items') + (total ? ' · about ' + mins(total) : '') + '</span>' : '') + '</div>' + (q.length ? '<div class="v-qrows">' + q.slice(0, 4).map(row).join('') + '</div>' : '<p class="v-calm">You’re clear.' + (nextDue() ? ' Next: ' + esc(nextDue()) + '.' : '') + '</p>') + '<p class="v-tile-foot"><a class="v-tile-link" href="' + HOME + '#feed">Open your feed →</a>' + (wait ? '<a class="v-tile-link quiet" href="' + HOME + '#feed/waiting">' + wait + ' waiting on others</a>' : '') + '</p></section>';
  }
  function dueTile() {
    var list = requests(function (r) { return rqTo(r).id === me().id; }).sort(function (a, b) { return day(rqDue(a)) - day(rqDue(b)); });
    return '<section class="v-tile"><span class="v-tile-k">Due from you</span>' + (list.length ? '<div class="v-block">' + list.slice(0, 4).map(function (r) { var f = rqFrom(r), dd = rqDue(r); return '<a class="v-block-r v-due-r" href="' + HOME + '#feed">' + av(f, 'xs') + '<span><b>' + esc(r.title) + '</b><small>For ' + esc(first(f.name)) + ' · ' + esc(initiative(r.initiative).name) + '</small></span><em class="v-due' + (day(dd) < TODAY ? ' late' : day(dd) - TODAY <= 864e5 ? ' soon' : '') + '">' + esc(dueText(dd).replace('due ', '')) + '</em></a>'; }).join('') + '</div>' : '<p class="v-calm">Nothing due from you this week.</p>') + '</section>';
  }
  function fundTile() {
    var f = (D.pipelineMix || {}).fund || [];
    return '<section class="v-tile"><span class="v-tile-k">What to fund next</span><ol class="v-fund">' + f.map(function (x) { var d = x[3] ? decision(x[3]) : null; return '<li><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small>' + (d && isOpen(d) ? '<button type="button" class="v-tile-link" data-v-dec="' + d.id + '">Decide →</button>' : '') + '</li>'; }).join('') + '</ol><p class="v-tile-foot"><a class="v-tile-link" href="' + HOME + '#w/pipeline">Pipeline →</a></p></section>';
  }
  function cworkTile() {
    var all = allAssets(), c = { working: 0, watch: 0, not: 0 }; all.forEach(function (a) { if (a.p && c[a.p[9]] != null) c[a.p[9]]++; });
    var bad = all.filter(function (a) { return a.p && a.p[9] === 'not'; });
    return '<section class="v-tile"><span class="v-tile-k">What’s working</span><div class="v-cw"><span class="ok"><b>' + c.working + '</b>working</span><span class="warn"><b>' + c.watch + '</b>to watch</span><span class="bad"><b>' + c.not + '</b>not working</span></div><div class="v-block">' + bad.slice(0, 3).map(function (a) { return '<a class="v-block-r" href="' + HOME + '#w/content?go=' + a.key + '"><span class="v-nav-dot" style="background:' + hue(a.i.id) + '"></span><span><b>' + esc(a.it.name) + '</b><small>' + esc(a.p[11]) + '</small></span></a>'; }).join('') + '</div><p class="v-tile-foot"><a class="v-tile-link" href="' + HOME + '#w/content">Content performance →</a></p></section>';
  }
  var LVL = { datahealth: 'now', accounts: 'now', queue: 'now', needs: 'now', blockers: 'now', handoffs: 'now', risks: 'week', spend: 'week', goingout: 'week', due: 'week', assets: 'week', assetboard: 'week', questions: 'week', goal: 'quarter', eff: 'quarter', fund: 'quarter', myinits: 'quarter', channels: 'quarter', messages: 'quarter', cwork: 'quarter', aishare: 'quarter', engines: 'quarter', plan: 'quarter', system: 'quarter' };
  var LEVELS = [['now', 'Now', 'What needs you today'], ['week', 'This week', 'What goes out and what’s due'], ['quarter', 'This quarter', 'Progress and the bigger calls']];
  var MODS = {
    datahealth: { label: 'Data health', note: 'Sync, duplicates and email health', lens: 'ops', html: function () { return opsTile(); } },
    goal: { label: 'On track?', note: 'Pipeline vs pace, projected finish', size: 'big', lens: 'cmo', html: function () { return goalTile(true); } },
    eff: { label: 'Pipeline per $1 of media', note: 'Efficiency by initiative', lens: 'cmo', html: function () { return cmoTiles().split(SEPX)[1]; } },
    risks: { label: 'Risks', note: 'Behind pace, missed handoffs', lens: 'cmo', html: function () { return cmoTiles().split(SEPX)[2]; } },
    needs: { label: 'Needs you', note: 'Your open decisions', html: function () { return needsTile(); } },
    blockers: { label: 'Waiting on people', note: 'Open decisions by teammate', html: function () { return blockersTile(); } },
    myinits: { label: 'Your initiatives', note: 'Progress on what you own', lens: 'demand', html: function () { return demandTiles().split(SEPX)[0]; } },
    accounts: { label: 'Accounts to go after', note: 'Ranked by intent and engagement', lens: 'demand', html: function () { return accountsTile(); } },
    handoffs: { label: 'Handoffs to sales', note: 'On-time rate per handoff', lens: 'demand', html: function () { return demandTiles().split(SEPX)[1]; } },
    goingout: { label: 'What reaches buyers next', note: 'Every touch, next 3 weeks', size: 'full', lens: 'demand', html: function () { return goingOut(); } },
    spend: { label: 'Spend pacing', note: 'Spent vs budget vs quarter', lens: 'paid', html: function () { return paidTiles().split(SEPX)[0]; } },
    channels: { label: 'Spend and cost per opp', note: 'By channel', lens: 'paid', html: function () { return paidTiles().split(SEPX)[1]; } },
    assets: { label: 'Assets in flight', note: 'By status', lens: 'content', html: function () { return contentTiles()[0].split(SEPX)[0]; } },
    messages: { label: 'Lead messages', note: 'One per initiative', lens: 'content', html: function () { return contentTiles()[0].split(SEPX)[1]; } },
    assetboard: { label: 'Asset board', note: 'Thumbnails of everything in flight', size: 'full', lens: 'content', html: function () { return contentTiles()[1]; } },
    aishare: { label: 'Share of AI answers', note: 'By initiative', lens: 'web', html: function () { return webTiles()[0].split(SEPX)[0]; } },
    engines: { label: 'AI answers by engine', note: 'ChatGPT, Perplexity, Gemini', lens: 'web', html: function () { return webTiles()[0].split(SEPX)[1]; } },
    questions: { label: 'Buyer questions to win', note: 'Every tracked question', size: 'full', lens: 'web', html: function () { return webTiles()[1]; } },
    plan: { label: 'Initiatives', note: 'Overview, timeline or grid', size: 'full', html: function () { return gantt(null); } },
    queue: { label: 'Your feed', note: 'Decide, do and review, with time', html: function () { return queueTile(); } },
    due: { label: 'Due from you', note: 'Requests from teammates, by date', html: function () { return dueTile(); } },
    fund: { label: 'What to fund next', note: 'Mojo’s funding calls', lens: 'cmo', html: function () { return fundTile(); } },
    cwork: { label: 'What’s working', note: 'Content verdicts and what to fix', lens: 'content', html: function () { return cworkTile(); } },
    system: { label: 'How it all fits together', note: 'The six areas as one flow, and the bottleneck', size: 'full', html: function () { return '<section class="v-tile vsys-tile"><span class="v-tile-k">How it all fits together <a class="v-tile-link" href="' + HOME + '#system">Big picture →</a></span>' + systemFlow(true) + '</section>'; } }
  };
  var HOME_DEFAULT = { ops: ['queue', 'datahealth', 'handoffs', 'system', 'plan'], cmo: ['queue', 'blockers', 'risks', 'spend', 'system', 'goal', 'fund', 'plan'], demand: ['queue', 'accounts', 'handoffs', 'goingout', 'system', 'myinits', 'plan'], paid: ['queue', 'spend', 'due', 'channels', 'plan'], content: ['queue', 'due', 'assetboard', 'cwork', 'messages'], web: ['queue', 'due', 'questions', 'aishare', 'engines'] };
  function homeList() { var L = lens(); S.home = S.home || {}; return (S.home[L] || HOME_DEFAULT[L]).filter(function (k, n, arr) { return MODS[k] && arr.indexOf(k) === n; }); }
  function setHome(list) { S.home = S.home || {}; S.home[lens()] = list; save(); renderPlan(); }
  function renderPlan() {
    $('.wtitle').innerHTML = zoomBar([['Q1 2027', null, 'Home']]);
    document.title = 'Home · Mojo';
    setTabs([[HOME + '#plan', 'plan', 'This week'], [HOME + '#system', 'system', 'Big picture']], 'plan', '<button type="button" class="v-custom" data-v-custom>' + I.layout + 'Customize homepage</button><button type="button" class="mojo-create-cta aud-create-cta" onclick="location.hash=\'#new\'">' + I.plus + 'New initiative</button>');
    var L = lens(), info = LENSES[L];
    var h = briefBlock() + learnHome();
    var grid = [], list = homeList();
    var flush = function () { if (grid.length) { h += '<div class="v-home-grid">' + grid.join('') + '</div>'; grid = []; } };
    LEVELS.forEach(function (lv) {
      var mods = list.filter(function (k) { return (LVL[k] || 'quarter') === lv[0]; }); if (!mods.length) return;
      var shut = lv[0] !== 'now' && !(S.lvlOpen || {})[lv[0]];
      h += '<div class="v-lvl' + (shut ? ' v-lvl-shut' : '') + '" data-lvl="' + lv[0] + '"><button type="button" class="v-lvl-h" data-lvl-t="' + lv[0] + '"' + (lv[0] === 'now' ? ' disabled' : ' aria-expanded="' + !shut + '"') + '><span class="v-lvl-tt"><b>' + lv[1] + '</b><small>' + lv[2] + '</small></span>' + (lv[0] !== 'now' ? '<span class="v-lvl-stats">' + lvlStats(lv[0]) + '</span><span class="v-lvl-chev" aria-label="' + (shut ? 'Show' : 'Hide') + '"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>' : '') + '</button>';
      mods.forEach(function (k) {
        var m = MODS[k], html = m.html() || '';
        if (m.size === 'full') { flush(); h += '<div class="v-mod-full" data-mod="' + k + '">' + html + '</div>'; }
        else grid.push('<div class="v-mod' + (m.size === 'big' ? ' s-big' : '') + '" data-mod="' + k + '">' + html + '</div>');
      });
      flush(); h += '</div>';
    });
    if (!homeList().length) h += '<div class="aud-feed-empty"><strong>Your homepage is empty.</strong><p>Use Customize homepage to add sections.</p></div>';
    if (S.fr) h = frStrip() + (S.fr.stage < 2 ? frPreview() : '<div class="v-fr-body s' + S.fr.stage + ' n' + ((S.fr.done || []).length) + '">' + h + '</div>');
    $('#v-root').innerHTML = h; wirePeriod($('#v-root')); wireFr($('#v-root')); frLight(); frCount($('#v-root'));
    $$('[data-v-dec]').forEach(function (b) { b.addEventListener('click', function () { openDecisionPop(b, b.getAttribute('data-v-dec')); }); });
    $$('[data-md-pick]').forEach(function (b) { b.addEventListener('click', function () { var d = decision((D.brief.cmo || {}).rec[2]); if (!d) return; S.picks[d.id] = +b.getAttribute('data-md-pick'); S.resolved[d.id] = Date.now(); save(); vToast('<b>' + esc(d.options[S.picks[d.id]]) + '.</b> Mojo asked Rob in Finance to co-sign, then splits it inside your limits. <a href="' + HOME + '#w/ops/activity">See it in Activity →</a>'); renderPlan(); renderNav(); }); });
    var cb = $('[data-v-custom]'); if (cb) cb.addEventListener('click', function (e) { customizePop(e.currentTarget); });
    $$('[data-v-wrap]').forEach(function (wb) { wb.addEventListener('click', function (e) { wrapPop(e.currentTarget); }); });
    var wm = $('[data-wrap-more]'); if (wm) wm.addEventListener('click', function () { openPop(wm, '<div class="vn-popl vr-pop"><button type="button" class="vr-menu" data-wm="copy">Copy the text</button><button type="button" class="vr-menu" data-wm="dg">Post to #demand-gen instead</button><button type="button" class="vr-menu" data-wm="dm">Send to ' + esc(lens() === 'cmo' ? 'the exec team' : first(routeTo('cmo').name)) + ' only</button></div>', 260); $$('.vg-pop [data-wm]').forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-wm'); if (k === 'copy') { try { navigator.clipboard.writeText(wrapText()); } catch (x) {} b.textContent = 'Copied'; return; } closePop(true); S.wrapPosted = 1; save(); renderPlan(); chatSay(k === 'dg' ? 'Posted your Friday wrap to <b>#demand-gen</b>.' : 'Sent your Friday wrap as a direct message.'); }); }); });
    var wsd = $('[data-w-send]'); if (wsd) wsd.addEventListener('click', function () { S.winSent = S.winSent || {}; S.winSent[lens()] = 1; save(); renderPlan(); var bo = routeTo('cmo'); chatSay('Shared your win with ' + esc(lens() === 'cmo' ? 'the exec team' : bo.id === me().id ? '#marketing' : first(bo.name)) + ' in Slack, with the numbers and a link.'); });
    var wwp = $('[data-w-wrap]'); if (wwp) wwp.addEventListener('click', function () { S.winWrap = S.winWrap || {}; S.winWrap[lens()] = 1; save(); renderPlan(); });
    $$('[data-nudge]').forEach(function (b) { b.addEventListener('click', function () { var p = person(b.getAttribute('data-nudge')); b.textContent = 'Nudged'; b.disabled = true; chatSay('I nudged <b>' + esc(first(p.name)) + '</b> in Slack with a link to their decisions.'); }); });
    $$('[data-lvl-t]').forEach(function (b) { if (b.disabled) return; b.addEventListener('click', function () { var k = b.getAttribute('data-lvl-t'); S.lvlOpen = S.lvlOpen || {}; S.lvlOpen[k] = !S.lvlOpen[k]; save(); renderPlan(); }); });
    wireGantt($('#v-root')); wireIniZoom();
  }
  function lvlStats(k) {
    var g = D.goal, gm = goalModel(), inits = initiatives(), behind = inits.filter(function (i) { return i.metric.pace != null && i.metric.pace < 90; });
    var st = function (v, l, cls) { return '<span class="v-lst' + (cls ? ' ' + cls : '') + '"><b>' + v + '</b><small>' + l + '</small></span>'; };
    if (k === 'week') {
      var t = weekTouches(TODAY, TODAY + 6 * 864e5), sp = 0, tot = 0; inits.forEach(function (i) { var m = assetsFor(i.id).media; if (m) { sp += m.budget.spent; tot += m.budget.total; } });
      var ahead = Math.round((sp / tot - gm.f) * 100);
      return st(t, 'touches go out') + st(behind.length, behind.length === 1 ? 'initiative behind' : 'initiatives behind', behind.length ? 'warn' : '') + (ahead > 10 ? '<span class="v-lst warn" title="' + Math.round(sp / tot * 100) + '% of the media budget is spent, but only ' + Math.round(gm.f * 100) + '% of the quarter has gone by. At this rate it runs out before the quarter ends."><b>' + Math.round(sp / tot * 100) + '% spent</b><small>with ' + Math.round(gm.f * 100) + '% of the quarter gone</small></span>' : st('On pace', 'budget vs calendar', 'ok'));
    }
    return st('$' + g.now + 'M', 'of $' + g.target + 'M goal') + st(g.pace + '%', 'of pace', g.pace >= 95 ? 'ok' : 'warn') + st(inits.length, 'initiatives');
  }
  function lvlSummary(k) {
    var g = D.goal, gm = goalModel(), inits = initiatives(), behind = inits.filter(function (i) { return i.metric.pace != null && i.metric.pace < 90; });
    if (k === 'week') {
      var t = weekTouches(TODAY, TODAY + 6 * 864e5), sp = 0, tot = 0; inits.forEach(function (i) { var m = assetsFor(i.id).media; if (m) { sp += m.budget.spent; tot += m.budget.total; } });
      var ahead = Math.round((sp / tot - gm.f) * 100);
      return [t + ' touches go out', behind.length ? '<em class="warn">' + behind.length + ' behind pace</em>' : 'nothing behind pace', ahead > 10 ? '<em class="warn">spending ' + ahead + ' points faster than the quarter</em>' : 'spend on pace'].join('<i>·</i>');
    }
    return ['$' + g.now + 'M of $' + g.target + 'M', '<em class="' + (g.pace >= 95 ? 'ok' : 'warn') + '">' + g.pace + '% of pace</em>', inits.length + ' initiatives'].join('<i>·</i>');
  }
  var ASK_MAP = [[/spend|budget|media|paid|channel|cost/i, ['spend', 'channels']], [/ai|aeo|answer|chatgpt|engine/i, ['aishare', 'engines']], [/question/i, ['questions']], [/asset|creative|content|ad\b|ads\b/i, ['assets', 'assetboard']], [/message|angle/i, ['messages']], [/risk|behind|stuck/i, ['risks']], [/handoff|sla|sales/i, ['handoffs']], [/touch|journey|buyer|next|calendar/i, ['goingout']], [/track|goal|pipeline|pace|quarter/i, ['goal']], [/roi|efficien|per \$/i, ['eff']], [/decision|need|me\b/i, ['needs']], [/initiative|plan|roadmap|gantt/i, ['plan']], [/mine|my /i, ['myinits']]];
  function customizePop(anchor) {
    var L = lens();
    var draw = function () {
      var list = homeList(), off = Object.keys(MODS).filter(function (k) { return list.indexOf(k) < 0; });
      var row = function (k, on, n) { var m = MODS[k]; return '<div class="v-cz-row' + (on ? ' on' : '') + '"><label><input type="checkbox" data-cz="' + k + '"' + (on ? ' checked' : '') + '><span><b>' + esc(m.label) + '</b><small>' + esc(m.note) + (m.lens && m.lens !== L ? ' · from ' + esc(LENSES[m.lens].label) : '') + '</small></span></label>' + (on ? '<span class="v-cz-mv"><button type="button" data-czup="' + k + '"' + (n === 0 ? ' disabled' : '') + ' aria-label="Move up">↑</button><button type="button" data-czdn="' + k + '"' + (n === list.length - 1 ? ' disabled' : '') + ' aria-label="Move down">↓</button></span>' : '') + '</div>'; };
      return '<div class="vn-popl v-cz"><b>Customize homepage</b><p>For the ' + esc(LENSES[L].label) + ' view. Only changes your homepage.</p>' +
        '<form class="v-cz-ask"><input type="text" placeholder="Tell Mojo, e.g. “add spend and AI answers”" aria-label="Tell Mojo what to show"><button type="submit">Add</button></form>' +
        '<span class="v-cz-h">On your homepage</span>' + list.map(function (k, n) { return row(k, true, n); }).join('') +
        '<span class="v-cz-h">Add</span>' + off.map(function (k) { return row(k, false); }).join('') +
        '<span class="v-cz-h">Start from a role’s homepage</span><div class="v-cz-presets">' + Object.keys(LENSES).map(function (k) { return '<button type="button" data-czp="' + k + '">' + esc(LENSES[k].label) + '</button>'; }).join('') + '</div></div>';
    };
    openPop(anchor, draw(), 380);
    var pop = $('.vg-pop');
    var rewire = function () {
      $$('[data-cz]', pop).forEach(function (c) { c.addEventListener('change', function () { var k = c.getAttribute('data-cz'), list = homeList().slice(); if (c.checked) list.splice(list.indexOf('plan') > -1 && MODS[k].size !== 'full' ? list.indexOf('plan') : list.length, 0, k); else list = list.filter(function (x) { return x !== k; }); setHome(list); refresh(); }); });
      $$('[data-czup],[data-czdn]', pop).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-czup') || b.getAttribute('data-czdn'), up = b.hasAttribute('data-czup'), list = homeList().slice(), n = list.indexOf(k), m = up ? n - 1 : n + 1; if (m < 0 || m >= list.length) return; list[n] = list[m]; list[m] = k; setHome(list); refresh(); }); });
      $$('[data-czp]', pop).forEach(function (b) { b.addEventListener('click', function () { setHome(HOME_DEFAULT[b.getAttribute('data-czp')].slice()); refresh(); }); });
      $('.v-cz-ask', pop).addEventListener('submit', function (e) { e.preventDefault(); var q = $('input', e.target).value, list = homeList().slice(), added = []; ASK_MAP.forEach(function (r) { if (r[0].test(q)) r[1].forEach(function (k) { if (list.indexOf(k) < 0 && added.indexOf(k) < 0) added.push(k); }); }); if (!added.length) { $('input', e.target).value = ''; $('input', e.target).placeholder = 'Try “spend”, “AI answers”, “risks” or “assets”'; return; } added.forEach(function (k) { list.splice(MODS[k].size === 'full' || list.indexOf('plan') < 0 ? list.length : list.indexOf('plan'), 0, k); }); setHome(list); refresh(); chatSay('Added ' + added.map(function (k) { return '<b>' + esc(MODS[k].label) + '</b>'; }).join(', ') + ' to your homepage.'); });
    };
    var refresh = function () { var keep = pop.scrollTop; pop.innerHTML = '<button type="button" class="vg-pop-x" aria-label="Close">×</button>' + draw(); $('.vg-pop-x', pop).addEventListener('click', function () { closePop(); }); rewire(); pop.scrollTop = keep; };
    rewire();
  }
  /* ---------- Gantt: calm by default, detail on demand ---------- */
  function windowRange() { return S.zoom === 'q' ? [day('2026-11-01'), day('2027-03-31')] : [TODAY - 14 * 864e5, TODAY + 42 * 864e5]; }
  function gantt(only) {
    var range = windowRange(), T0 = range[0], T1 = range[1];
    var x = function (d) { return (Math.max(T0, Math.min(T1, day(d))) - T0) / (T1 - T0) * 100; };
    var inWin = function (a, b) { return day(b) >= T0 && day(a) <= T1; };
    var list = only ? [initiative(only)] : initiatives();
    if (S.mine && !only) list = list.filter(function (i) { return onInitiative(i); });
    if (S.layout === 'grid') S.layout = 'overview';
    var people_ = S.view === 'person' && !only;
    var MENU = { view: [['initiative', 'By initiative'], ['person', 'By person']], mine: [['0', 'Everyone'], ['1', 'Just mine']], layout: [['overview', 'Overview'], ['timeline', 'Timeline'], ['calendar', 'Calendar']], zoom: [['6w', 'Next 6 weeks'], ['q', 'This quarter']] };
    var cur = { view: S.view === 'person' ? 'person' : 'initiative', mine: String(+!!S.mine), layout: S.layout || 'timeline', zoom: S.zoom === 'q' ? 'q' : '6w' };
    var menuBtn = function (k) { var o = MENU[k].filter(function (m) { return m[0] === cur[k]; })[0]; return '<button type="button" class="vg2-menu" data-v-menu="' + k + '">' + esc(o[1]) + I.chev + '</button>'; };
    var h = '<div class="v-gantt-head vg2-head"><h3>' + (only ? 'Plan' : 'Initiatives') + '</h3><div class="vg2-tools">' + (only ? menuBtn('zoom') : menuBtn('view') + menuBtn('mine') + menuBtn('layout') + (S.layout === 'grid' || S.layout === 'overview' || S.layout === 'calendar' ? '' : menuBtn('zoom'))) + '</div></div>';
    if (S.layout === 'grid' && !only) S.layout = 'overview';
    if (S.layout === 'calendar' && !only) return h + calView(list);
    if (S.layout === 'overview' && !only && !people_) return h + overview(list);
    if ((S.layout || 'timeline') === 'timeline' && !only && !people_) return h + '<div data-iz-root>' + iniZoom(list) + '</div>';
    var ticks = [], tx = x(D.timeline.today);
    if (S.zoom === 'q') ticks = [['Nov', '2026-11-01'], ['Dec', '2026-12-01'], ['Jan', '2027-01-01'], ['Feb', '2027-02-01'], ['Mar', '2027-03-01']];
    else { var t = T0 + ((8 - new Date(T0).getUTCDay()) % 7) * 864e5; for (; t < T1; t += 7 * 864e5) ticks.push([new Date(t + 12 * 36e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), new Date(t).toISOString().slice(0, 10)]); }
    var wkW = 7 * 864e5 / (T1 - T0) * 100, wkOff = ticks.length && S.zoom !== 'q' ? x(ticks[0][1]) : 0;
    h += '<div class="vg vg2" style="--wk:' + wkW + '%;--wkoff:' + wkOff + '%"><div class="vg-row vg-head"><div class="vg-label"></div><div class="vg-status"></div><div class="vg-track"><div class="vg-months">' + ticks.map(function (k) { var kx = x(k[1]); return '<span style="left:' + kx + '%"' + (Math.abs(kx - tx) < 5 ? ' class="near"' : '') + '>' + k[0] + '</span>'; }).join('') + '<span class="vg-today-l" style="left:' + tx + '%">Today</span></div></div></div><div class="vg-body"><span class="vg-today" style="--t:' + (tx / 100) + '"></span>';
    var barHtml = function (i, b, n, top) {
      if (!inWin(b[2], b[3])) return '';
      var st = barStatus(b), who = holderFor(b[5], i.id), left = x(b[2]), w = Math.max(1.6, x(b[3]) - left), short = w < 16;
      return '<button type="button" class="vg-bar s-' + st + (short ? ' short' : '') + (left + w > 78 && short ? ' flip' : '') + (day(b[2]) < T0 ? ' clip-l' : '') + (day(b[3]) > T1 ? ' clip-r' : '') + '" style="left:' + left + '%;width:' + w + '%' + (top != null ? ';top:' + top + 'px;margin-top:0' : '') + '" data-v-bar="' + i.id + ':' + n + '" title="' + esc(ws(b[0]).label + ' · ' + b[1] + ' · ' + fmtDate(b[2]) + ' – ' + fmtDate(b[3])) + '">' + av(who, 'xs') + (st === 'decision' ? '<i class="vg2-dot"></i>' : '') + '<span class="lbl">' + esc(b[1]) + '</span></button>';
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
          h += '<div class="vg-row vg-person' + (p.id === me().id ? ' me' : '') + '"><div class="vg-label">' + av(p, 'xs') + '<span class="vg-name"><b>' + esc(p.name) + '</b><small>' + esc(p.seats.map(function (s) { return D.seats[s].name; }).join(' · ')) + ' · ' + (dn ? '<span class="vg2-pace behind">' + dn + (dn === 1 ? ' decision' : ' decisions') + '</span>' : list2.length + ' in progress') + '</small></span></div><div class="vg-status"></div><div class="vg-track" style="height:' + (Math.max(1, lanes.length) * 32 + 14) + 'px">';
          lanes.forEach(function (l, k) { l.items.forEach(function (t2) { h += barHtml(t2[0], t2[1], t2[2], 9 + k * 32); }); });
          h += '</div></div>';
        });
      });
    } else {
      list.forEach(function (i) {
        var open = only ? true : !!S.open[i.id], m = i.metric, owner = routeTo(i.owner, i.id);
        var waiting = []; openDecisions(function (d) { return d.initiative === i.id; }).forEach(function (d) { var p = routeTo(d.seat, d.initiative); if (waiting.indexOf(p) < 0) waiting.push(p); });
        var wtxt = !waiting.length ? '' : waiting.length === 1 ? (waiting[0].id === me().id ? 'Waiting on you' : 'Waiting on ' + first(waiting[0].name)) : 'Waiting on ' + waiting.length + ' people';
        h += '<div class="vg-row vg-group' + (open ? ' open' : '') + '"><div class="vg-label">' + (only ? '' : '<button type="button" class="vg-toggle" data-v-open="' + i.id + '" aria-expanded="' + open + '" aria-label="Show workstreams">' + I.chev + '</button>') + '<span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><span class="vg-name"><a href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a><small>' + esc(metricText(m)) + ' · <span class="vg2-pace ' + paceCls(m.pace) + '">' + paceWord(m.pace) + '</span></small></span>' + (waiting.length ? '<button type="button" class="vg2-wait" data-v-waiting="' + i.id + '" title="' + esc(wtxt) + '">' + waiting.slice(0, 3).map(function (p) { return av(p, 'xs'); }).join('') + '</button>' : '') + '</div>';
        h += '<div class="vg-status"></div>';
        h += '<div class="vg-track">' + (inWin(i.from, i.to) ? '<span class="vg-span ' + paceCls(m.pace) + '" style="left:' + x(i.from) + '%;width:' + (x(i.to) - x(i.from)) + '%"><i style="width:' + pct(m) + '%"></i></span>' : '');
        (i.milestones || []).forEach(function (ms) { var mx = x(ms[0]); if (day(ms[0]) < T0 || day(ms[0]) > T1) return; h += '<span class="vg-ms' + (day(ms[0]) < TODAY ? ' past' : '') + (mx > 82 ? ' r' : '') + '" style="left:' + mx + '%"><b></b><em>' + esc(ms[1]) + ' · ' + fmtDate(ms[0]) + '</em></span>'; });
        h += '</div></div>';
        if (open) NODES.forEach(function (nd) {
          var idx = []; i.bars.forEach(function (b, k) { if (b[0] === nd.id) idx.push(k); });
          if (!idx.length) return;
          var rank = { decision: 0, active: 1, planned: 2, done: 3 };
          var lead = idx.slice().sort(function (a, b) { return rank[barStatus(i.bars[a])] - rank[barStatus(i.bars[b])]; })[0];
          h += '<div class="vg-row vg-ws"><div class="vg-label"><span class="vg-ws-ic">' + I[nd.icon] + '</span><span class="vg2-wsl">' + esc(nd.label) + '</span>' + barWord(i, i.bars[lead], lead) + '</div><div class="vg-status"></div><div class="vg-track">' + idx.map(function (k) { return barHtml(i, i.bars[k], k); }).join('') + '</div></div>';
        });
      });
    }
    h += '</div></div>';
    if (!only) h += '<p class="v-gantt-foot">' + (people_ ? 'Each person’s work in this window.' : 'The darker fill shows progress to the target. Orange dots mark a decision; open a row to see who.') + '</p>';
    return h;
  }
  function health(p) { return p == null ? ['new', 'New'] : p >= 95 ? ['on', 'On track'] : p >= 85 ? ['risk', 'At risk'] : ['off', 'Off track']; }
  var HIC = { on: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m5 8.2 2 2 4-4.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>', risk: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4.8v3.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="11" r=".9" fill="currentColor"/></svg>', off: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m5.6 5.6 4.8 4.8m0-4.8-4.8 4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>', new: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.5 2.5"/></svg>' };
  function ring(pc, color) { var r = 8, c = 2 * Math.PI * r; return '<svg class="vg3-ring" viewBox="0 0 20 20"><circle cx="10" cy="10" r="' + r + '" fill="none" stroke="#eee9f3" stroke-width="2.6"/><circle cx="10" cy="10" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="' + (c * Math.min(100, pc) / 100).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 10 10)"/></svg>'; }
  function cellFig(i, nd) {
    var A = assetsFor(i.id), d = A[nd.key]; if (!d) return '';
    try {
      if (nd.id === 'content') return (d.items || []).length + ' assets';
      if (nd.id === 'campaigns') return (d.programs || []).length + ' campaigns';
      var p = nodeParts(nd.id, d, i); var u = String(p.unit || ''); return String(p.hero).replace(/<[^>]+>/g, '') + (/^[a-z]+$/i.test(u) && u.length <= 9 && !/pipeline/i.test(u) ? ' ' + u : '');
    } catch (e) { return ''; }
  }
  function lastUpdate(i) {
    var t = (D.threads || {})[i.id]; if (!t || !t.length) return null;
    var m = t[t.length - 1], who = m[0] === 'mojo' ? 'Mojo' : first(routeTo(m[0], i.id).name);
    return [who, String(m[1]).replace(/<[^>]+>/g, ''), m[2]];
  }
  function cellViz(i, nd) {
    var d = assetsFor(i.id)[nd.key]; if (!d) return '';
    var bar = function (v, max, tick, tip) { return '<span class="vg3-bar" title="' + esc(tip) + '"><i style="width:' + Math.max(4, Math.min(100, v / max * 100)) + '%"></i>' + (tick != null ? '<em style="left:' + Math.min(100, tick / max * 100) + '%"></em>' : '') + '</span>'; };
    var pips = function (list, tip) { return '<span class="vg3-pips" title="' + esc(tip) + '">' + list.slice(0, 10).map(function (s) { return '<i class="p-' + s + '"></i>'; }).join('') + '</span>'; };
    var num = function (x) { return parseFloat(String(x).replace(/[^0-9.]/g, '')) || 0; };
    try {
      if (nd.id === 'audiences') { var a = num(d.stats[0][0]), b = num(d.stats[1][0]); return bar(b, a, null, d.stats[1][0] + ' of ' + d.stats[0][0] + ' ' + d.stats[1][1]) + '<small class="vg3-vk">' + esc(d.stats[1][0] + ' ' + d.stats[1][1].replace(/ now$/, '')) + '</small>'; }
      if (nd.id === 'content') { var live = d.items.filter(function (x) { return x.status === 'live'; }).length; return pips(d.items.map(function (x) { return x.status; }), live + ' of ' + d.items.length + ' live') + '<small class="vg3-vk">' + live + ' live</small>'; }
      if (nd.id === 'campaigns') { var on = d.programs.filter(function (x) { return x.status === 'live'; }).length; return pips(d.programs.map(function (x) { return x.status; }), on + ' of ' + d.programs.length + ' running') + '<small class="vg3-vk">' + on + ' running</small>'; }
      if (nd.id === 'paid') return bar(d.budget.spent, d.budget.total, null, '$' + d.budget.spent + 'k of $' + d.budget.total + 'k spent') + '<small class="vg3-vk">of $' + d.budget.total + 'k</small>';
      if (nd.id === 'aeo') return bar(d.share, Math.max(d.target, d.share) * 1.15, d.target, d.share + '% now, target ' + d.target + '%') + '<small class="vg3-vk">goal ' + d.target + '%</small>';
      if (nd.id === 'pipeline') { var f = d.funnel, mx = Math.sqrt(f[0][1]); return '<span class="vg3-fun" title="' + esc(f.map(function (x) { return x[0] + ' ' + x[1].toLocaleString(); }).join(' → ')) + '">' + f.map(function (x) { return '<i style="height:' + Math.max(12, Math.sqrt(x[1]) / mx * 100) + '%"></i>'; }).join('') + '</span><small class="vg3-vk">' + f[f.length - 1][1] + ' ' + esc(f[f.length - 1][0].toLowerCase().replace('back in pipeline', 'in pipeline')) + '</small>'; }
    } catch (e) {}
    return '';
  }
  function colTotal(nd, rows) {
    var num = function (x) { return parseFloat(String(x).replace(/[^0-9.]/g, '')) || 0; }, t = 0, t2 = 0, n = 0;
    rows.forEach(function (r) { var d = assetsFor(r.i.id)[nd.key]; if (!d) return; try {
      if (nd.id === 'audiences') t += num(d.stats[0][0]);
      if (nd.id === 'content') { t += d.items.length; t2 += d.items.filter(function (x) { return x.status === 'live'; }).length; }
      if (nd.id === 'campaigns') { t += d.programs.length; t2 += d.programs.filter(function (x) { return x.status === 'live'; }).length; }
      if (nd.id === 'paid') { t += d.budget.spent; t2 += d.budget.total; }
      if (nd.id === 'aeo') t += d.share;
      if (nd.id === 'pipeline') t += num(d.pipeline);
      n++; } catch (e) {}
    });
    if (!n) return '';
    if (nd.id === 'audiences') return t.toLocaleString() + ' <small>accounts</small>';
    if (nd.id === 'content') return t + ' <small>assets · ' + t2 + ' live</small>';
    if (nd.id === 'campaigns') return t + ' <small>campaigns · ' + t2 + ' running</small>';
    if (nd.id === 'paid') return '$' + (Math.round(t * 10) / 10) + 'k <small>of $' + t2 + 'k</small>';
    if (nd.id === 'aeo') return Math.round(t / n) + '% <small>average</small>';
    if (nd.id === 'pipeline') return '$' + (Math.round(t * 10) / 10) + 'M <small>pipeline</small>';
    return '';
  }
  function gridDetail(i) {
    var up = [];
    ((D.touches || {})[i.id] || []).forEach(function (l) { l.items.forEach(function (it) { var t = day(it[0]); if (t >= TODAY - 864e5 && t <= TODAY + 15 * 864e5) up.push([t, it, l]); }); });
    up.sort(function (a, b) { return a[0] - b[0]; });
    var ds = openDecisions(function (d) { return d.initiative === i.id; });
    var lu = lastUpdate(i);
    var h = '<div class="vg3-x"><div><h5>Next two weeks</h5>' + (up.length ? '<ul class="vg3-xl">' + up.slice(0, 5).map(function (u) { var it = u[1]; return '<li><span class="vg3-xd">' + fmtDate(it[0]) + '</span><span><b>' + esc(it[1]) + '</b><small>' + esc(u[2].program) + '</small></span>' + (it[2] ? '<img src="assets/' + it[2] + '" alt="">' : '') + '</li>'; }).join('') + '</ul>' : '<p class="vg3-xe">Nothing going out.</p>') + '</div>';
    h += '<div><h5>Waiting on people</h5>' + (ds.length ? '<ul class="vg3-xl">' + ds.slice(0, 4).map(function (d) { var w = routeTo(d.seat, i.id); return '<li>' + av(w, 'xs') + '<span><b>' + esc(w.id === me().id ? 'You' : first(w.name)) + '</b><small>' + esc(d.title) + '</small></span><button type="button" class="vg3-xb" data-v-pin="' + d.id + '">' + (w.id === me().id ? 'Decide' : 'View') + '</button></li>'; }).join('') + '</ul>' : '<p class="vg3-xe">No one. It’s moving on its own.</p>') + '</div>';
    h += '<div><h5>Latest</h5>' + (lu ? '<p class="vg3-xu"><b>' + esc(lu[0]) + '</b> ' + esc(lu[1]) + '<small>' + esc(lu[2] || '') + '</small></p>' : '') + '<a class="vg3-xo" href="' + HOME + '#i/' + i.id + '">Open initiative →</a></div></div>';
    return h;
  }
  function statusGrid(list) {
    var rank = { decision: 0, active: 1, planned: 2, done: 3 }, gf = S.gf || 'all';
    var cellsFor = function (i) { return NODES.map(function (nd) {
      var idx = []; i.bars.forEach(function (b, k) { if (b[0] === nd.id) idx.push(k); });
      if (!idx.length) return null;
      var lead = idx.slice().sort(function (a, b) { return rank[barStatus(i.bars[a])] - rank[barStatus(i.bars[b])]; })[0];
      var b = i.bars[lead], st = barStatus(b), d = st === 'decision' ? barDecision(b) : null;
      return { nd: nd, b: b, st: st, d: d, who: d ? routeTo(d.seat, i.id) : holderFor(b[5], i.id) };
    }); };
    var rows = list.map(function (i) { return { i: i, cells: cellsFor(i), h: health(i.metric.pace) }; });
    var gs = S.gs || '', srt = { name: function (r) { return r.i.name; }, health: function (r) { return r.i.metric.pace == null ? 999 : r.i.metric.pace; }, due: function (r) { return day(r.i.to); } };
    if (srt[gs]) rows.sort(function (x, y) { var a = srt[gs](x), b = srt[gs](y); return a < b ? -1 : a > b ? 1 : 0; });
    var sh = function (k, label) { return '<button type="button" class="vg3-sort' + (gs === k ? ' on' : '') + '" data-gs="' + k + '">' + label + '<span>' + (gs === k ? '↓' : '↕') + '</span></button>'; };
    S.gx = S.gx || {};
    var nDec = rows.filter(function (r) { return r.cells.some(function (c) { return c && c.d; }); }).length, nRisk = rows.filter(function (r) { return r.h[0] === 'risk' || r.h[0] === 'off'; }).length;
    var shown = rows.filter(function (r) { return gf === 'dec' ? r.cells.some(function (c) { return c && c.d; }) : gf === 'risk' ? (r.h[0] === 'risk' || r.h[0] === 'off') : true; });
    var h = '<div class="vg3-filters">' + [['all', 'All', rows.length], ['dec', 'Waiting on a decision', nDec], ['risk', 'At risk or off track', nRisk]].map(function (f) { return '<button type="button" class="vg3-f' + (gf === f[0] ? ' on' : '') + '" data-gf="' + f[0] + '">' + esc(f[1]) + '<em>' + f[2] + '</em></button>'; }).join('') + '</div>';
    h += '<div class="vgrid vg3"><table><colgroup><col class="c-i"><col class="c-h">' + NODES.map(function () { return '<col>'; }).join('') + '<col class="c-d"></colgroup><thead><tr><th class="vg3-i">' + sh('name', 'Initiative') + '</th><th>' + sh('health', 'Health') + '</th>' + NODES.map(function (nd, k) { return '<th data-col="' + k + '"><a class="vg3-th" href="' + ws(nd.id).href + '" title="Open ' + esc(nd.label) + '">' + I[nd.icon] + esc(nd.label) + '</a></th>'; }).join('') + '<th>' + sh('due', 'Due') + '</th></tr></thead><tbody>';
    shown.forEach(function (r) {
      var i = r.i, m = i.metric, owner = routeTo(i.owner, i.id), up = lastUpdate(i);
      var ex = !!S.gx[i.id];
      h += '<tr class="' + (ex ? 'is-ex' : '') + '"><td class="vg3-i"><div class="vg3-name"><button type="button" class="vg3-chev" data-gx="' + i.id + '" aria-expanded="' + ex + '" aria-label="Show details">' + I.chev + '</button>' + ring(pct(m), hue(i.id)) + '<div><a href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a><small>' + esc(metricText(m)) + '<span class="vg3-own"> · ' + av(owner, 'xs') + ' ' + esc(first(owner.name)) + '</span></small></div></div>' + (up ? '<p class="vg3-up" title="' + esc(up[1]) + '"><b>' + esc(up[0]) + '</b> ' + esc(up[1]) + '</p>' : '') + '</td>';
      h += '<td><span class="vg3-health h-' + r.h[0] + '">' + HIC[r.h[0]] + esc(r.h[1]) + '</span>' + (m.pace != null ? '<small class="vg3-pace">' + m.pace + '% of pace</small>' : '') + '</td>';
      r.cells.forEach(function (c, k) {
        if (!c) { h += '<td data-col="' + k + '"><span class="vg3-none">Not used</span></td>'; return; }
        var fig = cellFig(i, c.nd), lab = c.d ? (c.who.id === me().id ? 'You' : first(c.who.name)) : { done: 'Done', active: 'Running', planned: 'Planned' }[c.st];
        h += '<td data-col="' + k + '"><button type="button" class="vg3-cell s-' + c.st + (c.d && c.who.id === me().id ? ' is-me' : '') + '" data-v-cell="' + i.id + ':' + c.nd.id + ':' + (c.d ? c.d.id : '') + '" title="' + esc(c.b[1] + (c.d ? ' · ' + c.d.title : '')) + '"><b>' + (fig ? esc(fig.split(' ')[0]) + '<small class="vg3-u"> ' + esc(fig.split(' ').slice(1).join(' ')) + '</small>' : esc(c.b[1])) + '</b><span class="vg3-st">' + (c.d ? av(c.who, 'xs') : '<i></i>') + '<span class="vg3-lab">' + esc(lab) + '</span></span><span class="vg3-viz">' + cellViz(i, c.nd) + '</span></button></td>';
      });
      var wk = Math.round((day(i.to) - TODAY) / 6048e5);
      h += '<td class="vg3-due"><b>' + fmtDate(i.to) + '</b><small>' + (wk > 0 ? 'in ' + wk + ' wk' : 'due') + '</small></td></tr>';
      if (ex) h += '<tr class="vg3-xr"><td colspan="' + (NODES.length + 3) + '">' + gridDetail(i) + '</td></tr>';
    });
    if (!shown.length) h += '<tr><td colspan="' + (NODES.length + 3) + '" class="vg3-empty">Nothing here. Every initiative is moving.</td></tr>';
    // monday-style column summary
    h += '</tbody><tfoot><tr><td class="vg3-i">' + shown.length + ' initiative' + (shown.length === 1 ? '' : 's') + '</td><td>' + (function () { var c = { on: 0, risk: 0, off: 0, new: 0 }; shown.forEach(function (r) { c[r.h[0]]++; }); return '<span class="vg3-bat">' + ['on', 'risk', 'off', 'new'].map(function (k) { return c[k] ? '<i class="h-' + k + '" style="flex:' + c[k] + '" title="' + c[k] + ' ' + k + '"></i>' : ''; }).join('') + '</span>'; })() + '</td>' + NODES.map(function (nd, k) {
      var c = { done: 0, active: 0, planned: 0, decision: 0 }; shown.forEach(function (r) { var x = r.cells[k]; if (x) c[x.st]++; });
      return '<td data-col="' + k + '"><a class="vg3-tot" href="' + ws(nd.id).href + '">' + colTotal(nd, shown) + '</a><span class="vg3-bat">' + ['done', 'active', 'planned', 'decision'].map(function (s2) { return c[s2] ? '<i class="s-' + s2 + '" style="flex:' + c[s2] + '"></i>' : ''; }).join('') + '</span>' + (c.decision ? '<small class="vg3-sum">' + c.decision + ' to decide</small>' : '') + '</td>';
    }).join('') + '<td></td></tr></tfoot></table></div><div class="vg-legend"><span><i class="vg3-k s-active"></i>Running</span><span><i class="vg3-k s-decision"></i>Waiting on a decision</span><span><i class="vg3-k s-planned"></i>Planned</span><span><i class="vg3-k s-done"></i>Done</span></div>';
    return h;
  }
  function paceWord(p) { return p == null ? 'New' : p >= 100 ? 'Ahead' : p < 90 ? 'Behind' : 'On pace'; }
  function wireGantt(root) {
    $$('[data-gf]', root).forEach(function (b) { b.addEventListener('click', function () { S.gf = b.getAttribute('data-gf'); save(); render(); }); });
    var tbl = $('.vg3 table', root);
    if (tbl) { tbl.addEventListener('mouseover', function (e) { var td = e.target.closest('[data-col]'); $$('.vg3 .col-hl', root).forEach(function (x) { x.classList.remove('col-hl'); }); if (td) $$('.vg3 [data-col="' + td.getAttribute('data-col') + '"]', root).forEach(function (x) { x.classList.add('col-hl'); }); }); tbl.addEventListener('mouseleave', function () { $$('.vg3 .col-hl', root).forEach(function (x) { x.classList.remove('col-hl'); }); }); }
    $$('[data-cal]', root).forEach(function (b) { b.addEventListener('click', function () { var d = +b.getAttribute('data-cal'), base = new Date(TODAY), y = S.calY != null ? S.calY : base.getUTCFullYear(), mo = S.calM != null ? S.calM : base.getUTCMonth(); if (!d) { S.calY = null; S.calM = null; } else { mo += d; if (mo < 0) { mo = 11; y--; } if (mo > 11) { mo = 0; y++; } S.calY = y; S.calM = mo; } save(); render(); }); });
    $$('[data-calf]', root).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-calf'); S.calF = Object.assign({ touch: 1, ms: 1, due: 1 }, S.calF || {}); S.calF[k] = S.calF[k] ? 0 : 1; save(); render(); }); });
    var calFind = function (key) { var p2 = key.split('|'); return calItems(initiatives()).filter(function (x) { return x.d === p2[0] && x.k === p2[1] && x.t === p2.slice(2).join('|'); })[0]; };
    $$('[data-calit]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var x = calFind(b.getAttribute('data-calit')); if (x) calPop(b, x); }); });
    $$('[data-calday]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var iso = b.getAttribute('data-calday'), its = calItems(initiatives()).filter(function (x) { return x.d === iso; }); openPop(b, '<div class="vcal-daypop"><b>' + fmtDate(iso) + '</b>' + its.map(function (x) { return calChip(x, iso); }).join('') + '</div>', 280); $$('.vg-pop [data-calit]').forEach(function (c) { c.addEventListener('click', function (e2) { e2.stopPropagation(); var x = calFind(c.getAttribute('data-calit')); if (x) calPop(b, x); }); }); }); });
    $$('[data-v-menu]', root).forEach(function (b) { b.addEventListener('click', function () {
      var k = b.getAttribute('data-v-menu'), opts = { view: [['initiative', 'By initiative'], ['person', 'By person']], mine: [['0', 'Everyone'], ['1', 'Just mine']], layout: [['overview', 'Overview', 'One card per initiative'], ['timeline', 'Timeline', 'Bars over time'], ['calendar', 'Calendar', 'What reaches buyers, by day']], zoom: [['6w', 'Next 6 weeks'], ['q', 'This quarter']] }[k];
      var curV = { view: S.view === 'person' ? 'person' : 'initiative', mine: String(+!!S.mine), layout: S.layout || 'timeline', zoom: S.zoom === 'q' ? 'q' : '6w' }[k];
      openPop(b, '<div class="v-fopts">' + opts.map(function (o) { return '<button type="button" class="v-fopt' + (o[0] === curV ? ' on' : '') + '" data-mv="' + o[0] + '"><span>' + esc(o[1]) + (o[2] ? '<small>' + esc(o[2]) + '</small>' : '') + '</span>' + (o[0] === curV ? '<b>✓</b>' : '') + '</button>'; }).join('') + '</div>', 230);
      $$('.vg-pop [data-mv]').forEach(function (o) { o.addEventListener('click', function () { var v = o.getAttribute('data-mv'); closePop(true); if (k === 'view') S.view = v; if (k === 'mine') S.mine = v === '1'; if (k === 'layout') S.layout = v; if (k === 'zoom') S.zoom = v; save(); render(); }); });
    }); });
    $$('[data-v-view]', root).forEach(function (b) { b.addEventListener('click', function () { S.view = b.getAttribute('data-v-view'); save(); render(); }); });
    $$('[data-v-mine]', root).forEach(function (b) { b.addEventListener('click', function () { S.mine = b.getAttribute('data-v-mine') === '1'; save(); render(); }); });
    $$('[data-v-layout]', root).forEach(function (b) { b.addEventListener('click', function () { S.layout = b.getAttribute('data-v-layout'); save(); render(); }); });
    $$('[data-v-cell]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var k = b.getAttribute('data-v-cell').split(':'); var it = initiative(k[0]); if (!it) return; $$('.vg3-cell.is-open').forEach(function (x) { x.classList.remove('is-open'); }); openDrawer(it, k[1]); b.classList.add('is-open'); }); });
    $$('[data-gs]', root).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-gs'); S.gs = S.gs === k ? '' : k; save(); render(); }); });
    $$('[data-gx]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); var k = b.getAttribute('data-gx'); S.gx = S.gx || {}; S.gx[k] = !S.gx[k]; save(); render(); }); });
    $$('.vg3-xr [data-v-pin]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); openDecisionPop(b, b.getAttribute('data-v-pin')); }); });
    $$('[data-v-zoom]', root).forEach(function (b) { b.addEventListener('click', function () { S.zoom = b.getAttribute('data-v-zoom'); save(); render(); }); });
    $$('[data-v-open]', root).forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-v-open'); S.open[id] = !S.open[id]; save(); render(); }); });
    $$('[data-v-waiting]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var id = b.getAttribute('data-v-waiting'); openPop(b, feedWrap(openDecisions(function (d) { return d.initiative === id; }).map(decisionCard).join('')), 820); }); });
    $$('[data-v-bar]', root).forEach(function (b) { b.addEventListener('click', function (e) {
      e.stopPropagation();
      var k = b.getAttribute('data-v-bar').split(':'), i = initiative(k[0]), bar = i.bars[+k[1]], d = barDecision(bar), w = ws(bar[0]), who = holderFor(bar[5], i.id), st = barStatus(bar);
      openPop(b, itemPop(i, bar, d, w, who, st), 540);
    }); });
  }


  var DOES = {
    audiences: 'Who this initiative goes after. Mojo refreshes the list daily from intent and CRM.',
    content: 'The message and creative every campaign in this initiative uses.',
    campaigns: 'The touches that go out to accounts, in order, across channels.',
    paid: 'Where the media budget runs and how it is split across channels.',
    aeo: 'How AI answer engines describe you to buyers in this space.',
    pipeline: 'Budget and readouts tied to the pipeline goal.'
  };
  function itemPop(i, bar, d, w, who, st) {
    var STL = { decision: ['Waiting on a decision', 'warn'], active: ['Running', 'run'], done: ['Done', 'done'], planned: ['Planned', 'plan'] }[st] || ['Running', 'run'];
    var h = '<div class="v-ip"><div class="v-ip-head"><span class="v-ip-ws">' + esc(w.label) + '</span><i>·</i><a href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a></div>';
    h += '<h3 class="v-ip-t">' + esc(bar[1]) + '</h3><p class="v-ip-does">' + esc(DOES[bar[0]] || '') + '</p>';
    var SRCI = { audiences: ['demandbase.png', 'Demandbase'], content: ['asana-clean.svg', 'Asana tasks'], campaigns: ['salesforce.png', 'Salesforce campaign dates'], paid: ['linkedin.png', 'LinkedIn Ads flight'], aeo: ['moj-mdot.svg', 'Mojo runs this'], pipeline: ['salesforce.png', 'Salesforce'] }[bar[0]] || ['moj-mdot.svg', 'Mojo'];
    h += '<p class="v-ip-src"><img src="assets/' + SRCI[0] + '" alt="">Dates from ' + esc(SRCI[1]) + (bar[0] === 'aeo' ? '' : ', kept in sync') + '</p>';
    h += '<dl class="v-ip-kv"><div><dt>Owner</dt><dd>' + av(who, 'xs') + esc(who ? who.name : 'Mojo, covering') + '</dd></div><div><dt>When</dt><dd>' + fmtDate(bar[2]) + ' – ' + fmtDate(bar[3]) + '</dd></div><div><dt>Status</dt><dd><span class="v-ip-st ' + STL[1] + '">' + STL[0] + '</span></dd></div></dl>';
    if (d) {
      var o = routeTo(d.seat, d.initiative), mineD = o.id === me().id;
      h += '<div class="v-ip-need"><span class="v-ip-nl">' + (mineD ? 'Needs your call' : 'Needs ' + esc(first(o.name)) + '’s call') + '</span>' + feedWrap(decisionCard(d)) + '</div>';
    } else h += '<div class="v-ip-need quiet"><span class="v-ip-nl">Needs</span><p>' + (st === 'done' ? 'Nothing. This is finished.' : st === 'planned' ? 'Nothing yet. Mojo drafts it when it starts and asks before anything goes out.' : 'Nothing from you. Mojo is running it inside your rules.') + '</p></div>';
    h += '<div class="v-ip-links"><a href="' + w.href + '?from=' + i.id + '">Open in ' + esc(w.label) + ' →</a><a href="' + HOME + '#i/' + i.id + '">Open initiative →</a></div></div>';
    return h;
  }


  /* ---------- Accounts: ranked list, account pages, sales handoffs ---------- */
  function hsh(s) { var h = 2166136261; for (var k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); } return h >>> 0; }
  var ACCT_FIRST = ['Elena', 'Marcus', 'Priya', 'David', 'Sarah', 'Tom', 'Aisha', 'Kevin', 'Laura', 'Raj', 'Monica', 'Greg', 'Nadia', 'Owen', 'Julia', 'Hector'];
  var ACCT_LAST = ['Okafor', 'Brennan', 'Shah', 'Lindgren', 'Morales', 'Whitaker', 'Cho', 'Patel', 'Dubois', 'Reyes', 'Hartley', 'Nguyen', 'Castillo', 'Weber', 'Adeyemi', 'Foster'];
  var AES = ['Chris Alvarez', 'Hannah Lee', 'Ben Torres', 'Grace Kim'];
  var STAGES = ['Aware', 'Engaged', 'Considering', 'Sales-ready', 'Opportunity'];
  var acctCache = null;
  var ACC_EXTRA = {};
  function acctHref(name) { var k = slugify(name); ACC_EXTRA[k] = ACC_EXTRA[k] || name; return HOME + '#acct/' + k; }
  function acctAll() {
    if (acctCache) return acctCache;
    var map = {};
    D.initiatives.forEach(function (i) { var A = D.assets[i.id] || {}, au = A.audiences || {}; (au.accounts || []).forEach(function (a) { var key = slugify(a[0]); if (!map[key]) map[key] = { slug: key, name: a[0], surging: !!a[1], inis: [], roles: [] }; else map[key].surging = map[key].surging || !!a[1]; map[key].inis.push(i.id); (au.roles || []).forEach(function (r) { if (map[key].roles.indexOf(r[0]) < 0 && /[A-Z]/.test(r[0]) && !/questions/.test(r[0])) map[key].roles.push(r[0]); }); }); });
    Object.keys(ACC_EXTRA).forEach(function (k) { if (!map[k]) map[k] = { slug: k, name: ACC_EXTRA[k], surging: hsh(k) % 3 === 0, inis: [D.initiatives[0].id], roles: [] }; });
    acctCache = Object.keys(map).map(function (k) {
      var a = map[k], h = hsh(a.name), sc = (a.surging ? 70 : 38) + (h % 27);
      a.score = Math.min(97, sc);
      a.stage = a.score >= 90 ? 'Opportunity' : a.score >= 82 ? 'Sales-ready' : a.score >= 70 ? 'Considering' : a.score >= 55 ? 'Engaged' : 'Aware';
      a.trend = a.score >= 82 ? 'up' : a.surging ? (h % 3 === 0 ? 'cooling' : 'up') : (h % 2 ? 'flat' : 'cooling');
      a.ae = AES[h % AES.length];
      a.i = initiative(a.inis[0]) || D.initiatives[0];
      var roles = a.roles.length ? a.roles : ['CFO', 'VP Revenue Cycle', 'CIO'];
      var tw = []; ((D.touches || {})[a.i.id] || []).forEach(function (l) { l.items.forEach(function (it) { if (day(it[0]) <= TODAY) tw.push({ d: it[0], t: it[1], logo: it[2], prog: l.program }); }); });
      tw.sort(function (x, y) { return day(y.d) - day(x.d); });
      a.people = roles.slice(0, 5).map(function (r, n) {
        var hp = hsh(a.name + r), lvl = n === 0 && a.surging ? 'hot' : ['hot', 'warm', 'warm', 'cold'][hp % 4];
        var saw = tw.filter(function (x, m) { return (hp >>> m) & 1; }).slice(0, 3); if (!saw.length && tw.length) saw = [tw[hp % tw.length]];
        var step = /CFO|Finance/.test(r) ? ['Email', 'A one-page denials cost model, using ' + a.name + '’s claim volume'] : /CIO/.test(r) ? ['LinkedIn', 'The integration checklist ad, shown only to ' + a.name + '’s IT team'] : /Rev|champion/i.test(r) ? ['AE call', 'A call with ' + a.ae.split(' ')[0] + ', with talking points from 3 won deals like theirs'] : /Procure/.test(r) ? ['Email', 'Security and pricing pack, before they ask'] : ['Email', 'The patient access case study from a system their size'];
        return { name: ACCT_FIRST[hp % 16] + ' ' + ACCT_LAST[(hp >>> 4) % 16], role: r, lvl: lvl, saw: saw, step: step, id: slugify(a.name + '-' + r) };
      });
      var hot = a.people.filter(function (p) { return p.lvl !== 'cold'; }).length;
      a.engaged = hot + ' of ' + a.people.length;
      a.why = a.trend === 'cooling' ? 'Engagement dropped this week after a strong start' : a.surging ? (h % 2 ? 'Read the denials guide ' + (2 + h % 3) + '× this week, ' + hot + ' people active' : 'Pricing page visits from ' + a.people[0].role + ' and ' + (a.people[1] || a.people[0]).role) : 'Opened emails, no site visits yet';
      a.last = tw[0] || null;
      a.opp = a.stage === 'Opportunity' ? (80 + h % 140) + 'k' : null;
      a.waitH = a.stage === 'Sales-ready' ? 2 + h % 9 : 0;
      return a;
    }).sort(function (x, y) { return y.score - x.score; });
    return acctCache;
  }
  function acctBy(slug) { return acctAll().filter(function (a) { return a.slug === slug; })[0]; }
  function acctLogo(a) { return window.MojoAcctLogo ? window.MojoAcctLogo(a.name) : ''; }
  function stagePill(st) { return '<span class="vac-st s-' + slugify(st) + '">' + esc(st) + '</span>'; }
  function accountsList(q, limit) {
    var aud = q && q.n ? audByslug(q.n) : null;
    var f = (q && q.af) || 'all', list = acctAll().filter(function (a) { return !q || !q.from || a.inis.indexOf(q.from) > -1; });
    if (aud) { list = aud[1][8] ? aud[1][8].map(acctBy).filter(Boolean) : acctAll().filter(function (a) { return a.inis.indexOf(aud[0].id) > -1; }); if (/Intent/.test(aud[1][1])) list = list.filter(function (a) { return a.surging; }); }
    var cnt = { all: list.length, surging: list.filter(function (a) { return a.surging; }).length, ready: list.filter(function (a) { return a.stage === 'Sales-ready' || a.stage === 'Opportunity'; }).length, cooling: list.filter(function (a) { return a.trend === 'cooling'; }).length };
    var rows = list.filter(function (a) { return f === 'all' || (f === 'surging' && a.surging) || (f === 'ready' && (a.stage === 'Sales-ready' || a.stage === 'Opportunity')) || (f === 'cooling' && a.trend === 'cooling'); });
    if (limit) rows = rows.slice(0, limit);
    var h = limit ? '' : '<div class="v-ns vac"><header class="vopt-h"><div><h2>' + (aud ? 'Accounts in ' + esc(aud[1][0]) : 'Accounts to go after') + '</h2><p>' + (aud ? 'Showing ' + list.length + ' of ' + Number(aud[1][2]).toLocaleString() + ', ranked by Mojo. Select some to make a smaller audience from them.' : 'Ranked by Mojo from intent, engagement and where they are in the journey. Open one to see who’s involved and what Mojo drafted for each person.') + '</p></div></header><nav class="vac-f">' + [['all', 'All'], ['surging', 'Surging'], ['ready', 'Ready for sales'], ['cooling', 'Going cold']].map(function (x) { return '<a href="' + HOME + '#w/audiences/accounts?af=' + x[0] + (q && q.from ? '&from=' + q.from : '') + (aud ? '&n=' + q.n : '') + '"' + (f === x[0] ? ' class="on"' : '') + '>' + x[1] + ' <span>' + cnt[x[0]] + '</span></a>'; }).join('') + '<button type="button" class="vac-mk" data-vac-mk="' + f + '">Save these ' + rows.length + ' as an audience</button></nav><div class="vac-bar" hidden><b data-vac-n>0 selected</b><button type="button" class="vt-btn primary" data-vac-save>Make an audience from these</button><button type="button" class="vie-lnk" data-vac-add>Add to an existing audience</button><button type="button" class="vie-lnk vac-clr" data-vac-clr>Clear</button></div>';
    h += '<div class="vac-t' + (limit ? ' mini' : '') + '">' + (limit ? '' : '<div class="vac-r vac-h"><span><label class="vac-ck all" data-vac-ck><input type="checkbox" data-vac-all aria-label="Select all"><span>#</span></label></span><span>Account</span><span>Score</span><span>Stage</span><span>Why now</span><span>Buying group</span><span></span></div>') + rows.map(function (a, n) {
      return '<a class="vac-r" href="' + HOME + '#acct/' + a.slug + '"><span class="vac-n">' + (limit ? (n + 1) : '<label class="vac-ck" data-vac-ck><input type="checkbox" value="' + a.slug + '" aria-label="Select ' + esc(a.name) + '"><span>' + (n + 1) + '</span></label>') + '</span><span class="vac-a">' + acctLogo(a) + '<span><b>' + esc(a.name) + '</b><small><span class="v-nav-dot" style="background:' + hue(a.i.id) + '"></span>' + esc(a.i.name) + (a.surging ? '<em class="vac-surge"> · Surging</em>' : '') + '</small></span></span><span class="vac-sc"><b>' + a.score + '</b><i><s style="width:' + a.score + '%"></s></i><em class="t-' + a.trend + '">' + (a.trend === 'up' ? '↑' : a.trend === 'cooling' ? '↓' : '–') + '</em></span>' + stagePill(a.stage) + '<span class="vac-why">' + esc(a.why) + '</span><span class="vac-bg">' + a.engaged + ' active</span><span class="vac-go">Open →</span></a>';
    }).join('') + '</div>';
    return limit ? h : h + '</div>';
  }
  function accountsTile() {
    return '<section class="v-tile vt-quiet"><div class="vt-head"><span class="v-tile-k">Accounts to go after</span><span class="vt-meta">Ranked by Mojo</span></div>' + accountsList(null, 5) + '<a class="v-tile-more" href="' + HOME + '#w/audiences/accounts">All ' + acctAll().length + ' accounts →</a></section>';
  }
  function renderAccount(slug) {
    var a = acctBy(slug); if (!a && slug) { ACC_EXTRA[slug] = slug.split('-').map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' '); acctCache = null; a = acctBy(slug); } if (!a) { location.hash = '#w/audiences/accounts'; return; }
    S.acctSent = S.acctSent || {}; S.hand = S.hand || {};
    var ai0 = initiative((a.inis || [])[0]); $('.wtitle').innerHTML = zoomBar([['Q1 2027', '#plan']].concat(ai0 ? [[ai0.name, '#i/' + ai0.id]] : []).concat([[a.name, null, 'Account']]));
    document.title = a.name + ' · Mojo'; $('#v-tabs').innerHTML = '';
    var hs = S.hand[a.slug], ready = a.stage === 'Sales-ready' || a.stage === 'Opportunity';
    var h = '<div class="v-ns vacp"><header class="vacp-h"><div class="vacp-id">' + acctLogo(a) + '<div><h2>' + esc(a.name) + '</h2><p>' + a.inis.map(function (iid) { var i = initiative(iid); return i ? '<a href="' + HOME + '#i/' + iid + '"><span class="v-nav-dot" style="background:' + hue(iid) + '"></span>' + esc(i.name) + '</a>' : ''; }).join('') + '<span>AE: ' + esc(a.ae) + '</span></p></div></div>';
    h += '<div class="vacp-act">' + (hs ? '<span class="vacp-handed">' + I.check + (hs === 'sent' ? 'Sent to ' + esc(a.ae.split(' ')[0]) : hs === 'accepted' ? 'Accepted by ' + esc(a.ae.split(' ')[0]) : 'Back in nurture') + '</span>' : ready ? '<button type="button" class="vt-btn primary" data-hand="' + a.slug + '">Hand to ' + esc(a.ae.split(' ')[0]) + '</button>' : '<button type="button" class="vt-btn" data-acct-play>Start a play</button>') + '</div></header>';
    h += '<div class="vacp-kpi"><div><span>Mojo score</span><b>' + a.score + '<em class="t-' + a.trend + '">' + (a.trend === 'up' ? '↑ rising' : a.trend === 'cooling' ? '↓ cooling' : 'steady') + '</em></b></div><div><span>Stage</span><b>' + stagePill(a.stage) + '</b></div><div><span>Buying group</span><b>' + a.engaged + ' active</b></div><div><span>' + (a.opp ? 'Open opportunity' : 'Last touch') + '</span><b>' + (a.opp ? '$' + a.opp : a.last ? esc(a.last.t) + ' <small>' + fmtDate(a.last.d) + '</small>' : '—') + '</b></div></div>';
    h += '<section class="vacp-why"><span class="vr-lab">Why Mojo ranks them here</span><p>' + esc(a.why) + '. ' + (ready ? 'They match the pattern of your last 6 won deals at this point.' : a.trend === 'cooling' ? 'Mojo suggests a different angle before they go quiet.' : 'Worth one more touch before sales gets involved.') + '</p></section>';
    h += '<section class="vacp-bg"><div class="v-ns-h"><b class="vpp-t">The buying group, and what’s next for each</b><small>Mojo drafted every next step from what each person has seen. Nothing goes out until you approve it.</small></div>' + a.people.map(function (p) {
      var sent = S.acctSent[p.id];
      return '<div class="vacp-p"><div class="vacp-who"><span class="vg-av sm" style="--avc:' + avColor(p.name) + '">' + esc(initials(p.name)) + '</span><span><b>' + esc(p.name) + '</b><small>' + esc(p.role) + '</small></span><em class="lvl-' + p.lvl + '">' + ({ hot: 'Very active', warm: 'Some activity', cold: 'Quiet' }[p.lvl]) + '</em></div>' +
        '<div class="vacp-saw"><span>What they’ve seen</span>' + (p.saw.length ? p.saw.map(function (x) { return '<div>' + (x.logo ? '<img src="assets/' + x.logo + '" alt="">' : '<span class="vacp-mail">' + CI.mail + '</span>') + '<span>' + esc(x.t) + '</span><small>' + fmtDate(x.d) + '</small></div>'; }).join('') : '<div><span>Nothing yet</span></div>') + '</div>' +
        '<div class="vacp-next' + (sent ? ' sent' : '') + '"><span>Next step Mojo drafted</span><b><em>' + esc(p.step[0]) + '</em>' + esc(p.step[1]) + '</b>' + (sent ? '<p class="vacp-ok">' + I.check + 'Approved. Goes out ' + (p.step[0] === 'AE call' ? 'as a call brief to ' + esc(a.ae.split(' ')[0]) : 'tomorrow at 9am their time') + '</p>' : '<div class="vacp-btns"><button type="button" class="vacp-ap" data-acct-send="' + p.id + '">Approve →</button><button type="button" class="vacp-ed" data-acct-ask="' + esc(p.name + ' (' + p.role + ') at ' + a.name) + '">Change it</button></div>') + '</div></div>';
    }).join('') + '</section>';
    var fired = sigAll().filter(function (g) { return g.live && g.fired; }).filter(function (g, n) { return (hsh(a.slug + g.id) % 3) !== 0; }).slice(0, a.surging ? 3 : 1);
    h += acctTimeline(a);
    if (fired.length) h += '<section class="vpp-card vacp-sigs"><h3 class="v-sub-h">Signals from ' + esc(a.name) + ' <small>What Mojo sent to sales, and why</small><a href="' + HOME + '#signals">Routines →</a></h3>' + fired.map(function (g, n) { return '<a class="vopt-r" href="' + HOME + '#signals/s/' + g.id + '"><span class="vsig-ic">' + I.signal + '</span><span><b>' + esc(g.name) + '</b><small>' + ['Today', 'Tuesday', 'Last week'][n] + ' · sent to ' + esc(g.who === 'AE' ? a.ae : g.who) + ' in ' + g.to.map(function (k) { return SIG_TO[k][1]; }).join(' and ') + '</small></span></a>'; }).join('') + '</section>';
    h += '<section class="vpp-card vacp-tailor"><h3 class="v-sub-h">What Mojo tailored for ' + esc(a.name) + ' <small>Running now, inside your rules</small></h3>' + [['linkedin.png', 'LinkedIn ads that name their claim volume', 'Shown to 11 people there'], ['moj-mdot.svg', 'A landing page at /for/' + a.slug, (2 + hsh(a.slug) % 6) + ' visits this week'], ['salesforce.png', 'AE talking points in Salesforce', 'Updated after every touch']].map(function (x) { return '<div class="vopt-r"><img src="assets/' + x[0] + '" alt=""><span><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small></span></div>'; }).join('') + '</section>';
    $('#v-root').innerHTML = h + '</div>';
    $$('[data-acct-send]').forEach(function (b) { b.addEventListener('click', function () { S.acctSent[b.getAttribute('data-acct-send')] = 1; save(); renderAccount(slug); }); });
    $$('[data-acct-ask]').forEach(function (b) { b.addEventListener('click', function () { askChat('Change the next step for ' + b.getAttribute('data-acct-ask')); }); });
    var hb = $('[data-hand]'); if (hb) hb.addEventListener('click', function () { S.hand[a.slug] = 'sent'; save(); renderAccount(slug); chatSay('Sent <b>' + esc(a.name) + '</b> to ' + esc(a.ae) + ' in Slack and Salesforce, with the buying group and talking points.'); });
    var pl = $('[data-acct-play]'); if (pl) pl.addEventListener('click', function () { askChat('Start a play for ' + a.name); });
  }
  /* ---------- Path to sales, zoomable: quarter → where it leaks → which campaign → which accounts ---------- */
  var PZ_ST = ['Target accounts', 'Engaged', 'Sent to sales', 'Accepted by an AE', 'Opportunities'];
  var PZ_G = [['eng', 'Target → engaged', 'reached and engaged', .5], ['sent', 'Engaged → sent to sales', 'warm enough for sales', .6], ['acc', 'Sent → accepted by an AE', 'picked up by sales', .9], ['opp', 'Accepted → opportunity', 'turned into pipeline', .7]];
  var PZ_SHORT = ['Target', 'Engaged', 'Sent', 'Accepted', 'Opps'];
  function pzLow(r, b) { return r / b < .95; }
  function pzLc(t) { return t.toLowerCase().replace(/\bae\b/, 'AE'); }
  function pzTot() { var t = [0, 0, 0, 0, 0]; initiatives().forEach(function (i) { var c = iniCounts(i.id); if (c) c.forEach(function (v, k) { t[k] += +v || 0; }); }); return t; }
  function pzRate(c, k) { return c[k] ? c[k + 1] / c[k] : 0; }
  function pzPct(v) { return Math.round(v * 100) + '%'; }
  function pzHref(o) { var p = []; ['g', 'i', 'c'].forEach(function (k) { if (o[k]) p.push(k + '=' + o[k]); }); if (!p.length) p.push('top=1'); return HOME + '#w/pipeline/path?' + p.join('&'); }
  function pzWorst(c) { var w = -1, ws = .95; PZ_G.forEach(function (g, k) { var s = pzRate(c, k) / g[3]; if (s < ws) { ws = s; w = k; } }); return w; }
  function pzCtx(t, gk) {
    return '<a class="vpz-ctx" href="' + pzHref({}) + '" title="Zoom out to the whole quarter">' + PZ_ST.map(function (s, k) { return '<span class="vpz-cs"><b>' + t[k].toLocaleString() + '</b><small>' + PZ_SHORT[k] + '</small></span>' + (k < 4 ? '<i class="vpz-ca' + (k === gk ? ' on' : '') + '">' + pzPct(pzRate(t, k)) + '</i>' : ''); }).join('') + '<em>Zoom out ↑</em></a>';
  }
  function pzCrumb(q) {
    var g = PZ_G.filter(function (x) { return x[0] === q.g; })[0], i = initiative(q.i), cp = q.c ? campBy(q.i + '~' + q.c) : null, out = ['<a href="' + pzHref({}) + '">Q1 2027</a>'];
    if (g) out.push(q.i ? '<a href="' + pzHref({ g: q.g }) + '">' + esc(g[1]) + '</a>' : '<b>' + esc(g[1]) + '</b>');
    if (i) out.push(q.c ? '<a href="' + pzHref({ g: q.g, i: q.i }) + '">' + esc(i.name) + '</a>' : '<b>' + esc(i.name) + '</b>');
    if (cp) out.push('<b>' + esc(cp.p.name) + '</b>');
    return '<nav class="vpz-crumb">' + out.join('<span>/</span>') + '</nav>';
  }
  function pzRow(href, name, dot, c, k, bench, sub) {
    var r = pzRate(c, k), low = pzLow(r, bench), w = Math.min(100, r * 100);
    return '<a class="vpz-r' + (low ? ' low' : '') + '" href="' + href + '"><span class="vpz-n">' + (dot ? '<span class="v-nav-dot" style="background:' + dot + '"></span>' : '') + '<span><b>' + esc(name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></span><span class="vpz-ft">' + Number(c[k]).toLocaleString() + ' → ' + Number(c[k + 1]).toLocaleString() + '</span><span class="vpz-bar"><i style="width:' + w + '%"></i><s style="left:' + bench * 100 + '%" title="Typical"></s></span><span class="vpz-rt">' + pzPct(r) + '</span><span class="vpz-v">' + (low ? 'Below typical' : 'On track') + '</span><span class="vpz-go">→</span></a>';
  }
  /* Semantic zoom on one canvas. z: 0 quarter, 1 a step, 2 an initiative on that step, 3 a campaign on that step (accounts as dots). */
  function pzStuck(i, cp, gk) {
    var pool = acctsFor(i.id, cp.p.name);
    if (gk === 0) return pool.filter(function (a) { return a.stage === 'Aware'; }).map(function (a) { return [a, 'No opens or site visits yet', '<a href="' + campHref(i.id, cp.p.name) + '&s=steps">See the next touch →</a>']; });
    if (gk === 1) return pool.filter(function (a) { return a.stage === 'Engaged' || a.stage === 'Considering'; }).map(function (a) { var hot = parseInt(a.engaged, 10) || 0; return [a, hot < 2 ? 'Only ' + hot + ' person engaged. Sales gets it at 2.' : (a.surging ? hot + ' people engaged, no one from finance yet' : hot + ' people engaged, no buying intent yet'), '<a href="' + HOME + '#acct/' + a.slug + '">' + (hot < 2 ? 'See who’s missing →' : 'See what they read →') + '</a>']; });
    if (gk === 2) return pool.filter(function (a) { return a.stage === 'Sales-ready' && handState(a) !== 'accepted'; }).map(function (a) { var st = handState(a); return [a, st === 'rejected' ? 'Rejected: ' + rejWhy(a) : st === 'nurture' ? 'Recycled to nurture' : 'Waiting on ' + a.ae + ' for ' + a.waitH + 'h' + (a.waitH > 4 ? ', past the 4h goal' : ''), st === 'waiting' ? '<a href="#" data-pz-nudge="' + esc(a.ae + '|' + a.name) + '">Nudge ' + esc(first(a.ae)) + ' →</a>' : st === 'rejected' ? '<a href="' + HOME + '#w/rules">Tighten the rule →</a>' : '<a href="' + HOME + '#acct/' + a.slug + '">Open →</a>']; });
    return pool.filter(function (a) { return a.stage === 'Sales-ready' && handState(a) === 'waiting'; }).map(function (a) { return [a, 'With ' + a.ae + ' for ' + (2 + hsh(a.slug) % 9) + ' days, no meeting booked', '<a href="#" data-pz-nudge="' + esc(a.ae + '|' + a.name) + '">Nudge ' + esc(first(a.ae)) + ' →</a>']; });
  }
  /* Facets: first touch and account tier. Each narrows every count on the page, and each option shows its count given the other facet. */
  var PZ_SRC = [['linkedin', 'LinkedIn', /linkedin|retarget/i], ['demandbase', 'Demandbase', /demandbase/i], ['email', 'Email', /email|recap/i], ['events', 'Events', /webinar|dinner/i], ['ai', 'AI answers', /ai answers|chatgpt|perplexity|gemini/i]];
  var PZ_TIER = [['t1', 'Tier 1', .22, 1.25], ['t2', 'Tier 2', .36, 1.02], ['t3', 'Tier 3', .42, .84]];
  function pzFac(iid, F) {
    var srcS = 1, srcF = 1;
    if (F.src) { var g = PZ_SRC.filter(function (x) { return x[0] === F.src; })[0], hit = (FLOW_SRC[iid] || []).filter(function (x) { return g && g[2].test(x[0]); }); srcS = hit.reduce(function (a, x) { return a + x[2]; }, 0); srcF = srcS ? hit.reduce(function (a, x) { return a + x[2] * x[3]; }, 0) / srcS : 1; }
    var tr = F.tier ? PZ_TIER.filter(function (x) { return x[0] === F.tier; })[0] : null;
    return { s: srcS * (tr ? tr[2] : 1), f: srcF * (tr ? tr[3] : 1) };
  }
  function pzAdj(c, fc) { if (fc.s === 1 && fc.f === 1) return c; var o = [Math.round(c[0] * fc.s)]; for (var k = 1; k < 5; k++) o.push(Math.min(o[k - 1], Math.round(c[k] * fc.s * Math.pow(fc.f, Math.min(k, 2) / 2)))); return o; }
  function pzModel(F) {
    F = F || {}; var t = [0, 0, 0, 0, 0];
    var inis = initiatives().map(function (i) { var c0 = iniCounts(i.id); if (!c0) return null; var fc = pzFac(i.id, F), c = pzAdj(c0, fc); if (!c[0]) return null; c.forEach(function (v, k) { t[k] += v; }); var progs = ((assetsFor(i.id).journey || {}).programs || []).filter(function (p) { return p.status === 'live'; }).map(function (p) { return { p: p, c: pzAdj(campCounts(i.id, p, (D.programPerf || {})[p.name] || [0, 0, '—', 'new', '']), fc), slug: slugify(p.name) }; }).filter(function (x) { return x.c[0] > 0; }); return { i: i, c: c, progs: progs }; }).filter(Boolean);
    return { t: t, inis: inis };
  }
  function pzFacets(F) {
    var opt = function (key, val, label) { var G = {}; G.src = F.src; G.tier = F.tier; G[key] = val; var n = pzModel(G).t[0], on = (F[key] || '') === (val || ''); return '<button type="button" class="vpz-f' + (on ? ' on' : '') + (n ? '' : ' none') + '" data-pz-f="' + key + '" data-v="' + (val || '') + '">' + esc(label) + ' <span>' + n + '</span></button>'; };
    return '<div class="vpz-facets"><div><span class="vpz-fk">First touch</span>' + opt('src', '', 'All') + PZ_SRC.map(function (x) { return opt('src', x[0], x[1]); }).join('') + '</div><div><span class="vpz-fk">Account tier</span>' + opt('tier', '', 'All') + PZ_TIER.map(function (x) { return opt('tier', x[0], x[1]); }).join('') + '</div></div>';
  }
  function pzPanel(st, M) {
    var g = PZ_G[st.g] || PZ_G[0], t = M.t, L = st.level, h = '';
    if (L === 0) {
      var w = pzWorst(t), wg = PZ_G[Math.max(0, w)];
      h += w > -1 ? nextBox('Accounts stall most at <b>' + esc(pzLc(wg[1])) + '</b>: ' + pzPct(pzRate(t, w)) + ' against a typical ' + pzPct(wg[3]) + '. That’s about ' + Math.round(t[w] * wg[3] - t[w + 1]) + ' accounts that should have moved on. <a href="#" data-pz-next>Zoom into that step →</a>', null, '') : nextBox('Every step is at or above typical this quarter.', null, '');
      return h;
    }
    var I = M.inis.filter(function (x) { return x.i.id === st.i; })[0];
    if (L === 1) {
      var rows = M.inis.slice().sort(function (a, b) { return pzRate(a.c, st.g) - pzRate(b.c, st.g); }), lo = rows[0];
      return nextBox(pzLow(pzRate(lo.c, st.g), g[3]) ? '<b>' + esc(lo.i.name) + '</b> loses the most at this step: ' + pzPct(pzRate(lo.c, st.g)) + ' against a typical ' + pzPct(g[3]) + '. <a href="#" data-pz-next>Zoom into ' + esc(lo.i.name) + ' →</a>' : 'Every initiative is near typical on this step. The leak is somewhere else: zoom out and pick another step.', null, '');
    }
    if (L === 2 && I) {
      var ps = I.progs.slice().sort(function (a, b) { return pzRate(a.c, st.g) - pzRate(b.c, st.g); }), lw = ps[0];
      return nextBox(lw ? (pzLow(pzRate(lw.c, st.g), g[3]) ? '<b>' + esc(lw.p.name) + '</b> loses the most here: ' + pzPct(pzRate(lw.c, st.g)) + '. <a href="#" data-pz-next>See the accounts stuck here →</a>' : 'Every running campaign is near typical here.') : 'No campaigns running yet.', null, '') + '<p class="vpz-idle">Campaign bands are drawn as each campaign’s share of the initiative; an account can be in more than one campaign.</p>';
    }
    var C = I && I.progs.filter(function (x) { return x.slug === st.c; })[0]; if (!C) return '';
    var list = pzStuck(I.i, { p: C.p }, st.g), stuck = C.c[st.g] - C.c[st.g + 1];
    h += '<section class="vpz-acc"><h3 class="v-sub-h">Stuck at ' + esc(pzLc(g[1])) + ' <small>' + (list.length < stuck ? 'Showing the ' + list.length + ' Mojo can name, of ' + stuck : list.length + ' accounts') + ' · <a href="' + campHref(I.i.id, C.p.name) + '">Open ' + esc(C.p.name) + ' →</a></small></h3>' + (list.length ? list.map(function (r) { var a = r[0], warn = /past the 4h|Rejected/.test(r[1]); return '<div class="vpz-a' + (warn ? ' warn' : '') + '"><a class="vpz-an" href="' + HOME + '#acct/' + a.slug + '">' + acctLogo(a) + '<b>' + esc(a.name) + '</b></a><span class="vpz-aw">' + esc(r[1]) + '</span><span class="vpz-ao">' + esc(a.ae) + '</span><span class="vpz-act">' + r[2] + '</span></div>'; }).join('') : '<p class="vie-empty">No named accounts stuck here right now.</p>') + '</section>';
    var nx = st.g === 2 ? 'Nudge the AEs on anything past 4 hours. If rejections share a reason, tighten what counts as sales-ready.' : st.g === 1 ? 'These are engaged but missing buying intent or someone from finance. Mojo’s next touch goes to the missing roles, and each account goes to sales on its own once it qualifies.' : st.g === 3 ? 'Accepted but no meeting: a nudge to the AE usually moves these within a week.' : 'Nothing has landed yet. Check the next touch and the audience.';
    return h + nextBox(nx, st.g === 2 ? '#w/ops/routing' : campHref(I.i.id, C.p.name).replace(HOME, '') + '&s=steps', st.g === 2 ? 'See every handoff' : 'See the campaign steps');
  }
  function pathZoom(q) {
    q = q || {};
    if (!q.g && !q.top) { var L = lens(); if (L === 'ops') { q.g = 'acc'; q.auto = 1; } else if (L === 'demand') { q.g = 'sent'; q.auto = 1; } }
    var gk = Math.max(0, PZ_G.map(function (x) { return x[0]; }).indexOf(q.g)), level = q.c ? 3 : q.i ? 2 : q.g ? 1 : 0;
    var F = { src: q.src || '', tier: q.tier || '' }, st = { level: level, g: level ? gk : -1, i: q.i || null, c: q.c || null }, M = pzModel(F);
    if (q.i && !M.inis.some(function (x) { return x.i.id === q.i; })) { st.level = Math.min(st.level, 1); st.i = null; st.c = null; }
    setTimeout(function () { pzMount(st, M, !!q.auto); }, 0);
    if (!pathZoom.wired) { pathZoom.wired = 1; document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-pz-nudge]'); if (!b) return; e.preventDefault(); var v = b.getAttribute('data-pz-nudge').split('|'); b.outerHTML = '<span class="vpz-done">' + I.check + 'Nudged</span>'; vToast('Nudged ' + esc(v[0]) + ' in Slack about <b>' + esc(v[1]) + '</b>, with the buying group and talking points.'); }); }
    return '<div class="v-ns vpz">' + wsHead('Path to sales', 'Every target account this quarter, flowing from first touch to an opportunity. Click a step to zoom in: it opens up, then splits into initiatives, campaigns and finally the accounts stuck there. Click the levels above the chart to zoom back out.') + pzFacets(F) + '<div class="vpz-zoom"><span>Zoom</span><div class="vpz-lv" id="pz-lv"></div></div><div class="vpz-cv" id="pz-cv"><svg id="pz-svg" viewBox="0 0 920 500" role="img" aria-label="Path to sales flow"></svg><div class="vpz-tip" id="pz-tip" hidden></div></div><p class="vpz-say" id="pz-say"></p><div id="pz-panel"></div></div>';
  }
  function pzMount(st, M, auto) {
    var svg = document.getElementById('pz-svg'); if (!svg) return;
    var NS = 'http://www.w3.org/2000/svg', box = $('#pz-cv'), VW = 920, VH = 500, X0 = 80, SPAN = 712, Y0 = 96, BH = 240, POOL_Y = 380;
    var fit = function () { VW = Math.max(600, Math.round(box.clientWidth || 920)); SPAN = VW - X0 - 96; svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + VH); }; fit();
    var z = st.level, anim = null, lastWheel = 0;
    var cl = function (v) { return Math.max(0, Math.min(1, v)); }, ease = function (p) { return p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; };
    var el = function (tag, a, txt) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; svg.appendChild(e); return e; };
    var tx = function (x, y, s, cls, o, anc) { if (o <= .02) return null; return el('text', { x: x, y: y, 'class': cls, 'text-anchor': anc || 'middle', opacity: o }, s); };
    var I = function () { return M.inis.filter(function (x) { return x.i.id === st.i; })[0]; };
    var C = function () { var ii = I(); return ii && ii.progs.filter(function (x) { return x.slug === st.c; })[0]; };
    function ribbon(x1, a1, b1, x2, a2, b2, fill, op, data) { var m = (x1 + x2) / 2; var p = el('path', { d: 'M' + x1 + ' ' + a1 + ' C' + m + ' ' + a1 + ' ' + m + ' ' + a2 + ' ' + x2 + ' ' + a2 + ' L' + x2 + ' ' + b2 + ' C' + m + ' ' + b2 + ' ' + m + ' ' + b1 + ' ' + x1 + ' ' + b1 + ' Z', fill: fill, opacity: op }); if (data) { p.setAttribute('class', 'pz-hit'); for (var k in data) p.setAttribute('data-' + k, data[k]); } return p; }
    function draw() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var e1 = cl(z), e2 = cl(z - 1), e3 = cl(z - 2), g = st.g < 0 ? 0 : st.g, t = M.t, ii = I(), cc = C();
      /* focus + context: the chosen step widens, the others squeeze */
      var w = [1, 1, 1, 1]; if (st.g > -1) w[g] = 1 + 4.2 * e1; var sw = w.reduce(function (a, b) { return a + b; }, 0), xs = [X0]; for (var k = 0; k < 4; k++) xs.push(xs[k] + SPAN * w[k] / sw);
      var s0 = BH / t[0], s2 = ii ? BH / ii.c[0] : s0, s3 = cc ? BH / cc.c[0] : s2, sc = z <= 1 ? s0 : z <= 2 ? s0 + (s2 - s0) * e2 : s2 + (s3 - s2) * e3;
      /* flows: [counts, colour, opacity, scale, gap, data] */
      var flows = [];
      if (e1 < 1) flows.push({ c: t, col: '#7e68c9', op: 1 - e1, sc: s0, gap: 0 });
      M.inis.forEach(function (x) { var foc = ii && x.i.id === ii.i.id; var hscale = foc ? sc * (1 - e2) : s0 * (1 - .92 * e2); var op = e1 * (foc ? 1 - e2 : 1 - .7 * e2); flows.push({ c: x.c, col: hue(x.i.id), op: op, sc: hscale, gap: 8 * e1, data: { pz: 'i', id: x.i.id, name: x.i.name }, label: x.i.name, lop: e1 * (1 - e2) * (st.g > -1 ? 1 : 0) }); if (foc && e2 > 0) { var tot0 = x.progs.reduce(function (a, p) { return a + p.c[0]; }, 0) || 1; x.progs.forEach(function (p, n) { var share = x.c[0] / tot0, f2 = cc && p.slug === cc.slug; flows.push({ c: p.c.map(function (v) { return v * share; }), real: p.c, col: hue(x.i.id), shade: .35 + .5 * ((n % 3) / 2), op: e2 * (f2 ? 1 : 1 - .75 * e3), sc: f2 ? sc : sc * (1 - .9 * e3), gap: 5 * e2, data: { pz: 'c', id: p.slug, name: p.p.name }, label: p.p.name, lop: e2 * (1 - e3), sub: f2, dots: f2 }); }); } });
      /* stack each stage */
      var segs = flows.map(function () { return []; });
      for (var k2 = 0; k2 < 5; k2++) { var y = Y0; flows.forEach(function (f, n) { var hgt = f.c[k2] * f.sc; segs[n][k2] = [y, hgt]; y += hgt + (hgt > .5 ? f.gap : 0); }); }
      /* stuck pool under the focused step */
      var px1 = xs[g] + 26, px2 = xs[g + 1] - 26, pOp = st.g > -1 ? e1 : 0;
      if (pOp > 0) { el('rect', { x: px1, y: POOL_Y, width: Math.max(10, px2 - px1), height: 106, rx: 12, fill: '#fff7f1', stroke: '#f2d9c4', opacity: pOp }); }
      var poolX = px1 + 12;
      flows.forEach(function (f, n) {
        if (f.op <= .01) return;
        for (var k3 = 0; k3 < 4; k3++) {
          var a = segs[n][k3], b = segs[n][k3 + 1], moved = f.c[k3 + 1] * f.sc, drop = a[1] - moved, x1 = xs[k3] + 6, x2 = xs[k3 + 1] - 6;
          if (f.dots && k3 === g && e3 > .05) { /* the band dissolves into accounts */ }
          else if (moved > .3) ribbon(x1, a[0], a[0] + moved, x2, b[0], b[0] + b[1], f.col, f.op * (f.shade || .42), f.data);
          if (drop > .5) {
            if (k3 === g && st.g > -1) { var dw = Math.min(drop, 40), m = (x1 + poolX) / 2; el('path', { d: 'M' + x1 + ' ' + (a[0] + moved) + ' C' + (x1 + 60) + ' ' + (a[0] + moved) + ' ' + poolX + ' ' + (POOL_Y - 70) + ' ' + poolX + ' ' + POOL_Y + ' L' + (poolX + dw) + ' ' + POOL_Y + ' C' + (poolX + dw) + ' ' + (POOL_Y - 60) + ' ' + (x1 + 40) + ' ' + (a[0] + a[1]) + ' ' + x1 + ' ' + (a[0] + a[1]) + ' Z', fill: '#e0925a', opacity: f.op * .16 * e1 }); poolX += dw + 4; }

          }
        }
        if (f.label && f.lop > .05 && st.g > -1) { var sa = segs[n][g]; if (sa[1] > 9) { var rl = f.real || f.c; tx(xs[g] + 16, sa[0] + Math.min(sa[1] / 2, 18) + 4, f.label + '  ' + Math.round(rl[g]) + ' → ' + Math.round(rl[g + 1]) + ' · ' + pzPct(pzRate(rl, g)), 'pz-fl', f.lop, 'start'); } }
      });
      /* stage columns and numbers (the numbers change with what you're looking at) */
      var cnt = z < 1.5 || !ii ? t : z < 2.5 || !cc ? ii.c : cc.c;
      for (var k4 = 0; k4 < 5; k4++) { var top = Y0, bot = Y0; flows.forEach(function (f, n) { if (f.op > .05) bot = Math.max(bot, segs[n][k4][0] + segs[n][k4][1]); }); el('rect', { x: xs[k4] - 6, y: top, width: 12, height: Math.max(6, Math.min(bot, POOL_Y - 14) - top), rx: 3, fill: k4 === 4 ? '#1D9E75' : '#4b3a8f', opacity: .9 });
        var sp = Math.min(k4 > 0 ? xs[k4] - xs[k4 - 1] : 999, k4 < 4 ? xs[k4 + 1] - xs[k4] : 999); tx(xs[k4], 40, Math.round(cnt[k4]).toLocaleString(), 'pz-n', 1); tx(xs[k4], 60, sp < 130 ? PZ_SHORT[k4] : PZ_ST[k4], 'pz-s', 1); }
      for (var k5 = 0; k5 < 4; k5++) { var r = pzRate(cnt, k5), low = pzLow(r, PZ_G[k5][3]), foc = k5 === g && st.g > -1, mx = (xs[k5] + xs[k5 + 1]) / 2;
        var gr = el('g', { 'class': 'pz-hit', 'data-pz': 'g', 'data-id': k5, 'data-name': PZ_G[k5][1] }); var bx = document.createElementNS(NS, 'rect'); bx.setAttribute('x', mx - 34); bx.setAttribute('y', 66); bx.setAttribute('width', 68); bx.setAttribute('height', 22); bx.setAttribute('rx', 11); bx.setAttribute('fill', foc ? '#fff1e6' : low ? '#fff7f1' : '#f4f1f8'); gr.appendChild(bx);
        var tt = document.createElementNS(NS, 'text'); tt.setAttribute('x', mx); tt.setAttribute('y', 81); tt.setAttribute('text-anchor', 'middle'); tt.setAttribute('class', 'pz-r' + (low ? ' low' : '')); tt.textContent = pzPct(r); gr.appendChild(tt); }
      if (pOp > 0) { var stuckN = Math.round(cnt[g] - cnt[g + 1]); tx(px1 + 14, POOL_Y + 22, 'Stuck at this step: ' + stuckN.toLocaleString() + (z >= 2.5 ? '' : ' accounts'), 'pz-pl', pOp, 'start'); tx(px1 + 14, POOL_Y + 40, 'Typical would leave ' + Math.max(0, Math.round(cnt[g] * (1 - PZ_G[g][3]))) + ' here', 'pz-ps', pOp * (1 - e3), 'start'); }
      /* accounts as dots */
      if (cc && e3 > .05) {
        var stuck = Math.round(cc.c[g] - cc.c[g + 1]), moved = Math.round(cc.c[g + 1]), named = pzStuck(ii.i, { p: cc.p }, g), unit = Math.max(1, Math.ceil((stuck + moved) / 150));
        var fi = flows.map(function (f) { return f.dots; }).indexOf(true), sb = segs[fi][g + 1], cols = Math.max(1, Math.floor((xs[g + 1] - xs[g]) * .35 / 9));
        for (var d = 0; d < Math.ceil(moved / unit); d++) el('circle', { cx: xs[g + 1] - 14 - (d % cols) * 9, cy: sb[0] + 6 + Math.floor(d / cols) * 9, r: 3.2, fill: hue(ii.i.id), opacity: e3 * .85 });
        tx(xs[g + 1] - 14 - cols * 9, sb[0] + 4, moved + ' moved on', 'pz-ps', e3, 'end');
        var pc = Math.max(1, Math.floor((px2 - px1 - 210) / 10)), unitS = Math.max(unit, Math.ceil(stuck / (pc * 6)));
        for (var d2 = 0; d2 < Math.ceil(stuck / unitS); d2++) { var isN = d2 < named.length, c = el('circle', { cx: px1 + 16 + (d2 % pc) * 10, cy: POOL_Y + 52 + Math.floor(d2 / pc) * 9, r: isN ? 4.5 : 3, fill: isN ? '#b4581a' : '#e9b48f', opacity: e3 }); if (isN) { c.setAttribute('class', 'pz-hit'); c.setAttribute('data-pz', 'a'); c.setAttribute('data-id', named[d2][0].slug); c.setAttribute('data-name', named[d2][0].name); } }
        named.slice(0, 4).forEach(function (r2, n) { tx(px2 - 190, POOL_Y + 20 + n * 17, r2[0].name, 'pz-an', e3, 'start'); });
        if (unitS > 1) tx(px2 - 12, POOL_Y + 98, '1 dot = ' + unitS + ' accounts', 'pz-ps', e3, 'end');
      }
      $$('.pz-hit', svg).forEach(function (h) { h.style.cursor = 'pointer'; });
      var lvn = ['Quarter', 'Step', 'Initiative', 'Campaign'], lv = $('#pz-lv'); if (lv) lv.innerHTML = lvn.map(function (n, k) { var on = Math.round(z) === k, can = k < st.level; return can ? '<button type="button" data-pz-lv="' + k + '">' + n + '</button>' : '<span class="' + (on ? 'on' : '') + '">' + n + '</span>'; }).join('<i>›</i>');
    }
    function say() {
      var g = PZ_G[st.g] || null, ii = I(), cc = C(), el2 = $('#pz-say'), p = $('#pz-panel'); if (!el2) return;
      el2.innerHTML = st.level === 0 ? '<b>Q1 2027.</b> ' + M.t[0] + ' target accounts, ' + M.t[4] + ' opportunities. The step in orange is below typical. Click it to zoom in.' : st.level === 1 ? '<b>' + esc(g[1]) + '.</b> This step opens up and the band splits by initiative. Orange shows what stalls here. Click a band to zoom into it.' : st.level === 2 ? '<b>' + esc(ii.i.name) + ', ' + esc(pzLc(g[1])) + '.</b> The band splits into its campaigns. Click one to see its accounts.' : '<b>' + esc(cc.p.name) + ', ' + esc(pzLc(g[1])) + '.</b> Each dot is an account: the ones that moved on, and the ones stuck here. Named ones are below.' + (auto && st.level === 1 ? '' : '');
      if (auto && st.level === 1) el2.innerHTML += ' <span class="vpz-auto">Opened where your role usually starts.</span>';
      var fq = route().q || {}, fl = []; if (fq.src) fl.push('first touch ' + PZ_SRC.filter(function (x) { return x[0] === fq.src; })[0][1]); if (fq.tier) fl.push(PZ_TIER.filter(function (x) { return x[0] === fq.tier; })[0][1] + ' accounts'); if (fl.length) el2.innerHTML += ' <span class="vpz-auto">Showing only ' + esc(fl.join(', ')) + '.</span>';
      p.innerHTML = pzPanel(st, M);
    }
    function go(next, push) {
      var from = z, to = next.level, t0 = performance.now(), D = 720; Object.assign(st, next); cancelAnimationFrame(anim);
      if (push !== false) { var qs = []; if (st.level >= 1) qs.push('g=' + PZ_G[st.g][0]); if (st.level >= 2) qs.push('i=' + st.i); if (st.level >= 3) qs.push('c=' + st.c); var cur = route().q || {}; if (cur.src) qs.push('src=' + cur.src); if (cur.tier) qs.push('tier=' + cur.tier); try { history.pushState(null, '', HOME + '#w/pipeline/path?' + (qs.join('&') || 'top=1')); } catch (e) {} }
      say();
      var step = function (now) { var p = Math.min(1, (now - t0) / D); z = from + (to - from) * ease(p); draw(); if (p < 1) anim = requestAnimationFrame(step); else if (to < 1) st.g = -1; };
      anim = requestAnimationFrame(step);
    }
    function zoomIn(target) {
      if (st.level === 0) { var w = pzWorst(M.t); go({ level: 1, g: target && target.pz === 'g' ? +target.id : Math.max(0, w), i: null, c: null }); }
      else if (st.level === 1) { if (target && target.pz === 'g') return go({ level: 1, g: +target.id }); var lo = target && target.pz === 'i' ? target.id : M.inis.slice().sort(function (a, b) { return pzRate(a.c, st.g) - pzRate(b.c, st.g); })[0].i.id; go({ level: 2, i: lo }); }
      else if (st.level === 2) { if (target && target.pz === 'g') return go({ level: 2, g: +target.id }); var ii = I(), lc = target && target.pz === 'c' ? target.id : ii && ii.progs.slice().sort(function (a, b) { return pzRate(a.c, st.g) - pzRate(b.c, st.g); })[0]; lc = typeof lc === 'string' ? lc : lc && lc.slug; if (lc) go({ level: 3, c: lc }); }
      else if (target && target.pz === 'a') location.href = HOME + '#acct/' + target.id;
      else if (target && target.pz === 'g') go({ level: 3, g: +target.id });
    }
    function zoomOut() { if (st.level === 0) return; go({ level: st.level - 1, c: st.level - 1 < 3 ? null : st.c, i: st.level - 1 < 2 ? null : st.i }); }
    var hitOf = function (e) { var h = e.target.closest && e.target.closest('.pz-hit'); return h ? { pz: h.getAttribute('data-pz'), id: h.getAttribute('data-id') } : null; };
    svg.addEventListener('click', function (e) { var h = hitOf(e); if (!h) return; if (h.pz === 'g' && st.level > 0 && +h.id === st.g) return; if (h.pz === 'i' && st.level !== 1) return; if (h.pz === 'c' && st.level !== 2) return; zoomIn(h); });
    $('#pz-cv').addEventListener('wheel', function (e) { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); var now = Date.now(); if (now - lastWheel < 650 || Math.abs(e.deltaY) < 4) return; lastWheel = now; if (e.deltaY < 0) { var h = hitOf(e); zoomIn(h && ((h.pz === 'i' && st.level === 1) || (h.pz === 'c' && st.level === 2) || h.pz === 'g') ? h : null); } else zoomOut(); }, { passive: false });
    var tip = $('#pz-tip');
    svg.addEventListener('mousemove', function (e) { var h = e.target.closest && e.target.closest('.pz-hit'), ok = h && ((h.getAttribute('data-pz') === 'g' && !(st.level > 0 && +h.getAttribute('data-id') === st.g)) || (h.getAttribute('data-pz') === 'i' && st.level === 1) || (h.getAttribute('data-pz') === 'c' && st.level === 2) || h.getAttribute('data-pz') === 'a'); svg.style.cursor = ok ? (h.getAttribute('data-pz') === 'a' ? 'pointer' : 'zoom-in') : 'default'; if (!ok) { tip.hidden = true; return; } var r = box.getBoundingClientRect(); tip.textContent = h.getAttribute('data-pz') === 'a' ? 'Open ' + h.getAttribute('data-name') : 'Zoom into ' + h.getAttribute('data-name'); tip.style.left = (e.clientX - r.left + 14) + 'px'; tip.style.top = (e.clientY - r.top + 12) + 'px'; tip.hidden = false; });
    svg.addEventListener('mouseleave', function () { tip.hidden = true; });
    $('#pz-lv').addEventListener('click', function (e) { var b = e.target.closest('[data-pz-lv]'); if (b) { var k = +b.getAttribute('data-pz-lv'); go({ level: k, i: k < 2 ? null : st.i, c: null }); } if (e.target.closest('[data-pz-out]')) zoomOut(); });
    $('#pz-panel').addEventListener('click', function (e) { if (e.target.closest('[data-pz-next]')) { e.preventDefault(); zoomIn(null); } });
    $$('[data-pz-f]').forEach(function (b) { b.addEventListener('click', function () { var cur = route().q || {}, o = {}; ['g', 'i', 'c', 'src', 'tier'].forEach(function (k) { if (cur[k]) o[k] = cur[k]; }); if (st.level >= 1) o.g = PZ_G[st.g][0]; else delete o.g; if (st.level >= 2) o.i = st.i; else delete o.i; if (st.level >= 3) o.c = st.c; else delete o.c; var key = b.getAttribute('data-pz-f'), v = b.getAttribute('data-v'); if (v) o[key] = v; else delete o[key]; var qs = Object.keys(o).map(function (k) { return k + '=' + o[k]; }); location.hash = '#w/pipeline/path?' + (qs.join('&') || 'top=1'); }); });
    var onRs = function () { if (!document.body.contains(svg)) { window.removeEventListener('resize', onRs); return; } fit(); draw(); }; window.addEventListener('resize', onRs);
    try { new ResizeObserver(function () { if (document.body.contains(svg)) { fit(); draw(); } }).observe(box); } catch (e) {}
    say(); draw();
  }


  /* ---------- The five questions behind every decision: who, what, where, why, and how it pays off ---------- */
  var DQ = {
    d_track: ['6 campaigns: 4 healthcare, 2 win-back', 'Fix the conversion tag', 'Google Tag Manager, LinkedIn', 'Conversions fell from 34 to 3 a day on Nov 3; spend didn’t', 'Results read true again, so nothing good gets cut'],
    d_angle: ['CFOs and revenue-cycle leaders at 212 accounts', '“Get paid for the care you give”', 'Ads, email and the landing page', 'It drew 2.1× the clicks of the other angles with CFOs', 'About $300k more pipeline by Mar 31 if the lift holds'],
    d_ads: ['38 surging healthcare accounts', '6 ads in the new message', 'LinkedIn and Demandbase', 'The same audience clicked twice as often in the test', 'Tracked to meetings and opportunities in Salesforce'],
    d_shift: ['Healthcare buying groups', 'The same ads, more reach', 'Moves from Google to LinkedIn', 'LinkedIn costs $2,950 per opportunity; Google $7,100', 'About 4 more opportunities a month for the same spend'],
    d_journey: ['11 accounts that started surging overnight', 'The 4-touch healthcare journey', 'Email, ads and SDR outreach', 'Surging accounts convert 3× more in their first two weeks', 'Mojo reports which reach sales-ready'],
    d_sla: ['3 sales-ready accounts', 'A first call with talking points', 'The backup SDR, in Slack and Salesforce', 'After 4 hours, meeting rates drop by half', 'Meetings booked this week'],
    d_answers: ['Buyers asking AI about denial management software', '3 page fixes with plain answers', 'FAQ, pricing and comparison pages', 'Veritas Health is named first on 2 of 3 engines', 'Share of answers, checked every morning'],
    d_claims: ['Anyone reading the comparison page', 'Sourced versions of 3 claims', 'The comparison page', 'Unsourced claims fail legal review, and AI engines skip them', 'The page clears review and can publish'],
    d_budget: ['The healthcare initiative', '$60k more media', 'Split across LinkedIn, Demandbase and CTV', 'It’s at 106% of pace at $2,950 per opportunity', 'About 20 more opportunities by Mar 31'],
    d_split: ['Healthcare buying groups', 'The new $60k', 'LinkedIn, Demandbase, and a CTV test', 'LinkedIn and Demandbase return the most per dollar; CTV is untested', 'Mojo moves money weekly to whatever returns most'],
    d_aes: ['3 stalled win-back deals', 'A Slack note to each AE with what changed', 'Slack and Salesforce', '3 or more of each buying group were active this week', 'Deals move forward by Friday’s review'],
    d_pages: ['Buyers asking AI about your product', '4 rewritten product pages', 'The pages AI engines read', 'Engines repeat old prices and missing features', 'Fewer wrong answers, checked daily']
  };
  var DQ_L = ['Who', 'What', 'Where', 'Why', 'How it pays off'];
  function dqHtml(d) { var q = DQ[d.id]; if (!q) return ''; return '<dl class="v-dq" aria-label="Mojo’s read">' + q.map(function (v, k) { return '<div class="v-dq-' + k + '"><dt>' + DQ_L[k] + '</dt><dd>' + esc(v) + '</dd></div>'; }).join('') + '</dl>'; }

  /* ---------- Sales feedback flows back into Mojo ---------- */
  var REJ_FIX = { 'Timing: budget isn’t set until Q3': 'Moved accounts with a Q3 budget into a light nurture. Mojo checks back in June instead of re-sending them.', 'Already in talks with a competitor': 'Mojo now looks for competitor-evaluation signals first, and sends a comparison kit with the handoff.', 'Too small for an AE': 'Accounts under 200 employees now go to the SDR team first, not an AE.', 'Wrong contact: needs the CFO': 'Healthcare accounts now wait for a finance leader to engage before they go to sales.' };
  function fbRows() {
    var out = [], seen = {};
    acctAll().forEach(function (a) { var st = handState(a); if (st === 'rejected') { var r = rejWhy(a); if (seen[r]) return; seen[r] = 1; out.push({ who: a.ae, acct: a.name, slug: a.slug, said: r, change: REJ_FIX[r] || 'Mojo adjusted readiness scoring.', kind: 'back' }); } });
    var acc = acctAll().filter(function (a) { return handState(a) === 'accepted'; })[0];
    if (acc) out.push({ who: acc.ae, acct: acc.name, slug: acc.slug, said: 'Perfect timing. They were comparing vendors that week.', change: 'Comparison-page visits now count more toward sales-ready.', kind: 'good' });
    out.push({ who: 'Dana Whitfield', role: 'VP Sales', acct: 'all handoffs', said: 'Talking points are too long for a first call.', change: 'Talking points are now three lines and lead with what triggered the handoff.', kind: 'note' });
    return out;
  }
  function salesFeedback() {
    var R = fbRows(), all = acctAll(), acc = all.filter(function (a) { return handState(a) === 'accepted'; }).length, rej = all.filter(function (a) { return handState(a) === 'rejected'; }).length, tot = acc + rej;
    S.fbOff = S.fbOff || {};
    return '<section class="vfb"><div class="vfb-h"><div><h3 class="v-sub-h">What sales told Mojo, and what changed <small>Every accept, reject and note from an AE goes back into who Mojo sends next</small></h3></div>' + (tot ? '<span class="vfb-k"><b>' + acc + ' of ' + tot + '</b> handoffs accepted this month</span>' : '') + '</div>' + R.map(function (f, k) {
      var off = S.fbOff[k];
      return '<div class="vfb-r k-' + f.kind + (off ? ' off' : '') + '"><span class="vrt-av">' + esc(f.who.split(' ').map(function (w) { return w[0]; }).join('')) + '</span><div class="vfb-said"><small>' + esc(f.who) + (f.role ? ', ' + esc(f.role) : '') + ' · ' + (f.slug ? '<a href="' + HOME + '#acct/' + f.slug + '">' + esc(f.acct) + '</a>' : esc(f.acct)) + '</small><q>' + esc(f.said) + '</q></div><span class="vfb-arr" aria-hidden="true">→</span><div class="vfb-ch"><small>' + (off ? 'Undone. Mojo is back to the old rule.' : 'What Mojo changed') + '</small><p>' + esc(f.change) + '</p></div><button type="button" class="vcs-skip" data-fb-undo="' + k + '">' + (off ? 'Turn back on' : 'Undo') + '</button></div>';
    }).join('') + '</section>';
  }
  function wireFb(root) { $$('[data-fb-undo]', root).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-fb-undo'); S.fbOff = S.fbOff || {}; if (S.fbOff[k]) delete S.fbOff[k]; else S.fbOff[k] = 1; save(); render(); }); }); }

  /* ---------- Ops › Who does what: Mojo runs a job, or your own tool does and Mojo's decisions reach it ---------- */
  var JOBS = [['plan', 'Plan', 'Turn the goal into a channel plan with spend limits', 'Mojo planner', 'Your planning sheet'], ['target', 'Target', 'Pick the accounts and buying groups to reach', 'Mojo buying-group agent', 'Your CRM lists'], ['create', 'Create', 'Write ads, emails and pages in buyers’ words', 'Mojo creative', 'Your agency, Canva or Figma'], ['launch', 'Launch', 'Put it live across ads, email and outreach', 'Demandbase ads and email', 'LinkedIn, Google, Marketo'], ['respond', 'Respond', 'Answer replies and route ready accounts to sales', 'Mojo reply and routing agent', 'Your SDR team and CRM workflows'], ['measure', 'Measure', 'Show what worked and what it returned', 'Mojo results', 'Your BI dashboards']];
  var JOB_PRE = [['all', 'Mojo does it all', [1, 1, 1, 1, 1, 1]], ['fav', 'Mojo plus your tools', [1, 1, 0, 1, 0, 1]], ['brain', 'Decisions only', [0, 0, 0, 0, 0, 0]]];
  var CTX = [['acct', 'Account identification', 1], ['intent', 'Account and person intent', 1], ['firmo', 'Firmographics and technographics', 1], ['crm', 'Salesforce pipeline and outcomes', 1], ['wh', 'Your warehouse (Snowflake), read in place', 0], ['eng', 'Engagement and channel results', 1], ['brand', 'Brand and approval rules', 0]];
  function jobsPage() {
    S.jobs = S.jobs || [1, 1, 0, 1, 0, 1]; if (!S.ctx) { S.ctx = {}; CTX.forEach(function (c) { S.ctx[c[0]] = c[2]; }); }
    var n = S.jobs.reduce(function (a, b) { return a + b; }, 0), cn = CTX.filter(function (c) { return S.ctx[c[0]]; }).length, lvl = cn < 3 ? 0 : cn < 6 ? 1 : 2;
    var h = '<div class="v-ns vjb">' + wsHead('Who does what', 'Use as much or as little of Mojo as you want. Each job runs on a Mojo agent or in a tool you already use; either way, Mojo’s decisions on who, what and where reach it.');
    h += mojoBrief('Mojo runs <b>' + n + ' of 6 jobs</b> for your team. ' + (n < 6 ? 'For the other ' + (6 - n) + ', it sends its decisions to your own tools (Salesforce, Slack, Marketo) and reads the results back.' : 'Every job runs on Mojo agents, inside your rules.'), cn < CTX.length ? '<a href="#vjb-ctx" data-jump-ctx>Connect ' + (CTX.length - cn) + ' more sources →</a>' : '');
    h += '<div class="vjb-pre" role="group" aria-label="Presets">' + JOB_PRE.map(function (p) { return '<button type="button" data-job-pre="' + p[0] + '" aria-pressed="' + (p[2].join() === S.jobs.join()) + '">' + p[1] + '</button>'; }).join('') + '</div>';
    h += '<div class="vjb-list">' + JOBS.map(function (j, k) { var on = S.jobs[k]; return '<div class="vjb-r' + (on ? ' on' : '') + '"><span class="vjb-n">' + String(k + 1).padStart(2, '0') + '</span><div class="vjb-t"><b>' + j[1] + '</b><small>' + j[2] + '</small></div><div class="vjb-sw" role="radiogroup" aria-label="' + j[1] + ' runs on"><button type="button" data-job="' + k + '" data-v="1" aria-pressed="' + !!on + '">Mojo<small>' + j[3] + '</small></button><button type="button" data-job="' + k + '" data-v="0" aria-pressed="' + !on + '">Your tool<small>' + j[4] + '</small></button></div></div>'; }).join('') + '</div>';
    var LV = [['A little context', 'Broad audiences and budget set by rules of thumb, so Mojo asks you about almost everything.', ['Fix tracking and broken links'], ['New audiences', 'Any budget move', 'New creative']], ['Connected context', 'Right accounts and right message; spend follows real engagement. Mojo asks about the big calls.', ['Fix tracking', 'Add surging accounts to running plays', 'Move up to $5k a week between channels', 'Pause what stops working'], ['New audiences', 'Budget moves over $5k', 'New messages']], ['Full context', 'Mojo knows what actually creates pipeline and rebalances on it. Fewer, better interruptions.', ['Everything in Connected', 'Launch variations of approved creative', 'Draft bigger budget moves with the evidence attached'], ['New messages and claims', 'Budget over your limit']]][lvl];
    h += '<section class="vjb-ctx" id="vjb-ctx"><h3 class="v-sub-h">How much Mojo does on its own <small>The more it can see, the fewer things it needs to ask you</small></h3><div class="vjb-cg"><div class="vjb-src">' + CTX.map(function (c) { return '<button type="button" data-ctx="' + c[0] + '" aria-pressed="' + !!S.ctx[c[0]] + '">' + (S.ctx[c[0]] ? I.check : '<span class="vjb-plus">+</span>') + esc(c[1]) + '</button>'; }).join('') + '</div><div class="vjb-lv"><span class="vjb-meter"><i style="width:' + Math.round(cn / CTX.length * 100) + '%"></i></span><b>' + LV[0] + ' · ' + cn + ' of ' + CTX.length + ' connected</b><p>' + LV[1] + '</p><div class="vjb-two"><div><small>Mojo does on its own</small>' + LV[2].map(function (x) { return '<span>' + I.check + esc(x) + '</span>'; }).join('') + '</div><div><small>Asks you first</small>' + LV[3].map(function (x) { return '<span class="ask">' + esc(x) + '</span>'; }).join('') + '</div></div></div></div></section>';
    return h + pointer([['Everything Mojo did, and why:', '#w/ops/activity', 'Activity'], ['The limits Mojo works inside:', '#w/ops/rules', 'Routines and rules']]) + '</div>';
  }
  function wireJobs(root) {
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-job]'), p = e.target.closest('[data-job-pre]'), c = e.target.closest('[data-ctx]');
      if (b) { S.jobs[+b.getAttribute('data-job')] = +b.getAttribute('data-v'); }
      else if (p) { S.jobs = JOB_PRE.filter(function (x) { return x[0] === p.getAttribute('data-job-pre'); })[0][2].slice(); }
      else if (c) { var k = c.getAttribute('data-ctx'); S.ctx[k] = S.ctx[k] ? 0 : 1; }
      else if (e.target.closest('[data-jump-ctx]')) { e.preventDefault(); $('#vjb-ctx').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      else return;
      save(); var y = window.scrollY; render(); window.scrollTo(0, y);
    });
  }

  /* ---------- Ops › Activity: everything Mojo did, the evidence, and who said yes ---------- */
  var ACT_WHY = { Audience: 'Intent and engagement from Demandbase overnight', Journey: 'Booked meetings in Salesforce', Spend: 'Cost per opportunity over $7k for 3 weeks', Tracking: 'Pre-launch check found missing UTMs', 'Brand check': 'Your brand rules: logo spacing and footnotes', 'AI answers': 'Daily check of 60 buyer questions', Readout: 'Live Salesforce and ad platform numbers', Pace: 'Win-back pipeline vs plan' };
  function actRows() {
    var R = [], t = 0;
    (D.receipts || []).forEach(function (r, k) { var i = initiative(r.initiative); R.push({ when: ['Today, 6:10am', 'Today, 5:45am', 'Yesterday, 11:20pm', 'Yesterday, 4:02pm', 'Yesterday, 2:15pm', 'Mon, 8:00am', 'Mon, 7:30am', 'Sun, 9:00pm'][k % 8], what: r.title, why: ACT_WHY[r.type] || 'Within your rules', how: 'own', i: i, area: r.type, undo: /Paused|Added|Moved/.test(r.title) }); });
    Object.keys(S.resolved || {}).forEach(function (id) { var d = decision(id); if (!d) return; var who = routeTo(d.seat, d.initiative); R.unshift({ when: 'Just now', what: (d.options ? d.options[(S.picks || {})[d.id] || 0] : d.cta) + ' (' + d.title.replace(/\.$/, '') + ')', why: (DQ[d.id] || [])[3] || d.why, how: 'yes', who: who.name, i: initiative(d.initiative), area: 'Decision', undo: 1 }); });
    Object.keys(S.launched || {}).forEach(function (n) { R.unshift({ when: 'Today', what: 'Launched ' + n, why: 'Tracking, budget and audience checked before launch', how: 'yes', who: me().name, i: null, area: 'Launch', undo: 0 }); });
    return R;
  }
  function activityPage() {
    var R = actRows(), own = R.filter(function (r) { return r.how === 'own'; }).length;
    var h = '<div class="v-ns vact">' + wsHead('Activity', 'Everything Mojo did, the evidence behind it, and whether it acted on its own within your rules or after someone said yes. Anything Mojo did on its own can be undone.');
    h += mojoBrief('In the last 48 hours Mojo took <b>' + R.length + ' actions</b>: <b>' + own + ' on its own</b> inside your rules, and ' + (R.length - own) + ' after someone approved. Nothing went over a budget limit.', '<a href="' + HOME + '#w/ops/rules">Review the rules it works inside →</a>');
    var ini = {}; R.forEach(function (r) { if (r.i) ini[r.i.id] = r.i.name; });
    h += facetBar([{ k: 'how', label: 'Who decided', opts: [['own', 'Mojo, within your rules'], ['yes', 'A person said yes']] }, { k: 'ini', label: 'Initiative', opts: Object.keys(ini).map(function (k) { return [k, ini[k]]; }) }]);
    h += '<div class="vact-list">' + R.map(function (r, k) { return '<div class="vact-r" data-fx-row data-f-how="' + r.how + '" data-f-ini="' + (r.i ? r.i.id : '') + '"><span class="vact-t">' + esc(r.when) + '</span><span class="vact-dot ' + r.how + '"></span><div class="vact-b"><b>' + esc(r.what) + '</b><small><span>Why</span>' + esc(r.why) + '</small><small><span>Decided by</span>' + (r.how === 'own' ? 'Mojo, within your rules' : esc(r.who || 'You')) + (r.i ? ' · ' + esc(r.i.name) : '') + '</small></div>' + (r.undo ? '<button type="button" class="vcs-skip" data-act-undo="' + k + '">Undo</button>' : '<span></span>') + '</div>'; }).join('') + '<p class="vie-empty" data-fx-empty hidden>Nothing matches.</p></div>';
    return h + '</div>';
  }
  function wireActivity(root) { $$('[data-act-undo]', root).forEach(function (b) { b.addEventListener('click', function () { var r = b.closest('.vact-r'); r.classList.add('undone'); b.outerHTML = '<span class="vact-un">Undone</span>'; vToast('Undone. Mojo put it back the way it was and noted it in the log.'); }); }); }

  /* ---------- Initiative › Plan and limits: approve the plan once ---------- */
  var COOWN = [['Dana Whitfield', 'VP Sales', 'Co-owns the target accounts', 'Agreed on the 212 accounts'], ['Luis Ortega', 'RevOps', 'Defines what counts as qualified', 'Qualified = buying group of 3+ and a booked meeting'], ['Rob Feld', 'Finance', 'Sets the budget', ''], ['Nora Patel', 'Product marketing', 'Sets the message and claim rules', 'Claims need a source'], ['Theo Brandt', 'Brand', 'Approves the creative guardrails', 'Logo, type and tone rules set']];
  function planApprove(i) {
    S.planOk = S.planOk || {}; S.coSign = S.coSign || {};
    var src = flowSrc(i), bud = i.id === 'healthcare' ? 140 : i.id === 'winback' ? 45 : 30, ok = S.planOk[i.id];
    var sig = COOWN.map(function (c, k) { return !!(c[3] || (S.coSign[i.id] || {})[k]); }), waiting = COOWN.filter(function (c, k) { return !sig[k]; });
    var OWN = ['Add surging accounts to running plays', 'Move up to $5k a week between channels', 'Pause ads and emails that stop working', 'Make variations of approved creative', 'Route ready buying groups to their AE'], ASK = ['New audiences or segments', 'Budget moves over $5k (Priya), over $25k (Maya); new budget over $50k needs Finance too', 'New messages or claims', 'Anything touching a customer in an open deal'];
    var h = '<div class="vpa vpa2">' + mojoBrief(ok ? 'You approved this plan on ' + esc(ok) + '. Mojo runs it inside these limits and only comes back to you for the things that need a yes.' : 'Mojo drafted this plan from your goal and what worked before. <b>Approve it once</b> and Mojo runs it inside these limits.', '');
    var row = function (key, label, gist, viz, body) { return '<details class="vpa-row"' + (S.paOpen === key + i.id ? ' open' : '') + ' data-pa-row="' + key + '"><summary><span class="vpa-rl">' + label + '</span><span class="vpa-rg">' + gist + '</span><span class="vpa-rv">' + viz + '</span>' + I.chev + '</summary><div class="vpa-rb">' + body + '</div></details>'; };
    h += '<div class="vpa-sheet">';
    h += row('mix', 'Where the money goes', '$' + bud + 'k across ' + src.length + ' channels, most to ' + esc(src[0][0]), '<span class="vpa-stack">' + src.map(function (x, k) { return '<i style="flex:' + x[2] + ';background:' + FLOW_C[k % 5] + '" title="' + esc(x[0]) + ' ' + Math.round(x[2] * 100) + '%"></i>'; }).join('') + '</span>',
      '<div class="vpa-mix">' + src.map(function (x, k) { var sh = Math.round(x[2] * 100); return '<div class="vpa-m2"><i style="background:' + FLOW_C[k % 5] + '"></i><b>' + esc(x[0]) + '</b><span>' + sh + '%' + (x[4] ? ' · up to $' + Math.round(bud * x[2]) + 'k' : '') + '</span><small>' + (x[3] >= 1.15 ? 'Converts ' + x[3].toFixed(2).replace(/0$/, '') + '× your average, so it gets room to grow' : x[3] >= 1 ? 'Converts at about your average' : 'Below average; Mojo caps it and tests changes') + '</small></div>'; }).join('') + '</div>');
    h += row('lim', 'What Mojo does on its own', 'Moves up to $5k a week and keeps plays running; asks before anything new', '<span class="vpa-cnt"><b>' + OWN.length + '</b> on its own · <b>' + ASK.length + '</b> ask you</span>',
      '<div class="vjb-two"><div><small>On its own</small>' + OWN.map(function (x) { return '<span>' + I.check + esc(x) + '</span>'; }).join('') + '</div><div><small>Asks you first</small>' + ASK.map(function (x) { return '<span class="ask">' + esc(x) + '</span>'; }).join('') + '</div></div>');
    h += row('own', 'Who signs off', waiting.length ? waiting.map(function (c) { return esc(first(c[0])) + ' (' + esc(c[1]) + ')'; }).join(', ') + ' hasn’t yet' : 'Everyone has signed off', '<span class="vpa-avs">' + COOWN.map(function (c, k) { return '<span class="vrt-av' + (sig[k] ? ' ok' : ' no') + '" title="' + esc(c[0] + ', ' + c[1] + (sig[k] ? ': signed off' : ': not yet')) + '">' + c[0].split(' ').map(function (w) { return w[0]; }).join('') + '</span>'; }).join('') + '</span>',
      '<div class="vpa-col">' + COOWN.map(function (c, k) { return '<div class="vpa-c2' + (sig[k] ? ' on' : '') + '"><b>' + c[0] + '</b><em>' + c[1] + ' · ' + c[2].charAt(0).toLowerCase() + c[2].slice(1) + '</em>' + (sig[k] ? '<span class="vpa-ok">' + I.check + (c[3] ? esc(c[3]) : 'Signed off') + '</span>' : '<button type="button" class="vpa-ask" data-pa-ask="' + k + '">Ask in Slack →</button>') + '</div>'; }).join('') + '</div>');
    h += '</div>';
    h += '<div class="vpa-go" id="vpa-go">' + (ok ? '<span class="vpa-done">' + I.check + 'Approved ' + esc(ok) + '</span><button type="button" class="vcs-skip" data-pa-undo>Reopen the plan</button>' : '<button type="button" class="vt-btn primary" data-pa-ok>Approve the plan</button><span>' + (waiting.length ? 'Mojo holds anything that needs ' + waiting.map(function (c) { return first(c[0]); }).join(' or ') + ' until they sign off.' : 'Everyone has signed off.') + '</span>') + '</div>';
    return h + '</div>';
  }
  function wirePlanApprove(i) {
    var root = $('.vpa'); if (!root) return;
    root.addEventListener('click', function (e) {
      var a = e.target.closest('[data-pa-ask]');
      if (a) { var k = +a.getAttribute('data-pa-ask'); S.coSign[i.id] = S.coSign[i.id] || {}; a.outerHTML = '<span class="vpa-wait">Asked in Slack</span>'; setTimeout(function () { S.coSign[i.id][k] = 1; save(); vToast('<b>' + esc(first(COOWN[k][0])) + ' signed off</b> on the ' + esc(i.name) + ' plan.'); if (route().page === 'i') render(); }, 1800); return; }
      if (e.target.closest('[data-pa-ok]')) { S.planOk[i.id] = tzLong(TODAY, { month: 'short', day: 'numeric' }); save(); vToast('Plan approved. Mojo runs it inside these limits.'); render(); return; }
      if (e.target.closest('[data-pa-undo]')) { delete S.planOk[i.id]; save(); render(); return; }
      if (e.target.closest('[data-pa-jump]')) { e.preventDefault(); $('#vpa-go').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
    $$('[data-pa-row]', root).forEach(function (d) { d.addEventListener('toggle', function () { if (d.open) { S.paOpen = d.getAttribute('data-pa-row') + i.id; $$('[data-pa-row]', root).forEach(function (o) { if (o !== d) o.open = false; }); } else if (S.paOpen === d.getAttribute('data-pa-row') + i.id) S.paOpen = ''; }); });
  }
  /* ---------- Ops › Lead routing: who holds what, how long it waited, and the list. Linked: pick an AE or a bar and the rest follow. ---------- */
  function routingView(q) {
    S.hand = S.hand || {};
    var list = acctAll().filter(function (a) { return a.stage === 'Sales-ready' || a.stage === 'Opportunity'; });
    var wait = list.filter(function (a) { return !S.hand[a.slug] && a.stage === 'Sales-ready' && handState(a) === 'waiting'; }).sort(function (a, b) { return b.waitH - a.waitH; });
    var AE = {}; list.forEach(function (a) { var e = AE[a.ae] = AE[a.ae] || { n: a.ae, all: 0, wait: 0, late: 0, sum: 0 }; e.all++; if (wait.indexOf(a) > -1) { e.wait++; e.sum += a.waitH; if (a.waitH > 4) e.late++; } });
    var aes = Object.keys(AE).map(function (k) { return AE[k]; }).sort(function (a, b) { return b.late - a.late || b.wait - a.wait; });
    var late = wait.filter(function (a) { return a.waitH > 4; }), worst = aes[0];
    var h = '<div class="v-ns vrt">' + wsHead('Lead routing and handoffs', 'Who each sales-ready account went to and how long it has waited. The goal is under 4 hours. Pick an AE or a bar to narrow everything on the page.');
    h += mojoBrief('Mojo routed <b>' + list.length + ' accounts</b> to ' + aes.length + ' AEs this week, each with the buying group and talking points in Slack and Salesforce. ' + (late.length ? '<b>' + late.length + (late.length === 1 ? ' has' : ' have') + ' waited over 4 hours</b>' : '<b>None has waited over 4 hours</b>; ' + wait.length + ' ' + (wait.length === 1 ? 'is' : 'are') + ' still waiting') + (worst && worst.late ? (worst.late === late.length ? (late.length === 1 ? ', in ' : ', all in ') : ', ' + worst.late + ' of them in ') + esc(first(worst.n)) + '’s queue' : '') + '.', worst && worst.late ? '<a href="#" data-rt-pick="' + esc(worst.n) + '">See ' + esc(first(worst.n)) + '’s queue →</a>' : wait.length ? '<a href="#" data-rt-scroll>Send the ' + wait.length + ' still waiting →</a>' : '');
    var mx = Math.max.apply(null, wait.map(function (a) { return a.waitH; }).concat([8]));
    h += '<div class="vrt-grid"><section class="vrt-ae"><h3 class="v-sub-h">By AE <small>Waiting now</small></h3>' + aes.map(function (e) { var avg = e.wait ? Math.round(e.sum / e.wait * 10) / 10 : 0; return '<button type="button" class="vrt-aer" data-rt-ae="' + esc(e.n) + '"><span class="vrt-av">' + esc(e.n.split(' ').map(function (w) { return w[0]; }).join('')) + '</span><span class="vrt-nm"><b>' + esc(e.n) + '</b><small>' + e.all + ' routed · ' + (e.wait ? 'avg wait ' + avg + 'h' : 'nothing waiting') + '</small></span>' + (e.late ? '<em>' + e.late + ' late</em>' : e.wait ? '<i>' + e.wait + ' waiting</i>' : '<i class="ok">' + I.check + '</i>') + '</button>'; }).join('') + '</section>';
    h += '<section class="vrt-ch"><h3 class="v-sub-h">How long each account has waited <small>Hours since Mojo marked it sales-ready</small></h3><div class="vrt-bars" style="--goal:' + (4 / mx * 100) + '%"><span class="vrt-goal"><small>4h goal</small></span>' + wait.map(function (a) { return '<button type="button" class="vrt-b' + (a.waitH > 4 ? ' late' : '') + '" data-rt-b="' + a.slug + '" data-rt-bae="' + esc(a.ae) + '"><span class="vrt-bn">' + esc(a.name) + '</span><span class="vrt-bt"><i style="width:' + (a.waitH / mx * 100) + '%"></i></span><span class="vrt-bh">' + a.waitH + 'h</span></button>'; }).join('') + (wait.length ? '' : '<p class="vie-empty">Nothing is waiting. Every sales-ready account has an AE on it.</p>') + '</div></section></div>';
    h += salesFeedback();
    h += '<div class="vrt-flt" hidden><span>Showing <b data-rt-who></b></span><button type="button" class="vfx-clear" data-rt-clear>Show every AE</button></div>';
    return h + '<h3 class="v-sub-h vrt-lh">Every handoff <small>Send, hold back, or see what sales did with each one</small></h3>' + handoffList({}).replace('<div class="v-ns vac">', '<div class="vac vrt-list">').replace(/<header class="vopt-h">[\s\S]*?<\/header>/, '').replace(/<div class="vho-sum">[\s\S]*?<\/div><\/div>/, '') + '</div>';
  }
  function wireRouting(root) {
    var pick = '';
    var apply = function () {
      $$('[data-rt-ae]', root).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-rt-ae') === pick); b.classList.toggle('dim', !!pick && b.getAttribute('data-rt-ae') !== pick); });
      $$('[data-rt-b]', root).forEach(function (b) { b.hidden = !!pick && b.getAttribute('data-rt-bae') !== pick; });
      $$('.vrt-list .vac-r[data-ho-ae]', root).forEach(function (r) { r.hidden = !!pick && r.getAttribute('data-ho-ae') !== pick; });
      var f = $('.vrt-flt', root); f.hidden = !pick; $('[data-rt-who]', f).textContent = pick;
    };
    root.addEventListener('click', function (e) {
      var a = e.target.closest('[data-rt-ae],[data-rt-pick]'); if (a) { e.preventDefault(); var n = a.getAttribute('data-rt-ae') || a.getAttribute('data-rt-pick'); pick = pick === n && a.hasAttribute('data-rt-ae') ? '' : n; apply(); return; }
      if (e.target.closest('[data-rt-clear]')) { pick = ''; apply(); return; }
      if (e.target.closest('[data-rt-scroll]')) { e.preventDefault(); var fb = $('[data-ho-send]', root); if (fb) { var rr = fb.closest('.vac-r'); rr.scrollIntoView({ behavior: 'smooth', block: 'center' }); rr.classList.remove('v-flash'); void rr.offsetWidth; rr.classList.add('v-flash'); } return; }
      var b = e.target.closest('[data-rt-b]'); if (b) { var r = $('.vrt-list .vac-r[data-ho-slug="' + b.getAttribute('data-rt-b') + '"]', root); if (r) { r.scrollIntoView({ behavior: 'smooth', block: 'center' }); r.classList.remove('v-flash'); void r.offsetWidth; r.classList.add('v-flash'); } }
    });
    var hi = function (slug, on) { $$('[data-rt-b="' + slug + '"], .vrt-list .vac-r[data-ho-slug="' + slug + '"]', root).forEach(function (x) { x.classList.toggle('hl', on); }); };
    root.addEventListener('mouseover', function (e) { var t = e.target.closest('[data-rt-b], .vrt-list .vac-r[data-ho-slug]'); if (t) hi(t.getAttribute('data-rt-b') || t.getAttribute('data-ho-slug'), true); });
    root.addEventListener('mouseout', function (e) { var t = e.target.closest('[data-rt-b], .vrt-list .vac-r[data-ho-slug]'); if (t) hi(t.getAttribute('data-rt-b') || t.getAttribute('data-ho-slug'), false); });
  }
  function handoffList(q) {
    S.hand = S.hand || {};
    var list = acctAll().filter(function (a) { return (a.stage === 'Sales-ready' || a.stage === 'Opportunity') && (!q || !q.from || a.inis.indexOf(q.from) > -1); });
    var waiting = list.filter(function (a) { return !S.hand[a.slug] && a.stage === 'Sales-ready'; }), late = waiting.filter(function (a) { return a.waitH > 4; });
    var h = '<div class="v-ns vac"><header class="vopt-h"><div><h2>Sales handoffs</h2><p>Accounts Mojo thinks are ready for sales, and how long each has waited. The goal is under 4 hours. Each one goes to the AE in Slack and Salesforce with the buying group and talking points.</p></div></header>';
    h += '<div class="vho-sum"><div><b>' + waiting.length + '</b><span>waiting for an AE</span></div><div class="' + (late.length ? 'warn' : '') + '"><b>' + late.length + '</b><span>over 4 hours</span></div><div><b>92%</b><span>on time this quarter</span></div><div><b>52</b><span>meetings accepted</span></div></div>';
    h += '<div class="vac-t vho"><div class="vac-r vac-h"><span></span><span>Account</span><span>Why it’s ready</span><span>AE</span><span>Waiting</span><span></span></div>' + list.map(function (a) {
      var st = handState(a); if (st === 'waiting') st = '';
      return '<div class="vac-r" data-ho-ae="' + esc(a.ae) + '" data-ho-slug="' + a.slug + '"><span></span><a class="vac-a" href="' + HOME + '#acct/' + a.slug + '">' + acctLogo(a) + '<span><b>' + esc(a.name) + '</b><small>' + stagePill(a.stage) + ' ' + a.engaged + ' active</small></span></a><span class="vac-why">' + esc(a.why) + '</span><span class="vho-ae">' + esc(a.ae) + '</span><span class="vho-w' + (!st && a.waitH > 4 ? ' late' : '') + '">' + (st ? '—' : a.waitH + 'h') + '</span><span class="vho-a">' + (st === 'accepted' ? '<em class="ok">' + I.check + 'Accepted</em>' : st === 'sent' ? '<em>' + I.check + 'Sent</em>' : st === 'nurture' ? '<em>Recycled to nurture</em>' : st === 'rejected' ? '<span class="vho-rej"><em class="rej">Rejected: ' + esc(rejWhy(a)) + '</em><small>Mojo changed: ' + esc(REJ_FIX[rejWhy(a)] || 'its readiness scoring') + '</small></span>' : '<button type="button" class="vt-btn primary" data-ho-send="' + a.slug + '">Send to ' + esc(a.ae.split(' ')[0]) + '</button><button type="button" class="vr-link" data-ho-back="' + a.slug + '">Not yet</button>') + '</span></div>';
    }).join('') + '</div>' + sentLog() + '<p class="v-ns-pointer">Closed-lost deals come back to Mojo after 7 days and go into nurture. <a href="' + HOME + '#w/rules">See the rules →</a></p></div>';
    return h;
  }
  function sentLog() {
    var accts = acctAll(), live = sigAll().filter(function (g) { return g.live; });
    return '<section class="vsig-sec"><h3 class="v-sub-h">Signals sent to sales this week <small>Where each one went and what happened</small><a href="' + HOME + '#signals">Routines →</a></h3><div class="vac-t vsig-del"><div class="vac-r vac-h"><span></span><span>Account</span><span>Signal</span><span>Sent to</span><span>When</span><span>What happened</span></div>' + live.slice(0, 6).map(function (g, n) {
      var a2 = accts[n % accts.length], res = [['Meeting booked', 'ok'], ['AE replied in Slack', ''], ['Called within 1h', 'ok'], ['Not acted on yet', 'warn'], ['Opp created', 'ok'], ['Snoozed 1 week', '']][n];
      return '<div class="vac-r"><span></span><a class="vac-a" href="' + HOME + '#acct/' + a2.slug + '">' + acctLogo(a2) + '<span><b>' + esc(a2.name) + '</b><small>' + esc(a2.people[0].name + ', ' + a2.people[0].role) + '</small></span></a><a class="vsig-dn" href="' + HOME + '#signals/s/' + g.id + '">' + esc(g.name) + '</a><span class="vsig-to"><span class="vsig-logos">' + sigLogos(g.to, SIG_TO) + '</span>' + esc(g.who === 'AE' ? a2.ae : g.who) + '</span><span class="vsig-when">' + ['Today 9:12', 'Today 8:40', 'Yesterday', 'Yesterday', 'Mon', 'Mon'][n] + '</span><span class="vsig-res ' + res[1] + '">' + res[0] + '<button type="button" class="vsig-nf" data-sig-nf="' + esc(g.name) + '">Not a fit?</button></span></div>';
    }).join('') + '</div></section>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-sig-nf]'); if (!b) return;
    var row = b.closest('.vac-r'), res = b.parentElement, was = res.innerHTML, nm = b.getAttribute('data-sig-nf');
    row.classList.add('vsig-nfrow'); res.innerHTML = '<span class="vsig-nfd">Marked not a fit</span>';
    vToast('Got it. “' + esc(nm) + '” will skip accounts like this one, and the AE won’t be pinged for it again.', function () { row.classList.remove('vsig-nfrow'); res.innerHTML = was; });
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-ap]'); if (!t) return;
    var k = t.getAttribute('data-ap'); S.auto = S.auto || {}; S.auto[k] = !S.auto[k]; save();
    t.setAttribute('aria-checked', !!S.auto[k]); var box = t.closest('.vap'); if (box) { box.classList.toggle('on', !!S.auto[k]); $('.vap-h small', box).textContent = S.auto[k] ? 'Mojo runs this campaign inside these limits and reports every Monday.' : 'Let Mojo run this campaign inside limits you set.'; }
    vToast(S.auto[k] ? 'Autopilot is on. Mojo reports what it changed every Monday, and you can undo any change.' : 'Autopilot is off. Changes come to you in the Feed.');
  });
  document.addEventListener('change', function (e) { var t = e.target.closest && e.target.closest('[data-ap-cap]'); if (!t) return; S.autoCap = S.autoCap || {}; S.autoCap[t.getAttribute('data-ap-cap')] = t.value; save(); });
  var AF_NAME = { all: 'All target accounts', surging: 'Surging accounts', ready: 'Ready for sales', cooling: 'Going cold' }, AF_RULE = { all: 'Every target account', surging: 'Accounts researching your topics more than usual right now', ready: 'Accounts at the sales-ready or opportunity stage', cooling: 'Accounts whose engagement dropped in the last 30 days' };
  function saveAudPop(btn, slugs, af, q) {
    var n = slugs.length; if (!slugs.isAll) af = af === 'all' ? af : af + '-sub'; var nm = (AF_NAME[af] ? AF_NAME[af] : 'Hand-picked accounts') + ', ' + 'Dec 12', ini = (q && q.from) || D.initiatives[0].id;
    openPop(btn, '<div class="vsa"><span class="vsa-k">New audience from ' + n + ' account' + (n === 1 ? '' : 's') + '</span><label class="vsa-name"><span class="vh">Name</span><input type="text" data-sa-n value="' + esc(nm) + '" aria-label="Audience name">' + I.pencil2 + '</label><fieldset><label class="vsa-o"><input type="radio" name="sa-k" value="live"' + (AF_NAME[af] && af !== 'all' ? ' checked' : ' disabled') + '><span><b>Keep it updated</b><small>' + (AF_NAME[af] && af !== 'all' ? 'New accounts join when they match “' + esc(AF_NAME[af]) + '”; ones that stop matching leave' : 'Only for a whole filter, like Surging. Use “Save these as an audience” for that') + '</small></span></label><label class="vsa-o"><input type="radio" name="sa-k" value="fixed"' + (AF_NAME[af] && af !== 'all' ? '' : ' checked') + '><span><b>Just these ' + n + '</b><small>A fixed list. Nothing joins or leaves unless you change it</small></span></label></fieldset><label>For<select data-sa-i>' + initiatives().map(function (i) { return '<option value="' + i.id + '"' + (i.id === ini ? ' selected' : '') + '>' + esc(i.name) + '</option>'; }).join('') + '</select></label><p class="vsa-note">Nothing is sent anywhere yet. You choose which campaigns use it next.</p><div class="vsa-f"><button type="button" class="vie-lnk" data-sa-x>Cancel</button><button type="button" class="vt-btn primary" data-sa-go>Make audience</button></div></div>', 340);
    var pop = $('.vg-pop') || document; var x = $('[data-sa-x]', pop); var ni = $('[data-sa-n]', pop); if (ni) { ni.focus(); ni.select(); ni.addEventListener('keydown', function (e) { if (e.key === 'Enter') $('[data-sa-go]', pop).click(); }); } if (x) x.addEventListener('click', function () { closePop(true); });
    $('[data-sa-go]', pop).addEventListener('click', function () {
      var name = ($('[data-sa-n]', pop).value || nm).trim(), live = ($('input[name=sa-k]:checked', pop) || {}).value === 'live', iid = $('[data-sa-i]', pop).value;
      S.newAud = S.newAud || []; S.newAud.unshift({ ini: iid, l: [name, live ? 'Saved segment' : 'Hand-picked', n, (n * 6) + ' contacts', 'Not used yet', live ? 'Updates daily' : 'Fixed list', live ? AF_RULE[af] : 'These ' + n + ' accounts, picked from Accounts', 'New', slugs.slice()] });
      save(); closePop(true); location.hash = '#w/audiences/list?n=' + slugify(name); vToast('Made “' + esc(name) + '” with ' + n + ' accounts. Next: pick the campaigns that should use it.');
    });
  }
  function wireAccounts(root) {
    wireAudDetail(root);
    var bar = $('.vac-bar', root);
    if (bar) {
      var q = route().q || {}, af = q.af || 'all', sel = function () { return $$('.vac-t input[type=checkbox][value]', root).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }); };
      var upd = function () { var s = sel(); bar.hidden = !s.length; $('[data-vac-n]', bar).textContent = s.length + ' selected'; var all = $('[data-vac-all]', root); if (all) all.checked = s.length && s.length === $$('.vac-t input[value]', root).length; $$('.vac-t a.vac-r', root).forEach(function (r) { var c = $('input[value]', r); r.classList.toggle('sel', !!(c && c.checked)); }); };
      $$('[data-vac-ck]', root).forEach(function (l) { l.addEventListener('click', function (e) { e.stopPropagation(); if (e.target.tagName !== 'INPUT') { e.preventDefault(); var c = $('input', l); c.checked = !c.checked; c.dispatchEvent(new Event('change')); } }); });
      $$('.vac-t input[value]', root).forEach(function (c) { c.addEventListener('change', upd); c.addEventListener('click', function (e) { e.stopPropagation(); }); });
      var all = $('[data-vac-all]', root); if (all) all.addEventListener('change', function () { $$('.vac-t input[value]', root).forEach(function (c) { c.checked = all.checked; }); upd(); });
      $$('.vac-t a.vac-r', root).forEach(function (a) { a.addEventListener('click', function (e) { if (e.target.closest('[data-vac-ck]')) e.preventDefault(); }); });
      $('[data-vac-clr]', bar).addEventListener('click', function () { $$('.vac-t input', root).forEach(function (c) { c.checked = false; }); upd(); });
      $('[data-vac-save]', bar).addEventListener('click', function (e) { e.stopPropagation(); var s = sel(); s.isAll = s.length === $$('.vac-t input[value]', root).length; saveAudPop(e.currentTarget, s, af, q); });
      $('[data-vac-add]', bar).addEventListener('click', function (e) { e.stopPropagation(); var s = sel(), b = e.currentTarget; openPop(b, '<div class="vsa"><h4>Add ' + s.length + ' to…</h4>' + audRows().slice(0, 6).map(function (r) { return '<button type="button" class="vsa-pick" data-sa-to="' + esc(r[1][0]) + '"><b>' + esc(r[1][0]) + '</b><small>' + Number(r[1][2]).toLocaleString() + ' accounts · ' + esc(r[0].name) + '</small></button>'; }).join('') + '</div>', 320); $$('[data-sa-to]', $('.vg-pop') || document).forEach(function (p) { p.addEventListener('click', function () { var nm = p.getAttribute('data-sa-to'); closePop(true); vToast('Added ' + s.length + ' accounts to “' + esc(nm) + '”. Campaigns using it pick them up on the next sync.', function () { vToast('Removed them again.'); }); $$('.vac-t input', root).forEach(function (c) { c.checked = false; }); upd(); }); }); });
      var mk = $('[data-vac-mk]', root); if (mk) mk.addEventListener('click', function (e) { e.stopPropagation(); var s = $$('.vac-t input[value]', root).map(function (c) { return c.value; }); s.isAll = true; saveAudPop(mk, s, af, q); });
    }
    $$('[data-ho-send]', root).forEach(function (b) { b.addEventListener('click', function () { var a = acctBy(b.getAttribute('data-ho-send')); S.hand[a.slug] = 'sent'; save(); render(); chatSay('Sent <b>' + esc(a.name) + '</b> to ' + esc(a.ae) + ' in Slack and Salesforce, with the buying group and talking points.'); }); });
    $$('[data-ho-back]', root).forEach(function (b) { b.addEventListener('click', function () { S.hand[b.getAttribute('data-ho-back')] = 'nurture'; save(); render(); }); });
  }
  /* ---------- Signals: moments that matter, delivered to sales, no marketing automation needed ---------- */
  I.x2 = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  I.undo2 = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>';
  I.signal = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4.5 13.5H12L11 22l8.5-11.5H12z"/></svg>';
  var SIG_SRC = { demandbase: ['demandbase.png', 'Demandbase intent'], web: ['ga4-clean.svg', 'Website'], salesforce: ['salesforce.png', 'Salesforce'], linkedin: ['linkedin.png', 'LinkedIn'], gong: ['gong.svg', 'Gong calls'], aeo: ['aeo-claude.ico', 'AI answers'], product: ['moj-mdot.svg', 'Product usage'], g2: ['moj-mdot.svg', 'G2 reviews'], webhook: ['moj-mdot.svg', 'Webhook'] };
  var SIG_TO = { slack: ['slack.svg', 'Slack'], salesforce: ['salesforce.png', 'Salesforce task'], email: ['moj-mdot.svg', 'Email'], linkedin: ['linkedin.png', 'LinkedIn audience'], mojo: ['moj-mdot.svg', 'Mojo play'] };
  var SIGNALS = [
    { id: 'surge', name: 'Buying group is reading', when: '3 or more people from a target account read healthcare content within 7 days', unless: 'they already have an open opportunity', then: 'Tell the account’s AE in Slack with who read what and 3 talking points, and add a Salesforce task', src: ['demandbase', 'web'], to: ['slack', 'salesforce'], who: 'AE', fired: 14, acted: 86, mtgs: 5, live: 1, mkto: 'Lead score > 80 → MQL' },
    { id: 'pricing', name: 'Pricing page, twice', when: 'someone from a target account visits the pricing page twice in 14 days', unless: 'the visitor is an existing customer', then: 'Message the SDR in Slack within 5 minutes with the person, the pages and a suggested first line', src: ['web', 'demandbase'], to: ['slack'], who: 'SDR', fired: 9, acted: 92, mtgs: 4, live: 1, mkto: 'Pricing page smart campaign' },
    { id: 'champion', name: 'Champion changed jobs', when: 'a contact who was on a won deal starts a new job at a target account', unless: '', then: 'Draft a congrats note from their old AE, and start a 3-touch play for their new company', src: ['salesforce', 'linkedin'], to: ['email', 'mojo'], who: 'AE', fired: 3, acted: 100, mtgs: 2, live: 1, mkto: '' },
    { id: 'gong', name: 'Competitor came up on a call', when: 'a competitor is named on a sales call with an open opportunity', unless: '', then: 'Send the AE the right battlecard and add the buying group to the comparison ads', src: ['gong', 'salesforce'], to: ['slack', 'linkedin'], who: 'AE', fired: 6, acted: 67, mtgs: 0, live: 1, mkto: '' },
    { id: 'aeo', name: 'An AI answer recommends a rival', when: 'ChatGPT or Claude recommends a competitor for a question your buyers ask', unless: '', then: 'Tell the web team, and draft a page that answers the question better', src: ['aeo'], to: ['mojo', 'slack'], who: 'Web team', fired: 4, acted: 75, mtgs: 0, live: 1, mkto: '' },
    { id: 'cold', name: 'Going quiet', when: 'an account in an open opportunity has no activity for 21 days', unless: 'a meeting is already booked', then: 'Nudge the AE and switch the account to the re-engage ads', src: ['salesforce', 'demandbase'], to: ['slack', 'linkedin'], who: 'AE', fired: 7, acted: 57, mtgs: 1, live: 1, mkto: 'Re-engagement nurture (7 emails)' },
    { id: 'usage', name: 'Free trial hits the paywall', when: 'a trial account uses a paid feature 3 times', unless: '', then: 'Create a Salesforce task for the AE with what they tried', src: ['product'], to: ['salesforce', 'slack'], who: 'AE', fired: 0, acted: 0, mtgs: 0, live: 0, mkto: 'PQL scoring model', draft: 1 }
  ];
  var CHECKS = [
    { id: 'pacing', name: 'Flight balance review', every: 'Every 2 hours.', does: 'Checks every flight against its plan and moves budget inside your rules when one runs hot or cold.', src: ['linkedin', 'demandbase'], to: ['mojo'], who: 'Mojo, inside your rules', last: '9:00', found: 3 },
    { id: 'fatigue', name: 'Creative fatigue watch', every: 'Weekly.', does: 'Flags ads whose frequency is climbing while clicks fall, and drafts fresh angles.', src: ['linkedin'], to: ['mojo'], who: 'To your feed', last: 'Mon', found: 2 },
    { id: 'tracking', name: 'Tracking integrity', every: 'Daily.', does: 'Catches campaigns that stopped counting conversions before the numbers go wrong.', src: ['salesforce', 'web'], to: ['slack'], who: 'To the campaign owner', last: '6:00', found: 6 },
    { id: 'weekly', name: 'Weekly report writer', every: 'Mondays.', does: 'Writes your brief for the week from what changed, with the one thing to do first.', src: ['salesforce', 'demandbase', 'linkedin'], to: ['email'], who: 'To you', last: 'Mon', found: 1 },
    { id: 'wrap', name: 'Friday wrap', every: 'Fridays at 3pm.', does: 'Drafts the team update for #marketing, leading with the week’s win. You post it.', src: ['salesforce', 'linkedin'], to: ['slack'], who: 'To #marketing, after you OK it', last: 'Fri', found: 1 },
    { id: 'aeocheck', name: 'AI answer check', every: 'Daily.', does: 'Asks ChatGPT, Claude and Perplexity your buyers’ questions and tracks whether you come up.', src: ['aeo'], to: ['mojo'], who: 'To the web team', last: '7:30', found: 4 }
  ];
  var FJOBS = [
    ['Know which accounts are ready', 'Readiness comes from what the whole buying group is doing across every channel, not one person’s points.', 'surge', 'Lead scoring model', 2],
    ['Get the right rep on it, fast', 'The account owner hears in Slack or Salesforce within minutes, with who, what and a first line.', 'pricing', 'Form-fill routing, pricing page alerts', 3],
    ['Keep warm accounts warm', 'Each person gets the next step that fits what they’ve seen: an ad, an email or a call from their AE.', 'cold', 'Two nurture streams (19 emails)', 2],
    ['Follow up after events', 'One note per attendee, written from what they asked and who they listened to.', 'champion', 'Webinar follow-up (3 emails)', 1],
    ['Bring back accounts that went quiet', 'Switches the account to re-engage ads and nudges the AE before it goes cold.', 'cold', 'Re-engagement nurture', 1],
    ['Send the newsletter', 'Still email. Mojo can write and send it, or your current tool keeps doing it.', '', 'Weekly newsletter', 1]
  ];
  function sigAll() { S.sigOn = S.sigOn || {}; return SIGNALS.concat(S.sigCustom || []).map(function (g) { var o = Object.assign({}, g); if (S.sigOn[g.id] != null) o.live = S.sigOn[g.id]; return o; }); }
  function sigById(id) { return sigAll().filter(function (g) { return g.id === id; })[0]; }
  function sigLogos(keys, map) { return keys.map(function (k) { var x = map[k]; return x ? '<img src="assets/' + x[0] + '" alt="' + esc(x[1]) + '" title="' + esc(x[1]) + '">' : ''; }).join(''); }
  function renderSignals(a) {
    var tab = a === 'checks' ? 'checks' : a === 'delivered' ? 'delivered' : a === 'switch' || a === 'jobs' ? 'switch' : a === 'new' ? 'new' : a === 's' ? 's' : 'lib';
    $('.wtitle').innerHTML = tab === 'new' || tab === 's' ? '<a class="v-crumb" href="' + HOME + '#signals">Routines</a><span class="v-crumb-sep">/</span><span class="v-cur">' + (tab === 'new' ? 'New signal' : esc((sigById(route().b) || {}).name || 'Signal')) + '</span>' : '<span class="v-cur">Routines</span>';
    document.title = 'Routines · Mojo';
    if (tab === 'new' || tab === 's') { $('#v-tabs').innerHTML = ''; return sigBuilder(tab === 's' ? sigById(route().b) : null); }
    setTabs([[HOME + '#signals', 'lib', 'When a signal fires'], [HOME + '#signals/checks', 'checks', 'On a schedule'], [HOME + '#signals/jobs', 'switch', 'Follow-up jobs']], tab, '<button type="button" class="mojo-create-cta aud-create-cta" data-sig-new>' + I.plus + 'New signal</button>');
    var sn = $('[data-sig-new]'); if (sn) sn.addEventListener('click', function () { S.sigDraft = null; save(); location.hash = '#signals/new'; });
    var all = sigAll(), live = all.filter(function (g) { return g.live; }), h = '<div class="v-ns vsig">';
    if (tab === 'lib') {
      h += '<header class="vsig-h"><h2>Routines</h2><p>Every “when this happens, do that” in one place. Some fire on a signal, when an account does something that matters, and reach the right person in the tool they already use. Others run on a schedule. Each one uses Mojo’s skills to do the work. Describe a new one in plain words and it’s live in a minute.</p></header>';
      h += '<div class="vho-sum"><div><b>' + live.reduce(function (s, g) { return s + g.fired; }, 0) + '</b><span>signals sent to sales this week</span></div><div><b>81%</b><span>acted on within 4 hours</span></div><div><b>' + live.reduce(function (s, g) { return s + g.mtgs; }, 0) + '</b><span>became meetings</span></div><div><b>' + live.length + '</b><span>signals live</span></div></div>';
      h += '<a class="vsig-switch" href="' + HOME + '#signals/jobs"><span class="vsig-sw-ic"><img src="assets/moj-mdot.svg" alt=""></span><span><b>Follow-up, without the flowcharts.</b><small>Signals now cover 5 of the 6 follow-up jobs your team does today. Nothing you have running changes until you say so.</small></span><em>See the jobs →</em></a>';
      h += '<div class="vsig-list">' + all.map(function (g) {
        return '<div class="vsig-r' + (g.live ? '' : ' off') + '"><a class="vsig-main" href="' + HOME + '#signals/s/' + g.id + '"><b>' + esc(g.name) + (g.draft ? '<em class="vsig-draft">Draft</em>' : '') + '</b><p><span>When</span> ' + esc(g.when) + (g.unless ? ', <span>unless</span> ' + esc(g.unless) : '') + '. <span>Then</span> ' + esc(g.then.charAt(0).toLowerCase() + g.then.slice(1)) + '.</p></a><span class="vsig-flow"><span class="vsig-logos">' + sigLogos(g.src, SIG_SRC) + '</span><i>→</i><span class="vsig-logos">' + sigLogos(g.to, SIG_TO) + '</span><small>to ' + esc(g.who) + '</small></span><span class="vsig-n"><b>' + g.fired + '</b><small>this week</small></span><span class="vsig-n"><b>' + (g.fired ? g.acted + '%' : '—') + '</b><small>acted on</small></span><button type="button" class="fx-ikeep" role="switch" aria-checked="' + !!g.live + '" aria-label="Turn ' + esc(g.name) + ' on or off" data-sig-on="' + g.id + '"><i></i></button></div>';
      }).join('') + '</div><a class="vsig-add" href="' + HOME + '#signals/new">' + I.plus + 'Describe a new signal</a>';
    } else if (tab === 'checks') {
      S.chkOn = S.chkOn || {};
      h += '<header class="vsig-h"><h2>On a schedule</h2><p>Routines that run on a clock instead of a signal. They keep the plan honest and write the updates nobody has time for. Anything they find shows up in your feed.</p></header><div class="vsig-list">' + CHECKS.map(function (c) { var on = S.chkOn[c.id] != null ? S.chkOn[c.id] : 1; return '<div class="vsig-r' + (on ? '' : ' off') + '"><div class="vsig-main"><b>' + esc(c.name) + '</b><p><span>' + esc(c.every) + '</span> ' + esc(c.does) + '</p></div><span class="vsig-flow"><span class="vsig-logos">' + sigLogos(c.src, SIG_SRC) + '</span><i>→</i><span class="vsig-logos">' + sigLogos(c.to, SIG_TO) + '</span><small>' + esc(c.who) + '</small></span><span class="vsig-n"><b>' + esc(c.last) + '</b><small>last run</small></span><span class="vsig-n"><b>' + c.found + '</b><small>found this week</small></span><button type="button" class="fx-ikeep" role="switch" aria-checked="' + !!on + '" aria-label="Turn ' + esc(c.name) + ' on or off" data-chk-on="' + c.id + '"><i></i></button></div>'; }).join('') + '</div>';
      var rall = rptAll(), sch = rall.filter(function (x) { return rSched(x).cad !== 'none'; });
      h += '<section class="vsig-sec"><h3 class="v-sub-h">Report sends <small>Mojo refreshes the numbers, writes the read and sends each one</small><a href="' + HOME + '#reports/all">All reports →</a></h3><div class="vsig-list">' + sch.map(function (x) { var sd = rSched(x); return '<div class="vsig-r' + (sd.paused ? ' off' : '') + '"><a class="vsig-main" href="' + HOME + '#reports/' + x.id + '"><b>' + esc(x.name) + '</b><p><span>' + esc(CAD[sd.cad][0]) + '.</span> Sends to ' + esc(sd.to) + '.</p></a><span class="vsig-flow"><span class="vsig-logos">' + sigLogos(['salesforce'], SIG_SRC) + '</span><i>→</i><span class="vsig-logos">' + sigLogos([/#|slack/i.test(sd.to) ? 'slack' : 'email'], SIG_TO) + '</span><small>' + esc(sd.to) + '</small></span><span class="vsig-n"><b>' + (sd.paused ? '—' : esc(CAD[sd.cad][1])) + '</b><small>next send</small></span><span class="vsig-n"></span><button type="button" class="fx-ikeep" role="switch" aria-checked="' + !sd.paused + '" data-r-pause="' + x.id + '" aria-label="Pause or resume ' + esc(x.name) + '"><i></i></button></div>'; }).join('') + '</div></section>';
    } else if (tab === 'delivered') { location.replace(HOME + '#w/pipeline/handoffs'); return;
    } else if (tab === '__delivered_unused') {
      var accts = acctAll();
      h += '<header class="vsig-h"><h2>Sent to sales</h2><p>Every signal Mojo delivered this week, where it went, and what happened next. Sales sees these in Slack and Salesforce. They never have to open Mojo.</p></header><div class="vac-t vsig-del"><div class="vac-r vac-h"><span></span><span>Account</span><span>Signal</span><span>Sent to</span><span>When</span><span>What happened</span></div>' + live.slice(0, 6).map(function (g, n) {
        var a2 = accts[n % accts.length], res = [['Meeting booked', 'ok'], ['AE replied in Slack', ''], ['Called within 1h', 'ok'], ['Not acted on yet', 'warn'], ['Opp created', 'ok'], ['Snoozed 1 week', '']][n];
        return '<div class="vac-r"><span></span><a class="vac-a" href="' + HOME + '#acct/' + a2.slug + '">' + acctLogo(a2) + '<span><b>' + esc(a2.name) + '</b><small>' + esc(a2.people[0].name + ', ' + a2.people[0].role) + '</small></span></a><a class="vsig-dn" href="' + HOME + '#signals/s/' + g.id + '">' + esc(g.name) + '</a><span class="vsig-to"><span class="vsig-logos">' + sigLogos(g.to, SIG_TO) + '</span>' + esc(g.who === 'AE' ? a2.ae : g.who) + '</span><span class="vsig-when">' + ['Today 9:12', 'Today 8:40', 'Yesterday', 'Yesterday', 'Mon', 'Mon'][n] + '</span><span class="vsig-res ' + res[1] + '">' + res[0] + '</span></div>';
      }).join('') + '</div>';
    } else {
      S.jobMv = S.jobMv || {};
      h += '<header class="vsig-h"><h2>Follow-up jobs</h2><p>The work that happens after someone shows interest: knowing who’s ready, getting a rep on it, and keeping everyone else warm. This is how Mojo does each job now, and what you have doing it today.</p></header><div class="vjob">' + FJOBS.map(function (j2, n) {
        var g = j2[2] ? sigById(j2[2]) : null, mv = S.jobMv[n], keep = !j2[2];
        return '<div class="vjob-r"><div class="vjob-t"><b>' + esc(j2[0]) + '</b><p>' + esc(j2[1]) + '</p>' + (g ? '<a href="' + HOME + '#signals/s/' + g.id + '"><span class="vsig-ic">' + I.signal + '</span>' + esc(g.name) + '</a>' : '') + '</div><div class="vjob-now"><span>Doing it today</span><b>' + esc(j2[3]) + '</b><small>' + j2[4] + ' campaign' + (j2[4] > 1 ? 's' : '') + ' in your email tool</small></div><div class="vjob-a">' + (keep ? '<em>Stays where it is</em>' : mv ? '<em class="ok">' + I.check + 'Mojo handles it</em>' : '<button type="button" class="vt-btn" data-job-mv="' + n + '">Let Mojo do it</button><small>Runs side by side for 2 weeks first</small>') + '</div></div>';
      }).join('') + '</div><p class="v-ns-pointer">Mojo still sends email when email is the right step. It just picks the step per person instead of following a flowchart. <a href="' + HOME + '#w/rules">See what Mojo may send on its own →</a></p>';
    }
    $('#v-root').innerHTML = h + '</div>';
    $$('[data-sig-on]').forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-sig-on'), g = sigById(id); S.sigOn[id] = g.live ? 0 : 1; save(); renderSignals(a); }); });
    $$('[data-r-pause]').forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-r-pause'), x = rptAll().filter(function (y) { return y.id === id; })[0]; if (!x) return; var sd = Object.assign({}, rSched(x)); sd.paused = !sd.paused; S.rsched = S.rsched || {}; S.rsched[id] = sd; save(); renderSignals(a); }); });
    $$('[data-chk-on]').forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-chk-on'); S.chkOn[id] = (S.chkOn[id] != null ? S.chkOn[id] : 1) ? 0 : 1; save(); renderSignals(a); }); });
    $$('[data-job-mv]').forEach(function (b) { b.addEventListener('click', function () { S.jobMv[b.getAttribute('data-job-mv')] = 1; save(); renderSignals(a); }); });
  }
  var SIG_EX = ['When 3 people from a target account read our denials guide in a week, tell the AE in Slack', 'When a customer’s champion changes jobs, draft a note from their old AE', 'When someone asks ChatGPT about denials software and we’re not mentioned, tell the web team', 'When a trial account invites 5 teammates, create a Salesforce task for the AE'];
  function sigParse(text) {
    var t = text.toLowerCase(), g = { id: 'c' + Date.now().toString(36), name: '', when: '', unless: '', then: '', src: [], to: [], who: 'AE', fired: 0, acted: 0, mtgs: 0, live: 0, draft: 1, custom: 1 };
    var m = text.match(/^\s*(?:when|if)\s+(.+?)(?:,\s*|\s+then\s+)(.+)$/i);
    g.when = m ? m[1] : text; g.then = m ? m[2].replace(/\.$/, '') : 'Tell the account’s AE in Slack with the details';
    g.then = g.then.charAt(0).toUpperCase() + g.then.slice(1);
    if (/read|visit|page|guide|web|site/.test(t)) g.src.push('web'); if (/intent|surg|research/.test(t)) g.src.push('demandbase'); if (/chatgpt|claude|ai answer|perplexity/.test(t)) g.src.push('aeo'); if (/job|champion|linkedin/.test(t)) g.src.push('linkedin'); if (/call|gong|competitor/.test(t)) g.src.push('gong'); if (/trial|usage|invite|feature|product/.test(t)) g.src.push('product'); if (/opp|deal|customer|salesforce/.test(t)) g.src.push('salesforce'); if (/g2|review/.test(t)) g.src.push('g2');
    if (!g.src.length) g.src = ['demandbase', 'web'];
    if (/slack/.test(t)) g.to.push('slack'); if (/task|salesforce/.test(t)) g.to.push('salesforce'); if (/email|note/.test(t)) g.to.push('email'); if (/ads|audience|retarget/.test(t)) g.to.push('linkedin'); if (/draft|page|play/.test(t)) g.to.push('mojo'); if (!g.to.length) g.to = ['slack'];
    g.who = /sdr/.test(t) ? 'SDR' : /web team/.test(t) ? 'Web team' : /cs\b|success/.test(t) ? 'CSM' : 'AE';
    var NM = [[/chatgpt|claude|perplexity|ai answer/, 'Asking AI about us'], [/pricing/, 'Pricing page visits'], [/job|champion/, 'Champion on the move'], [/competitor/, 'Competitor in the deal'], [/trial|invite|usage|feature/, 'Trial is taking off'], [/webinar|event/, 'Event follow-up'], [/review|g2/, 'Researching on review sites'], [/read|guide|content/, 'Reading our content'], [/quiet|no activity|cold/, 'Going quiet']];
    var nm = NM.filter(function (x) { return x[0].test(t); })[0];
    var core = g.when.replace(/^(someone|somebody|anyone)\s+(from|at)\s+(a|an|our)\s+(target\s+)?account\s+/i, '').replace(/^(a|an|the)\s+/i, '').split(/\s+/).slice(0, 6).join(' ');
    g.name = nm ? nm[1] : core.charAt(0).toUpperCase() + core.slice(1);
    var h = hsh(text); g.bt = { n: 6 + h % 18, won: 40 + h % 35, base: 12 };
    return g;
  }
  function sigBuilder(g) {
    var isNew = !g, draft = isNew ? S.sigDraft : null, cur = g || draft, h = '<div class="v-ns vsig vsb">';
    if (!cur) {
      h += '<header class="vsig-h"><h2>Describe the moment</h2><p>In your own words. Mojo figures out which tools to watch, who should hear about it, and where.</p></header><form class="vsb-ask" data-sig-ask><textarea rows="3" placeholder="When… then…" aria-label="Describe the signal"></textarea><button type="submit" class="vt-btn primary">Build it</button></form><div class="vsb-ex"><span>Or start from one of these</span>' + SIG_EX.map(function (x) { return '<button type="button" data-sig-ex="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>';
      h += '<section class="vsb-srcs"><h3 class="v-sub-h">Signals can come from anywhere <small>Not just what’s already connected</small></h3><div class="vsb-srcl">' + [['product', 'Product usage', 'Segment, Amplitude, your warehouse'], ['g2', 'Review sites', 'G2, TrustRadius, Gartner'], ['gong', 'Sales calls', 'Gong, Chorus'], ['aeo', 'AI answers', 'ChatGPT, Claude, Perplexity'], ['webhook', 'Anything else', 'Send Mojo a webhook or use the API']].map(function (x) { return '<div><img src="assets/' + SIG_SRC[x[0]][0] + '" alt=""><span><b>' + x[1] + '</b><small>' + x[2] + '</small></span></div>'; }).join('') + '</div><div class="vhl-code"><code>curl -X POST https://api.mojo.demandbase.com/v1/signals -d \'{"account":"northbeam.com","event":"trial_invite","count":5}\'</code><button type="button" data-copy="curl -X POST https://api.mojo.demandbase.com/v1/signals">Copy</button></div></section>';
    } else {
      var bt = cur.bt || { n: cur.fired * 4 + 3, won: Math.min(80, cur.acted ? 30 + cur.mtgs * 6 : 40), base: 12 }, a0 = acctAll()[hsh(cur.id) % acctAll().length], who = cur.who === 'AE' ? a0.ae : cur.who === 'SDR' ? 'Jamie (SDR)' : cur.who;
      h += '<header class="vsig-h vsb-h"><div><h2>' + esc(cur.name) + '</h2><p>' + (cur.live ? '<span class="vsb-live">Live</span> Sent ' + cur.fired + ' times this week, ' + cur.acted + '% acted on' : 'Not live yet. Check the recipe and the backtest, then turn it on.') + '</p></div><div class="vsb-acts">' + (cur.live ? '<button type="button" class="vt-btn" data-sig-toggle>Pause</button>' : '<button type="button" class="vt-btn primary" data-sig-toggle>Turn it on</button>') + '</div></header>';
      h += '<div class="vsb-grid"><section class="vsb-recipe"><span class="vr-lab">The recipe</span>' +
        '<div class="vsb-step"><em>When</em><p contenteditable="true" data-sig-f="when">' + esc(cur.when) + '</p><span class="vsig-logos">' + sigLogos(cur.src, SIG_SRC) + '<small>Watching ' + cur.src.map(function (k) { return SIG_SRC[k][1]; }).join(', ') + '</small></span></div>' +
        '<div class="vsb-step"><em>Unless</em><p contenteditable="true" data-sig-f="unless" data-ph="Add an exception, or leave empty">' + esc(cur.unless || '') + '</p></div>' +
        '<div class="vsb-step"><em>Then</em><p contenteditable="true" data-sig-f="then">' + esc(cur.then) + '</p><span class="vsig-logos">' + sigLogos(cur.to, SIG_TO) + '<small>Goes to ' + esc(cur.who === 'AE' ? 'the account’s AE' : cur.who) + ' in ' + cur.to.map(function (k) { return SIG_TO[k][1]; }).join(' and ') + '</small></span></div>' +
        '<div class="vsb-step"><em>Skills</em><p class="vsb-skills">' + ['Write talking points', 'Find the buying group', 'Post to Slack'].concat(cur.to.indexOf('linkedin') > -1 ? ['Update an ad audience'] : []).concat(cur.to.indexOf('salesforce') > -1 ? ['Create a Salesforce task'] : []).map(function (k) { return '<span>' + k + '</span>'; }).join('') + '</p></div>' +
        '<div class="vsb-step"><em>Limit</em><p>At most once per account every 14 days, and never at 2am their time.</p></div>' +
        '<p class="vsb-note">Edit any line in plain words. Mojo re-checks the backtest as you type.</p></section>';
      h += '<aside class="vsb-side"><section class="vsb-bt"><span class="vr-lab">Backtest, last 90 days</span><p><b>Would have fired ' + bt.n + ' times.</b> ' + Math.round(bt.n * bt.won / 100) + ' of those accounts opened an opportunity within 30 days (' + bt.won + '%), versus ' + bt.base + '% for accounts like them.</p><div class="vsb-btbar"><i style="width:' + bt.won + '%"></i><s style="left:' + bt.base + '%"></s></div><small>' + acctAll().slice(0, 4).map(function (x) { return esc(x.name); }).join(', ') + ' and others</small></section>';
      h += '<section class="vsb-slack"><span class="vr-lab">What ' + esc(who.split(' ')[0]) + ' sees in Slack</span><div class="vsb-sl"><img src="assets/moj-mdot.svg" alt=""><div><b>Mojo <em>APP</em> <small>9:12 AM</small></b><p><strong>' + esc(a0.name) + '</strong>: ' + esc(cur.name.toLowerCase()) + '.</p><p>' + esc(a0.people[0].name) + ' (' + esc(a0.people[0].role) + ') and ' + (a0.people.length - 1) + ' others were active this week. They read the denials guide and the pricing page.</p><p class="vsb-sl-tp">Try: “Saw your team is looking at denial rates. We cut them 31% at a system your size.”</p><div class="vsb-sl-b"><span>Open account</span><span>Log a call</span><span>Snooze</span></div></div></div></section></aside></div>';
    }
    $('#v-root').innerHTML = h + '</div>';
    var ask = $('[data-sig-ask]'); if (ask) { var ta = $('textarea', ask); ask.addEventListener('submit', function (e) { e.preventDefault(); if (!ta.value.trim()) return; S.sigDraft = sigParse(ta.value.trim()); save(); renderSignals('new'); }); ta.focus(); }
    $$('[data-sig-ex]').forEach(function (b) { b.addEventListener('click', function () { S.sigDraft = sigParse(b.getAttribute('data-sig-ex')); save(); renderSignals('new'); }); });
    $$('[data-copy]').forEach(function (b) { b.addEventListener('click', function () { try { navigator.clipboard.writeText(b.getAttribute('data-copy')); } catch (e) {} b.textContent = 'Copied'; }); });
    var tg = $('[data-sig-toggle]'); if (tg) tg.addEventListener('click', function () {
      if (isNew && draft) { draft.live = 1; draft.draft = 0; S.sigCustom = (S.sigCustom || []).concat([draft]); S.sigDraft = null; save(); chatSay('<b>' + esc(draft.name) + '</b> is live. I’ll send the first one the moment it happens, and you’ll see it in Sales handoffs.'); location.hash = '#signals/s/' + draft.id; return; }
      S.sigOn[cur.id] = cur.live ? 0 : 1; save(); renderSignals('s');
    });
    $$('[data-sig-f]').forEach(function (p) { p.addEventListener('blur', function () { var f = p.getAttribute('data-sig-f'), v = p.textContent.trim(); if (isNew && draft) { draft[f] = v; S.sigDraft = draft; } else if (cur.custom) { (S.sigCustom || []).forEach(function (x) { if (x.id === cur.id) x[f] = v; }); } save(); }); });
  }
  /* ---------- Calendar: the marketing calendar, by day ---------- */
  function calItems(list) {
    var out = [], ids = list.map(function (i) { return i.id; }), f = S.calF || { touch: 1, ms: 1, due: 1 };
    list.forEach(function (i) {
      if (f.touch) (D.touches[i.id] || []).forEach(function (l) { l.items.forEach(function (it) { out.push({ d: it[0], k: 'touch', t: it[1], i: i, prog: l.program, logo: it[2], n: it[3], st: it[4] }); }); });
      if (f.ms) (i.milestones || []).forEach(function (m) { out.push({ d: m[0], k: 'ms', t: m[1], i: i }); });
    });
    if (f.due) requests(function (r) { return ids.indexOf(r.initiative) > -1; }).forEach(function (r) { var dd = rqDue(r); if (dd) out.push({ d: dd, k: 'due', t: r.title, i: initiative(r.initiative), who: rqTo(r), r: r }); });
    return out;
  }
  function calView(list) {
    var base = new Date(TODAY), y = S.calY != null ? S.calY : base.getUTCFullYear(), m = S.calM != null ? S.calM : base.getUTCMonth();
    var first = Date.UTC(y, m, 1), start = first - new Date(first).getUTCDay() * 864e5, items = calItems(list), f = S.calF || { touch: 1, ms: 1, due: 1 };
    var byDay = {}; items.forEach(function (x) { (byDay[x.d] = byDay[x.d] || []).push(x); });
    var ml = new Date(first).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    var inMonth = items.filter(function (x) { var t = day(x.d); return t >= first && t < Date.UTC(y, m + 1, 1); });
    var h = '<div class="vcal"><div class="vcal-top"><div class="vcal-nav"><button type="button" class="vcal-arr" data-cal="-1" aria-label="Previous month"><svg viewBox="0 0 16 16"><path d="m10 3-5 5 5 5"/></svg></button><b>' + ml + '</b><button type="button" class="vcal-arr" data-cal="1" aria-label="Next month"><svg viewBox="0 0 16 16"><path d="m6 3 5 5-5 5"/></svg></button><button type="button" class="vcal-today" data-cal="0">Today</button></div>';
    h += '<div class="vcal-f">' + [['touch', 'Sends and launches'], ['ms', 'Milestones'], ['due', 'Team due dates']].map(function (x) { return '<button type="button" class="vcal-ft k-' + x[0] + (f[x[0]] ? ' on' : '') + '" data-calf="' + x[0] + '" aria-pressed="' + !!f[x[0]] + '"><i></i>' + x[1] + '</button>'; }).join('') + '</div></div>';
    h += '<p class="vcal-sum">' + inMonth.filter(function (x) { return x.k === 'touch'; }).length + ' touches reach buyers in ' + ml.split(' ')[0] + ', ' + inMonth.filter(function (x) { return x.k === 'ms'; }).length + ' milestones, ' + inMonth.filter(function (x) { return x.k === 'due'; }).length + ' team due dates. <span>Dates sync from LinkedIn, Salesforce, your email tool and Asana.</span></p>';
    h += '<div class="vcal-grid"><div class="vcal-wd">' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div><div class="vcal-days">';
    for (var k = 0; k < 42; k++) {
      var t = start + k * 864e5, iso = new Date(t).toISOString().slice(0, 10), dd = new Date(t).getUTCDate(), its = byDay[iso] || [], out = new Date(t).getUTCMonth() !== m, wk = new Date(t).getUTCDay() % 6 === 0;
      if (k === 35 && out) break;
      its.sort(function (a, b) { return ({ ms: 0, touch: 1, due: 2 }[a.k]) - ({ ms: 0, touch: 1, due: 2 }[b.k]); });
      h += '<div class="vcal-d' + (out ? ' out' : '') + (wk ? ' wk' : '') + (t === TODAY ? ' today' : '') + (t < TODAY ? ' past' : '') + '"><span class="vcal-n">' + dd + '</span>' + its.slice(0, 3).map(function (x) { return calChip(x, iso); }).join('') + (its.length > 3 ? '<button type="button" class="vcal-more" data-calday="' + iso + '">+' + (its.length - 3) + ' more</button>' : '') + '</div>';
    }
    h += '</div></div><div class="vcal-leg">' + list.map(function (i) { return '<span><i style="background:' + hue(i.id) + '"></i>' + esc(i.name) + '</span>'; }).join('') + '</div></div>';
    return h;
  }
  function calChip(x, iso) {
    var key = iso + '|' + x.k + '|' + x.t;
    return '<button type="button" class="vcal-c k-' + x.k + (x.st === 'planned' ? ' planned' : '') + '" style="--c:' + hue(x.i.id) + '" data-calit="' + esc(key) + '" title="' + esc(x.t + ' · ' + x.i.name) + '">' + (x.k === 'ms' ? '<i class="vcal-dia"></i>' : x.k === 'due' ? av(x.who, 'xs') : '<i class="vcal-dot"></i>') + '<span>' + esc(x.t) + '</span></button>';
  }
  function calPop(anchor, x) {
    var src = x.logo ? '<img src="assets/' + x.logo + '" alt="">' : '', kind = x.k === 'ms' ? 'Milestone' : x.k === 'due' ? 'Due from ' + first(x.who.name) : (x.prog || 'Touch');
    var h = '<div class="v-ip vcal-pop"><div class="v-ip-head"><span class="v-ip-ws" style="background:color-mix(in srgb,' + hue(x.i.id) + ' 14%,#fff);color:' + hue(x.i.id) + '">' + esc(kind) + '</span><i>·</i><a href="' + HOME + '#i/' + x.i.id + '">' + esc(x.i.name) + '</a></div><h3 class="v-ip-t">' + esc(x.t) + '</h3>';
    h += '<dl class="v-ip-kv"><div><dt>When</dt><dd>' + fmtDate(x.d) + '</dd></div>' + (x.k === 'touch' ? '<div><dt>' + (x.st === 'planned' ? 'Status' : 'Result') + '</dt><dd>' + (x.n != null ? Number(x.n).toLocaleString() + ' ' + esc(x.st) : esc(x.st === 'planned' ? 'Planned' : x.st || '—')) + '</dd></div>' : '') + (x.k === 'due' ? '<div><dt>Owner</dt><dd>' + av(x.who, 'xs') + esc(x.who.name) + '</dd></div>' : '') + '</dl>';
    h += '<p class="v-ip-src">' + (src || '<img src="assets/' + (x.k === 'due' ? 'asana-clean.svg' : 'moj-mdot.svg') + '" alt="">') + (x.k === 'due' ? 'Synced with Asana' : x.k === 'ms' ? 'Set in the initiative plan' : 'Mojo runs this, dates synced from the channel') + '</p>';
    h += '<div class="v-ip-links"><a href="' + HOME + '#i/' + x.i.id + '/journey">Open in journey →</a>' + (x.k === 'due' ? '<a href="' + HOME + '#feed">Open in feed →</a>' : '') + '</div></div>';
    openPop(anchor, h, 380);
  }
  /* ---------- Initiative workspace: canvas ---------- */
  var NODES_ALL = [
    { id: 'audiences', key: 'audiences', label: 'Audiences', sub: 'Target accounts, buying groups and intent', icon: 'audiences' },
    { id: 'content', key: 'content', label: 'Content', sub: 'Messaging, creative and assets', icon: 'content' },
    { id: 'campaigns', key: 'journey', label: 'Campaigns', sub: 'Campaigns and journeys across channels', icon: 'campaigns' },
    { id: 'paid', key: 'media', label: 'Ad campaigns', sub: 'Every ad campaign, its spend and what it buys', icon: 'paid' },
    { id: 'aeo', key: 'aeo', label: 'AEO', sub: 'Visibility in search and AI answers', icon: 'aeo' },
    { id: 'pipeline', key: 'results', label: 'Pipeline', sub: 'Engagement to revenue', icon: 'pipeline' }
  ];
  var NODES = NODES_ALL;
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
      var vis = acc.length ? '<div class="v-node-logos">' + acc.map(function (a) { return '<a href="' + acctHref(a[0]) + '" title="' + esc(a[0]) + '">' + (window.MojoAcctLogo ? window.MojoAcctLogo(a[0]) : '') + '</a>'; }).join('') + (total > acc.length ? '<span>+' + (total - acc.length).toLocaleString() + '</span>' : '') + '</div>' : '';
      vis += miniRows(d.roles.slice(0, 3).map(function (r) { return [r[0], r[1]]; }), Math.max.apply(null, d.roles.map(function (r) { return r[1]; })));
      if (d.lists && d.lists.length > 1) return { hero: String(d.lists.length), unit: 'audiences', sub: esc(d.stats[0][0] + ' ' + d.stats[0][1]) + ' · <span class="surge">●</span> ' + esc(d.stats[1][0] + ' ' + d.stats[1][1]), vis: vis };
      return { hero: esc(d.stats[0][0]), unit: d.stats[0][1], sub: '<span class="surge">●</span> ' + esc(d.stats[1][0] + ' ' + d.stats[1][1]), vis: vis };
    }
    if (id === 'content') {
      var ads = d.items.filter(function (x) { return x.kind === 'ad'; }).slice(0, 3);
      var vis2 = ads.length ? '<div class="v-node-thumbs">' + ads.map(function (a) { return '<img src="' + a.img + '" alt="">'; }).join('') + '</div>' : '';
      vis2 += '<ul class="v-node-list">' + d.items.filter(function (x) { return x.kind !== 'ad'; }).slice(0, 3).map(function (x) { return '<li><span class="k">' + (CI[KIND_CI[x.kind] || 'doc'] || '') + '</span><span>' + esc(x.name) + '</span><i class="d-' + x.status + '"></i></li>'; }).join('') + '</ul>';
      return { hero: '“' + esc(d.message.angle) + '”', quote: true, sub: d.items.length + ' assets · ' + d.items.filter(function (x) { return x.status === 'live'; }).length + ' live', vis: vis2 };
    }
    if (id === 'campaigns') {
      var hot = d.stages.filter(function (s) { return /ready|re-engaged|using/i.test(s[0]); })[0] || d.stages[1];
      var progs = d.programs.slice().sort(function (a, b) { return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0); });
      var vis3 = '<ul class="v-node-list">' + progs.slice(0, 4).map(function (p) { return '<li class="' + (p.isNew ? 'v-new' : '') + '" title="' + esc(p.type) + '"><i class="d-' + p.status + '"></i><span>' + esc(p.name) + '</span></li>'; }).join('') + (progs.length > 4 ? '<li class="more">+' + (progs.length - 4) + ' more</li>' : '') + '</ul>';
      var sla = d.handoffs.filter(function (x) { return x.warn; })[0];
      return { hero: String(d.programs.length), unit: 'campaigns', sub: esc(hot[1].toLocaleString() + ' ' + hot[0].toLowerCase()) + (sla ? ' · <span class="down">SLA missed</span>' : ''), vis: vis3 };
    }
    if (id === 'paid') {
      var best = d.channels.filter(function (c) { return c.trend === 'best'; })[0];
      return { hero: '$' + d.budget.spent + 'k', unit: 'of $' + d.budget.total + 'k', sub: best ? esc(best.name) + ' leads · ' + esc(best.cpo) + '/opp' : '', vis: '<div class="v-goalbar sm"><i style="width:' + (d.budget.spent / d.budget.total * 100) + '%"></i></div><div class="v-node-logos ch">' + logos(d.channels.map(function (c) { return c.logo; })) + '</div>' };
    }
    if (id === 'aeo') return { hero: d.share + '%', unit: 'of AI answers', sub: 'Target ' + d.target + '%', vis: '<div class="v-goalbar sm"><i style="width:' + (d.share / d.target * 100) + '%"></i></div><div class="v-node-logos ch"><img src="assets/aeo-chatgpt.svg" alt=""><img src="assets/aeo-perplexity.ico" alt=""><img src="assets/aeo-gemini.png" alt=""></div>' };
    if (id === 'pipeline') return { hero: esc(d.pipeline), unit: 'pipeline', sub: esc(d.roi + ' ' + d.roiNote), vis: miniRows(d.funnel, d.funnel[0][1], hue(i.id)) };
    return { hero: '', vis: '' };
  }
  /* ---------- Initiative: where it stands this week, and the loop Mojo runs for it ---------- */
  var LOOP = {
    healthcare: { changed: ['+$0.3M pipeline since last Monday', '11 accounts started surging', 'Tracking broke on 6 campaigns Nov 3'], guard: ['$140k media budget', 'Over $5k: Priya decides; over $25k: Maya', 'Brand and legal review on new ads'],
      plan: ['Split $140k across LinkedIn, Demandbase and Google', 'Re-planned last night: +$2k to LinkedIn'],
      act: [['Watch competitors', 'A rival cut prices 10% Tuesday; Mojo drafted a response ad', 'review'], ['Write ads', '3 new ads in buyers’ words, one per role', 'review'], ['Launch', '“New denials ads” go live Dec 15 on LinkedIn', 'ok'], ['Respond', '186 replies today; 3 meetings booked into Salesforce', 'ok']],
      adjust: ['Paused 2 tired ads', 'Moved $2k from display to LinkedIn', 'Flagged SDR delay to Jordan'],
      score: [['Pipeline vs goal', '$2.6M / $4.2M'], ['LinkedIn cost per opportunity', '$2,950'], ['Spend vs budget', '$86k / $140k'], ['Ads paused for losing', '4'], ['Replies sent today', '186'], ['Waiting on you', '2']] },
    _: { changed: ['Pace steady since last Monday', '4 accounts woke up', 'One campaign behind schedule'], guard: ['Budget set in the plan', 'Over $5k: the channel owner decides', 'Brand review on new work'],
      plan: ['Turned the goal into a plan by channel', 'Re-planned last night on what sold'],
      act: [['Watch competitors', 'Nothing new this week', 'ok'], ['Write ads', 'Drafted 2 versions for the next touch', 'review'], ['Launch', 'Next touch goes out this week', 'ok'], ['Respond', 'Replies answered within minutes', 'ok']],
      adjust: ['Paused 1 tired ad', 'Shifted budget to the best channel'],
      score: [['Progress vs goal', ''], ['Spend vs budget', 'On plan'], ['Waiting on you', '1']] }
  };
  function iniPulse(i) {
    var L = LOOP[i.id] || LOOP._, m = i.metric, dn = openDecisions(function (d) { return d.initiative === i.id; }), top = dn[0];
    var proj = m && m.pace ? Math.round(m.target * m.pace / 100 * 10) / 10 : null, unit = m ? m.unit : '';
    var fmt = function (v) { return unit === '$M' ? '$' + v + 'M' : v + (unit === '%' ? '%' : ' ' + unit); };
    var cls = paceCls(m && m.pace);
    return '<section class="vip vip2"><div class="vip-c"><span class="vip-k">This week</span><p class="vip-l">' + (m && m.pace ? 'At this rate you finish near <b>' + fmt(proj) + '</b>, ' + (proj >= m.target ? 'above goal' : 'short of goal') + '. ' : '') + esc(L.changed.slice(0, 2).join('. ')) + '.</p></div><div class="vip-c vip-next"><span class="vip-k">What happens next</span>' + (top ? '<p>' + esc(top.title) + '</p><a href="' + HOME + '#feed/you?i=' + i.id + '">' + (dn.length > 1 ? 'Decide this and ' + (dn.length - 1) + ' more' : 'Decide') + ' →</a>' : '<p>Nothing needs you. Mojo keeps running the plan inside your rules.</p>') + '</div></section>';
  }
  var ACT_HREF = { 'Watch competitors': '#w/competitors', 'Respond': '#w/inbound', 'Launch': '#w/campaigns', 'Write ads': '#w/content' };
  function iniLoop(i) {
    var h2 = '';
    var L = LOOP[i.id] || LOOP._, wait = L.act.filter(function (a) { return a[2] === 'review'; }).length;
    var step = function (k, t, items, cls) { return '<div class="vlp-s ' + cls + '"><span class="vlp-k">' + k + '</span><b>' + t + '</b>' + items + '</div>'; };
    var h = '<section class="vpp-card vlp"><h3 class="v-sub-h">How Mojo runs this <small>You set the outcome and the rules. Mojo plans, acts and adjusts every day, and pulls you in only for judgment calls.</small><a href="' + HOME + '#w/team">Your apps →</a></h3>';
    var flowStart = h.length;
    h += '<div class="vlp-flow">' + step('You set', 'Goal and guardrails', '<ul>' + L.guard.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul>', 'you') + '<i class="vlp-arr"></i>' + step('Plan', 'Budget and channels', '<ul>' + L.plan.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul>', 'plan') + '<i class="vlp-arr"></i>' + step('Act', 'Every day', '<div class="vlp-acts">' + L.act.map(function (a) { return '<div class="' + a[2] + '"><em>' + a[0] + '</em><span>' + esc(a[1]) + '</span>' + (a[2] === 'review' ? '<a href="' + HOME + '#feed/you?i=' + i.id + '">Review →</a>' : ACT_HREF[a[0]] ? '<a class="q" href="' + HOME + ACT_HREF[a[0]] + '">See it →</a>' : '') + '</div>'; }).join('') + '</div>', 'act') + '<i class="vlp-arr"></i>' + step('Adjust', 'Every night', '<ul>' + L.adjust.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul>', 'adj') + '</div>';
    h += '<div class="vlp-back"><span>Every night the plan updates on what actually turned into pipeline</span></div>';
    var flow = h.slice(flowStart); h = h.slice(0, flowStart);
    h2 = '<div class="vlp-score"><span class="vlp-sk">Today</span>' + L.score.map(function (s) { var v = s[1] || (i.metric ? (i.metric.unit === '$M' ? '$' + i.metric.now + 'M / $' + i.metric.target + 'M' : i.metric.now + ' / ' + i.metric.target) : '—'); return '<div' + (/Waiting/.test(s[0]) ? ' class="wait"' : '') + '><b>' + esc(v) + '</b><small>' + esc(s[0]) + '</small></div>'; }).join('') + '<a href="' + HOME + '#w/audit">Everything Mojo did →</a></div>';
    var head = h.slice(0, h.indexOf('<h3')) ; var line = '<div class="vlp-one"><span class="vops-mojo">M</span><span>Mojo handled <b>212 things</b> for this initiative this week' + (wait ? '. <b class="w">' + wait + ' wait' + (wait === 1 ? 's' : '') + ' on you</b>' : '') + '.</span></div>'; return '<section class="vlp vlp2"><details class="vlp-d"' + (S.loopOpen ? ' open' : '') + '><summary data-loop-t>' + line + '<em>' + (S.loopOpen ? 'Hide' : 'How Mojo runs this') + '</em></summary><div class="vlp-in">' + h.slice(h.indexOf('<h3')).replace(/^<h3 class="v-sub-h">How Mojo runs this <small>([^<]*)<\/small>/, '<p class="vlp-intro">$1 ') .replace('</h3>', '</p>') + h2 + flow + '</div></details></section>';
  }
  /* One page per initiative: views of the same thing, not separate tabs */
  function iniViews(id, tab) {
    var v = tab === 'plan' ? 'time' : tab === 'flow' ? 'res' : tab === 'journey' ? 'edit' : 'over';
    if (v !== 'edit') return '';
    if (v === 'edit') return '<div class="v-iview"><span class="v-iv-note">Editing the journey for every campaign in this initiative.</span><a class="v-iv-back" href="' + HOME + '#i/' + id + '">Done, back to the initiative →</a></div>';
    return '<div class="v-iview" role="tablist" aria-label="View">' + [['over', '', 'Overview', 'Where it stands and what needs you'], ['time', '/plan', 'Timeline', 'What goes out, and when'], ['res', '/flow', 'Results', 'What worked, linked by week and account']].map(function (x) { return '<a role="tab" aria-selected="' + (v === x[0]) + '" class="' + (v === x[0] ? 'on' : '') + '" href="' + HOME + '#i/' + id + x[1] + '"><b>' + x[2] + '</b><small>' + x[3] + '</small></a>'; }).join('') + '</div>';
  }
  function renderWorkspace(id, tab, sub) {
    var i = initiative(id), A = assetsFor(id);
    $('.wtitle').innerHTML = zoomBar([['Q1 2027', '#plan'], [i.name, null, 'Initiative']]);
    document.title = i.name + ' · Mojo';
    var dn = openDecisions(function (d) { return d.initiative === id; }).length;
    document.body.classList.add('v-hastabs');
    setTabs([[HOME + '#i/' + id, 'canvas', 'Overview'], [HOME + '#i/' + id + '/approve', 'approve', 'Plan and limits'], [HOME + '#i/' + id + '/plan', 'plan', 'Timeline'], [HOME + '#i/' + id + '/flow', 'flow', 'Results']], tab === 'plan' || tab === 'flow' || tab === 'approve' ? tab : tab === 'journey' ? '' : 'canvas', '');
    var m = i.metric, owner = routeTo(i.owner, id);
    var team = []; i.bars.forEach(function (b) { var p = holderFor(b[5], id); if (p && team.indexOf(p) < 0) team.push(p); });
    var h = '<div class="v-ihead"><div><span class="v-ikick"><span class="v-nav-dot" style="background:' + hue(id) + '"></span>Initiative · due ' + fmtDate(i.to) + '<button type="button" class="v-iedit" data-v-iedit>' + SV('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>') + 'Edit</button></span><h2>' + esc(i.goal) + '</h2><p>' + ownBtn(id, i.owner, 'this initiative', av(owner, 'xs') + '<span>' + esc(first(owner.name)) + ' owns it</span>') + '<span class="v-dotsep">·</span><span class="v-team">' + team.map(function (p) { return av(p, 'xs'); }).join('') + av(null, 'xs') + '</span><span>' + team.length + (team.length === 1 ? ' person' : ' people') + ' + Mojo</span>' + (dn ? '<span class="v-dotsep">·</span><a class="v-idec" href="' + HOME + '#feed/' + (openDecisions(function (d) { return d.initiative === id && mine(d); }).length ? 'you' : 'team') + '?i=' + id + '"><i></i>' + dn + (dn === 1 ? ' decision' : ' decisions') + ' in the feed →</a>' : '') + ((S.custom || []).some(function (c) { return c.id === id; }) ? '<span class="v-dotsep">·</span><button type="button" class="v-idel" data-v-idel="' + id + '">Delete</button>' : '') + '</p></div><div class="v-imetric"><b>' + esc(metricText(m)) + '</b><div class="v-goalbar"><i style="width:' + pct(m) + '%"></i></div><span class="vg-pace ' + paceCls(m.pace) + '">' + paceText(m.pace) + '</span></div></div>';
    h += iniViews(id, tab);
    if (!tab || tab === 'canvas') h += iniPulse(i) + iniStory(i) + iniLoop(i);
    if (tab === 'plan') h += '<div class="vtz-wrap" data-tz-root>' + timeZoom(i) + '</div>';
    else if (tab === 'approve') h += planApprove(i);
    else if (tab === 'journey') h += journey(i);
    else if (tab === 'flow') h += nextUp(i.id) + flow(i) + flowLinked(i);
    else if (tab === 'decisions') { location.replace(HOME + '#feed/' + (sub || 'you') + '?i=' + id); return; }
    else h += focusCanvas(i, A);
    $('#v-root').innerHTML = h;
    wireWorkspace(i);
    $$('[data-v-iedit]').forEach(function (b) { b.addEventListener('click', function () { IE = null; iniEditor(id); }); });
    var ld = $('.vlp-d'); if (ld) ld.addEventListener('toggle', function () { S.loopOpen = ld.open; save(); var t = $('[data-loop-t]', ld); var t2 = ld.querySelector('summary em'); if (t2) t2.textContent = ld.open ? 'Hide' : 'How Mojo runs this'; });
    $$('[data-v-addprog]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); IE = null; iniEditor(id, 'add'); }); });
    wireGantt($('#v-root')); wireIniZoom();
    if (tab === 'flow') wireFlow();
    if (tab === 'plan') wireTimeZoom(i);
    if (tab === 'approve') wirePlanApprove(i);
    if (tab === 'journey') wireJourney(id);
    if (!tab || tab === 'canvas') wireFocus(i);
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
    h += learnFor(i);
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
    wireOwn();
    fitCanvas();
    $$('[data-v-node]').forEach(function (n) {
      var open = function (e) { if (e.target.closest('[data-v-pin],[data-v-askchat]')) return; openDrawer(i, n.getAttribute('data-v-node')); };
      n.addEventListener('click', open); n.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(e); });
    });
    $$('[data-v-pin]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); openDecisionPop(b, b.getAttribute('data-v-pin')); }); });
  }

  /* ---------- Canvas: one calm strip, one part in focus ---------- */
  var SEG_SUB = { audiences: 'Target accounts, buying groups and intent', content: 'Messaging, creative and assets', campaigns: 'Campaigns and journeys across channels', paid: 'Paid spend and what it buys', aeo: 'Visibility in search and AI answers', pipeline: 'Pipeline, revenue and lift' };
  function focusCanvas(i, A) {
    S.seg = S.seg || {};
    /* Ad campaigns are a kind of campaign: one Campaigns area holds programs and ads together */
    var NODES = NODES_ALL.filter(function (n) { return n.id !== 'paid'; });
    var wsOf = function (id) { return id === 'campaigns' ? ['campaigns', 'paid', 'media'] : [id]; };
    var open = function (id) { return openDecisions(function (d) { return d.initiative === i.id && wsOf(id).indexOf(d.ws) > -1; }); };
    var adsI = ADS.filter(function (a) { return a[1] === i.id; }), progsI = ((A.journey || {}).programs || []), adSp = adsI.reduce(function (t, a) { return t + a[3]; }, 0), adBu = adsI.reduce(function (t, a) { return t + a[4]; }, 0);
    var partsOf = function (id, data) { var p0 = safeParts(id, data, i); if (id !== 'campaigns' || !(progsI.length + adsI.length)) return p0; var o = {}; Object.keys(p0).forEach(function (k) { o[k] = p0[k]; }); o.hero = String(progsI.length + adsI.length); o.unit = progsI.length + adsI.length === 1 ? 'campaign' : 'campaigns'; o.sub = progsI.length + (progsI.length === 1 ? ' program · ' : ' programs · ') + adsI.length + (adsI.length === 1 ? ' ad campaign' : ' ad campaigns') + (function () { var pp = safeParts('paid', A.media, i); return pp.hero && pp.hero !== '—' ? ', ' + pp.hero + ' ' + (pp.unit || '') + ' spent' : ''; })(); return o; };
    var sel = S.seg[i.id] === 'paid' ? 'campaigns' : S.seg[i.id];
    if (!sel) { var firstMine = NODES.filter(function (n) { return open(n.id).some(mine); })[0]; sel = firstMine ? firstMine.id : 'audiences'; }
    var h = '<div class="vc-fc"><div class="vc-strip" role="tablist" aria-label="The rest of the initiative">';
    NODES.forEach(function (n, k) {
      var data = A[n.key], p = partsOf(n.id, data), ds = open(n.id), bars = i.bars.filter(function (b) { return b[0] === n.id; }), who = bars.length ? holderFor(bars[0][5], i.id) : null;
      var st = nodeStatus(i, n.id), dp = ds.length ? routeTo(ds[0].seat, i.id) : null;
      if (k) h += '<span class="vc-join" aria-hidden="true">' + (k === 4 ? '+' : '') + '</span>';
      h += '<button type="button" role="tab" aria-selected="' + (sel === n.id) + '" class="vc-seg' + (sel === n.id ? ' on' : '') + '" data-seg="' + n.id + '"><span class="vc-top">' + I[n.icon] + '<span>' + esc(n.label) + '</span></span><b class="vc-num' + (p.quote ? ' q' : '') + '">' + (p.quote ? p.hero : p.hero) + '</b><small class="vc-unit">' + (p.quote ? '' : esc(p.unit || '')) + '</small><span class="vc-who">' + av(who, 'xs') + (dp ? '<em class="vc-dec">' + esc(dp.id === me().id ? 'You decide' : first(dp.name) + ' to decide') + '</em>' : '<span class="vc-st s-' + st + '">' + esc(barWordFor(st).replace(/^./, function (c) { return c.toUpperCase(); })) + '</span>') + '</span></button>';
    });
    h += '</div>';
    var n = NODES.filter(function (x) { return x.id === sel; })[0], data = A[n.key], ds = open(sel), w = ws(n.id), bars = i.bars.filter(function (b) { return b[0] === n.id; }), who = bars.length ? holderFor(bars[0][5], i.id) : null;
    var body = '';
    if (data) {
      GO.from = i.id; GO.native = false;
      if (n.id === 'audiences') body = audienceArea(data);
      if (n.id === 'content') body = contentArea(data);
      try { if (n.id === 'campaigns' && data.programs && data.programs.length) body = journeyArea(data); } catch (e) { body = ''; }
      if (n.id === 'campaigns' && A.media) { try { body += '<div class="vc-adsub"><div class="vc-adh"><div><b>Ad campaigns</b><small>Where the ad budget goes, what each opportunity costs, and the next step on each</small></div><a href="' + HOME + '#w/campaigns?type=ad&ini=' + i.id + '">All ' + adsI.length + ' in Campaigns →</a></div>' + mediaArea(A.media) + '</div>'; } catch (e2) {} }
      if (n.id === 'aeo') body = aeoArea(data);
      if (n.id === 'pipeline') body = resultsArea(data, i);
    }
    var p = partsOf(n.id, data);
    h += '<section class="vc-detail"><header class="vc-dh"><div><span class="vc-dk">' + I[n.icon] + esc(n.label) + '</span><h3>' + (p.quote ? p.hero : p.hero + ' <small>' + esc(p.unit || '') + '</small>') + '</h3><p>' + (p.sub || esc(SEG_SUB[n.id])) + '</p></div><div class="vc-dmeta">' + (bars.length ? ownBtn(i.id, bars[0][5], n.label.toLowerCase(), who ? av(who, 'xs') + '<span>' + esc(who.name) + ' owns this</span>' : av(null, 'xs') + '<span>Mojo covers this</span>') : '') + '<a href="' + w.href + '?from=' + i.id + '">Open in ' + esc(w.label) + ' →</a></div></header>';
    if (ds.length) h += '<div class="vc-decs2">' + ds.map(function (d) { var p2 = routeTo(d.seat, d.initiative); return '<div class="vc-drow"><span class="vc-dec-dot"></span>' + av(p2, 'xs') + '<span class="vc-dec-who">' + esc(p2.id === me().id ? 'You decide' : first(p2.name) + ' to decide') + '</span><span class="vc-dec-t">' + esc(d.title) + '</span><button type="button" class="vc-dec-go" data-v-dec="' + d.id + '">' + (p2.id === me().id ? 'Decide' : 'View') + '</button></div>'; }).join('') + '</div>';
    h += '<div class="vc-body">' + (body || '<p class="v-none">Not part of this initiative yet.</p>') + '</div></section>';
    h += learnFor(i);
    return h + '</div>';
  }
  function safeParts(id, data, i) { try { return data ? nodeParts(id, data, i) : { hero: '—', unit: 'not used yet' }; } catch (e) { return { hero: '—', unit: 'not used yet' }; } }
  function wireFocus(i) {
    $$('[data-seg]').forEach(function (b) { b.addEventListener('click', function () { S.seg = S.seg || {}; S.seg[i.id] = b.getAttribute('data-seg'); save(); renderWorkspace(i.id, 'canvas'); }); });
    $$('.vc-decs2 [data-v-dec]').forEach(function (b) { b.addEventListener('click', function () { openDecisionPop(b, b.getAttribute('data-v-dec')); }); });
  }


  /* ---------- Timeline: semantic zoom. Quarter = what each campaign does when; Week = every touch by day; Day = exactly what goes out and who it reaches. ---------- */
  var TZ_DAY = 864e5;
  function tzMon(t) { var d = new Date(t), g = (d.getUTCDay() + 6) % 7; return t - g * TZ_DAY; }
  function tzIso(t) { return new Date(t).toISOString().slice(0, 10); }
  function tzLong(t, o) { return new Date(t + 12 * 36e5).toLocaleDateString('en-US', o || { weekday: 'short', month: 'short', day: 'numeric' }); }
  /* ---------- Learn → re-plan: what Mojo found in your results, how it knows, and what it changed in the plan ---------- */
  var LEARN = [
    { id: 'price', ini: 'healthcare', auto: 1, title: 'Accounts that visit the pricing page twice a week open opportunities 3× more often', proof: ['proven', 'Proven against a 10% holdout, 6 weeks'],
      changes: [['audiences', '38 accounts moved up to Tier 1'], ['paid', '$2k a week shifted to pricing-page ads on LinkedIn'], ['campaigns', 'AE follow-up moved up to Dec 14 for these accounts']],
      worth: 'About $420k more pipeline this quarter', touch: { kind: 'move', prog: 'Surging account play', title: 'AE follow-up', to: '2026-12-14' } },
    { id: 'exec', ini: 'winback', seat: 'demand', title: 'Stalled deals restart twice as often when a new executive joins the buying group', proof: ['proven', 'Proven on 40 stalled deals, 6 held back'],
      changes: [['audiences', '9 new executives added to buying groups'], ['content', 'A short intro email from the AE, drafted for Sam'], ['campaigns', 'New step on Dec 17 in Personal recap']],
      worth: 'About 4 more deals back in pipeline', touch: { kind: 'add', prog: 'Personal recap', title: 'Intro to the new exec', date: '2026-12-17' } },
    { id: 'faq', ini: 'answers', auto: 1, title: 'Pages with a plain FAQ get cited 3× more often in AI answers', proof: ['early', 'Early signal from 12 pages. Testing on 4 more'],
      changes: [['content', 'FAQ sections added to the 4 product page fixes. Sam reviews before they publish'], ['aeo', 'Tracking the 6 buyer questions they answer']],
      worth: 'Should add 3 to 5 points of AI answer share' },
    { id: 'doc', ini: 'healthcare', auto: 1, title: 'Document ads beat single-image ads 3 to 1 with finance buyers', proof: ['proven', 'Proven in a split test, 9,400 views each'],
      changes: [['content', '3 single-image ads paused, document versions live'], ['paid', 'New denials ads go out as documents']],
      worth: 'About 15% lower cost per opportunity on LinkedIn' }
  ];
  var LN_AREA = { audiences: 'Audiences', content: 'Content', campaigns: 'Campaigns', paid: 'Ad campaigns', aeo: 'AEO', pipeline: 'Pipeline' };
  function lnState(L) { var v = (S.learn || {})[L.id]; return v === 'ok' ? 'live' : v === 'off' ? 'off' : L.auto ? 'live' : 'ask'; }
  function lnWho(L) { return L.seat ? holderFor(L.seat, L.ini) : null; }
  function learnCard(L) {
    var i = initiative(L.ini); if (!i) return '';
    var st = lnState(L), who = lnWho(L), mine = who && who.id === me().id;
    var pill = st === 'ask' ? '<span class="vlr-pill ask">' + (mine ? 'Needs you' : 'Waiting on ' + esc(first(who.name))) + '</span>' : st === 'off' ? '<span class="vlr-pill off">Undone</span>' : L.proof[0] === 'early' ? '<span class="vlr-pill test">Live · still testing</span>' : ((S.learn || {})[L.id] === 'ok' ? '<span class="vlr-pill live">Live · you approved it</span>' : '<span class="vlr-pill live">Live since last night</span>');
    var h = '<article class="vlr-c s-' + st + '"><header><a href="' + HOME + '#i/' + i.id + '"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span>' + esc(i.name) + '</a>' + pill + '</header>';
    var areas = L.changes.map(function (c) { return LN_AREA[c[0]]; }), alist = areas.length > 1 ? areas.slice(0, -1).join(', ') + ' and ' + areas[areas.length - 1] : areas[0];
    h += '<h4>' + esc(L.title) + '</h4><p class="vlr-proof ' + L.proof[0] + '"><i></i>' + esc(L.proof[1]) + '</p>';
    h += '<div class="vlr-sum"><button type="button" class="vlr-x" data-ln-x aria-expanded="false"><span class="vlr-ics">' + L.changes.map(function (c) { return '<span class="vlr-ic">' + (I[c[0]] || '') + '</span>'; }).join('') + '</span><span>' + (st === 'ask' ? 'Wants to change ' : st === 'off' ? 'Put back ' : 'Changed ') + esc(alist) + '</span><b>Details</b></button><ul class="vlr-ch">' + L.changes.map(function (c) { return '<li><span class="vlr-ic">' + (I[c[0]] || '') + '</span><span><b>' + LN_AREA[c[0]] + '</b>' + esc(c[1]) + '</span></li>'; }).join('') + '</ul>';
    h += '</div><footer><span class="vlr-worth">' + esc(L.worth) + '</span><span class="vlr-act">';
    if (st === 'ask') h += mine ? '<a href="#" data-ln="ok" data-ln-id="' + L.id + '">Approve the changes →</a><a href="#" class="q" data-ln="off" data-ln-id="' + L.id + '">Not now</a>' : '<a href="#" class="q" data-ln-nudge="' + L.id + '">Nudge ' + esc(first(who.name)) + '</a>';
    else if (st === 'off') h += '<a href="#" data-ln="redo" data-ln-id="' + L.id + '">Bring it back</a>';
    else h += '<a href="#" class="q" data-ln="off" data-ln-id="' + L.id + '">Undo</a>';
    return h + '</span></footer></article>';
  }
  function learnHome() {
    var L = LEARN.filter(function (x) { return initiative(x.ini); }), ask = L.filter(function (x) { return lnState(x) === 'ask'; }), live = L.filter(function (x) { return lnState(x) === 'live'; });
    var nCh = live.reduce(function (t, x) { return t + x.changes.length; }, 0);
    var mineAsk = ask.filter(function (x) { var w = lnWho(x); return w && w.id === me().id; }).length;
    var order = L.slice().sort(function (a, b) { var r = { ask: 0, live: 1, off: 2 }; return r[lnState(a)] - r[lnState(b)]; }).slice(0, 3);
    return '<section class="vlr"><div class="vlr-h"><div><h3>Mojo re-planned overnight</h3><p>It learned ' + L.length + ' things from your results and made <b>' + nCh + ' changes</b> to your plan.' + (ask.length ? ' <b>' + ask.length + (ask.length === 1 ? ' needs ' : ' need ') + (mineAsk ? 'you' : 'a sign-off') + '.</b>' : '') + '</p></div><span class="vlr-links"><a href="' + HOME + '#w/campaigns/report?s=lift">What’s really driving pipeline →</a></span></div><div class="vlr-g">' + order.map(learnCard).join('') + '</div>' + (L.length > 3 ? '<p class="vlr-more">' + (L.length - 3) + ' more on the initiative pages.</p>' : '') + '</section>';
  }
  function learnFor(i) {
    var L = LEARN.filter(function (x) { return x.ini === i.id; });
    if (!L.length) return '<div class="v-learnbar"><span class="v-loop-ic" aria-hidden="true">↺</span><b>Every campaign makes the next one smarter</b><em>What Mojo learns shows up here, with what it changed in your plan.</em></div>';
    return '<section class="vlr vlr-in"><div class="vlr-h"><div><h3>What Mojo learned, and what it changed</h3><p>Every result feeds the next plan. Changes inside your limits go live; the rest wait for a sign-off.</p></div></div><div class="vlr-g">' + L.map(learnCard).join('') + '</div></section>';
  }
  document.addEventListener('click', function (e) {
    var x = e.target.closest('[data-ln-x]'); if (x) { var c = x.closest('.vlr-c'), on = !c.classList.contains('open'); c.classList.toggle('open', on); x.setAttribute('aria-expanded', on); return; }
    var b = e.target.closest('[data-ln]'), nb = e.target.closest('[data-ln-nudge]');
    if (nb) { e.preventDefault(); var Ln = LEARN.filter(function (x) { return x.id === nb.getAttribute('data-ln-nudge'); })[0], w = lnWho(Ln); nb.textContent = 'Nudged'; vToast('Nudged <b>' + esc(first(w.name)) + '</b> in Slack with the change and its proof.'); return; }
    if (!b) return; e.preventDefault();
    var L = LEARN.filter(function (x) { return x.id === b.getAttribute('data-ln-id'); })[0]; if (!L) return;
    var k = b.getAttribute('data-ln'); S.learn = S.learn || {};
    S.learn[L.id] = k === 'ok' ? 'ok' : k === 'off' ? 'off' : (L.auto ? null : 'ok'); save(); render();
    vToast(k === 'off' ? 'Undone. Mojo put the plan back and won’t make this change unless you bring it back.' : '<b>Approved.</b> Mojo made ' + L.changes.length + ' changes. <a href="' + HOME + '#w/ops/activity">See them in Activity →</a>');
  });
  function lnRec(x) { return (x.prop ? 'Mojo proposes this' : x.from ? 'Mojo moved this up from ' + esc(tzLong(x.from, { month: 'short', day: 'numeric' })) : 'Mojo added this') + ' because ' + esc(x.why.charAt(0).toLowerCase() + x.why.slice(1)) + '.'; }
  function lnGhost(x) { return '<div class="vsz-it ghost" data-t="' + x.from + '" style="--c:' + tzCol(x.type) + '" title="Was ' + esc(tzLong(x.from, { month: 'short', day: 'numeric' })) + '. Mojo moved it."><div class="vsz-m"><span class="vsz-fill"></span></div></div>'; }
  function tzTouches(i) {
    var lanes = lanesFor(i), out = []; lanes.forEach(function (l, li) { l.items.forEach(function (it) { out.push({ t: day(it[0]), d: it[0], title: it[1], n: it[3], lab: it[4], flag: it[5], prog: l.program, type: l.type, li: li, paused: it.paused, isNew: it.isNew }); }); });
    LEARN.forEach(function (L) {
      if (L.ini !== i.id || !L.touch) return; var st = lnState(L); if (st === 'off') return;
      var tc = L.touch, li = -1; lanes.forEach(function (l, n) { if (l.program === tc.prog) li = n; }); if (li < 0) return;
      if (tc.kind === 'move') { out.forEach(function (x) { if (x.li === li && x.title === tc.title && x.n == null) { x.from = x.t; x.t = day(tc.to); x.d = tc.to; x.why = L.title; x.prop = st === 'ask'; x.chg = 1; } }); }
      else out.push({ t: day(tc.date), d: tc.date, title: tc.title, prog: tc.prog, type: lanes[li].type, li: li, why: L.title, prop: st === 'ask', chg: 1, added: 1 });
    });
    return out.sort(function (a, b) { return a.t - b.t; });
  }
  function tzIc(tp) { return ((PT[tp] || PT['Sales play'])[2]); }
  function tzCol(tp) { return ((PT[tp] || PT['Sales play'])[1]); }
  function tzState(i) { S.tz = S.tz || {}; return S.tz[i.id] = S.tz[i.id] || { z: 0, wk: tzMon(TODAY), d: TODAY }; }

  /* ---------- Home › Initiatives timeline: one map. Initiatives → their campaigns → touches, zooming in time and detail together. ---------- */
  function iniZoom(list) {
    var t0 = Q0 - 3 * TZ_DAY, t1 = Q1 + 4 * TZ_DAY, nd = Math.round((t1 - t0) / TZ_DAY), span = t1 - t0, pct = function (t) { return ((t - t0) / span * 100).toFixed(2) + '%'; };
    S.izFocus = S.izFocus && list.some(function (i) { return i.id === S.izFocus; }) ? S.izFocus : (list[0] || {}).id;
    if (!S.izOpen) S.izOpen = {}; if (!Object.keys(S.izOpen).length && S.izFocus) S.izOpen[S.izFocus] = 1;
    var h = '<div class="vsz vsz2 viz" data-iz data-t0="' + t0 + '" data-nd="' + nd + '"><div class="vsz-bar"><div class="vsz-ctl"><button type="button" data-iz-step="-1" aria-label="Zoom out">' + SV('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>') + '</button><input type="range" min="0" max="100" value="0" data-iz-range aria-label="Zoom"><button type="button" data-iz-step="1" aria-label="Zoom in">' + SV('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6M11 8v6"/>') + '</button><span class="vsz-lv" data-iz-lv>Every initiative, and what each team is doing</span><button type="button" class="vsz-back" data-iz-home hidden>Back to the quarter</button></div><small>Click a bar to see who owns it · zoom over an initiative to open its campaigns · Esc to zoom out</small></div>';
    h += '<div class="vsz-mini viz-mini" data-iz-mini><div class="vsz-mrows">' + list.map(function (i) { return '<div class="viz-mr"><i style="left:' + pct(day(i.from)) + ';width:calc(' + pct(day(i.to)) + ' - ' + pct(day(i.from)) + ');background:' + hue(i.id) + '"></i></div>'; }).join('') + '</div><div class="vsz-mm">' + ['2026-11-01', '2026-12-01', '2027-01-01', '2027-02-01', '2027-03-01'].map(function (m) { return '<span style="left:' + pct(day(m)) + '">' + tzLong(day(m), { month: 'short' }) + '</span>'; }).join('') + '</div><span class="vsz-mnow" style="left:' + pct(TODAY) + '"></span><span class="vsz-win" data-iz-win></span></div>';
    h += '<div class="viz-body"><div class="viz-vp" data-iz-vp><div class="viz-inner" data-iz-inner>';
    h += '<div class="viz-r viz-axis"><div class="viz-l"><span class="vsz-where" data-iz-where></span></div><div class="viz-t vsz-axis" data-iz-axis>';
    for (var d = 0; d < nd; d++) { var t = t0 + d * TZ_DAY, dt = new Date(t + 12 * 36e5), wd = dt.getUTCDay(); h += '<span class="vsz-tk' + (wd === 1 ? ' mon' : '') + (dt.getUTCDate() === 1 || (d === 0 && dt.getUTCDate() < 26) ? ' m1' : '') + (wd % 6 === 0 ? ' we' : '') + (t === TODAY ? ' now' : '') + '" data-d="' + d + '" data-t="' + t + '"><em>' + tzLong(t, { month: 'short' }) + '</em><b>' + dt.getUTCDate() + '</b><i>' + tzLong(t, { weekday: 'short' }) + '</i></span>'; }
    h += '</div></div>';
    list.forEach(function (i) {
      var m = i.metric || {}, pace = m.pace, ds = openDecisions(function (d) { return d.initiative === i.id; }).length, all = tzTouches(i), lanes = lanesFor(i), need = all.filter(function (x) { return tzNeeds(i, x); }).length;
      var prog = m.target ? Math.min(1, m.now / m.target) : 0;
      h += '<div class="viz-r viz-ini" data-iz-ini="' + i.id + '"><div class="viz-l"><button type="button" class="viz-tog" data-iz-open="' + i.id + '" aria-label="Show what each team is doing">' + I.chev + '</button><span class="v-ini" style="--c:' + hue(i.id) + '">' + esc(i.name.replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase()) + '</span><span class="viz-lt"><a href="' + HOME + '#i/' + i.id + '"><b>' + esc(i.name) + '</b></a><small>' + esc(metricText(m)) + (pace != null ? ' · <em class="' + (pace >= 95 ? 'ok' : pace >= 85 ? 'mid' : 'bad') + '">' + pace + '% of pace</em>' : '') + '</small></span></div><div class="viz-t"><button type="button" class="viz-bar' + (pace != null && pace < 90 ? ' behind' : '') + '" data-iz-bar="' + i.id + '" data-a="' + day(i.from) + '" data-b="' + day(i.to) + '" style="--c:' + hue(i.id) + '"><i class="viz-prog" style="width:' + (prog * 100) + '%"></i><span class="viz-bt"><b>' + esc(i.name) + '</b><small>' + esc(metricText(m)) + (ds ? ' · ' + ds + (ds === 1 ? ' decision' : ' decisions') + ' open' : '') + (need ? ' · ' + need + ' need' + (need === 1 ? 's' : '') + ' you' : '') + '</small></span></button></div></div>';
      /* zoomed all the way out: what every team is doing for this initiative (folds away as you zoom into one) */
      var rank = { decision: 0, active: 1, planned: 2, done: 3 };
      NODES.forEach(function (nd0) {
        var idx = []; i.bars.forEach(function (b, n) { if (b[0] === nd0.id) idx.push(n); }); if (!idx.length) return;
        var lead = idx.slice().sort(function (p1, p2) { return rank[barStatus(i.bars[p1])] - rank[barStatus(i.bars[p2])]; })[0], lb = i.bars[lead], lst = barStatus(lb), word;
        if (lst === 'decision') { var dd = barDecision(lb), pp = routeTo(dd.seat, i.id); word = '<button type="button" class="vg-st s-decision" data-v-bar="' + i.id + ':' + lead + '">' + (pp.id === me().id ? 'You decide' : esc(first(pp.name)) + ' to decide') + '</button>'; }
        else word = '<span class="vg-st s-' + lst + '">' + { done: 'Done', active: 'Running', planned: 'Planned' }[lst] + '</span>';
        h += '<div class="viz-r viz-ws" data-iz-ws="' + i.id + '"><div class="viz-l"><span class="vg-ws-ic">' + I[nd0.icon] + '</span><span class="viz-wsl">' + esc(nd0.label) + '</span>' + word + '</div><div class="viz-t">' + idx.map(function (n) {
          var b = i.bars[n], st = barStatus(b), who = holderFor(b[5], i.id);
          return '<button type="button" class="vg-bar viz-wb s-' + st + '" data-a="' + day(b[2]) + '" data-b="' + day(b[3]) + '" data-v-bar="' + i.id + ':' + n + '" title="' + esc(ws(b[0]).label + ' · ' + b[1] + ' · ' + fmtDate(b[2]) + ' – ' + fmtDate(b[3])) + '">' + av(who, 'xs') + (st === 'decision' ? '<i class="vg2-dot"></i>' : '') + '<span class="lbl">' + esc(b[1]) + '</span></button>';
        }).join('') + '</div></div>';
      });
      lanes.forEach(function (l, li) {
        var its = all.filter(function (x) { return x.li === li; }); if (!its.length) return;
        h += '<div class="viz-r viz-camp" data-iz-of="' + i.id + '"><div class="viz-l"><span class="vtz-ic" style="color:' + tzCol(l.type) + '">' + tzIc(l.type) + '</span><span class="viz-lt"><a href="' + campHref(i.id, l.program) + '"><b>' + esc(l.program) + '</b></a><small>' + its.length + ' touches · ' + its.filter(function (x) { return x.t < TODAY; }).length + ' sent</small></span></div><div class="viz-t vsz-row"><span class="vsz-span" data-a="' + its[0].t + '" data-b="' + its[its.length - 1].t + '" style="--c:' + tzCol(l.type) + '"></span>' + its.map(function (x) {
          var past = x.t < TODAY, seat = x.type === 'Paid' ? 'paid' : /Email|Website/.test(x.type) ? 'content' : 'demand', who = holderFor(seat, i.id), nd2 = !x.chg && tzNeeds(i, x);
          var res = x.prop ? 'Proposed by Mojo' : x.chg && !past ? (x.from ? 'Moved up by Mojo' : 'Added by Mojo') : nd2 ? 'Needs your review' : x.n != null ? Number(x.n).toLocaleString() + ' ' + x.lab : x.flag === 'handoff' ? 'Handoff to sales' : 'Planned';
          var rec = x.chg ? lnRec(x) : past ? (x.n != null ? 'Result so far: <b>' + Number(x.n).toLocaleString() + ' ' + esc(x.lab) + '</b>.' : 'Went out as planned.') : nd2 ? 'Mojo’s draft is ready for your review.' : x.flag === 'handoff' ? 'Mojo sends the engaged accounts to their AE.' : 'Mojo drafts it a week ahead for ' + (who ? esc(first(who.name)) + '’s' : 'your') + ' review.';
          var peek = esc(tzLong(x.t)) + '|' + esc(x.title) + '|' + esc(i.name + ' · ' + x.prog) + '|' + esc(who ? first(who.name) : 'Mojo') + '|' + esc(x.prop ? 'Proposed by Mojo' : x.chg ? 'Re-planned by Mojo' : past ? 'Sent' : nd2 ? 'Needs your review' : x.flag === 'handoff' ? 'Handoff to sales' : 'Planned');
          return (x.from ? lnGhost(x) : '') + '<div class="vsz-it' + (x.prop ? ' prop' : '') + (x.chg ? ' chg' : '') + (past ? ' done' : '') + (x.flag === 'handoff' ? ' hand' : '') + (nd2 ? ' need' : '') + '" data-t="' + x.t + '" style="--c:' + tzCol(x.type) + '"><div class="vsz-m" role="button" tabindex="0" data-iz-go="' + x.t + '" data-peek="' + peek + '"><span class="vsz-fill"></span><div class="vsz-mc"><b>' + esc(x.title) + '</b><small>' + esc(res) + '</small></div><div class="vsz-md"><small>' + esc(tzLong(x.t)) + ' · ' + esc(x.type) + '</small><p>' + rec + '</p><span class="vsz-cf">' + (who ? av(who, 'xs') + esc(first(who.name)) : '') + (x.chg ? '<a href="' + HOME + '#i/' + i.id + '">' + (x.prop ? 'Review the change →' : 'See why →') : '<a href="' + campHref(i.id, x.prog) + '&s=steps">' + (nd2 ? 'Review →' : 'Open →')) + '</a></span></div></div></div>';
        }).join('') + '</div></div>';
      });
    });
    h += '</div></div><div class="vsz-peek" data-iz-peek hidden></div></div>';
    return h + '<p class="vtz-key"><span><i class="viz-k"></i>Initiative, filled to where it stands against its goal</span><span><i class="viz-kd"></i>Waiting on a decision</span><span><i class="vtz-dot done"></i>Sent</span><span><i class="vtz-dot"></i>Planned</span><span><i class="vtz-dot need"></i>Needs your review</span><span class="vsz-scale" data-iz-scale><i></i><b></b></span></p></div>';
  }
  function wireIniZoom() {
    var root = $('[data-iz]'); if (!root || root._iz) return; root._iz = 1;
    var vp = $('[data-iz-vp]', root), inner = $('[data-iz-inner]', root), rng = $('[data-iz-range]', root), lv = $('[data-iz-lv]', root), mini = $('[data-iz-mini]', root), win = $('[data-iz-win]', root), where = $('[data-iz-where]', root), home = $('[data-iz-home]', root), scl = $('[data-iz-scale]', root), peekEl = $('[data-iz-peek]', root);
    var t0 = +root.getAttribute('data-t0'), nd = +root.getAttribute('data-nd'), span = nd * TZ_DAY, LW = 250, kFit = 5, kMax = 480, k = 5, raf = null, tgt = null, anchorT = 0, anchorPx = 0;
    var tks = $$('.vsz-tk', root), bars = $$('[data-iz-bar]', root), its = $$('.vsz-it', root), spans = $$('.vsz-span', root), camps = $$('.viz-camp', root), wsr = $$('.viz-ws', root), wbs = $$('.viz-wb', root), tracks = $$('.viz-t', root);
    var ss = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, lerp = function (a, b, t) { return a + (b - a) * t; };
    var xOf = function (t) { return (t - t0) / TZ_DAY * k; };
    var vw = function () { return vp.clientWidth - LW; };
    var toR = function (kk) { return Math.round(Math.log(kk / kFit) / Math.log(kMax / kFit) * 100); }, fromR = function (r) { return kFit * Math.pow(kMax / kFit, r / 100); };
    var center = function () { return t0 + (vp.scrollLeft + vw() / 2) / k * TZ_DAY; };
    var fmt = function (t) { return tzLong(t, { month: 'short', day: 'numeric' }); };
    var view = function () {
      var a = t0 + vp.scrollLeft / k * TZ_DAY, b = a + vw() / k * TZ_DAY;
      win.style.left = ((a - t0) / span * 100) + '%'; win.style.width = Math.max(1.5, (b - a) / span * 100) + '%'; win.style.opacity = ss(kFit * 1.05, kFit * 1.6, k);
      var fi = initiative(S.izFocus);
      where.innerHTML = k < kFit * 1.15 ? '<b>The whole quarter</b><br>' + bars.length + ' initiatives, every team' : '<b>' + (b - a <= 8 * TZ_DAY ? 'Week of ' + fmt(tzMon(a + TZ_DAY / 2)) : fmt(a) + ' – ' + fmt(b)) + '</b><br>' + (fi && k > kFit * 1.6 ? esc(fi.name) + ' open' : 'Zoom over one to open it');
      var U = [[1, '1 day'], [7, '1 week'], [30, '1 month']], u = U[0]; U.forEach(function (x) { if (x[0] * k <= 150) u = x; }); $('i', scl).style.width = Math.max(20, u[0] * k) + 'px'; $('b', scl).textContent = u[1];
    };
    var paint = function () {
      var u1 = ss(20, 64, k), u2 = ss(150, 270, k), e = ss(kFit * 1.4, kFit * 3.2, k);
      root.classList.toggle('cards', u2 > .6); home.hidden = k <= kFit * 1.05;
      var chipW = Math.max(70, Math.min(k * 1.7, 210)), cardW = Math.max(170, Math.min(k - 18, 330)), st = root.style;
      st.setProperty('--u1', u1); st.setProperty('--u2', u2); st.setProperty('--mw', lerp(lerp(12, chipW, u1), cardW, u2) + 'px'); st.setProperty('--mh', lerp(lerp(12, 46, u1), 148, u2) + 'px'); st.setProperty('--mr', lerp(lerp(6, 9, u1), 12, u2) + 'px');
      st.setProperty('--oc', ss(.18, .62, u1)); st.setProperty('--od', ss(.5, 1, u2)); st.setProperty('--oday', ss(26, 46, k)); st.setProperty('--owd', ss(60, 95, k));
      st.setProperty('--nowx', (xOf(TODAY) + k / 2) + 'px'); st.setProperty('--bt', ss(kFit, kFit * 1.4, k));
      inner.style.width = (LW + nd * k) + 'px'; tracks.forEach(function (t) { t.style.width = nd * k + 'px'; });
      for (var n = 0; n < tks.length; n++) { tks[n].style.left = n * k + 'px'; tks[n].style.width = k + 'px'; }
      bars.forEach(function (b) { var a = xOf(+b.getAttribute('data-a')), z = xOf(+b.getAttribute('data-b')) + k; b.style.left = a + 'px'; b.style.width = Math.max(8, z - a) + 'px'; });
      its.forEach(function (el) { el.style.left = (xOf(+el.getAttribute('data-t')) + k / 2) + 'px'; });
      spans.forEach(function (el) { var a = xOf(+el.getAttribute('data-a')) + k / 2, z = xOf(+el.getAttribute('data-b')) + k / 2; el.style.left = a + 'px'; el.style.width = Math.max(0, z - a) + 'px'; });
      /* bars in one row never run into each other: a bar whose label would hit the next one drops to its own line */
      wsr.forEach(function (r) {
        var lanesE = [1], bs = r._bs || (r._bs = $$('.viz-wb', r));
        var os = bs.map(function (b) { var a = Math.max(0, xOf(+b.getAttribute('data-a'))), z = Math.min(nd * k, xOf(+b.getAttribute('data-b')) + k), w = Math.max(24, z - a), lw = b._lw || (b._lw = $('.lbl', b).scrollWidth + 34); return { b: b, a: a, w: w, lw: lw }; }).sort(function (p1, p2) { return p1.a - p2.a; });
        /* one line per row: a label only gets the room before the next bar starts, then trims */
        os.forEach(function (o, n) {
          var nx = os[n + 1] ? os[n + 1].a : nd * k, room = nx - o.a, sh = o.w < o.lw && o.w < room - 40, lbl = $('.lbl', o.b);
          o.b.style.left = o.a + 'px'; o.b.style.width = (sh ? o.w : Math.min(o.w, Math.max(24, room - 6))) + 'px'; o.b.style.top = '9px'; o.b.style.zIndex = n + 1;
          o.b.classList.toggle('short', sh); o.b.classList.remove('flip');
          var max = sh ? room - o.w - 18 : Math.min(o.w, room - 6) - 40; lbl.style.maxWidth = Math.max(0, max) + 'px'; o.b.classList.toggle('nolbl', max < 36);
        });
        var of = r.getAttribute('data-iz-ws'), keepOpen = of === S.izFocus && !camps.some(function (c) { return c.getAttribute('data-iz-of') === of; }), hh = (Math.max(1, lanesE.length) * 32 + 10) * (keepOpen ? 1 : S.izOpen[of] ? 1 - e : 0); r.style.height = hh + 'px'; r.classList.toggle('shut', hh < 6);
      });
      /* only the initiative you're zoomed into opens; the rest stay as thin bars for context */
      var base = lerp(lerp(48, 72, u1), 172, u2);
      camps.forEach(function (r) { var on = r.getAttribute('data-iz-of') === S.izFocus, hh = on ? base * e : 0; r.style.height = hh + 'px'; r.style.setProperty('--rh', hh + 'px'); r.classList.toggle('shut', hh < 10); });
      $$('.viz-ini', root).forEach(function (r) { var id0 = r.getAttribute('data-iz-ini'), tg = $('[data-iz-open]', r); tg.classList.toggle('on', !!S.izOpen[id0]); tg.setAttribute('aria-expanded', !!S.izOpen[id0]); tg.style.opacity = 1 - e; tg.style.pointerEvents = e > .5 ? 'none' : ''; var on = id0 === S.izFocus; r.classList.toggle('focus', on && e > .3); r.classList.toggle('dim', !on && e > .3); });
      rng.value = toR(k); lv.textContent = u2 > .5 ? 'Exactly what goes out, and who reviews it' : u1 > .5 ? 'Every touch, day by day' : e > .5 ? (camps.some(function (c) { return c.getAttribute('data-iz-of') === S.izFocus; }) ? 'Campaigns inside ' : 'Each team’s work on ') + (initiative(S.izFocus) || {}).name : 'Every initiative, and what each team is doing';
      peekEl.hidden = true; view();
    };
    var place = function (kk, tAt, px) { k = Math.max(kFit, Math.min(kMax, kk)); paint(); vp.scrollLeft = (tAt - t0) / TZ_DAY * k - px; view(); };
    var keep = function () { S.izk = [k, center()]; save(); };
    var stop = function () { if (raf) cancelAnimationFrame(raf); raf = null; tgt = null; };
    var fly = function (nk, tC) { stop(); nk = Math.max(kFit, Math.min(kMax, nk)); var k0 = k, c0 = center(), c1 = tC == null ? c0 : tC, vis = vw() / k0 * TZ_DAY, dist = Math.abs(c1 - c0), dip = dist > vis * .6 ? Math.min(1.5, Math.log(dist / (vis * .6) + 1)) : 0, dur = Math.min(900, 440 + dip * 260), st = null, L0 = Math.log(k0), L1 = Math.log(nk); var step = function (ts) { if (!st) st = ts; var p = Math.min(1, (ts - st) / dur), ee = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; place(Math.exp(lerp(L0, L1, ee) - dip * Math.sin(Math.PI * ee)), lerp(c0, c1, ee), vw() / 2); if (p < 1) raf = requestAnimationFrame(step); else { raf = null; keep(); } }; raf = requestAnimationFrame(step); };
    var glide = function () { if (!tgt) return; var L = Math.log(k), d = Math.log(tgt) - L; if (Math.abs(d) < .002) { place(tgt, anchorT, anchorPx); tgt = null; raf = null; keep(); return; } place(Math.exp(L + d * .24), anchorT, anchorPx); raf = requestAnimationFrame(glide); };
    var focusAt = function (y) { var rows = $$('.viz-ini, .viz-camp:not(.shut), .viz-ws:not(.shut)', root), pick = null; rows.forEach(function (r) { var rr = r.getBoundingClientRect(); if (y >= rr.top && y <= rr.bottom) pick = r.getAttribute('data-iz-ini') || r.getAttribute('data-iz-of') || r.getAttribute('data-iz-ws'); }); if (pick && pick !== S.izFocus) { S.izFocus = pick; save(); } };
    var zoomAt = function (f, px, y) { if (raf && !tgt) stop(); if (y != null && f > 1) focusAt(y); anchorPx = px; anchorT = t0 + (vp.scrollLeft + px) / k * TZ_DAY; tgt = Math.max(kFit, Math.min(kMax, (tgt || k) * f)); if (!raf) raf = requestAnimationFrame(glide); };
    kFit = Math.max(3, vw() / nd); k = kFit; paint();
    if (S.izk) place(S.izk[0], S.izk[1], vw() / 2);
    vp.addEventListener('scroll', function () { if (!raf) view(); }, { passive: true });
    var drag = null, dragged = false, vel = 0, lastX = 0, lastT = 0;
    root.addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      var bar = e.target.closest('[data-iz-bar]'), g = e.target.closest('[data-iz-go]'), stp = e.target.closest('[data-iz-step]'), tk = e.target.closest('.vsz-tk');
      if (e.target.closest('[data-iz-home]')) { fly(kFit); return; }
      var tog = e.target.closest('[data-iz-open]'); if (tog) { var oid = tog.getAttribute('data-iz-open'); S.izOpen[oid] = S.izOpen[oid] ? 0 : 1; save(); paint(); return; }
      if (dragged) return;
      if (bar) { S.izFocus = bar.getAttribute('data-iz-bar'); save(); var nk = Math.max(k * 2.2, kFit * 4); fly(Math.min(nk, 40), Math.max(TODAY, Math.min(+bar.getAttribute('data-b'), TODAY + 10 * TZ_DAY))); return; }
      if (g) { if (k < 150) fly(k < 50 ? 110 : 380, +g.getAttribute('data-iz-go') + TZ_DAY / 2); return; }
      if (stp) { var dd = +stp.getAttribute('data-iz-step'); fly(dd > 0 ? (k < kFit * 3 ? kFit * 4 : k < 50 ? 110 : k < 200 ? 380 : kMax) : (k > 200 ? 110 : k > 50 ? kFit * 4 : kFit)); return; }
      if (tk) fly(k < 50 ? 110 : 380, +tk.getAttribute('data-t') + TZ_DAY / 2);
    });
    vp.addEventListener('dblclick', function (e) { if (e.target.closest('a')) return; e.preventDefault(); var r = vp.getBoundingClientRect(), px = e.clientX - r.left - LW; if (px < 0) return; focusAt(e.clientY); var tAt = t0 + (vp.scrollLeft + px) / k * TZ_DAY; fly(e.shiftKey || e.altKey ? k / 2.6 : k * 2.6, tAt); });
    document.addEventListener('keydown', function onKey(e) { if (!document.body.contains(root)) { document.removeEventListener('keydown', onKey); return; } if (document.querySelector('.vg-pop') || /INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) return; var r = root.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return; if (e.key === 'Escape' && k > kFit * 1.05) fly(k > 200 ? 110 : k > 50 ? kFit * 4 : kFit); });
    rng.addEventListener('input', function () { stop(); place(fromR(+rng.value), center(), vw() / 2); keep(); });
    vp.addEventListener('wheel', function (e) { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); var r = vp.getBoundingClientRect(), px = Math.max(0, e.clientX - r.left - LW); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0105)), px, e.clientY); }, { passive: false });
    var miniDrag = false, miniTo = function (cx) { var r = mini.getBoundingClientRect(), f = Math.max(0, Math.min(1, (cx - r.left) / r.width)); vp.scrollLeft = f * nd * k - vw() / 2; view(); };
    mini.addEventListener('pointerdown', function (e) { stop(); if (k <= kFit * 1.15) { var r = mini.getBoundingClientRect(); fly(kFit * 4, t0 + (e.clientX - r.left) / r.width * span); return; } miniDrag = true; miniTo(e.clientX); e.preventDefault(); });
    vp.addEventListener('pointerdown', function (e) { if (e.target.closest('a') || e.button !== 0) return; stop(); drag = [e.clientX, vp.scrollLeft]; dragged = false; vel = 0; lastX = e.clientX; lastT = performance.now(); });
    window.addEventListener('pointermove', function (e) { if (miniDrag) { miniTo(e.clientX); return; } if (!drag) return; var dx = e.clientX - drag[0]; if (Math.abs(dx) > 4) { dragged = true; vp.classList.add('drag'); } vp.scrollLeft = drag[1] - dx; var nt = performance.now(), dt = Math.max(1, nt - lastT); vel = .8 * vel + .2 * ((e.clientX - lastX) / dt); lastX = e.clientX; lastT = nt; });
    window.addEventListener('pointerup', function () { if (miniDrag) { miniDrag = false; keep(); } if (drag) { drag = null; vp.classList.remove('drag'); if (dragged && Math.abs(vel) > .05) { var v = vel * 16; var coast = function () { v *= .93; vp.scrollLeft -= v; view(); if (Math.abs(v) > .4) raf = requestAnimationFrame(coast); else { raf = null; keep(); } }; raf = requestAnimationFrame(coast); } else if (dragged) keep(); setTimeout(function () { dragged = false; }, 0); } });
    vp.addEventListener('mouseover', function (e) { var d = e.target.closest('.vsz-m'); if (!d || k > 30) return; var p = (d.getAttribute('data-peek') || '').split('|'), it = d.closest('.vsz-it'); peekEl.innerHTML = '<small>' + p[0] + '</small><b>' + p[1] + '</b><span>' + p[2] + ' · ' + p[3] + '</span><em class="' + (it.classList.contains('need') ? 'need' : it.classList.contains('done') ? 'done' : '') + '">' + p[4] + '</em><i>Click to zoom in</i>'; var r = d.getBoundingClientRect(), w = root.getBoundingClientRect(); peekEl.hidden = false; var pw = peekEl.offsetWidth; peekEl.style.left = Math.max(8, Math.min(w.width - pw - 8, r.left - w.left + r.width / 2 - pw / 2)) + 'px'; peekEl.style.top = (r.bottom - w.top + 8) + 'px'; });
    vp.addEventListener('mouseout', function (e) { if (e.target.closest('.vsz-m')) peekEl.hidden = true; });
    if (window.ResizeObserver) new ResizeObserver(function () { var nf = Math.max(3, vw() / nd); if (Math.abs(nf - kFit) > .3) { var c = center(), at = k <= kFit + .01; kFit = nf; place(at ? kFit : k, c, vw() / 2); } }).observe(vp);
  }
  function tzNeeds(i, x) { if (x.t < TODAY || x.t > TODAY + 10 * TZ_DAY) return false; var seat = x.type === 'Paid' ? 'paid' : /Email|Website/.test(x.type) ? 'content' : 'demand', who = holderFor(seat, i.id); return !!who && who.id === me().id; }
  function timeZoom(i) {
    var all = tzTouches(i), lanes = lanesFor(i);
    if (!all.length) return '<p class="vie-empty">Nothing is scheduled yet. Touches show up here as campaigns are planned.</p>';
    var t0 = Math.min(all[0].t, TODAY) - 4 * TZ_DAY, t1 = Math.max(all[all.length - 1].t, TODAY + 21 * TZ_DAY) + 5 * TZ_DAY, nd = Math.round((t1 - t0) / TZ_DAY), span = t1 - t0;
    var pct = function (t) { return ((t - t0 + TZ_DAY / 2) / span * 100).toFixed(2) + '%'; };
    var next2 = all.filter(function (x) { return x.t >= TODAY && x.t < TODAY + 14 * TZ_DAY; }), hand = next2.filter(function (x) { return x.flag === 'handoff'; }), needs = all.filter(function (x) { return tzNeeds(i, x); });
    var h = mojoBrief('Mojo has <b>' + next2.length + ' touches</b> going out in the next two weeks across ' + lanes.length + ' campaigns' + (hand.length ? ', including <b>' + hand.length + ' handoff' + (hand.length === 1 ? '' : 's') + ' to sales</b>' : '') + '. It drafts each one for review a week before it goes out.' + (needs.length ? ' <b>' + needs.length + (needs.length === 1 ? ' needs' : ' need') + ' your review.</b>' : ''), needs.length ? '<a href="#" data-sz-need>Go to the next one that needs you →</a>' : next2.length ? '<a href="#" data-sz-go="' + next2[0].t + '" data-sz-fly>Zoom into what’s next →</a>' : '');
    h += '<div class="vsz vsz2" data-sz data-t0="' + t0 + '" data-nd="' + nd + '" data-lvl="0"><div class="vsz-bar"><div class="vsz-ctl"><button type="button" data-sz-step="-1" aria-label="Zoom out">' + SV('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>') + '</button><input type="range" min="0" max="100" value="0" data-sz-range aria-label="Zoom"><button type="button" data-sz-step="1" aria-label="Zoom in">' + SV('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6M11 8v6"/>') + '</button><span class="vsz-lv" data-sz-lv>The quarter</span><button type="button" class="vsz-back" data-sz-home hidden>Back to the quarter</button></div><small>Pinch or Ctrl + scroll to zoom where you point · double-click to zoom in · drag to move · Esc to zoom out</small></div>';
    /* the whole quarter, always: drag the window to move */
    h += '<div class="vsz-mini" data-sz-mini aria-label="The whole quarter. Drag the box to move."><div class="vsz-mrows">' + lanes.map(function (l, li) { var its = all.filter(function (x) { return x.li === li; }); if (!its.length) return ''; return '<div class="vsz-mr">' + its.map(function (x) { return '<i class="' + (x.t < TODAY ? 'done' : '') + (tzNeeds(i, x) ? ' need' : '') + '" style="left:' + pct(x.t) + ';--c:' + tzCol(x.type) + '"></i>'; }).join('') + '</div>'; }).join('') + '</div>';
    var ms = []; for (var mt = t0; mt < t1; mt += TZ_DAY) { var md = new Date(mt + 12 * 36e5); if (md.getUTCDate() === 1 || (mt === t0 && md.getUTCDate() < 26)) ms.push('<span style="left:' + pct(mt) + '">' + tzLong(mt, { month: 'short' }) + '</span>'); }
    h += '<div class="vsz-mm">' + ms.join('') + '</div><span class="vsz-mnow" style="left:' + pct(TODAY) + '"></span><span class="vsz-win" data-sz-win></span></div>';
    h += '<div class="vsz-body"><div class="vsz-lanes"><div class="vsz-ah"><span class="vsz-where" data-sz-where>The whole quarter</span></div>' + lanes.map(function (l, li) { var its = all.filter(function (x) { return x.li === li; }); if (!its.length) return ''; return '<div class="vsz-ln" data-sz-ln="' + li + '"><span class="vtz-ic" style="color:' + tzCol(l.type) + '">' + tzIc(l.type) + '</span><span class="vsz-lt"><b>' + esc(l.program) + '</b><small>' + its.length + ' touches · ' + its.filter(function (x) { return x.t < TODAY; }).length + ' sent</small><button type="button" class="vsz-lnext" data-sz-lnext hidden></button></span></div>'; }).join('') + '</div>';
    h += '<div class="vsz-vpw"><span class="vsz-scale" data-sz-scale><i></i><b></b></span><button type="button" class="vsz-edge l" data-sz-edge="-1" hidden></button><button type="button" class="vsz-edge r" data-sz-edge="1" hidden></button><div class="vsz-peek" data-sz-peek hidden></div><div class="vsz-vp" data-sz-vp><div class="vsz-track" data-sz-track><div class="vsz-axis">';
    for (var d = 0; d < nd; d++) { var t = t0 + d * TZ_DAY, dt = new Date(t + 12 * 36e5), wd = dt.getUTCDay(); h += '<span class="vsz-tk' + (wd === 1 ? ' mon' : '') + (dt.getUTCDate() === 1 || d === 0 ? ' m1' : '') + (wd % 6 === 0 ? ' we' : '') + (t === TODAY ? ' now' : '') + '" data-d="' + d + '" data-t="' + t + '"><em>' + tzLong(t, { month: 'short' }) + '</em><b>' + dt.getUTCDate() + '</b><i>' + tzLong(t, { weekday: 'short' }) + '</i></span>'; }
    h += '</div><span class="vsz-now" data-sz-now><em>Today</em></span>';
    h += lanes.map(function (l, li) {
      var its = all.filter(function (x) { return x.li === li; }); if (!its.length) return '';
      return '<div class="vsz-row" data-sz-row="' + li + '"><span class="vsz-span" data-a="' + its[0].t + '" data-b="' + its[its.length - 1].t + '" style="--c:' + tzCol(l.type) + '"></span>' + its.map(function (x) {
        var past = x.t < TODAY, seat = x.type === 'Paid' ? 'paid' : /Email|Website/.test(x.type) ? 'content' : 'demand', who = holderFor(seat, i.id), when = x.t - 7 * TZ_DAY, need = !x.chg && tzNeeds(i, x);
        var res = x.prop ? 'Proposed by Mojo' : x.chg && !past ? (x.from ? 'Moved up by Mojo' : 'Added by Mojo') : need ? 'Needs your review' : x.n != null ? Number(x.n).toLocaleString() + ' ' + x.lab : x.flag === 'handoff' ? 'Handoff to sales' : 'Planned';
        var rec = x.chg ? lnRec(x) : past ? (x.n != null ? 'Result so far: <b>' + Number(x.n).toLocaleString() + ' ' + esc(x.lab) + '</b>.' : 'Went out as planned.') + (x.flag === 'handoff' ? ' Sent to their AEs in Slack and Salesforce.' : '') : x.flag === 'handoff' ? 'Mojo sends the engaged accounts to their AE with the buying group and talking points.' : need ? 'Mojo’s draft is ready. Review it ' + (x.t - 2 * TZ_DAY <= TODAY ? 'today' : 'by ' + tzLong(x.t - 2 * TZ_DAY, { month: 'short', day: 'numeric' })) + ' so it goes out on time.' : 'Mojo drafts it ' + (when > TODAY ? 'on ' + tzLong(when, { month: 'short', day: 'numeric' }) : 'now') + ' for ' + (who ? esc(first(who.name)) + '’s' : 'your') + ' review.';
        var peek = esc(tzLong(x.t)) + '|' + esc(x.title) + '|' + esc(x.prog) + '|' + esc(who ? first(who.name) : 'Mojo') + '|' + esc(x.prop ? 'Proposed by Mojo' : x.chg ? 'Re-planned by Mojo' : past ? 'Sent' : need ? 'Needs your review' : x.flag === 'handoff' ? 'Handoff to sales' : 'Planned');
        return (x.from ? lnGhost(x) : '') + '<div class="vsz-it' + (x.prop ? ' prop' : '') + (x.chg ? ' chg' : '') + (past ? ' done' : '') + (x.flag === 'handoff' ? ' hand' : '') + (need ? ' need' : '') + '" data-t="' + x.t + '" style="--c:' + tzCol(x.type) + '"><div class="vsz-m" role="button" tabindex="0" data-sz-go="' + x.t + '" data-peek="' + peek + '" aria-label="' + esc(x.title + ', ' + tzLong(x.t)) + '"><span class="vsz-fill"></span><div class="vsz-mc"><b>' + esc(x.title) + '</b><small>' + esc(res) + '</small></div><div class="vsz-md"><small>' + esc(tzLong(x.t)) + ' · ' + esc(x.type) + '</small><p>' + rec + '</p><span class="vsz-cf">' + (who ? av(who, 'xs') + esc(first(who.name)) : '') + (x.chg ? '<a href="' + HOME + '#i/' + i.id + '">' + (x.prop ? 'Review the change →' : 'See why →') : '<a href="' + campHref(i.id, x.prog) + '&s=steps">' + (need ? 'Review the draft →' : 'Open →')) + '</a></span></div></div></div>';
      }).join('') + '</div>';
    }).join('');
    h += '</div></div></div></div><p class="vtz-key"><span><i class="vtz-dot done"></i>Sent</span><span><i class="vtz-dot"></i>Planned</span><span><i class="vtz-dot need"></i>Needs your review</span><span><i class="vtz-dot hand"></i>Handoff to sales</span></p></div>';
    return h;
  }
  function wireTimeZoom(i) {
    var root = $('[data-sz]'); if (!root || root._sz) return; root._sz = 1;
    var vp = $('[data-sz-vp]', root), tr = $('[data-sz-track]', root), rng = $('[data-sz-range]', root), lv = $('[data-sz-lv]', root), mini = $('[data-sz-mini]', root), win = $('[data-sz-win]', root), where = $('[data-sz-where]', root), peekEl = $('[data-sz-peek]', root), home = $('[data-sz-home]', root), scl = $('[data-sz-scale]', root);
    var eL = $('[data-sz-edge="-1"]', root), eR = $('[data-sz-edge="1"]', root);
    var t0 = +root.getAttribute('data-t0'), nd = +root.getAttribute('data-nd'), span = nd * TZ_DAY, kFit = 8, kMax = 520, k = 8, lvl = 0, raf = null;
    var its = $$('.vsz-it', root), spans = $$('.vsz-span', root), tks = $$('.vsz-tk', root), now = $('[data-sz-now]', root), rows = $$('.vsz-row', root), lns = $$('.vsz-ln', root);
    var times = its.filter(function (e) { return !e.classList.contains('ghost'); }).map(function (e) { return +e.getAttribute('data-t'); }).sort(function (a, b) { return a - b; });
    var ss = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, lerp = function (a, b, t) { return a + (b - a) * t; };
    var xOf = function (t) { return (t - t0) / TZ_DAY * k; };
    var toR = function (kk) { return Math.round(Math.log(kk / kFit) / Math.log(kMax / kFit) * 100); }, fromR = function (r) { return kFit * Math.pow(kMax / kFit, r / 100); };
    var visA = function () { return t0 + vp.scrollLeft / k * TZ_DAY; }, visB = function () { return t0 + (vp.scrollLeft + vp.clientWidth) / k * TZ_DAY; };
    var center = function () { return t0 + (vp.scrollLeft + vp.clientWidth / 2) / k * TZ_DAY; };
    var fmt = function (t) { return tzLong(t, { month: 'short', day: 'numeric' }); };
    var rowH = [];
    var view = function () {
      var a = visA() - TZ_DAY / 2, b = visB() - TZ_DAY / 2;
      win.style.left = ((a - t0) / span * 100) + '%'; win.style.width = Math.max(1.5, (b - a) / span * 100) + '%'; win.style.opacity = ss(kFit * 1.05, kFit * 1.6, k);
      var inView = times.filter(function (t) { return t >= a && t <= b; }).length, before = times.filter(function (t) { return t < a; }), after = times.filter(function (t) { return t > b; });
      if (k < kFit * 1.15) where.innerHTML = '<b>The whole quarter</b><br>' + times.length + ' touches'; else { var mon = tzMon(Math.max(a, t0) + TZ_DAY / 2); where.innerHTML = (b - a <= 8 * TZ_DAY ? 'Week of <b>' + fmt(mon) + '</b>' : '<b>' + fmt(a + TZ_DAY / 2) + ' – ' + fmt(b) + '</b>') + '<br>' + inView + (inView === 1 ? ' touch' : ' touches') + ' in view'; }
      var showE = k > kFit * 1.15; eL.hidden = !before.length || !showE; eR.hidden = !after.length || !showE;
      eL.textContent = '← ' + before.length + ' earlier'; eR.textContent = after.length + ' later →';
      var base = lerp(lerp(62, 80, ss(18, 60, k)), 176, ss(150, 260, k));
      rows.forEach(function (r, n) {
        var rt = rowH[n] || (rowH[n] = $$('.vsz-it', r).map(function (e) { return +e.getAttribute('data-t'); })), vis = rt.filter(function (t) { return t >= a - TZ_DAY && t <= b; }).length, empty = showE && !vis, ln = lns[n], nb = ln && $('[data-sz-lnext]', ln);
        r.classList.toggle('empty', empty); if (ln) ln.classList.toggle('empty', empty);
        var h = empty ? 44 : base; r.style.height = h + 'px'; if (ln) ln.style.height = h + 'px'; r.style.setProperty('--rh', h + 'px');
        if (nb) { if (empty) { var nx = rt.filter(function (t) { return t > b; })[0], pv = rt.filter(function (t) { return t < a; }).pop(); nb.hidden = false; nb.setAttribute('data-sz-to', nx != null ? nx : pv); nb.textContent = nx != null ? 'Next on ' + fmt(nx) + ' →' : '← Last on ' + fmt(pv); } else nb.hidden = true; }
      });
      /* scale bar, like a map: the largest of a day, a week or a month that fits */
      var U = [[1, '1 day'], [7, '1 week'], [30, '1 month']], u = U[0]; U.forEach(function (x) { if (x[0] * k <= 150) u = x; }); $('i', scl).style.width = Math.max(20, u[0] * k) + 'px'; $('b', scl).textContent = u[1];
    };
    /* everything is a function of k: items morph dot → chip → card, labels fade in, rows grow */
    var paint = function () {
      var u1 = ss(20, 64, k), u2 = ss(150, 270, k);
      lvl = u2 > .5 ? 2 : u1 > .5 ? 1 : 0; root.setAttribute('data-lvl', lvl); home.hidden = k <= kFit * 1.05; root.classList.toggle('cards', u2 > .6); root.classList.toggle('chips', u1 > .6);
      var chipW = Math.max(70, Math.min(k * 1.7, 210)), cardW = Math.max(170, Math.min(k - 18, 330));
      var mw = lerp(lerp(14, chipW, u1), cardW, u2), mh = lerp(lerp(14, 46, u1), 148, u2);
      var st = root.style; st.setProperty('--u1', u1); st.setProperty('--u2', u2); st.setProperty('--mw', mw + 'px'); st.setProperty('--mh', mh + 'px'); st.setProperty('--mr', lerp(lerp(7, 9, u1), 12, u2) + 'px');
      st.setProperty('--oc', ss(.18, .62, u1)); st.setProperty('--od', ss(.5, 1, u2)); st.setProperty('--oday', ss(26, 46, k)); st.setProperty('--owd', ss(60, 95, k)); st.setProperty('--omon', 1 - ss(150, 240, k) * .0);
      tr.style.width = Math.max(vp.clientWidth, nd * k) + 'px';
      for (var n = 0; n < tks.length; n++) { var e = tks[n]; e.style.left = n * k + 'px'; e.style.width = k + 'px'; }
      its.forEach(function (e) { e.style.left = (xOf(+e.getAttribute('data-t')) + k / 2) + 'px'; });
      spans.forEach(function (e) { var a = xOf(+e.getAttribute('data-a')) + k / 2, b = xOf(+e.getAttribute('data-b')) + k / 2; e.style.left = a + 'px'; e.style.width = Math.max(0, b - a) + 'px'; });
      now.style.left = (xOf(TODAY) + k / 2) + 'px';
      rng.value = toR(k); lv.textContent = u2 > .5 ? 'Exactly what goes out, and who reviews it' : u1 > .5 ? 'Every touch, day by day' : 'The quarter, week by week';
      peekEl.hidden = true; view();
    };
    var place = function (kk, tAt, px) { k = Math.max(kFit, Math.min(kMax, kk)); paint(); vp.scrollLeft = (tAt - t0) / TZ_DAY * k - px; view(); };
    var keep = function () { S.tzk = S.tzk || {}; S.tzk[i.id] = [k, center()]; save(); };
    var stop = function () { if (raf) cancelAnimationFrame(raf); raf = null; tgt = null; vel = 0; };
    /* fly: for long jumps pull out a little, travel, then settle in (like a map) */
    var fly = function (nk, tC, done) {
      stop(); nk = Math.max(kFit, Math.min(kMax, nk)); var k0 = k, c0 = center(), c1 = tC == null ? c0 : tC, vis = vp.clientWidth / k0 * TZ_DAY, dist = Math.abs(c1 - c0);
      var dip = dist > vis * .6 ? Math.min(1.6, Math.log(dist / (vis * .6) + 1)) : 0, dur = Math.min(900, 420 + dip * 260), st = null, L0 = Math.log(k0), L1 = Math.log(nk);
      var step = function (ts) { if (!st) st = ts; var p = Math.min(1, (ts - st) / dur), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; var kk = Math.exp(lerp(L0, L1, e) - dip * Math.sin(Math.PI * e)); place(kk, lerp(c0, c1, e), vp.clientWidth / 2); if (p < 1) raf = requestAnimationFrame(step); else { raf = null; keep(); if (done) done(); } };
      raf = requestAnimationFrame(step);
    };
    /* smooth, anchored zoom from pinch / ctrl-scroll: ease toward a target, keeping the point under the cursor fixed */
    var tgt = null, anchorT = 0, anchorPx = 0;
    var glide = function () { if (!tgt) return; var L = Math.log(k), LT = Math.log(tgt), d = LT - L; if (Math.abs(d) < .002) { place(tgt, anchorT, anchorPx); tgt = null; raf = null; keep(); return; } place(Math.exp(L + d * .24), anchorT, anchorPx); raf = requestAnimationFrame(glide); };
    var zoomAt = function (factor, px) { if (raf && !tgt) stop(); anchorPx = px; anchorT = t0 + (vp.scrollLeft + px) / k * TZ_DAY; tgt = Math.max(kFit, Math.min(kMax, (tgt || k) * factor)); if (!raf) raf = requestAnimationFrame(glide); };
    var flash = function (t) { var e = its.filter(function (x) { return +x.getAttribute('data-t') === t; })[0]; if (!e) return; var c = $('.vsz-m', e); c.classList.remove('v-flash'); void c.offsetWidth; c.classList.add('v-flash'); };
    var needT = its.filter(function (e) { return e.classList.contains('need'); }).map(function (e) { return +e.getAttribute('data-t'); }).sort(function (a, b) { return a - b; });
    var goNeed = function () { if (!needT.length) return; var c = center(), nx = k > 200 ? (needT.filter(function (t) { return t > c + TZ_DAY / 2; })[0] || needT[0]) : needT[0]; root.scrollIntoView({ behavior: 'smooth', block: 'start' }); fly(380, nx + TZ_DAY / 2, function () { flash(nx); }); };
    kFit = Math.max(4, vp.clientWidth / nd); k = kFit;
    var saved = (S.tzk || {})[i.id]; paint();
    if (saved) place(saved[0], saved[1], vp.clientWidth / 2);
    vp.addEventListener('scroll', function () { if (!raf) view(); }, { passive: true });
    var drag = null, dragged = false, vel = 0, lastX = 0, lastT = 0;
    root.addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      var g = e.target.closest('[data-sz-go]'), stp = e.target.closest('[data-sz-step]'), tk = e.target.closest('.vsz-tk'), ed = e.target.closest('[data-sz-edge]'), ln = e.target.closest('[data-sz-lnext]');
      if (e.target.closest('[data-sz-home]')) { fly(kFit); return; }
      if (ed) { var a = visA(), b = visB(), dir = +ed.getAttribute('data-sz-edge'), tg = dir < 0 ? times.filter(function (t) { return t < a - TZ_DAY / 2; }).pop() : times.filter(function (t) { return t > b - TZ_DAY / 2; })[0]; if (tg != null) fly(k, tg + TZ_DAY / 2); return; }
      if (ln) { fly(k, +ln.getAttribute('data-sz-to') + TZ_DAY / 2); return; }
      if (dragged) return;
      if (g) { e.preventDefault(); var tt = +g.getAttribute('data-sz-go'); if (k < 150) fly(k < 50 ? 110 : 380, tt + TZ_DAY / 2); return; }
      if (stp) { var dd = +stp.getAttribute('data-sz-step'); fly(dd > 0 ? (k < 50 ? 110 : k < 200 ? 380 : kMax) : (k > 200 ? 110 : kFit)); return; }
      if (tk) { fly(k < 50 ? 110 : 380, +tk.getAttribute('data-t') + TZ_DAY / 2); }
    });
    root.addEventListener('keydown', function (e) { var g = e.target.closest && e.target.closest('.vsz-m'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.click(); } });
    vp.addEventListener('dblclick', function (e) { if (e.target.closest('a')) return; var r = vp.getBoundingClientRect(), px = e.clientX - r.left, tAt = t0 + (vp.scrollLeft + px) / k * TZ_DAY; e.preventDefault(); if (e.shiftKey || e.altKey) fly(k / 2.6, tAt); else fly(k * 2.6, tAt); });
    document.addEventListener('keydown', function onKey(e) { if (!document.body.contains(root)) { document.removeEventListener('keydown', onKey); return; } if (document.querySelector('.vg-pop') || /INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) return; if (e.key === 'Escape' && k > kFit * 1.05) fly(k > 200 ? 110 : kFit); if ((e.key === '+' || e.key === '=') && root.getBoundingClientRect().top < innerHeight) zoomAt(1.6, vp.clientWidth / 2); if (e.key === '-' && root.getBoundingClientRect().top < innerHeight) zoomAt(1 / 1.6, vp.clientWidth / 2); });
    var bl = $('.vbrief [data-sz-fly]'); if (bl) bl.addEventListener('click', function (e) { e.preventDefault(); root.scrollIntoView({ behavior: 'smooth', block: 'start' }); fly(110, +bl.getAttribute('data-sz-go') + 3 * TZ_DAY); });
    var bn = $('.vbrief [data-sz-need]'); if (bn) bn.addEventListener('click', function (e) { e.preventDefault(); goNeed(); });
    rng.addEventListener('input', function () { stop(); place(fromR(+rng.value), center(), vp.clientWidth / 2); keep(); });
    vp.addEventListener('wheel', function (e) { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); var r = vp.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0105)), e.clientX - r.left); }, { passive: false });
    /* drag with momentum */
    var miniDrag = false, miniTo = function (cx) { var r = mini.getBoundingClientRect(), f = Math.max(0, Math.min(1, (cx - r.left) / r.width)); vp.scrollLeft = f * nd * k - vp.clientWidth / 2; view(); };
    mini.addEventListener('pointerdown', function (e) { stop(); if (k <= kFit * 1.15) { var r = mini.getBoundingClientRect(); fly(110, t0 + (e.clientX - r.left) / r.width * span); return; } miniDrag = true; mini.classList.add('drag'); miniTo(e.clientX); e.preventDefault(); });
    vp.addEventListener('pointerdown', function (e) { if (e.target.closest('a') || e.button !== 0) return; stop(); drag = [e.clientX, vp.scrollLeft]; dragged = false; vel = 0; lastX = e.clientX; lastT = performance.now(); });
    window.addEventListener('pointermove', function (e) { if (miniDrag) { miniTo(e.clientX); return; } if (!drag) return; var dx = e.clientX - drag[0]; if (Math.abs(dx) > 4) { dragged = true; vp.classList.add('drag'); } vp.scrollLeft = drag[1] - dx; var nt = performance.now(), dt = Math.max(1, nt - lastT); vel = .8 * vel + .2 * ((e.clientX - lastX) / dt); lastX = e.clientX; lastT = nt; });
    window.addEventListener('pointerup', function () {
      if (miniDrag) { miniDrag = false; mini.classList.remove('drag'); keep(); }
      if (drag) { drag = null; vp.classList.remove('drag'); if (dragged && Math.abs(vel) > .05) { var v = vel * 16; var coast = function () { v *= .93; vp.scrollLeft -= v; view(); if (Math.abs(v) > .4) raf = requestAnimationFrame(coast); else { raf = null; keep(); } }; raf = requestAnimationFrame(coast); } else if (dragged) keep(); setTimeout(function () { dragged = false; }, 0); }
    });
    vp.addEventListener('mouseover', function (e) { var d = e.target.closest('.vsz-m'); if (!d || k > 30) return; var p = (d.getAttribute('data-peek') || '').split('|'), it = d.closest('.vsz-it'); peekEl.innerHTML = '<small>' + p[0] + '</small><b>' + p[1] + '</b><span>' + p[2] + ' · ' + p[3] + '</span><em class="' + (it.classList.contains('need') ? 'need' : it.classList.contains('done') ? 'done' : '') + '">' + p[4] + '</em><i>Click to zoom in</i>'; var r = d.getBoundingClientRect(), w = vp.parentElement.getBoundingClientRect(); peekEl.hidden = false; var x = r.left - w.left + r.width / 2, pw = peekEl.offsetWidth; peekEl.style.left = Math.max(8, Math.min(w.width - pw - 8, x - pw / 2)) + 'px'; peekEl.style.top = (r.bottom - w.top + 8) + 'px'; });
    vp.addEventListener('mouseout', function (e) { if (e.target.closest('.vsz-m')) peekEl.hidden = true; });
    if (window.ResizeObserver) new ResizeObserver(function () { var nf = Math.max(4, vp.clientWidth / nd); if (Math.abs(nf - kFit) > .5) { var c = center(), atFit = k <= kFit + .01; kFit = nf; place(atFit ? kFit : k, c, vp.clientWidth / 2); } }).observe(vp);
  }



  /* ---------- Flow: where accounts come from, where they drop, what they produce ---------- */
  var FLOW_SRC = {
    healthcare: [['LinkedIn', 'linkedin.png', .43, 1.10, 52], ['Demandbase', 'demandbase.png', .22, .92, 24], ['Email nurture', null, .18, 1.0, 0], ['AI answers & search', 'aeo-chatgpt.svg', .10, 1.18, 0], ['Webinar', null, .07, 1.25, 0]],
    winback: [['AE recap', 'salesforce.png', .5, 1.15, 0], ['Retargeting', 'linkedin.png', .3, .9, 6], ['Exec dinners', null, .2, 1.3, 0]],
    answers: [['ChatGPT', 'aeo-chatgpt.svg', .45, 1.0, 0], ['Perplexity', 'aeo-perplexity.ico', .35, 1.1, 0], ['Gemini', 'aeo-gemini.png', .2, .9, 0]],
    launch: [['In-app tour', null, .55, 1.1, 0], ['Launch emails', null, .3, .9, 0], ['CSM nudge', 'slack.svg', .15, 1.3, 0]]
  };
  var FLOW_C = ['#6147ad', '#2f7a9e', '#3f8f6b', '#c2741f', '#a3417a'];
  function flowEmpty(i, st) {
    var first = (i.bars || []).map(function (b) { return b[2]; }).sort()[0];
    return '<section class="vfl-empty"><div class="vfl-e-h"><b>No results yet</b><p>' + esc(i.name) + ' is just starting. Results show up here once accounts start engaging' + (first ? ', after the first touch on ' + fmtDate(first) : '') + '.</p></div><div class="vfl-e-steps">' + st.map(function (s, k) { return '<div class="' + (k === 0 ? 'on' : '') + '"><b>' + (k === 0 ? Number(s[1]).toLocaleString() : '—') + '</b><span>' + esc(s[0]) + '</span></div>'; }).join('<i aria-hidden="true"></i>') + '</div><p class="vfl-e-n">Until then, the <a href="' + HOME + '#i/' + i.id + '/journey">Journey</a> shows what goes out and when.</p></section>';
  }
  function flow(i) {
    var A = assetsFor(i.id), st = (A.journey && A.journey.stages) || (A.results && A.results.funnel);
    if (!st || st.length < 3) return '<div class="aud-feed-empty"><strong>Not enough results yet.</strong><p>The flow fills in as accounts engage.</p></div>';
    var stages = st.filter(function (s, k) { return k === 0 || s[1] > 0; });
    if (stages.length < 3) return flowEmpty(i, st);
    if (stages.length > 5) stages = [stages[0], stages[1], stages[2], stages[stages.length - 2], stages[stages.length - 1]];
    var src = FLOW_SRC[i.id] || [['Paid', 'linkedin.png', .5, 1.05, 0], ['Email', null, .3, 1, 0], ['Other', null, .2, .95, 0]];
    var K = stages.length, S2 = src.length;
    // allocate per source per stage
    var v = [];
    for (var k = 0; k < K; k++) {
      var T = stages[k][1], w = src.map(function (s) { return s[2] * Math.pow(s[3], k); }), sw = w.reduce(function (a, b) { return a + b; }, 0);
      var row = w.map(function (x) { return Math.floor(x / sw * T); }), rem = T - row.reduce(function (a, b) { return a + b; }, 0);
      for (var r = 0; rem > 0; r = (r + 1) % S2, rem--) row[r]++;
      if (k) row = row.map(function (x, s) { return Math.min(x, v[k - 1][s]); });
      v.push(row);
    }
    var W = 1000, H = 420, top = 34, colW = 16, gapS = 4, x0 = 170, x1 = W - 190;
    var colX = function (k) { return x0 + (x1 - x0) * k / (K - 1); };
    var total0 = stages[0][1], scale = (H - top - 40 - gapS * S2) / total0;
    // positions
    var pos = []; // pos[k][s] = y top of source segment; sink[k] = {y, parts}
    var sinkY = [];
    for (k = 0; k < K; k++) {
      var y = top; pos.push([]);
      for (var s = 0; s < S2; s++) { pos[k].push(y); y += v[k][s] * scale + (v[k][s] ? gapS : 0); }
      sinkY.push(y + 14);
    }
    var svg = '<svg class="vf" viewBox="0 0 ' + W + ' ' + (H + 30) + '" role="img" aria-label="Flow of accounts">';
    // stage headers
    stages.forEach(function (stg, k) { var xx = colX(k) + colW / 2; svg += '<text class="vf-st" x="' + xx + '" y="14" text-anchor="middle">' + esc(stg[0]) + '</text><text class="vf-n" x="' + xx + '" y="28" text-anchor="middle">' + Number(stg[1]).toLocaleString() + '</text>'; });
    var band = function (xa, ya, ha, xb, yb, hb, cls, color, title, srcIdx) {
      var mx = (xa + xb) / 2;
      return '<path class="vf-b ' + cls + '" data-s="' + srcIdx + '" fill="' + color + '" d="M' + xa + ',' + ya + ' C' + mx + ',' + ya + ' ' + mx + ',' + yb + ' ' + xb + ',' + yb + ' L' + xb + ',' + (yb + hb) + ' C' + mx + ',' + (yb + hb) + ' ' + mx + ',' + (ya + ha) + ' ' + xa + ',' + (ya + ha) + ' Z"><title>' + esc(title) + '</title></path>';
    };
    var sinkOff = [];
    for (k = 1; k < K; k++) {
      var so = sinkY[k];
      for (s = 0; s < S2; s++) {
        var keep = v[k][s], drop = v[k - 1][s] - keep, ya = pos[k - 1][s];
        if (keep) svg += band(colX(k - 1) + colW, ya, keep * scale, colX(k), pos[k][s], keep * scale, 'keep', FLOW_C[s % 5], src[s][0] + ': ' + keep + ' of ' + v[k - 1][s] + ' moved to ' + stages[k][0], s);
        if (drop) { svg += band(colX(k - 1) + colW, ya + keep * scale, drop * scale, colX(k), so, drop * scale, 'drop', '#cfc8d6', src[s][0] + ': ' + drop + ' did not reach ' + stages[k][0], s); so += drop * scale; }
      }
      sinkOff[k] = so;
    }
    // nodes
    for (k = 0; k < K; k++) {
      for (s = 0; s < S2; s++) if (v[k][s]) svg += '<rect class="vf-node" data-s="' + s + '" x="' + colX(k) + '" y="' + pos[k][s] + '" width="' + colW + '" height="' + Math.max(1.5, v[k][s] * scale) + '" fill="' + FLOW_C[s % 5] + '" rx="2"><title>' + esc(src[s][0] + ' · ' + stages[k][0] + ': ' + v[k][s]) + '</title></rect>';
      if (k) { var dropT = stages[k - 1][1] - stages[k][1]; if (dropT > 0) { svg += '<rect class="vf-sink" x="' + colX(k) + '" y="' + sinkY[k] + '" width="' + colW + '" height="' + Math.max(1.5, sinkOff[k] - sinkY[k]) + '" rx="2"/><text class="vf-lost" x="' + (colX(k) + colW + 6) + '" y="' + (sinkY[k] + 10) + '">' + dropT + ' didn’t move on</text>'; } }
    }
    // left labels
    for (s = 0; s < S2; s++) { var yy = pos[0][s] + v[0][s] * scale / 2 + 4; svg += '<g class="vf-lab" data-s="' + s + '"><text x="' + (x0 - 12) + '" y="' + yy + '" text-anchor="end"><tspan class="b">' + esc(src[s][0]) + '</tspan><tspan class="m" dx="6">' + v[0][s] + '</tspan></text></g>'; }
    // right labels: opps + cost per opp
    var last = K - 1, deal = 63;
    for (s = 0; s < S2; s++) { if (!v[last][s]) continue; var yr = pos[last][s] + v[last][s] * scale / 2 + 4, spend = src[s][4], cpo = spend && v[last][s] ? Math.round(spend * 1000 / v[last][s]) : 0; svg += '<text class="vf-r" data-s="' + s + '" x="' + (colX(last) + colW + 10) + '" y="' + yr + '"><tspan class="b">' + v[last][s] + '</tspan><tspan class="m" dx="5">' + (i.metric.unit === '$M' ? '· $' + (v[last][s] * deal / 1000).toFixed(1) + 'M' : '') + (cpo ? ' · $' + cpo.toLocaleString() + '/opp' : '') + '</tspan></text>'; }
    var maxY = 0; for (k = 1; k < K; k++) maxY = Math.max(maxY, sinkOff[k] || 0); maxY = Math.max(maxY, pos[0][S2 - 1] + v[0][S2 - 1] * scale);
    svg = svg.replace('viewBox="0 0 ' + W + ' ' + (H + 30) + '"', 'viewBox="0 0 ' + W + ' ' + Math.ceil(maxY + 14) + '"') + '</svg>';
    // biggest leak
    var worst = 1, worstR = 1; for (k = 1; k < K; k++) { var rr = stages[k][1] / stages[k - 1][1]; if (rr < worstR) { worstR = rr; worst = k; } }
    var best = 0, bestR = -1; for (s = 0; s < S2; s++) { var conv = v[last][s] / (v[0][s] || 1); if (conv > bestR) { bestR = conv; best = s; } }
    var notes = '<div class="vf-notes"><div class="vf-note"><span class="vf-k">Biggest drop</span><p><b>' + esc(stages[worst - 1][0]) + ' → ' + esc(stages[worst][0]) + '</b> keeps ' + Math.round(worstR * 100) + '%. ' + (i.id === 'healthcare' ? 'Accounts that read the denials guide move on 2× as often. Mojo suggests adding it to the nurture.' : 'Mojo is testing a shorter path for this step.') + '</p></div><div class="vf-note"><span class="vf-k">Best source</span><p><b>' + esc(src[best][0]) + '</b> turns ' + Math.round(bestR * 100) + '% of the accounts it reaches into ' + esc(stages[last][0].toLowerCase()) + (src[best][4] ? ', at $' + Math.round(src[best][4] * 1000 / Math.max(1, v[last][best])).toLocaleString() + ' each' : '') + '.</p></div>' + (A.journey && (A.journey.handoffs || []).filter(function (x) { return x.warn; }).length ? '<div class="vf-note warn"><span class="vf-k">Handoff</span><p><b>' + esc(A.journey.handoffs.filter(function (x) { return x.warn; })[0].from + ' → ' + A.journey.handoffs.filter(function (x) { return x.warn; })[0].to) + '</b> is ' + A.journey.handoffs.filter(function (x) { return x.warn; })[0].met + '% on time. Accounts that wait lose a step.</p></div>' : '') + '</div>';
    return '<div class="vf-head"><p>Every target account, from the source that first reached it to where it is now. Click a source to follow it.</p><button type="button" class="vf-all" data-vf-all hidden>Show all sources</button></div><div class="vf-card">' + svg + '</div>' + notes;
  }
  function wireJourney(id) {
    $$('[data-jv]').forEach(function (b) { b.addEventListener('click', function () { S.jv = b.getAttribute('data-jv'); save(); renderWorkspace(id, 'journey'); }); });
    var stack = function () {
      $$('.vj5-lane').forEach(function (lane) {
        var chips = $$('.vj5-chip', lane).sort(function (a, b) { return a.offsetLeft - b.offsetLeft; }), rows = [];
        chips.forEach(function (c) {
          var l = c.offsetLeft, r = l + c.offsetWidth + 6, row = 0;
          while (rows[row] != null && rows[row] > l) row++;
          rows[row] = r; c.style.top = (12 + row * 34) + 'px';
          if (l + c.offsetWidth > lane.clientWidth - 4) { c.style.left = 'auto'; c.style.right = '4px'; }
        });
        lane.style.height = (24 + Math.max(1, rows.length) * 34) + 'px';
      });
    };
    stack(); setTimeout(stack, 60);
    var i = initiative(id);
    $$('[data-tk]').forEach(function (el) {
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTouch(el.getAttribute('data-tk')); } });
      if (!el.classList.contains('vj5-chip') || !el.classList.contains('future')) { el.addEventListener('click', function (e) { if (e.target.closest('a,button,input,select')) return; openTouch(el.getAttribute('data-tk')); }); return; }
      el.addEventListener('pointerdown', function (e) {
        if (e.button) return; var lane = el.parentElement, W = lane.clientWidth, sx = e.clientX, l0 = el.offsetLeft, moved = false, cal = $('.vj5'), C0 = +cal.dataset.c0, C1 = +cal.dataset.c1;
        el.setPointerCapture(e.pointerId);
        var mv = function (ev) { var dx = ev.clientX - sx; if (!moved && Math.abs(dx) < 4) return; moved = true; el.classList.add('is-drag'); var L = Math.max(0, Math.min(W - el.offsetWidth, l0 + dx)); el.style.right = 'auto'; el.style.left = L + 'px'; var t = C0 + L / W * (C1 - C0); el.setAttribute('data-when', fmtDate(isoDay(Math.max(TODAY + 864e5, t)))); };
        var up = function (ev) {
          el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.classList.remove('is-drag');
          if (!moved) { openTouch(el.getAttribute('data-tk')); return; }
          var x = JT[el.getAttribute('data-tk')], t = C0 + el.offsetLeft / W * (C1 - C0), nd = isoDay(Math.max(TODAY + 864e5, Math.round(t / 864e5) * 864e5));
          var e2 = jstore(i.id).edits; e2[x.it.sk] = e2[x.it.sk] || {}; e2[x.it.sk].date = nd; save();
          renderWorkspace(id, 'journey'); chatSay('Moved <b>' + esc(x.it[1]) + '</b> to ' + fmtDate(nd) + '. Nothing else hits those accounts that day.');
        };
        el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
      });
    });
    $$('[data-jcol]').forEach(function (hd) { var tg = function (e) { if (e.target.closest('a,[data-v-prog]')) return; var k = hd.getAttribute('data-jcol'); S.jc[k] = !S.jc[k]; save(); renderWorkspace(id, 'journey'); }; hd.addEventListener('click', tg); hd.addEventListener('keydown', function (e) { if (e.key === 'Enter') tg(e); }); });
    $$('[data-jadd]').forEach(function (b) { b.addEventListener('click', function () { var f = b.nextElementSibling; b.hidden = true; f.hidden = false; f.querySelector('input').focus(); }); });
    $$('[data-jcancel]').forEach(function (b) { b.addEventListener('click', function () { var f = b.closest('form'); f.hidden = true; f.previousElementSibling.hidden = false; }); });
    $$('[data-jform]').forEach(function (f) { f.addEventListener('submit', function (e) {
      e.preventDefault(); var pg = f.getAttribute('data-jform'), st = jstore(i.id), nm = f.n.value.trim(); if (!nm) return;
      (st.added[pg] = st.added[pg] || []).push([f.d.value, nm, f.c.value || null, null, 'planned']); save();
      renderWorkspace(id, 'journey'); chatSay('Added <b>' + esc(nm) + '</b> to ' + esc(pg) + ' on ' + fmtDate(f.d.value) + '. I’ll draft it for review a week before.');
    }); });
  }
  /* Results, linked: the flow, a weekly chart and the account list share one selection (source and/or week) */
  var FL_WEEKS = ['Oct 27', 'Nov 3', 'Nov 10', 'Nov 17', 'Nov 24', 'Dec 1', 'Dec 8'];
  function flowSrc(i) { return FLOW_SRC[i.id] || [['Paid', 'linkedin.png', .5, 1.05, 0], ['Email', null, .3, 1, 0], ['Other', null, .2, .95, 0]]; }
  function flowLinked(i) {
    var src = flowSrc(i), accts = acctAll().filter(function (a) { return a.inis.indexOf(i.id) > -1; });
    if (!accts.length) return '';
    var per = FL_WEEKS.map(function (w, k) { return src.map(function (x, si) { return Math.max(1, Math.round(x[2] * 26 * (0.55 + k * 0.13) * (0.8 + (hsh(i.id + w + si) % 40) / 100))); }); });
    var tot = per.map(function (r) { return r.reduce(function (a, b) { return a + b; }, 0); }), mx = Math.max.apply(null, tot);
    var pickS = function (a) { var r = (hsh(a.slug + i.id) % 100) / 100, c = 0; for (var k = 0; k < src.length; k++) { c += src[k][2]; if (r < c) return k; } return 0; };
    var h = '<section class="vfl2"><div class="vfl2-sel"><span data-fl-lab>Pick a source in the flow, a week, or a bar to see the accounts behind it.</span><button type="button" class="vfx-clear" data-fl-clear hidden>Show everything</button></div><div class="vfl2-g">';
    h += '<div class="vpp-card vfl2-wk"><h3 class="v-sub-h">Target accounts engaging each week <small>By the source that reached them first</small></h3><div class="vfl2-cols">' + per.map(function (r, k) { return '<button type="button" class="vfl2-c" data-fl-wk="' + k + '" title="Week of ' + FL_WEEKS[k] + ': ' + tot[k] + ' accounts"><span class="vfl2-stk" style="height:' + Math.round(tot[k] / mx * 100) + '%">' + r.map(function (v, si) { return '<i data-fl-seg="' + si + '" style="flex:' + v + ';background:' + FLOW_C[si % 5] + '"></i>'; }).reverse().join('') + '</span><small>' + FL_WEEKS[k] + '</small><b>' + tot[k] + '</b></button>'; }).join('') + '</div><div class="vfl2-leg">' + src.map(function (x, si) { return '<button type="button" data-fl-s="' + si + '"><i style="background:' + FLOW_C[si % 5] + '"></i>' + esc(x[0]) + '</button>'; }).join('') + '</div></div>';
    h += '<div class="vpp-card vfl2-ac"><h3 class="v-sub-h">Named accounts <small data-fl-n>' + accts.length + ' in this initiative</small></h3><div class="vfl2-list">' + accts.map(function (a) { var si = pickS(a), wk = hsh(a.slug + 'w') % FL_WEEKS.length; return '<a class="vfl2-r" href="' + HOME + '#acct/' + a.slug + '" data-fl-row data-s="' + si + '" data-wk="' + wk + '">' + acctLogo(a) + '<span class="vfl2-nm"><b>' + esc(a.name) + '</b><small><i style="background:' + FLOW_C[si % 5] + '"></i>' + esc(src[si][0]) + ' · first engaged ' + FL_WEEKS[wk] + '</small></span>' + stagePill(a.stage) + '</a>'; }).join('') + '<p class="vie-empty" data-fl-empty hidden>None of the named accounts first engaged in this slice. The weekly chart counts every target account, not just the named ones.</p></div></div></div></section>';
    return h;
  }
  function wireFlow() {
    var root = $('.vf'); if (!root) return;
    var all = $('[data-vf-all]'), L = $('.vfl2'), src = null, wk = null;
    var sync = function () {
      root.classList.toggle('focus', src != null); $$('[data-s]', root).forEach(function (el) { el.classList.toggle('on', src != null && el.getAttribute('data-s') === String(src)); }); all.hidden = src == null;
      if (!L) return;
      $$('[data-fl-wk]', L).forEach(function (c) { c.classList.toggle('dim', wk != null && c.getAttribute('data-fl-wk') !== String(wk)); c.classList.toggle('on', wk != null && c.getAttribute('data-fl-wk') === String(wk)); });
      $$('[data-fl-seg]', L).forEach(function (g) { g.classList.toggle('dim', src != null && g.getAttribute('data-fl-seg') !== String(src)); });
      $$('[data-fl-s]', L).forEach(function (b) { b.classList.toggle('on', src != null && b.getAttribute('data-fl-s') === String(src)); });
      var rows = $$('[data-fl-row]', L), n = 0; rows.forEach(function (r) { var ok = (src == null || r.getAttribute('data-s') === String(src)) && (wk == null || r.getAttribute('data-wk') === String(wk)); r.hidden = !ok; if (ok) n++; });
      $('[data-fl-empty]', L).hidden = !!n; $('[data-fl-n]', L).textContent = (src == null && wk == null) ? rows.length + ' in this initiative' : n + ' of ' + rows.length;
      var lab = [], S2 = flowSrc(initiative(route().a) || {}); if (src != null) lab.push('<b>' + esc((S2[src] || [''])[0]) + '</b>'); if (wk != null) lab.push('week of <b>' + FL_WEEKS[wk] + '</b>');
      $('[data-fl-lab]', L).innerHTML = lab.length ? 'Showing ' + lab.join(' · ') + ' across the flow, the weekly chart and the accounts.' : 'Pick a source in the flow, a week, or a bar to see the accounts behind it.';
      $('[data-fl-clear]', L).hidden = !lab.length;
    };
    $$('.vf-lab, .vf-node, .vf-b', root).forEach(function (el) { el.addEventListener('click', function () { var v = +el.getAttribute('data-s'); src = src === v ? null : v; sync(); }); });
    all.addEventListener('click', function () { src = null; sync(); });
    if (L) L.addEventListener('click', function (e) {
      var seg = e.target.closest('[data-fl-seg]'), c = e.target.closest('[data-fl-wk]'), sb = e.target.closest('[data-fl-s]');
      if (e.target.closest('[data-fl-clear]')) { src = null; wk = null; sync(); return; }
      if (sb) { var v = +sb.getAttribute('data-fl-s'); src = src === v ? null : v; sync(); return; }
      if (c) { var w = +c.getAttribute('data-fl-wk'); if (seg) { src = +seg.getAttribute('data-fl-seg'); wk = w; } else wk = wk === w ? null : w; sync(); }
    });
  }

  /* ---------- Journey: what reaches the buyer, in order ---------- */
  var PROG_IC = { 'Sales play': 'campaigns', 'Email nurture': 'content', 'Email': 'content', 'Event': 'plan', 'Website': 'aeo', 'Direct mail': 'content', 'Paid': 'paid', 'Product': 'plan', 'CS play': 'audiences' };
  /* ---------- Journey: editable touches ---------- */
  var JT = {};
  function jstore(iid) { S.jt = S.jt || {}; S.jt[iid] = S.jt[iid] || { edits: {}, added: {} }; return S.jt[iid]; }
  function lanesFor(i) {
    var base = (D.touches || {})[i.id] || [], st = (S.jt || {})[i.id] || { edits: {}, added: {} };
    return base.map(function (l) {
      var items = [];
      l.items.forEach(function (it, n) { var sk = l.program + '|' + n, e = st.edits[sk] || {}; if (e.removed) return; var c = it.slice(); if (e.date) c[0] = e.date; c.sk = sk; c.paused = !!e.paused; c.moved = !!e.date; items.push(c); });
      (st.added[l.program] || []).forEach(function (it, n) { var sk = l.program + '|a' + n, e = st.edits[sk] || {}; if (e.removed) return; var c = it.slice(); if (e.date) c[0] = e.date; c.sk = sk; c.paused = !!e.paused; c.isNew = true; items.push(c); });
      return { program: l.program, type: l.type, items: items };
    });
  }
  function tkAttr(i, l, it) { var k = 't' + Object.keys(JT).length; JT[k] = { iid: i.id, lane: l, it: it }; return ' data-tk="' + k + '" tabindex="0" role="button"'; }
  var CH_NAME = { 'linkedin.png': 'LinkedIn', 'salesforce.png': 'Salesforce', 'gong.svg': 'Gong', 'slack.svg': 'Slack', 'demandbase.png': 'Demandbase' };
  function isoDay(t) { return new Date(t).toISOString().slice(0, 10); }
  function openTouch(tk) {
    var x = JT[tk]; if (!x) return; var i = initiative(x.iid), l = x.lane, it = x.it;
    closeDrawer();
    var steps = l.items.slice().sort(function (a, b) { return day(a[0]) - day(b[0]); }), pos = steps.indexOf(it);
    var past = day(it[0]) <= TODAY, kind = it[5] || 'touch', j = assetsFor(i.id).journey || {}, prog = (j.programs || []).filter(function (p) { return p.name === l.program; })[0];
    var first0 = steps.filter(function (s2) { return s2[3] != null; })[0];
    var cb = i.bars.filter(function (b) { return b[0] === 'campaigns'; })[0], ow = cb ? holderFor(cb[5], i.id) : null;
    var days = Math.round((day(it[0]) - TODAY) / 864e5);
    var tkOf = function (s2) { for (var k in JT) if (JT[k].it === s2) return k; return ''; };
    var h = '<div class="v-drawer-head vt-head"><span class="v-node-ic">' + I[PROG_IC[l.type] || 'campaigns'] + '</span><div><h3>' + esc(it[1]) + '</h3><p>' + esc(l.program) + ' · step ' + (pos + 1) + ' of ' + steps.length + '</p></div>' +
      '<span class="vt-nav"><button type="button" data-tnav="' + (pos > 0 ? tkOf(steps[pos - 1]) : '') + '"' + (pos > 0 ? '' : ' disabled') + ' aria-label="Previous step">‹</button><button type="button" data-tnav="' + (pos < steps.length - 1 ? tkOf(steps[pos + 1]) : '') + '"' + (pos < steps.length - 1 ? '' : ' disabled') + ' aria-label="Next step">›</button></span><button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body vt-body">';
    h += '<div class="vt-status ' + (it.paused ? 'paused' : past ? 'past' : 'future') + '"><i></i>' + (it.paused ? 'Paused. It won’t go out until you resume it.' : past ? (kind === 'handoff' ? 'Handed to sales ' : 'Went out ') + fmtDate(it[0]) : 'Goes out ' + fmtDate(it[0]) + (days > 0 ? ' · in ' + days + ' day' + (days === 1 ? '' : 's') : '')) + '</div>';
    if (it[3] != null) {
      var rel = first0 && first0 !== it && first0[3] ? Math.round(it[3] / first0[3] * 100) : null;
      h += '<div class="vt-result"><b>' + Number(it[3]).toLocaleString() + '</b><span>' + esc(it[4]) + (rel != null ? '<small>' + rel + '% of the ' + Number(first0[3]).toLocaleString() + ' from step 1</small>' : '') + '</span></div>';
    }
    h += '<dl class="vt-facts">' +
      '<div><dt>Date</dt><dd>' + (past ? fmtDate(it[0]) : '<input type="date" class="vt-date" value="' + it[0] + '" min="' + isoDay(TODAY + 864e5) + '">') + (it.moved ? '<small>Moved</small>' : '') + '</dd></div>' +
      '<div><dt>Channel</dt><dd>' + (it[2] ? '<img src="assets/' + it[2] + '" alt="">' + esc(CH_NAME[it[2]] || '') : 'Email') + '</dd></div>' +
      (prog ? '<div><dt>Reaches</dt><dd>' + esc(prog.size) + '</dd></div>' : '') +
      '<div><dt>Owner</dt><dd>' + (cb ? ownBtn(i.id, cb[5], 'campaigns', ow ? av(ow, 'xs') + '<span>' + esc(ow.name) + '</span>' : av(null, 'xs') + '<span>Mojo</span>') : '—') + '</dd></div>' +
      (kind !== 'touch' ? '<div><dt>Type</dt><dd>' + (kind === 'handoff' ? 'Handoff to sales' : 'Event') + '</dd></div>' : '') + '</dl>';
    h += '<div class="vt-acts">' + (past ? '' : '<button type="button" class="vt-btn" data-tact="pause">' + (it.paused ? 'Resume' : 'Pause') + '</button><button type="button" class="vt-btn danger" data-tact="remove">Remove step</button>') + '<button type="button" class="vt-btn" data-tact="ask">Ask Mojo about this</button></div>';
    h += '<div class="vt-links"><a href="' + HOME + '#w/campaigns?go=prog-' + slugify(l.program) + '&from=' + i.id + '">Open ' + esc(l.program) + ' in Campaigns ↗</a>' + (it[2] === 'linkedin.png' ? '<a href="' + HOME + '#w/media?go=ch-linkedin&from=' + i.id + '">See LinkedIn spend in Media ↗</a>' : '') + '</div></div>';
    var el = document.createElement('aside'); el.className = 'v-drawer vt-drawer'; el.setAttribute('aria-label', it[1]); el.innerHTML = h;
    $('.canvaspane').appendChild(el);
    $$('[data-tk].is-sel').forEach(function (n) { n.classList.remove('is-sel'); }); var me2 = $('[data-tk="' + tk + '"]'); if (me2) me2.classList.add('is-sel');
    var rerender = function (msg, keep) { save(); var sk = it.sk; renderWorkspace(i.id, 'journey'); if (msg) chatSay(msg); if (keep) { for (var k in JT) if (JT[k].it.sk === sk) { openTouch(k); break; } } };
    $('[data-v-close]', el).addEventListener('click', function () { closeDrawer(); $$('[data-tk].is-sel').forEach(function (n) { n.classList.remove('is-sel'); }); });
    $$('[data-tnav]', el).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-tnav'); if (k) openTouch(k); }); });
    var di = $('.vt-date', el); if (di) di.addEventListener('change', function () { if (!di.value || di.value === it[0]) return; var e = jstore(i.id).edits; e[it.sk] = e[it.sk] || {}; e[it.sk].date = di.value; rerender('Moved <b>' + esc(it[1]) + '</b> to ' + fmtDate(di.value) + '. I’ll check nothing else lands on those accounts the same day.', true); });
    $$('[data-tact]', el).forEach(function (b) { b.addEventListener('click', function () {
      var a = b.getAttribute('data-tact'), e = jstore(i.id).edits; e[it.sk] = e[it.sk] || {};
      if (a === 'pause') { e[it.sk].paused = !it.paused; rerender((it.paused ? 'Resumed ' : 'Paused ') + '<b>' + esc(it[1]) + '</b>.', true); }
      if (a === 'remove') { e[it.sk].removed = true; closeDrawer(); rerender('Removed <b>' + esc(it[1]) + '</b> from ' + esc(l.program) + '.'); }
      if (a === 'ask') { var ta = $('.chatfoot textarea'); if (ta) { ta.value = 'About “' + it[1] + '” in ' + l.program + ': '; ta.focus(); } }
    }); });
    wireOwn();
  }
  function addStepForm(prog) {
    return '<li class="vj4-add"><button type="button" class="vj4-addb" data-jadd="' + esc(prog) + '">+ Add a step</button><form class="vj4-addf" data-jform="' + esc(prog) + '" hidden><input name="n" placeholder="What goes out, e.g. Email 5: Case study" required><select name="c"><option value="">Email</option><option value="linkedin.png">LinkedIn</option><option value="salesforce.png">Salesforce task</option><option value="gong.svg">SDR call</option><option value="slack.svg">Slack alert</option></select><input name="d" type="date" required value="' + isoDay(TODAY + 7 * 864e5) + '" min="' + isoDay(TODAY + 864e5) + '"><button type="submit" class="vt-btn primary">Add</button><button type="button" class="vt-btn" data-jcancel>Cancel</button></form></li>';
  }
  function journey(i) {
    JT = {}; var lanes = lanesFor(i), jc = (S.jc = S.jc || {});
    var A = assetsFor(i.id), j = A.journey;
    if (!lanes.length && j && j.programs) lanes = j.programs.map(function (p) { return { program: p.name, type: p.type, items: [['2027-01-15', 'Starts', null, null, 'planned']] }; });
    var all = []; lanes.forEach(function (l) { l.items.forEach(function (t) { all.push(day(t[0])); }); });
    if (!all.length) return '<div class="aud-feed-empty"><strong>No campaigns yet.</strong><p>Ask Mojo to draft one in the chat.</p></div>';
    var T0 = Math.min(TODAY - 7 * 864e5, Math.min.apply(null, all) - 3 * 864e5), T1 = Math.max(TODAY + 21 * 864e5, Math.max.apply(null, all) + 6 * 864e5);
    var x = function (t) { return (t - T0) / (T1 - T0) * 100; };
    var h = '';
    if (j && j.stages) {
      var top0 = j.stages[0][1] || 1;
      h += '<div class="vj3-fun">' + j.stages.map(function (st, n) {
        var prev = n ? j.stages[n - 1][1] : null, conv = prev ? Math.round(st[1] / prev * 100) : null;
        return '<div class="vj3-fs' + (/ready|re-engaged|using/i.test(st[0]) ? ' hot' : '') + '"><span class="vj3-fl">' + esc(st[0]) + (conv != null && isFinite(conv) ? '<small>' + conv + '%</small>' : '') + '</span><b>' + Number(st[1]).toLocaleString() + '</b><i style="width:' + Math.max(4, st[1] / top0 * 100) + '%"></i></div>';
      }).join('') + '</div>';
    }
    var KIND_L = { handoff: 'Handoff to sales', event: 'Event' }, CH_IC = { 'linkedin.png': 'LinkedIn', 'salesforce.png': 'Salesforce', 'gong.svg': 'Gong', 'slack.svg': 'Slack', 'demandbase.png': 'Demandbase' };
    var jv = S.jv || 'seq';
    h += '<div class="vj4-bar"><div class="aud-pill-group" role="group" aria-label="Journey view"><label class="' + (jv === 'seq' ? 'is-on' : '') + '" data-jv="seq">Sequence</label><label class="' + (jv === 'cal' ? 'is-on' : '') + '" data-jv="cal">Calendar</label></div><span class="vj4-hint">' + (jv === 'seq' ? 'Each campaign, step by step. Click a step to see it or change it.' : 'Every touch on one calendar. Drag a planned touch to move it.') + '</span></div>';
    if (jv === 'seq') {
      h += '<div class="vj4-progs">';
      lanes.forEach(function (l) {
        var items = l.items.slice().sort(function (a2, b2) { return day(a2[0]) - day(b2[0]); });
        var base = (items.filter(function (it) { return it[3] != null; })[0] || [])[3] || 0, placed = false, n = 0;
        var done = items.filter(function (it) { return day(it[0]) <= TODAY; }).length;
        var ck = i.id + '|' + l.program, col = !!jc[ck];
        h += '<section class="vj4-prog' + (col ? ' is-col' : '') + '"><header data-jcol="' + esc(ck) + '" tabindex="0" role="button" aria-expanded="' + !col + '"><span class="vj4-chev">' + I.chev + '</span><span class="vg-ws-ic">' + I[PROG_IC[l.type] || 'campaigns'] + '</span><div><b>' + esc(l.program) + '</b><small>' + esc(l.type) + ' · ' + items.length + ' steps · ' + done + ' done</small></div><span class="vj4-open" data-v-prog="' + esc(i.id + '::' + l.program) + '" tabindex="0" role="button">Details</span><span class="vj4-prog-bar"><i style="width:' + Math.round(done / Math.max(1, items.length) * 100) + '%"></i></span></header><ol>';
        items.forEach(function (it) {
          var past = day(it[0]) <= TODAY, kind = it[5] || 'touch'; n++;
          if (!past && !placed && done) { h += '<li class="vj4-today"><span>Today</span></li>'; }
          if (!past) placed = true;
          var pct2 = it[3] != null && base ? Math.max(3, Math.min(100, it[3] / base * 100)) : 0;
          h += '<li class="vj4-step ' + (past ? 'past' : 'future') + ' k-' + kind + (it.paused ? ' paused' : '') + (it.isNew ? ' is-new' : '') + '"' + tkAttr(i, l, it) + '><span class="vj4-n">' + (kind === 'handoff' ? '→' : n) + '</span><span class="vj4-ch">' + (it[2] ? '<img src="assets/' + it[2] + '" alt="' + esc(CH_IC[it[2]] || '') + '">' : '<i></i>') + '</span><span class="vj4-name"><b>' + esc(it[1]) + '</b>' + (KIND_L[kind] ? '<small>' + KIND_L[kind] + '</small>' : '') + '</span><span class="vj4-date">' + fmtDate(it[0]) + '</span><span class="vj4-res">' + (it[3] != null ? '<span class="vj4-meter"><i style="width:' + pct2 + '%"></i></span><span class="vj4-v"><em>' + Number(it[3]).toLocaleString() + '</em> ' + esc(it[4]) + '</span>' : '<span class="vj4-plan">Planned</span>') + '</span></li>';
        });
        h += addStepForm(l.program) + '</ol></section>';
      });
      h += '</div>';
    } else {
      var all = []; lanes.forEach(function (l) { l.items.forEach(function (it) { all.push(day(it[0])); }); });
      var C0 = Math.min(TODAY - 7 * 864e5, Math.min.apply(null, all) - 2 * 864e5), C1 = Math.max(TODAY + 14 * 864e5, Math.max.apply(null, all) + 5 * 864e5);
      var dw = new Date(C0).getUTCDay(); C0 -= ((dw + 6) % 7) * 864e5;
      var X = function (t) { return (t - C0) / (C1 - C0) * 100; };
      var wk = ''; for (var t = C0, k2 = 0; t < C1; t += 7 * 864e5, k2++) wk += '<span class="vj5-wk' + (k2 % 2 ? ' alt' : '') + '" style="left:' + X(t) + '%;width:' + (7 * 864e5 / (C1 - C0) * 100) + '%"><em>' + fmtDate(new Date(t).toISOString().slice(0, 10)) + '</em></span>';
      h += '<div class="vj5" data-c0="' + C0 + '" data-c1="' + C1 + '"><div class="vj5-grid"><div class="vj5-lab-h"></div><div class="vj5-axis">' + wk + '<span class="vj5-now" style="left:' + X(TODAY) + '%"><b>Today</b></span></div>';
      lanes.forEach(function (l) {
        h += '<div class="vj5-lab v-go" data-v-prog="' + esc(i.id + '::' + l.program) + '" tabindex="0" role="button" title="See ' + esc(l.program) + '"><span class="vg-ws-ic">' + I[PROG_IC[l.type] || 'campaigns'] + '</span><span class="vg-name"><b>' + esc(l.program) + '</b><small>' + esc(l.type) + '</small></span></div><div class="vj5-lane">' + wk.replace(/<em>[^<]*<\/em>/g, '') + '<span class="vj5-line" style="left:' + X(TODAY) + '%"></span>';
        l.items.forEach(function (it) {
          var past = day(it[0]) <= TODAY, kind = it[5] || 'touch';
          h += '<span class="vj5-chip ' + (past ? 'past' : 'future') + ' k-' + kind + (it.paused ? ' paused' : '') + '" style="left:' + X(day(it[0])) + '%"' + tkAttr(i, l, it) + ' title="' + esc(fmtDate(it[0]) + ' · ' + it[1] + (it[3] != null ? ' · ' + it[3] + ' ' + it[4] : '') + (past ? '' : ' · drag to move')) + '">' + (it[2] ? '<img src="assets/' + it[2] + '" alt="">' : '<i></i>') + '<b>' + esc(it[1]) + '</b>' + (it[3] != null ? '<em>' + Number(it[3]).toLocaleString() + '</em>' : '') + '</span>';
        });
        h += '</div>';
      });
      h += '</div></div><div class="vg-legend"><span><i class="vj5-k"></i>Happened</span><span><i class="vj5-k f"></i>Planned</span><span><i class="vj5-k h"></i>Handoff to sales</span></div>';
    }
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
      GO.from = i.id; GO.native = false;
      if (n.id === 'audiences') body = audienceArea(data);
      if (n.id === 'content') body = contentArea(data);
      if (n.id === 'campaigns' && data.programs && data.programs.length) body = journeyArea(data);
      if (n.id === 'paid') body = mediaArea(data);
      if (n.id === 'aeo') body = aeoArea(data);
      if (n.id === 'pipeline') body = resultsArea(data, i);
    }
    var el = document.createElement('aside'); el.className = 'v-drawer'; el.setAttribute('aria-label', n.label);
    el.innerHTML = '<div class="v-drawer-head"><span class="v-node-ic">' + I[n.icon] + '</span><div><h3>' + esc(n.label) + '</h3><p>' + esc(i.name) + '</p></div>' + (function () { var bs = i.bars.filter(function (b) { return b[0] === n.id; }); if (!bs.length) return ''; var hw = holderFor(bs[0][5], i.id); return ownBtn(i.id, bs[0][5], n.label.toLowerCase(), hw ? av(hw, 'xs') + '<span>' + esc(first(hw.name)) + '</span>' : av(null, 'xs') + '<span>Mojo</span>'); })() + '<a href="' + w.href + '?from=' + i.id + '">Open in ' + esc(w.label) + ' →</a><button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body">' + (ds.length ? feedWrap(ds.map(decisionCard).join('')) : '') + (body || '<p class="v-none">Not part of this initiative yet.</p>') + '</div>';
    $('.canvaspane').appendChild(el);
    var nodeEl = $('[data-v-node="' + nodeId + '"]'); if (nodeEl) nodeEl.classList.add('is-open');
    wireCards(el);
    $('[data-v-close]', el).addEventListener('click', function () { closeDrawer(); if (dirty) render(); });
  }
  function statusChip(s) { var L = { live: 'Live', draft: 'Draft', decision: 'Needs decision', planned: 'Planned', done: 'Done', building: 'Building' }; return '<span class="v-chip c-' + s + '">' + (L[s] || s) + '</span>'; }
  function stats(list) { return '<div class="v-stats">' + list.map(function (s) { return '<div><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>'; }).join('') + '</div>'; }
  function hbars(rows, max, hot) { return '<div class="v-stages">' + rows.map(function (r) { return '<div class="v-stage' + (hot && hot.test(r[0]) ? ' hot' : '') + '"><span>' + esc(r[0]) + (r[2] ? '<small>' + esc(r[2]) + '</small>' : '') + '</span><div class="v-sbar"><i style="width:' + Math.max(3, r[1] / max * 100) + '%"></i></div><b>' + Number(r[1]).toLocaleString() + '</b></div>'; }).join('') + '</div>'; }

  /* ---------- Jump into a workspace from the item you're looking at ---------- */
  var GO = { from: '', native: false };
  function slugify(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function goAt(space, key, label) {
    if (GO.native) return ' id="go-' + GO.from + '-' + esc(key) + '"';
    var href = HOME + '#w/' + space + '?go=' + encodeURIComponent(key || '') + (GO.from ? '&from=' + GO.from : '');
    return ' data-go-href="' + esc(href) + '" tabindex="0" role="link" title="' + esc(label || ('Open in ' + D.spaces[space].label)) + '"';
  }
  function audGo(name) {
    var n = String(name).toLowerCase();
    if (/icp|fit/.test(n)) return 'healthcare-fit';
    if (/surg|woke/.test(n)) return 'intent-surge';
    if (/buying group/.test(n)) return 'enterprise-intent';
    if (/tier 1|closed-lost|executive/.test(n)) return 'tier-1-named';
    if (/pricing|visitor|retarget/.test(n)) return 'product-retargeting';
    if (/opened|trial/.test(n)) return 'trial-recovery';
    if (/admin|power|customer/.test(n)) return 'customer-expansion';
    return '';
  }
  var CREATIVE_IDS = { buyers: 'every-buyer-one-flow', handoff: 'make-the-handoff-the-easy-part', momentum: 'keep-momentum-moving' };
  function contentGo(it) { var m = String(it.img || '').match(/acme-creative-([a-z0-9-]+)/); return m ? (CREATIVE_IDS[m[1]] || '') : ''; }
  function aeoGo(q) { q = String(q).toLowerCase(); return /pric/.test(q) ? 'price-chatgpt' : /best/.test(q) ? 'best-chatgpt' : /salesforce/.test(q) ? 'sf-chatgpt' : ''; }
  function goUrl(space, key) {
    var sp = D.spaces[space]; if (!key) return sp.url;
    if (space === 'audiences') return 'AppWorkspace.html?app=audience-builder#dashboards:' + key;
    if (space === 'aeo') return 'AppWorkspace.html?app=aeo#dashboards:' + key;
    if (space === 'content') return 'Creatives.html#library:' + key;
    return sp.url;
  }
  function progAt(name) { return (GO.native ? ' id="go-' + GO.from + '-prog-' + slugify(name) + '"' : '') + ' data-v-prog="' + esc(GO.from + '::' + name) + '" tabindex="0" role="button" title="See ' + esc(name) + '"'; }
  function programDrawer(iid, name, back) {
    var i = initiative(iid); if (!i) return;
    var A = assetsFor(iid), p = ((A.journey || {}).programs || []).filter(function (x) { return x.name === name; })[0]; if (!p) return;
    var f = (D.programPerf || {})[name], lane = (D.touches[iid] || []).filter(function (l) { return l.program === name; })[0];
    var t = PT[p.type] || ['play', '#6147ad', ''], owner = holderFor('demand', iid);
    var steps = lane ? lane.items.slice().sort(function (a, b) { return day(a[0]) - day(b[0]); }) : [], nextK = -1;
    steps.forEach(function (it, k) { if (nextK < 0 && day(it[0]) >= TODAY) nextK = k; });
    closeDrawer();
    var h = '<div class="v-drawer-head">' + (back ? '<button type="button" class="vpd-back" data-vpd-back>←</button>' : '') + '<span class="v-node-ic" style="color:' + t[1] + '">' + t[2] + '</span><div><h3>' + esc(name) + '</h3><p>' + esc(p.type) + ' · <a href="' + HOME + '#i/' + iid + '">' + esc(i.name) + '</a></p></div>' + statusChip(p.status) + '<button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body vpd">' + progStory(iid, p) + '<p class="vpd-sf"><img src="assets/salesforce.png" alt="">In Salesforce as “' + esc((initiative(iid) || {}).name || '') + ' · ' + esc(p.name) + '”, kept in sync</p>' + autopilotBox(iid, p) + (/Email/.test(p.type) ? '<a class="vie-obtn vpd-open" href="' + HOME + '#w/campaigns/build?e=' + slugify(p.name) + '">Open the emails</a>' : '');
    h += '<div class="vpd-facts vpd-own"><div><span>Owner</span><b>' + (owner ? av(owner, 'xs') + ' ' + esc(first(owner.name)) : 'Mojo') + '</b></div></div>';
    if (f && (f[0] || f[1])) h += '<section class="vpd-sec"><h4>How it’s doing ' + verdChip(f[3]) + '</h4><div class="vpd-kpis"><div><b>' + (f[0] || '—') + '</b><span>opportunities</span></div><div><b>' + (f[1] ? rfmt(f[1], '$k') : '—') + '</b><span>pipeline</span></div><div><b>' + esc(f[2]) + '</b><span>cost per opportunity</span></div></div><p class="vpd-why">' + esc(f[4]) + '</p></section>';
    else if (f) h += '<section class="vpd-sec"><h4>How it’s doing ' + verdChip(f[3]) + '</h4><p class="vpd-why">' + esc(f[4]) + '</p></section>';
    if (steps.length) h += '<section class="vpd-sec"><h4>Steps <small>' + steps.filter(function (it) { return day(it[0]) < TODAY; }).length + ' of ' + steps.length + ' done</small></h4><ol class="vpd-steps">' + steps.map(function (it, k) { var past = day(it[0]) < TODAY; return '<li class="' + (past ? 'done' : k === nextK ? 'next' : '') + '"><span class="vpd-dot"></span><span class="vpd-d">' + esc(fmtDate(it[0])) + '</span><span class="vpd-t">' + (it[2] ? '<img src="assets/' + it[2] + '" alt="">' : '') + esc(it[1]) + (k === nextK ? '<em>Next</em>' : '') + '</span><span class="vpd-n">' + (it[3] != null ? Number(it[3]).toLocaleString() + ' ' + esc(it[4]) : esc(it[4] === 'planned' ? 'Planned' : it[4] || '')) + '</span></li>'; }).join('') + '</ol></section>';
    h += '<section class="vpd-sec vpd-go"><h4>Go further</h4><a href="' + HOME + '#i/' + iid + '/journey"><b>Change the steps</b><span>The journey for ' + esc(i.name) + '</span></a><a href="' + HOME + '#w/campaigns?go=prog-' + slugify(name) + '&from=' + iid + '"><b>See it next to other campaigns</b><span>Campaigns workspace</span></a><a href="' + HOME + '#reports/programs"><b>Compare results</b><span>Campaign performance report</span></a></section></div>';
    var el = document.createElement('aside'); el.className = 'v-drawer vpd-drawer'; el.setAttribute('aria-label', name); el.innerHTML = h;
    ($('.canvaspane') || document.body).appendChild(el);
    $('[data-v-close]', el).addEventListener('click', function () { closeDrawer(); });
    var bk = $('[data-vpd-back]', el); if (bk) bk.addEventListener('click', function () { openDrawer(i, 'campaigns'); });
  }
  function confirmDel(b, it) {
    openPop(b, '<div class="vn-popl"><b>Delete “' + esc(it.name) + '”?</b><p>It comes off the plan for everyone. This can’t be undone.</p><div class="v-wrap-a"><button type="button" class="vt-btn danger" data-del-yes>Delete</button><button type="button" class="vt-btn" data-del-no>Keep it</button></div></div>', 300);
    $('.vg-pop [data-del-no]').addEventListener('click', function () { closePop(true); });
    $('.vg-pop [data-del-yes]').addEventListener('click', function () { S.custom = (S.custom || []).filter(function (c) { return c.id !== it.id; }); save(); closePop(true); location.hash = '#plan'; render(); });
    return true;
  }
  function wireGo() {
    if (wireGo.done) return; wireGo.done = true;
    var go = function (el) { location.href = el.getAttribute('data-go-href'); };
    document.addEventListener('click', function (e) { var el = e.target.closest('[data-go-href]'); if (!el || e.target.closest('button,a,input,select,textarea,[data-v-pin]')) return; go(el); });
    document.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; var el = e.target.closest && e.target.closest('[data-go-href]'); if (el && el === e.target) go(el); });
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-v-idel]'); if (!b) return; var id = b.getAttribute('data-v-idel'), it = initiative(id); if (!it || !confirmDel(b, it)) return; });
    var progOpen = function (el) { var k = el.getAttribute('data-v-prog').split('::'); closeDrawer(); location.href = campHref(k[0], k[1]); };
    document.addEventListener('click', function (e) { var el = e.target.closest('[data-v-prog]'); if (!el || e.target.closest('button,a,input,select,textarea')) return; progOpen(el); });
    document.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; var el = e.target.closest && e.target.closest('[data-v-prog]'); if (el && el === e.target) progOpen(el); });
  }
  function audienceArea(d) {
    var h = stats(d.stats);
    if (d.lists && d.lists.length) {
      h += '<h4 class="v-sub-h">Audiences in this initiative <em class="v-sub-n">' + d.lists.length + '</em></h4><div class="v-alist"><div class="v-alist-h"><span>Audience</span><span>Size</span><span>Used by</span><span>Freshness</span></div>' + d.lists.map(function (l) {
        return '<div class="v-alist-r v-go" data-go-href="' + HOME + '#w/audiences/list?n=' + slugify(l[0]) + '" tabindex="0" role="link" title="Open ' + esc(l[0]) + '"><span class="v-alist-n"><b>' + esc(l[0]) + '</b><small><em class="v-akind">' + esc(l[1]) + '</em>' + esc(l[6]) + '</small></span><span class="v-alist-s"><b>' + Number(l[2]).toLocaleString() + '</b><small>' + (l[1] === 'Roles' && l[0] === 'Customer admins' ? 'accounts' : 'accounts') + ' · ' + esc(l[3]) + '</small></span><span class="v-alist-u">' + esc(l[4]) + '</span><span class="v-alist-f' + (/live|hourly|daily/i.test(l[5]) ? ' live' : '') + '"><i></i>' + esc(l[5]) + '</span></div>';
      }).join('') + '</div>' + (d.exclude && d.exclude.length ? '<p class="v-aexcl"><b>Always left out</b>' + d.exclude.map(function (x) { return '<span>' + esc(x[0]) + ' <em>' + Number(x[1]).toLocaleString() + '</em></span>'; }).join('') + '</p>' : '');
    }
    if (d.accounts.length) h += '<h4 class="v-sub-h">Target accounts</h4><div class="v-accts">' + d.accounts.map(function (a) { return '<a class="v-acct" href="' + acctHref(a[0]) + '">' + (window.MojoAcctLogo ? window.MojoAcctLogo(a[0]) : '') + '<span>' + esc(a[0]) + '</span>' + (a[1] ? '<i class="surge" title="Surging">●</i>' : '') + '</a>'; }).join('') + '</div>';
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
      return '<figure class="v-asset v-go" data-go-href="' + assetHref('a-' + slugify(it.name)) + '" tabindex="0" role="link" title="See how ' + esc(it.name) + ' is doing"><div class="thumb">' + (it.kind === 'ad' ? '<img src="' + it.img + '" alt="">' : (KIND[it.kind] || KIND.doc)) + '</div><figcaption><span class="k">' + esc(KIND_LABEL[it.kind] + (it.channel ? ' · ' + it.channel : '')) + '</span><b>' + esc(it.name) + '</b><span class="row">' + statusChip(it.status) + '<small>' + esc(it.stat) + '</small></span></figcaption></figure>';
    }).join('') + '</div>';
  }
  var PROG_ICON = { 'Sales play': '◎', 'Email nurture': '✉', 'Email': '✉', 'Event': '◷', 'Website': '▭', 'Direct mail': '▣', 'Paid': '◆', 'Product': '◧', 'CS play': '◎' };
  var SV = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  var PT = {
    'Sales play': ['play', '#6147ad', SV('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>')],
    'Email nurture': ['email', '#2f7a9e', SV('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>')],
    'Email': ['email', '#2f7a9e', SV('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>')],
    'Event': ['event', '#c2741f', SV('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="m9.5 15 1.8 1.8 3.5-3.6"/>')],
    'Website': ['web', '#3f8f6b', SV('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><circle cx="6" cy="6.5" r=".5" fill="currentColor"/><circle cx="8" cy="6.5" r=".5" fill="currentColor"/>')],
    'Direct mail': ['mail', '#a3417a', SV('<path d="M3 8 12 3l9 5v10l-9 5-9-5z"/><path d="m3 8 9 5 9-5M12 13v10"/>')],
    'Paid': ['paid', '#6147ad', SV('<path d="M4 10v4a1 1 0 0 0 1 1h2l5 4V5L7 9H5a1 1 0 0 0-1 1z"/><path d="M16 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>')],
    'Product': ['product', '#2f7a9e', SV('<path d="m5 3 14 8-6 1.5L10 19z"/>')],
    'CS play': ['cs', '#3f8f6b', SV('<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>')]
  };
  /* ---------- Channels: where campaigns run, by motion ---------- */
  var CI = { page: SV('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 13h8M8 16h5"/>'), chat: SV('<path d="M5 17V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-4 3z"/><path d="M9 10h6M9 13h3"/>'), doc: SV('<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>'), pin: SV('<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>'), spark: SV('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'), mail: SV('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>') };
  var CHAN = [
    ['paid', 'Paid media', 'Reach every account and person in the audience', [
      ['dbads', 'Demandbase Ads', 'demandbase.png', 'native', 'Paid', 'Accounts, buying groups, cookies and device IDs'],
      ['google', 'Google Ads', 'google-ads.svg', 'on', 'Paid', 'Search, plus Customer Match on people'],
      ['linkedin', 'LinkedIn', 'linkedin.png', 'on', 'Paid', 'And Meta, X and other social']]],
    ['email', 'Email', 'Move people from first touch to sales-ready', [
      ['memail', 'Mojo email', CI.mail, 'native', 'Email nurture', 'Sends from your domain, no contact limits'],
      ['marketo', 'Marketo', 'marketo-mono.svg', 'on', 'Email nurture', 'Mojo builds the campaign, Marketo sends it'],
      ['hubspot', 'HubSpot', 'hubspot-mono.svg', 'off', 'Email nurture', 'Or any other email tool you keep']]],
    ['web', 'Web & content', 'Turn visits into conversations', [
      ['pages', 'Landing pages', CI.page, 'native', 'Website', 'Change by account, stage and intent'],
      ['chat', 'Website chat', CI.chat, 'native', 'Website', 'Answers buyers and books the meeting'],
      ['gated', 'Gated and open content', CI.doc, 'native', 'Website', 'Mojo asks for a form only when it pays off']]],
    ['events', 'Events', 'Get the buying group in the room', [
      ['field', 'Field events', CI.pin, 'native', 'Event', 'Dinners, roundtables, booths'],
      ['webinar', 'Webinars', 'zoom-mono.svg', 'on', 'Event', 'Zoom, ON24 or your own'],
      ['virtual', 'Other digital events', CI.spark, 'native', 'Event', 'Workshops, office hours, AMAs']]]
  ];
  function chanAll() { var o = []; CHAN.forEach(function (m) { m[3].forEach(function (c) { o.push(c.concat([m[0], m[1]])); }); }); return o; }
  function chanBy(k) { return chanAll().filter(function (c) { return c[0] === k; })[0]; }
  function chanIc(c) { return /^[\w-]+\.(png|svg|ico)$/.test(c[2]) ? '<img src="assets/' + c[2] + '" alt="">' : '<span class="vchn-ic">' + c[2] + '</span>'; }
  function chanOf(p) {
    if (p.chan) return p.chan;
    var ch = (p.ch || []).join(' ');
    if (p.type === 'Paid') return /linkedin/.test(ch) ? 'linkedin' : /google/.test(ch) ? 'google' : 'dbads';
    if (/Email/.test(p.type)) return 'memail';
    if (p.type === 'Website') return /chat/i.test(p.name) ? 'chat' : 'pages';
    if (p.type === 'Event') return /webinar|virtual/i.test(p.name) ? 'webinar' : 'field';
    return '';
  }
  function channelsView() {
    var cnt = {}; initiatives().forEach(function (i) { ((assetsFor(i.id).journey || {}).programs || []).forEach(function (p) { var k = chanOf(p); if (k) cnt[k] = (cnt[k] || 0) + 1; }); });
    var ST = { native: 'Built into Mojo', on: 'Connected', off: '' };
    var h = '<div class="v-ns vchn"><header class="vchn-h"><h2>Where campaigns run</h2><p>Every campaign runs on one of these. Add one from any initiative: Mojo builds it, runs it where it belongs and reads the results back here.</p></header><div class="vchn-grid">';
    h += CHAN.map(function (m) {
      return '<section class="vchn-m"><h3>' + esc(m[1]) + '</h3><p>' + esc(m[2]) + '</p><ul>' + m[3].map(function (c) {
        return '<li>' + chanIc(c) + '<span class="vchn-t"><b>' + esc(c[1]) + '</b><small>' + esc(c[5]) + '</small></span><span class="vchn-s">' + (c[3] === 'off' ? '<a href="' + HOME + '#w/connections">Connect</a>' : '<em class="' + c[3] + '">' + ST[c[3]] + '</em>') + (cnt[c[0]] ? '<small>' + cnt[c[0]] + (cnt[c[0]] === 1 ? ' campaign' : ' campaigns') + '</small>' : '') + '</span></li>';
      }).join('') + '</ul></section>';
    }).join('') + '</div>';
    var JL = [['Engagement', 'Opens, clicks, replies, meetings'], ['Intent', 'What the account is researching'], ['Site activity', 'Pages visited, by whom'], ['Stage', 'Where the account is in the journey']];
    var AL = [['Accounts', 'Demandbase Ads, LinkedIn, pages'], ['Buying groups', 'LinkedIn, email, field events'], ['People', 'Email, webinars, Customer Match'], ['Device IDs', 'Demandbase Ads'], ['Cookies', 'Demandbase Ads, retargeting, pages']];
    var layer = function (t, s, href, a, rows) { return '<section class="vchn-l"><div class="vchn-lh"><b>' + t + '</b><span>' + s + '</span><a href="' + HOME + href + '">' + a + ' →</a></div><div class="vchn-lr">' + rows.map(function (r) { return '<div><b>' + esc(r[0]) + '</b><small>' + esc(r[1]) + '</small></div>'; }).join('') + '</div></section>'; };
    var first_ = initiatives()[0];
    h += layer('Journey', 'Tells each channel who gets what next', '#i/' + (first_ ? first_.id : '') + '/journey', 'See a journey', JL);
    h += layer('Audiences', 'Each channel gets the version of the audience it can use', '#w/audiences', 'Open Audiences', AL);
    return h + '</div>';
  }

  /* ---------- The one-line brief: audience, message, channels, why now, results ---------- */
  var ST_SLOTS = [['who', 'Who', 'Audience', 'Reach ', 'Pick an audience'], ['what', 'What', 'Message', ' with ', 'Add a message'], ['where', 'Where', 'Channels', ' on ', 'Pick channels'], ['why', 'Why', 'Signal', ', because ', 'Say why now'], ['how', 'How', 'Results', '. So far, ', 'Nothing yet']];
  var CH_WORD = { dbads: 'Demandbase Ads', google: 'Google Ads', linkedin: 'LinkedIn', memail: 'email', marketo: 'Marketo', hubspot: 'HubSpot', pages: 'landing pages', chat: 'website chat', gated: 'gated content', field: 'field events', webinar: 'a webinar', virtual: 'digital events' };
  var IST = {
    healthcare: { why: '38 of them are researching claim denials this week' },
    winback: { why: '9 have a new executive and 3 woke up this week' },
    answers: { who: 'buyers asking AI about denial management software', where: 'ChatGPT, Perplexity and Gemini answers', why: 'a competitor is cited first in 6 of 10 answers', how: '22% of answers name you, the goal is 40%' }
  };
  var PWHY = { 'Surging account play': 'they’re researching denials this week', 'Denials nurture': 'they read but aren’t ready to talk yet', 'Webinar: Denials in 2027': 'CFOs want peer proof before a demo', 'Healthcare web experience': 'every visit should feel built for them', 'Executive kit': 'Tier 1 executives ignore cold email', 'Personal recap': 'their AE already has the relationship', 'Executive dinners': 'their new executives haven’t met you', 'Buying-group retargeting': 'the rest of the buying group went quiet' };
  var TWHY = { 'Sales play': 'they’re showing intent right now', 'Email nurture': 'they’re interested but not ready to talk', 'Email': 'they’re interested but not ready to talk', 'Event': 'buyers trust peers more than vendors', 'Website': 'visits should turn into conversations', 'Direct mail': 'senior buyers ignore email', 'Paid': 'the buying group needs to see you first' };
  function lowerFirst(t) { t = String(t || ''); return /^[A-Z][a-z]/.test(t) && !/^(LinkedIn|Google|Tier|CFO|AE|AI)/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
  function listWords(arr, max) { arr = arr.filter(function (x, n) { return x && arr.indexOf(x) === n; }); max = max || 3; if (arr.length > max) return arr.slice(0, max - 1).join(', ') + ' and ' + (arr.length - max + 1) + ' more'; return arr.length > 1 ? arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1] : (arr[0] || ''); }
  function progWhere(p) { var k = chanOf(p), ch = (p.ch || []).join(' '), w = []; if (p.type === 'Sales play') { if (/linkedin/.test(ch)) w.push('LinkedIn'); w.push('their AE'); } else if (p.type === 'Direct mail') w.push('direct mail'); else if (k) w.push(CH_WORD[k]); if (p.type !== 'Sales play' && /salesforce/.test(ch) && !/Email/.test(p.type)) w.push('their AE'); return listWords(w); }
  function storyLine(v, o) {
    o = o || {};
    var h = '<div class="vst' + (o.cls ? ' ' + o.cls : '') + '"><p>';
    ST_SLOTS.forEach(function (s, n) {
      var x = v[s[0]] || {}, txt = x.t, k = ' data-st-k="' + n + '" title="' + s[2] + '"';
      h += s[3];
      if (txt) h += x.href ? '<a class="vst-v" href="' + HOME + x.href + '"' + k + '>' + esc(txt) + '</a>' : x.field ? '<button type="button" class="vst-v" data-st-field="' + x.field + '"' + k + '>' + esc(txt) + '</button>' : '<b class="vst-v"' + k + '>' + esc(txt) + '</b>';
      else h += '<button type="button" class="vst-v is-missing" data-st-field="' + (x.field || s[0]) + '"' + k + '>' + esc(x.empty || s[4]) + '</button>';
    });
    h += '.</p>';
    return h + '</div>';
  }
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest && e.target.closest('.vst [data-st-k]'), box = t && t.closest('.vst');
    $$('.vst .is-hl').forEach(function (x) { if (!box || !box.contains(x) || x.getAttribute('data-st-k') !== t.getAttribute('data-st-k')) x.classList.remove('is-hl'); });
    if (t) $$('[data-st-k="' + t.getAttribute('data-st-k') + '"]', box).forEach(function (x) { x.classList.add('is-hl'); });
  });
  function iniStory(i) {
    var A = assetsFor(i.id), o = IST[i.id] || {}, l = ((A.audiences || {}).lists || [])[0], m = (A.content || {}).message || {}, progs = (A.journey || {}).programs || [];
    var who = o.who || (l ? l[2] + ' ' + lowerFirst(l[0].replace(/\s*ICP$/, '')) + ' accounts' : '');
    var ws_ = progs.map(progWhere).join(', ').split(/, | and /).filter(Boolean); ws_.sort(function (a, b) { return (a === 'their AE') - (b === 'their AE'); }); var where = o.where || listWords(ws_);
    var mt = i.metric, how = o.how || (mt ? metricText(mt) + (mt.unit === '$M' ? ' pipeline' : '') + ', ' + (mt.pace >= 100 ? 'ahead of pace' : mt.pace >= 90 ? 'on pace' : 'behind pace') : '');
    return storyLine({ who: { t: who, href: '#w/audiences?from=' + i.id }, what: { t: m.angle ? '“' + m.angle + '”' : '', href: '#w/content?from=' + i.id }, where: { t: where, href: '#w/campaigns/channels?from=' + i.id }, why: { t: o.why || '', href: '#w/audiences/accounts?from=' + i.id + '&af=surging' }, how: { t: how, href: '#i/' + i.id + '/flow' } }, { cls: 'vst-ini' });
  }
  function progStory(iid, p, edit) {
    var i = initiative(iid) || {}, m = ((rawAssetsFor(iid).content || {}).message || {});
    var says = p.says != null ? p.says : (m.angle ? '“' + m.angle + '”' : ''), why = p.because != null ? p.because : (PWHY[p.orig || p.name] || TWHY[p.type] || '');
    var started = !(p.isNew || /draft|planned/.test(p.status));
    var how = started ? (p.metric || '') : '';
    var f = function (t, k) { return edit ? { t: t, field: k } : { t: t }; };
    return storyLine({ who: f(p.aud || p.size || '', 'aud'), what: f(says, 'says'), where: f(progWhere(p), 'chan'), why: f(why, 'because'), how: { t: how, empty: p.status === 'planned' ? 'it hasn’t started' : 'nothing yet, it’s a draft' } }, { cls: 'vst-prog' });
  }
  function acctStory(a) {
    var ppl = a.people || [], m = ((rawAssetsFor(a.i.id).content || {}).message || {});
    return storyLine({ who: { t: ppl.length + ' people in their buying group', href: '#acct/' + a.slug }, what: { t: m.angle ? '“' + m.angle + '”' : '' }, where: { t: 'LinkedIn, a page made for them and their AE' }, why: { t: lowerFirst(a.why) }, how: { t: a.stage.toLowerCase() + ', score ' + a.score + (a.trend === 'up' ? ' and rising' : a.trend === 'cooling' ? ' and cooling' : '') } }, { cls: 'vst-acct' });
  }
  /* ---------- Where the numbers come from: source logos, never a black box ---------- */
  var SRC = { salesforce: ['Salesforce', 'salesforce.png', 'Opportunities, pipeline and sales activity', '2 min ago'], demandbase: ['Demandbase', 'demandbase.png', 'Accounts, intent and ABM ads', '12 min ago'], linkedin: ['LinkedIn Ads', 'linkedin.png', 'Spend, reach and clicks', '1 hour ago'], google: ['Google Ads', 'google-ads.svg', 'Spend and conversions', '1 hour ago'], marketo: ['Marketo', 'marketo-mono.svg', 'Email sends, opens and form fills', '6 min ago'], mojo: ['Mojo', null, 'Mojo email, pages and website tracking', 'live'], ai: ['AI answers', null, 'Mojo checks ChatGPT, Perplexity and Gemini every morning', 'today 6:00 AM'] };
  function srcLine(keys, note) {
    return '<p class="vsrc">From ' + keys.map(function (k) { var x = SRC[k]; return '<a href="' + HOME + '#w/connections" class="vsrc-i" title="' + esc(x[0] + ': ' + x[2] + '. Synced ' + x[3] + '.') + '">' + (x[1] ? '<img src="assets/' + x[1] + '" alt="' + esc(x[0]) + '">' : '<span class="vops-mojo">M</span>') + '</a>'; }).join('') + '<span>' + esc(note || 'Updated ' + SRC[keys[0]][3]) + '</span></p>';
  }
  var POWERS = [['Pipeline and results', ['salesforce']], ['Accounts, intent and buying groups', ['demandbase', 'salesforce']], ['Ads, spend and reach', ['linkedin', 'google', 'demandbase']], ['Email, forms and nurture', ['marketo', 'mojo']], ['Website visits and pages', ['mojo']], ['AI answers', ['ai']], ['Signals to sales', ['salesforce', 'demandbase', 'mojo']]];
  function powersCard() {
    return '<section class="vpp-card"><h3 class="v-sub-h">What each tool powers <small>Every number in Mojo traces back to one of these</small></h3><div class="vpw">' + POWERS.map(function (r) { return '<div class="vpw-r"><b>' + esc(r[0]) + '</b><span>' + r[1].map(function (k) { var x = SRC[k]; return '<span class="vsrc-i" title="' + esc(x[2]) + '">' + (x[1] ? '<img src="assets/' + x[1] + '" alt="">' : '<span class="vops-mojo">M</span>') + esc(x[0]) + '</span>'; }).join('') + '</span></div>'; }).join('') + '</div>' +
      '<div class="vpw-add"><div><b>Add a source</b><small>Another CRM, a data warehouse, a webinar tool, or a spreadsheet. Mojo shows exactly which numbers it changes before anything updates.</small></div><button type="button" class="vie-obtn" data-cn-addsrc>Add a source</button></div></section>';
  }
  /* ---------- What this tells you, and what to do next (top of every results page) ---------- */
  var NX = {
    winback: { read: 'The AE recap is doing the work. All 9 accounts back in pipeline got one. Retargeting and the dinners got people to look, but nobody went further.', acts: [
      ['Channels', 'Send AE recaps to the 20 stalled accounts that haven’t had one', 'About 4 more back in pipeline if it holds', 'do'],
      ['Budget', 'Move $6k from retargeting into recap follow-up ads', 'Retargeting cost $10,500 per opportunity', 'do'],
      ['Audience', 'Stop chasing the 5 accounts that didn’t move after 3 touches', 'Frees your AEs for the 9 new executives', 'do']] },
    healthcare: { read: 'The surging account play books most of the meetings: 14 from 38 accounts. The nurture keeps people warm but rarely gets a reply, and 6 campaigns aren’t counting conversions, so paid looks worse than it is.', acts: [
      ['Channels', 'Fix conversion tracking on the 6 campaigns', 'Until then about 30 conversions a week go uncounted', '#feed'],
      ['Audience', 'Add the 11 accounts that started surging overnight to the surging play', 'Same pattern as the 38 that produced 14 meetings', 'do'],
      ['Message', 'Lead the nurture with “Get paid for the care you give”', 'It gets twice the replies of the other two angles', 'do']] },
    answers: { read: 'Perplexity cites you. ChatGPT and Gemini mostly cite a competitor, because 4 product pages have no plain answers to quote.', acts: [
      ['Message', 'Add FAQs to the 4 product pages AI answers skip', 'Mojo drafted them from your sales calls', 'do'],
      ['Channels', 'Get listed on the 2 review sites ChatGPT cites most', 'They show up in 7 of 10 answers about denial management software', 'do'],
      ['Audience', 'Retarget the 1,840 visitors who came from AI answers', 'They convert at twice your site average', 'do']] },
    pipeline: { read: 'LinkedIn and sales plays source half the pipeline. The biggest drop is from engaged to meeting: only 1 in 5 engaged accounts books one.', acts: [
      ['Audience', 'Put the 760 engaged accounts that never met into the surging play', 'That’s the step where most accounts stall', 'do'],
      ['Budget', 'Move $18k from Google Ads to LinkedIn', 'Google costs $7,100 per opportunity, LinkedIn $2,950', 'do'],
      ['Channels', 'Have SDRs call within 4 hours of a pricing-page visit', 'Accounts called that fast book twice as often', '#signals']] },
    campaigns: { read: 'Two campaigns produce most of the pipeline: the surging account play and the AE recap. Retargeting and the Q4 display campaign cost the most per opportunity.', acts: [
      ['Budget', 'Shift $8k from display into the two campaigns that work', 'Projected 3 more opportunities this quarter', 'do'],
      ['Channels', 'Copy the surging account play into Tier 1 win-back', 'Mojo fills in the audience and dates for you', 'copy'],
      ['Message', 'Retire the “Every buyer. One flow.” ads', '0 opportunities after $9k', 'do']] }
  };
  var NXSRC = { winback: ['salesforce', 'linkedin', 'demandbase'], healthcare: ['salesforce', 'linkedin', 'demandbase', 'marketo'], answers: ['ai', 'mojo'], campaigns: ['salesforce', 'linkedin', 'google'], pipeline: ['salesforce'], audiences: ['demandbase', 'salesforce', 'linkedin'], aeo: ['ai', 'mojo'], audres: ['demandbase', 'salesforce'] };
  var TOOLS_BY_TAG = { Audience: [['demandbase.png', 'Demandbase'], ['linkedin.png', 'LinkedIn']], Budget: [['linkedin.png', 'LinkedIn'], ['google-ads.svg', 'Google Ads']], Channels: [['salesforce.png', 'Salesforce'], ['slack.svg', 'Slack']], Message: [[null, 'Mojo email'], [null, 'Landing pages']] };
  /* ---------- Cause and effect: what actually moves pipeline, not just what shows up next to it ---------- */
  var WHY = {
    Budget: { chain: ['More spend on surging accounts', 'More buying-group roles engaged', 'More meetings'], lift: '+38%', base: 'Surging accounts that saw these ads booked meetings 2.1× as often as surging accounts held back from them. Because both groups were already surging, intent doesn’t explain the gap.', range: '2 to 5 more opportunities this quarter', conf: 'Fairly sure', n: '240 accounts held back since Oct 1', other: 'Sales may chase the same accounts harder. Mojo counted only meetings sales didn’t source.' },
    Audience: { chain: ['Ads only to surging accounts', 'Same spend, fewer cold accounts', 'Lower cost per opportunity'], lift: '−42% cost', base: 'Non-surging accounts in this list booked 3 meetings on $9k this quarter; surging ones booked 14 on $11k.', range: '$1,100 to $1,600 per opportunity, from $2,900', conf: 'Fairly sure', n: '212 accounts, 13 weeks', other: 'Surging accounts may have bought anyway. The held-back group says about 60% of their meetings would have happened without ads.' },
    Channels: { chain: ['Pricing page visited twice', 'SDR reaches out within 4 hours', 'Meeting before a competitor gets one'], lift: '+2.4×', base: 'When an SDR followed up within 4 hours, 31% of these visits became meetings. After a day, 13%.', range: '3 to 6 more meetings a month', conf: 'Very sure', n: '410 pricing-page visits since July', other: 'Faster follow-up may just mean the SDR picked the hottest ones. Mojo compared visits of the same intent level.' },
    _: { chain: ['Plain answers on product pages', 'AI answers cite your pages', 'More buyers arrive already informed'], lift: '+9 pts', base: 'Pages with plain question-and-answer sections were cited 3× as often in the AI answers Mojo checks.', range: '28% to 34% share of AI answers by March', conf: 'Early read', n: '4 pages, 6 weeks', other: 'Citation rules change often. Mojo re-checks weekly and will say if the effect fades.' }
  };
  function whyHtml(tag) {
    var w = WHY[tag] || WHY._;
    return '<section class="vwhy"><span class="vnx-k">Why Mojo thinks this works</span><div class="vwhy-chain">' + w.chain.map(function (c, n) { return (n ? '<i></i>' : '') + '<span>' + esc(c) + '</span>'; }).join('') + '</div><p>' + esc(w.base) + '</p><dl><dt>Adds</dt><dd><b>' + esc(w.lift) + '</b> compared with doing nothing</dd><dt>Expect</dt><dd>' + esc(w.range) + '</dd><dt>How sure</dt><dd><span class="vwhy-conf">' + esc(w.conf) + '</span> · ' + esc(w.n) + '</dd><dt>Could also be</dt><dd>' + esc(w.other) + '</dd></dl></section>';
  }
  var LIFT = [['AE follow-up within 4 hours', 31, 24, 'Very sure'], ['LinkedIn ads to the buying group', 26, 11, 'Fairly sure'], ['Webinar attendance', 34, 9, 'Fairly sure'], ['Denials nurture emails', 18, 6, 'Early read'], ['Retargeting display', 22, 2, 'Fairly sure'], ['Generic SDR sequences', 29, 1, 'Fairly sure']];
  function liftView() {
    var h = '<p class="vcr-answer">Most touches <b>look</b> like they work because they reach accounts that were going to buy anyway. Here is what each one <b>adds</b> once that’s taken out.</p>';
    h += '<section class="vpp-card vlf-g"><h3 class="v-sub-h">How it fits together <small>Healthcare pipeline. Arrows are what Mojo measured; thicker means a bigger effect.</small></h3>' + causalSvg() + '<p class="vcr-note">Buying intent drives both sales outreach and deals, so outreach can look more powerful than it is. Mojo compares accounts with the same intent before giving any touch credit.</p></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Looks like vs. actually adds <small>Meeting rate for accounts that got each touch. Gray: what a normal report shows. Purple: the extra meetings it caused, compared with similar accounts that didn’t get it.</small></h3><div class="vlf">' + LIFT.map(function (r) { return '<div class="vlf-r"><span class="vlf-n">' + esc(r[0]) + '<small>' + esc(r[3]) + '</small></span><span class="vlf-b"><i class="raw" style="width:' + (r[1] * 2.6) + '%"><em>' + r[1] + '% look</em></i><i class="add" style="width:' + (r[2] * 2.6) + '%"><em>+' + r[2] + ' pts real</em></i></span><b class="' + (r[2] >= 8 ? 'ok' : r[2] <= 2 ? 'warn' : '') + '">' + (r[2] >= 8 ? 'Keep' : r[2] <= 2 ? 'Cut or fix' : 'Watch') + '</b></div>'; }).join('') + '</div><div class="vlf-take"><b>What to do with this.</b> Generic SDR sequences and retargeting look busy but add almost nothing. Moving their $14k to AE follow-up and buying-group ads should add 4 to 7 opportunities this quarter. <a href="' + HOME + '#w/campaigns/optimize">See the change →</a></div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Try a change before you make it <small>Mojo estimates from measured lift, not from credit</small></h3><div class="vwi"><label><span>Move <output data-wi-v>$10k</output> from retargeting display to LinkedIn ads for the buying group</span><input type="range" min="0" max="20" step="1" value="10" data-wi aria-label="Amount to move, in thousands"></label><div class="vwi-out"><b data-wi-o>+3 opportunities</b><span data-wi-r>likely between +1 and +5 by Mar 31</span><small>Assumes LinkedIn stays at today’s cost per engaged role. Above $14k it starts reaching people who already saw the ads, so each extra $1k does less.</small></div></div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Why meetings dropped the week of Nov 24 <small>Mojo checked 6 possible causes and ruled out 4</small></h3><div class="vrc">' + [['yes', 'Conversion tracking broke on 6 campaigns', 'Explains about 60%. Meetings still happened; they weren’t being counted.'], ['yes', 'Two SDRs were out for the holiday', 'Explains about 30%. Follow-up time went from 3 to 19 hours.'], ['no', 'Thanksgiving week', 'Ruled out: last year’s same week was down 5%, not 18%.'], ['no', 'Fewer accounts researching', 'Ruled out: intent was flat.'], ['no', 'Ad fatigue', 'Ruled out: frequency was under your limit.'], ['no', 'A competitor’s price cut', 'Ruled out: it happened a week later.']].map(function (r) { return '<div class="vrc-r ' + r[0] + '"><i>' + (r[0] === 'yes' ? '●' : '○') + '</i><b>' + esc(r[1]) + '</b><span>' + esc(r[2]) + '</span></div>'; }).join('') + '</div></section>';
    return h;
  }
  function causalSvg() {
    var N = { intent: [100, 70, 'Buying intent'], ads: [100, 190, 'Ads to the buying group'], roles: [340, 190, 'Roles engaged'], sdr: [340, 70, 'Sales outreach'], meet: [580, 130, 'Meeting'], opp: [790, 130, 'Opportunity'] };
    var E = [['intent', 'sdr', 2, 'strong'], ['intent', 'meet', 5, 'strong'], ['sdr', 'meet', 2, 'small'], ['ads', 'roles', 4, ''], ['roles', 'meet', 4, ''], ['meet', 'opp', 5, '']];
    var box = function (k) { var n = N[k], w = 180; return '<g class="' + (k === 'intent' ? 'conf' : '') + '"><rect x="' + (n[0] - w / 2) + '" y="' + (n[1] - 20) + '" width="' + w + '" height="40" rx="12"/><text x="' + n[0] + '" y="' + (n[1] + 5) + '">' + n[2] + '</text></g>'; };
    var line = function (e) { var a = N[e[0]], b = N[e[1]], x1 = a[0] + 90, y1 = a[1], x2 = b[0] - 92, y2 = b[1]; var dd = 'M' + x1 + ' ' + y1 + ' C' + (x1 + 50) + ' ' + y1 + ' ' + (x2 - 50) + ' ' + y2 + ' ' + x2 + ' ' + y2; if (e[0] === 'intent' && e[1] === 'meet') dd = 'M' + x1 + ' ' + (y1 + 10) + ' C' + (x1 + 90) + ' ' + (y1 + 60) + ' ' + (x2 - 120) + ' ' + y2 + ' ' + x2 + ' ' + y2; return '<path class="' + e[3] + '" d="' + dd + '" stroke-width="' + e[2] / 1.4 + '" marker-end="url(#vca)"/>' + (e[3] === 'small' ? '<text class="lbl" x="' + ((x1 + x2) / 2 + 10) + '" y="' + ((y1 + y2) / 2 - 8) + '">small effect</text>' : ''); };
    return '<div class="vcg"><svg viewBox="0 0 880 250" role="img" aria-label="Buying intent drives sales outreach and meetings; ads engage more roles, which drives meetings; meetings drive opportunities"><defs><marker id="vca" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 10 5 0 10z"/></marker></defs>' + E.map(line).join('') + Object.keys(N).map(box).join('') + '</svg></div>';
  }
  function wireLift(root) { var r = $('[data-wi]', root); if (!r) return; var upd = function () { var v = +r.value, o = v <= 14 ? Math.round(v * 0.3) : Math.round(14 * 0.3 + (v - 14) * 0.12); $('[data-wi-v]', root).textContent = '$' + v + 'k'; $('[data-wi-o]', root).textContent = (o ? '+' + o : 'No change in') + ' opportunit' + (o === 1 ? 'y' : 'ies'); $('[data-wi-r]', root).textContent = o ? 'likely between +' + Math.max(0, o - 2) + ' and +' + (o + 2) + ' by Mar 31' : 'Move something to see the estimate'; }; r.addEventListener('input', upd); upd(); }
  function nxReview(btn) {
    var row = btn.closest('.vnx-a'), id = btn.getAttribute('data-nx'), tag = $('.vnx-tag', row).textContent, what = btn.textContent.replace(/\s*→$/, ''), exp = $('.vnx-t small', row).textContent;
    var amt = (what.match(/\$(\d+)k/) || [])[1], lim = parseInt(((S.ruleLim || {}).spend || '$5k').replace(/\D/g, ''), 10) || 5;
    var needs = tag === 'Budget' && amt && +amt > lim && lens() !== 'cmo', cmo = people().filter(function (p) { return (p.seats || []).indexOf('cmo') > -1; })[0] || { name: 'the CMO' };
    var A_ = +amt || 8, changes = tag === 'Budget' ? (/Google/.test(what) ? [['LinkedIn', '$42k', '$' + (42 + A_) + 'k'], ['Google Ads', '$24k', '$' + Math.max(0, 24 - A_) + 'k'], ['Total spend', '$66k', '$66k, no change']] : /retargeting/i.test(what) ? [['Retargeting ads', '$14k', '$' + (14 - A_) + 'k'], ['Recap follow-up ads', '$3k', '$' + (3 + A_) + 'k'], ['Total spend', '$17k', '$17k, no change']] : [['Ads on the full healthcare list', '$24k', '$' + (24 - A_) + 'k'], ['Ads on surging accounts and pricing-page visitors', '$9k', '$' + (9 + A_) + 'k'], ['Total spend', '$33k', '$33k, no change']]) :
      tag === 'Audience' ? [['Starting audience for 4 healthcare campaigns', 'Mid-market healthcare ICP (212)', 'Surging this week (38, refreshed daily)'], ['Ads running on it', '3 campaigns', '3 campaigns, same creative'], ['People who’ll stop seeing ads', '—', '174 accounts that aren’t surging']] :
      tag === 'Channels' ? [['When a pricing page is visited twice', 'SDR sees it in the next daily list', 'SDR gets a Slack message within 4 hours'], ['Who gets it', '—', 'The account’s SDR, then their AE']] :
      [['Product pages with plain answers', '0 of 4', '4 of 4'], ['Who approves', '—', 'Sam, before it goes live']];
    var tools = TOOLS_BY_TAG[tag] || TOOLS_BY_TAG.Channels;
    openDrawerHtml('<div class="v-drawer-head"><div><h3>Review this change</h3><p>' + esc(tag) + ' · nothing happens until you confirm</p></div><button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body vie vrv">' +
      '<h4 class="vrv-t">' + esc(what) + '</h4>' +
      '<section><span class="vnx-k">What changes</span><div class="vrv-tab"><div class="vrv-r vrv-hd"><span></span><span>Now</span><span>After</span></div>' + changes.map(function (c) { return '<div class="vrv-r"><b>' + esc(c[0]) + '</b><span>' + esc(c[1]) + '</span><span class="after">' + esc(c[2]) + '</span></div>'; }).join('') + '</div></section>' +
      '<section><span class="vnx-k">Where</span><p class="vrv-tools">' + tools.map(function (t) { return '<span class="vsrc-i">' + (t[0] ? '<img src="assets/' + t[0] + '" alt="">' : '<span class="vops-mojo">M</span>') + esc(t[1]) + '</span>'; }).join('') + '</p></section>' +
      '<section><span class="vnx-k">What to expect</span><p>' + esc(exp) + '. Mojo checks in 2 weeks against accounts it held back, and tells you whether it worked.</p></section>' + whyHtml(tag) +
      (needs ? '<div class="vrv-need"><b>Needs ' + esc(first(cmo.name)) + '’s OK</b><span>It’s over the $' + lim + 'k limit in your rules. ' + esc(first(cmo.name)) + ' gets it in the Feed with this same review.</span></div>' : '<p class="vrv-safe">You can undo it for 24 hours. It goes in the audit log either way.</p>') +
      '</div><div class="vie-foot"><button type="button" class="vt-btn" data-v-close2>Cancel</button><button type="button" class="vt-btn primary" data-rv-go>' + (needs ? 'Send to ' + esc(first(cmo.name)) + ' to approve' : 'Make this change') + '</button></div>', function (el) {
        $('[data-v-close2]', el).addEventListener('click', closeDrawer);
        $('[data-rv-go]', el).addEventListener('click', function () {
          closeDrawer();
          if (needs) { S.nxDone = S.nxDone || {}; S.nxDone[id] = 'wait'; save(); btn.outerHTML = '<b>' + esc(what) + '</b>'; row.classList.add('done'); row.lastChild.outerHTML = '<span class="vnx-done wait">Waiting on ' + esc(first(cmo.name)) + '</span>'; vToast('Sent to ' + esc(first(cmo.name)) + '. You’ll see it here when it’s approved.'); return; }
          var fake = document.createElement('button'); fake.setAttribute('data-nx', id); fake.setAttribute('data-nx-go', '1'); fake._src = btn; btn.setAttribute('data-nx-go', '1'); btn.click();
        });
      });
  }
  function nextUp(k, actsOnly) {
    var x = NX[k]; if (!x) return '';
    S.nxDone = S.nxDone || {};
    return '<section class="vnx' + (actsOnly ? ' vnx-only' : '') + '">' + (actsOnly ? '' : '<div class="vnx-read"><span class="vnx-k">What this tells you</span><p>' + esc(x.read) + '</p>' + (NXSRC[k] ? srcLine(NXSRC[k]) : '') + '</div>') + '<div class="vnx-acts"><span class="vnx-k">What to do next</span>' + x.acts.map(function (a, n) {
      var id = k + n, done = S.nxDone[id];
      var href = /^#/.test(a[3]) ? a[3] : a[3] === 'copy' ? '#i/winback' : null;
      var cta = done ? '<b>' + esc(a[1]) + '</b>' : href ? '<a class="vnx-cta" href="' + HOME + href + '">' + esc(a[1]) + ' →</a>' : '<button type="button" class="vnx-cta" data-nx="' + id + '">' + esc(a[1]) + ' →</button>';
      return '<div class="vnx-a' + (done ? ' done' : '') + '"><span class="vnx-tag">' + esc(a[0]) + '</span><span class="vnx-t">' + cta + '<small>' + esc(a[2]) + '</small></span>' + (done ? '<span class="vnx-done">' + I.check + 'Done</span>' : '<span></span>') + '</div>';
    }).join('') + '<button type="button" class="vnx-ask" data-nx-ask="' + esc(k) + '">Ask Mojo about this</button></div></section>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-nx]');
    if (b && !b.hasAttribute('data-nx-go')) { nxReview(b); return; }
    if (b) { b = b._src || b; var id = b.getAttribute('data-nx'); S.nxDone = S.nxDone || {}; S.nxDone[id] = 1; var row = b.closest('.vnx-a'), what = b.textContent.replace(/\s*→$/, ''), exp = $('.vnx-t small', row).textContent, tag = $('.vnx-tag', row).textContent; S.rcpt = S.rcpt || []; S.rcpt.unshift(['Just now', 'mojo', what, { Audience: 'Demandbase, LinkedIn', Budget: 'LinkedIn, Google Ads', Channels: 'Salesforce, Slack', Message: 'Mojo email' }[tag] || 'Mojo', 'You said “Do it”']); save(); row.classList.add('done'); b.outerHTML = '<b>' + esc(what) + '</b>'; row.lastChild.outerHTML = '<span class="vnx-done">' + I.check + 'Done</span>'; var rc = document.createElement('div'); rc.className = 'vnx-rcpt'; rc.innerHTML = '<span><b>Changed in</b>' + esc(S.rcpt[0][3]) + '</span><span><b>Expect</b>' + esc(exp) + '</span><span><b>Undo until</b>tomorrow, same time</span><span><b>Mojo checks</b>in 2 weeks whether it worked</span>'; row.after(rc); vToast('Done. The receipt is in the audit log.', function () { delete S.nxDone[id]; S.rcpt.shift(); save(); render(); }); return; }
    var q = e.target.closest && e.target.closest('[data-nx-ask]');
    if (q && typeof askChat === 'function') askChat('What should we do about these results?');
  });
  /* ---------- Plan period ---------- */
  var PERIODS = [['q4', 'Q4 2026', 'Aug 1 – Oct 31', 'past'], ['q1', 'Q1 2027', 'Nov 1 – Mar 31', 'now'], ['q2', 'Q2 2027', 'Apr 1 – Jun 30', 'next'], ['fy', 'Full year 2027', 'Nov 1 – Oct 31', 'year']];
  function periodBtn() { var p = PERIODS.filter(function (x) { return x[0] === (S.period || 'q1'); })[0]; return '<button type="button" class="v-period" data-v-period><b>' + p[1] + '</b><small>' + p[2] + '</small>' + I.chev + '</button>'; }
  function periodNote() {
    var p = S.period || 'q1'; if (p === 'q1') return '';
    var t = p === 'q4' ? ['Q4 2026 is closed. It finished at $5.9M of a $6M pipeline goal.', 'Open the wrap-up', '#reports/wraps'] : p === 'q2' ? ['Nothing is planned for Q2 2027 yet. Mojo can draft it from what’s working now.', 'Start planning Q2', '#new'] : ['Only Q1 is planned so far. Q2 to Q4 fill in as you plan them.', 'Plan the next quarter', '#new'];
    return '<div class="v-pnote"><span>' + esc(t[0]) + '</span><a href="' + HOME + t[2] + '">' + esc(t[1]) + ' →</a><button type="button" data-v-pback>Back to Q1 2027</button></div>';
  }
  function wirePeriod(root) {
    $$('[data-v-period]', root).forEach(function (b) { b.addEventListener('click', function (e) {
      e.stopPropagation();
      openPop(b, '<div class="vn-popl v-scope-pop"><b>Which plan?</b><p>Your plan runs on your company’s quarters.</p>' + PERIODS.map(function (x) { return '<button type="button" class="vn-opt' + ((S.period || 'q1') === x[0] ? ' on' : '') + '" data-pv="' + x[0] + '"><span><b>' + x[1] + (x[3] === 'now' ? ' · current' : '') + '</b><small>' + x[2] + '</small></span></button>'; }).join('') + '</div>', 280);
      $$('.vg-pop [data-pv]').forEach(function (o) { o.addEventListener('click', function () { S.period = o.getAttribute('data-pv'); save(); closePop(true); render(); }); });
    }); });
    $$('[data-v-briefsend]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); briefSendPop(b); }); });
    $$('[data-v-pback]', root).forEach(function (b) { b.addEventListener('click', function () { S.period = 'q1'; save(); render(); }); });
  }
  /* ---------- Native workspace tabs (replacing the older embedded pages) ---------- */
  NX.mojo = { read: '', acts: [
    ['Channels', 'Switch the 4 side-by-side pieces that match 96% or better', 'They’ve matched your current tool for 3 weeks', '#w/import'],
    ['Budget', 'Let Mojo pause tired ads on its own', 'It asked you 11 times this month and you said yes every time', '#w/rules'],
    ['Audience', 'Send this report to the exec team each month', 'It goes out the first of the month with Mojo’s read', 'do']] };
  NX.audres = { read: 'Surging accounts are your best audience by far: 37% of them booked a meeting, against 6% of the full healthcare list, at $1,900 an opportunity. The buying-group list produces, but slowly and at the highest cost.', acts: [
    ['Audience', 'Make “Surging this week” the starting audience for every healthcare campaign', 'It converts 6× better than the full list', 'do'],
    ['Budget', 'Move $8k of ads from the full list to surging accounts and pricing-page visitors', 'Projected 4 more opportunities this quarter', 'do'],
    ['Audience', 'Fold webinar registrants into the buying group after Jan 14', 'One less list to keep fresh', 'do']] };
  NX.audiences = { read: 'The healthcare ICP is in good shape: 78% of it matches on LinkedIn and 38 accounts are surging. The gap is people: 38 accounts have no VP of Payments on file, so the buying group is incomplete where it matters most.', acts: [
    ['Audience', 'Find the 38 missing VPs of Payments', 'Mojo found 31 in Demandbase. 7 need a lookup.', 'do'],
    ['Audience', 'Drop 22 accounts that haven’t engaged in 90 days', 'They cost $1,400 a month in ads', 'do'],
    ['Channels', 'Sync “Surging this week” to Google Customer Match', 'Today it only runs on LinkedIn and Demandbase', 'do']] };
  NX.aeo = { read: 'You’re named in 22% of AI answers, up from 14% eight weeks ago. Perplexity cites your FAQ. ChatGPT and Gemini still name a competitor first for the question buyers ask most.', acts: [
    ['Message', 'Publish the FAQ fixes for “Best denial management software”', 'Drafted from 9 sales calls. Sam needs to approve.', '#w/aeo/build'],
    ['Channels', 'Get listed on the 2 review sites ChatGPT cites most', 'They show up in 7 of 10 answers', 'do'],
    ['Audience', 'Retarget the 1,840 visitors who came from AI answers', 'They convert at twice your site average', 'do']] };
  function wsHead(t, p, btn) { return '<header class="vnh"><div><h2>' + t + '</h2><p>' + p + '</p></div>' + (btn || '') + '</header>'; }
  var BUILD_STEPS = ['Audience', 'Message', 'Creative', 'Tracking', 'Launch date'];
  /* Each build step lives somewhere and belongs to someone: link there, name them */
  function stepGo(step, i, p) {
    var ad = ADS.filter(function (a) { return a[1] === i.id && (p.ch || []).some(function (c) { return c.indexOf(a[2]) === 0; }); })[0];
    var M = { 'Audience': [HOME + '#w/audiences?from=' + i.id, 'demand', 'Pick who it reaches'], 'Message': [HOME + '#w/content?from=' + i.id, 'content', 'Choose the lead message'], 'Creative': [HOME + '#w/content/build?from=' + i.id, 'content', 'Make the ads, emails or page'], 'Tracking': [ad ? adHref(ad) : HOME + '#w/ops/rules', 'paid', 'UTMs and conversion tracking'], 'Launch date': [campHref(i.id, p.name) + '&s=steps', 'demand', 'Set the dates and launch'] }[step];
    return { href: M[0], who: holderFor(M[1], i.id), what: M[2] };
  }
  /* Focus + context: the step you're on opens up; the rest stay as a rail you can click */
  function stepDetail(step, i, p, done) {
    var A = assetsFor(i.id), kinds = CP_KINDS[p.type] || [], items = ((A.content || {}).items || []).filter(function (it) { return kinds.indexOf(it.kind) > -1; }), lane = ((D.touches || {})[i.id] || []).filter(function (l) { return l.program === p.name; })[0], nextT = lane ? lane.items.filter(function (it) { return day(it[0]) >= TODAY; }).sort(function (x, y) { return day(x[0]) - day(y[0]); })[0] : null;
    var ad = ADS.filter(function (a) { return a[1] === i.id && (p.ch || []).some(function (c) { return c.indexOf(a[2]) === 0; }); })[0];
    var L = {
      'Audience': [['Who it reaches', /account|contact|tier/i.test(p.size || '') ? p.size : (((A.audiences || {}).lists || [])[0] ? A.audiences.lists[0][2] + ' accounts' : 'Not chosen yet')], ['Built from', ((A.audiences || {}).lists || [])[0] ? A.audiences.lists[0][0] : 'Mojo’s suggested list'], ['Sales gets an account at', '2 people engaged plus buying intent']],
      'Message': [['Lead message', p.says ? p.says : 'Not chosen yet'], ['Why this one', p.because || 'Pick it from the angles Mojo tested'], ['Used by', items.length + ' pieces of content']],
      'Creative': [['Pieces', items.length ? items.map(function (it) { return it.name; }).slice(0, 3).join(', ') : 'None yet'], ['Ready', items.filter(function (it) { return it.status === 'live'; }).length + ' of ' + items.length], ['Made by', (holderFor('content', i.id) || {}).name || 'Content']],
      'Tracking': [['UTMs', done ? 'On every link' : 'Missing on new links'], ['Conversions', done ? 'Recording in Salesforce' : 'Not set up yet'], ['Ad campaign', ad ? ad[0] : 'None yet']],
      'Launch date': [['Next send', nextT ? nextT[1] + ' on ' + fmtDate(nextT[0]) : 'Not scheduled'], ['Channels', (p.ch || []).length ? (p.ch || []).length + ' channels' : 'Not picked'], ['Approval', done ? 'Approved' : 'Needs your review before it goes out']]
    }[step] || [];
    return '<dl class="vbs-dl">' + L.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>';
  }
  function buildChecklist(i, p) {
    var st = buildState(p), nx = st.filter(function (x) { return !x[1]; })[0], cur = nx ? nx[0] : st[st.length - 1][0], nDone = st.filter(function (x) { return x[1]; }).length;
    var rail = '<ol class="vbs-rail">' + st.map(function (x, k) { var g = stepGo(x[0], i, p); return '<li><button type="button" data-bs="' + k + '" class="' + (x[1] ? 'ok' : '') + (x[0] === cur ? ' on' : '') + '"><span class="vbc-d">' + (x[1] ? I.check : k + 1) + '</span><b>' + esc(x[0]) + '</b><small>' + (x[1] ? 'Done' : x[0] === cur ? 'You’re here' : g.who ? first(g.who.name) : 'Mojo') + '</small></button></li>'; }).join('') + '</ol>';
    var panels = st.map(function (x, k) { var g = stepGo(x[0], i, p), isCur = x[0] === cur; return '<div class="vbs-p" data-bp="' + k + '"' + (isCur ? '' : ' hidden') + '><div class="vbs-ph"><div><span class="vbs-k">Step ' + (k + 1) + ' of ' + st.length + (x[1] ? ' · Done' : isCur ? ' · Next' : '') + '</span><h4>' + esc(x[0]) + ': ' + esc(/^[A-Z]{2}/.test(g.what) ? g.what : g.what.charAt(0).toLowerCase() + g.what.slice(1)) + '</h4></div><span class="vbc-who">' + (g.who ? av(g.who, 'xs') + esc(g.who.name) : 'Mojo') + '</span></div>' + stepDetail(x[0], i, p, x[1]) + '<p class="vbs-go"><a href="' + g.href + '">' + (x[1] ? 'See it' : 'Do this step') + ' in ' + esc(/audiences/.test(g.href) ? 'Audiences' : /content/.test(g.href) ? 'Content' : /media/.test(g.href) ? 'Ad campaigns' : 'Campaigns') + ' →</a></p></div>'; }).join('');
    return '<section class="vbc vbs"><h3 class="v-sub-h">Getting it ready <small>' + nDone + ' of ' + st.length + ' done. Click a step to open it; the rest stay in view.</small></h3>' + rail + '<div class="vbs-body">' + panels + '</div></section>';
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-bs]'); if (!b) return; var sec = b.closest('.vbs'), k = b.getAttribute('data-bs'); $$('[data-bs]', sec).forEach(function (x) { x.classList.toggle('on', x === b); }); $$('[data-bp]', sec).forEach(function (pn) { pn.hidden = pn.getAttribute('data-bp') !== k; }); });
  function buildState(p) { var n = p.status === 'building' ? 3 : p.status === 'planned' ? 1 : p.isNew || p.status === 'draft' ? 1 : 5; return BUILD_STEPS.map(function (s, k) { return [s, k < n]; }); }
  /* ---------- Campaigns › Plan: what to run next, and which initiative each campaign serves ---------- */
  var IDEAS = [
    ['healthcare', 'Buying-group follow-up', 'Sales play', 'the 31 accounts where only one person is engaged', '“Finance and security proof”', 'Demandbase and their AE', 'deals stall when the CFO and IT haven’t seen anything', 'about 6 opportunities at roughly $2,100 each', ['demandbase.png', 'salesforce.png']],
    ['healthcare', 'Pricing-page retargeting', 'Paid', '188 accounts that visited pricing twice in 14 days', '“See your denials number”', 'LinkedIn', 'two pricing visits in a week means 3× the opportunity rate', 'about 4 opportunities at roughly $2,600 each', ['linkedin.png']],
    ['winback', 'Closed-lost recap, round two', 'Sales play', 'the next 40 closed-lost accounts', 'a personal recap from their AE', 'email', 'round one got 17 of 40 replies at $420 per opportunity', 'about 9 opportunities at roughly $450 each', ['salesforce.png']],
    ['answers', 'Comparison page for AI answers', 'Website', 'buyers asking AI tools to compare vendors', '“Acme vs Veritas Health for health systems”', 'your site, so AI answers can cite it', 'competitors are cited first on 3 of 4 comparison questions', 'a 6-point lift in share of AI answers', []]
  ];
  var UNASSIGNED = [['2026-Q4-CTV-ICP-Roku', 'demandbase', 6400], ['2026-Q4-Ebook-ConnectedGTM', 'demandbase', 3900], ['2026-Q4-EMEA-Benelux', 'demandbase', 2700], ['2026-Q4-MM-All-NA', 'google', 5100]];
  function ideaProg(name) { var x = IDEAS.filter(function (d) { return d[1] === name; })[0]; return x ? { name: x[1], type: x[2], ch: x[8], status: 'draft', isNew: true, size: x[3], metric: 'Not started', says: x[4], because: x[6], aud: x[3] } : null; }
  function campPlan(q) {
    S.ideaAdded = S.ideaAdded || {}; S.ideaSkip = S.ideaSkip || {}; S.orgMap = S.orgMap || {};
    var h = '<div class="v-ns vpl">' + wsHead('Plan', 'Decide what to run next. Mojo suggests campaigns from what’s already working, and every campaign belongs to an initiative so its results roll up. Nothing gets built until you add it.');
    var idN = IDEAS.filter(function (d) { return !S.ideaSkip[d[1]] && !S.ideaAdded[d[1]] && initiative(d[0]); }).length, unN = UNASSIGNED.filter(function (u) { return !S.orgMap[u[0]]; }).length;
    h += mojoBrief('Mojo read this quarter’s results and drafted <b>' + idN + ' campaign ideas</b>, each with who it reaches and what it should bring in.' + (unN ? ' It also found <b>' + unN + ' ad campaigns that aren’t in an initiative</b>, so their spend doesn’t count toward a goal.' : ''), unN ? '<a href="#vpl-un" data-jump-un>Place ' + unN + ' ad campaigns →</a>' : idN ? '<a href="#vpl-ideas" data-jump-ideas>Pick from ' + idN + ' ideas →</a>' : '');
    var ideas = IDEAS.filter(function (d) { return !S.ideaSkip[d[1]] && initiative(d[0]); });
    h += '<section class="vpl-sec"><div class="vpl-h"><h3 class="v-sub-h">Ideas from Mojo <small>Based on your results this quarter</small></h3></div><div class="vpl-ideas" id="vpl-ideas">' + (ideas.length ? ideas.map(function (d) {
      var i = initiative(d[0]), added = S.ideaAdded[d[1]];
      return '<article class="vpl-idea' + (added ? ' added' : '') + '"><span class="vpl-ini"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span>' + esc(i.name) + ' · ' + esc(d[2]) + '</span><h4>' + esc(d[1]) + '</h4><p>Reach <b>' + esc(d[3]) + '</b> with <b>' + esc(d[4]) + '</b> on <b>' + esc(d[5]) + '</b>, because ' + esc(d[6]) + '.</p><p class="vpl-exp">Mojo expects ' + esc(d[7]) + '.</p><div class="vpl-act">' + (added ? '<span class="vpl-ok">' + I.check + ' Added as a draft</span><a href="' + campHref(i.id, d[1]) + '">See it →</a>' : '<a href="#" data-idea-add="' + esc(d[1]) + '">Add to plan →</a><button type="button" class="vpl-skip" data-idea-skip="' + esc(d[1]) + '">Not now</button>') + '</div></article>';
    }).join('') : '<p class="vie-empty">No new ideas right now. Mojo adds them as results come in.</p>') + '</div></section>';
    h += '<section class="vpl-sec"><div class="vpl-h"><h3 class="v-sub-h">Campaigns by initiative <small>Click one to open it</small></h3><a href="' + HOME + '#plan">Change goals and initiatives →</a></div><div class="vpl-cols">' + initiatives().map(function (i) {
      var progs = ((assetsFor(i.id).journey || {}).programs || []), ads = ADS.filter(function (a) { return a[1] === i.id; }), moved = UNASSIGNED.filter(function (u) { return S.orgMap[u[0]] === i.id; });
      return '<div class="vpl-col"><a class="vpl-colh" href="' + HOME + '#i/' + i.id + '"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><b>' + esc(i.name) + '</b></a><small class="vpl-goal">' + esc(i.goal || '') + '</small>' +
        progs.map(function (p) { var t = PT[p.type] || ['play', '#6147ad', '']; return '<a class="vpl-c" href="' + campHref(i.id, p.name) + '"><span class="vpl-ic" style="color:' + t[1] + '">' + t[2] + '</span><span><b>' + esc(p.name) + '</b><small>' + esc(p.type) + '</small></span>' + statusChip(p.status) + '</a>'; }).join('') +
        moved.map(function (u) { return '<div class="vpl-c moved"><img src="assets/' + ADCH[u[1]][1] + '" alt=""><span><b>' + esc(u[0]) + '</b><small>From ' + ADCH[u[1]][0] + '</small></span><button type="button" class="vpl-skip" data-org-undo="' + esc(u[0]) + '">Undo</button></div>'; }).join('') +
        (ads.length ? '<a class="vpl-ads" href="' + HOME + '#w/media/list?from=' + i.id + '">' + ads.length + (ads.length === 1 ? ' ad campaign' : ' ad campaigns') + ' →</a>' : '') + '</div>';
    }).join('') + '</div>';
    var un = UNASSIGNED.filter(function (u) { return !S.orgMap[u[0]]; });
    if (un.length) h += '<div class="vpl-un" id="vpl-un"><h4>Not in an initiative yet <small>' + un.length + ' from your ad accounts. Their results don’t count toward any goal until you place them.</small></h4>' + un.map(function (u) { return '<div class="vpl-ur"><img src="assets/' + ADCH[u[1]][1] + '" alt=""><b>' + esc(u[0]) + '</b><span>$' + u[2].toLocaleString() + ' spent</span><select data-org="' + esc(u[0]) + '" aria-label="Choose initiative for ' + esc(u[0]) + '"><option value="">Choose initiative</option>' + initiatives().map(function (i) { return '<option value="' + i.id + '">' + esc(i.name) + '</option>'; }).join('') + '</select></div>'; }).join('') + '</div>';
    h += '</section>';
    return h + pointer([['Get the next ones ready:', '#w/campaigns/build', 'Build'], ['Who to reach:', '#w/audiences', 'Audiences']]) + '</div>';
  }
  function wirePlan(root) {
    $$('[data-jump-un],[data-jump-ideas]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); var t = document.getElementById(b.hasAttribute('data-jump-un') ? 'vpl-un' : 'vpl-ideas'); if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.classList.remove('v-flash'); void t.offsetWidth; t.classList.add('v-flash'); } }); });
    $$('[data-idea-add]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); var n = b.getAttribute('data-idea-add'), d = IDEAS.filter(function (x) { return x[1] === n; })[0]; S.ideaAdded[n] = d[0]; save(); render(); vToast('Added <b>' + esc(n) + '</b> to ' + esc(initiative(d[0]).name) + ' as a draft. Mojo is drafting it now; follow it in Build.', function () { delete S.ideaAdded[n]; save(); render(); }); }); });
    $$('[data-idea-skip]', root).forEach(function (b) { b.addEventListener('click', function () { var n = b.getAttribute('data-idea-skip'); S.ideaSkip[n] = 1; save(); render(); vToast('Hidden. Mojo won’t suggest it again this quarter.', function () { delete S.ideaSkip[n]; save(); render(); }); }); });
    $$('[data-org]', root).forEach(function (s) { s.addEventListener('change', function () { if (!s.value) return; var n = s.getAttribute('data-org'); S.orgMap[n] = s.value; save(); render(); vToast('Moved <b>' + esc(n) + '</b> into ' + esc(initiative(s.value).name) + '. Its results now count toward that goal.', function () { delete S.orgMap[n]; save(); render(); }); }); });
    $$('[data-org-undo]', root).forEach(function (b) { b.addEventListener('click', function () { delete S.orgMap[b.getAttribute('data-org-undo')]; save(); render(); }); });
  }

  /* ---------- Campaigns: one list. Lifecycle is a filter, not a tab. ---------- */
  var CTYPE = { 'Sales play': 'play', 'Email nurture': 'email', 'Email': 'email', 'Event': 'event', 'Website': 'web', 'Direct mail': 'mail', 'Paid': 'ad', 'Product': 'product', 'CS play': 'cs' };
  var CTYPE_L = { ad: 'Ads', play: 'Sales plays', email: 'Email', event: 'Events', web: 'Website', mail: 'Direct mail', product: 'Product', cs: 'Customer' };
  var CSTAGE = [['suggested', 'Suggested', 'Mojo’s ideas from what’s working'], ['building', 'Building', 'Mojo is drafting the pieces'], ['ready', 'Ready to launch', 'Checked and waiting on a yes'], ['live', 'Live', 'Running; Mojo adjusts daily'], ['needs', 'Needs a look', 'Slipping, or waiting on a call']];
  function campRows() {
    var R = [], ad = function (c) { return PT.Paid[2]; };
    S.ideaAdded = S.ideaAdded || {}; S.ideaSkip = S.ideaSkip || {}; S.orgMap = S.orgMap || {}; S.launched = S.launched || {};
    IDEAS.forEach(function (d) { var i = initiative(d[0]); if (!i || S.ideaSkip[d[1]]) return; var added = S.ideaAdded[d[1]];
      R.push({ st: added ? 'building' : 'suggested', type: CTYPE[d[2]] || 'play', i: i, name: d[1], tl: d[2], sub: added ? 'Added to the plan. Mojo is drafting it.' : 'Reach ' + d[3] + ', because ' + d[6] + '.', metric: added ? 'Drafting' : 'Expects ' + d[7].replace(/^about /, '~'), act: added ? '' : '<a href="#" data-idea-add="' + esc(d[1]) + '">Add to plan →</a><button type="button" class="vcs-skip" data-idea-skip="' + esc(d[1]) + '">Not now</button>', ic: (PT[d[2]] || PT['Sales play']) });
    });
    READY.forEach(function (r) { var i = initiative(r[0]); if (!i) return; var done = S.launched[r[1]];
      R.push({ st: done ? 'live' : 'ready', type: 'ad', ch: r[8], i: i, name: r[1], tl: r[4], sub: done ? 'Launched today. First results tomorrow.' : r[9] ? r[9] + '. Everything else is checked.' : 'Reach ' + r[2] + ' with ' + r[3] + '. Tracking, budget and audience checked.', metric: '$' + r[6].toLocaleString() + ' · ' + r[7], act: done ? '' : '<a href="#" data-rl-one="' + esc(r[1]) + '">' + (r[9] ? 'Decide and launch →' : 'Review and launch →') + '</a>', ic: PT.Paid });
    });
    initiatives().forEach(function (i) { ((assetsFor(i.id).journey || {}).programs || []).forEach(function (p) {
      var st = p.status === 'live' || p.status === 'done' ? 'live' : p.status === 'decision' ? 'needs' : 'building', t = PT[p.type] || PT['Sales play'];
      R.push({ st: st, type: CTYPE[p.type] || 'play', i: i, name: p.name, tl: p.type, href: campHref(i.id, p.name), sub: st === 'needs' ? 'Waiting on a call from you before Mojo goes on.' : st === 'building' ? 'Mojo is setting it up. Open it to see what’s left and who does it.' : (p.size ? 'Reaching ' + p.size + '.' : ''), metric: p.metric || '', act: '<a href="' + campHref(i.id, p.name) + (st === 'building' ? '&s=steps' : '') + '">' + (st === 'needs' ? 'Make the call →' : st === 'building' ? 'See what’s left →' : 'Open →') + '</a>', ic: t });
    }); });
    ADS.forEach(function (a) { var i = initiative(a[1]); if (!i) return; var fl = AD_STATUS[a[0]] || [], bad = fl.indexOf('tired') > -1 || fl.indexOf('waiting') > -1;
      R.push({ st: bad ? 'needs' : 'live', type: 'ad', ch: [a[2]], i: i, name: a[0], tl: ADCH[a[2]][0], href: adHref(a), sub: bad ? a[12] + '.' : '$' + a[3].toLocaleString() + ' of $' + a[4].toLocaleString() + ' spent · ' + a[6].toLocaleString() + ' clicks', metric: a[9] ? a[9] + (a[9] === 1 ? ' opportunity' : ' opportunities') : a[8] + ' accounts engaged', act: '<a href="' + adHref(a) + (bad ? '&s=optimize' : '') + '">' + (bad ? 'See the fix →' : 'Open →') + '</a>', ic: PT.Paid });
    });
    UNASSIGNED.forEach(function (u) { var to = S.orgMap[u[0]], i = to ? initiative(to) : null;
      R.push({ st: i ? 'live' : 'none', type: 'ad', ch: [u[1]], i: i, name: u[0], tl: ADCH[u[1]][0], sub: i ? 'Moved into ' + i.name + '. Its results now count toward that goal.' : 'Its $' + u[2].toLocaleString() + ' of spend doesn’t count toward any goal yet.', metric: '$' + u[2].toLocaleString() + ' spent', act: i ? '<button type="button" class="vcs-skip" data-org-undo="' + esc(u[0]) + '">Undo</button>' : '<select class="vcs-sel" data-org="' + esc(u[0]) + '"><option value="">Place in an initiative…</option>' + initiatives().map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + '</option>'; }).join('') + '</select>', ic: PT.Paid });
    });
    var ord = { needs: 0, ready: 1, none: 2, suggested: 3, building: 4, live: 5 };
    return R.sort(function (a, b) { return ord[a.st] - ord[b.st]; });
  }
  function campViews(v, q) {
    var fq = q && q.from ? '?from=' + q.from : '';
    return '<div class="v-iview" role="tablist" aria-label="View">' + [['list', '#w/campaigns' + fq, 'All campaigns', 'Suggested, building, live and slipping'], ['res', '#w/campaigns/report' + fq, 'Results', 'What turned into pipeline, and why']].map(function (x) { return '<a role="tab" aria-selected="' + (v === x[0]) + '" class="' + (v === x[0] ? 'on' : '') + '" href="' + HOME + x[1] + '"><b>' + x[2] + '</b><small>' + x[3] + '</small></a>'; }).join('') + '</div>';
  }
  function mojoBrief(did, next) { return '<div class="vbrief"><span class="vops-mojo">M</span><p>' + did + '</p>' + (next ? '<div class="vbrief-next"><small>Next</small>' + next + '</div>' : '') + '</div>'; }
  function campAll(q) {
    var ALL = campRows(), n = function (st) { return ALL.filter(function (r) { return r.st === st; }).length; }, R = ALL.filter(function (r) { return r.st === 'live' || r.st === 'needs'; });
    var rdy = R.filter(function (r) { return r.st === 'ready'; }), sel = { st: q.st || '', type: q.type || '', ini: q.ini || q.from || '', ch: q.ch || '' };
    rdy = ALL.filter(function (r) { return r.st === 'ready'; });
    var h = '<div class="v-ns vcs">' + wsHead('Live', 'Every campaign running now, programs and ad campaigns together. Mojo adjusts these daily inside your rules; the ones that need a person are at the top.');
    h += mojoBrief('Overnight Mojo checked all <b>' + R.length + ' live campaigns</b>, kept ' + n('live') + ' on plan inside your budget and rules, and caught <b>' + n('needs') + ' that are slipping</b>. Each one has a fix drafted for you to review.' + (rdy.length ? ' <a href="' + HOME + '#w/campaigns/build?s=ready">' + rdy.length + ' more are ready to launch in Build.</a>' : ''),
      n('needs') ? '<a href="#" data-fx-go="needs">Review ' + n('needs') + ' that are slipping →</a>' : '');
    var ini = {}, tp = {}; R.forEach(function (r) { if (r.i) ini[r.i.id] = r.i; tp[r.type] = 1; });
    h += '<div class="vfx vcs-fx" data-fx data-fx-url>';
    h += [{ k: 'st', label: 'Status', opts: [['needs', 'Needs a look'], ['live', 'On plan']] }, { k: 'type', label: 'Type', opts: Object.keys(CTYPE_L).filter(function (k) { return tp[k]; }).map(function (k) { return [k, CTYPE_L[k]]; }) }, { k: 'ini', label: 'Initiative', opts: initiatives().filter(function (i) { return ini[i.id]; }).map(function (i) { return [i.id, i.name]; }) }, { k: 'ch', label: 'Channel', opts: [['linkedin', 'LinkedIn'], ['google', 'Google Ads'], ['demandbase', 'Demandbase']] }].map(function (g) { return '<div class="vfx-g"><span class="vpz-fk">' + g.label + '</span>' + [['', 'All']].concat(g.opts).map(function (o) { return '<button type="button" class="vpz-f' + ((sel[g.k] || '') === o[0] ? ' on' : '') + '" data-fk="' + g.k + '" data-fv="' + esc(o[0]) + '">' + esc(o[1]) + ' <span></span></button>'; }).join('') + '</div>'; }).join('');
    h += '<div class="vfx-foot"><span data-fx-n></span><button type="button" class="vfx-clear" data-fx-clear hidden>Clear filters</button></div></div>';
    var none = [];
    if (none.length) h += '<p class="vcs-none">' + SV('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.5v.01"/>') + '<span><b>' + none.length + ' ad campaigns aren’t in an initiative</b>, so their spend doesn’t count toward a goal. Place each one in the list below.</span></p>';
    h += '<div class="vcs-list">' + R.map(function (r) {
      var chs = r.ch ? r.ch.map(function (c) { return '<img src="assets/' + ADCH[c][1] + '" alt="' + ADCH[c][0] + '">'; }).join('') : '<span class="vcs-ic" style="color:' + r.ic[1] + '">' + r.ic[2] + '</span>';
      var stl = { suggested: 'Suggested', building: 'Building', ready: 'Ready', live: 'Live', needs: 'Needs a look', none: 'No initiative' }[r.st];
      return '<div class="vcs-r st-' + r.st + '" data-fx-row data-f-st="' + r.st + '" data-f-type="' + r.type + '" data-f-ini="' + (r.i ? r.i.id : '') + '" data-f-ch="' + (r.ch || []).join(' ') + '"><span class="vcs-chs">' + chs + '</span><div class="vcs-n">' + (r.href ? '<a href="' + r.href + '"><b>' + esc(r.name) + '</b></a>' : '<b>' + esc(r.name) + '</b>') + '<span class="vcs-stl">' + stl + '</span><small>' + (r.i ? '<span class="v-nav-dot" style="background:' + hue(r.i.id) + '"></span>' + esc(r.i.name) + '<i>·</i>' : '') + esc(r.tl) + (r.metric ? '<i>·</i>' + esc(r.metric) : '') + '</small><p>' + esc(r.sub) + '</p></div><span class="vcs-go">' + r.act + '</span></div>';
    }).join('') + '<p class="vie-empty" data-fx-empty hidden>Nothing matches these filters.</p></div>';
    return h + pointer([['What to run next:', '#w/campaigns/plan', 'Plan'], ['Spend and pacing across every ad campaign:', '#w/media', 'Ad spend']]) + '</div>';
  }
  function wireCampAll(root) {
    $$('[data-rl-one]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); launchDrawer([b.getAttribute('data-rl-one')]); }); });
    $$('[data-rl-all]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); launchDrawer(readyRows().map(function (r) { return r[1]; })); }); });
    $$('[data-fx-go]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); var t = $('.vpz-f[data-fk="st"][data-fv="' + b.getAttribute('data-fx-go') + '"]', root); if (t && !t.classList.contains('on')) t.click(); var l = $('.vcs-list', root); if (l) l.scrollIntoView({ behavior: 'smooth', block: 'start' }); }); });
  }
  function campResultsPage(q) {
    var SUBS = [['', 'Summary'], ['lift', 'What really works'], ['impact', 'Impact'], ['delivery', 'Delivery']], v = q.s || '', fq = q.from ? '&from=' + q.from : '';
    var h = '<div class="v-ns vcr">' + wsHead('Results', 'What your campaigns turned into: accounts reached, opportunities and pipeline, and which touches actually made the difference.');
    h += mojoBrief('Mojo re-ran attribution overnight on <b>every closed opportunity this quarter</b>. Account-based ads and the surging account play keep showing real lift; broad search mostly reaches people who were coming anyway.', '<a href="' + HOME + '#w/campaigns/report?s=lift' + fq + '">See what really works →</a>');
    h += '<nav class="v-subnav" aria-label="Results views">' + SUBS.map(function (x) { return '<a href="' + HOME + '#w/campaigns/report' + (x[0] ? '?s=' + x[0] + fq : fq.replace('&', '?')) + '"' + (v === x[0] ? ' aria-current="page"' : '') + '>' + x[1] + '</a>'; }).join('') + '</nav>';
    return h + campResults(q) + '</div>';
  }
  /* ---------- Build: ready to launch, in progress, recently launched ---------- */
  var READY = [
    ['healthcare', 'CFO proof: denials cost model', '1,146 engaged contacts at 212 accounts', '“What denials cost you this year”', 'Demandbase', 'acme.com/denials-cost', 15000, 'Dec 16 – Jan 23', ['demandbase'], ''],
    ['healthcare', 'Evaluation proof search', 'up to 412 accounts researching denials', '“See how health systems cut denials”', 'Google Ads', 'acme.com/evaluation', 9000, 'Dec 16 – Jan 13', ['google'], ''],
    ['winback', 'What changed since you left', '31 closed-lost Tier 1 accounts', '“Three things that changed”', 'LinkedIn', 'acme.com/whats-new', 4500, 'Dec 18 – Jan 8', ['linkedin'], ''],
    ['answers', 'Comparison proof with paid capture', 'about 180 accounts comparing vendors', '“Acme vs Veritas Health, side by side”', 'Google Ads and Demandbase', 'acme.com/compare', 3000, 'Dec 16 – Jan 6', ['google', 'demandbase'], 'Pick which landing page it sends people to']
  ];
  function readyRows() { S.launched = S.launched || {}; return READY.filter(function (r) { return initiative(r[0]) && !S.launched[r[1]]; }); }
  function readyCard(r) {
    var i = initiative(r[0]);
    return '<article class="vrl' + (r[9] ? ' needs' : '') + '"><div class="vrl-top"><span class="vpl-ini"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span>' + esc(i.name) + '</span><span class="vrl-ch">' + r[8].map(function (c) { return '<img src="assets/' + ADCH[c][1] + '" alt="' + ADCH[c][0] + '">'; }).join('') + '</span></div><h4>' + esc(r[1]) + '</h4><p>Reach <b>' + esc(r[2]) + '</b> with <b>' + esc(r[3]) + '</b> on <b>' + esc(r[4]) + '</b>, sending them to <b>' + esc(r[5]) + '</b>. Spend <b>$' + r[6].toLocaleString() + '</b>, ' + esc(r[7]) + '.</p>' + (r[9] ? '<p class="vrl-need"><b>Needs you:</b> ' + esc(r[9]) + '. <a href="#" data-rl-one="' + esc(r[1]) + '">Choose →</a></p>' : '<p class="vrl-ok">' + I.check + ' Tracking, budget and audience checked. <a href="#" data-rl-one="' + esc(r[1]) + '">Review and launch →</a></p>') + '</article>';
  }
  function launchDrawer(names) {
    var rows = readyRows().filter(function (r) { return names.indexOf(r[1]) > -1; }), tot = rows.reduce(function (a, r) { return a + r[6]; }, 0), needs = rows.filter(function (r) { return r[9]; });
    openDrawerHtml('<div class="v-drawer-head"><div><h3>Launch plan</h3><p>' + rows.length + (rows.length === 1 ? ' campaign' : ' campaigns') + ' · $' + tot.toLocaleString() + ' over the next few weeks</p></div><button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body vrl-d">' +
      rows.map(function (r) { var i = initiative(r[0]); return '<div class="vrl-dr"><b>' + esc(r[1]) + '</b><span>' + esc(i.name) + ' · ' + esc(r[4]) + ' · $' + r[6].toLocaleString() + ' · starts ' + esc(r[7].split(' – ')[0]) + '</span>' + (r[9] ? '<em>' + esc(r[9]) + '</em>' + '<label class="vrl-pick"><select data-rl-pick><option>acme.com/compare</option><option>acme.com/compare/waverly</option></select></label>' : '') + '</div>'; }).join('') +
      '<h4 class="v-sub-h">Mojo checked</h4><ul class="vrl-checks"><li>' + I.check + 'UTMs and conversion tracking on every link</li><li>' + I.check + 'Spend fits the quarter’s budget and the $3,000 cost-per-opportunity limit</li><li>' + I.check + 'Skips customers and accounts with an open opportunity</li><li>' + I.check + 'Names follow your naming rule</li></ul><p class="vrl-note">Nothing changes in your ad accounts until you launch. You can pause any of them from its page.</p><div class="vrl-go"><button type="button" class="vt-btn primary" data-rl-go>Launch ' + rows.length + (rows.length === 1 ? ' campaign' : ' campaigns') + '</button><button type="button" class="vie-lnk" data-v-close2>Not yet</button></div></div>', function (el) {
      $('[data-v-close2]', el).addEventListener('click', closeDrawer);
      $('[data-rl-go]', el).addEventListener('click', function () { rows.forEach(function (r) { S.launched[r[1]] = TODAY; }); save(); closeDrawer(); render(); vToast('Launched ' + rows.length + (rows.length === 1 ? ' campaign' : ' campaigns') + '. First results show up tomorrow.', function () { rows.forEach(function (r) { delete S.launched[r[1]]; }); save(); render(); }); });
    });
  }
  function campaignBuild(q) {
    var rows = []; initiatives().forEach(function (i) { ((assetsFor(i.id).journey || {}).programs || []).forEach(function (p) { if (p.status !== 'live') rows.push([i, p]); }); });
    Object.keys(S.ideaAdded || {}).forEach(function (n) { var i = initiative(S.ideaAdded[n]), p = ideaProg(n); if (i && p) rows.unshift([i, p]); });
    var rdy = readyRows(), launched = READY.filter(function (r) { return (S.launched || {})[r[1]]; }), needN = rdy.filter(function (r) { return r[9]; }).length, goN = rdy.length - needN, spend = rdy.filter(function (r) { return !r[9]; }).reduce(function (a, r) { return a + r[6]; }, 0);
    var view = q.s || (rdy.length ? 'ready' : 'progress');
    var who = seatPerson('content');
    var h = '<div class="v-ns vnb">' + wsHead('Build', 'Campaigns being set up. Mojo drafts each piece and shows what’s ready and what it’s waiting on.');
    h += '<div class="vnb-ways">' + [['chan', 'Pick a channel', 'Ads, email, pages, chat or events'], ['copy', 'Copy one that worked', 'Mojo fills in the audience and dates'], ['say', 'Describe it', 'Say what you want in a sentence']].map(function (w) { return '<button type="button" class="vnb-way" data-nb-way="' + w[0] + '"><b>' + w[1] + '</b><small>' + w[2] + '</small></button>'; }).join('') + '</div>';
    h += '<div class="vrl-sum"><span>' + (needN ? '<b class="warn">' + needN + ' needs you</b> · ' : '') + '<b>' + goN + ' ready to launch</b> · $' + spend.toLocaleString() + ' ready to spend</span>' + (goN ? '<a href="#" data-rl-all>Review the launch plan →</a>' : '') + '</div>';
    h += '<nav class="v-subnav vrl-tabs" aria-label="Build views">' + [['ready', 'Ready to launch', rdy.length], ['progress', 'In progress', rows.length], ['launched', 'Recently launched', launched.length + 2]].map(function (t) { return '<a href="' + HOME + '#w/campaigns/build?s=' + t[0] + '"' + (view === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + ' <span>' + t[2] + '</span></a>'; }).join('') + '</nav>';
    if (view === 'ready') return h + (rdy.length ? '<div class="vrl-list">' + rdy.map(readyCard).join('') + '</div>' : '<p class="vie-empty">Nothing is waiting to launch. Campaigns land here once Mojo has checked tracking, budget and audience.</p>') + pointer([['Decide what to run next:', '#w/campaigns/plan', 'Plan'], ['Running now:', '#w/campaigns', 'Live']]) + '</div>';
    if (view === 'launched') return h + '<div class="vpl-recent">' + launched.map(function (r) { var i = initiative(r[0]); return '<div class="vpl-c"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><span><b>' + esc(r[1]) + '</b><small>' + esc(i.name) + ' · ' + esc(r[4]) + ' · launched today</small></span><span class="vpl-when">First results tomorrow</span></div>'; }).join('') + '<a class="vpl-c" href="' + campHref('healthcare', 'Surging account play') + '"><span class="v-nav-dot" style="background:' + hue('healthcare') + '"></span><span><b>Surging account play</b><small>Healthcare pipeline · Sales play · launched Dec 1</small></span><span class="vpl-when">14 meetings so far →</span></a><a class="vpl-c" href="' + campHref('healthcare', 'Denials nurture') + '"><span class="v-nav-dot" style="background:' + hue('healthcare') + '"></span><span><b>Denials nurture</b><small>Healthcare pipeline · Email nurture · launched Nov 24</small></span><span class="vpl-when">6% reply rate →</span></a></div>' + pointer([['How they’re doing:', '#w/campaigns/report', 'Results']]) + '</div>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">In progress <small>' + rows.length + ' campaigns</small></h3><div class="vnb-list">' + rows.map(function (r) {
      var i = r[0], p = r[1], st = buildState(p), done = st.filter(function (x) { return x[1]; }).length, next = st.filter(function (x) { return !x[1]; })[0];
      var c = chanBy(chanOf(p));
      return '<div class="vnb-r"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><button type="button" class="vnb-main" data-nb-open="' + esc(i.id) + '|' + esc(p.name) + '"><b>' + esc(p.name) + '</b><small>' + esc(i.name) + (c ? ' · ' + esc(c[1]) : '') + '</small></button>' +
        '<span class="vnb-steps" aria-label="' + done + ' of ' + st.length + ' ready">' + st.map(function (x) { return '<a href="' + stepGo(x[0], i, p).href + '" class="' + (x[1] ? 'ok' : '') + '" title="' + x[0] + (x[1] ? ' ready' : ' to do') + '"></a>'; }).join('') + '</span>' +
        (next ? (function () { var g = stepGo(next[0], i, p); return '<a class="vnb-next" href="' + g.href + '">Next: ' + esc(next[0].toLowerCase()) + ' · ' + (g.who ? av(g.who, 'xs') + esc(first(g.who.name)) : 'Mojo') + ' →</a>'; })() : '<span class="vnb-next">Ready to launch</span>') +
        '<button type="button" class="vie-lnk" data-nb-edit="' + esc(i.id) + '">Edit</button></div>';
    }).join('') + (rows.length ? '' : '<p class="vie-empty">Nothing is being built. Create a campaign and Mojo drafts it.</p>') + '</div></section>';
    return h + pointer([['Running now:', '#w/campaigns', 'Overview'], ['How they’re doing:', '#w/campaigns/report', 'Results']]) + '</div>';
  }
  function seatPerson(seat) { try { return people().filter(function (p) { return (p.seats || []).indexOf(seat) > -1; })[0]; } catch (e) { return null; } }
  function pickIniThen(view, arg) {
    var list = initiatives();
    openDrawerHtml('<div class="v-drawer-head"><div><h3>Which initiative is it for?</h3><p>Every campaign belongs to one, so its results roll up.</p></div><button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body vie"><div class="vie-copy">' + list.map(function (i) { return '<button type="button" class="vie-crow" data-nb-ini="' + esc(i.id) + '"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><span><b>' + esc(i.name) + '</b><small>' + esc(i.goal) + '</small></span></button>'; }).join('') + '</div></div>', function (el) {
      $$('[data-nb-ini]', el).forEach(function (b) { b.addEventListener('click', function () { IE = null; iniEditor(b.getAttribute('data-nb-ini'), view, arg); }); });
    });
  }
  function openDrawerHtml(html, wire) {
    closeDrawer();
    var el = document.createElement('aside'); el.className = 'v-drawer vie-drawer'; el.innerHTML = html;
    ($('.canvaspane') || document.body).appendChild(el);
    var x = $('[data-v-close]', el); if (x) x.addEventListener('click', closeDrawer);
    if (wire) wire(el);
  }
  function wireNativeTabs(root, q) {
    $$('[data-nb-new]', root).forEach(function (b) { b.addEventListener('click', function () { pickIniThen('add'); }); });
    $$('[data-nb-way]', root).forEach(function (b) { b.addEventListener('click', function () { pickIniThen('add', b.getAttribute('data-nb-way')); }); });
    $$('[data-nb-edit]', root).forEach(function (b) { b.addEventListener('click', function () { IE = null; iniEditor(b.getAttribute('data-nb-edit')); }); });
    $$('[data-nb-open]', root).forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-nb-open').split('|'); location.href = campHref(v[0], v[1]); }); });
    $$('[data-rl-all]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); launchDrawer(readyRows().filter(function (r) { return !r[9]; }).map(function (r) { return r[1]; })); }); });
    $$('[data-rl-one]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); launchDrawer([b.getAttribute('data-rl-one')]); }); });
    if ($('.vpl', root)) wirePlan(root);
    if (q && q.create && /#w\/campaigns\/build/.test(location.hash)) { history.replaceState(null, '', location.href.replace(/[?&]create=1/, '')); pickIniThen('add'); }
    wireAudBuild(root); wireNurture(root);
    $$('[data-cb-asset]', root).forEach(function (b) { b.addEventListener('click', function () { if (typeof openAsset === 'function') openAsset(b.getAttribute('data-cb-asset')); }); });
    $$('[data-cb-way]', root).forEach(function (b) { b.addEventListener('click', function () { var w = b.getAttribute('data-cb-way'); if (w === 'write' && typeof askChat === 'function') askChat('Write a first draft for '); else vToast(w === 'up' ? 'Drop files anywhere on this page. Mojo tags each one by initiative, audience and stage.' : 'Pick who it’s for in chat. Mojo writes the brief from the initiative.'); }); });
    $$('[data-aeo-pub]', root).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-aeo-pub'); S.aeoPub = S.aeoPub || {}; S.aeoPub[k] = 1; save(); render(); vToast('Sent to Sam to approve. It goes live on the site when he does.', function () { delete S.aeoPub[k]; save(); render(); }); }); });
  }
  var KIND_CI = { ad: 'page', email: 'mail', page: 'page', event: 'pin', doc: 'doc', video: 'page' };
  function contentBuild() {
    var rows = allAssets().filter(function (a) { return a.it.status !== 'live' && a.it.status !== 'done'; });
    var who = seatPerson('content');
    var h = '<div class="v-ns vnb">' + wsHead('Build', 'Content in the works. Mojo writes first drafts from your message and past winners; a person approves before anything reaches a buyer.');
    h += '<div class="vnb-ways">' + [['write', 'Write it with Mojo', 'Email, ad, page or one-pager from your message'], ['up', 'Bring what you have', 'Upload a deck, doc or design and Mojo tags it'], ['ask', 'Ask a teammate', 'Send a request with the brief already written']].map(function (w) { return '<button type="button" class="vnb-way" data-cb-way="' + w[0] + '"><b>' + w[1] + '</b><small>' + w[2] + '</small></button>'; }).join('') + '</div>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">In the works <small>' + rows.length + ' pieces</small></h3><div class="vnb-list">' + rows.map(function (a) {
      var st = a.it.status, lab = st === 'decision' ? 'Needs a decision' : st === 'planned' ? 'Planned' : st === 'building' ? 'Mojo is drafting' : 'Draft ready for review';
      return '<div class="vnb-r vncb-r"><span class="vchn-ic">' + CI[KIND_CI[a.it.kind] || 'doc'] + '</span><button type="button" class="vnb-main" data-cb-asset="' + a.key + '"><b>' + esc(a.it.name) + '</b><small>' + esc(a.i.name) + ' · ' + esc(a.it.stat || a.it.kind) + '</small></button><span class="vncb-st ' + st + '">' + lab + '</span><span class="vnb-next">' + (who ? esc(first(who.name)) + ' owns it' : '') + '</span></div>';
    }).join('') + '</div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Forms <small>Smart forms that don’t ask what Mojo already knows</small></h3><div class="vnb-list">' + [['Demo request form', 'On 4 pages · 3.8% fill rate'], ['Webinar registration', '41 registered for Jan 14'], ['Denials guide download', '212 downloads this quarter']].map(function (f) { return '<div class="vnb-r vncb-r"><span class="vchn-ic">' + CI.doc + '</span><a class="vnb-main" href="' + HOME + '#w/content/build?f=' + slugify(f[0]) + '"><b>' + esc(f[0]) + '</b><small>' + esc(f[1]) + '</small></a><span class="vncb-st live">Live</span><span class="vnb-next">Smart fields on</span></div>'; }).join('') + '</div></section>';
    return h + pointer([['Everything that’s live:', '#w/content', 'Overview'], ['What’s working:', '#w/content/results', 'Results']]) + '</div>';
  }
  /* Audiences */
  function audRows() { var rows = [], ren = S.audRen || {}; (S.newAud || []).forEach(function (x) { var i = initiative(x.ini); if (i) rows.push([i, x.l]); }); initiatives().forEach(function (i) { ((assetsFor(i.id).audiences || {}).lists || []).forEach(function (l) { if (ren[l[0]]) { l = l.slice(); AUD_RES[ren[l[0]]] = AUD_RES[l[0]]; AUD_COV[ren[l[0]]] = AUD_COV[l[0]]; l[0] = ren[l[0]]; } rows.push([i, l]); }); }); return rows; }
  var AUD_COV = { 'Mid-market healthcare ICP': [3, 4, 'VP of Payments'], 'Revenue-cycle buying group': [2, 3, 'CIO'], 'Tier 1 executives': [1, 3, 'CFO'], 'Surging this week': [3, 4, 'Procurement'] };
  function audScope(q, k) {
    var a = q && q.n ? audByslug(q.n) : null; if (!a) return '';
    var l = a[1], r = AUD_RES[l[0]];
    if (k === 'build') return '<div class="vas"><b>Changing who’s in ' + esc(l[0]) + '</b><span>Today: ' + esc(l[6] || AUD_RULE[(l[1] || '').split(' · ')[0]] || 'accounts that match your rules') + '. Mojo shows the new count before anything changes, and campaigns using it update only after you confirm.</span></div>';
    return '<div class="vas"><b>' + esc(l[0]) + '</b><span>' + (r ? r[1] + '% booked a meeting, ' + r[2] + ' opportunities at $' + r[4].toLocaleString() + ' each. It’s highlighted below next to your other audiences.' : 'Too early to judge. ' + esc(l[7] || '') + '.') + '</span></div>';
  }
  function audByslug(sl) { return audRows().filter(function (r) { return slugify(r[1][0]) === sl; })[0] || null; }
  function audHref(name) { return HOME + '#w/audiences/list?n=' + slugify(name); }
  var AUD_RULE = { 'Base list': 'Companies that match your ICP: healthcare providers, 200 to 2,000 employees, in the US', 'Intent': 'ICP accounts researching your topics more than usual in the last 7 days', 'Roles': 'People in finance and revenue-cycle roles at your ICP accounts', 'Website': 'Accounts that visited your pricing page in the last 30 days', 'Event': 'Everyone who registered for the January webinar', 'Named': 'A list your AEs picked by hand' };
  function audienceDetail(slug) {
    var all = audRows(), row = all.filter(function (r) { return slugify(r[1][0]) === slug; })[0] || all[0];
    var i = row[0], l = row[1], cv = AUD_COV[l[0]] || [3, 4, 'Procurement'], r = AUD_RES[l[0]], kind = (l[1] || '').split(' · ')[0];
    crumb3(i.id, '#w/audiences', 'Audiences', l[0]);
    var roles = ['CFO', 'VP Revenue Cycle', 'Director of Patient Access', cv[2]].slice(0, cv[1] - 1).concat([cv[2]]).filter(function (x, k, a) { return a.indexOf(x) === k; });
    while (roles.length < cv[1]) roles.splice(roles.length - 1, 0, ['CIO', 'Controller', 'VP Finance'][roles.length % 3]);
    var accs = acctAll().filter(function (a) { return a.inis.indexOf(i.id) > -1; }); if (accs.length < 8) accs = accs.concat(acctAll().filter(function (a) { return accs.indexOf(a) < 0; })).slice(0, 8);
    if (l[8]) accs = l[8].map(acctBy).filter(Boolean);
    accs = accs.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, 8);
    var n = +l[2] || accs.length, read = r ? (r[1] >= 25 ? 'This is one of your best lists: ' + r[1] + '% of accounts booked a meeting. Keep it fed and give it more budget before widening it.' : r[1] >= 9 ? 'This list produces, but slowly. ' + r[1] + '% booked a meeting. Filling the missing ' + cv[2] + ' role is the fastest way to lift it.' : 'This list is broad and low yield: ' + r[1] + '% booked a meeting. Narrow it to accounts showing intent before spending more on it.') : 'Too early to judge. ' + esc(l[7] || '') + '. Mojo will tell you whether it’s working once there are two weeks of results.';
    var h = '<div class="v-ns vad"><header class="vad-h"><div><span class="vad-k"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span>' + esc(kind) + ' · <a href="' + HOME + '#i/' + i.id + '">' + esc(i.name) + '</a></span><h2 class="vad-title"><span contenteditable="true" spellcheck="false" data-ad-name="' + esc(l[0]) + '" aria-label="Audience name">' + esc(l[0]) + '</span><button type="button" class="vad-ren" data-ad-ren aria-label="Rename">' + I.pencil2 + '</button></h2><p>' + read + '</p></div><a class="vt-btn vad-edit" href="' + HOME + '#w/audiences/build?n=' + slugify(l[0]) + '">Change who’s in it</a></header>';
    h += (row.saved ? '' : '') + '<div class="vna-kpis">' + [[n.toLocaleString(), 'accounts'], [esc(l[3] || ''), 'in the list'], [cv[0] + ' of ' + cv[1], 'buying-group roles active'], [esc(l[7] || '—'), 'so far']].map(function (k) { return '<div><b>' + k[0] + '</b><span>' + k[1] + '</span></div>'; }).join('') + '</div>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Who’s in it <small>' + esc(l[5] || '') + '</small></h3><p class="vad-rule">' + esc(l[6] || AUD_RULE[kind] || 'Accounts that match the rules you set') + '.</p>' + srcLine(['demandbase', 'salesforce']) + '</section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Buying group <small>Who Mojo can reach at these accounts</small></h3><div class="vad-roles">' + roles.map(function (ro, k) { var on = ro !== cv[2] || cv[0] >= cv[1]; return '<div class="vad-role' + (on ? '' : ' miss') + '"><i></i><b>' + esc(ro) + '</b><span>' + (on ? (40 + (hsh(ro) % 160)) + ' contacts, ' + (20 + hsh(ro) % 50) + '% engaged' : 'No one engaged yet') + '</span>' + (on ? '' : '<button type="button" class="vie-lnk" data-ad-find="' + esc(ro) + '">Find ' + esc(ro) + ' contacts →</button>') + '</div>'; }).join('') + '</div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Accounts <small>' + (accs.length >= n ? 'All ' + n + ', by Mojo score' : 'Top ' + accs.length + ' of ' + n.toLocaleString() + ' by Mojo score') + '</small><a href="' + HOME + '#w/audiences/accounts?from=' + i.id + '">Segment this list →</a></h3><div class="vad-acc">' + accs.map(function (a) { return '<a class="vad-ar" href="' + acctHref(a.name) + '"><span class="vad-an">' + acctLogo(a) + '<b>' + esc(a.name) + '</b></span><span class="vad-st">' + esc(a.stage) + '</span><span class="vad-tr ' + a.trend + '">' + (a.trend === 'up' ? 'Heating up' : a.trend === 'cooling' ? 'Going cold' : 'Steady') + '</span><span class="vad-ae">' + esc(a.ae.name || a.ae) + '</span><em>' + a.score + '</em></a>'; }).join('') + '</div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Used by <small>Campaigns reaching this list</small></h3><div class="vad-use">' + String(l[4] || 'Every campaign').split(/ · | \+ /).map(function (c) { var pg = ((assetsFor(i.id).journey || {}).programs || []).filter(function (x) { return x.name.toLowerCase().indexOf(c.toLowerCase()) > -1 || c.toLowerCase().indexOf(x.name.toLowerCase()) > -1; })[0]; return '<a href="' + (pg ? campHref(i.id, pg.name) : HOME + '#w/campaigns?from=' + i.id) + '">' + esc(c) + ' →</a>'; }).join('') + '</div>' + (r ? '<div class="vad-fun">' + [['Reached', 100], ['Engaged', r[0]], ['Booked a meeting', r[1]]].map(function (f) { return '<div><span>' + f[0] + '</span><span class="var2-m"><i style="width:' + f[1] + '%"></i></span><em>' + f[1] + '%</em></div>'; }).join('') + '<p>' + r[2] + ' opportunities at $' + r[4].toLocaleString() + ' each. <a href="' + HOME + '#w/audiences/results">Compare with your other audiences →</a></p></div>' : '') + '</section>';
    h += salesPath(l[8] ? l[8].map(acctBy).filter(Boolean) : acctsFor(i.id, l[0]), { iid: i.id, rows: 5, counts: (function () { var om = String(l[7] || '').match(/(\d+)\s*opps?/), O = om ? +om[1] : r ? Math.round(n * r[1] / 100 * .8) : Math.round(n * .04); return pathCounts(n, O, r ? Math.round(n * r[0] / 100) : 0); })() });
    return h + '</div>';
  }
  I.pencil2 = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
  function wireAudDetail(root) {
    var nm = $('[data-ad-name]', root), rb = $('[data-ad-ren]', root);
    if (nm) {
      if (rb) rb.addEventListener('click', function () { nm.focus(); var r = document.createRange(); r.selectNodeContents(nm); var sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); });
      nm.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); nm.blur(); } if (e.key === 'Escape') { nm.textContent = nm.getAttribute('data-ad-name'); nm.blur(); } });
      nm.addEventListener('blur', function () { var old = nm.getAttribute('data-ad-name'), v = nm.textContent.trim(); if (!v || v === old) { nm.textContent = old; return; } S.audRen = S.audRen || {}; S.audRen[old] = v; (S.newAud || []).forEach(function (x) { if (x.l[0] === old) x.l[0] = v; }); save(); location.replace(HOME + '#w/audiences/list?n=' + slugify(v)); vToast('Renamed to “' + esc(v) + '”. Campaigns using it keep working.', function () { delete S.audRen[old]; (S.newAud || []).forEach(function (x) { if (x.l[0] === v) x.l[0] = old; }); save(); location.replace(HOME + '#w/audiences/list?n=' + slugify(old)); }); });
    } $$('[data-ad-find]', root).forEach(function (b) { b.addEventListener('click', function () { var ro = b.getAttribute('data-ad-find'); b.outerHTML = '<span class="vad-pend">Mojo found 23 ' + esc(ro) + ' contacts. They’re waiting for your OK in the <a href="' + HOME + '#feed">Feed</a>.</span>'; }); }); }

  /* ---------- Audiences: semantic zoom. Segments → the accounts in one → the buying group at one account. ---------- */
  function segAccts(row) {
    var i = row[0], l = row[1];
    if (l[8]) return l[8].map(acctBy).filter(Boolean);
    var accs = acctAll().filter(function (a) { return a.inis.indexOf(i.id) > -1; });
    var n = Math.max(3, Math.min(9, +l[2] || 9)), k0 = hsh(l[0]) % Math.max(1, accs.length);
    if (/Intent|Surging|Website/.test(l[1] + l[0])) accs = accs.filter(function (a) { return a.surging; });
    else if (!/Base list|Roles/.test(l[1])) accs = accs.slice(k0).concat(accs.slice(0, k0));
    return accs.slice(0, n).sort(function (a, b) { return b.score - a.score; });
  }
  var AZ_LVL = { hot: 'Active this week', warm: 'Engaged', cold: 'Not engaged yet' };
  function audZoom() {
    var st = S.az = S.az || { z: 0 }, rows = audRows();
    var row = st.z >= 1 ? audByslug(st.seg) || rows[0] : null, acc = st.z >= 2 ? acctBy(st.acct) : null;
    if (st.z >= 2 && !acc) st.z = 1;
    var LV = [['All audiences', 0], [row ? row[1][0] : 'An audience', 1], [acc ? acc.name : 'An account', 2]];
    var h = '<div class="vtz-zoom vaz-zoom"><span>Zoom</span>' + LV.map(function (l, k) { return (k ? '<i>›</i>' : '') + '<button type="button" data-az-z="' + l[1] + '" class="' + (st.z === l[1] ? 'on' : '') + (l[1] > st.z ? ' ahead' : '') + '"' + (l[1] > st.z ? ' disabled' : '') + '>' + esc(l[0]) + '</button>'; }).join('') + '<small>' + ['Click an audience to see the accounts in it.', 'Click an account to see its buying group.', 'Who Mojo is reaching here, who’s missing, and what happens next.'][st.z] + '</small></div>';
    if (st.z === 0) {
      var by = {}; rows.forEach(function (r) { (by[r[0].id] = by[r[0].id] || []).push(r); });
      h += '<div class="vaz vaz-0">' + Object.keys(by).map(function (iid) { var i = initiative(iid); return '<div class="vaz-grp"><span class="vaz-gh"><span class="v-nav-dot" style="background:' + hue(iid) + '"></span>' + esc(i.name) + '</span><div class="vaz-segs">' + by[iid].map(function (r) {
        var l = r[1], ac = segAccts(r), cv = AUD_COV[l[0]], hot = ac.filter(function (a) { return a.surging; }).length;
        return '<button type="button" class="vaz-seg" data-az-seg="' + slugify(l[0]) + '"><b>' + esc(l[0]) + '</b><small>' + esc((l[1] || '').split(' · ')[0]) + '</small><span class="vaz-n">' + (+l[2] || ac.length).toLocaleString() + '<em>accounts</em></span><span class="vaz-dots">' + ac.slice(0, 9).map(function (a) { return '<i class="s-' + slugify(a.stage) + '" title="' + esc(a.name + ' · ' + a.stage) + '"></i>'; }).join('') + '</span><span class="vaz-meta">' + (cv ? cv[0] + ' of ' + cv[1] + ' buying-group roles active' : esc(l[7] || '')) + '</span></button>';
      }).join('') + '</div></div>'; }).join('') + '</div>';
      return h;
    }
    if (st.z === 1) {
      var ac1 = segAccts(row), l1 = row[1];
      h += '<div class="vaz vaz-1"><div class="vaz-head"><div><b>' + esc(l1[0]) + '</b><small>' + esc(l1[6] || AUD_RULE[(l1[1] || '').split(' · ')[0]] || '') + '</small></div><a href="' + audHref(l1[0]) + '">Open the audience →</a></div><div class="vaz-accts">' + ac1.map(function (a) {
        return '<button type="button" class="vaz-acc" data-az-acct="' + a.slug + '">' + acctLogo(a) + '<span class="vaz-an"><b>' + esc(a.name) + '</b>' + stagePill(a.stage) + '</span><span class="vaz-bg">' + a.people.map(function (p) { return '<i class="l-' + p.lvl + '" title="' + esc(p.role + ': ' + AZ_LVL[p.lvl]) + '"></i>'; }).join('') + '<small>' + esc(a.engaged) + ' in the buying group active</small></span><span class="vaz-why">' + esc(a.why) + '</span></button>';
      }).join('') + '</div><p class="vtz-key"><span><i class="vaz-k l-hot"></i>Active this week</span><span><i class="vaz-k l-warm"></i>Engaged</span><span><i class="vaz-k l-cold"></i>Not engaged yet</span></p></div>';
      return h;
    }
    var miss = a2miss(acc), st2 = handState(acc);
    h += '<div class="vaz vaz-2"><div class="vaz-head"><div class="vaz-ah">' + acctLogo(acc) + '<div><b>' + esc(acc.name) + '</b><small>' + stagePill(acc.stage) + ' Score ' + acc.score + ' · AE ' + esc(acc.ae) + '</small></div></div><a href="' + HOME + '#acct/' + acc.slug + '">Open the account →</a></div>';
    h += '<div class="vaz-people">' + acc.people.map(function (p) { return '<div class="vaz-p l-' + p.lvl + '"><span class="vaz-pi">' + esc(p.name.split(' ').map(function (w) { return w[0]; }).join('')) + '</span><div><b>' + esc(p.name) + '</b><small>' + esc(p.role) + '</small><em>' + AZ_LVL[p.lvl] + (p.saw && p.saw.length ? ' · saw ' + esc(p.saw.slice(0, 2).map(function (x) { return x.t; }).join(' and ')) : '') + '</em><p><span>Next from Mojo</span>' + esc(p.step[0]) + ': ' + esc(p.step[1]) + '</p></div></div>'; }).join('') + (miss ? '<div class="vaz-p miss"><span class="vaz-pi">?</span><div><b>No ' + esc(miss) + ' yet</b><small>Missing from the buying group</small><p><span>Next from Mojo</span>Find the ' + esc(miss) + ' in Demandbase and add them, with your OK.</p></div></div>' : '') + '</div>';
    var nx = acc.stage === 'Sales-ready' && st2 === 'waiting' ? 'It’s ready for sales. Send it to ' + esc(first(acc.ae)) + ' with this buying group and the talking points.' : acc.stage === 'Opportunity' ? esc(first(acc.ae)) + ' has it as an open opportunity. Mojo keeps the rest of the buying group warm.' : 'Mojo keeps warming the people who aren’t active yet, and tells ' + esc(first(acc.ae)) + ' when the account is ready.';
    h += mojoBrief(nx, acc.stage === 'Sales-ready' && st2 === 'waiting' ? '<a href="' + HOME + '#w/ops/routing">Send it from Lead routing →</a>' : '<a href="' + HOME + '#acct/' + acc.slug + '">See its full history →</a>') + '</div>';
    return h;
  }
  function a2miss(a) { var have = a.people.map(function (p) { return p.role; }).join(' '); return ['CFO', 'CIO', 'Procurement'].filter(function (r) { return have.indexOf(r) < 0; })[0] || ''; }
  function wireAudZoom(root) {
    var box = $('[data-az-root]', root); if (!box) return;
    var go = function (dir) { save(); box.innerHTML = audZoom(); var v = $('.vaz', box); if (v) v.classList.add(dir > 0 ? 'vtz-in' : 'vtz-out'); };
    box.addEventListener('click', function (e) {
      var st = S.az, b;
      if ((b = e.target.closest('[data-az-seg]'))) { st.seg = b.getAttribute('data-az-seg'); st.z = 1; return go(1); }
      if ((b = e.target.closest('[data-az-acct]'))) { st.acct = b.getAttribute('data-az-acct'); st.z = 2; return go(1); }
      if ((b = e.target.closest('[data-az-z]'))) { var z = +b.getAttribute('data-az-z'); if (z < st.z) { st.z = z; go(-1); } }
    });
  }
  function audienceOverview() {
    var rows = audRows(), tot = 0, surg = 0;
    rows.forEach(function (r) { if (/Base list|Named/.test(r[1][1])) tot += +r[1][2] || 0; if (/Intent/.test(r[1][1])) surg += +r[1][2] || 0; });
    var h = '<div class="v-ns vna">' + wsHead('Audiences', 'Every list your campaigns use, who’s in it, and whether the right people are there.');
    h += '<div class="vna-kpis">' + [[tot.toLocaleString(), 'target accounts'], [surg, 'surging this week'], ['1,900', 'buying-group contacts'], ['78%', 'match on LinkedIn']].map(function (k) { return '<div><b>' + k[0] + '</b><span>' + k[1] + '</span></div>'; }).join('') + '</div>';
    h += nextUp('audiences');
    h += '<div data-az-root>' + audZoom() + '</div>';
    h += '<details class="vaz-all"><summary>Every audience as a table</summary>' + '<section class="vpp-card"><h3 class="v-sub-h">Your audiences <small>Grouped by initiative</small><a href="' + HOME + '#w/audiences/build">Build one →</a></h3><div class="vna-t"><div class="vna-r vna-h"><span>Audience</span><span>Accounts</span><span>Buying group</span><span>Used by</span><span>Freshness</span><span>So far</span></div>' + rows.map(function (r) {
      var i = r[0], l = r[1], cv = AUD_COV[l[0]];
      return '<a class="vna-r vna-go" href="' + audHref(l[0]) + '"><span class="vna-n"><span class="v-nav-dot" style="background:' + hue(i.id) + '"></span><span><b>' + esc(l[0]) + '</b><small>' + esc(l[1]) + ' · ' + esc(i.name) + '</small></span></span><span class="vna-num">' + Number(l[2]).toLocaleString() + '<small>' + esc(l[3]) + '</small></span><span class="vna-cov">' + (cv ? '<span class="vna-dots">' + Array.apply(null, Array(cv[1])).map(function (x, k) { return '<i class="' + (k < cv[0] ? 'on' : '') + '"></i>'; }).join('') + '</span><small>' + cv[0] + ' of ' + cv[1] + ' roles active' + (cv[0] < cv[1] ? ', no ' + esc(cv[2]) : '') + '</small>' : '<small>—</small>') + '</span><span class="vna-use">' + esc(l[4]) + '</span><span class="vna-fr">' + esc(l[5]) + '</span><span class="vna-res">' + esc(l[7] || '') + '</span></a>';
    }).join('') + '</div></section>' + '</details>';
    return h + pointer([['Every target account:', '#w/audiences/accounts', 'Accounts'], ['What each audience produced:', '#w/audiences/results', 'Results']]) + '</div>';
  }
  var AB = { base: [['icp', 'match your healthcare ICP'], ['t1', 'are on the Tier 1 list'], ['all', 'are in your CRM']], size: [['mm', '200–2,000 employees'], ['ent', '2,000+ employees'], ['any', 'any size']], sig: [['den', 'researching claim denials'], ['price', 'on your pricing page'], ['comp', 'comparing you with a competitor'], ['quiet', 'going quiet']], when: [['14', '14 days'], ['30', '30 days'], ['90', '90 days']], who: [['rc', 'CFO and VP Revenue Cycle'], ['all', 'whole buying group'], ['ex', 'executives only']] };
  function audienceBuild() {
    var b = S.ab = S.ab || { base: 'icp', size: 'mm', sig: 'den', when: '14', who: 'rc' };
    var sel = function (k) { return '<select class="vst-v vab-s" data-ab="' + k + '" aria-label="' + k + '">' + AB[k].map(function (o) { return '<option value="' + o[0] + '"' + (b[k] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
    var base = { icp: 212, t1: 40, all: 2560 }[b.base], f = { mm: 1, ent: .45, any: 1.6 }[b.size] * { den: .18, price: .13, comp: .09, quiet: .3 }[b.sig] * { 14: 1, 30: 1.6, 90: 2.6 }[b.when];
    var n = Math.max(3, Math.round(base * f)), ppl = Math.round(n * { rc: 2.1, all: 5.4, ex: 1.3 }[b.who]);
    var sample = acctAll().slice(0, 5);
    var h = '<div class="v-ns vab">' + wsHead('Build an audience', 'Say who you want. Mojo finds them across your CRM, Demandbase and your website, then keeps the list fresh.');
    if (S.abAdv) { h += abFilters(); return h + '</div>'; }
    h += '<div class="vst vab-sent"><p>Accounts that ' + sel('base') + ', with ' + sel('size') + ', that are ' + sel('sig') + ' in the last ' + sel('when') + '. Reach their ' + sel('who') + '.</p></div><p class="vab-more">Need more conditions, OR groups or exclusions? <button type="button" class="vie-lnk" data-ab-adv>Build it with filters →</button> <span>or</span> <button type="button" class="vie-lnk" data-ab-csv>upload a list</button></p>';
    h += '<div class="vab-grid"><section class="vpp-card vab-est"><h3 class="v-sub-h">Who that is today</h3><div class="vab-big"><div><b>' + n + '</b><span>accounts</span></div><div><b>' + ppl.toLocaleString() + '</b><span>people</span></div><div><b>' + Math.min(92, 60 + n % 30) + '%</b><span>match on LinkedIn</span></div></div><ul class="vab-acc">' + sample.map(function (a) { return '<li><a class="vab-al" href="' + HOME + '#acct/' + a.slug + '">' + acctLogo(a) + '<span><b>' + esc(a.name) + '</b><small>' + esc(a.why) + '</small></span></a></li>'; }).join('') + '</ul></section>' +
      '<section class="vpp-card vab-side"><h3 class="v-sub-h">How it stays fresh</h3><p>Mojo re-checks the list every morning. Accounts that stop matching drop off. New ones are added, and the campaigns using the list pick them up.</p><h3 class="v-sub-h">Where it can run</h3><p>Demandbase Ads, LinkedIn, Google Customer Match, email, and as a signal in Routines.</p><div class="vab-act"><button type="button" class="vt-btn primary" data-ab-save>Save audience</button><button type="button" class="vie-obtn" data-ab-use>Use in a campaign</button></div></section></div>';
    return h + '</div>';
  }
  var ABF_FIELDS = ['Industry', 'Employees', 'Country', 'Intent topic', 'Engagement score', 'Pricing page visits', 'Uses technology', 'Buying-group role', 'Open opportunity', 'Current customer', 'Competitor', 'In Salesforce list'];
  var ABF0 = { inc: [['Industry', 'is', 'Healthcare providers'], ['Employees', 'between', '200 and 2,000'], ['Country', 'is one of', 'United States, Canada'], ['Intent topic', 'includes', 'claim denials, in the last 14 days'], ['Uses technology', 'includes', 'Epic or Cerner']], or: [['Pricing page visits', 'at least', '2, in the last 14 days']], not: [['Open opportunity', 'is', 'true'], ['Current customer', 'is', 'true'], ['Competitor', 'is', 'true']] };
  function abFilters() {
    var F = S.abF = S.abF || JSON.parse(JSON.stringify(ABF0));
    var n = Math.max(4, 212 - F.inc.length * 34 + F.or.length * 9 - F.not.length * 2), ppl = Math.round(n * 2.4);
    var grp = function (k, title, sub) { return '<div class="vabf-g"><div class="vabf-gh"><b>' + title + '</b><small>' + sub + '</small></div>' + F[k].map(function (r, i) { return '<div class="vabf-r"><select data-abf="' + k + ':' + i + ':0">' + ABF_FIELDS.map(function (f) { return '<option' + (f === r[0] ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select><select data-abf="' + k + ':' + i + ':1">' + ['is', 'is one of', 'includes', 'between', 'at least', 'is not'].map(function (o) { return '<option' + (o === r[1] ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select><input value="' + esc(r[2]) + '" data-abf="' + k + ':' + i + ':2"><button type="button" class="vie-x" data-abf-del="' + k + ':' + i + '" aria-label="Remove">×</button></div>'; }).join('') + '<button type="button" class="vie-lnk vabf-add" data-abf-add="' + k + '">+ Add a condition</button></div>'; };
    var h = '<div class="vabf"><div class="vabf-main">' + grp('inc', 'Include accounts where', 'All of these are true') + '<div class="vabf-or">OR</div>' + grp('or', 'Also include accounts where', 'Any of these is true') + grp('not', 'Never include', 'Mojo leaves these out everywhere') + '</div>';
    h += '<aside class="vpp-card vabf-side"><h3 class="v-sub-h">Who that is today</h3><div class="vab-big vabf-big"><div><b>' + n + '</b><span>accounts</span></div><div><b>' + ppl + '</b><span>people</span></div></div><p class="vabf-plain"><b>In plain words:</b> ' + esc(F.inc.map(function (r) { return r[0].toLowerCase() + ' ' + r[1] + ' ' + r[2]; }).join(', ')) + (F.or.length ? '; plus anyone where ' + esc(F.or.map(function (r) { return r[0].toLowerCase() + ' ' + r[1] + ' ' + r[2]; }).join(' or ')) : '') + '. Never ' + esc(F.not.map(function (r) { return r[0].toLowerCase() + 's'; }).join(', ').replace('opportunitys', 'opportunities')) + '.</p><div class="vab-act"><button type="button" class="vt-btn primary" data-ab-save>Save audience</button><button type="button" class="vie-lnk" data-ab-simple>Back to the simple version</button></div></aside></div>';
    return h;
  }
  function wireAudBuild(root) {
    var adv = $('[data-ab-adv]', root); if (adv) adv.addEventListener('click', function () { S.abAdv = 1; save(); render(); });
    var sim = $('[data-ab-simple]', root); if (sim) sim.addEventListener('click', function () { S.abAdv = 0; save(); render(); });
    var csv = $('[data-ab-csv]', root); if (csv) csv.addEventListener('click', function () { vToast('Drop a CSV of companies or emails. Mojo matches them to accounts and shows what it couldn’t match.'); });
    $$('[data-abf]', root).forEach(function (el) { el.addEventListener('change', function () { var v = el.getAttribute('data-abf').split(':'); S.abF[v[0]][+v[1]][+v[2]] = el.value; save(); render(); }); });
    $$('[data-abf-del]', root).forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-abf-del').split(':'); S.abF[v[0]].splice(+v[1], 1); save(); render(); }); });
    $$('[data-abf-add]', root).forEach(function (b) { b.addEventListener('click', function () { S.abF[b.getAttribute('data-abf-add')].push(['Buying-group role', 'includes', 'CFO']); save(); render(); }); });
    $$('[data-ab]', root).forEach(function (s) { s.addEventListener('change', function () { S.ab[s.getAttribute('data-ab')] = s.value; save(); render(); }); });
    var sv = $('[data-ab-save]', root); if (sv) sv.addEventListener('click', function () { vToast('Saved. Mojo will keep it fresh every morning.', function () {}); });
    var us = $('[data-ab-use]', root); if (us) us.addEventListener('click', function () { pickIniThen('add'); });
  }
  /* AEO */
  var AEO_ST = { cited: ['Cites you', 'ok'], mentioned: ['Mentions you', 'mid'], competitor: ['Competitor first', 'bad'], missing: ['Not there', 'bad'] };
  function aeoOverview() {
    var a = (assetsFor('answers').aeo || {}), qs = a.questions || [];
    var h = '<div class="v-ns vnae">' + wsHead('Buyer questions', 'What ChatGPT, Perplexity and Gemini say when buyers ask about your category. Open a question to see the answers and Mojo’s fix.');
    h += '<div class="vna-kpis">' + [[(a.share || 22) + '%', 'of answers name you'], [(a.target || 40) + '%', 'goal by Mar 31'], ['1,840', 'visits from AI answers'], ['4.1%', 'of those convert']].map(function (k) { return '<div><b>' + k[0] + '</b><span>' + k[1] + '</span></div>'; }).join('') + '</div>';
    var EN = ['chatgpt', 'perplexity', 'gemini'], cit = qs.filter(function (x) { return EN.every(function (e) { return x[1][e] === 'cited' || x[1][e] === 'mentioned'; }); }).length, gap = qs.length - cit, fixN = AEO_FIX.filter(function (f) { return !(S.aeoPub || {})[f[0]]; }).length;
    h += mojoBrief('This morning Mojo asked ChatGPT, Perplexity and Gemini <b>' + qs.length + ' questions</b> your buyers ask. You show up on all three for <b>' + cit + '</b>; on <b>' + gap + '</b> a competitor comes first or you’re missing. Mojo drafted <b>' + fixN + ' page fixes</b> to close those gaps.', fixN ? '<a href="' + HOME + '#w/aeo/build">Review ' + fixN + ' fixes →</a>' : '');
    if (qs.length > 6) h += facetBar([{ k: 'gap', label: 'Where', opts: [['chatgpt', 'Missing on ChatGPT'], ['perplexity', 'Missing on Perplexity'], ['gemini', 'Missing on Gemini']] }, { k: 'st', label: 'Status', opts: [['gap', 'Needs work'], ['ok', 'Showing up']] }]);
    h += '<section class="vpp-card"><h3 class="v-sub-h">Questions buyers ask <small>Checked every morning. Open one to see the answers and the fix.</small></h3><div class="vnae-t"><div class="vnae-r vna-h"><span>Question</span><span>ChatGPT</span><span>Perplexity</span><span>Gemini</span></div>' + qs.map(function (x) {
      var miss = EN.filter(function (e) { return x[1][e] === 'competitor' || x[1][e] === 'missing'; });
      return '<a class="vnae-r vnae-go" href="' + aeoQHref('answers', x[0]) + '" data-fx-row data-f-gap="' + miss.join(' ') + '" data-f-st="' + (miss.length ? 'gap' : 'ok') + '"><b>' + esc(x[0]) + '</b>' + EN.map(function (e) { var s = AEO_ST[x[1][e]] || ['—', '']; return '<span class="vnae-s ' + s[1] + '">' + s[0] + '</span>'; }).join('') + '</a>';
    }).join('') + '<p class="vie-empty" data-fx-empty hidden>No questions match.</p></div></section>';
    return h + pointer([['Fixes ready to publish:', '#w/aeo/build', 'Build'], ['Share over time:', '#w/aeo/results', 'Results']]) + '</div>';
  }
  var AEO_FIX = [['faq', 'Healthcare ABM FAQ', '/healthcare', 'Adds 6 plain answers, drafted from 9 sales calls', 'Best denial management software'], ['price', 'Pricing page', '/pricing', 'Adds a “How pricing works” section in plain numbers', 'Denial management software pricing'], ['cmp', 'Comparison page', '/compare', 'A fair side-by-side, which AI answers quote often', 'Best denial management software'], ['intent', 'Denials guide', '/guides/reduce-denials', 'Updates 2023 denial-rate stats and adds a summary up top', 'How to reduce claim denials']];
  function aeoBuild() {
    var pub = S.aeoPub || {};
    var h = '<div class="v-ns vnae">' + wsHead('Build', 'Page changes that get you into AI answers. Mojo drafts each one; your content owner approves before it goes live.');
    h += '<section class="vpp-card"><h3 class="v-sub-h">Ready to publish <small>' + AEO_FIX.filter(function (f) { return !pub[f[0]]; }).length + ' drafts</small></h3><div class="vnb-list">' + AEO_FIX.map(function (f) {
      return '<div class="vnb-r vnae-f"><span class="vchn-ic">' + CI.page + '</span><span class="vnb-main"><b>' + esc(f[1]) + ' <small class="vnae-url">' + esc(f[2]) + '</small></b><small>' + esc(f[3]) + '</small></span><span class="vnae-q">Fixes “' + esc(f[4]) + '”</span>' + (pub[f[0]] ? '<span class="vnx-done">' + I.check + 'With Sam to approve</span>' : '<button type="button" class="vnx-go" data-aeo-pub="' + f[0] + '">Send to publish</button>') + '</div>';
    }).join('') + '</div></section>';
    return h + '</div>';
  }
  /* ---------- Marketing ops: data, sync, stages, scoring, email health, consent, audit ---------- */
  var OPS_SYNC = [
    ['salesforce', 'Salesforce', 'salesforce.png', '2 min ago', '41,208 leads, contacts and accounts', ['12 leads didn’t sync: Company is empty', 'Fill it from their email domain', 'fill']],
    ['marketo', 'Marketo', 'marketo-mono.svg', '6 min ago', '9,800 people, 14 campaigns', null],
    ['demandbase', 'Demandbase', 'demandbase.png', '12 min ago', '2,560 accounts, intent daily', null],
    ['linkedin', 'LinkedIn', 'linkedin.png', '1 hour ago', '5 audiences, 78% matched', ['Match rate dropped from 84%', 'Add the 214 missing company pages', 'li']],
    ['google', 'Google Ads', 'google-ads.svg', '1 hour ago', '2 Customer Match lists', null]
  ];
  var OPS_STAGE = [
    ['Aware', 'an account', [['sees', ['2 ads', '3 ads', '5 ads']], ['or visits', ['any page', 'a product page']]], 2140],
    ['Engaged', 'an account', [['has', ['2 people', '3 people', '1 person']], ['interacting within', ['14 days', '30 days', '7 days']]], 980],
    ['Sales-ready', 'an account', [['scores', ['80+', '70+', '90+']], ['with someone from', ['finance', 'the buying group', 'any role']]], 61],
    ['Meeting', 'Salesforce', [['logs', ['a first meeting']]], 52],
    ['Opportunity', 'Salesforce', [['opens', ['an opportunity']]], 41]
  ];
  var OPS_SCORE = [['Visits the pricing page', 20], ['Asks for a demo', 40], ['Researching your topics (intent)', 15], ['Someone in a buying-group role engages', 10], ['Opens or clicks an email', 3], ['Goes quiet for 30 days', -10]];
  var OPS_AUDIT = [
    ['Today 9:41', 'mojo', 'Paused emails for 6 people who booked meetings', 'Mojo email', 'Rule: stop nurture after a meeting'],
    ['Today 9:12', 'mojo', 'Sent “Pricing page, twice” to the SDR for Ridgeway Medical', 'Slack', 'Routine'],
    ['Today 8:30', 'jordan', 'Changed Sales-ready to need someone from finance', 'Mojo', 'Lifecycle stages'],
    ['Yesterday', 'mojo', 'Merged 180 duplicate contacts it was sure about', 'Salesforce', 'Same email, or same name and company'],
    ['Yesterday', 'priya', 'Moved $18k from Google Ads to LinkedIn', 'LinkedIn, Google Ads', 'Approved in the Feed'],
    ['Mon', 'mojo', 'Refreshed “Surging this week” (38 accounts, 3 new)', 'Demandbase, LinkedIn', 'Daily refresh'],
    ['Mon', 'sam', 'Approved Email 2 of the denials nurture', 'Mojo email', 'Feed'],
    ['Mon', 'mojo', 'Wrote campaign membership for 212 accounts back to Salesforce', 'Salesforce', 'Campaign sync']
  ];
  function opsPerson(k) { if (k === 'mojo') return { name: 'Mojo', id: 'mojo' }; var p = people().filter(function (x) { return x.id === k; })[0]; return p || { name: k.charAt(0).toUpperCase() + k.slice(1), id: k }; }
  var OPS_CUR = null, OPS_LIST = [];
  var OPS_GROUPS = [['Connections', ['sync', 'sfc', 'map']], ['Rules', ['stages', 'score']], ['Data quality', ['dupes']], ['Email', ['email', 'consent']]];
  function opsCard(title, ok, sub, body, id) { OPS_LIST.push([id, title, ok]); if (OPS_CUR && OPS_CUR !== id) return ''; return '<section class="vpp-card vops-c" id="ops-' + id + '"><header class="vops-h"><span class="vops-dot ' + (ok ? 'ok' : 'warn') + '"></span><h3>' + title + '</h3><small>' + sub + '</small></header>' + body + '</section>'; }
  function opsPage() {
    var fx = S.opsFix = S.opsFix || {}, st = S.opsStage = S.opsStage || {}, sc = S.opsScore = S.opsScore || {};
    var issues = [];
    OPS_SYNC.forEach(function (x) { if (x[5] && !fx[x[5][2]]) issues.push([x[5][0], '#ops-sync']); });
    if (!fx.dmarc) issues.push(['Email: DMARC isn’t enforced yet', '#ops-email']);
    if (!fx.dupes) issues.push(['34 possible duplicates need a look', '#ops-dupes']);
    var fm0 = S.opsMap || {}; if (!(fm0[0] && fm0[1])) issues.push(['2 fields need mapping', '#ops-map']);
    var h = '<div class="v-ns vops">' + wsHead('Data health', 'Is the data clean, and is everything flowing where it should? Mojo checks every hour and fixes what it’s sure about. When leads are clean, routing sends them to sales: see <a href="' + HOME + '#w/ops/routing">Lead routing and handoffs →</a>');
    h += '<div class="vops-sum ' + (issues.length ? 'warn' : 'ok') + '"><b>' + (issues.length ? issues.length + (issues.length === 1 ? ' thing needs' : ' things need') + ' a look' : 'Everything is healthy') + '</b>' + issues.map(function (x) { return '<a href="' + x[1] + '" data-ops-jump="' + x[1].slice(1) + '">' + esc(x[0]) + '</a>'; }).join('') + '</div>';
    OPS_LIST = []; OPS_CUR = S.opsSec || '__first';
    var top = h; h = '';
    // sync
    h += opsCard('Syncing', !OPS_SYNC.some(function (x) { return x[5] && !fx[x[5][2]]; }), 'Every tool Mojo reads and writes', '<div class="vops-sync">' + OPS_SYNC.map(function (x) {
      var iss = x[5] && !fx[x[5][2]];
      return '<div class="vops-sr"><img src="assets/' + x[2] + '" alt=""><span class="vops-st"><b>' + esc(x[1]) + '</b><small>' + esc(x[4]) + '</small></span><span class="vops-when">Synced ' + esc(x[3]) + '</span>' + (iss ? '<span class="vops-iss">' + esc(x[5][0]) + '</span><button type="button" class="vnx-go" data-ops-fix="' + x[5][2] + '">' + esc(x[5][1]) + '</button>' : '<span class="vops-iss ok">' + (x[5] ? 'Fixed' : 'No errors') + '</span><span></span>') + '</div>';
    }).join('') + '</div>', 'sync');
    // salesforce campaigns
    h += opsCard('Campaigns in Salesforce', true, 'Mojo keeps a matching Salesforce campaign for each of its campaigns, so your Salesforce reports keep working', '<div class="vops-sfc">' + [['Healthcare · Surging account play', 212, 38, '$1.3M'], ['Healthcare · Denials nurture', 1140, 96, '$0.4M'], ['Healthcare · Webinar: Denials in 2027', 41, 41, '—'], ['Win-back · Personal recap', 40, 17, '$1.1M']].map(function (r) { return '<div class="vops-sfr"><img src="assets/salesforce.png" alt=""><b>' + esc(r[0]) + '</b><span>' + r[1].toLocaleString() + ' members</span><span>' + r[2] + ' responded</span><span>' + r[3] + ' influenced</span><span class="vops-iss ok">Synced</span></div>'; }).join('') + '</div><p class="vops-proof">Members, who responded and the pipeline they touched are written back every 15 minutes, with the same campaign types and statuses you use today.</p>', 'sfc');
    // field mapping
    var fm = S.opsMap = S.opsMap || {}, maps = [['Lead Source (Marketo)', ['Lead source', 'Original source', 'Campaign']], ['Region__c (Salesforce)', ['Region', 'Territory', 'Country']]];
    var left = maps.filter(function (m, k) { return !fm[k]; }).length;
    h += opsCard('Field mapping', !left, 'How fields line up across tools. Mojo matched 46 of 48 on its own.', '<div class="vops-map">' + maps.map(function (m, k) { return '<div class="vops-mr"><b>' + esc(m[0]) + '</b><span>→</span><select class="vab-s" data-ops-map="' + k + '"><option value="">Pick a Mojo field</option>' + m[1].map(function (o) { return '<option' + (fm[k] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' + (fm[k] ? '<span class="vops-iss ok">Mapped</span>' : '<span class="vops-iss">Mojo isn’t sure. Its guess: ' + esc(m[1][0]) + '</span>') + '</div>'; }).join('') + '</div><p class="vops-proof"><a href="#" data-ops-allmap>See all 48 fields</a></p>', 'map');
    // stages
    h += opsCard('Lifecycle stages', true, 'When an account moves forward. Plain rules, checked against your closed deals.', '<div class="vops-stages">' + OPS_STAGE.map(function (g, k) {
      return '<div class="vops-stg"><span class="vops-n">' + (k + 1) + '</span><b>' + g[0] + '</b><p>When ' + g[1] + ' ' + g[2].map(function (part, m) { var key = k + '-' + m, cur = st[key] || part[1][0]; return part[0] + ' ' + (part[1].length > 1 ? '<select class="vab-s" data-ops-stage="' + key + '">' + part[1].map(function (o) { return '<option' + (o === cur ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' : '<b class="vops-fixed">' + esc(part[1][0]) + '</b>'); }).join(' ') + '.</p><em>' + g[3].toLocaleString() + ' now</em></div>';
    }).join('') + '</div><p class="vops-proof">Checked against last year’s deals: accounts that reached Sales-ready closed 3.4× as often as the rest. Mojo writes each stage to Salesforce as it changes.</p>', 'stages');
    // scoring
    h += opsCard('Scoring', true, 'What raises or lowers an account’s score. No hidden math.', '<div class="vops-score">' + OPS_SCORE.map(function (r, k) { var v = sc[k] != null ? sc[k] : r[1]; return '<div class="vops-scr"><span>' + esc(r[0]) + '</span><input type="number" value="' + v + '" data-ops-score="' + k + '" aria-label="Points for ' + esc(r[0]) + '"><small>points</small></div>'; }).join('') + '</div><p class="vops-proof">Accounts scoring 80+ became opportunities 3.4× as often last quarter. Mojo flags it when the score stops predicting.</p>', 'score');
    // dupes
    h += opsCard('Duplicates', !!fx.dupes, 'Mojo merges the ones it’s sure about and asks about the rest', '<div class="vops-dup"><div><b>180</b><span>merged this week (same email, or same name and company)</span></div><div><b>' + (fx.dupes ? 0 : 34) + '</b><span>' + (fx.dupes ? 'left to review' : 'need a look (similar names, different emails)') + '</span></div>' + (fx.dupes ? '<span class="vnx-done">' + I.check + 'Reviewed</span>' : '<button type="button" class="vnx-go" data-ops-fix="dupes">Review 34</button>') + '<button type="button" class="vie-lnk" data-ops-undo="merge">Undo this week’s merges</button></div>', 'dupes');
    // email health
    var auth = [['SPF', 1], ['DKIM', 1], ['DMARC', fx.dmarc ? 1 : 0]];
    h += opsCard('Email health', !!fx.dmarc, 'Can your email reach the inbox?', '<div class="vops-mail"><div class="vops-auth">' + auth.map(function (a) { return '<span class="' + (a[1] ? 'ok' : 'warn') + '">' + (a[1] ? I.check : '!') + a[0] + '</span>'; }).join('') + (fx.dmarc ? '' : '<button type="button" class="vnx-go" data-ops-fix="dmarc">Turn on DMARC enforcement</button><small>Mojo writes the DNS record; your IT team adds it.</small>') + '</div><div class="vops-kv"><div><b>0.8%</b><span>bounce rate</span></div><div><b>0.02%</b><span>spam reports</span></div><div><b>5,000</b><span>sends a day, raised slowly</span></div><div><b>41%</b><span>open rate, last 30 days</span></div></div></div>', 'email');
    // consent
    h += opsCard('Consent', true, 'Mojo only emails people with the consent your rules require', '<div class="vops-con">' + [['United States', 'Can email until they opt out', '31,400'], ['EU and UK', 'Needs a yes first', '6,210 opted in · 2,040 not asked'], ['Canada', 'Needs a yes first', '880 opted in']].map(function (r) { return '<div><b>' + r[0] + '</b><span>' + r[1] + '</span><small>' + r[2] + '</small></div>'; }).join('') + '</div><p class="vops-proof">Every email has a one-click unsubscribe and a preference page with your brand. <a href="#" data-ops-pref>Preview the preference page</a></p>', 'consent');
    if (OPS_CUR === '__first') { var bad = OPS_LIST.filter(function (x) { return !x[2]; })[0]; S.opsSec = (bad || OPS_LIST[0])[0]; OPS_CUR = null; var again = opsPage(); return again; }
    var okOf = {}, ttl = {}; OPS_LIST.forEach(function (x) { okOf[x[0]] = x[2]; ttl[x[0]] = x[1]; }); OPS_CUR = null;
    var nav = '<nav class="vops-nav" aria-label="Data and sync sections">' + OPS_GROUPS.map(function (g) { return '<span class="vops-ng">' + g[0] + '</span>' + g[1].map(function (k) { return '<button type="button" data-ops-sec="' + k + '"' + (S.opsSec === k ? ' class="on" aria-current="true"' : '') + '><i class="' + (okOf[k] ? 'ok' : 'warn') + '"></i>' + esc(ttl[k] || k) + '</button>'; }).join(''); }).join('') + '</nav>';
    return top + '<div class="vops-lay">' + nav + '<div class="vops-main">' + h + '</div></div>' + pointer([['Everything Mojo and your team changed:', '#w/audit', 'Audit log'], ['What Mojo may do on its own:', '#w/rules', 'Rules']]) + '</div>';
  }
  function auditPage() {
    var f = S.auditF || 'all';
    var rows = (S.rcpt || []).concat(OPS_AUDIT).filter(function (r) { return f === 'all' || (f === 'mojo' ? r[1] === 'mojo' : r[1] !== 'mojo'); });
    var h = '<div class="v-ns vops">' + wsHead('Audit log', 'Every change Mojo or your team made, where it happened and why. Undo anything Mojo did.');
    h += '<nav class="vie-tabs vops-tabs">' + [['all', 'Everything'], ['mojo', 'Mojo'], ['people', 'People']].map(function (t) { return '<button type="button" data-audit-f="' + t[0] + '"' + (f === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + '</button>'; }).join('') + '</nav>';
    var grp = function (w) { return /^Today/.test(w) ? 'Today' : /^Yesterday/.test(w) ? 'Yesterday' : /^Just now/.test(w) ? 'Today' : 'Earlier this week'; };
    h += '<section class="vpp-card">' + stream(rows.map(function (r, n) { var p = opsPerson(r[1]), t = r[0].replace(/^(Today|Yesterday)\s*/, ''); return { g: grp(r[0]), t: t || (r[0] === 'Just now' ? 'Just now' : ''), ic: r[1] === 'mojo' ? '<span class="vops-mojo">M</span>' : av(p, 'xs'), mojo: r[1] === 'mojo', text: '<b>' + esc(r[1] === 'mojo' ? 'Mojo' : first(p.name)) + '</b> ' + esc(r[2].charAt(0).toLowerCase() + r[2].slice(1)), sub: esc(r[3]) + ' · ' + esc(r[4]), act: r[1] === 'mojo' ? '<button type="button" class="vie-lnk" data-ops-undo="a' + n + '">Undo</button>' : '' }; })) + '</section>';
    return h + '</div>';
  }
  function wireOps(root) {
    $$('[data-ops-fix]', root).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-ops-fix'); S.opsFix = S.opsFix || {}; S.opsFix[k] = 1; save(); render(); vToast({ fill: 'Filled Company for 12 leads from their email domains. They’re syncing now.', li: 'Added 214 company pages. Match rate updates overnight.', dupes: 'Reviewed. 29 merged, 5 kept apart.', dmarc: 'DNS record drafted and sent to IT. Mojo checks daily until it’s live.' }[k] || 'Done.', function () { delete S.opsFix[k]; save(); render(); }); }); });
    $$('[data-ops-stage]', root).forEach(function (s) { s.addEventListener('change', function () { S.opsStage[s.getAttribute('data-ops-stage')] = s.value; save(); vToast('Updated. Mojo re-checked it against last year: still predicts wins about as well. It’s in the audit log.', function () { delete S.opsStage[s.getAttribute('data-ops-stage')]; save(); render(); }); }); });
    $$('[data-ops-score]', root).forEach(function (s) { s.addEventListener('change', function () { S.opsScore[s.getAttribute('data-ops-score')] = +s.value; save(); vToast('Scores recalculated for 2,560 accounts. 4 moved into Sales-ready.'); }); });
    $$('[data-ops-undo]', root).forEach(function (b) { b.addEventListener('click', function () { b.outerHTML = '<span class="vnx-done">' + I.check + 'Undone</span>'; vToast('Undone, in every tool it touched.'); }); });
    $$('[data-ops-map]', root).forEach(function (sl) { sl.addEventListener('change', function () { S.opsMap[sl.getAttribute('data-ops-map')] = sl.value; save(); render(); }); });
    var am = $('[data-ops-allmap]', root); if (am) am.addEventListener('click', function (e) { e.preventDefault(); vToast('All 48 fields open in a table, grouped by tool. Mojo’s matches are marked so you can check them.'); });
    $$('[data-audit-f]', root).forEach(function (b) { b.addEventListener('click', function () { S.auditF = b.getAttribute('data-audit-f'); save(); render(); }); });
    $$('[data-ops-jump]', root).forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); S.opsSec = a.getAttribute('data-ops-jump').replace(/^ops-/, ''); save(); render(); }); });
    $$('[data-ops-sec]', root).forEach(function (b) { b.addEventListener('click', function () { S.opsSec = b.getAttribute('data-ops-sec'); save(); render(); }); });
    var pr = $('[data-ops-pref]', root); if (pr) pr.addEventListener('click', function (e) { e.preventDefault(); vToast('The preference page uses your brand from Settings › Company. People pick topics and how often, or leave everything.'); });
  }
  function opsTile() {
    var fx = S.opsFix || {}, n = OPS_SYNC.filter(function (x) { return x[5] && !fx[x[5][2]]; }).length + (fx.dmarc ? 0 : 1) + (fx.dupes ? 0 : 1);
    return '<div class="vops-tile"><b>' + (n ? n + ' things need a look' : 'All healthy') + '</b><p>' + OPS_SYNC.map(function (x) { return '<span><img src="assets/' + x[2] + '" alt="">' + esc(x[1]) + ' <em class="' + (x[5] && !fx[x[5][2]] ? 'warn' : 'ok') + '">' + (x[5] && !fx[x[5][2]] ? 'issue' : 'ok') + '</em></span>'; }).join('') + '</p><a href="' + HOME + '#w/ops">Open Data health →</a></div>';
  }
  /* ---------- Bring your campaigns into Mojo: read, rebuild, run side by side, switch ---------- */
  var IMP = [
    ['n1', 'Denials nurture (5 emails)', 'Nurture', 'Campaign', 'switched', 100, 'Healthcare pipeline'],
    ['n2', 'Q4 webinar follow-up', 'Nurture', 'Campaign', 'switched', 100, 'Healthcare pipeline'],
    ['s1', 'MQL scoring model', 'Scoring', 'Scoring rules', 'shadow', 96, ''],
    ['r1', 'Lead routing by territory', 'Routing', 'Routine', 'shadow', 99, ''],
    ['l1', 'Healthcare ICP (smart list)', 'Smart list', 'Audience', 'switched', 100, 'Healthcare pipeline'],
    ['l2', 'Pricing-page visitors (smart list)', 'Smart list', 'Audience', 'switched', 100, 'Healthcare pipeline'],
    ['f1', 'Demo request form', 'Form', 'Form', 'shadow', 100, ''],
    ['f2', 'Webinar registration form', 'Form', 'Form', 'switched', 100, 'Healthcare pipeline'],
    ['n3', 'Closed-lost re-engagement', 'Nurture', 'Campaign', 'shadow', 93, 'Tier 1 win-back'],
    ['o1', 'Monthly newsletter', 'Email', 'Campaign', 'rebuilt', 0, ''],
    ['o2', 'Event invite template', 'Template', 'Email template', 'rebuilt', 0, ''],
    ['o3', 'Partner lead sync (webhook)', 'Webhook', '', 'needs', 0, ''],
    ['o4', 'Legacy trial nurture', 'Nurture', '', 'retire', 0, ''],
    ['o5', 'Unsubscribe sync to Salesforce', 'Sync', 'Built in', 'shadow', 100, '']
  ];
  var IMP_ST = { switched: ['Running in Mojo', 'ok'], shadow: ['Side by side', 'mid'], rebuilt: ['Rebuilt, not started', ''], needs: ['Needs you', 'warn'], retire: ['Mojo suggests retiring it', ''] };
  var IMP_DIFF = { s1: ['Your current tool scored Dana Patel (Calder Health) at 85; Mojo scored her 72, because her visits were 40 days ago and your rules decay quiet accounts.', 'The current tool would have sent Kai Moreno to sales; Mojo didn’t, because he’s a student (email domain .edu).'], n3: ['The current tool would have emailed 3 people who booked meetings yesterday. Mojo held them, per your rule to stop nurture after a meeting.', 'Mojo sent 2 emails a day later than the current tool, waiting for business hours in their time zone.'], r1: ['One lead in Ontario went to the East team in the current tool and to the Canada team in Mojo, which matches the current territory map in Salesforce.'] };
  function impItems() { var o = S.imp || {}; return IMP.map(function (x) { return x.slice(0, 4).concat([o[x[0]] || x[4]]).concat(x.slice(5)); }); }
  function importPage() {
    var it = impItems(), cnt = function (k) { return it.filter(function (x) { return x[4] === k; }).length; };
    var h = '<div class="v-ns vimp">' + wsHead('Bring your campaigns into Mojo', 'Mojo reads what runs in your marketing automation tool today, rebuilds each piece here, and runs both side by side until you’re sure. You switch one piece at a time, and can switch back.');
    h += '<div class="vimp-src"><span class="vimp-from">Bringing in from</span><span class="vimp-tool"><img src="assets/marketo-mono.svg" alt="">Marketo</span><span class="vimp-meta">Your marketing automation tool · connected Nov 2 · read-only until you switch a piece</span><a class="vie-lnk" href="' + HOME + '#w/connections">Bring in from another tool →</a></div><p class="vimp-what">What comes over: <b>campaigns and nurture emails</b> become Mojo campaigns, <b>smart lists</b> become audiences, <b>forms</b> stay forms, and <b>scoring and routing</b> become rules and routines. Contacts and history stay in Salesforce, which remains your system of record.</p>';
    h += '<ol class="vimp-steps">' + [['Read', '14 campaigns, 22 lists, 9 forms, 1 scoring model', 1], ['Rebuild', '12 of 14 rebuilt as campaigns, audiences and routines', 1], ['Run side by side', 'Both run; Mojo shows every place they’d differ', 1], ['Switch over', 'One piece at a time, whenever you’re ready', 0]].map(function (s, k) { return '<li class="' + (s[2] ? 'done' : 'on') + '"><i>' + (s[2] ? I.check : k + 1) + '</i><b>' + s[0] + '</b><small>' + s[1] + '</small></li>'; }).join('') + '</ol>';
    h += '<div class="vna-kpis vimp-k">' + [[cnt('switched'), 'running in Mojo'], [cnt('shadow'), 'side by side'], [cnt('rebuilt') + cnt('needs'), 'still in your current tool'], [cnt('retire'), 'to retire']].map(function (k) { return '<div><b>' + k[0] + ' <small>of ' + it.length + '</small></b><span>' + k[1] + '</span></div>'; }).join('') + '</div>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Every piece <small>What it is in Marketo today, and what it becomes in Mojo</small></h3><div class="vimp-t"><div class="vimp-r vna-h"><span>In Marketo today</span><span>Becomes in Mojo</span><span>Status</span><span>Match</span><span></span></div>' + it.map(function (x) {
      var st = IMP_ST[x[4]], act = x[4] === 'shadow' ? '<button type="button" class="vie-lnk" data-imp-diff="' + x[0] + '">' + (IMP_DIFF[x[0]] ? 'See differences' : 'No differences') + '</button><button type="button" class="vie-lnk vimp-go" data-imp-set="' + x[0] + ':switched">Switch to Mojo →</button>' : x[4] === 'rebuilt' ? '<button type="button" class="vie-lnk vimp-go" data-imp-set="' + x[0] + ':shadow">Run side by side →</button>' : x[4] === 'switched' ? '<button type="button" class="vie-lnk" data-imp-set="' + x[0] + ':shadow">Switch back</button>' : x[4] === 'needs' ? '<button type="button" class="vie-lnk" data-imp-why="' + x[0] + '">Why</button>' : '<button type="button" class="vie-lnk" data-imp-set="' + x[0] + ':rebuilt">Keep it</button>';
      return '<div class="vimp-r"><span class="vimp-n"><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + (x[6] ? ' · ' + esc(x[6]) : '') + '</small></span><span class="vimp-to">' + (x[3] ? esc(x[3]) : '—') + '</span><span class="vimp-st ' + st[1] + '">' + st[0] + '</span><span class="vimp-m">' + (x[4] === 'shadow' || x[4] === 'switched' ? x[5] + '%' : '') + '</span><span class="vimp-a">' + act + '</span></div>';
    }).join('') + '</div></section>';
    h += '<p class="vops-proof">Match is how often Mojo did the same thing your current tool did over the last 3 weeks. Every difference is listed with the reason, usually one of your rules.</p>';
    return h + pointer([['Data health while you move:', '#w/ops', 'Data health'], ['Every change, both tools:', '#w/audit', 'Audit log']]) + '</div>';
  }
  function wireImport(root) {
    $$('[data-imp-set]', root).forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-imp-set').split(':'), prev = (S.imp || {})[v[0]]; S.imp = S.imp || {}; S.imp[v[0]] = v[1]; save(); render(); vToast(v[1] === 'switched' ? 'Switched. It runs in Mojo now and is paused in your current tool, not deleted.' : v[1] === 'shadow' ? 'Running side by side. Mojo will list every difference.' : 'Kept.', function () { if (prev) S.imp[v[0]] = prev; else delete S.imp[v[0]]; save(); render(); }); }); });
    $$('[data-imp-diff]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var d = IMP_DIFF[b.getAttribute('data-imp-diff')] || ['They matched on every account and person.']; openPop(b, '<div class="vn-popl"><b>Where they differed</b>' + d.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>', 360); }); });
    $$('[data-imp-why]', root).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); openPop(b, '<div class="vn-popl"><b>Why this one needs you</b><p>It posts to a partner system through a custom webhook. Mojo can call the same webhook from a routine once someone confirms the URL and what to send.</p></div>', 340); }); });
  }
  /* ---------- Email nurture editor and smart forms ---------- */
  var NURT = [
    { id: 'e1', day: 0, kind: 'email', name: 'Email 1: The $118 claim', subj: 'What one denied claim really costs', prev: 'The math most revenue-cycle teams never see', body: ['Hi {first name},', 'The average denied claim costs $118 to rework, and most teams rework 1 in 10. At {company}, that’s roughly {estimate} a year.', 'We put the math in a one-page guide, with the three fixes that cut denials fastest.'], cta: 'Get the denials guide', sent: 1140, open: 46, click: 9 },
    { id: 'w1', kind: 'wait', name: 'Wait 4 days' },
    { id: 'b1', kind: 'branch', name: 'Did they read the guide?', paths: [['Read it', 'e2a'], ['Didn’t open', 'e2b'], ['Booked a meeting', 'stop']] },
    { id: 'e2a', day: 4, kind: 'email', name: 'Email 2: How Lakeshore cut denials 31%', subj: 'How Lakeshore cut denials 31% in a quarter', prev: 'Their three changes, in order', body: ['Hi {first name},', 'Since you read the guide, here’s how one team put it to work. Lakeshore Health cut denials 31% in a quarter with three changes.', 'Want the same walkthrough for {company}? It takes 20 minutes.'], cta: 'Pick a time', sent: 512, open: 51, click: 12, path: 'Read it' },
    { id: 'e2b', day: 4, kind: 'email', name: 'Email 2: New subject, same guide', subj: '{first name}, 2 minutes on denials?', prev: 'The one-page version', body: ['Hi {first name},', 'Short version: denied claims cost more than they look. This page shows how much, and what to fix first.'], cta: 'See the one-page version', sent: 628, open: 33, click: 5, path: 'Didn’t open' },
    { id: 'w2', kind: 'wait', name: 'Wait 6 days' },
    { id: 'e3', day: 10, kind: 'email', name: 'Email 3: Invite to the January webinar', subj: 'Denials in 2027: live, Jan 14', prev: 'With two revenue-cycle leaders', body: ['Hi {first name},', 'On January 14, two revenue-cycle leaders walk through what changed in 2026 and what they’re fixing first in 2027.'], cta: 'Save my seat', sent: 0, open: 0, click: 0 }
  ];
  var SEND_RULES = [['bh', 'Send in business hours, in each person’s time zone', 1], ['cap', 'At most 2 emails a week per person, across every campaign', 1], ['opp', 'Skip anyone in an open opportunity', 1], ['mtg', 'Stop the moment someone books a meeting, and tell their AE', 1], ['warm', 'Keep the daily limit at 5,000 while the new domain warms up', 1]];
  function nurtureEditor(q) {
    var sel = S.nSel || 'e1', e = NURT.filter(function (x) { return x.id === sel; })[0] || NURT[0], ab = (S.nAB || {})[e.id], rules = S.nRules || {};
    var h = '<div class="v-ns vnur"><div class="vnur-top"><a class="v-crumb" href="' + HOME + '#w/campaigns/build">Build</a><span class="v-crumb-sep">/</span><b>Denials nurture</b><span class="vnur-st">Live · 3 emails · 1,140 people</span><button type="button" class="vie-obtn" data-nur-ask>Describe a change</button></div>';
    h += '<div class="vnur-grid"><section class="vnur-flow" aria-label="Steps">' + NURT.map(function (x) {
      if (x.kind === 'wait') return '<div class="vnur-wait"><span></span>' + esc(x.name) + '<span></span></div>';
      if (x.kind === 'branch') return '<div class="vnur-br"><b>' + esc(x.name) + '</b><div>' + x.paths.map(function (p) { return '<span class="' + (p[1] === 'stop' ? 'stop' : '') + '">' + esc(p[0]) + (p[1] === 'stop' ? ' → stop, tell the AE' : '') + '</span>'; }).join('') + '</div></div>';
      return '<button type="button" class="vnur-step' + (x.id === e.id ? ' on' : '') + '" data-nur-sel="' + x.id + '"><span class="vchn-ic">' + CI.mail + '</span><span><b>' + esc(x.name) + '</b><small>' + (x.path ? esc(x.path) + ' · ' : '') + 'Day ' + x.day + (x.sent ? ' · ' + x.open + '% open · ' + x.click + '% click' : ' · not sent yet') + '</small></span></button>';
    }).join('') + '<button type="button" class="vnur-add" data-nur-ask>Add a step</button></section>';
    h += '<section class="vnur-mail"><div class="vnur-fields"><label class="vie-f"><span>Subject</span><input data-nur-subj value="' + esc(((S.nSubj || {})[e.id]) || e.subj) + '"></label>' +
      (ab ? '<label class="vie-f vnur-b"><span>Subject B <em>Mojo sends A and B to 20% each, then the winner to everyone else after 4 hours</em></span><input value="' + esc(ab) + '" data-nur-ab></label>' : '<button type="button" class="vie-lnk vnur-abbtn" data-nur-abon>Test a second subject line</button>') + '</div>';
    h += '<div class="vnur-prev"><div class="vnur-env"><b>From:</b> Jordan Reyes, Acme <span>Preview text: ' + esc(e.prev) + '</span></div><div class="vnur-body"><div class="vnur-brand">Acme</div>' + e.body.map(function (t) { return '<p>' + esc(t).replace(/\{([^}]+)\}/g, '<mark title="Mojo fills this in for each person">$1</mark>') + '</p>'; }).join('') + '<span class="vnur-cta">' + esc(e.cta) + '</span><p class="vnur-foot">Acme · 500 Market St · <u>Email preferences</u> · <u>Unsubscribe</u></p></div></div>';
    h += '<p class="vops-proof">Uses your brand template from Settings › Company. Purple words are filled in per person. Click any sentence to change it, or describe the change and Mojo rewrites it.</p></section></div>';
    h += '<section class="vpp-card vnur-rules"><h3 class="v-sub-h">Sending rules <small>Apply to every email in this campaign</small></h3>' + SEND_RULES.map(function (r) { var on = rules[r[0]] != null ? rules[r[0]] : r[2]; return '<div class="vnur-rule"><span>' + esc(r[1]) + '</span><button type="button" class="fx-ikeep" role="switch" aria-checked="' + !!on + '" data-nur-rule="' + r[0] + '"><i></i></button></div>'; }).join('') + '</section>';
    return h + '</div>';
  }
  var FORM_F = [['Work email', 1, 0], ['First name', 1, 0], ['Company', 1, 1], ['Role', 1, 1], ['Company size', 0, 1], ['What are you trying to fix?', 0, 0]];
  function formEditor() {
    var smart = S.fSmart != null ? S.fSmart : 1, prog = S.fProg != null ? S.fProg : 1;
    var h = '<div class="v-ns vnur"><div class="vnur-top"><a class="v-crumb" href="' + HOME + '#w/content/build">Build</a><span class="v-crumb-sep">/</span><b>Demo request form</b><span class="vnur-st">On 4 pages · 3.8% of visitors fill it in</span></div>';
    h += '<div class="vnur-grid"><section class="vpp-card"><h3 class="v-sub-h">How it behaves</h3>' +
      [['smart', smart, 'Don’t ask what we already know', 'Mojo fills Company, Role and size from Demandbase and hides those fields. Most visitors see two fields.'], ['prog', prog, 'Ask one new question each visit', 'Returning visitors get one new question instead of the whole form again.']].map(function (r) { return '<div class="vnur-rule big"><span><b>' + r[2] + '</b><small>' + r[3] + '</small></span><button type="button" class="fx-ikeep" role="switch" aria-checked="' + !!r[1] + '" data-f-tog="' + r[0] + '"><i></i></button></div>'; }).join('') +
      '<h3 class="v-sub-h" style="margin-top:18px">Where it goes</h3><p class="vops-proof" style="margin-top:0">Each fill joins the “Demo request” campaign in Salesforce, gets scored, and runs the “Demo request” routine: the SDR gets it in Slack within a minute.</p></section>';
    h += '<section class="vnur-prev vform"><p class="vnur-env"><b>What a known visitor from Calder Health sees</b></p><div class="vnur-body"><div class="vnur-brand">Acme</div><p><b>See Mojo on your accounts</b></p>' + FORM_F.map(function (f) { var hide = smart && f[2]; return hide ? '' : '<label class="vform-f"><span>' + esc(f[0]) + (f[1] ? '' : ' <small>optional</small>') + '</span><i></i></label>'; }).join('') + (smart ? '<p class="vform-known">Already known: Calder Health · VP Revenue Cycle · 2,400 employees</p>' : '') + '<span class="vnur-cta">Request a demo</span></div></section></div>';
    return h + '</div>';
  }
  function wireNurture(root) {
    $$('[data-nur-sel]', root).forEach(function (b) { b.addEventListener('click', function () { S.nSel = b.getAttribute('data-nur-sel'); save(); render(); }); });
    var ab = $('[data-nur-abon]', root); if (ab) ab.addEventListener('click', function () { var e = S.nSel || 'e1'; S.nAB = S.nAB || {}; S.nAB[e] = 'Quick question about denials at {company}'; save(); render(); });
    var sj = $('[data-nur-subj]', root); if (sj) sj.addEventListener('change', function () { S.nSubj = S.nSubj || {}; S.nSubj[S.nSel || 'e1'] = sj.value; save(); vToast('Saved. It goes out with the next send, after approval.'); });
    $$('[data-nur-rule]', root).forEach(function (b) { b.addEventListener('click', function () { S.nRules = S.nRules || {}; var k = b.getAttribute('data-nur-rule'); S.nRules[k] = b.getAttribute('aria-checked') === 'true' ? 0 : 1; save(); render(); }); });
    $$('[data-f-tog]', root).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-f-tog') === 'smart' ? 'fSmart' : 'fProg'; S[k] = b.getAttribute('aria-checked') === 'true' ? 0 : 1; save(); render(); }); });
    $$('[data-nur-ask]', root).forEach(function (b) { b.addEventListener('click', function () { if (typeof askChat === 'function') askChat('In the denials nurture, '); }); });
  }
  /* ---------- Shared activity stream: day groups, a connecting rail, one line per event ---------- */
  function stream(items, o) {
    o = o || {}; var groups = [], by = {};
    items.forEach(function (x) { if (!by[x.g]) { by[x.g] = []; groups.push(x.g); } by[x.g].push(x); });
    return '<div class="vsm' + (o.cls ? ' ' + o.cls : '') + '">' + groups.map(function (g) {
      return '<div class="vsm-g"><h4>' + esc(g) + '</h4><ol>' + by[g].map(function (x) {
        return '<li class="' + (x.key ? 'key' : '') + (x.mojo ? ' mojo' : '') + '"><span class="vsm-ic">' + (x.ic || '') + '</span><div class="vsm-b"><p>' + x.text + '</p>' + (x.sub ? '<small>' + x.sub + '</small>' : '') + '</div><span class="vsm-r">' + (x.act || '') + (x.t ? '<time>' + esc(x.t) + '</time>' : '') + '</span></li>';
      }).join('') + '</ol></div>';
    }).join('') + '</div>';
  }
  /* 30 days at a glance: one lane per channel, a mark per touch, larger marks for moments that matter */
  function laneStrip(lanes, days, o) {
    days = days || 30; o = o || {};
    var W = 100 / days, pos = function (d) { return 'calc(' + ((days - 1 - d) * W) + '% + ' + (W / 2) + '%)'; }, dt = function (d) { return d === 0 ? 'Today' : d === 1 ? 'Yesterday' : fmtDate(isoDay(TODAY - d * 864e5)); };
    var weeks = [7, 14, 21, 28].filter(function (d) { return d < days; });
    var h = '<div class="vln">' + (o.story ? '<p class="vln-story">' + o.story + '</p>' : '') + '<div class="vln-h"><span></span><div>' + weeks.map(function (d) { return '<small style="left:' + pos(d) + '">' + fmtDate(isoDay(TODAY - d * 864e5)) + '</small>'; }).join('') + '<small style="left:' + pos(0) + '">Today</small></div></div>';
    h += '<div class="vln-body"><div class="vln-ov">' + (o.phases || []).map(function (ph) { return '<span class="vln-ph" style="left:' + pos(ph[1]) + ';right:calc(100% - ' + pos(ph[2]) + ')"><em>' + ph[0] + '</em></span>'; }).join('') + weeks.map(function (d) { return '<i class="vln-wk" style="left:' + pos(d) + '"></i>'; }).join('') + '</div>';
    h += lanes.map(function (l) {
      var tips = l[3] || {}, notes = l[4] || {};
      return '<div class="vln-r"><span class="vln-l">' + l[0] + '<small>' + l[1].length + '</small></span><div class="vln-t">' + l[1].map(function (d) { var key = (l[2] || []).indexOf(d) > -1, tip = typeof tips === 'function' ? tips(d) : tips[d] || ''; return '<i class="' + (key ? 'key' : '') + '" style="left:' + pos(d) + '" tabindex="0" data-ln-h="' + esc(dt(d) + ' · ' + l[0]) + '" data-ln-b="' + esc(tip || '') + '" aria-label="' + esc(dt(d) + ', ' + l[0] + (tip ? ': ' + tip : '')) + '"></i>' + (notes[d] ? '<em class="vln-note" style="left:' + pos(d) + '">' + esc(notes[d]) + '</em>' : ''); }).join('') + '</div></div>';
    }).join('');
    return h + '</div></div>';
  }
  (function () {
    var tip = null, show = function (e) { var i = e.target.closest && e.target.closest('.vln-t i[data-ln-h]'); if (!i) return; var box = i.closest('.vln'); if (!tip) { tip = document.createElement('div'); tip.className = 'vln-tipf'; } box.appendChild(tip); tip.innerHTML = '<b>' + esc(i.getAttribute('data-ln-h')) + '</b>' + esc(i.getAttribute('data-ln-b') || ''); var r = i.getBoundingClientRect(), b = box.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(b.width - 268, r.left - b.left + r.width / 2 - 130)) + 'px'; tip.style.top = (r.top - b.top) + 'px'; tip.classList.add('on'); }, hide = function (e) { var i = e.target.closest && e.target.closest('.vln-t i[data-ln-h]'); if (i && tip) tip.classList.remove('on'); };
    document.addEventListener('mouseover', show); document.addEventListener('focusin', show); document.addEventListener('mouseout', hide); document.addEventListener('focusout', hide);
  })();
  /* ---------- One timeline per account, across every channel ---------- */
  function acctTimeline(a) {
    var p = a.people || [], nm = function (k) { var x = p[k % Math.max(1, p.length)] || { name: 'Someone', role: '' }; return x; };
    var who = function (k) { var x = nm(k); return '<b>' + esc(x.name) + '</b>' + (x.role ? ' <span class="vsm-role">' + esc(x.role) + '</span>' : ''); };
    var img = function (f) { return '<img src="assets/' + f + '" alt="">'; };
    var ev = [
      { g: 'Today', t: '9:02 AM', ic: CI.page, text: who(0) + ' visited the pricing page twice', sub: 'Website', key: 1 },
      { g: 'Today', t: '9:12 AM', ic: '<span class="vops-mojo">M</span>', mojo: 1, text: 'Mojo sent <b>Pricing page, twice</b> to ' + esc(a.ae || 'the SDR') + ' in Slack', sub: 'Routine · they replied in 4 minutes', act: '<a href="' + HOME + '#signals">Routine</a>' },
      { g: 'Yesterday', t: '4:18 PM', ic: CI.mail, text: who(1) + ' opened <i>How Lakeshore cut denials 31%</i> and clicked through', sub: 'Mojo email · Denials nurture' },
      { g: 'Earlier this week', t: 'Mon', ic: img('linkedin.png'), text: '<b>4 people</b> in the buying group saw the <i>Get paid for the care you give</i> ad, 3 times each', sub: 'LinkedIn' },
      { g: 'Earlier this week', t: 'Mon', ic: CI.chat, text: who(2) + ' came to your site from a Perplexity answer that cites your FAQ', sub: 'AI answers' },
      { g: 'Last week', t: 'Fri', ic: img('salesforce.png'), text: '<b>' + esc(a.ae || 'Their AE') + '</b> had a 30-minute call with ' + esc(nm(0).name) + ': asked how pricing works for 3 hospitals', sub: 'Salesforce', key: 1 },
      { g: 'Last week', t: 'Thu', ic: CI.pin, text: who(1) + ' registered for the Jan 14 webinar', sub: 'Zoom' },
      { g: 'Earlier', t: 'Nov 28', ic: img('demandbase.png'), text: 'The account started researching <b>claim denials</b>', sub: 'Demandbase intent' }
    ];
    var n0 = nm(0).name, n1 = nm(1).name, n2 = nm(2).name, ae = a.ae || 'their AE';
    var LI = {
      research: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
      ads: '<svg viewBox="0 0 24 24"><path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>',
      mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
      web: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
      sales: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>'
    };
    var lab = function (ic, t) { return '<span class="vln-ic">' + LI[ic] + '</span>' + t; };
    var intent = {}; [13, 14, 15, 16, 17, 18, 19, 20].forEach(function (d) { intent[d] = 'Researching claim denials, ' + (d > 16 ? 'rising' : 'steady') + ' (Demandbase intent)'; });
    intent[3] = n2 + ' arrived from a Perplexity answer citing your FAQ'; intent[19] = 'ChatGPT recommended you for “denial management software”';
    var lanes = [
      [lab('research', 'Research'), [3, 13, 14, 15, 16, 17, 18, 19, 20], [20], intent, { 20: 'Started researching' }],
      [lab('ads', 'Ads'), [3, 5, 6, 8, 10, 13, 15, 17, 20, 22], [], function (d) { return (d % 2 ? 4 : 2) + ' people saw the ' + (d > 12 ? 'Integration checklist' : 'Get paid for the care you give') + ' ad on LinkedIn'; }],
      [lab('mail', 'Email, events'), [1, 7, 8, 14, 21], [8], { 1: n1 + ' opened How Lakeshore cut denials 31% and clicked', 7: n0 + ' opened Email 2 of the nurture', 8: n1 + ' registered for the Jan 14 webinar', 14: n1 + ' opened Email 1', 21: 'Delivered Email 1 to 3 people, no opens' }, { 8: 'Webinar sign-up' }],
      [lab('web', 'Website'), [0, 4, 9, 12, 16], [0], { 0: n0 + ' visited the pricing page twice', 4: n2 + ' read the denials guide', 9: n1 + ' read 3 pages, 6 minutes', 12: 'Someone from the account visited the homepage', 16: 'First visit from a LinkedIn ad' }, { 0: 'Pricing ×2' }],
      [lab('sales', 'Sales'), [0, 7, 11, 18], [7], { 0: 'Mojo sent “Pricing page, twice” to ' + ae + ' in Slack. They replied in 4 minutes', 7: ae + ' had a 30-minute call with ' + n0 + ' about pricing for 3 hospitals', 11: 'Mojo added 2 new people to the buying group', 18: 'SDR intro email, no reply' }, { 7: 'AE call' }]
    ];
    var story = '<b>Heating up.</b> Research started ' + fmtDate(isoDay(TODAY - 20 * 864e5)) + ', ads reached 4 of 5 buying-group roles, ' + esc(ae.split(' ')[0]) + ' had a pricing call last week, and today the CFO came back to pricing. Activity this week is 3× what it was three weeks ago. <a href="#" onclick="event.preventDefault();var n=document.querySelector(\'.vacp-next\');if(n)n.scrollIntoView({behavior:\'smooth\',block:\'center\'})">What to do next ↓</a>';
    return '<section class="vpp-card vtl"><h3 class="v-sub-h">Everything that happened with ' + esc(a.name) + ' <small>Every channel in one line per kind of touch. Point at a dot for details.</small></h3>' + laneStrip(lanes, 30, { story: story, phases: [['Researching', 29, 15], ['Engaging', 14, 6], ['Talking to sales', 5, 0]] }) + stream(ev) + '</section>';
  }
  /* ---------- Guardrailed autopilot for a campaign ---------- */
  function autopilotBox(iid, p) {
    var k = iid + '|' + p.name, on = (S.auto || {})[k], cap = ((S.autoCap || {})[k]) || '$20k';
    return '<section class="vap' + (on ? ' on' : '') + '"><div class="vap-h"><span><b>Autopilot</b><small>' + (on ? 'Mojo runs this campaign inside these limits and reports every Monday.' : 'Let Mojo run this campaign inside limits you set.') + '</small></span><button type="button" class="fx-ikeep" role="switch" aria-checked="' + !!on + '" data-ap="' + esc(k) + '"><i></i></button></div>' +
      '<ul class="vap-l"><li>Spend up to <select class="vab-s" data-ap-cap="' + esc(k) + '">' + ['$10k', '$20k', '$40k'].map(function (x) { return '<option' + (x === cap ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select> this quarter</li><li>Only this campaign’s audience: ' + esc(p.aud || p.size || 'its audience') + '</li><li>Only messages your team approved</li><li>Mojo may move budget between channels, pause tired ads and test subject lines</li><li>Anything else comes to you in the Feed</li></ul></section>';
  }
  /* ---------- The Monday brief, delivered ---------- */
  function briefSendPop(btn) {
    var b = (D.brief || {})[lens()] || {}, ch = S.briefCh || 'slack';
    openPop(btn, '<div class="vn-popl vbs"><b>Get your brief every Monday</b><div class="vie-seg">' + [['slack', 'Slack'], ['email', 'Email'], ['off', 'Off']].map(function (x) { return '<button type="button" data-bs="' + x[0] + '"' + (ch === x[0] ? ' aria-pressed="true"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>' + (ch === 'off' ? '<p>Your brief stays here on Plan.</p>' : '<div class="vbs-msg"><div class="vbs-from"><span class="vops-mojo">M</span><b>Mojo</b><small>Mon 8:00 AM</small></div><p><b>' + esc(b.head || '') + '</b></p><ol>' + (b.last || []).slice(0, 3).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol><p class="vbs-do">Reply <code>do 1</code> to ' + esc(((b.rec || [])[0] || 'act on the first one').replace(/^./, function (c) { return c.toLowerCase(); })) + ', or <code>more</code> for the full brief.</p></div>') + '</div>', 360);
    $$('.vg-pop [data-bs]').forEach(function (o) { o.addEventListener('click', function () { S.briefCh = o.getAttribute('data-bs'); save(); closePop(true); briefSendPop(btn); }); });
  }
  /* ---------- Settings, native: Company, Connected tools, Rules ---------- */
  var ICP_AB = { ind: [['hc', 'healthcare'], ['hcfin', 'healthcare and fintech'], ['b2b', 'B2B software']], size: [['mm', '200–2,000 employees'], ['ent', '2,000+ employees'], ['any', 'any size']], geo: [['na', 'North America'], ['naeu', 'North America and Europe'], ['all', 'anywhere']], who: [['rc', 'CFOs and revenue-cycle leaders'], ['ops', 'RevOps and marketing ops leaders'], ['it', 'CIOs and IT leaders']] };
  function companyPage() {
    var c = S.co = S.co || { ind: 'hc', size: 'mm', geo: 'na', who: 'rc', name: 'Acme', site: 'acme.com', what: 'Revenue-cycle software for mid-market health systems', voice: 'Plain, confident, specific. Numbers over adjectives.', avoid: 'revolutionary, seamless, best-in-class' };
    var sel = function (k) { return '<select class="vab-s" data-co="' + k + '">' + ICP_AB[k].map(function (o) { return '<option value="' + o[0] + '"' + (c[k] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
    var inp = function (k, lab, wide) { return '<label class="vie-f' + (wide ? ' vco-wide' : '') + '"><span>' + lab + '</span><input data-co-t="' + k + '" value="' + esc(c[k]) + '"></label>'; };
    var team = people(), covered = {}; team.forEach(function (p) { (p.seats || []).forEach(function (s) { covered[s] = p; }); });
    var h = '<div class="v-ns vset">' + wsHead('Company', 'What Mojo knows about your business. Every campaign, email and report uses it, so change it here once.');
    h += '<section class="vpp-card"><h3 class="v-sub-h">About you</h3><div class="vco-grid">' + inp('name', 'Company name') + inp('site', 'Website') + inp('what', 'What you sell, in a sentence', 1) + '</div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Who you sell to <small>Mojo uses this to find accounts and write for them</small></h3><div class="vst vco-icp"><p>Companies in ' + sel('ind') + ' with ' + sel('size') + ', in ' + sel('geo') + '. The people who buy are ' + sel('who') + '.</p></div><div class="vna-kpis vco-k">' + [['6,400', 'accounts fit'], ['1,850', 'showing intent now'], ['78%', 'of last year’s wins fit this'], ['3.1×', 'win rate vs accounts that don’t']].map(function (k) { return '<div><b>' + k[0] + '</b><span>' + k[1] + '</span></div>'; }).join('') + '</div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Brand <small>Used in every email, page and ad Mojo drafts</small></h3><div class="vco-brand"><div class="vco-logo">' + esc(c.name) + '</div><div class="vco-sw">' + [['#6b4bc4', 'Primary'], ['#2a2433', 'Text'], ['#faf8f3', 'Background'], ['#e8794a', 'Accent']].map(function (x) { return '<span><i style="background:' + x[0] + '"></i>' + x[1] + '<small>' + x[0] + '</small></span>'; }).join('') + '</div><div class="vco-type"><b>Lora</b> for headlines, <b>Inter</b> for everything else</div></div><div class="vco-grid">' + inp('voice', 'How you sound', 1) + inp('avoid', 'Words Mojo never uses', 1) + '</div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Team <small>Who owns what. Mojo routes each decision to the right person</small><a href="#" data-co-invite>Invite someone →</a></h3><div class="vco-team">' + Object.keys(D.seats).map(function (s) { var p = covered[s]; return '<div class="vco-tr"><b>' + esc(D.seats[s].name) + '</b>' + (p ? '<span class="vco-p">' + av(p, 'xs') + esc(p.name) + '</span><small>' + esc(p.title || '') + '</small>' : '<span class="vco-p vco-mojo"><span class="vops-mojo">M</span>Mojo covers it</span><small>Asks the CMO when it needs a person</small>') + '</div>'; }).join('') + '</div></section>';
    var th = themeGet();
    h += '<section class="vpp-card"><h3 class="v-sub-h">Appearance <small>Just for you, on this device</small></h3><div class="vthm" role="radiogroup" aria-label="Appearance">' + [['light', 'Light', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'], ['dark', 'Dark', '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'], ['system', 'Match my computer', '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>']].map(function (o) { return '<button type="button" role="radio" aria-checked="' + (th === o[0]) + '" class="vthm-o' + (th === o[0] ? ' on' : '') + '" data-theme="' + o[0] + '"><span class="vthm-pv ' + o[0] + '"><i></i><i></i><i></i></span><span class="vthm-l">' + o[2] + o[1] + '</span></button>'; }).join('') + '</div></section>';
    return h + pointer([['What Mojo may do on its own:', '#w/rules', 'Rules'], ['What it reads and writes:', '#w/connections', 'Connected tools']]) + '</div>';
  }
  function themeGet() { try { return localStorage.getItem('mojo-vision-theme') || 'light'; } catch (e) { return 'light'; } }
  function themeApply() { var t = themeGet(), dark = t === 'dark' || (t === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.classList.toggle('v-dark', dark); $$('img.mojo-nav-wordmark').forEach(function (im) { im.src = 'assets/moj-wordmark-' + (dark ? 'white' : 'black') + '.svg'; }); }
  themeApply(); if (window.matchMedia) try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themeApply); } catch (e) {}
  var CONN_ON = { demandbase: 1, salesforce: 1, linkedin: 1, google: 1, slack: 1, marketo: 1 };
  function connOn(k) { var st = (typeof setupS === 'function' ? (setupS().conn || {}) : {}), ov = (S.connOv || {})[k]; return ov != null ? ov : st[k] === 2 || !!CONN_ON[k]; }
  function connectionsPage() {
    var on = CONNECT.filter(function (c) { return connOn(c[0]); }), off = CONNECT.filter(function (c) { return !connOn(c[0]); }), perm = S.connPerm || {};
    var row = function (c, isOn) { var p = perm[c[0]] || (c[0] === 'salesforce' || c[0] === 'linkedin' || c[0] === 'google' ? 'write' : 'read'); return '<div class="vcn-r"><img src="assets/' + c[2] + '" alt=""><span class="vops-st"><b>' + esc(c[1]) + '</b><small>' + esc(c[3]) + '</small></span>' + (isOn ? '<span class="vcn-stat">' + (c[5] || []).map(function (v) { return '<span><b>' + connVal(v) + '</b> ' + esc(v[1]) + '</span>'; }).join('') + '</span><select class="vab-s" data-cn-perm="' + c[0] + '"><option value="read"' + (p === 'read' ? ' selected' : '') + '>Mojo reads only</option><option value="write"' + (p === 'write' ? ' selected' : '') + '>Mojo can make changes</option></select>' : '<span class="vcn-stat"><small>Not connected</small></span><button type="button" class="vie-obtn" data-cn-on="' + c[0] + '">Connect</button>') + '</div>'; };
    var h = '<div class="v-ns vset">' + wsHead('Connected tools', 'Everything Mojo reads, and what it’s allowed to change. Read-only until you say otherwise.');
    if (!S.ctx) { S.ctx = {}; CTX.forEach(function (c) { S.ctx[c[0]] = c[2]; }); }
    var cn0 = CTX.filter(function (c) { return S.ctx[c[0]]; }).length;
    h += '<section class="vcn-ctx"><div><span class="vp-l">How much Mojo can see</span><b>' + (cn0 < 3 ? 'A little context' : cn0 < 6 ? 'Connected context' : 'Full context') + ' · ' + cn0 + ' of ' + CTX.length + ' sources</b><p>More context means better accounts, a better message fit and fewer interruptions for you. Your warehouse is read in place (zero copy on Snowflake or Databricks); smaller teams can use Mojo’s built-in data store instead.</p></div><span class="vjb-meter"><i style="width:' + Math.round(cn0 / CTX.length * 100) + '%"></i></span><a href="' + HOME + '#w/ops/jobs">See what each source changes →</a></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Connected <small>' + on.length + ' tools</small></h3><div class="vcn-l">' + on.map(function (c) { return row(c, 1); }).join('') + '</div></section>';
    h += powersCard();
    if (off.length) h += '<section class="vpp-card"><h3 class="v-sub-h">Also available</h3><div class="vcn-l">' + off.map(function (c) { return row(c, 0); }).join('') + '</div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Use Mojo from anywhere <small>Your team doesn’t have to open Mojo to work with it</small></h3><div class="vcn-hl">' + [['Slack', 'Briefs, signals and approvals in the channels you use'], ['Email', 'The Monday brief and reports, reply to act'], ['MCP', 'Ask Mojo from Claude or any AI assistant'], ['API', 'Pull Mojo’s audiences and signals into your own tools']].map(function (x) { return '<div><b>' + x[0] + '</b><small>' + x[1] + '</small></div>'; }).join('') + '</div><button type="button" class="vie-lnk" data-cn-headless>Set these up →</button></section>';
    return h + pointer([['Sync health and errors:', '#w/ops', 'Data health']]) + '</div>';
  }
  var RULES = [
    ['pause', 'Pause ads that have worn out', 'auto', 'Asked you 11 times this month. You said yes every time.'],
    ['budget', 'Move budget between channels', 'auto', 'Up to $5k a week on its own. Bigger moves follow the approval limits below.'],
    ['signal', 'Send signals to sales', 'auto', 'Only through routines you turned on'],
    ['aud', 'Refresh audiences', 'auto', 'Adds and drops accounts that match or stop matching'],
    ['dupe', 'Merge duplicates it’s sure about', 'auto', 'Same email, or same name and company'],
    ['email', 'Send a new email', 'ask', 'Emails your team approved can keep sending'],
    ['page', 'Publish page changes', 'ask', 'Your content owner approves first'],
    ['stage', 'Change lifecycle stage rules', 'never', 'Only Marketing ops changes these']
  ];
  var RULE_L = [['auto', 'Do it, tell me after'], ['ask', 'Ask first'], ['never', 'Never']];
  function rulesPage() {
    var r = S.rules = S.rules || {}, lim = S.ruleLim = S.ruleLim || { touches: '2', quiet: 'on', spend: '$5k' };
    var h = '<div class="v-ns vset">' + wsHead('Rules', 'What Mojo may do on its own, and what needs a person. Everything it does is in the audit log and can be undone.');
    h += '<section class="vpp-card"><h3 class="v-sub-h">What Mojo may do</h3><div class="vru-l">' + RULES.map(function (x) { var v = r[x[0]] || x[2]; return '<div class="vru-r"><span class="vops-st"><b>' + esc(x[1]) + '</b><small>' + esc(x[3]) + '</small></span><div class="vie-seg">' + RULE_L.map(function (o) { return '<button type="button" data-ru="' + x[0] + ':' + o[0] + '"' + (v === o[0] ? ' aria-pressed="true"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div></div>'; }).join('') + '</div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Limits for everyone <small>Mojo and people both follow these</small></h3><div class="vst vru-lim"><p>No one gets more than <select class="vab-s" data-ru-lim="touches"><option' + (lim.touches === '1' ? ' selected' : '') + '>1</option><option' + (lim.touches === '2' ? ' selected' : '') + '>2</option><option' + (lim.touches === '3' ? ' selected' : '') + '>3</option></select> emails a week. Nothing sends outside business hours in their time zone. Mojo moves up to <select class="vab-s" data-ru-lim="spend"><option' + (lim.spend === '$1k' ? ' selected' : '') + '>$1k</option><option' + (lim.spend === '$5k' ? ' selected' : '') + '>$5k</option><option' + (lim.spend === '$10k' ? ' selected' : '') + '>$10k</option></select> a week between channels on its own. Over that, the channel owner decides; over $25k, the CMO; new budget over $50k also needs Finance.</p></div></section>';
    h += '<section class="vpp-card"><h3 class="v-sub-h">Who approves what</h3><div class="vco-team">' + [['Messages, emails and pages', 'content'], ['Budget changes', 'cmo'], ['Ads and channels', 'paid'], ['Audiences and routines', 'demand']].map(function (x) { var p = people().filter(function (y) { return (y.seats || []).indexOf(x[1]) > -1; })[0]; return '<div class="vco-tr"><b>' + x[0] + '</b>' + (p ? '<span class="vco-p">' + av(p, 'xs') + esc(p.name) + '</span>' : '<span class="vco-p">The CMO</span>') + '<small></small></div>'; }).join('') + '</div></section>';
    return h + pointer([['Everything Mojo did:', '#w/audit', 'Audit log']]) + '</div>';
  }
  function wireSettings(root) {
    $$('[data-theme]', root).forEach(function (b) { b.addEventListener('click', function () { try { localStorage.setItem('mojo-vision-theme', b.getAttribute('data-theme')); } catch (e) {} themeApply(); render(); }); });
    $$('[data-co]', root).forEach(function (s) { s.addEventListener('change', function () { S.co[s.getAttribute('data-co')] = s.value; save(); vToast('Saved. Mojo re-checked the fit: about 6,400 accounts match.'); }); });
    $$('[data-co-t]', root).forEach(function (s) { s.addEventListener('change', function () { S.co[s.getAttribute('data-co-t')] = s.value; save(); vToast('Saved. New drafts use it from now on.'); }); });
    var iv = $('[data-co-invite]', root); if (iv) iv.addEventListener('click', function (e) { e.preventDefault(); location.hash = '#start'; });
    $$('[data-cn-perm]', root).forEach(function (s) { s.addEventListener('change', function () { S.connPerm = S.connPerm || {}; S.connPerm[s.getAttribute('data-cn-perm')] = s.value; save(); vToast(s.value === 'write' ? 'Mojo can make changes here now, inside your rules.' : 'Read-only. Mojo will ask before changing anything here.'); }); });
    $$('[data-cn-on]', root).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-cn-on'); S.connOv = S.connOv || {}; S.connOv[k] = true; save(); render(); vToast('Connected, read-only. Mojo is reading it now.', function () { delete S.connOv[k]; save(); render(); }); }); });
    var as = $('[data-cn-addsrc]', root); if (as) as.addEventListener('click', function (e) { e.stopPropagation(); openPop(as, '<div class="vn-popl"><b>Add a source</b>' + [['CRM', 'HubSpot, Dynamics or another Salesforce org'], ['Data warehouse', 'Snowflake, BigQuery or Redshift'], ['Webinar or events tool', 'Registrations and attendance'], ['Spreadsheet', 'Upload a CSV of accounts, people or spend']].map(function (x) { return '<button type="button" class="vn-opt" data-as-pick><span><b>' + x[0] + '</b><small>' + x[1] + '</small></span></button>'; }).join('') + '</div>', 320); $$('.vg-pop [data-as-pick]').forEach(function (o) { o.addEventListener('click', function () { closePop(true); vToast('Mojo will read it first and show which numbers change before anything updates.'); }); }); });
    var hl = $('[data-cn-headless]', root); if (hl && typeof openHeadless === 'function') hl.addEventListener('click', function () { openHeadless(); });
    $$('[data-ru]', root).forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-ru').split(':'), prev = S.rules[v[0]]; S.rules[v[0]] = v[1]; save(); render(); vToast('Rule updated. It’s in the audit log.', function () { if (prev) S.rules[v[0]] = prev; else delete S.rules[v[0]]; save(); render(); }); }); });
    $$('[data-ru-lim]', root).forEach(function (s) { s.addEventListener('change', function () { S.ruleLim[s.getAttribute('data-ru-lim')] = s.value; save(); vToast('Limit updated for everyone.'); }); });
  }
  /* ---------- Editing an initiative and the programs inside it ---------- */
  function progOverlay(id, A) {
    var P = (S.prog || {})[id]; if (!P) return A;
    var j = A.journey || {}, ed = P.ed || {};
    var list = (j.programs || []).map(function (p) { var e = ed[p.name]; if (!e) return p; if (e.drop) return null; return Object.assign({}, p, e, { orig: p.name }); }).filter(Boolean).concat(P.add || []);
    return Object.assign({}, A, { journey: Object.assign({ stages: [], handoffs: [], rules: [] }, j, { programs: list }) });
  }
  function vToast(html, undo) {
    $$('.v-toast').forEach(function (t) { t.remove(); });
    var t = document.createElement('div'); t.className = 'v-toast'; t.setAttribute('role', 'status');
    t.innerHTML = '<span>' + html + '</span>' + (undo ? '<button type="button">Undo</button>' : '');
    document.body.appendChild(t);
    if (undo) $('button', t).addEventListener('click', function () { undo(); t.remove(); });
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 300); }, 6000);
  }
  var IE = null;
  function iniEditor(id, view, arg) {
    var i = initiative(id); if (!i) return;
    if (!IE || IE.id !== id) { var e0 = (S.iniEdit || {})[id] || {}; IE = { id: id, name: e0.name || i.name, goal: e0.goal || i.goal, to: e0.to || i.to, P: JSON.parse(JSON.stringify((S.prog || {})[id] || { add: [], ed: {} })) }; IE.P.add = IE.P.add || []; IE.P.ed = IE.P.ed || {}; }
    var base = ((rawAssetsFor(id).journey || {}).programs || []);
    var auds = ((rawAssetsFor(id).audiences || {}).lists || []).map(function (l) { return l[0]; });
    var draft = function () { return base.map(function (p) { var e = IE.P.ed[p.name] || {}; return Object.assign({}, p, e, { key: 'b:' + p.name, orig: p.name }); }).concat(IE.P.add.map(function (p, n) { return Object.assign({}, p, { key: 'a:' + n }); })); };
    var get = function (key) { return draft().filter(function (p) { return p.key === key; })[0]; };
    var setP = function (key, o) { if (key.indexOf('a:') === 0) Object.assign(IE.P.add[+key.slice(2)], o); else { var n = key.slice(2); IE.P.ed[n] = Object.assign(IE.P.ed[n] || {}, o); } };
    var h = '', foot = '';
    var ic = function (p) { var t = PT[p.type] || ['play', '#6147ad', SV('<circle cx="12" cy="12" r="7"/>')]; return '<span class="vie-pic" style="color:' + t[1] + '">' + t[2] + '</span>'; };
    view = view || 'main';
    if (view === 'main') {
      var list = draft();
      h = '<div class="v-drawer-head"><div><h3>Edit initiative</h3><p>Changes show up on the plan, the timeline and the feed.</p></div><button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body vie">' +
        '<label class="vie-f"><span>Name</span><input data-ie="name" value="' + esc(IE.name) + '"></label>' +
        '<label class="vie-f"><span>Goal</span><input data-ie="goal" value="' + esc(IE.goal) + '"></label>' +
        '<label class="vie-f vie-half"><span>Due</span><input type="date" data-ie="to" value="' + esc(IE.to) + '"></label>' +
        '<div class="vie-sec"><h4>Campaigns <small>' + list.filter(function (p) { return !p.drop; }).length + '</small></h4><button type="button" class="vie-obtn" data-ie-add>Add campaign</button></div><div class="vie-progs">' +
        list.map(function (p) { var c = chanBy(chanOf(p)); return '<div class="vie-prow' + (p.drop ? ' off' : '') + '">' + ic(p) + '<span class="vie-pt"><b>' + esc(p.name) + '</b><small>' + esc(p.type) + (c ? ' · ' + esc(c[1]) : '') + ' · ' + esc(p.status === 'live' ? 'Live' : p.status === 'paused' ? 'Paused' : p.status === 'building' ? 'Building' : p.status === 'planned' ? 'Planned' : 'Draft') + '</small></span>' + (p.drop ? '<button type="button" class="vie-lnk" data-ie-keep="' + p.key + '">Bring back</button>' : '<button type="button" class="vie-lnk" data-ie-prog="' + p.key + '">Edit</button><button type="button" class="vie-x" aria-label="Remove ' + esc(p.name) + '" data-ie-drop="' + p.key + '">×</button>') + '</div>'; }).join('') +
        (list.length ? '' : '<p class="vie-empty">No campaigns yet. Add the first one and Mojo drafts it for you.</p>') + '</div></div>';
      foot = '<button type="button" class="vt-btn" data-ie-cancel>Cancel</button><button type="button" class="vt-btn primary" data-ie-save>Save changes</button>';
    } else if (view === 'add') {
      var tab = arg || 'chan';
      h = '<div class="v-drawer-head"><button type="button" class="vpd-back" data-ie-back>←</button><div><h3>Add a campaign</h3><p>To ' + esc(IE.name) + '</p></div><button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body vie">' +
        '<nav class="vie-tabs">' + [['chan', 'Pick a channel'], ['copy', 'Copy one that worked'], ['say', 'Describe it']].map(function (t) { return '<button type="button" data-ie-tab="' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : '') + '>' + t[1] + '</button>'; }).join('') + '</nav>';
      if (tab === 'chan') h += CHAN.map(function (m) { return '<div class="vie-cm"><h4>' + esc(m[1]) + '</h4><div class="vie-cg">' + m[3].map(function (c) { return '<button type="button" class="vie-ch" data-ie-chan="' + c[0] + '">' + chanIc(c) + '<span><b>' + esc(c[1]) + '</b><small>' + esc(c[5]) + '</small></span></button>'; }).join('') + '</div></div>'; }).join('');
      if (tab === 'copy') {
        var rows = []; initiatives().forEach(function (i2) { ((assetsFor(i2.id).journey || {}).programs || []).forEach(function (p) { var f = (D.programPerf || {})[p.name]; rows.push([i2, p, f]); }); });
        rows.sort(function (a, b) { return ((b[2] || [])[0] || 0) - ((a[2] || [])[0] || 0); });
        h += '<p class="vie-note">Mojo copies the steps, timing and creative, then fills in this initiative’s name, audience and dates. You check it before anything goes out.</p><div class="vie-copy">' + rows.slice(0, 8).map(function (r, n) { var f = r[2]; return '<button type="button" class="vie-crow" data-ie-copy="' + n + '">' + ic(r[1]) + '<span><b>' + esc(r[1].name) + '</b><small>' + esc(r[1].type) + ' · ' + esc(r[0].name) + '</small></span><em>' + (f && f[0] ? f[0] + ' opps' : esc(r[1].metric || '')) + '</em></button>'; }).join('') + '</div>';
        IE.copyRows = rows.slice(0, 8);
      }
      if (tab === 'say') h += '<label class="vie-f"><span>What should it do?</span><textarea data-ie-say rows="4" placeholder="A webinar for healthcare CFOs in late January, with a follow-up email to everyone who registers"></textarea></label><div class="vie-say-a"><button type="button" class="vt-btn primary" data-ie-draft>Draft it</button></div>';
      h += '</div>';
    } else if (view === 'prog') {
      var p = get(arg); if (!p) return iniEditor(id, 'main');
      var live = p.status === 'live', isNew = arg.indexOf('a:') === 0 && p.isNew;
      h = '<div class="v-drawer-head"><button type="button" class="vpd-back" data-ie-back>←</button><div><h3>' + (isNew ? 'New campaign' : 'Edit campaign') + '</h3><p>' + esc(IE.name) + '</p></div><button type="button" aria-label="Close" data-v-close>×</button></div><div class="v-drawer-body vie">' +
        progStory(id, p, true) + (p.copied ? '<div class="vie-tok"><b>Mojo filled in ' + p.copied.length + ' things</b>' + p.copied.map(function (c) { return '<span><s>' + esc(c[1]) + '</s> → ' + esc(c[2]) + '<small>' + esc(c[0]) + '</small></span>'; }).join('') + '</div>' : '') +
        '<label class="vie-f"><span>Name</span><input data-iep="name" value="' + esc(p.name) + '"></label>' +
        '<label class="vie-f"><span>Channel</span><select data-iep="chan">' + CHAN.map(function (m) { return '<optgroup label="' + esc(m[1]) + '">' + m[3].map(function (c) { return '<option value="' + c[0] + '"' + (chanOf(p) === c[0] ? ' selected' : '') + '>' + esc(c[1]) + (c[3] === 'off' ? ' (connect first)' : '') + '</option>'; }).join('') + '</optgroup>'; }).join('') + '<optgroup label="Other"><option value=""' + (chanOf(p) ? '' : ' selected') + '>Sales play or direct mail</option></optgroup></select></label>' +
        '<label class="vie-f"><span>Audience</span><select data-iep="aud">' + ['Everyone in this initiative'].concat(auds).map(function (a) { return '<option' + ((p.aud || 'Everyone in this initiative') === a ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join('') + '</select>' + (live ? '<small class="vie-hint">It’s live. Change it anyway: Mojo swaps the audience on the running ads and emails and keeps the results together.</small>' : '') + '</label>' +
        '<label class="vie-f"><span>Message</span><input data-iep="says" value="' + esc(p.says != null ? p.says : '') + '" placeholder="' + esc(((rawAssetsFor(id).content || {}).message || {}).angle || 'The one idea this campaign carries') + '"></label>' +
        '<label class="vie-f"><span>Why now</span><input data-iep="because" value="' + esc(p.because != null ? p.because : '') + '" placeholder="' + esc(PWHY[p.orig || p.name] || TWHY[p.type] || 'What tells you this is the right moment') + '"></label>' +
        '<div class="vie-two"><label class="vie-f"><span>Starts</span><input type="date" data-iep="from" value="' + esc(p.from || '') + '"></label><label class="vie-f"><span>Ends</span><input type="date" data-iep="to" value="' + esc(p.to || '') + '"></label></div>' +
        '<div class="vie-f"><span>Status</span><div class="vie-seg">' + [['draft', 'Draft'], ['live', 'Live'], ['paused', 'Paused']].map(function (s) { return '<button type="button" data-iep-st="' + s[0] + '"' + ((p.status === s[0] || (s[0] === 'draft' && /building|planned|draft/.test(p.status))) ? ' aria-pressed="true"' : '') + '>' + s[1] + '</button>'; }).join('') + '</div></div>' +
        '<p class="vie-note">Mojo writes the first version of the ads, emails or pages. They land in your feed to approve before anything reaches a buyer.</p></div>';
      foot = '<button type="button" class="vt-btn primary" data-ie-back>Done</button>';
    }
    closeDrawer();
    var el = document.createElement('aside'); el.className = 'v-drawer vie-drawer'; el.setAttribute('aria-label', 'Edit initiative');
    el.innerHTML = h + (foot ? '<div class="vie-foot">' + foot + '</div>' : '');
    ($('.canvaspane') || document.body).appendChild(el);
    var go = function (v, a) { iniEditor(id, v, a); };
    $('[data-v-close]', el).addEventListener('click', function () { IE = null; closeDrawer(); });
    $$('[data-ie-back]', el).forEach(function (b) { b.addEventListener('click', function () { go('main'); }); });
    $$('[data-ie]', el).forEach(function (inp) { inp.addEventListener('input', function () { IE[inp.getAttribute('data-ie')] = inp.value; }); });
    var addB = $('[data-ie-add]', el); if (addB) addB.addEventListener('click', function () { go('add'); });
    $$('[data-ie-prog]', el).forEach(function (b) { b.addEventListener('click', function () { go('prog', b.getAttribute('data-ie-prog')); }); });
    $$('[data-ie-drop]', el).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-ie-drop'); if (k.indexOf('a:') === 0) IE.P.add.splice(+k.slice(2), 1); else setP(k, { drop: true }); go('main'); }); });
    $$('[data-ie-keep]', el).forEach(function (b) { b.addEventListener('click', function () { var n = b.getAttribute('data-ie-keep').slice(2); if (IE.P.ed[n]) delete IE.P.ed[n].drop; go('main'); }); });
    $$('[data-ie-tab]', el).forEach(function (b) { b.addEventListener('click', function () { go('add', b.getAttribute('data-ie-tab')); }); });
    var nextMon = function (w) { var d = new Date(TODAY); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7) + (w || 0) * 7); return d.toISOString().slice(0, 10); };
    var addNew = function (c, extra) {
      var p = Object.assign({ name: 'New ' + c[1].toLowerCase() + ' campaign', type: c[4], ch: /^[\w-]+\.(png|svg|ico)$/.test(c[2]) ? [c[2]] : [], chan: c[0], status: 'draft', size: auds[0] ? auds[0] : 'Not set', metric: 'Starts ' + fmtDate(nextMon()), from: nextMon(), to: nextMon(6), aud: auds[0] || 'Everyone in this initiative', isNew: true }, extra || {});
      IE.P.add.push(p); go('prog', 'a:' + (IE.P.add.length - 1));
    };
    $$('[data-ie-chan]', el).forEach(function (b) { b.addEventListener('click', function () { addNew(chanBy(b.getAttribute('data-ie-chan'))); }); });
    $$('[data-ie-copy]', el).forEach(function (b) { b.addEventListener('click', function () {
      var r = IE.copyRows[+b.getAttribute('data-ie-copy')], src = r[1], c = chanBy(chanOf(src)) || ['', '', '', '', src.type], topic = IE.name.replace(/^(Win|Grow|Get)\s+/i, '');
      var nm = src.name.replace(/healthcare|denials|tier 1|ai answers/ig, '').trim(); nm = (nm || src.type) + ' · ' + topic;
      addNew(c, { name: nm, type: src.type, ch: (src.ch || []).slice(), chan: chanOf(src), copied: [['Name', src.name, nm], ['Audience', (src.size || 'their audience'), auds[0] || 'Everyone in this initiative'], ['Dates', 'Their dates', 'Starts ' + fmtDate(nextMon())]] });
    }); });
    var dr = $('[data-ie-draft]', el); if (dr) dr.addEventListener('click', function () {
      var t = ($('[data-ie-say]', el).value || '').toLowerCase();
      var k = /webinar|virtual/.test(t) ? 'webinar' : /dinner|roundtable|event|booth|field/.test(t) ? 'field' : /chat/.test(t) ? 'chat' : /page|landing|site/.test(t) ? 'pages' : /linkedin|social/.test(t) ? 'linkedin' : /google|search/.test(t) ? 'google' : /ad|display|retarget/.test(t) ? 'dbads' : /marketo/.test(t) ? 'marketo' : /hubspot/.test(t) ? 'hubspot' : 'memail';
      var c = chanBy(k), words = t.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 3 && ['with', 'that', 'what', 'should', 'everyone', 'their', 'from', 'late', 'early'].indexOf(w) < 0; }).slice(0, 3);
      addNew(c, { name: words.length ? words.map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ') : 'New ' + c[1].toLowerCase() + ' campaign' });
    });
    $$('[data-iep]', el).forEach(function (inp) { inp.addEventListener('change', function () { var f = inp.getAttribute('data-iep'), o = {}; o[f] = inp.value; if (f === 'chan') { var c = chanBy(inp.value); if (c) { o.type = c[4]; o.ch = /^[\w-]+\.(png|svg|ico)$/.test(c[2]) ? [c[2]] : []; } } if (f === 'aud') o.size = inp.value; if (f === 'from' && inp.value) o.metric = 'Starts ' + fmtDate(inp.value); setP(arg, o); }); inp.addEventListener('input', function () { if (inp.getAttribute('data-iep') === 'name') setP(arg, { name: inp.value }); }); });
    var reStory = function () { var cur = $('.vst', el), pp = get(arg); if (cur && pp) cur.outerHTML = progStory(id, pp, true); wireSt(); };
    var wireSt = function () { $$('.vst [data-st-field]', el).forEach(function (b) { b.addEventListener('click', function () { var t = $('[data-iep="' + b.getAttribute('data-st-field') + '"]', el); if (t) { t.focus(); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }); }); };
    if (view === 'prog') { wireSt(); $$('[data-iep]', el).forEach(function (inp) { inp.addEventListener('input', function () { var f = inp.getAttribute('data-iep'); if (f === 'says' || f === 'because') { var o = {}; o[f] = inp.value; setP(arg, o); } setTimeout(reStory, 0); }); inp.addEventListener('change', function () { setTimeout(reStory, 0); }); }); }
    $$('[data-iep-st]', el).forEach(function (b) { b.addEventListener('click', function () { setP(arg, { status: b.getAttribute('data-iep-st') }); go('prog', arg); }); });
    var cn = $('[data-ie-cancel]', el); if (cn) cn.addEventListener('click', function () { IE = null; closeDrawer(); });
    var sv = $('[data-ie-save]', el); if (sv) sv.addEventListener('click', function () {
      var before = { ed: JSON.stringify((S.iniEdit || {})[id] || null), prog: JSON.stringify((S.prog || {})[id] || null) };
      S.iniEdit = S.iniEdit || {}; S.iniEdit[id] = Object.assign({}, S.iniEdit[id] || {}, { name: IE.name.trim() || i.name, goal: IE.goal.trim() || i.goal, to: IE.to || i.to });
      IE.P.add.forEach(function (p) { delete p.copied; });
      S.prog = S.prog || {}; S.prog[id] = IE.P; IE = null; save(); closeDrawer(); render();
      vToast('Saved. Everyone on ' + esc(initiative(id).name) + ' sees the change.', function () { var e = JSON.parse(before.ed), pr = JSON.parse(before.prog); if (e) S.iniEdit[id] = e; else delete S.iniEdit[id]; if (pr) S.prog[id] = pr; else delete S.prog[id]; save(); render(); });
    });
  }
  var RI = { who: SV('<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0"/><path d="M16 5.5a3 3 0 0 1 0 5M21 19a6 6 0 0 0-4-5.6"/>'), res: SV('<path d="M4 17 10 11l4 4 6-7"/><path d="M15 8h5v5"/>'), when: SV('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>') };
  function journeyArea(j) {
    var h = '<div class="v-progs-h"><h4 class="v-sub-h">Campaigns</h4>' + (/^#i\//.test(location.hash) ? '<button type="button" class="vie-obtn" data-v-addprog>Add campaign</button>' : '') + '</div><div class="v-programs v-programs2">' + j.programs.map(function (p) {
      var t = PT[p.type] || ['play', '#6147ad', SV('<circle cx="12" cy="12" r="7"/>')], isDate = /^[A-Z][a-z]{2} \d/.test(p.size), resDate = /^(Ships|Email \d|Dec|Jan|Feb|Mar)/.test(p.metric);
      return '<div class="v-prog2 v-go' + (p.isNew ? ' v-new' : '') + '" style="--pc:' + t[1] + '"' + progAt(p.name) + '><div class="v-prog2-top"><span class="v-prog2-ic">' + t[2] + '</span><span class="v-prog2-type">' + esc(p.type) + '</span>' + statusChip(p.status) + '</div><b class="v-prog2-name">' + esc(p.name) + '</b><dl class="v-prog2-facts"><div><dt title="' + (isDate ? 'When' : 'Who it reaches') + '">' + (isDate ? RI.when : RI.who) + '</dt><dd>' + esc(p.size) + '</dd></div><div><dt title="' + (resDate ? 'Next' : 'Result so far') + '">' + (resDate ? RI.when : RI.res) + '</dt><dd>' + esc(p.metric) + '</dd></div></dl>' + (p.ch && p.ch.length ? '<div class="v-prog2-via"><span>Runs on</span>' + logos(p.ch) + '</div>' : '<div class="v-prog2-via"><span>Runs on</span><em>Mojo</em></div>') + '</div>';
    }).join('') + '</div>';
    if (j.stages && j.stages.length) h += '<h4 class="v-sub-h">Lifecycle</h4>' + hbars(j.stages, j.stages[0][1], /sales-ready|re-engaged|using/i) + '<p class="vini-lk"><a href="' + HOME + '#w/audiences/accounts?from=' + GO.from + '&af=ready">See the accounts that are sales-ready →</a></p>';
    if (!j.handoffs || !j.handoffs.length) return h;
    h += '<h4 class="v-sub-h">Handoffs</h4><div class="v-handoffs">' + j.handoffs.map(function (x) {
      return '<div class="v-hand v-go' + (x.warn ? ' warn' : '') + '" data-go-href="' + HOME + '#w/pipeline/handoffs?from=' + GO.from + '" tabindex="0" role="link" title="See each account in this handoff"><div class="v-hand-path"><span>' + esc(x.from) + '</span><i aria-hidden="true">→</i><span>' + esc(x.to) + '</span><em>SLA ' + esc(x.sla) + '</em></div><b>' + esc(x.what) + '</b><div class="v-hand-met"><div class="v-sbar"><i style="width:' + x.met + '%"></i></div><span>' + x.met + '% on time · ' + esc(x.note) + '</span></div></div>';
    }).join('') + '</div><h4 class="v-sub-h">Rules Mojo follows</h4><div class="v-tags">' + j.rules.map(function (r) { return '<a href="' + HOME + '#w/rules">' + esc(r) + '</a>'; }).join('') + '</div>';
    return h;
  }
  function mediaArea(m) {
    var max = Math.max.apply(null, m.channels.map(function (c) { return c.spend; })) || 1;
    return '<div class="v-budget"><span>Budget spent</span><div class="v-goalbar"><i style="width:' + (m.budget.spent / m.budget.total * 100) + '%"></i></div><b>$' + m.budget.spent + 'k of $' + m.budget.total + 'k</b></div><div class="v-channels"><div class="v-ch v-ch-head"><span></span><span>Channel</span><span>Spend</span><span></span><span>Cost per opp</span></div>' + m.channels.map(function (c) {
      return '<div class="v-ch v-go"' + (/linkedin|google|demandbase/i.test(c.name) ? ' data-go-href="' + HOME + '#w/media/list?ch=' + (/linkedin/i.test(c.name) ? 'linkedin' : /google/i.test(c.name) ? 'google' : 'demandbase') + (GO.from ? '&from=' + GO.from : '') + '" tabindex="0" role="link" title="See the ' + esc(c.name) + ' ad campaigns"' : '') + '>' + (c.logo ? '<img src="assets/' + c.logo + '" alt="">' : '<span class="v-logo-blank"></span>') + '<b>' + esc(c.name) + '</b><div class="v-sbar"><i style="width:' + (c.spend / max * 100) + '%"></i></div><span class="spend">' + (c.spend ? '$' + c.spend + 'k' : '—') + '</span><span class="cpo t-' + c.trend + '">' + esc(c.cpo) + '</span></div>';
    }).join('') + '</div>' + (function () { var ads = ADS.filter(function (a) { return a[1] === GO.from; }); return ads.length ? '<h4 class="v-sub-h">Ad campaigns in this initiative <em class="v-sub-n">' + ads.length + '</em></h4><div class="vini-ads">' + ads.map(function (a) { var pc = Math.round(a[3] / a[4] * 100); return '<a href="' + adHref(a) + '"><img src="assets/' + ADCH[a[2]][1] + '" alt="' + ADCH[a[2]][0] + '"><b>' + esc(a[0]) + '</b><span class="vini-sp"><i><s style="width:' + pc + '%"></s></i>$' + Math.round(a[3] / 1000) + 'k of $' + Math.round(a[4] / 1000) + 'k</span><span class="vini-nx">' + esc(a[11]) + ' →</span></a>'; }).join('') + '</div>' : ''; })();
  }
  var ENG = { chatgpt: ['aeo-chatgpt.svg', 'ChatGPT'], perplexity: ['aeo-perplexity.ico', 'Perplexity'], gemini: ['aeo-gemini.png', 'Gemini'] };
  var AEO_L = { cited: 'Cited', mentioned: 'Mentioned', competitor: 'Competitor first', missing: 'Missing' };
  /* ---------- One buyer question in AI answers: who gets cited, what to do, what it led to ---------- */
  function aeoQBy(c) { var k = String(c || '').split('~'), i = initiative(k[0]); if (!i) return null; var d = assetsFor(i.id).aeo; var x = d && (d.questions || []).filter(function (q) { return slugify(q[0]) === k[1]; })[0]; return x ? { i: i, q: x, d: d } : null; }
  function aeoQHref(iid, text) { return HOME + '#w/aeo/q?q=' + iid + '~' + slugify(text); }
  var AEO_SAY = { cited: 'Cites your page as a source', mentioned: 'Names you, but cites someone else', competitor: 'Recommends Veritas Health first', missing: 'Doesn’t mention you' };
  function aeoQPage(q) {
    var r = aeoQBy(q.q); if (!r) return '<div class="v-ns"><p class="v-none">That question isn’t tracked anymore. <a href="' + HOME + '#w/aeo">See every question →</a></p></div>';
    var i = r.i, x = r.q, st = x[1], s = q.s || '', ks = Object.keys(ENG), n = function (v) { return ks.filter(function (k) { return st[k] === v; }).length; };
    var worst = n('missing') ? 'missing' : n('competitor') ? 'competitor' : n('mentioned') ? 'mentioned' : 'cited';
    var accts = acctsFor(i.id, x[0]), seed = hsh(x[0]), R = 18 + seed % 30, counts = pathCounts(R, worst === 'cited' ? 3 + seed % 3 : 1 + seed % 2, Math.round(R * .5));
    var h = '<div class="v-ns vaq"><header class="vcp1-h"><span class="vcp1-ic vci-ic">' + I.aeo + '</span><div><span class="vcp1-k">Buyer question · ' + esc(i.name) + '</span><h2>“' + esc(x[0]) + '”</h2></div></header>';
    if (!s) {
      h += '<p class="vcp1-lead">When a buyer asks an AI tool this, here’s what it says about you today. Checked every morning.</p><div class="vaq-eng">' + ks.map(function (k) { return '<div class="vaq-e a-' + st[k] + '"><img src="assets/' + ENG[k][0] + '" alt=""><b>' + ENG[k][1] + '</b><span class="v-ans a-' + st[k] + '">' + AEO_L[st[k]] + '</span><small>' + AEO_SAY[st[k]] + '</small></div>'; }).join('') + '</div>';
      var nx = worst === 'missing' ? ['None of the AI tools mention you here. Publish a page that answers it directly so they have something to cite.', '#w/content/build', 'Draft the page']
        : worst === 'competitor' ? ['Veritas Health is recommended first on ' + n('competitor') + ' of 3. A side-by-side comparison page is what AI tools cite for questions like this.', '#w/campaigns/plan', 'See the comparison idea']
        : worst === 'mentioned' ? ['You’re named but not cited. Add a short, quotable answer and a source link to your existing page.', '#w/aeo/improve?from=' + i.id, 'Review the change']
        : ['You’re cited on all three. Keep the page fresh: Mojo re-checks it monthly.', '#w/aeo/results', 'See what it brings in'];
      h += nextBox(esc(nx[0]), nx[1], nx[2]);
      h += salesPath(accts, { iid: i.id, counts: counts }) + '<p class="vsp-link"><a href="' + aeoQHref(i.id, x[0]) + '&s=sales">See the accounts that came from AI answers →</a></p>';
    } else {
      h += '<p class="vcp1-lead">Accounts whose first visit came from an AI answer to this question, then went to sales. AI tools rarely pass a click ID, so Mojo matches on the visit’s timing and the account.</p>' + salesPath(accts, { iid: i.id, rows: 12, counts: counts });
    }
    return h + pointer([['The initiative this belongs to:', '#i/' + i.id, i.name], ['Every question you track:', '#w/aeo', 'AEO']]) + '</div>';
  }
  function aeoArea(d) {
    return '<div class="v-budget"><span>Share of AI answers</span><div class="v-goalbar"><i style="width:' + (d.share / d.target * 100) + '%"></i></div><b>' + d.share + '% · target ' + d.target + '%</b></div><table class="v-aeo"><thead><tr><th>Buyer question</th>' + Object.keys(ENG).map(function (k) { return '<th><img src="assets/' + ENG[k][0] + '" alt=""> ' + ENG[k][1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      d.questions.map(function (q) { return '<tr class="v-go" data-go-href="' + aeoQHref(GO.from, q[0]) + '" tabindex="0" role="link" title="See “' + esc(q[0]) + '”"><td>' + esc(q[0]) + '</td>' + Object.keys(ENG).map(function (k) { var s = q[1][k]; return '<td><span class="v-ans a-' + s + '">' + AEO_L[s] + '</span></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  function resultsArea(r, i) {
    var h = '<div class="v-kpis v-go"' + goAt('pipeline', 'kpis', 'Open Pipeline') + '><div><b>' + esc(r.pipeline) + '</b><span>Pipeline</span></div><div><b>' + esc(r.roi) + '</b><span>' + esc(r.roiNote) + '</span></div><div><b>' + esc(r.lift) + '</b><span>' + esc(r.liftNote) + '</span></div></div>';
    h += salesPath(acctsFor(i.id, ''), { iid: i.id, rows: 5, counts: iniCounts(i.id) });
    if (i.learned && i.learned.length) h += '<h4 class="v-sub-h">Fed back into the next campaign</h4>' + i.learned.map(function (l) { return '<div class="v-learn"><span class="v-loop-ic" aria-hidden="true">↺</span>' + esc(l) + '</div>'; }).join('');
    return h;
  }

  /* ---------- New initiative: say it, shape it, staff it, share it ---------- */
  var building = null, ghostTimer = null;
  var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  function endOfMonth(y, m) { return new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10); }
  function hnum(s) { var h = 7; String(s || '').toLowerCase().split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 99991; }); return h; }
  var KINDS = [[/ai answers|aeo|chatgpt|perplexity|cited/i, 'ai', 'Share of AI answers'], [/seats|registr|attend|roundtable|webinar|event/i, 'event', 'Registrations'], [/cost per|\bcpo\b|\bcut\b|lower/i, 'cost', 'Cost per opportunity'], [/win.?back|re-?engage/i, 'winback', 'Re-engaged accounts'], [/expansion|upsell|cross-?sell/i, 'expand', 'Expansion pipeline'], [/using|adopt|turn on|launch/i, 'adopt', 'Adoption'], [/meeting/i, 'meetings', 'Meetings'], [/pipeline|revenue|\$|opportunit|opps/i, 'pipeline', 'Pipeline']];
  function parseGoal(t) {
    var g = { text: t };
    for (var k = 0; k < KINDS.length; k++) if (KINDS[k][0].test(t)) { g.kind = KINDS[k][1]; g.kindL = KINDS[k][2]; break; }
    var m = t.match(/\$\s?\d+(?:\.\d+)?\s?[mk]?\b/i) || t.match(/\b\d+(?:\.\d+)?\s?%/) || t.match(/\b\d[\d,]*\s+(?:seats|accounts|meetings|customers|registrations|opportunities)\b/i);
    if (m) g.target = m[0].trim();
    m = t.match(/\b(?:from|for|among|with|about|across)\s+(?:our\s+|the\s+)?([A-Za-z0-9&'’\-]+(?:\s+[A-Za-z0-9&'’\-]+){0,4}?)(?=\s+(?:by|in|this|next|before|within|during)\b|[.,;]|$)/i);
    if (!m) { var sg = SEGS.filter(function (x) { return t.toLowerCase().indexOf(x.toLowerCase()) > -1; })[0]; if (sg) m = [sg, sg]; else if ((m = t.match(/\bin\s+([A-Z][A-Za-z&]+(?:\s+[a-z][A-Za-z&]+){0,3}?)(?=\s+(?:by|this|next|before|within|during)\b|[.,;]|$)/))) m = [m[0], m[1]]; }
    if (m && !/^(q[1-4]|january|february|march|april|may|june|july|august|september|october|november|december)$/i.test(m[1].trim())) g.segment = m[1].trim();
    m = t.match(/\b(?:by|before|in)\s+((?:the\s+)?(?:end\s+of\s+)?q([1-4]))\b/i);
    if (m) { g.byText = m[1]; g.by = ['2027-03-31', '2027-06-30', '2027-09-30', '2027-12-31'][+m[2] - 1]; }
    else if ((m = t.match(/\b(?:by|before|in)\s+((?:end\s+of\s+)?(january|february|march|april|may|june|july|august|september|october|november|december))\b/i))) { var mi = MONTHS.indexOf(m[2].toLowerCase()); g.byText = m[1]; g.by = endOfMonth(mi === 11 ? 2026 : 2027, mi); }
    else if ((m = t.match(/\b(this|next) quarter\b/i))) { g.byText = m[0]; g.by = /next/i.test(m[1]) ? '2027-06-30' : '2027-03-31'; } /* Q1 2027 runs Nov 1 – Mar 31 */
    return g;
  }
  function metricFrom(g) {
    var t = g.target || '', n = parseFloat(t.replace(/[^\d.]/g, '')) || 0;
    if (/\$/.test(t)) return { now: 0, target: /k/i.test(t) ? n / 1000 : n, unit: '$M', pace: null };
    if (/%/.test(t)) return { now: 0, target: n, unit: '%', pace: null };
    if (n) return { now: 0, target: n, unit: (t.match(/[a-z]+$/i) || ['%'])[0], pace: null };
    return { now: 0, target: 100, unit: '%', pace: null };
  }
  var ADD = { kind: ' in pipeline', target: ' worth $2M', segment: ' from mid-market healthcare', by: ' by end of Q1' };
  var LAB = { kind: 'Goal', target: 'Target', segment: 'Who', by: 'By' };
  function pillsHtml(g) {
    if (!g.text.trim()) return '<span class="vn-hint">Mojo listens for <b>the goal</b>, <b>a target</b>, <b>who</b> and <b>by when</b>.</span>';
    var vals = { kind: g.kindL, target: g.target, segment: g.segment, by: g.by ? fmtDate(g.by) : null };
    return ['kind', 'target', 'segment', 'by'].map(function (k) {
      return vals[k] ? '<span class="vn-pill on" data-k="' + k + '"><small>' + LAB[k] + '</small>' + esc(vals[k]) + '</span>' : '<button type="button" class="vn-pill miss" data-vn-add="' + k + '">+ ' + LAB[k] + '</button>';
    }).join('') + (g.kind && g.target && g.segment && g.by ? '<span class="vn-ready">Ready to plan</span>' : '');
  }
  function spark(vals, color) {
    var max = Math.max.apply(null, vals), min = Math.min.apply(null, vals), w = 132, h = 40;
    var pts = vals.map(function (v, n) { return [n / (vals.length - 1) * w, h - 4 - (v - min) / ((max - min) || 1) * (h - 10)]; });
    var line = pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    return '<svg class="vn-spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none"><polygon points="0,' + h + ' ' + line + ' ' + w + ',' + h + '" fill="' + color + '" opacity=".12"/><polyline points="' + line + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round"/><circle cx="' + pts[pts.length - 1][0] + '" cy="' + pts[pts.length - 1][1] + '" r="3" fill="' + color + '"/></svg>';
  }
  var SPOTTED = [
    { sig: 'Intent surge', vizT: 'Accounts researching, last 8 weeks', src: 'Demandbase intent', title: '52 EMEA manufacturing accounts are researching predictive maintenance', stat: '+64%', statL: 'in 3 weeks', viz: function () { return spark([8, 9, 11, 10, 14, 18, 23, 31], '#6147ad'); }, text: 'Add $3M pipeline from EMEA manufacturing by end of Q2', who: ['jordan', 'priya'] },
    { sig: 'Event at risk', vizT: 'Seats filled, each square is 10', src: 'Salesforce campaigns', title: 'February CFO roundtables have 112 of 300 seats filled', stat: '37%', statL: 'with 9 weeks to go', viz: function () { return '<div class="vn-seats">' + Array.apply(null, Array(30)).map(function (x, n) { return '<i' + (n < 11 ? ' class="on"' : '') + '></i>'; }).join('') + '</div>'; }, text: 'Fill 300 seats for our CFO roundtables in February', who: ['jordan', 'sam'] },
    { sig: 'AI answers', vizT: 'Your share of answers by engine', src: 'ChatGPT · Perplexity · Gemini', title: 'A competitor is cited first in 6 of 10 AI answers about ABM', stat: '18%', statL: 'your share today', viz: function () { return '<div class="vn-eng">' + [['aeo-chatgpt.svg', 14], ['aeo-perplexity.ico', 26], ['aeo-gemini.png', 12]].map(function (e) { return '<span><img src="assets/' + e[0] + '" alt=""><i><b style="width:' + e[1] * 2 + '%"></b></i></span>'; }).join('') + '</div>'; }, text: 'Win 40% of AI answers about ABM by end of Q1', who: ['ava', 'sam'] }
  ];
  var PLAYS = [
    ['pipeline', 'Pipeline from a segment', 'Add $2M pipeline from mid-market fintech by end of Q2', 'mid-market fintech'],
    ['plan', 'Fill an event', 'Fill 200 seats for our spring customer summit in April', 'spring customer summit'],
    ['campaigns', 'Launch a product', 'Get 500 customers using Insights by end of Q1', 'Insights'],
    ['audiences', 'Win back accounts', 'Re-engage 40 closed-lost Tier 1 accounts by end of Q1', '40 closed-lost Tier 1 accounts'],
    ['content', 'Expand customers', 'Add $1M expansion pipeline from enterprise customers by end of Q2', 'enterprise customers'],
    ['aeo', 'Own AI answers', 'Win 40% of AI answers about revenue operations by end of Q2', 'revenue operations']
  ];
  var PLAY_SHAPE = [
    { steps: [['audiences', 'Surging accounts'], ['paid', 'Ads'], ['content', 'Nurture'], ['person', 'SDR', 1]], hist: 'Ran for healthcare · 30× pipeline per $1' },
    { steps: [['audiences', 'Invite list'], ['person', 'AE invites'], ['content', 'Reminders'], ['person', 'Follow-up', 1]], hist: 'Ran 3 times · 74% of seats filled on average' },
    { steps: [['plan', 'In-app'], ['content', 'Emails'], ['person', 'CSM nudge', 1]], hist: 'Spring product launch · 11% using it at 3 weeks' },
    { steps: [['person', 'AE recap'], ['paid', 'Retarget'], ['plan', 'Exec dinner'], ['person', 'Next step', 1]], hist: 'Tier 1 win-back · 9 back in pipeline' },
    { steps: [['pipeline', 'Usage signal'], ['person', 'CSM play'], ['content', 'Offer'], ['person', 'AE', 1]], hist: 'Not run yet · Mojo drafts from your customer data' },
    { steps: [['aeo', 'Questions'], ['content', 'Answer pages'], ['aeo', 'Citations']], hist: 'Win AI answers · 22% share, up from 9%' }
  ];
  var GHOSTS = ['Add $3M pipeline from EMEA manufacturing by end of Q2', 'Fill 300 seats for our CFO roundtables in February', 'Win 40% of AI answers about ABM by end of Q1', 'Cut cost per opportunity 20% next quarter'];
  function staffNames(i) { var s = []; D.seatOrder.forEach(function (k) { if (i && !i.bars.some(function (b) { return b[5] === k; })) return; var p = holderFor(k, i && i.id); var n = p ? first(p.name) : 'Mojo'; if (s.indexOf(n) < 0) s.push(n); }); return s.join(', '); }
  function renderNew() {
    clearInterval(ghostTimer);
    $('.wtitle').innerHTML = '<a href="' + HOME + '#plan" class="v-crumb">Home</a><span class="v-crumb-sep">/</span>' + (building && building.i ? esc(building.i.name) : 'New initiative');
    document.title = 'New initiative · Mojo';
    $('#v-tabs').innerHTML = '';
    if (!building) return renderStart();
    if (building.stage === 'ask' || building.stage === 'ready') return renderAsk();
    renderBuilding();
  }
  function heardHtml(g) {
    if (!g.text.trim()) return '<span class="vn2-quiet">Mojo will ask about anything you leave out.</span>';
    var got = [], miss = [];
    [['kind', g.kindL], ['target', g.target], ['segment', g.segment], ['by', g.by ? fmtDate(g.by) : null]].forEach(function (p) { if (p[1]) got.push('<span class="vn2-h-i"><small>' + LAB[p[0]] + '</small>' + esc(p[1]) + '</span>'); else if (p[0] !== 'kind') miss.push(LAB[p[0]].toLowerCase()); });
    return (got.length ? '<span class="vn2-heard-l">Heard</span>' + got.join('') : '') + (miss.length ? '<span class="vn2-quiet">Mojo will ask: ' + miss.join(', ') + '</span>' : '');
  }
  function renderStart() {
    var h = '<div class="vn2"><div class="vn2-main"><span class="vn2-kick">New initiative</span><h2 class="vn2-title">What do you want to achieve?</h2><p class="vn2-sub">One sentence is enough. Mojo asks what it doesn’t know, then drafts the plan with your team.</p>';
    h += '<form class="vn2-compose" autocomplete="off"><div class="vn-field"><textarea rows="2" aria-label="Your goal"></textarea><span class="vn-ghost" aria-hidden="true"></span></div><div class="vn2-foot"><div class="vn2-heard"></div><button type="submit" class="vn2-go" disabled>Continue</button></div></form>';
    h += '<div class="vn2-tools"><button type="button" data-vn-brief>Paste a brief</button><span>·</span><button type="button" data-vn-with>Plan it with someone</button><span class="vn-with"></span></div></div>';
    h += '<section class="vn2-sec"><div class="vn2-sec-h"><h3>Worth starting</h3><span>What changed this week in Demandbase, Salesforce and AI answers</span></div><div class="vn3-cards">' + SPOTTED.map(function (o, n) {
      return '<button type="button" class="vn3-card" data-vn-spot="' + n + '"><span class="vn3-meta"><span class="vn3-tag">' + esc(o.sig) + '</span><span class="vn3-src">' + esc(o.src) + '</span></span><b class="vn3-title">' + esc(o.title) + '</b><span class="vn3-viz"><span class="vn3-viz-t">' + esc(o.vizT) + '</span><span class="vn3-viz-b">' + o.viz() + '<span class="vn3-fig"><em>' + esc(o.stat) + '</em>' + esc(o.statL) + '</span></span></span><span class="vn3-foot"><span class="vn-who">' + o.who.map(function (id) { var p = person(id); return p ? av(p, 'xs') : ''; }).join('') + '</span><span class="vn3-whot">' + o.who.map(function (id) { var p = person(id); return p ? first(p.name) : ''; }).filter(Boolean).join(' and ') + ' would run it</span><span class="vn3-use">Start with this →</span></span></button>';
    }).join('') + '</div></section>';
    h += '<section class="vn2-sec"><div class="vn2-sec-h"><h3>Or begin from a play</h3><span>Plays your team has run before, with how they went</span></div><div class="vn3-plays">' + PLAYS.map(function (p, n) {
      var sh = PLAY_SHAPE[n];
      return '<button type="button" class="vn3-play" data-vn-play="' + n + '"><span class="vn3-shape">' + sh.steps.map(function (st, k) { return (k ? '<i aria-hidden="true"></i>' : '') + '<span class="vn3-step' + (st[2] ? ' hand' : '') + '" title="' + esc(st[1]) + '">' + I[st[0]] + '<small>' + esc(st[1]) + '</small></span>'; }).join('') + '</span><b>' + esc(p[1]) + '</b><span class="vn3-ex">“' + esc(p[2]) + '”</span><span class="vn3-hist">' + esc(sh.hist) + '</span></button>';
    }).join('') + '</div></section></div>';
    $('#v-root').innerHTML = h;
    var form = $('.vn2-compose'), ta = $('textarea', form), ghost = $('.vn-ghost', form), go = $('.vn2-go', form), heard = $('.vn2-heard', form), withEl = $('.vn-with');
    var invited = [];
    function sync() { heard.innerHTML = heardHtml(parseGoal(ta.value)); go.disabled = !ta.value.trim(); ghost.style.opacity = ta.value ? 0 : 1; ta.style.height = 'auto'; ta.style.height = Math.min(220, ta.scrollHeight) + 'px'; }
    function typeIn(text, then) { clearInterval(ghostTimer); ta.value = ''; sync(); var k = 0; ghostTimer = setInterval(function () { k += 2; ta.value = text.slice(0, k); sync(); if (k >= text.length) { clearInterval(ghostTimer); ta.focus(); if (then) then(); } }, 14); }
    function showWith() { withEl.innerHTML = invited.length ? invited.map(function (id) { return av(person(id), 'xs'); }).join('') : ''; }
    var gi = 0, gc = 0;
    ghostTimer = setInterval(function () { if (ta.value) return; var s2 = GHOSTS[gi]; gc++; ghost.textContent = s2.slice(0, gc); if (gc > s2.length + 45) { gc = 0; gi = (gi + 1) % GHOSTS.length; } }, 50);
    ta.addEventListener('input', sync);
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (ta.value.trim()) form.requestSubmit(); } });
    form.addEventListener('submit', function (e) { e.preventDefault(); var t = ta.value.trim(); if (!t) return; clearInterval(ghostTimer); openChat(''); msg('me', t); startAsk(t, invited); });
    $('[data-vn-brief]').addEventListener('click', function () { ta.rows = 6; ta.value = 'Brief from Maya: Q2 we need to open EMEA. Manufacturing accounts are researching predictive maintenance. Goal is $3M pipeline from EMEA manufacturing by end of Q2.'; sync(); ta.focus(); });
    $('[data-vn-with]').addEventListener('click', function (e) {
      openPop(e.currentTarget, '<div class="vn-popl"><b>Plan it with</b><p>They see the draft as it comes together and can answer Mojo’s questions too.</p>' + people().filter(function (p) { return p.id !== me().id; }).map(function (p) { return '<label class="vn-prow"><input type="checkbox" value="' + p.id + '"' + (invited.indexOf(p.id) >= 0 ? ' checked' : '') + '>' + av(p, 'xs') + '<span>' + esc(p.name) + '<small>' + esc(p.title) + '</small></span></label>'; }).join('') + '</div>', 300);
      $$('.vg-pop input[type=checkbox]').forEach(function (c) { c.addEventListener('change', function () { invited = $$('.vg-pop input:checked').map(function (x) { return x.value; }); showWith(); }); });
    });
    $$('[data-vn-spot]').forEach(function (c) { c.addEventListener('click', function () { var o = SPOTTED[+c.getAttribute('data-vn-spot')]; invited = o.who.filter(function (id) { return person(id) && id !== me().id; }); showWith(); typeIn(o.text); $('.canvaspane').scrollTo({ top: 0, behavior: 'smooth' }); }); });
    $$('[data-vn-play]').forEach(function (c) { c.addEventListener('click', function () { var p = PLAYS[+c.getAttribute('data-vn-play')]; typeIn(p[2], function () { var at = ta.value.indexOf(p[3]); if (at >= 0) ta.setSelectionRange(at, at + p[3].length); }); $('.canvaspane').scrollTo({ top: 0, behavior: 'smooth' }); }); });
    sync(); setTimeout(function () { ta.focus(); }, 50);
  }
  /* The interview: Mojo asks only what it can't know */
  var SEGS = ['EMEA manufacturing', 'Mid-market healthcare', 'Enterprise fintech', 'Tier 1 named accounts'];
  function questionsFor(g) {
    var q = [];
    if (!g.segment) q.push({ k: 'segment', q: 'Who is this for?', why: 'These are your closest Demandbase segments.', opts: SEGS.map(function (s2) { var n = 90 + hnum(s2) % 520; return [s2, n + ' accounts · ' + Math.round(n * 0.14) + ' surging']; }) });
    if (!g.target) q.push({ k: 'target', q: 'What does success look like?', why: 'Pipeline targets your team hit last quarter ranged $1–4M.', opts: [['$2M pipeline', 'About $66k media'], ['$3M pipeline', 'About $100k media'], ['$4M pipeline', 'Stretch']] });
    if (!g.by) q.push({ k: 'by', q: 'By when?', why: 'Sales cycles here run about 70 days.', opts: [['end of Q1', 'Mar 31'], ['end of Q2', 'Jun 30'], ['end of Q3', 'Sep 30']] });
    q.push({ k: 'qualified', q: 'What counts as qualified?', why: 'Luis in RevOps set this last quarter. Mojo asks him to confirm, so sales and marketing count the same way.', opts: [['A buying group of 3+ and a booked meeting', 'Your current RevOps definition'], ['An opportunity in Salesforce', 'Stricter: only what sales opens'], ['Ask Luis in RevOps', 'Mojo asks and fills it in']] });
    q.push({ k: 'signoff', q: 'What needs your sign-off?', why: 'Everything else runs inside your company limits: Mojo moves up to $5k a week on its own.', opts: [['New messages and bigger budget moves', 'Your usual limits'], ['Everything before it goes out', 'Slower, but you see it all'], ['Only new budget', 'Mojo runs the rest']] });
    q.push({ k: 'budget', q: 'Is there media budget for this?', why: 'Healthcare is getting 30× pipeline per $1 on LinkedIn.', opts: [['$50k', '≈ ' + budgetEst(50) + ' opportunities'], ['$100k', '≈ ' + budgetEst(100) + ' opportunities'], ['No paid media', 'Campaigns and AI answers only'], ['Suggest one', 'Mojo sizes it from the target']] });
    q.push({ k: 'reuse', q: 'Start from something that worked?', why: 'Your two best results in the last two quarters.', opts: [['Healthcare playbook', '30× pipeline per $1'], ['Win-back dinners', '9 accounts back in pipeline'], ['Start fresh', '']] });
    q.push({ k: 'team', q: 'Who should be on it?', why: 'Based on who ran similar work.', opts: [['The usual team', staffNames()], ['Just me and Mojo', 'Mojo covers the other parts'], ['I’ll choose', 'Pick people after the draft']] });
    return q;
  }
  function startAsk(text, invited) {
    var g = parseGoal(text);
    building = { stage: 'ask', text: text, g: g, qs: questionsFor(g), ans: {}, qi: 0, with: invited || [], reviewers: {} };
    renderNew();
    chatSay('Got it. Before I draft anything, ' + building.qs.length + ' quick questions. Answer here or on the brief.');
    askNext();
  }
  function askNext() {
    var b = building, q = b.qs[b.qi];
    if (!q) { b.stage = 'ready'; renderNew(); chatSay('That’s everything I need. I’ll draft it from Demandbase, Salesforce and your past campaigns. Nothing goes live until your team approves.'); chips(['Draft the plan']); return; }
    chatSay('<b>' + esc(q.q) + '</b><br><span class="v-msg-why">' + esc(q.why) + '</span>');
    chips(q.opts.map(function (o) { return o[0]; }));
  }
  function answerQ(text, k) {
    var b = building, q = k ? b.qs.filter(function (x) { return x.k === k; })[0] : b.qs[b.qi]; if (!q) return;
    var t = text.toLowerCase(), hit = q.opts.filter(function (o) { return o[0].toLowerCase() === t; })[0] || q.opts.filter(function (o) { return t.indexOf(o[0].toLowerCase().split(' ')[0]) > -1; })[0];
    b.ans[q.k] = hit ? hit[0] : text;
    if (!k || b.qs.indexOf(q) === b.qi) { b.qi = b.qs.indexOf(q) + 1; }
    renderNew();
    if (!k) setTimeout(askNext, 350);
  }
  function briefRows() {
    var b = building, g = b.g, rows = [];
    var A = function (k) { return b.ans[k]; };
    rows.push(['Goal', g.kindL || 'Pipeline', 'heard']);
    [['target', 'Target', g.target], ['segment', 'Who', g.segment], ['by', 'By', g.byText ? g.byText + (g.by ? ' · ' + fmtDate(g.by) : '') : null]].forEach(function (r) { rows.push([r[1], r[2] || A(r[0]), r[2] ? 'heard' : A(r[0]) ? 'answered' : 'ask', r[0]]); });
    [['budget', 'Media budget'], ['reuse', 'Start from'], ['team', 'Team']].forEach(function (r) { rows.push([r[1], A(r[0]), A(r[0]) ? 'answered' : 'ask', r[0]]); });
    var cur = b.qs[b.qi]; rows.forEach(function (r) { if (cur && r[3] === cur.k) r[2] = 'now'; });
    return rows;
  }
  /* The brief as one sentence, like the campaign builder: every blank is clickable */
  var VERB = { ai: ['Get named in', ' of AI answers'], event: ['Fill', ''], cost: ['Bring cost per opportunity to', ''], winback: ['Re-engage', ''], expand: ['Build', ' in expansion pipeline'], adopt: ['Reach', ' adoption'], meetings: ['Book', ''], pipeline: ['Build', ' in pipeline'] };
  function vnBlank(k, val, ph, cur) { return '<button type="button" class="vn5-b' + (val ? '' : ' empty') + (cur ? ' cur' : '') + '" data-vn-blank="' + k + '">' + esc(val || ph) + '</button>'; }
  function vnSentence(b) {
    var g = b.g, A = b.ans, cur = b.qs[b.qi] ? b.qs[b.qi].k : null, v = VERB[g.kind] || ['Hit', ''];
    var tgt = g.target || A.target || '', seg = g.segment || A.segment || '', by = g.by ? fmtDate(g.by) : (A.by || '');
    var s = esc(v[0]) + ' ' + vnBlank('target', tgt.replace(/ pipeline$/, ''), 'how much?', cur === 'target') + esc(v[1]);
    s += ' ' + (g.kind === 'event' ? 'for' : 'from') + ' ' + vnBlank('segment', seg, 'which accounts?', cur === 'segment');
    s += ' by ' + vnBlank('by', by, 'when?', cur === 'by') + '. ';
    var bud = A.budget, re = A.reuse, tm = A.team;
    s += bud === 'No paid media' ? 'Use ' + vnBlank('budget', 'no paid media') : bud === 'Suggest one' ? 'Let Mojo ' + vnBlank('budget', 'size the budget') : 'Spend ' + vnBlank('budget', bud || '', 'how much?', cur === 'budget') + ' on media';
    s += ', starting ' + (re === 'Start fresh' ? vnBlank('reuse', 'fresh') : 'from ' + vnBlank('reuse', re ? 'the ' + re.charAt(0).toLowerCase() + re.slice(1) : '', 'what?', cur === 'reuse'));
    s += ', with ' + vnBlank('team', !tm ? '' : tm === 'Just me and Mojo' ? 'just me and Mojo' : /choose/.test(tm) ? 'people I’ll pick' : 'the usual team', 'who?', cur === 'team') + '.';
    return '<p class="vn5">' + s + '</p>';
  }
  function vnBlankPop(x) {
    var b = building, k = x.getAttribute('data-vn-blank'), q = b.qs.filter(function (y) { return y.k === k; })[0];
    if (q) {
      openPop(x, '<div class="vn-popl"><b>' + esc(q.q) + '</b><p>' + esc(q.why) + '</p>' + q.opts.map(function (o) { return '<button type="button" class="vn-opt" data-v="' + esc(o[0]) + '"><b>' + esc(o[0]) + '</b><small>' + esc(o[1] || '') + '</small></button>'; }).join('') + '</div>', 300);
      $$('.vg-pop .vn-opt').forEach(function (o) { o.addEventListener('click', function () { var was = b.qs[b.qi] === q; closePop(true); if (was) { msg('me', o.getAttribute('data-v')); answerQ(o.getAttribute('data-v')); } else answerQ(o.getAttribute('data-v'), k); }); });
      return;
    }
    var raw = k === 'target' ? b.g.target : k === 'segment' ? b.g.segment : b.g.byText;
    openPop(x, '<div class="vn-popl"><b>' + ({ target: 'Target', segment: 'Who it’s for', by: 'By when' })[k] + '</b><p>Mojo read this from what you typed.</p><input type="text" class="vn5-in" value="' + esc(raw || '') + '"><div class="v-wrap-a"><button type="button" class="vt-btn primary" data-vn5-save>Save</button></div></div>', 300);
    var inp = $('.vg-pop .vn5-in'); inp.focus(); inp.select();
    var go = function () { var nv = inp.value.trim(); closePop(true); if (!nv || nv === raw) return; b.text = raw && b.text.indexOf(raw) > -1 ? b.text.replace(raw, nv) : b.text + (k === 'by' ? ' by ' : ' for ') + nv; var keep = b.ans; b.g = parseGoal(b.text); b.qs = questionsFor(b.g); b.ans = keep; b.qi = b.qs.map(function (y) { return !!b.ans[y.k]; }).indexOf(false); if (b.qi < 0) { b.qi = b.qs.length; b.stage = 'ready'; } renderNew(); };
    $('.vg-pop [data-vn5-save]').addEventListener('click', go); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  }
  function renderAsk() {
    var b = building, g = b.g, ready = b.stage === 'ready', cur = b.qs[b.qi];
    var heard = [g.kindL, g.target, g.segment, g.by ? 'by ' + fmtDate(g.by) : null].filter(Boolean);
    var h = '<div class="vn2 vn2-ask"><div class="vn2-main"><span class="vn2-kick">New initiative · Brief</span>' + vnSentence(b) + '<p class="vn5-said">You asked: “' + esc(b.text.charAt(0).toUpperCase() + b.text.slice(1)) + '”. Click any part to change it.</p>';
    var done = b.qs.filter(function (q) { return b.ans[q.k]; }).length;
    h += '<section class="vn4-q' + (ready ? ' vn5-done' : '') + '"><div class="vn4-qh"><span>' + (ready ? 'Brief is complete' : b.qs.length + ' questions before Mojo drafts') + '</span><span class="vn4-dots">' + b.qs.map(function (q, n) { return '<i class="' + (b.ans[q.k] ? 'd' : n === b.qi ? 'c' : '') + '"></i>'; }).join('') + '</span><small>' + done + ' of ' + b.qs.length + '</small></div>';
    b.qs.forEach(function (q, n) {
      var a = b.ans[q.k];
      if (cur && q === cur) h += '<div class="vn4-cur"><span class="vn4-n">' + (n + 1) + '</span><div><b>' + esc(q.q) + '</b><p>' + esc(q.why) + '</p><div class="vn4-opts">' + q.opts.map(function (o) { return '<button type="button" data-vn-ans="' + esc(o[0]) + '"><b>' + esc(o[0]) + '</b>' + (o[1] ? '<span>' + esc(o[1]) + '</span>' : '') + '</button>'; }).join('') + '</div><small class="vn4-alt">Or type your own answer in the chat.</small></div></div>';
      else h += '<div class="vn4-row' + (a ? ' done' : '') + '"><span class="vn4-n">' + (a ? '✓' : n + 1) + '</span><span class="vn4-l">' + esc(q.q) + '</span><span class="vn4-a">' + (a ? esc(a) : '') + '</span>' + (a ? '<button type="button" class="vn2-chg" data-vn-chg="' + q.k + '">Change</button>' : '') + '</div>';
    });
    h += '</section><div class="vn2-next"><button type="button" class="vn2-go" data-vn-draft' + (ready ? '' : ' disabled') + '>Draft the plan</button><button type="button" class="vn2-skip" data-vn-skip>' + (ready ? 'Start over' : 'Skip the rest, use Mojo’s defaults') + '</button></div></div>';
    h += '<aside class="vn2-side"><span class="vn2-side-h">Then Mojo drafts</span>' + NODES.map(function (n) { return '<div>' + I[n.icon] + '<span><b>' + esc(n.label) + '</b><small>' + esc(({ audiences: 'Accounts and buying groups', content: 'Three angles to pick from', campaigns: 'Campaigns and handoffs to sales', paid: 'Channels and budget split', aeo: 'Questions to win in AI answers', pipeline: 'Measured with a holdout' })[n.id]) + '</small></span></div>'; }).join('') + '<p>From Demandbase intent, Salesforce history, Gong calls and your Rules. Nothing goes live until your team approves.</p></aside></div>';
    $('#v-root').innerHTML = h;
    $$('[data-vn-ans]').forEach(function (x) { x.addEventListener('click', function () { var v = x.getAttribute('data-vn-ans'); msg('me', v); answerQ(v); }); });
    $$('[data-vn-chg]').forEach(function (x) { x.addEventListener('click', function () { var k = x.getAttribute('data-vn-chg'), q = b.qs.filter(function (y) { return y.k === k; })[0]; openPop(x, '<div class="vn-popl"><b>' + esc(q.q) + '</b><p>' + esc(q.why) + '</p>' + q.opts.map(function (o) { return '<button type="button" class="vn-opt" data-v="' + esc(o[0]) + '"><b>' + esc(o[0]) + '</b><small>' + esc(o[1]) + '</small></button>'; }).join('') + '</div>', 300); $$('.vg-pop .vn-opt').forEach(function (o) { o.addEventListener('click', function () { closePop(true); answerQ(o.getAttribute('data-v'), k); chatSay('Updated: <b>' + esc(o.getAttribute('data-v')) + '</b>.'); }); }); }); });
    $$('[data-vn-blank]').forEach(function (x) { x.addEventListener('click', function () { vnBlankPop(x); }); });
    var d = $('[data-vn-draft]'); if (d) d.addEventListener('click', draftFromBrief);
    $('[data-vn-skip]').addEventListener('click', function () { if (ready) { building = null; newChat(); renderNew(); return; } b.qs.forEach(function (q) { if (!b.ans[q.k]) b.ans[q.k] = q.opts[q.k === 'budget' ? 3 : 0][0]; }); b.qi = b.qs.length; askNext(); });
  }
  function draftFromBrief() {
    var b = building, t = b.text, g = b.g, a = b.ans;
    if (a.segment) { var sv = /^[A-Z][a-z]/.test(a.segment) ? a.segment.charAt(0).toLowerCase() + a.segment.slice(1) : a.segment; t += ' from ' + sv; }
    if (a.target) { var tv = a.target.replace(/ pipeline$/, ''); t = /\bpipeline\b/i.test(t) ? t.replace(/\bpipeline\b/i, tv + ' pipeline') : t + ' worth ' + tv; }
    if (a.by) t += ' by ' + a.by;
    var keep = b;
    startBuild(t, keep.with);
    var A = building.full;
    if (a.budget === '$50k') A.media.budget.total = 50; else if (a.budget === '$100k') A.media.budget.total = 100; else if (a.budget === 'No paid media') A.media.budget.total = 0;
    if (a.reuse && a.reuse !== 'Start fresh') building.i.learned = [a.reuse === 'Healthcare playbook' ? 'Started from the healthcare playbook: surging-account play, AE intro, 10% holdout.' : 'Started from the win-back dinners: executive invites for the 10 largest accounts.'];
    if (a.team === 'Just me and Mojo') D.seatOrder.forEach(function (k) { building.i.assign[k] = me().seats.indexOf(k) > -1 ? me().id : 'mojo'; });
    building.brief = keep;
  }

  var ANGLES = [[/health|clinic|hospital|denial/i, 'Get paid for the care you give'], [/manufactur|plant|downtime|maintenance/i, 'Downtime is a revenue problem'], [/fintech|bank|finance|cfo/i, 'What peers cut, and what they kept'], [/abm|ai answers|revops|revenue op/i, 'Be the answer buyers find first'], [/customer|expansion|insights/i, 'You already own half of this'], [/.*/, 'Do more with a flat budget']];
  function synthFor(g) {
    var A = synthAssets(g.text), seg = g.segment || 'target accounts', n = 90 + hnum(seg) % 520;
    var cfo = /cfo|roundtable|event|seats/i.test(g.text);
    if (!cfo) { A.audiences.stats[0] = [String(n), 'accounts in ' + seg]; A.audiences.stats[1] = [String(Math.round(n * 0.14)), 'showing intent now']; A.audiences.stats[2] = [Math.round(n * 3.6).toLocaleString(), 'buying-group contacts']; A.journey.stages[0][1] = n; A.results.funnel[0][1] = n; }
    A.content.message.angle = ANGLES.filter(function (a) { return a[0].test(g.text); })[0][1];
    var m = metricFrom(g); if (m.unit === '$M') A.media.budget.total = Math.max(20, Math.round(m.target * 33 / 5) * 5);
    return A;
  }
  var BUILD_MSG = {
    audiences: function (A) { return 'Found <b>' + A.audiences.stats[0][0] + ' ' + esc(A.audiences.stats[0][1]) + '</b>. ' + A.audiences.stats[1][0] + ' are ' + A.audiences.stats[1][1] + '.'; },
    content: function (A) { return 'Lead message: <b>“' + esc(A.content.message.angle) + '”</b>. Drafted ' + A.content.items.length + ' assets.'; },
    campaigns: function (A) { return '<b>' + A.journey.programs.length + ' campaigns</b>: ' + A.journey.programs.map(function (p) { return esc(p.name); }).join(', ') + '.'; },
    paid: function (A) { return 'Media: <b>$' + A.media.budget.total + 'k</b> on LinkedIn and Demandbase, named accounts only.'; },
    aeo: function (A) { return 'You show up in <b>' + A.aeo.share + '%</b> of AI answers for this. I’ll fix what’s missing.'; },
    pipeline: function () { return 'I’ll track results in Salesforce, with a 10% holdout so the lift is real.'; }
  };
  function startBuild(text, invited) {
    var g = parseGoal(text), A = synthFor(g), to = g.by || '2027-03-31';
    var clip = function (d) { return day(d) > day(to) ? to : d; };
    var i = { id: 'n' + Date.now().toString(36), name: shortName(g.segment ? (g.kind === 'ai' ? 'AI answers on ' : '') + g.segment : text), goal: text.charAt(0).toUpperCase() + text.slice(1), owner: 'demand', from: '2026-12-14', to: to,
      metric: metricFrom(g), share: 0, learned: [], assets: A, assign: {}, parse: g,
      bars: [['audiences', 'Find accounts', '2026-12-14', clip('2026-12-28'), 'active', 'demand'], ['content', 'Message + assets', '2026-12-15', clip('2027-01-10'), 'planned', 'content'], ['campaigns', 'Campaigns', '2027-01-05', to, 'planned', 'demand'], ['paid', 'Media', '2027-01-12', to, 'planned', 'paid'], ['aeo', 'Answer check', '2026-12-14', clip('2027-01-10'), 'active', 'web'], ['pipeline', 'Track pipeline', '2027-01-12', to, 'planned', 'cmo']],
      milestones: [['2027-01-15', 'Launch']] };
    var state = {}; NODES.forEach(function (n) { state[n.id] = 'building'; });
    building = { stage: 'build', i: i, A: {}, full: A, state: state, done: false, step: 0, with: invited || [], reviewers: {} };
    renderNew();
    chatSay('On it. Planning <b>' + esc(i.name) + '</b>' + (building.with.length ? ' with ' + building.with.map(function (id) { return esc(first(person(id).name)); }).join(' and ') : '') + '…');
    var k = 0;
    (function next() {
      if (k >= NODES.length) { building.done = true; renderNew(); chatSay('Draft ready, staffed with ' + esc(staffNames(i)) + ' + Mojo. Three things need a person before it goes live: <b>pick the lead message</b>, <b>confirm the campaigns</b> and <b>approve the budget</b>. Share it for review when you’re ready.'); return; }
      var n = NODES[k++];
      setTimeout(function () {
        if (!building) return;
        building.A[n.key] = A[n.key]; delete building.state[n.id]; building.step = k; renderNew();
        var el = $('[data-v-node="' + n.id + '"]'); if (el) el.classList.add('v-pop-in');
        chatSay(BUILD_MSG[n.id](A)); next();
      }, 750);
    })();
  }
  function goalHtml(i) {
    var g = parseGoal(i.goal), s = esc(i.goal), live = building && building.done;
    var tok = function (k, txt) { return '<button type="button" class="vn-tok" data-vn-tok="' + k + '"' + (live ? '' : ' disabled') + '>' + esc(txt) + '</button>'; };
    if (g.target) s = s.replace(esc(g.target), tok('target', g.target));
    if (g.segment) s = s.replace(esc(g.segment), tok('segment', g.segment));
    if (g.byText) s = s.replace(esc(g.byText), tok('by', g.byText));
    return s;
  }
  /* ---------- Plan details: the enterprise layer, collapsed so small teams can skip it ---------- */
  function pdState(i, A) {
    var b = building; if (b.pd && b.pd.id === i.id) return b.pd;
    var seg = (i.parse && i.parse.segment) || (i.goal || ''), emea = /emea|europe|uk|germany|france|dach/i.test(seg + ' ' + i.goal), tot = (A.media && A.media.budget.total) || 0;
    var dd = function (f) { var t0 = day(i.from), t1 = day(i.to); return new Date(t0 + (t1 - t0) * f).toISOString().slice(0, 10); };
    return b.pd = { id: i.id, emea: emea, open: {}, done: {},
      bud: { ch: [['LinkedIn', 45], ['Demandbase display', 25], ['Google search', 20], ['Events', 10]], reg: emea ? [['EMEA', 80], ['North America', 20]] : [['North America', 70], ['EMEA', 30]], tot: tot },
      sales: { aes: AES.slice(0, emea ? 2 : 3).map(function (n, k) { return [n, emea ? ['UK and Ireland', 'DACH'][k] : ['West', 'Central', 'East'][k]]; }), sdr: 2, sla: '4 hours', route: 'Surging accounts with 2+ roles engaged go to the account’s AE; everyone else goes to the SDR queue' },
      meas: { base: emea ? '$0.3M' : '$0.6M', hold: 10, credit: 'Every touch gets a share', goal: (i.metric && i.metric.target ? (i.metric.unit === '$M' ? '$' + i.metric.target + 'M' : i.metric.target + ' ' + i.metric.unit) : 'the target') },
      appr: [['Brand review', 'Maya Chen', 'All ads and the landing page', 1], ['Legal', 'Legal team', 'Claims and numbers in ads and on the landing page', 1], ['GDPR and consent', 'Priya Nair', emea ? 'Needed: EU accounts are in the list' : 'Not needed: no EU accounts in the list', emea ? 1 : 0], ['Translation', 'Agency', emea ? 'German and French versions of 3 ads' : 'Not needed: English only', emea ? 1 : 0]],
      ms: [['Kickoff', dd(0), ''], ['Content ready', dd(0.12), 'Lead guide and 3 ad angles'], ['Ads and emails live', dd(0.18), ''], ['Halfway check', dd(0.5), 'If under 40% of pace, Mojo proposes what to cut or move'], ['Final readout', dd(1), 'Compared with the holdout group']],
      deps: ['Salesforce campaign set up before ads go live', 'Content team delivers the guide by ' + fmtDate(dd(0.12))],
      risks: [['Too few CFOs reachable on LinkedIn', 'Medium', 'Mojo adds email and AE intros for accounts under 2 contacts'], ['Sales follow-up slips past the deadline', 'Medium', 'Mojo nudges the AE in Slack after 3 hours, then the SDR'], [emea ? 'Consent rates in Germany are low' : 'Holiday slowdown in late December', emea ? 'High' : 'Low', emea ? 'Lead with content that doesn’t need an email address' : 'Hold half the budget until January']] };
  }
  function planDetails(i, A) {
    var p = pdState(i, A), $k = function (x) { return '$' + (Math.round(x * 10) / 10) + 'k'; }, needs = p.appr.filter(function (a) { return a[3] && !p.done[a[0]]; }).length;
    p.edit = p.edit || {};
    var sec = function (k, title, sum, body, ed) { return '<details class="vpd-s' + (p.edit[k] ? ' editing' : '') + '" data-pd="' + k + '"' + (p.open[k] ? ' open' : '') + '><summary><span class="vpd-t"><b>' + title + '</b><small>' + sum + '</small></span>' + (ed && p.open[k] ? '<button type="button" class="vpd-ed' + (p.edit[k] ? ' on' : '') + '" data-pd-edit="' + k + '">' + (p.edit[k] ? 'Done' : 'Edit') + '</button>' : '') + '<span class="vpd-chev">' + I.chev + '</span></summary><div class="vpd-b">' + body + '</div></details>'; };
    var inp = function (path, v, ph, cls) { return '<input type="text" class="vpd-in' + (cls ? ' ' + cls : '') + '" data-pd-f="' + path + '" value="' + esc(v || '') + '" placeholder="' + esc(ph || '') + '">'; };
    var rm = function (path, what) { return '<button type="button" class="vpd-rm" data-pd-rm="' + path + '" aria-label="Remove ' + esc(what || 'item') + '">×</button>'; };
    var add = function (k, t) { return '<button type="button" class="vpd-add" data-pd-add="' + k + '">' + I.plus + t + '</button>'; };
    var owners = people().map(function (x) { return x.name; }).concat(['Legal team', 'Agency']);
    var sel = function (k, v, opts) { return '<select class="vpd-sel" data-pd-set="' + k + '">' + opts.map(function (o) { return '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>'; };
    var h = '<section class="vpd"><header class="vpd-h"><div><h3>Plan details</h3><p>Optional. Mojo filled in what it could from your tools. Small teams can skip this; larger teams usually finish it before the plan goes for approval.</p></div><button type="button" class="vie-lnk" data-pd-all>' + (Object.keys(p.open).length >= 5 ? 'Collapse all' : 'Expand all') + '</button></header>';
    var B = p.bud;
    h += sec('bud', 'Budget by channel and region', B.tot ? $k(B.tot) + ' split across ' + B.ch.length + ' channels and ' + B.reg.length + ' regions' : 'No paid media in this plan', B.tot ? '<p class="vpd-note">Mojo split this from what bought pipeline most cheaply last quarter. Change any percentage and the rest rebalances.</p><table class="vpd-tb"><thead><tr><th>Channel</th>' + B.reg.map(function (r) { return '<th>' + r[0] + ' <small>' + r[1] + '%</small></th>'; }).join('') + '<th>Total</th></tr></thead><tbody>' + B.ch.map(function (c, n) { return '<tr><td><b>' + c[0] + '</b> <input type="number" min="0" max="100" value="' + c[1] + '" data-pd-ch="' + n + '" aria-label="' + c[0] + ' percent">%</td>' + B.reg.map(function (r) { return '<td>' + $k(B.tot * c[1] / 100 * r[1] / 100) + '</td>'; }).join('') + '<td><b>' + $k(B.tot * c[1] / 100) + '</b></td></tr>'; }).join('') + '</tbody></table>' : '<p class="vpd-note">Set a media budget below and Mojo will split it here.</p>');
    var Sa = p.sales;
    h += sec('sales', 'Sales alignment', Sa.aes.length + ' AEs, ' + Sa.sdr + ' SDRs, follow up within ' + Sa.sla, '<div class="vpd-grid"><div><span class="vpd-l">Account executives</span>' + (p.edit.sales ? Sa.aes.map(function (a, n) { return '<div class="vpd-er vpd-er2"><select class="vpd-sel" data-pd-f="sales.aes.' + n + '.0">' + AES.map(function (x) { return '<option' + (x === a[0] ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' + inp('sales.aes.' + n + '.1', a[1], 'Territory') + rm('sales.aes.' + n, a[0]) + '</div>'; }).join('') + add('sales.aes', 'Add an AE') : Sa.aes.map(function (a) { return '<div class="vpd-ae">' + av({ name: a[0] }, 'xs') + '<b>' + esc(a[0]) + '</b><small>' + esc(a[1]) + '</small></div>'; }).join('') + '<small class="vpd-src">From territories in Salesforce</small>') + '</div><div><span class="vpd-l">SDR coverage</span>' + sel('sdr', Sa.sdr, [0, 1, 2, 3, 4]) + ' SDRs on this initiative<span class="vpd-l">Follow-up deadline</span>' + sel('sla', Sa.sla, ['1 hour', '4 hours', '1 business day', '2 business days']) + '<span class="vpd-l">Who gets which account</span>' + (p.edit.sales ? '<textarea class="vpd-in vpd-ta" data-pd-f="sales.route" rows="3">' + esc(Sa.route) + '</textarea>' : '<p class="vpd-p">' + esc(Sa.route) + '.</p>') + '</div></div>', 1);
    var M = p.meas;
    h += sec('meas', 'Measurement plan', 'Starting from ' + M.base + ', ' + (M.hold ? M.hold + '% holdout' : 'no holdout') + ', ' + M.credit.toLowerCase(), '<div class="vpd-grid"><div><span class="vpd-l">Starting number</span><p class="vpd-p">' + (p.edit.meas ? inp('meas.base', M.base, '$0.3M', 'sm') : '<b>' + M.base + '</b>') + ' of pipeline came from these accounts last quarter, without this initiative. Success is reaching ' + esc(M.goal) + '.</p><small class="vpd-src">From Salesforce opportunities</small></div><div><span class="vpd-l">Comparison group</span>' + sel('hold', M.hold + '%', ['0%', '5%', '10%', '20%']) + ' of accounts won’t see any of it<p class="vpd-p vpd-q">' + (M.hold ? 'That’s how you’ll know the lift is real, not accounts that would have bought anyway.' : 'Without one, you can’t tell lift from accounts that would have bought anyway.') + '</p><span class="vpd-l">How credit is shared</span>' + sel('credit', M.credit, ['Every touch gets a share', 'First touch gets it all', 'Last touch gets it all', 'Any touch before the opportunity']) + '</div></div>', 1);
    h += sec('appr', 'Approvals and compliance', needs ? needs + ' sign-off' + (needs === 1 ? '' : 's') + ' needed before launch' : 'All sign-offs done', (p.edit.appr ? '<div class="vpd-list">' + p.appr.map(function (a, n) { return '<div class="vpd-er vpd-era">' + inp('appr.' + n + '.0', a[0], 'Sign-off') + inp('appr.' + n + '.2', a[2], 'What they check') + '<select class="vpd-sel" data-pd-f="appr.' + n + '.1">' + owners.concat(owners.indexOf(a[1]) < 0 ? [a[1]] : []).map(function (o) { return '<option' + (o === a[1] ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select><label class="vpd-req"><input type="checkbox" data-pd-chk="appr.' + n + '.3"' + (a[3] ? ' checked' : '') + '>Required</label>' + rm('appr.' + n, a[0]) + '</div>'; }).join('') + '</div>' + add('appr', 'Add a sign-off') : '<div class="vpd-list">' + p.appr.map(function (a) { var dn = p.done[a[0]]; return '<div class="vpd-ap' + (a[3] ? '' : ' off') + (dn ? ' ok' : '') + '"><b>' + a[0] + '</b><span>' + esc(a[2]) + '</span><span class="vpd-who">' + (a[3] ? esc(a[1]) : '—') + '</span>' + (a[3] ? (dn ? '<em>' + I.check + 'Approved</em>' : '<button type="button" class="vie-lnk" data-pd-ask="' + esc(a[0]) + '">Ask ' + esc(first(a[1])) + ' →</button>') : '<button type="button" class="vie-lnk" data-pd-req="' + esc(a[0]) + '">Require it</button>') + '</div>'; }).join('') + '</div>'), 1);
    h += sec('ms', 'Milestones, dependencies and risks', p.ms.length + ' milestones, ' + p.deps.length + ' dependencies, ' + p.risks.length + ' risks', (p.edit.ms ? '<span class="vpd-l">Milestones</span>' + p.ms.map(function (m, n) { return '<div class="vpd-er vpd-erm"><input type="date" class="vpd-in" data-pd-f="ms.' + n + '.1" value="' + m[1] + '">' + inp('ms.' + n + '.0', m[0], 'Milestone') + inp('ms.' + n + '.2', m[2], 'What has to be true (optional)') + rm('ms.' + n, m[0]) + '</div>'; }).join('') + add('ms', 'Add a milestone') + '<div class="vpd-grid"><div><span class="vpd-l">Depends on</span>' + p.deps.map(function (d, n) { return '<div class="vpd-er vpd-er1">' + inp('deps.' + n, d, 'Dependency') + rm('deps.' + n, d) + '</div>'; }).join('') + add('deps', 'Add a dependency') + '</div><div><span class="vpd-l">Risks</span>' + p.risks.map(function (r, n) { return '<div class="vpd-erk"><div class="vpd-er vpd-er2">' + inp('risks.' + n + '.0', r[0], 'Risk') + '<select class="vpd-sel" data-pd-f="risks.' + n + '.1">' + ['Low', 'Medium', 'High'].map(function (o) { return '<option' + (o === r[1] ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>' + rm('risks.' + n, r[0]) + '</div>' + inp('risks.' + n + '.2', r[2], 'What we’ll do about it') + '</div>'; }).join('') + add('risks', 'Add a risk') + '</div></div>' : '<span class="vpd-l">Milestones</span><ol class="vpd-ms">' + p.ms.slice().sort(function (a, b) { return day(a[1]) - day(b[1]); }).map(function (m) { return '<li><time>' + fmtDate(m[1]) + '</time><b>' + esc(m[0]) + '</b>' + (m[2] ? '<small>' + esc(m[2]) + '</small>' : '') + '</li>'; }).join('') + '</ol><div class="vpd-grid"><div><span class="vpd-l">Depends on</span><ul class="vpd-ul">' + p.deps.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul></div><div><span class="vpd-l">Risks</span>' + p.risks.map(function (r) { return '<div class="vpd-rk"><b>' + esc(r[0]) + ' <em class="' + r[1].toLowerCase() + '">' + r[1] + '</em></b><small>' + esc(r[2]) + '</small></div>'; }).join('') + '</div></div>'), 1);
    return h + '</section>';
  }
  function wirePlanDetails() {
    var p = building && building.pd; if (!p) return;
    var rr = function () { var cp = $('.canvaspane'), sc = cp && cp.scrollTop; renderBuilding(); if (cp) cp.scrollTop = sc; };
    $$('details[data-pd]').forEach(function (d) { d.addEventListener('toggle', function () { var k = d.getAttribute('data-pd'); if (d.open) p.open[k] = 1; else delete p.open[k]; var a = $('[data-pd-all]'); if (a) a.textContent = Object.keys(p.open).length >= 5 ? 'Collapse all' : 'Expand all'; }); });
    var all = $('[data-pd-all]'); if (all) all.addEventListener('click', function () { var openAll = Object.keys(p.open).length < 5; ['bud', 'sales', 'meas', 'appr', 'ms'].forEach(function (k) { if (openAll) p.open[k] = 1; else delete p.open[k]; }); rr(); });
    $$('[data-pd-ch]').forEach(function (x) { x.addEventListener('change', function () { var n = +x.getAttribute('data-pd-ch'), v = Math.max(0, Math.min(100, +x.value || 0)), ch = p.bud.ch, rest = ch.filter(function (c, k) { return k !== n; }), rs = rest.reduce(function (s, c) { return s + c[1]; }, 0) || 1; ch[n][1] = v; rest.forEach(function (c) { c[1] = Math.round(c[1] / rs * (100 - v)); }); var d = 100 - ch.reduce(function (s, c) { return s + c[1]; }, 0); if (d && rest[0]) rest[0][1] += d; rr(); }); });
    $$('[data-pd-set]').forEach(function (x) { x.addEventListener('change', function () { var k = x.getAttribute('data-pd-set'); if (k === 'sdr') p.sales.sdr = +x.value; if (k === 'sla') p.sales.sla = x.value; if (k === 'hold') p.meas.hold = parseInt(x.value, 10); if (k === 'credit') p.meas.credit = x.value; rr(); }); });
    $$('[data-pd-ask]').forEach(function (x) { x.addEventListener('click', function () { var k = x.getAttribute('data-pd-ask'), a = p.appr.filter(function (y) { return y[0] === k; })[0]; x.outerHTML = '<em class="vpd-sent">Sent to ' + esc(first(a[1])) + '</em>'; chatSay('Sent the ' + k.toLowerCase() + ' request to <b>' + esc(a[1]) + '</b> with the draft attached. I’ll mark it approved when they reply.'); setTimeout(function () { p.done[k] = 1; if (route().page === 'new') rr(); }, 2500); }); });
    var walk = function (path) { var ks = path.split('.'), o = p; for (var n = 0; n < ks.length - 1; n++) o = o[ks[n]]; return [o, ks[ks.length - 1]]; };
    $$('[data-pd-edit]').forEach(function (x) { x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var k = x.getAttribute('data-pd-edit'); p.edit[k] = !p.edit[k]; rr(); }); });
    $$('[data-pd-f]').forEach(function (x) { var set = function () { var w = walk(x.getAttribute('data-pd-f')); w[0][w[1]] = x.value; }; x.addEventListener('change', set); x.addEventListener('input', set); });
    $$('[data-pd-chk]').forEach(function (x) { x.addEventListener('change', function () { var w = walk(x.getAttribute('data-pd-chk')); w[0][w[1]] = x.checked ? 1 : 0; }); });
    $$('[data-pd-rm]').forEach(function (x) { x.addEventListener('click', function () { var w = walk(x.getAttribute('data-pd-rm')); w[0].splice(+w[1], 1); rr(); }); });
    $$('[data-pd-add]').forEach(function (x) { x.addEventListener('click', function () { var k = x.getAttribute('data-pd-add'), arr = walk(k + '.x')[0], NEW = { appr: ['', 'Legal team', '', 1], ms: ['', new Date(TODAY + 14 * 864e5).toISOString().slice(0, 10), ''], deps: '', risks: ['', 'Medium', ''], 'sales.aes': [AES[0], ''] }; arr.push(JSON.parse(JSON.stringify(NEW[k]))); rr(); var f = $$('[data-pd-f^="' + k + '.' + (arr.length - 1) + '"]').filter(function (i) { return i.tagName === 'INPUT' && i.type === 'text'; })[0]; if (f) f.focus(); }); });
    $$('[data-pd-req]').forEach(function (x) { x.addEventListener('click', function () { var k = x.getAttribute('data-pd-req'); p.appr.forEach(function (y) { if (y[0] === k) { y[3] = 1; y[2] = 'Added by you'; } }); rr(); }); });
  }
  function renderBuilding() {
    var b = building, i = b.i, A = b.done ? b.A : b.A;
    var revs = Object.keys(b.reviewers);
    var h = '<div class="v-ihead vn-head"><div><span class="vn2-kick">New initiative · ' + (b.done ? (revs.length ? 'In review' : 'Draft for review') : 'Mojo is drafting') + '</span><h2 class="vn-goal">' + goalHtml(i) + '</h2>';
    h += '<div class="vn-presence">' + av(me(), 'xs') + b.with.map(function (id) { return av(person(id), 'xs'); }).join('') + av(null, 'xs') + '<span>' + (b.with.length ? 'You, ' + b.with.map(function (id) { return first(person(id).name); }).join(', ') + ' and Mojo are drafting' : 'You and Mojo are drafting') + '</span>';
    if (revs.length) h += '<span class="v-dotsep">·</span>' + revs.map(function (id) { var r = b.reviewers[id]; return '<span class="vn-rev ' + r + '">' + av(person(id), 'xs') + esc(first(person(id).name)) + ' ' + (r === 'ok' ? 'approved ✓' : r === 'note' ? 'left a note' : 'reviewing…') + '</span>'; }).join('');
    h += '</div></div>';
    if (!b.done) h += '<div class="vn-prog"><span>Planning ' + esc(NODES[Math.min(b.step, 5)].label) + '… ' + b.step + ' of 6</span><div class="v-goalbar"><i style="width:' + (b.step / 6 * 100) + '%"></i></div></div>';
    h += '</div>';
    h += canvas(i, A, b.state);
    if (b.done) h += planDetails(i, A) + dockHtml();
    $('#v-root').innerHTML = h;
    fitCanvas();
    if (b.done) { wireWorkspace(i); wireBuilding(); wirePlanDetails(); }
  }
  function budgetEst(k) { return Math.round(k * 1000 / 2950); }
  function miniTimeline(i) {
    var T0 = day(i.from), T1 = day(i.to), x = function (d) { return Math.max(0, Math.min(100, (day(d) - T0) / (T1 - T0) * 100)); };
    return '<div class="vn-mini">' + i.bars.map(function (b) { return '<i title="' + esc(b[1]) + '" style="left:' + x(b[2]) + '%;width:' + Math.max(4, x(b[3]) - x(b[2])) + '%"></i>'; }).join('') + '</div>';
  }
  function dockHtml() {
    var i = building.i, A = building.A, seatsUsed = [];
    i.bars.forEach(function (b) { if (seatsUsed.indexOf(b[5]) < 0) seatsUsed.push(b[5]); });
    var staff = []; seatsUsed.forEach(function (k) { var p = holderFor(k, i.id); if (staff.indexOf(p) < 0) staff.push(p); });
    var bud = A.media ? A.media.budget.total : 0;
    return '<div class="vn-dock"><button type="button" class="vn-dk vn-team" data-vn-team><small>Team</small><span class="vn-stack">' + staff.map(function (p) { return av(p, 'xs'); }).join('') + '</span><span class="vn-dk-v">' + esc(staffNames(i)) + '</span></button>' +
      '<div class="vn-dk vn-dk-bud"><span class="vn-dk-h"><small>Media budget</small><b data-vn-budv>$' + bud + 'k</b></span><input type="range" min="0" max="300" step="5" value="' + bud + '" data-vn-budget aria-label="Media budget"><span class="vn-dk-v" data-vn-est>' + (bud ? '≈ ' + budgetEst(bud) + ' opportunities' : 'No paid media') + '</span></div>' +
      '<div class="vn-dk vn-dk-runs"><small>Runs</small><b class="vn-dk-b">' + fmtDate(i.from) + ' – ' + fmtDate(i.to) + '</b><span class="vn-dk-v">' + Math.round((day(i.to) - day(i.from)) / 6048e5) + ' weeks</span></div>' +
      '<div class="vn-dk-actions"><button type="button" class="vn-share" data-vn-share>' + I.person + 'Share for review</button><button type="button" class="aud-feed-primary" data-v-launch>Add to plan</button></div></div>';
  }
  function wireBuilding() {
    var i = building.i;
    var l = $('[data-v-launch]'); if (l) l.addEventListener('click', launch);
    $$('[data-vn-tok]').forEach(function (b) { b.addEventListener('click', function () { tokPop(b, b.getAttribute('data-vn-tok')); }); });
    var r = $('[data-vn-budget]');
    if (r) r.addEventListener('input', function () {
      var v = +r.value; building.A.media.budget.total = v; $('[data-vn-budv]').textContent = '$' + v + 'k';
      $('[data-vn-est]').textContent = v ? '≈ ' + budgetEst(v) + ' opportunities' : 'No paid media';
      var node = $('[data-v-node="paid"]'); if (node) { var tmp = document.createElement('div'); tmp.innerHTML = nodeHtml(i, NODES[3], building.A); node.replaceWith(tmp.firstChild); var nn = $('[data-v-node="paid"]'); nn.addEventListener('click', function () { openDrawer(i, 'paid'); }); }
    });
    if (r) r.addEventListener('change', function () { chatSay('Media budget set to <b>$' + r.value + 'k</b>. ' + (+r.value ? 'That buys about ' + budgetEst(+r.value) + ' opportunities at today’s LinkedIn cost.' : 'I’ll lean on campaigns and AI answers instead.')); });
    var t = $('[data-vn-team]'); if (t) t.addEventListener('click', function () { teamPop(t); });
    var s = $('[data-vn-share]'); if (s) s.addEventListener('click', function () { sharePop(s); });
  }
  function tokPop(anchor, k) {
    var g = parseGoal(building.i.goal), opts = [];
    if (k === 'target') {
      var m = metricFrom(g), v = m.target;
      if (m.unit === '$M') opts = [0.5, 0.75, 1, 1.5, 2].map(function (f) { var x = Math.round(v * f * 10) / 10; return ['$' + x + 'M', '≈ $' + Math.round(x * 33) + 'k media · ' + Math.round(x * 1e6 / 50000) + ' opportunities']; });
      else if (m.unit === '%') opts = [-10, 0, 10, 20].map(function (d) { return [(v + d) + '%', d ? (d > 0 ? 'Stretch' : 'Safer') : 'What you said']; });
      else opts = [0.66, 1, 1.33].map(function (f) { var x = Math.round(v * f); return [x + ' ' + m.unit, f === 1 ? 'What you said' : f > 1 ? 'Stretch' : 'Safer']; });
      if (!g.target) opts = [['$1M', 'Small bet'], ['$2M', 'Mojo suggests'], ['$4M', 'Stretch']];
    } else if (k === 'segment') {
      opts = ['EMEA manufacturing', 'Mid-market healthcare', 'Enterprise fintech', 'Tier 1 named accounts', 'Open opportunities'].map(function (s) { return [s, '≈ ' + (90 + hnum(s) % 520) + ' accounts · ' + Math.round((90 + hnum(s) % 520) * 0.14) + ' surging']; });
    } else opts = [['end of Q1', 'Mar 31 · ' + Math.round((day('2027-03-31') - TODAY) / 6048e5) + ' weeks'], ['end of Q2', 'Jun 30 · ' + Math.round((day('2027-06-30') - TODAY) / 6048e5) + ' weeks'], ['end of Q3', 'Sep 30 · ' + Math.round((day('2027-09-30') - TODAY) / 6048e5) + ' weeks']];
    openPop(anchor, '<div class="vn-popl"><b>' + ({ target: 'Change the target', segment: 'Change who it’s for', by: 'Change the deadline' })[k] + '</b><p>Mojo re-plans the parts this touches.</p>' + opts.map(function (o) { return '<button type="button" class="vn-opt" data-v="' + esc(o[0]) + '"><b>' + esc(o[0]) + '</b><small>' + esc(o[1]) + '</small></button>'; }).join('') + '</div>', 320);
    $$('.vg-pop .vn-opt').forEach(function (o) { o.addEventListener('click', function () { closePop(true); retarget(k, o.getAttribute('data-v')); }); });
  }
  function retarget(k, val) {
    var i = building.i, g = parseGoal(i.goal), t = i.goal;
    if (k === 'target') t = g.target ? t.replace(g.target, val) : t + ' worth ' + val;
    if (k === 'segment' && /^[A-Z][a-z]/.test(val)) val = val.charAt(0).toLowerCase() + val.slice(1);
    if (k === 'segment') t = g.segment ? t.replace(g.segment, val) : t + ' from ' + val;
    if (k === 'by') t = g.byText ? t.replace(g.byText, val) : t + ' by ' + val;
    i.goal = t; var ng = parseGoal(t); i.parse = ng; i.metric = metricFrom(ng);
    if (ng.by && ng.by !== i.to) { var old = i.to; i.to = ng.by; i.bars.forEach(function (b) { if (b[3] === old || day(b[3]) > day(i.to)) b[3] = i.to; }); }
    if (k === 'segment') i.name = shortName((ng.kind === 'ai' ? 'AI answers on ' : '') + val);
    var fresh = synthFor(ng), hit = { target: ['paid', 'pipeline'], segment: ['audiences', 'content', 'campaigns', 'pipeline'], by: ['campaigns', 'pipeline'] }[k];
    hit.forEach(function (id) { building.state[id] = 'building'; });
    renderNew();
    setTimeout(function () {
      if (!building) return;
      hit.forEach(function (id) { var n = NODES.filter(function (x) { return x.id === id; })[0]; building.A[n.key] = fresh[n.key]; delete building.state[id]; });
      renderNew(); hit.forEach(function (id) { var el = $('[data-v-node="' + id + '"]'); if (el) el.classList.add('v-pop-in'); });
      chatSay(k === 'segment' ? 'Re-planned for <b>' + esc(val) + '</b>: ' + fresh.audiences.stats[0][0] + ' accounts, lead message “' + esc(fresh.content.message.angle) + '”.' : k === 'target' ? 'Target is now <b>' + esc(val) + '</b>. Media budget adjusted to $' + fresh.media.budget.total + 'k.' : 'Deadline moved to <b>' + fmtDate(i.to) + '</b>. Campaigns and tracking now run until then.');
    }, 700);
  }
  function ownerPop(anchor, iid, seat, what) {
    var i = initiative(iid) || (building && building.i.id === iid ? building.i : null); if (!i) return;
    var cur = holderFor(seat, iid);
    var rows = people().map(function (p) {
      var role = p.seats.map(function (k) { return D.seats[k] ? D.seats[k].name : ''; }).filter(Boolean)[0] || '';
      return '<button type="button" class="v-own-o' + (cur && cur.id === p.id ? ' on' : '') + '" data-own="' + p.id + '">' + av(p, 'xs') + '<span><b>' + esc(p.name) + (p.id === me().id ? ' (you)' : '') + '</b><small>' + esc(role) + '</small></span>' + (cur && cur.id === p.id ? '<em>✓</em>' : '') + '</button>';
    }).join('') + (seat !== i.owner ? '<button type="button" class="v-own-o' + (!cur ? ' on' : '') + '" data-own="mojo">' + av(null, 'xs') + '<span><b>Mojo covers it</b><small>No person needed</small></span>' + (!cur ? '<em>✓</em>' : '') + '</button>' : '');
    openPop(anchor, '<div class="vn-popl v-own"><b>Who owns ' + esc(what) + '?</b><p>' + esc(i.name) + '. Their decisions and tasks move with it.</p><div class="v-own-list">' + rows + '</div><form class="v-own-inv" data-own-inv><label>Someone not listed?</label><div><input type="text" placeholder="Name or work email" aria-label="Name or work email of the person to invite" required><button type="submit">Invite</button></div><small>They get an invite and land straight in their part of the plan.</small></form></div>', 320);
    var invF = $('.vg-pop [data-own-inv]'); if (invF) invF.addEventListener('submit', function (e) {
      e.preventDefault(); var raw = $('input', invF).value.trim(); if (!raw) return;
      var nm = /@/.test(raw) ? raw.split('@')[0].split(/[._-]+/).filter(Boolean).map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ') : raw.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      var np = { id: 'inv' + Date.now().toString(36), name: nm || raw, title: (D.seats[seat] ? D.seats[seat].name : 'Marketing') + ' · invited', seats: D.seats[seat] ? [seat] : [], invited: true, email: /@/.test(raw) ? raw : '' };
      var ok = S.org || org().id; S.invited = S.invited || {}; S.invited[ok] = (S.invited[ok] || []).concat([np]);
      if (i.assign && building && building.i === i) i.assign[seat] = np.id;
      else { S.assign = S.assign || {}; S.assign[iid] = S.assign[iid] || {}; S.assign[iid][seat] = np.id; }
      save(); closePop(true);
      chatSay('Invited <b>' + esc(np.name) + '</b>. They now own ' + esc(what) + ' on ' + esc(i.name) + ', and I’ll walk them through it when they join.');
      if (building && building.i === i) renderNew(); else render();
    });
    $$('.vg-pop [data-own]').forEach(function (b) { b.addEventListener('click', function () {
      var v = b.getAttribute('data-own'), np = v === 'mojo' ? null : person(v);
      if (i.assign && building && building.i === i) i.assign[seat] = v;
      else { S.assign = S.assign || {}; S.assign[iid] = S.assign[iid] || {}; S.assign[iid][seat] = v; save(); }
      closePop(true);
      chatSay((np ? '<b>' + esc(np.id === me().id ? 'You' : first(np.name)) + '</b> now own' + (np.id === me().id ? '' : 's') + ' ' : 'I’ll cover ') + esc(what) + ' on ' + esc(i.name) + '.' + (np && np.id !== me().id ? ' I moved their decisions to them and let them know.' : ''));
      if (building && building.i === i) renderNew(); else render();
    }); });
  }
  function ownBtn(iid, seat, what, inner) { return '<button type="button" class="v-ownbtn" data-own-i="' + iid + '" data-own-s="' + seat + '" data-own-w="' + esc(what) + '" title="Change who owns ' + esc(what) + '">' + inner + '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></button>'; }
  function wireOwn() {
    if (wireOwn.done) return; wireOwn.done = true;
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-own-i]'); if (!b) return; e.preventDefault(); e.stopPropagation(); ownerPop(b, b.getAttribute('data-own-i'), b.getAttribute('data-own-s'), b.getAttribute('data-own-w')); }, true);
  }
  function teamPop(anchor) {
    var i = building.i, seatsUsed = [];
    i.bars.forEach(function (b) { if (seatsUsed.indexOf(b[5]) < 0) seatsUsed.push(b[5]); });
    var h = '<div class="vn-popl"><b>Who’s on it</b><p>Mojo staffed it from your team. Change anyone; they’ll see their part in their feed.</p>' + seatsUsed.map(function (k) {
      var cur = holderFor(k, i.id), opts = people().map(function (p) { return '<option value="' + p.id + '"' + (cur && cur.id === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '<option value="mojo"' + (!cur ? ' selected' : '') + '>Mojo covers it</option>';
      return '<label class="vn-seat">' + av(cur, 'xs') + '<span>' + esc(D.seats[k].name) + '</span><select data-seat="' + k + '">' + opts + '</select></label>';
    }).join('') + '</div>';
    openPop(anchor, h, 360);
    $$('.vg-pop select[data-seat]').forEach(function (s) { s.addEventListener('change', function () {
      i.assign[s.getAttribute('data-seat')] = s.value; var p = s.value === 'mojo' ? null : person(s.value);
      s.parentNode.querySelector('.vg-av').outerHTML = av(p, 'xs');
      chatSay((p ? '<b>' + esc(first(p.name)) + '</b> now owns ' : 'I’ll cover ') + esc(D.seats[s.getAttribute('data-seat')].name.toLowerCase()) + ' for this.' + (p && p.id !== me().id ? ' I let them know.' : ''));
      var keep = $('.vg-pop'); renderNew(); if (keep && !document.body.contains(keep)) {}
    }); });
  }
  function sharePop(anchor) {
    var i = building.i, staffed = [];
    i.bars.forEach(function (b) { var p = holderFor(b[5], i.id); if (p && p.id !== me().id && staffed.indexOf(p.id) < 0) staffed.push(p.id); });
    var h = '<div class="vn-popl"><b>Share for review</b><p>Reviewers get it at the top of their feed and can comment on any card.</p>' + people().filter(function (p) { return p.id !== me().id; }).map(function (p) { return '<label class="vn-prow"><input type="checkbox" value="' + p.id + '"' + (staffed.indexOf(p.id) >= 0 || p.id === org().lead ? ' checked' : '') + '>' + av(p, 'xs') + '<span>' + esc(p.name) + '<small>' + (staffed.indexOf(p.id) >= 0 ? 'Staffed on this' : esc(p.title)) + '</small></span></label>'; }).join('') +
      '<textarea class="vn-note" rows="2">Can you look at the plan for ' + esc(i.name) + ' before I add it? Mainly the message and budget.</textarea><div class="vn-popa"><button type="button" class="vn-copy" data-vn-copy>Copy link</button><button type="button" class="aud-feed-primary" data-vn-send>Send</button></div></div>';
    openPop(anchor, h, 360);
    $('[data-vn-copy]').addEventListener('click', function (e) { try { navigator.clipboard.writeText(location.href); } catch (x) {} e.target.textContent = 'Link copied'; });
    $('[data-vn-send]').addEventListener('click', function () {
      var ids = $$('.vg-pop .vn-prow input:checked').map(function (x) { return x.value; }); if (!ids.length) return;
      closePop(true);
      ids.forEach(function (id) { building.reviewers[id] = 'wait'; });
      renderNew();
      chatSay('Sent to ' + ids.map(function (id) { return '<b>' + esc(first(person(id).name)) + '</b>'; }).join(', ') + '. It’s at the top of their feed.');
      ids.slice(0, 2).forEach(function (id, n) {
        setTimeout(function () {
          if (!building) return; var p = person(id), note = n === 0 && p.seats.indexOf('content') >= 0;
          building.reviewers[id] = note ? 'note' : 'ok'; renderNew();
          msg(id, note ? 'Message works. I’d swap the second ad for a customer quote; I’ll draft it.' : p.seats.indexOf('cmo') >= 0 ? 'Approved. Keep the 10% holdout so we can show the board real lift.' : 'Looks good from my side. Approved.', 'now');
          var el = $('.vn-rev.' + building.reviewers[id]); if (el) el.classList.add('v-pop-in');
        }, 1800 + n * 1700);
      });
    });
  }
  function launch() {
    var i = building.i; S.custom = (S.custom || []).concat([i]); S.open[i.id] = true; S.view = 'initiative'; S.mine = false; save();
    var who = staffNames(i); building = null;
    chatSay('Added <b>' + esc(i.name) + '</b> to the plan. ' + esc(who) + ' can see their parts in their feed.');
    location.hash = '#plan';
    setTimeout(function () { var rows = $$('.vg-group'); var last = rows[rows.length - 1]; if (last) { last.classList.add('v-new'); last.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 150);
  }
  function newChat() {
    chatReset([['mojo', 'What do you want to achieve? Type it on the page or here. I’ll plan the audiences, content, campaigns, media and AEO, and staff it with your team.']]);
    chips(GHOSTS.slice(0, 3));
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

  /* ---------- Chat: one side pane; team thread per initiative ---------- */
  function chatBody() { return $('.chatbody'); }
  function chatReset(msgs) { var body = chatBody(); if (!body) return; body.innerHTML = ''; msgs.forEach(function (m) { msg(m[0], m[1], m[2]); }); }
  function msg(who, html, when) {
    var body = chatBody(); if (!body) return null;
    var el = document.createElement('div');
    if (who === 'me') { el.className = 'chat-polish-user'; el.innerHTML = '<small>You</small><p></p>'; el.querySelector('p').textContent = html; }
    else if (who === 'mojo') { el.className = 'bubble chat-polish-assistant'; el.innerHTML = '<small>Mojo' + (when ? ' · ' + esc(when) : '') + '</small><p></p>'; el.querySelector('p').innerHTML = html; }
    else { var p = person(who) || routeTo(who, route().a); el.className = 'bubble chat-polish-assistant v-teammate'; el.innerHTML = '<small>' + esc(p.name) + (when ? ' · ' + esc(when) : '') + '</small><p></p>'; el.querySelector('p').textContent = html; }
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
  var ROLE_CHIPS = { ops: ['What’s not syncing?', 'Who changed lifecycle stages?'], cmo: ['Are we on track for Q1?', 'Who is overloaded?'], demand: ['What goes out this week?', 'Which handoffs slipped?'], paid: ['Where should the next dollar go?', 'Which ads are tired?'], content: ['What’s due from me?', 'What can’t buyers find?'], web: ['Which pages are costing us AI answers?', 'Who is waiting on me?'] };
  function homeChat() {
    var b = (D.brief || {})[lens()], d = b ? decision(b.rec[2]) : null, wd = new Date(TODAY).getUTCDay();
    var opener = b && d && isOpen(d) ? 'If you do one thing first: <b>' + esc(b.rec[0].charAt(0).toLowerCase() + b.rec[0].slice(1)) + '</b>. ' + esc(b.rec[1]) : 'You’re in good shape. Ask about any initiative or teammate, or tell me something new you want to achieve.';
    chatReset([['mojo', opener]]);
    var dayChip = wd <= 2 ? 'What changed last week?' : wd >= 4 ? 'Is everything ready for tomorrow’s sends?' : 'What’s at risk this week?';
    chips([dayChip].concat(ROLE_CHIPS[lens()] || []));
  }
  function syncChat() { setTimeout(chatWith, 0); atClose(); var r = route(); if (r.page === 'i' && initiative(r.a)) teamThread(r.a); else if (r.page === 'new') { if (!building) newChat(); } else homeChat(); }
  function reply(q) {
    var t = q.toLowerCase(), r = route(), i = r.page === 'i' ? initiative(r.a) : null;
    if (r.page === 'new' && !building) { startAsk(q, []); return null; }
    if (r.page === 'new' && building && building.stage === 'ask') { answerQ(q); return null; }
    if (r.page === 'new' && building && building.stage === 'ready' && /draft|go|yes|ready/i.test(q)) { draftFromBrief(); return null; }
    if (i && /dinner|direct mail|webinar|add (a|an)/.test(t)) {
      var A = assetsFor(i.id);
      if (A.journey && A.journey.programs) {
        var prog = { name: /dinner/.test(t) ? 'Executive dinner' : /mail/.test(t) ? 'Executive kit' : 'Webinar', type: /mail/.test(t) ? 'Direct mail' : 'Event', ch: [], status: 'draft', size: '10 Tier 1 accounts', metric: 'Mojo drafted the invite', isNew: true };
        A.journey.programs.push(prog);
        setTimeout(function () { renderWorkspace(i.id, 'canvas'); var n = $('[data-v-node="campaigns"]'); if (n) n.classList.add('v-pop-in'); }, 250);
        return 'Added <b>' + esc(prog.name) + '</b> for the 10 largest accounts to Campaigns. I drafted the invite; ' + esc(first(routeTo('content', i.id).name)) + ' should check the copy.';
      }
    }
    var see = function (label, hash) { return ' <a class="v-chat-link" href="' + HOME + hash + '">' + esc(label) + ' →</a>'; };
    /* Scripted answers for the key moments of a quarter: hand buying groups to sales, hear what sales said, swap a tool */
    if (/^(create|generate|grow|fill|drive|open|build|win|get)\b.*(pipeline|accounts|meetings|revenue|\$\d)/.test(t)) { building = null; location.hash = '#new'; setTimeout(function () { startAsk(q, []); }, 250); return null; }
    if (/(send|hand|route).*(buying groups?|ready accounts?|accounts?).*(sales|aes?|reps?)|buying groups? to (the )?(aes?|sales)/.test(t)) {
      S.hand = S.hand || {}; var rdy = acctAll().filter(function (a) { return a.stage === 'Sales-ready' && handState(a) === 'waiting' && !S.hand[a.slug]; }); rdy.forEach(function (a) { S.hand[a.slug] = 1; }); save();
      return rdy.length ? 'Sent <b>' + rdy.length + ' ready buying group' + (rdy.length === 1 ? '' : 's') + '</b>: ' + rdy.map(function (a) { return esc(a.name) + ' to ' + esc(first(a.ae)); }).join(', ') + '. Each went to Slack and Salesforce with who’s engaged, what they read, and three talking points. I’ll tell you when they accept or send one back.' + see('Lead routing', '#w/ops/routing') : 'Every ready buying group is already with its AE. I’ll tell you the moment a new one is ready.' + see('Lead routing', '#w/ops/routing');
    }
    if (/what did (sales|the aes?|reps?) (say|think)|sales (feedback|said)|what.*(aes?|sales) (said|told)/.test(t)) {
      var fb = fbRows(), all2 = acctAll(), ac2 = all2.filter(function (a) { return handState(a) === 'accepted'; }).length, rj2 = all2.filter(function (a) { return handState(a) === 'rejected'; }).length;
      return 'Sales accepted <b>' + ac2 + ' of ' + (ac2 + rj2) + '</b> handoffs this month. What they told me, and what I changed:<br>' + fb.map(function (f) { return '· ' + esc(first(f.who)) + ': “' + esc(f.said) + '” → ' + esc(f.change); }).join('<br>') + see('What sales told Mojo', '#w/ops/routing');
    }
    var swap = t.match(/(?:use|switch to|swap (?:in|to)|move to)\s+(hubspot|marketo|canva|figma|outreach|salesloft|our own [a-z ]+|our [a-z]+)(?:\s+(?:instead of|for|rather than)\s+([a-z ]+))?/);
    if (swap) {
      var tool = swap[1].replace(/\b\w/g, function (c) { return c.toUpperCase(); }).replace('Hubspot', 'HubSpot'), job = /hubspot|marketo|outreach|salesloft/.test(swap[1]) ? 3 : /canva|figma/.test(swap[1]) ? 2 : 4; S.jobs = S.jobs || [1, 1, 0, 1, 0, 1]; S.jobs[job] = 0; save();
      return 'Done. <b>' + esc(JOBS[job][1]) + '</b> now runs in <b>' + esc(tool) + '</b>' + (swap[2] ? ' instead of ' + esc(swap[2].trim().replace(/\b\w/g, function (c) { return c.toUpperCase(); })) : '') + '. I’ll send my decisions on who, what and where to ' + esc(tool) + ' and read the results back, so your plan and reports don’t change.' + see('Who does what', '#w/ops/jobs');
    }
    if (/changed last week/.test(t)) { var bb = D.brief[lens()]; return bb.last.map(function (x) { return '· ' + esc(x); }).join('<br>') + see('Your brief', '#plan'); }
    if (/ready for tomorrow/.test(t)) { var nx = []; Object.keys(D.touches || {}).forEach(function (iid) { (D.touches[iid] || []).forEach(function (l) { l.items.forEach(function (it) { if (day(it[0]) === TODAY + 864e5) nx.push(it[1] + ' (' + initiative(iid).name + ')'); }); }); }); return (nx.length ? '<b>' + nx.length + ' go out tomorrow</b>, all approved:<br>' + nx.map(function (x) { return '· ' + esc(x); }).join('<br>') : 'Nothing goes out tomorrow.') + see('What goes out', '#w/campaigns'); }
    if (/wrap|weekly update/.test(t)) { setTimeout(function () { var b = $('[data-v-wrap]'); if (b) wrapPop(b); else location.hash = '#reports/wraps'; }, 200); return 'Here’s this week’s wrap. Edit it, then post it to #marketing.' + see('Past wraps', '#reports/wraps'); }
    if (/report|board|qbr/.test(t)) return 'Your reports are in Reports, with what changed since last time. For a new one, pick the sections and Mojo keeps it up to date.' + see('Reports', '#reports');
    if (/at risk/.test(t)) return 'Two things: <b>win-back</b> is at 82% of pace, and 60% of the media budget is spent with only 25% of the quarter gone.' + see('Risks on your plan', '#plan');
    if (/overloaded/.test(t)) return '<b>Sam</b> has about 3 hours of requests and decisions, the most on the team. Jordan has 5 things to do. Everyone else is light.' + see('Team feeds', '#feed/team');
    if (/goes out this week/.test(t)) return '<b>' + weekTouches(TODAY, TODAY + 4 * 864e5) + ' touches</b> reach buyers through Saturday, across healthcare, win-back and the launch.' + see('Campaigns overview', '#w/campaigns');
    if (/handoffs? slipped/.test(t)) return '3 sales-ready healthcare accounts waited over 6 hours for an SDR. Everything else was on time.' + see('Your feed', '#feed');
    if (/next dollar/.test(t)) return 'LinkedIn: <b>$2,950</b> per opportunity for healthcare, against $7,100 on Google. I’d move $18k.' + see('What to fund next', '#w/pipeline/improve');
    if (/ads? (are )?tired|tired ads/.test(t)) return '<b>“Every buyer. One flow.”</b> is shown 7.2 times per person and clicks fell 60%. “Keep momentum” is slipping too.' + see('Media, Improve', '#w/media/improve');
    if (/due from me/.test(t)) { var mine2 = requests(function (r2) { return rqTo(r2).id === me().id; }); return (mine2.length ? mine2.map(function (r2) { return '· ' + esc(r2.title) + ', ' + esc(dueText(rqDue(r2))); }).join('<br>') : 'Nothing is due from you.') + see('Your feed', '#feed'); }
    if (/can.t buyers find|gaps?/.test(t)) return 'The <b>CIO</b> has nothing live at the decide stage, and <b>Procurement</b> has nothing before it. Both show up late in deals.' + see('Content, Improve', '#w/content/improve');
    if (/costing us ai|pages.*ai answers/.test(t)) return 'The <b>pricing page</b>: engines quote last year’s prices in 3 of 4 answers. HIPAA scope is next.' + see('Content, Improve', '#w/content/improve');
    if (/waiting on me/.test(t)) { var wm = requests(function (r2) { return rqTo(r2).id === me().id; }); return (wm.length ? wm.map(function (r2) { return '· ' + esc(first(rqFrom(r2).name)) + ': ' + esc(r2.title); }).join('<br>') : 'No one is waiting on you.') + see('Your feed', '#feed'); }
    if (/block|waiting|whom|status/.test(t)) {
      var o = openDecisions(function (d) { return !i || d.initiative === i.id; });
      if (!o.length) return 'Nothing is blocked. Everything else is running.';
      return '<b>' + o.length + ' waiting:</b><br>' + o.slice(0, 5).map(function (d) { return '· ' + esc(first(routeTo(d.seat, d.initiative).name)) + ': ' + esc(d.title); }).join('<br>') + (o.length > 5 ? '<br>· and ' + (o.length - 5) + ' more' : '');
    }
    if (i && /\bads?\b|creative|message/.test(t)) { setTimeout(function () { openDrawer(i, 'content'); }, 200); return 'Opened Message & creative. Three ads are fatigued; the new angle is waiting on ' + esc(first(routeTo('content', i.id).name)) + '.'; }
    if (/behind|win-?back/.test(t)) return 'Win-back is at <b>82% of pace</b>: 17 of 40 re-engaged, 21 needed by now. The executive dinners on Dec 16 cover the 10 largest, which should close most of the gap.';
    if (/track|quarter|pace|pipeline|goal|q1/.test(t)) return '<b>$' + D.goal.now + 'M of $' + D.goal.target + 'M</b>, ' + D.goal.pace + '% of pace. Healthcare is ahead; win-back is behind.' + see('Pipeline', '#w/pipeline');
    if (/budget|spend|linkedin|google/.test(t)) return 'For surging healthcare accounts LinkedIn costs <b>$2,950</b> per opportunity and Google <b>$7,100</b>. I’d move $18k.';
    if (/^(fill|add|grow|get|launch|cut|win|drive|plan|create|generate|build|open|set)\b/.test(t)) { building = null; location.hash = '#new'; setTimeout(function () { startAsk(q, []); }, 250); return null; }
    if (i) return '<b>' + esc(i.name) + ':</b> ' + esc(metricText(i.metric)) + ', ' + paceText(i.metric.pace) + '. ' + openDecisions(function (d) { return d.initiative === i.id; }).length + ' decisions open.';
    return 'Try “who is waiting on whom?” or tell me something new you want to achieve.';
  }
  function wireChat() {
    var form = $('#aud-chat-form'); if (!form || form.dataset.vision) return;
    form.dataset.vision = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault(); e.stopImmediatePropagation();
      var f = $('textarea', form), q = f.value.trim(); if (!q) return;
      var el = msg('me', q), at = mentionsIn(q); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); atClose();
      if (el && at.length) el.querySelector('p').innerHTML = esc(q).replace(/@([A-Z][a-z]+(?: [A-Z][a-z]+)?)/g, function (m, n) { return at.some(function (p) { return p.name === n || first(p.name) === n; }) ? '<span class="v-at">@' + n + '</span>' : m; });
      if (at.length) { pullIn(at, q); return; }
      setTimeout(function () { var a = reply(q); if (a) chatSay(a); }, 420);
    }, true);
    var f = $('textarea', form);
    f.placeholder = 'Ask Mojo anything, or @ a teammate…';
    f.addEventListener('input', function () { atCheck(f); });
    f.addEventListener('click', function () { atCheck(f); });
    f.addEventListener('keydown', function (e) {
      var m = $('.v-atmenu'); if (!m) return;
      var items = $$('[data-at]', m), k = items.findIndex(function (x) { return x.classList.contains('on'); });
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items.forEach(function (x) { x.classList.remove('on'); }); k = (k + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items[k].classList.add('on'); items[k].scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); if (items[k]) atPick(f, items[k].getAttribute('data-at')); }
      else if (e.key === 'Escape') { e.preventDefault(); atClose(); }
    }, true);
    window.addEventListener('resize', atClose);
  }

  /* ---------- Chat: @mention teammates and bring them into the thread ---------- */
  var CHAT_WITH = {};
  function chatKey() { var r = route(); return r.page === 'i' ? 'i:' + r.a : 'home'; }
  function mentionsIn(q) { return people().filter(function (p) { return p.id !== me().id && (q.indexOf('@' + p.name) > -1 || new RegExp('@' + first(p.name) + '\\b').test(q)); }); }
  function atClose() { $$('.v-atmenu').forEach(function (m) { m.remove(); }); }
  function atCheck(f) {
    var pre = f.value.slice(0, f.selectionStart), m = pre.match(/(^|\s)@([A-Za-z]*)$/);
    if (!m) return atClose();
    var q = m[2].toLowerCase(), r = route(), here = r.page === 'i' ? initiative(r.a) : null;
    var list = people().filter(function (p) { return p.id !== me().id && (!q || p.name.toLowerCase().split(' ').some(function (w) { return w.indexOf(q) === 0; })); });
    if (here) list.sort(function (a, b) { return (onIni(b, here) ? 1 : 0) - (onIni(a, here) ? 1 : 0); });
    if (!list.length) return atClose();
    var menu = $('.v-atmenu'); if (!menu) { menu = document.createElement('div'); menu.className = 'v-atmenu'; menu.setAttribute('role', 'listbox'); document.body.appendChild(menu); }
    menu.innerHTML = '<div class="v-atmenu-h">' + (here ? 'People on ' + esc(here.name) + ' first' : 'Bring someone into this chat') + '</div>' + list.slice(0, 7).map(function (p, n) { return '<button type="button" role="option" class="v-atmenu-i' + (n === 0 ? ' on' : '') + '" data-at="' + p.id + '">' + av(p, 'sm') + '<span><b>' + esc(p.name) + '</b><small>' + esc(p.title) + (here && onIni(p, here) ? ' · on this initiative' : '') + '</small></span></button>'; }).join('');
    var rc = f.closest('.aud-chat-composer, .chatfoot').getBoundingClientRect();
    menu.style.left = rc.left + 'px'; menu.style.width = Math.min(rc.width, 340) + 'px'; menu.style.bottom = (window.innerHeight - rc.top + 8) + 'px';
    $$('[data-at]', menu).forEach(function (b) { b.addEventListener('mousedown', function (e) { e.preventDefault(); atPick(f, b.getAttribute('data-at')); }); b.addEventListener('mouseenter', function () { $$('[data-at]', menu).forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); }); });
  }
  function onIni(p, i) { return (i.bars || []).some(function (b) { var h = holderFor(b[5], i.id); return h && h.id === p.id; }) || (i.owner === p.id); }
  function atPick(f, id) {
    var p = person(id), pos = f.selectionStart, pre = f.value.slice(0, pos).replace(/@([A-Za-z]*)$/, '@' + first(p.name) + ' ');
    f.value = pre + f.value.slice(pos); f.focus(); f.setSelectionRange(pre.length, pre.length); f.dispatchEvent(new Event('input', { bubbles: true })); atClose();
  }
  function pullIn(list, q) {
    var k = chatKey(), w = CHAT_WITH[k] = CHAT_WITH[k] || [], fresh = list.filter(function (p) { return w.indexOf(p.id) < 0; });
    fresh.forEach(function (p) { w.push(p.id); });
    chatWith();
    if (fresh.length) { var n = sysLine(fresh.map(function (p) { return first(p.name); }).join(' and ') + (fresh.length > 1 ? ' were' : ' was') + ' added to this chat. They’ll also get it in Slack.'); }
    list.forEach(function (p, n) {
      setTimeout(function () {
        var t = msg(p.id, '…'); if (!t) return; t.classList.add('v-typing'); t.querySelector('small').textContent = p.name;
        setTimeout(function () { t.classList.remove('v-typing'); t.querySelector('small').textContent = p.name + ' · now'; t.querySelector('p').textContent = mateReply(p, q); var b = chatBody(); b.scrollTop = b.scrollHeight; }, 1400);
      }, 700 + n * 1300);
    });
  }
  function sysLine(text) { var b = chatBody(); if (!b) return; var el = document.createElement('div'); el.className = 'v-chatsys'; el.textContent = text; b.append(el); b.scrollTop = b.scrollHeight; return el; }
  function mateReply(p, q) {
    var r = route(), d = openDecisions(function (x) { return routeTo(x.seat, x.initiative).id === p.id && (r.page !== 'i' || x.initiative === r.a); })[0];
    if (/\?\s*$/.test(q) && !d) return 'Good question. Let me check and get back to you in a few minutes.';
    if (d) return 'Saw it. I’m on “' + d.title.replace(/\.$/, '') + '” and will decide by end of day.';
    return 'Got it, thanks. I’ll take a look this afternoon.';
  }
  function chatWith() {
    var pane = $('.chatpane'), form = $('#aud-chat-form'); if (!pane || !form) return;
    var el = $('.v-chatwith', pane), ids = CHAT_WITH[chatKey()] || [];
    if (!ids.length) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.className = 'v-chatwith'; form.parentNode.insertBefore(el, form); }
    var ppl = ids.map(person).filter(Boolean);
    el.innerHTML = '<span class="v-team">' + ppl.map(function (p) { return av(p, 'xs'); }).join('') + '</span><span class="v-chatwith-t">You, Mojo and ' + esc(ppl.map(function (p) { return first(p.name); }).join(', ')) + '</span><button type="button" class="v-chatwith-add" data-v-atadd>+ Add</button>';
    $('[data-v-atadd]', el).addEventListener('click', function () { var f = $('textarea', form); f.value = (f.value && !/\s$/.test(f.value) ? f.value + ' ' : f.value) + '@'; f.focus(); f.setSelectionRange(f.value.length, f.value.length); atCheck(f); });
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
    var navC = false; try { navC = localStorage.getItem('mojo-vision-navclosed') === '1'; } catch (e) {} document.body.classList.toggle('mojo-nav-expanded', !navC);
    var box = $('#chatOn');
    var phone = window.matchMedia && window.matchMedia('(max-width: 640px)').matches; if (phone) document.body.classList.add('v-phone');
    /* On a phone the page comes first; chat opens full screen from the bottom bar */
    try { var c = localStorage.getItem('mojo-vision-chat'); if (!phone && (c === null || c === '1')) { box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); } } catch (e) {}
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
