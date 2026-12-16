const $=s=>document.querySelector(s), grid=$('#grid'), modal=$('#modal'), q=$('#q'), sort=$('#sort'), creator=$('#creator'), age=$('#age')
let rows=[],market='',onlySaved=false,limit=18,filtered=[]
const esc=s=>String(s??'Unavailable').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const num=n=>n==null?'—':n.toLocaleString('en-US',{maximumFractionDigits:1})
const date=(d,full=false)=>d?new Date(d).toLocaleString('en-GB',{timeZone:'Europe/Istanbul',dateStyle:'medium',...(full?{timeStyle:'short'}:{})}):'Date unknown'
const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i')
const hours=r=>(Date.now()-r.published)/3600000
const ageText=r=>!Number.isFinite(hours(r))||hours(r)<0?'Age unknown':hours(r)<1?Math.floor(hours(r)*60)+'m ago':hours(r)<24?Math.floor(hours(r))+'h ago':Math.floor(hours(r)/24)+'d ago'
const icon=(path,fill=false)=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="'+(fill?'currentColor':'none')+'"><path d="'+path+'"/></svg>'
const save=r=>'<button data-save="'+r.id+'" aria-pressed="'+r.saved+'" class="'+(r.saved?'active':'')+'">'+icon('M6 3h12v18l-6-4-6 4z',r.saved)+(r.saved?'Saved':'Save Idea')+'</button>'
const develop=r=>'<button data-lab="'+r.id+'">Script Lab</button>'
const link=r=>'<a href="'+r.permalink+'" target="_blank" rel="noopener noreferrer">Watch Reel '+icon('M6 18L18 6M6 6h12v12')+'</a>'
const stats=r=>'<div class="row stats"><b>'+num(r.views)+'</b> views <span title="Views divided by creator median" class="score '+(r.outlierRatio>3?'hot':'')+'">'+(r.outlierRatio==null?'Score unknown':r.outlierRatio.toFixed(2)+'× median')+'</span></div><time>'+date(r.publishedAt)+' · '+ageText(r)+'</time>'
const speed=r=>sort.value==='growth'?'<p>Latest interval · '+num(r.growth)+' views/h</p>':sort.value==='velocity'?'<p>Lifetime average · '+num(r.velocity)+' views/h</p>':''
function card(r){
 const film=r.sheet?'<div class="film" aria-label="Sampled frames">'+[[0,0],[50,0],[75,48.03]].map(([x,y])=>'<i style="background-image:url(/explorer/'+r.id+'.jpg);background-position:'+x+'% '+y+'%"></i>').join('')+'<small>Sampled frames</small></div>':'<div class="plain">'+icon('M2 4h20v16H2zM2 17l6-6 4 4 3-3 7 7')+'No local thumbnail</div>'
 return '<article data-id="'+r.id+'">'+film+'<div class="body"><div class="row"><button class="who">@'+esc(r.creator)+'</button><span class="tag push">'+(r.market==='TR'?'Turkish':'Foreign')+'</span></div>'+stats(r)+speed(r)+'<div class="cap">'+esc(r.caption||'Caption unavailable')+'</div></div><footer>'+link(r)+develop(r)+save(r)+'</footer></article>'
}
function creators(){
 creator.replaceChildren(new Option('All creators',''),...[...new Set(rows.filter(r=>!market||r.market===market).map(r=>r.creator))].sort().map(c=>new Option('@'+c,c)))
 document.querySelectorAll('[data-market]').forEach(b=>b.classList.toggle('active',b.dataset.market===market))
}
function render(reset=true){
 if(reset)limit=18
 const terms=norm(q.value.trim()).split(/\s+/), key=sort.value
 filtered=rows.filter(r=>(!onlySaved||r.saved)&&(!market||market===r.market)&&(!creator.value||creator.value===r.creator)&&(!age.value||(hours(r)>=0&&hours(r)<=+age.value))&&terms.every(t=>r.index.includes(t)))
 filtered.sort((a,b)=>((b[key]??-Infinity)-(a[key]??-Infinity))||b.views-a.views)
 $('#saved').classList.toggle('active',onlySaved)
 $('#count').textContent=rows.filter(r=>r.saved).length
 $('#result').textContent=num(filtered.length)+(onlySaved?' saved':'')+(filtered.length===1?' Reel':' Reels')
 $('#reset').hidden=!(market||age.value||creator.value||q.value)
 grid.innerHTML=filtered.slice(0,limit).map(card).join('')||'<p class="dim">'+(onlySaved&&!rows.some(r=>r.saved)?'Use Save Idea on a Reel to keep it here.':'No matching Reels. Try a broader date range or search.')+'</p>'
 $('#more').hidden=filtered.length<=limit
}
function section(title,html,open=false){
 return '<details '+(open?'open':'')+'><summary>'+title+'</summary>'+html+'</details>'
}
const line=(k,v)=>'<p><b>'+k+'</b><br>'+esc(v||'Unavailable')+'</p>'
function inspect(r){
 const s=r.spoken,v=r.visual,h=r.history||[],a=s?.analysis||v?.analysis
 const history='<table><tr><th>Observed (TR)</th><th>Views</th><th>Likes</th><th>Comments</th></tr>'+h.map(t=>'<tr><td>'+date(t.at,true)+'</td><td>'+num(t.views)+'</td><td>'+num(t.likes)+'</td><td>'+num(t.comments)+'</td></tr>').join('')+'</table>'
 const beat=(label,b)=>b?line(label+' · '+num(b.time)+'s',b.observation)+(b.nearbySpeech?line('Nearby speech',b.nearbySpeech):''):''
 modal.innerHTML='<div class="actions"><b>@'+esc(r.creator)+'</b><div class="push">'+link(r)+'</div>'+develop(r)+save(r)+'<button aria-label="Close" id="close">✕</button></div><div class="detail">'+stats(r)+'<p>'+num(r.likes)+' likes · '+num(r.comments)+' comments · '+num(r.median)+' median views</p>'+
 section('Performance history','<p>Lifetime average at observation · '+num(r.velocity)+' views/h</p>'+(r.latestInterval?'<p class="note">Latest interval · '+num(r.latestInterval.delta)+' views over '+num(r.latestInterval.hours)+' h · '+num(r.growth)+' views/h</p>':'<p>Recent growth unavailable. Two observations required.</p>')+(h.length?history:'No snapshots available'),true)+
 section('Spoken hook & transcript',s?.transcript?'<p class="dim">Whisper · '+esc(s.status)+' · May contain errors</p>'+(s.caution?'<p>'+esc(s.caution)+'</p>':'')+line('Spoken hook',s.hook)+line('First five seconds',s.firstFiveSeconds)+line('Transcript',s.transcript):'<p>Transcript unavailable. '+esc(s?.status?.replaceAll('_',' ')||'No audio record.')+'</p>')+
 section('Visual analysis & frames',(r.sheet?'<a target="_blank" href="/explorer/'+r.id+'.jpg"><img alt="Timestamped reference frames" src="/explorer/'+r.id+'.jpg"></a>':'<p>No local reference frames.</p>')+(v?'<p class="dim">Editorial interpretation · '+esc(v.confidence?.interpretation||'unknown')+' confidence · '+num(v.duration)+' s · '+num(v.metrics?.changesPerMinute)+' candidate changes/min</p>'+line('Opening',v.opening)+beat('Example',v.firstProductOrExample)+beat('Later beat',v.laterBeat)+beat('Estimated payoff',v.payoff)+line('Technique',v.technique)+line('Complexity',v.complexity):'<p>Visual analysis unavailable.</p>'))+
 (a?section('Story analysis',Object.entries(a).map(([k,v])=>line(esc(k),v)).join('')):'')+
 section('Original caption','<p>'+esc(r.caption||'Caption unavailable')+'</p>',true)+'</div>'
 modal.showModal();modal.scrollTop=0
}
function fail(msg){$('#error').hidden=false;$('#error').textContent=msg}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button')
 if(b?.dataset.lab){modal.close();startReel(b.dataset.lab);return}
 if(b?.dataset.save){
  const r=rows.find(r=>r.id===b.dataset.save)
  b.disabled=true
  try{
   const res=await fetch('/explorer/ideas/'+r.id,{method:r.saved?'DELETE':'PUT'})
   if(!res.ok)throw Error()
   r.saved=!r.saved;$('#error').hidden=true
   if(modal.open)b.outerHTML=save(r)
   render(false)
  }catch{b.disabled=false;fail('Could not update saved ideas. Please retry.')}
 }else if(b?.id==='close'||e.target===modal)modal.close()
 else if(b?.dataset.market!==undefined){market=b.dataset.market;creators();render()}
 else if(!e.target.closest('a')&&e.target.closest('article'))inspect(rows.find(r=>r.id===e.target.closest('article').dataset.id))
})
$('#more').onclick=()=>{limit+=18;render(false)}
function clearFilters(){market='';q.value=age.value='';creators();render()}
$('#reset').onclick=clearFilters
$('#saved').onclick=()=>{onlySaved=!onlySaved;clearFilters()}
for(const el of [age,creator,sort,q])el.oninput=()=>render()
async function load(){
 const res=await fetch('/explorer/data')
 const data=await res.json()
 rows=data.rows
 for(const r of rows){
  r.published=Date.parse(r.publishedAt)
  r.index=norm([r.id,'@'+r.creator,r.caption,r.topics,r.topicIds,r.tools,r.formats,r.spoken?.transcript,r.visual?.opening].flat().join(' '))
  r.growth=r.latestInterval?.vph
  const duration=(Date.parse(r.observedAt)-r.published)/3600000
  r.velocity=duration>0&&r.views!=null?r.views/duration:null
 }
 $('#stamp').textContent=new Set(rows.map(r=>r.creator)).size+' creators · Local snapshot '+date(data.asOf,true)+' TRT'
 const selected=creator.value;creators();creator.value=selected;render()
}
load().catch(()=>fail('Could not load the local research library.'))
