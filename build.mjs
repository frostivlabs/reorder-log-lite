// Builds index.html from src/template.html + src/core.cjs.  Usage: node build.mjs [lite|full] [out]
import { readFileSync, writeFileSync } from 'node:fs';
const edition = process.argv[2] || 'lite';
const out = process.argv[3] || 'index.html';
const dir = new URL('.', import.meta.url);
const tpl = readFileSync(new URL('src/template.html', dir), 'utf8');
const core = readFileSync(new URL('src/core.cjs', dir), 'utf8');
const full = edition === 'full';
const banner = full ? '' :
  '<div class="banner"><b>Free version.</b> Up to 12 materials and 3 products, saved on this device. The full version adds unlimited items, a history log, CSV import/export and backup and restore: <a href="https://frostiv-labs.pages.dev">frostiv-labs.pages.dev</a></div>';
const html = tpl
  .replace('__TITLE__', full ? '' : '(free)')
  .replace('__EDITION_LABEL__', full ? 'Full' : 'Free')
  .replace('__EDITION__', edition)
  .replace('__BANNER__', banner)
  .replace('/*__CORE__*/', () => core);
writeFileSync(out, html);
console.log(`built ${edition} -> ${out} (${html.length} bytes)`);
