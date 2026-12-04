// REL-02 · delivery part of the demo script: a reviewed client pack from an approved sample quote
// and a guide template, downloaded as PDF, still linked after reload. Nothing is published online.
import {test,expect} from '@playwright/test';
import {loadSampleData,openTrip} from './demo-fixtures.mjs';
import {readStoredWorkspace} from './workspace-db.mjs';
test('delivery: reviewed client pack with approved quote, itinerary and guide copy survives reload',async({page})=>{
 await loadSampleData(page);
 await openTrip(page,'sample-t-lindqvist','Destination guide');
 await page.getByText(/^Guide templates \(/).click();
 await page.getByLabel('Template Dining reservations').getByRole('button',{name:'Copy into this trip'}).click();
 await page.getByRole('tab',{name:'Client pack',exact:true}).click();
 await page.getByRole('checkbox',{name:/Amalfi coast for four friends/}).check();
 await page.getByRole('button',{name:'Show publication preview'}).click();
 await page.getByLabel('I reviewed the selected content and attachments for customer-facing use').check();
 await page.getByRole('button',{name:'Publish local snapshot'}).click();
 const published=page.getByLabel('Published snapshot');
 await expect(published.getByRole('heading',{name:'Amalfi coast for four friends',exact:true})).toBeVisible();
 await expect(published.getByRole('heading',{name:'Private boat day to Capri',exact:true})).toBeVisible();
 await expect(published.getByRole('heading',{name:'Booking restaurants in advance',exact:true})).toBeVisible();
 const pdf=page.waitForEvent('download');await published.getByRole('button',{name:'Download travel pack PDF',exact:true}).click();
 expect((await pdf).suggestedFilename()).toBe('atlas-travel-pack-v1.pdf');
 await page.reload();
 const ws=await readStoredWorkspace(page),packet=ws.clientPackets.find(p=>p.tripId==='sample-t-lindqvist');
 expect(packet.revoked).toBe(false);expect(packet.proposal.map(p=>p.title)).toEqual(['Amalfi coast for four friends']);
 expect(packet.guide[0].unverified).toBe(true);expect(packet.itinerary.length).toBe(4);
});
