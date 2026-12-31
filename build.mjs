// Builds everything (React, styles, fonts) into one file: dist/index.html
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, cpSync } from 'node:fs';

const out = await build({
  entryPoints: ['src/main.jsx'], bundle: true, minify: true, write: false, outdir: 'dist',
  jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.woff2': 'dataurl', '.woff': 'empty', '.glb': 'binary' },
});
const file = (ext) => out.outputFiles.find((f) => f.path.endsWith(ext)).text;
mkdirSync('dist', { recursive: true });
cpSync('public', 'dist', { recursive: true }); // music.mp3 and other static files
writeFileSync('dist/index.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ayesha &amp; Anayat Wedding Invitation</title>
<link rel="icon" type="image/png" href="logo.png">
<meta name="claude:search" content="An animated 3D Islamic wedding invitation for Ayesha Ahmad and Anayat Khan: tap the A&A seal to untie the ribbon and open the card, with date, times and venue. Flowers sway, a silk drape moves, deer stand by a reflecting pool, one butterfly follows the pointer and a click makes ripples.">
<style>${file('.css')}</style></head>
<body><div id="root"></div><script>${file('.js').replace(/<\/script/g, '<\\/script')}</script></body></html>`);
