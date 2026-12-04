import {test,expect} from '@playwright/test';import {readFile} from 'node:fs/promises';
test('local data archive downloads without changing workspace',async({page})=>{
 await page.goto('/#/settings');await expect(page.getByRole('button',{name:'Export local data'})).toBeEnabled();
 page.once('dialog',d=>d.accept());const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export local data',exact:true}).click();
 const d=await pending;expect(d.suggestedFilename()).toBe('atlas-local-archive.json');const data=JSON.parse(await readFile(await d.path(),'utf8'));expect(data.format).toBe('atlas-local-archive-v1');expect(data.workspace.travel.customers.length).toBe(4);
});

test('SAFE-01 an exported archive restores into a separate copy and the original stays intact',async({page})=>{
 const {readStoredWorkspace}=await import('./workspace-db.mjs');
 await page.goto('/#/settings');await expect(page.getByRole('button',{name:'Export local data'})).toBeEnabled();
 page.once('dialog',d=>d.accept());const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export local data',exact:true}).click();
 const archive=await readFile(await (await pending).path(),'utf8');
 const before=JSON.stringify(await readStoredWorkspace(page));
 const panel=page.getByRole('region',{name:'Restore a local archive'});
 const future=JSON.stringify({...JSON.parse(archive),archiveVersion:99});
 await panel.getByLabel('Archive file').setInputFiles({name:'future.json',mimeType:'application/json',buffer:Buffer.from(future)});
 await expect(panel.getByRole('alert')).toContainText('newer version');
 await panel.getByLabel('Archive file').setInputFiles({name:'atlas-local-archive.json',mimeType:'application/json',buffer:Buffer.from(archive)});
 const contents=panel.getByLabel('Archive contents');
 await expect(contents).toContainText('not encrypted');
 await expect(contents).toContainText('4 customers');
 await contents.getByRole('button',{name:'Restore into a separate copy'}).click();
 await expect(panel.getByRole('status')).toContainText('Your current workspace was not changed.');
 await page.reload();
 await expect(page.getByRole('region',{name:'Restore a local archive'})).toContainText('1 restored copy kept separately');
 expect(JSON.stringify(await readStoredWorkspace(page))).toBe(before);
 const copies=await page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('atlas-crm-restored-copies-v1');r.onsuccess=()=>{const g=r.result.transaction('copies').objectStore('copies').getAll();g.onsuccess=()=>{r.result.close();resolve(g.result.map(c=>c.workspace.travel.customers.length));};};}));
 expect(copies).toEqual([4]);
});
