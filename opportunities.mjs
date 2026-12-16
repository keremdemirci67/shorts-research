import {library,read,save,age,now,code,hash,text,requireText} from './library.mjs'
import {generate,profile,local,verifyNumbers} from './writer.mjs'

const embedding='qwen3-embedding:0.6b'
const clean=s=>(s||'').replace(/https?:\/\/\S+/g,'').replace(/^(comment|yorumlara?|yoruma)\s.{0,85}\n/i,'').replace(/\s+/g,' ').trim()
const clamp=(n,max=1)=>Math.min(max,Math.max(0,n))
const round=n=>Math.round(n*10)/10
const dot=(a,b)=>{let v=0;for(let n=0;n<a.length;n++)v+=a[n]*b[n];return v}
const legacy=()=>Object.values(read('opportunity-decisions',{items:{}}).items)
const initial=()=>({items:{},last:[]})
const state=()=>read('discoveries',initial())
export function opportunities(){
 const db=state(),all=Object.values(db.items)
 return {asOf:db.asOf,window:db.window,at:db.at,candidates:db.candidates,warning:db.warning,
 items:db.last.map(id=>db.items[id]),history:all.filter(x=>x.status!=='new'||x.bookmarked||x.revised).reverse(),
 legacy:legacy().map(x=>({...x,legacy:true}))}
}
export function decide({id,action,reason,title,hook,demo}){
 const db=state()
 if(!Object.hasOwn(db.items,id))throw Error('Unknown concept')
 const item=db.items[id]
 if(action==='bookmark')item.bookmarked=!item.bookmarked
 else if(action==='revise'){
  Object.assign(item,{title:requireText(title,500),hook:requireText(hook,500),demo:requireText(demo),revised:true})
 }else if(['new','approved','rejected','recorded'].includes(action)){
  item.status=action
  item.reason=action==='rejected'?text(reason,500):''
 }else throw Error('Unknown decision')
 item.updated=now()
 save('discoveries',db)
 return opportunities()
}
export function memory(){
 const all=Object.values(state().items).sort((a,b)=>(b.updated||'').localeCompare(a.updated||''))
 return {...profile(),approvedIdeas:all.filter(i=>i.status==='approved').slice(0,4).map(i=>text(i.hook,140)),
  rejectedIdeas:all.filter(i=>i.status==='rejected').slice(0,5).map(i=>[text(i.title,100),text(i.reason,160)])}
}
async function vectors(rows){
 const db=read('market-vectors',{})
 const missing=new Set()
 for(const r of rows){
  r.key=hash(embedding+r.search)
  if(!Object.hasOwn(db,r.key))missing.add(r.search)
 }
 const todo=[...missing]
 for(let i=0;i<todo.length;i+=12){
  const input=todo.slice(i,i+12)
  const res=await fetch('http://127.0.0.1:11434/api/embed',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(120000),body:JSON.stringify({model:embedding,input,keep_alive:'1m'})})
  if(!res.ok)throw Error('Ollama embedding unavailable')
  const result=await res.json()
  input.forEach((s,j)=>db[hash(embedding+s)]=Buffer.from(Float32Array.from(result.embeddings[j]).buffer).toString('base64'))
 }
 if(todo.length)save('market-vectors',db)
 for(const r of rows)r.vec=new Float32Array(Uint8Array.from(Buffer.from(db[r.key],'base64')).buffer)
}
export function editorial(e){
 const body=[e.caption,e.transcript].filter(Boolean).join(' ')
 if(/#\w*partner\b|#sponsored|paid partnership|#ad\b|#affiliate|#reklam|#işbirliği|sponsored by|promo code|affiliate link|discount code|use my code|limited.time offer|claim your .{0,25}credits|sign up (today|now)|\bcomment\b.{0,85}\b(?:send|dm|link|offer|free|access|get|guide|for|prompts)\b|\bDM me\b|link in (?:my )?bio|\b(?:course|bootcamp|webinar)\b.{0,40}\b(?:enroll|register|join)\b/iu.test(body))return null
 const content=clean(body).replace(/#\S+/g,'').trim()
 if(content.length<68)return null
 const story=/\b(why|how|until|instead|because|found|discovered|experiment|tested|test|happened|researchers|scientists|tried|failed|built|showed|turns out|compared|demonstrated|watch what|works by|managed to)\b/i.test(content)
 const detail=content.length>=250
 return (story?13:0)+(detail?5:0)-(content.length<120?8:0)
}
export function score(r,n,saved){
 const g=r.latestInterval
 const usable=!!(g?.hours>=.5&&g.to===r.observedAt&&g.vph!=null&&age(g.to)<=48&&r.lifetimeVph>0)
 const relative=r.outlierRatio||0,peers=r.peerCount>=3&&r.peerRatio!=null
 const demand=clamp((Math.log2(Math.max(.1,relative))+2)/8)
 const comparable=peers?clamp((Math.log2(Math.max(.1,r.peerRatio))+2)/8):demand
 const parts={story:r.story??0,demand:round(34*demand),agePeers:round(18*comparable),recency:round(20*Math.exp(-age(r.publishedAt)/170)),
  growth:usable?round(10*clamp(g.vph/r.lifetimeVph,2)-8):0,
  reach:round(10*clamp(Math.log10(Math.max(1,r.views))/6)),
  coverage:r.evidence.transcript?6:0,competition:-Math.min(12,3*Math.max(0,n-1)),saved:saved?3:0}
 return {parts,score:round(clamp(Object.values(parts).reduce((a,b)=>a+b),100)),usable,peers}
}
export async function rank(window,include=false,embed=vectors,options={}){
 const {market,evidence}=library(),tr=[],world=[],db=state()
 const blocked=new Set([...legacy(),...Object.values(db.items)].filter(i=>['recorded','rejected'].includes(i.status)).map(i=>i.sources[0].url))
 const saved=read('saved-ideas',{})
 for(const r of market.rows){
  if(r.archived||age(r.publishedAt)<0)continue
  if(r.market==='TR'&&age(r.publishedAt)>720)continue
  if(r.market!=='TR'&&(age(r.publishedAt)>window||(!include&&blocked.has(r.permalink))))continue
  const e=evidence(r)
  r.search=(clean(r.caption)+' '+(e.spokenHook||'')).trim().slice(0,700)
  if(r.market==='TR'){if(r.search.length>35)tr.push(r);continue}
  if(r.market!=='foreign')continue
  if(/dropship|atlasecom|#sponsored|paid partnership|#ad\b|#ecom\b|#affiliate|#reklam|sponsored by|#işbirliği|affiliate link|discount code|your full name and city|your (?:home )?address and phone/i.test(r.search+' '+e.transcript))continue
  if(options.exclude?.has(code(r)))continue
  r.story=editorial(e)
  if(r.story===null)continue
  r.evidence=e
  if(r.search.length<45&&e.transcript)r.search=e.transcript.slice(0,700)
  if(r.search.length<35||(!e.transcript&&r.search.replace(/[#@]\S+/g,'').length<28))continue
  world.push(r)
 }
 if(!world.length)return {list:[],candidates:0,asOf:market.asOf}
 await embed([...tr,...world])
 for(const r of world){
  const hits=tr.map(x=>({x,s:dot(x.vec,r.vec)})).filter(h=>h.s>=.55).sort((a,b)=>b.s-a.s)
  const matches=hits.filter(({s,x})=>s>=.76||(s>=.63&&(x.topicIds||[]).some(id=>r.topicIds?.includes(id))))
  const n=new Set(matches.map(h=>h.x.creator)).size
  const summarize=h=>({creator:h.x.creator,url:h.x.permalink,caption:h.x.caption?.slice(0,260),date:h.x.publishedAt,similarity:round(h.s*100)})
  r.item={id:'reel-'+code(r),sources:[r.evidence],n,coverage:tr.length,matches:matches.slice(0,3).map(summarize),leads:matches.length?[]:hits.slice(0,2).map(summarize),
    ...score(r,n,Object.hasOwn(saved,code(r))),stale:age(r.observedAt)>48}
 }
 // Select diverse sources before asking the writer. No topic allowlist.
 const picks=[],counts=new Map()
 while(world.length&&picks.length<(options.pool||24)){
  const adjusted=r=>r.item.score-15*(counts.get(r.creator)||0)-Math.max(0,...picks.map(p=>dot(r.vec,p.vec)-.62))*45
  world.sort((a,b)=>adjusted(b)-adjusted(a))
  const r=world.shift()
  if(picks.some(p=>dot(r.vec,p.vec)>.88))continue
  counts.set(r.creator,(counts.get(r.creator)||0)+1)
  picks.push(r)
 }
 return {list:picks.map(p=>p.item),asOf:market.asOf,candidates:market.rows.filter(r=>r.item).length}
}
export async function paper(e){
 const doi=e.caption?.match(/\b10\.\d{4,9}\/[a-z0-9._;()\/-]+/i)?.[0]?.replace(/[.;)]+$/,'')
 if(!doi)return null
 const ref={doi,url:'https://doi.org/'+doi}
 try{
  const response=await fetch('https://api.crossref.org/works/'+encodeURIComponent(doi),{redirect:'error',signal:AbortSignal.timeout(7000)})
  if(!response.ok)return ref
  const {message:d}=await response.json()
  if(d.DOI?.toLowerCase()===doi.toLowerCase())return {...ref,title:text(d.title?.[0],300),abstract:text(d.abstract?.replace(/<[^>]+>/g,' '),1100)}
 }catch{}
 return ref
}
const task=`Pitch a skeptical Turkish creator one original talking-head story inspired by this source. Turkish only. Never promote a product, repeat its promises as fact, give commands to the viewer or request personal info. Check the source's premise critically. Attribute any claim to the source. No invented functionality, outcomes, money, superlatives, names, or metrics. No staged anecdote. Use a concrete object or detail specific to this story.
mode = explainer for research/news or experiment for a test the creator can perform.
premise = Kaynağın sınanacak iddiasını tek cümleyle özetle. why = Bu ayrıntı hangi beklentiyi bozuyor? title = Merkezdeki nesne ve soru. demo = Kaynağın içindeki somut olay veya mekanizma. hook, hook2, hook3 = Birbirinden farklı üç canlı açılış. En az biri bildirme cümlesi olsun. payoff = Açılışın merakını giderecek somut cevap. Yalnızca yapılmamış deney için hangi gözlemin ne anlama geleceğini açıkla. verify = Bu iddiayı doğrulamak için bakılacak bağımsız belge veya yapılacak karşılaştırma. Her alan bir cümle.`
export let progress=null
export async function run(window,include=false,model=local,limit=5,fresh=false){
 if(progress)throw Error('An opportunity run is already active.')
 if(![24,72,168,720].includes(window)||![3,5,10].includes(limit))throw Error('Invalid search settings')
 progress={count:0,limit,stage:'Comparing foreign and Turkish sources'}
 try{
  const {list,asOf,candidates}=await rank(window,include),last=[],seen=new Set()
  const prefs=memory()
  let failures=0,warning=''
  for(const item of list){
   if(last.length===limit)break
   const existing=state().items[item.id]
   const src=item.sources[0]
   progress.stage='Reviewing @'+src.creator
   const key=hash(JSON.stringify([src.caption,src.transcript,src.storyInterpretation,src.visualInterpretation,item.matches,prefs,model,task]))
   let result
   if(existing&&((!fresh&&existing.key===key)||existing.status!=='new'||existing.revised||existing.bookmarked)){
    result={...existing,...item,reused:true}
   }else{
    try{
     const research=await paper(src)
     const fields=await generate(model,task,{source:src,possibleTurkishOverlap:item.matches,research},
      ['premise','why','title','demo','hook','hook2','hook3','payoff','verify','mode'],o=>{
       verifyNumbers(Object.values(o).join(' '),[src.caption,src.transcript,research?.abstract].join(' '))
       if(/(?:adınızı|şifrenizi|kimlik numaranızı|telefon numaranızı|keşfedin|hemen deneyin|yazın|kazandım|başardım)/iu.test(Object.values(o).join(' ')))throw Error('Reklam ve kişisel bilgi yasak')
       if(!['experiment','explainer'].includes(o.mode))throw Error('mode alanı experiment veya explainer olmalı')
      },prefs)
     result={...item,...fields,key,model,research,reused:false,status:'new',bookmarked:false,created:now()}
    }catch(e){
     warning=e.message
     if(++failures>=3||/unavailable|HTTP/.test(warning))break
     continue
    }
   }
   if(seen.has(result.title))continue
   seen.add(result.title)
   const db=state()
   db.items[item.id]=result
   last.push(item.id)
   Object.assign(db,{last,window,at:now(),asOf,candidates,warning})
   save('discoveries',db)
   progress.count=last.length
  }
  if(!last.length&&warning)throw Error(warning)
  const db=state()
  save('discoveries',{...db,last,window,at:now(),asOf,candidates,warning})
  return opportunities()
 }finally{progress=null}
}
