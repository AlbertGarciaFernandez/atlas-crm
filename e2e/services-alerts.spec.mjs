import {test, expect} from '@playwright/test';

const openReservations = async page => {
  await page.getByRole('button', {name:'Trips & itineraries', exact:true}).click();
  await page.getByRole('tab', {name:'Reservations & payments', exact:true}).click();
};
const openAlerts = page => page.getByRole('button', {name:'Alerts & deadlines', exact:true}).click();
const row = (page, title) => page.locator('.reservation-record').filter({
  has:page.getByRole('heading', {name:title, exact:true}),
});
const persisted = (service, status) => service.getByText(`Persisted status: ${status}`, {exact:true});
const save = service => service.getByRole('button', {name:'Save service status', exact:true});

async function addService(page, title) {
  await page.getByLabel('Service title', {exact:true}).fill(title);
  await page.getByLabel('Confirmation deadline', {exact:true}).fill('2026-01-01');
  await page.getByLabel('Service booking', {exact:true}).selectOption('b1');
  await page.getByRole('button', {name:'Add service record'}).click();
  const service = row(page, title);
  await expect(service).toBeVisible();
  return service;
}

async function holdWorkspaceWrites(page) {
  // Keep a real readwrite transaction active ahead of the application's write.
  await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('atlas-crm-demo-v1');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('workspace', 'readwrite');
      const store = tx.objectStore('workspace');
      let held = true;
      const keepAlive = () => {
        if (held) store.get('current').onsuccess = keepAlive;
      };
      window.releaseWorkspaceWrites = () => { held = false; };
      tx.oncomplete = () => db.close();
      tx.onabort = () => { db.close(); reject(tx.error); };
      store.get('current').onsuccess = () => { keepAlive(); resolve(); };
    };
  }));
  return () => page.evaluate(() => window.releaseWorkspaceWrites());
}

test('service status saves one transition at a time and clears the alert after reload', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-01-02T12:00:00Z'));
  await page.goto('/');
  await openReservations(page);
  const title = 'Demo hotel voucher';
  const service = await addService(page, title);
  const alert = page.getByText(`Confirm ${title}`, {exact:true});
  await openAlerts(page);
  await expect(alert).toBeVisible();
  await page.getByRole('button', {name:'Open source', exact:true}).click();
  await page.getByRole('tab', {name:'Reservations & payments', exact:true}).click();

  const status = service.getByRole('combobox', {name:'Service status', exact:true});
  const reference = service.getByLabel('Service confirmation', {exact:true});
  const originalForm = await service.locator('form').elementHandle();
  const release = await holdWorkspaceWrites(page);
  try {
    await status.selectOption('reserved');
    await save(service).click();
    await expect(save(service)).toBeDisabled();
    await expect(status).toBeDisabled();
    await expect(reference).toBeDisabled();
    await expect(service.getByRole('combobox', {name:'Linked booking', exact:true})).toBeDisabled();
    await expect(persisted(service, 'planned')).toBeVisible();
    await service.locator('form').dispatchEvent('submit', {bubbles:true,cancelable:true});
    await expect(service.getByRole('status')).toHaveText('Saving service…');
    await expect(service.getByRole('alert')).toHaveCount(0);
    await expect(page.locator('.notice')).not.toContainText('Another save is in progress');
  } finally {
    await release();
  }
  await expect(persisted(service, 'reserved')).toBeVisible();
  await expect(save(service)).toBeEnabled();
  expect(await originalForm.evaluate(form => form.isConnected)).toBe(true);

  await reference.fill('EXAMPLE-001');
  await status.selectOption('confirmed');
  await save(service).click();
  await expect(persisted(service, 'confirmed')).toBeVisible();
  await openAlerts(page);
  await expect(alert).toHaveCount(0);

  await page.reload();
  await openReservations(page);
  await expect(persisted(service, 'confirmed')).toBeVisible();
  await expect(reference).toHaveValue('EXAMPLE-001');
  await openAlerts(page);
  await expect(alert).toHaveCount(0);
});

