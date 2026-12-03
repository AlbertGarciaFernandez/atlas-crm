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
