import {openModule} from './workspace-navigation.mjs';
import {test,expect} from '@playwright/test';
test('sales pipeline persists qualification and blocks unlinked proposal',async({page})=>{
 await page.goto('/');await openModule(page,'Sales pipeline');
 await page.getByLabel('Move Orlando',{exact:true}).selectOption('qualified');
 await expect(page.locator('.kanban-column').filter({has:page.getByRole('heading',{name:/Qualified/})}).getByRole('heading',{name:'Orlando',exact:true})).toBeVisible();
 await page.getByLabel('Move Orlando',{exact:true}).selectOption('proposal');
 await expect(page.getByText('Attach a matching proposal before advancing.')).toBeVisible();
 await page.reload();await openModule(page,'Sales pipeline');
 await expect(page.locator('.kanban-column').filter({has:page.getByRole('heading',{name:/Qualified/})}).getByRole('heading',{name:'Orlando',exact:true})).toBeVisible();
 await openModule(page,'Business intelligence');
 await expect(page.getByRole('heading',{name:'Business intelligence',exact:true})).toBeVisible();
 await expect(page.getByText('€12,250.00',{exact:true})).toBeVisible();
});

test('BI-01 each metric explains its scope and lists the records behind it',async({page})=>{
 await page.goto('/');
 await openModule(page,'Business intelligence');
 const proposals=page.getByLabel('Current proposal value',{exact:true});
 await expect(proposals).toContainText('each offer counted once');
 const bookings=page.getByLabel('Booking value',{exact:true});
 await bookings.getByText(/^Records behind this number/).click();
 await expect(bookings.getByRole('listitem').first()).toContainText('€');
 const collected=page.getByLabel('Collected from customers',{exact:true});
 await expect(collected).toContainText('This is not agency commission.');
 const commission=page.getByLabel('Confirmed agency commission',{exact:true});
 await expect(commission).toContainText('unknown');
 await expect(commission).toContainText('never estimated as zero');
 await expect(page.getByLabel('Won inquiries',{exact:true})).toContainText('archived');
});
