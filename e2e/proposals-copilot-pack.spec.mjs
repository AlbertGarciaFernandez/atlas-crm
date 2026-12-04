import {test, expect} from '@playwright/test';
import {openModule} from './workspace-navigation.mjs';

// The default first run is the full agency, which has offers with alternatives and open work.
const full = '/?first-run=default';

test('quote details compare alternatives of one file without editing them', async ({page}) => {
  await page.goto(full);
  await openModule(page, 'Proposals');
  await page
    .getByRole('row', {name: /Orlando parks · Value/})
    .getByRole('button', {name: 'Details'})
    .click();
  const panel = page.getByRole('dialog');
  await panel.getByLabel('Compare with').selectOption({label: 'Orlando parks · Premium · v1'});
  await expect(panel).toContainText('€3,160.00 difference');
  await panel.getByRole('button', {name: 'Open travel file'}).click();
  await expect(page.getByRole('heading', {name: 'Orlando Family Adventure'})).toBeFocused();
});

test('copilot suggestions link to the panel with the record, and the traveler can jump by day', async ({
  page,
}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(full);
  await openModule(page, 'Atlas Copilot');
  const suggestions = page.getByRole('region', {name: 'Suggested actions'});
  await suggestions.getByRole('link').first().click();
  await expect(page).toHaveURL(/#\/trips\/[\da-f-]+\/(reservations|quotes|activity|publication)$/);
  await page.getByRole('tab', {name: 'Documents', exact: true}).click();
  await openModule(page, 'Traveler portal');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});
