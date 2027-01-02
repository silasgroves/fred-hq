import {today,addDays,totals,series,km,seconds,duration,watts,recordGroups,finishing,hard,num,buildModel} from './model.js?v=20261230.5';
import {renderHome,renderTasks,renderHamilton,renderDiary,renderTravel,renderFinance} from './fred-home.js?v=20270102.1';
const $=id=>document.getElementById(id);
let model=null,active='Home',isDemo=false,calMonth=today().slice(0,7),calDay=today(),filterActivity='All',filterClass='All',filterTeam='All',filterStart='',filterEnd='',hallFilter='All',hallScope='All',range=14,novFilter='All',novHallFilter='All';
const colors={erg:'#17a398',run:'#6a91f2',row:'#a784e7'};
function el(tag,cls,value){const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=String(value);return n}
function add(parent,...children){parent.append(...children.filter(Boolean));return parent}
function button(text,fn,cls='secondary small'){const n=el('button',cls,text);n.type='button';n.addEventListener('click',fn);return n}
function card(title,sub){const n=el('section','card');if(title)n.append(el('h2','',title));if(sub)n.append(el('p','',sub));return n}
function empty(text='No records available.'){return el('div','empty',text)}
function heading(title,sub){return add(el('div','page-heading'),add(el('div',''),el('h1','',title),el('p','',sub)))}
function metric(label,value,sub,tint){const n=el('div','metric');n.style.setProperty('--tint',tint);return add(n,el('span','label',label),el('div','value',value),el('small','',sub))}
function select(items,value,fn,label){const s=el('select');s.setAttribute('aria-label',label);for(const item of items){const o=el('option','',item);o.value=item;s.append(o)}s.value=value;s.onchange=()=>fn(s.value);return s}
function dateInput(value,fn,label){const n=el('input');n.type='date';n.value=value;n.setAttribute('aria-label',label);n.onchange=()=>fn(n.value);return n}
function table(headers,rows,wrap=[]){if(!rows.length)return empty();const t=el('table'),head=el('thead'),hr=el('tr');for(const h of headers)hr.append(el('th','',h));head.append(hr);t.append(head);const body=el('tbody');for(const r of rows){const tr=el('tr');r.forEach((v,i)=>{const td=el('td',wrap.includes(i)?'wrap':'');if(v instanceof HTMLElement)td.append(v);else td.textContent=v??'—';tr.append(td)});body.append(tr)}t.append(body);return add(el('div','table-wrap'),t)}
function row(label,sub,value){return add(el('div','list-row'),add(el('div',''),el('b','',label),el('p','',sub)),el('span','big',value))}
function totalCards(t){return add(el('div','cards'),metric('Total distance',km(t.total),'Erg + run + on-water','#dff5e9'),metric('Erg volume',km(t.erg),'Work meters','#dbeeff'),metric('Training time',duration(t.seconds),'Recorded durations','#eee7ff'),metric('Sessions',t.sessions,t.days+' days logged','#ffefd6'))}
function volumeChart(data){const node=el('div','bar-chart');const max=Math.max(1,...data.map(d=>d.total));for(const [i,d] of data.entries()){const col=el('div','bar-col');col.title=d.date+' · '+km(d.total);const track=el('div','bar-track');for(const k of ['erg','run','row']){const seg=el('div','bar-segment');seg.style.height=(d[k]/max*100)+'%';seg.style.background=colors[k];track.append(seg)}col.append(track,el('small','',data.length>14&&i%4!==0?'':d.date.slice(5)));node.append(col)}return add(el('div',''),node,legend([['Erg',colors.erg],['Run',colors.run],['Water',colors.row]]))}
function legend(items){const n=el('div','legend');for(const [name,c] of items){const s=el('span','',name);s.style.setProperty('--c',c);n.append(s)}return n}
function lineChart(points,label,format=v=>String(Math.round(v)),dotsOnly=false,xFormat=null){const valid=points.filter(p=>Number.isFinite(p.y));if(valid.length<2)return empty('At least two valid observations are needed.');const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 540 185');svg.setAttribute('role','img');svg.setAttribute('aria-label',label);svg.classList.add('chart-line');const xvals=valid.map((p,i)=>p.x??i);let lo=Math.min(...valid.map(p=>p.y)),hi=Math.max(...valid.map(p=>p.y));if(lo===hi){lo-=1;hi+=1}const xmin=Math.min(...xvals),xmax=Math.max(...xvals);function coord(p,i){return [48+((p.x??i)-xmin)/(xmax-xmin||1)*470,145-(p.y-lo)/(hi-lo)*125]}
 const svgEl=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;svg.append(n);return n};
 for(let i=0;i<4;i++){const y=20+125*i/3;svgEl('line',{x1:48,y1:y,x2:518,y2:y,stroke:'#e1e8f0','stroke-width':1});svgEl('text',{x:3,y:y+4,class:'axis-label'},format(hi-(hi-lo)*i/3))}
 if(!dotsOnly)svgEl('polyline',{points:valid.map((p,i)=>coord(p,i).join(',')).join(' '),fill:'none',stroke:'#147c88','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'});valid.forEach((p,i)=>{const [x,y]=coord(p,i);const c=svgEl('circle',{cx:x,cy:y,r:4,fill:'#147c88'});const t=document.createElementNS(ns,'title');t.textContent=(p.label??'')+(xFormat?' · '+xFormat(p.x):'')+' · '+format(p.y);c.append(t)});svgEl('text',{x:48,y:166,class:'axis-label'},xFormat?xFormat(xmin):valid[0].label?.slice(0,18)??'');svgEl('text',{x:518,y:166,'text-anchor':'end',class:'axis-label'},xFormat?xFormat(xmax):valid.at(-1).label?.slice(0,18)??'');return svg}
