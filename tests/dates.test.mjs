import test from 'node:test';import assert from 'node:assert/strict';import {localDate,addDays} from '../src/dates.ts';
import {deriveAlerts} from '../src/alerts.ts';import {seedShowcaseTravel} from '../src/travel.ts';import {createTask,completeTask} from '../src/followup.ts';
test('AUTO-01 local calendar day, not the UTC slice of a timestamp',()=>{
 assert.equal(localDate(new Date(2027,3,1,0,30)),'2027-04-01');assert.equal(localDate(new Date(2027,2,31,23,59)),'2027-03-31');
 assert.equal(addDays('2027-03-31',1),'2027-04-01');assert.equal(addDays('2027-03-28',1),'2027-03-29','DST change is a calendar day');assert.throws(()=>addDays('2027-02-30',1));
});
test('AUTO-01 a task alert follows the reference date and resolves only when the task is completed',()=>{
 const t=seedShowcaseTravel(),c=t.trips.find(x=>x.id==='t1').customerId;
 let tasks=createTask([],t,{id:'k',customerId:c,tripId:'t1',title:'Call family',due:'2027-04-02',priority:'normal'});
 const on=d=>deriveAlerts(t,[],tasks,d,0).filter(a=>a.kind==='task');
 assert.equal(on('2027-04-01').length,0,'not yet due on the day before (window 0)');assert.equal(on('2027-04-02').length,1);assert.equal(on('2027-04-03')[0].severity,'high','overdue becomes high');
 tasks=completeTask(tasks,'k',true,'2027-04-02T09:00:00Z');assert.equal(on('2027-04-03').length,0);
});
