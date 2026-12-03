import {test,expect} from '@playwright/test';
test('itinerary edit persists and portal remains scoped and read-only',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByLabel('Trip',{exact:true}).selectOption('t2');
 await expect(page.getByText('Tokyo neighborhood discovery (planned)',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Edit Tokyo neighborhood discovery (planned)',exact:true}).click();
 await page.getByLabel('Activity',{exact:true}).fill('Tokyo museum day');
 await page.getByRole('button',{name:'Save activity',exact:true}).click();
 await expect(page.getByText('Tokyo museum day',{exact:true})).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:'Traveler portal',exact:true}).click();
 await page.getByLabel('Trip',{exact:true}).selectOption('t2');
 await expect(page.getByText('Tokyo museum day',{exact:true})).toBeVisible();
 await expect(page.getByText('Disney park day (planned)',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:/Edit Tokyo/})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Print itinerary'})).toBeVisible();
});
