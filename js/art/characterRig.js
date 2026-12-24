// Crownhold — Unified Layered Medieval Character Rig & Modular Equipment Library
// Renders ALL units (King, Royal Guard, Swordsman, Elite Swordsman, Archer, Raider, Bandit Archer)
// and ALL worker professions (Generic, Woodcutter, Miner, Builder) through ONE consistent
// 36x48 internal pixel-art compositor with crisp 1px cluster auto-outlines.
// Pure Canvas API + zero external dependencies.

import { OUTLINE, applyAutoOutline, getRamp, makeArtCanvas, px } from './materials.js';

export const CHAR_W = 36;
export const CHAR_H = 48;

// Animation pose descriptors (head/body bob, leg stride, arm angles, weapon action, carry offset)
const POSES = {
  idle0:       { bob: 0, lLeg: 0,  rLeg: 0,  lArm: 0,  rArm: 0,  blink: false, weapon: 'rest' },
  idle1:       { bob: -1, lLeg: 0, rLeg: 0,  lArm: 0,  rArm: 0,  blink: false, weapon: 'rest' },
  blink:       { bob: 0, lLeg: 0,  rLeg: 0,  lArm: 0,  rArm: 0,  blink: true,  weapon: 'rest' },
  command:     { bob: -1, lLeg: 0, rLeg: 0,  lArm: -1, rArm: -4, blink: false, weapon: 'raise' },
  walk0:       { bob: 0, lLeg: -3, rLeg: 3,  lArm: 2,  rArm: -2, blink: false, weapon: 'rest' },
  walk1:       { bob: -1, lLeg: -1, rLeg: 1, lArm: 0,  rArm: 0,  blink: false, weapon: 'rest' },
  walk2:       { bob: 0, lLeg: 3,  rLeg: -3, lArm: -2, rArm: 2,  blink: false, weapon: 'rest' },
  walk3:       { bob: -1, lLeg: 1, rLeg: -1, lArm: 0,  rArm: 0,  blink: false, weapon: 'rest' },
  run0:        { bob: -1, lLeg: -4, rLeg: 4, lArm: 3,  rArm: -3, blink: false, weapon: 'rest' },
  run1:        { bob: 1, lLeg: 4,  rLeg: -4, lArm: -3, rArm: 3,  blink: false, weapon: 'rest' },
  attack0:     { bob: -1, lLeg: -2, rLeg: 2, lArm: -2, rArm: -5, blink: false, weapon: 'windup' },
  attack1:     { bob: 1, lLeg: 3,  rLeg: -2, lArm: 1,  rArm: 4,  blink: false, weapon: 'slash' },
  block:       { bob: 1, lLeg: -2, rLeg: 2,  lArm: 0,  rArm: 0,  blink: false, weapon: 'block', shieldFront: true },
  hurt:        { bob: 1, lLeg: -1, rLeg: 2,  lArm: -2, rArm: -1, blink: true,  weapon: 'rest', flash: true },
  // Worker task poses
  hammer0:     { bob: -1, lLeg: -1, rLeg: 1, lArm: -1, rArm: -5, blink: false, weapon: 'windup', toolOverride: 'hammer' },
  hammer1:     { bob: 1, lLeg: 1,  rLeg: -1, lArm: 0,  rArm: 4,  blink: false, weapon: 'slash',  toolOverride: 'hammer' },
  repair0:     { bob: -1, lLeg: -1, rLeg: 1, lArm: -1, rArm: -5, blink: false, weapon: 'windup', toolOverride: 'hammer' },
  repair1:     { bob: 1, lLeg: 1,  rLeg: -1, lArm: 0,  rArm: 4,  blink: false, weapon: 'slash',  toolOverride: 'hammer' },
  saw0:        { bob: 1, lLeg: -2, rLeg: 2,  lArm: -1, rArm: -1, blink: false, weapon: 'saw0',   toolOverride: 'saw' },
  saw1:        { bob: 1, lLeg: -2, rLeg: 2,  lArm: 1,  rArm: 3,  blink: false, weapon: 'saw1',   toolOverride: 'saw' },
  place0:      { bob: 2, lLeg: -2, rLeg: 2,  lArm: 2,  rArm: 2,  blink: false, weapon: 'place' },
  place1:      { bob: 1, lLeg: -1, rLeg: 1,  lArm: 1,  rArm: 1,  blink: false, weapon: 'place' },
  chop0:       { bob: -1, lLeg: -2, rLeg: 2, lArm: -2, rArm: -6, blink: false, weapon: 'windup', toolOverride: 'axe' },
  chop1:       { bob: 1, lLeg: 2,  rLeg: -2, lArm: 1,  rArm: 5,  blink: false, weapon: 'slash',  toolOverride: 'axe' },
  mine0:       { bob: -1, lLeg: -2, rLeg: 2, lArm: -2, rArm: -6, blink: false, weapon: 'windup', toolOverride: 'pickaxe' },
  mine1:       { bob: 2, lLeg: 2,  rLeg: -2, lArm: 1,  rArm: 5,  blink: false, weapon: 'slash',  toolOverride: 'pickaxe' },
  carryWood0:  { bob: 0, lLeg: -2, rLeg: 2,  lArm: -3, rArm: -3, blink: false, carry: 'wood' },
  carryWood1:  { bob: -1, lLeg: 2, rLeg: -2, lArm: -3, rArm: -3, blink: false, carry: 'wood' },
  carryStone0: { bob: 1, lLeg: -2, rLeg: 2,  lArm: -3, rArm: -3, blink: false, carry: 'stone' },
  carryStone1: { bob: 0, lLeg: 2,  rLeg: -2, lArm: -3, rArm: -3, blink: false, carry: 'stone' },
  carryGold0:  { bob: 1, lLeg: -2, rLeg: 2,  lArm: -3, rArm: -3, blink: false, carry: 'gold' },
  carryGold1:  { bob: 0, lLeg: 2,  rLeg: -2, lArm: -3, rArm: -3, blink: false, carry: 'gold' },
  carryFood0:  { bob: 0, lLeg: -2, rLeg: 2,  lArm: -3, rArm: -3, blink: false, carry: 'food' },
  carryFood1:  { bob: -1, lLeg: 2, rLeg: -2, lArm: -3, rArm: -3, blink: false, carry: 'food' },
};

