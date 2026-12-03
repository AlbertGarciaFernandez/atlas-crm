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
  await expect(page.getByRole('heading',{name:'Travel operations'}),'Atlas startup: React shell must render').toBeVisible();
 }catch(error){
  await testInfo.attach('atlas-startup',{body:diagnostics.join('\n')||'No browser network or runtime diagnostic was reported.',contentType:'text/plain'});
  throw new Error('Atlas startup failed before any feature interaction.',{cause:error});
 }
}
test('root is React and synthetic showcase contains four journeys',async({page},testInfo)=>{
 await openWorkspace(page,testInfo);
 await expect(page.getByRole('button',{name:'Atlas Copilot',exact:true})).toBeVisible();
 await expect(page.getByRole('cell',{name:'Japan · Tokyo & Kyoto',exact:true})).toBeVisible();
 await expect(page.getByRole('cell',{name:'Western Mediterranean cruise',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Legacy interface ↗'})).toHaveAttribute('href',/legacy\.html$/);
});
test('mobile root layout keeps page within viewport',async({page},testInfo)=>{
 await page.setViewportSize({width:390,height:844});await openWorkspace(page,testInfo);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.getByRole('button',{name:'Toggle navigation'}).click();
 await page.getByRole('button',{name:'Supplier intelligence',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Supplier intelligence'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test('demo entry opens seeded files and never overwrites local edits',async({page},testInfo)=>{
 await openWorkspace(page,testInfo);
 await expect(page.getByText('Demo data · Saved in this browser',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Explore sample data'}).click();
 await expect(page).toHaveURL(/#\/trips\/t1\/overview$/);
 await expect(page.getByRole('heading',{name:'Orlando',exact:true})).toBeVisible();
 await page.getByRole('tab',{name:'Itinerary',exact:true}).click();
 await page.getByRole('textbox',{name:'Activity',exact:true}).fill('Retained local practice edit');
 await page.getByRole('button',{name:'Add activity',exact:true}).click();
 await expect(page.getByText('Retained local practice edit',{exact:true})).toBeVisible();
 await page.goto('/');
 await page.getByRole('link',{name:'Review the sample itinerary'}).click();
 await page.reload();
 await expect(page.getByText('Retained local practice edit',{exact:true})).toBeVisible();
 await page.goto('/');
 await page.getByRole('link',{name:'Inspect the sample booking'}).click();
 await expect(page.getByRole('heading',{name:'Example hotel package',exact:true})).toBeFocused();
 await page.goto('/');
 await page.getByRole('link',{name:'Continue working'}).click();
 await expect(page).toHaveURL(/#\/trips$/);
});