test('a service row validates blank references and retains its draft on an aborted write', async ({page}) => {
  await page.goto('/');
  await openReservations(page);
  const service = await addService(page, 'Demo transfer');
  const other = await addService(page, 'Other demo service');
  const status = service.getByRole('combobox', {name:'Service status', exact:true});
  const reference = service.getByLabel('Service confirmation', {exact:true});
  const error = service.getByRole('alert');

  await status.selectOption('reserved');
  await save(service).click();
  await expect(service.locator('p').filter({hasText:/\breserved$/})).toBeVisible();
  await status.selectOption('confirmed');
  await reference.fill('   ');
  await save(service).click();
  await expect(error).toHaveText('Confirmation reference required.');
  await expect(other.getByRole('alert')).toHaveCount(0);
  await expect(persisted(service, 'reserved')).toBeVisible();

  await reference.fill('  EXAMPLE-002  ');
  await expect(error).toHaveCount(0);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name !== 'workspace') return put.apply(this, args);
      IDBObjectStore.prototype.put = put;
      const request = put.apply(this, args);
      this.transaction.abort();
      return request;
    };
  });
  await save(service).click();
  await expect(error).toHaveText('Could not save this service. Try again.');
  await expect(persisted(service, 'reserved')).toBeVisible();
  await expect(status).toHaveValue('confirmed');
  await expect(reference).toHaveValue('  EXAMPLE-002  ');
  await expect(other.getByRole('alert')).toHaveCount(0);

  await save(service).click();
  await expect(persisted(service, 'confirmed')).toBeVisible();
  await expect(reference).toHaveValue('EXAMPLE-002');
  await expect(error).toHaveCount(0);
});

test('an external service update refreshes saved fields without remounting an edited row', async ({page}) => {
  await page.goto('/');
  await openReservations(page);
  const service = await addService(page, 'Demo activity');
  const status = service.getByRole('combobox', {name:'Service status', exact:true});
  const reference = service.getByLabel('Service confirmation', {exact:true});
  await status.selectOption('reserved');
  await reference.fill('DRAFT-003');
  await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('atlas-crm-demo-v1');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('workspace', 'readwrite');
      const store = tx.objectStore('workspace');
      const read = store.get('current');
      read.onsuccess = () => {
        const workspace = read.result;
        const service = workspace.services.find(s => s.title === 'Demo activity');
        Object.assign(service, {status:'confirmed', reference:'EXTERNAL-003'});
        store.put(workspace, 'current');
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }));
  // An unrelated successful write publishes the latest workspace to the UI.
  await addService(page, 'Refresh demo workspace');
  await expect(reference).toHaveValue('DRAFT-003');
  await expect(persisted(service, 'confirmed')).toBeVisible();
  await expect(status).toHaveValue('reserved');
  await expect(save(service)).toBeDisabled();
  await expect(service.getByRole('alert')).toContainText('Choose an available status');
  await status.selectOption('confirmed');
  await save(service).click();
  await expect(save(service)).toBeEnabled();
  await page.reload();
  await openReservations(page);
  await expect(persisted(service, 'confirmed')).toBeVisible();
  await expect(reference).toHaveValue('DRAFT-003');
});

