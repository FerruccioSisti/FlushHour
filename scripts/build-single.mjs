// Folds dist/ into one double-clickable file: release/FlushHour.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
let html = readFileSync('dist/index.html', 'utf8');
let count = 0;
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, () => '');
const src = readFileSync('dist/index.html', 'utf8').match(/<script type="module"[^>]*src="([^"]+)"/)?.[1];
if (!src) throw new Error('no script found in dist/index.html');
const js = readFileSync(join('dist', src), 'utf8').replace(/<\/script/gi, '<\\/script');
html = html.replace('</body>', () => { count++; return `<script type="module">${js}</script>\n</body>`; });
if (count !== 1) throw new Error('could not inline the bundle');
if (/(src|href)="\.?\/?assets\//.test(html)) throw new Error('external asset reference left in single file');
mkdirSync('release', { recursive: true });
writeFileSync('release/FlushHour.html', html);
console.log(`release/FlushHour.html  ${(html.length / 1024).toFixed(0)} kB`);
