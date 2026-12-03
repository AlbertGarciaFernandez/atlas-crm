import {test,expect} from '@playwright/test';
// Two open inquiries on one trip can come from older or imported data; the UI never guesses between them.
const idb=(page,fn)=>page.evaluate(fn);
const seedTwoInquiries=()=>new Promise((resolve,reject)=>{const r=indexedDB.open('atlas-crm-demo-v1');r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction('workspace','readwrite'),store=tx.objectStore('workspace'),g=store.get('current');g.onsuccess=()=>{const w=g.result;const lead=(id,destination)=>({id,customerId:'c1',destination,budgetCents:400000,stage:'qualified',tripId:'t1',proposalId:null});w.leads=[lead('lead-a','Orlando parks'),lead('lead-b','Orlando parks and cruise')];w.workspaceMeta={...w.workspaceMeta,revision:w.workspaceMeta.revision+1,token:crypto.randomUUID()};store.put(w,'current');};tx.oncomplete=()=>{db.close();resolve(true);};tx.onerror=()=>reject(tx.error);};});
const leads=()=>new Promise(resolve=>{const r=indexedDB.open('atlas-crm-demo-v1');r.onsuccess=()=>{const db=r.result,g=db.transaction('workspace').objectStore('workspace').get('current');g.onsuccess=()=>{db.close();resolve(g.result.leads.map(l=>[l.id,l.proposalId,l.stage]));};};});
test('a quote on a trip with two open inquiries asks which one it answers',async({page})=>{
 await page.goto('/');await expect(page.getByRole('link',{name:'Explore sample data'})).toBeVisible();
 await idb(page,seedTwoInquiries);
 await page.goto('/#/trips/t1/quotes');await page.reload();
 await page.getByLabel('Proposal description').fill('Parks and cruise draft');
 await page.getByLabel('Proposal EUR').fill('3500,00');
 const picker=page.getByLabel('Inquiry this quote answers').first();
 await expect(picker).toBeVisible();
 await page.getByRole('button',{name:'Create trip proposal'}).click();
 expect(await picker.evaluate(el=>el.validity.valueMissing)).toBe(true);
 expect(await idb(page,leads)).toEqual([['lead-a',null,'qualified'],['lead-b',null,'qualified']]);
 await picker.selectOption({label:'Orlando parks and cruise · €4,000.00'});
 await page.getByRole('button',{name:'Create trip proposal'}).click();
 await expect(page.getByText('Parks and cruise draft',{exact:true}).first()).toBeVisible();
 const after=await idb(page,leads);
 expect(after[0]).toEqual(['lead-a',null,'qualified']);expect(after[1][2]).toBe('proposal');expect(after[1][1]).toBeTruthy();
 await expect(page.getByText('€3,500.00').first()).toBeVisible();
});
