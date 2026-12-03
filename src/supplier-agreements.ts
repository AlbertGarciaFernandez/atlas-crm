import {supplierCategories} from './demo-model.ts';
import type {Supplier,Workspace,SupplierRate,SupplierDetails} from './demo-model.ts';
export type AgreementInput={id:string;brand:string;product:string;gross:string;base:string;paymentTerms:string;checkedAt:string;reference:string;context:string;status:'confirmed'|'estimated'};
function clean(s:string,max:number,required=false){const v=s.trim();if(v.length>max||required&&!v)throw Error('Missing or invalid agreement field.');return v;}
function date(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
export function addLocalAgreement(w:Workspace,supplierId:string,input:AgreementInput):Workspace{
 const supplier=w.suppliers.find(s=>s.id===supplierId&&s.kind==='supplier');
 if(!supplier||!input.id.startsWith('local-')||w.suppliers.some(s=>s.details?.rates?.some(r=>r.id===input.id)))throw Error('Invalid supplier or agreement ID.');
 if(!/^\d{1,3}(\.\d{1,2})?$/.test(input.gross)||Number(input.gross)>100||!date(input.checkedAt)||!['confirmed','estimated'].includes(input.status))throw Error('Enter a valid percentage, date and status.');
 const rate:SupplierRate={id:input.id,brand:clean(input.brand,180)||null,product:clean(input.product,180,true),gross:Number(input.gross),min:null,max:null,status:input.status,sources:[clean(input.reference,500,true)],context:clean(input.context,1000,true),base:clean(input.base,1000,true),paymentTerms:clean(input.paymentTerms,1000),checkedAt:input.checkedAt,splitApplies:null};
 const details:SupplierDetails=supplier.details??{brands:[],sourceIds:[],pendingFields:[],euEligibility:null,priority:null,commissionRows:0,unknownCommissionRows:0};
 return {...w,suppliers:w.suppliers.map(s=>s.id===supplierId?{...s,details:{...details,brands:[...new Set([...details.brands,...(rate.brand?[rate.brand]:[])])],rates:[...(details.rates??[]),rate],commissionRows:Math.max(details.commissionRows,details.rates?.length??0)+1}}:s)};
}
export function archiveLocalAgreement(w:Workspace,supplierId:string,rateId:string):Workspace{
 if(!rateId.startsWith('local-')||!w.suppliers.some(s=>s.id===supplierId&&s.details?.rates?.some(r=>r.id===rateId&&r.status!=='archived')))throw Error('Local agreement not found.');
 return {...w,suppliers:w.suppliers.map(s=>s.id===supplierId&&s.details?{...s,details:{...s.details,rates:s.details.rates?.map(r=>r.id===rateId?{...r,status:'archived'}:r)}}:s)};
}
const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase();
export function reconcileResearch(current:Workspace,incoming:Workspace):Workspace{
 // The local- rate namespace is reserved for manually entered agreements and never importable.
 for(const s of incoming.suppliers)for(const r of s.details?.rates??[])if(r.id.startsWith('local-'))throw Error('Reserved local agreement ID: '+r.id);
 const seen=new Set<string>();
 const suppliers=incoming.suppliers.map(s=>{
  // Identity resolution: exact id, then previously linked external ids, then a unique same-kind name match.
  const exact=current.suppliers.find(x=>x.id===s.id);
  const linked=exact?[]:current.suppliers.filter(x=>x.aliases?.includes(s.id));
  const names=current.suppliers.filter(x=>norm(x.name)===norm(s.name)&&x.kind===s.kind);
  const old=exact??(linked.length===1?linked[0]:undefined)??(names.length===1?names[0]:undefined);
  if(!old||seen.has(old.id)){if(seen.has(s.id))throw Error('Catalog identity collision.');seen.add(s.id);return s;}
  seen.add(old.id);
  // An id match must never silently reclassify a supplier already linked to local agreements or earlier provenance.
  if(s.kind!==old.kind&&((old.details?.rates??[]).some(r=>r.id.startsWith('local-'))||(old.aliases?.length??0)>0))throw Error('Linked supplier changed kind: '+old.id);
  const local=(old.details?.rates??[]).filter(r=>r.id.startsWith('local-'));
  const detail=s.details;
  const aliases=[...new Set([...(old.aliases??[]),...(s.id!==old.id?[s.id]:[])])];
  return {...s,id:old.id,...(aliases.length?{aliases}:{}),registration:old.origin==='public-name'&&old.registration==='pending_verification'?s.registration:old.registration,details:detail?{...detail,brands:[...new Set([...detail.brands,...local.flatMap(r=>r.brand?[r.brand]:[])])],rates:[...(detail.rates??[]),...local],commissionRows:detail.commissionRows+local.length}:old.details};
 });
 // Keep nonmatching records to avoid invalidating existing foreign keys.
 for(const s of current.suppliers)if(!seen.has(s.id))suppliers.push(s);
 if(new Set(suppliers.map(s=>s.id)).size!==suppliers.length)throw Error('Catalog identity collision.');
 return {...incoming,suppliers};
}
export function findCandidates(suppliers:Supplier[],category:string,query:string){
 const terms=norm(query).split(/\s+/).filter(Boolean);
 return suppliers.filter(s=>{
 if(s.kind!=='supplier'||s.eligibility===false||category&&!supplierCategories(s).includes(category))return false;
 const d=s.details,r=d?.research,hay=norm([s.name,s.category,...(d?.brands??[]),...(r?.products??[]),...(r?.destinations??[]),...(r?.specialties??[]),...(d?.rates??[]).filter(x=>x.status!=='archived').flatMap(x=>[x.brand??'',x.product])].join(' '));
 return terms.every(q=>hay.includes(q));
 });
}
