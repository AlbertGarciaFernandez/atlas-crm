import {test,expect} from '@playwright/test';

test('a travel file breadcrumb links back to the file list and preserves Back',async({page})=>{
 await page.goto('/#/trips/t1/quotes');
 const trail=page.getByRole('navigation',{name:'Breadcrumb'});
 await expect(trail.getByRole('link',{name:'Trips & itineraries'})).toHaveAttribute('href','#/trips');
 await expect(trail.getByRole('link',{name:'Orlando'})).toHaveAttribute('href','#/trips/t1/overview');
 await expect(trail.locator('[aria-current="page"]')).toHaveText('Quotes');
 await trail.getByRole('link',{name:'Trips & itineraries'}).click();
 await expect(page).toHaveURL(/#\/trips$/);
 await page.goBack();
 await expect(page.getByRole('tab',{name:'Quotes',exact:true})).toHaveAttribute('aria-selected','true');
});

test('the command palette can select a filtered result by keyboard',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:/Find a module/}).click();
 const query=page.getByLabel('Search modules');
 await query.fill('finance');
 await page.keyboard.press('ArrowDown');
 await expect(page.getByRole('dialog').getByRole('button',{name:/Commission ledger/})).toBeFocused();
 await page.keyboard.press('Enter');
 await expect(page).toHaveURL(/#\/commission-ledger$/);
});
