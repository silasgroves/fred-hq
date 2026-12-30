// Fred HQ reads only authorized data in memory. The registry is in a private workbook.
import {day,today,totals,km} from './model.js?v=20261230.2';

const allowedKeys=new Set(['tasks','training_log','training_folder','travel','academic','diaries','hq','activity','instructions','manual']);
const text=v=>String(v??'').trim();
export function parseRegistry(rows){
 const result={},duplicates=new Set();
 if(!Array.isArray(rows)||rows[0]?.[0]!=='Key'||rows[0]?.[1]!=='URL')return result;
 for(const row of rows.slice(1)){
  const key=text(row[0]);if(!allowedKeys.has(key))continue;
  if(Object.hasOwn(result,key)||duplicates.has(key)){delete result[key];duplicates.add(key);continue}
  try{const u=new URL(text(row[1]));if(u.protocol!=='https:'||u.username||u.password||u.port)continue;
   const isSheet=u.hostname==='docs.google.com'&&/^\/spreadsheets\/d\/[\w-]{20,}(?:\/|$)/.test(u.pathname),
         isDoc=u.hostname==='docs.google.com'&&/^\/document\/d\/[\w-]{20,}(?:\/|$)/.test(u.pathname),
         isFolder=u.hostname==='drive.google.com'&&/^\/drive\/folders\/[\w-]{20,}(?:\/|$)/.test(u.pathname);
   if((['tasks','training_log'].includes(key)&&isSheet)||(['activity','instructions','manual'].includes(key)&&isDoc)||(!['tasks','training_log','activity','instructions','manual'].includes(key)&&isFolder))result[key]=u.href;
  }catch{}
 }
 return result;
}
export function parseTasks(rows){
 const header=['Task ID','Action','Domain','Status','Priority','Today','Due date','Due time / zone','Recurrence'];
 if(!Array.isArray(rows)||!rows.length||header.some((h,i)=>rows[0]?.[i]!==h))throw Error('Unexpected task schema');
 const ids=new Set(),tasks=[];
 for(const r of rows.slice(1)){
  const id=text(r[0]),action=text(r[1]),status=text(r[3]);
  if(!id||!action||!['Open','Waiting','Done'].includes(status)||ids.has(id))continue;
  ids.add(id);tasks.push({id,action,domain:text(r[2]),status,priority:text(r[4]),today:text(r[5])==='Yes',due:day(r[6]),dueTime:text(r[7]),recurrence:text(r[8])});
 }
 return tasks;
}
export function prioritize(tasks,date=today()){
 const rank=t=>t.status==='Open'?(t.today?0:t.due&&t.due<=date?1:t.priority==='High'?2:3):t.status==='Waiting'?4:5;
 return [...tasks].sort((a,b)=>rank(a)-rank(b)||(a.due||'9999').localeCompare(b.due||'9999')||a.id.localeCompare(b.id));
}
const el=(tag,cls,val)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(val!==undefined)n.textContent=String(val);return n};
const add=(n,...children)=>{n.append(...children.filter(Boolean));return n};
const btn=(label,action,cls='secondary small')=>{const n=el('button',cls,label);n.type='button';n.addEventListener('click',action);return n};
function link(label,url,cls='fred-link'){
 if(!url)return el('span','fred-unavailable','Not linked');
 const n=el('a',cls,label);n.href=url;n.target='_blank';n.rel='noopener noreferrer';return n;
}
function taskRow(t){
 const due=t.due?(t.due+(t.dueTime?' '+t.dueTime:'')):'No due date';
 const details=add(el('div','fred-task-main'),el('strong','',t.action),el('small','',[t.domain,t.id,due,t.recurrence&&t.recurrence!=='None'?t.recurrence+' definition':''].filter(Boolean).join(' · ')));
 const badges=add(el('div','fred-task-flags'),el('span','fred-status '+t.status.toLowerCase(),t.status),t.today&&t.status!=='Done'?el('span','fred-status today','Today'):null,t.priority==='High'?el('span','fred-status high','High'):null);
 return add(el('div','fred-task-row'),details,badges);
}
function moduleCard(icon,title,description,action){return add(el('article','fred-module'),el('div','fred-module-icon',icon),el('h3','',title),el('p','',description),action)}
function tasksMessage(hq){return hq.taskError?'Task sheet unavailable. Check sharing and refresh.':!hq.links?.tasks?'Private task link not configured.':hq.tasks===null?'Task data unavailable.':'No active tasks.'}
function taskPanel(hq,go){
 const active=prioritize(hq.tasks??[]).filter(t=>t.status!=='Done');
 const section=add(el('section','fred-panel'),add(el('div','fred-panel-head'),add(el('div'),el('h2','','On your plate'),el('p','','From your private Fred Tasks list')),hq.tasks!==null?el('span','fred-count',active.length+' active'):null));
 if(active.length)section.append(...active.slice(0,4).map(taskRow));
 else section.append(el('p','fred-empty',tasksMessage(hq)));
 section.append(add(el('div','fred-panel-actions'),btn('View tasks',()=>go('Tasks'),'primary small'),hq.links?.tasks?link('Open task sheet ↗',hq.links.tasks):null));return section;
}
export function renderHome(model,go,demo=false){
 const hq=model.hq??{links:{},tasks:null},links=hq.links??{},t=totals(model.workouts),d=new Date(),greeting=d.getHours()<12?'Good morning':d.getHours()<18?'Good afternoon':'Good evening';
 const root=el('div','fred-home');
 root.append(add(el('section','fred-hero'),add(el('div'),el('div','fred-kicker',d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'})),el('h1','',greeting+'.'),el('p','','Your plans, progress and personal records in one place.')),el('div','fred-hero-mark','F')));
 const training=add(el('section','fred-panel fred-training'),add(el('div','fred-panel-head'),add(el('div'),el('h2','','Training HQ'),el('p','','Current winter season')),el('span','fred-module-icon','🚣')),add(el('div','fred-metric'),el('span','fred-kicker','Recorded distance'),el('strong','',km(t.total)),el('small','',`${t.sessions} sessions · ${km(t.erg)} erg`)),el('p','fred-latest',model.workouts[0]?'Last logged workout: '+model.workouts[0].date:'No workout recorded.'),add(el('div','fred-panel-actions'),btn('Open Training HQ',()=>go('Overview'),'primary small'),links.training_log?link('Master log ↗',links.training_log):null));
 root.append(add(el('div','fred-top-grid'),taskPanel(hq,go),training));
 const modules=el('div','fred-modules');
 const card=(icon,title,description,key,fallback)=>moduleCard(icon,title,description,demo&&key?el('span','fred-unavailable','Fictional demo'):link('Open ↗',links[key]||fallback));
 modules.append(card('📅','Calendar','See your appointments and commitments',null,'https://calendar.google.com/calendar/'),card('✈️','Travel','Trip guides, bookings and itineraries','travel'),card('🎓','Academics & Career','School, Hamilton, research and projects','academic'),card('📓','Diaries','Read your personal diary entries','diaries'),card('📁','HQ files','All of Fred’s canonical resources','hq'),card('✉️','Gmail','Open your inbox',null,'https://mail.google.com/mail/'));
 root.append(add(el('section','fred-modules-section'),el('h2','','Your spaces'),modules));
 if(!demo&&Object.keys(links).length)root.append(add(el('div','fred-resources'),el('b','','Fred resources'),link('Instructions ↗',links.instructions),link('Operating manual ↗',links.manual),link('Activity index ↗',links.activity),link('Training folder ↗',links.training_folder)));
 return root;
}
export function renderTasks(model,go){
 const hq=model.hq??{links:{},tasks:null};const records=prioritize(hq.tasks??[]),root=el('div','fred-home');
 root.append(add(el('div','page-heading'),add(el('div'),el('h1','','Tasks'),el('p','','Your single private action list. Read-only view.')),btn('Back to Home',()=>go('Home'))));
 if(hq.links?.tasks)root.append(link('Open Fred Tasks in Google Sheets ↗',hq.links.tasks,'fred-link fred-opening'));
 if(hq.tasks===null||hq.tasks===undefined){root.append(add(el('section','fred-panel'),el('p','fred-empty',tasksMessage(hq))));return root}
 for(const [status,heading] of [['Open','Open'],['Waiting','Waiting'],['Done','Completed in active sheet']]){const list=records.filter(t=>t.status===status),panel=add(el('section','fred-panel fred-task-section'),add(el('div','fred-panel-head'),el('h2','',heading),el('span','fred-count',list.length)));panel.append(...(list.length?list.map(taskRow):[el('p','fred-empty','Nothing here.')]));root.append(panel)}
 return root;
}
