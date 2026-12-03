export function openWorkspace():Promise<IDBDatabase>;
export class UnreadableWorkspaceError extends Error{}
export class StaleWorkspaceError extends Error{}
export function workspaceVersion(snapshot:unknown):string|null;
export function initializeWorkspace(db:IDBDatabase,seed:()=>object):Promise<unknown>;
export function commitWorkspace(db:IDBDatabase,expected:string|null,transform:(current:unknown)=>object):Promise<unknown>;
export function watchWorkspace(db:IDBDatabase,currentVersion:()=>string|null,onChange:()=>void):()=>void;
export function readWorkspace(db:IDBDatabase):Promise<unknown>;
export function changeWorkspace(db:IDBDatabase,transform:(current:unknown)=>unknown):Promise<unknown>;
