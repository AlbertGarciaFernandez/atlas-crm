import {test,expect} from '@playwright/test';
test('communication recorded centrally is visible in customer history',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Communication center',exact:true}).click();
 await page.getByLabel('Communication customer').selectOption('c1');
 await page.getByLabel('Summary',{exact:true}).fill('Example consultation note');
 await page.getByRole('button',{name:'Record communication',exact:true}).click();
 await expect(page.getByText('Example consultation note',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Customers',exact:true}).click();await page.getByRole('button',{name:'Morgan Family (demo)',exact:true}).click();
 await page.getByRole('tab',{name:'Activity',exact:true}).click();await expect(page.getByText('Example consultation note',{exact:true})).toBeVisible();
});

test('AUTO-02 simulate, review, apply once and reject with a reason; history survives reload and nothing is sent',async({page})=>{
 const external=[];page.on('request',r=>{const u=new URL(r.url());if(!['localhost','127.0.0.1'].includes(u.hostname)&&!u.protocol.startsWith('blob')&&!u.protocol.startsWith('data'))external.push(r.url());});
 await page.goto('/');
 for(const d of ['Example automation A','Example automation B']){await page.getByRole('button',{name:'Inquiry inbox',exact:true}).click();const opener=page.getByRole('button',{name:'New inquiry',exact:true});if(await opener.count())await opener.click();await page.getByLabel('Inquiry customer').selectOption('c1');await page.getByLabel('Inquiry destination').fill(d);await page.getByLabel('Budget EUR',{exact:true}).fill('2000');await page.getByLabel('Preferred start').fill('2027-07-01');await page.getByLabel('Preferred end').fill('2027-07-14');await page.getByRole('checkbox',{name:'cruise',exact:true}).check();await page.getByRole('button',{name:'Add inquiry'}).click();await expect(page.getByRole('heading',{name:d,exact:true})).toBeVisible();}
 await page.getByRole('button',{name:'Agency automation',exact:true}).click();await page.getByLabel('Look ahead days').fill('90');
 await page.getByRole('button',{name:'Preview agency actions'}).click();
 const options=page.locator('main label.check').filter({has:page.locator('input[type=checkbox]')});
 await expect(options.first()).toBeVisible();const total=await options.count();expect(total).toBeGreaterThan(1);
 const firstTitle=(await options.nth(0).innerText()).split(' · ')[0],secondTitle=(await options.nth(1).innerText()).split(' · ')[0];
 await options.nth(0).locator('input').check();await page.getByRole('button',{name:'Mark selected reviewed'}).click();
 await expect(options.nth(0)).toContainText('reviewed');
 await options.nth(0).locator('input').check();await page.getByRole('button',{name:'Record selected tasks'}).click();
 const hist=page.getByLabel('Automation history');
 await expect(hist.getByLabel('Automation '+firstTitle)).toContainText('applied');
 await expect(options).toHaveCount(total-1);
 await options.filter({hasText:secondTitle}).locator('input').check();
 await page.getByLabel('Rejection reason').fill('Handled by phone');await page.getByRole('button',{name:'Reject selected'}).click();
 await expect(hist.getByLabel('Automation '+secondTitle)).toContainText('Reason: Handled by phone');
 await page.reload();await page.getByRole('button',{name:'Agency automation',exact:true}).click();
 await expect(hist.getByLabel('Automation '+firstTitle)).toContainText('applied');
 await expect(hist.getByLabel('Automation '+secondTitle)).toContainText('rejected');
 await expect(hist).toContainText('External messages sent: 0');
 // Simulating again never reopens a final decision.
 await page.getByLabel('Look ahead days').fill('90');
 await page.getByRole('button',{name:'Preview agency actions'}).click();
 await expect(options).toHaveCount(total-2);
 expect(external).toEqual([]);
});
