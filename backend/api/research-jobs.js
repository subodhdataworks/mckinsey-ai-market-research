const jobs = require('../services/research-jobs');
function json(res,status,data,headers={}) {res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(data));}
async function handle(req,res,pathname) {
 const collection = pathname === '/api/research-jobs';
 const method = collection ? 'POST' : 'GET';
 if (req.method !== method) return json(res,405,{error:'Method not allowed'},{Allow:method});
 if (!collection) {
  const job = jobs.get(pathname.slice('/api/research-jobs/'.length));
  return job ? json(res,200,job) : json(res,404,{error:'Research job not found'});
 }
 if ((req.headers['content-type']||'').split(';')[0].trim().toLowerCase() !== 'application/json') {req.resume();return json(res,415,{error:'Content-Type must be application/json'});}
 let size=0; const chunks=[]; let oversized=false;
 for await (const chunk of req) {size+=chunk.length;if(size>16384) oversized=true;else if(!oversized) chunks.push(chunk);}
 if(oversized) return json(res,413,{error:'Request exceeds 16 KB'});
 let input;try {input=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return json(res,400,{error:'Invalid JSON'});}
 const {errors,data}=jobs.validate(input);
 if(Object.keys(errors).length) return json(res,400,{error:'Invalid research request',details:errors});
 const job=jobs.create(data);
 return json(res,201,job,{Location:`/api/research-jobs/${job.jobId}`});
}
module.exports={handle,json};
