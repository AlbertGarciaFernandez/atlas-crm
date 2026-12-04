import {test, expect} from '@playwright/test';
import {openModule} from './workspace-navigation.mjs';

test('customer and opportunity side panels open the record context and close with Escape', async ({
  page,
}) => {
  await page.goto('/');
  await openModule(page, 'Customers');
  await page.getByRole('button', {name: 'Preview'}).first().click();
  const panel = page.getByRole('dialog');
  await expect(panel.getByRole('heading', {name: /^Trips \(/})).toBeVisible();
  await panel.getByRole('button', {name: 'Open full profile'}).click();
  await expect(page.getByRole('tab', {name: 'Companions'})).toBeVisible();
  await openModule(page, 'Sales pipeline');
  await page.locator('.lead-card').first().getByRole('button', {name: 'Preview'}).click();
  await expect(panel.getByRole('combobox', {name: /^Move /})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
});

test('calendar month grid narrows the agenda to a day and steps between months', async ({page}) => {
  await page.clock.setFixedTime(new Date('2027-04-01T12:00:00Z'));
  await page.goto('/');
  await openModule(page, 'Agency calendar');
  await expect(page.getByRole('heading', {name: 'April 2027'})).toBeVisible();
  await page.getByRole('button', {name: /^2 April, /}).click();
  await expect(page.getByRole('heading', {name: 'Agenda for 2027-04-02'})).toBeVisible();
  await page.getByRole('button', {name: 'Next month'}).click();
  await expect(page.getByRole('heading', {name: 'May 2027'})).toBeVisible();
  await page.setViewportSize({width: 390, height: 844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});
