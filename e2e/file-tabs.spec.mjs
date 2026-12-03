import {test,expect} from '@playwright/test';
test('travel file tabs isolate views and support keyboard navigation',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await expect(page.getByRole('tab',{name:'Overview',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.getByLabel('Quote title',{exact:true})).not.toBeVisible();
 await page.getByRole('tab',{name:'Overview',exact:true}).focus();await page.keyboard.press('ArrowRight');
 await expect(page.getByRole('tab',{name:'Travelers',exact:true})).toHaveAttribute('aria-selected','true');
 await page.getByRole('tab',{name:'Quotes',exact:true}).click();await expect(page.getByLabel('Quote title',{exact:true})).toBeVisible();
});
