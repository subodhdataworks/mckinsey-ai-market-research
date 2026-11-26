function aggregate(evidence, sources) {
  return evidence
    .filter(e => e.status === 'quote_matched')
    .map(e => {
      const s = sources.find(src => src.id === e.sourceId);
      return {
        ...e,
        url: s?.url || '',
        sourceTitle: s?.title || s?.url || '',
        sourceTier: e.sourceTier || s?.sourceTier || 'general'
      };
    });
}
module.exports = { aggregate };
