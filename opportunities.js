const quote=s=>esc(s).replaceAll('"','&quot;')
const field=(id,title,value='',height=2,max=2000)=>'<div class="field"><label for="'+id+'">'+esc(title)+'</label><textarea id="'+id+'" maxlength="'+max+'" rows="'+height+'">'+esc(value)+'</textarea></div>'
const info=(k,v)=>v?'<small>'+esc(k)+'</small><p>'+esc(v)+'</p>':''
const refLink=r=>'<a target="_blank" rel="noopener noreferrer" href="'+quote(r.url)+'">@'+esc(r.creator)+' ↗</a>'
const shortCode=url=>url.split('/').filter(Boolean).at(-1)
const modelName=m=>m?.startsWith('gemini/')?(m.slice(7)+' · cloud'):m?.startsWith('hf.co/')?'Turkish Qwen 7B':m
const sourceDetails=r=>'<details><summary>Source evidence</summary>'+refLink(r)+info('Caption',r.caption||'Unavailable')+
 info('Machine transcript · '+(r.speechStatus||'missing'),r.transcript||'No transcript')+info('Caution',r.caution)+
 info('Story interpretation',r.storyInterpretation?.structure)+info('Visual interpretation',r.visualInterpretation?.opening)+info('Estimated reveal',r.visualInterpretation?.payoff)+'</details>'
