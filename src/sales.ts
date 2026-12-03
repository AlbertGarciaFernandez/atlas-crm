import {addTrip,type Travel} from './travel.ts';
import type {Proposal} from './documents.ts';
import {euroCents} from './documents.ts';
export const stages=['new','qualified','proposal','won','lost'] as const;
export type Stage=typeof stages[number];
export const travelTypes=['cruise','theme-parks','tailor-made','accommodation','other'] as const;
export type InquiryBrief={products?:string[];type:typeof travelTypes[number];start:string;end:string;adults:number;children:number;departure:string;preferences:string};
export type Lead={receivedAt?:string;source?:string;archive?:{reason:string;tags:string[];at:string;reviewDate:string|null;previousStage:Stage;restoredAt?:string};brief?:InquiryBrief;id:string;customerId:string;destination:string;budgetCents:number;stage:Stage;tripId:string|null;proposalId:string|null};
export type SalesContext={travel:Travel;proposals:Proposal[]};
const transitions:Record<Stage,Stage[]>={new:['qualified','lost'],qualified:['proposal','lost'],proposal:['qualified','won','lost'],won:[],lost:['qualified']};
function lead(rows:Lead[],id:string){const r=rows.find(x=>x.id===id);if(!r)throw Error('Lead not found.');return r;}
export function createLead(rows:Lead[],ctx:SalesContext,input:{id:string;customerId:string;destination:string;budget:string;brief?:InquiryBrief;receivedAt?:string;source?:string}):Lead[]{
 const destination=input.destination.trim();
 if(!input.id||rows.some(l=>l.id===input.id)||!ctx.travel.customers.some(c=>c.id===input.customerId)||!destination||destination.length>180)throw Error('Invalid lead.');
 const budgetCents=euroCents(input.budget);if(budgetCents<=0)throw Error('Budget must be positive.');
 const brief=input.brief?validateBrief(input.brief):undefined;
 if(input.receivedAt&&!Number.isFinite(Date.parse(input.receivedAt))|| (input.source?.length??0)>100)throw Error('Invalid inquiry source metadata.');
 return [...rows,{id:input.id,customerId:input.customerId,destination,budgetCents,stage:'new',tripId:null,proposalId:null,...(brief?{brief}:{}),...(input.receivedAt?{receivedAt:input.receivedAt}:{}),...(input.source?{source:input.source.trim()}:{})}];
}
export function attachProposal(rows:Lead[],ctx:SalesContext,id:string,proposalId:string):Lead[]{
 const l=lead(rows,id),p=ctx.proposals.find(x=>x.id===proposalId),t=ctx.travel.trips.find(x=>x.id===p?.tripId);
 if(isArchived(l)||!['qualified','proposal'].includes(l.stage)||!p||p.supersededBy||!t||t.customerId!==l.customerId||(l.tripId!==null&&l.tripId!==t.id)||rows.some(x=>x.id!==id&&x.proposalId===proposalId))throw Error('Proposal must belong to this customer and be unused.');
 return rows.map(x=>x.id===id?{...x,proposalId:p.id,tripId:t.id}:x);
}
export function moveLead(rows:Lead[],ctx:SalesContext,id:string,to:Stage):Lead[]{
 const l=lead(rows,id);
 if(isArchived(l)||!transitions[l.stage].includes(to))throw Error('Invalid stage transition.');
 const p=ctx.proposals.find(x=>x.id===l.proposalId),t=ctx.travel.trips.find(x=>x.id===l.tripId);
 if(to==='proposal'||to==='won'){
  if(!p||p.supersededBy||!t||p.tripId!==t.id||t.customerId!==l.customerId)throw Error('Attach a matching proposal before advancing.');
 }
 if(to==='won'&&(p?.status!=='approved'||!ctx.travel.bookings.some(b=>b.tripId===t?.id&&(!l.brief||b.proposalId===p?.id))))throw Error('Won requires an internally approved proposal and a recorded example booking.');
 return rows.map(x=>x.id===id?{...x,stage:to}:x);
}
export function nextStages(stage:Stage):Stage[]{return [...transitions[stage]];}
export function seedLeads(travel:Travel):Lead[]{
 // Do not assume older local workspaces contain the showcase customers.
 const candidates=[['c1','Orlando','6500'],['c2','Japan','5800'],['c3','Mediterranean cruise','3500'],['c4','Disneyland Paris','2200']];
 return candidates.filter(([id])=>travel.customers.some(c=>c.id===id)).map(([customerId,destination,budget],i)=>({id:'lead-demo-'+i,customerId,destination,budgetCents:euroCents(budget),stage:'new',tripId:null,proposalId:null}));
}
export function businessMetrics(travel:Travel,leads:Lead[],proposals:Proposal[],links:{netCents:string|null;proposalId:string}[]){
 const total=travel.bookings.reduce((n,b)=>n+b.total,0),paid=travel.bookings.reduce((n,b)=>n+b.paid,0);
 const open=leads.filter(l=>!['won','lost'].includes(l.stage)&&!isArchived(l));
 const seen=new Set<string>();let estimated=0n,unknown=0;
 for(const link of links){if(seen.has(link.proposalId)||!proposals.some(p=>p.id===link.proposalId&&!p.supersededBy))continue;seen.add(link.proposalId);
  if(link.netCents===null){unknown++;continue;}
  if(!/^\d+$/.test(link.netCents)){unknown++;continue;}
  estimated+=BigInt(link.netCents);
 }
 return {bookingValue:total,paid,outstanding:total-paid,openBudget:open.reduce((n,l)=>n+l.budgetCents,0),openCount:open.length,won:leads.filter(l=>l.stage==='won').length,lost:leads.filter(l=>l.stage==='lost').length,proposalValue:currentProposalValue(proposals,travel),estimatedCommission:estimated.toString(),unknownCommission:unknown,stageCounts:stages.map(stage=>({stage,count:leads.filter(l=>l.stage===stage&&!isArchived(l)).length}))};
}

