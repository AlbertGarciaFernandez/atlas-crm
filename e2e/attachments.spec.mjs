import {test,expect} from '@playwright/test';
test('trip attachments persist and are scoped to one travel file',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Documents',exact:true}).click();
 await page.getByLabel('Document title',{exact:true}).fill('Example voucher');
 await page.getByLabel('Document category').selectOption('voucher');
 await page.getByLabel('Document attachment').setInputFiles({name:'voucher.txt',mimeType:'text/plain',buffer:Buffer.from('Example voucher only')});
 await page.getByRole('button',{name:'Attach document'}).click();
 await expect(page.getByRole('button',{name:'Download Example voucher'})).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Documents',exact:true}).click();
 await expect(page.getByRole('button',{name:'Download Example voucher'})).toBeVisible();
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download Example voucher'}).click();expect((await download).suggestedFilename()).toBe('voucher.txt');
 await page.getByLabel('Trip',{exact:true}).selectOption('t2');
 await page.getByRole('tab',{name:'Documents',exact:true}).click();
 await expect(page.getByRole('button',{name:'Download Example voucher'})).toHaveCount(0);
});

test('DOC-01 a trip attachment confirms a reserved service only after review of that file and service',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Reservations & payments',exact:true}).click();
 const date=await page.getByLabel('Service date',{exact:true}).getAttribute('min');
 await page.getByLabel('Service title',{exact:true}).fill('Example hotel stay');
 await page.getByLabel('Confirmation deadline',{exact:true}).fill(date);
 await page.getByLabel('Service booking',{exact:true}).selectOption('b1');
 await page.getByRole('button',{name:'Add service record'}).click();
 const service=page.locator('.reservation-record').filter({has:page.getByRole('heading',{name:'Example hotel stay',exact:true})});
 await service.getByRole('combobox',{name:'Service status',exact:true}).selectOption('reserved');
 await service.getByRole('button',{name:'Save service status'}).click();
 await expect(service.getByText('Persisted status: reserved',{exact:true})).toBeVisible();
 const paidBefore=await page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('atlas-crm-demo-v1');r.onsuccess=()=>{const db=r.result,g=db.transaction('workspace').objectStore('workspace').get('current');g.onsuccess=()=>{db.close();resolve(JSON.stringify(g.result.travel.bookings));};};}));

 await page.getByRole('tab',{name:'Documents',exact:true}).click();
 const attach=async(title,text)=>{
  await page.getByLabel('Document title',{exact:true}).fill(title);
  await page.getByLabel('Document category').selectOption('confirmation');
  await page.getByLabel('Document attachment').setInputFiles({name:title+'.txt',mimeType:'text/plain',buffer:Buffer.from(text)});
  await page.getByRole('button',{name:'Attach document'}).click();
  await expect(page.getByRole('button',{name:'Download '+title})).toBeVisible();
 };
 await attach('Ambiguous voucher',`Service: Example hotel stay\nDate: ${date}\nReference: DEMO-A\nReference: DEMO-B`);
 await page.getByRole('button',{name:'Review Ambiguous voucher as confirmation'}).click();
 const values=page.getByRole('table',{name:'Extracted values'});
 await expect(values.getByRole('row').filter({hasText:'Reference'})).toContainText('conflict');
 await page.getByLabel('Service to confirm').selectOption({label:`Example hotel stay · ${date}`});
 await page.getByLabel(/I checked these values/).check();
 await page.getByRole('button',{name:'Confirm service from attachment'}).click();
 await expect(page.getByRole('alert')).toContainText('unambiguous');
 await page.getByRole('button',{name:'Close review'}).click();

 await attach('Hotel confirmation',`Service: Example hotel stay\nDate: ${date}\nReference: DEMO-HOTEL-77`);
 await page.getByRole('button',{name:'Review Hotel confirmation as confirmation'}).click();
 await expect(values.getByRole('row').filter({hasText:'Reference'})).toContainText('line 3: Reference: DEMO-HOTEL-77');
 const confirm=page.getByRole('button',{name:'Confirm service from attachment'});
 await expect(confirm).toBeDisabled();
 await page.getByLabel('Service to confirm').selectOption({label:`Example hotel stay · ${date}`});
 await expect(confirm).toBeDisabled();
 await page.getByLabel(/I checked these values/).check();
 await confirm.click();
 await expect(page.getByText(/Reviewed confirmation recorded from this attachment/)).toBeVisible();

 await page.reload();await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Reservations & payments',exact:true}).click();
 await expect(service.getByText('Persisted status: confirmed',{exact:true})).toBeVisible();
 await service.getByText('Reviewed confirmation evidence').click();
 await expect(service.getByText('Line 3: Reference: DEMO-HOTEL-77')).toBeVisible();
 const stored=await page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('atlas-crm-demo-v1');r.onsuccess=()=>{const db=r.result,g=db.transaction('workspace').objectStore('workspace').get('current');g.onsuccess=()=>{db.close();const w=g.result,s=w.services.find(x=>x.title==='Example hotel stay');resolve({bookings:JSON.stringify(w.travel.bookings),source:s.confirmationEvidence.source,doc:w.tripDocuments.find(d=>d.title==='Hotel confirmation').id});};};}));
 expect(stored.bookings).toBe(paidBefore);
 expect(stored.source.documentId).toBe(stored.doc);
 expect(stored.source.fingerprint).toMatch(/^[0-9a-f]{64}$/);
});