// ========================
// MODULAR EQUIPMENT DRAWERS
// ========================

function drawWeapon(ctx, kind, handX, handY, mode) {
  const steel = getRamp('steel');
  const iron = getRamp('iron');
  const wood = getRamp('oakTimber');
  const gold = getRamp('gold');

  if (!kind || kind === 'none') return;

  if (kind === 'sword' || kind === 'royal_sword') {
    const hilt = kind === 'royal_sword' ? gold : wood;
    if (mode === 'windup') {
      px(ctx, handX - 2, handY - 12, 3, 12, steel[5]);
      px(ctx, handX - 1, handY - 12, 1, 11, steel[6]);
      px(ctx, handX - 4, handY - 2, 7, 2, gold[4]);
      px(ctx, handX - 1, handY, 2, 3, hilt[3]);
    } else if (mode === 'slash') {
      px(ctx, handX + 1, handY - 1, 12, 3, steel[5]);
      px(ctx, handX + 2, handY - 1, 11, 1, steel[6]);
      px(ctx, handX, handY - 3, 2, 7, gold[4]);
    } else if (mode === 'raise') {
      px(ctx, handX - 1, handY - 16, 3, 15, steel[5]);
      px(ctx, handX, handY - 16, 1, 14, steel[6]);
      px(ctx, handX - 3, handY - 2, 7, 2, gold[5]);
    } else {
      // Rest diagonal upright blade
      for (let i = 0; i < 11; i++) {
        px(ctx, handX + Math.floor(i * 0.45), handY - 2 - i, 2, 2, i > 7 ? steel[6] : steel[4]);
      }
      px(ctx, handX - 2, handY - 2, 6, 2, gold[4]);
    }
    return;
  }

  if (kind === 'halberd') {
    const topY = mode === 'slash' ? handY - 4 : handY - 18;
    const tx = mode === 'slash' ? handX + 5 : handX + 1;
    // Tall wooden pole
    if (mode === 'slash') {
      px(ctx, handX - 4, handY, 16, 2, wood[3]);
      px(ctx, handX + 10, handY - 4, 4, 8, steel[5]);
      px(ctx, handX + 13, handY - 2, 3, 4, steel[6]);
    } else {
      px(ctx, tx, topY, 2, 28, wood[4]);
      px(ctx, tx, topY, 1, 28, wood[5]);
      // Spear spike + crescent axe blade + gold collar
      px(ctx, tx - 1, topY - 4, 4, 6, steel[6]);
      px(ctx, tx + 2, topY + 1, 5, 7, steel[4]);
      px(ctx, tx + 5, topY + 1, 2, 7, steel[6]);
      px(ctx, tx - 1, topY + 6, 4, 2, gold[4]);
    }
    return;
  }

  if (kind === 'bow') {
    const pull = mode === 'windup' || mode === 'slash' ? 2 : 0;
    px(ctx, handX + 2, handY - 9, 2, 18, wood[3]);
    px(ctx, handX + 1, handY - 7, 2, 4, wood[5]);
    px(ctx, handX + 1, handY + 3, 2, 4, wood[4]);
    // Bowstring
    px(ctx, handX + 1 - pull, handY - 8, 1, 16, getRamp('fabricCream')[4]);
    if (mode === 'windup') {
      px(ctx, handX - 3, handY, 11, 1, wood[5]);
      px(ctx, handX + 7, handY - 1, 3, 3, steel[6]);
    }
    return;
  }

  if (kind === 'axe') {
    if (mode === 'windup') {
      px(ctx, handX - 1, handY - 12, 2, 13, wood[4]);
      px(ctx, handX - 4, handY - 13, 6, 5, steel[4]);
      px(ctx, handX - 5, handY - 12, 2, 4, steel[6]);
    } else if (mode === 'slash') {
      px(ctx, handX + 1, handY - 2, 11, 2, wood[4]);
      px(ctx, handX + 9, handY - 2, 5, 7, steel[4]);
      px(ctx, handX + 12, handY + 1, 3, 4, steel[6]);
    } else {
      px(ctx, handX + 1, handY - 10, 2, 13, wood[4]);
      px(ctx, handX + 2, handY - 11, 5, 5, steel[4]);
      px(ctx, handX + 6, handY - 10, 1, 4, steel[6]);
    }
    return;
  }

  if (kind === 'pickaxe') {
    if (mode === 'windup') {
      px(ctx, handX - 1, handY - 12, 2, 13, wood[4]);
      px(ctx, handX - 6, handY - 12, 12, 2, iron[4]);
      px(ctx, handX - 7, handY - 11, 2, 2, steel[6]);
      px(ctx, handX + 5, handY - 11, 2, 2, steel[6]);
    } else if (mode === 'slash') {
      px(ctx, handX + 1, handY - 1, 11, 2, wood[4]);
      px(ctx, handX + 10, handY - 6, 2, 12, iron[4]);
      px(ctx, handX + 11, handY + 4, 2, 2, steel[6]);
    } else {
      px(ctx, handX + 1, handY - 10, 2, 12, wood[4]);
      px(ctx, handX - 3, handY - 10, 10, 2, iron[4]);
    }
    return;
  }

  if (kind === 'hammer') {
    if (mode === 'windup') {
      px(ctx, handX - 1, handY - 10, 2, 11, wood[4]);
      px(ctx, handX - 4, handY - 12, 8, 5, iron[3]);
      px(ctx, handX - 4, handY - 12, 8, 1, iron[5]);
    } else if (mode === 'slash') {
      px(ctx, handX + 1, handY - 1, 9, 2, wood[4]);
      px(ctx, handX + 8, handY - 4, 5, 8, iron[3]);
      px(ctx, handX + 8, handY - 4, 5, 2, iron[5]);
    } else {
      px(ctx, handX + 1, handY - 8, 2, 10, wood[4]);
      px(ctx, handX - 2, handY - 9, 7, 4, iron[3]);
      px(ctx, handX - 2, handY - 9, 7, 1, iron[5]);
    }
    return;
  }

  if (kind === 'saw') {
    const ox = mode === 'saw1' ? 3 : 0;
    px(ctx, handX - 1 + ox, handY - 1, 3, 4, wood[4]);
    px(ctx, handX + 2 + ox, handY, 10, 3, steel[5]);
    for (let sx = handX + 3 + ox; sx < handX + 12 + ox; sx += 2) {
      px(ctx, sx, handY + 3, 1, 1, steel[3]);
    }
  }
}

