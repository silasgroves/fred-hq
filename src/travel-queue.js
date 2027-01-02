// Travel Queue: private read model with a separately authorized completion workflow.
import {HISTORY_HEADERS,resolveHistory,splitQueue,canChange,makeEvent} from "./travel-state.js?v=20270102.1";
const headers={"Trips":["Trip ID","Trip name","Lifecycle","Start date","End date","Planning notes","Guide URL"],"Itinerary":["Item ID","Trip ID","Sequence","Category","Title","Destination","Start date","End date","Local start","Local end","Time zone","Booking status","Activity status","Short instructions","Details","Map URL","Reservation URL","Calendar event ID","Calendar URL","Date certainty","Source","Last verified"],"Days":["Trip ID","Local date","Time zone","Day overview","Context","Logistics","Practical advice"]};
const clean=v=>String(v??'').trim();
const iso=v=>/^\d{4}-\d{2}-\d{2}$/.test(clean(v))?clean(v):'';
function records(data,name){const rows=data[name];if(!Array.isArray(rows)||headers[name].some((h,i)=>rows[0]?.[i]!==h))throw Error('Unexpected travel schema');return rows.slice(1);}
function unique(rows){const seen=new Set(),dupes=new Set();for(const r of rows){const id=clean(r[0]);if(seen.has(id))dupes.add(id);seen.add(id)}return rows.filter(r=>clean(r[0])&&!dupes.has(clean(r[0])));}
export function parseTravel(data){
 const trips=unique(records(data,'Trips')).filter(r=>clean(r[1])&&['Planning','Active','Archived'].includes(clean(r[2]))).map(r=>({id:clean(r[0]),name:clean(r[1]),state:clean(r[2]),start:iso(r[3]),end:iso(r[4]),notes:clean(r[5])}));
 const ids=new Set(trips.map(t=>t.id));
 const items=unique(records(data,'Itinerary')).filter(r=>ids.has(clean(r[1]))&&clean(r[4])).map(r=>({id:clean(r[0]),trip:clean(r[1]),seq:Number(r[2])||0,category:clean(r[3]),title:clean(r[4]),destination:clean(r[5]),start:iso(r[6]),end:iso(r[7]),time:clean(r[8]),endTime:clean(r[9]),zone:clean(r[10]),booking:clean(r[11]),status:clean(r[12]),short:clean(r[13]),details:clean(r[14]),map:clean(r[15]),reservation:clean(r[16]),calendar:clean(r[18]),certainty:clean(r[19]),verified:clean(r[21])})).sort((a,b)=>a.seq-b.seq||a.id.localeCompare(b.id));
 const days=records(data,'Days').filter(r=>ids.has(clean(r[0]))&&iso(r[1])).map(r=>({trip:clean(r[0]),date:iso(r[1]),zone:clean(r[2]),overview:clean(r[3]),context:clean(r[4]),logistics:clean(r[5]),advice:clean(r[6])}));
 const history=resolveHistory(items,data['Activity History']);
 return {trips,items,days,history};
}
const e=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
const add=(n,...a)=>{n.append(...a.filter(Boolean));return n};
function safeLink(label,value,hosts){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||(hosts&&!hosts.includes(u.hostname)))return null;const a=e('a','fred-link',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch{return null}}
const emojis={Study:'📚',Surfing:'🏄',Family:'👥',Hiking:'🥾',Flight:'✈️',Train:'🚆',Bus:'🚌',Meal:'🍴',Lodging:'🛏️',Other:'📍'};
function dateLabel(a){return !a.start?'Dates TBD':a.start+(a.end&&a.end!==a.start?' – '+a.end:'')+(a.time?' · '+a.time+(a.endTime?'–'+a.endTime:''):'')+(a.zone&&a.time?' ('+a.zone+')':'')+(a.certainty!=='Confirmed'?' · tentative':'')}
function infoBlock(label,value,accent=''){
 if(!value)return null;
 // Preserve original wording. Break long prose at sentence or explicit newline boundaries.
 const block=add(e('div','tq-info '+accent),e('h4','tq-info-label',label));
 const parts=String(value).trim().split(/\n+|(?<=[.!?;])\s+(?=[A-Z0-9])/g).filter(Boolean);
 if(parts.length===1)block.append(e('p','tq-prose',parts[0]));
 else{const list=e('ul','tq-prose tq-detail-list');for(const line of parts)list.append(e('li','',line));block.append(list)}
 return block;
}
function actionButton(text,fn,cls='secondary small'){
 const b=e('button',cls,text);b.type='button';b.onclick=fn;return b;
}
export function renderTravelQueue(data,pointer,error,writer=null,demo=false){
 const pane=e('section','fred-panel tq-pane');pane.append(add(e('header','tq-heading'),e('h2','','Travel Queue')));
 if(!data){pane.append(e('p','fred-empty',error?'Travel itinerary unavailable. Check permissions and refresh.':'No itinerary linked yet.'));return pane}
 let tab='upcoming',busy=false,note='',expanded=new Map();
 const sel=e('select','tq-trip-select'),archive=e('input','');archive.type='checkbox';sel.setAttribute('aria-label','Select trip');
 const options=()=>{const prev=sel.value;sel.replaceChildren();for(const t of data.trips.filter(t=>archive.checked||t.state!=='Archived')){const o=e('option','',t.name+' · '+t.state);o.value=t.id;sel.append(o)}if([...sel.options].some(o=>o.value===prev))sel.value=prev;else{const active=data.trips.find(t=>t.state==='Active');if(active)sel.value=active.id}};
 const body=e('div','tq-body'),controls=add(e('div','tq-controls'),sel,add(e('label','tq-archive'),archive,e('span','','Show archived')));
 const feedback=e('p','tq-feedback');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
 const sync=e('div','tq-sync');
 pane.append(controls,sync,feedback,body);
 const links=add(e('div','fred-panel-actions tq-links'),safeLink('Open private itinerary ↗',pointer,['docs.google.com']),safeLink('Open Google Calendar ↗','https://calendar.google.com/calendar/',['calendar.google.com']));pane.append(links);
 const enabled=()=>demo||writer?.state().ready===true;
 function renderSync(){
  sync.replaceChildren();
  if(demo){sync.append(e('span','tq-sync-label','Fictional demo · checkoffs reset when you exit'));return}
  if(!writer){sync.append(e('span','tq-sync-label','Read-only · completion sync unavailable'));return}
  const state=writer.state();
  const label=e('span','tq-sync-label',state.ready?'● Completion sync enabled':state.message||'Checkoffs are read-only until enabled.');
  sync.append(label);
  if(state.needPicker){
   const prompt=e('input','tq-key');prompt.type='password';prompt.placeholder='Restricted Google Picker API key';prompt.autocomplete='off';prompt.setAttribute('aria-label','Google Picker API key');
   const choose=actionButton('Choose Travel Queue',()=>{const key=prompt.value.trim();if(!key){feedback.textContent='Enter the restricted Picker API key first.';return}prompt.value='';runAuth(()=>writer.choose(key))},'primary small');
   choose.disabled=busy;
   sync.append(add(e('div','tq-picker'),e('p','tq-sync-label','One-time setup: choose only the linked Travel Queue spreadsheet. No general Sheets write access.'),prompt,choose,safeLink('Picker setup instructions ↗','https://github.com/silasgroves/fred-hq/blob/main/docs/travel-sync.md',['github.com'])));
  }else if(!state.ready){
   const connect=actionButton(state.busy?'Connecting…':'Enable checkoffs',()=>runAuth(()=>writer.connect()),'primary small');connect.disabled=busy||state.busy;sync.append(connect)
  }else{
   const off=actionButton('Disable for session',()=>{writer.disconnect();note='Checkoff access cleared for this session.';render()});off.disabled=busy;sync.append(off);
  }
 }
 function runAuth(fn){
  if(busy)return;
  busy=true;note='Waiting for Google…';render();
  Promise.resolve(fn()).then(r=>{if(r?.data)Object.assign(data,r.data);note=r?.message||''}).catch(()=>{note='Could not enable checkoffs. No activity was changed.'}).finally(()=>{busy=false;render()});
 }
 async function change(a,action){
  if(busy||!enabled())return;
  busy=true;note=demo?'Updating demo…':'Saving to private activity history…';render();
  try{
   if(demo){
    const row=makeEvent(a,action);resolveHistory(data.items,[HISTORY_HEADERS,row]);note='Demo updated.';
   }else{
    const result=await writer.change(a,action);
    if(result.data)Object.assign(data,result.data);
    note=result.message;
   }
  }catch{note='Change could not be verified. Refresh before retrying.'}
  finally{busy=false;render()}
 }
 function itemCard(a,trip){
  const isDone=a.status==='Done',isSkipped=a.status==='Skipped';
  const card=e('article','tq-card'+(isDone?' tq-done':isSkipped?' tq-skipped':''));card.dataset.item=a.id;
  const checked=e('input','tq-check');checked.type='checkbox';checked.checked=isDone;
  checked.setAttribute('aria-label',(isDone?'Undo completion of ':'Mark complete: ')+a.title);
  checked.disabled=busy||!enabled()||trip.state==='Archived'||isSkipped||!canChange(a,isDone?'Undo':'Complete');
  checked.onchange=()=>{checked.checked=isDone;change(a,isDone?'Undo':'Complete')};
  const title=add(e('div','tq-card-title'),e('span','tq-category',(emojis[a.category]||'📍')+' '+(a.category||'Activity')),e('h3','',a.title));
  const status=add(e('div','tq-badges'),e('span','tq-badge '+(isDone?'tq-badge-complete':isSkipped?'tq-badge-skipped':'tq-badge-activity'),isDone?'✓ Completed':isSkipped?'Skipped':a.status||'Unknown'),e('span','tq-badge '+(a.booking==='Confirmed'?'tq-badge-booked':'tq-badge-booking'),a.booking||'Booking unknown'));
  card.append(add(e('div','tq-card-top'),checked,title,status));
  const meta=e('dl','tq-meta');
  for(const [label,value] of [['Location',a.destination],['When',dateLabel(a)],['Completed',isDone&&a.lastEvent?new Date(a.lastEvent.time).toLocaleString():null],['Verified',a.verified]]){
   if(value)meta.append(add(e('div','tq-meta-field'),e('dt','',label),e('dd','',value)))
  }
  card.append(meta);
  const instructions=infoBlock('What to do',a.short,'tq-instructions');if(instructions)card.append(instructions);
  const detail=add(e('details','tq-details'),e('summary','','Additional information'));
  const info=infoBlock('Details',a.details);if(info)detail.append(info);
  const linkNodes=[safeLink('Maps ↗',a.map,['www.google.com','maps.google.com','maps.app.goo.gl']),safeLink('Reservation ↗',a.reservation),safeLink('Calendar event ↗',a.calendar,['calendar.google.com','www.google.com'])].filter(Boolean);
  if(linkNodes.length)detail.append(add(e('div','tq-detail-links'),...linkNodes));
  if(info||linkNodes.length){
    detail.open=expanded.has(a.id)?expanded.get(a.id):(!isDone&&!isSkipped&&!!a.details);
    detail.ontoggle=()=>{expanded.set(a.id,detail.open)};
    card.append(detail);
  }
  if(trip.state!=='Archived'){
   const footer=e('div','tq-card-actions');
   if(isDone||isSkipped){const undo=actionButton('↶ Undo',()=>change(a,'Undo'));undo.disabled=busy||!enabled();footer.append(undo)}
   else if(canChange(a,'Complete')){
    const done=actionButton('✓ Mark complete',()=>change(a,'Complete'),'tq-complete-button');done.disabled=busy||!enabled();
    const skip=actionButton('Skip',()=>change(a,'Skip'));skip.disabled=busy||!enabled();footer.append(done,skip);
   }
   if(footer.childNodes.length)card.append(footer);
  }
  return card;
 }
 function render(){
  body.replaceChildren();feedback.textContent=note;feedback.hidden=!note;renderSync();
  const trip=data.trips.find(t=>t.id===sel.value);if(!trip){body.append(e('p','fred-empty','No trips to display.'));return}
  if(trip.notes)body.append(infoBlock('Trip overview',trip.notes,'tq-trip-notes'));
  const groups=splitQueue(data.items,trip.id),total=groups.upcoming.length+groups.completed.length+groups.skipped.length;
  const progress=add(e('div','tq-progress-head'),e('strong','',groups.completed.length+' of '+total+' completed'),e('span','',groups.upcoming.length+' remaining'));
  const track=e('progress','tq-progress');track.max=Math.max(total,1);track.value=groups.completed.length;track.setAttribute('aria-label','Trip completion progress');
  const tabs=e('div','tq-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Activity views');
  for(const [k,label] of [['upcoming','Upcoming'],['completed','Completed'],['skipped','Skipped']]){
   const b=actionButton(label+'  '+groups[k].length,()=>{tab=k;render()},'tq-tab');b.setAttribute('aria-pressed',String(k===tab));tabs.append(b);
  }
  body.append(add(e('div','tq-progress-card'),progress,track,tabs));
  if(data.history?.rejected?.length)body.append(e('p','tq-warning','Some conflicting activity history entries were ignored. Refresh or review the private history before changing them.'));
  if(tab==='upcoming'){
   const next=groups.upcoming.find(a=>a.status==='In Progress')||groups.upcoming[0];
   if(next){
    const nextBox=add(e('div','tq-next'),add(e('div',''),e('span','tq-next-label',trip.state==='Planning'?'NEXT PLANNED LEG':'NEXT UP'),e('h3','',next.title),e('p','',dateLabel(next))));
    nextBox.append(actionButton('Jump to item',()=>{for(const node of body.querySelectorAll('[data-item]'))if(node.dataset.item===next.id){node.scrollIntoView({block:'center',behavior:'smooth'});break}}));body.append(nextBox);
   }
   for(const d of data.days.filter(d=>d.trip===trip.id)){
    const box=add(e('details','tq-day'),e('summary','',d.date+' · Day guide'),...Object.entries({overview:'Overview',context:'Context',logistics:'Logistics',advice:'Practical advice'}).map(([k,l])=>infoBlock(l,d[k])));body.append(box);
   }
  }
  const items=groups[tab];
  if(!items.length)body.append(e('p','tq-empty',tab==='completed'?'Nothing completed yet. Check off an activity when you finish it.':tab==='skipped'?'No skipped activities.':'No unfinished itinerary items.'));
  for(const a of items)body.append(itemCard(a,trip));
 }
 archive.onchange=()=>{options();tab='upcoming';render()};sel.onchange=()=>{tab='upcoming';render()};options();render();return pane;
}
export function demoTravel(){return {
 trips:[{id:'DEMO',name:'Example weekend',state:'Planning',notes:'Fictional preview only. Choose a route, check transport and leave time to explore.'}],
 items:[
 {id:'DEMO-A',trip:'DEMO',seq:1,category:'Train',title:'Train to the mountains',destination:'Example station',booking:'Tentative',status:'Planned',certainty:'Unknown',short:'Check the platform before departure.',details:'Keep your ticket handy. Allow 20 minutes for the transfer; Pack a light rain layer. Budget: €25.'},
 {id:'DEMO-B',trip:'DEMO',seq:2,category:'Hiking',title:'Explore the valley',destination:'Example valley',booking:'Idea',status:'Planned',certainty:'Unknown',details:'Follow the signed trail. Review the weather forecast before leaving.'},
 {id:'DEMO-C',trip:'DEMO',seq:3,category:'Meal',title:'Try a local café',destination:'Example village',booking:'Idea',status:'Done',certainty:'Unknown',details:'Fictional completed activity.'}
 ],days:[],history:{accepted:new Set(),rejected:[]}
}}
