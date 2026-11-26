let activeJob=null;
const form = document.getElementById('research-form');
const preview = document.getElementById('preview');
const summary = document.getElementById('request-summary');
const error = document.getElementById('error');

const timeframe = form.elements.timeframe;
const custom = form.elements.customTimeframe;
function updateTimeframe() {
  const enabled = timeframe.value === 'Custom';
  document.getElementById('custom-wrap').hidden = !enabled;
  custom.required = enabled;
  custom.disabled = !enabled;
}
function invalidatePreview() { activeJob=null; clearReport(); document.getElementById("plan-output").replaceChildren(); document.getElementById("plan-status").textContent=""; preview.hidden = true; summary.replaceChildren(); error.textContent = ''; updateNetwork('intake'); }
form.addEventListener('input', invalidatePreview);
timeframe.addEventListener('change', updateTimeframe);
form.addEventListener('reset', () => { invalidatePreview(); setTimeout(updateTimeframe, 0); });
const SAMPLE_EXAMPLES = [
  {query:'What are the key growth drivers for EV charging stations in India?',market:'Electric vehicles',geography:'India',timeframe:'Last 3 years',competitors:'Tata Power, ChargeZone',depth:'Standard',reportType:'Market entry brief',sourcePreference:'Government and regulators',intendedUse:'Internal review'},
  {query:'How has UPI adoption impacted digital payments growth in India?',market:'Digital payments',geography:'India',timeframe:'Last 3 years',competitors:'PhonePe, Google Pay',depth:'Standard',reportType:'Trend analysis',sourcePreference:'Government and regulators',intendedUse:'Internal review'},
  {query:'What are the main market trends in rooftop solar adoption in India?',market:'Renewable energy',geography:'India',timeframe:'Last 3 years',competitors:'Tata Power Solar, Adani Solar',depth:'Standard',reportType:'Market entry brief',sourcePreference:'All trusted public sources',intendedUse:'Internal review'}
];
let sampleIndex = 0;
document.getElementById('sample').addEventListener('click', () => {
  const example = SAMPLE_EXAMPLES[sampleIndex % SAMPLE_EXAMPLES.length];
  sampleIndex = (sampleIndex + 1) % SAMPLE_EXAMPLES.length;
  for (const [key,value] of Object.entries(example)) form.elements[key].value = value;
  updateTimeframe(); invalidatePreview();
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  for (const key of Object.keys(values)) values[key] = values[key].trim();
  if (values.query.length < 15 || !values.market || !values.geography || !values.timeframe || (values.timeframe === 'Custom' && !values.customTimeframe)) {
    error.textContent = 'Enter a meaningful question (at least 15 characters) and complete the required scope fields.'; return;
  }
  const request = {query:values.query,market:values.market,geography:values.geography,timeframe:values.timeframe === 'Custom' ? values.customTimeframe : values.timeframe,competitors:[...new Set(values.competitors.split(',').map(x=>x.trim()).filter(Boolean))],depth:values.depth,reportType:values.reportType,sourcePreference:values.sourcePreference,intendedUse:values.intendedUse};
  const button = form.querySelector('button[type=submit]');
  const controls = [...form.elements, document.getElementById('sample')].filter(el=>!el.disabled);
  controls.forEach(el=>el.disabled=true);
  button.textContent='Submitting…'; error.textContent=''; preview.hidden=true;
  try {
    const response=await fetch('/api/research-jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
    const result=await response.json();
    if(!response.ok) throw new Error(result.error + (result.details ? ': '+Object.values(result.details).join(' ') : ''));
    clearReport(); activeJob=result.jobId; document.getElementById("plan-output").replaceChildren(); document.getElementById("plan-status").textContent="";
    summary.replaceChildren(); for(const [label,key] of [['Research question','query'],['Market','market'],['Geography','geography'],['Timeframe','timeframe'],['Depth','depth'],['Deliverable','reportType'],['Sources','sourcePreference'],['Intended use','intendedUse'],['Competitors','competitors']]) { const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=Array.isArray(result.request[key])?result.request[key].join(', ')||'Not specified':result.request[key];summary.append(dt,dd); } updateNetwork('intake');
    document.getElementById('job-status').textContent=`Research request accepted. Job ID: ${result.jobId} | Status: ${result.status}`;
    preview.hidden=false; preview.scrollIntoView({block:'nearest'});
  } catch(err) {error.textContent=err.message || 'Unable to submit request.';}
  finally {controls.forEach(el=>el.disabled=false);updateTimeframe();button.textContent='Start research request →';}
});
updateTimeframe();
fetch('/api/health').then(response => { if (!response.ok) throw new Error('Unavailable'); return response.json(); }).then(data => { document.getElementById('health').textContent = data.status === 'ok' ? '● Backend connected' : 'Backend unavailable'; }).catch(() => { document.getElementById('health').textContent = 'Backend unavailable'; });

const planButton=document.getElementById('generate-plan');
planButton.addEventListener('click',async()=>{
 const id=activeJob;if(!id)return;
 const status=document.getElementById('plan-status'),out=document.getElementById('plan-output');
 updateNetwork('planning');planButton.disabled=true;status.textContent='Generating research plan…';out.replaceChildren();
 try{
 const response=await fetch('/api/research-jobs/'+encodeURIComponent(id)+'/plan',{method:'POST'});
 const job=await response.json();if(!response.ok)throw Error(job.error);
 if(activeJob!==id)return;
 const add=(tag,text,parent=out)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
 const list=(title,items)=>{add('h3',title);const ul=add('ul','');items.forEach(x=>add('li',x,ul));};
 add('h2','Research plan');add('p',job.plan.objective);
 job.plan.tasks.forEach(t=>{add('h3',t.taskId+'. '+t.question);list('Search queries',t.searchQueries);list('Source categories',t.sourceCategories);list('Evidence types',t.evidenceTypes);});
 list('Validation rules',job.plan.validationRules);list('Report sections',job.plan.reportSections);
 updateNetwork('plan_ready');status.textContent='Plan ready for review. Web browsing has not started.'; document.getElementById('run-research').hidden=false;
 document.getElementById('job-status').textContent='Job ID: '+id+' | Status: '+job.status;
 }catch(e){if(activeJob===id){updateNetwork('intake');status.textContent=e.message||'Planning failed.';}}
 finally{planButton.disabled=false;}
});
let reportText='';
function clearReport(){document.getElementById('run-research').hidden=true;document.getElementById('export-report').hidden=true;document.getElementById('export-pptx').hidden=true;document.getElementById('report-output').replaceChildren();document.getElementById('run-status').textContent='';reportText='';}
document.getElementById('run-research').addEventListener('click',async()=>{const id=activeJob;if(!id)return;const btn=document.getElementById('run-research'),status=document.getElementById('run-status'),out=document.getElementById('report-output');btn.disabled=true;planButton.disabled=true;const locked=[...form.elements,document.getElementById('sample')].filter(e=>!e.disabled);locked.forEach(e=>e.disabled=true);status.textContent='Research running…';const timer=setInterval(async()=>{try{const r=await fetch(`/api/research-jobs/${id}/result`);const j=await r.json();if(activeJob===id&&r.ok&&btn.disabled){updateNetwork(j.status,j);status.textContent=j.quotaWaitingUntil>Date.now()?`API quota cooldown · automatic retry in ${Math.ceil((j.quotaWaitingUntil-Date.now())/60_000)} min · keep server running`:stageLabel(j.status);}}catch{}},1500);try{const r=await fetch(`/api/research-jobs/${id}/run`,{method:'POST'});const j=await r.json();if(activeJob!==id)return;if(!r.ok||j.status==='failed'){updateNetwork('failed',j);throw Error(j.error||'Research failed');}updateNetwork(j.status,j);renderReportOutput(j,out);status.textContent='Research draft ready for review.';document.getElementById('export-report').hidden=false;document.getElementById('export-pptx').hidden=false;}catch(e){if(activeJob===id){if(document.getElementById('network').dataset.stage!=='failed')updateNetwork('failed');status.textContent=e.message;}}finally{clearInterval(timer);btn.disabled=false;planButton.disabled=false;locked.forEach(e=>e.disabled=false);updateTimeframe();}});
document.getElementById('export-report').addEventListener('click',()=>window.print());
document.getElementById('export-pptx').addEventListener('click',async()=>{const b=document.getElementById('export-pptx');b.disabled=true;try{const r=await fetch(`/api/research-jobs/${encodeURIComponent(activeJob)}/pptx`);if(!r.ok)throw Error((await r.json()).error);const u=URL.createObjectURL(await r.blob());const a=document.createElement('a');a.href=u;a.download='research-brief.pptx';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}catch(e){document.getElementById('run-status').textContent=e.message;}finally{b.disabled=false;}});
function formatDuration(ms){if(typeof ms!=='number'||!Number.isFinite(ms))return '0 ms';return ms<1000?`${ms.toFixed(ms<10?2:0)} ms`:`${(ms/1000).toFixed(2)} s`;}
function renderReportOutput(j,out){
  out.replaceChildren();
  const cover=document.createElement('section');cover.className='report-cover';
  const kicker=document.createElement('p');kicker.textContent='MARKET RESEARCH  /  STRATEGY BRIEF';
  const heading=document.createElement('h2');heading.textContent=j.report.title;
  const meta=document.createElement('p');meta.textContent=[j.request.market,j.request.geography,j.request.timeframe,`Depth: ${j.request.depth}`].join(' | ');
  cover.append(kicker,heading,meta);out.append(cover);
  reportText=j.report.title+'\n\n';
  renderCharts(j,out);
  const disclaimer=document.createElement('p');disclaimer.className='muted';disclaimer.textContent='Draft — human review required. Country-specific and global figures are separated where reported.';out.append(disclaimer);
  for(const s of j.report.sections){
    const sec=document.createElement('section');sec.className='report-section';
    const h=document.createElement('h3');h.textContent=s.heading;
    const p=document.createElement('p');p.textContent=s.text+' ['+s.evidenceIds.join(', ')+']';
    sec.append(h,p);out.append(sec);
    reportText+=s.heading+'\n'+p.textContent+'\n\n';
  }
  const appSec=document.createElement('section');appSec.className='report-section';
  const appH=document.createElement('h3');appH.textContent='Evidence appendix';appSec.append(appH);
  for(const e of j.aggregated){
    const item=document.createElement('div');item.className='evidence-item';
    const claim=document.createElement('p');claim.textContent=`${e.id}: ${e.claim}`;
    const quote=document.createElement('p');quote.textContent=`Quote: "${e.quote}"`;
    const metaLine=document.createElement('p');metaLine.className='evidence-meta';
    const tags=[e.sourceTier?`Source tier: ${e.sourceTier}`:'',e.geoScope&&e.geoScope!=='unspecified'?`Scope: ${e.geoScope}`:'',e.timeframeStatus?`Timeframe: ${e.timeframeStatus}`:'',e.originalSource?`Original source: ${e.originalSource}`:''].filter(Boolean).join(' · ');
    metaLine.textContent=`URL: ${e.url}${tags?' | '+tags:''}\n${e.notes}`;
    item.append(claim,quote,metaLine);appSec.append(item);
    reportText+=`${e.id}: ${e.claim}\nQuote: ${e.quote}\nSource: ${e.url}\n${e.notes}\n\n`;
  }
  out.append(appSec);
  const limSec=document.createElement('section');limSec.className='report-section';
  const limH=document.createElement('h3');limH.textContent='Limitations & execution summary';limSec.append(limH);
  for(const x of j.report.limitations){const p=document.createElement('p');p.textContent='• '+x;limSec.append(p);reportText+=x+'\n';}
  const summaryP=document.createElement('p');summaryP.className='evidence-meta';
  const stageStr=j.logs.map(l=>`${l.stage}: ${l.status} (${formatDuration(l.ms)}${typeof l.count==='number'?', '+l.count+' items':''})`).join(' | ');
  summaryP.textContent=`Sources: ${j.sources.length}; matched evidence: ${j.aggregated.length}; social filtered: ${j.filteredSocialCount||0}; failed searches: ${j.searchFailures.length}; failed extractions: ${j.extractionFailures.length}; total duration: ${formatDuration(j.durationMs)}\nStages: ${stageStr}`;
  limSec.append(summaryP);out.append(limSec);
}
function renderCharts(j,out){
  const wrap=document.createElement('div');wrap.className='report-charts';
  function chart(title,rows,formatVal,note=''){
    const section=document.createElement('section');section.className='report-chart';
    const h=document.createElement('h3');h.textContent=title;section.append(h);
    const max=Math.max(0.001,...rows.map(r=>Math.abs(r[1])));
    for(const [label,value] of rows){
      const row=document.createElement('div');row.className='chart-row';
      const t=document.createElement('span');t.textContent=label+' — '+formatVal(value);
      const bar=document.createElement('div');bar.className='chart-track';
      const fill=document.createElement('div');fill.style.width=Math.max(value>0?4:0,Math.min(100,100*Math.abs(value)/max))+'%';
      bar.append(fill);row.append(t,bar);section.append(row);
    }
    if(note){const n=document.createElement('p');n.className='chart-note';n.textContent=note;section.append(n);}
    wrap.append(section);
  }
  const verifiedMetrics=(j.aggregated||[]).filter(e=>e.metric&&typeof e.metric.value==='number'&&Number.isFinite(e.metric.value));
  if(verifiedMetrics.length){
    const byUnit=new Map();
    for(const e of verifiedMetrics){const u=e.metric.unit||'value';if(!byUnit.has(u))byUnit.set(u,[]);byUnit.get(u).push(e);}
    const [topUnit,items]=[...byUnit.entries()].sort((a,b)=>b[1].length-a[1].length)[0];
    chart(`Verified market data (${topUnit})`,items.slice(0,6).map(e=>[[e.metric.label,e.metric.year?`(${e.metric.year})`:'',e.geoScope&&e.geoScope!=='unspecified'?`[${e.geoScope}]`:'',`[${e.id}]`].filter(Boolean).join(' '),e.metric.value]),v=>`${v} ${topUnit}`,'Plotted strictly from quote-verified evidence records.');
  }
  const officialCount=(j.sources||[]).filter(s=>s.sourceTier==='official'||s.sourceTier==='trusted_research').length;
  chart('Research quality indicators',[['Trusted/official sources',officialCount],['Total sources',j.sources.length],['Matched evidence',j.aggregated.length],['Failed searches',j.searchFailures.length]],v=>String(v));
  chart('Workflow execution timing',j.logs.map(l=>[l.stage+(typeof l.count==='number'?` (${l.count})`:''),l.ms]),v=>formatDuration(v),'Exact stage execution times recorded by the backend.');
  chart('Evidence references by section',j.report.sections.map(s=>[s.heading,new Set(s.evidenceIds).size]),v=>`${v} refs`);
  out.append(wrap);
}


const stages=['intake','planning','browsing','extraction','validation','aggregation','report_generation'];
const labels=['Intake','Planning','Browsing','Extraction','Validation','Aggregation','Report'];
function stageLabel(stage){return ({plan_ready:'Plan ready · awaiting approval',review:'Draft ready for human review',failed:'Research failed'})[stage]||labels[stages.indexOf(stage)]||stage;}
function updateNetwork(stage,job={}){
 const network=document.getElementById('network');const previous=network.dataset.stage;network.dataset.stage=stage;
 const index=stage==='review'?7:stage==='plan_ready'?1:stages.indexOf(stage);
 const completed=new Set((job.logs||[]).filter(l=>l.status==='ok').map(l=>l.stage));
 const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 300 260');svg.setAttribute('aria-hidden','true');
 const pts=stages.map((_,i)=>[150+100*Math.sin(i*2*Math.PI/7),130-100*Math.cos(i*2*Math.PI/7)]);
 function shape(tag,attrs){const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);svg.append(el);return el;}
 pts.forEach(([x,y],i)=>{const [nx,ny]=pts[(i+1)%7];shape('line',{x1:x,y1:y,x2:nx,y2:ny,class:'web-edge'});shape('line',{x1:150,y1:130,x2:x,y2:y,class:'web-edge '+(i===index&&stage!=='plan_ready'&&stage!=='intake'?'flow':'')});});
 shape('circle',{cx:150,cy:130,r:25,class:'hub'});shape('text',{x:150,y:134,class:'hub-text'}).textContent='Research';
 pts.forEach(([x,y],i)=>{const state=completed.has(stages[i])||i<index||stage==='review'||(stage==='plan_ready'&&i===1)?'done':i===index?'active':'waiting';shape('circle',{cx:x,cy:y,r:10,class:'node '+state});shape('text',{x,y:y+23,class:'node-label'}).textContent=labels[i];});
 if(previous!==stage||!network.firstChild)network.replaceChildren(svg);document.getElementById('network-status').textContent=stageLabel(stage);document.getElementById('network-counts').textContent=[Array.isArray(job.sources)?job.sources.length+' sources collected':'',Array.isArray(job.aggregated)?job.aggregated.length+' matched evidence records':''].filter(Boolean).join(' · ');
 document.querySelectorAll('.pipeline li').forEach((li,i)=>{li.classList.toggle('current',i===index);li.classList.toggle('done',i<index||completed.has(stages[i]));});
}
updateNetwork('intake');
