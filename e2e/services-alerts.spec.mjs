import {test,expect} from '@playwright/test';
test('service confirmation clears the derived alert',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Reservations & payments',exact:true}).click();
 await page.getByLabel('Service title',{exact:true}).fill('Demo hotel voucher');await page.getByLabel('Confirmation deadline',{exact:true}).fill('2026-01-01');await page.getByLabel('Service booking',{exact:true}).selectOption('b1');await page.getByRole('button',{name:'Add service record'}).click();
 const service=page.locator('.reservation-record').filter({has:page.getByRole('heading',{name:'Demo hotel voucher',exact:true})});
 await expect(service).toBeVisible();await page.getByRole('button',{name:'Alerts & deadlines',exact:true}).click();await expect(page.getByText('Confirm Demo hotel voucher',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Open source',exact:true}).click();
 await page.getByRole('tab',{name:'Reservations & payments',exact:true}).click();
 await service.getByLabel('Service status').selectOption('reserved');await service.getByRole('button',{name:'Save service status'}).click();await expect(service.getByLabel('Service status')).toHaveValue('reserved');
 await service.getByLabel('Service confirmation').fill('EXAMPLE-001');await service.getByLabel('Service status').selectOption('confirmed');await service.getByRole('button',{name:'Save service status'}).click();await expect(service.getByLabel('Service status')).toHaveValue('confirmed');
 await page.getByRole('button',{name:'Alerts & deadlines',exact:true}).click();await expect(page.getByText('Confirm Demo hotel voucher',{exact:true})).toHaveCount(0);
});
