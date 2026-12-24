// Crownhold — Handcrafted 36x48 Pixel-Art Medieval Worker Sprites
// Distinct peasant/builder silhouettes: beige/brown tunics, aprons, tool belts,
// hair/beard/skin variations, gloves, boots, hammers, saws, planks & stone blocks.

import { RAMPS, applyAutoOutline, makeCanvas, px } from './pixelArt.js';

const R = RAMPS;

function drawHammer(ctx, x, y, raised = false) {
  if (raised) {
    // Raised overhead ready to strike
    px(ctx, x, y - 10, 2, 11, R.wood[3]);
    px(ctx, x, y - 10, 1, 10, R.wood[4]);
    px(ctx, x - 3, y - 13, 8, 4, R.steel[2]);
    px(ctx, x - 3, y - 13, 7, 2, R.steel[4]);
  } else {
    // Swung down hammering with spark glint
    px(ctx, x, y - 1, 9, 2, R.wood[3]);
    px(ctx, x + 7, y - 4, 4, 8, R.steel[2]);
    px(ctx, x + 7, y - 4, 3, 2, R.steel[4]);
    px(ctx, x + 12, y - 2, 2, 2, '#fff0b3');
    px(ctx, x + 11, y + 3, 2, 1, R.gold[4]);
  }
}

function drawSaw(ctx, x, y, push = false) {
  const ox = push ? 3 : 0;
  px(ctx, x + ox, y, 3, 4, R.wood[2]);
  px(ctx, x + ox + 1, y, 1, 3, R.wood[4]);
  px(ctx, x + ox + 3, y + 1, 10, 3, R.steel[3]);
  px(ctx, x + ox + 3, y + 1, 10, 1, R.steel[5]);
  // Saw teeth
  for (let tx = x + ox + 3; tx < x + ox + 12; tx += 2) {
    px(ctx, tx, y + 4, 1, 1, R.steel[1]);
  }
}

function drawPlank(ctx, x, y) {
  px(ctx, x, y, 17, 4, R.wood[2]);
  px(ctx, x, y, 17, 1, R.wood[4]);
  px(ctx, x, y + 3, 17, 1, R.wood[1]);
  px(ctx, x + 3, y + 1, 4, 1, R.wood[3]);
  px(ctx, x + 10, y + 2, 4, 1, R.wood[1]);
}

function drawStoneBlock(ctx, x, y) {
  px(ctx, x, y, 10, 8, R.stone[2]);
  px(ctx, x, y, 9, 2, R.stone[5]);
  px(ctx, x, y + 2, 3, 5, R.stone[4]);
  px(ctx, x + 7, y + 2, 3, 6, R.stone[1]);
  px(ctx, x, y + 7, 10, 1, R.stone[0]);
}

