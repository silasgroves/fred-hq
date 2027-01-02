import {READ_SCOPE,isClientId,readTrainingWorkbook,readNovemberArchive,readFredTasks,readTravelQueue,readFinance} from './google-sheets.js?v=20270102.1';
import {MASTER_SPREADSHEET_ID} from './config.js?v=20261230.5';
import {buildModel} from './model.js?v=20261230.5';
import {openDashboard,closeDashboard} from './dashboard.js?v=20270102.1';
import {demoWorkbook} from './demo.js?v=20261230.9';
import {parseRegistry,parseTasks,parseFinance} from './fred-home.js?v=20270102.1';
import {parseTravel} from './travel-queue.js?v=20270102.1';
import {createTravelWriter} from './travel-write.js?v=20270102.1';
const $=id=>document.getElementById(id);
// OAuth client ID is a public identifier, not a client secret.
const DEFAULT_CLIENT_ID='193908754147-8tucgrfifc1s9sbdjukli1po106b0utv.apps.googleusercontent.com';
$('client-id').value=DEFAULT_CLIENT_ID;
let token=null,expiresAt=0,expiryTimer=null,generation=0,request=null,libraryReady=false,pending=false,travelWriter=null,writerPointer=null;
function status(message){$('auth-status').textContent=message}
function updateButton(){$('authorize').disabled=!libraryReady||pending||!isClientId($('client-id').value.trim())}
function clearSession(message='Signed out.'){
 generation++;travelWriter?.disconnect();travelWriter=null;writerPointer=null;pending=false;token=null;expiresAt=0;clearTimeout(expiryTimer);request?.abort();request=null;
 closeDashboard();$('load-sheet').disabled=false;$('refresh').disabled=false;
 $('connected').hidden=true;$('setup').hidden=false;status(message);updateButton();
}
function loadGoogle(){
 const script=document.createElement('script');
 script.src='https://accounts.google.com/gsi/client';script.async=true;
 const timer=setTimeout(()=>status('Google authorization is taking too long. Reload the page; if it still fails, check whether a content blocker is blocking Google sign-in.'),12000);
 script.onload=()=>{clearTimeout(timer);libraryReady=Boolean(globalThis.google?.accounts?.oauth2);status(libraryReady?'Sign in with Google to open your dashboard.':'Google authorization unavailable. Reload and try again.');updateButton()};
 script.onerror=()=>{clearTimeout(timer);status('Could not load Google authorization. Reload and try again; check your connection or content blocker.')};
 document.head.append(script)
}
$('client-id').addEventListener('input',updateButton);
$('authorize').addEventListener('click',()=>{
 if($('authorize').disabled)return;
 const id=$('client-id').value.trim(),attempt=++generation;
 pending=true;updateButton();status('Waiting for Google authorization…');
 const failed=()=>{if(attempt===generation)clearSession('Google authorization did not complete. Try again.')};
 try{const client=google.accounts.oauth2.initTokenClient({client_id:id,scope:READ_SCOPE,include_granted_scopes:false,callback:res=>{
 if(attempt!==generation)return;
 if(res.error||!res.access_token||!google.accounts.oauth2.hasGrantedAllScopes(res,READ_SCOPE)){failed();return}
 const seconds=Number(res.expires_in);if(!Number.isFinite(seconds)||seconds<=0){failed();return}
 token=res.access_token;expiresAt=Date.now()+seconds*1000;pending=false;
 expiryTimer=setTimeout(()=>clearSession('Authorization expired. Connect Google again.'),Math.max(0,seconds*1000-5000));
 $('setup').hidden=true;$('connected').hidden=false;
 // Load only after Google has granted the read-only spreadsheet scope.
 access();
 },error_callback:failed});client.requestAccessToken({prompt:'select_account'})}catch{failed()}
});
async function access(refresh=false){
 if(!token||Date.now()>=expiresAt){clearSession('Authorization expired. Connect Google again.');return}
 request?.abort();const ctl=new AbortController();request=ctl;const attempt=generation;
 $('load-sheet').disabled=$('refresh').disabled=true;
 const loading=refresh?'Refreshing workbook…':'Opening your private workbook…';
 status(loading);if(refresh)$('dashboard-status').textContent=loading;
 try{
   const result=await readTrainingWorkbook(MASTER_SPREADSHEET_ID,token,ctl.signal);
   if(attempt!==generation||ctl.signal.aborted)return;
   if(Date.now()>=expiresAt){clearSession('Authorization expired. Connect Google again.');return}
   const model=buildModel(result.data);
   const links=parseRegistry(result.data['Fred HQ Links']);
   model.hq={links,tasks:null,taskError:false};
   if(links.tasks){try{model.hq.tasks=parseTasks(await readFredTasks(links.tasks,token,ctl.signal))}
   catch(e){if(e.status===401)throw e;model.hq.taskError=true}}
   if(links.travel_queue){try{model.hq.travel=parseTravel(await readTravelQueue(links.travel_queue,token,ctl.signal))}catch(e){if(e.status===401)throw e;model.hq.travelError=true}}
   if(attempt!==generation||ctl.signal.aborted)return;
   if(model.hq.travel&&links.travel_queue){
    if(writerPointer!==links.travel_queue){travelWriter?.disconnect();travelWriter=null;writerPointer=links.travel_queue;}
    if(!travelWriter)travelWriter=createTravelWriter(links.travel_queue,$('client-id').value.trim(),()=>attempt===generation&&!!token&&Date.now()<expiresAt);
    model.hq.travelWriter=travelWriter;
   }else{travelWriter?.disconnect();travelWriter=null;writerPointer=null;}
   if(links.finance_hq){try{model.hq.finance=parseFinance(await readFinance(links.finance_hq,token,ctl.signal))}catch(e){if(e.status===401)throw e;model.hq.financeError=true}}
   try{model.november=await readNovemberArchive(result.data['Dashboard Archives'],token,ctl.signal)}
   catch(e){if(e.status===401)throw e;model.novemberError=true}
   if(attempt!==generation||ctl.signal.aborted)return;
   if(Date.now()>=expiresAt){clearSession('Authorization expired. Connect Google again.');return}
   openDashboard(model,result.title,false,refresh);status('Workbook loaded.');
 }catch(e){
   if(attempt!==generation||ctl.signal.aborted)return;
   if(e.status===401){clearSession('Google authorization expired or was revoked. Reconnect.');return}
   travelWriter?.disconnect();travelWriter=null;writerPointer=null;closeDashboard();
   if(e.status===403||e.status===404){status('Access denied or workbook unavailable. Sign out and choose a Google account with permission to the training workbook.');return}
   status('Could not load workbook. Check your connection, then retry.');
 }finally{if(attempt===generation&&request===ctl){request=null;$('load-sheet').disabled=$('refresh').disabled=false}}
}
$('load-sheet').addEventListener('click',()=>access());
$('refresh').addEventListener('click',()=>access(true));
$('disconnect').addEventListener('click',()=>clearSession());
$('exit').addEventListener('click',()=>clearSession());
$('demo').addEventListener('click',()=>{clearSession('Fictional demo closed.');const model=buildModel(demoWorkbook());model.hq={links:{},tasks:[{id:'DEMO-1',action:'Review notes for a history project',domain:'Academic',status:'Open',priority:'Normal',today:true,due:'',dueTime:'',recurrence:'None'},{id:'DEMO-2',action:'Check the equipment checklist',domain:'Travel',status:'Waiting',priority:'Normal',today:false,due:'',dueTime:'',recurrence:'None'}]};openDashboard(model,'Fictional test data',true)});
addEventListener('pagehide',()=>clearSession('Session cleared. Reconnect Google.'));
addEventListener('pageshow',()=>{if(token&&Date.now()>=expiresAt)clearSession('Authorization expired.')});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&token&&Date.now()>=expiresAt)clearSession('Authorization expired.')});
loadGoogle();
