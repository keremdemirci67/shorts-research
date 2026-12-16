const profileNames={style:'Writing voice and pacing',hooks:'Preferred hooks',avoid:'Phrases or formats to avoid',rules:'Editorial rules',examples:'Approved writing examples',notes:'Corrections and other preferences'}
const labels={hook:'Opening',development:'Development',demo:'Demonstration / evidence',payoff:'Payoff',alternative:'Alternative outcome',conclusion:'Conclusion'}
let current={},dirty=false,busy=false
const empty=()=>({title:'',mode:'explainer',script:{},versions:[],angles:[],hooks:[]})
function drawHistory(){
 const list=ideas.history.filter(i=>['approved','rejected'].includes(i.status)).sort((a,b)=>b.updated.localeCompare(a.updated))
 $('#memHistory').innerHTML=['approved','rejected'].flatMap(status=>list.filter(i=>i.status===status).slice(0,status==='approved'?4:5)).map(i=>info(i.status,i.status==='approved'?i.hook:i.title+' · '+(i.reason||'No note'))).join('')||'<p>No active decisions yet.</p>'
}
function drawProfile(){
 $('#instructions').innerHTML=Object.entries(profileNames).map(([k,v])=>field('mem-'+k,v,app.profile[k],k==='examples'?6:3)).join('')+'<br><button class="active" id="saveProfile">Save memory</button>'
 $('#saveProfile').onclick=async()=>{
  try{
   const d=await request('/desk/profile',Object.fromEntries(Object.keys(profileNames).map(k=>[k,$('#mem-'+k).value])))
   app.profile=d.profile;notice('Writing preferences saved',true)
  }catch(e){notice(e.message)}
 }
 drawHistory()
}
function drawProjects(){
 $('#projects').innerHTML=app.projects.map((p,n)=>'<button data-project="'+n+'" class="'+(p.id===current.id?'chosen':'')+'">'+esc(p.title)+'<small>'+date(p.updated,true)+' · '+(p.approved?'Approved v'+p.approved:p.versions.length?'Draft v'+p.versions.length:'Outline')+'</small></button>').join('')||'<p class="dim">Your first saved draft will appear here.</p>'
}
function openProject(p){
 if(!app||busy){notice('Wait for the current operation.');return}
 if(dirty&&!confirm('Discard unsaved edits and open another project?'))return
 current=structuredClone(p);dirty=false
 if(app.models.includes(p.model))$('#labModel').value=p.model
 else $('#labModel').value=app.models.includes(app.local)?app.local:app.models[0]||''
 $('#labModel').onchange()
 drawEditor();location.hash='lab';window.scrollTo(0,0)
}
function startReel(id){
 const r=rows.find(x=>x.id===id)
 if(!r)return notice('Reference unavailable.')
 openProject({...empty(),source:id,title:'@'+r.creator+' · '+(r.spoken?.analysis?.topic||r.caption?.split('\n')[0]?.slice(0,70)||id),topic:''})
}
function startIdea(i){
 const p={...empty(),title:i.title,topic:i.premise||i.title,source:shortCode(i.sources[0].url),mode:i.mode||'experiment',
  hook:i.hook,angle:i.demo,hooks:[i.hook,i.hook2,i.hook3].filter(Boolean),notes:[i.payoff,i.verify].filter(Boolean).join('\n')}
 if(i.script)p.script={hook:i.script.hook,development:i.script.setup,demo:i.script.test,payoff:i.script.yes,alternative:i.script.no,conclusion:i.script.conclusion}
 openProject(p)
}
const action=(id,name,active=false)=>'<button data-do="'+id+'" class="'+(active?'active':'')+'">'+name+'</button>'
function choices(k,arr=[]){
 return '<div class="choices">'+arr.map((x,n)=>'<button data-choose="'+k+'" data-n="'+n+'" class="'+(current[k]===x?'chosen':'')+'">'+(n+1)+' · '+esc(x)+'</button>').join('')+'</div>'
}
function drawEditor(){
 const p=current,r=rows.find(x=>x.id===p.source)
 const src=p.evidence||(r&&{url:r.permalink,creator:r.creator,caption:r.caption,transcript:r.spoken?.transcript,speechStatus:r.spoken?.status,storyInterpretation:r.spoken?.analysis,visualInterpretation:r.visual})
 $('#editor').innerHTML='<section class="idea"><h2>1 · Brief</h2>'+
 (src?'<div class="ref">'+refLink(src)+(r?' · <button data-do="inspect">Inspect Reel</button>':'')+sourceDetails(src)+paperDetails(p.paper)+'</div>':'')+
 field('title','Project title or original idea',p.title,1,500)+field('topic','What should this video be about?',p.topic,2,3000)+
 '<div class="row"><b>Format</b><select id="mode" aria-label="Format"><option value="explainer">Explainer or news</option><option value="experiment">Experiment · untested</option><option value="observed">Experiment · observed</option></select></div>'+
 '<div id="observation">'+field('observed','Observed result and supporting evidence',p.observed,3,2500)+'</div>'+
 field('notes','Research, source links and instructions for this script',p.notes,2,3000)+
 '<div class="row">'+action('angles','Generate 3 angles',true)+'</div>'+choices('angle',p.angles)+field('angle','Selected angle · editable',p.angle)+'</section>'+
 '<section class="idea"><h2>2 · Hook</h2>'+action('hooks','Generate 5 hooks')+choices('hook',p.hooks)+field('hook','Selected opening · editable',p.hook,2,1800)+
 '<div class="row">'+action('write',p.script?.hook?'Write another draft':'Write script',true)+'</div></section>'+
 '<section class="idea draft" id="draft"><div class="row"><h2>3 · Talking-head script</h2><span class="tag push" id="length"></span></div>'+
 '<p id="modeInfo" class="note"></p>'+
 Object.entries(labels).map(([k,v])=>'<div id="part-'+k+'">'+field('s-'+k,v,p.script?.[k],['development','demo'].includes(k)?4:2,1800)+'</div>').join('')+
 '<div class="review"><b>Revise a single section</b><div class="row"><select id="section" aria-label="Section to revise">'+Object.entries(labels).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></div>'+
 field('feedback','Feedback in your own words','',2,1200)+'<div class="row">'+action('revise','Revise section')+action('remember','Add feedback to memory')+'</div></div>'+
 '<div id="approval" class="review"><label class="repeat"><input id="verified" type="checkbox">I checked the claims, sources and final payoff.</label><div class="row">'+action('approve','Approve this version',true)+action('example','Use approved text as example')+'</div></div>'+
 '<div class="row">'+action('copy','Copy script')+'</div></section>'+
 '<section class="idea" id="versions"><h2>Version history</h2>'+
 (p.approved?'<p class="note">Approved version · '+p.approved+'</p>':'')+
 (p.versions?.map((v,n)=>'<details><summary>v'+(n+1)+' · '+esc(v.kind)+' · '+date(v.at,true)+(v.model?' · '+esc(modelName(v.model)):'')+'</summary>'+info('Feedback',v.feedback)+'<div class="versions">'+esc(joinScript(v.script))+'</div><br><button data-version="'+n+'">Restore to editor</button></details>').reverse().join('')||'<p class="dim">Save or generate a draft to keep versions.</p>')+'</section>'+
 '<div class="row actionline"><span id="labStatus" role="status">'+(dirty?'Unsaved changes':p.updated?'Saved · '+date(p.updated,true):'New project')+'</span><button data-do="save" class="active push">Save draft</button></div>'
 $('#mode').value=p.mode
 modeChanged();drawProjects()
}
function modeChanged(){
 const m=$('#mode').value
 $('#observation').hidden=m!=='observed'
 $('#part-alternative').hidden=m!=='experiment'
 $('#section option[value=alternative]').disabled=m!=='experiment'
 if(m!=='experiment'&&$('#section').value==='alternative')$('#section').value='payoff'
 $('#approval').hidden=m==='experiment'
 $('#modeInfo').textContent=m==='experiment'?'Ready to test only. Record what happened, switch to Observed and update the payoff before approval.':m==='observed'?'Use only what the experiment showed. Check the payoff against your observation.':'Check every factual claim against the original source before approval.'
 updateCount()
}
function readEditor(){
 for(const k of ['title','topic','angle','hook','mode','observed','notes'])current[k]=$('#'+k).value
 current.script=Object.fromEntries(Object.keys(labels).map(k=>[k,$('#s-'+k).value]))
 if(current.mode!=='experiment')current.script.alternative=''
}
function joinScript(s){
 return Object.keys(labels).filter(k=>s[k]).map(k=>(k==='alternative'?'Alternatif sonuç\n':'')+s[k]).join('\n\n')
}
function updateCount(){
 const n=Object.keys(labels).filter(k=>k!=='alternative').flatMap(k=>$('#s-'+k).value.trim().split(/\s+/).filter(Boolean)).length
 $('#length').textContent=n+' words · ~'+Math.round(n/2.4)+' sec'
}
function touched(){
 dirty=true;$('#labStatus').textContent='Unsaved changes';$('#verified').checked=false;updateCount()
}
$('#editor').oninput=e=>{
 if(e.target.id==='verified'||e.target.id==='section')return
 if(e.target.id==='mode')modeChanged()
 touched()
}
$('#projects').onclick=e=>{
 const b=e.target.closest('[data-project]')
 if(b)openProject(app.projects[b.dataset.project])
}
$('#newProject').onclick=()=>openProject(empty())
async function appendMemory(k,value){
 if(!value?.trim())throw Error('Enter feedback or approve a version first.')
 const el=$('#mem-'+k)
 const next=(el.value+'\n'+value.trim()).trim()
 if(next.length>2000)throw Error('Make room in Memory before adding more text.')
 el.value=next
 const body=Object.fromEntries(Object.keys(profileNames).map(key=>[key,$('#mem-'+key).value]))
 app.profile=(await request('/desk/profile',body)).profile
 notice('Added to editorial memory',true)
}
$('#editor').onclick=async e=>{
 const b=e.target.closest('button')
 if(!b||busy)return
 const {do:act,version,choose,n}=b.dataset
 readEditor()
 if(choose){
  $('#'+choose).value=current[choose+'s'][n]
  b.parentElement.querySelectorAll('button').forEach(el=>el.classList.toggle('chosen',el===b))
  touched();return
 }
 if(version!==undefined){
  if(dirty&&!confirm('Replace unsaved edits with this version?'))return
  const v=current.versions[version]
  Object.assign(current,v.context,{script:{...v.script},hook:v.script.hook})
  dirty=true;drawEditor();$('#draft').scrollIntoView();return
 }
 if(act==='inspect')return inspect(rows.find(r=>r.id===current.source))
 try{
  if(act==='remember')return await appendMemory('notes',$('#feedback').value)
  if(act==='example')return await appendMemory('examples',current.approved&&joinScript(current.versions[current.approved-1].script))
  if(act==='copy'){
   await navigator.clipboard.writeText(joinScript(current.script));notice('Copied',true);return
  }
  const model=$('#labModel').value
  if(['angles','hooks','write','revise'].includes(act)&&!confirmModel(model))return
  const payload={model,action:act,section:$('#section').value,feedback:$('#feedback').value,verified:$('#verified').checked,
   project:{...current,versions:undefined,evidence:undefined,paper:undefined}}
  busy=true
  $('#editor').querySelectorAll('button,textarea,select,input').forEach(x=>x.disabled=true)
  $('#labStatus').textContent=['approve','save'].includes(act)?'Saving…':'Writing with '+modelName(model)+'…'
  const project=await request('/desk/lab',payload)
  app.projects=[project,...app.projects.filter(x=>x.id!==project.id)]
  current=project;dirty=false
  drawEditor()
  if(act==='revise')$('#feedback').value=payload.feedback
  const target={angles:'#angle',hooks:'#hook',write:'#draft',revise:'#s-'+payload.section,approve:'#versions'}[act]
  if(target&&!$('#lab').hidden)$(target).scrollIntoView({block:act==='write'?'start':'center'})
  notice(act==='approve'?'Version approved':'Saved in Script Lab',true)
 }catch(e){notice(e.message);$('#labStatus').textContent='Check input and retry'}
 finally{
  if(busy){busy=false;$('#editor').querySelectorAll('button,textarea,select,input').forEach(x=>x.disabled=false)}
 }
}
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=true}})
async function init(){
 app=await request('/desk')
 for(const id of ['#labModel','#opModel','#batchModel']){
  const el=$(id)
  for(const m of app.models)el.add(new Option(modelName(m),m))
  if(app.models.includes(app.local))el.value=app.local
  if(id==='#batchModel'&&app.creative&&app.models.includes(app.creative))el.value=app.creative
  if(!app.models.length)el.add(new Option('No model available',''))
 }
 $('#labModel').onchange=()=>$('#modelTip').textContent=$('#labModel').value.startsWith('gemini/')?'Cloud model. You will confirm before sending content.':'Local Ollama · no cloud generation.'
 $('#labModel').onchange()
 health(app.research,true);drawProfile();current=empty();drawEditor();renderBatch(app.batch)
 setInterval(()=>{if(!document.hidden&&!polling)checkHealth()},60000)
}

