/* Sample account results for LinkedIn and Google campaigns (Report › Campaigns › Accounts).
   Totals match Report › Impact: Google 186 engaged accounts / 18 opportunities; LinkedIn 26 opportunities. */
window.MojoCampaignAccounts = (() => {
  const aud = id => `AppWorkspace.html?app=audience-builder#dashboards:${id}`;
  return {
    'Q4 Enterprise Pipeline': {
      targets: [['Audience', 'Enterprise Intent · 620 accounts', aud('enterprise-intent')], ['Roles', 'Marketing and RevOps, Director and above'], ['Locations', 'North America']],
      stats: [['Target accounts', '620'], ['Companies reached', '548', 'LinkedIn’s own company count. It isn’t matched to your target list, so it can include companies outside it.'], ['Engaged accounts', '74', 'Target accounts where someone clicked an ad or visited your site after one.'], ['Opportunities', '26'], ['Pipeline', '$1.05M']],
      top: [['Harborline Health', 4, 'Today', 'MQA', '$120K'], ['Northwind Analytics', 4, 'Yesterday', 'Sales accepted', '$95K'], ['Summitgate Systems', 3, '2 days ago', 'MQA', '$80K'], ['Clearpath Financial', 3, '2 days ago', 'Engaged', ''], ['Ironforge Security', 3, '4 days ago', 'MQA', '$64K'], ['Beaconstone Software', 2, '4 days ago', 'Engaged', ''], ['Cedarwave Cloud', 2, '1 week ago', 'Engaged', ''], ['Vectorpoint Logistics', 2, '1 week ago', 'Engaged', ''], ['Meridianfield Bio', 1, '1 week ago', 'Target', ''], ['Atlasworks Networks', 1, '2 weeks ago', 'Target', '']],
      listHref: aud('enterprise-intent'),
      note: 'LinkedIn reports companies, not people, so buyer roles come from Demandbase site visits.'
    },
    'Q4 Pipeline Search': {
      targets: [['Keywords', 'Account-based advertising, B2B ad platform, intent data'], ['Customer list', 'Tier 1 Named · 1,140 accounts', aud('tier-1-named')]],
      stats: [['Target accounts', '1,140'], ['Accounts reached', 'Not reported', 'Google Ads doesn’t report accounts.'], ['Engaged accounts', '112', 'Accounts identified through site visits after a search click.'], ['Opportunities', '11'], ['Pipeline', '$345K']],
      top: [['Pinecrest Health', 3, 'Today', 'MQA', '$60K'], ['Silverline Analytics', 3, 'Yesterday', 'Engaged', ''], ['Tidalgate Energy', 2, '2 days ago', 'Sales accepted', '$48K'], ['Granitepath Software', 2, '3 days ago', 'Engaged', ''], ['Keystonefield Cloud', 2, '4 days ago', 'Engaged', ''], ['Nimbuspoint Labs', 1, '5 days ago', 'Target', ''], ['Orbitleaf Systems', 1, '1 week ago', 'Target', ''], ['Lumencrest Financial', 1, '1 week ago', 'Target', ''], ['Quarryworks Logistics', 1, '2 weeks ago', 'Target', ''], ['Ridgebridge Security', 1, '2 weeks ago', 'Target', '']],
      listHref: aud('tier-1-named'),
      note: 'Google Ads doesn’t report accounts. Mojo links search clicks to accounts through Demandbase site visits.'
    },
    'Enterprise Retargeting': {
      targets: [['Audience', 'Site visitors from Enterprise Intent accounts', aud('enterprise-intent')], ['Lookback', '30 days']],
      stats: [['Target accounts', '620'], ['Accounts reached', 'Not reported', 'Google Ads doesn’t report accounts.'], ['Engaged accounts', '64', 'Accounts identified through site visits after an ad click.'], ['Opportunities', '5'], ['Pipeline', '$170K']],
      top: [['Willowstone Health', 3, 'Yesterday', 'MQA', '$52K'], ['Apexline Analytics', 2, '2 days ago', 'Engaged', ''], ['Brightfield Cloud', 2, '3 days ago', 'Engaged', ''], ['Bluegate Software', 1, '5 days ago', 'Target', ''], ['Sterlingwave Bio', 1, '1 week ago', 'Target', '']],
      listHref: aud('enterprise-intent'),
      note: 'Google Ads doesn’t report accounts. Mojo links ad clicks to accounts through Demandbase site visits.'
    },
    'GO Prep': {
      targets: [['Audience', 'Not set in the campaign data']],
      stats: [['Target accounts', '—'], ['Accounts reached', 'Not reported', 'Google Ads doesn’t report accounts.'], ['Engaged accounts', '10'], ['Opportunities', '2'], ['Pipeline', '$50K']],
      top: [['Clearstone Labs', 2, '3 days ago', 'Engaged', '$25K'], ['Ironpoint Systems', 1, '1 week ago', 'Target', '']],
      listHref: aud('enterprise-intent'),
      note: 'This campaign has no target audience set, so results can’t be checked against your account lists.'
    }
  };
})();
