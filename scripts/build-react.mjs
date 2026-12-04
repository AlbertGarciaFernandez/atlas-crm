import {build} from 'esbuild';
import {mkdirSync,cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
// Code splitting: PDF reading (pdfjs-dist) and PDF writing (pdf-lib) load on first use from same-origin chunks
// next to app.js (the PDF.js worker URL is resolved relative to the chunk, so no subfolder).
rmSync('dist/react',{recursive:true,force:true});mkdirSync('dist/react',{recursive:true});
await build({entryPoints:{app:'react-ui/main.tsx'},bundle:true,splitting:true,minify:true,format:'esm',target:'es2022',jsx:'automatic',outdir:'dist/react',chunkNames:'chunk-[hash]',define:{'process.env.NODE_ENV':'"production"'}});
cpSync('node_modules/pdfjs-dist/build/pdf.worker.min.mjs','dist/react/pdf.worker.mjs');
cpSync('node_modules/pdfjs-dist/LICENSE','dist/react/PDFJS-LICENSE');
cpSync('react-ui/index.html','dist/react/index.html');
cpSync('dist/index.html','dist/legacy.html');
const html=readFileSync('react-ui/index.html','utf8').replace('href="./app.css"','href="./react/app.css"').replace('src="./app.js"','src="./react/app.js"');
writeFileSync('dist/index.html',html);
console.log('React primary workspace at dist/index.html; legacy fallback at dist/legacy.html');
