const fs=require('node:fs');const path=require('node:path');const dir=path.resolve(__dirname,'../../data/jobs');
function save(job){fs.mkdirSync(dir,{recursive:true});const file=path.join(dir,job.jobId+'.json');fs.writeFileSync(file+'.tmp',JSON.stringify(job,null,2));fs.renameSync(file+'.tmp',file);}
function get(id){if(!/^[a-f0-9-]{36}$/i.test(id))return;try{return JSON.parse(fs.readFileSync(path.join(dir,id+'.json'),'utf8'));}catch{return undefined;}}
module.exports={save,get};
