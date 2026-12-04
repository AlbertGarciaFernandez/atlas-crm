import {openModule} from './workspace-navigation.mjs';
import {test,expect} from '@playwright/test';
test('theme preference persists without changing workspace',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Dark mode',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.reload();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.getByRole('button',{name:'Dark mode',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
});
test('workflow visual reflects edited reminder rule',async({page})=>{
 await page.goto('/');await openModule(page,'Automation center');await page.getByRole('tab',{name:'Payment reminder rules',exact:true}).click();
 await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByRole('button',{name:'Save rule',exact:true}).click();
 await expect(page.getByText('Departure within 30 days',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Edit',exact:true}).click();
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByLabel('Departure within days').fill('45');
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByRole('button',{name:'Save rule',exact:true}).click();
 await expect(page.getByText('Departure within 45 days',{exact:true})).toBeVisible();
});
