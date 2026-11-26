const { test } = require('node:test');
const assert = require('node:assert/strict');
const { browse, isSocialMediaUrl, classifySource } = require('../ai/browser/browser');
const { validate } = require('../ai/validation/validate');
const { run } = require('../backend/services/workflow');

test('blocks Instagram and social media and prioritizes official sources', async () => {
  assert.equal(isSocialMediaUrl('https://www.instagram.com/p/xyz123'), true);
  assert.equal(isSocialMediaUrl('https://x.com/user/status/123'), true);
  assert.equal(isSocialMediaUrl('https://niti.gov.in/report'), false);
  assert.equal(classifySource('https://niti.gov.in/report').tier, 'official');
  assert.equal(classifySource('https://www.mckinsey.com/industries/auto').tier, 'trusted_research');

  const plan = { lowQuota: true, tasks: [{ taskId: 1, searchQueries: ['india ev charging'] }] };
  const rows = [
    { url: 'https://www.instagram.com/p/abc', markdown: 'Instagram reel says 90% growth' },
    { url: 'https://randomblog.example/post', markdown: 'General blog about EV charging in India' },
    { url: 'https://www.mckinsey.com/ev-india', markdown: 'McKinsey industry report on EV stations' },
    { url: 'https://niti.gov.in/ev-policy-2025', markdown: 'NITI Aayog official report on EV charging' }
  ];
  const res = await browse(plan, {
    key: 'mock',
    tavilyKey: '',
    fetchImpl: async () => ({ ok: true, json: async () => ({ success: true, data: { web: rows } }) })
  });
  assert.equal(res.filteredSocial.length, 1);
  assert.equal(res.sources.length, 2);
  assert.equal(res.sources[0].sourceTier, 'official');
  assert.equal(res.sources[1].sourceTier, 'trusted_research');
});

test('validates timeframe, claim-quote consistency, social blocking, and metric grounding', () => {
  const sources = [
    { id: 'S1', url: 'https://rbi.org.in/upi-2025', sourceTier: 'official', text: 'In 2025, India UPI transactions grew by 42% year-on-year according to RBI.' },
    { id: 'S2', url: 'https://www.instagram.com/p/bad', sourceTier: 'general', text: 'In 2025, salaries grew by 500% overnight in this post.' }
  ];
  const evidence = [
    {
      id: 'E1', sourceId: 'S1',
      claim: 'India UPI transactions grew by 42% in 2025.',
      quote: 'In 2025, India UPI transactions grew by 42% year-on-year according to RBI.',
      date: '2025', geoScope: 'country_specific', claimType: 'actual',
      metric: { label: 'UPI YoY growth', value: 42, unit: '%', year: '2025' }
    },
    {
      id: 'E2', sourceId: 'S1',
      claim: 'India UPI transactions grew by 99% in 2025.',
      quote: 'In 2025, India UPI transactions grew by 42% year-on-year according to RBI.',
      date: '2025'
    },
    {
      id: 'E3', sourceId: 'S2',
      claim: 'Salaries grew by 500% in 2025.',
      quote: 'In 2025, salaries grew by 500% overnight in this post.',
      date: '2025'
    }
  ];

  const out = validate(evidence, sources, { geography: 'India', timeframe: '2023-2026' });
  assert.equal(out[0].status, 'quote_matched');
  assert.equal(out[0].timeframeStatus, 'within_timeframe');
  assert.equal(out[0].metric.value, 42);
  assert.equal(out[1].status, 'rejected');
  assert.match(out[1].notes, /numerical statistic not present/i);
  assert.equal(out[2].status, 'rejected');
  assert.match(out[2].notes, /social media/i);
});

test('workflow records validation and aggregation execution with accurate numeric timings', async () => {
  const quote = 'In 2025, India rooftop solar capacity reached 15 GW per MNRE.';
  const job = await run(
    { plan: {}, request: { geography: 'India', timeframe: '2023-2026' } },
    {
      browse: async () => ({ sources: [{ id: 'S1', url: 'https://mnre.gov.in/solar', sourceTier: 'official', text: quote }], failures: [], filteredSocial: [] }),
      extract: async () => ({ evidence: [{ id: 'E1', sourceId: 'S1', claim: 'India rooftop solar reached 15 GW in 2025.', quote, date: '2025', metric: { label: 'Solar capacity', value: 15, unit: 'GW', year: '2025' } }], failures: [] }),
      report: async () => ({ title: 'Solar Brief', sections: [{ heading: 'Findings', text: 'Capacity reached 15 GW.', evidenceIds: ['E1'] }], limitations: [] })
    }
  );
  assert.equal(job.status, 'review');
  const valLog = job.logs.find(l => l.stage === 'validation');
  const aggLog = job.logs.find(l => l.stage === 'aggregation');
  assert.equal(valLog.executed, true);
  assert.equal(valLog.matched, 1);
  assert.equal(typeof valLog.ms, 'number');
  assert.equal(aggLog.executed, true);
  assert.equal(aggLog.count, 1);
  assert.equal(typeof aggLog.ms, 'number');
});
