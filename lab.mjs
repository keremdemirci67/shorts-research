import {randomUUID} from 'node:crypto'
import {library,read,save,now,text,requireText} from './library.mjs'
import {memory,paper} from './opportunities.mjs'
import {sections,anglesTask,angleKeys,hooksTask,hookKeys,generate,write,checkScript,verifyNumbers,evidenceText} from './writer.mjs'

const fields=Object.keys(sections)
export const projects=()=>read('script-lab',{projects:[]}).projects
export async function lab(input,options={}){
 const {action,model}=input
 const project=input.project
 const id=project.id||randomUUID()
 const previous=projects().find(p=>p.id===id)
 if(project.id&&!previous)throw Error('Unknown project')
 if(previous&&project.updated!==previous.updated)throw Error('A newer version exists. Reopen this project before saving.')
 const p={id,title:requireText(project.title,500),topic:text(project.topic,3000),source:text(project.source,80),
  angle:text(project.angle),hook:text(project.hook,1800),notes:text(project.notes,3000),observed:text(project.observed,2500),
  mode:project.mode,angles:(project.angles||[]).slice(0,3).map(x=>text(x)),hooks:(project.hooks||[]).slice(0,5).map(x=>text(x)),
  batch:previous?.batch||options.batch,model,versions:previous?.versions||[],approved:previous?.approved}
 if(!['explainer','experiment','observed'].includes(p.mode))throw Error('Choose a format.')
 if(p.source){
  if(previous?.source===p.source&&previous.evidence)p.evidence=previous.evidence
  else{
   const lib=library(),row=lib.rows.get(p.source)
   if(!row)throw Error('Reference unavailable. Choose a Reel from Explorer.')
   p.evidence=lib.evidence(row)
  }
  p.paper=previous?.source===p.source&&previous.paper||await paper(p.evidence)
 }
 if(p.mode==='observed'&&previous?.mode==='experiment'&&action==='approve'&&previous.script?.payoff===project.script?.payoff)throw Error('Replace the conditional payoff with the observed result first.')
 const data={title:p.title,topic:p.topic,source:p.evidence,paper:p.paper,format:p.mode,editorNotes:p.notes,angle:p.angle,
  observed:p.mode==='observed'?p.observed:undefined}
 const prefs=memory()
 const script=Object.fromEntries(fields.map(k=>[k,text(project.script?.[k],1800)]))
 if(p.mode!=='experiment')script.alternative=''
 const feedback=text(input.feedback,1200)
 let result=script
 if(action==='angles'){
  p.angles=Object.values(await generate(model,anglesTask,data,angleKeys,()=>{},prefs))
 }else if(action==='hooks'){
  if(!p.angle)throw Error('Select or write an angle.')
  p.hooks=Object.values(await generate(model,hooksTask,data,hookKeys,()=>{},prefs))
 }else if(['write','revise','save','approve'].includes(action)){
  if(p.mode==='observed'&&!p.observed&&action!=='save')throw Error('Enter what you actually observed.')
  if(action==='write'){
   if(!p.evidence&&!p.topic&&!p.angle)throw Error('Choose a Reel or add a topic.')
   const attempts=options.attempts||[]
   result=await write(model,data,p.mode,p.hook,prefs,{...options,attempts})
   p.hook=result.hook
   p.review=attempts.at(-1)?.review
   if(p.batch&&p.review)p.notes=[p.notes,'Kaynak alıntısı — '+p.review.quote,'Editör — '+p.review.reason].join('\n').slice(0,3000)
  }
  if(action==='revise'){
   const key=input.section
   if(!fields.includes(key)||!script[key]||!feedback)throw Error('Choose a nonempty section and enter feedback.')
   const task='Yalnız '+sections[key]+' bölümünü tamamen farklı sözcüklerle yeniden yaz. Metnin başka bir bölümündeki cümleyi kullanma. Yalnızca yeni bölüm. '+(p.mode==='experiment'?'Deney henüz yapılmadı. Sonuç bölümleri koşullu kalmalı. ':'')+'\nİstenen değişiklik: '+feedback
   const patch=await generate(model,task,{...data,script,feedback},[key],o=>{
    if(Object.values(script).includes(o[key]))throw Error('Change the requested section')
    checkScript({...script,...o},p.mode)
    if(p.evidence)verifyNumbers(o[key],evidenceText(data))
   },prefs)
   result={...script,...patch}
  }
  if(action==='approve'){
   if(p.mode==='experiment')throw Error('Record the observed result, then finalize your script.')
   if(!input.verified||fields.some(k=>k!=='alternative'&&!result[k]))throw Error('Complete all sections and confirm your fact check first.')
   checkScript(result,p.mode)
   if(p.evidence)verifyNumbers(Object.values(result).join(' '),evidenceText(data))
  }
  const add=(s,kind)=>{
   const last=p.versions.at(-1)
   if(!Object.values(s).some(Boolean))return
   const context={mode:p.mode,angle:p.angle,title:p.title,notes:p.notes,observed:p.observed,topic:p.topic}
   if(fields.every(k=>last?.script[k]===s[k])&&JSON.stringify(last?.context)===JSON.stringify(context))return
   p.versions.push({at:now(),kind,script:s,context,review:kind==="write"?p.review:undefined,model:['write','revise'].includes(kind)?model:null,
    feedback:kind==='revise'?feedback:'',section:kind==='revise'?input.section:''})
  }
  if(action==='revise'||action==='write')add(script,'edit')
  add(result,action)
  if(action==='approve')p.approved=p.versions.length
 }else throw Error('Unknown writing action')
 if(action==='angles'||action==='hooks'){
  const last=p.versions.at(-1)
  if(Object.values(script).some(Boolean)&&!fields.every(k=>last?.script[k]===script[k]))p.versions.push({at:now(),kind:'edit',script,context:{mode:p.mode,angle:p.angle,title:p.title,notes:p.notes,observed:p.observed,topic:p.topic}})
 }
 if(action==='revise'&&input.section==='hook')p.hook=result.hook
 p.script=result
 p.updated=now()
 const all=projects()
 if(all.find(x=>x.id===id)?.updated!==previous?.updated)throw Error('A newer version exists. Reopen the project.')
 save('script-lab',{projects:[p,...all.filter(x=>x.id!==id)]})
 return p
}
