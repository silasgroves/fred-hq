// Authorization and data access are deliberately separate from UI and demo storage.
export const READ_SCOPE='https://www.googleapis.com/auth/spreadsheets.readonly';
export function isClientId(value){return /^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(value)}
export function spreadsheetId(value){
  const raw=value.trim();
  if(/^[A-Za-z0-9_-]{20,}$/.test(raw))return raw;
  try {
    const url=new URL(raw);
    const match=url.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})(?:\/|$)/);
    if(url.protocol==='https:'&&url.hostname==='docs.google.com'&&match)return match[1];
  }catch{}
  throw new Error('Enter a valid Google Sheets URL or spreadsheet ID.');
}
export async function readSpreadsheetMetadata(id,token,signal,fetchImpl=fetch){
  const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id));
  url.searchParams.set('fields','properties(title),sheets(properties(title,sheetId))');
  // Include only title and sheet names, never cell data at this stage.
  const response=await fetchImpl(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal});
  if(!response.ok){const error=new Error('Google Sheets access failed.');error.status=response.status;throw error}
  const value=await response.json();
  return {title:value.properties?.title??'Spreadsheet',tabs:(value.sheets??[]).map(s=>s.properties?.title??'Untitled')};
}

import {SCHEMA} from './model.js?v=20261230.5';
// Only known spreadsheet tabs and their documented columns are read.
// Values remain in memory; use formatted values for human-readable notes/dates.
export async function readTrainingWorkbook(id,token,signal,fetchImpl=fetch){
 const meta=await readSpreadsheetMetadata(id,token,signal,fetchImpl);
 const schema={...SCHEMA,'Fred HQ Links':2};
 const names=Object.keys(schema).filter(name=>meta.tabs.includes(name));
 if(!names.includes('Workout Log'))throw new Error('This sheet is not a compatible training workbook (Workout Log tab missing).');
 const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id)+'/values:batchGet');
 for(const name of names)url.searchParams.append('ranges',"'"+name.replace(/'/g,"''")+"'!A:"+String.fromCharCode(64+schema[name]));
 url.searchParams.set('valueRenderOption','FORMATTED_VALUE');
 const res=await fetchImpl(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal});
 if(!res.ok){const error=new Error('Google Sheets access failed.');error.status=res.status;throw error}
 const body=await res.json();
 return {title:meta.title,data:Object.fromEntries(names.map((name,i)=>[name,body.valueRanges?.[i]?.values??[]]))};
}

// Read the canonical task list using the already granted Sheets read-only scope.
// Exclude notes, source URLs and completion archive; no task data leaves the session.
export async function readFredTasks(pointer,token,signal,fetchImpl=fetch){
 const id=spreadsheetId(pointer);
 const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id)+'/values/'+encodeURIComponent("'Tasks'!A:I"));
 url.searchParams.set('valueRenderOption','FORMATTED_VALUE');
 const res=await fetchImpl(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal});
 if(!res.ok){const e=Error('Task access failed');e.status=res.status;throw e}
 const body=await res.json();return body.values??[];
}

const NOV_SCHEMA={'Settings':3,'Workout Log':10,'Weekly Schedule':6,'Exceptions':6,'Daily Status':11,'Dashboard Data':3};
export async function readNovemberArchive(registry,token,signal,fetchImpl=fetch){
 const pointer=(registry??[]).slice(1).find(r=>r[0]==='NovembERG 2026')?.[1];
 if(!pointer)return null;
 const id=spreadsheetId(String(pointer));
 const meta=await readSpreadsheetMetadata(id,token,signal,fetchImpl);
 const names=Object.keys(NOV_SCHEMA).filter(name=>meta.tabs.includes(name));
 if(!names.includes('Workout Log'))throw Error('Archive workout tab missing');
 const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id)+'/values:batchGet');
 names.forEach(name=>url.searchParams.append('ranges',"'"+name+"'!A:"+String.fromCharCode(64+NOV_SCHEMA[name])));
 url.searchParams.set('valueRenderOption','FORMATTED_VALUE');
 const res=await fetchImpl(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal});
 if(!res.ok){const e=Error('Archive access failed');e.status=res.status;throw e}
 const body=await res.json();
 return {title:meta.title,data:Object.fromEntries(names.map((n,i)=>[n,body.valueRanges?.[i]?.values??[]]))};
}

// Read only itinerary display fields, never credentials or full reservation records.
export async function readTravelQueue(pointer,token,signal,fetchImpl=fetch){
 const id=spreadsheetId(pointer);const names=['Trips','Itinerary','Days','Activity History'];const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id)+'/values:batchGet');
 ['Trips!A:G','Itinerary!A:V','Days!A:G',"'Activity History'!A:H"].forEach(r=>url.searchParams.append('ranges',r));url.searchParams.set('valueRenderOption','FORMATTED_VALUE');
 const res=await fetchImpl(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal});if(!res.ok){const e=Error('Travel access failed');e.status=res.status;throw e}const body=await res.json();return Object.fromEntries(names.map((n,i)=>[n,body.valueRanges?.[i]?.values??[]]));}

export async function readFinance(pointer,token,signal,fetchImpl=fetch){
 const id=spreadsheetId(pointer),names=['Accounts','Positions','Plans'];
 const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id)+'/values:batchGet');
 ['Accounts!A1:H500','Positions!A1:G500','Plans!A1:F500'].forEach(r=>url.searchParams.append('ranges',r));
 url.searchParams.set('valueRenderOption','UNFORMATTED_VALUE');
 const res=await fetchImpl(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal});
 if(!res.ok){const e=Error('Finance access failed');e.status=res.status;throw e}
 const body=await res.json();return Object.fromEntries(names.map((n,i)=>[n,body.valueRanges?.[i]?.values??[]]));
}
