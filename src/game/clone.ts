/** Deep clone that keeps prototypes and shared references. Used by the level solver to branch a live World. */
export function deepClone<T>(root: T): T {
  const seen = new Map<object, object>();
  const go = (v: unknown): unknown => {
    if (v === null || typeof v !== 'object') return v;
    if ((v as { __shared?: boolean }).__shared) return v;
    const hit = seen.get(v); if (hit) return hit;
    if (v instanceof Uint8Array) { const c = v.slice(); seen.set(v, c); return c; }
    if (Array.isArray(v)) { const c: unknown[] = new Array(v.length); seen.set(v, c); for (let i = 0; i < v.length; i++) c[i] = go(v[i]); return c; }
    const c = Object.create(Object.getPrototypeOf(v)); seen.set(v, c);
    for (const k in v) if (Object.prototype.hasOwnProperty.call(v, k)) { const x = (v as Record<string, unknown>)[k]; c[k] = x !== null && typeof x === 'object' ? go(x) : x; }
    return c;
  };
  return go(root) as T;
}
