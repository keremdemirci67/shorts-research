import {collectMarketAccount} from './reels-research.mjs';
import config from './market-config.json' with {type:'json'};
import {readFileSync,writeFileSync,renameSync,existsSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const dir=resolve(process.env.REELS_REPORT_DIR||'.local/reels-research');
const read=name=>JSON.parse(readFileSync(dir+'/'+name+'.json'));
const save=(name,data)=>{
  const path=dir+'/'+name+'.json';
  writeFileSync(path+'.tmp',JSON.stringify(data),{mode:0o600});
  renameSync(path+'.tmp',path);
};
mkdirSync(dir+'/market-history',{recursive:true,mode:0o700});
const latest=read('latest');
const foreign=latest.creators.map(a=>a.creator);
const handles=[...config.turkish,...foreign];
let stopped=false;
for(const handle of handles){
  if(!/^[\w.]{1,30}$/.test(handle))throw Error('Invalid handle');
  const key='market-history/'+handle;
  const state=existsSync(dir+'/'+key+'.json')?read(key):{creator:handle,market:foreign.includes(handle)?'foreign':'TR',history:{}};
  function add(account){
    const {fetchedAt,reels,...info}=account;
    if(!reels.length)return;
    state.archive??={};
    for(const old of state.window?.reels??[]){
      if(!reels.some(r=>r.permalink===old.permalink))state.archive[old.permalink]={...old,median:state.window.medianViews};
    }
    state.window={...info,fetchedAt,reels:reels.map(({videoUrl,...row})=>{
      const h=state.history[row.permalink]??=[];
      if(row.observedAt)return row;
      if(!h.some(p=>p.at===fetchedAt)){
        h.push({at:fetchedAt,views:row.views,likes:row.likes,comments:row.comments,publishedAt:row.publishedAt});
        h.sort((a,b)=>a.at.localeCompare(b.at));
      }
      return {...row,observedAt:fetchedAt,firstSeen:h[0].at};
    })};
  }
  if(state.market==='foreign'){
    if(!state.window&&handle==='aiwithremy'&&existsSync(dir+'/pilot-aiwithremy.json'))add(read('pilot-aiwithremy').creators[0]);
    const prior=latest.creators.find(a=>a.creator===handle);
    if(!state.window||prior.fetchedAt>state.window.fetchedAt)add(prior);
  }
  if(state.attempt && Date.now()-Date.parse(state.attempt.at)<20*3600000 && !process.argv.includes('--refresh'))continue;
  const a=stopped?{status:'skipped',issue:'Meta limit or credential error',reels:[],fetchedAt:new Date().toISOString()}:
    await collectMarketAccount(handle,state.window?.reels);
  state.attempt={at:a.fetchedAt,status:a.status,issue:a.issue};
  if(a.stopRun)stopped=true;
  if(!a.issue||!state.window)add(a);
  save(key,state);
  console.log(handle,a.reels.length,a.followers,a.reels.filter(r=>r.outlier).length,a.issue??'');
}
