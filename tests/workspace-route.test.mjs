import assert from 'node:assert/strict';
import test from 'node:test';
import {eventRoute,parseRoute,routeHash} from '../react-ui/app/route.ts';

test('workspace routes round-trip module, trip panel and exact payment source',()=>{
 const route={module:'trips',entityId:'t1',panel:'reservations',source:{kind:'payment',id:'b1',installment:'balance-2'}};
 assert.deepEqual(parseRoute(routeHash(route)),route);
 assert.deepEqual(parseRoute('#/portal/t1'),{module:'portal',entityId:'t1'});
 assert.deepEqual(parseRoute('#/inquiries'),{module:'inquiries'});
});

test('workspace routes reject arbitrary strings and mismatched source types',()=>{
 for(const hash of ['#/trips/guest@example.invalid/overview','#/trips/t1/quotes/service/opaque','#/trips/t1/reservations/payment/b1/guest@example.invalid'])assert.equal(parseRoute(hash),null);
 assert.equal(routeHash({module:'trips',entityId:'guest@example.invalid',panel:'overview'}),'#/trips');
});

test('calendar payment destinations use record identifiers rather than display text',()=>{
 const route=eventRoute({kind:'payment',tripId:'t1',id:'pay:b1:Balance 2',title:'Private customer label'});
 assert.equal(routeHash(route),'#/trips/t1/reservations/payment/b1/balance-2');
});

test('automated task destinations retain only recognized record identifiers',()=>{
 const id='12345678-1234-1234-1234-123456789abc';
 for(const key of [`auto:service:${id}`,`auto:inquiry:${id}`,'auto:payment:b1:Balance 2']){
  const route=eventRoute({kind:'task',tripId:'t1',id:'task:'+key});
  assert.deepEqual(parseRoute(routeHash(route)),route);
 }
 assert.equal(parseRoute('#/tasks/task/auto:inquiry:guest@example.invalid'),null);
});
test('sample trip ids are routable like seeded ones',()=>{
 const h=routeHash({module:'trips',entityId:'sample-t-navarro',panel:'itinerary'});
 assert.equal(h,'#/trips/sample-t-navarro/itinerary');assert.deepEqual(parseRoute(h),{module:'trips',entityId:'sample-t-navarro',panel:'itinerary'});
 assert.equal(parseRoute('#/trips/sample-t-../x'),null);
});