function sessionList(workouts,limit=6){const n=el('div');for(const w of workouts.slice(0,limit))n.append(row(w.activity+' · '+(w.classification||'Workout'),w.date+'  ·  '+duration(w.time)+(w.pace?'  ·  '+seconds(w.pace)+'/500m':''),w.distance&&w.kind!=='gym'?km(w.distance):'—'));return workouts.length?n:empty('No workouts logged.')}
function calendarPreview(){
 const start=today(),panel=card('Training calendar');
 const strip=el('div','week-preview');
 for(let i=0;i<7;i++){
  const date=addDays(start,i),d=new Date(date+'T00:00:00Z'),plans=model.plans.filter(p=>p.date===date),workouts=model.workouts.filter(w=>w.date===date),rest=model.notes.some(n=>n.date===date&&/rest/i.test(n.type));
  const status=workouts.length?(workouts.some(hard)?'intense':'steady'):rest?'rest':plans.length?'plan':'';
  const b=button('',()=>{calDay=date;calMonth=date.slice(0,7);go('Calendar')},'week-preview-day '+status+(i===0?' today':''));
  b.setAttribute('aria-label','Open training calendar for '+date);
  b.append(el('small','',d.toLocaleDateString(undefined,{weekday:'short',timeZone:'UTC'})),el('strong','',d.getUTCDate()),el('span','week-plan',plans.length?(plans[0].session||'Coach plan')+(plans.length>1?' +'+(plans.length-1):''):workouts.length?workouts.length+' logged':rest?'Rest':'—'));
  strip.append(b);
 }
 panel.append(add(el('div','calendar-preview-top'),el('p','','Upcoming seven days'),button('Full calendar',()=>go('Calendar'),'primary small')),strip);
 return panel;
}
function sectionOverview(){const t=totals(model.workouts),recent=model.workouts.filter(w=>w.date>=addDays(today(),-6)&&w.date<=today());const week=totals(recent),next=[...model.plans].sort((a,b)=>a.date.localeCompare(b.date)).find(p=>p.date>=today());const g=add(el('div','grid2'),add(card('Last 14 days','Recorded distance by activity'),volumeChart(series(model.workouts,14))),add(card('Rolling 7 days','No volume quotas or missed-day penalties'),row('Recorded volume','Erg + running + water',km(week.total)),row('Work time','Recorded session duration',duration(week.seconds)),row('Hard sessions','Classification-based',week.hard),row('Gym sessions','Optional strength',week.gym)));
 return add(el('div'),add(el('div','training-hero'),add(el('div'),el('div','fred-kicker','Training HQ'),el('h1','','Overview'),el('p','',model.settings.Season||'Your training season')),add(el('div','training-hero-stat'),el('span','','Season distance'),el('strong','',km(t.total)),el('small','',t.sessions+' recorded sessions'))),add(el('div','cards overview-metrics'),metric('Erg volume',km(t.erg),'Work meters','#dbeeff'),metric('Running + water',km(t.run+t.row),'Measured distance','#dff5e9'),metric('Training time',duration(t.seconds),'Recorded durations','#eee7ff'),metric('Sessions',t.sessions,t.days+' days logged','#ffefd6')),calendarPreview(),g,add(el('div','grid2'),add(card('Next known session'),next?row(next.session,next.date+' · '+next.prescription,next.cap||''):empty('No upcoming coach session in the workbook.'),button('View training calendar',()=>go('Calendar')),el('h3','','Workout log'),el('p','','Full session history and activity imports.'),button('Open workout log',()=>go('Workouts'))),add(card('Recovery snapshot'),recoverySnapshot(),button('View recovery',()=>go('Recovery')))),add(el('div','grid-even'),add(card('Hall of Pain'),...model.hall.slice(0,3).map(h=>row(h.title,h.date,h.workout?.pace?seconds(h.workout.pace):'—')),button('Open Hall of Pain',()=>go('Hall of Pain'))),add(card('Record Room'),...orderedPrGroups(model.benchmarks).slice(0,3).map(g=>row(g.name,g.best.date,prSummary(g))),button('See records',()=>go('Record Room')))))}
function sectionWorkouts(){const options=(a)=>['All',...new Set(a.filter(Boolean))];const rows=model.workouts.filter(w=>(filterActivity==='All'||w.activity===filterActivity)&&(filterClass==='All'||w.classification===filterClass)&&(filterTeam==='All'||w.team===filterTeam)&&(!filterStart||w.date>=filterStart)&&(!filterEnd||w.date<=filterEnd));const n=card('Workout history',rows.length+' matching sessions');n.append(add(el('div','toolbar'),select(options(model.workouts.map(w=>w.activity)),filterActivity,v=>{filterActivity=v;render()},'Activity'),select(options(model.workouts.map(w=>w.classification)),filterClass,v=>{filterClass=v;render()},'Classification'),select(options(model.workouts.map(w=>w.team)),filterTeam,v=>{filterTeam=v;render()},'Team or independent'),dateInput(filterStart,v=>{filterStart=v;render()},'Start date'),dateInput(filterEnd,v=>{filterEnd=v;render()},'End date'),button('Reset filters',()=>{filterActivity=filterClass=filterTeam='All';filterStart=filterEnd='';render()})));
 n.append(table(['Date','Activity','Type','Distance','Time','Split','SPM','HR','RPE','Details'],rows.map(w=>{const details=el('details');details.append(el('summary','',w.notes?'View notes / splits':'Workout details'));details.append(el('p','', [w.notes,w.rest,w.cap,w.source].filter(Boolean).join(' · ')||'No additional metrics.'));const segments=model.intervalMap[w.id]??[];if(segments.length)details.append(table(['Interval','Meters','Time','Split','SPM','Avg HR'],segments.map(s=>[s.label,s.distance??'—',seconds(s.time),seconds(s.pace),s.spm??'—',s.hr??'—'])));return [w.date,w.activity,el('span','flag'+(hard(w)?' hard':''),w.classification||'—'),km(w.distance),duration(w.time),seconds(w.pace),w.spm??'—',w.hr??'—',w.rpe??'—',details]}),[9]));return add(el('div'),heading('Workouts','Recorded sessions and synced activities.'),n)}