const paperDetails=r=>r?'<p><a href="'+quote(r.url)+'" target="_blank" rel="noreferrer">'+esc(r.title||r.doi)+' ↗</a></p>'+info('Crossref abstract',r.abstract):''
async function request(path,body){
 const res=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 const value=await res.json()
 if(!res.ok)throw Error(value.error||'Request failed. Reload the app.')
 return value
}
let app,ideas={items:[],legacy:[],history:[]},review=false,discovering=false,polling=false,oldRun=null
function notice(message,good=false){
 const el=$('#error')
 el.style.background=good?'#095e52':'#802f2b'
 el.textContent=message;el.hidden=false;el.onclick=()=>el.hidden=true
 clearTimeout(el.timer)
 el.timer=setTimeout(()=>el.hidden=true,good?3500:12000)
}
function nav(){
 const section=location.hash.slice(1)
 for(const [id,hash,tab] of [['feed','explorer','feedTab'],['opps','opportunities','oppTab'],['lab','lab','labTab'],['profile','memory','profileTab']]){
  const active=hash===(['opportunities','lab','memory'].includes(section)?section:'explorer')
  $('#'+id).hidden=!active;$('#'+tab).classList.toggle('active',active)
  $('#'+tab).onclick=()=>{location.hash=hash;window.scrollTo(0,0)}
 }
 $('#saved').hidden=$('#feed').hidden
 $('#health').hidden=!['explorer','opportunities',''].includes(section)
}
nav()
window.addEventListener('hashchange',nav)
function health(d,init=false){
 const last=d.runs[0],bad=last?.errors.length,reauth=last?.errors.some(s=>/code 190|access token/.test(s))
 $('#light').className=bad?'warn':'ok'
 $('#healthText').textContent=d.running?d.running.stage+'…':(reauth?'Meta token expired · Reconnect in research settings':bad?'Refresh needs attention · See research settings':'Library updated')+' · '+date(d.lastGood,true)+' TRT'
 $('#refresh').disabled=$('#reconnect').disabled=!!d.running||!!d.progress
 if(init){$('#frequency').value=d.prefs.hours;$('#autoIdeas').checked=d.prefs.discover}
 $('#next').textContent=d.next?'Next check · '+date(d.next,true)+' TRT':'Manual refresh only'
 $('#runs').innerHTML=d.runs.map((r,j)=>'<details '+(!j&&r.errors.length?'open':'')+'><summary>'+date(r.at,true)+' · '+esc(r.trigger)+' · '+esc(r.finished?r.stage:d.running?'Running':'Interrupted')+' · '+r.updated+'/'+r.total+' accounts'+(r.ideas!=null?' · '+r.ideas+' ideas':'')+'</summary>'+info('Details',r.errors.join('\n')||'No reported errors')+'</details>').join('')
 if(d.progress?.count&&d.progress.count!==ideas.items.length&&!review){
  request('/opportunities').then(v=>{if(v.progress&&!review){ideas=v;$('#ideas').innerHTML=ideas.items.map(ideaCard).join('')}}).catch(()=>{})
 }
 if(d.progress)$('#progress').textContent=d.progress.stage+' · '+d.progress.count+' / '+d.progress.limit+' ideas'
 if(last?.finished&&oldRun!==last.finished){
  if(!init){
   if(last.updated)load().catch(e=>notice(e.message))
   if(!discovering)loadIdeas()
  }
  oldRun=last.finished
 }else if(!last)oldRun=null
 if((d.running||d.progress||discovering)&&!polling){
  polling=true
  setTimeout(()=>{polling=false;checkHealth()},2200)
 }
}
async function checkHealth(){
 try{health(await request('/desk/status'))}catch(e){notice(e.message)}
}
$('#healthToggle').onclick=()=>$('#settings').hidden=!$('#settings').hidden
for(const [id,path] of [['refresh','refresh'],['reconnect','token'],['scheduleSave','settings']]){
 $('#'+id).onclick=async e=>{
  const b=e.currentTarget;b.disabled=true
  const data=path==='token'?{token:$('#token').value.trim()}:path==='settings'?{hours:+$('#frequency').value,discover:$('#autoIdeas').checked}:{}
  $('#token').value=''
  try{
   const result=await request('/desk/'+path,data)
   health(result,true)
   notice(path==='settings'?'Schedule saved':'Research started',true)
  }catch(e){notice(e.message)}
  finally{b.disabled=false;checkHealth()}
 }
}
function ideaCard(i,index){
 const src=i.sources[0],g=src.interval
 const act=(k,label)=>'<button data-act="'+k+'">'+label+'</button>'
 const matches=i.matches?.length?i.matches:i.leads||[]
 return '<section data-index="'+index+'" class="idea"><div class="row"><span class="rank">'+i.score+' / 100</span><span class="tag">'+esc(i.legacy?'Previous editorial version':i.mode)+'</span><small>'+esc(modelName(i.model))+(i.revised?' · edited':i.reused?' · reused':'')+'</small><b class="push">'+esc(i.status)+'</b></div>'+
 '<h2>'+esc(i.title)+'</h2><p class="hook">'+esc(i.hook)+'</p>'+info('Other openings',[i.hook2,i.hook3].filter(Boolean).join('\n'))+
 '<div class="opcols"><div>'+info('Source claim · unverified',i.premise)+info('Original angle',i.demo)+info('Why it might work',i.why)+info('Payoff to show',i.payoff)+info('Verify before recording',i.verify||i.risk)+paperDetails(i.research)+'</div>'+
 '<div><b>Foreign reference</b><div class="source">'+refLink(src)+num(src.views)+' views · '+num(src.ratio)+'× median · '+date(src.date)+
 '<small>'+(g?num(g.delta)+' views in '+num(g.hours)+'h at '+date(g.to,true):'Growth unknown')+'</small></div>'+
 (i.stale||ageTextFor(src.observed)>48?'<p>Measurements over 48 hours old.</p>':'')+sourceDetails(src)+
 '<b>Turkish overlap · '+i.n+' creators</b><p class="dim">'+(i.legacy?'Previous sample':i.coverage+' searchable Reels in 30 days')+' · '+(i.matches?.length?'Possible overlap, verify the angle.':'Coverage uncertain. Similarity leads only.')+'</p>'+
 matches.map(x=>'<div class="source">'+refLink(x)+date(x.date)+' · '+x.similarity+'% similarity'+info('',x.caption)+'</div>').join('')+'</div></div>'+
 (!i.legacy?'<details><summary>How this ranked</summary><p>Heuristic score, capped at 100. The shortlist diversifies creators and similar topics. Story rewards concrete mechanisms and detail. Age peers use the demand ratio when fewer than three comparable posts exist. Growth compares the latest measured interval against lifetime views per hour. Turkish overlap uses caption embeddings and topic tags.</p>'+Object.entries(i.parts).map(([k,v])=>esc(k)+' '+num(v)).join(' · ')+'</details>':'')+
 info('Rejection note',i.reason)+(i.script?'<details><summary>Previous draft</summary><p>'+esc([i.script.hook,i.script.setup,i.script.test,i.script.yes,i.script.no,i.script.conclusion].join('\n\n'))+'</p></details>':'')+
 '<div class="row">'+(i.legacy?'':act('approved','Approve')+act('reject','Reject')+act('bookmark',i.bookmarked?'Remove bookmark':'Bookmark')+act('edit','Revise')+act('recorded','Recorded')+(i.status!=='new'?act('new','Reset status'):''))+'<button data-act="lab" class="active push">Open in Script Lab</button></div><div class="edit"></div></section>'
}
const ageTextFor=d=>(Date.now()-Date.parse(d))/36e5
const displayed=()=>review?[...ideas.history,...ideas.legacy]:ideas.items
function drawIdeas(){
 if(typeof drawHistory==='function')drawHistory()
 $('#decisions').textContent=review?'Back to results':'My decisions'
 $('#opStamp').textContent=ideas.at?'Last discovery · '+date(ideas.at,true)+' TRT · '+ideas.window+' hours · '+ideas.candidates+' sources':'Compare foreign references with your Turkish watchlist.'
 $('#ideas').innerHTML=displayed().map(ideaCard).join('')
 $('#progress').textContent=review?ideas.history.length+' reviewed · '+ideas.legacy.length+' earlier concepts preserved':ideas.warning||(!ideas.at?'Choose a window and select Find Opportunities.':ideas.items.length+' ideas · Generated suggestions require fact-checking.'+(!ideas.items.length?' Try a wider window.':''))
}
async function loadIdeas(){
 try{ideas=await request('/opportunities');drawIdeas()}catch(e){notice(e.message)}
}
$('#decisions').onclick=()=>{review=!review;drawIdeas()}
$('#manage').onclick=()=>{review=true;location.hash='opportunities';drawIdeas();window.scrollTo(0,0)}
function confirmModel(m){
 return !m.startsWith('gemini/')||confirm('Use your existing Gemini API account? The selected content, feedback and memory will be sent to Google. API charges may apply.')
}
$('#find').onclick=async()=>{
 const model=$('#opModel').value
 if(!confirmModel(model))return
 discovering=true;review=false;$('#find').disabled=true
 $('#progress').textContent='Reviewing research…';$('#ideas').innerHTML=''
 try{
  const pending=request('/opportunities',{action:'run',model,window:+$('#window').value,limit:+$('#limit').value,fresh:$('#fresh').checked,include:$('#repeat').checked})
  setTimeout(checkHealth,500)
  ideas=await pending
 }catch(e){notice(e.message)}
 finally{discovering=false;$('#find').disabled=false;drawIdeas();checkHealth()}
}
$('#ideas').onclick=async e=>{
 const button=e.target.closest('[data-act]')
 if(!button)return
 const card=button.closest('.idea'),i=displayed()[card.dataset.index],edit=card.querySelector('.edit')
 const action=button.dataset.act
 if(action==='lab')return startIdea(i)
 if(action==='edit'||action==='reject'){
  edit.innerHTML=(action==='edit'?field('revTitle','Title',i.title,1,500)+field('revHook','Hook',i.hook,2,500)+field('revDemo','Angle',i.demo):field('reason','Why reject this idea?',i.reason,2,500))+'<br><button class="active" data-act="'+(action==='edit'?'revise':'rejected')+'">Save</button> <button data-act="cancel">Cancel</button>'
  edit.querySelector('textarea').focus();return
 }
 if(action==='cancel'){edit.innerHTML='';return}
 if(discovering)return notice('Wait for discovery to finish before changing a decision.')
 button.disabled=true
 try{
  const val=id=>edit.querySelector('#'+id)?.value
  ideas=await request('/opportunities',{id:i.id,action,title:val('revTitle'),hook:val('revHook'),demo:val('revDemo'),reason:val('reason')})
  drawIdeas();drawHistory()
 }catch(e){notice(e.message)}finally{button.disabled=false}
}
loadIdeas()
