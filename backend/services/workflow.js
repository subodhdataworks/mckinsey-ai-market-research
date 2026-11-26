const { browse } = require('../../ai/browser/browser');
const { extract } = require('../../ai/extraction/extract');
const { validate } = require('../../ai/validation/validate');
const { aggregate } = require('../../ai/aggregation/aggregate');
const { report } = require('../../ai/report/report');

async function run(job, deps = {}) {
  const start = performance.now();
  job.logs = [];

  const stage = async (name, fn, metaFn) => {
    job.status = name;
    const t = performance.now();
    try {
      const result = await fn();
      const ms = Number((performance.now() - t).toFixed(2));
      const meta = metaFn ? metaFn(result) : {};
      job.logs.push({ stage: name, ms, status: 'ok', executed: true, ...meta });
      return result;
    } catch (e) {
      const ms = Number((performance.now() - t).toFixed(2));
      job.logs.push({ stage: name, ms, status: 'failed', executed: true });
      throw e;
    }
  };

  try {
    const b = await stage(
      'browsing',
      async () => {
        const result = await (deps.browse || browse)(job.plan);
        job.sources = result.sources;
        job.searchFailures = result.failures;
        job.filteredSocialCount = (result.filteredSocial || []).length;
        if (!result.sources.length) {
          throw Error('No sources collected. ' + (result.failures[0]?.error || 'Check search providers.'));
        }
        return result;
      },
      r => ({ count: r.sources.length })
    );
    job.sources = b.sources;
    job.searchFailures = b.failures;

    const x = await stage(
      'extraction',
      () => (deps.extract || extract)(job.sources, job.request),
      r => ({ count: r.evidence.length })
    );
    job.extractionFailures = x.failures;

    job.evidence = await stage(
      'validation',
      () => validate(x.evidence, job.sources, job.request),
      r => ({ count: r.length, matched: r.filter(e => e.status === 'quote_matched').length })
    );

    job.aggregated = await stage(
      'aggregation',
      () => aggregate(job.evidence, job.sources),
      r => ({ count: r.length })
    );

    if (!job.aggregated.length) {
      throw Error('No matching evidence; report not generated.');
    }

    job.report = await stage(
      'report_generation',
      () => (deps.report || report)(job.request, job.aggregated),
      r => ({ sections: (r.sections || []).length })
    );

    job.status = 'review';
  } catch (e) {
    job.status = 'failed';
    job.error = e.message;
  } finally {
    job.durationMs = Number((performance.now() - start).toFixed(2));
  }
  return job;
}

module.exports = { run };
