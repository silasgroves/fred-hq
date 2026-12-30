/** @OnlyCurrentDoc
 * Fred HQ — owner-only, container-bound Google Apps Script.
 * Install in the restricted training workbook, never deploy as a web app.
 * Store GARMIN_API_KEY in Project Settings > Script properties; never in code.
 * Only approved daily metrics and session summaries are persisted. No payloads or secrets are logged.
 */
const GARMIN_BASE = 'https://personal.connectapi.garmin.com';
const GARMIN_HEADERS = ['Garmin local date','Source','Steps','Sleep (min)','Resting HR (bpm)','Overnight HRV (ms)','Garmin activities','Activity time (min)','Last sync (UTC)','Coverage','Total calories (kcal)','Active calories (kcal)','Resting calories (kcal)'];
const GARMIN_ACTIVITY_HEADERS = ["Garmin activity ID","Garmin local date","Activity type","Distance (m)","Duration (s)","Avg HR","Max HR","Elevation gain (m)","Elevation loss (m)","Zone 1 (s)","Zone 2 (s)","Zone 3 (s)","Zone 4 (s)","Zone 5 (s)","Last sync (UTC)"];
const GARMIN_SOURCE = 'Garmin Connect';
function garminRequest(path, auth, method) {
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Invalid Garmin path.');
  let response;
  try { response = UrlFetchApp.fetch(GARMIN_BASE + path, {method:method||'get',headers:{Authorization:auth,Accept:'*/*'},muteHttpExceptions:true,followRedirects:false,validateHttpsCertificates:true}); }
  catch (_) { throw new Error('Garmin network request failed. No records were written.'); }
  const status = response.getResponseCode();
  if (status < 200 || status >= 300) throw new Error('Garmin returned HTTP '+status+'. No records were written.');
  return response.getContentText();
}
function garminToken() {
  const key = PropertiesService.getScriptProperties().getProperty('GARMIN_API_KEY');
  if (!key || !key.trim()) throw new Error('Set GARMIN_API_KEY in private Script properties first.');
  let token = garminRequest('/personalapitoken-service/personal-api/personal-api-key/token','ApiKey '+key.trim(),'post').trim();
  // Garmin returns JWT text; tolerate a JSON string or an explicitly named token field.
  try { const j=JSON.parse(token);token=typeof j==='string'?j:j.access_token||j.accessToken||''; } catch (_) {}
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) throw new Error('Unexpected Garmin token response; no records were written.');
  return token;
}
function garminJson(path, token) {
  try { return JSON.parse(garminRequest(path,'Bearer '+token)); }
  catch (err) { if (/^Garmin (returned HTTP|network request)/.test(err.message)) throw err; throw new Error('Unexpected Garmin data response; no records were written.'); }
}
function garminList(payload, key) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload[key])) return payload[key];
  throw new Error('Unexpected Garmin list format; no records were written.');
}
function garminDate(v) { const s=String(v||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s+'T00:00:00Z'))?s:''; }
function garminNum(v, min, max) { return typeof v==='number'&&isFinite(v)&&v>=min&&v<=max?v:null; }
function garminDay(date, offset) { const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10); }
function garminBuildRows(daily,sleep,hrv,activities,from,to,now) {
  const map=new Map();
  function record(day) { if(!day||day<from||day>to)return null;if(!map.has(day))map.set(day,{date:day,steps:null,sleep:null,rhr:null,hrv:null,totalCalories:null,activeCalories:null,restingCalories:null,count:0,seconds:0,activityDurationMissing:false});return map.get(day); }
  // Garmin's calendarDate or activity startTimeLocal is authoritative, not a converted UTC timestamp.
  for (const a of daily) { let d=record(garminDate(a.calendarDate));if(!d)continue;d.steps=garminNum((a.movement?.steps?.value ?? a.totalSteps),0,200000);d.rhr=garminNum((a.heartRate?.restingValue ?? a.restingHeartRate),15,250);d.totalCalories=garminNum(a.calories?.burnedTotal,0,30000);d.activeCalories=garminNum(a.calories?.burnedActive,0,30000);d.restingCalories=garminNum(a.calories?.burnedResting,0,30000); }
  for (const a of sleep) { let d=record(garminDate(a.calendarDate));if(!d)continue;const sec=garminNum(a.sleepTimeSeconds,1,86400);d.sleep=sec===null?null:Math.round(sec/60); }
  for (const a of hrv) { let d=record(garminDate(a.calendarDate));if(!d)continue;d.hrv=garminNum(a.lastNightAvg,1,1000); }
  const ids=new Set();for(const a of activities){const id=a.activityId;if(id==null||ids.has(String(id)))continue;ids.add(String(id));const d=record(garminDate(a.startTimeLocal));if(!d)continue;d.count++;const seconds=garminNum(a.duration,0,604800);if(seconds===null)d.activityDurationMissing=true;else d.seconds+=seconds;}
  return [...map.values()].filter(d=>[d.steps,d.sleep,d.rhr,d.hrv,d.totalCalories,d.activeCalories,d.restingCalories].some(v=>v!==null)||d.count>0).sort((a,b)=>a.date.localeCompare(b.date)).map(d=>{
    const missing=['steps','sleep','rhr','hrv'].filter(k=>d[k]===null);if(d.activityDurationMissing)missing.push('activity duration');for(const [key,label] of [['totalCalories','total kcal'],['activeCalories','active kcal'],['restingCalories','resting kcal']])if(d[key]===null)missing.push(label);
    return [d.date,GARMIN_SOURCE,d.steps??'',d.sleep??'',d.rhr??'',d.hrv??'',d.count,d.activityDurationMissing?'':Math.round(d.seconds/60),now,missing.length?'Missing: '+missing.join(', '):'Available',d.totalCalories??'',d.activeCalories??'',d.restingCalories??''];
  });
}
function garminFetchRows(includeActivities=false) {
  const now=new Date(), today=Utilities.formatDate(now,Session.getScriptTimeZone(),'yyyy-MM-dd'), from=garminDay(today,-27), to=today;
  const token=garminToken();let query='?startDate='+from+'&endDate='+to;
  const daily=garminList(garminJson('/usersummary-service/v2/dailysummaries'+query,token),'data');
  const sleep=garminList(garminJson('/sleep-service/sleep/dailySleepSummariesByDate'+query,token),'data');
  const hrv=garminList(garminJson('/hrv-service/hrv/daily/'+from+'/'+to,token),'hrvSummaries');
  const activities=[];
  for(let offset=0;offset<1000;offset+=20){const page=garminList(garminJson('/activitylist-service/activities/search/activities'+query+'&start='+offset+'&limit=20&excludeChildren=true',token),'data');activities.push(...page);if(page.length<20){const rows=garminBuildRows(daily,sleep,hrv,activities,from,to,now.toISOString());return includeActivities?{rows,activityRows:garminBuildActivityRows(activities,from,to,now.toISOString())}:rows;}}
  throw new Error('Activity page limit reached; no records were written.');
}
function garminSheet() {
  const book=SpreadsheetApp.getActiveSpreadsheet();if(!book)throw new Error('Install this as a bound script in the private training workbook.');
  const sheet=book.getSheetByName('Recovery Data');if(!sheet)throw new Error('Recovery Data tab is missing.');
  const header=sheet.getRange(1,1,1,GARMIN_HEADERS.length).getDisplayValues()[0];
  if(header.some((h,i)=>h!==GARMIN_HEADERS[i]))throw new Error('Recovery Data schema mismatch. Nothing written.');
  return sheet;
}
function garminPlanUpsert(existing,incoming) {
  const indexes=new Map(), plan=[];existing.forEach((r,i)=>{if(r[1]!==GARMIN_SOURCE||!r[0])return;const k=String(r[0]);if(indexes.has(k))throw new Error('Duplicate Garmin dates in Recovery Data. Nothing written.');indexes.set(k,{index:i+2,row:r});});
  for(const row of incoming){const prior=indexes.get(row[0]);if(prior){const previous=prior.row;for(const i of [2,3,4,5,6,7,10,11,12]){if(row[i]===''&&previous[i]!==''&&previous[i]!=null)throw new Error('Garmin omitted a previously recorded metric. No records were written.');}plan.push({row:prior.index,values:row});}else plan.push({row:null,values:row});}
  return plan;
}
function garminBuildActivityRows(activities,from,to,now) {
  const seen=new Set(),rows=[];
  for(const a of activities){
    const id=String(a.activityId??''),date=garminDate(a.startTimeLocal);
    if(!/^\d+$/.test(id)||!date||date<from||date>to||seen.has(id))continue;
    seen.add(id);
    const type=String(a.activityType?.typeKey??'').toLowerCase();
    const n=(v,lo,hi)=>garminNum(v,lo,hi)??'';
    rows.push(['garmin:'+id,date,/^[a-z0-9_]{1,64}$/.test(type)?type:'unknown',n(a.distance,0,1000000),n(a.duration,0,604800),n(a.averageHR,15,250),n(a.maxHR,15,250),n(a.elevationGain,0,100000),n(a.elevationLoss,0,100000),...[1,2,3,4,5].map(z=>n(a['hrTimeInZone_'+z],0,604800)),now]);
  }
  return rows.sort((a,b)=>a[1].localeCompare(b[1])||a[0].localeCompare(b[0]));
}
function garminActivitySheet(){
 const sheet=SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Garmin Activities');
 if(!sheet)throw new Error('Garmin Activities tab is missing. Nothing written.');
 const header=sheet.getRange(1,1,1,GARMIN_ACTIVITY_HEADERS.length).getDisplayValues()[0];
 if(header.some((h,i)=>h!==GARMIN_ACTIVITY_HEADERS[i]))throw new Error('Garmin Activities schema mismatch. Nothing written.');
 return sheet;
}
function garminActivityPlan(existing,incoming){
 const map=new Map();
 existing.forEach((r,i)=>{if(!r[0])return;if(!/^garmin:\d+$/.test(String(r[0]))||map.has(r[0]))throw new Error('Invalid or duplicate activity ID. Nothing written.');map.set(r[0],{row:i+2,values:r});});
 return incoming.map(r=>{const prior=map.get(r[0]);if(!prior)return {row:null,values:r};const values=r.map((v,i)=>v===''&&prior.values[i]!==''&&prior.values[i]!=null?prior.values[i]:v);if(values[2]==='unknown')values[2]=prior.values[2];return {row:prior.row,values};});
}
function garminWritePlan(sheet,plan,width){
 const last=sheet.getLastRow(),append=plan.filter(p=>p.row===null),required=last+append.length;
 if(required>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),required-sheet.getMaxRows());
 for(const p of plan.filter(p=>p.row!==null))sheet.getRange(p.row,1,1,width).setValues([p.values]);
 if(append.length)sheet.getRange(last+1,1,append.length,width).setValues(append.map(p=>p.values));
}
function testGarminConnection() {
  garminSheet();garminActivitySheet();const {rows,activityRows}=garminFetchRows(true);
  // Counts only, not values, tokens, payloads, dates, names, or identifiers.
  const counts=[2,3,4,5,6,7,10,11,12].map(i=>rows.filter(r=>r[i]!=='').length);
  console.log('Garmin connection test: '+rows.length+' daily rows; field coverage counts (steps, sleep, RHR, HRV, activities, activity time, total kcal, active kcal, resting kcal): '+counts.join(', ')+'. No records written.');
  console.log('Individual activity rows: '+activityRows.length+'; coverage (distance, duration, avg HR, max HR, elevation gain, zones 1–5): '+[3,4,5,6,7,9,10,11,12,13].map(i=>activityRows.filter(r=>r[i]!=='').length).join(', ')+'. Types: '+[...new Set(activityRows.map(r=>r[2]))].join(', ')+'. No records written.');
}
function syncGarmin() {
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try {
    const sheet=garminSheet(),activitySheet=garminActivitySheet(),{rows:incoming,activityRows}=garminFetchRows(true);
    const last=sheet.getLastRow(),alast=activitySheet.getLastRow();
    const existing=last>1?sheet.getRange(2,1,last-1,GARMIN_HEADERS.length).getValues():[];
    const aexisting=alast>1?activitySheet.getRange(2,1,alast-1,GARMIN_ACTIVITY_HEADERS.length).getValues():[];
    const plan=garminPlanUpsert(existing,incoming),activityPlan=garminActivityPlan(aexisting,activityRows);
    garminWritePlan(sheet,plan,GARMIN_HEADERS.length);
    garminWritePlan(activitySheet,activityPlan,GARMIN_ACTIVITY_HEADERS.length);
    SpreadsheetApp.flush();
    console.log('Garmin sync completed: '+plan.length+' daily rows and '+activityPlan.length+' individual activity rows refreshed.');
  } finally {lock.releaseLock();}
}
