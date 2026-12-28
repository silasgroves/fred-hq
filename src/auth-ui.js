import {READ_SCOPE,isClientId,spreadsheetId,readSpreadsheetMetadata} from './google-sheets.js';
const $=id=>document.getElementById(id);
// OAuth client identifiers are public; never include a client secret here.
const DEFAULT_CLIENT_ID='193908754147-8tucgrfifc1s9sbdjukli1po106b0utv.apps.googleusercontent.com';
$('client-id').value=DEFAULT_CLIENT_ID;
let token=null,expiresAt=0,expiryTimer=null,generation=0,request=null,libraryReady=false,pending=false;
function status(message){$('auth-status').textContent=message}
function updateButton(){$('authorize').disabled=!libraryReady||pending||!isClientId($('client-id').value.trim())}
function clearSession(message='Signed out.'){
  generation++;pending=false;token=null;expiresAt=0;clearTimeout(expiryTimer);
  request?.abort();request=null;
  $('sheet-result').replaceChildren();$('sheet-id').value='';$('check-sheet').disabled=false;
  $('connected').hidden=true;$('setup').hidden=false;$('session-status').textContent='';
  status(message);updateButton();
}
function loadGoogle(){
  const script=document.createElement('script');
  script.src='https://accounts.google.com/gsi/client';script.async=true;
  script.onload=()=>{libraryReady=Boolean(globalThis.google?.accounts?.oauth2);status(libraryReady?'Google is ready. Connect your account to continue.':'Google authorization unavailable. Reload and try again.');updateButton()};
  script.onerror=()=>status('Could not load Google authorization. Reload and try again.');
  document.head.append(script);
}
$('client-id').addEventListener('input',updateButton);
$('authorize').addEventListener('click',()=>{
  if($('authorize').disabled)return;
  const id=$('client-id').value.trim(),attempt=++generation;
  pending=true;updateButton();status('Waiting for Google authorization…');
  const failed=()=>{if(attempt===generation)clearSession('Google authorization did not complete. Try again.')};
  try {
    const client=google.accounts.oauth2.initTokenClient({
      client_id:id,scope:READ_SCOPE,include_granted_scopes:false,
      callback:res=>{
        if(attempt!==generation)return;
        if(res.error||!res.access_token||!google.accounts.oauth2.hasGrantedAllScopes(res,READ_SCOPE)){failed();return}
        const seconds=Number(res.expires_in);
        if(!Number.isFinite(seconds)||seconds<=0){failed();return}
        token=res.access_token;expiresAt=Date.now()+seconds*1000;pending=false;
        expiryTimer=setTimeout(()=>clearSession('Authorization expired. Connect Google again.'),Math.max(0,seconds*1000-5000));
        $('setup').hidden=true;$('connected').hidden=false;$('session-status').textContent='Google connected · read-only authorization';
        status('Enter your private training spreadsheet URL. We will only read its title and tab names.');
      },error_callback:failed
    });
    client.requestAccessToken({prompt:'select_account consent'});
  }catch{failed()}
});
$('sheet-form').addEventListener('submit',async event=>{
  event.preventDefault();
  if(!token||Date.now()>=expiresAt){clearSession('Authorization expired. Connect Google again.');return}
  $('sheet-result').replaceChildren();
  let id;try{id=spreadsheetId($('sheet-id').value)}catch(error){status(error.message);return}
  request?.abort();const controller=new AbortController();request=controller;
  const attempt=generation;$('check-sheet').disabled=true;status('Checking private spreadsheet access…');
  try {
    const data=await readSpreadsheetMetadata(id,token,controller.signal);
    if(attempt!==generation||controller.signal.aborted)return;
    if(Date.now()>=expiresAt){clearSession('Authorization expired. Connect Google again.');return}
    const title=document.createElement('h3');title.textContent=data.title;
    const list=document.createElement('ul');for(const tab of data.tabs){const li=document.createElement('li');li.textContent=tab;list.append(li)}
    $('sheet-result').append(title,list);status('Access verified by Google. No cell values read.');
  }catch(error){
    if(attempt!==generation||controller.signal.aborted)return;
    if(error.status===401){clearSession('Google authorization expired or was revoked. Reconnect.');return}
    status(error.status===403||error.status===404?'Access denied or spreadsheet unavailable. Check Google account and private sharing permissions.':'Connection failed. Check your network and Sheets API setup.');
  }finally{if(attempt===generation&&request===controller){request=null;$('check-sheet').disabled=false}}
});
$('disconnect').addEventListener('click',()=>clearSession());
$('demo').addEventListener('click',async()=>{
  clearSession();$('auth-panel').hidden=true;$('demo-panel').hidden=false;$('nav').hidden=false;
  try{const {startDemo}=await import('./app.js');if(!$('demo-panel').hidden)startDemo()}catch{$('subtitle').textContent='Demo could not load.'}
});
$('leave-demo').addEventListener('click',()=>{
  $('demo-panel').hidden=true;$('nav').hidden=true;$('nav').replaceChildren();$('cards').replaceChildren();$('entry').replaceChildren();$('auth-panel').hidden=false;clearSession('Test demo closed.');
});
addEventListener('pagehide',()=>clearSession('Session cleared. Reconnect Google.'));
addEventListener('pageshow',()=>{if(token&&Date.now()>=expiresAt)clearSession('Authorization expired.')});
loadGoogle();
