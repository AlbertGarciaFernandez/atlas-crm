import {test,expect} from '@playwright/test';
test('customer inquiry reuses dates budget and preferences in trip sourcing',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Customers',exact:true}).click();
 await page.getByRole('button',{name:'Morgan Family (demo)',exact:true}).click();
 await page.getByRole('tab',{name:'Inquiries',exact:true}).click();
 await page.getByLabel('Inquiry destination',{exact:true}).fill('Example Mediterranean cruise');
 await page.getByLabel('Travel type',{exact:true}).selectOption('cruise');
 await page.getByLabel('Budget EUR',{exact:true}).fill('3450');
 await page.getByLabel('Preferred start',{exact:true}).fill('2027-07-01');
 await page.getByLabel('Preferred end',{exact:true}).fill('2027-07-08');
 await page.getByLabel('Inquiry preferences',{exact:true}).fill('Balcony cabin');
 await page.getByRole('button',{name:'Add inquiry',exact:true}).click();
 await page.getByRole('button',{name:'Create trip from inquiry',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Example Mediterranean cruise',exact:true})).toBeVisible();
 await page.getByRole('tab',{name:'Suppliers',exact:true}).click();
 await expect(page.getByLabel('Customer budget EUR',{exact:true})).toHaveValue('3450.00');
 await expect(page.getByText(/Inquiry context:.*Balcony cabin/)).toBeVisible();
});