function drawShield(ctx, kind, x, y, teamColor = 'fabricBlue') {
  if (!kind || kind === 'none') return;
  const r = getRamp(teamColor);
  const gold = getRamp('gold');
  const iron = getRamp('iron');

  if (kind === 'tower') {
    px(ctx, x - 1, y - 1, 11, 17, OUTLINE);
    px(ctx, x, y, 9, 15, gold[4]);
    px(ctx, x + 1, y + 1, 7, 13, r[3]);
    px(ctx, x + 1, y + 1, 3, 13, r[4]);
    // Heraldic cross
    px(ctx, x + 4, y + 2, 1, 11, gold[5]);
    px(ctx, x + 2, y + 5, 5, 2, gold[5]);
  } else if (kind === 'kite') {
    px(ctx, x - 1, y - 1, 10, 14, OUTLINE);
    px(ctx, x, y, 8, 9, r[3]);
    px(ctx, x, y, 3, 9, r[4]);
    px(ctx, x + 1, y + 9, 6, 2, r[2]);
    px(ctx, x + 2, y + 11, 4, 2, r[1]);
    px(ctx, x + 3, y + 2, 2, 8, gold[4]);
    px(ctx, x + 1, y + 4, 6, 2, gold[4]);
  } else if (kind === 'round') {
    px(ctx, x - 1, y, 9, 9, OUTLINE);
    px(ctx, x, y + 1, 7, 7, iron[2]);
    px(ctx, x + 1, y + 2, 5, 5, r[3]);
    px(ctx, x + 3, y + 4, 2, 2, iron[6]);
  }
}

