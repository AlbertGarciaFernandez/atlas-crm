import {test,expect} from '@playwright/test';
async function bookQuote(page){
 await page.goto('/');await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Quotes',exact:true}).click();
 await page.getByLabel('Quote title',{exact:true}).fill('Demo cruise package');
 await page.getByLabel('Service 1',{exact:true}).fill('Cabin');
 await page.getByLabel('Quantity 1',{exact:true}).fill('2');
 await page.getByLabel('Unit EUR 1',{exact:true}).fill('1000');
 await page.getByRole('button',{name:'Save itemized quote'}).click();
 const row=page.getByRole('row').filter({hasText:'Demo cruise package'});
 page.once('dialog',d=>d.accept());await row.getByRole('button',{name:'Approve quote'}).click();
 await row.getByRole('button',{name:'Review & convert'}).click();
 await page.getByLabel('Booking supplier',{exact:true}).selectOption('public-0');
 await page.getByLabel('Supplier confirmation reference').fill('DEMO-EXAMPLE-001');
 await page.getByLabel('Deposit EUR',{exact:true}).fill('300');
 await page.getByLabel('Deposit due',{exact:true}).fill('2027-01-01');
 await page.getByLabel('Balance due',{exact:true}).fill('2027-03-01');
 await page.getByLabel('Acceptance source').selectOption('email');await page.getByLabel('I recorded customer acceptance and a simulated supplier confirmation').check();
 await page.getByRole('button',{name:'Record booking from quote'}).click();
 await expect(row.getByText('Recorded booking',{exact:true})).toBeVisible();
 await expect(page.getByText(/^Booking recorded/)).toBeVisible();
 return row;
}
test('itemized quote becomes one recorded booking with payment schedule',async({page})=>{
 await bookQuote(page);
 const acceptance=await page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('atlas-crm-demo-v1');r.onsuccess=()=>{const db=r.result,g=db.transaction('workspace').objectStore('workspace').get('current');g.onsuccess=()=>{db.close();const w=g.result,a=w.acceptances?.[0],b=w.travel.bookings.find(x=>x.acceptanceId===a?.id);resolve(a&&{source:a.source,effectiveDate:a.effectiveDate,simulated:a.simulated,linked:b?.reference});};};}));
 expect(acceptance).toEqual({source:'email',effectiveDate:null,simulated:true,linked:'DEMO-EXAMPLE-001'});
 await page.getByRole('tab',{name:'Reservations & payments',exact:true}).click();
 await expect(page.getByText(/DEMO-EXAMPLE-001/)).toBeVisible();
 await expect(page.getByRole('cell',{name:'Deposit',exact:true})).toBeVisible();
});

test('FIN-02 payment plan adjusts with a reason and a refund points at its receipt after reload',async({page})=>{
 await bookQuote(page);
 await page.getByRole('tab',{name:'Reservations & payments',exact:true}).click();
 const record=page.locator('.reservation-record').filter({hasText:'DEMO-EXAMPLE-001'});
 await record.getByLabel('Payment EUR',{exact:true}).fill('400');
 await record.getByLabel('Receipt reference',{exact:true}).fill('R-DEMO-1');
 await record.getByRole('button',{name:/^Record payment for/}).click();
 await expect(record.getByText(/€1,600\.00 outstanding/)).toBeVisible();

 await record.getByText('Adjust payment plan',{exact:true}).click();
 const plan=record.getByLabel(/^Balance installments/);
 await expect(plan).toHaveValue('2027-03-01 1700.00');
 await plan.fill('2027-02-15 1700');
 await record.getByLabel('Plan change reason',{exact:true}).fill('Customer asked for an earlier date');
 await record.getByRole('button',{name:/^Save payment plan/}).click();
 await expect(record.getByRole('alert')).toContainText('already has payments applied');
 await plan.fill('2027-03-01 1000\n2027-03-20 700,00');
 await record.getByRole('button',{name:/^Save payment plan/}).click();
 await expect(record.getByRole('cell',{name:'Balance 2',exact:true})).toBeVisible();
 await expect(record.getByText(/1 earlier plan\(s\) kept · last change: Customer asked for an earlier date/)).toBeVisible();

 await record.getByText('Record refund adjustment',{exact:true}).click();
 const refund=async()=>{
  await record.getByLabel('Refund EUR',{exact:true}).fill('50');
  await record.getByLabel('Refund reference',{exact:true}).fill('RF-DEMO-1');
  await record.getByLabel('Refund reason',{exact:true}).fill('Transfer removed');
  await record.getByRole('button',{name:/^Record refund for/}).click();
 };
 await refund();
 await expect(record.getByText(/€1,650\.00 outstanding/)).toBeVisible();
 await refund();// identical retry changes nothing
 await page.reload();
 await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Reservations & payments',exact:true}).click();
 await expect(record.getByText(/€1,650\.00 outstanding/)).toBeVisible();
 await record.getByText('Recorded payment history',{exact:true}).click();
 await expect(record.getByText(/RF-DEMO-1 · against R-DEMO-1 · Transfer removed/)).toHaveCount(1);
 await expect(record.getByText(/R-DEMO-1$/)).toBeVisible();
});
