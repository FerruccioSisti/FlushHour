// Keyboard + gamepad input with two remappable slots per action.
export const ACTIONS = ['left', 'right', 'down', 'jump', 'run', 'attack', 'swap', 'pause'] as const;
export type Action = typeof ACTIONS[number];
export type Bindings = Record<Action, [string, string]>;
export const ACTION_NAMES: Record<Action, string> = {
  left: 'Move left', right: 'Move right', down: 'Down / pipes', jump: 'Jump', run: 'Run', attack: 'Attack', swap: 'Swap hose', pause: 'Pause',
};
/** Up is a permanent menu key and an extra jump key unless the player binds it to something else. */
export const defaultBindings = (): Bindings => ({
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], down: ['ArrowDown', 'KeyS'], jump: ['Space', 'KeyW'],
  run: ['ShiftLeft', 'ShiftRight'], attack: ['KeyJ', 'KeyX'], swap: ['KeyK', 'KeyC'], pause: ['Escape', 'KeyP'],
});

export function keyName(code: string): string {
  if (!code) return '---';
  const m: Record<string, string> = {
    ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down', ShiftLeft: 'Shift', ShiftRight: 'R Shift', ControlLeft: 'Ctrl',
    ControlRight: 'R Ctrl', AltLeft: 'Alt', AltRight: 'R Alt', Escape: 'Esc', Backquote: '`', Minus: '-', Equal: '=', Comma: ',', Period: '.',
    Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Enter: 'Enter', Space: 'Space',
  };
  return m[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
}

export interface Conflict { action: Action; slot: 0 | 1 }
export function findConflict(b: Bindings, code: string, action: Action, slot: number): Conflict | null {
  for (const a of ACTIONS) for (const s of [0, 1] as const) if (b[a][s] === code && !(a === action && s === slot)) return { action: a, slot: s };
  return null;
}
/** Bind a key. With swap, the action that owned the key receives the old key from this slot. */
export function bindKey(b: Bindings, action: Action, slot: 0 | 1, code: string, swap: boolean): Bindings {
  const n = structuredClone(b);
  const c = findConflict(n, code, action, slot);
  if (c) { if (!swap) return n; n[c.action][c.slot] = n[action][slot]; }
  n[action][slot] = code;
  return n;
}
/** Repairs saved bindings: an action always keeps at least one key. */
export function sanitizeBindings(x: unknown): Bindings {
  const d = defaultBindings();
  if (!x || typeof x !== 'object') return d;
  for (const a of ACTIONS) {
    const v = (x as Record<string, unknown>)[a];
    if (Array.isArray(v) && v.length === 2 && v.every(k => typeof k === 'string') && (v[0] || v[1])) d[a] = [v[0], v[1]];
  }
  return d;
}

/** The game-side view of input for one simulation step. Bitmask so it can be recorded and replayed. */
export const BIT = { left: 1, right: 2, down: 4, jump: 8, run: 16, attack: 32, swap: 64 } as const;

const MENU_KEYS: Record<string, MenuKey> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'back' };
export type MenuKey = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'pause';

export class Input {
  bindings: Bindings = defaultBindings();
  alwaysRun = false;
  private held = new Set<string>();
  private tapped = new Set<string>();
  private menuQ: MenuKey[] = [];
  private padPrev: boolean[] = [];
  private padBits = 0;
  private padRepeat = 0;
  usingPad = false;
  anyKey = false;
  capture: ((code: string) => void) | null = null;
  onFirst: (() => void) | null = null;
  onFocusLost: (() => void) | null = null;
  mouse = { x: -1, y: -1, moved: false, clicked: false, down: false, wheel: 0 };
  /** Set by automated tests to feed a scripted bitmask. */
  script: number | null = null;

