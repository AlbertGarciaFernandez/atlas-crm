import { readFileSync } from 'node:fs';
import { validateCatalog, auditCatalog } from '../src/catalog.ts';
import { runWorkflow } from '../src/workflow.ts';
const path = process.argv[2];
if (!path) throw new Error('Usage: npm run audit:catalog -- /path/to/catalog-staging.json');
const result = await runWorkflow({}, [
  {id:'validate-catalog',kind:'deterministic',run:()=>({catalog:validateCatalog(JSON.parse(readFileSync(path,'utf8')))})},
  {id:'audit-quality',kind:'deterministic',run:state=>({...state,report:auditCatalog(state.catalog)})},
]);
console.log(JSON.stringify({status:result.status,modelCalls:result.modelCalls,report:result.state.report,trace:result.trace},null,2));
if(result.status!=='completed') process.exitCode=1;
