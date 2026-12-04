import {openModule} from './workspace-navigation.mjs';
import {loadSampleData} from './demo-fixtures.mjs';
import {readStoredWorkspace} from './workspace-db.mjs';
import {test, expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';

test('pipeline shows the board first and creates a multiproduct inquiry under demand', async ({
  page,
}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/#/sales');
  const firstCard = page.getByRole('heading', {name: 'Orlando', exact: true});
  await expect(firstCard).toBeInViewport();
  await expect(page.getByLabel('Inquiry destination')).toHaveCount(0);
  const trigger = page.getByRole('button', {name: 'New inquiry', exact: true});
  await mkdir('preview-screenshots/ux-pipeline', {recursive: true});
  await page.screenshot({path: 'preview-screenshots/ux-pipeline/1440x900-light-board.png'});
  await trigger.press('Enter');
  const dialog = page.getByRole('dialog', {name: 'New inquiry'});
  await expect(dialog.getByLabel('Inquiry customer')).toBeFocused();
  await dialog.getByLabel('Inquiry customer').selectOption('c1');
  await dialog.getByLabel('Inquiry destination').fill('Adventure parks and cruise');
  await dialog.getByLabel('Budget EUR').fill('0');
  await dialog.getByLabel('Preferred start').fill('2027-07-01');
  await dialog.getByLabel('Preferred end').fill('2027-07-10');
  await dialog.getByRole('checkbox', {name: 'disney', exact: true}).check();
  await dialog.getByRole('checkbox', {name: 'cruise', exact: true}).check();
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', {name: 'Keep editing'}).click();
  await dialog.getByRole('button', {name: 'Add inquiry'}).click();
  await expect(dialog.getByRole('alert')).toContainText('Budget must be positive');
  await expect(dialog.getByLabel('Inquiry destination')).toHaveValue('Adventure parks and cruise');
  await dialog.getByLabel('Budget EUR').fill('4500');
  await dialog.getByRole('button', {name: 'Add inquiry'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.reload();
  const card = page
    .locator('.lead-card')
    .filter({has: page.getByRole('heading', {name: 'Adventure parks and cruise', exact: true})});
  await expect(card).toBeVisible();
  await card.getByText('Details & actions').click();
  await card.getByRole('button', {name: 'Edit brief'}).click();
  await expect(card.getByRole('checkbox', {name: 'disney', exact: true})).toBeChecked();
  await expect(card.getByRole('checkbox', {name: 'cruise', exact: true})).toBeChecked();
});
test('sales pipeline persists qualification and blocks unlinked proposal', async ({page}) => {
  await page.goto('/');
  await openModule(page, 'Sales pipeline');
  await page.getByLabel('Move Orlando', {exact: true}).selectOption('qualified');
  await expect(
    page
      .locator('.kanban-column')
      .filter({has: page.getByRole('heading', {name: /Qualified/})})
      .getByRole('heading', {name: 'Orlando', exact: true}),
  ).toBeVisible();
  await page.getByLabel('Move Orlando', {exact: true}).selectOption('proposal');
  const orlando = page
    .locator('.lead-card')
    .filter({has: page.getByRole('heading', {name: 'Orlando', exact: true})});
  await expect(orlando.getByRole('alert')).toContainText(
    'Link the current quote for this customer’s trip before moving to Proposal.',
  );
  await expect(page.locator('.visually-hidden[aria-live]')).toContainText('not moved');
  await page.reload();
  await openModule(page, 'Sales pipeline');
  await expect(
    page
      .locator('.kanban-column')
      .filter({has: page.getByRole('heading', {name: /Qualified/})})
      .getByRole('heading', {name: 'Orlando', exact: true}),
  ).toBeVisible();
  await openModule(page, 'Business intelligence');
  await expect(
    page.getByRole('heading', {name: 'Business intelligence', exact: true}),
  ).toBeVisible();
  await expect(page.getByText('€12,250.00', {exact: true})).toBeVisible();
});

test('BI-01 each metric explains its scope and lists the records behind it', async ({page}) => {
  await page.goto('/');
  await openModule(page, 'Business intelligence');
  const proposals = page.getByLabel('Current proposal value', {exact: true});
  await expect(proposals).toContainText('each offer counted once');
  const bookings = page.getByLabel('Booking value', {exact: true});
  await bookings.getByText(/^Records behind this number/).click();
  await expect(bookings.getByRole('listitem').first()).toContainText('€');
  const collected = page.getByLabel('Collected from customers', {exact: true});
  await expect(collected).toContainText('This is not agency commission.');
  const commission = page.getByLabel('Confirmed agency commission', {exact: true});
  await expect(commission).toContainText('unknown');
  await expect(commission).toContainText('never estimated as zero');
  await expect(page.getByLabel('Won inquiries', {exact: true})).toContainText('archived');
});

test('CRM-02 Won from the board needs the recorded acceptance and leaves the workspace unchanged', async ({
  page,
}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await loadSampleData(page);
  await openModule(page, 'Sales pipeline');
  const move = page.getByLabel('Move Costa Rica · Arenal & Manuel Antonio', {exact: true});
  await move.selectOption('won');
  const card = page.locator('.lead-card').filter({
    has: page.getByRole('heading', {name: 'Costa Rica · Arenal & Manuel Antonio', exact: true}),
  });
  await expect(card.getByRole('alert')).toContainText(
    'Won needs the customer’s acceptance and the booking recorded together.',
  );
  await expect(card.getByRole('button', {name: 'Open trip quotes'})).toBeVisible();
  const ws = await readStoredWorkspace(page);
  expect(ws.leads.find((l) => l.id === 'sample-l-navarro').stage).toBe('proposal');
  await page.reload();
  await openModule(page, 'Sales pipeline');
  await expect(
    page
      .locator('.kanban-column')
      .filter({has: page.getByRole('heading', {name: /Proposal/})})
      .getByRole('heading', {name: 'Costa Rica · Arenal & Manuel Antonio', exact: true}),
  ).toBeVisible();
});

async function dragTo(page, name, column, {escape = false, shot} = {}) {
  const handle = page.getByRole('button', {name: 'Drag ' + name, exact: true});
  const box = await handle.boundingBox(),
    target = await page.locator(`.kanban-column[data-stage="${column}"]`).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 20, box.y + 20, {steps: 3});
  await page.mouse.move(target.x + target.width / 2, target.y + 40, {steps: 8});
  if (shot) {
    await mkdir('preview-screenshots/ux-pipeline', {recursive: true});
    await page.screenshot({path: 'preview-screenshots/ux-pipeline/' + shot});
  }
  if (escape) {
    await expect(
      page.getByRole('status').filter({hasText: 'press Escape to cancel'}),
    ).toBeVisible();
    await page.keyboard.press('Escape');
  }
  await page.mouse.up();
}
const column = (page, stage) => page.locator(`.kanban-column[data-stage="${stage}"]`);

test('CRM-03 dragging a card uses the same checks as the selector', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await loadSampleData(page);
  await openModule(page, 'Sales pipeline');
  // Escape cancels without saving.
  await dragTo(page, 'Orlando', 'qualified', {escape: true});
  await expect(
    column(page, 'new').getByRole('heading', {name: 'Orlando', exact: true}),
  ).toBeVisible();
  // A valid drop moves and persists.
  await dragTo(page, 'Orlando', 'qualified');
  await expect(
    column(page, 'qualified').getByRole('heading', {name: 'Orlando', exact: true}),
  ).toBeVisible();
  await expect(page.locator('.visually-hidden[aria-live]')).toContainText('Orlando moved to');
  // A refused drop leaves the card in place and explains why.
  const cr = 'Costa Rica · Arenal & Manuel Antonio';
  await dragTo(page, cr, 'won', {shot: '1440x900-light-dragging-refused-target.png'});
  await expect(
    column(page, 'proposal').getByRole('heading', {name: cr, exact: true}),
  ).toBeVisible();
  await expect(
    page
      .locator('.lead-card')
      .filter({has: page.getByRole('heading', {name: cr, exact: true})})
      .getByRole('alert'),
  ).toContainText('Won needs');
  await page.reload();
  await openModule(page, 'Sales pipeline');
  await expect(
    column(page, 'qualified').getByRole('heading', {name: 'Orlando', exact: true}),
  ).toBeVisible();
  await expect(
    column(page, 'proposal').getByRole('heading', {name: cr, exact: true}),
  ).toBeVisible();
  const ws = await readStoredWorkspace(page);
  expect(ws.leads.find((l) => l.id === 'sample-l-navarro').stage).toBe('proposal');
});

test('CRM-04 table view shares the filter and the checked stage change', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await loadSampleData(page);
  await openModule(page, 'Sales pipeline');
  await page.getByRole('button', {name: 'Table', exact: true}).click();
  const table = page.locator('.pipeline-table table');
  await expect(table.getByRole('columnheader', {name: 'Stage'})).toBeVisible();
  await page.getByLabel('Search opportunities').fill('Costa Rica');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await table
    .getByLabel('Move Costa Rica · Arenal & Manuel Antonio', {exact: true})
    .selectOption('won');
  await expect(table.getByRole('alert')).toContainText('Won needs');
  await page.getByLabel('Search opportunities').fill('Orlando');
  await table.getByLabel('Move Orlando', {exact: true}).selectOption('qualified');
  await expect(table.locator('tbody tr').first()).toContainText('Qualified');
  await mkdir('preview-screenshots/ux-pipeline', {recursive: true});
  await page.screenshot({
    path: 'preview-screenshots/ux-pipeline/1440x900-light-table.png',
    fullPage: true,
  });
  await page.getByRole('button', {name: 'Board', exact: true}).click();
  await expect(
    column(page, 'qualified').getByRole('heading', {name: 'Orlando', exact: true}),
  ).toBeVisible();
});
