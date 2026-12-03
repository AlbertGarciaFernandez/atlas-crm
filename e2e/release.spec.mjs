import {test,expect} from '@playwright/test';
test('root is React and synthetic showcase contains four journeys',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Travel operations'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Atlas Copilot',exact:true})).toBeVisible();
 await expect(page.getByRole('cell',{name:'Japan · Tokyo & Kyoto',exact:true})).toBeVisible();
 await expect(page.getByRole('cell',{name:'Western Mediterranean cruise',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Legacy interface ↗'})).toHaveAttribute('href',/legacy\.html$/);
});
test('mobile root layout keeps page within viewport',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.getByRole('heading',{name:'Travel operations'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.getByRole('button',{name:'Toggle navigation'}).click();
 await page.getByRole('button',{name:'Supplier intelligence',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Supplier intelligence'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
