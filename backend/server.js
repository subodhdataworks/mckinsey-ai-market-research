const {loadEnvFile} = require('node:process');
if (require.main === module) {
  try { loadEnvFile(require('node:path').join(__dirname,'..','.env')); }
  catch(e) { if(e.code !== 'ENOENT') throw e; }
}
const researchPlan = require('./api/research-plan');
const gemini = require('./api/gemini');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const researchJobs = require('./api/research-jobs');
const frontend = path.join(__dirname, '..', 'frontend');
const routes = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8']
};
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const workflowRoute=/^\/api\/research-jobs\/([^/]+)\/(run|result|pptx)$/.exec(url.pathname);
  if(workflowRoute) return require('./api/workflow').handle(req,res,workflowRoute[1],workflowRoute[2]);
  const planRoute = /^\/api\/research-jobs\/([^/]+)\/plan$/.exec(url.pathname);
  if (planRoute) return researchPlan.handle(req,res,planRoute[1]);
  if (url.pathname === '/api/gemini/test') return gemini.handle(req,res);
  if (url.pathname === '/api/research-jobs' || /^\/api\/research-jobs\/[^/]+$/.test(url.pathname)) {
    try { return await researchJobs.handle(req,res,url.pathname); }
    catch (error) { console.error('Research API error:',error.message); if (!res.headersSent) researchJobs.json(res,500,{error:'Server error'}); else res.end(); return; }
  }
  if (req.method !== 'GET') { res.writeHead(405, {Allow:'GET'}); return res.end('Method not allowed'); }
  if (url.pathname === '/api/health') {
    res.writeHead(200, {'Content-Type':'application/json'});
    return res.end(JSON.stringify({status:'ok'}));
  }
  const route = routes[url.pathname];
  if (!route || !Object.hasOwn(routes, url.pathname)) { res.writeHead(404); return res.end('Not found'); }
  try {
    const content = await fs.readFile(path.join(frontend, route[0]));
    res.writeHead(200, {'Content-Type':route[1]});
    res.end(content);
  } catch { res.writeHead(500); res.end('Server error'); }
});
if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  server.listen(port, () => console.log(`Server running at http://localhost:${port}`));
}
module.exports = server;
