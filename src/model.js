// Spreadsheet values are processed exclusively inside the authorized browser session.
export const SCHEMA={
 'Settings':3,'Workout Log':17,'Training Plan':5,'Notes & Rest Days':3,'Daily Summary':7,
 'Dashboard Data':3,'Intervals':9,'Hall of Pain':7,'Strength Log':9,'Benchmarks':9,'Historical Hall of Pain':17,'Dashboard Archives':3,'Recovery Data':13
};
export const num=v=>{if(v===null||v===undefined||String(v).trim()==='')return null;const n=Number(String(v).replace(/,/g,''));return Number.isFinite(n)?n:null};
export function day(v){
 if(typeof v==='number'&&v>20000&&v<100000)return new Date(Date.UTC(1899,11,30)+Math.floor(v)*86400000).toISOString().slice(0,10);
 const s=String(v??'').trim();
 if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;
 const m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
 return m?m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0'):'';
}
export function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function addDays(s,n){const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export function seconds(v){if(v==null)return '—';const t=Math.round(v*10);return Math.floor(t/600)+':'+String(Math.floor(t/10)%60).padStart(2,'0')+'.'+t%10}
export function duration(v){if(v==null)return '—';return v>=3600?(v/3600).toFixed(1)+' h':Math.round(v/60)+' min'}
export const watts=p=>p>0?2.8/Math.pow(p/500,3):null;
export const km=m=>m===null?'—':(m/1000).toLocaleString(undefined,{maximumFractionDigits:1})+' km';
const sum=(a,f)=>a.reduce((s,r)=>s+(f(r)||0),0);
const s=v=>String(v??'').trim();
const sortDate=(a,b)=>b.date.localeCompare(a.date);
function records(rows){const head=rows?.[0]??[];return (rows??[]).slice(1).filter(r=>r.some(x=>s(x))).map(r=>Object.fromEntries(head.map((key,i)=>[s(key),r[i]??''])))}
export function category(activity){
 const a=s(activity).toLowerCase();
 return /erg/.test(a)?'erg':/run|treadmill/.test(a)?'run':/row|water/.test(a)?'row':/gym|strength|lift/.test(a)?'gym':'other';
}
export const hard=w=>/pieces|test|hard steady|threshold|race|at\b/i.test(w.classification);
export function buildModel(raw){
 const rows=n=>records(raw[n]);const settings=Object.fromEntries(rows('Settings').map(r=>[s(r.Setting),s(r.Value)]));
 const workoutRows=rows('Workout Log');
 const seen=new Set();const workouts=workoutRows.map(r=>({id:s(r['Workout ID']),date:day(r.Date),activity:s(r.Activity),classification:s(r.Classification),distance:num(r['Distance (m)']),time:num(r['Duration (s)']),pace:num(r['Pace /500m (s)']),spm:num(r.SPM),notes:s(r['Exercises / notes']),source:s(r['Source / verification']),rpe:num(r['RPE (1–10)']),hr:num(r['Avg HR']),maxHR:num(r['Max HR']),drag:num(r['Drag factor']),cap:s(r['Rate cap']),rest:s(r['Rest / interval prescription']),team:s(r['Team / independent']),kind:category(r.Activity)})).filter(w=>w.date&&w.id&&!seen.has(w.id)&&seen.add(w.id)).sort(sortDate);
 const intervalMap={};for(const r of rows('Intervals')){const id=s(r['Workout ID']);if(!id)continue;(intervalMap[id]??=[]).push({label:s(r.Segment),distance:num(r['Distance (m)']),time:num(r['Duration (s)']),pace:num(r['Pace /500m (s)']),spm:num(r.SPM),hr:num(r.HR),rest:num(r['Rest (s)'])})}
 const byId=Object.fromEntries(workouts.map(w=>[w.id,w]));
 const hall=rows('Hall of Pain').map(r=>({id:s(r['Workout ID']),date:day(r.Date),title:s(r.Title),category:s(r.Category),finalLabel:s(r['Final segment label']),reason:s(r['Reason featured']),notes:s(r.Notes),workout:byId[s(r['Workout ID'])],segments:intervalMap[s(r['Workout ID'])]??[],historical:false})).filter(h=>h.id&&h.date);
 const featured=new Set(hall.map(h=>h.id));for(const w of workouts){if(!featured.has(w.id)&&w.kind==='erg'&&w.time>=5400&&/steady/i.test(w.classification)&&!/interval|×|\bx\s*\d|rest/i.test(w.rest)){hall.push({id:w.id,date:w.date,title:'Long steady state',category:'Endurance',reason:'Continuous session ≥ 90 minutes',notes:'',workout:w,segments:intervalMap[w.id]??[],historical:false})}}
 for(const r of rows('Historical Hall of Pain')){const id=s(r['Workout ID']);if(!id||featured.has(id))continue;const segs=[1,2,3,4,5].map(i=>({label:String(i),pace:num(r['Split '+i]),distance:null,time:null})).filter(x=>x.pace!=null);hall.push({id,date:day(r.Date),title:s(r.Title),category:s(r.Category),finalLabel:s(r['Segment length']),reason:'Historical',notes:s(r.Notes),workout:{distance:num(r['Distance (m)']),time:num(r['Work duration (s)']),pace:num(r['Avg pace (s/500m)']),spm:num(r.SPM),rest:'',cap:''},segments:segs,historical:true})}
 const benchmarks=rows('Benchmarks').map(r=>({date:day(r.Date),id:s(r['Workout ID']),test:s(r['Test / prescription']),distance:num(r['Distance (m)']),time:num(r['Time (s)']),pace:num(r['Pace /500m (s)']),spm:num(r.SPM),cap:s(r['Rate cap']),notes:s(r.Notes)})).filter(b=>b.date&&b.test).sort(sortDate);
 const plans=rows('Training Plan').map(r=>({date:day(r.Date),session:s(r['Planned session']),prescription:s(r['Coach prescription']),cap:s(r['Rate cap']),notes:s(r.Notes)})).filter(r=>r.date).sort(sortDate);
 const notes=rows('Notes & Rest Days').map(r=>({date:day(r.Date),type:s(r.Type),notes:s(r.Notes)})).filter(r=>r.date).sort(sortDate);
 const lifts=rows('Strength Log').map(r=>({id:s(r['Workout ID']),date:day(r.Date),exercise:s(r.Exercise),set:s(r.Set),reps:num(r.Reps),weight:num(r.Weight),unit:s(r.Unit),rpe:num(r.RPE),notes:s(r.Notes)})).filter(r=>r.date&&r.exercise).sort(sortDate);
 const recoveryRows=rows('Recovery Data');const recoverySeen=new Set();
 const recovery=recoveryRows.map(r=>({date:day(r['Garmin local date']),source:s(r.Source),steps:num(r.Steps),sleep:num(r['Sleep (min)']),restHR:num(r['Resting HR (bpm)']),hrv:num(r['Overnight HRV (ms)']),activities:num(r['Garmin activities']),activityTime:num(r['Activity time (min)']),sync:s(r['Last sync (UTC)']),coverage:s(r.Coverage),totalCalories:num(r['Total calories (kcal)']),activeCalories:num(r['Active calories (kcal)']),restingCalories:num(r['Resting calories (kcal)'])})).filter(r=>r.date&&r.source==='Garmin Connect'&&!recoverySeen.has(r.date)&&recoverySeen.add(r.date)).sort(sortDate);
 return {recovery,hasRecoveryTab:Boolean(raw['Recovery Data']),workouts,intervalMap,hall:hall.sort(sortDate),benchmarks,plans,notes,lifts,settings,hasWorkoutTab:workoutRows.length>0||Boolean(raw['Workout Log']?.length),missing:Object.keys(SCHEMA).filter(k=>!['Dashboard Archives','Recovery Data'].includes(k)&&!raw[k])};
}
export function totals(workouts){const ds=k=>sum(workouts.filter(w=>w.kind===k),w=>w.distance);const erg=ds('erg'),run=ds('run'),row=ds('row');return {erg,run,row,total:erg+run+row,seconds:sum(workouts,w=>w.time),sessions:workouts.length,days:new Set(workouts.map(w=>w.date)).size,gym:workouts.filter(w=>w.kind==='gym').length,hard:workouts.filter(hard).length}}
export function series(workouts,days,end=today()){return Array.from({length:days},(_,i)=>{const date=addDays(end,i-days+1);return {date,...totals(workouts.filter(w=>w.date===date))}})}
export function recordGroups(benchmarks){const map=new Map();for(const b of benchmarks){const k=b.test+'|'+b.cap;const v=map.get(k)??[];v.push(b);map.set(k,v)}return [...map.values()].map(a=>{const byTime=a.filter(b=>b.pace>0).sort((a,b)=>a.pace-b.pace);return {name:a[0].test,cap:a[0].cap,best:byTime[0]??a[0],history:a,previous:byTime[1]??null}})}
export function finishing(h){const pace=h.workout?.pace,last=h.segments.at(-1)?.pace;return pace>0&&last>0?pace-last:null}
