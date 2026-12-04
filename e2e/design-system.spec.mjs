import {test,expect} from '@playwright/test';

for(const theme of ['light','dark'])test(`shared surfaces, inputs and focus follow the ${theme} palette`,async({page})=>{
 await page.addInitScript(theme=>localStorage.setItem('atlas-theme',theme),theme);
 await page.goto('/#/customers');
 const panel=page.locator('.customer-directory');
 const heading=page.getByRole('heading',{name:'Customers',exact:true});
 await expect(heading).toBeFocused();
 await page.getByRole('button',{name:'New customer',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'New customer'});
 const input=dialog.getByLabel('Name',{exact:true});
 await expect(input).toBeFocused();
 const styles=await page.evaluate(()=>{
  const root=getComputedStyle(document.documentElement);
  const token=name=>root.getPropertyValue(name).trim();
  const css=selector=>getComputedStyle(document.querySelector(selector));
  return {
   tokens:['--canvas','--surface','--ink','--control-bg','--focus-ring'].map(token),
   panel:css('.customer-directory').backgroundColor, dialog:css('.form-dialog').backgroundColor,
   control:css('.form-dialog input').backgroundColor, search:css('.directory-filters input').backgroundColor,
   ink:css('.form-dialog').color, focus:css('.form-dialog input').outlineColor,
  };
 });
 expect(styles.tokens.every(Boolean)).toBe(true);
 expect(styles.panel).toBe(styles.dialog);
 expect(styles.control).toBe(styles.search);
 expect(styles.ink).toBe(theme==='dark'?'rgb(229, 237, 245)':'rgb(23, 45, 68)');
 expect(styles.focus).toBe(theme==='dark'?'rgb(244, 186, 103)':'rgb(166, 87, 12)');
});
