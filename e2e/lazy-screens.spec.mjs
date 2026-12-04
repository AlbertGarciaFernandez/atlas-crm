import {test, expect} from '@playwright/test';
import {openModule} from './workspace-navigation.mjs';

test('a screen that arrives late still takes focus on its heading', async ({page}) => {
  // Slow every chunk so the screen is not there when the route changes.
  await page.route('**/react/chunk-*.js', async (route) => {
    await new Promise((r) => setTimeout(r, 300));
    await route.continue();
  });
  await page.goto('/#/suppliers');
  await expect(page.getByRole('heading', {level: 1, name: 'Supplier intelligence'})).toBeFocused();
  await openModule(page, 'Customers');
  await expect(page.getByRole('heading', {level: 1, name: 'Customers'})).toBeFocused();
});

test('screens already preloaded keep working without a connection', async ({page, context}) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await openModule(page, 'Agency calendar');
  await expect(page.getByRole('heading', {level: 1, name: 'Agency calendar'})).toBeVisible();
});

test('a late screen does not take focus back from where the person moved', async ({page}) => {
  await page.route('**/react/chunk-*.js', async (route) => {
    await new Promise((r) => setTimeout(r, 1200));
    await route.continue();
  });
  await page.goto('/#/suppliers');
  await expect(page.getByText('Opening…')).toBeVisible();
  const toggle = page.getByRole('button', {name: 'Dark mode'});
  await toggle.focus();
  await expect(page.getByRole('heading', {level: 1, name: 'Supplier intelligence'})).toBeVisible();
  await expect(toggle).toBeFocused();
});