function drawHelmet(ctx, kind, hx, hy, hairRamp, accentColor = 'fabricBlue') {
  const steel = getRamp('steel');
  const gold = getRamp('gold');
  const iron = getRamp('iron');
  const leather = getRamp('leather');
  const acc = getRamp(accentColor);

  // Base hair underneath caps/open helms
  if (kind === 'none' || kind === 'crown' || kind === 'cap' || kind === 'woodsman') {
    px(ctx, hx - 1, hy - 1, 10, 4, hairRamp[2]);
    px(ctx, hx - 1, hy - 1, 4, 2, hairRamp[4]);
    px(ctx, hx - 1, hy + 2, 2, 4, hairRamp[1]);
    px(ctx, hx + 7, hy + 2, 2, 4, hairRamp[1]);
  }

  if (kind === 'crown') {
    px(ctx, hx - 1, hy - 4, 10, 5, gold[4]);
    px(ctx, hx - 1, hy - 1, 10, 2, gold[3]);
    px(ctx, hx - 1, hy - 5, 2, 2, gold[6]);
    px(ctx, hx + 3, hy - 6, 2, 3, gold[6]);
    px(ctx, hx + 7, hy - 5, 2, 2, gold[6]);
    // Jewels
    px(ctx, hx + 1, hy - 2, 1, 1, getRamp('fabricRed')[4]);
    px(ctx, hx + 4, hy - 3, 1, 1, getRamp('fabricBlue')[4]);
    px(ctx, hx + 7, hy - 2, 1, 1, getRamp('fabricRed')[4]);
  } else if (kind === 'royal_helm') {
    px(ctx, hx - 1, hy - 2, 10, 8, steel[4]);
    px(ctx, hx - 1, hy - 2, 4, 7, steel[6]);
    px(ctx, hx + 6, hy - 2, 3, 7, steel[2]);
    // Gold faceplate trim & visor slit
    px(ctx, hx - 1, hy + 2, 10, 2, gold[4]);
    px(ctx, hx + 1, hy + 3, 6, 1, OUTLINE);
    // Tall crimson-gold plume crest
    px(ctx, hx + 2, hy - 8, 5, 6, getRamp('fabricRed')[3]);
    px(ctx, hx + 1, hy - 9, 4, 3, getRamp('fabricRed')[5]);
    px(ctx, hx + 3, hy - 3, 2, 2, gold[5]);
  } else if (kind === 'great_helm') {
    px(ctx, hx - 1, hy - 2, 10, 9, steel[4]);
    px(ctx, hx - 1, hy - 2, 4, 9, steel[6]);
    px(ctx, hx + 1, hy + 3, 6, 1, OUTLINE);
    px(ctx, hx + 3, hy - 1, 2, 7, gold[4]);
    px(ctx, hx, hy - 4, 8, 2, acc[3]);
  } else if (kind === 'kettle') {
    px(ctx, hx - 2, hy + 1, 12, 2, steel[4]);
    px(ctx, hx, hy - 2, 8, 4, steel[5]);
    px(ctx, hx + 5, hy - 2, 3, 4, steel[2]);
  } else if (kind === 'nasal') {
    px(ctx, hx - 1, hy - 2, 10, 5, iron[3]);
    px(ctx, hx - 1, hy - 2, 4, 4, iron[5]);
    px(ctx, hx + 3, hy + 2, 2, 4, iron[4]);
  } else if (kind === 'hood') {
    const hMat = getRamp(accentColor);
    px(ctx, hx - 2, hy - 3, 12, 6, hMat[2]);
    px(ctx, hx - 2, hy - 3, 5, 3, hMat[4]);
    px(ctx, hx - 2, hy + 2, 2, 6, hMat[1]);
  } else if (kind === 'cap' || kind === 'woodsman') {
    const cMat = kind === 'woodsman' ? getRamp('fabricGreen') : leather;
    px(ctx, hx - 1, hy - 2, 10, 4, cMat[3]);
    px(ctx, hx - 1, hy - 2, 5, 2, cMat[5]);
    if (kind === 'woodsman') {
      px(ctx, hx + 7, hy - 4, 2, 3, getRamp('fabricRed')[4]); // feather
    }
  } else if (kind === 'raider_helm') {
    px(ctx, hx - 1, hy - 2, 10, 5, iron[2]);
    px(ctx, hx - 1, hy - 2, 3, 3, iron[4]);
    // Short side horns
    px(ctx, hx - 3, hy - 4, 2, 4, getRamp('fabricCream')[4]);
    px(ctx, hx + 9, hy - 4, 2, 4, getRamp('fabricCream')[4]);
  }
}

