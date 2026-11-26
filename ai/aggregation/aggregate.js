function aggregate(evidence,sources){return evidence.filter(e=>e.status==='quote_matched').map(e=>({...e,url:sources.find(s=>s.id===e.sourceId).url}));}module.exports={aggregate};
