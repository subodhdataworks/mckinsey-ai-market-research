const {checkConnection,GeminiError}=require('../services/gemini');
const {json}=require('./research-jobs');
async function handle(req,res,check=checkConnection) {
  if(req.method!=='POST') return json(res,405,{error:'Method not allowed'},{Allow:'POST'});
  // Local development diagnostic only. Never enable on a public deployment.
  const ip=req.socket.remoteAddress;
  if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(ip) || process.env.ENABLE_GEMINI_TEST!=='true' || process.env.NODE_ENV==='production') return json(res,403,{error:'Local Gemini diagnostic is disabled.'});
  const origin=req.headers.origin;
  if(origin && origin!==`http://${req.headers.host}`) return json(res,403,{error:'Origin not allowed'});
  req.resume();
  try {return json(res,200,await check());}
  catch(e){return json(res,e instanceof GeminiError?e.status:500,{error:e instanceof GeminiError?e.message:'Server error'});}
}
module.exports={handle};
