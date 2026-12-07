/* Recommended, editable campaign drafts for the campaign creation CTA. */
(() => {
  const storageKey = 'mojo-created-campaign-drafts-v1';
  const icons = {'LinkedIn Ads':'assets/linkedin.png','Google Ads':'assets/google-ads.svg','Demandbase Ads':'assets/demandbase.png'};
  const ideas = [
    {
      id:'buying-group', number:'01', type:'Recommended · Demandbase Ads',
      title:'Buying group follow-up',
      reason:'Build on 1,146 engaged accounts and reach finance and security buyers who were missed.',
      signal:'1,146 engaged accounts · $15,000',
      name:'Buying group follow-up · Dec 18', goal:'Increase buying-group coverage at engaged accounts',
      audience:'1,146 engaged accounts · prioritize groups with one buyer reached',
      creative:'Role-specific finance and security proof',
      channels:['Demandbase Ads'], budget:15000, duration:32,
      success:'35 accounts gain a third buyer role; review opportunity progress against Q3 results',
      stop:'Review after $5,000 or 14 days if no new buyer role engages',
      evidence:'Based on the three ended campaigns, Q4 engagement, and the buying-group gap in Plan.'
    },
    {
      id:'finance-security', number:'02', type:'Focused role test · LinkedIn Ads',
      title:'Reach finance and security directly',
      reason:'Focus on 412 Evaluation accounts missing finance or security engagement.',
      signal:'412 Evaluation accounts · $7,500',
      name:'Finance and security outreach · Dec 18', goal:'Engage missing finance and security buyers in Evaluation accounts',
      audience:'412 Evaluation accounts missing finance or security engagement',
      creative:'Role-specific finance and security proof',
      channels:['LinkedIn Ads'], budget:7500, duration:28,
      success:'Gain a third engaged buyer role in at least 20 target accounts',
      stop:'Review delivery and buyer-role engagement after 14 days',
      evidence:'Uses the focused LinkedIn direction already shown in the Plan page.'
    },
    {
      id:'in-market', number:'03', type:'In-market intent · Google Ads',
      title:'Capture active in-market intent',
      reason:'Reach up to 412 accounts showing relevant intent while they evaluate options.',
      signal:'Up to 412 accounts · $9,000',
      name:'In-market intent capture · Dec 18', goal:'Capture evaluation-stage demand from target accounts',
      audience:'Up to 412 target accounts showing relevant intent',
      creative:'Comparison and evaluation proof',
      channels:['Google Ads'], budget:9000, duration:28,
      success:'Engage more target buyers and review evaluation opportunities',
      stop:'Review spend and account engagement after 14 days',
      evidence:'Uses the in-market intent direction already shown in the Plan page.'
    }
  ];
  const endedCampaigns = [
    {name:'Enterprise ABX',check:'Review which buyers engaged before repeating the enterprise flight.'},
    {name:'EMEA evaluation',check:'Check which Evaluation accounts are still active.'},
    {name:'Manufacturing buyers',check:'Review the roles still missing from each buying group.'}
  ];
  const blank = {id:'custom', type:'Your idea', title:'Start with your own idea', signal:'Mojo will help fill the gaps',
    name:'', goal:'', audience:'', creative:'', channels:[], budget:'', duration:14,
    success:'', stop:'', evidence:'Start with what you know. You can ask Mojo to help with any missing field.'};
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const nextMonday = () => { const day = new Date(); day.setDate(day.getDate() + ((8-day.getDay())%7 || 7)); return `${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`; };
  const dateDefault = nextMonday();
  const readDrafts = () => { try { const rows = JSON.parse(localStorage.getItem(storageKey) || '[]'); return Array.isArray(rows) ? rows : []; } catch { return []; } };
  const resumeDraft = item => ({...blank, ...item, id:item.source || 'custom', draftId:item.id, type:'Saved draft', title:item.name, evidence:'Continue the draft you saved in this browser.'});
  let panel, selected = null, saved = null, briefFile = null, briefCounter = 0, reviewedExisting = false;
  const isPlanning = () => document.querySelector('.app')?.classList.contains('mcc-planning');
  /* New-campaign work happens in the canvas; Chat opens beside it like everywhere else. */
  const isCanvasMode = () => document.querySelector('.app')?.classList.contains('mcc-canvas');
  const setToggle = (id, on) => { const box = document.getElementById(id); if (box && box.checked !== on) { box.checked = on; box.dispatchEvent(new Event('change', {bubbles: true})); } };
  /* When chat opens beside a canvas draft, Mojo says what it can help with. */
  const greetInChat = () => {
    const body = document.querySelector('.app .chatpane .chatbody');
    if (!body || !isCanvasMode()) return;
    const name = selected?.title && selected.id !== 'custom' ? `<strong>${escape(selected.title)}</strong>` : 'this draft';
    let hello = body.querySelector('.mcc-chat-hello');
    if (!hello) { hello = document.createElement('div'); hello.className = 'bubble mcc-chat-hello'; body.append(hello); }
    hello.innerHTML = `I’m looking at ${name}. Ask me to change the audience, message, budget or timing, and I’ll update the draft.`;
  };
  const canvasHost = () => {
    const pane = document.querySelector('.app .canvaspane');
    if (!pane) return null;
    let host = pane.querySelector(':scope > .mcc-canvas-host');
    if (!host) { host = document.createElement('div'); host.className = 'mcc-canvas-host'; pane.prepend(host); }
    return host;
  };
  /* Same pair as Build: quick edits in chat, in-depth edits in the campaign canvas. */
  const openInCanvas = id => {
    const onBuild = !!window.MojoCanvasEditor && new URLSearchParams(location.search).get('view') === 'build';
    if (!onBuild) { location.href = `CampaignLifecycle.html?view=build#edit=${encodeURIComponent(id)}`; return; }
    closePanel();
    window.MojoBuild?.render?.();
    location.hash = `edit=${encodeURIComponent(id)}`;
  };
  const closePanel = () => {
    panel?.remove(); panel = null;
    document.querySelector('.app')?.classList.remove('mcc-planning','mcc-planning-split','mcc-canvas');
    document.body.classList.remove('mcc-planning');
    document.querySelector('.app .canvaspane > .mcc-canvas-host')?.remove();
    document.querySelector('.app .chatpane .mcc-chat-hello')?.remove();
    const canvas = document.getElementById('canvasOn');
    if (canvas && !canvas.checked) { canvas.checked = true; canvas.dispatchEvent(new Event('change', {bubbles:true})); }
    const title = document.querySelector('.wtitle');
    if (title?.dataset.mccOriginal) { title.textContent = title.dataset.mccOriginal; delete title.dataset.mccOriginal; }
    document.querySelector('.chatpane .chatfoot textarea')?.focus();
  };
  const logo = name => `<img src="${icons[name]}" alt="${escape(name)}" title="${escape(name)}">`;
  const channelMeta = {
    'LinkedIn Ads':{key:'linkedin',target:'Buyer roles and company filters',message:'Message for these buyers',hint:'Reach the missing people at target accounts.'},
    'Google Ads':{key:'google',target:'Search intent and keywords',message:'Search ad message',hint:'Capture buyers already looking for an answer.'},
    'Demandbase Ads':{key:'demandbase',target:'Account list and exclusions',message:'Display or retargeting message',hint:'Reach eligible accounts and respect exclusions.'}
  };
  const defaultChannelPlans = item => {
    const chosen = item.channels || [];
    const base = Number(item.budget) || 0;
    const each = chosen.length ? Math.floor(base / chosen.length / 100) * 100 : 0;
    return Object.fromEntries(Object.keys(icons).map(name => [name,{
      target:name==='Google Ads' ? (item.id==='search' ? 'Evaluation-stage searches about pipeline visibility and account engagement' : 'Evaluation-stage searches from buyers at target accounts') : item.audience || '',
      message:item.creative || '',stop:item.stop || '',
      budget:chosen.includes(name) ? (chosen.indexOf(name) === chosen.length - 1 ? base - each * (chosen.length - 1) : each) : 0,
      ...(item.channelPlans?.[name] || {})
    }]));
  };
  const channelSections = item => {
    const plans = defaultChannelPlans(item);
    const firstSelected=(item.channels||[])[0];
    return Object.entries(channelMeta).map(([name,meta]) => {
      const plan=plans[name],checked=(item.channels||[]).includes(name);
      return `<details class="mcc-channel-card" data-channel-card="${escape(name)}" ${checked?'':'hidden'} ${checked&&name===firstSelected?'open':''}><summary class="mcc-channel-card-head">${logo(name)}<div><strong>${escape(name)}</strong><small data-channel-target>${escape(plan.target||meta.hint)}</small></div><span data-channel-budget>${plan.budget?'$'+Number(plan.budget).toLocaleString():'No budget yet'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="mcc-channel-fields mcc-rows"><label class="mcc-row"><span class="mcc-row-label">${meta.target}</span><textarea name="channel_target_${meta.key}" rows="1" placeholder="Who or what should this channel reach?">${escape(plan.target)}</textarea></label><label class="mcc-row"><span class="mcc-row-label">${meta.message}</span><textarea name="channel_message_${meta.key}" rows="1" placeholder="What should they see?">${escape(plan.message)}</textarea></label><label class="mcc-row"><span class="mcc-row-label">Budget</span><span class="mcc-affix"><i>$</i><input name="channel_budget_${meta.key}" type="number" min="0" step="100" value="${escape(plan.budget)}"></span></label><label class="mcc-row"><span class="mcc-row-label">Pause or review if</span><textarea name="channel_stop_${meta.key}" rows="1" placeholder="Channel-specific stop rule">${escape(plan.stop)}</textarea></label></div></details>`;
    }).join('');
  };

  /* Draft view uses the same canvas metaphor as Plan and Build: an editable sentence, then setup cards with Edit / Done. */
  const short = t => { t = String(t || ''); if (t.length <= 46) return t; const cut = t.search(/ · |,| and about| based on|;/); return cut > 12 && cut < 58 ? t.slice(0, cut) : t.slice(0, 44).replace(/\s+\S*$/, '') + '…'; };
  const fmtDate = v => { if (!v) return ''; const d = new Date(v + 'T12:00:00'); return isNaN(d) ? v : d.toLocaleDateString('en-US', {month:'short', day:'numeric'}); };
  const endDate = (v, days) => { if (!v || !days) return ''; const d = new Date(v + 'T12:00:00'); d.setDate(d.getDate() + Number(days)); return d.toLocaleDateString('en-US', {month:'short', day:'numeric'}); };
  const cardKeys = [['direction','Direction'],['who','Who'],['message','Message'],['channels','Platforms'],['budget','Budget and timing'],['measure','How we’ll know']];
  const field = (label, html) => `<label class="mpc-field"><span>${label}</span>${html}</label>`;
  const perPlatform = (item, kind, label, rows = 2) => {
    const plans = defaultChannelPlans(item);
    return Object.entries(channelMeta).map(([name, meta]) => `<div class="mcc-cv-plat" data-plat="${escape(name)}" ${(item.channels || []).includes(name) ? '' : 'hidden'}>${field(`${logo(name)} ${escape(name)} · ${label(meta)}`, kind === 'budget' ? `<span class="mcc-cv-money"><i>$</i><input name="channel_budget_${meta.key}" type="number" min="0" step="100" value="${escape(plans[name].budget)}"></span>` : `<textarea name="channel_${kind}_${meta.key}" rows="${rows}" placeholder="${kind === 'target' ? 'Who or what should this platform reach?' : kind === 'message' ? 'What should they see?' : 'When should Mojo pause or review?'}">${escape(plans[name][kind])}</textarea>`)}</div>`).join('');
  };
  function canvasMarkup(item) {
    const fields = {
      direction: field('Campaign name', `<input name="name" value="${escape(item.name)}" placeholder="Name this campaign">`) + field('Goal', `<textarea name="goal" rows="2" placeholder="What should this campaign improve?">${escape(item.goal)}</textarea>`),
      who: (() => { const list = window.MojoPlanAudiences?.ranked?.() || []; return list.length ? field('Start from an audience that worked', `<select class="mcc-cv-select" data-cv-audience><option value="">Choose one, best results first</option>${list.map(a => `<option value="${escape(a.audience)}" data-count="${escape(a.count)}" data-ch="${escape(a.channels?.[0] || 'Demandbase Ads')}">${escape(a.audience)} · ${escape(a.count)} accounts${a.did ? ` · ${escape(a.did[0])} ${escape(a.did[1])}` : ''}</option>`).join('')}</select>`) : ''; })() + perPlatform(item, 'target', meta => meta.target),
      message: perPlatform(item, 'message', meta => meta.message),
      channels: `<div class="mcc-channel-chips">${Object.keys(icons).map(name => `<label class="mcc-chip"><input type="checkbox" name="channels" value="${escape(name)}" ${(item.channels || []).includes(name) ? 'checked' : ''}>${logo(name)}${escape(name)}</label>`).join('')}</div>`,
      budget: `<div class="mpc-pair">${field('Budget cap', `<span class="mcc-cv-money"><i>$</i><input name="budget" type="number" min="100" step="100" value="${escape(item.budget)}" placeholder="0"></span>`)}${field('Starts', `<input name="start" type="date" value="${escape(item.start || dateDefault)}">`)}</div><div class="mpc-pair">${field('Days', `<input name="duration" type="number" min="1" max="365" value="${escape(item.duration)}">`)}<span></span></div><p class="mcc-cv-sub">Split by platform</p>${perPlatform(item, 'budget', () => 'Budget')}`,
      measure: field('Success looks like', `<textarea name="success" rows="2" placeholder="How will you know this worked?">${escape(item.success)}</textarea>`) + perPlatform(item, 'stop', () => 'Pause or review if')
    };
    return `<div class="mcc-flow-toolbar"><nav class="mcc-crumbs" aria-label="Breadcrumb">${item.back ? `<button type="button" data-mcc-back="${escape(item.back.href)}">${escape(item.back.label)}</button>` : '<button type="button" data-mcc="new">Campaign ideas</button>'}<span aria-hidden="true">/</span><span aria-current="page">${escape(item.title || 'New campaign')}</span></nav></div>
      <div class="mcc-draft-head"><span class="mcc-cv-kicker">${escape(item.type || 'Draft')}</span><h2>${escape(item.title)}</h2><p>${escape(item.evidence)}</p></div>
      <form class="mcc-form mcc-cv" novalidate>
        <p class="mpc-sentence mcc-cv-sentence" data-cv-sentence></p>
        <p class="mpc-section">Campaign setup</p>
        <div class="mpc-cards">${cardKeys.map(([k, title]) => `<section class="mpc-card" data-cv-card="${k}"><header><span class="mpc-check" data-cv-check="${k}">✓</span><div><h4>${title}</h4><div class="mpc-sum" data-cv-sum="${k}"></div></div><button type="button" class="mpc-edit" data-cv-toggle="${k}">Edit</button></header><div class="mpc-form mcc-cv-fields" data-cv-fields="${k}" hidden>${fields[k]}</div></section>`).join('')}</div>
        <div class="mcc-form-footer mcc-cv-foot"><output class="mcc-validation" role="status"></output><button type="button" class="mcc-cv-ghost mcc-cv-chat" data-mcc="chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5Z"/></svg>Chat with Mojo</button><button type="submit" class="mcc-cv-ghost" data-mcc-then="canvas">Save and open in Build</button><button type="submit" class="mcc-save">Save campaign draft</button></div>
      </form>`;
  }
  function readCanvas(form) {
    const data = new FormData(form), channels = data.getAll('channels').map(String);
    const per = kind => channels.map(name => [name, String(data.get(`channel_${kind}_${channelMeta[name].key}`) || '').trim()]);
    return {name: String(data.get('name') || '').trim(), goal: String(data.get('goal') || '').trim(), success: String(data.get('success') || '').trim(),
      budget: Number(data.get('budget')) || 0, start: String(data.get('start') || ''), duration: Number(data.get('duration')) || 0, channels,
      target: per('target'), message: per('message'), stop: per('stop'), split: channels.map(name => [name, Number(data.get(`channel_budget_${channelMeta[name].key}`)) || 0])};
  }
  function refreshCanvas(form) {
    if (!form) return;
    const v = readCanvas(form);
    const ad = (key, text, missing) => `<span role="button" tabindex="0" class="mpc-adlib${text ? '' : ' is-missing'}" data-cv-open="${key}" title="${escape(text || '')}">${escape(text ? short(text) : missing)}</span>`;
    const firstOf = rows => rows.map(([, t]) => t).find(Boolean) || '';
    const who = firstOf(v.target), msg = firstOf(v.message);
    form.querySelector('[data-cv-sentence]').innerHTML = `Reach ${ad('who', who, 'pick an audience')} with ${ad('message', msg ? `“${msg}”` : '', 'add a message')} on ${ad('channels', v.channels.join(' and '), 'pick platforms')}. Spend ${ad('budget', v.budget ? '$' + v.budget.toLocaleString() : '', 'set a budget')} over ${ad('budget', v.duration ? `${v.duration} days` : '', 'pick dates')}. It worked if ${ad('measure', v.success, 'add a success rule')}.`;
    const rows = list => list.filter(([, t]) => t).map(([name, t]) => `<div class="mcc-cv-row">${logo(name)}<span>${escape(t)}</span></div>`).join('');
    const allocated = v.split.reduce((sum, [, n]) => sum + n, 0);
    const sums = {
      direction: v.name ? `${escape(v.name)}${v.goal ? `<p class="mpc-sum-sub">${escape(v.goal)}</p>` : ''}` : '',
      who: rows(v.target), message: rows(v.message.map(([n, t]) => [n, t ? `“${t}”` : ''])),
      channels: v.channels.map(name => `<span class="mpc-ch">${logo(name)}${escape(name)}</span>`).join(''),
      budget: v.budget ? `$${v.budget.toLocaleString()} cap · ${fmtDate(v.start)}–${endDate(v.start, v.duration)} (${v.duration} days)<p class="mpc-sum-sub${allocated > v.budget ? ' is-over' : ''}">${v.split.map(([n, b]) => `${escape(n.replace(' Ads', ''))} $${b.toLocaleString()}`).join(' · ')}${allocated > v.budget ? ' · over the cap' : ''}</p>` : '',
      measure: v.success ? `${escape(v.success)}${firstOf(v.stop) ? `<p class="mpc-sum-sub">Review if: ${escape(firstOf(v.stop))}</p>` : ''}` : ''
    };
    Object.entries(sums).forEach(([k, html]) => {
      form.querySelector(`[data-cv-sum="${k}"]`).innerHTML = html || '<span class="mcc-cv-empty">Not set yet</span>';
      const check = form.querySelector(`[data-cv-check="${k}"]`); check.classList.toggle('is-missing', !html); check.textContent = html ? '✓' : '';
    });
  }
  function toggleCard(form, key, open) {
    const card = form.querySelector(`[data-cv-card="${key}"]`); if (!card) return;
    const fields = card.querySelector('[data-cv-fields]'), willOpen = open ?? fields.hidden;
    form.querySelectorAll('[data-cv-card]').forEach(other => { const f = other.querySelector('[data-cv-fields]'); f.hidden = true; other.classList.remove('is-open'); other.querySelector('[data-cv-toggle]').textContent = 'Edit'; });
    if (!willOpen) { refreshCanvas(form); return; }
    fields.hidden = false; card.classList.add('is-open'); card.querySelector('[data-cv-toggle]').textContent = 'Done';
    card.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    fields.querySelector('input:not([type=checkbox]),textarea')?.focus({preventScroll: true});
  }
  function addBriefOption(afterNode) {
    const id = `mcc-brief-file-${++briefCounter}`;
    const block = document.createElement('div');
    block.className = 'mcc-brief';
    block.innerHTML = `<button type="button" class="mcc-brief-link" data-mcc="brief-toggle" aria-expanded="false">+ Upload a campaign brief</button><div class="mcc-brief-tray" hidden><p>Have a brief already? Bring it in and plan from there.</p><div class="mcc-brief-drop"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m0 0L8 8m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg><strong>Drop your brief here</strong><span>PDF, Word, text, or slides</span><label for="${id}">Choose from my files</label><input id="${id}" type="file" accept=".pdf,.doc,.docx,.txt,.md,.ppt,.pptx" aria-label="Choose a campaign brief"></div><div class="mcc-brief-picked" role="status" hidden></div><small>Attached in this browser preview. Review the plan before saving.</small></div>`;
    afterNode.after(block);
    if (briefFile) updateBrief(block);
  }
  function updateBrief(block) {
    const picked = block.querySelector('.mcc-brief-picked');
    picked.hidden = !briefFile;
    if (briefFile) picked.innerHTML = `<span aria-hidden="true">✓</span><strong>${escape(briefFile.name)}</strong><small>${(briefFile.size / 1024).toFixed(0)} KB</small><button type="button" data-mcc="brief-remove" aria-label="Remove brief">Remove</button>`;
    const tray = block.querySelector('.mcc-brief-tray');
    tray.hidden = false;
    block.querySelector('[data-mcc="brief-toggle"]').setAttribute('aria-expanded', 'true');
  }
  function shell() {
    if (panel?.isConnected) return;
    const body = isCanvasMode() ? canvasHost() : document.querySelector('.app .chatpane .chatbody');
    if (!body) return;
    panel = document.createElement('section');
    panel.className = 'mcc-chat-flow';
    panel.setAttribute('aria-label','Campaign planning with Mojo');
    body.append(panel);
    panel.addEventListener('click', event => {
      const back = event.target.closest('[data-mcc-back]');
      if (back) {
        const href = back.dataset.mccBack, chat = document.getElementById('chatOn');
        if (chat?.checked) { chat.checked = false; chat.dispatchEvent(new Event('change', {bubbles: true})); }
        document.body.classList.remove('mojo-chat-full');
        if (isPlanning()) closePanel();
        const url = new URL(href, location.href);
        if (url.pathname === location.pathname) { location.hash = url.hash; window.dispatchEvent(new HashChangeEvent('hashchange')); } else location.href = href;
        return;
      }
      const cvForm = event.target.closest('form.mcc-cv');
      const cvToggle = event.target.closest('[data-cv-toggle]'), cvOpen = event.target.closest('[data-cv-open]');
      if (cvForm && (cvToggle || cvOpen)) { toggleCard(cvForm, (cvToggle || cvOpen).dataset.cvToggle || cvOpen.dataset.cvOpen, cvOpen ? true : undefined); return; }
      const action = event.target.closest('[data-mcc]');
      if (!action) return;
      if (action.dataset.mcc === 'close') closePanel();
      if (action.dataset.mcc === 'continue') { reviewedExisting = true; render(); }
      if (action.dataset.mcc === 'back-review') { reviewedExisting = false; render(); }
      if (action.dataset.mcc === 'select') { selected = ideas.find(item => item.id === action.dataset.id) || blank; saved = null; render(); }
      if (action.dataset.mcc === 'resume') { const item = readDrafts().find(draft => draft.id === action.dataset.id); if (item) { selected = resumeDraft(item); saved = null; render(); } }
      if (action.dataset.mcc === 'canvas' && saved) { openInCanvas(saved.id); return; }
      if (action.dataset.mcc === 'edit') { selected = resumeDraft(saved); saved = null; render(); }
      if (action.dataset.mcc === 'chat') { if (isCanvasMode()) { window.MojoOpenChat?.('', false); greetInChat(); } else { closePanel(); window.MojoOpenChat?.(`Help me plan a campaign for ${selected?.audience || 'my target accounts'}. `, false); } }
      if (action.dataset.mcc === 'new') { selected = null; saved = null; reviewedExisting = true; render(); }
      if (action.dataset.mcc === 'brief-toggle') { const block = action.closest('.mcc-brief'); const tray = block.querySelector('.mcc-brief-tray'); tray.hidden = !tray.hidden; action.setAttribute('aria-expanded', String(!tray.hidden)); if (!tray.hidden) block.scrollIntoView({block:'center',behavior:'smooth'}); }
      if (action.dataset.mcc === 'brief-remove') { briefFile = null; panel.querySelectorAll('.mcc-brief').forEach(updateBrief); }
    });
    panel.addEventListener('change', event => {
      if (event.target.matches('input[name="channels"]')) {
        panel.querySelectorAll(`[data-plat="${event.target.value}"]`).forEach(row => { row.hidden = !event.target.checked; });
        refreshCanvas(event.target.closest('form.mcc-cv'));
        return;
      }
      if (!event.target.matches('.mcc-brief-drop input[type="file"]')) return;
      const file = event.target.files?.[0];
      if (file) { briefFile = file; updateBrief(event.target.closest('.mcc-brief')); }
    });
    panel.addEventListener('dragover', event => { const drop = event.target.closest('.mcc-brief-drop'); if (!drop) return; event.preventDefault(); drop.classList.add('mcc-dragging'); });
    panel.addEventListener('toggle',event=>{const card=event.target;if(!card.matches?.('.mcc-channel-card')||!card.open)return;panel.querySelectorAll('.mcc-channel-card').forEach(other=>{if(other!==card)other.open=false});},true);
    panel.addEventListener('input', event => { const cv = event.target.closest('form.mcc-cv'); if (cv) refreshCanvas(cv); });
    panel.addEventListener('change', event => {
      const sel = event.target.closest('[data-cv-audience]'); if (!sel || !sel.value) return;
      const form = sel.closest('form'), count = sel.selectedOptions[0].dataset.count;
      if (!form.querySelector('input[name="channels"]:checked')) { const box = form.querySelector(`input[name="channels"][value="${CSS.escape(sel.selectedOptions[0].dataset.ch)}"]`); if (box) { box.checked = true; box.dispatchEvent(new Event('change', {bubbles: true})); } }
      form.querySelectorAll('.mcc-cv-plat:not([hidden]) textarea[name^="channel_target_"]').forEach(t => { t.value = `${sel.value} (${count} accounts)`; });
      refreshCanvas(form);
    });
    panel.addEventListener('keydown', event => {
      if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-cv-open]')) { event.preventDefault(); event.target.click(); return; }
      if (event.key === 'Enter' && event.target.matches('form.mcc-cv input:not([type=checkbox])')) { event.preventDefault(); toggleCard(event.target.closest('form'), event.target.closest('[data-cv-card]').dataset.cvCard, false); }
    });
    panel.addEventListener('input',event=>{const card=event.target.closest('.mcc-channel-card');if(!card)return;if(event.target.name.startsWith('channel_target_'))card.querySelector('[data-channel-target]').textContent=event.target.value.trim()||'Targeting to add';if(event.target.name.startsWith('channel_budget_'))card.querySelector('[data-channel-budget]').textContent=Number(event.target.value)>0?'$'+Number(event.target.value).toLocaleString():'No budget yet';});
    panel.addEventListener('dragleave', event => { const drop = event.target.closest('.mcc-brief-drop'); if (drop && !drop.contains(event.relatedTarget)) drop.classList.remove('mcc-dragging'); });
    panel.addEventListener('drop', event => { const drop = event.target.closest('.mcc-brief-drop'); if (!drop) return; event.preventDefault(); drop.classList.remove('mcc-dragging'); const file = event.dataTransfer?.files?.[0]; if (file) { briefFile = file; updateBrief(drop.closest('.mcc-brief')); } });
    panel.addEventListener('submit', event => {
      if (!event.target.matches('.mcc-form')) return;
      event.preventDefault();
      const form = event.target;
      const data = new FormData(form);
      const channels = data.getAll('channels').map(String);
      const output = form.querySelector('.mcc-validation');
      const need = [['name','direction','Add a campaign name.'],['goal','direction','Add a goal.'],['success','measure','Add how you’ll know it worked.'],['budget','budget','Set a budget cap.'],['start','budget','Pick a start date.'],['duration','budget','Set how many days it runs.']].find(([f]) => !String(data.get(f) || '').trim() || (['budget','duration'].includes(f) && !(Number(data.get(f)) > 0)));
      if (!channels.length) { output.textContent = 'Choose at least one platform.'; toggleCard(form, 'channels', true); return; }
      if (need) { output.textContent = need[2]; toggleCard(form, need[1], true); form.querySelector(`[name="${need[0]}"]`)?.focus(); return; }
      const channelPlans=Object.fromEntries(channels.map(name=>{const key=channelMeta[name].key;return [name,{target:String(data.get(`channel_target_${key}`)||'').trim(),message:String(data.get(`channel_message_${key}`)||'').trim(),budget:Number(data.get(`channel_budget_${key}`)||0),stop:String(data.get(`channel_stop_${key}`)||'').trim()}]}));
      const allocated=Object.values(channelPlans).reduce((sum,plan)=>sum+plan.budget,0);
      if(allocated>Number(data.get('budget'))){output.textContent=`Platform budgets total $${allocated.toLocaleString()}, above the $${Number(data.get('budget')).toLocaleString()} cap.`;toggleCard(form,'budget',true);return}
      const item = {
        id:selected.draftId || `draft-${Date.now()}`, source:selected.id, name:String(data.get('name')).trim(),
        goal:String(data.get('goal')).trim(), audience:[...new Set(channels.map(name=>channelPlans[name].target).filter(Boolean))].join(' · '),
        creative:channels.map(name=>channelPlans[name].message).filter(Boolean).join(' · '), channels, channelPlans,
        budget:Number(data.get('budget')), start:String(data.get('start')),
        duration:Number(data.get('duration')), success:String(data.get('success')).trim(),
        stop:channels.map(name=>channelPlans[name].stop).filter(Boolean).join(' · '), briefName:briefFile?.name || '', savedAt:new Date().toISOString()
      };
      try {
        const drafts = readDrafts().filter(draft => draft.id !== item.id);
        drafts.unshift(item);
        localStorage.setItem(storageKey, JSON.stringify(drafts.slice(0,20)));
        if (event.submitter?.dataset.mccThen === 'canvas') { saved = null; openInCanvas(item.id); return; }
        saved = item;
        const note = document.createElement('p');
        note.className = 'mcc-user-message';
        note.textContent = `Save ${item.name} as a draft.`;
        form.replaceWith(note);
        render();
      } catch { output.textContent = 'This browser could not save the draft. Try again.'; }
    });
  }
  function render() {
    if (!selected) {
      if (!reviewedExisting) {
        panel.innerHTML = `<div class="mcc-intro"><h2>Start with what already ran.</h2><p>Three campaigns ended. Review them before choosing how the next campaign should reach more of the buying group.</p></div><div class="mcc-review-list">${endedCampaigns.map(item => `<details class="mcc-review-row"><summary><img src="assets/demandbase.png" alt=""><strong>${escape(item.name)}</strong><span>Ended</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></summary><div><small>Review next</small><p>${escape(item.check)}</p></div></details>`).join('')}</div><div class="mcc-review-finding"><span>Mojo’s read across these campaigns</span><strong>1,146 accounts engaged. Most reached just one buyer role.</strong><p>Finance and security are the next roles to test.</p></div><div class="mcc-review-actions"><button type="button" data-mcc="continue">See ways to build on them <span aria-hidden="true">→</span></button></div>`;
        panel.scrollIntoView({block:'start'});
        return;
      }
      const drafts = readDrafts();
      panel.innerHTML = `<div class="mcc-intro"><h2>Ways to build on them.</h2><p>Mojo has a draft ready for each. Pick one to review it.</p></div><div class="mcc-ideas2" role="list">${ideas.map((item, i) => `<button type="button" class="mcc-idea2" role="listitem" data-mcc="select" data-id="${item.id}" aria-label="Review draft: ${escape(item.title)}"><span class="mcc-logos">${item.channels.map(logo).join('')}</span><span class="mcc-idea2-copy"><strong>${escape(item.title)}${i === 0 ? '<em>Recommended</em>' : ''}</strong><small>${escape(item.reason)}</small></span><span class="mcc-idea2-meta">${escape(String(item.signal).split(' · ').pop())}</span><svg class="mcc-idea2-go" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l6 6-6 6"/></svg></button>`).join('')}</div><div class="mcc-own2"><button type="button" data-mcc="select" data-id="custom">Start from scratch</button><span class="mcc-dot" aria-hidden="true">·</span><span class="mcc-brief-slot"></span><span class="mcc-dot" aria-hidden="true">·</span><button type="button" data-mcc="back-review">Review ended campaigns</button></div>`;
      addBriefOption(panel.querySelector('.mcc-brief-slot'));
      panel.querySelector('.mcc-brief-slot').remove();
      panel.scrollIntoView({block:'start'});
      return;
    }
    if (saved) {
      const turn = document.createElement('div');
      turn.className = 'mcc-turn';
      turn.innerHTML = `<div class="mcc-saved" role="status"><p><strong>Saved ${escape(saved.name)} to Build › Draft.</strong> <a href="CampaignLifecycle.html?view=build">Open in Build →</a></p><div class="mcc-saved-summary"><span>${escape(saved.audience)}</span><span class="mcc-saved-channels">${saved.channels.map(logo).join('')}</span><span>$${saved.budget.toLocaleString()} cap</span></div><p class="mcc-preview-note">Saved in this browser; no ad platform campaign was created.</p><div class="mcc-saved-actions"><button type="button" data-mcc="canvas">Edit in canvas</button><button type="button" data-mcc="edit">Preview in chat</button><button type="button" data-mcc="new">Explore another idea</button></div></div>`;
      panel.replaceChildren(turn);
      requestAnimationFrame(() => turn.scrollIntoView({block:'start'}));
      return;
    }
    const item = selected;
    const turn = document.createElement('div');
    turn.className = 'mcc-turn';
    turn.innerHTML = canvasMarkup(item);
    panel.replaceChildren(turn);
    refreshCanvas(turn.querySelector('form'));
    if (item.id === 'custom') toggleCard(turn.querySelector('form'), 'direction', true);
    addBriefOption(turn.querySelector('.mcc-draft-head'));
    requestAnimationFrame(() => turn.scrollIntoView({block:'start'}));
  }
  document.getElementById('chatOn')?.addEventListener('change', event => {
    if (event.target.checked && isCanvasMode()) greetInChat();
    if (!event.target.checked && isPlanning() && !isCanvasMode()) closePanel();
  });
  document.getElementById('sidebarOn')?.addEventListener('change', () => {
    if (isPlanning()) closePanel();
  });
  document.querySelector('.paneToggles label:not([for])')?.addEventListener('click', () => {
    if (!isPlanning() || isCanvasMode()) return;
    closePanel();
    const chat = document.getElementById('chatOn');
    if (chat) { chat.checked = false; chat.dispatchEvent(new Event('change', {bubbles:true})); }
  });
  window.MojoOpenCampaignCreator = (prefill = null) => {
    const app = document.querySelector('.app');
    if (panel?.isConnected && !panel.closest('.mcc-canvas-host')) { panel.remove(); panel = null; }
    document.body.classList.remove('mojo-chat-full');
    setToggle('sidebarOn', false); setToggle('canvasOn', true); setToggle('chatOn', false);
    app?.classList.add('mcc-planning', 'mcc-canvas');
    shell(); if (!panel) return;
    panel.replaceChildren(); selected = prefill === 'custom' || prefill === 'custom-brief' ? {...blank} : prefill ? {...ideas[0], ...prefill} : null; saved = null; reviewedExisting = true;
    document.querySelector('.app')?.classList.add('mcc-planning');
    document.querySelector('.app')?.classList.remove('mcc-planning-split');
    const title = document.querySelector('.wtitle');
    if (title && !prefill && !isCanvasMode()) { title.dataset.mccOriginal ||= title.textContent; title.textContent = 'Campaign plan development'; }
    render(); if (prefill === 'custom-brief') panel.querySelector('.mcc-brief-link')?.click(); panel.closest('.canvaspane')?.scrollTo?.({top: 0}); window.scrollTo({top: 0});
  };
})();
