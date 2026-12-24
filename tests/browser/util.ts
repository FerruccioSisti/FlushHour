import { test as base, expect, type Page } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { readFileSync, mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
export const FILE = pathToFileURL('release/FlushHour.html').href;
/** Every test runs the real release file from file:// and fails on any console error. */
export const test = base.extend<{ game: Page }>({
  game: async ({ page }, use) => {
    const errs: string[] = []; page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', e => errs.push(String(e.stack))); page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) errs.push('network request: ' + r.url()); });
    await page.goto(FILE + '?debug=1'); await page.waitForFunction(() => (window as any).__fh); await use(page); expect(errs).toEqual([]);
  },
});
export { expect };
export const route = (name: string): number[] => { const r = JSON.parse(readFileSync(`tests/routes/${name}.json`, 'utf8')).rle as number[]; const o: number[] = []; for (let i = 0; i < r.length; i += 2) for (let k = 0; k < r[i + 1]; k++) o.push(r[i]); return o; };
/** Starts a level with recorded inputs, using the same world options the solver used. */
export const startLevel = (p: Page, level: number, bits: number[], cp = -1, extra = {}) => p.evaluate(([level, bits, cp, extra]) => { const { app, PlayScene } = (window as any).__fh; const s = new PlayScene(app, level, 'practice', cp, 0, { skipDialog: true, seed: 12345, noBills: false, billTaken: false, ...(extra as object) }); s.script = bits; app.go(s); }, [level, bits, cp, extra] as const);
/** Runs up to n simulation steps, stopping early when the top scene changes. */
export const run = (p: Page, n: number) => p.evaluate(n => { const { app } = (window as any).__fh; const s = app.top; let i = 0; for (; i < n && app.top === s; i++) app.step(); return { scene: Object.keys((window as any).__fh).find(k => (window as any).__fh[k] === app.top.constructor) ?? 'other', same: app.top === s, i, level: s.level, hearts: s.world?.player.hearts, boss: s.world?.boss, capps: s.world?.capps, x: s.world ? s.world.player.cx / 16 : 0 }; }, n);
export const snap = async (p: Page, name: string) => { await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(0))))); await p.screenshot({ path: `shots/${name}.png` }); };
