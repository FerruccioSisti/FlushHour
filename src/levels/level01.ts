import type { LevelDef } from '../game/types';
/** Leg Day. Signature idea: trampolines and barbells that tip. */
export const level1: LevelDef = {
  index: 1, theme: 'gym', height: 18, music: 'gym',
  chunks: [
    { name: 'Welcome to the gym', tip: 'move', rows: [
      '.........................',
      '.............ooo.........',
      '.........................',
      '.........................',
      '..S.....r...........m....',
      '#########################',
      '#########################',
      '#########################'] },
    { name: 'First jump, first prize blocks', tip: 'jump', rows: [
      '......................',
      '..............?B?.....',
      '......................',
      '.......oo.............',
      '..r..........m........',
      '######...#############',
      '######...#############',
      '######...#############'] },
  ],
};
