const BLOCKED_SOCIAL_HOSTS = [
  'instagram.com', 'tiktok.com', 'facebook.com', 'fb.com', 'x.com', 'twitter.com',
  'reddit.com', 'pinterest.com', 'snapchat.com', 'threads.net', 'quora.com'
];

const OFFICIAL_PATTERNS = [
  /\.gov(\.[a-z]{2})?$/i, /\.nic\.in$/i, /\.edu(\.[a-z]{2})?$/i, /\.ac\.[a-z]{2}$/i,
  /(^|\.)(worldbank\.org|imf\.org|iea\.org|oecd\.org|who\.int|un\.org|rbi\.org\.in|sebi\.gov\.in|niti\.gov\.in|npci\.org\.in|europa\.eu|bls\.gov|census\.gov|sec\.gov|statcan\.gc\.ca|ons\.gov\.uk)$/i
];

const TRUSTED_RESEARCH_PATTERNS = [
  /(^|\.)(mckinsey\.com|bcg\.com|bain\.com|deloitte\.com|pwc\.com|ey\.com|kpmg\.com|gartner\.com|statista\.com|reuters\.com|bloomberg\.com|ft\.com|economist\.com|ibef\.org|nasscom\.in|weforum\.org|nature\.com|sciencedirect\.com|ieee\.org|springer\.com|arxiv\.org|hbr\.org|brookings\.edu|spglobal\.com|moodys\.com|fitchratings\.com|ceew\.in|teriin\.org|icra\.in|crisil\.com)$/i
];

function isSocialMediaUrl(urlString) {
  try {
    const u = new URL(urlString);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (BLOCKED_SOCIAL_HOSTS.some(d => host === d || host.endsWith('.' + d))) return true;
    if ((host === 'youtube.com' || host.endsWith('.youtube.com')) && u.pathname.startsWith('/shorts')) return true;
    if ((host === 'linkedin.com' || host.endsWith('.linkedin.com')) && /^\/(posts|feed)\b/i.test(u.pathname)) return true;
    return false;
  } catch {
    return false;
  }
}

function classifySource(urlString) {
  try {
    const host = new URL(urlString).hostname.toLowerCase().replace(/^www\./, '');
    if (OFFICIAL_PATTERNS.some(p => p.test(host))) return { tier: 'official', priority: 3 };
    if (TRUSTED_RESEARCH_PATTERNS.some(p => p.test(host))) return { tier: 'trusted_research', priority: 2 };
    return { tier: 'general', priority: 1 };
  } catch {
    return { tier: 'general', priority: 1 };
  }
}

async function browse(plan, { key = process.env.FIRECRAWL_API_KEY, tavilyKey = process.env.TAVILY_API_KEY, fetchImpl = fetch } = {}) {
  if (!key && !tavilyKey) throw Error('Configure FIRECRAWL_API_KEY or TAVILY_API_KEY.');
  const sources = [], failures = [], filteredSocial = [], seen = new Set();
  let fireDisabled = !key, tavilyDisabled = !tavilyKey;

  async function search(provider, query) {
    const fire = provider === 'firecrawl';
    const limit = plan.lowQuota ? 4 : 5;
    const r = await fetchImpl(
      fire ? 'https://api.firecrawl.dev/v2/search' : 'https://api.tavily.com/search',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${fire ? key : tavilyKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(
          fire
            ? { query, limit, scrapeOptions: { formats: ['markdown'] } }
            : { query, max_results: limit, search_depth: 'basic', include_raw_content: true }
        ),
        signal: AbortSignal.timeout(45000)
      }
    );
    if (!r.ok) {
      if ([401, 402, 403, 429, 432, 433].includes(r.status)) {
        if (fire) fireDisabled = true; else tavilyDisabled = true;
      }
      throw Error(`${provider} HTTP ${r.status}`);
    }
    const b = await r.json();
    if (fire && !b.success) throw Error('Firecrawl search failed');
    return (fire ? b.data?.web : b.results) || [];
  }

  for (const task of plan.tasks) {
    for (const query of task.searchQueries.slice(0, 2)) {
      let found = false;
      const errors = [];
      for (const provider of ['firecrawl', 'tavily']) {
        if (provider === 'firecrawl' ? fireDisabled : tavilyDisabled) continue;
        try {
          const rows = await search(provider, query);
          const ranked = rows
            .map(x => {
              const text = provider === 'firecrawl' ? x.markdown : (x.raw_content || x.content);
              if (typeof x.url !== 'string' || !/^https?:\/\//i.test(x.url) || typeof text !== 'string' || !text.trim()) return null;
              if (isSocialMediaUrl(x.url)) {
                filteredSocial.push(x.url);
                return null;
              }
              const info = classifySource(x.url);
              return { x, text, tier: info.tier, priority: info.priority };
            })
            .filter(Boolean)
            .sort((a, b) => b.priority - a.priority);

          for (const item of ranked.slice(0, plan.lowQuota ? 2 : 3)) {
            found = true;
            if (seen.has(item.x.url) || (plan.lowQuota && sources.length >= 6)) continue;
            seen.add(item.x.url);
            sources.push({
              id: `S${sources.length + 1}`,
              taskId: task.taskId,
              url: item.x.url,
              title: String(item.x.title || item.x.url),
              sourceTier: item.tier,
              retrievedAt: new Date().toISOString(),
              provider,
              text: item.text.slice(0, 12000)
            });
          }
          if (found) break;
          errors.push(`${provider}: no usable non-social sources`);
        } catch (e) {
          errors.push(e.message);
        }
      }
      if (!found) failures.push({ query, error: errors.join('; ') || 'Search providers unavailable' });
    }
  }
  return { sources, failures, filteredSocial };
}

module.exports = { browse, isSocialMediaUrl, classifySource };
