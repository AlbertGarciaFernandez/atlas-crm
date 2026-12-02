import { validateCatalog, auditCatalog, type Registration } from './catalog.ts';
import { calculateCommission } from './pricing.ts';
import { runWorkflow } from './workflow.ts';

export type SupplierDetails = { brands:string[]; sourceIds:string[]; pendingFields:string[]; euEligibility:boolean|null; priority:string|null; commissionRows:number; unknownCommissionRows:number };
export type Supplier = { details?:SupplierDetails; id:string; name:string; category:string; registration:Registration; eligibility:boolean|null; score:number|null; kind:'supplier'|'resource'; origin:'public-name'|'local-research'|'example' };
export type Workspace = { version:1; suppliers:Supplier[]; importedAt:string|null; coverage:boolean|null };
export function seedWorkspace():Workspace {
  const names=[['Civitatis','Activities'],['Expedia TAAP','Accommodation'],['Virgin Voyages','Cruises'],['Viator','Activities'],['Mundo Mar Cruceros','Cruises'],['Un Mundo de Cruceros','Cruises'],['IC International Cruises','Cruises'],['Royal Vacations','Travel']];
  return {version:1,importedAt:null,coverage:null,suppliers:names.map(([name,category],i)=>({id:'public-'+i,name,category,registration:'pending_verification',eligibility:null,score:null,kind:'supplier',origin:'public-name'}))};
}
export function importResearch(input:unknown,now:string):{workspace:Workspace; report:ReturnType<typeof auditCatalog>} {
  const c=validateCatalog(input);
  const categories=new Map(c.categories.map(x=>[x.category_id,x.name]));
  const brands=new Map(c.brands.map(x=>[x.brand_id,x.name]));
  return {report:auditCatalog(c),workspace:{version:1,importedAt:now,coverage:c.coverage.full_catalog_verified,suppliers:c.catalog.map(r=>({id:r.research_id,name:r.research.official_name,category:r.research.category_ids.map(id=>categories.get(id)!).join(', '),registration:r.registration.status,eligibility:r.research.spain_eligible,score:r.recommendation.score,kind:r.disposition==='research_only'?'resource':'supplier',origin:'local-research',details:{brands:r.research.brand_ids.map(id=>brands.get(id)!),sourceIds:[...new Set(r.research.source_ids)],pendingFields:r.research.pending_fields,euEligibility:r.research.eu_eligible,priority:r.recommendation.priority,commissionRows:r.commissions.length,unknownCommissionRows:r.commissions.filter(x=>x.gross_pct===null&&x.min_pct===null&&x.max_pct===null).length}}))}};
}
export function filterSuppliers(rows:Supplier[],query:string,status:string,kind:string) {
  const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const q=normalize(query.trim());
  return rows.filter(r=>(!q||normalize(r.name+' '+r.category).includes(q))&&(status==='all'||r.registration===status)&&(kind==='all'||r.kind===kind));
}
export function addSupplier(state:Workspace,name:string,category:string,id:string):Workspace {
  name=name.trim();category=category.trim();
  if(!name||name.length>200||!category||category.length>100||!id) throw new Error('Enter a name and category.');
  const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase();
  if(state.suppliers.some(s=>s.id===id||norm(s.name)===norm(name))) throw new Error('Supplier already exists.');
  return {...state,suppliers:[...state.suppliers,{id,name,category,registration:'pending_verification',eligibility:null,score:null,kind:'supplier',origin:'example'}]};
}
export function updateRegistration(state:Workspace,id:string,status:Registration):Workspace {
  if(!['registered','not_registered','pending_verification'].includes(status)||!state.suppliers.some(s=>s.id===id)) throw new Error('Invalid supplier or registration.');
  return {...state,suppliers:state.suppliers.map(s=>s.id===id?{...s,registration:status}:s)};
}
function amount(s:string):bigint {
  if(!/^\d{1,9}(\.\d{1,2})?$/.test(s)) throw new Error('Use a positive EUR amount with up to two decimals.');
  const [whole,fraction='']=s.split('.');
  return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
}
function rate(s:string):number {
  const b=amount(s);
  if(b>10000n) throw new Error('Rates must be between 0 and 100%.');
  return Number(b);
}
export function exampleQuote(price:string,base:string,gross:string,share:string) {
  const total=amount(price),commissionable=amount(base);
  if(commissionable>total) throw new Error('Commissionable base exceeds total price.');
  const agreement=gross.trim()===''?null:{grossBasisPoints:rate(gross),atlasShareBasisPoints:rate(share),verified:true as const,currency:'EUR',reference:'synthetic-demo-scenario'};
  const result=calculateCommission({cents:commissionable,currency:'EUR'},agreement);
  return {priceCents:total,grossCents:result.gross?.cents??null,netCents:result.net?.cents??null};
}
export async function auditWorkflow(state:Workspace) {
  return runWorkflow({state,findings:[] as {title:string;count:number}[]},[
    {id:'check-registration',kind:'deterministic',run:s=>({...s,findings:[...s.findings,{title:'Registration needs review',count:s.state.suppliers.filter(r=>r.registration==='pending_verification').length}]})},
    {id:'check-market',kind:'deterministic',run:s=>({...s,findings:[...s.findings,{title:'Spain eligibility unknown',count:s.state.suppliers.filter(r=>r.eligibility===null).length}]})},
    {id:'separate-resources',kind:'deterministic',run:s=>({...s,findings:[...s.findings,{title:'Research resources (not operational suppliers)',count:s.state.suppliers.filter(r=>r.kind==='resource').length}]})},
  ]);
}
