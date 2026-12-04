import {openModule} from './workspace-navigation.mjs';
import {expect} from '@playwright/test';
/** Load the fictional sample customers, quotes and itineraries from the overview (REL-02 fixture). */
export async function loadSampleData(page){
 await page.goto('/');
 page.once('dialog',d=>d.accept());
 await page.getByLabel('Sample data').getByRole('button',{name:'Add sample customers, quotes and itineraries'}).click();
 await expect(page.getByLabel('Sample data')).toContainText('Sample records are loaded');
}
export async function openTrip(page,tripId,tab){
 await openModule(page,'Trips & itineraries');
 await page.getByLabel('Trip',{exact:true}).selectOption(tripId);
 if(tab)await page.getByRole('tab',{name:tab,exact:true}).click();
}
