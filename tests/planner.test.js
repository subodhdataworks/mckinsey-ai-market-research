const test=require('node:test');const assert=require('node:assert/strict');
const {plan,validatePlan}=require('../ai/planner/planner');
const jobs=require('../backend/services/research-jobs');const {handle}=require('../backend/api/research-plan');
const task={question:'Research demand',searchQueries:['demand India'],sourceCategories:['government'],evidenceTypes:['statistics']};
const fixture={objective:'Assess market',tasks:[task,{...task,question:'Research supply'}],validationRules:['Check date'],reportSections:['Summary']};
test('planner uses request dynamically',async()=>{const p=await plan({query:'Unique solar query'},async prompt=>{assert.match(prompt,/Unique solar query/);return fixture;});assert.equal(p.tasks[1].taskId,2);});
test('rejects missing tasks',()=>assert.throws(()=>validatePlan({...fixture,tasks:[]})));
test('rejects invalid search queries',()=>assert.throws(()=>validatePlan({...fixture,tasks:[task,{...task,searchQueries:[123]}]})));
function call(id,planner,method='POST'){let code,body;return handle({method,resume(){}},{writeHead(c){code=c;},end(s){body=JSON.parse(s);}},id,planner).then(()=>({code,body}));}
test('plan API stores and reuses plan',async()=>{const j=jobs.create({query:'test'});const r=await call(j.jobId,async()=>validatePlan(fixture));assert.equal(r.code,200);assert.equal(j.status,'plan_ready');assert.equal((await call(j.jobId,()=>{throw Error('not called');})).code,200);});
test('plan API missing job',async()=>assert.equal((await call('missing')).code,404));
test('plan API failure permits retry',async()=>{const j=jobs.create({});assert.equal((await call(j.jobId,async()=>{throw Error('bad');})).code,502);assert.equal(j.status,'intake');});
test('plan API wrong method',async()=>assert.equal((await call('missing',null,'GET')).code,405));
test('plan API prevents concurrent calls',async()=>{const j=jobs.create({});j.status='planning';assert.equal((await call(j.jobId)).code,409);});
