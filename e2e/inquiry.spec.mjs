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

test('reopens one converted trip from the customer after the inbox brief changes',async({page})=>{
 await page.goto('/');
 const openCustomerInquiries=async()=>{
  await page.getByRole('button',{name:'Customers',exact:true}).click();
  await page.getByRole('button',{name:'Morgan Family (demo)',exact:true}).click();
  await page.getByRole('tab',{name:'Inquiries',exact:true}).click();
 };
 await openCustomerInquiries();
 await page.getByLabel('Inquiry destination',{exact:true}).fill('Example fixed trip');
 await page.getByLabel('Budget EUR',{exact:true}).fill('3450');
 await page.getByLabel('Preferred start',{exact:true}).fill('2027-07-01');
 await page.getByLabel('Preferred end',{exact:true}).fill('2027-07-08');
 await page.getByLabel('Inquiry preferences',{exact:true}).fill('Original cabin');
 await page.getByRole('button',{name:'Add inquiry',exact:true}).click();
 await page.getByRole('button',{name:'Create trip from inquiry',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Example fixed trip',exact:true})).toBeVisible();
 const tripHash=new URL(page.url()).hash;

 await page.getByRole('button',{name:'Inquiry inbox',exact:true}).click();
 const row=page.locator('.reservation-record').filter({has:page.getByRole('heading',{name:'Example fixed trip',exact:true})});
 await row.getByRole('button',{name:'Edit brief',exact:true}).click();
 await row.getByLabel('Inquiry destination',{exact:true}).fill('Example revised request');
 await row.getByLabel('Preferred end',{exact:true}).fill('2027-07-12');
 await row.getByLabel('Budget EUR',{exact:true}).fill('4200');
 await row.getByRole('textbox',{name:'Inquiry preferences',exact:true}).fill('Revised cabin');
 await row.getByRole('button',{name:'Save brief',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Example revised request',exact:true})).toBeVisible();
 const revisedRow=page.locator('.reservation-record').filter({has:page.getByRole('heading',{name:'Example revised request',exact:true})});
 await expect(revisedRow.getByRole('button',{name:'Create trip from inquiry',exact:true})).toHaveCount(0);
 await revisedRow.getByRole('button',{name:'Open inquiry trip',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Example fixed trip',exact:true})).toBeVisible();
 expect(new URL(page.url()).hash).toBe(tripHash);

 await openCustomerInquiries();
 await expect(page.getByText('Example revised request',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Open inquiry trip',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Example fixed trip',exact:true})).toBeVisible();
 expect(new URL(page.url()).hash).toBe(tripHash);
 await page.getByRole('tab',{name:'Suppliers',exact:true}).click();
 await expect(page.getByLabel('Customer budget EUR',{exact:true})).toHaveValue('3450.00');
 await expect(page.getByText(/Inquiry context:.*2027-07-08.*Original cabin/)).toBeVisible();
 await page.reload();
 await expect(page.getByLabel('Customer budget EUR',{exact:true})).toHaveValue('3450.00');
 await expect(page.getByText(/Inquiry context:.*2027-07-08.*Original cabin/)).toBeVisible();
 await openCustomerInquiries();
 await expect(page.getByText('Example revised request',{exact:true})).toBeVisible();
});