function splitBars(h){const p=h.segments.filter(s=>s.pace>0);if(!p.length)return empty('Individual splits unavailable.');const low=Math.min(...p.map(s=>s.pace)),high=Math.max(...p.map(s=>s.pace));const n=el('div','splits');for(const s of p){const bar=el('div');bar.style.height=(35+(high-s.pace)/(high-low||1)*35)+'px';n.append(add(el('div','split'),bar,el('small','',seconds(s.pace)),el('small','',s.label)))}return n}
function sectionHall(){const h=model.hall.filter(h=>(hallFilter==='All'||h.category===hallFilter)&&(hallScope==='All'||(hallScope==='Past'?h.historical:hallScope==='PRs'?/pr|record/i.test(h.reason):!h.historical)));const list=el('div','grid-even');for(const x of h){const w=x.workout??{};const gain=finishing(x);const c=card(x.title||'Featured session',x.date+' · '+x.category+(x.historical?' · Historical':''));c.append(el('p','',[w.rest,w.cap,x.reason].filter(Boolean).join(' · ')),add(el('div','list-row'),add(el('div'),el('small','','Average split'),el('div','big',seconds(w.pace))),add(el('div'),el('small','','Final split'),el('div','big',seconds(x.segments.at(-1)?.pace??null)))),el('p','',[km(w.distance??null),duration(w.time??null),w.spm? w.spm+' spm':''].filter(Boolean).join(' · ')),splitBars(x),el('p',gain>0?'good strong':'',gain==null?'Finishing gear unavailable':(gain>=0?'+':'')+gain.toFixed(1)+' s/500m faster than average · '+(x.finalLabel||'final segment')),el('p','',x.notes));list.append(c)}
 const leaders=model.hall.map(h=>({h,g:finishing(h)})).filter(x=>x.g!=null).sort((a,b)=>b.g-a.g);return add(el('div'),heading('Hall of Pain','The sessions worth remembering.'),add(el('div','toolbar'),select(['All','Endurance','Pieces',...new Set(model.hall.map(h=>h.category).filter(c=>c&&!['Endurance','Pieces'].includes(c)))],hallFilter,v=>{hallFilter=v;render()},'Category'),select(['All','Current','Past','PRs'],hallScope,v=>{hallScope=v;render()},'Season or PR filter')),h.length?list:empty('No matching featured sessions.'),add(card('Finishing Gear','Final segment against the recorded average; segment lengths can differ.'),table(['Workout','Date','Final segment','Gain (s/500m)'],leaders.slice(0,15).map(x=>[x.h.title,x.h.date,x.h.finalLabel||'Final segment',x.g.toFixed(1)]))))}
