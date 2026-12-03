import type {Companion} from '../src/companions.ts';
import type {CampaignDraft} from '../src/agency-automation.ts';
import type {GuideEntry,ClientPacket} from '../src/client-experience.ts';
import type {CommissionRecord} from '../src/commission-ledger.ts';
import type {Service} from '../src/services.ts';
import type {AlertReceipt} from '../src/alerts.ts';
import type {TripDocument} from '../src/trip-documents.ts';
import type {Task} from '../src/followup.ts';
import type {Traveler} from '../src/reservations.ts';
import type {Communication} from '../src/customers.ts';
import type {Lead} from '../src/sales.ts';
import type {Workspace} from '../src/demo-model.ts';
import {seedWorkspace} from '../src/demo-model.ts';
import {seedShowcaseTravel as seedTravel,type Travel} from '../src/travel.ts';
import type {Rule,RuleRun,applyCommercial} from '../src/commercial.ts';
import type {Proposal} from '../src/documents.ts';
export type AppWorkspace=Workspace & {travel?:Travel;travelers?:Traveler[];companions?:Companion[];tasks?:Task[];campaignDrafts?:CampaignDraft[];guideEntries?:GuideEntry[];clientPackets?:ClientPacket[];commissionLedger?:CommissionRecord[];services?:Service[];alertReceipts?:AlertReceipt[];tripDocuments?:TripDocument[];leads?:Lead[];communications?:Communication[];sourcingEvidence?:{proposalId:string;rateLabel:string;status:string;sourceIds:string[];warnings:string[];terms?:import('../src/sourcing.ts').SourcingRow['terms']}[];proposals?:Proposal[]; commercialLinks?:ReturnType<typeof applyCommercial>['commercialLinks'];rules?:Rule[];ruleHistory?:RuleRun[]};
export function initialWorkspace():AppWorkspace{return {...seedWorkspace(),travel:seedTravel()};}
export function normalizeWorkspace(raw:unknown):AppWorkspace{
 if(raw===null||raw===undefined)return initialWorkspace();
 if(typeof raw!=='object'||!('version' in raw)||raw.version!==1||!('suppliers' in raw)||!Array.isArray(raw.suppliers))throw Error('Unsupported local workspace. Use the existing demo to reset or contact support.');
 return raw as AppWorkspace;
}
export function travelOf(state:AppWorkspace){return state.travel??seedTravel();}
