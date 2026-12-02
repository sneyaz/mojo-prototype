/* Evidence, ideas, and a reviewable campaign plan. */
(() => {
const key='mojo-strategy-plans-v2';
const statementKey='mojo-strategy-statement-v1';
const logos={Demandbase:'assets/demandbase.png',LinkedIn:'assets/linkedin.png','Google Ads':'assets/google-ads.svg',Salesforce:'assets/salesforce.png'};
const lucideIcon=(name)=>{const paths={users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',activity:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',calendar:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/>',message:'<path d="M21 11.5a8 8 0 0 1-8 8 8.4 8.4 0 0 1-3.6-.8L4 20l1.3-4.4A8 8 0 1 1 21 11.5Z"/>',fileText:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>'};return `<svg class="mso-lucide" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`};
const platformMark=platform=>platform==='AEO'?lucideIcon('fileText'):`<img src="${logos[platform]}" alt="">`;
const channelLogo=channel=>{const key=channel.startsWith('Demandbase')?'Demandbase':channel.startsWith('LinkedIn')?'LinkedIn':channel.startsWith('Google')?'Google Ads':channel.startsWith('Salesforce')?'Salesforce':null;return key?`<img class="mso-channel-logo" src="${logos[key]}" alt="">`:''};
const plans={
 buying_group:{letter:'A',title:'Buying group follow-up',pick:true,goal:'Reach finance and security at engaged accounts',audience:'1,146 engaged accounts with one buyer reached',answer:'Use role-specific proof where buyers are comparing vendors',channels:'Demandbase Ads reaches missing finance and security buyers',budget:15000,duration:42,success:'35 accounts gain a third buyer role and about 3 new opportunities, based on Q3 conversion rates',holdout:'Similar unexposed Evaluation-stage accounts',signal:'New finance, security, or marketing ops engagement',outcome:'Evaluation meetings and opportunity stage per target account in Salesforce',readout:'Day 49',moves:[['Spot','Demandbase',3000,'Days 1–42','Mojo','Flag engaged accounts with missing roles'],['Reach','Demandbase',12000,'Days 2–42','You + Mojo','Engage finance and security buyers'],['Verify','Salesforce',0,'Day 49','You','Confirm meetings and account progression']],draft:{name:'Buying group follow-up',audience:'1,146 engaged accounts · missing finance and security',creative:'Role-specific pipeline proof',channels:['Demandbase Ads'],budget:15000,success:'35 accounts gain a third buyer role; about 3 new opportunities versus the holdout',stop:'Review after $5,000 or 14 days if no new buyer role engages'}},
 regional:{letter:'B',title:'Grow efficient cohorts',goal:'Deepen buying groups in efficient EMEA and Manufacturing accounts',audience:'EMEA and Manufacturing target accounts in Evaluation',answer:'Role-specific proof for missing finance and security buyers',channels:'Demandbase finds eligible accounts · LinkedIn reaches missing roles · Salesforce verifies',budget:4500,duration:21,success:'60 accounts with 3+ roles engaged, 4 new opportunities, and at least 10× provisional pipeline per dollar by Feb 8',holdout:'52 of 520 eligible accounts (10%) kept unexposed',signal:'Finance and security coverage rises from a 15% combined baseline to 35%',outcome:'New opportunities and meeting rate versus the held-out accounts in Salesforce',readout:'Feb 8',moves:[['Spot','Demandbase',1800,'Jan 11–Jan 31','Mojo','Identify 520 eligible accounts; exclude customers and open opportunities'],['Reach','LinkedIn',2700,'Jan 11–Jan 31','You + Mojo','Raise finance and security coverage from 15% to 35%'],['Verify','Salesforce',0,'Feb 8','You','Check 60 accounts with 3+ roles and 4 new opportunities versus holdout']],draft:{name:'FY27-Q1-MULTI-TAL-EMEA_MFG-Persona-LI',audience:'520 EMEA and Manufacturing Evaluation accounts; 52 held out; exclude customers and open opportunities',creative:'Role-specific finance, security, and RevOps proof',channels:['Demandbase Ads','LinkedIn Ads'],budget:4500,success:'60 accounts with 3+ roles engaged, 4 new opportunities, and at least 10× provisional pipeline per dollar by Feb 8',stop:'Review after $1,500 if finance and security coverage remains flat'}},
 capture:{letter:'C',title:'Catch the comparison moment',goal:'Show up when target buyers compare vendors',audience:'Target accounts researching alternatives',answer:'Our brand appeared in 1 of 4 sampled comparison answers',channels:'AEO publishes proof → Search captures → Display retargets → CRM verifies',budget:3000,duration:21,success:'40+ engaged target accounts and 8 verified Evaluation meetings, with a meeting rate above the holdout, by day 28',holdout:'10% of eligible comparison visitors held out from retargeting',signal:'Answer inclusion and engaged target accounts',outcome:'Evaluation meetings per target account in Salesforce',readout:'Feb 8',moves:[['Publish','AEO',0,'Jan 5–Jan 10','You','Publish comparison proof before ads start'],['Capture','Google Ads',1800,'Jan 11–Jan 31','Mojo','Engage active searches'],['Retarget','Demandbase',1200,'Jan 12–Jan 31','Mojo','Re-engage eligible accounts; cap at 3/week'],['Verify','Salesforce',0,'Feb 8','You','Check 8+ meetings and rate against holdout']],draft:{name:'Q1 · Comparison Intent · Search + Retargeting',audience:'Target accounts comparing vendors; exclude customers and open opportunities',creative:'Useful comparison answer and evaluation proof',channels:['Google Ads','Demandbase Ads'],budget:3000,success:'40+ engaged accounts and 8 verified Evaluation meetings by day 28, above holdout rate',stop:'Pause after $1,500 if engagement is flat; also pause if identity or exclusions fail review'}},
 customer_growth:{letter:'D',title:'Grow customer accounts',goal:'Find expansion interest among current customers',audience:'Current customer accounts showing interest in another workflow',answer:'Customer accounts are researching adjacent use cases',channels:'Demandbase spots interest · LinkedIn reaches new teams · Salesforce checks expansion',budget:3500,duration:28,success:'Engage 25 customer accounts and open 3 expansion conversations by day 35',holdout:'Similar customer accounts outside the test',signal:'New teams engage with expansion content',outcome:'Expansion conversations recorded in Salesforce',readout:'Day 35',moves:[['Spot','Demandbase',1000,'Days 1–28','Mojo','Find customer accounts researching another workflow'],['Reach','LinkedIn',2500,'Days 2–28','You + Mojo','Show relevant use cases to a new team'],['Verify','Salesforce',0,'Day 35','You','Check expansion conversations']],draft:{name:'Q1 Customer expansion test',audience:'Current customers with interest in another workflow',creative:'Customer use cases for the next team',channels:['Demandbase Ads','LinkedIn Ads'],budget:3500,success:'25 engaged customer accounts and 3 expansion conversations',stop:'Review after $1,500 if no new team engages'}}
};
const directionMeta={buying_group:{tag:'Buyer-role gap',who:'1,146 engaged accounts',expected:'35 accounts gain a third buyer role; about 3 new opportunities',confidence:'Medium · Q4 Evaluation pattern',risk:'Small test cohort',size:'1,146 engaged accounts',evidence:'Most of the 1,146 engaged accounts had only one buyer reached',evidenceId:'roles',creative:'Finance and security proof matched to each role'},regional:{tag:'Builds on efficient cohorts',who:'520 Evaluation accounts in EMEA and Manufacturing',expected:'60 accounts reach 3+ engaged roles; 4 new opportunities',confidence:'Medium · Q4 EMEA and Manufacturing sample',risk:'Q4 pipeline return may not repeat in a small test',size:'520 accounts · 52 held out',evidence:'Enterprise returned 12.7× provisional pipeline per dollar; EMEA returned 10.2× and Manufacturing 10×',evidenceId:'efficiency',creative:'One idea, tailored to finance, security, and RevOps'},capture:{tag:'Fixes the answer gap',who:'~180 accounts comparing vendors',expected:'Brand appears in 3 of 4 sampled answers; 10 engaged target accounts',confidence:'Low · four-answer sample',risk:'AEO gains may take longer than the paid test',size:'~180 comparison-intent accounts',evidence:'Only 1 of 4 sampled answers included the brand',evidenceId:'answers',creative:'Useful comparison proof and evaluation message'},customer_growth:{tag:'Finds expansion interest',who:'Current customers researching another workflow',expected:'25 engaged accounts; 3 expansion conversations',confidence:'Early signal · verify with account owners',risk:'Check interest before expanding spend',size:'~280 customer accounts',evidence:'Customer expansion is an opportunity to test',evidenceId:'roles',creative:'Relevant use cases for another team'}};
const scorecardMeta={
 buying_group:{baseline:'Ironwood example · 2 of 5 roles reached',scale:'Scale if buyer-role coverage rises and evaluation meeting rate beats the holdout.'},
 regional:{baseline:'Q4 provisional pipeline per dollar · Enterprise 12.7× · EMEA 10.2× · Manufacturing 10×',scale:'Scale only if opportunity creation beats the held-out accounts.'},
 capture:{baseline:'Answer sample · 1 of 4 comparison answers include us',scale:'Scale if answer visibility improves and evaluation meeting rate beats the holdout.'},
 customer_growth:{baseline:'Customer expansion test · new team engagement',scale:'Scale if expansion conversations rise above the comparison group.'}
};
const titles={buying_group:'Buying group follow-up',regional:'Grow efficient cohorts',capture:'Close the comparison gap',customer_growth:'Grow customer accounts'};
const missions={buying_group:'1,146 accounts engaged with ads. Reach finance and security in buying groups with only one engaged buyer.',regional:'EMEA and Manufacturing brought strong returns. Turn that reach into new opportunities.',capture:'',customer_growth:'Current customers are exploring more of your category. Give the next team a reason to talk.'};
const areaOptions={buying_group:['buying_group','buying_group_owner','buying_group_search'],regional:['regional','regional_emea','regional_mfg'],capture:['capture','capture_answer','capture_search'],customer_growth:['customer_growth','customer_growth_cross_sell','customer_growth_advocacy']};
const areaRecommendations={buying_group:{reason:'Most of the 1,146 engaged accounts reached only one buyer. Reach finance and security next.',signals:[['1,146','engaged accounts'],['1','buyer engaged in most groups'],['35','accounts to gain a third buyer role']]},regional:{reason:'Enterprise ads did well, but only 9 accounts remain to reach. EMEA and Manufacturing offer 520 accounts to test.',signals:[['12.7×','Enterprise pipeline / spend'],['10.2× / 10×','EMEA / Manufacturing'],['520','Evaluation accounts to test']]},capture:{reason:'Publish comparison proof, then capture and retarget interested accounts.',signals:[['1 of 4','answers include us now'],['3 of 4','answers to target'],['40+','engaged accounts to test for']]},customer_growth:{reason:'Start with customers already showing interest in another workflow.',signals:[['280','customer accounts to review'],['25','engaged accounts to test for'],['3','expansion conversations to aim for']]}};
const variant=(area,changes)=>({...plans[area],...changes,draft:{...plans[area].draft,...changes.draft}});
const optionPlans={...plans,
 buying_group_owner:variant('buying_group',{title:'Reach finance and security directly',goal:'Engage missing finance and security buyers in Evaluation accounts',audience:'Evaluation accounts missing finance or security engagement',channels:'Demandbase finds role gaps and reaches named roles · CRM verifies',budget:7500,duration:28,success:'Gain a third engaged buyer role in at least 20 target accounts and verify evaluation meetings',moves:[['Spot','Demandbase',0,'Days 1–28','Mojo','Find accounts missing finance or security'],['Reach','Demandbase',7500,'Days 2–28','You + Mojo','Engage the missing buyer role'],['Verify','Salesforce',0,'Day 35','You','Check new roles and evaluation meetings']],draft:{name:'Q1 Finance + security outreach',audience:'Evaluation accounts missing finance or security engagement',creative:'Role-specific finance and security proof',channels:['Demandbase Ads'],budget:7500}}),
 buying_group_search:variant('buying_group',{title:'Reach in-market buyers with proof',goal:'Reach missing buyers with evaluation proof',audience:'Evaluation accounts with active category or vendor searches',channels:'Demandbase spots gaps and reaches missing buyers · CRM verifies',budget:9000,duration:28,success:'Engage a third buyer role in 20 accounts and create 3 new evaluation opportunities',moves:[['Spot','Demandbase',2000,'Days 1–28','Mojo','Identify active Evaluation accounts'],['Reach','Demandbase',7000,'Days 2–28','Mojo','Answer evaluation searches'],['Verify','Salesforce',0,'Day 35','You','Check roles and opportunities']],draft:{name:'Q1 Evaluation search capture',audience:'Evaluation accounts with active comparison intent',creative:'Evaluation proof by buyer role',channels:['Demandbase Ads'],budget:9000}}),
 regional_emea:variant('regional',{title:'EMEA only',goal:'Deepen the EMEA buying group',audience:'312 EMEA Evaluation accounts; 31 held out',holdout:'31 of 312 eligible EMEA accounts (10%) kept unexposed',budget:2700,duration:21,success:'36 EMEA accounts with 3+ engaged roles and 3 new opportunities by Feb 8',moves:[['Spot','Demandbase',900,'Jan 11–Jan 31','Mojo','Find eligible EMEA accounts'],['Reach','LinkedIn',1800,'Jan 11–Jan 31','You + Mojo','Reach finance and security'],['Verify','Salesforce',0,'Feb 8','You','Compare 3 new opportunities with holdout']],draft:{name:'Q1 EMEA cohort test',audience:'312 EMEA Evaluation accounts; 31 held out',creative:'Regional proof for EMEA buyers',budget:2700,success:'36 accounts with 3+ roles and 3 opportunities by Feb 8'}}),
 regional_mfg:variant('regional',{title:'Manufacturing only',goal:'Deepen Manufacturing buying groups',audience:'208 Manufacturing Evaluation accounts; 21 held out',holdout:'21 of 208 eligible Manufacturing accounts (10%) kept unexposed',budget:1800,duration:21,success:'24 Manufacturing accounts with 3+ engaged roles and 2 new opportunities by Feb 8',moves:[['Spot','Demandbase',600,'Jan 11–Jan 31','Mojo','Find eligible Manufacturing accounts'],['Reach','LinkedIn',1200,'Jan 11–Jan 31','You + Mojo','Reach finance and security'],['Verify','Salesforce',0,'Feb 8','You','Compare 2 new opportunities with holdout']],draft:{name:'Q1 Manufacturing cohort test',audience:'208 Manufacturing Evaluation accounts; 21 held out',creative:'Manufacturing operations and finance proof',budget:1800,success:'24 accounts with 3+ roles and 2 opportunities by Feb 8'}}),
 capture_answer:variant('capture',{title:'Fix comparison answers first',goal:'Improve brand visibility in the questions target buyers ask AI tools',audience:'Target buyers asking category and vendor comparison questions',channels:'Publish comparison proof · Resample answers · CRM checks influenced accounts',budget:2000,duration:28,success:'Appear in at least 3 of 4 tracked answers and identify engaged target accounts',moves:[['Answer','Google Ads',2000,'Days 1–28','You','Publish and distribute comparison proof'],['Verify','Salesforce',0,'Day 35','You','Review engaged target accounts']],draft:{name:'Q1 Comparison answer proof',audience:'Target buyers researching vendor comparisons',creative:'Useful comparison proof',channels:['Google Ads'],budget:2000}}),
 capture_search:variant('capture',{title:'Capture search demand',goal:'Convert active comparison searches into engaged target accounts',audience:'Target accounts showing vendor comparison intent',channels:'Search captures demand · Demandbase retargets · CRM verifies',budget:3500,duration:21,success:'Engage 10 target accounts and verify evaluation meetings against a holdout',moves:[['Capture','Google Ads',2500,'Days 1–21','Mojo','Capture active comparison searches'],['Retarget','Demandbase',1000,'Days 3–21','Mojo','Retarget eligible accounts'],['Verify','Salesforce',0,'Day 28','You','Check meetings against holdout']],draft:{name:'Q1 Comparison search capture',audience:'Target accounts with comparison intent',creative:'Vendor comparison and evaluation proof',channels:['Google Ads','Demandbase Ads'],budget:3500}}),
 customer_growth_cross_sell:variant('customer_growth',{title:'Reach a new team',audience:'Current customers with interest from a second team',budget:2500,success:'Engage 18 customer accounts and open 2 expansion conversations',moves:[['Spot','Demandbase',500,'Days 1–28','Mojo','Find interest from a second team'],['Reach','LinkedIn',2000,'Days 2–28','You + Mojo','Show the team a relevant use case'],['Verify','Salesforce',0,'Day 35','You','Check expansion conversations']],draft:{name:'Q1 New team expansion',audience:'Customers with interest from a second team',budget:2500}}),
 customer_growth_advocacy:variant('customer_growth',{title:'Expand active champions',audience:'Customer accounts with engaged champions',budget:1800,success:'Engage 15 customer accounts and open 2 expansion conversations',moves:[['Spot','Demandbase',600,'Days 1–28','Mojo','Find active customer champions'],['Reach','LinkedIn',1200,'Days 2–28','You + Mojo','Share next-use-case proof'],['Verify','Salesforce',0,'Day 35','You','Check expansion conversations']],draft:{name:'Q1 Champion expansion',audience:'Customers with engaged champions',budget:1800}})
};
const optionMeta={...directionMeta,
 buying_group_owner:{...directionMeta.buying_group,tag:'Direct role outreach',who:'412 Evaluation accounts missing finance or security',expected:'~20 accounts gain a third buyer role',risk:'Named-role reach may be limited',creative:'Finance and security proof for each role'},
 buying_group_search:{...directionMeta.buying_group,tag:'Intent-led coverage',who:'Up to 412 accounts showing relevant intent.',expected:'~20 accounts gain a third role; 3 new opportunities',risk:'Search volume may be uneven',creative:'Evaluation proof by buyer role'},
 regional_emea:{...directionMeta.regional,size:'312 accounts · 31 held out',confidence:'Medium · Q4 EMEA cohort',tag:'Focused regional test',who:'312 EMEA Evaluation accounts',expected:'36 accounts with 3+ roles; 3 new opportunities',risk:'A small region may limit the readout',creative:'Proof for finance and security',creativeDetail:'LinkedIn image and document ads'},
 regional_mfg:{...directionMeta.regional,size:'208 accounts · 21 held out',confidence:'Medium-low · Q4 Manufacturing cohort',tag:'Focused industry test',who:'208 Manufacturing Evaluation accounts',expected:'24 accounts with 3+ roles; 2 new opportunities',risk:'Industry message may need more testing',creative:'Manufacturing finance and security proof',creativeDetail:'LinkedIn image and document ads'},
 capture_answer:{...directionMeta.capture,tag:'Answer visibility first',who:'~180 accounts comparing vendors',expected:'Brand appears in 3 of 4 tracked answers',risk:'Answer changes may take longer than 28 days',creative:'Useful, verifiable comparison proof'},
 capture_search:{...directionMeta.capture,tag:'Paid capture first',who:'~180 accounts showing comparison intent',expected:'10 engaged accounts and verified evaluation meetings',risk:'Paid clicks may not convert to account progression',creative:'Clear comparison and evaluation message'},
 customer_growth_cross_sell:{...directionMeta.customer_growth,tag:'Reach a second team',who:'Customers with interest from another team',expected:'18 engaged accounts; 2 expansion conversations',creative:'Use cases for the next team'},
 customer_growth_advocacy:{...directionMeta.customer_growth,tag:'Build on champions',who:'Customers with active champions',expected:'15 engaged accounts; 2 expansion conversations',creative:'Next-use-case proof for champions'}
};
const optionCreativeArt={
 buying_group:['buyers','handoff'],buying_group_owner:['handoff'],buying_group_search:['buyers'],
 regional:['buyers','momentum'],regional_emea:['buyers'],regional_mfg:['handoff'],
 capture:['buyers','momentum'],capture_answer:['buyers'],capture_search:['momentum'],
 customer_growth:['momentum','handoff'],customer_growth_cross_sell:['handoff'],customer_growth_advocacy:['momentum']
};
const optionCreativeTitles={buyers:'Every buyer. One flow.',handoff:'Make the handoff the easy part.',momentum:'Keep momentum moving'};
const optionCreativeThumbs=id=>`<div class="mso-option-creatives" aria-label="Creative and messaging"><span>Creative &amp; messaging</span><div class="mso-option-creative-strip">${(optionCreativeArt[id]||['buyers']).map(art=>`<img src="assets/acme-creative-${art}.svg" alt="${esc(optionCreativeTitles[art])}" loading="lazy">`).join('')}</div></div>`;
const readinessFor=id=>({buying_group:'Launch today',regional:'Launch today',capture:'Launch today',customer_growth:'Launch today',buying_group_owner:'Needs new creative',regional_emea:'Needs new creative',capture_answer:'Needs new creative',customer_growth_cross_sell:'Needs new creative',buying_group_search:'Needs budget approval',regional_mfg:'Needs budget approval',capture_search:'Needs budget approval',customer_growth_advocacy:'Needs budget approval'})[id]||'Needs new creative';
const reachFor=id=>({buying_group:[812,1146],buying_group_owner:[290,412],buying_group_search:[318,412],regional:[364,520],regional_emea:[218,312],regional_mfg:[146,208],capture:[126,180],capture_answer:[126,180],capture_search:[126,180],customer_growth:[196,280],customer_growth_cross_sell:[150,220],customer_growth_advocacy:[105,150]})[id]||[0,0];
const optionEstimates={buying_group:3,buying_group_owner:1,buying_group_search:2,regional:4,regional_emea:3,regional_mfg:2,capture:2,capture_answer:1,capture_search:2,customer_growth:3,customer_growth_cross_sell:2,customer_growth_advocacy:2};
const optionReason={buying_group:'Builds buying-group coverage while reaching the most engaged accounts.',regional:'Tests both efficient cohorts together.',customer_growth:'Starts with customers already showing expansion interest.'};
const optionLetters={buying_group:'A',buying_group_owner:'B',buying_group_search:'C',regional:'A',regional_emea:'B',regional_mfg:'C',capture:'A',capture_answer:'B',capture_search:'C',customer_growth:'A',customer_growth_cross_sell:'B',customer_growth_advocacy:'C'};
const optionDisplayTitles={buying_group:'Buying group follow-up',regional:'EMEA + Manufacturing',capture:'Pair comparison proof with paid capture',customer_growth:'Reach customers showing expansion interest'};
const optionVisual={
 buying_group:['35','accounts','Gain a third buyer role · about 3 new opportunities'],
 buying_group_owner:['~20','accounts','Gain a third buyer role'],
 buying_group_search:['~20','accounts','Gain a third buyer role · 3 new opportunities'],
 regional:['60','accounts','Reach 3+ engaged roles · 4 new opportunities'],
 regional_emea:['36','accounts','Reach 3+ engaged roles · 3 new opportunities'],
 regional_mfg:['24','accounts','Reach 3+ engaged roles · 2 new opportunities'],
 capture:['3 of 4','answers','Brand + 10 engaged accounts'],
 capture_answer:['3 of 4','answers','Brand in comparison answers'],
 capture_search:['10','accounts','Engage with comparison proof'],
 customer_growth:['25','accounts','Engage new teams · 3 expansion conversations'],
 customer_growth_cross_sell:['18','accounts','Engage a second team · 2 conversations'],
 customer_growth_advocacy:['15','accounts','Build on champions · 2 conversations']
};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>'$'+Number(v||0).toLocaleString();
const regionalPlanContext=p=>`<section class="mso-audience-detail" aria-label="Audience"><div class="mso-context-heading"><div><span>Audience</span><strong>${esc(p.audience)}</strong><small>520 accounts · 312 EMEA · 208 Manufacturing</small></div><a href="Portfolio.html#accounts">View audience →</a></div><p class="mso-context-short">Reach finance and security buyers in accounts already evaluating Acme.</p><details class="mso-context-disclosure"><summary>Audience details</summary><div class="mso-audience-facts"><p><b>Who</b>Evaluation accounts in EMEA and Manufacturing</p><p><b>Exclude</b>Customers and open opportunities</p><p><b>Comparison group</b>52 accounts (10%) will not see these ads</p></div></details></section><section class="mso-creative-detail" aria-label="Creative and message"><div class="mso-context-heading"><div><span>Message</span><strong>Give each buyer a reason to act</strong><small>One campaign idea, tailored to the role</small></div></div><details class="mso-context-disclosure"><summary>See messages by buyer</summary><div class="mso-role-messages"><p><b>Finance</b>Cut pipeline work without adding headcount.</p><p><b>Security</b>Use native Salesforce sync, without middleware.</p><p><b>RevOps</b>Go live in 14 days and show results this quarter.</p></div></details></section>`;
const formatMoveDates=value=>String(value).replace(/Days (\d+)–(\d+)/,(_,a,b)=>`${new Date(2027,0,10+Number(a)).toLocaleDateString('en-US',{month:'short',day:'numeric'})}–${new Date(2027,0,10+Number(b)).toLocaleDateString('en-US',{month:'short',day:'numeric'})}`).replace(/Day (\d+)/,(_,day)=>new Date(2027,0,10+Number(day)).toLocaleDateString('en-US',{month:'short',day:'numeric'}));
const pathLabels={Spot:'Find engaged accounts',Reach:'Reach missing buyers',Capture:'Capture searches',Verify:'Check CRM results',Answer:'Improve answers',Publish:'Publish comparison proof',Retarget:'Retarget visitors'};
let state={};try{state=JSON.parse(localStorage.getItem(key)||'{}')}catch{};
state.view=['overview','lookbook'].includes(state.view)?state.view:'overview';state.area=areaOptions[state.area]?state.area:(areaOptions[state.chosen]?state.chosen:'buying_group');state.chosen=areaOptions[state.area].includes(state.chosen)?state.chosen:areaOptions[state.area][0];state.edits=state.edits||{};
const save=()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{}};
let root,chatFlow;
const selected=()=>areaOptions[state.area].includes(state.chosen)?state.chosen:null;
const planFor=id=>({...optionPlans[id],...(state.edits[id]||{})});
const draftPlanSnapshot=id=>{
 const plan=planFor(id),meta=optionMeta[id];
 const initiative=Object.entries(areaOptions).find(([,ids])=>ids.includes(id))?.[0];
 return {planTitle:state.edits[id]?.title||optionDisplayTitles[id]||plan.title,
   initiative:{buying_group:'Land',regional:'Demand',capture:'Brand',customer_growth:'Expand'}[initiative]||'Demand',
   planBlueprint:[['Who',state.edits[id]?.audience||meta.who],['Message',state.edits[id]?.message||meta.creative],['Where',(plan.draft.channels||[]).join(' · ')],['Spend',id==='buying_group'&&!state.edits[id]?.duration?`${money(plan.budget)} · Nov 11–Dec 18`:`${money(plan.budget)} · ${plan.duration} days`],['Goal',id==='buying_group'?'~3 opps':`${optionVisual[id][0]} ${optionVisual[id][1]}`]],
   creatives:optionCreativeArt[id]||[]};
};

// Build reads the same options and saved edits that Plan displays.
window.MojoPlanCatalog={items:Object.entries(areaOptions).flatMap(([area,ids])=>ids.map(id=>{
 const plan=planFor(id),meta=optionMeta[id],draft={...plan.draft,...(state.edits[id]||{})};
 const initiative={buying_group:'Land',regional:'Demand',capture:'Brand',customer_growth:'Expand'}[area];
 return {id,initiative,title:state.edits[id]?.title||optionDisplayTitles[id]||plan.title,
   who:id==='buying_group'?'1,146 engaged accounts - optimize for Finance and Security roles':meta.who,
   source:meta.evidence||'Plan evidence',message:meta.creative,goal:plan.success,
   budget:plan.budget,duration:plan.duration,channels:draft.channels||[],draft,
   creatives:optionCreativeArt[id]||[],blueprint:draftPlanSnapshot(id).planBlueprint,recommended:ids[0]===id,readiness:readinessFor(id)};
}))};

function animatePlanAssembly(){
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const content=root.querySelector('[data-plan-content]');
 content?.classList.remove('mso-assembling');
 void content?.offsetWidth;
 content?.classList.add('mso-assembling');
 setTimeout(()=>content?.classList.remove('mso-assembling'),900);
}
function animateVisibleCounters(){
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 root.querySelectorAll('.mso-view:not([hidden]) .mso-evidence-grid article>strong,.mso-view:not([hidden]) .mso-lb-scorecard article>strong,.mso-view:not([hidden]) .mso-lb-friction article>strong').forEach(element=>{
  if(element.dataset.counted)return;
  const node=Array.from(element.childNodes).find(item=>item.nodeType===Node.TEXT_NODE&&/\d/.test(item.textContent));
  if(!node)return;
  const match=node.textContent.match(/^(\s*[$~]?)([\d,]+)(.*)$/);
  if(!match)return;
  element.dataset.counted='true';
  const [,prefix,raw,suffix]=match,target=Number(raw.replaceAll(',','')),duration=650,start=performance.now();
  const frame=now=>{const t=Math.min(1,(now-start)/duration),eased=1-Math.pow(1-t,3);node.textContent=prefix+Math.round(target*eased).toLocaleString()+suffix;if(t<1)requestAnimationFrame(frame)};
  requestAnimationFrame(frame);
 });
}
function render(){
 if(!root)return;
 const priorView=root.dataset.activeView;
 root.dataset.activeView=state.view;
 root.querySelectorAll('[data-view]').forEach(tab=>{const on=tab.dataset.view===state.view;tab.setAttribute('aria-selected',String(on));tab.tabIndex=on?0:-1});
 root.querySelectorAll('.mso-view').forEach(view=>{view.hidden=view.id!==`mso-${state.view}`});
 const activeTab=root.querySelector('[data-view][aria-selected="true"]'),indicator=root.querySelector('.mso-tab-indicator');
 if(activeTab&&indicator){indicator.style.width=`${activeTab.offsetWidth}px`;indicator.style.transform=`translateX(${activeTab.offsetLeft-4}px)`;}
 if(priorView&&priorView!==state.view){const view=root.querySelector('.mso-view:not([hidden])');view?.classList.remove('mso-view-enter');void view?.offsetWidth;view?.classList.add('mso-view-enter');}
 requestAnimationFrame(animateVisibleCounters);
 root.querySelectorAll('[data-area]').forEach(button=>{const on=button.dataset.area===state.area;button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on))});
 const review=(()=>{try{return JSON.parse(localStorage.getItem('mojo-initiative-review-v1')||'null')}catch{return null}})();
 const initiativeId={buying_group:'acceleration',regional:'coverage',capture:'visibility',customer_growth:'expansion'};
 const defaultCounts={visibility:6,expansion:4,coverage:5,acceleration:4};
 const defaultInitiative={buying_group:'Buying-Group Coverage',regional:'Event Demand Generation',capture:'Q4 net-new pipeline',customer_growth:'Customer Growth'};
 root.querySelector('.mso-list-head h2').textContent=review?.label||'Initiatives';
 root.querySelectorAll('.mso-strategy-areas [data-area]').forEach(button=>{const area=button.dataset.area,goal=review?.goals?.find(item=>item.id===initiativeId[area]);button.querySelector('strong').textContent=goal?.initiative||defaultInitiative[area];button.querySelector('small').textContent=goal?.title||window.MojoInitiatives?.byId(initiativeId[area])?.goal||'';button.querySelector('.mso-initiative-alert')?.remove();const structure=window.MojoInitiatives?.byId(initiativeId[area]),meta=button.querySelector('.mso-area-structure');if(meta&&structure)meta.innerHTML='<span class="mso-area-row"><span class="mso-area-label">Motions</span><span class="mso-area-motions">'+structure.motions.map(name=>'<em>'+esc(name)+'</em>').join('')+'</span></span><span class="mso-area-row"><span class="mso-area-label">Channels</span><span class="mso-area-channel-line"><span class="mso-area-channels" aria-label="Channels">'+structure.channels.map(name=>'<img src="'+window.MojoInitiatives.logo[name]+'" alt="'+esc(name)+'" title="'+esc(name)+'">').join('')+'</span><span class="mso-area-count">'+(window.MojoInitiativeCounts?.[initiativeId[area]]??defaultCounts[initiativeId[area]])+' campaigns</span></span></span>'});
 root.querySelector('[data-decision-title]').textContent=titles[state.area];
 root.querySelector('[data-area-mission]').textContent=areaRecommendations[state.area].reason;
 root.querySelector('[data-direction-section]').classList.toggle('is-current',!selected());root.querySelector('[data-plan-section]').classList.toggle('is-current',!!selected());root.querySelector('[data-measure-section]').classList.toggle('is-current',false);
 const first=areaOptions[state.area][0],common=directionMeta[first],recommendation=areaRecommendations[state.area];
 root.querySelector('[data-recommendation]').innerHTML=`<div class="mso-rationale-copy"><span>Mojo recommends A</span><p>${esc(recommendation.reason)}</p><button type="button" data-evidence="${common.evidenceId}">${lucideIcon('fileText')}View Q4 evidence in Report</button></div>`;
 root.querySelector('[data-options]').innerHTML=areaOptions[state.area].map(id=>{const p=planFor(id),meta=optionMeta[id],on=selected()===id,title=state.edits[id]?.title||optionDisplayTitles[id]||p.title;const readiness=readinessFor(id),readinessClass=readiness==='Launch today'?'is-ready':readiness==='Needs budget approval'?'is-approval':'is-creative';return `<section class="mso-readiness-group"><article class="mso-option mso-option-${state.area} ${on?'selected':''}" data-option-card="${id}"><label class="mso-option-include" aria-label="Choose ${esc(title)}"><input type="radio" name="mso-direction" data-select="${id}" ${on?'checked':''}></label><div class="mso-option-copy"><h4><span class="mso-option-heading">${esc(title)}<span class="mso-option-logos" aria-label="Channels">${p.draft.channels.map(channel=>channelLogo(channel)).join('')}</span></span></h4><p>${esc(id==='buying_group'?'1,146 engaged accounts - optimize for Finance and Security roles':meta.who)}</p>${id===first&&optionReason[id]?`<div class="mso-option-reason">${esc(optionReason[id])}</div>`:''}<span class="mso-option-status ${readinessClass}"><span class="mso-readiness-dot ${readinessClass}" aria-hidden="true"></span>${readiness}</span></div>${optionCreativeThumbs(id)}</article></section>`}).join('');
 const chosen=selected();root.querySelector('[data-plan-empty]').hidden=!!chosen;root.querySelector('[data-measure-empty]').hidden=!!chosen;root.querySelector('[data-plan-content]').hidden=!chosen;root.querySelector('[data-measure-content]').hidden=!chosen;root.querySelector('[data-refine]').hidden=!chosen;
 const preview=root.querySelector('[data-plan-preview]');
 if(preview){
  if(chosen){const plan=planFor(chosen),edited=state.edits[chosen],choice=edited?.title||optionDisplayTitles[chosen]||plan.title,meta=optionMeta[chosen],isLand=chosen==='buying_group';preview.innerHTML=`<span class="mso-preview-label">Campaign blueprint${edited?` · <em class="mso-edited">Edited${edited.changedAt?` ${esc(edited.changedAt)}`:''}</em>`:''}</span><h4>${esc(choice)}</h4><dl><div><dt>Who</dt><dd><span class="mso-preview-value">${esc(edited?.audience||meta.who)}</span><button type="button" class="mso-aud-link" data-audience-open="${esc(chosen)}"${edited?.audience?` data-audience-name="${esc(edited.audience)}"`:''}>View audience →</button></dd></div><div><dt>Message</dt><dd>${esc(meta.creative)} <button type="button" data-seq="ads-role">See ads by role →</button></dd></div><div><dt>Where</dt><dd><span class="mso-preview-channels">${plan.draft.channels.map(channel=>`<span aria-label="${esc(channel)}" title="${esc(channel)}">${channelLogo(channel)}</span>`).join('')}</span></dd></div><div><dt>Spend</dt><dd>${money(plan.budget)} · ${isLand&&!edited?'Nov 11–Dec 18':`${esc(plan.duration)} days`}</dd></div><div class="mso-preview-success"><dt>Goal</dt><dd><strong>${isLand?'~3 opps':esc(optionVisual[chosen][0]+' '+optionVisual[chosen][1])}</strong><small class="mso-success-provenance">${isLand?'Mojo estimate from Q3 campaign results':'Mojo estimate from recent results'}</small>${isLand?'<small>2 to 4 opportunities · ~$110K pipeline</small>':''}</dd></div></dl><button type="button" class="mso-preview-primary" data-develop>Develop the brief with Mojo →</button>`;}
  else preview.innerHTML='<span class="mso-preview-label">Campaign blueprint</span><p>Choose an idea to see the audience, message, budget and success measure.</p>';
  if(chosen){const [reachable,total]=reachFor(chosen);preview.querySelector('.mso-preview-primary')?.insertAdjacentHTML('beforebegin',`<div class="mso-reach-check"><strong>${reachable.toLocaleString()} of ${total.toLocaleString()} reachable</strong><span>Estimated at this budget · review before moving to Build</span></div>`)}
 }
 const outcome=root.querySelector('[data-plan-outcome]');
 if(outcome){
  if(chosen){const plan=planFor(chosen),isLand=chosen==='buying_group';outcome.innerHTML=`<div class="mso-outcome-main"><span>How you’ll know it worked</span><strong>${isLand?'35 accounts gain a third buyer role':esc(optionVisual[chosen][0]+' '+optionVisual[chosen][1])}</strong><p>${isLand?'About 3 new opportunities':'Success measured against the holdout'}</p><small>${isLand?'Based on Q3: about 1 opportunity per $5K at accounts with 3+ roles engaged':esc(plan.success)}</small></div><div class="mso-outcome-checks"><div><span>Check-in</span><strong>${isLand?'Day 14 or $5K spent':`Day 14 or ${money(Math.round(plan.budget/3))} spent`}</strong><small>Watch for new finance or security engagement</small></div><div><span>Readout</span><strong>${isLand?'Dec 22':esc(plan.readout)}</strong><small>Salesforce opportunities vs. holdout · scale if ahead</small></div><div><span>Holdout</span><strong>${isLand?'10% of accounts see no ads':esc(plan.holdout)}</strong></div></div>`;outcome.hidden=false;}
  else{outcome.innerHTML='';outcome.hidden=true;}
 }
 if(!chosen)return;
 const p=planFor(chosen);const meta=optionMeta[chosen];const context=root.querySelector('[data-plan-context]');context.classList.toggle('mso-regional-context',chosen==='regional');context.innerHTML=chosen==='regional'?regionalPlanContext(p):`<div class="mso-context-summary"><span class="mso-context-symbol">${lucideIcon('users')}</span><span class="mso-context-copy"><span>Audience</span><strong>${esc(p.audience)}</strong><small>${p.audience.includes('held out')?'':`${esc(meta.size)} · `}<a href="Portfolio.html#accounts">View audience →</a></small></span></div><div class="mso-context-summary"><span class="mso-context-symbol">${lucideIcon('message')}</span><span class="mso-context-copy"><span>Creative and message</span><strong>${esc(meta.creative)}</strong><small>${esc(meta.creativeDetail||'Matched to the missing buyer roles')}</small></span></div>`;
 const base=optionPlans[chosen],hasBudgetEdit=Number(p.budget)!==Number(base.budget),hasDurationEdit=Number(p.duration)!==Number(base.duration);
 let spent=0;const funded=base.moves.filter(move=>move[2]>0).length;let fundedSeen=0;
 root.querySelector('[data-moves]').innerHTML='<table class="mso-moves-table" data-pagination-managed="true"><colgroup><col class="mso-col-step"><col class="mso-col-move"><col class="mso-col-budget"><col class="mso-col-dates"><col class="mso-col-owner"><col class="mso-col-rule"></colgroup><thead><tr><th scope="col">Step</th><th scope="col">Move · channel</th><th scope="col">Budget</th><th scope="col">Dates</th><th scope="col">Owner</th><th scope="col">Success rule</th></tr></thead><tbody>'+p.moves.map(([name,platform,originalCost,originalDates,owner,rule],index)=>{let cost=originalCost,dates=originalDates;if(hasBudgetEdit&&originalCost>0){fundedSeen++;cost=fundedSeen===funded?Number(p.budget)-spent:Math.round(Number(p.budget)*originalCost/Number(base.budget)/50)*50;spent+=cost}if(hasDurationEdit){dates=dates.replace(/Days (\d+)–\d+/,(_,start)=>`Days ${start}–${p.duration}`).replace(/Day \d+/,`Day ${Number(p.duration)+7}`)}return `<tr><td class="mso-move-index">${String(index+1).padStart(2,'0')}</td><td><span class="mso-table-move">${platformMark(platform)}<span><strong>${esc(pathLabels[name]||name)}</strong><small>${esc(platform)}</small></span></span></td><td>${money(cost)}</td><td>${esc(formatMoveDates(dates))}</td><td>${esc(owner)}</td><td>${esc(rule)}</td></tr>`}).join('')+'</tbody></table>';
 root.querySelector('[data-plan-summary]').innerHTML=chosen==='regional'?`<strong>${money(p.budget)} media cap</strong><span>Jan 11–31 · 520 accounts (52 held out) · Goal: 60 accounts with 3+ roles and 4 new opportunities</span>`:`<strong>${money(p.budget)} cap</strong><span>${esc(p.duration)}-day test · ${esc(p.success)}</span>`;
 const scorecard=scorecardMeta[state.area],readout=hasDurationEdit?'Day '+(Number(p.duration)+7):p.readout,scaleRule=state.edits[chosen]?.success?'Scale only if the edited success rule is met against the comparison group.':scorecard.scale;
 root.querySelector('[data-tracking-plan]').innerHTML=`<h4>Tracking and validation</h4><dl><div><dt>Track</dt><dd>Tag creative and channel links with campaign IDs; validate conversion events in QA.</dd></div><div><dt>Business result</dt><dd>${esc(p.outcome)}</dd></div><div><dt>Compare with</dt><dd>${esc(p.holdout)}</dd></div></dl>`;
 root.querySelector('[data-measure]').innerHTML=`<div class="mso-scorecard-head"><div><span>Win condition</span><strong>${esc(p.success)}</strong><small>${esc(scorecard.baseline)}</small></div><div class="mso-scorecard-readout"><span>Readout</span><strong>${esc(readout)}</strong><small>after launch</small></div></div><div class="mso-scorecard-checks"><div><span>Watch first</span><strong>${esc(p.signal)}</strong></div><div><span>Confirm in CRM</span><strong>${esc(p.outcome)}</strong></div><div><span>Compare with</span><strong>${esc(p.holdout)}</strong></div></div><div class="mso-scorecard-decision"><div><span>Scale</span><strong>${esc(scaleRule)}</strong></div><div><span>Review</span><strong>${esc(p.draft.stop)}</strong></div></div>`;
}
function refine(id=selected()){
 if(!id){window.MojoOpenChat?.('',false);const body=document.querySelector('.chatpane .chatbody');if(!body)return;body.querySelector('.mso-chat-flow')?.remove();const message=document.createElement('section');message.className='mso-chat-flow';message.innerHTML='<div class="mso-chat-message"><p>Let’s choose what the Q1 campaign should test. We can compare buying-group coverage, efficient cohorts, and the comparison moment.</p></div>';body.append(message);window.MojoAddChatSuggestions?.(message,['Compare the three directions','Which evidence matters most?','Help me choose a success rule']);message.scrollIntoView({block:'start',behavior:'smooth'});return;}
 window.MojoOpenChat?.('',false);
 const body=document.querySelector('.chatpane .chatbody');if(!body)return;
 const p=planFor(id);
 if(chatFlow?.isConnected)chatFlow.remove();
 chatFlow=document.createElement('section');chatFlow.className='mso-chat-flow';
 chatFlow.innerHTML=`<div class="mso-chat-message"><p>Let’s refine <b>${esc(p.title)}</b>. Edit the working brief here before building.</p></div><form class="mso-chat-form"><label>Direction<input name="title" required value="${esc(p.title)}"></label><label>Goal<textarea name="goal" required>${esc(p.goal)}</textarea></label><label>Audience<input name="audience" required value="${esc(p.audience)}"></label><label>Channel jobs<textarea name="channels" required>${esc(p.channels)}</textarea></label><div class="mso-chat-pair"><label>Budget cap ($)<input name="budget" type="number" min="0" required value="${p.budget}"></label><label>Duration (days)<input name="duration" type="number" min="1" required value="${p.duration}"></label></div><label>Success rule<textarea name="success" required>${esc(p.success)}</textarea></label><label>Comparison group<textarea name="holdout" required>${esc(p.holdout)}</textarea></label><label>Early signal<textarea name="signal" required>${esc(p.signal)}</textarea></label><label>Business result<textarea name="outcome" required>${esc(p.outcome)}</textarea></label><button type="submit">Update brief</button><span role="status"></span></form>`;
 body.append(chatFlow);window.MojoAddChatSuggestions?.(chatFlow,['Adjust the audience','Change the budget','Set a stronger success rule']);chatFlow.scrollIntoView({block:'start',behavior:'smooth'});
 chatFlow.querySelector('form').addEventListener('submit',event=>{event.preventDefault();const data=new FormData(event.currentTarget);const changes=Object.fromEntries(['title','goal','audience','channels','success','holdout','signal','outcome'].map(k=>[k,String(data.get(k)).trim()]));changes.budget=Number(data.get('budget'));changes.duration=Number(data.get('duration'));changes.changedAt=new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});state.edits[id]=changes;save();render();chatFlow.remove();openPlanBrief(true);});
 chatFlow.querySelector('input')?.focus({preventScroll:true});
}
/* Refine in canvas: a Plan canvas with the same metaphor as the Build canvas —
   an editable sentence, setup cards that save on Done, and what Mojo expects on the right. */
