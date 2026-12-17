import { build } from 'esbuild';
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', outfile: 'site/app.js', legalComments: 'linked' });
