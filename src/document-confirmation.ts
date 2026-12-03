import {inspectDocument} from './documents.ts';
import {needsReview,updateService,type Service} from './services.ts';
import type {Travel} from './travel.ts';
const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase();
export function applyDocumentConfirmation(rows:Service[],travel:Travel,input:{text:string;serviceId:string;reviewed:boolean;reviewedAt:string}){
 if(input.reviewed!==true||!Number.isFinite(Date.parse(input.reviewedAt)))throw Error('Explicit confirmation review is required.');
 const s=rows.find(s=>s.id===input.serviceId),r=inspectDocument(input.text);
 // A confirmed service whose evidence was superseded can be reviewed again with a new document.
 if(!s||!(s.status==='reserved'||needsReview(s))||!s.bookingId||!r.reference.value||!r.title.value||!r.date.value)throw Error('Choose a reserved service with linked booking and unambiguous title, date and reference.');
 if(norm(s.title)!==norm(r.title.value)||s.date!==r.date.value)throw Error('Reviewed document title or date does not match the selected service.');
 if(s.reference&&s.reference!==r.reference.value)throw Error('Existing reference differs; review manually.');
 const b=travel.bookings.find(b=>b.id===s.bookingId&&b.tripId===s.tripId);
 if(!b)throw Error('Service booking is missing.');
 if(r.supplier.issue==='conflict'||r.supplier.issue==='invalid'||(r.supplier.value&&(!b.supplierName||norm(b.supplierName)!==norm(r.supplier.value))))throw Error('Supplier evidence does not match the recorded booking.');
 const updated=updateService(rows,travel,s.id,{bookingId:s.bookingId,reference:r.reference.value,status:s.status==='reserved'?'confirmed':s.status,at:input.reviewedAt});
 const lines=[...r.title.evidence,...r.date.evidence,...r.reference.evidence,...r.supplier.evidence].map(e=>({line:e.line,excerpt:e.excerpt}));
 return updated.map(x=>x.id===s.id?{...x,confirmationEvidence:{reviewedAt:input.reviewedAt,reference:r.reference.value!,lines}}:x);
}
