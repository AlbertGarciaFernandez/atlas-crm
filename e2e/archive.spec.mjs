import {openModule} from './workspace-navigation.mjs';
import {test,expect} from '@playwright/test';
test('archived inquiry can be restored without creating a duplicate',async({page})=>{
 await page.goto('/');await openModule(page,'Sales pipeline');
 const card=page.locator('.lead-card').filter({has:page.getByRole('heading',{name:'Orlando',exact:true})});
 await card.getByText('Details & actions').click();await card.getByRole('button',{name:'Archive inquiry',exact:true}).click();
 await card.getByLabel('Archive reason').fill('Waiting for family decision');await card.getByRole('button',{name:'Confirm archive'}).click();await expect(card).toHaveCount(0);
 await openModule(page,'Archived inquiries');await expect(page.getByText('Waiting for family decision',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Reactivate inquiry'}).click();await expect(card).toHaveCount(1);
});

test('CRM-02 archive, reactivate with a note and archive again keeps one inquiry with its history after reload',async({page})=>{
 await page.goto('/');await openModule(page,'Sales pipeline');
 const card=page.locator('.lead-card').filter({has:page.getByRole('heading',{name:'Orlando',exact:true})});
 const archive=async reason=>{if(!(await card.locator('details[open]').count()))await card.getByText('Details & actions').click();await card.getByRole('button',{name:'Archive inquiry',exact:true}).click();await card.getByLabel('Archive reason').fill(reason);await card.getByRole('button',{name:'Confirm archive'}).click();await expect(card).toHaveCount(0);};
 await archive('Paused by family');
 await openModule(page,'Archived inquiries');
 await page.getByLabel('Reactivation note').fill('Family called back');
 await page.getByRole('button',{name:'Reactivate inquiry'}).click();await expect(card).toHaveCount(1);
 await archive('Paused again');
 await page.reload();
 await openModule(page,'Archived inquiries');
 const entry=page.locator('.customer-trip').filter({hasText:'Paused again'});
 await expect(entry).toHaveCount(1);
 await entry.getByText('Archive history (3)').click();
 await expect(entry.getByRole('listitem')).toHaveText([/archived · Paused by family/,/restored · Family called back/,/archived · Paused again/]);
});
