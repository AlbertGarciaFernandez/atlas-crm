import type {AppWorkspace} from './workspace.ts';
/** A local archival export, NOT an importable backup format yet. Contains all local private data. */
export async function exportWorkspace(state:AppWorkspace){
 let total=0;
 async function encode(value:unknown):Promise<unknown>{
  if(value instanceof Blob){
   total+=value.size;if(total>60*1024*1024)throw Error('Attachments exceed export limit.');
   const bytes=new Uint8Array(await value.arrayBuffer());let binary='';
   for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
   return {$atlasBlob:true,mime:value.type,base64:btoa(binary)};
  }
  if(Array.isArray(value))return Promise.all(value.map(encode));
  if(value&&typeof value==='object')return Object.fromEntries(await Promise.all(Object.entries(value).map(async([k,v])=>[k,await encode(v)])));
  return value;
 }
 return new Blob([JSON.stringify({format:'atlas-local-archive-v1',exportedAt:new Date().toISOString(),workspace:await encode(state)},null,2)],{type:'application/json'});
}