// Peak-watt benchmarks are explicit source notes, never inferred from averaged split.
const isMaxWatts=name=>/^max\s*watts$/i.test(String(name).trim());
function peakWatts(b){
 if(!isMaxWatts(b.test))return null;
 const m=String(b.notes??'').match(/(?:^|;\s*)peak power:\s*(\d+(?:\.\d+)?)\s*W\b/i);
 const n=m?Number(m[1]):NaN;return Number.isFinite(n)&&n>0?n:null;
}
function prPriority(r){
 if(!r.cap&&/^2\s*k$/i.test(r.name))return 0;
 if(!r.cap&&/^5\s*k$/i.test(r.name))return 1;
 if(isMaxWatts(r.name))return 2;
 return r.cap?4:3;
}
function orderedPrGroups(benchmarks){
 return recordGroups(benchmarks).map(r=>{
  if(!isMaxWatts(r.name))return r;
  const measured=r.history.filter(b=>peakWatts(b)!=null).sort((a,b)=>peakWatts(b)-peakWatts(a));
  return {...r,best:measured[0]??r.best};
 }).sort((a,b)=>prPriority(a)-prPriority(b));
}
function prSummary(g){
 const b=g.best,peak=peakWatts(b);
 return isMaxWatts(g.name)?(peak==null?'—':peak.toLocaleString()+' W'):b.time>0?seconds(b.time):b.pace>0?seconds(b.pace):'—';
}
function sectionRecords(){
 const groups=orderedPrGroups(model.benchmarks),g=el('div','pr-grid');
 for(const r of groups){
  const b=r.best,peak=peakWatts(b),power=isMaxWatts(r.name),hasTime=b.time>0,hasPace=b.pace>0,measured=power?peak!=null:hasTime||hasPace,confirmed=/\buser confirmed\b/i.test(b.notes??''),pending=/\bpending retest\b/i.test(b.notes??'');
  const style=power?'pr-power':r.cap?'pr-capped':prPriority(r)===0?'pr-featured':'pr-open';
  const n=el('section','card pr-card '+style);
  const top=add(el('div','pr-card-heading'),add(el('div'),el('h2','',r.name),el('small','pr-cap',power?'Peak power':r.cap?'Rate cap: '+r.cap:'Rate cap not specified')),el('span','pr-medal',measured?'★':'—'));
  const label=power?(peak==null?'Result unavailable':confirmed?'User-confirmed peak':'Recorded peak power'):hasTime?'Recorded best time':hasPace?'Recorded best split':'Result unavailable';
  const score=add(el('div','pr-result'),el('small','pr-result-label',label),el('strong','pr-score',prSummary(r)));
  const metrics=power?add(el('div','pr-facts'),
    add(el('div'),el('small','','Date'),el('b','',b.date)),
    add(el('div'),el('small','','Status'),el('b','',confirmed?'Confirmed':'Reported')),
    add(el('div'),el('small','','Retest'),el('b','',pending?'Pending':'—'))):
   add(el('div','pr-facts'),
    add(el('div'),el('small','','Split /500m'),el('b','',hasPace?seconds(b.pace):'—')),
    add(el('div'),el('small','','Stroke rate'),el('b','',b.spm!=null?b.spm+' spm':'—')),
    add(el('div'),el('small','','Date'),el('b','',b.date)));
  n.append(top,score,metrics);
  if(b.notes)n.append(el('p','pr-notes',b.notes));
  g.append(n);
 }
 const hero=add(el('div','training-hero pr-hero'),add(el('div'),el('div','fred-kicker','Performance'),el('h1','','The Record Room'),el('p','','Personal bests by recorded test and rate cap.')),add(el('div','training-hero-stat'),el('span','','Benchmark categories'),el('strong','',groups.length),el('small','',model.benchmarks.length+' recorded entries')));
 return add(el('div'),hero,groups.length?g:empty('No benchmarks logged.'),add(card('Benchmark history'),table(['Date','Test / prescription','Meters','Time','Split','Peak watts','Rate cap'],model.benchmarks.map(b=>[b.date,b.test,b.distance??'—',seconds(b.time),seconds(b.pace),peakWatts(b)??'—',b.cap||'Not specified']),[1,6])))
}
function finishingOverlay(hall){
 const rows=hall.filter(h=>h.workout?.pace>0&&h.segments.length>=2&&h.segments.every(s=>s.pace>0&&(s.distance>0||s.time>0))).slice(0,5);
 if(!rows.length)return empty('No sessions with complete segment lengths and splits.');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 540 185');svg.classList.add('chart-line');svg.setAttribute('aria-label','Finishing gear versus work completed');svg.setAttribute('role','img');
 const palette=['#087e82','#2563eb','#9954ce','#dd8b31','#ce5377'];const curves=rows.map(h=>{const useDistance=h.segments.every(s=>s.distance>0),metric=s=>useDistance?s.distance:s.time,whole=h.segments.reduce((a,s)=>a+metric(s),0);let running=0;return {label:h.title,points:h.segments.map(s=>{running+=metric(s);return {x:running/whole,y:h.workout.pace-s.pace}})}});
 const bound=Math.max(1,...curves.flatMap(c=>c.points.map(p=>Math.abs(p.y))));const sy=y=>82-y/bound*65;const sx=x=>47+x*470;
 const draw=(tag,attrs,label)=>{const n=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(label!==undefined)n.textContent=label;svg.append(n)};
 for(const v of [-bound,0,bound]){draw('line',{x1:47,y1:sy(v),x2:517,y2:sy(v),stroke:v===0?'#8596aa':'#e3e9f2'});draw('text',{x:3,y:sy(v)+4,class:'axis-label'},v.toFixed(1))}
 curves.forEach((c,i)=>draw('polyline',{points:c.points.map(p=>sx(p.x)+','+sy(p.y)).join(' '),stroke:palette[i],fill:'none','stroke-width':2.5}));draw('text',{x:47,y:171,class:'axis-label'},'0%');draw('text',{x:517,y:171,'text-anchor':'end',class:'axis-label'},'100% work');return add(el('div'),svg,legend(curves.map((c,i)=>[c.label,palette[i]])))
}
function benchmarkBars(records){
 if(!records.length)return empty('No benchmarks with pace and stroke rate.');
 const max=Math.max(1,...records.map(x=>watts(x.pace)*60/x.spm));const n=el('div');
 for(const b of records){const v=watts(b.pace)*60/b.spm;const label=add(el('div','list-row'),el('b','',b.test),el('span','big',Math.round(v)+' J'));const track=el('div','horizontal-track');const bar=el('div','horizontal-fill');bar.style.width=(v/max*100)+'%';track.append(bar);n.append(label,track)}return n
}
function sectionProgress(){const end=model.workouts[0]?.date??today(),d=series(model.workouts,range,end),t=totals(model.workouts),rolling=series(model.workouts,range,end).map((s,i)=>({date:s.date,...totals(model.workouts.filter(w=>w.date>=addDays(s.date,-6)&&w.date<=s.date))}));const b=model.benchmarks.filter(b=>b.pace>0&&!/run/i.test(b.test)),two=b.filter(b=>/^2k$/i.test(b.test)&&!b.cap&&b.time>0).sort((a,b)=>a.date.localeCompare(b.date));
 const cumulative=[...model.workouts].reverse().reduce((a,w)=>{const last=a.at(-1)?.y??0;a.push({label:w.date,y:last+(['erg','run','row'].includes(w.kind)?w.distance||0:0)});return a},[]);
 return add(el('div'),heading('Progress','Training volume and performance trends.'),add(el('div','toolbar'),select(['14','30','60'],String(range),v=>{range=Number(v);render()},'History days')),totalCards(t),add(el('div','grid-even'),add(card('Daily training volume','Meters by activity; recent recorded dates'),volumeChart(d)),add(card('Cumulative distance','Season total; no quota'),lineChart(cumulative,'Cumulative distance',v=>(v/1000).toFixed(0)+'k'))),add(el('div','grid-even'),add(card('Power profile','Calculated average watts on Concept2 from benchmark pace; prescriptions vary.'),lineChart(b.filter(x=>x.time>0).sort((a,b)=>a.time-b.time).map(x=>({x:x.time,y:watts(x.pace),label:x.test+' · '+duration(x.time)})),'Benchmark watts versus duration',v=>Math.round(v)+' W',true),table(['Benchmark','Duration','Avg W'],b.map(x=>[x.test,duration(x.time),Math.round(watts(x.pace))]),[0])),add(card('Power per stroke','Estimated mechanical joules per stroke, not force or efficiency.'),benchmarkBars(b.filter(x=>x.spm>0)))),add(el('div','grid-even'),add(card('2K progression','Unrestricted test entries only; no projections.'),lineChart(two.map(x=>({label:x.date,y:x.time})),'2K test time',seconds)),add(card('Rolling 7-day load','Distance, timed work and hard-session counts (not physiological fatigue).'),lineChart(rolling.map(x=>({label:x.date,y:x.total})),'Rolling weekly distance',v=>(v/1000).toFixed(0)+'k'),row('Current logged time','Latest 7-day window',duration(rolling.at(-1)?.seconds)),row('Hard sessions','Latest 7-day window',rolling.at(-1)?.hard??0))),add(el('div','grid-even'),add(card('Finishing Gear overlay','Positive values are faster than average (seconds per 500m). Only complete measured segments.'),finishingOverlay(model.hall)),add(card('Training heatmap','Open Calendar for daily classifications and actual distance.'),button('View calendar',()=>go('Calendar')))),heartPerformance())}
