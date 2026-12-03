import test from 'node:test';import assert from 'node:assert/strict';import {seedShowcaseTravel,addItem,editItem,itineraryDays} from '../src/travel.ts';import {createClientPacket as rawCreate,previewClientPacket,packetFingerprint,packetHtml} from '../src/client-experience.ts';
const reviewed=x=>{try{return packetFingerprint(previewClientPacket(x));}catch{return '';}};const createClientPacket=x=>rawCreate({...x,reviewedFingerprint:reviewed(x)});
test('activity details sort by time and carry to reviewed client packet',()=>{let t=seedShowcaseTravel();t=addItem(t,'new','t1','2027-04-04','Example museum',{time:'09:15',location:'Example street',transport:'Train',notes:'Arrive early'});assert.equal(itineraryDays(t,'t1')[0].items[0].id,'new');assert.throws(()=>editItem(t,'t1','new','2027-04-04','Museum',{time:'25:00',location:'',transport:'',notes:''}));const p=createClientPacket({travel:t,proposals:[],guide:[],documents:[],existing:[],tripId:'t1',proposalIds:[],documentIds:[],includeItinerary:true,includeGuide:false,includePayments:false,approved:true,at:'2026-12-03T10:00:00Z'});assert.equal(p.itinerary[0].time,'09:15');assert.match(packetHtml(p),/Transport: Train/);assert.doesNotMatch(packetHtml(p),/\(planned\) · planned/);});
import {itemStatus,itineraryDays as daysOf,editItem as editIt,addItem as addIt,seedShowcaseTravel as seedT} from '../src/travel.ts';
const packetOf=createClientPacket;
test('TRIP-01 linked service of the same trip drives confirmed status; suggestions never look confirmed',()=>{
 let t=seedT();const services=[{id:'s1',tripId:'t1',status:'reserved'},{id:'s2',tripId:'t2',status:'confirmed'}];
 assert.throws(()=>addIt(t,'x','t1','2027-04-04','Park day',undefined,{serviceId:'s2',services}),/belong to this trip/);
 t=addIt(t,'x','t1','2027-04-04','Park day',undefined,{serviceId:'s1',services});
 t=addIt(t,'y','t1','2027-04-04','Maybe dinner',undefined,{suggested:true,services});
 const x=t.items.find(i=>i.id==='x'),y=t.items.find(i=>i.id==='y');
 assert.equal(itemStatus(x,services),'planned');assert.equal(itemStatus(x,[{id:'s1',status:'confirmed'}]),'confirmed');assert.equal(itemStatus(x,[{id:'s1',status:'cancelled'}]),'cancelled');
 assert.equal(itemStatus(y,[{id:'s1',status:'confirmed'}]),'suggested');
 const edited=editIt(t,'t1','x','2027-04-04','Park day',undefined,{serviceId:null,services});
 assert.equal(edited.items.find(i=>i.id==='x').serviceId,undefined,'an explicit empty link clears it');
 assert.equal(editIt(t,'t1','x','2027-04-04','Park day').items.find(i=>i.id==='x').serviceId,'s1','no link argument keeps it');
});
test('TRIP-01 order is stable for equal date and time, and internal notes never reach the packet',()=>{
 let t=seedT();const d={time:'10:00',location:'',transport:'',notes:'Bring hats',internalNote:'Supplier owes us a favour'};
 for(const id of ['a','b','c'])t=addIt(t,id,'t1','2027-04-05','Item '+id,d);
 const day=daysOf(t,'t1').find(x=>x.date==='2027-04-05');assert.deepEqual(day.items.map(i=>i.id),['a','b','c']);
 const p=packetOf({services:[],travel:t,proposals:[],guide:[],documents:[],existing:[],tripId:'t1',proposalIds:[],documentIds:[],includeItinerary:true,includeGuide:false,includePayments:false,approved:true,at:'2026-12-03T10:00:00Z'});
 assert.equal(JSON.stringify(p).includes('Supplier owes us a favour'),false);assert.equal(p.itinerary.find(i=>i.title==='Item a').notes,'Bring hats');
});
