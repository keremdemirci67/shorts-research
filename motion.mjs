const hours=(a,b)=>(Date.parse(a)-Date.parse(b))/36e5
const round=n=>Number.isFinite(n)?Math.round(n*100)/100:null
export function motion(h){
 const valid=h.filter(x=>Number.isFinite(x.views));
 const intervals=valid.slice(1).map((x,i)=>{
  const dt=hours(x.at,valid[i].at),delta=x.views-valid[i].views;
  return {from:valid[i].at,to:x.at,delta,hours:round(dt),vph:dt>0&&delta>=0?round(delta/dt):null}
 });
 const a=intervals.at(-2),b=intervals.at(-1);
 return {latestInterval:b??null,accelerationVph2:a?.vph!=null&&b?.vph!=null?round((b.vph-a.vph)/((a.hours+b.hours)/2)):null};
}
