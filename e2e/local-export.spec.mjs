import {test,expect} from '@playwright/test';import {readFile} from 'node:fs/promises';
test('local data archive downloads without changing workspace',async({page})=>{
 await page.goto('/');await expect(page.getByRole('heading',{name:'Travel operations'})).toBeVisible();
 page.once('dialog',d=>d.accept());const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export local data',exact:true}).click();
 const d=await pending;expect(d.suggestedFilename()).toBe('atlas-local-archive.json');const data=JSON.parse(await readFile(await d.path(),'utf8'));expect(data.format).toBe('atlas-local-archive-v1');expect(data.workspace.travel.customers.length).toBe(4);
});
