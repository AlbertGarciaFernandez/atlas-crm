import {test,expect} from '@playwright/test';
test('itinerary edit persists and portal remains scoped and read-only',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Itinerary',exact:true}).click();
 await page.getByLabel('Trip',{exact:true}).selectOption('t2');
 if(await page.getByRole('tab',{name:'Itinerary',exact:true}).count()) await page.getByRole('tab',{name:'Itinerary',exact:true}).click();
 await expect(page.getByText('Tokyo neighborhood discovery (planned)',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Edit Tokyo neighborhood discovery (planned)',exact:true}).click();
 await page.getByRole('textbox',{name:'Activity',exact:true}).fill('Tokyo museum day');
 await page.getByRole('button',{name:'Save activity',exact:true}).click();
 await expect(page.getByText('Tokyo museum day',{exact:true})).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:'Traveler portal',exact:true}).click();
 await page.getByLabel('Trip',{exact:true}).selectOption('t2');
 await expect(page.getByText('Tokyo museum day',{exact:true})).toBeVisible();
 await expect(page.getByText('Disney park day (planned)',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:/Edit Tokyo/})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Print itinerary'})).toBeVisible();
});

test('TRIP-01 an activity linked to a service shows its status, keeps order and hides internal notes from travelers',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Reservations & payments',exact:true}).click();
 const day=await page.getByLabel('Service date',{exact:true}).getAttribute('min');
 await page.getByLabel('Service title',{exact:true}).fill('Demo park tickets');
 await page.getByLabel('Confirmation deadline',{exact:true}).fill(day);
 await page.getByLabel('Service booking',{exact:true}).selectOption('b1');
 await page.getByRole('button',{name:'Add service record'}).click();
 const service=page.locator('.reservation-record').filter({has:page.getByRole('heading',{name:'Demo park tickets',exact:true})});
 await expect(service).toBeVisible();

 await page.getByRole('tab',{name:'Itinerary',exact:true}).click();
 const add=async(title,{linked=false,suggested=false,note=''}={})=>{
  await page.getByLabel('Date',{exact:true}).fill(day);
  await page.getByRole('textbox',{name:'Activity',exact:true}).fill(title);
  await page.getByLabel('Local time',{exact:true}).fill('10:00');
  if(note)await page.getByLabel('Internal note (never shared)').fill(note);
  if(linked)await page.getByLabel('Linked service').selectOption({label:'Demo park tickets · planned'});
  if(suggested)await page.getByLabel('Suggestion only (not planned yet)').check();
  await page.getByRole('button',{name:'Add activity',exact:true}).click();
  await expect(page.getByText(title,{exact:true})).toBeVisible();
 };
 await add('Park entry',{linked:true,note:'Agency rate code DEMO-INTERNAL'});
 await add('Optional lunch idea',{suggested:true});
 await add('Afternoon show');
 const activity=title=>page.locator('.timeline-activity').filter({hasText:title});
 await expect(activity('Park entry')).toContainText('Planned activity · Demo park tickets');
 await expect(activity('Park entry')).toContainText('Internal note: Agency rate code DEMO-INTERNAL');
 await expect(activity('Optional lunch idea')).toContainText('Suggestion (not booked)');
 const order=()=>page.locator('.timeline-activity strong').allTextContents();
 const before=(await order()).filter(t=>['Park entry','Optional lunch idea','Afternoon show'].includes(t));
 expect(before).toEqual(['Park entry','Optional lunch idea','Afternoon show']);

 await page.getByRole('tab',{name:'Reservations & payments',exact:true}).click();
 await service.getByRole('combobox',{name:'Service status',exact:true}).selectOption('reserved');
 await service.getByRole('button',{name:'Save service status'}).click();
 await expect(service.getByText('Persisted status: reserved',{exact:true})).toBeVisible();
 await service.getByLabel('Service confirmation',{exact:true}).fill('DEMO-PARK-1');
 await service.getByRole('combobox',{name:'Service status',exact:true}).selectOption('confirmed');
 await service.getByRole('button',{name:'Save service status'}).click();
 await expect(service.getByText('Persisted status: confirmed',{exact:true})).toBeVisible();

 await page.reload();
 await page.getByRole('button',{name:'Trips & itineraries',exact:true}).click();
 await page.getByRole('tab',{name:'Itinerary',exact:true}).click();
 await expect(activity('Park entry')).toContainText('Confirmed service');
 expect((await order()).filter(t=>before.includes(t))).toEqual(before);

 await page.getByRole('button',{name:'Traveler portal',exact:true}).click();
 await expect(activity('Park entry')).toContainText('Confirmed service');
 await expect(activity('Optional lunch idea')).toContainText('Suggestion (not booked)');
 await expect(page.getByText(/DEMO-INTERNAL/)).toHaveCount(0);
 await expect(page.getByText(/Demo park tickets/)).toHaveCount(0);
});
