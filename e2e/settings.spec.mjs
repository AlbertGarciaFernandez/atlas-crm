import {test, expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {readStoredWorkspace} from './workspace-db.mjs';

test('Settings is reachable from the sidebar and owns local data management', async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', {name: 'Today at the agency'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Export local data'})).toHaveCount(0);
  await expect(page.getByRole('region', {name: 'Restore a local archive'})).toHaveCount(0);
  await page.getByRole('complementary').getByRole('button', {name: 'Settings', exact: true}).click();
  await expect(page).toHaveURL(/#\/settings$/);
  await expect(page.getByRole('heading', {name: 'Settings', exact: true})).toBeFocused();
  await expect(page.getByRole('button', {name: 'Export local data'})).toBeEnabled();
  await expect(page.getByRole('region', {name: 'Restore a local archive'})).toBeVisible();
  await page.getByRole('main').getByRole('region', {name: 'Appearance'}).getByRole('button', {name: 'Dark mode'}).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('Settings fits desktop and mobile in both themes', async ({page}) => {
  const dir = 'preview-screenshots/ux-settings';
  await mkdir(dir, {recursive: true});
  await page.goto('/#/settings');
  await expect(page.getByRole('button', {name: 'Export local data'})).toBeEnabled();
  const theme = page.getByRole('region', {name: 'Appearance'}).getByRole('button', {name: 'Dark mode'});
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({width, height});
    for (const mode of ['light', 'dark']) {
      if ((await theme.getAttribute('aria-pressed')) !== String(mode === 'dark')) await theme.click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', mode);
      await expect(page.getByRole('region', {name: 'Local data'})).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({path: `${dir}/${width}x${height}-${mode}.png`, fullPage: true, animations: 'disabled'});
    }
  }
});

test('reset explains what will be replaced; cancel preserves data and confirm reseeds', async ({page}) => {
  await page.goto('/#/customers');
  await page.getByRole('button', {name: 'New customer'}).click();
  await page.getByLabel('Name', {exact: true}).fill('Reset test customer');
  await page.getByRole('button', {name: 'Add customer'}).click();
  await expect(page.getByRole('button', {name: 'Reset test customer'})).toBeVisible();
  await page.getByRole('complementary').getByRole('button', {name: 'Settings', exact: true}).click();
  const before = await readStoredWorkspace(page);
  // UX-08: the reset shows what is removed and asks before anything changes; cancelling writes nothing.
  await page.getByRole('button', {name: 'Reset workspace'}).click();
  const flow = page.getByRole('region', {name: 'Reset workspace'});
  await expect(flow.getByRole('row', {name: /^Customers/})).toContainText('5');
  await expect(flow.getByRole('button', {name: 'Reset workspace now'})).toBeDisabled();
  await flow.getByRole('button', {name: 'Cancel'}).click();
  expect(await readStoredWorkspace(page)).toEqual(before);
  await page.getByRole('button', {name: 'Reset workspace'}).click();
  await flow.getByLabel('Replace without keeping a copy').check();
  await flow.getByLabel(/I understand that the current workspace/).check();
  await flow.getByRole('button', {name: 'Reset workspace now'}).click();
  await expect(page.getByRole('status', {name: 'Workspace notice'})).toHaveText('Workspace reset.');
  expect((await readStoredWorkspace(page)).travel.customers).toHaveLength(12);
});
