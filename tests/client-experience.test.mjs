import test from 'node:test';import assert from 'node:assert/strict';import {seedShowcaseTravel} from '../src/travel.ts';import {saveGuide,createClientPacket as rawCreate,previewClientPacket,packetFingerprint,packetHtml,revokePacket} from '../src/client-experience.ts';
const reviewed=x=>{try{return packetFingerprint(previewClientPacket(x));}catch{return '';}};const createClientPacket=x=>rawCreate({...x,reviewedFingerprint:reviewed(x)});
const travel=seedShowcaseTravel(),guide=saveGuide([],travel,{id:'g',tripId:'t1',kind:'visit',title:'Example <script>',location:'Orlando',description:'Example recommendation',sourceUrl:'https://example.invalid/',checkedOn:'2026-12-03'});
const proposal={id:'p',tripId:'t1',title:'Approved example',amountCents:10000,status:'approved',internalCommission:999};
const input={travel,proposals:[proposal],guide,documents:[],existing:[],tripId:'t1',proposalIds:['p'],documentIds:[],includeItinerary:true,includeGuide:true,includePayments:false,approved:true,at:'2026-12-03T10:00:00Z'};
test('packet is a scoped approved snapshot without customer or commission data',()=>{const p=createClientPacket(input);assert.equal(p.proposal[0].total,10000);assert.equal(p.proposal[0].internalCommission,undefined);assert.equal(p.payments.length,0);assert.equal(p.guide.length,1);assert.equal(p.itinerary.length,1);assert.equal(p.customerId,undefined);assert.throws(()=>createClientPacket({...input,approved:false}));assert.throws(()=>createClientPacket({...input,tripId:'t2'}));const html=packetHtml(p);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);assert.throws(()=>packetHtml(revokePacket([p],'t1')[0]));});
test('unapproved and expired quotes cannot enter a packet',()=>{assert.throws(()=>createClientPacket({...input,proposals:[{...proposal,status:'draft'}]}));assert.throws(()=>createClientPacket({...input,proposals:[{...proposal,validUntil:'2026-12-01'}]}));assert.throws(()=>saveGuide([],travel,{...guide[0],sourceUrl:'javascript:alert(1)'}));});
test('PACK-01 publication needs the fingerprint of the reviewed preview; any later change asks for a new review',()=>{
 const draft=previewClientPacket(input),fp=packetFingerprint(draft);
 assert.equal(draft.publishedAt,'');
 const p=rawCreate({...input,reviewedFingerprint:fp});assert.equal(p.publishedAt,input.at);
 const {publishedAt:_a,...published}=p,{publishedAt:_b,...previewed}=draft;assert.deepEqual(published,previewed,'published snapshot equals the preview');
 assert.throws(()=>rawCreate({...input,includePayments:!input.includePayments,reviewedFingerprint:fp}),/Review the preview again/);
 assert.throws(()=>rawCreate({...input,approved:false,reviewedFingerprint:fp}),/review/);
 assert.equal(packetFingerprint(previewClientPacket({...input,at:'2026-12-04T09:00:00Z'})),fp,'time of preview alone does not invalidate the review');
});
test('PACK-01 once an option is booked, the options not chosen cannot be published',()=>{
 const a={...proposal,id:'oa',offerGroupId:'g',optionLabel:'A'},b={...proposal,id:'ob',offerGroupId:'g',optionLabel:'B'};
 const travel={...input.travel,bookings:[...input.travel.bookings,{id:'bk',tripId:proposal.tripId,title:'Booked A',total:10000,paid:0,proposalId:'oa'}]};
 assert.throws(()=>previewClientPacket({...input,travel,proposals:[a,b],proposalIds:['oa','ob']}),/only the booked option/);
 assert.throws(()=>previewClientPacket({...input,travel,proposals:[a,b],proposalIds:['ob']}),/only the booked option/);
 assert.equal(previewClientPacket({...input,travel,proposals:[a,b],proposalIds:['oa']}).proposal.length,1);
});
import {copyGuideTemplate,guideTemplates} from '../src/client-experience.ts';
test('PACK-02 template copies are independent, marked unverified and never change a reviewed pack',()=>{
 const tpl=guideTemplates[0];
 const rows=copyGuideTemplate([],travel,{templateId:tpl.id,tripId:'t1',id:'c1',copiedOn:'2026-12-03'});
 assert.equal(rows[0].verified,false);assert.equal(rows[0].template.id,tpl.id);assert.equal(rows[0].kind,tpl.kind);assert.equal(rows[0].checkedOn,tpl.checkedOn);
 assert.throws(()=>copyGuideTemplate(rows,travel,{templateId:tpl.id,tripId:'t1',id:'c2',copiedOn:'2026-12-03'}),/already copied/);
 assert.throws(()=>copyGuideTemplate([],travel,{templateId:'missing',tripId:'t1',id:'c3',copiedOn:'2026-12-03'}));
 const packet=createClientPacket({...input,guide:rows});
 assert.equal(packet.guide[0].unverified,true);assert.match(packetHtml(packet),/not verified for this trip/);
 const before=JSON.stringify(packet.guide);
 const edited=saveGuide(rows,travel,{...rows[0],description:'Edited after review',verified:true});
 assert.equal(JSON.stringify(packet.guide),before);assert.equal(tpl.description,guideTemplates[0].description);assert.notEqual(edited[0].description,tpl.description);
 assert.equal(previewClientPacket({...input,guide:edited}).guide[0].unverified,undefined);
});