let activitySport='All',selectedC2='';
function activityLabel(type){return type==='unknown'?'Unknown activity':type.split('_').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ')}
function sectionActivities(){
 const all=model.activities??[],rows=all.filter(a=>activitySport==='All'||a.type===activitySport);
 const week=all.filter(a=>a.date>=addDays(today(),-6)&&a.date<=today());
 const zoneDays=week.filter(a=>a.zones.some(x=>x!=null));
 const zones=[0,1,2,3,4].map(i=>({name:'Zone '+(i+1),seconds:zoneDays.filter(a=>a.zones[i]!=null).reduce((sum,a)=>sum+a.zones[i],0),known:zoneDays.filter(a=>a.zones[i]!=null).length}));
 const zc=['#8fa8c9','#36b6a2','#8ccb72','#f5b66a','#df7b7b'];
 const ztotal=zones.reduce((s,z)=>s+z.seconds,0);
 const bars=el('div','zone-summary');
 for(const [i,z] of zones.entries()){const bar=el('div','zone-fill');bar.style.width=(ztotal?z.seconds/ztotal*100:0)+'%';bar.style.background=zc[i];bars.append(bar)}
 return add(el('div'),heading('Garmin Activities','Individual sessions from your watch, separate from the official workout log.'),
 add(el('div','cards'),metric('Imported sessions',all.length,'Unique wearable records','#dbeeff'),metric('Counted in distance',all.filter(a=>a.status==='Included').length,'Unmatched eligible sessions','#dff5e9'),metric('Matched to log',all.filter(a=>a.status==='Matched').length,'Distance counted once','#eee7ff'),metric('Needs review',all.filter(a=>a.status.startsWith('Review')).length,'Excluded from extra volume','#ffe8d7')),
 add(card('Activities'),select(['All',...new Set(all.map(a=>a.type))],activitySport,v=>{activitySport=v;render()},'Garmin activity type'),rows.length?table(['Date','Sport','Distance','Duration','Avg HR','Max HR','Gain / loss','Pace','Training distance'],rows.map(a=>[a.date,activityLabel(a.type),km(a.distance),duration(a.time),a.hr??'—',a.maxHR??'—',(a.gain==null?'—':Math.round(a.gain)+' m')+' / '+(a.loss==null?'—':Math.round(a.loss)+' m'),a.distance>0&&a.time>0&&a.kind==='run'?seconds(a.time/a.distance*1000)+'/km':'—',a.status]),[1,8]):empty(model.hasActivitiesTab?'Waiting for live activity sync or no matching sessions.':'Activity integration not installed yet.')),
 add(card('Heart rate zones · last 7 days',zoneDays.length+' sessions with Garmin zone measurements'),ztotal>0?bars:empty('No measured zone time available.'),table(['Zone','Recorded time','Sessions measured'],zones.map(z=>[z.name,z.known?duration(z.seconds):'—',z.known]))),
 add(card('Reconciliation','Automatic distance includes measured run, erg and on-water rows with no competing log entries. Potential duplicates remain excluded; matched sessions preserve official distance and split. Snowboarding and other sports stay visible without adding rowing mileage.')));
}
function sectionConcept2(){
 const all=model.concept2??[],chosen=all.find(a=>a.id===selectedC2)??all[0];
 const counted=all.filter(a=>a.status==='Included'),matched=all.filter(a=>a.status==='Matched'),review=all.filter(a=>a.status?.startsWith('Review'));
 const visible=all.slice(0,100);
 const effective=a=>model.workouts.find(w=>w.concept2Id===a.id);
 const hr=a=>effective(a)?.hr??a.hr;
 const maxHR=a=>effective(a)?.maxHR??a.maxHR;
 const points=all.filter(a=>a.pace>0&&hr(a)>0&&['Included','Matched'].includes(a.status)).sort((a,b)=>a.date.localeCompare(b.date));
 const section=add(el('div'),heading('Concept2','New ErgData sessions only. PM5 work meters, interval data and heart rate; no historical backfill.'),
   add(el('div','cards'),metric('Imported ergs',all.length,'Since activation','#dbeeff'),metric('New distance',km(counted.reduce((n,a)=>n+a.distance,0)),'Added once to training totals','#dff5e9'),metric('Matched to log',matched.length,'Original totals preserved','#eee7ff'),metric('Needs review',review.length,'Not double-counted','#ffe8d7')),
   add(card('Recent sessions'),all.length?table(['Date','Workout','Meters','Work time','Split /500m','SPM','Drag','Avg / max HR','Status','Details'],visible.map(a=>[a.date,activityLabel(a.type||'erg'),a.distance?.toLocaleString()??'—',seconds(a.time),seconds(a.pace),a.spm??'—',a.drag??'—',(hr(a)??'—')+' / '+(maxHR(a)??'—'),a.status,button('View',()=>{selectedC2=a.id;render()})]),[1,8]):empty(model.hasConcept2Tab?'Waiting for your first new Concept2 workout.':'Concept2 data source is not available.')));
 if(chosen){
   const seg=chosen.segments,session=effective(chosen);
   section.append(add(card('Session details',chosen.date+' · '+activityLabel(chosen.type||'erg')+' · '+chosen.status),
     el('p','',[km(chosen.distance),seconds(chosen.time)+' work',seconds(chosen.pace)+'/500m',chosen.verified==='Yes'?'Logbook verified':'Verification not confirmed',session?.garminId?'Garmin matched':''].join(' · ')),
     seg.length?table(['Segment','Work m','Time','Split','SPM','Avg HR','Max HR','Rest'],seg.map(s=>[s.label,s.distance,seconds(s.time),seconds(s.pace),s.spm,s.hr,s.maxHR,seconds(s.rest)])):empty('No interval or split details supplied by Concept2.'),
     add(el('div','grid-even'),add(card('Pace by segment'),lineChart(seg.map(s=>({label:s.label,y:s.pace})),'Segment pace',seconds)),add(card('Heart rate by segment'),lineChart(seg.map(s=>({label:s.label,y:s.hr})),'Segment average heart rate',v=>Math.round(v)+' bpm')))));
 }
 section.append(add(el('div','grid-even'),add(card('Erg pace vs. heart rate','Session averages; compare similar durations and intensity. Matched Garmin HR fills missing measurements.'),lineChart(points.map(a=>({label:a.date,x:hr(a),y:a.pace})),'Erg pace vs heart rate',seconds,true,v=>Math.round(v)+' bpm')),add(card('Average power','Calculated from PM5 pace, not peak watts.'),lineChart(all.filter(a=>a.pace>0&&['Matched','Included'].includes(a.status)).slice().reverse().map(a=>({label:a.date,y:watts(a.pace)})),'Estimated average watts',v=>Math.round(v)+' W'))));
 return section;
}
function heartPerformance(){
 const steady=model.workouts.filter(w=>w.kind==='erg'&&/steady/i.test(w.classification)&&w.pace>0&&w.hr>0&&w.time>0).sort((a,b)=>a.date.localeCompare(b.date));
 const measured=model.workouts.filter(w=>w.hr>0&&w.time>0).sort((a,b)=>a.date.localeCompare(b.date));
 const rangeHR=measured.slice(-30);
 return add(el('div','grid-even'),add(card('Steady-state watts per bpm','Session averages; compare similar duration and intensity, not a medical readiness score.'),lineChart(steady.map(w=>({label:w.date,y:watts(w.pace)/w.hr})),'Average watts per bpm',v=>v.toFixed(2))),add(card('Steady-state pace vs. HR','Each point is a recorded erg with both metrics.'),lineChart(steady.map(w=>({label:w.date,x:w.hr,y:w.pace})),'Pace versus heart rate',v=>seconds(v),true)),add(card('Workout heart rate','Latest measured session averages'),lineChart(rangeHR.map(w=>({label:w.date,y:w.hr})),'Average heart rate',v=>Math.round(v)+' bpm')),add(card('Heart rate zones','See wearable-reported zone time. Cardiac drift needs aligned samples and is not calculated from averages.'),button('View Garmin activities',()=>go('Garmin Activities')),button('View Concept2 performance',()=>go('Concept2'))));
}
function sectionCalendar(){const [year,month]=calMonth.split('-').map(Number),first=calMonth+'-01',offset=new Date(first+'T00:00:00Z').getUTCDay(),days=new Date(Date.UTC(year,month,0)).getUTCDate();const c=card('Training calendar','Logged activity, known plan and explicitly reported rest. Blank is not a missed day.');const move=n=>{const d=new Date(Date.UTC(year,month-1+n,1));calMonth=d.toISOString().slice(0,7);calDay=calMonth+'-01';render()};c.append(add(el('div','calendar-head'),button('←',()=>move(-1)),el('h3','',new Date(Date.UTC(year,month-1,1)).toLocaleString(undefined,{month:'long',year:'numeric',timeZone:'UTC'})),button('→',()=>move(1))));const grid=el('div','calendar');for(const d of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])grid.append(el('div','weekday',d));for(let i=0;i<offset;i++)grid.append(el('div'));for(let i=1;i<=days;i++){const date=calMonth+'-'+String(i).padStart(2,'0'),w=model.workouts.filter(w=>w.date===date),p=model.plans.find(p=>p.date===date),ns=model.notes.filter(n=>n.date===date),status=w.length?w.some(hard)?'intense':'steady':ns.some(n=>/rest/i.test(n.type))?'rest':p?'plan':'';const cell=button('',()=>{calDay=date;render()},'day-cell '+status+(date===calDay?' selected':''));cell.append(el('b','',i),el('small','',w.length?(totals(w).total?km(totals(w).total):w.length+' session(s)'):status==='rest'?'Rest':p?'Plan':''));grid.append(cell)}c.append(grid,legend([['Logged','#8cd7c6'],['Hard','#ffbd91'],['Plan','#b1c7ff'],['Rest','#c8c9d7']]));const detail=card(calDay),planned=model.plans.filter(p=>p.date===calDay);if(planned.length){detail.append(el('h3','','Coach plan'));for(const p of planned)detail.append(row(p.session,p.prescription,p.cap||''));}detail.append(el('h3','','Completed sessions'),sessionList(model.workouts.filter(w=>w.date===calDay),99));for(const n of model.notes.filter(n=>n.date===calDay))detail.append(row(n.type,n.notes,''));return add(el('div'),heading('Calendar','Your season at a glance.'),add(el('div','grid2'),c,detail))}
function latestRecoveryMetric(key){return (model.recovery??[]).find(d=>Number.isFinite(d[key]));}
function recoveryFmt(key,value){if(value==null)return '—';if(key==='sleep')return Math.floor(value/60)+'h '+Math.round(value%60)+'m';if(key==='walkingDistance')return km(value);if(key==='flights')return value.toLocaleString();return value.toLocaleString()+(key==='restHR'?' bpm':key==='hrv'?' ms':key.endsWith('Calories')?' kcal':'');}
function recoverySnapshot(){const latest=(model.recovery??[])[0];if(!latest)return empty(model.hasRecoveryTab?'Garmin data is waiting for its first private sync.':'No authorized recovery data available.');return add(el('div'),...['sleep','restHR','hrv','steps'].map((key,i)=>{const r=latestRecoveryMetric(key);return row(['Sleep','Resting HR','Overnight HRV','Steps'][i],r?r.date+' · '+(r.metricSources?.[key]??r.source):'Not available',recoveryFmt(key,r?.[key]))}));}
let recoveryDays=7;
function sectionRecovery(){const r=totals(model.workouts.filter(w=>w.date>=addDays(today(),-6)&&w.date<=today()));const rows=model.recovery??[],latest=rows[0];const metrics=[['Sleep','sleep','#eee7ff'],['Resting HR','restHR','#dff5e9'],['Overnight HRV','hrv','#dbeeff'],['Steps','steps','#fff0c8'],['Walking / running distance','walkingDistance','#dbeeff'],['Flights climbed','flights','#e1f5e5'],['Estimated total calories','totalCalories','#ffe8d7'],['Estimated active calories','activeCalories','#e1f5e5'],['Estimated resting calories','restingCalories','#eee7ff']];const cards=add(el('div','cards'),...metrics.map(([label,key,tint])=>{const latest=latestRecoveryMetric(key);return metric(label,recoveryFmt(key,latest?.[key]),latest?latest.date+' · '+(latest.metricSources?.[key]??latest.source):'No measurement',tint)}));const trends=el('div','grid-even');const end=today(),start=addDays(end,1-recoveryDays);const recent=rows.filter(d=>d.date>=start&&d.date<=end);for(const [label,key] of metrics){const points=recent.filter(d=>Number.isFinite(d[key])).map(d=>({x:Math.round((Date.parse(d.date)-Date.parse(start))/86400000),y:d[key],label:d.date+' · '+(d.metricSources?.[key]??d.source)})).sort((a,b)=>a.x-b.x);trends.append(add(card(label+' trend','Measured days only; source shown per point.'),lineChart(points,label+' over '+recoveryDays+' days',v=>key==='sleep'?(v/60).toFixed(1)+'h':key==='walkingDistance'?km(v):String(Math.round(v)),true)));}const sync=rows.flatMap(d=>[d.sync,d.appleSync]).filter(v=>Number.isFinite(Date.parse(v))).sort().at(-1);return add(el('div'),heading('Recovery & activity','Observed data only; no invented readiness score.'),cards,el('div','notice',latest?(isDemo?'Fictional demo data. ': 'Private daily summaries; Garmin preferred, Apple Health fills missing values. ')+(sync?'Last imported '+new Date(sync).toLocaleString()+'. ':'')+'Calorie expenditure is a wearable estimate, not a nutrition target. Source-local calendar days; travel can affect day boundaries and current-day figures may be incomplete. Apple Health walking/running distance is not training distance.':model.hasRecoveryTab||model.hasAppleHealthTab?'Waiting for private recovery data.':'No authorized recovery source is available.'),latest?add(el('div','toolbar'),button('7 days',()=>{recoveryDays=7;render()},recoveryDays===7?'primary small':'secondary small'),button('30 days',()=>{recoveryDays=30;render()},recoveryDays===30?'primary small':'secondary small')):null,latest?trends:null,latest?add(card('Garmin daily activity','Synced activity counts and duration are separate from official training totals.'),table(['Date','Activities','Time (min)','Coverage'],recent.filter(d=>d.activities!=null||d.activityTime!=null||d.coverage).map(d=>[d.date,d.activities??'—',d.activityTime??'—',d.coverage||'—']),[3])):null,add(el('div','grid2'),add(card('Recent training stress','Classifications and recorded work—not a physiological load score.'),row('Last 7 days','Distance',km(r.total)),row('Work time','Recorded duration',duration(r.seconds)),row('Hard workouts','Classification count',r.hard)),add(card('Recovery notes'),model.notes.length?table(['Date','Type','Notes'],model.notes.slice(0,10).map(n=>[n.date,n.type,n.notes]),[2]):empty('No recovery notes logged.'))))}

