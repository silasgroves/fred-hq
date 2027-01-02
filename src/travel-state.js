// Checkoffs are append-only events in the existing private Activity History tab.
// Itinerary Activity status is the baseline, not overwritten by the website.
// The event ID embeds a previous-event nonce to reject stale/concurrent changes.
export const HISTORY_HEADERS=['Event ID','Trip ID','Item ID','Action','Event time UTC','Prior status','New status','Reverses event ID'];
const open=new Set(['Planned','In Progress']),closed=new Set(['Done','Skipped']);
const noncePattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const str=v=>String(v??'').trim();
function parseEventId(id){
 const [p,nonce,prev,...rest]=str(id).split(':');
 return p==='TQ'&&noncePattern.test(nonce)&&(prev==='ROOT'||noncePattern.test(prev))&&!rest.length?{nonce,prev}:null;
}
export function canChange(item,action){
 return !!item&&item.booking!=='Cancelled'&&(
  action==='Complete'&&open.has(item.status)||action==='Skip'&&open.has(item.status)||
  action==='Undo'&&closed.has(item.status)
 );
}
export function nextStatus(item,action){
 if(!canChange(item,action))return null;
 return action==='Complete'?'Done':action==='Skip'?'Skipped':open.has(item.lastEvent?.prior)?item.lastEvent.prior:'Planned';
}
export function resolveHistory(items,rows){
 if(!Array.isArray(rows)||HISTORY_HEADERS.some((h,i)=>rows[0]?.[i]!==h))throw Error('Unexpected activity history schema');
 const byId=new Map(items.map(i=>[i.id,i]));
 const seen=new Set(),accepted=new Set(),rejected=[];
 for(const row of rows.slice(1)){
  if(!row.some(v=>str(v)))continue;
  const [id,trip,itemId,action,time,prior,next,reverses]=Array.from({length:8},(_,i)=>str(row[i]));
  const key=parseEventId(id),item=byId.get(itemId);
  if(seen.has(id))continue;
  seen.add(id);
  if(!key||!item||item.trip!==trip||!Number.isFinite(Date.parse(time))||
      key.prev!==(item.lastEvent?.nonce??'ROOT')||item.status!==prior||nextStatus(item,action)!==next||
      (action==='Undo'?(reverses!==(item.lastEvent?.id??'')):!!reverses)){
   rejected.push(id);continue;
  }
  item.status=next;item.lastEvent={id,nonce:key.nonce,action,time,prior,next};
  accepted.add(id);
 }
 return {accepted,rejected};
}
export function makeEvent(item,action,{nonce=globalThis.crypto.randomUUID(),time=new Date().toISOString()}={}){
 const next=nextStatus(item,action);if(!next||!noncePattern.test(nonce))throw Error('Invalid activity change');
 const id='TQ:'+nonce+':'+(item.lastEvent?.nonce??'ROOT');
 return [id,item.trip,item.id,action,time,item.status,next,action==='Undo'?(item.lastEvent?.id??''):''];
}
export function sameState(a,b){
 return !!a&&!!b&&a.id===b.id&&a.trip===b.trip&&a.status===b.status&&(a.lastEvent?.id??'')===(b.lastEvent?.id??'');
}
export function splitQueue(items,tripId){
 const list=items.filter(a=>a.trip===tripId&&a.booking!=='Cancelled');
 return {upcoming:list.filter(a=>!closed.has(a.status)),completed:list.filter(a=>a.status==='Done'),skipped:list.filter(a=>a.status==='Skipped')};
}
