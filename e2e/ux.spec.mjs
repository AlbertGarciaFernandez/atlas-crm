import {test,expect} from '@playwright/test';
test('quick jump opens modules and supports Escape',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:/Find a module/}).click();
 await expect(page.getByRole('dialog',{name:'Go to a module'})).toBeVisible();
 await page.getByLabel('Search modules').fill('commercial workflow');
 await page.getByRole('dialog').getByRole('button',{name:/Commercial workflow/}).click();
 await expect(page.getByRole('heading',{name:'Commercial workflow',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Find a module/}).click();
 await page.keyboard.press('Escape');
 await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('supplier pagination, filters and profile dialog',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Supplier intelligence',exact:true}).click();
 await expect(page.getByText('1–20 of 134', {exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await expect(page.getByText('21–40 of 134',{exact:true})).toBeVisible();
 await page.getByLabel('Search suppliers').fill('Virgin Voyages');
 await expect(page.getByText('1 of 134 records',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Virgin Voyages',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Virgin Voyages'})).toBeVisible();
 await page.getByRole('button',{name:'Close profile'}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.getByRole('button',{name:'Clear filters'}).click();
 await expect(page.getByText('1–20 of 134',{exact:true})).toBeVisible();
});
