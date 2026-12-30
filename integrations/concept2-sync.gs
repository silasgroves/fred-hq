/** @OnlyCurrentDoc
 * Owner-only Concept2 importer. Install as a separate file in the bound
 * Training HQ Apps Script project. Never deploy as a web app.
 * CONCEPT2_API_TOKEN belongs in Script properties, not source.
 */
const C2_HEADERS = ["Concept2 workout ID","Workout date","Machine","Workout type","Work distance (m)","Work duration (s)","Pace /500m (s)","SPM","Drag factor","Avg HR","Max HR","Rest distance (m)","Rest duration (s)","Verified","Zone 1 (s)","Zone 2 (s)","Zone 3 (s)","Zone 4 (s)","Zone 5 (s)","Segments JSON","Last sync (UTC)"];
const C2_FROM = '2026-11-30';
function c2Num(v, min=0, max=Number.MAX_SAFE_INTEGER) {
  if (v===null || v===undefined || v==='' || !['string','number'].includes(typeof v)) return '';
  const n=Number(v); return Number.isFinite(n)&&n>=min&&n<=max?n:'';
}
function c2Seconds(v) { const n=c2Num(v); return n===''?'':n/10; }
function c2Date(v) {
  const s=String(v||'').slice(0,10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const d=new Date(s+'T00:00:00Z');
  return !isNaN(d)&&d.toISOString().slice(0,10)===s?s:'';
}
function c2Fetch() {
  const token=PropertiesService.getScriptProperties().getProperty('CONCEPT2_API_TOKEN');
  if (!token || !token.trim()) throw new Error('Set CONCEPT2_API_TOKEN in Script properties.');
  const rows=[]; let total;
  for(let page=1;page<=40;page++) {
    let res;
    try { res=UrlFetchApp.fetch('https://log.concept2.com/api/users/me/results?from='+C2_FROM+'&type=rower&page='+page,
      {headers:{Authorization:'Bearer '+token.trim(),Accept:'application/json'},muteHttpExceptions:true,followRedirects:false,validateHttpsCertificates:true}); }
    catch (_) {throw new Error('Concept2 network request failed. No records written.');}
    const status=res.getResponseCode();
    if(status!==200) throw new Error('Concept2 HTTP '+status+'. No records written.');
    let obj;try {obj=JSON.parse(res.getContentText());}catch(_){throw new Error('Invalid Concept2 response. No records written.');}
    const p=obj.meta?.pagination;
    const n=Number(p?.total_pages);
    if(!Array.isArray(obj.data)||Number(p?.current_page)!==page||!Number.isInteger(n)||n<0||n>40|| (total!==undefined&&n!==total))
      throw new Error('Unexpected Concept2 pagination. No records written.');
    total=n;rows.push(...obj.data);
    if(page>=total) return rows;
  }
  throw new Error('Concept2 page limit reached. No records written.');
}
function c2Segments(a) {
  const w=a.workout;
  if(!w||typeof w!=='object')return '';
  const list=Array.isArray(w.intervals)&&w.intervals.length?w.intervals:w.splits;
  if(!Array.isArray(list)||!list.length)return '';
  const isInterval=list===w.intervals;
  const out=list.map((s,i)=>{
    const distance=c2Num(s.distance), seconds=c2Seconds(s.time);
    return {label:(isInterval?'Interval ':'Split ')+(i+1),distance,seconds,
      pace:distance>0&&seconds>0?seconds*500/distance:'',spm:c2Num(s.stroke_rate,1,100),
      hr:c2Num(s.heart_rate?.average,15,250),maxHR:c2Num(s.heart_rate?.max,15,250),
      rest:c2Seconds(s.rest_time),restDistance:c2Num(s.rest_distance)};
  });
  const json=JSON.stringify(out);
  if(json.length>45000)throw new Error('Concept2 segments too large. No records written.');
  return json;
}
function c2BuildRows(records,now) {
  const ids=new Set(),rows=[];
  for(const a of records){
    const id=String(a.id??''),date=c2Date(a.date);
    if(!/^\d+$/.test(id)||!date)throw new Error('Invalid Concept2 identity. No records written.');
    if(a.type!=='rower'||date<C2_FROM)continue;
    if(ids.has(id))throw new Error('Duplicate Concept2 ID in API result. Retry; no records written.');
    ids.add(id);
    const distance=c2Num(a.distance,1),seconds=c2Seconds(a.time);
    if(distance===''||seconds===''||seconds<=0)throw new Error('Invalid Concept2 work distance/time. No records written.');
    const workoutType=typeof a.workout_type==='string'&&/^[a-zA-Z0-9 _-]{1,80}$/.test(a.workout_type)?a.workout_type:'';
    const zones=a.heart_rate?.zones?.time;
    rows.push(['c2:'+id,date,'rower',workoutType,distance,seconds,seconds*500/distance,
      c2Num(a.stroke_rate,1,100),c2Num(a.drag_factor,1,300),c2Num(a.heart_rate?.average,15,250),
      c2Num(a.heart_rate?.max,15,250),c2Num(a.rest_distance),c2Seconds(a.rest_time),
      a.verified===true||a.verified===1?'Yes':a.verified===false||a.verified===0?'No':'',
      ...[1,2,3,4,5].map(z=>c2Num(zones?.[z])),c2Segments(a),now]);
  }
  return rows.sort((a,b)=>a[1].localeCompare(b[1])||a[0].localeCompare(b[0]));
}
function c2Sheet() {
  const s=SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Concept2 Workouts');
  if(!s||s.getLastColumn()!==C2_HEADERS.length||s.getRange(1,1,1,C2_HEADERS.length).getValues()[0].some((v,i)=>v!==C2_HEADERS[i]))
    throw new Error('Concept2 Workouts tab/header mismatch. No records written.');
  return s;
}
function c2Plan(existing,incoming) {
  const map=new Map(), plan=[];
  existing.forEach((r,i)=>{
    if(r.every(v=>v===''))return;
    const id=String(r[0]);
    if(!/^c2:\d+$/.test(id)||map.has(id))throw new Error('Unexpected or duplicate existing Concept2 ID. No records written.');
    map.set(id,{row:i+2,values:r});
  });
  for(const r of incoming){
    const prev=map.get(r[0]);
    if(prev){
      if(String(prev.values[1])!==r[1]||prev.values[2]!==r[2])throw new Error('Concept2 identity changed. No records written.');
      plan.push({row:prev.row,values:r.map((v,i)=>v===''?prev.values[i]:v)});
    }else plan.push({row:null,values:r});
  }
  return plan;
}
function testConcept2Import() {
  const sheet=c2Sheet(),rows=c2BuildRows(c2Fetch(),new Date().toISOString());
  const last=sheet.getLastRow();
  c2Plan(last>1?sheet.getRange(2,1,last-1,C2_HEADERS.length).getValues():[], rows);
  console.log('Concept2 import test: '+rows.length+' winter workouts; coverage (distance, duration, pace, SPM, drag, avg HR, max HR, segments): '+[4,5,6,7,8,9,10,19].map(i=>rows.filter(r=>r[i]!=='').length).join(', ')+'. No records written.');
}
function syncConcept2() {
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try {
    const sheet=c2Sheet(),rows=c2BuildRows(c2Fetch(),new Date().toISOString()),last=sheet.getLastRow();
    const existing=last>1?sheet.getRange(2,1,last-1,C2_HEADERS.length).getValues():[];
    const plan=c2Plan(existing,rows),append=plan.filter(p=>p.row===null);
    const required=last+append.length;
    if(required>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),required-sheet.getMaxRows());
    for(const p of plan.filter(p=>p.row!==null))sheet.getRange(p.row,1,1,C2_HEADERS.length).setValues([p.values]);
    if(append.length)sheet.getRange(last+1,1,append.length,C2_HEADERS.length).setValues(append.map(p=>p.values));
    SpreadsheetApp.flush();console.log('Concept2 sync completed: '+plan.length+' winter workouts refreshed.');
  }finally{lock.releaseLock();}
}
