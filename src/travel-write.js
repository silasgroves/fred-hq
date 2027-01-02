// Separate, opt-in per-file authorization. Never uses the general read token for writes.
// No secrets, tokens, private IDs, or private records are persisted in this module.
import {spreadsheetId,readTravelQueue} from './google-sheets.js?v=20270102.1';
import {parseTravel} from './travel-queue.js?v=20270102.1';
import {makeEvent,sameState,canChange} from './travel-state.js?v=20270102.1';
export const FILE_SCOPE='https://www.googleapis.com/auth/drive.file';
const READ_SCOPE='https://www.googleapis.com/auth/spreadsheets.readonly';
export function safeWriteGrant(res){
 const scopes=String(res?.scope??'').trim().split(/\s+/);
 return !!res?.access_token&&!res.error&&scopes.includes(FILE_SCOPE)&&scopes.every(s=>s===FILE_SCOPE||s===READ_SCOPE);
}
const fetchOptions=(token,signal)=>({headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal});
function responseError(res){const e=Error('Google access failed');e.status=res.status;return e}
export async function verifyFile(id,token,signal,fetchImpl=fetch){
 const url=new URL('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id));url.searchParams.set('fields','id,mimeType,capabilities(canEdit),ownedByMe,shared');
 const res=await fetchImpl(url,fetchOptions(token,signal));
 if(!res.ok)throw responseError(res);
 const d=await res.json();
 if(d.id!==id||d.mimeType!=='application/vnd.google-apps.spreadsheet'||!d.capabilities?.canEdit||d.ownedByMe!==true||d.shared!==false)throw Error('Not an owner-only editable itinerary');
 return parseTravel(await readTravelQueue(id,token,signal,fetchImpl));
}
export async function appendHistory(id,event,token,signal,fetchImpl=fetch){
 const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id)+'/values/'+encodeURIComponent("'Activity History'!A:H")+':append');
 url.searchParams.set('valueInputOption','RAW');url.searchParams.set('insertDataOption','INSERT_ROWS');
 const opts=fetchOptions(token,signal);
 const res=await fetchImpl(url,{...opts,method:'POST',headers:{...opts.headers,'Content-Type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[event]})});
 if(!res.ok)throw responseError(res);
 return res.json();
}
// Always re-read authoritative state before and after a write; stale or duplicate clicks never
// overwrite another row. A concurrent event with an old predecessor is ignored during replay.
export async function changeTravel(id,expected,action,token,signal,fetchImpl=fetch,eventOptions){
 const fresh=await verifyFile(id,token,signal,fetchImpl);
 const item=fresh.items.find(a=>a.id===expected.id&&a.trip===expected.trip);
 const trip=fresh.trips.find(t=>t.id===expected.trip);
 if(!trip||trip.state==='Archived'||!sameState(item,expected)||!canChange(item,action))
  return {data:fresh,message:'Activity changed elsewhere or is unavailable. Review the refreshed queue before trying again.',saved:false};
 if(signal?.aborted)throw Error('Session ended');
 const event=makeEvent(item,action,eventOptions);
 let writeError=null;
 try{await appendHistory(id,event,token,signal,fetchImpl)}catch(e){writeError=e}
 // On any ambiguous network outcome, reconcile; do not resend the append.
 if(signal?.aborted)throw Error('Session ended');
 let latest;
 try{latest=parseTravel(await readTravelQueue(id,token,signal,fetchImpl))}catch{
  if(writeError?.status===401||writeError?.status===403)throw writeError;
  return {message:'Save could not be verified. Refresh the queue before trying again.',saved:false};
 }
 const updated=latest.items.find(a=>a.id===expected.id&&a.trip===expected.trip);
 if(latest.history.accepted.has(event[0])){
  const matching=updated?.lastEvent?.id===event[0];
  return {data:latest,message:matching?(action==='Complete'?'Completed and synced.':action==='Undo'?'Reopened and synced.':'Skipped and synced.'):'Your change was saved, but a newer change also exists.',saved:true};
 }
 if(writeError?.status===401||writeError?.status===403)throw writeError;
 return {data:latest,message:'Change not applied or a conflicting activity update won. Reload and review the current state.',saved:false};
}
let pickerLoad;
function loadPicker(){
 if(globalThis.google?.picker)return Promise.resolve();
 if(pickerLoad)return pickerLoad;
 pickerLoad=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Picker load timed out')),15000);
  const fail=()=>{clearTimeout(timer);reject(Error('Picker unavailable'))};
  const init=()=>{try{globalThis.gapi.load('picker',{callback:()=>{clearTimeout(timer);resolve()},onerror:fail,timeout:12000,ontimeout:fail})}catch{fail()}};
  if(globalThis.gapi){init();return}
  const script=document.createElement('script');script.src='https://apis.google.com/js/api.js';script.async=true;script.onload=init;script.onerror=fail;document.head.append(script);
 }).catch(e=>{pickerLoad=null;throw e});
 return pickerLoad;
}
export function createTravelWriter(pointer,clientId,isSessionActive){
 const id=spreadsheetId(pointer),project=String(clientId).match(/^(\d+)-/)?.[1];
 let accessToken=null,expires=0,ready=false,needPicker=false,busy=false,message='',pendingPicker=null,controller=new AbortController(),epoch=0;
 const active=()=>isSessionActive()&&!controller.signal.aborted;
 const tokenOK=()=>active()&&!!accessToken&&Date.now()<expires;
 const state=()=>({ready:ready&&tokenOK(),needPicker:needPicker&&tokenOK(),busy,message:accessToken&&!tokenOK()?'Checkoff permission expired. Enable again.':message});
 function disconnect(){
  epoch++;ready=false;needPicker=false;busy=false;accessToken=null;expires=0;message='';controller.abort();controller=new AbortController();
  try{pendingPicker?.setVisible(false)}catch{}pendingPicker=null;
 }
 async function verify(attempt){
  const current=()=>epoch===attempt&&tokenOK();
  if(!current())return {message:'Checkoff authorization ended.'};
  try{
   const data=await verifyFile(id,accessToken,controller.signal);
   if(!current())return {message:'Checkoff authorization ended.'};
   ready=true;needPicker=false;message='Completion sync enabled.';return {data,message};
  }catch(e){
   if(!current())return {message:'Checkoff authorization ended.'};
   ready=false;
   if(e.status===403||e.status===404){needPicker=true;message='Choose the linked Travel Queue in Google Picker to grant this app file-specific access.';return {message}}
   needPicker=false;message='Checkoff access could not be verified. Confirm the workbook is private and Drive API is enabled.';return {message};
  }
 }
 function connect(){
  if(!isSessionActive()||busy)return Promise.resolve({message:'Sign in again or wait for the current operation.'});
  disconnect();busy=true;const attempt=epoch;
  return new Promise(resolve=>{
   let settled=false;
   const finish=r=>{if(settled)return;settled=true;clearTimeout(timer);if(epoch===attempt)busy=false;resolve(r)};
   const fail=()=>{if(epoch===attempt){accessToken=null;ready=false;message='Google authorization did not complete.'}finish({message:'Google authorization did not complete.'})};
   const timer=setTimeout(fail,120000);
   try{
    const client=google.accounts.oauth2.initTokenClient({client_id:clientId,scope:FILE_SCOPE,include_granted_scopes:false,callback:async res=>{
     if(settled||epoch!==attempt||!active()){finish({message:'Session ended.'});return}
     if(!safeWriteGrant(res)||!google.accounts.oauth2.hasGrantedAllScopes(res,FILE_SCOPE)){fail();return}
     const seconds=Number(res.expires_in);if(!Number.isFinite(seconds)||seconds<=5){fail();return}
     accessToken=res.access_token;expires=Date.now()+seconds*1000-5000;
     finish(await verify(attempt));
    },error_callback:fail});
    client.requestAccessToken({prompt:'select_account consent'});
   }catch{fail()}
  });
 }
 async function choose(key){
  if(!tokenOK()||!needPicker||busy||!project||!key)return {message:'Enable checkoffs again before choosing the file.'};
  busy=true;const attempt=epoch;
  try{
   await loadPicker();
   if(epoch!==attempt||!tokenOK())return {message:'Session ended.'};
   const result=await new Promise((resolve,reject)=>{
    let timer;
    const settle=r=>{clearTimeout(timer);resolve(r)};
    try{
     const p=google.picker;
     const view=new p.DocsView(p.ViewId.SPREADSHEETS);view.setIncludeFolders(false).setSelectFolderEnabled(false);
     const picker=new p.PickerBuilder().addView(view).setOAuthToken(accessToken).setDeveloperKey(key).setAppId(project).setOrigin(location.origin)
      .setTitle('Select only your linked Travel Queue').setCallback(d=>{
       if(epoch!==attempt||!tokenOK()){settle({cancelled:true});return}
       if(d.action===p.Action.PICKED)settle({id:d.docs?.length===1?d.docs[0].id:null});
       else if(d.action===p.Action.CANCEL)settle({cancelled:true});
      }).build();
     pendingPicker=picker;timer=setTimeout(()=>{try{picker.setVisible(false)}catch{}settle({cancelled:true})},120000);
     picker.setVisible(true);
    }catch(e){clearTimeout(timer);reject(e)}
   });
   if(epoch!==attempt||!tokenOK())return {message:'Session ended.'};
   if(result.cancelled)return {message:'File selection cancelled. No activity changed.'};
   if(result.id!==id)return {message:'That is not the linked Travel Queue. Select the correct workbook; this dashboard will never write to the other file.'};
   return await verify(attempt);
  }catch{return {message:'Google Picker unavailable. Check API setup and the restricted key, then try again.'}}
  finally{if(epoch===attempt){busy=false;pendingPicker=null}}
 }
 async function change(expected,action){
  if(!state().ready||busy)return {message:'Enable checkoff access or wait for the current save.'};
  busy=true;const attempt=epoch;
  try{
   const result=await changeTravel(id,expected,action,accessToken,controller.signal);
   if(epoch!==attempt||!active())return {message:'Session ended. Reconnect and refresh to verify.'};
   return result;
  }catch(e){
   if(epoch!==attempt||!active())return {message:'Session ended. Reconnect and refresh to verify.'};
   if(e.status===401||e.status===403){disconnect();return {message:'Checkoff permission expired or was denied. Re-enable and refresh before retrying.'}}
   return {message:'Save not verified. Refresh before retrying.'};
  }finally{if(epoch===attempt)busy=false}
 }
 return {id,state,connect,choose,change,disconnect};
}