function validateBrief(b:InquiryBrief):InquiryBrief{
 const date=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(!travelTypes.includes(b.type)||!date(b.start)||!date(b.end)||b.end<b.start||!Number.isInteger(b.adults)||b.adults<1||b.adults>99||!Number.isInteger(b.children)||b.children<0||b.children>99||b.departure.trim().length>180||b.preferences.trim().length>2000)throw Error('Invalid inquiry dates, traveler counts or preferences.');
 const products=[...new Set(b.products??[])];if(products.length>10||products.some(p=>!['disney','universal','cruise','hotel','flight','transfer','activity','insurance','other'].includes(p)))throw Error('Invalid inquiry product selection.');
 return {...b,products,departure:b.departure.trim(),preferences:b.preferences.trim()};
}
export function createTripFromInquiry(rows:Lead[],travel:Travel,leadId:string,tripId:string){
 const l=lead(rows,leadId);
 if(isArchived(l)||l.tripId||!l.brief||!['new','qualified'].includes(l.stage))throw Error('An unlinked open inquiry with travel dates is required.');
 const brief=validateBrief(l.brief);
 const next=addTrip(travel,tripId,l.customerId,l.destination,brief.start,brief.end);
 return {travel:next,leads:rows.map(x=>x.id===l.id?{...x,stage:'qualified' as const,tripId}:x)};
}
export function linkNewDraft(rows:Lead[],ctx:SalesContext,tripId:string,proposalId:string,previousId?:string):Lead[]{
 const candidates=rows.filter(l=>!isArchived(l)&&l.tripId===tripId&&['qualified','proposal'].includes(l.stage)&&(l.proposalId===null||previousId&&l.proposalId===previousId));
 if(candidates.length!==1)return rows;
 const l=candidates[0],linked=attachProposal(rows,ctx,l.id,proposalId);
 return l.stage==='qualified'?moveLead(linked,ctx,l.id,'proposal'):linked;
}

export function markRecordedBooking(rows:Lead[],ctx:SalesContext,proposalId:string):Lead[]{
 const candidates=rows.filter(l=>!isArchived(l)&&l.proposalId===proposalId&&l.stage==='proposal');
 if(candidates.length!==1||!ctx.travel.bookings.some(b=>b.proposalId===proposalId))return rows;
 return moveLead(rows,ctx,candidates[0].id,'won');
}

/** An offer group is mutually exclusive; never add all its alternatives as revenue. */
export function currentProposalValue(proposals:Proposal[],travel:Travel){
 const groups=new Map<string,number>();let standalone=0;
 for(const p of proposals.filter(p=>!p.supersededBy)){
  if(!p.offerGroupId){standalone+=p.amountCents;continue;}
  const booked=proposals.find(q=>q.offerGroupId===p.offerGroupId&&travel.bookings.some(b=>b.proposalId===q.id));
  groups.set(p.offerGroupId,booked?booked.amountCents:Math.max(groups.get(p.offerGroupId)??0,p.amountCents));
 }
 return standalone+[...groups.values()].reduce((a,b)=>a+b,0);
}

export function isArchived(l:Lead){return !!l.archive&&!l.archive.restoredAt;}
export function archiveLead(rows:Lead[],id:string,input:{reason:string;tags:string[];reviewDate:string|null;at:string}):Lead[]{
 const l=lead(rows,id),reason=input.reason.trim(),tags=[...new Set(input.tags.map(t=>t.trim()).filter(Boolean))];
 if(isArchived(l)||l.stage==='won'||!reason||reason.length>500||tags.length>10||tags.some(t=>t.length>50)||!Number.isFinite(Date.parse(input.at)))throw Error('Invalid archive request.');
 if(input.reviewDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(input.reviewDate)||!Number.isFinite(Date.parse(input.reviewDate))||new Date(input.reviewDate).toISOString().slice(0,10)!==input.reviewDate))throw Error('Invalid review date.');
 return rows.map(x=>x.id===id?{...x,archive:{reason,tags,at:input.at,reviewDate:input.reviewDate,previousStage:x.stage}}:x);
}
export function restoreLead(rows:Lead[],id:string,at:string):Lead[]{
 const l=lead(rows,id);if(!isArchived(l)||!Number.isFinite(Date.parse(at)))throw Error('Archived inquiry not found.');
 return rows.map(x=>x.id===id?{...x,archive:{...x.archive!,restoredAt:at}}:x);
}
