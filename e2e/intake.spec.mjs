// TASS-01/02/03 · customer request form, contact matching, inbox search and trip file list.
import {test, expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {openModule} from './workspace-navigation.mjs';
import {loadSampleData} from './demo-fixtures.mjs';
import {readStoredWorkspace} from './workspace-db.mjs';

async function fillRequest(
  page,
  {email, phone = '', first = 'Lucía', destination = 'Orlando parks and cruise'},
) {
  const form = page.locator('form.customer-form');
  await form.getByLabel('First name').fill(first);
  await form.getByLabel('Last name').fill('Vega');
  await form.getByLabel('Email', {exact: true}).fill(email);
  await form.getByLabel('Phone', {exact: true}).fill(phone);
  await form.getByLabel('Where would you like to go?').fill(destination);
  await form.getByLabel('Approximate budget EUR').fill('8000');
  await form.getByLabel('Start date').fill('2027-07-01');
  await form.getByLabel('End date').fill('2027-07-10');
  await form.getByLabel('Children').fill('2');
  await form.getByLabel('Age of child 1').fill('4');
  await form.getByLabel('Age of child 2').fill('9');
  await form.getByRole('checkbox', {name: 'disney', exact: true}).check();
  await form.getByLabel('Disney parks or resort').fill('Magic Kingdom');
  await form.getByLabel('Disney park days').fill('4');
  await form.getByRole('checkbox', {name: 'cruise', exact: true}).check();
  await form.getByLabel('Cabin type').fill('Balcony');
  await form.getByLabel('I agree that the agency stores this request').check();
  return form;
}

test('TASS-01/02 a new contact becomes a customer form inquiry with ages and product blocks, once', async ({
  page,
}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/');
  await openModule(page, 'Customer request form');
  const form = await fillRequest(page, {
    email: 'vega-new@example.invalid',
    phone: '+34 600 000 999',
  });
  await mkdir('preview-screenshots/ux-intake', {recursive: true});
  await page.screenshot({
    path: 'preview-screenshots/ux-intake/1440x900-light-request-form.png',
    fullPage: true,
  });
  // A double click submits one request: the same submission id answers the retry.
  await form.getByRole('button', {name: 'Submit request'}).dblclick();
  await expect(
    page.getByRole('status').getByRole('heading', {name: /Request (already )?received/}),
  ).toBeVisible();
  const ws = await readStoredWorkspace(page);
  const leads = ws.leads.filter((l) => l.destination === 'Orlando parks and cruise');
  expect(leads).toHaveLength(1);
  expect(leads[0].source).toBe('Customer form');
  expect(leads[0].brief.childAges).toEqual([4, 9]);
  expect(leads[0].brief.productDetails).toEqual({
    disney: {parks: 'Magic Kingdom', parkDays: '4'},
    cruise: {cabin: 'Balcony'},
  });
  expect(
    ws.travel.customers.filter((c) => c.profile?.email === 'vega-new@example.invalid'),
  ).toHaveLength(1);
  // The inbox shows the blocks and ages, and finds the request by phone.
  await page.getByRole('button', {name: 'Open inquiry inbox'}).click();
  await page.getByLabel('Search inquiries').fill('+34600000999');
  await page
    .getByRole('row', {name: /Orlando parks and cruise/})
    .getByRole('button', {name: 'Open', exact: true})
    .click();
  const row = page.getByRole('dialog');
  await expect(row).toContainText('2 child(ren) aged 4, 9');
  await expect(row).toContainText('disney: Magic Kingdom · 4 disney park days');
  await expect(row).toContainText('Customer form');
});

test('TASS-02 a known email is proposed, never merged; a shared mailbox then needs an explicit choice', async ({
  page,
}) => {
  await loadSampleData(page);
  await openModule(page, 'Customer request form');
  let form = await fillRequest(page, {
    email: 'NAVARRO-sample@example.invalid',
    first: 'Lucía',
    destination: 'Navarro second trip',
  });
  await form.getByRole('button', {name: 'Submit request'}).click();
  const matches = page.getByRole('group', {name: 'Agency check: this contact is already known'});
  await expect(matches).toContainText('Navarro Family · matches email');
  await expect(matches.getByRole('radio', {name: /Navarro Family/})).toBeChecked();
  const before = await readStoredWorkspace(page);
  await matches.getByRole('button', {name: 'Link and save request'}).click();
  await expect(
    page.getByRole('status').getByRole('heading', {name: 'Request received'}),
  ).toBeVisible();
  let ws = await readStoredWorkspace(page);
  expect(ws.leads.find((l) => l.destination === 'Navarro second trip').customerId).toBe(
    'sample-c-navarro',
  );
  expect(ws.travel.customers).toEqual(before.travel.customers);

  // Someone else using the same mailbox: create a new customer explicitly.
  await page.getByRole('button', {name: 'Start another request'}).click();
  form = await fillRequest(page, {
    email: 'navarro-sample@example.invalid',
    first: 'Grandma',
    destination: 'Grandparents cruise',
  });
  await form.getByRole('button', {name: 'Submit request'}).click();
  await matches.getByRole('radio', {name: 'Create a new customer with this contact'}).check();
  await matches.getByRole('button', {name: 'Create customer and save request'}).click();
  await expect(
    page.getByRole('status').getByRole('heading', {name: 'Request received'}),
  ).toBeVisible();

  // Now two customers share the mailbox: nothing is preselected and saving waits for a choice.
  await page.getByRole('button', {name: 'Start another request'}).click();
  form = await fillRequest(page, {
    email: 'navarro-sample@example.invalid',
    destination: 'Third request',
  });
  await form.getByRole('button', {name: 'Submit request'}).click();
  await expect(matches.getByRole('radio')).toHaveCount(3);
  await expect(matches.getByRole('button', {name: 'Link and save request'})).toBeDisabled();
  ws = await readStoredWorkspace(page);
  expect(ws.leads.some((l) => l.destination === 'Third request')).toBe(false);
  expect(
    ws.travel.customers.filter((c) => c.profile?.email === 'navarro-sample@example.invalid'),
  ).toHaveLength(2);
});

test('TASS-01 the agency form records child ages and blocks and keeps them when editing', async ({
  page,
}) => {
  await page.goto('/');
  await openModule(page, 'Inquiry inbox');
  await page.getByRole('button', {name: 'New inquiry'}).click();
  const form = page.locator('form.customer-form');
  await form.getByLabel('Inquiry customer').selectOption({index: 1});
  await form.getByLabel('Inquiry destination').fill('Universal week');
  await form.getByLabel('Budget EUR').fill('3000');
  await form.getByLabel('Preferred start').fill('2027-05-01');
  await form.getByLabel('Preferred end').fill('2027-05-07');
  await form.getByLabel('Children').fill('1');
  await form.getByRole('checkbox', {name: 'universal', exact: true}).check();
  await form.getByLabel('Universal park days').fill('3');
  await form.getByRole('button', {name: 'Add inquiry'}).click();
  await expect(form.getByLabel('Inquiry destination')).toHaveValue('');
  await page.reload();
  await openModule(page, 'Inquiry inbox');
  await page
    .getByRole('row', {name: /Universal week/})
    .getByRole('button', {name: 'Open', exact: true})
    .click();
  const row = page.getByRole('dialog');
  await expect(row).toContainText('1 child(ren), ages unknown');
  await row.getByRole('button', {name: 'Edit brief'}).click();
  await expect(row.getByLabel('Universal park days')).toHaveValue('3');
  await row.getByLabel('Age of child 1').fill('6');
  await row.getByRole('button', {name: 'Save brief'}).click();
  await expect(row).toContainText('1 child(ren) aged 6');
  await expect(row).toContainText('universal: 3 universal park days');
});

test('TASS-03 trip files list a derived status, filter, and open the file', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await loadSampleData(page);
  await openModule(page, 'Trips & itineraries');
  const list = page.getByRole('region', {name: 'Trip files'});
  await list.getByLabel('Trip status').selectOption('quoting');
  await expect(list.getByRole('row', {name: /Iceland · Ring Road/})).toContainText(
    'No booking recorded yet.',
  );
  await list.getByLabel('Search trip files').fill('no such trip');
  await expect(list).toContainText('0 trip files');
  await list.getByLabel('Search trip files').fill('okafor');
  await expect(list.locator('tbody tr')).toHaveCount(1);
  await mkdir('preview-screenshots/ux-intake', {recursive: true});
  await page.screenshot({
    path: 'preview-screenshots/ux-intake/1440x900-light-trip-files.png',
    fullPage: true,
  });
  await list.getByRole('link', {name: 'Iceland · Ring Road'}).click();
  await expect(page).toHaveURL(/#\/trips\/sample-t-okafor/);
  await expect(page.getByRole('region', {name: 'Trip files'})).toHaveCount(0);
});

test('TASS-03 the status changes when the local date crosses the departure (fixed clock)', async ({
  page,
}) => {
  const statusOf = async () =>
    page
      .getByRole('region', {name: 'Trip files'})
      .getByRole('row', {name: /^Orlando/})
      .getByRole('cell')
      .nth(3)
      .innerText();
  await page.clock.setFixedTime(new Date('2027-04-02T22:30:00'));
  await page.goto('/');
  await openModule(page, 'Trips & itineraries');
  expect(await statusOf()).toContain('Upcoming');
  await page.clock.setFixedTime(new Date('2027-04-03T00:30:00'));
  await page.reload();
  await openModule(page, 'Trips & itineraries');
  expect(await statusOf()).toContain('Traveling');
});