function drawCarriedBundle(ctx, kind, x, y) {
  if (!kind) return;
  if (kind === 'wood') {
    const w = getRamp('wood');
    px(ctx, x - 1, y - 1, 14, 7, OUTLINE);
    px(ctx, x, y, 12, 3, w[4]);
    px(ctx, x, y + 3, 12, 2, w[2]);
    px(ctx, x + 11, y, 2, 5, w[5]);
  } else if (kind === 'stone') {
    const s = getRamp('limestone');
    px(ctx, x, y - 1, 10, 8, OUTLINE);
    px(ctx, x + 1, y, 8, 6, s[3]);
    px(ctx, x + 1, y, 8, 2, s[5]);
  } else if (kind === 'gold') {
    const g = getRamp('gold');
    px(ctx, x, y - 1, 10, 8, OUTLINE);
    px(ctx, x + 1, y, 8, 6, getRamp('darkStone')[2]);
    px(ctx, x + 2, y + 1, 3, 3, g[4]);
    px(ctx, x + 5, y + 2, 3, 3, g[5]);
  } else if (kind === 'food') {
    const f = getRamp('fabricCream');
    px(ctx, x, y - 2, 10, 9, OUTLINE);
    px(ctx, x + 1, y - 1, 8, 7, f[3]);
    px(ctx, x + 1, y - 1, 3, 6, f[5]);
    px(ctx, x + 3, y, 4, 1, getRamp('wood')[3]);
  }
}

// ========================
// UNIFIED LAYERED COMPOSITOR
// ========================

