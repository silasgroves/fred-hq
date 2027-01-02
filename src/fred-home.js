// Fred HQ reads only authorized data in memory. The registry is in a private workbook.
import {renderTravelQueue,demoTravel} from './travel-queue.js?v=20270102.1';
import {day,today,totals,km} from './model.js?v=20261230.5';

const allowedKeys=new Set(['tasks','training_log','training_folder','travel','travel_queue','finance_hq','finance_folder','hamilton_folder','academic','diaries','hq','activity','instructions','manual']);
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
   if((['tasks','training_log','travel_queue','finance_hq'].includes(key)&&isSheet)||(['activity','instructions','manual'].includes(key)&&isDoc)||(!['tasks','training_log','travel_queue','finance_hq','activity','instructions','manual'].includes(key)&&isFolder))result[key]=u.href;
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
 modules.append(card('📅','Calendar','See your appointments and commitments',null,'https://calendar.google.com/calendar/'),moduleCard('✈️','Travel HQ','Trip guides, bookings and itineraries',btn('Open Travel HQ',()=>go('Travel'))),moduleCard('💳','Finance HQ','Accounts, spending and savings planning',btn('Open Finance HQ',()=>go('Finance'))),moduleCard('🎓','Hamilton HQ','College planning and academic resources',btn('Open Hamilton HQ',()=>go('Hamilton'))),moduleCard('📓','My Diary','Personal diary entries and daily activity index',btn('Open My Diary',()=>go('Diary'))),card('📁','HQ files','All of Fred’s canonical resources','hq'),card('✉️','Gmail','Open your inbox',null,'https://mail.google.com/mail/'));
 root.append(add(el('section','fred-modules-section'),el('h2','','Your spaces'),modules));
 if(!demo&&Object.keys(links).length)root.append(add(el('div','fred-resources'),el('b','','Fred resources'),link('Instructions ↗',links.instructions),link('Operating manual ↗',links.manual),link('Activity index ↗',links.activity),link('Training folder ↗',links.training_folder)));
 return root;
}
export function renderTasks(model,go){
 const hq=model.hq??{links:{},tasks:null};const records=prioritize(hq.tasks??[]),root=el('div','fred-home');
 root.append(add(el('div','page-heading'),add(el('div'),el('h1','','Tasks'),el('p','','Your single private action list. Read-only view.')),btn('Overview',()=>go('Home'))));
 if(hq.links?.tasks)root.append(link('Open Fred Tasks in Google Sheets ↗',hq.links.tasks,'fred-link fred-opening'));
 if(hq.tasks===null||hq.tasks===undefined){root.append(add(el('section','fred-panel'),el('p','fred-empty',tasksMessage(hq))));return root}
 for(const [status,heading] of [['Open','Open'],['Waiting','Waiting'],['Done','Completed in active sheet']]){const list=records.filter(t=>t.status===status),panel=add(el('section','fred-panel fred-task-section'),add(el('div','fred-panel-head'),el('h2','',heading),el('span','fred-count',list.length)));panel.append(...(list.length?list.map(taskRow):[el('p','fred-empty','Nothing here.')]));root.append(panel)}
 return root;
}

export function renderHamilton(model,go,demo=false){
 const hq=model.hq??{links:{},tasks:null},links=hq.links??{};
 const related=prioritize(hq.tasks??[]).filter(t=>t.status!=='Done'&&/hamilton/i.test(t.domain+' '+t.action));
 const root=el('div','fred-home');
 root.append(add(el('section','domain-hero hamilton-hero'),add(el('div'),el('h1','','Hamilton HQ'),el('p','','College planning, commitments and academic resources.')),el('span','domain-monogram','H')));
 const taskPanel=add(el('section','fred-panel'),add(el('div','fred-panel-head'),el('h2','','Hamilton tasks'),hq.tasks==null?null:el('span','fred-count',related.length+' active')));
 taskPanel.append(...(related.length?related.map(taskRow):[el('p','fred-empty',hq.tasks==null?'Task data unavailable.':'No Hamilton-specific tasks in your private list.')]));
 taskPanel.append(add(el('div','fred-panel-actions'),btn('View all tasks',()=>go('Tasks'))));
 const resources=add(el('section','fred-panel'),el('h2','','Resources'),add(el('div','domain-links'),moduleCard('📁','Hamilton HQ folder','Your private college records.',demo?el('span','fred-unavailable','Fictional demo'):link('Open private folder ↗',links.hamilton_folder||links.academic)),moduleCard('📁','Academic & Professional','Your other academic and professional files.',demo?el('span','fred-unavailable','Fictional demo'):link('Open academic folder ↗',links.academic)),moduleCard('📅','Calendar','Appointments and upcoming commitments.',link('Open Google Calendar ↗','https://calendar.google.com/calendar/'))));
 root.append(add(el('div','fred-top-grid domain-grid'),taskPanel,resources));return root;
}
export function renderDiary(model,go,demo=false){
 const links=model.hq?.links??{},root=el('div','fred-home');
 root.append(add(el('section','domain-hero diary-hero'),add(el('div'),el('h1','','My Diary'),el('p','','Your personal reflections and daily activity records.')),el('span','domain-monogram','D')));
 root.append(add(el('div','grid-even'),moduleCard('📓','Diary entries','Open your existing private diary folder.',demo?el('span','fred-unavailable','Fictional demo'):link('Open diaries ↗',links.diaries)),moduleCard('📅','Daily Activity Index','Your record of meaningful daily events.',demo?el('span','fred-unavailable','Fictional demo'):link('Open activity index ↗',links.activity))));
 root.append(add(el('div','notice'),el('span','','Diary content remains in your private Google Drive. This dashboard links to the existing records without requesting additional Google permissions.')));return root;
}

