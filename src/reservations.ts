import {addProposal,euroCents,type Proposal,type ProposalLine} from './documents.ts';
import {addBooking,type Travel,type Booking} from './travel.ts';
import type {Workspace} from './demo-model.ts';
export type LineInput={id:string;description:string;quantity:number;unit:string};
export type Traveler={id:string;tripId:string;firstName:string;lastName:string;type:'adult'|'child'|'infant'};
const text=(v:string,max=180)=>{const s=v.trim();if(!s||s.length>max)throw Error('Required text is missing or too long.');return s;};
const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const euros=(c:number)=>(c/100).toFixed(2);
export function createDetailedProposal(rows:Proposal[],travel:Travel,input:{id:string;tripId:string;title:string;lines:LineInput[];previousId?:string}):Proposal[]{
 if(!input.lines.length||input.lines.length>50)throw Error('Add 1–50 proposal lines.');
 const ids=new Set<string>();
 const lines:ProposalLine[]=input.lines.map(l=>{if(!l.id||ids.has(l.id)||!Number.isInteger(l.quantity)||l.quantity<1||l.quantity>999)throw Error('Invalid line quantity or ID.');ids.add(l.id);return {id:l.id,description:text(l.description),quantity:l.quantity,unitCents:euroCents(l.unit)};});
 const amount=lines.reduce((n,l)=>n+l.quantity*l.unitCents,0);
 if(!Number.isSafeInteger(amount)||amount<=0||amount>999999999)throw Error('Invalid proposal total.');
 const previous=input.previousId?rows.find(p=>p.id===input.previousId):undefined;
 if(input.previousId&&(!previous||previous.tripId!==input.tripId||previous.supersededBy||travel.bookings.some(b=>b.proposalId===previous.id)))throw Error('Only a current unbooked proposal can be revised.');
 const next=addProposal(rows,travel.trips.map(t=>t.id),{id:input.id,tripId:input.tripId,title:input.title,amount:euros(amount)});
 return next.map(p=>p.id===input.id?{...p,lines,revision:(previous?.revision??(previous?1:0))+1,...(previous?{supersedes:previous.id,offerGroupId:previous.offerGroupId,optionLabel:previous.optionLabel,validUntil:previous.validUntil,inclusions:previous.inclusions,exclusions:previous.exclusions}:{})}:p.id===previous?.id?{...p,supersededBy:input.id}:p);
}
export function convertProposal(travel:Travel,rows:Proposal[],workspace:Workspace,input:{id:string;proposalId:string;supplierId:string;reference:string;deposit:string;depositDue:string;balanceDue:string;accepted:boolean;acceptedAt:string;linkedSupplierId?:string}):Travel{
 const p=rows.find(p=>p.id===input.proposalId),trip=travel.trips.find(t=>t.id===p?.tripId);
 if(!p||!trip||p.status!=='approved'||p.supersededBy||!input.accepted||!Number.isFinite(Date.parse(input.acceptedAt)))throw Error('Current approved proposal and recorded acceptance required.');
 if(travel.bookings.some(b=>b.proposalId===p.id))throw Error('Proposal already converted.');
 if(p.offerGroupId&&travel.bookings.some(b=>rows.some(q=>q.id===b.proposalId&&q.offerGroupId===p.offerGroupId)))throw Error('An alternative in this offer has already been booked.');
 if(p.validUntil&&input.acceptedAt.slice(0,10)>p.validUntil)throw Error('Offer validity expired. Create a reviewed revision.');
 const s=workspace.suppliers.find(s=>s.id===input.supplierId&&s.kind==='supplier'&&s.eligibility!==false);
 if(!s||input.linkedSupplierId&&input.linkedSupplierId!==s.id)throw Error('Choose the proposal supplier or create a new quote.');
 const reference=text(input.reference,100);
 if(travel.bookings.some(b=>b.supplierId===s.id&&b.reference?.toLowerCase()===reference.toLowerCase()))throw Error('Duplicate supplier reference.');
 const depositCents=euroCents(input.deposit);
 if(p.amountCents<=0||depositCents>p.amountCents||!validDate(input.depositDue)||!validDate(input.balanceDue)||input.depositDue>input.balanceDue||input.balanceDue>trip.start)throw Error('Invalid payment schedule; due dates must be ordered and no later than departure.');
 const next=addBooking(travel,input.id,p.tripId,p.title,euros(p.amountCents),'0');
 return {...next,bookings:next.bookings.map(b=>b.id===input.id?{...b,proposalId:p.id,supplierId:s.id,supplierName:s.name,reference,schedule:{depositCents,depositDue:input.depositDue,balanceDue:input.balanceDue},acceptedAt:input.acceptedAt}:b)};
}
export function installments(b:Booking,today:string){
 if(!validDate(today))throw Error('Invalid reference date.');
 if(!b.schedule)return [];
 const s=b.schedule,depositPaid=Math.min(b.paid,s.depositCents);
 return [{label:'Deposit',due:s.depositDue,amount:s.depositCents,paid:depositPaid},{label:'Balance',due:s.balanceDue,amount:b.total-s.depositCents,paid:Math.max(0,b.paid-depositPaid)}].filter(x=>x.amount>0).map(x=>({...x,outstanding:x.amount-x.paid,status:x.paid>=x.amount?'paid':x.due<today?'overdue':'pending'}));
}
export function addTraveler(rows:Traveler[],travel:Travel,input:Traveler):Traveler[]{
 if(!input.id||rows.some(r=>r.id===input.id)||!travel.trips.some(t=>t.id===input.tripId)||!['adult','child','infant'].includes(input.type))throw Error('Invalid traveler.');
 return [...rows,{...input,firstName:text(input.firstName,100),lastName:text(input.lastName,100)}];
}

export function paymentCalendar(travel:Travel,today:string){
 if(!validDate(today))throw Error('Invalid reference date.');
 return travel.bookings.flatMap(b=>installments(b,today).map(r=>({...r,bookingId:b.id,tripId:b.tripId,title:b.title}))).sort((a,b)=>a.due.localeCompare(b.due));
}
export function paymentHistory(b:Booking){
 const entries=b.payments??[],logged=entries.reduce((n,p)=>n+p.amount,0);
 return {openingPaid:b.paid-logged,entries};
}
