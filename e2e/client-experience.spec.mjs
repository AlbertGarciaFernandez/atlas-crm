import {test,expect} from '@playwright/test';
test('guide and reviewed snapshot persist and revoke locally',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Destination guide',exact:true}).click();
 await page.getByLabel('Guide title',{exact:true}).fill('Example walking tour');
 await page.getByLabel('Travel recommendation',{exact:true}).fill('Fictional recommendation');
 await page.getByRole('button',{name:'Add guide entry',exact:true}).click();
 await page.getByRole('tab',{name:'Client pack',exact:true}).click();
 await page.getByLabel('I reviewed the selected content and attachments for customer-facing use').check();
 await page.getByRole('button',{name:'Publish local snapshot'}).click();
 await expect(page.getByRole('heading',{name:'Example walking tour',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Traveler portal',exact:true}).click();
 await page.getByRole('button',{name:'Show approved local snapshot'}).click();
 await expect(page.getByRole('heading',{name:'Example walking tour',exact:true})).toBeVisible();
 const download=page.waitForEvent('download');await page.getByRole('button',{name:/Download branded travel pack/}).click();expect((await download).suggestedFilename()).toBe('atlas-travel-pack-v1.html');
 const pdfDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Download travel pack PDF',exact:true}).click();expect((await pdfDownload).suggestedFilename()).toBe('atlas-travel-pack-v1.pdf');
 await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();await page.getByRole('tab',{name:'Client pack',exact:true}).click();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Revoke local snapshot'}).click();await expect(page.getByText('Local snapshot revoked. Create a new reviewed version to show it again.')).toBeVisible();
});
