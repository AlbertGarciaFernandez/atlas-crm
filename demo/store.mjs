const DB='atlas-crm-demo-v1';
export function openWorkspace(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('workspace');
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(new Error('Close other Atlas tabs and retry.'));
    req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result);};
  });
}
export function readWorkspace(db){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('workspace','readonly');
    const req=tx.objectStore('workspace').get('current');
    req.onsuccess=()=>resolve(req.result??null);
    req.onerror=()=>reject(req.error);
    tx.onabort=()=>reject(tx.error);
  });
}
export function changeWorkspace(db,transform){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('workspace','readwrite');
    const store=tx.objectStore('workspace');
    const req=store.get('current');
    let next;
    req.onsuccess=()=>{try{next=transform(req.result??null);store.put(next,'current');}catch(error){reject(error);tx.abort();}};
    tx.oncomplete=()=>resolve(next);
    tx.onabort=()=>reject(tx.error??new Error('Workspace transaction aborted.'));
    tx.onerror=()=>reject(tx.error);
  });
}
