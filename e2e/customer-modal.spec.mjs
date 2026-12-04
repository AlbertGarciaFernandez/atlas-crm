import {openModule} from './workspace-navigation.mjs';
import {test,expect} from '@playwright/test';
import {readStoredWorkspace} from './workspace-db.mjs';

const target=page=>page.getByRole('dialog',{name:'New customer'});
async function open(page){
 await page.goto('/#/customers');
 const trigger=page.getByRole('button',{name:'New customer',exact:true});
 await expect(page.getByRole('heading',{name:'Customer directory'})).toBeVisible();
 await expect(page.getByLabel('Name',{exact:true})).toHaveCount(0);
 await trigger.press('Enter');
 await expect(target(page).getByLabel('Name',{exact:true})).toBeFocused();
 return trigger;
}

test('create a customer from the modal and open their persisted profile',async({page})=>{
 const trigger=await open(page), dialog=target(page);
 await dialog.getByLabel('Name',{exact:true}).fill('Pilar Demo');
 await dialog.getByLabel('Email',{exact:true}).fill('pilar-modal@example.invalid');
 await dialog.getByRole('button',{name:'Add customer'}).click();
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
 await page.reload();
 await page.getByRole('button',{name:'Pilar Demo',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Pilar Demo'})).toBeVisible();
 expect((await readStoredWorkspace(page)).travel.customers.filter(c=>c.name==='Pilar Demo')).toHaveLength(1);
});

test('Escape asks before discarding a draft and restores focus',async({page})=>{
 const trigger=await open(page), dialog=target(page);
 await page.keyboard.press('Escape');
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
 await trigger.click();
 const name=dialog.getByLabel('Name',{exact:true});
 await name.fill('Keep this draft');
 await page.keyboard.press('Escape');
 await expect(dialog.getByText('Discard this unsaved draft?')).toBeVisible();
 await expect(dialog.getByRole('button',{name:'Keep editing'})).toBeFocused();
 await dialog.getByRole('button',{name:'Keep editing'}).click();
 await expect(name).toHaveValue('Keep this draft');
 await page.keyboard.press('Control+k');
 await expect(page.locator('dialog[open]')).toHaveCount(1);
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
 await dialog.getByRole('button',{name:'Discard draft'}).click();
 await expect(trigger).toBeFocused();
 await trigger.click();
 await expect(name).toHaveValue('');
});

test('the modal surfaces a duplicate contact error and keeps the entered values',async({page})=>{
 await open(page);
 const dialog=target(page), name=dialog.getByLabel('Name',{exact:true}), email=dialog.getByLabel('Email',{exact:true});
 const {travel}=await readStoredWorkspace(page);
 const duplicate=travel.customers.find(customer=>customer.profile?.email).profile.email;
 await name.fill('Duplicate review');
 await email.fill(duplicate);
 await dialog.getByRole('button',{name:'Add customer'}).click();
 await expect(dialog.getByRole('alert')).toContainText('Possible duplicate contact');
 await expect(name).toHaveValue('Duplicate review');
 expect((await readStoredWorkspace(page)).travel.customers).toHaveLength(travel.customers.length);
 await dialog.getByRole('checkbox',{name:/Allow shared/}).check();
 await dialog.getByRole('button',{name:'Add customer'}).click();
 await expect(page.getByRole('button',{name:'Duplicate review',exact:true})).toBeVisible();
});

test('a stale workspace leaves the modal open and cannot overwrite a newer save',async({page,context})=>{
 await open(page);
 const dialog=target(page), name=dialog.getByLabel('Name',{exact:true});
 await name.fill('Stale modal draft');
 const second=await context.newPage();
 await second.goto('/legacy.html');
 await openModule(second,'Customers');
 await second.locator('#customer input[name=name]').fill('Saved in second tab');
 await second.getByRole('button',{name:'Add customer',exact:true}).click();
 await expect(second.getByRole('cell',{name:'Saved in second tab'})).toBeVisible();
 await dialog.getByRole('button',{name:'Add customer'}).click();
 await expect(dialog.getByRole('alert')).toContainText('Reload before trying again');
 await expect(name).toHaveValue('Stale modal draft');
 const {travel}=await readStoredWorkspace(page);
 expect(travel.customers.some(c=>c.name==='Saved in second tab')).toBe(true);
 expect(travel.customers.some(c=>c.name==='Stale modal draft')).toBe(false);
});
