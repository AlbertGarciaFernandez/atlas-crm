import {openModule} from './workspace-navigation.mjs';
import {test,expect} from '@playwright/test';

test('a change in legacy warns the React tab and cannot be overwritten by its stale draft',async({page,context})=>{
 await page.goto('/#/tasks');
 await page.getByLabel('Task customer').selectOption({label:'Morgan Family'});
 await page.getByLabel('Task description').fill('Keep this draft');
 const other=await context.newPage();
 await other.goto('/legacy.html');
 await openModule(other,'Customers');
 await other.locator('#customer input[name=name]').fill('Saved from legacy');
 await other.getByRole('button',{name:'Add customer',exact:true}).click();
 await expect(other.getByRole('cell',{name:'Saved from legacy',exact:true})).toBeVisible();
 await expect(page.getByText('Another tab changed this workspace.',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'Add task',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Reload before trying again');
 await expect(page.getByLabel('Task description')).toHaveValue('Keep this draft');
 await page.reload();
 await expect(page.getByLabel('Task customer').locator('option',{hasText:'Saved from legacy'})).toHaveCount(1);
 await expect(page.getByText('Keep this draft',{exact:true})).toHaveCount(0);
});

test('a later workspace format is not migrated or replaced by either interface',async({page})=>{
 await page.goto('/style.css');
 await page.evaluate(async()=>{
  const {openWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{await new Promise((resolve,reject)=>{
   const tx=db.transaction('workspace','readwrite');
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
   tx.objectStore('workspace').put({version:1,suppliers:[],workspaceMeta:{format:999,revision:7},future:'keep'},'current');
  });}finally{db.close();}
 });
 for(const path of ['/#/settings','/legacy.html']){
  await page.goto(path);
  await expect(page.getByRole('button',{name:path==='/legacy.html'?'Reset demo':'Reset workspace'})).toBeDisabled();
  await expect(page.locator(path==='/legacy.html'?'#notice':'.notice')).toContainText('No data was changed');
 }
 expect(await page.evaluate(async()=>{
  const {openWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{return await new Promise((resolve,reject)=>{
   const request=db.transaction('workspace').objectStore('workspace').get('current');
   request.onerror=()=>reject(request.error);request.onsuccess=()=>resolve(request.result);
  });}finally{db.close();}
 })).toEqual({version:1,suppliers:[],workspaceMeta:{format:999,revision:7},future:'keep'});
});

test('two saves from the same revision commit only one snapshot even without broadcast',async({page,context})=>{
 await context.addInitScript(()=>{Object.defineProperty(window,'BroadcastChannel',{value:undefined});});
 const other=await context.newPage();
 await page.goto('/#/tasks');
 await other.goto('/#/tasks');
 const fill=async(tab,title)=>{
  await tab.getByLabel('Task customer').selectOption({label:'Morgan Family'});
  await tab.getByLabel('Task description').fill(title);
 };
 await fill(page,'First concurrent task');
 await fill(other,'Second concurrent task');
 await Promise.all([page,other].map(tab=>tab.getByRole('button',{name:'Add task',exact:true}).click()));
 const outcome=tab=>tab.getByRole('status').filter({hasText:/Saved locally|Reload before trying again/});
 await Promise.all([page,other].map(tab=>expect(outcome(tab)).toBeVisible()));
 const outcomes=await Promise.all([page,other].map(tab=>outcome(tab).innerText()));
 expect(outcomes.filter(text=>text==='Saved locally.')).toHaveLength(1);
 const loser=outcomes[0]==='Saved locally.'?other:page;
 await expect(loser.getByLabel('Task description')).toHaveValue(/concurrent task/);
 await page.reload();
 await expect(page.getByText(/^(First|Second) concurrent task$/)).toHaveCount(1);
});

test('upgrading closes a pre-upgrade writer and keeps its records and files',async({page})=>{
 await page.goto('/style.css');
 await page.evaluate(async()=>{
  const db=await new Promise((resolve,reject)=>{
   const request=indexedDB.open('atlas-crm-demo-v1',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('workspace');
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  db.onversionchange=()=>{db.close();};
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('workspace','readwrite');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
   tx.objectStore('workspace').put({version:1,suppliers:[],archive:{file:new Blob(['original bytes'])}},'current');
  });
  window.oldAtlasConnection=db;
 });
 expect(await page.evaluate(async()=>{
  const {openWorkspace,readWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{
   let oldClosed=false;
   try{window.oldAtlasConnection.transaction('workspace','readwrite');}catch(error){oldClosed=error.name==='InvalidStateError';}
   const oldVersionBlocked=await new Promise(resolve=>{
    const request=indexedDB.open('atlas-crm-demo-v1',1);
    request.onerror=()=>resolve(request.error.name==='VersionError');
    request.onsuccess=()=>{request.result.close();resolve(false);};
   });
   const snapshot=await readWorkspace(db);
   return {oldClosed,oldVersionBlocked,file:await snapshot.archive.file.text()};
  }finally{db.close();}
 })).toEqual({oldClosed:true,oldVersionBlocked:true,file:'original bytes'});
});

test('a recreated workspace cannot reuse a stale tab’s save token',async({page,context})=>{
 await page.goto('/#/tasks');
 await page.getByLabel('Task customer').selectOption({label:'Morgan Family'});
 await page.getByLabel('Task description').fill('Never save this stale draft');
 await page.evaluate(async()=>{
  const {openWorkspace}=await import('/store.mjs');
  const db=await openWorkspace();
  try{await new Promise((resolve,reject)=>{
   const tx=db.transaction('workspace','readwrite');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
   tx.objectStore('workspace').delete('current');
  });}finally{db.close();}
 });
 const other=await context.newPage();
 await other.goto('/');
 await expect(other.getByRole('heading',{name:'Today at the agency'})).toBeVisible();
 await page.getByRole('button',{name:'Add task',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Reload before trying again');
 await expect(page.getByLabel('Task description')).toHaveValue('Never save this stale draft');
});
