import {openModule} from './workspace-navigation.mjs';
import {test,expect} from '@playwright/test';

test('an unreadable workspace is preserved; a thrown change also leaves it untouched',async({page})=>{
 // Navigate to a same-origin asset without starting either UI or its seed logic.
 await page.goto('/style.css');
 const broken={version:1,suppliers:[],tasks:{broken:true},marker:'keep'};
 await page.evaluate(async snapshot=>{
  const {openWorkspace,changeWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{await changeWorkspace(db,()=>snapshot);}finally{db.close();}
 },broken);
 await page.goto('/#/settings');
 await expect(page.getByRole('status',{name:'Workspace notice'})).toContainText('No data was changed');
 await expect(page.getByRole('button',{name:'Reset workspace'})).toBeDisabled();
 const result=await page.evaluate(async()=>{
  const {openWorkspace,readWorkspace,changeWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{
   await changeWorkspace(db,()=>{throw new Error('Rejected transform');});
   return {unexpectedWrite:true};
  }catch(error){return {error:error.message,snapshot:await readWorkspace(db)};}
  finally{db.close();}
 });
 expect(result).toEqual({error:'Rejected transform',snapshot:broken});
 await page.goto('/legacy.html');
 await expect(page.getByRole('button',{name:'Reset demo'})).toBeDisabled();
 await expect(page.locator('#notice')).toContainText('No data was changed');
});

test('a stored null is not treated as an absent IndexedDB key',async({page})=>{
 await page.goto('/style.css');
 await page.evaluate(async()=>{
  const {openWorkspace,changeWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{await changeWorkspace(db,()=>null);}finally{db.close();}
 });
 await page.goto('/');
 await expect(page.getByRole('status')).toContainText('No data was changed');
 expect(await page.evaluate(async()=>{
  const {openWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{return await new Promise((resolve,reject)=>{
   const request=db.transaction('workspace').objectStore('workspace').openCursor('current');
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>resolve(!!request.result&&request.result.value===null);
  });}finally{db.close();}
 })).toBe(true);
});

for(const [label,broken] of [['invalid object',{version:1,suppliers:[],travel:{},marker:'keep'}],['stored null',null]]){
test(`a React save preserves an unreadable workspace after startup (${label})`,async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Today at the agency'})).toBeVisible();
 await page.evaluate(async snapshot=>{
  const {openWorkspace,changeWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{await changeWorkspace(db,()=>snapshot);}finally{db.close();}
 },broken);
 await openModule(page,'Settings');
 await page.getByRole('button',{name:'Reset workspace'}).click();
 const flow=page.getByRole('region',{name:'Reset workspace'});
 await flow.getByLabel('Replace without keeping a copy').check();
 await flow.getByLabel(/I understand that the current workspace/).check();
 await flow.getByRole('button',{name:'Reset workspace now'}).click();
 await expect(page.getByRole('status',{name:'Workspace notice'})).toContainText('No data was changed');
 expect(await page.evaluate(async()=>{
  const {openWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{return await new Promise((resolve,reject)=>{
   const request=db.transaction('workspace').objectStore('workspace').openCursor('current');
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>resolve({present:!!request.result,value:request.result?.value});
  });}finally{db.close();}
 })).toEqual({present:true,value:broken});
});
}

test('legacy and React preserve optional and unknown data through saves',async({page})=>{
 await page.goto('/style.css');
 await page.evaluate(async()=>{
  const {openWorkspace,changeWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{
   await changeWorkspace(db,()=>({version:1,suppliers:[],importedAt:null,coverage:null,archive:{file:new Blob(['keep these bytes'],{type:'text/plain'})}}));
  }finally{db.close();}
 });
 await page.goto('/legacy.html');
 await openModule(page,'Customers');
 await page.locator('#customer input[name=name]').fill('Legacy example');
 await page.getByRole('button',{name:'Add customer',exact:true}).click();
 await expect(page.getByRole('cell',{name:'Legacy example',exact:true})).toBeVisible();
 await page.goto('/');
 await openModule(page,'Customers');
 await expect(page.getByRole('button',{name:'Legacy example',exact:true})).toBeVisible();
 await openModule(page,'Tasks & follow-up');
 await page.getByLabel('Task customer').selectOption({label:'Legacy example'});
 await page.getByLabel('Task description').fill('Review amended itinerary');
 await page.getByRole('button',{name:'Add task',exact:true}).click();
 await expect(page.getByText('Review amended itinerary',{exact:true})).toBeVisible();
 await page.reload();
 await openModule(page,'Settings');
 await expect(page.getByRole('button',{name:'Reset workspace'})).toBeEnabled();
 expect(await page.evaluate(async()=>{
  const {openWorkspace,readWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{
   const snapshot=await readWorkspace(db);
   return {file:await snapshot.archive.file.text(),task:snapshot.tasks[0].title};
  }finally{db.close();}
 })).toEqual({file:'keep these bytes',task:'Review amended itinerary'});
});

test('a React save does not silently reseed a missing workspace after startup',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Today at the agency'})).toBeVisible();
 await page.evaluate(async()=>{
  const {openWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{await new Promise((resolve,reject)=>{
   const tx=db.transaction('workspace','readwrite');
   tx.oncomplete=resolve;
   tx.onabort=()=>reject(tx.error);
   tx.objectStore('workspace').delete('current');
  });}finally{db.close();}
 });
 await openModule(page,'Customers');
 await openModule(page,'Tasks & follow-up');
 await page.getByLabel('Task customer').selectOption({label:'Morgan Family'});
 await page.getByLabel('Task description').fill('Keep this draft');
 await page.getByRole('button',{name:'Add task',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Reload before trying again');
 await expect(page.getByLabel('Task description')).toHaveValue('Keep this draft');
 expect(await page.evaluate(async()=>{
  const {openWorkspace,readWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{return await readWorkspace(db);}finally{db.close();}
 })).toBe(null);
});
