// DEMO-03 / UX-08 · scenario preview, copy offered, explicit confirmation, one versioned write.
import {test, expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {openModule} from './workspace-navigation.mjs';
import {readStoredWorkspace} from './workspace-db.mjs';

const panel = (page) => page.getByRole('region', {name: 'Demo scenarios'});
const flow = (page) => page.getByRole('region', {name: /Replace workspace with/});
/** Load a scenario through Settings without keeping a copy (the guided flow itself is tested above). */
async function loadScenario(page, name, referenceDate = '2026-12-04') {
  await page.goto('/#/settings');
  await panel(page).getByRole('radio', {name}).check();
  await panel(page).getByLabel('Reference date').fill(referenceDate);
  await panel(page).getByRole('button', {name: 'Preview replacement'}).click();
  await flow(page).getByLabel('Replace without keeping a copy').check();
  await flow(page)
    .getByLabel(/I understand that the current workspace/)
    .check();
  await flow(page).getByRole('button', {name: 'Replace workspace'}).click();
  await expect(page.getByRole('status', {name: 'Workspace notice'})).toContainText('replaced');
}

test('loading the empty scenario previews, offers a copy, replaces once and keeps later edits', async ({
  page,
}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/#/settings');
  await panel(page)
    .getByRole('radio', {name: /Empty workspace/})
    .check();
  await panel(page).getByLabel('Reference date').fill('2026-12-04');
  await panel(page).getByRole('button', {name: 'Preview replacement'}).click();
  await expect(flow(page).getByRole('row', {name: /^Customers/})).toHaveText(/Customers\s*4\s*0/);
  await expect(flow(page).getByRole('button', {name: 'Replace workspace'})).toBeDisabled();
  await mkdir('preview-screenshots/ux-scenarios', {recursive: true});
  await page.screenshot({
    path: 'preview-screenshots/ux-scenarios/1440x900-light-preview.png',
    fullPage: true,
  });
  const download = page.waitForEvent('download');
  await flow(page).getByRole('button', {name: 'Download a copy first'}).click();
  expect((await download).suggestedFilename()).toBe('atlas-local-archive.json');
  await expect(flow(page).getByLabel('Replace without keeping a copy')).toHaveCount(0);
  await flow(page)
    .getByLabel(/I understand that the current workspace/)
    .check();
  await flow(page).getByRole('button', {name: 'Replace workspace'}).click();
  await expect(page.getByRole('status', {name: 'Workspace notice'})).toHaveText(
    'Workspace replaced with “Empty workspace”.',
  );
  let ws = await readStoredWorkspace(page);
  expect(ws.travel.customers).toHaveLength(0);
  expect(ws.leads).toHaveLength(0);
  expect(ws.suppliers.length).toBeGreaterThan(100);
  expect(ws.scenario).toMatchObject({
    key: 'empty',
    referenceDate: '2026-12-04',
    generatorVersion: 1,
    seed: 1,
  });
  // An edit after loading, then the same scenario and date: Load is a no-op, recreating is a separate step.
  await openModule(page, 'Customers');
  await page.getByRole('button', {name: 'New customer'}).click();
  await page.getByLabel('Name', {exact: true}).fill('Edit after load');
  await page.getByRole('button', {name: 'Add customer'}).click();
  await expect(page.getByRole('button', {name: 'Edit after load'})).toBeVisible();
  await page.reload();
  await openModule(page, 'Settings');
  await expect(panel(page)).toContainText(
    'Loaded from “Empty workspace”, reference date 2026-12-04',
  );
  await panel(page)
    .getByRole('radio', {name: /Empty workspace/})
    .check();
  await panel(page).getByLabel('Reference date').fill('2026-12-04');
  await expect(panel(page).getByRole('status')).toContainText('already loaded');
  await expect(panel(page).getByRole('button', {name: 'Preview replacement'})).toHaveCount(0);
  await panel(page).getByRole('button', {name: 'Recreate from scratch…'}).click();
  await expect(flow(page).getByRole('row', {name: /^Customers/})).toHaveText(/Customers\s*1\s*0/);
  await flow(page).getByRole('button', {name: 'Cancel'}).click();
  ws = await readStoredWorkspace(page);
  expect(ws.travel.customers.map((c) => c.name)).toEqual(['Edit after load']);
});

test('a failed copy is not a copy: replacing needs a new explicit decision', async ({page}) => {
  await page.goto('/#/settings');
  await panel(page).getByRole('button', {name: 'Preview replacement'}).click();
  await page.evaluate(() => {
    URL.createObjectURL = () => {
      throw new Error('Simulated storage failure.');
    };
  });
  const before = await readStoredWorkspace(page);
  await flow(page).getByLabel('Replace without keeping a copy').check();
  await flow(page).getByRole('button', {name: 'Download a copy first'}).click();
  await expect(flow(page).getByRole('alert')).toContainText(
    'The copy failed: Simulated storage failure. Nothing was replaced.',
  );
  await expect(flow(page).getByLabel('Replace without keeping a copy')).not.toBeChecked();
  await flow(page)
    .getByLabel(/I understand that the current workspace/)
    .check();
  await expect(flow(page).getByRole('button', {name: 'Replace workspace'})).toBeDisabled();
  expect(await readStoredWorkspace(page)).toEqual(before);
  await flow(page).getByLabel('Replace without keeping a copy').check();
  await flow(page).getByRole('button', {name: 'Replace workspace'}).click();
  await expect(page.getByRole('status', {name: 'Workspace notice'})).toHaveText(
    /Workspace replaced/,
  );
  expect((await readStoredWorkspace(page)).scenario.key).toBe('original-samples');
});

test('a change from another tab makes the replacement fail with nothing replaced', async ({
  page,
  context,
}) => {
  await page.goto('/#/settings');
  await panel(page)
    .getByRole('radio', {name: /Empty workspace/})
    .check();
  await panel(page).getByRole('button', {name: 'Preview replacement'}).click();
  await flow(page).getByLabel('Replace without keeping a copy').check();
  await flow(page)
    .getByLabel(/I understand that the current workspace/)
    .check();
  const other = await context.newPage();
  await other.goto('/');
  await openModule(other, 'Customers');
  await other.getByRole('button', {name: 'New customer'}).click();
  await other.getByLabel('Name', {exact: true}).fill('Other tab customer');
  await other.getByRole('button', {name: 'Add customer'}).click();
  await expect(other.getByRole('button', {name: 'Other tab customer'})).toBeVisible();
  await flow(page).getByRole('button', {name: 'Replace workspace'}).click();
  await expect(page.getByRole('status', {name: 'Workspace notice'})).toContainText(
    'No data was changed',
  );
  const ws = await readStoredWorkspace(page);
  expect(ws.travel.customers.some((c) => c.name === 'Other tab customer')).toBe(true);
  expect(ws.scenario).toBeUndefined();
});

test('DEMO-02 the Full scenario loads twelve stories dated from the reference date', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-04T10:00:00'));
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/#/settings');
  await panel(page)
    .getByRole('radio', {name: /Full agency/})
    .check();
  await panel(page).getByLabel('Reference date').fill('2026-12-04');
  await panel(page).getByRole('button', {name: 'Preview replacement'}).click();
  await expect(flow(page).getByRole('row', {name: /^Customers/})).toHaveText(/Customers\s*4\s*12/);
  await flow(page).getByLabel('Replace without keeping a copy').check();
  await flow(page)
    .getByLabel(/I understand that the current workspace/)
    .check();
  await flow(page).getByRole('button', {name: 'Replace workspace'}).click();
  await expect(page.getByRole('status', {name: 'Workspace notice'})).toHaveText(
    'Workspace replaced with “Full agency (12 stories)”.',
  );
  const ws = await readStoredWorkspace(page);
  expect(ws.scenario).toMatchObject({key: 'full', referenceDate: '2026-12-04'});
  expect(ws.travel.customers).toHaveLength(12);

  await openModule(page, 'Sales pipeline');
  const column = (stage) =>
    page.locator('.kanban-column').filter({has: page.getByRole('heading', {name: stage})});
  for (const [stage, title] of [
    [/^New/, 'Australia Discovery'],
    [/^Qualified/, 'Mexico & Caribbean'],
    [/^Proposal/, 'Japan Grand Tour'],
    [/^Won/, 'Disneyland Paris'],
    [/^Lost/, 'New York city break'],
  ])
    await expect(column(stage).getByRole('heading', {name: title, exact: true})).toBeVisible();
  await mkdir('preview-screenshots/ux-scenarios', {recursive: true});
  await page.screenshot({
    path: 'preview-screenshots/ux-scenarios/1440x900-light-full-pipeline.png',
    fullPage: true,
  });

  await openModule(page, 'Trips & itineraries');
  const files = page.getByRole('region', {name: 'Trip files'});
  await expect(files.getByRole('row', {name: /^Disneyland Paris/})).toContainText('Upcoming');
  await expect(files.getByRole('row', {name: /^Lisbon and Porto/})).toContainText('Completed');
  await expect(files.getByRole('row', {name: /^Mexico & Caribbean/})).toContainText('Quoting');
});

