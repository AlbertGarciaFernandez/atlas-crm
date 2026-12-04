import {exportWorkspace} from './export-workspace.ts';
import {Panel,Heading as SharedHeading,Field as SharedField} from './ui/layout.tsx';
import {ArchiveRestore} from './archive-restore.tsx';
import {SampleDataLoader} from './sample-data.tsx';
import {Table} from './ui/table.tsx';
import {AgencyAutomation,CommunicationCenter,Campaigns} from './agency-automation.tsx';
import {InquiryQueue,AgencyCalendar} from './agency-queue.tsx';
import {FileTabs} from './file-tabs.tsx';
import {SupplierPerformance} from './rate-rules.tsx';
import {CommissionLedger} from './commission-ledger.tsx';
import {Archive} from './archive.tsx';
import {Alerts} from './alerts.tsx';
import {supplierCategories} from '../src/demo-model.ts';
import {GlobalPayments} from './reservations.tsx';
import {describeImportPlan,planResearchImport,reconcileResearch} from '../src/supplier-agreements.ts';
import {Tasks} from './followup.tsx';
import {SupplierRates} from './sourcing.tsx';
import {Customers} from './customers.tsx';
import {Sales} from './sales.tsx';
import {Journeys} from './journeys.tsx';
import {DemoLaunchpad} from './features/demo/DemoLaunchpad.tsx';
import {RouteLink} from './app/RouteLink.tsx';
import {parseRoute,routeHash,sourceKey,type Route,type Navigate,type Page} from './app/route.ts';
import {Icon,AtlasMark} from './icons.tsx';
import {Copilot} from './copilot.tsx';
import {CommercialPages,type CommercialPage} from './commercial.tsx';
import {useEffect,useLayoutEffect,useRef,useState,type ReactNode,type FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {openWorkspace,readWorkspace,initializeWorkspace,commitWorkspace,watchWorkspace,workspaceVersion} from '../demo/store.mjs';
import {addSupplier,filterSuppliers,importResearch,updateRegistration,type Supplier} from '../src/demo-model.ts';
import {addCustomer,addTrip,addBooking,recordPayment,addItem,travelerView} from '../src/travel.ts';
import {initialWorkspace,normalizeWorkspace,saveWorkspace,workspaceSaveNotice,travelOf,type AppWorkspace} from './workspace.ts';
import './style.css';
import {Breadcrumb} from './app/Breadcrumb.tsx';
import {moduleArea} from './app/navigation.ts';

type OperationsPage='customers'|'trips'|'bookings'|'portal';
const isCommercial=(p:Page):p is CommercialPage=>['documents','proposals','pricing','commercial','rules','automation','reminders'].includes(p);
type Change=import('./workspace.ts').WorkspaceChange;
const navigation:{title:string;items:{key:Page;label:string;symbol:string}[]}[]=[
 {title:'Workspace',items:[{key:'overview',label:'Overview',symbol:'◫'},{key:'customers',label:'Customers',symbol:'◎'},{key:'inquiries',label:'Inquiry inbox',symbol:'▤'},{key:'sales',label:'Sales pipeline',symbol:'▤'},{key:'archive',label:'Archived inquiries',symbol:'▣'},{key:'tasks',label:'Tasks & follow-up',symbol:'◷'},{key:'communications',label:'Communication center',symbol:'◎'},{key:'campaigns',label:'Campaign drafts',symbol:'▣'},{key:'agency-automation',label:'Agency automation',symbol:'◫'},{key:'alerts',label:'Alerts & deadlines',symbol:'!'},{key:'calendar',label:'Agency calendar',symbol:'◷'},{key:'trips',label:'Trips & itineraries',symbol:'↗'},{key:'bookings',label:'Bookings & payments',symbol:'▤'},{key:'portal',label:'Traveler portal',symbol:'▣'}]},
 {title:'Intelligence',items:[{key:'analytics',label:'Business intelligence',symbol:'◫'},{key:'commission-ledger',label:'Commission ledger',symbol:'€'},{key:'suppliers',label:'Supplier intelligence',symbol:'◈'},{key:'documents',label:'Document intelligence',symbol:'▧'},{key:'pricing',label:'Pricing & commissions',symbol:'€'},{key:'commercial',label:'Commercial workflow',symbol:'⇄'},{key:'proposals',label:'Proposals',symbol:'▤'}]},
 {title:'Automation',items:[{key:'copilot',label:'Atlas Copilot',symbol:'✧'},{key:'rules',label:'Automation builder',symbol:'⚙'},{key:'automation',label:'Workflow engine',symbol:'↻'},{key:'reminders',label:'Payment reminders',symbol:'◷'}]}
];
const currency=(n:number)=>new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'}).format(n/100);
const statuses={registered:'Registered',not_registered:'Not registered',pending_verification:'Needs review'};
const statusKeys=Object.keys(statuses) as (keyof typeof statuses)[];
function Metric({label,value,detail,icon}:{label:string;value:ReactNode;detail:string;icon:string}){return <div className="metric-card"><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon name={icon}/></span></div><strong>{value}</strong><small>{detail}</small></div>;}
const Heading=(p:{title:string;description:string})=><SharedHeading eyebrow="ATLAS · TRAVEL OPERATIONS" {...p}/>;
const Field=(p:{name:string;label:string;type?:string;value?:string})=><SharedField maxLength={180} {...p}/>;
function Choice({name,label,options}:{name:string;label:string;options:{id:string;label:string}[]}){return <label>{label}<select aria-label={label} name={name} required defaultValue=""><option value="">Select…</option>{options.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>;}
function Form({children,action,onSave}:{children:ReactNode;action:string;onSave:(read:(key:string)=>string)=>Promise<boolean>}){
 const [saving,setSaving]=useState(false);
 return <form className="fields" onSubmit={async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const f=e.currentTarget;const d=new FormData(f);setSaving(true);try{if(await onSave(k=>String(d.get(k)??'')))f.reset();}finally{setSaving(false);}}}>{children}<button disabled={saving}>{saving?'Saving…':action}</button></form>;
}
function Overview({state,navigate,go,change}:{state:AppWorkspace;navigate:(p:Page)=>void;go:Navigate;change:(fn:(s:AppWorkspace)=>AppWorkspace)=>Promise<boolean>}){
 const t=travelOf(state),balance=t.bookings.reduce((n,b)=>n+b.total-b.paid,0),gross=t.bookings.reduce((n,b)=>n+b.total,0),paid=gross-balance;
 return <><Heading title="Travel operations" description="Your agency workspace for research, customer journeys and commercial decisions."/>
 <DemoLaunchpad travel={travelOf(state)} navigate={go}/>
 <div className="metrics"><Metric icon="suppliers" label="Supplier records" value={state.suppliers.length} detail={state.importedAt?'Imported research':'Research names only'}/><Metric icon="customers" label="Customers" value={t.customers.length} detail="Synthetic records"/><Metric icon="trips" label="Trips" value={t.trips.length} detail="Planned journeys"/><Metric icon="bookings" label="Outstanding" value={currency(balance)} detail="Example booking balances"/></div><section className="launchpad" aria-label="Showcase quick actions"><div><p className="eyebrow">YOUR TRAVEL OPERATIONS HUB</p><h2>From supplier research to a traveler-ready plan.</h2><p>Plan journeys, evaluate suppliers and review your commercial decisions in one workspace.</p><div className="actions"><button onClick={()=>navigate("commercial")}>Start a commercial workflow</button><button className="secondary" onClick={()=>navigate("copilot")}>Explore Copilot</button></div></div><div className="balance-panel"><span>Simulated booking value</span><strong>{currency(gross)}</strong><span>Collected: {currency(paid)}</span><progress aria-label="Collected booking amount" value={paid} max={gross||1}/><small>Outstanding: {currency(balance)}</small></div></section><div className="split"><Panel title="Planned travel"><Table heads={['Destination','Departure','Return']} rows={[...t.trips].sort((a,b)=>a.start.localeCompare(b.start)).map(x=>[x.destination,x.start,x.end])}/><button className="secondary" onClick={()=>navigate('trips')}>Manage trips</button></Panel><Panel title="Supplier data quality"><p>{state.suppliers.filter(s=>s.eligibility===null).length} records with Spain eligibility unknown.</p><p>{state.suppliers.filter(s=>s.registration==='pending_verification').length} registration records need review.</p><button className="secondary" onClick={()=>navigate('suppliers')}>Explore suppliers</button></Panel></div><Panel title="Commercial workspace"><p>Compare manual quotes, review document evidence and build proposals using the same tested business engines.</p><button onClick={()=>navigate("commercial")}>Open commercial workflow</button></Panel><SampleDataLoader state={state} change={change}/><ArchiveRestore/></>;
}
function ProfileDialog({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);useEffect(()=>{const d=ref.current;d?.showModal();return()=>{d?.close();};},[]);
 return <dialog ref={ref} className="profile-dialog" aria-labelledby="profile-title" onCancel={close}><div className="dialog-head"><div><p className="eyebrow">SUPPLIER PROFILE</p><h2 id="profile-title">{title}</h2></div><button className="secondary icon-button" aria-label="Close profile" onClick={close}><Icon name="close"/></button></div>{children}</dialog>;
}
function Suppliers({state,change,notice}:{state:AppWorkspace;change:Change;notice:(m:string)=>void}){
 const [query,setQuery]=useState(''),[status,setStatus]=useState('all'),[kind,setKind]=useState('all'),[selected,setSelected]=useState(''),[category,setCategory]=useState('all'),[pageIndex,setPageIndex]=useState(0);
 const categories=[...new Set(state.suppliers.flatMap(s=>supplierCategories(s)))].sort();
 const visible=filterSuppliers(state.suppliers,query,status,kind).filter(s=>category==='all'||supplierCategories(s).includes(category)),profile=state.suppliers.find(x=>x.id===selected);
 const pageSize=20,last=Math.max(0,Math.ceil(visible.length/pageSize)-1),index=Math.min(pageIndex,last),shown=visible.slice(index*pageSize,(index+1)*pageSize);
 useEffect(()=>{setPageIndex(0);},[query,status,kind,category]);
 function detail(s:Supplier){const d=s.details;return <dl>{[['Origin',s.origin],['Category',s.category],['Registration',statuses[s.registration]],['Spain eligibility',s.eligibility===null?'Unknown':s.eligibility?'Yes':'No'],['Research score',s.score??'Unknown'],['Brands',d?.brands.join(', ')||'Not imported'],['Source IDs',d?.sourceIds.join(', ')||'Not imported'],['Pending fields',d?.pendingFields.join(', ')||'Not imported'],['Commission records',d?.commissionRows??'Not imported']].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;}
 return <><Heading title="Supplier intelligence" description="Explore research-derived supplier candidates or import authorized research locally. All operational candidates can be selected for Spain; actual market terms and registration still need confirmation."/><Panel title="Research catalog"><div className="fields"><label>Search suppliers<input value={query} onChange={e=>setQuery(e.target.value)}/></label><label>Registration<select aria-label="Registration" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All</option>{statusKeys.map(k=><option key={k} value={k}>{statuses[k]}</option>)}</select></label><label>Record type<select aria-label="Record type" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All</option><option value="supplier">Supplier</option><option value="resource">Research resource</option></select></label></div><label className="category-filter">Category<select aria-label="Category" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label><div className="result-bar"><p>{visible.length} of {state.suppliers.length} records</p><button className="secondary" onClick={()=>{setQuery('');setStatus('all');setKind('all');setCategory('all');setPageIndex(0);}}>Clear filters</button></div><Table heads={['Supplier','Category','Registration','Spain eligibility','Score']} rows={shown.map(s=>[<button className="text-button" onClick={()=>setSelected(s.id)}>{s.name} <Icon name="arrow" size={14}/></button>,s.category,<select aria-label={'Registration for '+s.name} value={s.registration} onChange={e=>{const v=e.target.value as Supplier['registration'];void change(w=>({...w,...updateRegistration(w,s.id,v)}));}}>{statusKeys.map(k=><option key={k} value={k}>{statuses[k]}</option>)}</select>,s.eligibility===null?'Unknown':s.eligibility?'Yes':'No',s.score??'Unknown'])}/><div className="pagination"><span>{visible.length?index*pageSize+1:0}–{Math.min((index+1)*pageSize,visible.length)} of {visible.length}</span><div><button className="secondary" disabled={index===0} onClick={()=>setPageIndex(index-1)}>Previous</button><button className="secondary" disabled={index===last} onClick={()=>setPageIndex(index+1)}>Next</button></div></div></Panel>{profile&&<ProfileDialog title={profile.name} close={()=>setSelected('')}><FileTabs key={profile.id} label="Supplier file" tabs={[{id:"overview",label:"Overview",content:detail(profile)},{id:"commercial",label:"Products & markets",content:<SupplierRates supplier={profile} section="commercial"/>},{id:"rates",label:"Commission agreements",content:<SupplierRates supplier={profile} change={change} section="rates"/>},{id:"sources",label:"Evidence",content:<SupplierRates supplier={profile} section="sources"/>}]}/></ProfileDialog>}<Panel title="Import authorized research"><p>Maximum 10 MB. Merges the supplier catalog and imports commission records into this browser only. Do not import confidential data on an untrusted or shared device.</p><label>Research JSON<input type="file" accept=".json,application/json" onChange={async e=>{const input=e.currentTarget,file=input.files?.[0];if(!file)return;try{if(file.size>10*1024*1024)throw Error('File exceeds 10 MB.');const result=importResearch(JSON.parse(await file.text()),new Date().toISOString());const plan=planResearchImport(state,result.workspace);if(plan.summary.conflicts.length){notice(describeImportPlan(plan.summary));return;}if(confirm('Merge private supplier research from '+result.report.total+' records? '+describeImportPlan(plan.summary))&&await change(w=>({...w,...reconcileResearch(w,result.workspace)})))notice('Imported research: '+describeImportPlan(plan.summary));}catch(error){notice(error instanceof Error?error.message:'Import failed.');}finally{input.value='';}}}/></label></Panel><SupplierPerformance state={state}/><Panel title="Add example supplier"><Form action="Add supplier" onSave={g=>change(s=>({...s,...addSupplier(s,g('name'),g('category'),crypto.randomUUID())}))}><Field name="name" label="Name"/><Field name="category" label="Category"/></Form></Panel></>;
}
function Operations({page,state,change,openTrip,route,go}:{page:OperationsPage;state:AppWorkspace;change:Change;openTrip:(id:string)=>void;route:Route;go:Navigate}){
 const t=travelOf(state);
 const tripOptions=t.trips.map(x=>({id:x.id,label:x.destination+' · '+x.start}));
 const alter=(fn:(x:ReturnType<typeof travelOf>)=>ReturnType<typeof travelOf>)=>change(s=>({...s,travel:fn(travelOf(s))}));
 if(page==='customers')return <Customers state={state} change={change} openTrip={openTrip}/>;
 if(page==='trips'||page==='portal')return <Journeys state={state} change={change} portal={page==='portal'} route={route} go={go}/>;
 if(page==='bookings')return <><Heading title="Bookings & payments" description="Illustrative booking records and simulated payment balances. No real money is moved."/><GlobalPayments state={state} openTrip={openTrip}/><Panel title="Record example booking"><Form action="Add booking" onSave={g=>alter(s=>addBooking(s,crypto.randomUUID(),g('trip'),g('title'),g('total'),g('paid')))}><Choice name="trip" label="Trip" options={tripOptions}/><Field name="title" label="Description"/><Field name="total" label="Total EUR"/><Field name="paid" label="Paid EUR" value="0"/></Form></Panel><Panel title="Booking register"><Table heads={['Booking','Total','Paid','Outstanding']} rows={t.bookings.map(b=>[b.title,currency(b.total),currency(b.paid),currency(b.total-b.paid)])}/></Panel><Panel title="Record simulated payment"><Form action="Record payment" onSave={g=>alter(s=>recordPayment(s,g('booking'),g('amount'),new Date().toISOString(),g('receipt')))}><Choice name="booking" label="Booking" options={t.bookings.filter(b=>b.paid<b.total).map(b=>({id:b.id,label:b.title}))}/><Field name="amount" label="Amount EUR"/><Field name="receipt" label="Receipt reference"/></Form></Panel></>;
 return null;
}
function QuickJump({navigate,ready}:{navigate:(p:Page)=>void;ready:boolean}){
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),[query,setQuery]=useState('');
 const items=navigation.flatMap(g=>g.items.map(item=>({...item,group:moduleArea.get(item.key)??g.title}))).filter(x=>(x.label+' '+x.group).toLowerCase().includes(query.trim().toLowerCase()));
 function open(){if(!ready||document.querySelector('dialog:modal'))return;setQuery('');dialog.current?.showModal();input.current?.focus();}
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open();}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);},[ready]);
 function choose(page:Page){dialog.current?.close();navigate(page);}
 return <><button className="search-trigger" disabled={!ready} onClick={open}><Icon name="search"/><span>Find a module</span><kbd>⌘ / Ctrl K</kbd></button><dialog ref={dialog} className="jump-dialog" aria-labelledby="jump-title" onKeyDown={e=>{
  if(e.nativeEvent.isComposing)return;
  const results=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('.jump-item'));
  const current=results.indexOf(document.activeElement as HTMLButtonElement);
  if(e.key==='ArrowDown'&&(e.target===input.current||current>=0)){e.preventDefault();results[Math.min(current+1,results.length-1)]?.focus();}
  if(e.key==='ArrowUp'&&current>=0){e.preventDefault();(current===0?input.current:results[current-1])?.focus();}
  if(e.key==='Enter'&&e.target===input.current&&items[0]){e.preventDefault();choose(items[0].key);}
 }}><div className="dialog-head"><h2 id="jump-title">Go to a module</h2><button className="secondary icon-button" aria-label="Close search" onClick={()=>dialog.current?.close()}><Icon name="close"/></button></div><label>Search modules<input ref={input} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Suppliers, proposals, Copilot…"/></label><div className="jump-results">{items.map(item=><button key={item.key} className="jump-item" onClick={()=>choose(item.key)}><Icon name={item.key}/><span>{item.label}<small>{item.group}</small></span><Icon name="arrow"/></button>)}{!items.length&&<p>No matching modules.</p>}</div></dialog></>;
}
function App(){
 const [hash,setHash]=useState(()=>location.hash),[state,setState]=useState<AppWorkspace|null>(null),[message,setMessage]=useState(''),[failed,setFailed]=useState(false),[exporting,setExporting]=useState(false),[menuOpen,setMenuOpen]=useState(false),[dark,setDark]=useState(()=>{try{return localStorage.getItem('atlas-theme')==='dark';}catch{return false;}});
 const route=parseRoute(hash),page=route?.module??'overview';
 const main=useRef<HTMLElement>(null),currentHash=useRef(hash),navigationVersion=useRef(0);
 const db=useRef<IDBDatabase|null>(null),busy=useRef(false);
 const savedVersion=useRef<string|null>(null),[externalChange,setExternalChange]=useState(false);
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';try{localStorage.setItem('atlas-theme',dark?'dark':'light');}catch{}},[dark]);
 useEffect(()=>{let active=true;let opened:IDBDatabase|null=null;let unwatch:(()=>void)|undefined;(async()=>{try{opened=await openWorkspace();if(!active){opened.close();return;}const raw=await readWorkspace(opened);const initial=raw??await initializeWorkspace(opened,initialWorkspace);if(active){const snapshot=normalizeWorkspace(initial);savedVersion.current=workspaceVersion(snapshot);db.current=opened;setState(snapshot);unwatch=watchWorkspace(opened,()=>savedVersion.current,()=>setExternalChange(true));}}catch(e){if(active){setFailed(true);setMessage(e instanceof Error?e.message:'Local storage unavailable.');}}})();return()=>{active=false;unwatch?.();opened?.close();db.current=null;};},[]);
 const change:Change=async (transform,onFailure)=>{
  const connection=db.current;
  const expected=savedVersion.current;
  const result=await saveWorkspace(busy,connection?fn=>commitWorkspace(connection,expected,fn):null,transform);
  if(result.kind==='saved'){savedVersion.current=workspaceVersion(result.value);setState(result.value);}
  if(result.kind==='stale')setExternalChange(true);
  const notice=workspaceSaveNotice(result);
  if(result.kind!=='saved'&&onFailure){setMessage('');onFailure(notice);}else setMessage(notice);
  return result.kind==='saved';
 };
 function syncHash(){
  if(currentHash.current===location.hash)return;
  currentHash.current=location.hash;navigationVersion.current++;
  setHash(location.hash);if(!busy.current)setMessage('');setMenuOpen(false);
 }
 useEffect(()=>{
  window.addEventListener('popstate',syncHash);window.addEventListener('hashchange',syncHash);
  return()=>{window.removeEventListener('popstate',syncHash);window.removeEventListener('hashchange',syncHash);};
 },[]);
 function go(to:Route){
  const next=routeHash(to);
  if(next!==location.hash){history.pushState(null,'',next);syncHash();}
  else setMenuOpen(false);
 }
 function navigate(p:Page){go({module:p});}
 // A save started by the previous screen may complete after Back or a module change.
 const version=navigationVersion.current;
 function goIfCurrent(to:Route){if(version===navigationVersion.current)go(to);}
 function openTrip(id:string){goIfCurrent({module:'trips',entityId:id,panel:'overview'});}
 const previousRoute=useRef<Route|null>(null);
 useLayoutEffect(()=>{
  if(!state||!main.current)return;
  const region=main.current,previous=previousRoute.current;
  previousRoute.current=route;
  const source=route?.source,sourceTarget=source&&region.querySelector<HTMLElement>(`[data-route-source="${CSS.escape(sourceKey(source))}"]`);
  if(sourceTarget){sourceTarget.focus();return;}
  const detail=region.querySelector<HTMLElement>('[data-route-detail]');
  const sameFile=route?.module==='trips'&&previous?.module==='trips'&&(!previous.entityId||previous.entityId===route.entityId);
  const tab=sameFile&&route.entityId&&detail&&region.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
  if(tab){if(document.activeElement!==tab)tab.focus();return;}
  (detail??region.querySelector('h1'))?.focus();
 },[hash,!!state]);
 return <div className="shell">
  <a className="skip" href="#main" onClick={e=>{e.preventDefault();main.current?.focus();}}>Skip to content</a>
  <aside className={menuOpen?'menu-open':''}><div className="brand-row"><RouteLink className="brand" route={{module:'overview'}} navigate={go}><span><AtlasMark/></span><div>atlas.<small>TRAVEL OPERATIONS</small></div></RouteLink><button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={()=>setMenuOpen(v=>!v)}><Icon name="menu" size={22}/></button></div><div className="nav-content">{navigation.map(group=><nav key={group.title} aria-label={group.title}><p>{group.title}</p>{group.items.map(item=><button key={item.key} aria-current={page===item.key?'page':undefined} onClick={()=>navigate(item.key)} disabled={!state}><Icon name={item.key}/>{item.label}</button>)}</nav>)}<nav aria-label="Original workspace"><p>Original modules</p><a href={new URL('../legacy.html',import.meta.url).href}>Legacy interface ↗</a></nav><footer><span className="local-dot"/> LOCAL WORKSPACE<br/><small>No AI API · No external database</small></footer></div></aside>
  <main id="main" tabIndex={-1} ref={main}>
   <header><Breadcrumb route={route} label={navigation.flatMap(x=>x.items).find(x=>x.key===page)?.label} tripName={state&&route?.module==='trips'&&route.entityId?travelOf(state).trips.find(trip=>trip.id===route.entityId)?.destination:undefined} navigate={go}/><div className="header-actions"><QuickJump navigate={navigate} ready={!!state}/><button className="secondary theme-toggle" aria-pressed={dark} aria-label="Dark mode" onClick={()=>setDark(d=>!d)}>{dark?'Light mode':'Dark mode'}</button><button className="secondary" disabled={!state||exporting} onClick={async()=>{if(!state||!confirm('Export all local records, including any private agreements and attachments, as an unencrypted archive? Keep it private. It can be restored only as a separate copy (Overview).'))return;setExporting(true);try{const blob=await exportWorkspace(state),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='atlas-local-archive.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage('Local archive exported. Keep it private.');}catch(e){setMessage(e instanceof Error?e.message:'Export failed.');}finally{setExporting(false);}}}>{exporting?'Exporting…':'Export local data'}</button><button className="secondary" disabled={!state} onClick={()=>{if(confirm('Reset all local demo data?'))void change(()=>initialWorkspace());}}>Reset demo</button></div></header>
    <div className="banner"><span className="local-dot"/> <strong>Demo workspace</strong><span>Research-derived supplier names · Synthetic travel data</span></div><div role="status" aria-live="polite" className="notice">{message}</div>
    {externalChange&&<p className="banner" role="alert">Another tab changed this workspace. Copy any unsaved fields before reloading. Atlas will not overwrite the newer copy.</p>}
   {!state?<p>{failed?'Local storage unavailable.':'Opening workspace…'}</p>
    :!route?<><Heading title="Workspace link not recognized" description="Open a module from the navigation, or return to the overview."/><button onClick={()=>navigate('overview')}>Return to overview</button></>
    :page==='overview'?<Overview state={state} navigate={navigate} go={go} change={change}/>
    :page==='suppliers'?<Suppliers state={state} change={change} notice={setMessage}/>
    :page==='sales'||page==='analytics'?<Sales key={page} state={state} change={change} analytics={page==='analytics'} openTrip={openTrip}/>
    :page==='agency-automation'?<AgencyAutomation state={state} change={change}/>
    :page==='communications'?<CommunicationCenter state={state} change={change}/>
    :page==='campaigns'?<Campaigns state={state} change={change}/>
    :page==='inquiries'?<InquiryQueue state={state} change={change} openTrip={openTrip}/>
    :page==='calendar'?<AgencyCalendar state={state} go={go}/>
    :page==='commission-ledger'?<CommissionLedger state={state} change={change} openTrip={openTrip}/>
    :page==='archive'?<Archive state={state} change={change} openSales={()=>navigate('sales')}/>
    :page==='alerts'?<Alerts state={state} change={change} go={go}/>
    :page==='tasks'?<Tasks state={state} change={change} sourceId={route.source?.id}/>
    :page==='copilot'?<Copilot state={state}/>
    :isCommercial(page)?<CommercialPages key={page} page={page} state={state} change={change} notice={setMessage}/>
    :<Operations key={page} page={page} state={state} change={change} openTrip={openTrip} route={route} go={goIfCurrent}/>}
  </main>
 </div>;
}
const root=document.getElementById('root');if(!root)throw Error('Missing root');createRoot(root).render(<App/>);
