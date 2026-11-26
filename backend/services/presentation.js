function verifiedMarketSeries(job) {
  const byUnit = new Map();
  for (const e of job.aggregated || []) {
    if (!e.metric || typeof e.metric.value !== 'number' || !Number.isFinite(e.metric.value)) continue;
    const unit = e.metric.unit || 'value';
    if (!byUnit.has(unit)) byUnit.set(unit, []);
    const tag = [e.metric.label, e.metric.year ? `(${e.metric.year})` : '', `[${e.id}]`].filter(Boolean).join(' ');
    byUnit.get(unit).push([tag, e.metric.value]);
  }
  let bestUnit = null, bestRows = [];
  for (const [unit, rows] of byUnit.entries()) {
    if (rows.length > bestRows.length) {
      bestUnit = unit;
      bestRows = rows.slice(0, 8);
    }
  }
  return bestRows.length >= 2 ? { unit: bestUnit, rows: bestRows } : null;
}

function metrics(job) {
  return {
    counts: [
      ['Sources', job.sources.length],
      ['Matched evidence', job.aggregated.length],
      ['Failed searches', job.searchFailures.length],
      ['Failed extractions', job.extractionFailures.length]
    ],
    timings: job.logs.map(l => [l.stage, Number((l.ms / 1000).toFixed(3))]),
    coverage: job.report.sections.map(s => [s.heading, new Set(s.evidenceIds).size]),
    market: verifiedMarketSeries(job)
  };
}

async function presentation(job) {
  const PptxGenJS = require('pptxgenjs');
  const p = new PptxGenJS();
  p.layout = 'LAYOUT_WIDE';
  p.author = 'Research Engine';
  const navy = '10283E', blue = '235B85';
  let n = 0;

  function slide(title) {
    const s = p.addSlide();
    s.background = { color: 'FFFFFF' };
    s.addShape(p.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.16, fill: { color: navy }, line: { color: navy } });
    s.addText(title, { x: 0.65, y: 0.42, w: 12, h: 0.85, fontSize: 25, bold: true, color: navy, fit: 'shrink' });
    s.addText('RESEARCH ENGINE  |  DRAFT - HUMAN REVIEW REQUIRED  |  ' + (++n), {
      x: 0.65, y: 7.05, w: 12, h: 0.25, fontSize: 10, color: '64748B'
    });
    return s;
  }

  function textPages(title, text, refs = '') {
    const words = String(text).split(/\s+/);
    let chunk = [];
    function flush() {
      const s = slide(title);
      s.addText(chunk.join(' '), {
        x: 0.7, y: 1.55, w: 11.9, h: 4.85, fontSize: 20, color: navy, breakLine: false, fit: 'shrink', valign: 'top'
      });
      s.addText(refs, { x: 0.7, y: 6.55, w: 11.9, h: 0.4, fontSize: 11, color: blue, fit: 'shrink' });
      chunk = [];
    }
    for (const word of words) {
      if (chunk.join(' ').length + word.length > 1000 && chunk.length) flush();
      chunk.push(word);
    }
    if (chunk.length) flush();
  }

  const cover = slide('Strategy briefing');
  cover.background = { color: 'EAF1F6' };
  cover.addText(job.report.title, { x: 0.7, y: 1.7, w: 11.8, h: 2.1, fontSize: 38, bold: true, color: navy, fit: 'shrink' });
  cover.addText([job.request.market, job.request.geography, job.request.timeframe].join('  |  '), {
    x: 0.7, y: 4.2, w: 11.8, h: 0.7, fontSize: 20, color: blue, fit: 'shrink'
  });

  const m = metrics(job);
  const chartSlides = [
    ['Research quality indicators', m.counts, 'Records'],
    ['Workflow execution duration', m.timings, 'Seconds']
  ];
  if (m.market) {
    chartSlides.unshift([`Verified market data (${m.market.unit})`, m.market.rows, m.market.unit]);
  }

  for (const [title, rows, unit] of chartSlides) {
    const s = slide(title);
    if (rows.length) {
      s.addChart(
        p.ChartType.bar,
        [{ name: unit, labels: rows.map(r => r[0]), values: rows.map(r => r[1]) }],
        {
          x: 0.8, y: 1.5, w: 11.6, h: 4.9, barDir: 'bar',
          showLegend: false, showValue: true, chartColors: [blue],
          catAxisLabelFontSize: 12, valAxisMinVal: 0
        }
      );
    }
  }

  for (const s of job.report.sections) textPages(s.heading, s.text, 'Evidence: ' + s.evidenceIds.join(', '));
  textPages('Limitations', job.report.limitations.join(' • ') || 'Human review required.');
  for (const e of job.aggregated) {
    textPages('Evidence appendix | ' + e.id, e.claim + '\nSource: ' + e.url + '\n' + e.notes);
  }
  return p.write({ outputType: 'nodebuffer' });
}

module.exports = { metrics, presentation };
