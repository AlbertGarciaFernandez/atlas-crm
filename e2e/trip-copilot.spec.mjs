import {test,expect} from '@playwright/test';
import {readStoredWorkspace} from './workspace-db.mjs';
test('contextual copilot reads the selected travel file',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Copilot',exact:true}).click();
 await page.getByRole('button',{name:'Run contextual tool'}).click();await expect(page.getByRole('heading',{name:'Travel file review',exact:true})).toBeVisible();
 await expect(page.getByText(/Orlando · .*EUR 1800.00/)).toBeVisible();
 await page.getByLabel('Contextual action').selectOption('guide-check');await page.getByRole('button',{name:'Run contextual tool'}).click();await expect(page.getByRole('heading',{name:'Traveler pack readiness'})).toBeVisible();
});

test('CO-01 explain why lists evidence from this travel file, opens it in its panel and changes nothing',async({page})=>{
 const external=[];page.on('request',r=>{const u=new URL(r.url());if(!['localhost','127.0.0.1'].includes(u.hostname)&&!['blob:','data:'].includes(u.protocol))external.push(r.url());});
 await page.goto('/');await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 const before=JSON.stringify(await readStoredWorkspace(page));
 await page.getByRole('tab',{name:'Copilot',exact:true}).click();
 await page.getByLabel('Contextual action').selectOption('explain');await page.getByRole('button',{name:'Run contextual tool'}).click();
 await expect(page.getByRole('heading',{name:'Why Atlas shows this',exact:true})).toBeVisible();
 const evidence=page.getByLabel('Evidence');
 await expect(evidence.locator('li').first()).toBeVisible();
 await expect(page.getByText(/Model calls: 0 · Changes made: 0/)).toBeVisible();
 const pack=evidence.locator('li').filter({hasText:'Client pack'});
 await pack.getByRole('link',{name:'Open evidence'}).click();
 await expect(page.getByRole('tab',{name:'Client pack',exact:true})).toHaveAttribute('aria-selected','true');
 const after=JSON.stringify(await readStoredWorkspace(page));
 expect(after).toBe(before);expect(external).toEqual([]);
});
