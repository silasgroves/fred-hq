import test from 'node:test';
import assert from 'node:assert/strict';
import {HISTORY_HEADERS,resolveHistory,makeEvent,splitQueue,sameState} from '../src/travel-state.js';
import {parseTravel,demoTravel,renderTravelQueue} from '../src/travel-queue.js';
import {safeWriteGrant,FILE_SCOPE,changeTravel,createTravelWriter} from '../src/travel-write.js';
const headers={
 Trips:['Trip ID','Trip name','Lifecycle','Start date','End date','Planning notes','Guide URL'],
 Itinerary:['Item ID','Trip ID','Sequence','Category','Title','Destination','Start date','End date','Local start','Local end','Time zone','Booking status','Activity status','Short instructions','Details','Map URL','Reservation URL','Calendar event ID','Calendar URL','Date certainty','Source','Last verified'],
 Days:['Trip ID','Local date','Time zone','Day overview','Context','Logistics','Practical advice'],
 'Activity History':HISTORY_HEADERS,
};
const id='synthetic_travel_file_1234567890';
const fixture=()=>({Trips:[headers.Trips,['T','Example trip','Active']],Itinerary:[headers.Itinerary,['A','T',1,'Train','Example train','Example station','','','','','','Tentative','In Progress','Check platform','This is an example. Keep notes readable.']],Days:[headers.Days],'Activity History':[headers['Activity History']]});
const time='2027-01-02T00:00:00.000Z',nonce1='11111111-1111-4111-8111-111111111111',nonce2='22222222-2222-4222-8222-222222222222',nonce3='33333333-3333-4333-8333-333333333333';
test('completion, skip, undo, duplicate and stale event replay preserve itinerary baseline',()=>{
 const f=fixture(),base=parseTravel(f).items[0],done=makeEvent(base,'Complete',{nonce:nonce1,time});
 f['Activity History'].push(done,done);
 const first=parseTravel(f);assert.equal(first.items[0].status,'Done');assert.equal(first.history.accepted.size,1);assert.equal(splitQueue(first.items,'T').completed.length,1);
 const undo=makeEvent(first.items[0],'Undo',{nonce:nonce2,time});assert.equal(undo[6],'In Progress');assert.equal(undo[7],done[0]);
 f['Activity History'].push(undo,makeEvent(base,'Skip',{nonce:nonce3,time}));
 const last=parseTravel(f);assert.equal(last.items[0].status,'In Progress');assert.equal(last.history.rejected.length,1);
 assert.equal(f.Itinerary[1][12],'In Progress');assert(!sameState(base,last.items[0]));
});
test('manual completed item can be reopened; cancelled items cannot be completed',()=>{
 const f=fixture();f.Itinerary[1][12]='Done';let item=parseTravel(f).items[0];const undo=makeEvent(item,'Undo',{nonce:nonce1,time});assert.equal(undo[6],'Planned');
 f.Itinerary[1][11]='Cancelled';item=parseTravel(f).items[0];assert.throws(()=>makeEvent(item,'Undo',{nonce:nonce1,time}));
});
test('read token, broad scopes, missing token and unrelated scope rejected',()=>{
 assert(safeWriteGrant({access_token:'synthetic',scope:FILE_SCOPE}));
 assert(!safeWriteGrant({access_token:'synthetic',scope:FILE_SCOPE+' https://www.googleapis.com/auth/spreadsheets'}));
 assert(!safeWriteGrant({access_token:'synthetic',scope:FILE_SCOPE+' https://www.googleapis.com/auth/drive'}));
 assert(!safeWriteGrant({access_token:'synthetic',scope:'https://www.googleapis.com/auth/spreadsheets.readonly'}));
 assert(!safeWriteGrant({scope:FILE_SCOPE}));
});
function server(f,{deny=false,shared=false,ambiguous=false,conflict=false,editable=true,owned=true}={}){
 const writes=[];
 const fetchImpl=async(u,opts)=>{
  assert.equal(opts.cache,'no-store');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  assert.equal(opts.headers.Authorization,'Bearer synthetic');
  assert(u.pathname.includes(id));
  if(u.hostname==='www.googleapis.com'){
   if(deny)return{ok:false,status:403};
   return {ok:true,json:async()=>({id,mimeType:'application/vnd.google-apps.spreadsheet',capabilities:{canEdit:editable},ownedByMe:owned,shared})};
  }
  assert.equal(u.hostname,'sheets.googleapis.com');
  if(opts.method==='POST'){
   assert.equal(decodeURIComponent(u.pathname.split('/values/')[1]),"'Activity History'!A:H:append");
   assert.equal(u.searchParams.get('valueInputOption'),'RAW');
   const row=JSON.parse(opts.body).values[0];writes.push(row);
   if(conflict)f['Activity History'].push(makeEvent(parseTravel(f).items[0],'Skip',{nonce:nonce2,time}));
   f['Activity History'].push(row);
   if(ambiguous)throw Error('network interruption');
   return {ok:true,json:async()=>({updates:{updatedRows:1}})};
  }
  return {ok:true,json:async()=>({valueRanges:Object.values(f).map(values=>({values}))})};
 };
 return {fetchImpl,writes};
}
test('private append is verified, and timeout is reconciled without a second append',async()=>{
 const f=fixture(),{fetchImpl,writes}=server(f,{ambiguous:true});
 const result=await changeTravel(id,parseTravel(f).items[0],'Complete','synthetic',undefined,fetchImpl,{nonce:nonce1,time});
 assert.equal(writes.length,1);assert(result.saved);assert.equal(result.data.items[0].status,'Done');assert.equal(f.Itinerary[1][12],'In Progress');
});
test('access denial, shared file, wrong owner, and no edit ability prevent writes',async()=>{
 for(const flags of [{deny:true},{shared:true},{owned:false},{editable:false}]){
  const f=fixture(),{fetchImpl,writes}=server(f,flags);
  await assert.rejects(changeTravel(id,parseTravel(f).items[0],'Complete','synthetic',undefined,fetchImpl,{nonce:nonce1,time}));assert.equal(writes.length,0)
 }
});
test('cross-device stale state blocks a write, and simultaneous events do not overwrite',async()=>{
 const f=fixture(),old=parseTravel(f).items[0];f['Activity History'].push(makeEvent(old,'Complete',{nonce:nonce1,time}));
 const {fetchImpl,writes}=server(f);const r=await changeTravel(id,old,'Skip','synthetic',undefined,fetchImpl,{nonce:nonce2,time});assert(!r.saved);assert.equal(writes.length,0);assert.equal(r.data.items[0].status,'Done');
 const f2=fixture(),s=server(f2,{conflict:true});const x=await changeTravel(id,parseTravel(f2).items[0],'Complete','synthetic',undefined,s.fetchImpl,{nonce:nonce3,time});assert(!x.saved);assert.equal(x.data.items[0].status,'Skipped');assert.equal(x.data.history.rejected.length,1);
});
test('writer is not authorized until an explicit user action, session end prevents connection',async()=>{
 const writer=createTravelWriter('https://docs.google.com/spreadsheets/d/'+id+'/edit','123-example.apps.googleusercontent.com',()=>false);
 assert.equal(writer.state().ready,false);assert.match((await writer.connect()).message,/Sign in/);writer.disconnect();assert.equal(writer.state().ready,false);
});
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.textContent='';this.value='';this.checked=false;this.disabled=false;}
 append(...x){this.children.push(...x);if(this.tag==='select'&&!this.value)this.value=this.children[0]?.value??''}
 replaceChildren(...x){this.children=[...x];if(this.tag==='select')this.value=this.children[0]?.value??''}
 setAttribute(k,v){this.attrs[k]=v}
 get options(){return this.children}
 get childNodes(){return this.children}
}
const walk=n=>[n,...n.children.flatMap(walk)];
test('demo checkoff, completed tab and undo update the visible queue without Google access',async()=>{
 const prior=globalThis.document;globalThis.document={createElement:tag=>new Node(tag)};
 try{
  const data=demoTravel(),root=renderTravelQueue(data,null,false,null,true);
  const click=text=>{const b=walk(root).find(n=>n.tag==='button'&&n.textContent.startsWith(text));assert(b,text);b.onclick()};
  assert(walk(root).some(n=>n.textContent==='Additional information'));
  click('✓ Mark complete');assert.equal(data.items[0].status,'Done');assert(!walk(root).some(n=>n.tag==='article'&&n.dataset.item==='DEMO-A'));
  click('Completed');assert(walk(root).some(n=>n.tag==='article'&&n.dataset.item==='DEMO-A'));
  const article=walk(root).find(n=>n.tag==='article'&&n.dataset.item==='DEMO-A');walk(article).find(n=>n.textContent==='↶ Undo').onclick();
  assert.equal(data.items[0].status,'Planned');assert(!walk(root).some(n=>n.tag==='article'&&n.dataset.item==='DEMO-A'));
 }finally{globalThis.document=prior}
});
