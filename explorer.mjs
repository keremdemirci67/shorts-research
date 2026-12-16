import {readFileSync, existsSync, writeFileSync, renameSync} from 'node:fs';
const base = new URL('./.local/reels-research/', import.meta.url);
const file = name => new URL(name,base);
const read = name => JSON.parse(readFileSync(file(name),'utf8'));
const saved = 'saved-ideas.json';
function library(name) {
  const path = name+'-library.json';
  return new Map((existsSync(file(path)) ? read(path).records : []).map(r=>[r.permalink,r]));
}
function pick(r,keys) {
  return r && Object.fromEntries(keys.split(' ').map(k=>[k,r[k]]));
}
function records(bookmarks) {
  const market = read('market-reels.json'), audio = library('spoken'), frames = library('visual');
  const rows = new Map(Object.entries(bookmarks));
  for(const r of market.rows) {
    const id = /^https:\/\/(?:www\.)?instagram\.com\/reel\/([\w-]+)\/?$/.exec(r.permalink)?.[1];
    if(!id) continue;
    rows.set(id,{id,...pick(r,'creator market permalink caption publishedAt observedAt views likes comments median outlierRatio latestInterval topics topicIds tools formats history')});
  }
  return {asOf:market.asOf,rows:[...rows.values()].map(r=>{
    const v=frames.get(r.permalink);
    return {...r,saved:Object.hasOwn(bookmarks,r.id),
      sheet:!!v?.frameSheet && existsSync(file('visual-frames/'+r.id+'.jpg')),
      spoken:pick(audio.get(r.permalink),'status hook hookStart firstFiveSeconds transcript caution analysis'),
      visual:pick(v,'opening layout duration firstProductOrExample laterBeat payoff technique complexity confidence metrics sceneCandidates analysis')};
  })};
}
export function explorer(req,res,path) {
  if(path!=='/' && !path.startsWith('/explorer/')) return false;
  function send(type,data,status=200) {
    res.writeHead(status,{'Content-Type':type,'Cache-Control':type==='image/jpeg'?'private,max-age=3600':'no-store',
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
      'Referrer-Policy':'no-referrer'});
    res.end(data);
    return true;
  }
  const error = status=>send('text/plain','Explorer request failed',status);
  const host=req.headers.host;
  if(!['127.0.0.1:8765','localhost:8765'].includes(host)) return error(403);
  try {
    if(req.method==='GET'){
      if(path==='/') return send('text/html; charset=utf-8',readFileSync(new URL('./explorer.html',import.meta.url)));
      if(path==='/explorer/app.js') return send('text/javascript; charset=utf-8',readFileSync(new URL('./explorer.js',import.meta.url)));
      const frame=/^\/explorer\/([\w-]+)\.jpg$/.exec(path);
      if(frame) return send('image/jpeg',readFileSync(file('visual-frames/'+frame[1]+'.jpg')));
    }
    const bookmarks=existsSync(file(saved))?read(saved):{};
    if(req.method==='GET' && path==='/explorer/data') return send('application/json',JSON.stringify(records(bookmarks)));
    const id=/^\/explorer\/ideas\/([\w-]+)$/.exec(path)?.[1];
    if(!id || !['PUT','DELETE'].includes(req.method)) return error(404);
    if(req.headers.origin!=='http://'+host) return error(403);
    if(req.method==='DELETE') delete bookmarks[id];
    else {
      const row=records(bookmarks).rows.find(r=>r.id===id);
      if(!row) return error(404);
      const {spoken,visual,sheet,saved:flag,...snapshot}=row;
      bookmarks[id]=snapshot;
    }
    writeFileSync(file(saved+'.tmp'),JSON.stringify(bookmarks,null,2),{mode:0o600});
    renameSync(file(saved+'.tmp'),file(saved));
    return send('application/json','{}');
  } catch {return error(500)}
}
