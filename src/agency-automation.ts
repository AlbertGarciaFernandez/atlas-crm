import type {Travel} from './travel.ts';
import type {Lead} from './sales.ts';
import {isArchived} from './sales.ts';
import type {Task} from './followup.ts';
import {createTask} from './followup.ts';
import {deriveAlerts} from './alerts.ts';
import type {Service} from './services.ts';
import type {Communication} from './customers.ts';
import {profileOf} from './customers.ts';
export type Candidate={id:string;customerId:string;tripId:string|null;title:string;due:string;priority:'normal'|'high';reason:string};
const date=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function automationCandidates(travel:Travel,leads:Lead[],services:Service[],tasks:Task[],today:string,days:number):Candidate[]{
 if(!date(today)||!Number.isInteger(days)||days<0||days>90)throw Error('Invalid simulation window.');
 const rows:Candidate[]=[];
 for(const l of leads.filter(l=>l.stage==='new'&&!isArchived(l)&&l.receivedAt&&l.receivedAt.slice(0,10)<=today)){
  rows.push({id:'auto:inquiry:'+l.id,customerId:l.customerId,tripId:l.tripId,title:'Qualify '+l.destination,due:today,priority:'normal',reason:'New inquiry without qualification'});
 }
 for(const a of deriveAlerts(travel,services,[],today,days)){
  rows.push({id:'auto:'+a.id,customerId:a.customerId,tripId:a.tripId,title:a.title.slice(0,180),due:a.due,priority:a.severity,reason:a.kind==='payment'?'Outstanding installment':'Pending service confirmation'});
 }
 return rows.filter(r=>!tasks.some(t=>t.id===r.id)).sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
}
export function applyCandidates(travel:Travel,leads:Lead[],services:Service[],tasks:Task[],today:string,days:number,selected:Candidate[]){
 if(!selected.length||selected.length>100||new Set(selected.map(r=>r.id)).size!==selected.length)throw Error('Select 1–100 distinct actions.');
 const current=automationCandidates(travel,leads,services,tasks,today,days);
 let next=tasks;
 for(const r of selected){const fresh=current.find(x=>x.id===r.id);if(!fresh||JSON.stringify(fresh)!==JSON.stringify(r))throw Error('Review changed; simulate again.');const {reason,...task}=fresh;next=createTask(next,travel,task);}
 return next;
}
export function communicationTimeline(travel:Travel,rows:Communication[],query:string,channel:string){
 const q=query.trim().toLowerCase();
 return rows.filter(r=>(channel==='all'||r.channel===channel)&&[travel.customers.find(c=>c.id===r.customerId)?.name,r.summary].join(' ').toLowerCase().includes(q)).sort((a,b)=>b.at.localeCompare(a.at));
}
export function campaignAudience(travel:Travel,language:string){
 // Consent is a local recorded flag, not proof of legal consent or a deliverability check.
 return travel.customers.filter(c=>{const p=profileOf(c);return p.status==='active'&&p.newsletterConsent&&!!p.email&&(language==='all'||p.language===language);}).map(c=>({id:c.id,name:c.name,email:profileOf(c).email}));
}
export type CampaignDraft={id:string;title:string;subject:string;body:string;language:string;recipientIds:string[];createdAt:string};
export function createCampaignDraft(rows:CampaignDraft[],travel:Travel,input:CampaignDraft){
 if(!input.id||rows.some(r=>r.id===input.id)||!input.title.trim()||input.title.length>180||!input.subject.trim()||input.subject.length>250||!input.body.trim()||input.body.length>4000||!Number.isFinite(Date.parse(input.createdAt))||!input.recipientIds.length||new Set(input.recipientIds).size!==input.recipientIds.length)throw Error('Invalid campaign draft.');
 const allowed=new Set(campaignAudience(travel,input.language).map(c=>c.id));
 if(input.recipientIds.some(id=>!allowed.has(id)))throw Error('Recipient is no longer eligible. Review consent and audience.');
 return [...rows,{...input,recipientIds:[...input.recipientIds]}];
}
