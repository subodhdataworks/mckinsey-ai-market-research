const {generateJSON}=require('../../backend/services/gemini');
const {buildPrompt}=require('./prompt');
function validatePlan(p){
 const str=x=>typeof x==='string'&&x.trim().length>0&&x.length<=1000;
 const list=x=>Array.isArray(x)&&x.length>=1&&x.length<=12&&x.every(str);
 if(!p||!str(p.objective)||!Array.isArray(p.tasks)||p.tasks.length<2||p.tasks.length>10||!p.tasks.every(t=>t&&str(t.question)&&list(t.searchQueries)&&list(t.sourceCategories)&&list(t.evidenceTypes))||!list(p.validationRules)||!list(p.reportSections)) throw new Error('Invalid research plan returned by AI.');
 return {objective:p.objective,tasks:p.tasks.map(({question,searchQueries,sourceCategories,evidenceTypes},i)=>({taskId:i+1,question,searchQueries,sourceCategories,evidenceTypes})),validationRules:p.validationRules,reportSections:p.reportSections};
}
async function plan(request,generate=generateJSON){const p=validatePlan(await generate(buildPrompt(request))); if(request.depth==='Standard'){p.tasks=p.tasks.slice(0,2);p.tasks.forEach((t,i)=>t.searchQueries=t.searchQueries.slice(0,i===0?2:1));p.lowQuota=true;} return p;}
module.exports={plan,validatePlan};
