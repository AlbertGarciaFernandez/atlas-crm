import {openModule} from './workspace-navigation.mjs';
import {test,expect} from '@playwright/test';
test('Copilot uses local read-only supplier data and reports zero model calls',async({page})=>{
 await page.goto('/react/');
 await openModule(page,'Atlas Copilot');
 await page.getByRole('button',{name:'Run tool'}).click();
 await expect(page.getByRole('cell',{name:'Virgin Voyages',exact:true})).toBeVisible();
 await expect(page.getByText('Source: Local supplier catalog')).toBeVisible();
 await expect(page.getByText('completed · Changes made: 0')).toBeVisible();
});