export function renderCharacterFrame(spec, poseName = 'idle0') {
  const { c, ctx } = makeArtCanvas(CHAR_W, CHAR_H);
  const skin = getRamp(spec.skin || 'skin');
  const hair = getRamp(spec.hair || 'hairBrown');
  const tunic = getRamp(spec.tunic || 'fabricBlue');
  const armor = getRamp(spec.armor || spec.tunic || 'steel');
  const pants = getRamp(spec.pants || 'leather');
  const boots = getRamp(spec.boots || 'oakTimber');
  const belt = getRamp('leather');
  const gold = getRamp('gold');

  // Death pose: clean fallen silhouette + dropped weapon
  if (poseName === 'death') {
    px(ctx, 7, 36, 22, 7, tunic[2]);
    px(ctx, 8, 35, 16, 4, armor[3]);
    px(ctx, 4, 34, 6, 6, skin[3]);
    px(ctx, 25, 37, 6, 4, boots[2]);
    px(ctx, 10, 42, 12, 2, getRamp('steel')[4]); // dropped blade
    return applyAutoOutline(c, OUTLINE);
  }

  const p = POSES[poseName] || POSES.idle0;
  const cx = 18;
  const baseY = 44; // boot anchor near bottom
  const bob = p.bob || 0;
  const bodyY = 23 + bob;
  const headX = cx - 4;
  const headY = 12 + bob;

  // 1. Back accessories (cape or archer quiver)
  if (spec.cape) {
    const capeR = getRamp(spec.cape);
    px(ctx, cx - 8, bodyY + 1, 5, 16, capeR[2]);
    px(ctx, cx - 9, bodyY + 4, 3, 13, capeR[1]);
    px(ctx, cx - 8, bodyY + 1, 2, 10, capeR[3]);
    if (spec.ermine) {
      px(ctx, cx - 8, bodyY, 16, 4, getRamp('fabricCream')[5]);
      px(ctx, cx - 5, bodyY + 2, 1, 1, OUTLINE);
      px(ctx, cx + 1, bodyY + 2, 1, 1, OUTLINE);
      px(ctx, cx + 5, bodyY + 2, 1, 1, OUTLINE);
    }
  }
  if (spec.quiver) {
    px(ctx, cx - 8, bodyY - 2, 4, 11, getRamp('leather')[2]);
    px(ctx, cx - 7, bodyY - 5, 1, 4, getRamp('fabricCream')[5]);
    px(ctx, cx - 5, bodyY - 4, 1, 3, getRamp('fabricCream')[5]);
  }

  // 2. Back arm (left side behind torso)
  const lArmX = cx - 7;
  const lArmY = bodyY + 2 + p.lArm;
  px(ctx, lArmX, lArmY, 3, 7, tunic[1]);
  px(ctx, lArmX, lArmY + 6, 3, 3, spec.gloves ? getRamp('leather')[2] : skin[2]);

  // 3. Legs & Boots (4-frame stride)
  const lLegX = cx - 4 + p.lLeg;
  const rLegX = cx + 1 + p.rLeg;
  px(ctx, lLegX, baseY - 10, 4, 7, pants[1]);
  px(ctx, lLegX - 1, baseY - 4, 5, 4, boots[2]);
  px(ctx, lLegX - 1, baseY - 4, 2, 2, boots[4]);

  px(ctx, rLegX, baseY - 10, 4, 7, pants[2]);
  px(ctx, rLegX, baseY - 4, 5, 4, boots[1]);
  px(ctx, rLegX, baseY - 4, 2, 2, boots[4]);

  // 4. Torso, Armor / Apron / Tunic, Pauldrons & Belt
  px(ctx, cx - 5, bodyY, 10, 12, tunic[2]);
  px(ctx, cx - 5, bodyY, 4, 11, tunic[4]);
  if (spec.armor) {
    px(ctx, cx - 5, bodyY, 10, 8, armor[3]);
    px(ctx, cx - 5, bodyY, 4, 7, armor[5]);
    px(ctx, cx + 3, bodyY, 2, 7, armor[1]);
    if (spec.goldTrim) {
      px(ctx, cx - 5, bodyY + 6, 10, 1, gold[4]);
      px(ctx, cx - 1, bodyY + 1, 2, 6, gold[5]);
    }
  }
  if (spec.apron) {
    const ap = getRamp(spec.apron);
    px(ctx, cx - 4, bodyY + 4, 8, 10, ap[3]);
    px(ctx, cx - 4, bodyY + 4, 3, 9, ap[4]);
  }
  // Shoulders / Pauldrons
  if (spec.pauldrons) {
    const pr = getRamp(spec.pauldrons);
    px(ctx, cx - 7, bodyY, 4, 4, pr[4]);
    px(ctx, cx + 3, bodyY, 4, 4, pr[2]);
    if (spec.goldTrim) {
      px(ctx, cx - 7, bodyY, 4, 1, gold[5]);
      px(ctx, cx + 3, bodyY, 4, 1, gold[4]);
    }
  }
  // Belt + buckle + tool pouch
  px(ctx, cx - 5, bodyY + 8, 10, 2, belt[1]);
  px(ctx, cx - 1, bodyY + 8, 2, 2, gold[4]);
  if (spec.pouch) {
    px(ctx, cx + 3, bodyY + 9, 3, 4, belt[3]);
  }

  // 5. Neck, Head, Face (eyes, brows, nose, mouth), Beard & Helmet
  px(ctx, cx - 2, headY + 8, 4, 2, skin[2]);
  px(ctx, headX, headY, 8, 9, skin[3]);
  px(ctx, headX, headY, 3, 8, skin[4]); // top-left cheek highlight
  px(ctx, headX + 6, headY + 2, 2, 7, skin[2]); // side shade

  // Eyes (with blink frame!) & subtle brow/nose
  if (spec.helmet !== 'royal_helm' && spec.helmet !== 'great_helm') {
    if (!p.blink) {
      px(ctx, headX + 2, headY + 4, 1, 2, OUTLINE);
      px(ctx, headX + 6, headY + 4, 1, 2, OUTLINE);
      px(ctx, headX + 2, headY + 3, 2, 1, hair[1]);
      px(ctx, headX + 5, headY + 3, 2, 1, hair[1]);
    } else {
      px(ctx, headX + 2, headY + 5, 2, 1, OUTLINE);
      px(ctx, headX + 5, headY + 5, 2, 1, OUTLINE);
    }
    px(ctx, headX + 4, headY + 5, 1, 2, skin[2]); // nose
  }
  // Beard variation
  if (spec.beard && spec.helmet !== 'great_helm' && spec.helmet !== 'royal_helm') {
    px(ctx, headX, headY + 7, 8, 4, hair[2]);
    px(ctx, headX + 1, headY + 7, 3, 3, hair[4]);
    px(ctx, headX + 2, headY + 10, 4, 2, hair[1]);
  }
  drawHelmet(ctx, spec.helmet || 'none', headX, headY, hair, spec.tunic || 'fabricBlue');

  // 6. Shield (behind/side normally, in front during 'block')
  if (spec.shield && !p.shieldFront) {
    drawShield(ctx, spec.shield, cx - 10, bodyY + 1, spec.tunic || 'fabricBlue');
  }

  // 7. Front arm, glove & weapon/tool
  const rArmX = cx + 4;
  const rArmY = bodyY + 2 + Math.min(2, p.rArm);
  const handX = rArmX + (p.weapon === 'slash' ? 3 : 1);
  const handY = rArmY + 6 + (p.weapon === 'windup' ? -4 : p.weapon === 'raise' ? -5 : 0);

  px(ctx, rArmX, rArmY, 3, 7, spec.armor ? armor[4] : tunic[3]);
  px(ctx, handX - 1, handY - 1, 3, 3, spec.gloves ? getRamp('leather')[3] : skin[3]);

  const activeTool = p.toolOverride || spec.weapon || 'none';
  drawWeapon(ctx, activeTool, handX, handY, p.weapon || 'rest');

  // Shield drawn in front when actively blocking
  if (spec.shield && p.shieldFront) {
    drawShield(ctx, spec.shield, cx - 3, bodyY - 1, spec.tunic || 'fabricBlue');
  }

  // 8. Carried resource bundle (overrides tool pose visibly)
  if (p.carry) {
    drawCarriedBundle(ctx, p.carry, cx - 6, bodyY - 3);
  }

  // 9. Hurt white/gold flash tint
  if (p.flash) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 225, 195, 0.58)';
    ctx.fillRect(0, 0, CHAR_W, CHAR_H);
    ctx.globalCompositeOperation = 'source-over';
  }

  return applyAutoOutline(c, OUTLINE);
}

