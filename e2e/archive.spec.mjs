import {test,expect} from '@playwright/test';
test('archived inquiry can be restored without creating a duplicate',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Sales pipeline',exact:true}).click();
 const card=page.locator('.lead-card').filter({has:page.getByRole('heading',{name:'Orlando',exact:true})});
 await card.getByRole('button',{name:'Archive inquiry',exact:true}).click();
 await card.getByLabel('Archive reason').fill('Waiting for family decision');await card.getByRole('button',{name:'Confirm archive'}).click();await expect(card).toHaveCount(0);
 await page.getByRole('button',{name:'Archived inquiries',exact:true}).click();await expect(page.getByText('Waiting for family decision',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Reactivate inquiry'}).click();await expect(card).toHaveCount(1);
});
