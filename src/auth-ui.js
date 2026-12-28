import {READ_SCOPE,isClientId,spreadsheetId,readSpreadsheetMetadata,readTrainingWorkbook} from './google-sheets.js';
import {buildModel} from './model.js';
import {openDashboard,closeDashboard} from './dashboard.js';
import {demoWorkbook} from './demo.js';
const $=id=>document.getElementById(id);
// OAuth client ID is a public identifier, not a client secret.
const DEFAULT_CLIENT_ID='193908754147-8tucgrfifc1s9sbdjukli1po106b0utv.apps.googleusercontent.com';
$('client-id').value=DEFAULT_CLIENT_ID;
let token=null,expiresAt=0,expiryTimer=null,generation=0,request=null,libraryReady=false,pending=false,selectedId=null;
function status(message){$('auth-status').textContent=message}
function updateButton(){$('authorize').disabled=!libraryReady||pending||!isClientId($('client-id').value.trim())}
function clearSession(message='Signed out.'){
 generation++;pending=false;token=null;selectedId=null;expiresAt=0;clearTimeout(expiryTimer);request?.abort();request=null;
 closeDashboard();$('sheet-result').replaceChildren();$('sheet-id').value='';$('load-sheet').disabled=false;$('check-sheet').disabled=false;$('refresh').disabled=false;
 $('connected').hidden=true;$('setup').hidden=false;$('auth-status').textContent=message;updateButton();
}
function loadGoogle(){const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=()=>{libraryReady=Boolean(globalThis.google?.accounts?.oauth2);status(libraryReady?'Google is ready. Connect your account to continue.':'Google authorization unavailable. Reload and try again.');updateButton()};script.onerror=()=>status('Could not load Google authorization. Reload and try again.');document.head.append(script)}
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
 $('setup').hidden=true;$('connected').hidden=false;status('Enter the private master workbook link. Google enforces spreadsheet permissions.');
 },error_callback:failed});client.requestAccessToken({prompt:'select_account consent'})}catch{failed()}
});
async function access(mode,refresh=false){
 if(!token||Date.now()>=expiresAt){clearSession('Authorization expired. Connect Google again.');return}
 let id;try{id=refresh?selectedId:spreadsheetId($('sheet-id').value)}catch(e){status(e.message);return}
 if(!id)return;
 $('sheet-result').replaceChildren();request?.abort();const ctl=new AbortController();request=ctl;const attempt=generation;
 $('load-sheet').disabled=$('check-sheet').disabled=$('refresh').disabled=true;
 const loading=refresh?'Refreshing workbook…':'Checking private spreadsheet access…';
 status(loading);if(refresh)$('dashboard-status').textContent=loading;
 try{
   const result=mode==='metadata'?await readSpreadsheetMetadata(id,token,ctl.signal):await readTrainingWorkbook(id,token,ctl.signal);
   if(attempt!==generation||ctl.signal.aborted)return;
   if(Date.now()>=expiresAt){clearSession('Authorization expired. Connect Google again.');return}
   if(mode==='metadata'){const title=document.createElement('h3');title.textContent=result.title;const list=document.createElement('ul');for(const tab of result.tabs){const li=document.createElement('li');li.textContent=tab;list.append(li)}$('sheet-result').append(title,list);status('Access verified by Google. No cell values read.');}
   else{const model=buildModel(result.data);selectedId=id;$('sheet-id').value='';openDashboard(model,result.title,false,refresh);status('Workbook loaded.')}
 }catch(e){
   if(attempt!==generation||ctl.signal.aborted)return;
   if(e.status===401){clearSession('Google authorization expired or was revoked. Reconnect.');return}
   if(e.status===403||e.status===404){closeDashboard();selectedId=null;$('sheet-id').value='';status('Access denied or spreadsheet unavailable. Verify Google account and private sharing permissions.');return}
   const message=e.message?.startsWith('This sheet is not')?e.message:'Could not load workbook. Check network access and Sheets API configuration.';
   if(refresh){closeDashboard();selectedId=null}status(message);
 }finally{if(attempt===generation&&request===ctl){request=null;$('load-sheet').disabled=$('check-sheet').disabled=$('refresh').disabled=false}}
}
$('sheet-form').addEventListener('submit',e=>{e.preventDefault();access('full')});
$('check-sheet').addEventListener('click',()=>access('metadata'));
$('refresh').addEventListener('click',()=>access('full',true));
$('disconnect').addEventListener('click',()=>clearSession());
$('exit').addEventListener('click',()=>clearSession());
$('demo').addEventListener('click',()=>{clearSession('Fictional demo closed.');openDashboard(buildModel(demoWorkbook()),'Fictional test data',true)});
addEventListener('pagehide',()=>clearSession('Session cleared. Reconnect Google.'));
addEventListener('pageshow',()=>{if(token&&Date.now()>=expiresAt)clearSession('Authorization expired.')});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&token&&Date.now()>=expiresAt)clearSession('Authorization expired.')});
loadGoogle();
