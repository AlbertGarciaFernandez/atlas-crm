import {test,expect} from '@playwright/test';
test('React workspace shares persisted customers with the original workspace',async({page})=>{
 await page.goto('/react/');
 await expect(page.getByRole('heading',{name:'Travel operations'})).toBeVisible();
 await page.getByRole('button',{name:'Customers',exact:true}).click();
 await page.getByRole('button',{name:'New customer',exact:true}).click();
 await page.getByLabel('Name',{exact:true}).fill('React QA Family');
 await page.getByRole('button',{name:'Add customer'}).click();
 await expect(page.getByRole('cell',{name:'React QA Family'})).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:'Customers',exact:true}).click();
 await expect(page.getByRole('cell',{name:'React QA Family'})).toBeVisible();
 await page.goto('/legacy.html');
 await page.getByRole('button',{name:'Customers',exact:true}).click();
 await expect(page.getByRole('cell',{name:'React QA Family'})).toBeVisible();
});
test('React supplier search and profile do not expose fictional contract terms',async({page})=>{
 await page.goto('/react/');
 await page.getByRole('button',{name:'Supplier intelligence'}).click();
 await page.getByLabel('Search suppliers').fill('Virgin');
 await expect(page.getByText('1 of 134 records')).toBeVisible();
 await page.getByRole('button',{name:'Virgin Voyages',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Virgin Voyages'})).toBeVisible();
 await expect(page.getByText('Not imported',{exact:true}).first()).toBeVisible();
});
