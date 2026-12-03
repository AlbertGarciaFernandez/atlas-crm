import {test,expect} from '@playwright/test';
test('inbox captures combined products and filters requests',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Inquiry inbox',exact:true}).click();
 await page.getByRole('button',{name:'New inquiry',exact:true}).click();
 await page.getByLabel('Inquiry customer').selectOption('c1');
 await page.getByLabel('Inquiry destination').fill('Example combined holiday');await page.getByLabel('Budget EUR',{exact:true}).fill('4000');
 await page.getByLabel('Preferred start').fill('2027-07-01');await page.getByLabel('Preferred end').fill('2027-07-14');
 await page.getByRole('checkbox',{name:'disney',exact:true}).check();await page.getByRole('checkbox',{name:'cruise',exact:true}).check();
 await page.getByRole('button',{name:'Add inquiry'}).click();await page.getByLabel('Requested product',{exact:true}).selectOption('disney');
 await expect(page.getByRole('heading',{name:'Example combined holiday',exact:true})).toBeVisible();
});
