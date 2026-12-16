import {runBatch,summary} from './batch.mjs'
import {readFileSync} from 'node:fs'
import {text,save} from './library.mjs'
import {opportunities,decide,run,progress,memory} from './opportunities.mjs'
import {status,configure,refreshResearch,reconnect} from './research.mjs'
import {models,local,profile,defaults,creative,remote,cloudModels} from './writer.mjs'
import {projects,lab} from './lab.mjs'

const assets=['/opportunities.js','/lab.js','/desk.css']
const endpoints=['/desk/batch','/desk','/desk/status','/desk/refresh','/desk/token','/desk/settings','/desk/lab','/desk/profile','/opportunities']
export async function desk(req,res,route){
 if(!assets.includes(route)&&!endpoints.includes(route))return false
 function send(value,status=200,type='application/json'){
  res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
  res.end(typeof value==='string'?value:JSON.stringify(value))
  return true
 }
 try{
  const host=req.headers.host
  if(!['127.0.0.1:8765','localhost:8765'].includes(host))return send({},403)
  if(req.method==='GET'){
   if(assets.includes(route))return send(readFileSync(new URL('.'+route,import.meta.url),'utf8'),200,route.endsWith('css')?'text/css':'text/javascript')
   if(route==='/desk/batch')return send(summary()||{})
   if(route==='/desk')return send({models:await models(),creative,remote,batch:summary(),local,profile:profile(),memory:memory(),projects:projects(),research:status()})
   if(route==='/desk/status')return send({...status(),progress})
   if(route==='/opportunities')return send({...opportunities(),progress})
   return send({},404)
  }
  if(req.method!=='POST'||req.headers.origin!=='http://'+host||!req.headers['content-type']?.startsWith('application/json'))return send({},403)
  let raw=''
  req.setEncoding('utf8')
  for await(const chunk of req){raw+=chunk;if(raw.length>80000)return send({error:'Request too large'},413)}
  const data=JSON.parse(raw)
  if(route==='/desk/batch'){
   if(data.action!=='start'||!(await models()).includes(data.model))throw Error('Choose an available model.')
   if(cloudModels.includes(data.model)&&data.confirmCloud!==true)throw Error('Confirm cloud usage first.')
   const previous=summary()
   if(previous&&!previous.finished)throw Error('A batch is already running.')
   void runBatch({model:data.model}).catch(err=>console.error('Batch stopped',err.message))
   return send(summary(),202)
  }
  if(route==='/desk/settings')return send(configure(data))
  if(route==='/desk/token'||route==='/desk/refresh'){
   if(status().running||progress)throw Error('Wait for the current run to finish.')
   if(route==='/desk/token')await reconnect(data.token)
   void refreshResearch().catch(()=>console.error('Unable to save research history'))
   return send(status())
  }
  if(route==='/desk/profile'){
   const next={}
   for(const k of Object.keys(defaults)){
    if(typeof data[k]!=='string'||data[k].length>2000)throw Error('Keep each field within 2,000 characters.')
    next[k]=text(data[k])
   }
   save('editorial',next)
   return send({profile:next,memory:memory()})
  }
  if(route==='/desk/lab')return send(await lab(data))
  if(route==='/opportunities'){
   if(progress)throw Error('Wait for current discovery to finish.')
   if(data.action==='run')return send(await run(data.window,data.include===true,data.model||local,data.limit,data.fresh===true))
   return send(decide(data))
  }
  return send({},404)
 }catch(e){
  const msg=e instanceof SyntaxError?'Invalid input':e.message
  return send({error:msg.includes('ENOENT')?'Missing local data. Check the service log.':msg},400)
 }
}