function sectionLifts(){return add(el('div'),heading('Lifts','Optional strength sessions and exercise history.'),add(el('div','cards'),metric('Gym sessions',totals(model.workouts).gym,'Logged workout rows','#dff5e9'),metric('Sets',model.lifts.length,'Recorded strength rows','#e3edff'),metric('Exercises',new Set(model.lifts.map(l=>l.exercise)).size,'Distinct names','#fff0c8')),add(card('Strength log'),table(['Date','Exercise','Set','Reps','Weight','RPE','Notes'],model.lifts.map(l=>[l.date,l.exercise,l.set,l.reps??'—',l.weight==null?'—':l.weight+' '+l.unit,l.rpe??'—',l.notes]),[6])),add(card('Gym workout history'),sessionList(model.workouts.filter(w=>w.kind==='gym'),100)))}
const sections={'Overview':sectionOverview,'Calendar':sectionCalendar,'Workouts':sectionWorkouts,'Garmin Activities':sectionActivities,'Concept2':sectionConcept2,'Hall of Pain':sectionHall,'Record Room':sectionRecords,'Progress':sectionProgress,'Recovery':sectionRecovery,'Lifts':sectionLifts,'NovembERG':sectionNovember};
function go(tab){active=tab;render();window.scrollTo({top:0,behavior:'auto'})}
const navGroups=[['Overview',['Overview']],['Calendar',['Calendar']],['Performance',['Progress','Record Room','Hall of Pain','NovembERG']],['Recovery',['Recovery']],['Logs',['Workouts','Concept2','Garmin Activities','Lifts']]];
const nonTraining=new Set(['Home','Hamilton','Tasks','Diary','Travel','Finance']);
function render(){
 if(!model)return;
 const training=!nonTraining.has(active),current=navGroups.find(g=>g[1].includes(active))??navGroups[0];
 const primary=el('div','group-nav');
 for(const [name,items] of navGroups){
   const b=button(name,()=>go(items[0]),'group-tab'+(current[0]===name?' active':''));
   b.setAttribute('aria-pressed',String(current[0]===name));primary.append(b);
 }
 const controls=el('div','training-nav-controls');
 controls.append(primary);
 if(current[1].length>1){const picker=select(current[1],active,v=>go(v),'Training view');picker.className='training-picker';controls.append(add(el('label','training-picker-label'),el('span','','View'),picker))}
 $('nav').replaceChildren(controls);$('nav').hidden=!training;
 for(const [id,on] of [['home-nav',active==='Home'],['hamilton-nav',active==='Hamilton'],['tasks-nav',active==='Tasks'],['diary-nav',active==='Diary'],['travel-nav',active==='Travel'],['finance-nav',active==='Finance'],['training-nav',training]])$(id).setAttribute('aria-current',on?'page':'false');
 $('view').replaceChildren(active==='Home'?renderHome(model,go,isDemo):active==='Hamilton'?renderHamilton(model,go,isDemo):active==='Diary'?renderDiary(model,go,isDemo):active==='Travel'?renderTravel(model,go,isDemo):active==='Finance'?renderFinance(model,isDemo):active==='Tasks'?renderTasks(model,go):sections[active]());
}
export function openDashboard(data,source,demo=false,keepTab=false){model=data;isDemo=demo;if(!keepTab){active='Overview';calDay=today();calMonth=calDay.slice(0,7);filterActivity=filterClass=filterTeam='All';filterStart=filterEnd='';hallFilter=hallScope='All';novFilter=novHallFilter='All';selectedC2=''}$('season-label').textContent=demo?'Fictional demo':'Personal command center';$('source-label').textContent=demo?'Fictional demo':'Private Sheets · signed in';$('dashboard-status').textContent=(demo?'Synthetic test data.':'Refreshed '+new Date().toLocaleString())+(model.missing.length?' · Some optional training tabs unavailable.':'');$('refresh').hidden=demo;$('exit').textContent=demo?'Exit demo':'Sign out';$('login').hidden=true;$('dashboard').hidden=false;render()}
$('home-nav').addEventListener('click',()=>go('Home'));
$('tasks-nav').addEventListener('click',()=>go('Tasks'));
$('hamilton-nav').addEventListener('click',()=>go('Hamilton'));
$('diary-nav').addEventListener('click',()=>go('Diary'));
$('travel-nav').addEventListener('click',()=>go('Travel'));
$('finance-nav').addEventListener('click',()=>go('Finance'));
$('training-nav').addEventListener('click',()=>go('Overview'));
export function closeDashboard(){model=null;selectedC2='';$('view').replaceChildren();$('nav').replaceChildren();$('dashboard-status').textContent='';$('source-label').textContent='';$('season-label').textContent='Performance dashboard';$('dashboard').hidden=true;$('login').hidden=false}

