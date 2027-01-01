// Travel Queue: read-only, memory-only, with strictly validated private sheet records.
const headers={"Trips":["Trip ID","Trip name","Lifecycle","Start date","End date","Planning notes","Guide URL"],"Itinerary":["Item ID","Trip ID","Sequence","Category","Title","Destination","Start date","End date","Local start","Local end","Time zone","Booking status","Activity status","Short instructions","Details","Map URL","Reservation URL","Calendar event ID","Calendar URL","Date certainty","Source","Last verified"],"Days":["Trip ID","Local date","Time zone","Day overview","Context","Logistics","Practical advice"]};
const clean=v=>String(v??'').trim();
const iso=v=>/^\d{4}-\d{2}-\d{2}$/.test(clean(v))?clean(v):'';
function records(data,name){const rows=data[name];if(!Array.isArray(rows)||headers[name].some((h,i)=>rows[0]?.[i]!==h))throw Error('Unexpected travel schema');return rows.slice(1);}
function unique(rows){const seen=new Set(),dupes=new Set();for(const r of rows){const id=clean(r[0]);if(seen.has(id))dupes.add(id);seen.add(id)}return rows.filter(r=>clean(r[0])&&!dupes.has(clean(r[0])));}
export function parseTravel(data){
 const trips=unique(records(data,'Trips')).filter(r=>clean(r[1])&&['Planning','Active','Archived'].includes(clean(r[2]))).map(r=>({id:clean(r[0]),name:clean(r[1]),state:clean(r[2]),start:iso(r[3]),end:iso(r[4]),notes:clean(r[5])}));
 const ids=new Set(trips.map(t=>t.id));
 const items=unique(records(data,'Itinerary')).filter(r=>ids.has(clean(r[1]))&&clean(r[4])).map(r=>({id:clean(r[0]),trip:clean(r[1]),seq:Number(r[2])||0,category:clean(r[3]),title:clean(r[4]),destination:clean(r[5]),start:iso(r[6]),end:iso(r[7]),time:clean(r[8]),zone:clean(r[10]),booking:clean(r[11]),status:clean(r[12]),short:clean(r[13]),details:clean(r[14]),map:clean(r[15]),reservation:clean(r[16]),calendar:clean(r[18]),certainty:clean(r[19])})).sort((a,b)=>a.seq-b.seq||a.id.localeCompare(b.id));
 const days=records(data,'Days').filter(r=>ids.has(clean(r[0]))&&iso(r[1])).map(r=>({trip:clean(r[0]),date:iso(r[1]),zone:clean(r[2]),overview:clean(r[3]),context:clean(r[4]),logistics:clean(r[5]),advice:clean(r[6])}));
 return {trips,items,days};
}
const e=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
const add=(n,...a)=>{n.append(...a.filter(Boolean));return n};
function safeLink(label,value,hosts){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||(hosts&&!hosts.includes(u.hostname)))return null;const a=e('a','fred-link',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch{return null}}
const emojis={Study:'📚',Surfing:'🏄',Family:'👥',Hiking:'🥾',Flight:'✈️',Train:'🚆',Bus:'🚌',Meal:'🍴',Lodging:'🛏️',Other:'📍'};
function dateLabel(a){return !a.start?'Dates TBD':a.start+(a.end&&a.end!==a.start?' – '+a.end:'')+(a.time?' · '+a.time:'')+(a.zone&&a.time?' ('+a.zone+')':'')+(a.certainty!=='Confirmed'?' · tentative':'')}
export function renderTravelQueue(data,pointer,error){
 const pane=e('section','fred-panel');pane.append(e('h2','','Travel Queue'));
 if(!data){pane.append(e('p','fred-empty',error?'Travel itinerary unavailable. Check permissions and refresh.':'No itinerary linked yet.'));return pane}
 const sel=e('select',''),archive=e('input',''),show=e('input','');archive.type=show.type='checkbox';
 const options=()=>{const prev=sel.value;sel.replaceChildren();for(const t of data.trips.filter(t=>archive.checked||t.state!=='Archived')){const o=e('option','',t.name+' · '+t.state);o.value=t.id;sel.append(o)}if([...sel.options].some(o=>o.value===prev))sel.value=prev;else{const active=data.trips.find(t=>t.state==='Active');if(active)sel.value=active.id}};
 const label=(input,t)=>add(e('label',''),input,e('span','',t));const body=e('div','fred-task-section');const controls=add(e('div','fred-panel-actions'),sel,label(archive,' Show archived'),label(show,' Show completed'));
 pane.append(controls,body);const links=add(e('div','fred-panel-actions'),safeLink('Open private itinerary ↗',pointer,['docs.google.com']),safeLink('Open Google Calendar ↗','https://calendar.google.com/calendar/',['calendar.google.com']));pane.append(links);
 const render=()=>{body.replaceChildren();const trip=data.trips.find(t=>t.id===sel.value);if(!trip){body.append(e('p','fred-empty','No trips to display.'));return}
 if(trip.notes)body.append(e('p','',trip.notes));const all=data.items.filter(a=>a.trip===trip.id&&a.booking!=='Cancelled'),visible=all.filter(a=>show.checked||!['Done','Skipped'].includes(a.status));
 const next=visible.find(a=>a.status==='In Progress')||visible.find(a=>!['Done','Skipped'].includes(a.status));
 if(next){const nextBox=add(e('div','fred-panel'),e('small','fred-kicker',trip.state==='Planning'?'Next planned leg':'Next unfinished'),e('h3','',next.title),e('p','',dateLabel(next)));const jump=e('button','primary small','Jump to item');jump.onclick=()=>{for(const node of body.querySelectorAll('[data-item]'))if(node.dataset.item===next.id){node.scrollIntoView({block:'center',behavior:'smooth'});break}};nextBox.append(jump);body.append(nextBox)}
 const daily=data.days.filter(d=>d.trip===trip.id);for(const d of daily){const box=add(e('details','fred-panel'),e('summary','',d.date+' · Day guide'),...['overview','context','logistics','advice'].filter(k=>d[k]).map(k=>e('p','',d[k])));body.append(box)}
 for(const a of visible){const row=add(e('article','fred-panel'),add(e('div','fred-panel-head'),e('h3','',(emojis[a.category]||'📍')+' '+a.title),e('span','fred-status '+(a.status==='In Progress'?'high':''),a.booking||'Unknown')));row.dataset.item=a.id;row.append(e('p','', [a.destination,dateLabel(a),a.status].filter(Boolean).join(' · ')));if(a.short)row.append(e('p','',a.short));const detail=add(e('details',''),e('summary','','Details and links'));if(a.details)detail.append(e('p','',a.details));detail.append(add(e('div','fred-panel-actions'),safeLink('Maps ↗',a.map,['www.google.com','maps.google.com','maps.app.goo.gl']),safeLink('Reservation ↗',a.reservation),safeLink('Calendar event ↗',a.calendar,['calendar.google.com','www.google.com'])));row.append(detail);body.append(row)}
 if(!visible.length)body.append(e('p','fred-empty','No unfinished itinerary items.'));
 };
 archive.onchange=()=>{options();render()};show.onchange=render;sel.onchange=render;options();render();return pane;
}
export function demoTravel(){return {trips:[{id:'DEMO',name:'Example weekend',state:'Planning',notes:'Fictional preview only.'}],items:[{id:'DEMO-A',trip:'DEMO',seq:1,category:'Train',title:'Train to the mountains',destination:'Example destination',booking:'Tentative',status:'Planned',certainty:'Unknown'},{id:'DEMO-B',trip:'DEMO',seq:2,category:'Hiking',title:'Explore the valley',booking:'Idea',status:'Planned',certainty:'Unknown'}],days:[]}}