function refineInCanvas(id=selected()){
 if(!id)return;
 if(selected()!==id)state.chosen=id;
 const view=root?.querySelector('.mso-view:not([hidden])');if(!view)return;
 view.querySelector('.mpc')?.remove();
 const host=document.createElement('section');host.className='mpc';host.setAttribute('aria-label','Plan canvas');
 view.prepend(host);view.classList.add('mso-canvas-open');
 let open=null;
 const base=optionPlans[id]||{};
 const meta=optionMeta[id]||{};
 const audienceField=current=>{
  const presets=Object.entries(window.MojoAudiencePanel?.presets||{}),seen=new Set(),recs=[];
  presets.forEach(([key,a])=>{if(a.count&&!seen.has(a.name)){seen.add(a.name);recs.push([key,a.name,a.count])}});
  let saved=[];try{saved=JSON.parse(localStorage.getItem('mojo-selected-audience-drafts-v1')||'[]').filter(d=>d?.name&&!seen.has(d.name)).map(d=>{seen.add(d.name);return [d.id,d.name,(d.accountNames?.length||'').toLocaleString?.('en-US')||'']})}catch{}
  const opt=([key,name,count])=>`<option value="${esc(name)}" data-key="${esc(key)}"${name===current?' selected':''}>${esc(name)}${count?` · ${esc(count)}`:''}</option>`;
  const custom=current&&!seen.has(current)?`<optgroup label="This plan"><option value="${esc(current)}" selected>${esc(current)}</option></optgroup>`:'';
  return `<label class="mpc-field"><span>Audience</span><select name="audience" class="mpc-select" data-mpc-audience>${custom}<optgroup label="Recommended by Mojo">${recs.map(opt).join('')}</optgroup>${saved.length?`<optgroup label="Your audiences">${saved.map(opt).join('')}</optgroup>`:''}<option value="__new">+ Add your own audience</option></select></label><button type="button" class="mpc-link" data-mpc-view-audience>View accounts</button>`;
};
const field=(k,label,val,type='input')=>`<label class="mpc-field"><span>${label}</span>${type==='textarea'?`<textarea name="${k}" rows="2">${esc(val)}</textarea>`:`<input name="${k}" ${type==='number'?'type="number" min="0"':''} value="${esc(val)}">`}</label>`;
 const draw=()=>{
  const p=planFor(id),e=state.edits[id]||{};
  const title=e.title||optionDisplayTitles[id]||p.title;
  const message=e.message||meta.creative||'';
  const [reach0,total]=reachFor(id);
  const scale=base.budget?Math.max(.2,(Number(p.budget)||0)/base.budget):1;
  const reach=Math.min(total,Math.round(reach0*scale));
  const short=t=>{t=String(t||'');if(t.length<=48)return t;const cut=t.search(/,| and about| based on| with a /);return cut>12&&cut<60?t.slice(0,cut):t.slice(0,46).replace(/\s+\S*$/,'')+'…'};
  const v=(key,text,miss)=>`<span role="button" tabindex="0" class="mpc-adlib${miss?' is-missing':''}" data-mpc-open="${key}" title="${esc(text||'')}">${esc(short(text)||miss||'')}</span>`;
  const cards=[
   ['why','Direction',`${esc(title)}`,`<p class="mpc-sum-sub">${esc(p.goal)}</p>`,field('title','Name',title)+field('goal','Goal',p.goal,'textarea')],
   ['who','Who',esc(p.audience),`<button type="button" class="mpc-link" data-audience-open="${esc(id)}"${state.edits[id]?.audience?` data-audience-name="${esc(state.edits[id].audience)}"`:''}>View audience →</button>`,audienceField(p.audience)],
   ['message','Message',`“${esc(message)}”`,optionCreativeThumbs(id),field('message','Message',message)],
   ['channels','Channels',`${(p.draft?.channels||[]).map(c=>`<span class="mpc-ch">${channelLogo(c)}${esc(c)}</span>`).join('')}`,`<p class="mpc-sum-sub">${esc(p.channels)}</p>`,field('channels','What each channel does',p.channels,'textarea')],
   ['budget','Budget and timing',`${money(p.budget)} over ${esc(p.duration)} days`,`<p class="mpc-sum-sub">About ${money(Math.round((p.budget||0)/Math.max(1,p.duration||1)))} a day</p>`,`<div class="mpc-pair">${field('budget','Budget cap ($)',p.budget,'number')}${field('duration','Duration (days)',p.duration,'number')}</div>`],
   ['measure','How we’ll know',esc(p.success),`<p class="mpc-sum-sub">Compared with ${esc(String(p.holdout||'').replace(/^\w/,c=>c.toLowerCase()))}</p>`,field('success','It worked if',p.success,'textarea')+field('holdout','Compared with',p.holdout,'textarea')+field('signal','Early signal',p.signal,'textarea')+field('outcome','Business result',p.outcome,'textarea')]
  ];
  host.innerHTML=`<nav class="mpc-crumb"><button type="button" data-mpc-close>Ideas &amp; Recommendations</button><span>/</span>${esc(title)}</nav>
   <header class="mpc-head"><div><span class="mpc-kicker">${esc(meta.tag||'Campaign idea')}</span><h2>${esc(title)}</h2></div><div class="mpc-actions">${e.changedAt?`<span class="mpc-saved">Saved ${esc(e.changedAt)}</span>`:''}<button type="button" class="mpc-btn" data-mpc-close>Back to ideas</button><button type="button" class="mpc-primary" data-mpc-build>Start building →</button></div></header>
   <div class="mpc-grid">
    <div class="mpc-main">
     <p class="mpc-sentence">Reach ${v('who',p.audience)} with ${v('message',`“${message}”`)} on ${v('channels',(p.draft?.channels||[]).join(' and '))}. Spend ${v('budget',money(p.budget))} over ${v('budget',`${p.duration} days`)}. It worked if ${v('measure',p.success)}.</p>
     <h3 class="mpc-section">Plan</h3>
     <div class="mpc-cards">${cards.map(([k,label,summary,extra,fields])=>`<article class="mpc-card${open===k?' is-open':''}" data-mpc-card="${k}"><header><span class="mpc-check" aria-hidden="true">✓</span><div><h4>${label}</h4><div class="mpc-sum">${summary}</div></div><button type="button" class="mpc-edit" data-mpc-toggle="${k}" aria-expanded="${open===k}">${open===k?'Done ▴':'Edit ▾'}</button></header>${open===k?`<form class="mpc-form" data-mpc-form="${k}">${fields}</form>`:`<div class="mpc-extra">${extra}</div>`}</article>`).join('')}</div>
    </div>
    <aside class="mpc-side">
     <div class="mpc-expect"><span class="mpc-side-label">What Mojo expects</span>
      <p class="mpc-reach"><b>${reach.toLocaleString()}</b> of ${total.toLocaleString()} accounts reachable</p>
      <i class="mpc-bar"><b style="width:${total?Math.round(reach/total*100):0}%"></b></i>
      <p class="mpc-note">At ${money(p.budget)} over ${esc(p.duration)} days. Changes as you edit.</p>
      <dl><div><dt>Likely result</dt><dd>${esc(meta.expected||'—')}</dd></div><div><dt>Confidence</dt><dd>${esc(meta.confidence||'—')}</dd></div><div><dt>Watch out</dt><dd>${esc(meta.risk||'—')}</dd></div></dl>
     </div>
    </aside>
   </div>`;
 };
 const commit=k=>{
  const form=host.querySelector(`[data-mpc-form="${k}"]`);if(!form)return;
  const data=new FormData(form),p=planFor(id);
  const changes={...(state.edits[id]||{})};
  ['title','goal','audience','channels','success','holdout','signal','outcome','message'].forEach(f=>{if(data.has(f))changes[f]=String(data.get(f)).trim()});
  ['budget','duration'].forEach(f=>{if(data.has(f))changes[f]=Number(data.get(f))||p[f]});
  changes.changedAt=new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
  state.edits[id]=changes;save();
 };
 host.addEventListener('change',e=>{const sel=e.target.closest('[data-mpc-audience]');if(!sel)return;if(sel.value==='__new'){sel.value=sel.dataset.prev||sel.options[0].value;window.MojoOpenChat?.(`Help me build an audience for “${state.edits[id]?.title||optionDisplayTitles[id]||planFor(id).title}”. I want to reach `,true);return}sel.dataset.prev=sel.value});
 host.addEventListener('click',e=>{const va=e.target.closest('[data-mpc-view-audience]');if(va){const sel=host.querySelector('[data-mpc-audience]'),key=sel?.selectedOptions[0]?.dataset.key;window.MojoAudiencePanel?.open(key&&window.MojoAudiencePanel.presets?.[key]?key:{name:sel?.value||''});return}});
 host.addEventListener('click',e=>{
  const t=e.target;
  if(t.closest('[data-mpc-close]')){if(open)commit(open);closeCanvas();return}
  if(t.closest('[data-mpc-build]')){if(open)commit(open);closeCanvas();savePlanToBuild();return}
  const tg=t.closest('[data-mpc-toggle]');
  if(tg){const k=tg.dataset.mpcToggle;if(open===k){commit(k);open=null}else{if(open)commit(open);open=k}draw();host.querySelector(`[data-mpc-card="${k}"]`)?.querySelector('input,textarea')?.focus();return}
  const ad=t.closest('[data-mpc-open]');
  if(ad){const k=ad.dataset.mpcOpen;if(open&&open!==k)commit(open);open=k;draw();const card=host.querySelector(`[data-mpc-card="${k}"]`);card?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});card?.querySelector('input,textarea')?.focus();}
 });
 host.addEventListener('submit',e=>{e.preventDefault();const k=e.target.dataset.mpcForm;commit(k);open=null;draw();});
 host.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.mpc-adlib')){e.preventDefault();e.target.click();return}if(e.key==='Enter'&&e.target.matches('.mpc-form input')){e.preventDefault();const k=e.target.closest('form').dataset.mpcForm;commit(k);open=null;draw();}});
 const closeCanvas=()=>{host.remove();view.classList.remove('mso-canvas-open');render();if(document.querySelector('.chatpane .mso-plan-chat-brief'))openPlanBrief(true);};
 draw();
 host.scrollIntoView({block:'start'});
}
function openPlanBrief(immediate=false){
 const id=selected();if(!id)return;
 window.MojoOpenChat?.('',false);
 const body=document.querySelector('.chatpane .chatbody');if(!body)return;
 body.querySelectorAll('.mso-plan-chat-brief,.mso-plan-chat-wait,.seq-chat-empty,.mso-chat-flow,.mojo-why-answer').forEach(node=>node.remove());
 const wait=document.createElement('div');wait.className='mso-plan-chat-wait';wait.setAttribute('role','status');wait.setAttribute('aria-label','Loading the campaign brief');wait.innerHTML='<i></i><i></i><i></i>';body.append(wait);wait.scrollIntoView({block:'nearest'});
 const show=()=>{
  if(!wait.isConnected)return;
  let review=null;try{review=JSON.parse(localStorage.getItem('mojo-initiative-review-v1')||'null')}catch{}
  const defaults={buying_group:'Land',regional:'Demand',capture:'Brand',customer_growth:'Expand'};
  const ids={buying_group:'acceleration',regional:'coverage',capture:'visibility',customer_growth:'expansion'};
  const p=planFor(id),meta=optionMeta[id],initiative=review?.goals?.find(item=>item.id===ids[state.area]),goal=initiative?.title||defaults[state.area];
  const brief=document.createElement('section');brief.className='mso-plan-chat-brief';
  brief.innerHTML=`<span class="mso-brief-eyebrow">Campaign brief · ${esc(initiative?.initiative||defaults[state.area])}</span><h2>${esc(p.title)}</h2>
    <div class="mso-brief-block"><strong>What and why</strong><p>${esc(p.goal)}. ${esc(areaRecommendations[state.area].reason)} This supports “${esc(goal)}.”</p></div>
    <div class="mso-brief-block"><strong>How to run it</strong><dl><div><dt>Audience</dt><dd>${esc(p.audience)}</dd></div><div><dt>Message</dt><dd>${esc(meta.creative)}</dd></div><div><dt>Channels</dt><dd>${esc(p.channels)}</dd></div><div><dt>Spend</dt><dd>${money(p.budget)} over ${esc(p.duration)} days</dd></div></dl>${optionCreativeThumbs(id)}</div>
    <div class="mso-brief-block"><strong>How to know it worked</strong><p>${esc(p.success)}</p><dl><div><dt>Track</dt><dd>Campaign IDs on creative and links; verify conversion events in QA.</dd></div><div><dt>Validate</dt><dd>${esc(p.outcome)}</dd></div><div><dt>Compare</dt><dd>${esc(p.holdout)}</dd></div></dl></div>
    <div class="mso-brief-actions"><button type="button" data-brief-build>Start Building this Campaign →</button><button type="button" data-brief-refine>Refine in chat</button><button type="button" data-brief-refine-canvas>Refine in canvas</button></div>`;
  wait.replaceWith(brief);brief.scrollIntoView({block:'nearest',behavior:'smooth'});
  brief.querySelector('[data-brief-build]').addEventListener('click',savePlanToBuild);
  brief.querySelector('[data-brief-refine]').addEventListener('click',()=>{brief.remove();refine(id)});
  brief.querySelector('[data-brief-refine-canvas]').addEventListener('click',()=>refineInCanvas(id));
 };
 if(immediate)show();else setTimeout(show,480);
}
const evidence={
 reach:{title:'Target account reach',body:'Q4 reached 5,312 of 6,400 target accounts (83%). This measures coverage, not meetings or pipeline.',source:'Campaign audience snapshot',next:'Check the 1,088 accounts still outside measured reach.'},
 efficiency:{title:'Pipeline per dollar',body:'The provisional Q4 account match shows Demandbase Enterprise at 12.7× spend, LinkedIn EMEA at 10.2×, and LinkedIn Manufacturing at 10×. Final spend and account joins still need reconciliation.',source:'Quarterly Review · platform and Salesforce match',next:'Compare opportunities against a holdout before increasing spend.'},
 roles:{title:'Buying-group coverage',body:'Demandbase shows 1,146 accounts engaged with ads. Most have only one buyer role engaged; finance and security are the next roles to reach.',source:'Demandbase buying groups and Q4 campaign results',next:'Test role-specific outreach across Evaluation-stage target accounts.'},
 answers:{title:'Comparison answer visibility',body:'Three comparison answers omit Acme.',source:'AI comparison answer checks',next:'Publish comparison proof, then check the same questions again.'}
};
function answerVisibilityMarkup(){return '<div class="mso-answer-visibility" role="img" aria-label="Acme is mentioned in one of four comparison answers"><div class="mso-answer-visibility-score"><strong>1 of 4</strong><span>answers mention Acme</span></div><div class="mso-answer-visibility-answers" aria-hidden="true"><span class="is-mentioned">✓</span><span>—</span><span>—</span><span>—</span></div><div class="mso-answer-visibility-key"><span><i></i>Mentions Acme</span><span><i></i>Missing Acme</span></div></div>'}
const evidenceTriggers={reach:'5,312 of 6,400 target accounts were reached in Q4.',efficiency:'The provisional account match shows different pipeline-to-spend ratios across channels.',roles:'Most of 1,146 engaged accounts have only one buyer role reached.',answers:'Three of four checked comparison answers omit Acme.'};
function openEvidence(id){
 const item=evidence[id];if(!item)return;
 const message=window.MojoSeeWhy?.open({title:item.title,reason:item.body,source:item.source,triggerType:'Mojo Brain',triggerReason:evidenceTriggers[id],nextStep:item.next,href:'Portfolio.html#campaigns',linkLabel:'Open Q4 results in Report'});
 if(id==='answers'&&message)message.querySelector('p')?.insertAdjacentHTML('afterend',answerVisibilityMarkup());
}
const lookbackEvidence={
 efficiency:['Focused cohorts versus broad CTV','Enterprise, EMEA and Manufacturing together produced $1.43M in provisional pipeline on $134K of spend, about 10.7×. Broad CTV returned about 1×. This is a comparison of attributed outcomes, not an incrementality claim.','Illustrative platform spend and Salesforce account match','Reconcile final spend and account joins; use a holdout for the next test.'],
 pipeline:['Pipeline from target accounts','$2.1M influenced pipeline against a $2.5M goal, up 18% from Q3. This is a provisional account-matched sample, not an incremental return claim.','Salesforce account match','Reconcile final spend and check account joins.'],
 reach:['Target account reach','5,312 of 6,400 target accounts reached (83%), up 9% from Q3. Audiences can overlap across campaigns.','Campaign audience snapshot','Compare reached accounts with progression and meetings.'],
 spend:['Spend vs budget','$304K of a $350K budget in the illustrative Q4 sample, about 7% below Q3 spend. Nine of 22 flights paced below 40%.','Platform spend and flight records','Reconcile ended-flight balances.'],
 cost:['Cost per opportunity','About $5,333 per opportunity: $304K provisional spend divided by 57 opportunities. This is above the $5K goal and roughly 12% below the illustrative Q3 rate.','Salesforce opportunities and platform spend','Confirm final spend and opportunity attribution.'],
 emea:['LinkedIn EMEA cohort','$55K spent, 610 engaged accounts, 14 opportunities, and $560K provisional influenced pipeline: 10.2× spend.','Illustrative platform and Salesforce match','Compare against similar unexposed EMEA accounts.'],
 regional:['EMEA and Manufacturing cohorts','EMEA produced 14 opportunities and $560K provisional pipeline on $55K spend (10.2×). Manufacturing produced 12 opportunities and $490K on $49K (10×). These are account-matched comparisons, not incremental lift.','LinkedIn spend and Salesforce account match','Reconcile the account joins and compare the next cohort tests with a holdout.'],
 manufacturing:['LinkedIn Manufacturing cohort','$49K spent, 520 engaged accounts, 12 opportunities, and $490K provisional influenced pipeline: 10× spend.','Illustrative platform and Salesforce match','Confirm meeting rate before scaling.'],
 search:['Google Ads Search','$70K spent, 680 engaged accounts, 18 opportunities, and $570K provisional influenced pipeline.','Illustrative platform and Salesforce match','Separate branded and nonbranded intent.'],
 comparison:['Comparison retargeting','In the illustrative Q4 sample, comparison visitors who were retargeted had twice the meeting rate of those who were not. The account match and selection effects still need review.','Q4 comparison-visitor and Salesforce meeting match','Verify the cohort definitions and account joins, then run a holdout test before scaling.'],
 enterprise:['Demandbase Enterprise','$30K spent, 330 engaged accounts, 10 opportunities, and $380K provisional influenced pipeline: 12.7× spend, the highest ratio in this sample.','Illustrative platform and Salesforce match','Check buying-group depth by account.'],
 pacing:['Underpacing flights','Broad CTV used $100K (33% of spend) for $100K (5% of provisional pipeline). Nine of 22 flights were below 40% pacing. Confirm the account match and final spend before moving money.','Illustrative flight status sample','Confirm end dates and final costs before shifting budget.'],
 journey:['Account journey','412 accounts moved forward a stage. Of 96 stalled in Evaluation, 61% had fewer than three buyer roles engaged.','Illustrative Salesforce account-stage sample','Test role-specific coverage against a holdout.'],
 answers:['AI comparison visibility','Three comparison answers omit Acme.','AI comparison answer checks','Publish comparison proof, then check the same questions again.']
};
function openLookbackEvidence(id){const row=lookbackEvidence[id];if(!row)return;const message=window.MojoSeeWhy?.open({title:row[0],reason:row[1],source:row[2],triggerType:'Mojo Brain',triggerReason:row[1].split('. ')[0]+'.',nextStep:row[3],href:'Portfolio.html#campaigns',linkLabel:'Open Q4 results in Report'});if(id==='answers'&&message)message.querySelector('p')?.insertAdjacentHTML('afterend',answerVisibilityMarkup())}
function draftLookbackSummary(){window.MojoOpenChat?.('',false);const body=document.querySelector('.chatpane .chatbody');if(!body)return;body.querySelector('.mso-lookback-summary')?.remove();const message=document.createElement('section');message.className='mso-chat-flow mso-lookback-summary';message.innerHTML='<div class="mso-chat-message"><p><b>Q4 campaign summary for the CMO</b></p><p>Target-account reach rose to 83% (5,312 of 6,400), and the illustrative account match shows $2.1M in provisional influenced pipeline against a $2.5M goal. Demandbase Enterprise had the highest pipeline per dollar (12.7×), followed by LinkedIn EMEA (10.2×) and Manufacturing (10×). Broad CTV used 33% of spend for 5% of pipeline. Sixty-one percent of stalled Evaluation accounts had fewer than three buyer roles engaged.</p><p>For Q1: repeat the efficient cohort test, pause broad CTV until spend is reconciled, and test finance and security outreach in Evaluation accounts. Approve $4.5K for the cohort test and $15K for buying-group coverage. Review spend by Dec 15 and launch tests by Jan 11.</p><p>Pipeline and cost per opportunity remain provisional until final spend and account joins are checked.</p></div>';body.append(message);window.MojoAddChatSuggestions?.(message,['Make this shorter','Turn this into three slides','Show the evidence']);message.scrollIntoView({block:'start',behavior:'smooth'})}
function approveLookbackDraft(id,button){const p=planFor(id),name=p.draft.name,key='mojo-created-campaign-drafts-v1';let drafts=[];try{drafts=JSON.parse(localStorage.getItem(key)||'[]')}catch{};if(!Array.isArray(drafts))drafts=[];const item={id:`lookback-${id}`,source:id,name,goal:p.goal,audience:p.draft.audience,creative:p.draft.creative,channels:p.draft.channels,channelPlans:{},budget:p.budget,start:'2027-01-11',duration:p.duration,success:p.success,stop:p.draft.stop,...draftPlanSnapshot(id),savedAt:new Date().toISOString()};drafts=[item,...drafts.filter(row=>row.id!==item.id)];try{localStorage.setItem(key,JSON.stringify(drafts.slice(0,20)))}catch{};button.textContent='Draft created ✓';button.disabled=true;button.setAttribute('aria-label',`${name} draft created`)}
function exportPlan(){
 const id=selected();if(!id)return;const p=planFor(id),base=optionPlans[id];
 let spent=0,seen=0;const funded=base.moves.filter(move=>move[2]>0).length;
 const rows=p.moves.map(([name,platform,originalCost,originalDates,owner,rule])=>{let cost=originalCost,dates=originalDates;if(Number(p.budget)!==Number(base.budget)&&cost>0){seen++;cost=seen===funded?Number(p.budget)-spent:Math.round(Number(p.budget)*cost/Number(base.budget)/50)*50;spent+=cost}if(Number(p.duration)!==Number(base.duration)){dates=dates.replace(/Days (\d+)–\d+/,(_,start)=>`Days ${start}–${p.duration}`).replace(/Day \d+/,`Day ${Number(p.duration)+7}`)}return [name,platform,money(cost),dates,owner,rule]});
 const html=`<!doctype html><html><head><meta charset="utf-8"><title>${esc(p.title)}</title><style>body{font-family:Arial,sans-serif;color:#31283a;margin:45px}h1{font-size:25px}h2{font-size:17px;margin-top:30px}p,li,td,th{font-size:12px;line-height:1.5}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ddd4e3;padding:8px;text-align:left}th{background:#f2ecf6}</style></head><body><h1>${esc(p.title)}</h1><p>Proposed Q1 campaign plan · ${money(p.budget)} cap · ${esc(p.duration)} days</p><h2>Direction</h2><p><b>Goal:</b> ${esc(p.goal)}<br><b>Audience:</b> ${esc(p.audience)}<br><b>Channel jobs:</b> ${esc(p.channels)}</p><h2>Channel plan</h2><table><thead><tr>${['Move','Platform','Budget','Dates','Owner','Success rule'].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table><h2>How we’ll judge it</h2><p><b>Held-out group:</b> ${esc(p.holdout)}<br><b>Leading signal:</b> ${esc(p.signal)}<br><b>CRM outcome:</b> ${esc(p.outcome)}<br><b>Readout:</b> ${esc(p.readout)}</p><p>Compare held-out accounts and verify meetings in CRM before claiming impact.</p></body></html>`;
 const url=URL.createObjectURL(new Blob([html],{type:'application/msword;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=`${p.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}-plan.doc`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function draftDetails(id){
 const p=planFor(id),channelNames={LinkedIn:'LinkedIn Ads',Demandbase:'Demandbase Ads','Google Ads':'Google Ads'},channelPlans={};
 p.moves.forEach(move=>{const name=channelNames[move[1]];if(!name)return;channelPlans[name]??={budget:0};channelPlans[name].budget+=move[2]});
 const entries=Object.entries(channelPlans),original=entries.reduce((sum,[,plan])=>sum+plan.budget,0);let allocated=0;
 entries.forEach(([name,plan],index)=>{plan.budget=index===entries.length-1?Number(p.budget)-allocated:Math.round(Number(p.budget)*plan.budget/original/50)*50;allocated+=plan.budget});
 return {p,channelPlans,prefill:{...optionPlans[id].draft,...state.edits[id],title:p.title,goal:p.goal,audience:p.draft.audience,budget:p.budget,duration:p.duration,success:p.success,start:'2027-01-11',channelPlans,evidence:'Review the plan Mojo prepared. The dates, budget and channels are carried over from Strategy.'}};
}
function savePlanToBuild(){
 const id=selected();if(!id)return;
 const {p,channelPlans}=draftDetails(id);
 const key='mojo-created-campaign-drafts-v1';let drafts=[];
 try{drafts=JSON.parse(localStorage.getItem(key)||'[]')}catch{}
 if(!Array.isArray(drafts))drafts=[];
 const ed=state.edits[id]||{};const item={id:`strategy-${id}`,source:id,name:ed.title||p.draft.name,goal:p.goal,audience:ed.audience||p.draft.audience,creative:ed.message||p.draft.creative,channels:p.draft.channels,channelPlans,budget:p.budget,start:'2027-01-11',duration:p.duration,success:p.success,stop:p.draft.stop,...draftPlanSnapshot(id),savedAt:new Date().toISOString()};
 drafts=[item,...drafts.filter(row=>row.id!==item.id)];
 try{localStorage.setItem(key,JSON.stringify(drafts.slice(0,20)))}catch{return}
 try{sessionStorage.setItem('mojo-open-draft-build-v1','true')}catch{};location.href='CampaignLifecycle.html?view=build#draft';
}
function openDraftReview(){
 const id=selected();if(!id)return;const {p,channelPlans,prefill}=draftDetails(id);
 window.MojoOpenChat?.('',false);const body=document.querySelector('.chatpane .chatbody');if(!body)return;
 body.querySelector('.mso-draft-review')?.remove();
 const review=document.createElement('section');review.className='mso-chat-flow mso-draft-review';
 const end=new Date(Date.UTC(2027,0,10+Number(p.duration))).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
 const readout=p.readout.startsWith('Day ')?new Date(Date.UTC(2027,0,10+Number(p.readout.slice(4)))).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'}):p.readout;
 review.innerHTML=`<div class="mso-chat-message"><p><b>Ready to save this draft?</b><br>${esc(p.title)}</p></div><div class="mso-draft-facts"><span>${Object.keys(channelPlans).length} channel drafts</span><span>${money(p.budget)} cap</span><span>Jan 11–${esc(end)}</span><span>Readout ${esc(readout)}</span></div><p class="mso-draft-note">Audience, creative, channel budgets and success rule are already filled in.</p><div class="mso-draft-buttons"><button type="button" data-review-save>Save draft and open Build</button><button type="button" data-review-edit>Edit details</button></div><p class="mso-draft-status" role="status"></p>`;
 body.append(review);window.MojoAddChatSuggestions?.(review,['Check the budget split','Show the audience','Review the success rule']);review.scrollIntoView({block:'start',behavior:'smooth'});
 review.querySelector('[data-review-edit]').addEventListener('click',()=>window.MojoOpenCampaignCreator?.(prefill));
 review.querySelector('[data-review-save]').addEventListener('click',()=>{const key='mojo-created-campaign-drafts-v1';let drafts=[];try{drafts=JSON.parse(localStorage.getItem(key)||'[]')}catch{};if(!Array.isArray(drafts))drafts=[];const ed=state.edits[id]||{};const item={id:`strategy-${id}`,source:id,name:ed.title||p.draft.name,goal:p.goal,audience:ed.audience||p.draft.audience,creative:ed.message||p.draft.creative,channels:p.draft.channels,channelPlans,budget:p.budget,start:'2027-01-11',duration:p.duration,success:p.success,stop:p.draft.stop,...draftPlanSnapshot(id),savedAt:new Date().toISOString()};drafts=[item,...drafts.filter(row=>row.id!==item.id)];try{localStorage.setItem(key,JSON.stringify(drafts.slice(0,20)))}catch{};review.querySelector('.mso-draft-status').textContent='Draft saved. Opening it in Build…';review.querySelector('[data-review-save]').disabled=true;try{sessionStorage.setItem('mojo-open-draft-build-v1','true')}catch{};location.href='CampaignLifecycle.html?view=build#draft';});
}
function refineStrategyStatement(){
 window.MojoOpenChat?.('',false);
 const body=document.querySelector('.chatpane .chatbody');
 const statement=root.querySelector('[data-strategy-statement]');
 if(!body||!statement)return;
 body.querySelector('.mso-statement-chat')?.remove();
 const flow=document.createElement('section');
 flow.className='mso-chat-flow mso-statement-chat';
 flow.innerHTML=`<div class="mso-chat-message"><p>What should this strategy statement say?</p></div><form class="mso-chat-form"><label>Strategy statement<textarea name="statement" required rows="7">${esc(statement.textContent.trim())}</textarea></label><button type="submit">Save statement</button><span role="status"></span></form>`;
 body.append(flow);
 flow.scrollIntoView({block:'start',behavior:'smooth'});
 flow.querySelector('textarea')?.focus({preventScroll:true});
 flow.querySelector('form').addEventListener('submit',event=>{
   event.preventDefault();
   const value=String(new FormData(event.currentTarget).get('statement')||'').trim();
   if(!value)return;
   statement.textContent=value;
   try{localStorage.setItem(statementKey,value)}catch{}
   flow.querySelector('[role="status"]').textContent='Updated on the canvas.';
 });
}
function bind(){root.addEventListener('change',event=>{const target=event.target.closest('input[data-select]');if(!target)return;state.chosen=target.dataset.select;save();render();animatePlanAssembly()});root.addEventListener('click',event=>{const card=event.target.closest('[data-option-card]');if(card&&!event.target.closest('input,label,button,a')){const choice=card.dataset.optionCard;if(state.chosen!==choice){state.chosen=choice;save();render();animatePlanAssembly()}return}const target=event.target.closest('button');if(!target)return;
 if(target.hasAttribute('data-refine-statement')){refineStrategyStatement();return}
 if(target.hasAttribute('data-own-idea')){window.MojoOpenCampaignCreator?.('custom');return}
 if(target.hasAttribute('data-upload-brief')){window.MojoOpenCampaignCreator?.('custom-brief');return}
 if(target.dataset.lbSource){openLookbackEvidence(target.dataset.lbSource);return}
 if(target.dataset.lbRepeat){const id=target.dataset.lbRepeat,p=planFor(id);window.MojoOpenCampaignCreator?.({...p.draft,title:p.title,goal:p.goal,duration:p.duration,evidence:'Q4 performance suggests a focused repeat test. Review the details before saving.'});return}
 if(target.dataset.lbApprove){approveLookbackDraft(target.dataset.lbApprove,target);return}
 if(target.hasAttribute('data-lb-cmo')){draftLookbackSummary();return}
 if(target.dataset.view){state.view=target.dataset.view;save();history.replaceState(null,'',state.view==='lookbook'?'Strategy.html#quarterly-review':'Strategy.html');render();root.scrollIntoView({block:'start'});return}
 if(target.hasAttribute('data-open-plans')){state.view='overview';save();render();root.querySelector('#mso-overview').scrollIntoView({block:'start',behavior:'smooth'});return}
 if(target.hasAttribute('data-open-lookbook')){state.view='lookbook';save();history.replaceState(null,'','Strategy.html#quarterly-review');render();root.querySelector('#mso-lookbook').scrollIntoView({block:'start',behavior:'smooth'});return}
 if(target.dataset.area){state.area=target.dataset.area;state.chosen=areaOptions[state.area][0];save();render();animatePlanAssembly();return}
 if(target.dataset.evidence){openEvidence(target.dataset.evidence);return}
 if(target.dataset.jumpOption){state.area=target.dataset.jumpOption;state.chosen=areaOptions[state.area][0];save();render();root.querySelector('[data-direction-section]').scrollIntoView({block:'start',behavior:'smooth'});return}
 if(target.dataset.editDirection){refine(target.dataset.editDirection);return}
 if(target.hasAttribute('data-expand-plan')){openPlanBrief();return}
 if(target.hasAttribute('data-refine')||target.hasAttribute('data-refine-measure')){refine();return}
 if(target.hasAttribute('data-export-doc')){exportPlan();return}
 if(target.hasAttribute('data-develop')){openPlanBrief();return}
 if(target.hasAttribute('data-draft')){savePlanToBuild();return}
});}
async function mount(){root=document.querySelector('.mf-strategy');if(!root||root.dataset.msoMounted)return;root.dataset.msoMounted='true';root.setAttribute('aria-busy','true');root.innerHTML='<div class="mso-loading" role="status" aria-label="Loading strategy"><div class="mso-loading-tabs"></div><div class="mso-loading-layout"><div class="mso-loading-rail"><i></i><i></i><i></i></div><div class="mso-loading-main"><i></i><i></i><i></i></div></div></div></div>';try{const response=await fetch(new URL('mojo-strategy-outcome.html?v=20261201aud3',document.baseURI));if(!response.ok)throw Error('Strategy content unavailable');root.innerHTML=await response.text();try{const savedStatement=localStorage.getItem(statementKey);if(savedStatement)root.querySelector('[data-strategy-statement]').textContent=savedStatement}catch{}root.querySelector('.mso-tabs')?.prepend(Object.assign(document.createElement('span'),{className:'mso-tab-indicator'}));root.classList.add('mso-loaded');root.removeAttribute('aria-busy');window.MojoInitBudgetPlanner?.();state.view='overview';if(location.hash.startsWith('#best-practices')){location.replace('BestPractices.html'+location.hash.replace(/^#best-practices:?/,'#'));return;}if(location.hash.startsWith('#lookbook-')||location.hash.startsWith('#quarterly-review'))state.view='lookbook';bind();render();window.addEventListener('mojo:initiative-review-saved',render);window.MojoShowStrategyDirections=()=>{state.view='overview';save();render();root.querySelector('[data-direction-section]')?.scrollIntoView({block:'start',behavior:'smooth'})};if(location.hash==='#next-test'){state.area='buying_group';state.chosen='buying_group';render()}if(location.hash==='#campaign-options')requestAnimation(()=>root.querySelector('[data-direction-section]')?.scrollIntoView({block:'start'}));}catch(error){root.removeAttribute('aria-busy');root.innerHTML='<p class="mso-load-error">The strategy view could not load. Refresh to try again.</p>';console.error(error)}}
const start=()=>{if(document.querySelector('.mf-strategy'))return mount();const observer=new MutationObserver(()=>{if(!document.querySelector('.mf-strategy'))return;observer.disconnect();mount()});observer.observe(document.documentElement,{childList:true,subtree:true})};
if(location.pathname.split('/').pop()==='Strategy.html'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();}
})();
