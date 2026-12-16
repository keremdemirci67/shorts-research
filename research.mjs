import {readFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {collectMarketAccount} from './reels-research.mjs'
import {dir,root,read,save,atomic,now,age} from './library.mjs'
import {motion} from './motion.mjs'
import {run} from './opportunities.mjs'
import {topics} from './market-topics.mjs'

let running=null
const history=()=>read('research-runs',[])
const settings=()=>read('schedule',{hours:12,discover:true})
export function status(){
 const runs=history(),prefs=settings(),last=runs[0],success=runs.find(x=>x.updated>0)
 const asOf=read('market-reels').asOf
 const next=prefs.hours?new Date(Date.parse(last?.at||asOf)+prefs.hours*36e5).toISOString():null
 return {runs:runs.slice(0,20),running,prefs,lastGood:success?.finished||asOf,next}
}
export function configure({hours,discover}){
 if(![0,6,12,24].includes(hours))throw Error('Invalid interval')
 save('schedule',{hours,discover:!!discover})
 return status()
}
export async function reconnect(token){
 if(running)throw Error('Wait for the current refresh.')
 if(!/^[\w.~-]{20,4096}$/.test(token||''))throw Error('Invalid Meta token format.')
 const r=await collectMarketAccount('mavgpt',[],fetch,token)
 if(r.issue||!r.reels.length)throw Error(r.issue||'Token check failed. Your previous settings are unchanged.')
 const path=join(root,'.env'),env=readFileSync(path,'utf8')
 const key='REELS_META_ACCESS_TOKEN='
 const next=env.split('\n').filter(line=>!/^\s*(?:export\s+)?REELS_META_ACCESS_TOKEN\s*=/.test(line)).join('\n').trimEnd()+'\n'+key+token+'\n'
 atomic(path,next)
 process.env.REELS_META_ACCESS_TOKEN=token
}
export function mergeAccount(state,account){
 const {fetchedAt,reels,...info}=account
 state.archive??={}
 for(const r of state.window?.reels||[]){
  if(!reels.some(x=>x.permalink===r.permalink))state.archive[r.permalink]={...r,median:state.window.medianViews}
 }
 state.window={...info,fetchedAt,reels:reels.map(({videoUrl,...r})=>{
  delete state.archive[r.permalink]
  const h=state.history[r.permalink]??=[]
  const at=r.observedAt||fetchedAt
  if(!h.some(p=>p.at===at))h.push({at,views:r.views,likes:r.likes,comments:r.comments,publishedAt:r.publishedAt})
  h.sort((a,b)=>a.at.localeCompare(b.at))
  return {...r,observedAt:at,firstSeen:h[0].at}
 })}
 return state
}
function snapshot(old,states){
 const rows=new Map(old.rows.map(r=>[r.permalink,r]))
 const accounts=old.accounts.map(a=>{
  const state=states.get(a.creator)
  if(!state)return a
  const w=state.window
  const active=new Set(w.reels.map(r=>r.permalink))
  for(const r of rows.values())if(r.creator===a.creator&&!active.has(r.permalink))r.archived=true
  for(const r of w.reels){
   const h=state.history[r.permalink],dt=age(r.publishedAt)-age(r.observedAt)
   const lifetimeVph=dt>0&&r.views!=null?r.views/dt:null
   const peers=[]
   for(const [url,points] of Object.entries(state.history)){
    if(url===r.permalink)continue
    const distance=p=>Math.abs((Date.parse(p.at)-Date.parse(p.publishedAt))/36e5-dt)
    const match=points.filter(p=>p.views!=null&&distance(p)<=Math.min(72,dt*.3)).sort((a,b)=>distance(a)-distance(b))[0]
    if(match)peers.push(match.views)
   }
   peers.sort((a,b)=>a-b)
   const med=peers.length>=3?(peers[Math.floor(peers.length/2)]+peers[Math.floor((peers.length-1)/2)])/2:null
   const caption=(r.caption||'').toLowerCase().replaceAll('ı','i').normalize('NFD').replace(/\p{M}/gu,'')
   rows.set(r.permalink,{...r,creator:a.creator,market:a.market,median:w.medianViews,history:h,
    ageHours:age(r.publishedAt),ageAtObservation:dt,lifetimeVph,...motion(h),peerCount:peers.length,peerMedian:med,
    peerRatio:med>0&&r.views!=null?r.views/med:null,topicIds:topics.filter(t=>t.match.test(caption.slice(0,600))).map(t=>t.id)})
  }
  return {...a,attempt:state.attempt,followers:w.followers,count:w.reels.length,median:w.medianViews,outliers:w.reels.filter(r=>r.outlier).length}
 })
 return {asOf:now(),accounts,rows:[...rows.values()]}
}
export async function refreshResearch(trigger='manual',collector=collectMarketAccount,discover=run){
 if(running)throw Error('Refresh already running.')
 const report={trigger,at:now(),updated:0,errors:[],stage:'Collecting',total:0}
 running=report
 const persist=()=>save('research-runs',[report,...history().filter(x=>x.at!==report.at)].slice(0,50))
 try{
  persist()
  const old=read('market-reels'),states=new Map()
  report.total=old.accounts.length
  for(const a of old.accounts){
   if(!/^[\w.]{1,30}$/.test(a.creator))throw Error('Invalid creator')
   const key='market-history/'+a.creator
   const state=read(key,{creator:a.creator,market:a.market,history:{}})
   report.stage='Checking @'+a.creator
   const result=await collector(a.creator,state.window?.reels||[])
   if(result.issue||!result.reels.length||!result.confirmedBaseline){
    report.errors.push('@'+a.creator+' · '+(result.issue||'Incomplete baseline'))
    if(result.stopRun||report.errors.length===3&&states.size===0)throw Error('Collection stopped. Kept the previous snapshot.')
    continue
   }
   state.attempt={at:result.fetchedAt,status:result.status,issue:null}
   states.set(a.creator,mergeAccount(state,result))
  }
  if(!states.size)throw Error('No new measurements.')
  const next=snapshot(old,states)
  mkdirSync(join(dir,'market-history'),{recursive:true,mode:0o700})
  for(const [handle,state] of states)save('market-history/'+handle,state)
  save('market-reels',next)
  report.updated=states.size
  if(settings().discover){
   report.stage='Preparing five opportunities'
   try{
    const d=await discover(72)
    report.ideas=d.items.length
    if(d.warning)report.errors.push(d.warning)
   }catch(e){report.errors.push('Discovery · '+e.message)}
  }
 }catch(e){report.errors.push(e.message)}
 finally{
  report.finished=now()
  report.stage=report.updated?report.errors.length?'Partial':'Complete':'Failed'
  running=null
  persist()
 }
 return report
}
export function schedule(){
 const tick=async()=>{
  if(running)return
  const hours=settings().hours
  if(!hours)return
  const last=history()[0]
  if(age(last?.at||read('market-reels').asOf)>=hours)await refreshResearch('scheduled')
 }
 const check=()=>tick().catch(e=>console.error('Research scheduler:',e.message))
 setInterval(check,60000).unref()
 check()
}