// ========================
// UNIT & WORKER VARIANT CATALOGS
// ========================

const UNIT_POSES = ['idle0', 'idle1', 'blink', 'walk0', 'walk1', 'walk2', 'walk3', 'run0', 'run1', 'attack0', 'attack1', 'block', 'hurt', 'death', 'command'];

const UNIT_SPECS = {
  king: [
    { skin: 'skin', hair: 'hairBrown', beard: true, tunic: 'fabricPurple', armor: 'gold', goldTrim: true, pauldrons: 'gold', cape: 'fabricRed', ermine: true, helmet: 'crown', weapon: 'royal_sword', shield: 'none', gloves: true },
  ],
  royal_guard: [
    { skin: 'skin', hair: 'hairBrown', tunic: 'fabricBlue', armor: 'steel', goldTrim: true, pauldrons: 'steel', cape: 'fabricBlue', helmet: 'royal_helm', weapon: 'halberd', shield: 'tower', gloves: true },
    { skin: 'skin', hair: 'hairDark',  tunic: 'fabricBlue', armor: 'steel', goldTrim: true, pauldrons: 'steel', cape: 'fabricRed',  helmet: 'royal_helm', weapon: 'royal_sword', shield: 'tower', gloves: true },
  ],
  swordsman: [
    { skin: 'skin', hair: 'hairBrown', tunic: 'fabricBlue', armor: 'steel', pauldrons: 'steel', helmet: 'kettle', weapon: 'sword', shield: 'kite', gloves: true },
    { skin: 'skinDark', hair: 'hairDark', beard: true, tunic: 'fabricBlue', armor: 'steel', pauldrons: 'iron', helmet: 'nasal', weapon: 'sword', shield: 'kite', gloves: true },
    { skin: 'skin', hair: 'hairBlonde', tunic: 'fabricBlue', armor: 'steel', pauldrons: 'steel', helmet: 'kettle', weapon: 'sword', shield: 'round', gloves: true },
  ],
  elite_swordsman: [
    { skin: 'skin', hair: 'hairDark', tunic: 'fabricBlue', armor: 'steel', goldTrim: true, pauldrons: 'steel', cape: 'fabricBlue', helmet: 'great_helm', weapon: 'sword', shield: 'tower', gloves: true },
    { skin: 'skin', hair: 'hairRed',  tunic: 'fabricBlue', armor: 'steel', goldTrim: true, pauldrons: 'steel', cape: 'fabricBlue', helmet: 'great_helm', weapon: 'sword', shield: 'kite', gloves: true },
  ],
  archer: [
    { skin: 'skin', hair: 'hairBrown', tunic: 'fabricGreen', armor: 'leather', quiver: true, helmet: 'hood', weapon: 'bow', shield: 'none' },
    { skin: 'skinDark', hair: 'hairDark', tunic: 'fabricGreen', armor: 'leather', quiver: true, helmet: 'woodsman', weapon: 'bow', shield: 'none' },
    { skin: 'skin', hair: 'hairBlonde', tunic: 'fabricGreen', armor: 'leather', quiver: true, helmet: 'hood', weapon: 'bow', shield: 'none' },
  ],
  raider: [
    { skin: 'skin', hair: 'hairDark', beard: true, tunic: 'fabricRed', armor: 'iron', pauldrons: 'iron', helmet: 'raider_helm', weapon: 'axe', shield: 'round', gloves: true },
    { skin: 'skinDark', hair: 'hairRed', beard: true, tunic: 'fabricRed', armor: 'leather', pauldrons: 'iron', helmet: 'nasal', weapon: 'sword', shield: 'round', gloves: true },
    { skin: 'skin', hair: 'hairGray', beard: true, tunic: 'fabricRed', armor: 'iron', pauldrons: 'iron', helmet: 'raider_helm', weapon: 'axe', shield: 'kite', gloves: true },
  ],
  bandit_archer: [
    { skin: 'skin', hair: 'hairDark', tunic: 'fabricRed', armor: 'leather', quiver: true, helmet: 'hood', weapon: 'bow', shield: 'none' },
    { skin: 'skinDark', hair: 'hairBrown', tunic: 'fabricRed', armor: 'leather', quiver: true, helmet: 'cap', weapon: 'bow', shield: 'none' },
  ],
};

