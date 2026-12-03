import {test,expect} from '@playwright/test';
// DEMO-02 · Script steps 1–4 (parks + cruise) through the UI only. Synthetic family, fixed clock.
// Reads as the manual demo script: each step ends with what must be true after saving.
test.use({timezoneId:'Europe/Madrid'});
const workspace=page=>page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('atlas-crm-demo-v1');r.onsuccess=()=>{const db=r.result,g=db.transaction('workspace').objectStore('workspace').get('current');g.onsuccess=()=>{db.close();resolve(g.result);};};}));
test('H2 connected sale: inquiry → comparison → reviewed Beta quote → one accepted booking',async({page})=>{
 await page.clock.setFixedTime(new Date('2027-04-01T10:00:00+02:00'));
 await page.goto('/');
 const sourcing=page.locator('section.panel').filter({has:page.getByRole('heading',{name:'Supplier sourcing & commissions'})});

 // Fixture: a fictional family, consent off, created like any operator would.
 await page.getByRole('button',{name:'Customers',exact:true}).click();
 await page.getByLabel('Name',{exact:true}).fill('Familia Demo');
 await page.getByLabel('Last name',{exact:true}).fill('Parques');
 await page.getByLabel('Email',{exact:true}).fill('familia-demo@example.invalid');
 await expect(page.getByLabel('Newsletter consent recorded')).not.toBeChecked();
 await page.getByRole('button',{name:'Add customer'}).click();
 await page.getByRole('button',{name:/^Familia Demo Parques/}).click();

 // Step 1 · Register the multiproduct inquiry and create its travel file.
 await page.getByRole('tab',{name:'Inquiries',exact:true}).click();
 await page.getByLabel('Inquiry destination',{exact:true}).fill('Orlando parks and Caribbean cruise');
 await page.getByLabel('Travel type',{exact:true}).selectOption('theme-parks');
 await page.getByLabel('Budget EUR',{exact:true}).fill('4000');
 await page.getByLabel('Preferred start',{exact:true}).fill('2027-07-01');
 await page.getByLabel('Preferred end',{exact:true}).fill('2027-07-10');
 await page.getByLabel('Adults',{exact:true}).fill('2');
 await page.getByLabel('Children',{exact:true}).fill('1');
 for(const p of ['disney','cruise','hotel','transfer'])await page.getByRole('checkbox',{name:p,exact:true}).check();
 await page.getByRole('button',{name:'Add inquiry',exact:true}).click();
 await page.getByRole('button',{name:'Create trip from inquiry',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Orlando parks and Caribbean cruise',level:2})).toBeVisible();
 let w=await workspace(page);
 const lead=w.leads.find(l=>l.destination==='Orlando parks and Caribbean cruise');
 expect(lead.stage).toBe('qualified');expect(lead.brief.products).toEqual(['disney','cruise','hotel','transfer']);
 const tripId=lead.tripId;expect(w.travel.trips.filter(t=>t.destination==='Orlando parks and Caribbean cruise')).toHaveLength(1);
 // Back on the customer the inquiry reopens the same trip instead of creating another one.
 await page.getByRole('button',{name:'Customers',exact:true}).click();
 await page.getByRole('button',{name:/^Familia Demo Parques/}).click();
 await page.getByRole('tab',{name:'Inquiries',exact:true}).click();
 await expect(page.getByRole('button',{name:'Create trip from inquiry'})).toHaveCount(0);
 await page.getByRole('button',{name:'Open inquiry trip',exact:true}).click();
 await expect(page).toHaveURL(new RegExp('#/trips/'+tripId+'/'));

 // Step 2 · Compare three fictional equivalent quotes; budget and dates come from the inquiry.
 await page.getByRole('tab',{name:'Suppliers',exact:true}).click();
 await expect(page.getByLabel('Customer budget EUR')).toHaveValue('4000.00');
 await page.getByLabel('Supplier category').selectOption('');await page.getByRole('button',{name:'Add option'}).click();
 const quotes=[['public-0','3700','3000','17'],['public-3','3500','2800','14'],['public-4','3450','2700','']];
 for(const [i,[supplier,price,base,gross]] of quotes.entries()){
  await page.getByLabel('Sourcing supplier '+(i+1),{exact:true}).selectOption(supplier);
  await sourcing.getByLabel('Total price EUR',{exact:true}).nth(i).fill(price);
  await sourcing.getByLabel('Commissionable amount EUR',{exact:true}).nth(i).fill(base);
  if(gross)await sourcing.getByLabel('Manual gross % (optional estimate)',{exact:true}).nth(i).fill(gross);
  await sourcing.getByLabel('Atlas share % (confirm contract)').nth(i).fill('80');
  await sourcing.getByLabel('Required deposit EUR').nth(i).fill('500');
  await sourcing.getByLabel('I checked route, dates, service and availability').nth(i).check();
 }
 await page.getByRole('button',{name:'Compare suppliers'}).click();
 const results=sourcing.locator('table').last();
 await expect(results.getByRole('row').nth(1)).toContainText('€408.00');
 await expect(results.getByRole('row').nth(1)).toContainText('Highest known estimate within budget');
 await expect(results.getByRole('row').nth(2)).toContainText('€313.60');
 await expect(results.getByRole('row').nth(3)).toContainText('Unknown');
 await expect(results.getByRole('row').nth(3)).toContainText('Lowest comparable price');

 // Step 3 · Choose Beta for fit and terms, record why, then approve its quote.
 await page.getByLabel('Selected supplier',{exact:true}).selectOption('public-3');
 await page.getByLabel('Draft proposal title').fill('Beta · parks and cruise');
 await page.getByLabel('Decision reason').fill('Better cabin fit and refundable terms');
 await page.getByLabel('I reviewed the quote, commission terms and customer suitability').check();
 await page.getByRole('button',{name:'Create supplier-linked draft'}).click();
 await page.getByRole('tab',{name:'Quotes',exact:true}).click();
 const row=page.getByRole('row').filter({hasText:'Beta · parks and cruise'});
 await expect(row).toContainText('€3,500.00');
 page.on('dialog',d=>void d.accept());
 await row.getByRole('button',{name:'Approve quote'}).click();
 w=await workspace(page);
 const beta=w.proposals.find(p=>p.title==='Beta · parks and cruise');
 expect(beta.status).toBe('approved');
 const selection=w.sourcingEvidence.find(e=>e.proposalId===beta.id).selection;
 expect([selection.supplierId,selection.priceCents,selection.baseCents,selection.shareBp,selection.reason]).toEqual(['public-3','350000','280000',8000,'Better cabin fit and refundable terms']);
 expect(selection.alternatives.map(a=>a.supplierId)).toEqual(['public-0','public-4']);
 expect(w.leads.find(l=>l.id===lead.id)).toMatchObject({stage:'proposal',proposalId:beta.id});

 // Step 4 · Record the simulated acceptance and booking DEMO-BETA-001: deposit 500 € and two installments.
 const convert=async()=>{
  await page.getByRole('row').filter({hasText:'Beta · parks and cruise'}).getByRole('button',{name:'Review & convert'}).click();
  const form=page.locator('form').filter({hasText:'Record accepted quote as booking'});
  await expect(form.getByLabel('Selected supplier quote')).toContainText('Decision reason: Better cabin fit and refundable terms');
  await expect(form.getByLabel('Deposit EUR',{exact:true})).toHaveValue('500.00');
  await form.getByLabel('Supplier confirmation reference').fill('DEMO-BETA-001');
  await form.getByLabel('Deposit due',{exact:true}).fill('2027-04-15');
  await form.getByLabel('Balance due',{exact:true}).fill('2027-06-01');
  await form.getByLabel('Balance installments').selectOption('2');
  await form.getByLabel('Acceptance source').selectOption('email');
  await form.getByLabel('I recorded customer acceptance and a simulated supplier confirmation').check();
  await form.getByRole('button',{name:'Record booking from quote'}).click();
 };
 await convert();
 await expect(page.getByText('Booking recorded; the inquiry is marked won.')).toBeVisible();

 // After reload: same IDs and amounts, one booking, the inquiry won by this revision only.
 await page.reload();
 w=await workspace(page);
 const bookings=w.travel.bookings.filter(b=>b.proposalId===beta.id);
 expect(bookings).toHaveLength(1);
 expect([bookings[0].reference,bookings[0].total,bookings[0].schedule.depositCents,bookings[0].schedule.balanceInstallments.map(x=>x.amount)]).toEqual(['DEMO-BETA-001',350000,50000,[150000,150000]]);
 expect(w.leads.find(l=>l.id===lead.id)).toMatchObject({stage:'won',proposalId:beta.id,tripId});
 expect(w.acceptances.filter(a=>a.proposalId===beta.id)).toHaveLength(1);
 expect(w.acceptances[0]).toMatchObject({source:'email',effectiveDate:null,simulated:true,amountCents:350000});
 await page.getByRole('tab',{name:'Reservations & payments',exact:true}).click();
 await expect(page.getByText(/DEMO-BETA-001/).first()).toBeVisible();
 await expect(page.getByText(/Recorded before acceptance details existed/)).toHaveCount(0);
 // The converted quote no longer offers conversion, so a retry cannot create a second booking.
 await page.getByRole('tab',{name:'Quotes',exact:true}).click();
 await expect(page.getByRole('row').filter({hasText:'Beta · parks and cruise'}).getByRole('button',{name:'Review & convert'})).toHaveCount(0);
});
