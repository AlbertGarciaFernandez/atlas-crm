// REL-02 · operations part of the demo script: a sample customer's inquiry, quote, itinerary,
// contact and follow-up, all local. Deep coverage lives in each module's own spec.
import {test,expect} from '@playwright/test';
import {loadSampleData,openTrip} from './demo-fixtures.mjs';
import {readStoredWorkspace} from './workspace-db.mjs';
test('operations: inquiry, itinerary, quote, prepared contact and automation history for a sample family',async({page})=>{
 const external=[];page.on('request',r=>{const u=new URL(r.url());if(!['localhost','127.0.0.1'].includes(u.hostname)&&!['blob:','data:'].includes(u.protocol))external.push(r.url());});
 await loadSampleData(page);
 await page.getByRole('button',{name:'Sales pipeline',exact:true}).click();
 await expect(page.locator('.kanban-column').filter({has:page.getByRole('heading',{name:/Proposal/})}).getByRole('heading',{name:'Costa Rica · Arenal & Manuel Antonio',exact:true})).toBeVisible();
 await openTrip(page,'sample-t-navarro','Itinerary');
 await expect(page.getByText('Arenal hanging bridges walk').first()).toBeVisible();
 await page.getByRole('tab',{name:'Quotes',exact:true}).click();
 await expect(page.getByText('Costa Rica family adventure').first()).toBeVisible();
 await page.getByRole('button',{name:'Customers',exact:true}).click();await page.getByRole('button',{name:'Navarro Family (sample)',exact:true}).click();
 await page.getByRole('tab',{name:'Activity',exact:true}).click();
 await page.getByLabel('Channel',{exact:true}).selectOption('email');await page.getByLabel('Related trip (optional)').selectOption('sample-t-navarro');
 await page.getByLabel('Subject',{exact:true}).fill('Your Costa Rica proposal');await page.getByLabel('Summary',{exact:true}).fill('Proposal ready for review');
 await page.getByRole('button',{name:'Prepare draft'}).click();
 await expect(page.locator('.customer-trip').filter({hasText:'Your Costa Rica proposal'})).toContainText('Prepared, not sent');
 await page.getByRole('button',{name:'Agency automation',exact:true}).click();await page.getByLabel('Look ahead days').fill('90');
 await page.getByRole('button',{name:'Preview agency actions'}).click();
 await expect(page.getByLabel('Automation history')).toContainText('External messages sent: 0');
 await page.reload();
 const ws=await readStoredWorkspace(page);
 const comm=ws.communications.find(c=>c.subject==='Your Costa Rica proposal');
 expect(comm).toMatchObject({customerId:'sample-c-navarro',tripId:'sample-t-navarro',state:'prepared'});
 expect(ws.leads.find(l=>l.id==='sample-l-navarro')).toMatchObject({stage:'proposal',proposalId:'sample-q-navarro'});
 expect(external).toEqual([]);
});
