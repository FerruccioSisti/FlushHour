/** Level ids in play order. Code refers to levels by id, so moving one here moves it everywhere (map, saves, titles). */
export const ORDER = ['legday', 'splash', 'sockhop', 'depths', 'stretch', 'nightshift', 'catdog', 'fender', 'lunch', 'woods', 'mainevent', 'lagspike', 'jackson', 'groupchat', 'tower'] as const;
/** The ten slots of the first release, for reading its saves. */
export const LEGACY = ['legday', 'splash', 'sockhop', 'depths', 'stretch', 'catdog', 'woods', 'lagspike', 'jackson', 'tower'];
export const COUNT: number = ORDER.length;
export const FIRST: string = ORDER[0], LAST: string = ORDER[ORDER.length - 1];
/** 1-based position, for display and for "how far along". Unknown ids count as the first level. */
export const place = (id: string) => Math.max(0, (ORDER as readonly string[]).indexOf(id)) + 1;
export const idAt = (n: number): string => ORDER[Math.max(1, Math.min(COUNT, n)) - 1];
export const after = (id: string) => idAt(place(id) + 1);
