/* Channel views show available metrics without blending different reporting windows. */
(() => {
  const model=window.MojoInitiatives;
  if(!model)return;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const campaignLink=row=>`<a href="Portfolio.html#campaign=${encodeURIComponent(row.name)}&tab=overview">${esc(row.name)}</a>`;
  const platforms=['Demandbase Ads','LinkedIn Ads','Google Ads'];
  const read=model.read;
  const amount=value=>{const parsed=Number(String(value??'').replace(/[$,]/g,''));return Number.isFinite(parsed)?parsed:NaN};
  const money=value=>Number.isFinite(value)?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value):'—';
  /* One set of delivery totals (same complete days) used by the overview and the channel cards. */
  const TOTALS={
    'Demandbase Ads':{spend:50664.42,impressions:49294176,clicks:29131,source:'Demandbase summary',sourceTip:'Demandbase reports this total itself.',color:'#1f2a6b',short:'Demandbase'},
    'Google Ads':{spend:42159.24,impressions:105059,clicks:5408,source:'Mojo sum',sourceTip:'Mojo added up the campaign-level numbers from Google Ads.',color:'#34a853',short:'Google'},
    'LinkedIn Ads':{spend:28012.69,impressions:179960,clicks:1718,source:'Mojo sum',sourceTip:'Mojo added up the campaign-level numbers from LinkedIn Ads.',color:'#0a66c2',short:'LinkedIn'}
  };
  const WINDOW='Nov 1–29';
  /* Q4 account results per channel (same numbers as Report › Impact). */
  const ACCOUNTS={
    'Demandbase Ads':{parts:[['6,400','target accounts'],['5,312','reached'],['1,192','engaged']],opps:13,pipeline:'$485K'},
    'Google Ads':{parts:[['186','accounts engaged','Google Ads doesn’t report accounts. Mojo links search clicks to accounts through site visits.']],opps:18,pipeline:'$565K'},
    'LinkedIn Ads':{parts:[['—','accounts','LinkedIn reports companies, not your target-account list, so reach isn’t shown here.']],opps:26,pipeline:'$1.05M'}
  };
  const adTeaser=channel=>{
    if(!window.MojoCampaignAds||!window.MojoCampaignRecords)return '';
    const all=[];for(const [name,r] of window.MojoCampaignRecords){if(r.platform!==channel)continue;window.MojoCampaignAds(name,{spend:r.spent,impressions:r.impressions,clicks:r.clicks}).forEach(ad=>{if(ad.impressions>=20000)all.push({...ad,campaign:name})});}
    if(all.length<2)return '';
    const best=all.reduce((a,b)=>b.vsAvg>a.vsAvg?b:a),worst=all.reduce((a,b)=>b.vsAvg<a.vsAvg?b:a);
    const row=(ad,label,cls)=>`<a class="mrc-ad ${cls}" href="Portfolio.html#campaign=${encodeURIComponent(ad.campaign)}&tab=creatives"><img src="${ad.img}" alt=""><span><small>${label}</small><b>${esc(ad.headline)}</b><em>${esc(ad.campaign.replace(/^2026-Q4-/,''))} · ${(ad.ctr*100).toFixed(3)}% CTR, ${ad.vsAvg>=1?'+':'−'}${Math.abs(Math.round((ad.vsAvg-1)*100))}% vs its campaign</em></span></a>`;
    return `<div class="mrc-ads"><div class="mrc-ads-head"><strong>Ads</strong><span>Each ad compared with its own campaign’s average</span></div><div class="mrc-ads-row">${row(best,'Doing best','is-best')}${row(worst,'Weakest · test a replacement','is-swap')}</div></div>`;
  };
  const accountLine=channel=>{const a=ACCOUNTS[channel];if(!a)return'';return `<div class="mrc-accounts"><span class="mrc-accounts-label">Accounts · Q4</span><span class="mrc-accounts-nums">${a.parts.map(([v,l,t])=>`<span${t?` class="has-tip" tabindex="0" data-tip="${esc(t)}"`:''}><b>${v}</b> ${l}</span>`).join('')}<span><b>${a.opps}</b> opportunities</span><span><b>${a.pipeline}</b> pipeline</span></span><a href="#impact">See impact →</a></div>`};
  const n0=v=>new Intl.NumberFormat('en-US').format(Math.round(v));
  const usd2=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
  const pct=(v,d=3)=>`${(v*100).toFixed(d)}%`;
  const info=tip=>`<span class="mrc-i" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}">i</span>`;
  const overview=rows=>{
    const order=Object.keys(TOTALS).sort((a,b)=>TOTALS[b].spend-TOTALS[a].spend);
    const sum=k=>order.reduce((t,c)=>t+TOTALS[c][k],0);
    const spend=sum('spend'),impr=sum('impressions'),clicks=sum('clicks');
    const tiles=[
      ['Spend',usd2(spend),`Sum of ${order.length} channels`,'Total media spend across every connected ad platform for the same days.',`<div class="mrc-share">${order.map(c=>`<i style="flex:${TOTALS[c].spend};background:${TOTALS[c].color}" title="${esc(TOTALS[c].short)} ${pct(TOTALS[c].spend/spend,0)}"></i>`).join('')}</div>`],
      ['Impressions',n0(impr),`Sum of ${order.length} channels`,'How many times your ads were shown. Display and DSP channels show far more ads than search or social.'],
      ['Clicks',n0(clicks),`Sum of ${order.length} channels`,'Clicks reported by each platform, added together.'],
      ['CTR',pct(clicks/impr),'Mojo calc','Clicks ÷ impressions across all channels. Mojo calculates this, so it’s comparable to each channel’s own CTR below.']
    ];
    const ctrLeader=order.reduce((a,c)=>TOTALS[c].clicks/TOTALS[c].impressions>TOTALS[a].clicks/TOTALS[a].impressions?c:a);
    const imprLeader=order.reduce((a,c)=>TOTALS[c].impressions>TOTALS[a].impressions?c:a);
    return `<section class="mrc-overview" aria-label="All channels overview">
      <div class="mrc-kpis">${tiles.map(([l,v,cap,tip,extra])=>`<div class="mrc-kpi"><span>${l}${info(tip)}</span><strong>${v}</strong>${extra||''}<small>${cap}</small></div>`).join('')}</div>
      <div class="mrc-side">
        <div class="mrc-side-head"><div><h2>Channels side by side</h2><p>Spend, impressions, clicks and CTR for the same complete days (${WINDOW}). Open a channel below for its own metrics.</p></div>
          <span class="mrc-read" tabindex="0" data-tip="Each platform counts impressions differently. Display (Demandbase) shows many low-cost ads, so its CTR is naturally lower than search (Google), where people are already looking. Compare channels on spend share and results, not CTR alone.">How to read these metrics</span></div>
        <div class="mrc-table-wrap"><table class="mrc-table" data-pagination-managed="true"><thead><tr>
          <th>Channel</th><th class="num">Spend</th><th>Share of spend</th><th class="num">Impressions</th><th class="num">Clicks</th><th class="num">CTR${info('Clicks ÷ impressions for that channel.')}</th><th class="num">Campaigns</th></tr></thead>
          <tbody>${order.map(c=>{const t=TOTALS[c],count=rows.filter(r=>r.platform===c).length;return `<tr data-mrc-jump="${esc(c)}" tabindex="0"><th scope="row"><span class="mrc-ch"><img src="${model.logo[c]}" alt=""><span>${esc(c)}</span><em class="mrc-src ${t.source==='Mojo sum'?'is-mojo':''}" data-tip="${esc(t.sourceTip)}">${esc(t.source)}</em></span></th><td class="num">${usd2(t.spend)}</td><td><span class="mrc-bar"><i style="width:${(t.spend/spend*100).toFixed(1)}%;background:${t.color}"></i></span><small>${pct(t.spend/spend,0)}</small></td><td class="num">${n0(t.impressions)}</td><td class="num">${n0(t.clicks)}</td><td class="num">${pct(t.clicks/t.impressions)}</td><td class="num">${count}</td></tr>`}).join('')}</tbody>
          <tfoot><tr><th scope="row">All channels</th><td class="num">${usd2(spend)}</td><td><small>100%</small></td><td class="num">${n0(impr)}</td><td class="num">${n0(clicks)}</td><td class="num">${pct(clicks/impr)}</td><td class="num">${rows.filter(r=>order.includes(r.platform)).length}</td></tr></tfoot></table></div>
        <p class="mrc-takeaway"><b>${esc(TOTALS[imprLeader].short)} shows ${pct(TOTALS[imprLeader].impressions/impr,0)} of your ads, but ${esc(TOTALS[ctrLeader].short)} gets the most clicks per ad (${pct(TOTALS[ctrLeader].clicks/TOTALS[ctrLeader].impressions,1)} CTR).</b> That’s expected: display reaches many accounts cheaply, while search catches buyers already looking. Judge each channel by the accounts it reaches and the pipeline it influences. <a href="#impact">See what it accomplished →</a></p>
      </div>
    </section>`;
  };
  const performance=(channel,items)=>{
    if(channel==='Demandbase Ads')return {
      source:'Illustrative Demandbase example · Q4 2026',
      metrics:[['Spend',usd2(TOTALS['Demandbase Ads'].spend)],['Impressions',n0(TOTALS['Demandbase Ads'].impressions)],['Clicks',n0(TOTALS['Demandbase Ads'].clicks)],['CTR',pct(TOTALS['Demandbase Ads'].clicks/TOTALS['Demandbase Ads'].impressions)],['Lift','16%']],
      results:'<details class="mrc-results"><summary><strong>Account response</strong><span>5,312 reached · 867 new accounts on site · 1,192 engaged</span></summary><div class="mrc-results-grid"><div><small>Targeted accounts</small><strong>6,400</strong></div><div><small>Accounts reached</small><strong>5,312</strong></div><div><small>New accounts on site</small><strong>867</strong></div><div><small>Accounts engaged</small><strong>1,192</strong></div></div><p>Lift is the percentage shown in the example view; its comparison method was not supplied.</p></details>'
    };
    if(channel==='Google Ads'){
      const records=window.MojoCampaignRecords;
      const sum=field=>items.reduce((total,row)=>{const value=amount(records?.get(row.name)?.[field]);return total+(Number.isFinite(value)?value:0)},0);
      const spend=sum('spent');
      return {source:'Three ending flights · illustrative delivery',metrics:[['Spend',usd2(TOTALS['Google Ads'].spend)],['Impressions',n0(TOTALS['Google Ads'].impressions)],['Clicks',n0(TOTALS['Google Ads'].clicks)],['CTR',pct(TOTALS['Google Ads'].clicks/TOTALS['Google Ads'].impressions)],['Average CPC',usd2(TOTALS['Google Ads'].spend/TOTALS['Google Ads'].clicks)]],resultMetrics:(()=>{const t=TOTALS['Google Ads'],conv=Math.round(t.clicks*0.02);return [['Conversions',n0(conv)],['Cost per conversion',usd2(t.spend/conv)],['Conversion rate',pct(conv/t.clicks,2)]]})()};
    }
    return {source:'Q4 channel summary · illustrative delivery',metrics:[['Spend',usd2(TOTALS['LinkedIn Ads'].spend)],['Impressions',n0(TOTALS['LinkedIn Ads'].impressions)],['Clicks',n0(TOTALS['LinkedIn Ads'].clicks)],['CTR',pct(TOTALS['LinkedIn Ads'].clicks/TOTALS['LinkedIn Ads'].impressions)],['CPC',usd2(TOTALS['LinkedIn Ads'].spend/TOTALS['LinkedIn Ads'].clicks)]],resultMetrics:(()=>{const t=TOTALS['LinkedIn Ads'],leads=Math.round(t.clicks*0.016);return [['Leads / conversions',n0(leads)],['Cost per lead',usd2(t.spend/leads)],['Conversion rate',pct(leads/t.clicks,2)]]})()};
  };
  /* Measurement = one shared Performance header (totals across platforms) over two views: by channel or by campaign. */
  const mountMeasurement=panel=>{
    const root=panel.closest('.ia-portfolio'),campaigns=root?.querySelector('#ia-panel-campaigns'),lens=root?.querySelector('#ia-lens');
    if(!root||root.querySelector('.mrm'))return;
    const head=document.createElement('section');head.className='mrm';head.setAttribute('aria-label','Measurement');
    const top=panel.querySelector('.mrc-head'),kpis=panel.querySelector('.mrc-kpis');
    head.append(top,kpis);
    head.insertAdjacentHTML('beforeend','<div class="mrm-switch" role="group" aria-label="View performance by"><button type="button" data-mrm-view="channels" data-dashboard-tab="channels">By channel</button><button type="button" data-mrm-view="campaigns" data-dashboard-tab="campaigns">By campaign</button></div>');
    (campaigns&&campaigns.parentElement===panel.parentElement&&campaigns.compareDocumentPosition(panel)&Node.DOCUMENT_POSITION_FOLLOWING?campaigns:panel).before(head);
    const sync=()=>{const v=lens?.value;head.querySelectorAll('[data-mrm-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mrmView===v)));head.classList.toggle('is-campaigns',v==='campaigns')};
    head.addEventListener('click',event=>{const b=event.target.closest('[data-mrm-view]');if(!b||!lens||lens.value===b.dataset.mrmView)return;lens.value=b.dataset.mrmView;lens.dispatchEvent(new Event('input',{bubbles:true}));lens.dispatchEvent(new Event('change',{bubbles:true}));history.replaceState(null,'','#'+b.dataset.mrmView);sync()});
    lens?.addEventListener('change',sync);window.addEventListener('hashchange',()=>setTimeout(sync,0));sync();
    /* By campaign → By channel: a row's channel logo opens that channel's detail. */
    const channelNames=['Demandbase Ads','Google Ads','LinkedIn Ads'];
    const decorate=()=>root.querySelectorAll('#ia-panel-campaigns .md-platform-icon:not([data-mrm-jump])').forEach(img=>{if(!channelNames.includes(img.alt))return;img.dataset.mrmJump=img.alt;img.tabIndex=0;img.setAttribute('role','button');img.title=`See ${img.alt} by channel`;img.setAttribute('aria-label',`See ${img.alt} by channel`)});
    decorate();new MutationObserver(decorate).observe(campaigns||root,{childList:true,subtree:true});
    const jump=name=>{head.querySelector('[data-mrm-view="channels"]').click();requestAnimationFrame(()=>requestAnimationFrame(()=>{const select=head.querySelector('.mrc-head-actions select');if(select&&select.value!=='all'){select.value='all';select.dispatchEvent(new Event('change',{bubbles:true}))}const card=panel.querySelector(`.mrc-card[data-channel="${CSS.escape(name)}"]`);if(!card)return;card.scrollIntoView({behavior:'smooth',block:'start'});card.classList.add('mrc-flash');setTimeout(()=>card.classList.remove('mrc-flash'),1400)}))};
    root.addEventListener('click',event=>{const img=event.target.closest('[data-mrm-jump]');if(!img)return;event.preventDefault();event.stopPropagation();jump(img.dataset.mrmJump)},true);
    root.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target.matches?.('[data-mrm-jump]')){event.preventDefault();jump(event.target.dataset.mrmJump)}});
  };
  const render=async()=>{
    const panel=document.querySelector('#ia-panel-channels');
    if(!panel||panel.dataset.channelsReady)return !!panel;
    panel.dataset.channelsReady='true';
    let rows=[];
    try{const response=await fetch('mojo-plan-campaigns.json');if(response.ok)rows=await response.json()}catch{}
    const goals=read('mojo-campaign-goals-v1')?.goals||[];
    const assigned=read('mojo-campaign-goals-v1')?.assignments||{};
    panel.innerHTML=`<div class="mrc-head"><div><h1>Performance</h1><p>One view of delivery across every ad platform, then each channel in detail.</p></div><div class="mrc-head-actions"><select aria-label="Filter channels"><option value="all">All channels</option><option value="Demandbase Ads">Demandbase Ads</option><option value="LinkedIn Ads">LinkedIn Ads</option><option value="Google Ads">Google Ads</option></select></div></div>${overview(rows)}<h2 class="mrc-by-channel">By channel</h2><div class="mrc-grid">${platforms.map(channel=>{
      const items=rows.filter(row=>row.platform===channel);
      const related=model.entries.filter(entry=>model.byId(entry.id).channels.includes(channel));
      const view=performance(channel,items);
      const campaignRows=subset=>subset.map(row=>`<li>${campaignLink(row)}<small>${esc(goals.find(goal=>goal.id===(channel==='Google Ads'?'visibility':assigned[row.name]))?.initiative||'Unassigned')}</small></li>`).join('');
      return `<article class="mrc-card" data-channel="${esc(channel)}"><div class="mrc-card-head"><img src="${model.logo[channel]}" alt=""><div><h2>${esc(channel)}</h2><span>${items.length} ${items.length===1?'campaign':'campaigns'} in the current plan</span></div><small class="mrc-source">${esc(view.source)}</small></div>${accountLine(channel)}<div class="mrc-card-body"><div class="mrc-performance"><h3>Delivery</h3><dl class="mrc-metrics" style="--mrc-count:${view.metrics.length}">${view.metrics.map(([label,value])=>`<div class="mrc-metric"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>${view.resultMetrics?`<div class="mrc-outcomes"><h3>Results</h3><dl class="mrc-metrics" style="--mrc-count:${view.resultMetrics.length}">${view.resultMetrics.map(([label,value])=>`<div class="mrc-metric"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></div>`:''}${view.note?`<p class="mrc-performance-note">${esc(view.note)}</p>`:""}${view.results||''}</div><div class="mrc-campaigns"><div class="mrc-campaign-head"><strong>Campaigns in the current plan</strong><span>Initiative</span></div>${items.length?`<ul>${campaignRows(items.slice(0,3))}</ul>${items.length>3?`<details><summary><span class="mrc-show-more">Show all ${items.length} campaigns</span><span class="mrc-show-less">Show fewer campaigns</span></summary><ul>${campaignRows(items.slice(3))}</ul></details>`:''}`:'<p>No campaign records in this sample.</p>'}</div></div><div data-mrc-ads="${esc(channel)}"></div><div class="mrc-initiatives"><strong>Initiatives using this channel</strong><div>${related.map(entry=>`<a href="Strategy.html#initiative-${entry.id}">${esc(goals.find(goal=>goal.id===entry.id)?.initiative||entry.name)}</a>`).join('')}</div></div></article>`;
    }).join('')}</div>`;
    panel.querySelector('.mrc-head-actions select')?.addEventListener('change',event=>{panel.querySelectorAll('.mrc-card').forEach(card=>card.hidden=event.target.value!=='all'&&card.dataset.channel!==event.target.value);const all=event.target.value==='all';panel.querySelector('.mrc-overview').hidden=!all;panel.querySelector('.mrc-by-channel').hidden=!all});
    panel.addEventListener('click',event=>{const row=event.target.closest('[data-mrc-jump]');if(!row||event.target.closest('a'))return;const card=panel.querySelector(`.mrc-card[data-channel="${row.dataset.mrcJump}"]`);card?.scrollIntoView({behavior:'smooth',block:'start'});card?.classList.add('mrc-flash');setTimeout(()=>card?.classList.remove('mrc-flash'),1400)});
    panel.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.matches('[data-mrc-jump]'))event.target.click()});
    requestAnimationFrame(()=>{
      const trigger=panel.querySelector('.mrc-head-actions .mojo-select-trigger');
      if(trigger&&!trigger.querySelector('.mojo-filter-icon'))trigger.insertAdjacentHTML('afterbegin','<span class="mojo-filter-icon" role="img" aria-label="Filter by"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"/></svg></span>');
    });
    const fillAds=(tries=0)=>{const slots=[...panel.querySelectorAll('[data-mrc-ads]:empty')];if(!slots.length)return;if(!window.MojoCampaignRecords||!window.MojoCampaignAds){if(tries<40)setTimeout(()=>fillAds(tries+1),150);return}slots.forEach(slot=>{slot.outerHTML=adTeaser(slot.dataset.mrcAds)||''})};
    fillAds();
    mountMeasurement(panel);
    document.dispatchEvent(new Event('mojo:report-channels-rendered'));
    return true;
  };
  const start=()=>{if(document.querySelector('#ia-panel-channels')){render();return}const observer=new MutationObserver(()=>{if(document.querySelector('#ia-panel-channels')){observer.disconnect();render()}});observer.observe(document.body,{childList:true,subtree:true})};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
