import {test,expect} from '@playwright/test';
test('question templates work without AI and unsupported requests are rejected',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Atlas Copilot',exact:true}).click();
 await page.getByLabel('Your question').fill('send email');
 await page.getByRole('button',{name:'Ask Atlas',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('Unsupported');
 await page.getByLabel('Your question').fill('Search suppliers: Virgin Voyages');
 await page.getByRole('button',{name:'Ask Atlas',exact:true}).click();
 await expect(page.getByRole('cell',{name:'Virgin Voyages',exact:true})).toBeVisible();
});
test('local text intake preserves literal evidence',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Document intelligence',exact:true}).click();
 await page.getByLabel('Local text document').setInputFiles({name:'voucher.txt',mimeType:'text/plain',buffer:Buffer.from('Activity: Museum visit\nDate: 2027-04-04')});
 await expect(page.getByLabel('Document text',{exact:true})).toHaveValue('Activity: Museum visit\nDate: 2027-04-04');
 await page.getByRole('button',{name:'Inspect document'}).click();
 await expect(page.getByRole('cell',{name:'Museum visit',exact:true})).toBeVisible();
});
