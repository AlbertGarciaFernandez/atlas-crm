import {test,expect} from '@playwright/test';

const sidebar=page=>page.getByRole('complementary');

test('desktop groups limit the visible menu and follow the current route',async({page})=>{
 await page.goto('/');
 const side=sidebar(page);
 const sales=side.getByRole('button',{name:'Sales & CRM',exact:true});
 await expect(sales).toHaveAttribute('aria-expanded','false');
 expect(await side.getByRole('button').count()).toBeLessThanOrEqual(12);
 await sales.press('Enter');
 await side.getByRole('button',{name:'Sales pipeline',exact:true}).click();
 await expect(page).toHaveURL(/#\/sales$/);
 await expect(side.getByRole('button',{name:'Sales pipeline',exact:true})).toHaveAttribute('aria-current','page');
 await page.goto('/#/trips/t1/quotes');
 await expect(side.getByRole('button',{name:'Travel Operations',exact:true})).toHaveAttribute('aria-expanded','true');
 await expect(side.getByRole('button',{name:'Trips & itineraries',exact:true})).toHaveAttribute('aria-current','page');
 await expect(sales).toHaveAttribute('aria-expanded','false');
});

test('compact rail survives reload and groups remain keyboard reachable',async({page})=>{
 await page.goto('/#/customers');
 const side=sidebar(page);
 await side.getByRole('button',{name:'Collapse sidebar'}).click();
 await page.reload();
 await expect(side.getByRole('button',{name:'Expand sidebar'})).toBeVisible();
 await expect(side.getByRole('button',{name:'Customers',exact:true})).toBeHidden();
 const finance=side.getByRole('button',{name:'Finance',exact:true});
 await expect(finance).toHaveAttribute('title','Finance');
 await finance.press('Enter');
 await expect(finance).toBeFocused();
 await side.getByRole('button',{name:'Commission ledger',exact:true}).click();
 await expect(page).toHaveURL(/#\/commission-ledger$/);
});

test('mobile menu closes on Escape or navigation without using desktop preferences',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>localStorage.setItem('atlas-sidebar-compact','true'));
 await page.goto('/');
 const side=sidebar(page), toggle=side.getByRole('button',{name:'Toggle navigation'});
 await toggle.click();
 await expect(toggle).toHaveAttribute('aria-expanded','true');
 const travel=side.getByRole('button',{name:'Travel Operations',exact:true});
 await travel.focus();
 await page.keyboard.press('Escape');
 await expect(toggle).toBeFocused();
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 await toggle.click();
 await travel.click();
 await side.getByRole('button',{name:'Agency calendar',exact:true}).click();
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 await expect(page.getByRole('heading',{name:'Agency calendar',exact:true})).toBeFocused();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
