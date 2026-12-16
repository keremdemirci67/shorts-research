import {readFileSync,existsSync,renameSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {randomUUID,createHash} from 'node:crypto'

export const root=fileURLToPath(new URL('.',import.meta.url))
export const dir=process.env.REELS_REPORT_DIR||join(root,'.local/reels-research')
export function atomic(path,content){
 const tmp=path+'.'+randomUUID()+'.tmp'
 writeFileSync(tmp,content,{mode:0o600})
 renameSync(tmp,path)
}
export function save(name,data){
 mkdirSync(dir,{recursive:true,mode:0o700})
 atomic(join(dir,name+'.json'),JSON.stringify(data))
}
export function read(name,fallback){
 const f=join(dir,name+'.json')
 if(arguments.length>1&&!existsSync(f))return fallback
 return JSON.parse(readFileSync(f,'utf8'))
}
export const now=()=>new Date().toISOString()
export const age=d=>(Date.now()-Date.parse(d))/36e5
export const hash=s=>createHash('sha256').update(s).digest('hex')
export const code=r=>r.permalink.split('/').filter(Boolean).at(-1)
export const text=(s,n=2000)=>typeof s==='string'?s.trim().slice(0,n):''
export const requireText=(s,n=2000)=>{
 if(typeof s!=='string'||!s.trim()||s.length>n)throw Error('Enter text between 1 and '+n+' characters.')
 return s.trim()
}
export function library(){
 const index=n=>new Map((read(n+'-library',{records:[]}).records).map(r=>[r.permalink,r]))
 const spoken=index('spoken'),visual=index('visual'),market=read('market-reels')
 const rows=new Map(Object.entries(read('saved-ideas',{})))
 for(const r of market.rows)rows.set(code(r),r)
 function evidence(r){
  const a=spoken.get(r.permalink),v=visual.get(r.permalink)
  return {creator:r.creator,url:r.permalink,date:r.publishedAt,observed:r.observedAt,
   views:r.views,ratio:r.outlierRatio,interval:r.latestInterval,caption:text(r.caption,1900),
   transcript:text(a?.transcript,3000),speechStatus:a?.status,caution:a?.caution,spokenHook:a?.hook,
   storyInterpretation:a?.analysis,visualInterpretation:v&&{opening:v.opening,example:v.firstProductOrExample?.observation,
    payoff:v.payoff?.observation,technique:v.technique}}
 }
 return {market,rows,evidence}
}