export function renderTravel(model,go,demo=false){
 const hq=model.hq??{links:{},tasks:null},links=hq.links??{},root=el('div','fred-home');
 const related=prioritize(hq.tasks??[]).filter(t=>t.status!=='Done'&&/\btravel\b/i.test(t.domain));
 root.append(add(el('section','domain-hero travel-hero'),add(el('div'),el('h1','','Travel HQ'),el('p','','Trips, itineraries and travel planning.')),el('span','domain-monogram','✈')));
 const tasks=add(el('section','fred-panel'),add(el('div','fred-panel-head'),el('h2','','Travel tasks'),hq.tasks==null?null:el('span','fred-count',related.length+' active')));
 tasks.append(...(related.length?related.map(taskRow):[el('p','fred-empty',hq.tasks==null?'Task data unavailable.':'No active travel tasks.')]),add(el('div','fred-panel-actions'),btn('View all tasks',()=>go('Tasks'))));
 const resources=add(el('section','fred-panel'),el('h2','','Travel resources'),add(el('div','domain-links'),moduleCard('📁','Travel folder','Your existing private trip documents.',demo?el('span','fred-unavailable','Fictional demo'):link('Open private folder ↗',links.travel)),moduleCard('📅','Calendar','Reservations and travel commitments.',link('Open Google Calendar ↗','https://calendar.google.com/calendar/'))));
 if(demo&&!hq.travel)hq.travel=demoTravel();
 root.append(renderTravelQueue(hq.travel,links.travel_queue,hq.travelError,hq.travelWriter,demo));
 root.append(add(el('div','fred-top-grid domain-grid'),tasks,resources));
 return root;
}


export function parseFinance(data){
 const schemas={Accounts:['Account ID','Institution','Account','Purpose','Status','As of (local date)','Evidence','Next step'],Positions:['Account ID','Asset','Class','Value (USD)','As of (local date)','Source','Status'],Plans:['Plan ID','Account ID','Action','Status','Evidence','Next step']};
 for(const [name,headers] of Object.entries(schemas))if(!Array.isArray(data?.[name])||headers.some((h,i)=>data[name][0]?.[i]!==h))throw Error('Unexpected finance schema');
 const seen=new Set(),accounts=data.Accounts.slice(1).filter(r=>{const id=text(r[0]);if(!id||seen.has(id))return false;seen.add(id);return true;});
 const positions=data.Positions.slice(1).filter(r=>seen.has(text(r[0]))&&text(r[1])&&typeof r[3]==='number'&&Number.isFinite(r[3])&&text(r[4]));
 const plans=data.Plans.slice(1).filter(r=>text(r[0])&&seen.has(text(r[1]))&&text(r[2]));
 return {accounts,positions,plans};
}
export function renderFinance(model,demo=false){
 const root=el('div','fred-home'),hq=model?.hq??{},data=hq.finance;
 root.append(add(el('section','domain-hero finance-hero'),add(el('div'),el('h1','','Finance HQ'),el('p','','Accounts, investments and next steps.')),el('span','domain-monogram','$')));
 if(demo||!data){root.append(add(el('section','fred-panel'),el('h2','','Private finance records'),el('p','fred-empty',demo?'Finance data is hidden in demo mode.':hq.financeError?'Finance workbook unavailable. Check access and refresh.':'Private Finance HQ workbook not linked.')));return root}
 const usd=x=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(x);
 const dates=[...new Set(data.positions.map(r=>text(r[4])))].sort(),latest=dates.at(-1);
 const snapshot=data.positions.filter(r=>text(r[4])===latest);
 const summary=add(el('section','fred-panel'),add(el('div','fred-panel-head'),el('h2','','Recorded balance snapshot'),el('span','fred-status','Not live')));
 if(snapshot.length){summary.append(add(el('div','fred-metric'),el('strong','',usd(snapshot.reduce((sum,r)=>sum+r[3],0))),el('small','',latest+' • Recorded positions only; unreported accounts excluded.')));for(const r of snapshot)summary.append(add(el('div','fred-task-row'),add(el('div','fred-task-main'),el('strong','',r[1]),el('small','',r[2]+' • '+r[5]+' • '+r[6])),el('strong','',usd(r[3]))));}else summary.append(el('p','fred-empty','No dated balances have been recorded.'));
 const accounts=add(el('section','fred-panel'),el('h2','','Accounts'));
 for(const a of data.accounts)accounts.append(add(el('div','fred-task-row'),add(el('div','fred-task-main'),el('strong','',a[1]+' — '+a[2]),el('small','',a[3]+' • '+a[6]),el('small','',a[7])),el('span','fred-status',a[4])));
 const plans=add(el('section','fred-panel'),el('h2','','Next steps'));
 for(const p of data.plans.filter(r=>!['Done','Complete','Closed'].includes(text(r[3]))))plans.append(add(el('div','fred-task-row'),add(el('div','fred-task-main'),el('strong','',p[2]),el('small','',p[5])),el('span','fred-status',p[3])));
 root.append(summary,accounts,plans,add(el('div','fred-panel-actions'),link('Open private Finance HQ workbook ↗',hq.links?.finance_hq,'fred-link fred-opening'),link('Open Finance HQ folder ↗',hq.links?.finance_folder,'fred-link fred-opening')));return root;
}
