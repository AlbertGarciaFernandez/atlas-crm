import {test,expect} from '@playwright/test';

for(const theme of ['light','dark'])test(`route heading keeps a compact keyboard focus indicator in ${theme}`,async({page})=>{
 await page.addInitScript(theme=>localStorage.setItem('atlas-theme',theme),theme);
 await page.goto('/');
 const overview=page.getByRole('heading',{name:'Today at the agency',exact:true});
 await expect(overview).toBeFocused();
 expect(await overview.evaluate(el=>el.getBoundingClientRect().width/el.parentElement.clientWidth)).toBeLessThan(.8);

 await page.getByRole('button',{name:'Sales & CRM',exact:true}).press('Enter');
 await page.getByRole('complementary').getByRole('button',{name:'Customers',exact:true}).focus();
 await page.keyboard.press('Enter');
 const customers=page.getByRole('heading',{name:'Customers',exact:true});
 await expect(customers).toBeFocused();
 await expect(customers).toHaveCSS('outline-style','solid');
 expect(await customers.evaluate(el=>el.getBoundingClientRect().width/el.parentElement.clientWidth)).toBeLessThan(.8);
 await page.keyboard.press('Tab');
 await expect(page.locator(':focus-visible')).not.toHaveCount(0);
});
