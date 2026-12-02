export function openWorkspace():Promise<IDBDatabase>;
export function readWorkspace(db:IDBDatabase):Promise<unknown>;
export function changeWorkspace(db:IDBDatabase,transform:(current:unknown)=>unknown):Promise<unknown>;
