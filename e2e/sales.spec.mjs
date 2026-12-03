import {test,expect} from '@playwright/test';
test('sales pipeline persists qualification and blocks unlinked proposal',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Sales pipeline',exact:true}).click();
 await page.getByLabel('Move Orlando',{exact:true}).selectOption('qualified');
 await expect(page.locator('.kanban-column').filter({has:page.getByRole('heading',{name:/Qualified/})}).getByRole('heading',{name:'Orlando',exact:true})).toBeVisible();
 await page.getByLabel('Move Orlando',{exact:true}).selectOption('proposal');
 await expect(page.getByText('Attach a matching proposal before advancing.')).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'Sales pipeline',exact:true}).click();
 await expect(page.locator('.kanban-column').filter({has:page.getByRole('heading',{name:/Qualified/})}).getByRole('heading',{name:'Orlando',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Business intelligence',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Business intelligence',exact:true})).toBeVisible();
 await expect(page.getByText('€12,250.00',{exact:true})).toBeVisible();
});