test('OPS-01 hotel details, superseded evidence and a reasoned cancellation survive reload', async ({page}) => {
  await page.goto('/');
  await openReservations(page);
  const title = 'Demo family hotel';
  await page.getByLabel('Service type', {exact:true}).selectOption('hotel');
  const date = page.getByLabel('Service date', {exact:true});
  const start = await date.getAttribute('min'), end = await date.getAttribute('max');
  await page.getByLabel('Check-in', {exact:true}).fill(start);
  await page.getByLabel('Check-out', {exact:true}).fill(end);
  await page.getByLabel('Room', {exact:true}).fill('Family room');
  const service = await addService(page, title);
  await expect(service.getByText(`Hotel: ${start} → ${end} · Family room`)).toBeVisible();

  const status = service.getByRole('combobox', {name:'Service status', exact:true});
  const reference = service.getByLabel('Service confirmation', {exact:true});
  await status.selectOption('reserved');
  await save(service).click();
  await expect(persisted(service, 'reserved')).toBeVisible();
  await reference.fill('DEMO-HOTEL-1');
  await status.selectOption('confirmed');
  await save(service).click();
  await expect(persisted(service, 'confirmed')).toBeVisible();

  // Stand-in for a reviewed document: attach evidence for the current reference.
  await page.evaluate(title => new Promise((resolve, reject) => {
    const open = indexedDB.open('atlas-crm-demo-v1');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction('workspace', 'readwrite'), store = tx.objectStore('workspace');
      const read = store.get('current');
      read.onsuccess = () => {
        const s = read.result.services.find(s => s.title === title);
        s.confirmationEvidence = {reviewedAt:'2026-01-01T00:00:00Z', reference:'DEMO-HOTEL-1', lines:[{line:1, excerpt:'Reference: DEMO-HOTEL-1'}]};
        store.put(read.result, 'current');
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }), title);
  await page.reload();
  await openReservations(page);
  await expect(service.getByText('Reviewed confirmation evidence')).toBeVisible();

  await reference.fill('DEMO-HOTEL-2');
  await save(service).click();
  await expect(service.getByRole('note')).toContainText('Review a new confirmation document');
  await expect(service.getByText('Reviewed confirmation evidence')).toHaveCount(0);
  await openAlerts(page);
  await expect(page.getByText(`Review confirmation for ${title}`, {exact:true})).toBeVisible();
  await page.getByRole('button', {name:'Trips & itineraries', exact:true}).click();
  await page.getByRole('tab', {name:'Reservations & payments', exact:true}).click();

  await status.selectOption('cancelled');
  await save(service).click();
  await expect(service.getByRole('alert')).toHaveText('Record why the service is cancelled.');
  await expect(persisted(service, 'confirmed')).toBeVisible();
  await service.getByLabel('Change reason', {exact:true}).fill('Family moved to another hotel');
  await save(service).click();
  await expect(persisted(service, 'cancelled')).toBeVisible();

  await page.reload();
  await openReservations(page);
  await expect(service.getByText(/Cancellation reason: Family moved to another hotel\. No refund was simulated/)).toBeVisible();
  await service.getByText('Change history (4)').click();
  await expect(service.getByText(/confirmed → confirmed · previous reference DEMO-HOTEL-1 · earlier reviewed evidence kept as history/)).toBeVisible();
  await openAlerts(page);
  await expect(page.getByText(`Review confirmation for ${title}`, {exact:true})).toHaveCount(0);
});

test.describe('AUTO-01 local reference date and next action', () => {
  test.use({timezoneId: 'Europe/Madrid'});
  test('an alert schedules a next-action task that resolves after completion and reload', async ({page}) => {
    // 00:30 in Madrid is still the previous day in UTC.
    await page.clock.setFixedTime(new Date('2026-01-02T00:30:00+01:00'));
    await page.goto('/');
    await openReservations(page);
    await addService(page, 'Demo ferry tickets');
    await openAlerts(page);
    await expect(page.getByLabel('Alert reference date')).toHaveValue('2026-01-02');
    const source = page.locator('.customer-trip').filter({hasText: 'Confirm Demo ferry tickets'});
    await source.getByRole('button', {name: 'Schedule next action'}).click();
    const form = page.getByRole('form', {name: 'Next action for Confirm Demo ferry tickets'});
    await expect(form.getByLabel('Next action date')).toHaveValue('2026-01-03');
    await form.getByLabel('Next action', {exact: true}).fill('Call supplier about ferry');
    await form.getByLabel('Next action date').fill('2026-01-02');
    await form.getByRole('button', {name: 'Save next action'}).click();
    const task = page.locator('.customer-trip').filter({hasText: 'Call supplier about ferry'});
    await expect(task).toBeVisible();
    await expect(source).toBeVisible();
    await task.getByRole('button', {name: 'Complete task'}).click();
    await expect(task).toHaveCount(0);
    await page.reload();
    await openAlerts(page);
    await expect(page.getByText('Call supplier about ferry')).toHaveCount(0);
    await expect(source).toBeVisible();
  });
});
