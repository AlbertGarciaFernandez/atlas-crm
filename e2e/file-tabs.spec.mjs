import {openModule} from './workspace-navigation.mjs';
import {test,expect} from '@playwright/test';
test('travel file tabs isolate views and support keyboard navigation',async({page})=>{
 await page.goto('/');await openModule(page,'Trips & itineraries');
 await expect(page.getByRole('tab',{name:'Overview',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.getByLabel('Quote title',{exact:true})).not.toBeVisible();
 await page.getByRole('tab',{name:'Overview',exact:true}).focus();await page.keyboard.press('ArrowRight');
 // MOD-03 groups: Summary · Sales · Operations · Delivery · Activity. One keyboard sequence; each tab is described by its group.
 const suppliers=page.getByRole('tab',{name:'Suppliers',exact:true});
 await expect(suppliers).toHaveAttribute('aria-selected','true');
 await expect(suppliers).toHaveAccessibleDescription('Sales');
 await expect(page.getByRole('tab',{name:'Travelers',exact:true})).toHaveAccessibleDescription('Operations');
 await expect(page.getByRole('tab',{name:'Client pack',exact:true})).toHaveAccessibleDescription('Delivery');
 await page.getByRole('tab',{name:'Quotes',exact:true}).click();await expect(page.getByLabel('Quote title',{exact:true})).toBeVisible();
});
test('direct tab links reload; Back and Forward retain the in-session draft',async({page})=>{
 await page.setViewportSize({width:320,height:780});
 await page.goto('/#/trips/t2/quotes');
 const quotes=page.getByRole('tab',{name:'Quotes',exact:true});
 const last=page.getByRole('tab',{name:'Copilot',exact:true});
 await expect(page.getByRole('heading',{name:'Japan · Tokyo & Kyoto',exact:true})).toBeFocused();
 await expect(quotes).toHaveAttribute('aria-selected','true');
 await page.reload();
 await expect(quotes).toHaveAttribute('aria-selected','true');
 const draft=page.getByLabel('Quote title',{exact:true});
 await draft.fill('Unsaved example');
 await quotes.focus();
 await page.keyboard.press('End');
 await expect(last).toBeFocused();
 await expect(page).toHaveURL(/#\/trips\/t2\/copilot$/);
 await page.keyboard.press('Home');
 await expect(page.getByRole('tab',{name:'Overview',exact:true})).toBeFocused();
 await page.goBack();
 await expect(last).toBeFocused();
 await page.goBack();
 await expect(draft).toHaveValue('Unsaved example');
 await page.goForward();
 await expect(last).toHaveAttribute('aria-selected','true');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
test('a workspace first created by the legacy UI still opens sample travel files by link',async({page})=>{
 await page.goto('/legacy.html');
 // Wait until legacy has stored its initial snapshot (it seeds suppliers only, without travel).
 await expect.poll(()=>page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('atlas-crm-demo-v1');r.onsuccess=()=>{const db=r.result;if(!db.objectStoreNames.contains('workspace')){db.close();resolve(false);return;}const g=db.transaction('workspace').objectStore('workspace').get('current');g.onsuccess=()=>{db.close();resolve(!!g.result&&g.result.travel===undefined);};};r.onerror=()=>resolve(false);}))).toBe(true);
 await page.goto('/');
 await expect(page.getByRole('link',{name:'Open the Orlando trip'})).toBeVisible();
 await page.getByRole('link',{name:'Open the Orlando travel file'}).click();
 await expect(page.getByRole('heading',{name:'Orlando',level:2})).toBeVisible();
 await expect(page.getByText('Travel file not found')).toHaveCount(0);
 await page.getByLabel('Trip').selectOption({label:'Japan · Tokyo & Kyoto · 2027-05-10'});
 await expect(page.getByRole('heading',{name:'Japan · Tokyo & Kyoto',level:2})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('heading',{name:'Japan · Tokyo & Kyoto',level:2})).toBeVisible();
});
