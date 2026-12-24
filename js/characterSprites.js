// Crownhold — Character Sprite Library (delegates to unified /js/art/characterRig.js)
// Preserves exact exported function name and return shape across all units.

import { buildAllUnitSprites } from './art/characterRig.js';

export function createCharacterSprites() {
  return buildAllUnitSprites();
}
