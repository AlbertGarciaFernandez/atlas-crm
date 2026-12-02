import {build} from 'esbuild';
import {mkdirSync,cpSync} from 'node:fs';
mkdirSync('dist/react',{recursive:true});
await build({entryPoints:['react-ui/main.tsx'],bundle:true,minify:true,format:'esm',target:'es2022',jsx:'automatic',outfile:'dist/react/app.js',define:{'process.env.NODE_ENV':'"production"'}});
cpSync('react-ui/index.html','dist/react/index.html');
console.log('React migration preview built at dist/react/');
