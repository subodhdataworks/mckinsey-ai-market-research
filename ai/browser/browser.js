async function browse(plan,{key=process.env.FIRECRAWL_API_KEY,tavilyKey=process.env.TAVILY_API_KEY,fetchImpl=fetch}={}){
 if(!key&&!tavilyKey) throw Error('Configure FIRECRAWL_API_KEY or TAVILY_API_KEY.');
 const sources=[],failures=[],seen=new Set();let fireDisabled=!key,tavilyDisabled=!tavilyKey;
 async function search(provider,query){
 const fire=provider==='firecrawl';const r=await fetchImpl(fire?'https://api.firecrawl.dev/v2/search':'https://api.tavily.com/search',{method:'POST',headers:{Authorization:`Bearer ${fire?key:tavilyKey}`,'Content-Type':'application/json'},body:JSON.stringify(fire?{query,limit:plan.lowQuota?2:3,scrapeOptions:{formats:['markdown']}}:{query,max_results:plan.lowQuota?2:3,search_depth:'basic',include_raw_content:true}),signal:AbortSignal.timeout(45000)});
 if(!r.ok){if([401,402,403,429,432,433].includes(r.status)){if(fire)fireDisabled=true;else tavilyDisabled=true;}throw Error(`${provider} HTTP ${r.status}`);}
 const b=await r.json();if(fire&&!b.success)throw Error('Firecrawl search failed');return (fire?b.data?.web:b.results)||[];
 }
 for(const task of plan.tasks)for(const query of task.searchQueries.slice(0,2)){
 let found=false;const errors=[];
 for(const provider of ['firecrawl','tavily']){if(provider==='firecrawl'?fireDisabled:tavilyDisabled)continue;
 try{const rows=await search(provider,query);for(const x of rows.slice(0,plan.lowQuota?2:3)){const text=provider==='firecrawl'?x.markdown:(x.raw_content||x.content);if(typeof x.url!=='string'||!/^https?:\/\//i.test(x.url)||typeof text!=='string'||!text.trim())continue;found=true;if(seen.has(x.url)||(plan.lowQuota&&sources.length>=6))continue;seen.add(x.url);sources.push({id:`S${sources.length+1}`,taskId:task.taskId,url:x.url,title:String(x.title||x.url),retrievedAt:new Date().toISOString(),provider,text:text.slice(0,12000)});}if(found)break;errors.push(`${provider}: no usable sources`);}catch(e){errors.push(e.message);}}
 if(!found)failures.push({query,error:errors.join('; ')||'Search providers unavailable'});
 }return {sources,failures};
}module.exports={browse};