test('DEMO-04 the demo PDF downloads, is read locally and confirms the hotel only after review', async ({
  page,
}) => {
  await page.goto('/#/settings');
  await panel(page)
    .getByRole('radio', {name: /Full agency/})
    .check();
  await panel(page).getByLabel('Reference date').fill('2026-12-04');
  await panel(page).getByRole('button', {name: 'Preview replacement'}).click();
  await expect(flow(page).getByRole('row', {name: /^Attachments/})).toHaveText(
    /Attachments\s*0\s*1/,
  );
  await flow(page).getByLabel('Replace without keeping a copy').check();
  await flow(page)
    .getByLabel(/I understand that the current workspace/)
    .check();
  await flow(page).getByRole('button', {name: 'Replace workspace'}).click();
  await expect(page.getByRole('status', {name: 'Workspace notice'})).toContainText('replaced');

  await openModule(page, 'Trips & itineraries');
  await page
    .getByRole('region', {name: 'Trip files'})
    .getByRole('link', {name: 'Seville and Granada'})
    .click();
  await page.getByRole('tab', {name: 'Documents', exact: true}).click();
  const title = 'Seville hotel confirmation (demo)';
  const download = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Download ' + title}).click();
  expect((await download).suggestedFilename()).toBe('seville-hotel-confirmation-demo.pdf');

  await page.getByRole('button', {name: `Review ${title} as confirmation`}).click();
  const values = page.getByRole('table', {name: 'Extracted values'});
  await expect(values.getByRole('row').filter({hasText: 'Reference'})).toContainText(
    'page 1, line 6: Booking reference: DEMO-SEV-4821',
    {timeout: 20000},
  );
  await expect(values.getByRole('row').filter({hasText: 'Supplier'})).toContainText(
    'Example Tour Operator (fictional)',
  );
  const confirm = page.getByRole('button', {name: 'Confirm service from attachment'});
  await page
    .getByLabel('Service to confirm')
    .selectOption({label: 'Hotel in Seville · 2027-01-13'});
  await expect(confirm).toBeDisabled();
  await page.getByLabel(/I checked these values/).check();
  await confirm.click();
  await expect(page.getByText(/Reviewed confirmation recorded from this attachment/)).toBeVisible();
  const ws = await readStoredWorkspace(page);
  const hotel = ws.services.find((s) => s.title === 'Hotel in Seville');
  expect(hotel).toMatchObject({status: 'confirmed', reference: 'DEMO-SEV-4821'});
  expect(hotel.confirmationEvidence.source.documentId).toBe(ws.tripDocuments[0].id);
});

