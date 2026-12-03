import {test,expect} from '@playwright/test';
test('communication recorded centrally is visible in customer history',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Communication center',exact:true}).click();
 await page.getByLabel('Communication customer').selectOption('c1');
 await page.getByLabel('Summary',{exact:true}).fill('Example consultation note');
 await page.getByRole('button',{name:'Record communication',exact:true}).click();
 await expect(page.getByText('Example consultation note',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Customers',exact:true}).click();await page.getByRole('button',{name:'Morgan Family (demo)',exact:true}).click();
 await page.getByRole('tab',{name:'Activity',exact:true}).click();await expect(page.getByText('Example consultation note',{exact:true})).toBeVisible();
});
