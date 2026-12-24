// Crownhold — Worker Sprite Library (delegates to unified /js/art/characterRig.js)
// Preserves exact exported function name and Array return contract.

import { buildAllWorkerSprites } from './art/characterRig.js';

export function createWorkerSprites() {
  return buildAllWorkerSprites();
}