  attach(toView: (cx: number, cy: number) => [number, number]) {
    addEventListener('keydown', e => {
      if (e.ctrlKey && !this.capture && !this.isBound(e.code)) return;
      if (e.metaKey || /^F\d+$/.test(e.code)) return;
      e.preventDefault();
      this.usingPad = false;
      this.onFirst?.();
      if (e.repeat) { const k = MENU_KEYS[e.code]; if (!this.capture && k && k !== 'ok' && k !== 'back') this.menuQ.push(k); return; }
      if (this.capture) { const c = this.capture; this.capture = null; c(e.code); return; }
      this.held.add(e.code); this.tapped.add(e.code); this.anyKey = true;
      this.pushMenu(e.code);
    });
    addEventListener('keyup', e => { this.held.delete(e.code); if (e.code.startsWith('Alt')) e.preventDefault(); });
    addEventListener('blur', () => { this.clear(); this.onFocusLost?.(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.clear(); this.onFocusLost?.(); } });
    const mv = (e: MouseEvent) => { [this.mouse.x, this.mouse.y] = toView(e.clientX, e.clientY); this.mouse.moved = true; };
    addEventListener('mousemove', mv);
    addEventListener('mousedown', e => { if (e.button) return; mv(e); this.mouse.clicked = true; this.mouse.down = true; this.anyKey = true; this.onFirst?.(); });
    addEventListener('mouseup', () => { this.mouse.down = false; });
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { this.mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  }
  private isBound(code: string) { return ACTIONS.some(a => this.bindings[a].includes(code)); }
  private is(a: Action, code: string) { return this.bindings[a].includes(code); }
  private pushMenu(code: string) {
    // Fixed keys always work in menus, so remapping can never lock anyone out.
    const k = MENU_KEYS[code];
    if (k) { this.menuQ.push(k); return; }
    if (this.is('left', code)) this.menuQ.push('left');
    else if (this.is('right', code)) this.menuQ.push('right');
    else if (this.is('down', code)) this.menuQ.push('down');
    else if (this.is('pause', code)) this.menuQ.push('pause');
    else if (code === 'KeyW') this.menuQ.push('up');
    else if (this.is('jump', code)) this.menuQ.push('ok');
  }
  clear() { this.held.clear(); this.tapped.clear(); this.padBits = 0; }

  private pollPad() {
    let pads: (Gamepad | null)[] = [];
    try { pads = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch { /* blocked */ }
    const p = pads.find(g => g && g.connected && g.mapping === 'standard') ?? pads.find(g => g && g.connected);
    if (!p) { this.padBits = 0; return; }
    const b = (i: number) => !!p.buttons[i]?.pressed;
    const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0;
    const now = [b(12) || ay < -0.5, b(13) || ay > 0.5, b(14) || ax < -0.4, b(15) || ax > 0.4, b(0), b(1), b(9), b(2) || b(5), b(3) || b(4), b(7) || b(6)];
    const hit = (i: number) => now[i] && !this.padPrev[i];
    if (now.some((v, i) => v && !this.padPrev[i])) { this.usingPad = true; this.anyKey = true; this.onFirst?.(); }
    const dirs: MenuKey[] = ['up', 'down', 'left', 'right'];
    const dirHeld = now.slice(0, 4).some(Boolean);
    this.padRepeat = dirHeld ? this.padRepeat + 1 : 0;
    dirs.forEach((d, i) => { if (hit(i) || (now[i] && this.padRepeat > 24 && this.padRepeat % 6 === 0)) this.menuQ.push(d); });
    if (hit(4)) this.menuQ.push('ok');
    if (hit(5)) this.menuQ.push('back');
    if (hit(6)) this.menuQ.push('pause');
    this.padBits = (now[2] ? BIT.left : 0) | (now[3] ? BIT.right : 0) | (now[1] ? BIT.down : 0) | (now[4] || now[5] ? BIT.jump : 0)
      | (now[7] ? BIT.attack : 0) | (now[8] ? BIT.swap : 0) | (now[9] ? BIT.run : 0);
    this.padPrev = now;
  }
  /** Call once per simulation step, before reading anything. */
  begin() { this.pollPad(); }
  /** Call at the end of the step. */
  end() { this.tapped.clear(); this.menuQ.length = 0; this.mouse.clicked = false; this.mouse.moved = false; this.mouse.wheel = 0; this.anyKey = false; }

  private down(a: Action) { const [x, y] = this.bindings[a]; return this.held.has(x) || this.held.has(y) || this.tapped.has(x) || this.tapped.has(y); }
  bits(): number {
    if (this.script !== null) return this.script;
    let m = this.padBits;
    for (const a of ['left', 'right', 'down', 'jump', 'run', 'attack', 'swap'] as const) if (this.down(a)) m |= BIT[a];
    if ((this.held.has('ArrowUp') || this.tapped.has('ArrowUp')) && !this.isBound('ArrowUp')) m |= BIT.jump;
    if (this.alwaysRun) m |= BIT.run;
    return m;
  }
  menu(k: MenuKey) { return this.menuQ.includes(k); }
  /** A dedicated pause press (Escape always counts, whatever is bound). */
  pausePressed() { return this.bindings.pause.some(k => this.tapped.has(k)) || this.menuQ.includes('pause') || this.menuQ.includes('back') && this.tapped.has('Escape'); }
  label(a: Action): string {
    if (this.usingPad) return ({ left: 'Stick', right: 'Stick', down: 'Stick down', jump: 'A', run: 'RT', attack: 'X', swap: 'Y', pause: 'Start' } as const)[a];
    const [x, y] = this.bindings[a]; return keyName(x || y);
  }
}