function archiveTable(raw,name){
 const rows=raw[name]??[],headers=rows[0]??[];
 return table(headers,rows.slice(1).filter(r=>r.some(v=>String(v??'').trim())).map(r=>headers.map((_,i)=>r[i]??'')),headers.map((h,i)=>/notes|reason|explanation|verification/i.test(h)?i:-1).filter(i=>i>=0));
}
function sectionNovember(){
 const root=add(el('div','november'),heading('🍂 NovembERG 2026','November training archive · separate from your winter season'));
 if(!model.november)return add(root,empty(model.novemberError?'The November archive could not be loaded. Check Google permissions for the original workbook, then refresh.':'November archive is not available in this session.'));
 const raw=model.november.data,archive=buildModel(raw),a=archive.workouts,tot=totals(a);
 const summary=Object.fromEntries((raw['Dashboard Data']??[]).slice(1).map(r=>[r[0],r[1]]));
 const goal=num(summary['Monthly goal'])??num(archive.settings['Monthly goal (meters)']),meters=num(summary['Total meters'])??(tot.erg+tot.run),pct=goal>0?meters/goal*100:null;
 const hero=card('The November challenge','Historical goal and results · erg + running only');
 const track=el('div','nov-goal-track'),fill=el('div','nov-goal-fill');fill.style.width=Math.max(0,Math.min(100,pct??0))+'%';track.append(fill);
 hero.append(add(el('div','nov-goal-label'),el('div','nov-score',km(meters)),el('div','',goal>0?'of '+km(goal)+' · '+pct.toFixed(1)+'%':'Goal unavailable')),track);
 root.append(hero,add(el('div','cards'),metric('Erg distance',km(num(summary['Erg meters'])??tot.erg),'Recorded meters','#dff5e9'),metric('Running distance',km(num(summary['Running meters'])??tot.run),'Recorded meters','#dbeeff'),metric('Gym sessions',num(summary['Gym sessions'])??tot.gym,'Logged sessions','#eee7ff'),metric('Workouts',num(summary['Recorded workout count'])??a.length,'Original log','#fff0c8')));
 const days=(raw['Daily Status']??[]).slice(1).filter(r=>r[0]).map(r=>({date:String(r[0]),day:r[1],erg:num(r[6])??0,run:num(r[7])??0,row:0,total:num(r[10])??((num(r[6])??0)+(num(r[7])??0)),status:r[9]??''}));
 let cumulative=0;const trend=days.map((d,i)=>({x:i,y:cumulative+=d.total,label:d.date}));
 root.append(add(el('div','grid2'),add(card('Daily training volume'),volumeChart(days)),add(card('Cumulative meters'),lineChart(trend,'Cumulative November meters',v=>Math.round(v/1000)+'k'))));
 const calendar=card('Training calendar','Daily status from the original challenge log');
 const grid=el('div','nov-calendar');for(const label of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])grid.append(el('div','weekday',label));
 const offset=new Date('2026-11-01T00:00:00Z').getUTCDay();for(let i=0;i<offset;i++)grid.append(el('div'));
 for(const d of days){const cell=el('div','nov-day');cell.dataset.status=d.status;cell.append(el('b','',d.date.slice(-2)),el('small','',km(d.total)),el('small','',d.status||'—'));grid.append(cell)}calendar.append(grid);root.append(calendar);
 const featured=model.hall.filter(h=>h.date.startsWith('2026-11')&&h.historical),hall=card('🔥 Hall of Pain','Verified historical featured sessions and finishing gear');
 hall.append(select(['All','Endurance','Pieces'],novHallFilter,v=>{novHallFilter=v;render()},'November Hall of Pain category'));
 const cards=el('div','grid-even');
 for(const h of featured.filter(h=>novHallFilter==='All'||h.category===novHallFilter)){
  const w=h.workout??{},c=card(h.title,h.date+' · '+h.category);
  c.append(add(el('div','list-row'),add(el('div'),el('small','','Average split'),el('div','big',seconds(w.pace))),add(el('div'),el('small','','Final split'),el('div','big',seconds(h.segments.at(-1)?.pace??null)))),el('p','',[km(w.distance??null),duration(w.time??null),w.spm?w.spm+' spm':''].filter(Boolean).join(' · ')),splitBars(h),el('p','',h.notes));cards.append(c);
 }
 hall.append(featured.length?cards:empty('Featured session details unavailable.'));
 const gains=featured.map(h=>({h,g:finishing(h)})).filter(x=>x.g!=null).sort((a,b)=>b.g-a.g);
 hall.append(el('h3','','Finishing Gear'),table(['Workout','Final segment','Seconds / 500m faster'],gains.map(x=>[x.h.title,x.h.finalLabel||'Final segment',x.g.toFixed(1)])));
 root.append(hall);
 const logs=card('Complete workout history',a.length+' recorded entries · original notes and sources');
 logs.append(select(['All',...new Set(a.map(w=>w.activity).filter(Boolean))],novFilter,v=>{novFilter=v;render()},'November activity'));
 const log=raw['Workout Log']??[],headers=log[0]??[];logs.append(table(headers,log.slice(1).filter(r=>r[0]&&(novFilter==='All'||r[2]===novFilter)).map(r=>headers.map((_,i)=>r[i]??'')),[8,9]));
 root.append(logs);
 for(const name of ['Daily Status','Weekly Schedule','Exceptions','Dashboard Data','Settings']){
  const details=el('details','card');details.append(el('summary','',name),archiveTable(raw,name));root.append(details);
 }
 return root;
}
