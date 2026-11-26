const { randomUUID } = require('node:crypto');
const jobs = new Map();
const choices = {
 depth: ['Standard','Detailed'],
 reportType: ['Market entry brief','Competitor landscape','Trend analysis','Proposal support brief'],
 sourcePreference: ['All trusted public sources','Government and regulators','Company reports','Industry publications'],
 intendedUse: ['Internal review','Proposal','Workshop']
};
function validate(input) {
 const errors = {};
 const data = {};
 if (!input || typeof input !== 'object' || Array.isArray(input)) return {errors:{body:'Expected a JSON object'}};
 for (const [key,min,max] of [['query',15,2000],['market',1,150],['geography',1,150],['timeframe',1,100]]) {
  const value = typeof input[key] === 'string' ? input[key].trim() : '';
  if (value.length < min || value.length > max) errors[key] = `Enter ${min}–${max} characters.`;
  else data[key] = value;
 }
 for (const [key,allowed] of Object.entries(choices)) {
  if (!allowed.includes(input[key])) errors[key] = 'Select a valid option.';
  else data[key] = input[key];
 }
 const competitors = input.competitors ?? [];
 if (!Array.isArray(competitors) || competitors.length > 50 || competitors.some(x => typeof x !== 'string' || !x.trim() || x.length > 500) || competitors.join(',').length > 500) errors.competitors = 'Provide a list of competitor names (maximum 500 characters total).';
 else data.competitors = [...new Set(competitors.map(x=>x.trim()))];
 return {errors,data};
}
function create(data) {
 const job = {jobId:randomUUID(),status:'intake',createdAt:new Date().toISOString(),request:data};
 jobs.set(job.jobId,job); return job;
}
module.exports = {validate,create,get:id=>jobs.get(id)};
