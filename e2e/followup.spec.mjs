import {test,expect} from '@playwright/test';
test('customer task appears in global task center and completes',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Customers',exact:true}).click();
 await page.getByRole('button',{name:'Morgan Family (demo)',exact:true}).click();
 await page.getByRole('tab',{name:'Activity',exact:true}).click();
 await page.getByLabel('Task description').fill('Review demo itinerary');
 await page.getByRole('button',{name:'Add task',exact:true}).click();
 await expect(page.getByText('Review demo itinerary',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Tasks & follow-up',exact:true}).click();
 await expect(page.getByText('Review demo itinerary',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Complete',exact:true}).click();
 await page.getByLabel('Filter tasks').selectOption('completed');
 await expect(page.getByText('Review demo itinerary',{exact:true})).toBeVisible();
});
