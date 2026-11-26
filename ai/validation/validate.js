const { isSocialMediaUrl } = require('../browser/browser');

const STOPWORDS = new Set([
  'that', 'this', 'with', 'from', 'have', 'were', 'been', 'will', 'would', 'could', 'should',
  'their', 'there', 'about', 'which', 'while', 'where', 'when', 'what', 'into', 'over', 'more',
  'than', 'also', 'such', 'they', 'them', 'these', 'those', 'very', 'only', 'some', 'most',
  'other', 'between', 'under', 'after', 'before', 'during', 'through', 'across', 'including'
]);

function parseTimeframeBounds(timeframe, now = new Date()) {
  const currentYear = now.getUTCFullYear();
  if (!timeframe || typeof timeframe !== 'string') return null;
  const tf = timeframe.trim();
  if (/last\s+12\s+months/i.test(tf)) return { minYear: currentYear - 1, maxYear: currentYear };
  if (/last\s+3\s+years/i.test(tf)) return { minYear: currentYear - 3, maxYear: currentYear };
  if (/last\s+5\s+years/i.test(tf)) return { minYear: currentYear - 5, maxYear: currentYear };
  const years = [...tf.matchAll(/\b(19\d{2}|20\d{2})\b/g)].map(m => Number(m[1]));
  if (years.length >= 2) return { minYear: Math.min(...years), maxYear: Math.max(...years) };
  if (years.length === 1) return { minYear: years[0], maxYear: currentYear };
  return null;
}

function extractYear(dateStr, quote) {
  const m = String(dateStr || '').match(/\b(19\d{2}|20\d{2})\b/);
  if (m) return Number(m[1]);
  const qm = String(quote || '').match(/\b(20\d{2})\b/);
  return qm ? Number(qm[1]) : null;
}

function extractStatNumbers(text) {
  return [...String(text || '').matchAll(/\b\d+(?:,\d{3})*(?:\.\d+)?%?/g)]
    .map(m => m[0].replace(/,/g, '').replace(/%$/, ''))
    .filter(n => !/^(19\d{2}|20\d{2})$/.test(n));
}

function meaningfulTokens(text) {
  return [...new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 4 && !STOPWORDS.has(w))
  )];
}

function claimSupportedByQuote(claim, quote) {
  if (!claim || typeof claim !== 'string') return { ok: true };
  const claimNums = extractStatNumbers(claim);
  if (claimNums.length > 0) {
    const normalizedQuote = String(quote || '').replace(/,/g, '');
    const matchedNum = claimNums.some(n => normalizedQuote.includes(n));
    if (!matchedNum) return { ok: false, reason: 'Claim contains numerical statistic not present in quote' };
  }
  const cTokens = meaningfulTokens(claim);
  if (cTokens.length >= 4) {
    const qLower = String(quote || '').toLowerCase();
    const overlap = cTokens.filter(t => qLower.includes(t) || qLower.includes(t.slice(0, 5)));
    if (overlap.length === 0) return { ok: false, reason: 'Quote does not appear to support associated claim' };
  }
  return { ok: true };
}

function verifyMetricInQuote(metric, quote) {
  if (!metric || typeof metric.value !== 'number' || !Number.isFinite(metric.value)) return null;
  const normalizedQuote = String(quote || '').replace(/,/g, '');
  const raw = String(metric.value);
  if (normalizedQuote.includes(raw) || normalizedQuote.includes(String(Math.round(metric.value)))) {
    return metric;
  }
  return null;
}

function validate(evidence, sources, request = {}) {
  const seen = new Set();
  const bounds = parseTimeframeBounds(request?.timeframe);

  return evidence.map(e => {
    const s = sources.find(x => x.id === e.sourceId);
    const duplicate = seen.has(e.quote);
    seen.add(e.quote);

    const socialBlocked = !!(s?.url && isSocialMediaUrl(s.url));
    const quoteInSource = !!s && typeof e.quote === 'string' && s.text.includes(e.quote);
    const claimCheck = quoteInSource ? claimSupportedByQuote(e.claim, e.quote) : { ok: false, reason: 'Source quote missing' };
    const supported = quoteInSource && !duplicate && !socialBlocked && claimCheck.ok;

    const year = extractYear(e.date, e.quote);
    let timeframeStatus = 'undated';
    if (year !== null) {
      if (!bounds) timeframeStatus = 'dated';
      else if (year >= bounds.minYear && year <= bounds.maxYear + 5) timeframeStatus = year <= bounds.maxYear ? 'within_timeframe' : 'forecast_horizon';
      else timeframeStatus = 'outside_timeframe';
    }

    const verifiedMetric = supported ? verifyMetricInQuote(e.metric, e.quote) : null;
    const flags = [];
    if (timeframeStatus === 'outside_timeframe') flags.push(`Date (${year}) outside selected timeframe (${request.timeframe})`);
    if (timeframeStatus === 'undated') flags.push('Publication date not explicitly stated');
    if (e.geoScope === 'global' && request?.geography && !/global/i.test(request.geography)) {
      flags.push(`Global statistic (separate from ${request.geography} country-specific data)`);
    }
    if ((e.claimType === 'salary_or_growth' || e.claimType === 'forecast') && !e.originalSource && (s?.sourceTier || 'general') === 'general') {
      flags.push('Verify original primary source for salary/growth projection');
    }

    const reason = socialBlocked
      ? 'Rejected: social media cannot be used as primary statistical evidence'
      : duplicate
        ? 'Duplicate quote'
        : !quoteInSource
          ? 'Source quote missing'
          : !claimCheck.ok
            ? `Rejected: ${claimCheck.reason}`
            : 'Exact quote matched and claim-quote consistency checked' + (flags.length ? '; ' + flags.join('; ') : '') + '. Human review required.';

    return {
      ...e,
      metric: verifiedMetric,
      sourceTier: s?.sourceTier || 'general',
      timeframeStatus,
      verifiedYear: year,
      status: supported ? 'quote_matched' : 'rejected',
      reviewRequired: true,
      notes: reason
    };
  });
}

module.exports = { validate, parseTimeframeBounds };
