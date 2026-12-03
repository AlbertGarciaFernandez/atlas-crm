import {test,expect} from '@playwright/test';
test('contextual copilot reads the selected travel file',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Copilot',exact:true}).click();
 await page.getByRole('button',{name:'Run contextual tool'}).click();await expect(page.getByRole('heading',{name:'Travel file review',exact:true})).toBeVisible();
 await expect(page.getByText(/Orlando · .*EUR 1800.00/)).toBeVisible();
 await page.getByLabel('Contextual action').selectOption('guide-check');await page.getByRole('button',{name:'Run contextual tool'}).click();await expect(page.getByRole('heading',{name:'Traveler pack readiness'})).toBeVisible();
});
