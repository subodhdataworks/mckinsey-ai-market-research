class GeminiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
async function generateJSON(prompt,{env=process.env, fetchImpl=globalThis.fetch}={}) {
  const key = env.GEMINI_API_KEY?.trim();
  const model = env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  if (!key) throw new GeminiError(503,'Set GEMINI_API_KEY in .env and restart the server.');
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw new GeminiError(503,'Invalid GEMINI_MODEL configuration.');
  let response;
  const makeRequest = (m) => () => fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json'}}),
      signal:AbortSignal.timeout(60000)
    });
  const callModel = (m) => fetchImpl===globalThis.fetch ? require('./quota').schedule(makeRequest(m)) : makeRequest(m)();
  try {
    response = await callModel(model);
    if (fetchImpl===globalThis.fetch && (response.status===503 || response.status===404)) {
      for (const fallback of ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3-flash-preview']) {
        if (fallback === model) continue;
        response = await callModel(fallback);
        if (response.ok) break;
      }
    }
  } catch (e) { throw new GeminiError(e.name==='TimeoutError'||e.name==='AbortError'?504:502,'Gemini request timed out or could not connect.'); }
  if (!response.ok) {
    if ([401,403,400].includes(response.status)) throw new GeminiError(502,'Gemini rejected the request. Check API key, permissions and model.');
    if (response.status===429) throw new GeminiError(429,'Gemini quota or rate limit reached.');
    if (response.status===404) throw new GeminiError(502,'Gemini model unavailable. Set GEMINI_MODEL to an available model.');
    throw new GeminiError(502,'Gemini service returned an error.');
  }
  try {
    const data=await response.json();
    const parts=data.candidates?.[0]?.content?.parts || [];
    const output=JSON.parse(parts.filter(p=>!p.thought).map(p=>p.text||'').join(''));
    return output;
  } catch { throw new GeminiError(502,'Gemini returned an invalid or blocked response.'); }
}
async function checkConnection(options={}) {
 const output=await generateJSON('Return a JSON object with exactly one field: status, with value ok. This is a connectivity test.',options);
 if(output?.status!=='ok') throw new GeminiError(502,'Gemini returned an invalid or blocked response.');
 return {status:'connected',model:(options.env||process.env).GEMINI_MODEL?.trim()||'gemini-3.5-flash-lite',response:{status:'ok'}};
}
module.exports={checkConnection,generateJSON,GeminiError};
