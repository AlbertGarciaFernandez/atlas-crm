import type {Travel} from './travel.ts';
import {euroCents} from './documents.ts';
export type EstimateLink={proposalId:string;supplierId:string;netCents:string|null};
export type CommissionRecord={bookingId:string;confirmedCents:number;confirmedAt:string;evidence:string;receipts:{reference:string;amountCents:number;at:string}[]};
export function commissionRows(travel:Travel,links:EstimateLink[],ledger:CommissionRecord[]){
 return travel.bookings.filter(b=>b.proposalId&&b.supplierId).map(b=>{
  const link=links.find(l=>l.proposalId===b.proposalId&&l.supplierId===b.supplierId),entry=ledger.find(l=>l.bookingId===b.id);
  const raw=link?.netCents,estimate=raw!==null&&raw!==undefined&&/^\d+$/.test(raw)&&Number.isSafeInteger(Number(raw))?Number(raw):null;
  const received=entry?.receipts.reduce((n,r)=>n+r.amountCents,0)??0;
  return {bookingId:b.id,tripId:b.tripId,title:b.title,supplierName:b.supplierName??'Supplier not recorded',estimate,confirmed:entry?.confirmedCents??null,received,outstanding:entry?entry.confirmedCents-received:null,entry};
 });
}
export function confirmCommission(travel:Travel,ledger:CommissionRecord[],input:{bookingId:string;amount:string;evidence:string;at:string}):CommissionRecord[]{
 const b=travel.bookings.find(b=>b.id===input.bookingId&&b.proposalId&&b.supplierId),evidence=input.evidence.trim();
 if(!b||!evidence||evidence.length>500||!Number.isFinite(Date.parse(input.at)))throw Error('Record a linked booking and supplier evidence.');
 const cents=euroCents(input.amount),old=ledger.find(l=>l.bookingId===b.id);
 if(old?.receipts.length)throw Error('Commission already has receipts; adjustments require reconciliation.');
 if(cents>b.total)throw Error('Commission exceeds recorded booking value.');
 return [...ledger.filter(l=>l.bookingId!==b.id),{bookingId:b.id,confirmedCents:cents,confirmedAt:input.at,evidence,receipts:[]}];
}
export function recordCommissionReceipt(ledger:CommissionRecord[],input:{bookingId:string;amount:string;reference:string;at:string}):CommissionRecord[]{
 const entry=ledger.find(l=>l.bookingId===input.bookingId),reference=input.reference.trim(),amountCents=euroCents(input.amount);
 if(!entry||!reference||reference.length>100||amountCents<=0||!Number.isFinite(Date.parse(input.at)))throw Error('Enter a positive receipt for a confirmed commission.');
 const previous=ledger.flatMap(l=>l.receipts.map(r=>({...r,bookingId:l.bookingId}))).find(r=>r.reference===reference);
 if(previous){if(previous.bookingId===input.bookingId&&previous.amountCents===amountCents)return ledger;throw Error('Commission receipt reference already used.');}
 if(entry.receipts.reduce((n,r)=>n+r.amountCents,0)+amountCents>entry.confirmedCents)throw Error('Commission receipt exceeds confirmed balance.');
 return ledger.map(l=>l.bookingId===input.bookingId?{...l,receipts:[...l.receipts,{reference,amountCents,at:input.at}]}:l);
}