function buildWorkerFrame(variant, pose) {
  const { c, ctx } = makeCanvas(36, 48);

  // Distinct rustic worker variations (clearly non-military!)
  const tunics = [
    ['#4f3d28', '#73593a', '#96764f', '#b59469'], // warm tan wool
    ['#364026', '#516137', '#6f824b', '#8fa365'], // muted olive linen
    ['#4d2e24', '#704436', '#945d4a', '#b57b65'], // russet peasant tunic
  ];
  const aprons = [
    ['#6e5e46', '#9c8665', '#c4ae88'], // beige canvas apron
    ['#3d281a', '#5e3d26', '#825638'], // thick leather smith apron
    ['#544b42', '#7a6f62', '#a19485'], // rough hemp apron
  ];

  const tunic = tunics[variant % tunics.length];
  const apron = aprons[variant % aprons.length];
  const skin = variant === 2 ? R.skinDark : R.skin;
  const hair = variant === 1 ? R.hairBlond : variant === 2 ? R.hairBrown : R.hairGray;

  let bob = 0;
  let leanX = 0;
  let legL = 0;
  let legR = 0;
  let eyesClosed = pose === 'blink';

  if (pose === 'idle1') bob = 1;
  else if (pose === 'walk0' || pose === 'carryWood0' || pose === 'carryStone0') {
    legL = -3; legR = 3;
  } else if (pose === 'walk1' || pose === 'carryWood1' || pose === 'carryStone1') {
    legL = 3; legR = -3; bob = -1;
  } else if (pose === 'walk2') {
    legL = -1; legR = 1; bob = -1;
  } else if (pose === 'walk3') {
    legL = 1; legR = -1;
  } else if (pose === 'hammer0') {
    bob = -1; leanX = -1;
  } else if (pose === 'hammer1' || pose === 'repair1') {
    bob = 2; leanX = 2;
  } else if (pose === 'repair0') {
    bob = 0; leanX = 0;
  } else if (pose === 'place0' || pose === 'place1') {
    bob = pose === 'place1' ? 5 : 3;
    leanX = 2;
  } else if (pose === 'saw0' || pose === 'saw1') {
    bob = 2;
    leanX = pose === 'saw1' ? 2 : 1;
  }

  const cx = 17 + leanX;
  const headY = 7 + bob;
  const torsoY = 19 + bob;
  const legY = 31 + (pose === 'place1' ? 2 : 0);

  // 1. Two Distinct Legs & Brown Work Boots
  const drawLeg = (lx, shift, isFront) => {
    const x = lx + shift;
    px(ctx, x, legY, 4, 7, isFront ? '#4a3a28' : '#362a1d');
    px(ctx, x, legY + 3, 4, 2, isFront ? '#5e4b35' : '#403223'); // knee fold
    px(ctx, x, legY + 7, 5, 5, R.leather[isFront ? 2 : 1]);
    px(ctx, x, legY + 7, 4, 1, R.leather[3]);
    px(ctx, x - 1, legY + 12, 6, 1, R.outlineWarm); // sole
  };
  drawLeg(cx - 5, legL, false);
  drawLeg(cx + 1, legR, true);

  // 2. Simple Medieval Tunic & Apron
  px(ctx, cx - 6, torsoY, 12, 13, tunic[1]);
  px(ctx, cx - 5, torsoY + 1, 6, 11, tunic[2]);
  px(ctx, cx - 5, torsoY + 1, 3, 5, tunic[3]);

  // Worker canvas/leather apron front
  px(ctx, cx - 4, torsoY + 4, 8, 10, apron[1]);
  px(ctx, cx - 3, torsoY + 4, 4, 9, apron[2]);
  px(ctx, cx + 2, torsoY + 5, 2, 8, apron[0]);

  // Leather tool belt, buckle & side pouch
  px(ctx, cx - 6, torsoY + 8, 12, 2, R.leather[0]);
  px(ctx, cx - 5, torsoY + 8, 10, 1, R.leather[2]);
  px(ctx, cx - 1, torsoY + 8, 3, 2, R.bronze[3]);
  px(ctx, cx - 6, torsoY + 9, 3, 4, R.leather[2]); // tool pouch

  // Small hammer tucked in belt when idle/walking
  if (pose.startsWith('idle') || pose.startsWith('walk') || pose === 'blink') {
    px(ctx, cx + 4, torsoY + 7, 2, 6, R.wood[3]);
    px(ctx, cx + 3, torsoY + 6, 4, 2, R.steel[3]);
  }

  // 3. Neck, Head & Expressive Face
  px(ctx, cx - 2, headY + 10, 4, 3, skin[0]);
  px(ctx, cx - 4, headY + 2, 8, 9, skin[1]);
  px(ctx, cx - 4, headY + 2, 5, 7, skin[2]);
  px(ctx, cx - 3, headY + 3, 3, 3, skin[3]);
  px(ctx, cx - 5, headY + 5, 1, 3, skin[1]); // ear

  // Eyes & eyebrows
  px(ctx, cx - 2, headY + 5, 2, 1, hair[0]);
  px(ctx, cx + 1, headY + 5, 2, 1, hair[0]);
  if (eyesClosed) {
    px(ctx, cx - 2, headY + 6, 2, 1, R.outline);
    px(ctx, cx + 1, headY + 6, 2, 1, R.outline);
  } else {
    px(ctx, cx - 2, headY + 6, 2, 1, '#f7f2e8');
    px(ctx, cx - 1, headY + 6, 1, 1, R.outline);
    px(ctx, cx + 1, headY + 6, 2, 1, '#f7f2e8');
    px(ctx, cx + 2, headY + 6, 1, 1, R.outline);
  }
  px(ctx, cx + 1, headY + 7, 1, 1, skin[0]); // nose
  px(ctx, cx - 1, headY + 9, 3, 1, '#7a4435'); // mouth

  // Hair / Beard / Peasant Cap Variations
  if (variant === 0) {
    // Neat medieval brown hair + soft cap
    px(ctx, cx - 5, headY, 10, 4, '#6e5c45');
    px(ctx, cx - 4, headY, 6, 2, '#9c8665');
    px(ctx, cx - 5, headY + 3, 2, 3, hair[1]);
  } else if (variant === 1) {
    // Rolled linen bandana + blond mustache
    px(ctx, cx - 5, headY, 10, 4, R.plaster[2]);
    px(ctx, cx - 4, headY, 6, 2, R.plaster[4]);
    px(ctx, cx - 5, headY + 3, 10, 1, R.brownCloth[2]);
    px(ctx, cx - 2, headY + 8, 5, 1, hair[2]);
  } else {
    // Full dark beard & tousled hair
    px(ctx, cx - 5, headY, 10, 4, hair[0]);
    px(ctx, cx - 4, headY, 7, 2, hair[1]);
    px(ctx, cx - 4, headY + 8, 8, 4, hair[0]);
    px(ctx, cx - 3, headY + 8, 6, 3, hair[1]);
  }

  // 4. Arms, Work Gloves & Held Materials / Tools
  const isCarryWood = pose.startsWith('carryWood');
  const isCarryStone = pose.startsWith('carryStone');

  // Rolled linen shirt sleeves
  px(ctx, cx - 8, torsoY + 1, 3, 5, tunic[2]);
  px(ctx, cx + 5, torsoY + 1, 3, 5, tunic[1]);

  if (isCarryWood) {
    // Both gloved hands gripping heavy oak plank across shoulder
    px(ctx, cx - 6, torsoY + 1, 3, 3, R.leather[2]);
    px(ctx, cx + 3, torsoY + 1, 3, 3, R.leather[2]);
    drawPlank(ctx, cx - 8, torsoY - 1);
  } else if (isCarryStone) {
    // Holding cut stone block in front with both hands
    drawStoneBlock(ctx, cx - 2, torsoY + 1);
    px(ctx, cx - 4, torsoY + 4, 3, 3, R.leather[2]);
    px(ctx, cx + 5, torsoY + 4, 3, 3, R.leather[2]);
  } else if (pose === 'hammer0' || pose === 'repair0') {
    px(ctx, cx + 5, torsoY - 1, 3, 3, R.leather[2]);
    drawHammer(ctx, cx + 6, torsoY - 1, true);
  } else if (pose === 'hammer1' || pose === 'repair1') {
    px(ctx, cx + 6, torsoY + 4, 3, 3, R.leather[2]);
    drawHammer(ctx, cx + 7, torsoY + 5, false);
  } else if (pose === 'saw0' || pose === 'saw1') {
    px(ctx, cx + 4, torsoY + 4, 3, 3, R.leather[2]);
    drawSaw(ctx, cx + 5, torsoY + 4, pose === 'saw1');
  } else if (pose === 'place0' || pose === 'place1') {
    px(ctx, cx + 4, torsoY + 5, 3, 3, R.leather[2]);
    drawStoneBlock(ctx, cx + 6, torsoY + 6);
  } else {
    // Relaxed arms with leather work gloves
    px(ctx, cx - 8, torsoY + 5, 3, 3, R.leather[2]);
    px(ctx, cx + 5, torsoY + 5, 3, 3, R.leather[2]);
  }

  return applyAutoOutline(c);
}

export function createWorkerSprites() {
  const poses = [
    'idle0',
    'idle1',
    'blink',
    'walk0',
    'walk1',
    'walk2',
    'walk3',
    'carryWood0',
    'carryWood1',
    'carryStone0',
    'carryStone1',
    'hammer0',
    'hammer1',
    'saw0',
    'saw1',
    'place0',
    'place1',
    'repair0',
    'repair1',
  ];

  const variants = [];
  for (let v = 0; v < 3; v++) {
    const frames = {};
    for (const p of poses) frames[p] = buildWorkerFrame(v, p);
    variants.push(frames);
  }
  return variants;
}
