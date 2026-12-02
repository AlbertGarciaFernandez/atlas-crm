import { execFileSync } from 'node:child_process';
const checkout=process.argv[2]; if(!checkout) throw new Error('Usage: npm run inventory:atlas -- /path/to/atlas-by-albert');
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();
const refs={main:'9cf30a265f6b9254f1c041694d8de9e68c06528e',integration:'f097a8a47e9184c9c33a6e3b799c4116603cb8a4',preflight:'cd6d50dd3c716b418875f415ab40fc9c130343ab'};
const scope=/^(app\/admin\/|app\/mi-viaje\/|components\/(admin|portal)\/|features\/crm\/|lib\/(supabase|security)\/|supabase\/migrations\/|scripts\/supplier-research-preflight\.mjs$|docs\/(CRM_|SUPPLIER_RESEARCH_IMPORT))/;
const result={}; for(const [name,ref] of Object.entries(refs)) { git('cat-file','-e',ref+'^{commit}'); const files=git('ls-tree','-r','--name-only',ref).split('\n').filter(p=>scope.test(p)); result[name]={ref,files}; }
console.log(JSON.stringify(result,null,2));
