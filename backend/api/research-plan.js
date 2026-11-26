const jobs=require('../services/research-jobs');
const {json}=require('./research-jobs');
const {plan}=require('../../ai/planner/planner');
async function handle(req,res,id,planner=plan){
 if(req.method!=='POST') return json(res,405,{error:'Method not allowed'},{Allow:'POST'});
 req.resume();
 const job=jobs.get(id);
 if(!job) return json(res,404,{error:'Research job not found'});
 if(job.plan) return json(res,200,job);
 if(job.status==='planning') return json(res,409,{error:'Planning already in progress'});
 job.status='planning';
 try{job.plan=await planner(job.request);job.status='plan_ready';return json(res,200,job);}
 catch(e){job.status='intake';return json(res,e.status||502,{error:e.status?e.message:'AI returned an invalid research plan. Please retry.'});}
}
module.exports={handle};
