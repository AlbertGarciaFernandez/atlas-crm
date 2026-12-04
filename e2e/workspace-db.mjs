// Read the workspace the app saved in this browser, exactly as stored in IndexedDB.
// Blobs (attachments) do not survive serialization back to the test and arrive as {}.
export const readStoredWorkspace=page=>page.evaluate(()=>new Promise((resolve,reject)=>{
 const r=indexedDB.open('atlas-crm-demo-v1');
 r.onerror=()=>reject(r.error);
 r.onsuccess=()=>{const db=r.result,g=db.transaction('workspace').objectStore('workspace').get('current');g.onsuccess=()=>{db.close();resolve(g.result);};g.onerror=()=>{db.close();reject(g.error);};};
}));
