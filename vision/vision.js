/* Mojo Vision: shell, state and page renderers. Reads window.MojoVisionData. */
(function () {
  'use strict';
  var D = window.MojoVisionData;
  var KEY = 'mojo-vision-v1';
  var FIRST_ID = { small: 'dana', team: 'jordan', large: 'jordan' };

  /* ---------- State (per viewer, light) ---------- */
  var S = { org: 'team', person: 'jordan', resolved: {}, picks: {}, custom: [], chat: false, log: [] };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) S = Object.assign(S, saved); } catch (e) {}
  var qs = new URLSearchParams(location.search);
  if (qs.get('org') && D.orgs[qs.get('org')]) S.org = qs.get('org');
  if (qs.get('as')) S.person = qs.get('as');
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  var fresh = {}; // asks resolved on this page view, kept visible with their handoff

  /* ---------- Helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function org() { return D.orgs[S.org] || D.orgs.team; }
  function people() { return org().people; }
  function person(id) { return people().filter(function (p) { return p.id === id; })[0]; }
  function me() { var p = person(S.person); if (!p) { p = person(FIRST_ID[S.org]) || people()[0]; S.person = p.id; } return p; }
  function lead() { return person(org().lead); }
  function holder(seat) { return people().filter(function (p) { return p.seats.indexOf(seat) > -1; })[0] || null; }
  function covered() { return D.seatOrder.filter(function (s) { return !holder(s); }); }
  /* Seats this person answers for: their own, plus uncovered seats if they lead. */
  function mySeats(p) {
    p = p || me();
    var s = p.seats.slice();
    if (p.id === org().lead) covered().forEach(function (c) { s.push(c); });
    return s;
  }
  /* In a pod org, the pod that owns the outcome gets the ask. */
  function holderFor(seat, oid) {
    var hs = people().filter(function (p) { return p.seats.indexOf(seat) > -1; });
    if (!hs.length) return null;
    var pods = org().pods;
    if (oid && pods) {
      var pod = pods.filter(function (x) { return x.outcomes.indexOf(oid) > -1; })[0];
      var inPod = pod && hs.filter(function (p) { return p.pod === pod.name; })[0];
      if (inPod) return inPod;
      var noPod = hs.filter(function (p) { return !p.pod; })[0];
      if (noPod) return noPod;
    }
    return hs[0];
  }
  function routeTo(seat, oid) { return holderFor(seat, oid) || lead(); }
  function nameFor(seat) { var h = holder(seat); return h ? h.name : 'Mojo'; }
  function first(name) { return name.split(' ')[0]; }
  function station(id) { return D.stations.filter(function (s) { return s.id === id; })[0]; }
  function myStations(p) {
    var out = [];
    mySeats(p).forEach(function (s) { (D.seats[s].focus || []).forEach(function (f) { if (out.indexOf(f) < 0) out.push(f); }); });
    return out;
  }
  function ask(id) { return D.asks.filter(function (a) { return a.id === id; })[0]; }
  function parentOf(a) { return D.asks.filter(function (x) { return x.unlocks === a.id; })[0]; }
  function askOpen(a) {
    if (S.resolved[a.id]) return false;
    if (a.hidden) { var p = parentOf(a); return !!(p && S.resolved[p.id]); }
    return true;
  }
  function outcomes() { return D.outcomes.concat(S.custom || []); }
  function outcome(id) { return outcomes().filter(function (o) { return o.id === id; })[0]; }
  /* A station's live view: base data, updated by resolved asks. */
  function st(o, sid) {
    var base = Object.assign({}, o.stations[sid]);
    D.asks.forEach(function (a) {
      if (a.outcome === o.id && a.station === sid && S.resolved[a.id] && a.done) { base.state = a.done.state; base.answer = a.done.answer; }
    });
    var open = D.asks.filter(function (a) { return a.outcome === o.id && a.station === sid && askOpen(a); });
    if (open.length) { base.state = 'needs'; if (!base.ask || S.resolved[base.ask]) base.answer = open[0].title; }
    else if (base.state === 'needs') base.state = 'working';
    return base;
  }
  function openAsks(filter) { return D.asks.filter(function (a) { return askOpen(a) && (!filter || filter(a)); }); }
  function asksForMe() { var id = me().id; return openAsks(function (a) { return routeTo(a.seat, a.outcome).id === id; }); }
  function onOutcome(o, p) {
    p = p || me();
    var seats = mySeats(p);
    if (p.pod && org().pods) { var pod = org().pods.filter(function (x) { return x.name === p.pod; })[0]; return !!pod && pod.outcomes.indexOf(o.id) > -1; }
    if (seats.indexOf(o.ownerSeat) > -1 || seats.indexOf('cmo') > -1) return true;
    return D.stations.some(function (s) { var x = o.stations[s.id]; return x && x.state !== 'idle' && seats.indexOf(x.seat) > -1; });
  }
  function fmt(m, v) { if (m.fmt === '$M') return '$' + v + 'M'; if (m.fmt === '%') return v + '%'; return String(v); }
  function pct(m) { return m.target ? Math.min(100, Math.round(m.now / m.target * 100)) : 0; }
  function paceHtml(m) {
    if (m.pace == null) return '<span class="pace muted">Just started</span>';
    var cls = m.pace >= 100 ? 'ahead' : (m.pace < 90 ? 'behind' : '');
    return '<span class="pace ' + cls + '">' + esc(m.paceNote || (m.pace + '% of pace')) + '</span>';
  }
  var STATE_LABEL = { done: 'Answered', working: 'Mojo is running it', needs: 'Needs a person', idle: 'Not in this outcome' };

  /* ---------- Small visuals ---------- */
  var ICON = {
    today: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/></svg>',
    blueprint: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M2 6h12M6 6v8M10 6v8"/></svg>',
    outcomes: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="3"/><circle cx="8" cy="8" r=".6" fill="currentColor"/></svg>',
    fits: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 4l4-2 4 2 4-2v10l-4 2-4-2-4 2z"/><path d="M6 2v10M10 4v10"/></svg>',
    plus: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 3v10M3 8h10"/></svg>',
    chev: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 10l3-3 3 3"/></svg>',
    check: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 8.5l3 3 7-7"/></svg>',
    baton: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 8h10M9 4.5L12.5 8 9 11.5"/></svg>',
    arrow: '→'
  };
  function fishSvg(state, scale) {
    if (!window.MojoCompanions) return '';
    return window.MojoCompanions.render('koi', { color: 'purple', state: state || 'idle', scale: scale || 1, bounds: 'compact', glow: false });
  }
  function av(p, size) {
    var cls = 'av' + (size ? ' ' + size : '');
    if (!p) return '<span class="' + cls + ' mojo" title="Mojo">' + fishSvg('idle', 1) + '</span>';
    return '<span class="' + cls + '" title="' + esc(p.name + ' · ' + p.title) + '">' + esc(p.initials) + '</span>';
  }
  function avSeat(seat, size) { return av(holder(seat), size); }
  function dot(state) { return '<span class="dot ' + state + '"></span>'; }
  var STATE_COLOR = { done: 'var(--done)', working: 'var(--working)', needs: 'var(--needs)', idle: 'var(--idle)' };

  /* The loop ring: six arcs, one per question. Focus dims the seats you don't hold. */
  function ring(states, o) {
    o = o || {};
    var size = o.size || 96, labels = !!o.labels;
    var sw = o.sw || Math.max(5, size * 0.085);
    var pad = labels ? (o.pad || 46) : 2;
    var r = size / 2 - sw / 2 - pad, c = size / 2;
    var focus = o.focus || [];
    function pt(a, rr) { var t = (a - 90) * Math.PI / 180; return [c + rr * Math.cos(t), c + rr * Math.sin(t)]; }
    var out = '<svg class="ring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="Loop status">';
    D.stations.forEach(function (s, i) {
      var a0 = i * 60 + 3.5, a1 = (i + 1) * 60 - 3.5;
      var p0 = pt(a0, r), p1 = pt(a1, r);
      var state = states[s.id] || 'idle';
      var dim = focus.length && focus.indexOf(s.id) < 0;
      out += '<path class="seg ' + state + '" d="M' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) + ' A' + r + ' ' + r + ' 0 0 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) +
        '" stroke="' + STATE_COLOR[state] + '" stroke-width="' + (dim ? sw * 0.6 : sw) + '" opacity="' + (dim ? 0.3 : 1) + '"><title>' + esc(s.w + ': ' + STATE_LABEL[state]) + '</title></path>';
      if (labels) {
        var lp = pt(i * 60 + 30, r + sw / 2 + 8);
        var anchor = lp[0] > c + 4 ? 'start' : lp[0] < c - 4 ? 'end' : 'middle';
        out += '<text class="lbl' + (focus.indexOf(s.id) > -1 ? ' mine' : '') + '" x="' + lp[0].toFixed(1) + '" y="' + (lp[1] + 3.5).toFixed(1) + '" text-anchor="' + anchor + '">' + esc(s.w.toUpperCase()) + '</text>';
      }
    });
    if (labels && size >= 200) {
      // Proof feeds back into Who: a small return arrow inside the ring.
      var rb = r - sw / 2 - 9, b0 = pt(-40, rb), b1 = pt(-4, rb);
      out += '<path class="back" d="M' + b0[0].toFixed(1) + ' ' + b0[1].toFixed(1) + ' A' + rb + ' ' + rb + ' 0 0 1 ' + b1[0].toFixed(1) + ' ' + b1[1].toFixed(1) + '"/>';
      var tip = pt(0, rb);
      out += '<path d="M' + (tip[0] - 4).toFixed(1) + ' ' + (tip[1] - 3.5).toFixed(1) + ' L' + (tip[0] + 1).toFixed(1) + ' ' + tip[1].toFixed(1) + ' L' + (tip[0] - 4).toFixed(1) + ' ' + (tip[1] + 3.5).toFixed(1) + '" fill="none" stroke="var(--ink-35)" stroke-width="1"/>';
    }
    if (o.center) {
      out += '<text class="center-n" x="' + c + '" y="' + (c + (o.centerLabel ? 4 : 9)) + '" text-anchor="middle" style="font-size:' + Math.round(size * (labels ? 0.12 : 0.24)) + 'px">' + esc(o.center) + '</text>';
      if (o.centerLabel) out += '<text class="center-l" x="' + c + '" y="' + (c + 20) + '" text-anchor="middle">' + esc(o.centerLabel) + '</text>';
    }
    return out + '</svg>';
  }
  function statesOf(o) { var x = {}; D.stations.forEach(function (s) { x[s.id] = st(o, s.id).state; }); return x; }

  function toast(html) {
    var t = $('.toast') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'toast' }));
    t.innerHTML = html;
    t.classList.add('show');
    clearTimeout(t._t);
    t._t = setTimeout(function () { t.classList.remove('show'); }, 3600);
  }
  function hop() { var f = $('.v-fish'); if (!f) return; f.classList.remove('hop'); void f.offsetWidth; f.classList.add('hop'); }

  /* ---------- Ask cards (the handoffs) ---------- */
  function askCard(a, opts) {
    opts = opts || {};
    var o = outcome(a.outcome), s = station(a.station);
    var coveredSeat = !holder(a.seat);
    var hto = a.handoff ? holderFor(a.handoff.seat, a.outcome) : null;
    var then = a.handoff ? (hto ? first(hto.name) : 'Mojo') : '';
    var pick = S.picks[a.id] || (a.choices ? (a.choices.filter(function (c) { return c.pick; })[0] || a.choices[0]).id : null);
    var h = '<div class="ask" data-ask="' + a.id + '">';
    h += '<div class="ask-meta">' + dot('needs') + '<span class="tag">' + esc(s.w) + ' · ' + esc(s.name) + '</span>';
    if (opts.showOutcome !== false) h += '<span class="sep">·</span><a href="outcome.html?id=' + o.id + '&s=' + s.id + '">' + esc(o.short) + '</a>';
    if (coveredSeat) h += '<span class="sep">·</span><span>Mojo is covering ' + esc(D.seats[a.seat].name) + '</span>';
    else if (opts.showWho) h += '<span class="sep">·</span><span>' + esc(routeTo(a.seat, a.outcome).name) + '</span>';
    h += '</div><h4>' + esc(a.title) + '</h4><p>' + esc(a.body) + '</p>';
    if (a.choices) {
      h += '<div class="choices" role="radiogroup">';
      a.choices.forEach(function (c) {
        h += '<button type="button" class="choice' + (c.id === pick ? ' on' : '') + '" data-choice="' + c.id + '" role="radio" aria-checked="' + (c.id === pick) + '"><span class="rad"></span><b>' + esc(c.label) + '</b><span>' + esc(c.line) + '</span><small class="' + (c.pick ? 'pick' : '') + '">' + esc(c.note || '') + '</small></button>';
      });
      h += '</div>';
    }
    if (a.evidence) h += '<ul class="ev">' + a.evidence.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>';
    if (opts.readOnly) {
      h += '<div class="actions"><span class="who-line">' + av(routeTo(a.seat, a.outcome), 'sm') + ' Waiting on ' + esc(routeTo(a.seat, a.outcome).name) + '</span></div>';
    } else {
      h += '<div class="actions"><button class="btn" data-do>' + esc(a.cta) + '</button>';
      if (a.alt) h += '<button class="btn ghost" data-alt>' + esc(a.alt) + '</button>';
      if (then) h += '<span class="then">Then ' + ICON.arrow + ' ' + esc(then) + '</span>';
      h += '</div>';
    }
    return h + '</div>';
  }
  function resolvedCard(a) {
    var h = '<div class="ask resolved" data-ask="' + a.id + '"><div class="done-line"><span class="dot done"></span><b>' + esc(a.title) + '</b></div>';
    if (a.handoff) {
      var to = holderFor(a.handoff.seat, a.outcome);
      var toMe = to && to.id === me().id;
      h += '<div class="baton">' + ICON.baton + (toMe ? 'Next one is yours: <b>' + esc(a.handoff.text) + '</b>' : 'Handed to <b>' + esc(to ? to.name : 'Mojo') + '</b> · ' + esc(a.handoff.text)) + '</div>';
    } else {
      h += '<div class="baton">' + ICON.check + ' Done. Mojo is on it.</div>';
    }
    return h + '</div>';
  }
  function resolve(a, viaAlt) {
    S.resolved[a.id] = Date.now();
    fresh[a.id] = true;
    save();
    hop();
    var msg = ICON.check + ' <span><b>' + esc(a.title.split('.')[0]) + '</b></span>';
    if (a.handoff) {
      var to = holderFor(a.handoff.seat, a.outcome);
      msg = ICON.baton + ' <span>' + (to && to.id === me().id ? 'Next up for you: ' : 'Handed to <b>' + esc(to ? to.name : 'Mojo') + '</b>: ') + esc(a.handoff.text) + '</span>';
    }
    toast(msg);
    renderNav();
    if (page.rerender) page.rerender();
  }
  function wireAsks(root) {
    $$('.ask[data-ask]', root).forEach(function (el) {
      var a = ask(el.getAttribute('data-ask'));
      if (!a || el.classList.contains('resolved')) return;
      $$('[data-choice]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          S.picks[a.id] = b.getAttribute('data-choice'); save();
          $$('[data-choice]', el).forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
        });
      });
      var go = $('[data-do]', el); if (go) go.addEventListener('click', function () { resolve(a); });
      var alt = $('[data-alt]', el);
      if (alt) alt.addEventListener('click', function () {
        if (/^(Shift|Approve)/.test(a.alt)) resolve(a, true);
        else openChat(a.alt + ': ' + a.title);
      });
    });
  }
  function askList(list) {
    var ids = list.map(function (a) { return a.id; });
    var done = Object.keys(fresh).map(ask).filter(function (a) { return a && ids.indexOf(a.id) < 0; });
    var html = done.map(resolvedCard).join('') + list.map(function (a) { return askCard(a); }).join('');
    return html;
  }

  /* ---------- Shell ---------- */
  var page = {};
  function buildShell() {
    var shell = document.createElement('div');
    shell.className = 'v-shell';
    shell.innerHTML = '<nav class="v-nav" aria-label="Mojo"></nav><main class="v-main"><div class="v-page" id="page"></div></main><aside class="v-chat" aria-label="Ask Mojo"></aside>';
    document.body.prepend(shell);
    var fish = document.createElement('button');
    fish.className = 'v-fish'; fish.type = 'button'; fish.setAttribute('aria-label', 'Ask Mojo');
    fish.innerHTML = '<span class="art"></span><span class="bubble"></span>';
    document.body.appendChild(fish);
    fish.addEventListener('click', function () { openChat(); });
    renderNav();
    renderChat();
    document.addEventListener('keydown', function (e) { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); openChat(); } });
  }
  function renderNav() {
    var nav = $('.v-nav'); if (!nav) return;
    var cur = document.body.getAttribute('data-page');
    var p = me(), n = asksForMe().length, mineSt = myStations();
    var link = function (href, id, label, icon, extra) { return '<a class="v-navlink' + (cur === id ? ' on' : '') + '" href="' + href + '">' + icon + '<span>' + label + '</span>' + (extra || '') + '</a>'; };
    var h = '<div class="v-brand"><img src="../assets/moj-mdot.svg" alt=""><b>Mojo</b><span>Vision</span></div>';
    h += '<button class="v-ask" type="button" data-open-chat>' + fishSvg('idle', 0.7).replace('<svg', '<svg width="18" height="18"') + '<span>Ask Mojo</span><kbd>⌘K</kbd></button>';
    h += link('index.html', 'today', 'Today', ICON.today, n ? '<span class="count">' + n + '</span>' : '');
    h += link('blueprint.html', 'blueprint', 'Blueprint', ICON.blueprint);
    h += link('outcomes.html', 'outcomes', 'Outcomes', ICON.outcomes);
    h += link('new.html', 'new', 'New outcome', ICON.plus);
    h += '<div class="v-navsec">The loop</div>';
    var curC = qs.get('c');
    D.stations.forEach(function (s) {
      h += '<a class="v-navlink cap' + (cur === 'capability' && curC === s.id ? ' on' : '') + '" href="capability.html?c=' + s.id + '" title="' + esc(s.q) + '"><span class="w">' + (D.stations.indexOf(s) + 1) + '</span><span>' + esc(s.w) + '</span>' + (mineSt.indexOf(s.id) > -1 ? '<span class="mine" title="Your seat"></span>' : '') + '</a>';
    });
    h += '<div class="v-navsec">The idea</div>' + link('fits.html', 'fits', 'How it fits', ICON.fits);
    h += '<div class="v-nav-foot"><div class="v-menu" id="me-menu"></div><button class="v-me" type="button" aria-haspopup="true" aria-expanded="false">' + av(p) + '<span><span class="v-me-name">' + esc(p.name) + '</span><br><span class="v-me-role">' + esc(p.title) + '</span></span>' + ICON.chev + '</button></div>';
    nav.innerHTML = h;
    $('[data-open-chat]', nav).addEventListener('click', function () { openChat(); });
    var menu = $('#me-menu', nav), btn = $('.v-me', nav);
    btn.addEventListener('click', function (e) { e.stopPropagation(); renderMenu(); menu.classList.toggle('open'); btn.setAttribute('aria-expanded', menu.classList.contains('open')); });
    document.addEventListener('click', function (e) { if (!menu.contains(e.target)) { menu.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
    updateFish();
  }
  function renderMenu() {
    var menu = $('#me-menu'), o = org();
    var h = '<h6>Team size</h6><div class="v-seg">' + ['small', 'team', 'large'].map(function (k) { return '<button type="button" data-org="' + k + '" class="' + (S.org === k ? 'on' : '') + '">' + esc(D.orgs[k].label) + '</button>'; }).join('') + '</div>';
    h += '<p class="small muted" style="margin:0 8px 8px">' + esc(o.blurb) + '</p><h6>View as</h6>';
    o.people.forEach(function (p) {
      h += '<button type="button" class="row' + (p.id === me().id ? ' on' : '') + '" data-as="' + p.id + '">' + av(p, 'sm') + '<span><span class="v-me-name">' + esc(p.name) + '</span><br><span class="v-me-role">' + esc(p.seats.map(function (s) { return D.seats[s].name; }).join(', ')) + '</span></span></button>';
    });
    if (o.size > o.people.length) h += '<p class="small muted" style="margin:6px 8px">and ' + (o.size - o.people.length) + ' more teammates</p>';
    h += '<button type="button" class="reset" data-reset>Reset demo</button>';
    menu.innerHTML = h;
    $$('[data-org]', menu).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); S.org = b.getAttribute('data-org'); S.person = FIRST_ID[S.org]; save(); reload(); }); });
    $$('[data-as]', menu).forEach(function (b) { b.addEventListener('click', function () { S.person = b.getAttribute('data-as'); save(); reload(); }); });
    $('[data-reset]', menu).addEventListener('click', function () { S.resolved = {}; S.picks = {}; S.custom = []; S.log = []; save(); reload(); });
  }
  function reload() {
    var u = new URL(location.href); u.searchParams.delete('as'); u.searchParams.delete('org');
    location.href = u.toString();
  }
  function updateFish() {
    var f = $('.v-fish .art'); if (!f) return;
    f.innerHTML = window.MojoCompanions ? window.MojoCompanions.render('koi', { color: 'purple', state: asksForMe().length ? 'needs-you' : 'idle', scale: 2 }) : '';
  }
  function fishSay(text) {
    var b = $('.v-fish .bubble'); if (!b) return;
    b.textContent = text; b.classList.add('show');
    setTimeout(function () { b.classList.remove('show'); }, 4200);
  }

  /* ---------- Chat ---------- */
  function ctxLabel() {
    var o = page.outcome;
    return (o ? o.short : (page.title || 'Today')) + ' · as ' + first(me().name);
  }
  function renderChat() {
    var el = $('.v-chat');
    el.innerHTML = '<div class="v-chat-in"><div class="v-chat-head"><span class="fish">' + fishSvg('idle', 1.1) + '</span><span><b>Ask Mojo</b><span class="ctx">' + esc(ctxLabel()) + '</span></span><button type="button" aria-label="Close chat" data-close>×</button></div><div class="v-chat-body"></div><div class="chips"></div><form class="v-chat-input"><input placeholder="Ask, or tell Mojo what to do" aria-label="Message Mojo"><button class="btn" type="submit">Send</button></form></div>';
    $('[data-close]', el).addEventListener('click', closeChat);
    $('form', el).addEventListener('submit', function (e) { e.preventDefault(); var i = $('input', el); if (i.value.trim()) { send(i.value.trim()); i.value = ''; } });
    paintLog();
    var chips = suggestions();
    $('.chips', el).innerHTML = chips.map(function (c) { return '<button type="button">' + esc(c) + '</button>'; }).join('');
    $$('.chips button', el).forEach(function (b) { b.addEventListener('click', function () { send(b.textContent); }); });
    if (S.chat) { el.classList.add('open'); document.body.classList.add('chat-open'); }
  }
  function suggestions() {
    var seats = mySeats();
    var c = [];
    if (page.outcome) c.push('What\'s blocking ' + page.outcome.short.toLowerCase() + '?');
    if (seats.indexOf('cmo') > -1) c.push('Are we on track for the quarter?');
    if (seats.indexOf('paid') > -1) c.push('Where is budget being wasted?');
    if (seats.indexOf('content') > -1) c.push('Which ads are fatigued?');
    if (seats.indexOf('web') > -1) c.push('How do AI answers describe us?');
    if (seats.indexOf('demand') > -1) c.push('Who started surging this week?');
    c.push('Who is waiting on whom?');
    return c.slice(0, 4);
  }
  function paintLog() {
    var body = $('.v-chat-body'); if (!body) return;
    var log = S.log.length ? S.log : [{ from: 'mojo', html: greet() }];
    body.innerHTML = log.map(function (m) { return '<div class="msg ' + m.from + '">' + (m.from === 'me' ? esc(m.text) : m.html) + '</div>'; }).join('');
    body.scrollTop = body.scrollHeight;
  }
  function greet() {
    var n = asksForMe().length;
    return 'Hi ' + esc(first(me().name)) + '. ' + (n ? '<b>' + n + ' thing' + (n > 1 ? 's' : '') + ' need' + (n > 1 ? '' : 's') + ' you</b> today. Everything else I\'m handling inside your rules.' : 'Nothing needs you right now. I\'m running the rest inside your rules.') + ' Ask me anything about the team\'s outcomes.';
  }
  function openChat(text) {
    S.chat = true; save();
    $('.v-chat').classList.add('open'); document.body.classList.add('chat-open');
    if (text) send(text); else setTimeout(function () { var i = $('.v-chat input'); if (i) i.focus(); }, 260);
  }
  function closeChat() { S.chat = false; save(); $('.v-chat').classList.remove('open'); document.body.classList.remove('chat-open'); }
  function send(text) {
    S.log.push({ from: 'me', text: text });
    paintLog();
    var body = $('.v-chat-body');
    var typing = document.createElement('div'); typing.className = 'msg mojo typing'; typing.textContent = 'Looking across your outcomes'; body.appendChild(typing); body.scrollTop = body.scrollHeight;
    setTimeout(function () { S.log.push({ from: 'mojo', html: answer(text) }); S.log = S.log.slice(-24); save(); paintLog(); }, 700);
  }
  function answer(t) {
    var q = t.toLowerCase(), hc = outcome('healthcare');
    if (/waiting|whom|blocked|blocking|status|big picture|roadmap|who is doing/.test(q)) {
      var open = openAsks();
      if (!open.length) return 'Nobody is blocked right now. Every outcome is moving. <a href="blueprint.html">Open the Blueprint</a>';
      return '<b>' + open.length + ' decisions are open:</b><br>' + open.slice(0, 5).map(function (a) { return '· ' + esc(routeTo(a.seat, a.outcome).name) + ': ' + esc(a.title); }).join('<br>') + (open.length > 5 ? '<br>· and ' + (open.length - 5) + ' more' : '') + '<br><a href="blueprint.html?tab=people">See who\'s doing what</a>';
    }
    if (/track|quarter|goal|pipeline|working|roi|results/.test(q)) return '<b>$' + D.goal.now + 'M of $' + D.goal.target + 'M</b> for the quarter, at ' + D.goal.pace + '% of pace. Healthcare is ahead (106%). Win-back is behind (82%); I suggested executive dinners for the 10 largest accounts. <a href="blueprint.html">Roll-up</a>';
    if (/budget|spend|wast|invest|media|linkedin|google/.test(q)) return 'For surging healthcare accounts, LinkedIn produces an opportunity for <b>$2,950</b> and Google for <b>$7,100</b>. I\'d move $18k. I already paused 2 Google ad groups with no surging-account clicks ($3.1k saved).';
    if (/fatigu|ad|creative|message|angle|say/.test(q)) return 'Three healthcare ads are fatigued (frequency 7.2). I drafted three new angles from 14 won-deal calls; "The cost of denials" came up in 9 of them. ' + esc(nameFor('content')) + ' picks the lead.';
    if (/ai|chatgpt|answer|perplexity|seo|search|describe/.test(q)) return 'You show up in <b>22%</b> of the 60 healthcare buyer questions I track, up from 9%. ChatGPT names a competitor first for "best ABM platform for healthcare" because it cites your old pricing page. Fixes are drafted.';
    if (/surg|who|account|audience/.test(q)) return '<b>11 accounts</b> started surging overnight, on top of the 38 already in the journey. 2 are in open deals, so their AEs approve first.';
    if (/new|plan|launch|outcome|want to/.test(q)) return 'Tell me the outcome in one sentence and I\'ll plan all six questions and staff it with your team. <a href="new.html?q=' + encodeURIComponent(t) + '">Plan it</a>';
    if (page.outcome) return 'On <b>' + esc(page.outcome.short) + '</b>: ' + esc(st(page.outcome, 'proof').answer) + ' The open items are in the loop on this page.';
    return 'I can answer for any outcome and any seat. Try asking what\'s blocking a play, where budget is wasted, or who is waiting on whom.';
  }

  /* ---------- Pages ---------- */
  var R = {};

  R.today = function () {
    var p = me(), seats = mySeats(), mine = myStations(), cov = p.id === org().lead ? covered() : [];
    var hour = new Date().getHours();
    var hi = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    var mineOutcomes = outcomes().filter(function (o) { return onOutcome(o); });
    var agg = {};
    D.stations.forEach(function (s) {
      var list = mineOutcomes.map(function (o) { return st(o, s.id).state; });
      agg[s.id] = list.indexOf('needs') > -1 && asksForMe().some(function (a) { return a.station === s.id; }) ? 'needs' : list.indexOf('working') > -1 ? 'working' : list.indexOf('done') > -1 ? 'done' : (list.indexOf('needs') > -1 ? 'working' : 'idle');
    });
    var asks = asksForMe();
    var seatNames = p.seats.map(function (s) { return D.seats[s].name; });
    var sub = seatNames.length > 1 ? 'You hold ' + seatNames.length + ' seats: ' + seatNames.join(', ') + '.' : esc(p.title) + '. Your part of the loop: ' + mine.map(function (m) { return '“' + station(m).q + '”'; }).join(' and ');
    var h = '<div class="today-head"><div><p class="eyebrow">' + new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + '</p>';
    h += '<h1 class="v-h1">' + hi + ', ' + esc(first(p.name)) + '.</h1><p class="v-sub">' + sub + '</p></div>';
    h += '<div class="ring-wrap" title="Your part of the loop across your outcomes">' + ring(agg, { size: 230, labels: true, pad: 60, focus: mine, center: String(asks.length), centerLabel: asks.length === 1 ? 'needs you' : 'need you' }) + '</div></div>';
    h += '<form class="composer" id="composer"><span class="fish">' + fishSvg('idle', 1) + '</span><input placeholder="Tell Mojo an outcome, or ask anything" aria-label="Tell Mojo an outcome or ask anything"><button class="btn" type="submit">Go</button></form>';
    if (cov.length) h += '<div class="covered">' + av(null, 'sm') + '<span>Nobody on your team holds <b>' + cov.map(function (c) { return D.seats[c].name; }).join(', ') + '</b>, so Mojo covers it. It acts inside your rules and sends you anything outside them.</span></div>';
    h += '<div class="today-grid"><div>';
    if (seats.indexOf('cmo') > -1) {
      var g = D.goal;
      h += '<div class="section" style="margin-top:0"><h2 class="v-h2">The quarter<a href="blueprint.html">Open the Blueprint ' + ICON.arrow + '</a></h2>';
      h += '<div style="display:flex;align-items:baseline;gap:14px"><span class="metric-big">$' + g.now + 'M <small>of $' + g.target + 'M · ' + esc(g.title) + '</small></span></div>';
      h += '<div class="bar" style="margin:12px 0 6px"><i style="width:' + (g.now / g.target * 100) + '%"></i></div>';
      h += '<div class="small muted">' + g.pace + '% of pace · healthcare ahead, win-back behind</div></div>';
    }
    h += '<div class="section"' + (seats.indexOf('cmo') > -1 ? '' : ' style="margin-top:0"') + '><h2 class="v-h2">Needs you <span class="n">' + (asks.length || '') + '</span></h2><div id="asks">' + (asks.length || Object.keys(fresh).length ? askList(asks) : '') + '</div>';
    if (!asks.length && !Object.keys(fresh).length) h += '<div class="empty"><b>Nothing needs you.</b>Mojo is running everything else inside your rules.</div>';
    h += '</div>';
    var rec = D.receipts.filter(function (r) { return seats.indexOf(r.seat) > -1; });
    h += '<div class="section"><h2 class="v-h2">Mojo handled · since yesterday</h2><div class="rule-list">';
    h += rec.length ? rec.map(function (r) { var o = outcome(r.outcome); return '<div class="receipt">' + ICON.check + '<span>' + esc(r.text) + '<span class="ctx">' + esc(station(r.station).w) + ' · ' + esc(o.short) + (cov.indexOf(r.seat) > -1 ? ' · covering ' + esc(D.seats[r.seat].name) : '') + '</span></span></div>'; }).join('') : '<div class="receipt"><span></span><span class="muted">Nothing yet today.</span></div>';
    h += '</div></div></div><aside>';
    h += '<div class="side-block"><h2 class="v-h2">Your outcomes<a href="outcomes.html">All</a></h2><div class="rule-list">';
    mineOutcomes.forEach(function (o) {
      h += '<a class="oc-mini" href="outcome.html?id=' + o.id + '">' + ring(statesOf(o), { size: 54, focus: mine, sw: 5 }) + '<span><b>' + esc(o.short) + '</b><span class="muted">' + fmt(o.metric, o.metric.now) + ' of ' + fmt(o.metric, o.metric.target) + ' · </span>' + paceHtml(o.metric) + '</span></a>';
    });
    h += '</div></div>';
    var waiting = openAsks(function (a) { return routeTo(a.seat, a.outcome).id !== p.id && mineOutcomes.some(function (o) { return o.id === a.outcome; }); });
    h += '<div class="side-block"><h2 class="v-h2">Waiting on others</h2><div class="rule-list">';
    var moreWaiting = waiting.length - 4; waiting = waiting.slice(0, 4);
    h += waiting.length ? waiting.map(function (a) { var to = routeTo(a.seat, a.outcome); return '<div class="waiting">' + av(to, 'sm') + '<span>' + esc(a.title) + '<span class="muted">' + esc(to.name) + ' · ' + esc(outcome(a.outcome).short) + '</span></span></div>'; }).join('') : '<div class="waiting"><span></span><span class="muted">Nobody. You\'re not blocked.</span></div>';
    if (moreWaiting > 0) h += '<a class="btn link" style="margin-top:8px" href="blueprint.html?tab=people">' + moreWaiting + ' more in the Blueprint ' + ICON.arrow + '</a>';
    h += '</div></div></aside></div>';
    $('#page').innerHTML = h;
    wireAsks($('#page'));
    $('#composer').addEventListener('submit', function (e) {
      e.preventDefault();
      var v = $('#composer input').value.trim(); if (!v) return;
      if (/^(add|grow|increase|get|fill|cut|launch|win|drive|double|generate|re-?engage|be )/i.test(v)) location.href = 'new.html?q=' + encodeURIComponent(v);
      else openChat(v);
    });
    if (asks.length) setTimeout(function () { fishSay(asks.length + (asks.length > 1 ? ' things need' : ' thing needs') + ' you'); }, 900);
  };
  R.today.rerender = true;

  R.outcomes = function () {
    var filter = page.filter || 'all', mine = myStations(), seats = mySeats();
    var list = outcomes().filter(function (o) {
      if (filter === 'mine') return onOutcome(o);
      if (filter === 'needs') return openAsks(function (a) { return a.outcome === o.id && routeTo(a.seat, a.outcome).id === me().id; }).length;
      return true;
    });
    var h = '<div style="display:flex;align-items:flex-end;gap:20px"><div><p class="eyebrow">Outcomes</p><h1 class="v-h1">What the team is driving.</h1><p class="v-sub">Each outcome is planned across all six questions. The ring shows where each one stands; your seats are the bold arcs.</p></div><a class="btn lg" href="new.html" style="margin-left:auto">' + ICON.plus.replace('<svg', '<svg width="14" height="14"') + ' New outcome</a></div>';
    h += '<div class="filters">' + [['all', 'All'], ['mine', 'I\'m on'], ['needs', 'Needs me']].map(function (f) { return '<button type="button" data-f="' + f[0] + '" class="' + (filter === f[0] ? 'on' : '') + '">' + f[1] + '</button>'; }).join('') + '</div>';
    h += '<div class="oc-grid">';
    list.forEach(function (o) {
      var n = openAsks(function (a) { return a.outcome === o.id; }).length;
      var owner = routeTo(o.ownerSeat, o.id);
      h += '<a class="oc-card" href="outcome.html?id=' + o.id + '">' + ring(statesOf(o), { size: 96, focus: mine, center: pct(o.metric) + '%' }) + '<div><h3>' + esc(o.title) + '</h3>';
      h += '<div class="bar"><i style="width:' + pct(o.metric) + '%"></i></div>';
      h += '<div class="row"><span>' + esc(o.metric.label) + ': ' + fmt(o.metric, o.metric.now) + ' of ' + fmt(o.metric, o.metric.target) + '</span>' + paceHtml(o.metric) + '</div>';
      h += '<div class="row">' + av(owner, 'sm') + '<span>' + esc(owner.name) + ' · due ' + esc(o.due) + '</span>' + (n ? '<span class="state needs" style="margin-left:auto">' + dot('needs') + n + ' open</span>' : '') + '</div></div></a>';
    });
    if (!list.length) h += '<div class="empty"><b>Nothing here.</b>Try another filter.</div>';
    h += '</div>';
    $('#page').innerHTML = h;
    $$('[data-f]').forEach(function (b) { b.addEventListener('click', function () { page.filter = b.getAttribute('data-f'); R.outcomes(); }); });
  };

  R.outcome = function () {
    var o = outcome(qs.get('id') || 'healthcare') || D.outcomes[0];
    page.outcome = o;
    var mine = myStations();
    var view = page.view || 'all';
    var focus = view === 'mine' ? mine : [];
    var open = page.openSt || qs.get('s') || (D.stations.filter(function (s) { return mine.indexOf(s.id) > -1 && st(o, s.id).state === 'needs'; })[0] || {}).id;
    page.openSt = open;
    var setter = routeTo(o.setBy, o.id), owner = routeTo(o.ownerSeat, o.id);
    var team = []; D.seatOrder.forEach(function (s) { var hh = holderFor(s, o.id); if (hh && team.indexOf(hh) < 0) team.push(hh); });
    var h = '<div class="crumbs"><a href="outcomes.html">Outcomes</a> / ' + esc(o.short) + '</div>';
    h += '<div class="oc-head"><div><p class="eyebrow">Set by ' + esc(setter.name) + (o.setOn === 'Today' ? ' today' : ' on ' + esc(o.setOn)) + '</p><h1 class="v-h1">' + esc(o.title) + '</h1>';
    h += '<div class="oc-meta"><span class="who-line">' + av(owner, 'sm') + ' Owned by ' + esc(owner.name) + '</span><span>Due ' + esc(o.due) + '</span><span class="who-line"><span class="stack">' + team.map(function (p) { return av(p, 'sm'); }).join('') + av(null, 'sm') + '</span> ' + team.length + (team.length === 1 ? ' person' : ' people') + ' + Mojo</span><span>Follows ' + D.rules.length + ' rules</span></div></div>';
    h += '<div><div class="small muted" style="margin-bottom:6px">' + esc(o.metric.label) + '</div><div class="metric-big">' + fmt(o.metric, o.metric.now) + ' <small>of ' + fmt(o.metric, o.metric.target) + '</small></div><div class="bar" style="margin:10px 0 6px"><i style="width:' + pct(o.metric) + '%"></i></div>' + paceHtml(o.metric) + '</div></div>';
    h += '<div class="loop-wrap"><div class="ring-col">' + ring(statesOf(o), { size: 280, labels: true, focus: focus, center: pct(o.metric) + '%', centerLabel: 'of the outcome' });
    h += '<div class="legend" style="margin-top:4px">' + ['done', 'working', 'needs', 'idle'].map(function (k) { return '<span>' + dot(k) + STATE_LABEL[k] + '</span>'; }).join('') + '</div>';
    h += '<p class="small muted" style="margin-top:14px;max-width:260px">Proof feeds back into Who, What and How &amp; when. Every campaign makes the next one smarter.</p></div><div>';
    h += '<div class="view-toggle" role="tablist"><button type="button" data-view="all" class="' + (view === 'all' ? 'on' : '') + '">Everyone</button><button type="button" data-view="mine" class="' + (view === 'mine' ? 'on' : '') + '">My part</button></div>';
    D.stations.forEach(function (s) {
      var x = st(o, s.id), holderP = routeTo(x.seat, o.id), isCovered = !holderFor(x.seat, o.id);
      var dim = view === 'mine' && mine.indexOf(s.id) < 0;
      var a = D.asks.filter(function (k) { return k.outcome === o.id && k.station === s.id && (askOpen(k) || fresh[k.id]); })[0];
      h += '<div class="station' + (open === s.id ? ' open' : '') + (dim ? ' dim' : '') + '" data-st="' + s.id + '"><button class="station-row" type="button" aria-expanded="' + (open === s.id) + '"><span class="w">' + esc(s.w) + '</span><span><span class="q">' + esc(s.q) + '</span><span class="a">' + esc(x.answer) + '</span></span><span class="right"><span class="state ' + x.state + '">' + dot(x.state) + esc(x.state === 'needs' ? 'Needs ' + first(holderP.name) : STATE_LABEL[x.state]) + '</span>' + (isCovered ? av(null, 'sm') : av(holderP, 'sm')) + '</span></button>';
      h += '<div class="station-body">';
      if (x.detail) h += '<p class="detail">' + esc(x.detail) + '</p>';
      if (x.numbers) h += '<div class="nums">' + x.numbers.map(function (n) { return '<div><b>' + esc(n[0]) + '</b><span>' + esc(n[1]) + '</span></div>'; }).join('') + '</div>';
      if (x.why && x.why.length) h += '<ul class="why"><h5>Why</h5>' + x.why.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>';
      if (x.mojo) h += '<div class="mojo-note">' + av(null, 'sm') + '<span>' + esc(x.mojo) + '</span></div>';
      if (a) {
        var forMe = routeTo(a.seat, a.outcome).id === me().id;
        h += S.resolved[a.id] ? resolvedCard(a) : askCard(a, { showOutcome: false, readOnly: !forMe, showWho: true });
      }
      h += '<div class="small muted" style="margin-top:12px">' + (isCovered ? 'Mojo is covering ' + esc(D.seats[x.seat].name) + ' for your team' : esc(holderP.name) + ' · ' + esc(D.seats[x.seat].name)) + ' · <a class="btn link" href="' + s.app.href + '">Open in ' + esc(s.app.label) + ' ' + ICON.arrow + '</a></div>';
      h += '</div></div>';
    });
    h += '</div></div>';
    h += '<div class="two-col section"><div><h2 class="v-h2">Thread</h2>';
    (o.thread || []).forEach(function (t) {
      var who = t.who === 'mojo' ? null : routeTo(t.who, o.id);
      var to = t.to ? routeTo(t.to, o.id) : null;
      h += '<div class="thread-item">' + av(who, 'sm') + '<div><div class="top"><b>' + esc(who ? who.name : 'Mojo') + '</b>' + (to ? ' <span class="to">→ ' + esc(first(to.name)) + '</span>' : '') + ' · ' + esc(t.when) + ' · ' + esc(station(t.station).w) + '</div>' + esc(t.text) + '</div></div>';
    });
    h += '</div><div><h2 class="v-h2">What this loop learned</h2>';
    h += (o.learnings && o.learnings.length) ? o.learnings.map(function (l) { return '<div class="learning"><span class="path">' + esc(station(l.from).w) + ' ' + ICON.arrow + ' ' + esc(station(l.to).w) + '</span><span>' + esc(l.text) + '</span></div>'; }).join('') : '<div class="empty">Learnings show up here as results come in. Each one changes how Mojo plans the next outcome.</div>';
    h += '</div></div>';
    $('#page').innerHTML = h;
    document.title = o.short + ' · Mojo';
    wireAsks($('#page'));
    $$('.station-row').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.parentNode.getAttribute('data-st');
        page.openSt = page.openSt === id ? '__none' : id;
        $$('.station').forEach(function (s) { var on = s.getAttribute('data-st') === page.openSt; s.classList.toggle('open', on); $('.station-row', s).setAttribute('aria-expanded', on); });
      });
    });
    $$('[data-view]').forEach(function (b) { b.addEventListener('click', function () { page.view = b.getAttribute('data-view'); R.outcome(); }); });
    var head = $('.v-chat-head .ctx'); if (head) head.textContent = ctxLabel();
  };
  R.outcome.rerender = true;

  R.blueprint = function () {
    var tab = page.tab || qs.get('tab') || 'overview', mine = myStations();
    var o = org();
    var h = '<div style="display:flex;align-items:flex-end;gap:20px"><div><p class="eyebrow">Blueprint · ' + esc(D.goal.period) + '</p><h1 class="v-h1">The whole picture, for everyone.</h1><p class="v-sub">Every outcome, who has each piece, where it stands, and how it all rolls up to the quarter. Same page for the CMO and the newest hire.</p></div><span class="small muted" style="margin-left:auto;white-space:nowrap">Acme Co · ' + esc(o.label) + '</span></div>';
    h += '<div class="bp-tabs" role="tablist">' + [['overview', 'Roll-up & grid'], ['roadmap', 'Roadmap'], ['people', 'Who\'s doing what']].map(function (t) { return '<button type="button" role="tab" data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
    if (tab === 'overview') h += bpOverview(mine);
    if (tab === 'roadmap') h += bpRoadmap();
    if (tab === 'people') h += bpPeople();
    $('#page').innerHTML = h;
    $$('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { page.tab = b.getAttribute('data-tab'); R.blueprint(); }); });
  };
  R.blueprint.rerender = true;
  function bpOverview(mine) {
    var g = D.goal;
    var shades = ['#47317e', '#6147ad', '#8b72d1', '#b5a3e4', '#ddd3f3'];
    var h = '<div class="rollup"><div class="rollup-top"><span class="metric-big">$' + g.now + 'M <small>of $' + g.target + 'M · ' + esc(g.title) + '</small></span><span class="pace">' + g.pace + '% of pace</span></div>';
    h += '<div class="rollup-bar">';
    g.parts.forEach(function (p, i) {
      var o = p.outcome ? outcome(p.outcome) : null;
      h += '<span class="part" style="width:' + (p.now / g.target * 100) + '%;background:' + shades[i] + ';color:' + (i > 2 ? 'var(--ink)' : '#fff') + '" title="' + esc((o ? o.short : p.label) + ': $' + p.now + 'M') + '">$' + p.now + 'M</span>';
    });
    h += '<span class="target" style="left:' + Math.min(100, (g.now / (g.pace / 100)) / g.target * 100).toFixed(1) + '%" title="Where we should be today"></span></div>';
    h += '<div class="rollup-legend">';
    g.parts.forEach(function (p, i) {
      var o = p.outcome ? outcome(p.outcome) : null;
      var inner = '<b>' + esc(o ? o.short : p.label) + '</b>$' + p.now + 'M of $' + p.target + 'M' + (o ? ' · ' + paceHtml(o.metric) : '');
      h += o ? '<a href="outcome.html?id=' + o.id + '" style="border-color:' + shades[i] + '">' + inner + '</a>' : '<a style="border-color:' + shades[i] + '">' + inner + '</a>';
    });
    h += '</div></div>';
    h += '<div class="section"><h2 class="v-h2">Every outcome × the six questions</h2><table class="bp-grid"><thead><tr><th style="width:220px">Outcome</th>';
    D.stations.forEach(function (s) { h += '<th class="' + (mine.indexOf(s.id) > -1 ? 'mine' : '') + '">' + esc(s.w) + '<small>' + esc(s.q) + '</small></th>'; });
    h += '</tr></thead><tbody>';
    outcomes().forEach(function (o) {
      var owner = routeTo(o.ownerSeat, o.id);
      h += '<tr><td class="oc"><a href="outcome.html?id=' + o.id + '">' + esc(o.short) + '</a><div class="small muted">' + fmt(o.metric, o.metric.now) + ' of ' + fmt(o.metric, o.metric.target) + '</div><div class="small">' + paceHtml(o.metric) + '</div><div class="who-line" style="margin-top:6px">' + av(owner, 'sm') + esc(first(owner.name)) + ' owns it</div></td>';
      D.stations.forEach(function (s) {
        var x = st(o, s.id);
        var hx = holderFor(x.seat, o.id);
        var who = x.state === 'idle' ? '' : av(hx, 'sm');
        h += '<td><a class="bp-cell ' + x.state + '" href="outcome.html?id=' + o.id + '&s=' + s.id + '"><span class="top">' + dot(x.state) + who + '</span><span class="txt">' + esc(x.answer) + '</span></a></td>';
      });
      h += '</tr>';
    });
    h += '</tbody></table><div class="legend">' + ['done', 'working', 'needs', 'idle'].map(function (k) { return '<span>' + dot(k) + STATE_LABEL[k] + '</span>'; }).join('') + '<span>' + av(null, 'sm') + 'Mojo holds it</span><span style="color:var(--accent-text)">Purple headers are your seats</span></div></div>';
    return h;
  }
  function bpRoadmap() {
    var rm = D.roadmap;
    var t0 = Date.parse(rm.start), t1 = Date.parse(rm.end);
    function x(d) { return ((Date.parse(d) - t0) / (t1 - t0) * 100).toFixed(2) + '%'; }
    var today = Date.parse(rm.today);
    var h = '<div class="rm" style="margin-top:40px"><div class="rm-head"><span></span><div class="rm-months">' + rm.months.map(function (m) { return '<span style="left:' + x(m[1]) + '">' + m[0] + '</span>'; }).join('') + '<span class="rm-today-l" style="left:' + x(rm.today) + '">Today</span></div></div>';
    outcomes().forEach(function (o, idx) {
      var bar = rm.bars[o.id] || { from: rm.today, to: rm.end };
      var owner = routeTo(o.ownerSeat, o.id);
      h += '<div class="rm-row"><div class="name"><a href="outcome.html?id=' + o.id + '">' + esc(o.short) + '</a><span class="who-line">' + av(owner, 'sm') + esc(first(owner.name)) + ' · ' + paceHtml(o.metric) + '</span></div><div class="rm-lane">';
      h += '<span class="rm-today" style="left:' + x(rm.today) + '"></span>';
      var left = parseFloat(x(bar.from)), right = parseFloat(x(bar.to));
      h += '<span class="rm-bar" style="left:' + left + '%;width:' + (right - left) + '%"><i style="width:' + pct(o.metric) + '%"></i></span>';
      var ms = rm.milestones.filter(function (m) { return m.outcome === o.id; }).sort(function (a, b) { return Date.parse(a.date) - Date.parse(b.date); });
      var nextDone = false, last = -1e15, alt = false;
      ms.forEach(function (m) {
        var t = Date.parse(m.date);
        var isNext = !m.done && !nextDone && t >= today; if (isNext) nextDone = true;
        alt = (t - last) < 24 * 864e5 ? !alt : false; last = t;
        h += '<span class="rm-ms' + (m.done ? ' done' : '') + (isNext ? ' next' : '') + (alt ? ' alt' : '') + '" style="left:' + x(m.date) + '" title="' + esc(m.label + ' · ' + new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) + '"><span class="diamond"></span><span class="lab">' + esc(m.label) + '</span></span>';
      });
      h += '</div></div>';
    });
    h += '</div><div class="legend"><span><span class="dot done" style="border-radius:1px;transform:rotate(45deg)"></span>Done</span><span><span class="dot" style="border:2px solid var(--needs);border-radius:1px;transform:rotate(45deg)"></span>Next up</span><span><span class="dot" style="border:2px solid var(--accent);border-radius:1px;transform:rotate(45deg)"></span>Coming</span><span>Filled bar = progress to target</span></div>';
    return h;
  }
  function bpPeople() {
    var o = org(), h = '';
    h += '<p class="v-sub" style="margin-top:20px">' + esc(o.blurb) + '</p><div class="people-grid">';
    o.people.forEach(function (p) {
      var seats = mySeats(p);
      var asks = openAsks(function (a) { return routeTo(a.seat, a.outcome).id === p.id; });
      var ocs = outcomes().filter(function (x) { return onOutcome(x, p); });
      h += '<div class="person' + (p.id === me().id ? ' me' : '') + '"><div class="person-top">' + av(p, 'lg') + '<span><b>' + esc(p.name) + '</b><span>' + esc(p.title) + '</span></span></div>';
      h += '<div class="seat-chips">' + p.seats.map(function (s) { return '<span class="seat-chip">' + esc(D.seats[s].name) + '</span>'; }).join('') + seats.filter(function (s) { return p.seats.indexOf(s) < 0; }).map(function (s) { return '<span class="seat-chip mojo">' + esc(D.seats[s].name) + ' via Mojo</span>'; }).join('') + '</div>';
      h += '<h5>Needs them · ' + asks.length + '</h5>' + (asks.length ? asks.map(function (a) { return '<div class="line">' + dot('needs') + '<span>' + esc(a.title) + '</span></div>'; }).join('') : '<div class="line muted">Nothing. Not blocking anyone.</div>');
      h += '<h5>On</h5>' + ocs.map(function (x) { return '<div class="line">' + dot(st(x, 'proof').state) + '<a href="outcome.html?id=' + x.id + '">' + esc(x.short) + '</a></div>'; }).join('') + '</div>';
    });
    var working = 0; outcomes().forEach(function (x) { D.stations.forEach(function (s) { if (st(x, s.id).state === 'working') working++; }); });
    var cov = covered();
    h += '<div class="person mojo-card"><div class="person-top">' + av(null, 'lg') + '<span><b>Mojo</b><span>On every outcome</span></span></div>';
    h += '<div class="seat-chips">' + (cov.length ? cov.map(function (s) { return '<span class="seat-chip mojo">Covering ' + esc(D.seats[s].name) + '</span>'; }).join('') : '<span class="seat-chip mojo">Helping every seat</span>') + '</div>';
    h += '<h5>Running now</h5><div class="line">' + dot('working') + '<span>' + working + ' pieces across ' + outcomes().length + ' outcomes</span></div><div class="line">' + dot('done') + '<span>' + D.receipts.length + ' things handled since yesterday</span></div>';
    h += '<h5>Asked the team</h5><div class="line">' + dot('needs') + '<span>' + openAsks().length + ' decisions waiting on people</span></div></div></div>';
    if (o.pods) {
      h += '<div class="section"><h2 class="v-h2">Seat coverage · ' + o.size + ' people</h2><table class="coverage"><thead><tr><th>Seat</th><th>People</th><th>Asks go to</th></tr></thead><tbody>';
      D.seatOrder.forEach(function (s) { h += '<tr><td>' + esc(D.seats[s].name) + '</td><td>' + o.counts[s] + '</td><td class="muted">The pod that owns the outcome' + (s === 'cmo' ? '; budget over $25k goes to the CMO' : '') + '</td></tr>'; });
      h += '</tbody></table></div><div class="section"><h2 class="v-h2">Pods</h2><table class="coverage"><thead><tr><th>Pod</th><th>People</th><th>Outcomes</th></tr></thead><tbody>';
      o.pods.forEach(function (p) { h += '<tr><td>' + esc(p.name) + '</td><td>' + p.people + '</td><td>' + (p.outcomes.length ? p.outcomes.map(function (id) { var x = outcome(id); return '<a href="outcome.html?id=' + id + '" style="color:var(--accent-text)">' + esc(x.short) + '</a>'; }).join(', ') : '<span class="muted">Sets the outcomes, signs off on budget</span>') + '</td></tr>'; });
      h += '</tbody></table></div>';
    }
    return h;
  }

  R.capability = function () {
    var s = station(qs.get('c') || 'who') || D.stations[0];
    page.title = s.w;
    var seatsHere = D.seatOrder.filter(function (k) { return D.seats[k].focus.indexOf(s.id) > -1; });
    var h = '<div class="crumbs">The loop / ' + (D.stations.indexOf(s) + 1) + ' of 6</div><div class="cap-head"><div><div class="cap-w">' + esc(s.w) + '</div><h1 class="v-h1" style="font-size:28px">' + esc(s.q) + '</h1><p class="v-sub">' + esc(s.name) + '. ' + esc(s.does) + '</p>';
    h += '<div class="oc-meta">' + seatsHere.map(function (k) { var p = holder(k); return '<span class="who-line">' + av(p, 'sm') + (p ? esc(p.name) : 'Mojo, covering') + ' · ' + esc(D.seats[k].name) + '</span>'; }).join('') + '<a class="btn ghost" href="' + s.app.href + '">Open ' + esc(s.app.label) + ' ' + ICON.arrow + '</a></div></div>';
    h += '<div><h2 class="v-h2">Mojo\'s skills here</h2><ul class="cap-list">' + s.skills.map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ul><h2 class="v-h2" style="margin-top:20px">Always on</h2><ul class="cap-list">' + s.routines.map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ul></div></div>';
    var asks = openAsks(function (a) { return a.station === s.id; });
    if (asks.length) {
      h += '<div class="section"><h2 class="v-h2">Open decisions <span class="n">' + asks.length + '</span></h2>';
      asks.forEach(function (a) { h += askCard(a, { readOnly: routeTo(a.seat, a.outcome).id !== me().id, showWho: true }); });
      h += '</div>';
    }
    h += '<div class="section"><h2 class="v-h2">Across every outcome</h2>';
    outcomes().forEach(function (o) {
      var x = st(o, s.id);
      h += '<div class="cap-row"><a class="oc" href="outcome.html?id=' + o.id + '&s=' + s.id + '">' + esc(o.short) + '</a><span>' + esc(x.answer) + (x.detail ? '<br><span class="small muted">' + esc(x.detail) + '</span>' : '') + '</span><span class="state ' + x.state + '">' + dot(x.state) + esc(STATE_LABEL[x.state]) + '</span></div>';
    });
    h += '</div>';
    $('#page').innerHTML = h;
    document.title = s.w + ' · Mojo';
    wireAsks($('#page'));
  };
  R.capability.rerender = true;

  R.fits = function () {
    var OWN = {
      who: { demand: 'own', content: 'shape', paid: 'shape', web: 'see', cmo: 'see' },
      say: { content: 'own', demand: 'shape', paid: 'shape', web: 'shape', cmo: 'see' },
      engage: { demand: 'own', content: 'shape', paid: 'shape', web: 'see', cmo: 'see' },
      invest: { paid: 'own', demand: 'shape', cmo: 'shape', content: 'see', web: 'see' },
      seen: { web: 'own', content: 'shape', demand: 'see', paid: 'see', cmo: 'see' },
      proof: { cmo: 'own', demand: 'shape', paid: 'shape', content: 'see', web: 'see' }
    };
    var h = '<p class="eyebrow">How it fits</p><p class="manifesto">The marketer defines the outcome. Mojo connects the intelligence, strategy and execution to achieve it. <em>Every campaign makes the next one smarter.</em></p>';
    h += '<div class="section"><h2 class="v-h2">One loop, six questions</h2><p class="v-sub">Every B2B marketing team has to answer the same six questions. Mojo answers them for each outcome, live, and keeps the answers current.</p><div class="q-grid">';
    D.stations.forEach(function (s, i) { h += '<a class="q-cell" href="capability.html?c=' + s.id + '"><span class="w">' + esc(s.w) + '</span><b>' + (i + 1) + '. ' + esc(s.name) + '</b><p>' + esc(s.q) + '</p></a>'; });
    h += '</div><div class="why-band"><b>Why</b> isn\'t a seventh step. It runs through all six: every answer carries its receipts (the calls, the CRM records, the spend), so anyone can check it.</div></div>';
    h += '<div class="section"><h2 class="v-h2">Seats, not people</h2><p class="v-sub">Nobody does all six jobs. A seat is a role; people hold seats. Mojo routes each decision to whoever holds the seat, and covers any seat nobody holds.</p><table class="matrix"><thead><tr><th>Seat</th>';
    D.stations.forEach(function (s) { h += '<th class="c">' + esc(s.w) + '</th>'; });
    h += '</tr></thead><tbody>';
    D.seatOrder.forEach(function (k) {
      h += '<tr><td><b>' + esc(D.seats[k].name) + '</b><br><span class="small muted">' + esc(D.seats[k].job) + '</span></td>';
      D.stations.forEach(function (s) { var v = OWN[s.id][k]; h += '<td class="c"><span class="mark-' + v + '" title="' + v + '"></span></td>'; });
      h += '</tr>';
    });
    h += '</tbody></table><div class="legend"><span><span class="mark-own"></span>Owns the answer</span><span><span class="mark-shape"></span>Shapes it</span><span><span class="mark-see"></span>Sees it</span></div>';
    h += '<div class="objects" style="margin-top:20px">' + ['small', 'team', 'large'].map(function (k) { var o = D.orgs[k]; return '<div><b>' + esc(o.label) + '</b>' + esc(o.blurb) + '</div>'; }).join('') + '</div></div>';
    h += '<div class="section"><h2 class="v-h2">From today\'s prototype to the loop</h2><p class="v-sub">Nothing is thrown away. The apps we built become the views inside each question.</p><table class="map-table"><tbody>';
    D.fromToday.forEach(function (r) { h += '<tr><td>' + esc(r.today) + '</td><td>' + esc(r.becomes) + '</td><td>' + esc(r.note) + '</td></tr>'; });
    h += '</tbody></table></div>';
    h += '<div class="section"><h2 class="v-h2">What has to be real</h2><p class="v-sub">Seven objects carry the whole experience. Every count and status comes from live data, never fixed copy.</p><div class="objects">';
    [['Outcome', 'The marketer\'s goal, with a metric tied to CRM and a due date.'], ['Station answer', 'Mojo\'s current answer to one question for one outcome, with its receipts.'], ['Seat', 'A role. People hold seats; asks route by seat, then by pod.'], ['Ask', 'A decision Mojo needs from a seat. Resolving it can unlock the next seat\'s ask.'], ['Receipt', 'Something Mojo did inside the rules, with proof.'], ['Learning', 'What a loop taught Mojo, written back into Who, What or How & when.'], ['Rule', 'Best Practices: what Mojo may do alone, and what needs a person.']].forEach(function (x) { h += '<div><b>' + x[0] + '</b>' + x[1] + '</div>'; });
    h += '</div></div>';
    h += '<div class="section"><h2 class="v-h2">Open questions</h2><ul class="why">' + ['How do pods get set up without a workspace concept? (Today brands live in user Settings.)', 'Which asks can Mojo auto-approve for a 2-person team, and who sets that limit?', 'How do outcomes roll up when metrics differ (pipeline vs adoption vs share of answers)?', 'Which station answers need a real Skill built with eng first? Who and Proof look like the foundation.'].map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul></div>';
    $('#page').innerHTML = h;
  };

  R['new'] = function () {
    var q = qs.get('q') || '';
    var h = '<div class="new-wrap"><p class="eyebrow">New outcome</p><h1 class="v-h1">What outcome are you driving?</h1><p class="v-sub">One sentence is enough. Mojo plans all six questions, staffs it with your team, and follows your rules.</p>';
    h += '<textarea class="new-input" id="nq" placeholder="Add $3M in pipeline from manufacturing accounts in EMEA by end of Q2" aria-label="Your outcome">' + esc(q) + '</textarea>';
    h += '<div class="examples">' + D.plans.examples.map(function (e, i) { return '<button type="button" data-ex="' + i + '">' + esc(e.text) + '</button>'; }).join('') + '</div>';
    h += '<div style="margin-top:18px"><button class="btn lg" id="planit">Plan it with Mojo</button></div>';
    h += '<div class="plan" id="plan"><div class="plan-grid"><div id="plan-ring"></div><div id="plan-steps">';
    D.stations.forEach(function (s) { h += '<div class="plan-step" data-st="' + s.id + '"><span class="w">' + esc(s.w) + '</span><span><span class="small muted">' + esc(s.q) + '</span><br><span class="txt"></span></span><span class="own"></span></div>'; });
    h += '</div></div><div class="plan-foot" id="plan-foot"></div><div class="launch-row" id="launch-row"><button class="btn lg" id="launch">Launch outcome</button><button class="btn ghost lg" id="adjust">Adjust in chat</button><span class="small muted">You can change any answer after launch.</span></div></div></div>';
    $('#page').innerHTML = h;
    $$('[data-ex]').forEach(function (b) { b.addEventListener('click', function () { $('#nq').value = D.plans.examples[+b.getAttribute('data-ex')].text; $('#nq').focus(); }); });
    var plan = null;
    var DEFAULT_SEAT = { who: 'demand', say: 'content', engage: 'demand', invest: 'paid', seen: 'web', proof: 'cmo' };
    $('#planit').addEventListener('click', function () {
      var text = $('#nq').value.trim(); if (!text) { $('#nq').focus(); return; }
      var ex = D.plans.examples.filter(function (e) { return e.text === text; })[0];
      var answers = ex ? ex.answers : D.plans['default'];
      var metric = ex ? ex.metric : guessMetric(text);
      plan = { text: text, short: ex ? ex.short : text.split(/\s+/).slice(0, 4).join(' '), answers: answers, metric: metric };
      $('#plan').classList.add('show');
      $('#plan-foot').classList.remove('on'); $('#launch-row').classList.remove('on');
      var states = {}; D.stations.forEach(function (s) { states[s.id] = 'idle'; });
      $('#plan-ring').innerHTML = ring(states, { size: 220, labels: true });
      $$('.plan-step').forEach(function (el) { el.classList.remove('on'); $('.txt', el).textContent = ''; $('.own', el).innerHTML = ''; });
      $('#plan').scrollIntoView({ behavior: 'smooth', block: 'start' });
      var i = 0;
      (function step() {
        if (i >= D.stations.length) return finish();
        var s = D.stations[i], el = $('.plan-step[data-st="' + s.id + '"]');
        states[s.id] = 'working'; $('#plan-ring').innerHTML = ring(states, { size: 220, labels: true });
        el.classList.add('on');
        var txt = $('.txt', el); txt.classList.add('typing');
        var full = answers[s.id], k = 0;
        var t = setInterval(function () {
          k += 3; txt.textContent = full.slice(0, k);
          if (k >= full.length) {
            clearInterval(t); txt.classList.remove('typing');
            var seat = DEFAULT_SEAT[s.id], p = holder(seat);
            $('.own', el).innerHTML = (p ? av(p, 'sm') + esc(first(p.name)) : av(null, 'sm') + 'Mojo covers') + '';
            states[s.id] = 'done'; $('#plan-ring').innerHTML = ring(states, { size: 220, labels: true });
            i++; setTimeout(step, 220);
          }
        }, 18);
      })();
      function finish() {
        var team = []; D.seatOrder.forEach(function (s) { var hh = holder(s); if (hh && team.indexOf(hh) < 0) team.push(hh); });
        var f = '<div><h2 class="v-h2">Who\'s on it</h2><ul>' + team.map(function (p) { return '<li>' + av(p, 'sm') + esc(p.name) + ' <span class="muted">· ' + esc(p.seats.map(function (s) { return D.seats[s].name; }).join(', ')) + '</span></li>'; }).join('') + '<li>' + av(null, 'sm') + 'Mojo <span class="muted">· every question' + (covered().length ? ', covering ' + esc(covered().map(function (c) { return D.seats[c].name; }).join(', ')) : '') + '</span></li></ul></div>';
        f += '<div><h2 class="v-h2">Rules it follows</h2><ul>' + D.rules.map(function (r) { return '<li>' + ICON.check + esc(r) + '</li>'; }).join('') + '</ul></div>';
        $('#plan-foot').innerHTML = f; $('#plan-foot').classList.add('on'); $('#launch-row').classList.add('on');
        hop();
      }
    });
    $('#launch').addEventListener('click', function () {
      if (!plan) return;
      var id = 'c' + Date.now().toString(36);
      var DEFAULT = { who: 'working', say: 'working', engage: 'working', invest: 'working', seen: 'working', proof: 'working' };
      var o = { id: id, title: plan.text, short: plan.short, ownerSeat: mySeats()[0] === 'cmo' && mySeats().length === 1 ? 'demand' : mySeats()[0], setBy: mySeats()[0], setOn: 'Today', due: 'end of quarter',
        metric: Object.assign({ pace: null }, plan.metric), stations: {},
        thread: [{ when: 'Just now', who: mySeats()[0], station: 'proof', text: 'Set the outcome: ' + plan.text }], learnings: [] };
      D.stations.forEach(function (s) { o.stations[s.id] = { state: DEFAULT[s.id], seat: DEFAULT_SEAT[s.id], answer: plan.answers[s.id], detail: '', why: [], mojo: 'Planned just now. First results in about a day.' }; });
      S.custom = (S.custom || []).concat([o]); save();
      location.href = 'outcome.html?id=' + id + '&launched=1';
    });
    $('#adjust').addEventListener('click', function () { openChat('Adjust the plan for: ' + $('#nq').value.trim()); });
    if (q) setTimeout(function () { $('#planit').click(); }, 400);
  };
  function guessMetric(t) {
    var m = t.match(/\$\s?(\d+(?:\.\d+)?)\s?m/i); if (m) return { label: 'Pipeline sourced', now: 0, target: +m[1], fmt: '$M' };
    m = t.match(/(\d+)\s?%/); if (m) return { label: 'Progress', now: 0, target: +m[1], fmt: '%' };
    m = t.match(/(\d+)/); if (m) return { label: 'Progress', now: 0, target: +m[1], fmt: 'n' };
    return { label: 'Progress', now: 0, target: 100, fmt: '%' };
  }

  /* ---------- Boot ---------- */
  function boot() {
    var id = document.body.getAttribute('data-page');
    buildShell();
    var fn = R[id];
    page = { rerender: fn && fn.rerender ? function () { fn(); updateFish(); } : null, title: document.title.split('·')[0].trim() };
    if (fn) fn();
    renderChat();
    if (qs.get('launched')) setTimeout(function () { hop(); toast(ICON.check + ' <span>Outcome launched. Mojo is on all six questions.</span>'); }, 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
