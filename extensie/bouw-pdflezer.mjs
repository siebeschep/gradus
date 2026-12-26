// Maakt pdflezer.js: pdf.js (Mozilla, Apache 2.0) en zijn werker in één gewoon script, want een extensie kan geen module in een pagina laden. Gebruik: npm run pdflezer
import { build } from 'esbuild'; import { readFileSync, writeFileSync } from 'node:fs';
const v = JSON.parse(readFileSync('node_modules/pdfjs-dist/package.json')).version;
await build({ stdin: { contents: "import * as lib from 'pdfjs-dist/legacy/build/pdf.min.mjs'; import * as werker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs'; globalThis.pdfjsLib = lib; globalThis.pdfjsWorker = werker;", resolveDir: '.' }, bundle: true, format: 'iife', minify: true, charset: 'ascii', legalComments: 'inline', define: { 'import.meta.url': '""' }, outfile: 'extensie/pdflezer.js', logLevel: 'error' });
writeFileSync('extensie/pdflezer.js', `// pdf.js ${v}\n` + readFileSync('extensie/pdflezer.js', 'utf8'));
