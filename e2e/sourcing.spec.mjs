import {openModule} from './workspace-navigation.mjs';
import {test,expect} from '@playwright/test';
test('trip sourcing creates a reviewed supplier-linked proposal',async({page})=>{
 await page.goto('/');await openModule(page,'Trips & itineraries');
 await page.getByRole('tab',{name:'Suppliers',exact:true}).click();
 await page.getByLabel('Sourcing supplier 1',{exact:true}).selectOption('public-0');await page.getByLabel('Sourcing supplier 2',{exact:true}).selectOption('public-3');
 const panel=page.locator('section.panel').filter({has:page.getByRole('heading',{name:'Supplier sourcing & commissions'})});
 for(let i=0;i<2;i++){await panel.getByLabel('Total price EUR',{exact:true}).nth(i).fill(i?'900':'1000');await panel.getByLabel('Commissionable amount EUR',{exact:true}).nth(i).fill('800');await panel.getByLabel('Manual gross % (optional estimate)',{exact:true}).nth(i).fill(i?'12':'17');await panel.getByLabel('I checked route, dates, service and availability').nth(i).check();}
 await panel.getByLabel('Required deposit EUR',{exact:true}).nth(0).fill('150');await page.getByRole('button',{name:'Compare suppliers'}).click();await expect(page.getByText(/Highest known estimate within budget/)).toBeVisible();
 await page.getByLabel('Selected supplier',{exact:true}).selectOption('public-0');await page.getByLabel('Draft proposal title').fill('Example sourcing quote');await expect(page.getByRole('button',{name:'Create supplier-linked draft'})).toBeDisabled();await page.getByLabel('Decision reason').fill('Refundable terms suit the family');await page.getByLabel('I reviewed the quote, commission terms and customer suitability').check();
 await page.getByRole('button',{name:'Create supplier-linked draft'}).click();await page.getByRole('tab',{name:'Quotes',exact:true}).click();
 await expect(page.getByText('Example sourcing quote',{exact:true})).toBeVisible();
 page.on('dialog',d=>void d.accept());
 const row=page.getByRole('row').filter({hasText:'Example sourcing quote'});
 await row.getByRole('button',{name:'Approve quote'}).click();await row.getByRole('button',{name:'Review & convert'}).click();
 const selected=page.getByLabel('Selected supplier quote');
 await expect(selected).toContainText('Manual estimate');
 await expect(selected).toContainText('Decision reason: Refundable terms suit the family');
 await expect(selected).toContainText('Not chosen:');
 await expect(page.locator('form').filter({hasText:'Record accepted quote as booking'}).getByLabel('Deposit EUR',{exact:true})).toHaveValue('150.00');
 await page.reload();await page.getByRole('tab',{name:'Quotes',exact:true}).click();
 await page.getByRole('row').filter({hasText:'Example sourcing quote'}).getByRole('button',{name:'Review & convert'}).click();
 await expect(page.getByLabel('Selected supplier quote')).toContainText('Decision reason: Refundable terms suit the family');
});
