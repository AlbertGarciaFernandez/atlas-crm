import test from 'node:test';
import assert from 'node:assert/strict';
import {seedShowcaseTravel,editItem,removeItem,itineraryDays,travelerView} from '../src/travel.ts';
test('itinerary days are scoped and correctly numbered',()=>{const t=seedShowcaseTravel(),d=itineraryDays(t,'t2');assert.deepEqual(d.map(x=>x.dayNumber),[2,7,9]);assert.equal(d.flatMap(x=>x.items).length,3);});
test('editing preserves trip scope and validates dates',()=>{const t=seedShowcaseTravel();assert.throws(()=>editItem(t,'t1','i2','2027-04-04','Wrong trip'));assert.throws(()=>editItem(t,'t2','i2','2027-05-30','Outside'));const next=editItem(t,'t2','i2','2027-05-12','Updated visit');assert.equal(travelerView(next,'t2').items[0].title,'Updated visit');assert.equal(t.items.find(i=>i.id==='i2').title,'Tokyo neighborhood discovery (planned)');});
test('remove only selected trip item and preserve other trips',()=>{const t=seedShowcaseTravel();assert.throws(()=>removeItem(t,'t1','i2'));const next=removeItem(t,'t2','i2');assert.equal(itineraryDays(next,'t2').length,2);assert.deepEqual(travelerView(next,'t1'),travelerView(t,'t1'));});
