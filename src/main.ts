import { App } from './game/app';
import { DT, VIEW_H, VIEW_W } from './config/tuning';
import { loadSprites, makeCanvas } from './engine/sprites';
import { CardScene, CreditsScene, InternetScene, MapScene, SecretScene, TitleScene } from './scenes/front';
import { PlayScene } from './scenes/play';
import { BY_ID, ORDER, idAt, place } from './levels';
import { newRun } from './engine/save';
import { SettingsScene } from './scenes/settings';
import { CutsceneScene, ending, intro, jacksonIntro, reunion } from './scenes/cutscenes';

async function boot() {
  const canvas = document.getElementById('game') as HTMLCanvasElement; const out = canvas.getContext('2d', { alpha: false })!;
  const [view, g] = makeCanvas(VIEW_W, VIEW_H); let scale = 1, ox = 0, oy = 0, dpr = 1;
  const resize = () => {
    // Size the canvas in real screen pixels so every game pixel is a whole number of them.
    dpr = window.devicePixelRatio || 1; const w = Math.max(1, Math.round(innerWidth * dpr)), h = Math.max(1, Math.round(innerHeight * dpr));
    canvas.width = w; canvas.height = h; scale = Math.max(1, Math.floor(Math.min(w / VIEW_W, h / VIEW_H))); ox = Math.floor((w - VIEW_W * scale) / 2); oy = Math.floor((h - VIEW_H * scale) / 2); out.imageSmoothingEnabled = false;
  };
  addEventListener('resize', resize); resize();
  await loadSprites();
  const app = new App(canvas);
  app.input.attach((x, y) => [Math.floor((x * dpr - ox) / scale), Math.floor((y * dpr - oy) / scale)]);
  app.input.onFirst = () => app.audio.start();
  app.input.onFocusLost = () => { const t = app.top; if (t?.pause) t.pause(); app.audio.suspend(true); };
  addEventListener('focus', () => { app.audio.suspend(false); });
  addEventListener('beforeunload', () => { app.save.saveSettings(); });

  const q = new URLSearchParams(location.search); if (q.has('allcapps')) app.save.previewAll();
  if (app.debug && q.has('level')) app.go(new PlayScene(app, q.get('level')! in BY_ID ? q.get('level')! : idAt(Number(q.get('level')) || 1), 'practice', q.has('cp') ? Number(q.get('cp')) : -1));
  else app.go(new CardScene(app));
  if (app.debug) Object.assign(window, { __fh: { app, view, PlayScene, MapScene, TitleScene, CardScene, CreditsScene, InternetScene, SecretScene, SettingsScene, CutsceneScene, ORDER, place, newRun, scenes: { intro, ending: ending([true, false, true]), jacksonIntro, reunion } } });

  let last = performance.now(), acc = 0;
  const frame = (now: number) => {
    acc += Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; let n = 0;
    while (acc >= DT - 1e-6 && n < 6) { app.step(); acc -= DT; n++; } if (n === 6) acc = 0;
    if (n) { app.draw(g); out.fillStyle = '#000'; out.fillRect(0, 0, canvas.width, canvas.height); out.drawImage(view, ox, oy, VIEW_W * scale, VIEW_H * scale); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
boot().catch(e => { console.error(e); });