const WORKER_POSES = [
  'idle0', 'idle1', 'blink', 'walk0', 'walk1', 'walk2', 'walk3',
  'hammer0', 'hammer1', 'saw0', 'saw1', 'place0', 'place1', 'repair0', 'repair1',
  'chop0', 'chop1', 'mine0', 'mine1',
  'carryWood0', 'carryWood1', 'carryStone0', 'carryStone1', 'carryGold0', 'carryGold1', 'carryFood0', 'carryFood1',
  'hurt', 'death',
];

const WORKER_VARIANTS = [
  { skin: 'skin', hair: 'hairBrown', beard: false, tunic: 'fabricCream', apron: 'leather', pouch: true, helmet: 'cap', weapon: 'hammer' },
  { skin: 'skinDark', hair: 'hairDark', beard: true, tunic: 'fabricBlue', apron: 'leather', pouch: true, helmet: 'none', weapon: 'hammer' },
  { skin: 'skin', hair: 'hairBlonde', beard: false, tunic: 'fabricGreen', apron: 'leather', pouch: true, helmet: 'woodsman', weapon: 'axe' },
];

const PROFESSION_OVERRIDES = {
  woodcutter: { tunic: 'fabricGreen', apron: 'leather', helmet: 'woodsman', weapon: 'axe', pouch: true },
  quarry:     { tunic: 'roughStone', apron: 'darkStone', helmet: 'cap', weapon: 'pickaxe', pouch: true },
  gold_mine:  { tunic: 'darkStone', apron: 'leather', helmet: 'cap', weapon: 'pickaxe', pouch: true },
  builder:    { tunic: 'fabricCream', apron: 'leather', helmet: 'cap', weapon: 'hammer', pouch: true },
  farm:       { tunic: 'fabricGold', apron: 'fabricCream', helmet: 'none', weapon: 'none', pouch: true },
};

export function buildAllUnitSprites() {
  const result = {};
  for (const [type, specs] of Object.entries(UNIT_SPECS)) {
    result[type] = specs.map((spec) => {
      const frames = {};
      for (const pose of UNIT_POSES) {
        frames[pose] = renderCharacterFrame(spec, pose);
      }
      return frames;
    });
  }
  return result;
}

export function buildAllWorkerSprites() {
  const baseVariants = WORKER_VARIANTS.map((spec) => {
    const frames = {};
    for (const pose of WORKER_POSES) {
      frames[pose] = renderCharacterFrame(spec, pose);
    }
    return frames;
  });

  // Attach profession skin sets on array metadata (keeps Array contract 100% intact!)
  const professions = {};
  for (const [prof, override] of Object.entries(PROFESSION_OVERRIDES)) {
    professions[prof] = WORKER_VARIANTS.map((base) => {
      const spec = { ...base, ...override };
      const frames = {};
      for (const pose of WORKER_POSES) {
        frames[pose] = renderCharacterFrame(spec, pose);
      }
      return frames;
    });
  }
  baseVariants.professions = professions;
  return baseVariants;
}
