// Spreadsheet values are processed exclusively inside the authorized browser session.
export const SCHEMA={
 'Settings':3,'Workout Log':17,'Training Plan':5,'Notes & Rest Days':3,'Daily Summary':7,
 'Dashboard Data':3,'Intervals':9,'Hall of Pain':7,'Strength Log':9,'Benchmarks':9,'Historical Hall of Pain':17,'Dashboard Archives':3,'Recovery Data':13,'Garmin Activities':15,'Concept2 Workouts':21,'Apple Health Data':9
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
// Explicit sport keys only. Unknown sports are visible but never inferred into rowing volume.
export function garminKind(type){
 if(['running','trail_running','treadmill_running','track_running','indoor_running','virtual_running','ultra_run'].includes(type))return 'run';
 if(['indoor_rowing','indoor_rowing_v2'].includes(type))return 'erg';
 if(['rowing','on_water_rowing','rowing_v2'].includes(type))return 'row';
 return 'other';
}
const closeSession=(a,w)=>a.distance>0&&a.time>0&&w.distance>0&&w.time>0&&Math.abs(a.distance-w.distance)<=Math.max(50,w.distance*.02)&&Math.abs(a.time-w.time)<=Math.max(90,w.time*.10);
// PM5 results are the preferred source for new erg sessions. Manual records
// remain unchanged, and a unique match supplements only missing measurements.
function concept2Segments(value){
 try{
   const rows=JSON.parse(s(value));
   if(!Array.isArray(rows)||rows.length>1000)return [];
   return rows.filter(r=>r&&typeof r==='object').map(r=>({label:s(r.label).slice(0,80),distance:num(r.distance),time:num(r.seconds),pace:num(r.pace),spm:num(r.spm),hr:num(r.hr),maxHR:num(r.maxHR),rest:num(r.rest),restDistance:num(r.restDistance)}));
 }catch{return []}
}
export function reconcileConcept2(workouts,results,intervalMap,seasonStart='2026-11-30'){
 const official=workouts.map(w=>({...w})),added=[];
 for(const a of results){
   a.status='Outside season';a.match='';
   if(a.date<seasonStart)continue;
   if(a.machine!=='rower'){a.status='Other machine';continue}
   if(!(a.distance>0&&a.time>0)){a.status='Missing distance/time';continue}
   const same=official.filter(w=>w.date===a.date&&w.kind==='erg');
   const exact=official.filter(w=>w.id===a.id),matches=same.filter(w=>closeSession(a,w));
   let w;
   if(exact.length===1&&exact[0].date===a.date&&exact[0].kind==='erg')w=exact[0];
   else if(exact.length){a.status='Review match';continue}
   else if(matches.length===1&&results.filter(b=>b.date===a.date&&b.machine==='rower'&&closeGarmin({...b,kind:garminKind(b.type)},matches[0])).length===1)w=matches[0];
   else if(same.length){a.status='Review match';continue}
   if(w){
     a.status='Matched';a.match=w.id;
     for(const key of ['distance','time','pace','spm','drag','hr','maxHR'])w[key]=w[key]??a[key];
     w.concept2Id=a.id;w.concept2WorkTime=a.time;w.concept2WorkDistance=a.distance;
     w.concept2RestTime=a.restTime;w.concept2RestDistance=a.restDistance;
     if(a.segments.length&&!(intervalMap[w.id]?.length))intervalMap[w.id]=a.segments;
     w.zones=a.zones;
   }else{
     a.status='Included';
     const session={id:a.id,date:a.date,activity:'Erg',kind:'erg',classification:'Concept2 session',distance:a.distance,time:a.time,pace:a.pace??a.time*500/a.distance,spm:a.spm,drag:a.drag,hr:a.hr,maxHR:a.maxHR,zones:a.zones,concept2Id:a.id,concept2WorkTime:a.time,concept2WorkDistance:a.distance,concept2RestTime:a.restTime,concept2RestDistance:a.restDistance,notes:'PM5 work-only summary; intensity not classified',source:'Concept2 Logbook',team:'',cap:'',rest:a.restTime>0?duration(a.restTime)+' total recorded rest':'',rpe:null};
     added.push(session);if(a.segments.length)intervalMap[session.id]=a.segments;
   }
 }
 return [...official,...added].sort(sortDate);
}
// Garmin may include measured interval recovery, while Concept2 reports work.
// Use the alternate metrics solely to identify a unique match, never to add distance.
function closeGarmin(a,w){
 if(closeSession(a,w))return true;
 if(w.concept2Id&&a.kind==='erg'){
   const time=w.concept2WorkTime+(w.concept2RestTime??0),distance=w.concept2WorkDistance+(w.concept2RestDistance??0);
   return closeSession(a,{distance,time});
 }
 return false;
}
export function reconcileGarmin(workouts,activities,seasonStart='2026-11-30'){
 const official=workouts.map(w=>({...w})), added=[];
 for(const a of activities){
   a.kind=garminKind(a.type);a.status='Other sport';a.match='';
   if(a.kind==='other')continue;
   if(a.date<seasonStart){a.status='Outside season';continue;}
   const same=official.filter(w=>w.date===a.date&&w.kind===a.kind);
   const explicit=official.filter(w=>w.id===a.id);
   if(explicit.length===1&&explicit[0].date===a.date&&explicit[0].kind===a.kind){a.status='Matched';a.match=explicit[0].id;}
   else if(explicit.length){a.status='Review match';continue;}
   else {
     const matches=same.filter(w=>closeGarmin(a,w));
     if(matches.length===1&&activities.filter(b=>b.date===a.date&&garminKind(b.type)===a.kind&&closeSession(b,matches[0])).length===1){a.status='Matched';a.match=matches[0].id;}
     else if(same.length|| (['row','erg'].includes(a.kind)&&official.some(w=>w.date===a.date&&['row','erg'].includes(w.kind)))){a.status='Review match';continue;}
     else if(!(a.distance>0&&a.time>0)){a.status='Missing distance/time';continue;}
     else if(activities.some(b=>b.id!==a.id&&b.date===a.date&&garminKind(b.type)===a.kind&&closeSession(a,b))){a.status='Review possible duplicate';continue;}
     else {a.status='Included';added.push({id:a.id,date:a.date,activity:{run:'Run',erg:'Erg',row:'Water rowing'}[a.kind],classification:'Garmin activity',kind:a.kind,distance:a.distance,time:a.time,pace:null,spm:null,notes:'Wearable session; official metrics remain separate',source:'Garmin Connect',hr:a.hr,maxHR:a.maxHR,zones:a.zones,garminId:a.id,team:'',cap:'',rest:'',rpe:null,drag:null});}
   }
   if(a.match){const w=official.find(w=>w.id===a.match);if(w){w.hr=w.hr??a.hr;w.maxHR=w.maxHR??a.maxHR;w.zones=w.zones?.some(x=>x!=null)?w.zones:a.zones;w.garminId=a.id;}}
 }
 return [...official,...added].sort(sortDate);
}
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
 const activitySeen=new Set();
 const activities=rows('Garmin Activities').map(r=>({id:s(r['Garmin activity ID']),date:day(r['Garmin local date']),type:s(r['Activity type']),distance:num(r['Distance (m)']),time:num(r['Duration (s)']),hr:num(r['Avg HR']),maxHR:num(r['Max HR']),gain:num(r['Elevation gain (m)']),loss:num(r['Elevation loss (m)']),zones:[1,2,3,4,5].map(i=>num(r['Zone '+i+' (s)'])),sync:s(r['Last sync (UTC)'])})).filter(a=>a.date&&/^garmin:\d+$/.test(a.id)&&!activitySeen.has(a.id)&&activitySeen.add(a.id)).sort(sortDate);
 const c2Seen=new Set();
 const concept2=rows('Concept2 Workouts').map(r=>({id:s(r['Concept2 workout ID']),date:day(r['Workout date']),machine:s(r.Machine),type:s(r['Workout type']),distance:num(r['Work distance (m)']),time:num(r['Work duration (s)']),pace:num(r['Pace /500m (s)']),spm:num(r.SPM),drag:num(r['Drag factor']),hr:num(r['Avg HR']),maxHR:num(r['Max HR']),restDistance:num(r['Rest distance (m)']),restTime:num(r['Rest duration (s)']),verified:s(r.Verified),zones:[1,2,3,4,5].map(i=>num(r['Zone '+i+' (s)'])),segments:concept2Segments(r['Segments JSON']),sync:s(r['Last sync (UTC)'])})).filter(a=>a.date&&/^c2:\d+$/.test(a.id)&&!c2Seen.has(a.id)&&c2Seen.add(a.id)).sort(sortDate);
 const reconciled=reconcileGarmin(reconcileConcept2(workouts,concept2,intervalMap),activities);
 const recoveryRows=rows('Recovery Data');const recoverySeen=new Set();
 const garminRecovery=recoveryRows.map(r=>({date:day(r['Garmin local date']),source:s(r.Source),steps:num(r.Steps),sleep:num(r['Sleep (min)']),restHR:num(r['Resting HR (bpm)']),hrv:num(r['Overnight HRV (ms)']),activities:num(r['Garmin activities']),activityTime:num(r['Activity time (min)']),sync:s(r['Last sync (UTC)']),coverage:s(r.Coverage),totalCalories:num(r['Total calories (kcal)']),activeCalories:num(r['Active calories (kcal)']),restingCalories:num(r['Resting calories (kcal)'])})).filter(r=>r.date&&r.source==='Garmin Connect'&&!recoverySeen.has(r.date)&&recoverySeen.add(r.date)).sort(sortDate);
 const appleSeen=new Set();
 const appleHealth=rows('Apple Health Data').map(r=>({date:day(r['Local date']),offset:s(r['Day offset']),source:s(r.Source),steps:num(r.Steps),sleep:num(r['Sleep (min)']),restHR:num(r['Resting HR (bpm)']),walkingDistance:num(r['Walking/running distance (m)']),flights:num(r['Flights climbed']),sync:s(r['Last refresh (UTC)'])})).filter(r=>r.date&&r.source==='Apple Health'&&/^[+-]\d{2}:\d{2}$/.test(r.offset)&&!appleSeen.has(r.date)&&appleSeen.add(r.date)).sort(sortDate);
 // The recovery presentation merges only missing values, never adds across sources.
 const recoveryMap=new Map(garminRecovery.map(r=>[r.date,{...r,metricSources:Object.fromEntries(['steps','sleep','restHR','hrv','totalCalories','activeCalories','restingCalories'].filter(k=>r[k]!=null).map(k=>[k,'Garmin Connect']))}]));
 for(const a of appleHealth){
   const existing=recoveryMap.get(a.date);
   const r=existing??{date:a.date,source:'Apple Health',sync:a.sync,metricSources:{}};
   for(const key of ['steps','sleep','restHR','walkingDistance','flights'])if(r[key]==null&&a[key]!=null){r[key]=a[key];r.metricSources[key]='Apple Health'}
   r.appleOffset=a.offset;r.appleSync=a.sync;
   if(existing&&Object.values(r.metricSources).includes('Apple Health'))r.source='Garmin + Apple Health';
   recoveryMap.set(a.date,r);
 }
 const recovery=[...recoveryMap.values()].sort(sortDate);
 return {appleHealth,hasAppleHealthTab:Boolean(raw['Apple Health Data']),garminRecovery,concept2,hasConcept2Tab:Boolean(raw['Concept2 Workouts']),activities,hasActivitiesTab:Boolean(raw['Garmin Activities']),officialWorkouts:workouts,recovery,hasRecoveryTab:Boolean(raw['Recovery Data']),workouts:reconciled,intervalMap,hall:hall.sort(sortDate),benchmarks,plans,notes,lifts,settings,hasWorkoutTab:workoutRows.length>0||Boolean(raw['Workout Log']?.length),missing:Object.keys(SCHEMA).filter(k=>!['Dashboard Archives','Recovery Data','Garmin Activities','Concept2 Workouts','Apple Health Data'].includes(k)&&!raw[k])};
}
export function totals(workouts){const ds=k=>sum(workouts.filter(w=>w.kind===k),w=>w.distance);const erg=ds('erg'),run=ds('run'),row=ds('row');return {erg,run,row,total:erg+run+row,seconds:sum(workouts,w=>w.time),sessions:workouts.length,days:new Set(workouts.map(w=>w.date)).size,gym:workouts.filter(w=>w.kind==='gym').length,hard:workouts.filter(hard).length}}
export function series(workouts,days,end=today()){return Array.from({length:days},(_,i)=>{const date=addDays(end,i-days+1);return {date,...totals(workouts.filter(w=>w.date===date))}})}
export function recordGroups(benchmarks){const map=new Map();for(const b of benchmarks){const k=b.test+'|'+b.cap;const v=map.get(k)??[];v.push(b);map.set(k,v)}return [...map.values()].map(a=>{const byTime=a.filter(b=>b.pace>0).sort((a,b)=>a.pace-b.pace);return {name:a[0].test,cap:a[0].cap,best:byTime[0]??a[0],history:a,previous:byTime[1]??null}})}
export function finishing(h){const pace=h.workout?.pace,last=h.segments.at(-1)?.pace;return pace>0&&last>0?pace-last:null}
