import type {Travel} from './travel.ts';
import type {Proposal} from './documents.ts';
import {euroCents} from './documents.ts';
export const stages=['new','qualified','proposal','won','lost'] as const;
export type Stage=typeof stages[number];
export type Lead={id:string;customerId:string;destination:string;budgetCents:number;stage:Stage;tripId:string|null;proposalId:string|null};
export type SalesContext={travel:Travel;proposals:Proposal[]};
const transitions:Record<Stage,Stage[]>={new:['qualified','lost'],qualified:['proposal','lost'],proposal:['qualified','won','lost'],won:[],lost:['qualified']};
function lead(rows:Lead[],id:string){const r=rows.find(x=>x.id===id);if(!r)throw Error('Lead not found.');return r;}
export function createLead(rows:Lead[],ctx:SalesContext,input:{id:string;customerId:string;destination:string;budget:string}):Lead[]{
 const destination=input.destination.trim();
 if(!input.id||rows.some(l=>l.id===input.id)||!ctx.travel.customers.some(c=>c.id===input.customerId)||!destination||destination.length>180)throw Error('Invalid lead.');
 const budgetCents=euroCents(input.budget);if(budgetCents<=0)throw Error('Budget must be positive.');
 return [...rows,{id:input.id,customerId:input.customerId,destination,budgetCents,stage:'new',tripId:null,proposalId:null}];
}
export function attachProposal(rows:Lead[],ctx:SalesContext,id:string,proposalId:string):Lead[]{
 const l=lead(rows,id),p=ctx.proposals.find(x=>x.id===proposalId),t=ctx.travel.trips.find(x=>x.id===p?.tripId);
 if(!['qualified','proposal'].includes(l.stage)||!p||p.supersededBy||!t||t.customerId!==l.customerId||rows.some(x=>x.id!==id&&x.proposalId===proposalId))throw Error('Proposal must belong to this customer and be unused.');
 return rows.map(x=>x.id===id?{...x,proposalId:p.id,tripId:t.id}:x);
}
export function moveLead(rows:Lead[],ctx:SalesContext,id:string,to:Stage):Lead[]{
 const l=lead(rows,id);
 if(!transitions[l.stage].includes(to))throw Error('Invalid stage transition.');
 const p=ctx.proposals.find(x=>x.id===l.proposalId),t=ctx.travel.trips.find(x=>x.id===l.tripId);
 if(to==='proposal'||to==='won'){
  if(!p||p.supersededBy||!t||p.tripId!==t.id||t.customerId!==l.customerId)throw Error('Attach a matching proposal before advancing.');
 }
 if(to==='won'&&(p?.status!=='approved'||!ctx.travel.bookings.some(b=>b.tripId===t?.id)))throw Error('Won requires an internally approved proposal and a recorded example booking.');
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
 const open=leads.filter(l=>!['won','lost'].includes(l.stage));
 const seen=new Set<string>();let estimated=0n,unknown=0;
 for(const link of links){if(seen.has(link.proposalId)||!proposals.some(p=>p.id===link.proposalId&&!p.supersededBy))continue;seen.add(link.proposalId);
  if(link.netCents===null){unknown++;continue;}
  if(!/^\d+$/.test(link.netCents)){unknown++;continue;}
  estimated+=BigInt(link.netCents);
 }
 return {bookingValue:total,paid,outstanding:total-paid,openBudget:open.reduce((n,l)=>n+l.budgetCents,0),openCount:open.length,won:leads.filter(l=>l.stage==='won').length,lost:leads.filter(l=>l.stage==='lost').length,proposalValue:proposals.filter(p=>!p.supersededBy).reduce((n,p)=>n+p.amountCents,0),estimatedCommission:estimated.toString(),unknownCommission:unknown,stageCounts:stages.map(stage=>({stage,count:leads.filter(l=>l.stage===stage).length}))};
}
