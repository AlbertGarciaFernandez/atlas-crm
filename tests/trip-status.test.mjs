// TASS-03 · derived trip status and trip file filters.
import test from 'node:test';
import assert from 'node:assert/strict';
import {tripStatus,tripFiles,tripHeader} from '../src/trip-status.ts';
import {generateScenario} from '../src/scenarios.ts';
import {deriveAlerts} from '../src/alerts.ts';

const travel={customers:[{id:'c1',name:'Ana'},{id:'c2',name:'Ben'}],trips:[
 {id:'t1',customerId:'c1',destination:'Orlando',start:'2027-04-01',end:'2027-04-10'},
 {id:'t2',customerId:'c2',destination:'Iceland',start:'2027-01-05',end:'2027-01-12'},
 {id:'t3',customerId:'c1',destination:'Rome',start:'2026-11-01',end:'2026-11-05'},
 {id:'t4',customerId:'c2',destination:'Cruise',start:'2027-06-01',end:'2027-06-08'}],
 bookings:[{id:'b1',tripId:'t1',title:'x',total:100000,paid:40000},{id:'b2',tripId:'t2',title:'y',total:5000,paid:5000},{id:'b3',tripId:'t3',title:'z',total:1,paid:1}],items:[]};
const services=[{tripId:'t4',status:'cancelled'},{tripId:'t4',status:'cancelled'},{tripId:'t1',status:'confirmed'}];

test('status follows bookings and local dates, with the reason',()=>{
 const at=(id,today)=>tripStatus(travel.trips.find(t=>t.id===id),travel,services,today);
 assert.equal(at('t1','2027-03-31').status,'upcoming');
 assert.equal(at('t1','2027-04-01').status,'traveling');
 assert.equal(at('t1','2027-04-10').status,'traveling');
 assert.equal(at('t1','2027-04-11').status,'completed');
 assert.match(at('t1','2027-03-31').reason,/1 booking\(s\); departs 2027-04-01/);
 assert.deepEqual(at('t4','2027-01-01'),{status:'cancelled',reason:'All 2 service(s) are cancelled.'});
 const quoting={...travel,bookings:[]};
 assert.equal(tripStatus(travel.trips[0],quoting,[],'2027-01-01').status,'quoting');
});
test('trip files filter by status, customer and text, sorted by departure',()=>{
 const all=tripFiles(travel,services,'2027-01-06');
 assert.deepEqual(all.map(f=>[f.trip.id,f.status]),[['t3','completed'],['t2','traveling'],['t1','upcoming'],['t4','cancelled']]);
 assert.equal(all.find(f=>f.trip.id==='t1').outstandingCents,60000);
 assert.deepEqual(tripFiles(travel,services,'2027-01-06',{status:'upcoming',customerId:'',query:''}).map(f=>f.trip.id),['t1']);
 assert.deepEqual(tripFiles(travel,services,'2027-01-06',{status:'all',customerId:'c2',query:''}).map(f=>f.trip.id),['t2','t4']);
 assert.deepEqual(tripFiles(travel,services,'2027-01-06',{status:'all',customerId:'',query:'ana'}).map(f=>f.trip.id),['t3','t1']);
});

// MOD-03 · travel file header
test('the file header agrees with the trip list and the shared alerts', () => {
  const R = '2026-12-04',
    s = generateScenario('full', {referenceDate: R}).snapshot,
    trip = (d) => s.travel.trips.find((t) => t.destination === d),
    head = (d) => tripHeader(trip(d), s.travel, s.services, s.tasks, R);
  const greek = head('Greek islands cruise');
  assert.equal(greek.status, 'upcoming');
  assert.ok(greek.outstandingCents > 0 && greek.outstandingCents < greek.totalCents);
  assert.equal(greek.nextAlert.kind, 'payment');
  assert.ok(greek.nextAlert.due < R, 'the overdue balance comes first');
  const paris = head('Disneyland Paris');
  assert.equal(paris.outstandingCents, 0);
  assert.equal(paris.paidCents, paris.totalCents);
  const mexico = head('Mexico & Caribbean');
  assert.equal(mexico.status, 'quoting');
  assert.equal(mexico.totalCents, 0);
  assert.equal(head('Lisbon and Porto').status, 'completed');
  for (const t of s.travel.trips) {
    const h = tripHeader(t, s.travel, s.services, s.tasks, R),
      list = tripFiles(s.travel, s.services, R).find((f) => f.trip.id === t.id);
    assert.equal(h.status, list.status, t.destination);
    assert.equal(h.outstandingCents, list.outstandingCents, t.destination);
    assert.equal(
      h.alertCount,
      deriveAlerts(s.travel, s.services, s.tasks, R).filter((a) => a.tripId === t.id).length,
    );
  }
});
