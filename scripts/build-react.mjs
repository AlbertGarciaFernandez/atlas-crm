import {build} from 'esbuild';
import {mkdirSync,cpSync,readFileSync,writeFileSync} from 'node:fs';
mkdirSync('dist/react',{recursive:true});
await build({entryPoints:['react-ui/main.tsx'],bundle:true,minify:true,format:'esm',target:'es2022',jsx:'automatic',outfile:'dist/react/app.js',define:{'process.env.NODE_ENV':'"production"'}});
cpSync('react-ui/index.html','dist/react/index.html');
cpSync('dist/index.html','dist/legacy.html');
const html=readFileSync('react-ui/index.html','utf8').replace('href="./app.css"','href="./react/app.css"').replace('src="./app.js"','src="./react/app.js"');
writeFileSync('dist/index.html',html);
console.log('React primary workspace at dist/index.html; legacy fallback at dist/legacy.html');
