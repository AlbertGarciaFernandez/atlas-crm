import {openModule} from './workspace-navigation.mjs';
import {test,expect} from '@playwright/test';
async function openWorkspace(page,testInfo){
 const diagnostics=[];
 page.on('requestfailed',request=>diagnostics.push(`request ${request.url()}: ${request.failure()?.errorText}`));
 page.on('response',response=>{
  if(response.status()>=400||new URL(response.url()).pathname==='/react/app.js')diagnostics.push(`HTTP ${response.status()} ${response.url()}`);
 });
 page.on('pageerror',error=>diagnostics.push(`page error: ${error.message}`));
 page.on('console',message=>{if(message.type()==='error')diagnostics.push(`console: ${message.text()}`);});
 try{
  const [script,html]=await Promise.all([
   page.waitForResponse(response=>new URL(response.url()).pathname==='/react/app.js',{timeout:10000}),
   page.goto('/',{timeout:10000})
  ]);
  expect(html?.status(),'Atlas startup: root HTTP status').toBe(200);
  expect(script.status(),'Atlas startup: React bundle HTTP status').toBe(200);
  await expect(page.getByRole('heading',{name:'Today at the agency'}),'Atlas startup: React shell must render').toBeVisible();
 }catch(error){
  await testInfo.attach('atlas-startup',{body:diagnostics.join('\n')||'No browser network or runtime diagnostic was reported.',contentType:'text/plain'});
  throw new Error('Atlas startup failed before any feature interaction.',{cause:error});
 }
}
test('root is React and synthetic showcase contains four journeys',async({page},testInfo)=>{
  await openWorkspace(page,testInfo);
  await page.getByRole('button',{name:'Intelligence',exact:true}).click();
  await expect(page.getByRole('button',{name:'Atlas Copilot',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Japan · Tokyo & Kyoto',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Western Mediterranean cruise',exact:true})).toBeVisible();
 // The internal legacy preview is not offered from the product navigation.
 await expect(page.getByRole('link',{name:/Legacy/})).toHaveCount(0);
});
test('mobile root layout keeps page within viewport',async({page},testInfo)=>{
 await page.setViewportSize({width:390,height:844});await openWorkspace(page,testInfo);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.getByRole('button',{name:'Toggle navigation'}).click();
 await openModule(page,'Supplier intelligence');
 await expect(page.getByRole('heading',{name:'Supplier intelligence'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test('overview figures and trips open their records and never overwrite local edits',async({page},testInfo)=>{
 await openWorkspace(page,testInfo);
 await page.getByRole('button',{name:'Orlando',exact:true}).click();
 await expect(page).toHaveURL(/#\/trips\/t1\/overview$/);
 await expect(page.getByRole('heading',{name:'Orlando',exact:true})).toBeVisible();
 await page.getByRole('tab',{name:'Itinerary',exact:true}).click();
 await page.getByRole('textbox',{name:'Activity',exact:true}).fill('Retained local practice edit');
 await page.getByRole('button',{name:'Add activity',exact:true}).click();
 await expect(page.getByText('Retained local practice edit',{exact:true})).toBeVisible();
 await page.goto('/');
 await page.getByRole('button',{name:'Orlando',exact:true}).click();
 await page.getByRole('tab',{name:'Itinerary',exact:true}).click();
 await page.reload();
 await expect(page.getByText('Retained local practice edit',{exact:true})).toBeVisible();
 await page.goto('/');
 const figures=page.getByRole('group',{name:'Agency figures'});
 await figures.getByRole('button',{name:/^Customer balances due/}).click();
 await expect(page).toHaveURL(/#\/bookings$/);
 await page.goto('/');
 await figures.getByRole('button',{name:/^Commission to collect/}).click();
 await expect(page).toHaveURL(/#\/commission-ledger$/);
 await page.goto('/');
 await page.getByRole('button',{name:'Travel files'}).click();
 await expect(page).toHaveURL(/#\/trips$/);
});

test('REL-01 the app runs under the shipped CSP with no violations, serves modules as JavaScript and starts and saves quickly',async({page},testInfo)=>{
 await page.addInitScript(()=>{window.__cspViolations=[];document.addEventListener('securitypolicyviolation',e=>window.__cspViolations.push(e.violatedDirective+' '+e.blockedURI));});
 const t0=Date.now();const response=await page.goto('/');
 expect(response.headers()['content-security-policy']).toContain("default-src 'self'");
 await expect(page.getByRole('heading',{name:'Today at the agency'})).toBeVisible();const startup=Date.now()-t0;
  for(const name of ['Customers','Sales pipeline','Automation center','Communication center','Trips & itineraries'])await openModule(page,name);
 await page.getByRole('tab',{name:'Client pack',exact:true}).click();await page.getByRole('button',{name:'Show publication preview'}).click();
 const t1=Date.now();await page.getByRole('tab',{name:'Destination guide',exact:true}).click();await page.getByLabel('Guide title',{exact:true}).fill('Example timing entry');await page.getByLabel('Travel recommendation',{exact:true}).fill('Timing');await page.getByRole('button',{name:'Add guide entry',exact:true}).click();await expect(page.locator('.guide-grid h3',{hasText:'Example timing entry'}).first()).toBeVisible();const save=Date.now()-t1;
 testInfo.annotations.push({type:'startup-ms',description:String(startup)},{type:'save-ms',description:String(save)});
 expect(startup,'startup under 5 s on the small fixture').toBeLessThan(5000);expect(save,'save under 2 s').toBeLessThan(2000);
 expect(await page.evaluate(()=>window.__cspViolations)).toEqual([]);
 for(const path of ['/react/pdf.worker.mjs','/react/app.js','/store.mjs']){const r=await page.request.get(path);expect(r.status(),path).toBe(200);expect(r.headers()['content-type'],path).toMatch(/javascript/);}
 for(const path of ['/react/','/legacy.html']){const r=await page.request.get(path);expect(r.status(),path).toBe(200);}
 await page.goto('/legacy.html');await expect(page.locator('body')).not.toBeEmpty();
 expect(await page.evaluate(()=>window.__cspViolations)).toEqual([]);
});
