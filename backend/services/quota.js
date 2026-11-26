// Single-process request scheduler; provider limits remain authoritative.
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function createScheduler({now=Date.now,wait=sleep,onWait=()=>{}}={}){
 let tail=Promise.resolve(), history=[];
 function schedule(fn){const task=tail.then(async()=>{for(let attempt=0;;attempt++){
  history=history.filter(t=>now()-t<86400000);
  const minute=history.filter(t=>now()-t<60000);
  const delay=Math.max(0,minute.length>=4?minute[0]+60001-now():0,history.length>=20?history[0]+86400001-now():0);
  if(delay){onWait(delay);await wait(delay);history=history.filter(t=>now()-t<86400000);}
  history.push(now());const result=await fn();
  if(result.status!==429||attempt>=2)return result;
  let body;try{body=await result.clone().json();}catch{}
  const details=body?.error?.details||[];
  const daily=details.some(d=>(d.violations||[]).some(v=>/per.?day|daily/i.test(JSON.stringify(v))))||/per.?day|daily/i.test(body?.error?.message||'');
  const retry=Number(result.headers.get('retry-after'))||0;
  const info=details.find(d=>d.retryDelay)?.retryDelay;
  const ms=Math.max(daily?86400000:65000,retry*1000,(parseFloat(info)||0)*1000);
  onWait(ms);await wait(ms);
 }});tail=task.catch(()=>{});return task;}
 return schedule;
}
let waitingUntil=0;
const schedule=createScheduler({onWait:ms=>{waitingUntil=Date.now()+ms;}});
module.exports={createScheduler,schedule,waitingUntil:()=>waitingUntil};
