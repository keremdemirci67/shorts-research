import {mkdtempSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {test} from 'node:test'
process.env.REELS_REPORT_DIR=mkdtempSync(join(tmpdir(),'shorts-tests-'))
const {save,read,dir,now}=await import('./library.mjs')
const {refreshResearch,configure,status}=await import('./research.mjs')
const {lab,projects}=await import('./lab.mjs')
const {rank,decide,memory,run}=await import('./opportunities.mjs')
const {checkScript}=await import('./writer.mjs')
const {desk}=await import('./desk.mjs')
const url='https://www.instagram.com/reel/sample1/'
const row={creator:'test',market:'foreign',views:3000,median:1500,permalink:url,caption:'A previously unseen technology for translating silent gestures into a musical score.',publishedAt:new Date(Date.now()-8*36e5).toISOString(),observedAt:new Date(Date.now()-2*36e5).toISOString(),history:[],outlierRatio:2}
const data={asOf:now(),rows:[row],accounts:[{creator:'test',market:'foreign'}]}
save('market-reels',data)
save('spoken-library',{records:[{permalink:url,transcript:'Testing spoken evidence'}]})
save('visual-library',{records:[{permalink:url,opening:'Visual evidence'}]})
const fake=async a=>{for(const r of a)r.vec=[1,0]}
await test('failed authentication preserves snapshot and schedule',async()=>{
 configure({hours:12,discover:false})
 await refreshResearch('manual',async()=>({issue:'code 190',stopRun:true,reels:[]}))
 assert.deepEqual(read('market-reels'),data)
 assert.match(status().runs[0].errors[0],/190/)
 assert.equal(status().prefs.hours,12)
})
await test('two successful runs capture interval growth and archive missing Reels',async()=>{
 const good=async()=>({fetchedAt:new Date(Date.now()-36e5).toISOString(),confirmedBaseline:true,status:'complete',reels:[{...row,observedAt:undefined,videoUrl:'never store this'}],medianViews:1500})
 await refreshResearch('manual',good)
 await refreshResearch('scheduled',async()=>({...await good(),fetchedAt:now(),reels:[{...row,observedAt:undefined,views:3800}]}))
 const r=read('market-reels').rows[0]
 assert.equal(r.latestInterval.delta,800);assert.equal(r.history.length,2);assert.equal(r.videoUrl,undefined)
 const next={...row,permalink:'https://www.instagram.com/reel/sample2/',observedAt:undefined}
 await refreshResearch('manual',async()=>({...await good(),reels:[next]}))
 assert.equal(read('market-reels').rows[0].archived,true)
})
await test('unknown topics eligible, editorial exclusions source-specific',async()=>{
 save('market-reels',data)
 const d=await rank(72,false,fake)
 assert.equal(d.list.length,1)
 assert.equal(d.list[0].sources[0].transcript,'Testing spoken evidence')
 assert.equal(d.list[0].sources[0].visualInterpretation.opening,'Visual evidence')
 save('discoveries',{items:{test:{...d.list[0],title:'Original'}},last:['test']})
 decide({id:'test',action:'rejected',reason:'My note'})
 assert.equal(memory().rejectedIdeas[0][1],'My note')
 assert.equal((await rank(72,false,fake)).list.length,0)
 decide({id:'test',action:'new'})
 assert.equal(memory().rejectedIdeas.length,0)
})
await test('manual draft, immutable approved version, source snapshot, approval safeguards',async()=>{
 const script={hook:'Merhaba',development:'Gelişme',demo:'Gösterim',payoff:'Örnek çıktı',conclusion:'Kapanış'}
 let p=await lab({action:'save',project:{title:'Title',source:'sample1',mode:'experiment',script}})
 assert.equal(p.evidence.transcript,'Testing spoken evidence')
 await assert.rejects(lab({action:'approve',project:p,verified:true}))
 p.mode='observed'
 await assert.rejects(lab({action:'approve',project:p,verified:true}))
 p.observed='Gözlem';p.script.payoff='Gözlemdeki çıktı'
 p=await lab({action:'approve',project:p,verified:true})
 const approved=p.approved
 p.script.hook='Edited hook'
 p=await lab({action:'save',project:p})
 assert.equal(p.versions[approved-1].script.hook,'Merhaba')
 assert.equal(projects()[0].script.hook,'Edited hook')
 assert.throws(()=>checkScript({payoff:'Yazarsa var demektir.',alternative:'Yazmazsa yok demektir.'},'experiment'))
})
await test('feedback reaches model, single section changes only',async()=>{
 const original=global.fetch
 let input
 save('editorial',{style:'SPECIFIC VOICE'})
 global.fetch=async(url,opts)=>{if(url.endsWith('tags'))return Response.json({models:[{name:'fake'}]})
 input=JSON.parse(opts.body).messages[1].content
 return Response.json({message:{content:JSON.stringify({açılış:'Yeni açılış'})}})}
 try{
 const p=projects()[0]
 const changed=await lab({action:'revise',section:'hook',project:p,model:'fake',feedback:'My test feedback'})
 assert.deepEqual(changed.script,{...p.script,hook:'Yeni açılış'})
 for(const value of ['SPECIFIC VOICE','My test feedback','Visual evidence','Testing spoken evidence'])assert.ok(input.includes(value))
 }finally{global.fetch=original}
})
await test('reject foreign origin before parsing credentials',async()=>{
 let code
 await desk({headers:{host:'127.0.0.1:8765',origin:'https://example.com'},method:'POST'},{writeHead(n){code=n},end(){}},'/desk/token')
 assert.equal(code,403)
})
await test('reject unrelated scripts, ungrounded numbers and mixed outcomes',async()=>{
 const {grounded}=await import('./writer.mjs')
 assert.throws(()=>grounded('Masada kahve fincanları duruyor.','ChatGPT hayali karakter hakkında biyografi bilgisi verir mi?'))
 assert.throws(()=>grounded('ChatGPT kişiyi 1998 yılında tanıdı.','ChatGPT hayali karakter hakkında biyografi bilgisi verir mi?'))
 assert.throws(()=>checkScript({payoff:'Verirse söyleriz, vermezse bekleriz.',alternative:'Bilinmezse beklerim.'},'experiment'))
})
await test('legacy collection cannot replace a working file with a token failure',async()=>{
 const {runResearch}=await import('./reels-research.mjs')
 process.env.REELS_META_ACCOUNT_ID='12345'
 process.env.REELS_META_ACCESS_TOKEN='dummy'
 save('pilot-aiwithremy',{creators:[{confirmedBaseline:true}]})
 const good={creators:[{creator:'aiwithremy',reels:[row]}]}
 save('latest',good)
 await assert.rejects(runResearch(undefined,async()=>Response.json({error:{code:190}},{status:401})),/retained/)
 assert.deepEqual(read('latest'),good)
})
await test('generated numbers cannot validate themselves, including hooks and partial matches',async()=>{
 const {verifyNumbers,evidenceText,quality}=await import('./writer.mjs')
 const d={source:{caption:'A slow site loses visitors. 13 websites.'},angle:'3 seconds',topic:'3 seconds',editorNotes:'3 seconds'}
 assert.throws(()=>verifyNumbers('3 saniye',evidenceText(d)))
 assert.doesNotThrow(()=>verifyNumbers('1,5 milyon','1.5 million'))
 assert.throws(()=>quality({hook:'3 saniye',development:'Deneme',demo:'Ayrıntı',payoff:'Kapanış',conclusion:'Bu bir örnek.'},d,'explainer'))
})
await test('screen full ad copy before stripping CTAs and tags',async()=>{
 const {editorial}=await import('./opportunities.mjs')
 for(const extra of ['#HiggsfieldPartner','Comment CODE and I will send you a link','Comment "MODEL" to get these tools','Comment ROCKET and I’ll DM you the link.'])assert.equal(editorial({caption:'a'.repeat(850)+' '+extra}),null)
 assert.ok(editorial({caption:row.caption})!==null)
})
await test('independent review forces rewrite before saving and keeps both attempts',async()=>{
 const {write,scriptText}=await import('./writer.mjs')
 const original=global.fetch
 let calls=0
 const spoken='Bu el hareketini bir müzik aleti gibi düşün. Parmakların havada hareket ederken hiçbir yere dokunmuyorsun. Görüntüdeki hareketi bir nota dizisine çevirmek mümkün. Örnekte bunu sessiz bir hareketle yapıyorlar. Sonunda elindeki şey doğrudan okunabilen bir nota dizisi.'
 global.fetch=async(url,opts)=>{
  if(url.endsWith('tags'))return Response.json({models:[{name:'fake'}]})
  calls++
  const content=calls%2?spoken:JSON.stringify({verdict:calls===2?'REWRITE':'OK',reason:'Test gerekçesi',quote:'silent gestures'})
  return Response.json({message:{content}})
 }
 try{
  const attempts=[]
  const s=await write('fake',{source:{caption:row.caption}},'explainer','Eski giriş',{}, {attempts})
  assert.equal(attempts.length,2);assert.equal(calls,4)
  assert.equal(scriptText(s).replace(/\s+/g,' '),spoken)
 }finally{global.fetch=original}
})
await test('multiple sources can be screened out in one response',async()=>{
 const original=global.fetch
 global.fetch=async url=>url.endsWith('tags')?Response.json({models:[{name:'fake'}]}):Response.json({message:{content:'{"item0":"SKIP","item1":"SKIP"}'}})
 try{
  const {generate}=await import('./writer.mjs')
  const result=await generate('fake','screen',{},['item0','item1'])
  assert.equal(result.item1,'SKIP')
 }finally{global.fetch=original}
})
await test('batch cloud confirmation must be explicit before model execution',async()=>{
 const prev=global.fetch
 let calls=0,res,body
 global.fetch=async url=>{calls++;assert.ok(url.endsWith('tags'));return Response.json({models:[]})}
 try{
  const {creative}=await import('./writer.mjs')
  if(!creative)return
  const req={setEncoding(){},headers:{host:'127.0.0.1:8765',origin:'http://127.0.0.1:8765','content-type':'application/json'},method:'POST',async *[Symbol.asyncIterator](){yield JSON.stringify({model:creative,action:'start'})}}
  await desk(req,{writeHead(n){res=n},end(d){body=JSON.parse(d)}},'/desk/batch')
  assert.equal(res,400);assert.match(body.error,/cloud/);assert.equal(calls,1)
 }finally{global.fetch=prev}
})