let batchTimer
function renderBatch(b){
 clearTimeout(batchTimer)
 const running=b&&!b.finished
 $('#batchStart').disabled=$('#batchModel').disabled=!!running
 $('#batchStage').textContent=b?[b.results.length+' / '+b.target,b.stage,modelName(b.model),'Review · '+modelName(b.reviewer),b.error].filter(Boolean).join(' · '):'Select a model to rank, write and review unused Reels.'
 $('#batchResults').hidden=!b?.results.length
 $('#batchLog').hidden=!b?.attempted.length
 if(!b)return
 $('#batchEvents').innerHTML=b.attempted.map(x=>'<p>'+x.rank+' · @'+esc(x.creator)+' · '+esc(x.error||(x.project?'Saved':'Pending'))+' · '+x.passes+' writing attempts</p>').join('')
 $('#batchList').innerHTML=b.results.map((id,i)=>{
  const p=app.projects.find(q=>q.id===id)
  if(!p)return ''
  const v=p.versions.find(v=>v.kind==='write')
  const a=b.attempted.find(x=>x.project===id)
  return '<article><div class="row"><h3>'+(i+1)+' · '+esc(v.context.title)+'</h3>'+refLink(p.evidence)+'<button class="push" data-draft="'+quote(id)+'">Open draft</button></div><p lang="tr">'+esc(joinScript(v.script))+'</p><small>Original draft · '+(a?.passes>1?'Automatically rewritten':'First pass')+' · Claims require verification</small></article>'
 }).join('')
 if(running)batchTimer=setTimeout(pollBatch,4000)
}
async function pollBatch(){
 try{
  const b=await request('/desk/batch')
  if(!b?.id)return renderBatch(null)
  if(!b.finished&&b.results.every(id=>app.projects.some(p=>p.id===id)))return renderBatch(b)
  app.projects=(await request('/desk')).projects
  drawProjects();renderBatch(b)
 }catch(e){notice(e.message);batchTimer=setTimeout(pollBatch,10000)}
}
$('#batchList').onclick=e=>{
 const id=e.target.closest('[data-draft]')?.dataset.draft
 if(!id)return
 openProject(app.projects.find(p=>p.id===id))
 if(current.id===id){$('#batchResults').open=false;$('#draft').scrollIntoView()}
}
$('#batchStart').onclick=async()=>{
 const model=$('#batchModel').value
 const cloud=model.startsWith('gemini/')
 const msg=cloud?'Generate up to ten drafts using '+model+' and review using '+app.remote+'? Selected public Reel captions, transcripts, writing preferences, feedback and drafts will be sent to Google. API charges may apply.':'Generate up to ten scripts locally using '+model+'? This can take several minutes.'
 if(!confirm(msg))return
 $('#batchStart').disabled=true
 try{renderBatch(await request('/desk/batch',{action:'start',model,confirmCloud:cloud}))}
 catch(e){$('#batchStart').disabled=false;notice(e.message)}
}
init().catch(e=>notice(e.message))