test('MOD-03 the travel file header shows the derived status, balance and next alert', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-04T10:00:00'));
  await page.setViewportSize({width: 1440, height: 900});
  await loadScenario(page, /Cruise specialist/);

  await openModule(page, 'Trips & itineraries');
  await page
    .getByRole('region', {name: 'Trip files'})
    .getByRole('link', {name: 'Greek islands cruise'})
    .click();
  const status = page.locator('dl[aria-label="Travel file status"]');
  await expect(status).toContainText('Upcoming');
  await expect(status).toContainText('departs 2026-12-29');
  await expect(status).toContainText('outstanding of');
  await expect(status).toContainText('overdue since 2026-11-29');
  await expect(page.getByText('File stage')).toHaveCount(0);
  await mkdir('preview-screenshots/ux-modules', {recursive: true});
  await page.screenshot({path: 'preview-screenshots/ux-modules/1440x900-light-file-header.png'});
  await status.getByRole('button', {name: 'Open reservations & payments'}).click();
  await expect(page).toHaveURL(/\/reservations$/);
  await expect(
    page.getByRole('tab', {name: 'Reservations & payments', exact: true}),
  ).toHaveAttribute('aria-selected', 'true');
});

test('MOD-03 file activity lists recorded events with links; Overview opens the create panels', async ({
  page,
}) => {
  await loadScenario(page, /Full agency/);
  await openModule(page, 'Trips & itineraries');
  await page
    .getByRole('region', {name: 'Trip files'})
    .getByRole('link', {name: 'Orlando Family Adventure'})
    .click();
  await page.getByRole('button', {name: 'Attach a document'}).click();
  await expect(page).toHaveURL(/\/documents$/);
  await expect(page.getByLabel('Document title', {exact: true})).toBeVisible();
  await page.getByRole('tab', {name: 'Activity', exact: true}).click();
  const log = page.getByRole('region', {name: 'File activity'});
  // Inquiry, acceptance, payment, hotel reserved + confirmed, flight reserved, the email note.
  await expect(log.getByRole('listitem')).toHaveCount(7);
  await expect(log.getByRole('listitem').first()).toContainText('Service confirmed');
  await expect(log.getByRole('listitem').last()).toContainText('Inquiry received');
  await expect(log.getByRole('list')).not.toContainText(/quote created|due/i);
  await log
    .getByRole('button', {name: /Open Reservations & payments for: Payment recorded/})
    .click();
  await expect(page).toHaveURL(/\/reservations$/);
});
