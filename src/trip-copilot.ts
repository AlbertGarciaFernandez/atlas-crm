import type {Travel} from './travel.ts';
import type {Workspace} from './demo-model.ts';
import {tripSourcingDefaults,type Lead} from './sales.ts';
import type {Proposal} from './documents.ts';
import type {Task} from './followup.ts';
import type {Service} from './services.ts';
import type {GuideEntry} from './client-experience.ts';
import type {TripDocument} from './trip-documents.ts';
import {findCandidates} from './supplier-agreements.ts';
import {suggestRate} from './rate-rules.ts';
import {deriveAlerts} from './alerts.ts';
import {draftMessage} from './followup.ts';
export type TripContext={travel:Travel;workspace:Workspace;leads:Lead[];proposals:Proposal[];tasks:Task[];services:Service[];guide:GuideEntry[];documents:TripDocument[]};
export type TripAction='review'|'suppliers'|'quote-check'|'guide-check'|'message';
export type TripAnswer={title:string;description:string;columns:string[];rows:string[][];source:string};
export function tripCopilot(ctx:TripContext,tripId:string,action:TripAction,input:{today:string;category?:string;query?:string;brand?:string;product?:string}):TripAnswer{
 const t=ctx.travel.trips.find(t=>t.id===tripId);if(!t)throw Error('Travel file not found.');
 const customer=ctx.travel.customers.find(c=>c.id===t.customerId);if(!customer)throw Error('Customer not found.');
 const q=ctx.proposals.filter(p=>p.tripId===tripId&&!p.supersededBy),b=ctx.travel.bookings.filter(b=>b.tripId===tripId),lead=ctx.leads.find(l=>l.tripId===tripId);
 const eur=(n:number)=>'EUR '+(n/100).toFixed(2);
 switch(action){
 case 'review':{
  const alerts=deriveAlerts(ctx.travel,ctx.services,ctx.tasks,input.today,30).filter(a=>a.tripId===tripId);
  return {title:'Travel file review',description:t.destination+' · '+t.start+' – '+t.end+' · '+eur(b.reduce((n,r)=>n+r.total-r.paid,0))+' recorded outstanding balance.',columns:['Attention item','Due','Priority'],rows:alerts.map(a=>[a.title,a.due,a.severity]),source:'Linked bookings, services and tasks; 30-day window'};
 }
 case 'suppliers':{
  const candidates=findCandidates(ctx.workspace.suppliers,input.category??'',input.query??'');
  if(!input.category&&!input.query?.trim())throw Error('Choose a product category or search term.');
  const rows=candidates.slice(0,30).map(s=>{const r=suggestRate(s,{market:'ES',brand:input.brand??'',product:input.product??'',bookingDate:input.today,travelDate:t.start});return [s.name,s.category,s.registration,r.rate?r.rate.gross+'% gross / '+r.rate.scope!.share+'% retained':r.status==='ambiguous'?'Conflicting rules':'No applicable verified rule'];});
  return {title:'Candidate suppliers',description:candidates.length+' local catalog matches. Check actual availability, quote and customer suitability; no reservation or automatic ranking.',columns:['Supplier','Category','Registration','Structured rate'],rows,source:'Local catalog and explicitly confirmed scoped rules'};
 }
 case 'quote-check':{
  const budget=lead?tripSourcingDefaults(lead).budgetCents:null;
  const rows=q.map(p=>[p.title,eur(p.amountCents),p.status,budget===null?'Budget not recorded':p.amountCents<=budget?'Within trip budget':'Over trip budget',p.validUntil??'No validity recorded']);
  return {title:'Proposal review',description:'Current alternatives only. Prices are recorded locally, not live quotes. Missing alternatives must be prepared from actual supplier offers.',columns:['Proposal','Total','Status','Budget','Validity'],rows,source:'Current proposals and linked inquiry'};
 }
 case 'guide-check':{
  const guide=ctx.guide.filter(g=>g.tripId===tripId),docs=ctx.documents.filter(d=>d.tripId===tripId);
  return {title:'Traveler pack readiness',description:'Review missing content before publishing. No fabricated travel recommendations.',columns:['Check','Status'],rows:[['Itinerary',String(ctx.travel.items.filter(i=>i.tripId===tripId).length)+' planned activities'],['Guide',guide.length+' entries; '+guide.filter(g=>!g.sourceUrl||!g.checkedOn).length+' without full source/date'],['Attachments',docs.length+' local files; review content before sharing'],['Approved proposals',String(q.filter(p=>p.status==='approved').length)]],source:'Selected travel file, guide and attachments'};
 }
 case 'message':{
  const message=draftMessage(ctx.travel,customer,{kind:'follow-up',tripId},ctx.proposals);
  return {title:message.subject,description:message.body,columns:[],rows:[],source:'Local customer language and trip; draft only, not sent'};
 }
 default:throw Error('Unsupported contextual tool.');
 }
}
