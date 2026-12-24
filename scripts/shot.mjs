// Dev helper: node scripts/shot.mjs out.png "<js run in page with fh = window.__fh>" [query]
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ channel: 'msedge' }); const p = await b.newPage({ viewport: { width: 768, height: 432 } });
p.on('console', m => { if (m.type() === 'error') console.log('ERR', m.text()); }); p.on('pageerror', e => console.log('PAGEERR', e.stack));
const jobs = process.argv.slice(2);
for (let i = 0; i < jobs.length; i += 3) {
  await p.goto(pathToFileURL('release/FlushHour.html').href + '?debug=1' + (jobs[i + 2] ?? '')); await p.waitForFunction(() => window.__fh); 
  await p.evaluate(async src => { const fh = window.__fh; const steps = n => { for (let i = 0; i < n; i++) fh.app.step(); }; const f = new Function('fh', 'steps', src); await f(fh, steps); }, jobs[i + 1]);
  await p.waitForTimeout(60); await p.screenshot({ path: 'shots/' + jobs[i] });
}
await b.close();
