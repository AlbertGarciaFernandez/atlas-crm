const DB='atlas-crm-demo-v1';
const CHANNEL=DB+':changes';
const FORMAT=1;
export class UnreadableWorkspaceError extends Error{
  constructor(){super('Unreadable local workspace. No data was changed. Do not clear site data.');}
}
export class StaleWorkspaceError extends Error{
  constructor(){super('Another tab changed this workspace. Copy any unsaved fields. Reload before trying again.');}
}
function metadata(snapshot){
  const meta=snapshot?.workspaceMeta;
  if(meta===undefined)return null;
  if(meta?.format!==FORMAT||!Number.isSafeInteger(meta.revision)||meta.revision<1||typeof meta.token!=='string'||!meta.token)throw new UnreadableWorkspaceError();
  return meta;
}
export function workspaceVersion(snapshot){return metadata(snapshot)?.token??null;}
function withVersion(snapshot,revision){return {...snapshot,workspaceMeta:{format:FORMAT,revision,token:crypto.randomUUID()}};}
export function initializeWorkspace(db,seed){return changeWorkspace(db,current=>current??withVersion(seed(),1));}
function storedValue(cursor){
  if(!cursor)return null;
  if(cursor.value==null)throw new UnreadableWorkspaceError();
  metadata(cursor.value);
  return cursor.value;
}

export async function commitWorkspace(db,expected,transform){
  const saved=await changeWorkspace(db,current=>{
    const meta=metadata(current),revision=meta?.revision??0;
    if(current===null||(meta?.token??null)!==expected)throw new StaleWorkspaceError();
    const next=transform(current);
    if(!Number.isSafeInteger(revision+1))throw new UnreadableWorkspaceError();
    return withVersion(next,revision+1);
  });
  try{
    const channel=new BroadcastChannel(CHANNEL);
    try{channel.postMessage(null);}finally{channel.close();}
  }catch{} // The commit is durable even if broadcast is unavailable.
  return saved;
}

export function watchWorkspace(db,currentVersion,onChange){
  let active=true;
  async function check(){
    try{
      const saved=await readWorkspace(db);
      if(active&&(saved===null||workspaceVersion(saved)!==currentVersion()))onChange();
    }catch(error){if(active&&error instanceof UnreadableWorkspaceError)onChange();}
  }
  let channel;
  try{channel=new BroadcastChannel(CHANNEL);channel.onmessage=check;}catch{}
  window.addEventListener('focus',check);
  void check();
  return ()=>{active=false;window.removeEventListener('focus',check);channel?.close();};
}
export function openWorkspace(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,2);
    let blocked=false;
    req.onupgradeneeded=event=>{if(event.oldVersion===0)req.result.createObjectStore('workspace');};
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>{blocked=true;reject(new Error('Close other Atlas tabs and reload. No data was changed.'));};
    req.onsuccess=()=>{if(blocked){req.result.close();return;}req.result.onversionchange=()=>req.result.close();resolve(req.result);};
  });
}
export function readWorkspace(db){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('workspace','readonly');
    const req=tx.objectStore('workspace').openCursor('current');
    req.onsuccess=()=>{try{resolve(storedValue(req.result));}catch(error){reject(error);}};
    req.onerror=()=>reject(req.error);
    tx.onabort=()=>reject(tx.error);
  });
}
export function changeWorkspace(db,transform){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('workspace','readwrite');
    const store=tx.objectStore('workspace');
    const req=store.openCursor('current');
    let next;
    req.onsuccess=()=>{try{next=transform(storedValue(req.result));store.put(next,'current');}catch(error){reject(error);tx.abort();}};
    tx.oncomplete=()=>resolve(next);
    tx.onabort=()=>reject(tx.error??new Error('Workspace transaction aborted.'));
    tx.onerror=()=>reject(tx.error);
  });
}
