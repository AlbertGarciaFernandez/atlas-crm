import type {Travel} from './travel.ts';
export const serviceKinds=['flight','hotel','cruise','park-ticket','transfer','insurance','activity','other'] as const;
export type ServiceKind=typeof serviceKinds[number];
export type ServiceStatus='planned'|'reserved'|'confirmed'|'issued'|'cancelled';
export type Service={confirmationEvidence?:{reviewedAt:string;reference:string;lines:{line:number;excerpt:string}[]};id:string;tripId:string;kind:ServiceKind;title:string;date:string;deadline:string;bookingId:string|null;status:ServiceStatus;reference:string;notes:string};
const transitions:Record<ServiceStatus,ServiceStatus[]>={planned:['reserved','cancelled'],reserved:['confirmed','cancelled'],confirmed:['issued','cancelled'],issued:['cancelled'],cancelled:[]};
const date=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const clean=(v:string,max:number,req=false)=>{const s=v.trim();if(s.length>max||req&&!s)throw Error('Missing or invalid service field.');return s;};
export function createService(rows:Service[],travel:Travel,input:Omit<Service,'status'>):Service[]{
 const trip=travel.trips.find(t=>t.id===input.tripId);
 if(!trip||!input.id||rows.some(r=>r.id===input.id)||!serviceKinds.includes(input.kind)||!date(input.date)||input.date<trip.start||input.date>trip.end||!date(input.deadline)||input.deadline>input.date)throw Error('Invalid service dates or trip.');
 if(input.bookingId&&!travel.bookings.some(b=>b.id===input.bookingId&&b.tripId===trip.id))throw Error('Booking must belong to this trip.');
 return [...rows,{...input,title:clean(input.title,180,true),reference:clean(input.reference,100),notes:clean(input.notes,2000),status:'planned'}];
}
export function serviceNext(status:ServiceStatus){return [...transitions[status]];}
export function updateService(rows:Service[],travel:Travel,id:string,input:{bookingId:string|null;reference:string;status:ServiceStatus}):Service[]{
 const s=rows.find(r=>r.id===id);
 if(!s||!(input.status===s.status||transitions[s.status].includes(input.status)))throw Error('Invalid service transition.');
 const reference=clean(input.reference,100);
 if(input.bookingId&&!travel.bookings.some(b=>b.id===input.bookingId&&b.tripId===s.tripId))throw Error('Booking must belong to this trip.');
 if(['reserved','confirmed','issued'].includes(input.status)&&!input.bookingId)throw Error('Link a recorded booking first.');
 if(['confirmed','issued'].includes(input.status)&&!reference)throw Error('Confirmation reference required.');
 return rows.map(r=>r.id===id?{...r,...input,reference}:r);
}
