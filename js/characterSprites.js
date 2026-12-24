// Crownhold — Handcrafted 36x48 Pixel-Art Soldier & Enemy Character Generator
// Complete anatomy: eyes/brows/nose/mouth, beard/hair, armor plates, separate arms/legs,
// modular weapons (sword, axe, bow, quiver) & shields with wood planks, iron rim & emblems.

import { RAMPS, applyAutoOutline, drawEllipse, makeCanvas, px } from './pixelArt.js';

const R = RAMPS;

// ============================================================
// MODULAR WEAPON & SHIELD SPRITE HELPERS
// ============================================================

function drawBroadSword(ctx, x, y, pose = 'upright', isEnemy = false) {
  const st = R.steel;
  const gd = isEnemy ? R.bronze : R.gold;
  const wd = R.leather;

  if (pose === 'upright') {
    // Pommel & leather grip
    px(ctx, x, y + 6, 3, 2, gd[2]);
    px(ctx, x, y + 6, 2, 1, gd[3]);
    px(ctx, x, y + 2, 2, 4, wd[1]);
    px(ctx, x + 1, y + 2, 1, 4, wd[2]);
    // Ornate crossguard
    px(ctx, x - 2, y, 6, 2, gd[1]);
    px(ctx, x - 2, y, 5, 1, gd[3]);
    // Tapered steel blade with central fuller & bright edge
    px(ctx, x - 1, y - 12, 4, 12, st[2]);
    px(ctx, x - 1, y - 12, 1, 12, st[4]); // bright leading edge
    px(ctx, x, y - 11, 1, 10, st[3]);
    px(ctx, x + 1, y - 10, 1, 9, st[1]); // fuller groove shade
    px(ctx, x + 2, y - 11, 1, 11, st[3]);
    // Sharp tip
    px(ctx, x, y - 14, 2, 2, st[4]);
    px(ctx, x, y - 15, 1, 1, st[5]);
  } else if (pose === 'windup') {
    // Raised diagonally back for strong attack telegraph
    px(ctx, x - 1, y, 4, 2, gd[3]);
    px(ctx, x, y + 2, 2, 3, wd[2]);
    for (let i = 0; i < 12; i++) {
      px(ctx, x - i, y - 1 - i, 2, 2, st[3]);
      px(ctx, x - i, y - 2 - i, 1, 1, st[5]);
    }
    px(ctx, x - 13, y - 14, 2, 2, st[5]);
  } else if (pose === 'slash') {
    // Dynamic horizontal swing forward with steel motion arc!
    px(ctx, x - 1, y - 2, 2, 5, gd[3]);
    px(ctx, x - 3, y, 2, 2, wd[2]);
    px(ctx, x + 1, y - 1, 13, 3, st[3]);
    px(ctx, x + 1, y - 1, 13, 1, st[5]);
    px(ctx, x + 2, y + 1, 10, 1, st[1]);
    px(ctx, x + 14, y, 2, 1, st[5]);
    // Clean pixel slash smear trail
    px(ctx, x + 12, y - 9, 2, 2, st[5]);
    px(ctx, x + 14, y - 7, 2, 3, '#fff9e6');
    px(ctx, x + 15, y - 4, 2, 4, '#f5eccb');
    px(ctx, x + 13, y + 2, 2, 3, st[4]);
    px(ctx, x + 10, y + 5, 2, 2, st[3]);
  } else if (pose === 'dropped') {
    px(ctx, x, y, 12, 2, st[3]);
    px(ctx, x, y, 11, 1, st[5]);
    px(ctx, x + 12, y - 2, 2, 6, gd[2]);
    px(ctx, x + 14, y, 4, 2, wd[1]);
  }
}

function drawBattleAxe(ctx, x, y, pose = 'upright') {
  const st = R.steel;
  const wd = R.wood;
  if (pose === 'upright') {
    px(ctx, x, y - 13, 2, 21, wd[2]);
    px(ctx, x, y - 13, 1, 21, wd[3]);
    // Forged crescent axe head
    px(ctx, x + 2, y - 13, 5, 8, st[2]);
    px(ctx, x + 3, y - 14, 5, 10, st[3]);
    px(ctx, x + 7, y - 13, 1, 8, st[5]); // sharp glint edge
    px(ctx, x + 2, y - 11, 2, 4, st[1]);
    px(ctx, x - 2, y - 11, 2, 4, R.iron[2]); // back spike
  } else if (pose === 'windup') {
    px(ctx, x - 6, y - 12, 2, 16, wd[2]);
    px(ctx, x - 11, y - 14, 6, 8, st[3]);
    px(ctx, x - 12, y - 13, 1, 6, st[5]);
  } else if (pose === 'slash') {
    px(ctx, x, y - 1, 13, 2, wd[3]);
    px(ctx, x + 9, y - 6, 6, 9, st[3]);
    px(ctx, x + 14, y - 5, 1, 8, st[5]);
    px(ctx, x + 12, y - 9, 2, 2, '#f5eccb');
    px(ctx, x + 15, y - 3, 2, 4, '#fff9e6');
  } else if (pose === 'dropped') {
    px(ctx, x, y + 1, 14, 2, wd[2]);
    px(ctx, x + 1, y - 4, 5, 6, st[3]);
    px(ctx, x + 1, y - 4, 5, 1, st[5]);
  }
}

function drawShield(ctx, x, y, style = 'tower', isEnemy = false) {
  const rim = isEnemy ? R.iron : R.steel;
  const cloth = isEnemy ? R.red : R.blue;
  const trim = isEnemy ? R.gold[2] : R.gold[3];
  const hi = isEnemy ? R.red[4] : R.blue[4];
  const wd = R.wood;

  if (style === 'tower') {
    // Tall rectangular Roman/medieval scutum shield (10x15)
    px(ctx, x, y, 10, 15, rim[1]);
    px(ctx, x + 1, y + 1, 8, 13, cloth[2]);
    // Wooden plank backing subtle vertical slats
    px(ctx, x + 2, y + 1, 1, 13, cloth[1]);
    px(ctx, x + 7, y + 1, 1, 13, cloth[1]);
    // Top-left steel rim bevel highlight
    px(ctx, x, y, 9, 1, rim[4]);
    px(ctx, x, y, 1, 14, rim[3]);
    // Rivets at corners
    px(ctx, x + 1, y + 1, 1, 1, rim[5]);
    px(ctx, x + 8, y + 1, 1, 1, rim[4]);
    px(ctx, x + 1, y + 13, 1, 1, rim[4]);
    px(ctx, x + 8, y + 13, 1, 1, rim[3]);
    // Painted emblem: Royal Gold Cross vs Crimson Fang
    if (!isEnemy) {
      px(ctx, x + 4, y + 2, 2, 11, trim);
      px(ctx, x + 2, y + 6, 6, 2, trim);
      px(ctx, x + 4, y + 5, 2, 4, R.gold[4]);
      px(ctx, x + 4, y + 6, 2, 2, rim[5]); // steel central boss
    } else {
      px(ctx, x + 3, y + 3, 4, 2, trim);
      px(ctx, x + 2, y + 5, 2, 5, trim);
      px(ctx, x + 6, y + 5, 2, 5, trim);
      px(ctx, x + 4, y + 6, 2, 3, rim[4]);
    }
    px(ctx, x + 2, y + 2, 2, 1, hi);
  } else if (style === 'kite') {
    // Pointed medieval kite shield (10x15)
    px(ctx, x, y, 10, 9, rim[1]);
    px(ctx, x + 1, y + 9, 8, 3, rim[1]);
    px(ctx, x + 3, y + 12, 4, 2, rim[1]);
    px(ctx, x + 4, y + 14, 2, 1, rim[1]);
    px(ctx, x + 1, y + 1, 8, 8, cloth[2]);
    px(ctx, x + 2, y + 9, 6, 2, cloth[2]);
    px(ctx, x + 4, y + 11, 2, 2, cloth[1]);
    // Rim highlight
    px(ctx, x, y, 9, 1, rim[4]);
    px(ctx, x, y, 1, 9, rim[3]);
    // Gold stripe & central boss
    px(ctx, x + 4, y + 1, 2, 11, trim);
    px(ctx, x + 2, y + 4, 6, 2, trim);
    px(ctx, x + 4, y + 4, 2, 2, rim[5]);
  } else {
    // Round wooden buckler/viking shield (11x11)
    drawEllipse(ctx, x + 5, y + 5, 5.2, 5.2, rim[1]);
    drawEllipse(ctx, x + 5, y + 5, 4.2, 4.2, wd[3]);
    px(ctx, x + 2, y + 3, 7, 1, wd[2]);
    px(ctx, x + 2, y + 7, 7, 1, wd[2]);
    // Faction quartering
    px(ctx, x + 2, y + 2, 3, 3, cloth[2]);
    px(ctx, x + 6, y + 6, 3, 3, cloth[1]);
    // Steel center boss & rivets
    px(ctx, x + 4, y + 4, 3, 3, rim[3]);
    px(ctx, x + 4, y + 4, 1, 1, rim[5]);
    px(ctx, x + 2, y + 5, 1, 1, rim[4]);
    px(ctx, x + 8, y + 5, 1, 1, rim[4]);
  }
}

function drawRecurveBow(ctx, x, y, drawn = false, release = false) {
  const wd = R.wood;
  // Curved yew bow limbs
  px(ctx, x, y + 2, 2, 14, wd[2]);
  px(ctx, x + 1, y + 4, 2, 10, wd[3]);
  px(ctx, x + 1, y + 3, 1, 12, wd[4]);
  // Top & bottom curved horn tips
  px(ctx, x - 2, y, 3, 2, wd[1]);
  px(ctx, x - 3, y - 1, 2, 2, R.plaster[3]);
  px(ctx, x - 2, y + 16, 3, 2, wd[1]);
  px(ctx, x - 3, y + 17, 2, 2, R.plaster[3]);

  // Taut linen bowstring
  const pull = drawn ? -5 : -2;
  const midY = y + 9;
  for (let sy = y; sy <= y + 18; sy++) {
    const distFromMid = 1 - Math.abs(sy - midY) / 9;
    const sx = x - 2 + Math.round((pull + 2) * distFromMid);
    px(ctx, sx, sy, 1, 1, R.plaster[4]);
  }

  if (drawn) {
    // Nocked arrow pulled straight back ready to loose
    px(ctx, x - 5, midY, 13, 1, wd[4]);
    px(ctx, x - 5, midY - 1, 2, 1, R.plaster[4]); // white fletching
    px(ctx, x - 5, midY + 1, 2, 1, R.plaster[4]);
    px(ctx, x + 7, midY - 1, 2, 3, R.steel[4]); // broadhead
  } else if (release) {
    // Slight string twang glint
    px(ctx, x + 4, midY - 1, 5, 1, '#fff8de');
  }
}

function drawQuiver(ctx, x, y) {
  px(ctx, x, y + 2, 4, 11, R.leather[1]);
  px(ctx, x + 1, y + 2, 2, 11, R.leather[2]);
  px(ctx, x, y + 5, 4, 1, R.gold[2]);
  // Visible arrow shafts & white fletching poking over shoulder
  px(ctx, x, y - 1, 1, 3, R.wood[4]);
  px(ctx, x + 2, y - 2, 1, 4, R.wood[4]);
  px(ctx, x - 1, y - 2, 2, 2, R.plaster[4]);
  px(ctx, x + 2, y - 3, 2, 2, R.plaster[4]);
}

// ============================================================
// FULL-ANATOMY CHARACTER COMPOSITOR (36x48 canvas)
// ============================================================
function buildCharacterFrame(config) {
  const {
    isEnemy,
    isArcher,
    variant,
    pose, // idle0 | idle1 | blink | walk0..3 | attack0 | attack1 | block | hurt | death
  } = config;

  const { c, ctx } = makeCanvas(36, 48);

  // Special fallen corpse pose for death animation
  if (pose === 'death') {
    const cloth = isEnemy ? R.red : R.blue;
    const armor = isArcher ? (isEnemy ? R.red : R.green) : isEnemy ? R.iron : R.steel;
    // Fallen body horizontal along ground
    px(ctx, 5, 36, 22, 6, cloth[1]);
    px(ctx, 10, 34, 10, 7, armor[2]);
    px(ctx, 11, 34, 6, 3, armor[3]);
    // Fallen boots
    px(ctx, 2, 37, 5, 5, R.leather[1]);
    px(ctx, 2, 41, 4, 1, R.outline);
    // Fallen head & helmet
    px(ctx, 21, 34, 6, 6, R.skin[1]);
    px(ctx, 22, 33, 6, 5, armor[3]);
    px(ctx, 23, 36, 2, 1, R.outline); // closed eyes
    // Dropped weapon nearby
    if (isArcher) drawRecurveBow(ctx, 25, 29, false, false);
    else if (isEnemy && variant === 1) drawBattleAxe(ctx, 14, 41, 'dropped');
    else drawBroadSword(ctx, 14, 42, 'dropped', isEnemy);
    return applyAutoOutline(c);
  }

  // Palette assignments based on team & individual soldier variation
  const skin = variant === 2 ? R.skinDark : R.skin;
  const hair = variant === 1 ? R.hairGray : variant === 2 ? R.hairBlond : R.hairBrown;
  const cloth = isEnemy ? R.red : R.blue;
  const tunic = isArcher ? (isEnemy ? (variant === 1 ? R.brownCloth : R.red) : R.green) : cloth;
  const armor = isEnemy ? R.iron : R.steel;
  const trim = isEnemy ? R.bronze : R.gold;

  // Animation offsets
  let bob = 0;
  let leanX = 0;
  let legL = 0;
  let legR = 0;
  let armR = 0;
  let capeShift = 0;
  let eyesClosed = pose === 'blink' || pose === 'hurt';
  let shieldUp = pose === 'block';
  let weaponPose = 'upright';

  if (pose === 'idle1') bob = 1;
  else if (pose === 'walk0') { legL = -3; legR = 3; bob = 0; armR = -1; capeShift = 1; }
  else if (pose === 'walk1') { legL = -1; legR = 1; bob = -1; armR = 0; capeShift = 2; }
  else if (pose === 'walk2') { legL = 3; legR = -3; bob = 0; armR = 1; capeShift = 1; }
  else if (pose === 'walk3') { legL = 1; legR = -1; bob = -1; armR = 0; capeShift = 0; }
  else if (pose === 'attack0') { leanX = -1; bob = -1; weaponPose = 'windup'; capeShift = 2; }
  else if (pose === 'attack1') { leanX = 2; bob = 1; weaponPose = 'slash'; capeShift = 3; }
  else if (pose === 'block') { leanX = -1; bob = 1; shieldUp = true; }
  else if (pose === 'hurt') { leanX = -2; bob = 1; }

  const cx = 17 + leanX;
  const headY = 6 + bob;
  const torsoY = 18 + bob;
  const legY = 31;

  // ------------------------------------------------
  // 1. Back Accessories (Flowing Cloak / Archer Quiver)
  // ------------------------------------------------
  if (isArcher) {
    drawQuiver(ctx, cx - 8, torsoY - 2);
  } else {
    // Flowing medieval cape behind shoulders
    px(ctx, cx - 7 - capeShift, torsoY + 1, 5 + capeShift, 13, cloth[0]);
    px(ctx, cx - 6 - capeShift, torsoY + 1, 4, 11, cloth[1]);
    px(ctx, cx - 6, torsoY + 1, 2, 9, cloth[2]);
  }

  // ------------------------------------------------
  // 2. Two Distinct Legs (Trousers, Greaves, Knees, Boots & Soles)
  // ------------------------------------------------
  const drawLeg = (lx, shift, isFront) => {
    const x = lx + shift;
    const thighCol = isFront ? tunic[2] : tunic[1];
    const shinCol = isArcher ? R.leather[isFront ? 2 : 1] : armor[isFront ? 3 : 2];
    // Thigh / pants
    px(ctx, x, legY, 4, 6, thighCol);
    if (isFront) px(ctx, x, legY, 2, 5, tunic[3]);
    // Knee cop / armor pad
    px(ctx, x, legY + 4, 4, 3, isArcher ? R.leather[3] : armor[4]);
    px(ctx, x + 2, legY + 5, 2, 1, isArcher ? R.leather[1] : armor[2]);
    // Lower leg / greave
    px(ctx, x, legY + 6, 4, 5, shinCol);
    // Leather boot cuff & sole
    px(ctx, x, legY + 10, 5, 3, R.leather[isFront ? 2 : 1]);
    px(ctx, x, legY + 10, 4, 1, R.leather[3]);
    px(ctx, x - 1, legY + 13, 6, 1, R.outlineWarm); // dark boot sole
  };

  drawLeg(cx - 5, legL, false);
  drawLeg(cx + 1, legR, true);

  // ------------------------------------------------
  // 3. Torso (Layered Armor Plates, Gambeson Skirt, Belt & Buckle)
  // ------------------------------------------------
  // Gambeson / tunic skirt over hips
  px(ctx, cx - 6, torsoY + 9, 12, 6, tunic[1]);
  px(ctx, cx - 5, torsoY + 9, 6, 5, tunic[2]);
  px(ctx, cx - 1, torsoY + 10, 2, 5, trim[2]); // central trim stripe

  // Chest / Cuirass
  px(ctx, cx - 6, torsoY, 12, 10, isArcher ? tunic[1] : armor[1]);
  if (isArcher) {
    // Leather archer jerkin with lacing & stitched seams
    px(ctx, cx - 5, torsoY + 1, 10, 8, tunic[2]);
    px(ctx, cx - 5, torsoY + 1, 5, 7, tunic[3]);
    // Diagonal leather chest strap
    for (let s = 0; s < 8; s++) {
      px(ctx, cx - 4 + s, torsoY + s, 2, 2, R.leather[2]);
    }
  } else {
    // Individual horizontal banded steel armor plates (classic medieval lorica/brigandine)
    for (let p = 0; p < 3; p++) {
      const py = torsoY + p * 3;
      px(ctx, cx - 5, py, 10, 3, armor[2]);
      px(ctx, cx - 5, py, 6, 1, armor[4]); // top sunlit edge
      px(ctx, cx - 5, py + 1, 4, 1, armor[3]);
      px(ctx, cx + 2, py + 2, 3, 1, armor[1]); // right-side curve shade
    }
    // Faction surcoat stripe / crest center
    px(ctx, cx - 1, torsoY + 1, 2, 8, cloth[2]);
    px(ctx, cx - 1, torsoY + 1, 1, 7, cloth[3]);
  }

  // Shoulders & layered Pauldrons
  if (!isArcher) {
    px(ctx, cx - 8, torsoY, 4, 5, armor[3]);
    px(ctx, cx - 8, torsoY, 3, 2, armor[5]);
    px(ctx, cx - 8, torsoY + 4, 4, 1, trim[2]);
    px(ctx, cx + 4, torsoY, 4, 5, armor[2]);
    px(ctx, cx + 4, torsoY, 3, 2, armor[4]);
    px(ctx, cx + 4, torsoY + 4, 4, 1, trim[2]);
  } else {
    px(ctx, cx - 8, torsoY, 4, 4, tunic[2]);
    px(ctx, cx - 8, torsoY, 3, 1, tunic[3]);
    px(ctx, cx + 4, torsoY, 4, 4, tunic[1]);
  }

  // Leather belt & embossed brass buckle
  px(ctx, cx - 6, torsoY + 9, 12, 2, R.leather[1]);
  px(ctx, cx - 5, torsoY + 9, 10, 1, R.leather[2]);
  px(ctx, cx - 1, torsoY + 8, 3, 3, trim[2]);
  px(ctx, cx, torsoY + 9, 1, 1, trim[4]);

  // ------------------------------------------------
  // 4. Neck, Head & Expressive Face (Eyes, Brows, Nose, Mouth, Hair/Beard)
  // ------------------------------------------------
  // Neck & gorget collar
  px(ctx, cx - 2, headY + 10, 4, 3, skin[0]);
  px(ctx, cx - 3, headY + 11, 6, 2, isArcher ? tunic[1] : armor[3]);

  // Face oval base
  px(ctx, cx - 4, headY + 2, 8, 9, skin[1]);
  px(ctx, cx - 4, headY + 2, 5, 7, skin[2]);
  px(ctx, cx - 3, headY + 3, 3, 3, skin[3]); // cheek/forehead sunlit glow
  px(ctx, cx + 3, headY + 5, 1, 5, skin[0]); // jaw shade
  // Visible ear
  px(ctx, cx - 5, headY + 5, 1, 3, skin[1]);

  // Eyebrows
  px(ctx, cx - 2, headY + 5, 2, 1, hair[0]);
  px(ctx, cx + 1, headY + 5, 2, 1, hair[0]);

  // Two distinct eyes
  if (eyesClosed) {
    px(ctx, cx - 2, headY + 6, 2, 1, R.outline);
    px(ctx, cx + 1, headY + 6, 2, 1, R.outline);
  } else {
    px(ctx, cx - 2, headY + 6, 2, 1, '#f7f2e8');
    px(ctx, cx - 1, headY + 6, 1, 1, R.outline);
    px(ctx, cx + 1, headY + 6, 2, 1, '#f7f2e8');
    px(ctx, cx + 2, headY + 6, 1, 1, R.outline);
  }

  // Nose & mouth hint
  px(ctx, cx + 1, headY + 7, 1, 1, skin[0]);
  px(ctx, cx - 1, headY + 9, 3, 1, '#7a4435');

  // Facial hair / hair variations per soldier!
  if (variant === 1 && !isArcher) {
    // Full grizzled beard & mustache for veteran sergeant/brute
    px(ctx, cx - 4, headY + 8, 8, 4, hair[1]);
    px(ctx, cx - 3, headY + 8, 5, 3, hair[2]);
    px(ctx, cx - 2, headY + 8, 4, 1, hair[3]);
    px(ctx, cx - 1, headY + 9, 2, 1, '#5e3428');
  } else if (variant === 1 && isArcher) {
    // Dashing ranger mustache
    px(ctx, cx - 2, headY + 8, 5, 1, hair[1]);
    px(ctx, cx - 1, headY + 8, 3, 1, hair[2]);
  }

  // ------------------------------------------------
  // 5. Helmets / Hoods (Distinct silhouettes per unit & variant!)
  // ------------------------------------------------
  if (isArcher) {
    if (variant === 1) {
      // Feathered Ranger Cap
      px(ctx, cx - 5, headY + 1, 10, 4, tunic[1]);
      px(ctx, cx - 4, headY, 8, 3, tunic[2]);
      px(ctx, cx - 3, headY, 5, 1, tunic[3]);
      px(ctx, cx - 6, headY + 3, 12, 1, R.leather[1]); // cap brim
      // Bright feather plume!
      px(ctx, cx - 6, headY - 3, 2, 5, trim[3]);
      px(ctx, cx - 7, headY - 5, 2, 3, trim[4]);
    } else {
      // Classic pointed medieval Woodland / Brigand Hood
      px(ctx, cx - 5, headY, 10, 5, tunic[1]);
      px(ctx, cx - 6, headY + 2, 3, 8, tunic[0]);
      px(ctx, cx - 4, headY + 1, 8, 3, tunic[2]);
      px(ctx, cx - 3, headY + 1, 4, 2, tunic[3]);
      px(ctx, cx - 8, headY + 2, 3, 3, tunic[1]); // trailing hood tip
    }
  } else {
    // Heavy Infantry / Knight Helmets
    if (!isEnemy && variant === 0) {
      // Iconic crested steel helmet with royal blue plume
      px(ctx, cx - 5, headY + 1, 10, 4, armor[2]);
      px(ctx, cx - 4, headY, 8, 4, armor[3]);
      px(ctx, cx - 3, headY, 4, 2, armor[5]);
      px(ctx, cx, headY + 4, 1, 3, armor[4]); // nose guard
      px(ctx, cx - 5, headY + 4, 10, 1, trim[2]); // gold brow band
      // Sweeping crest plume
      px(ctx, cx - 2, headY - 4, 5, 4, cloth[2]);
      px(ctx, cx - 4, headY - 3, 4, 4, cloth[1]);
      px(ctx, cx - 1, headY - 4, 4, 2, cloth[4]);
    } else if (isEnemy && variant === 0) {
      // Horned dark-iron Marauder helm with crimson crest
      px(ctx, cx - 5, headY + 1, 10, 4, armor[1]);
      px(ctx, cx - 4, headY, 8, 3, armor[2]);
      px(ctx, cx - 3, headY, 4, 1, armor[3]);
      px(ctx, cx - 5, headY + 4, 10, 1, R.bronze[2]);
      // Curved bone horns
      px(ctx, cx - 7, headY - 1, 2, 3, R.plaster[3]);
      px(ctx, cx - 8, headY - 3, 2, 2, R.plaster[4]);
      px(ctx, cx + 5, headY - 1, 2, 3, R.plaster[2]);
      px(ctx, cx + 6, headY - 3, 2, 2, R.plaster[3]);
      // Crimson crest
      px(ctx, cx - 2, headY - 4, 4, 4, cloth[2]);
      px(ctx, cx - 1, headY - 4, 3, 2, cloth[4]);
    } else if (variant === 1) {
      // Open-brimmed Kettle Helm (shows bearded face clearly!)
      px(ctx, cx - 5, headY, 10, 4, armor[2]);
      px(ctx, cx - 4, headY, 5, 2, armor[4]);
      px(ctx, cx - 7, headY + 3, 14, 2, armor[3]);
      px(ctx, cx - 7, headY + 3, 8, 1, armor[5]);
    } else {
      // Nasal Helm + Hair peeking out
      px(ctx, cx - 5, headY + 3, 2, 5, hair[1]);
      px(ctx, cx + 4, headY + 3, 1, 4, hair[1]);
      px(ctx, cx - 5, headY, 10, 4, armor[2]);
      px(ctx, cx - 4, headY, 5, 2, armor[4]);
      px(ctx, cx, headY + 4, 1, 3, armor[4]);
      px(ctx, cx - 5, headY + 3, 10, 1, armor[1]);
    }
  }

  // ------------------------------------------------
  // 6. Front Arm, Glove & Primary Weapon
  // ------------------------------------------------
  const handX = cx + 6 + (weaponPose === 'slash' ? 2 : weaponPose === 'windup' ? -1 : 0);
  const handY = torsoY + 5 + armR + (weaponPose === 'windup' ? -4 : 0);
  // Arm sleeve/bracer
  px(ctx, cx + 4, torsoY + 3, 3, 4, isArcher ? tunic[2] : armor[3]);
  px(ctx, cx + 5, torsoY + 5, 2, 2, R.leather[2]); // leather glove/hand

  if (isArcher) {
    drawRecurveBow(ctx, cx + 6, torsoY - 2, pose === 'attack0', pose === 'attack1');
  } else if (isEnemy && variant === 1) {
    drawBattleAxe(ctx, handX, handY - 1, weaponPose);
  } else {
    drawBroadSword(ctx, handX, handY - 1, weaponPose, isEnemy);
  }

  // ------------------------------------------------
  // 7. Off-Hand Shield (Follows arm/block pose!)
  // ------------------------------------------------
  if (!isArcher) {
    const shStyle = variant === 0 ? 'tower' : variant === 1 ? 'round' : 'kite';
    const shX = shieldUp ? cx - 4 : cx - 10;
    const shY = shieldUp ? torsoY - 2 : torsoY + 1 + (pose === 'walk1' ? -1 : 0);
    drawShield(ctx, shX, shY, shStyle, isEnemy);
  }

  // Slight hurt flash tint built right into hurt pose
  if (pose === 'hurt') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 232, 214, 0.35)';
    ctx.fillRect(0, 0, 36, 48);
    ctx.globalCompositeOperation = 'source-over';
  }

  return applyAutoOutline(c);
}

function buildRoyalCharacterFrame(role, pose) {
  const isKing = role === 'king';
  const { c, ctx } = makeCanvas(36, 48);

  if (pose === 'death') {
    const cloak = isKing ? R.red : R.blue;
    const armor = R.steel;
    px(ctx, 5, 36, 22, 6, cloak[1]);
    px(ctx, 10, 34, 10, 7, isKing ? R.gold[2] : armor[2]);
    px(ctx, 11, 34, 6, 3, isKing ? R.gold[4] : armor[4]);
    px(ctx, 2, 37, 5, 5, R.leather[1]);
    px(ctx, 21, 34, 6, 6, R.skin[1]);
    px(ctx, 22, 33, 6, 4, isKing ? R.gold[3] : armor[3]);
    px(ctx, 23, 36, 2, 1, R.outline);
    drawBroadSword(ctx, 14, 42, 'dropped', false);
    return applyAutoOutline(c);
  }

  let bob = 0;
  let leanX = 0;
  let legL = 0;
  let legR = 0;
  let armR = 0;
  let capeShift = 0;
  let eyesClosed = pose === 'blink' || pose === 'hurt';
  let shieldUp = pose === 'block';
  let weaponPose = 'upright';

  if (pose === 'idle1') bob = 1;
  else if (pose === 'walk0') { legL = -3; legR = 3; armR = -1; capeShift = 1; }
  else if (pose === 'walk1') { legL = -1; legR = 1; bob = -1; capeShift = 2; }
  else if (pose === 'walk2') { legL = 3; legR = -3; armR = 1; capeShift = 1; }
  else if (pose === 'walk3') { legL = 1; legR = -1; bob = -1; capeShift = 0; }
  else if (pose === 'attack0') { leanX = -1; bob = -1; weaponPose = 'windup'; capeShift = 2; }
  else if (pose === 'attack1') { leanX = 2; bob = 1; weaponPose = 'slash'; capeShift = 3; }
  else if (pose === 'block') { leanX = -1; bob = 1; shieldUp = true; }
  else if (pose === 'hurt') { leanX = -2; bob = 1; }

  const cx = 17 + leanX;
  const headY = 6 + bob;
  const torsoY = 18 + bob;
  const legY = 31;

  // Flowing royal crimson cloak (King) or gold-edged crimson/blue mantle (Royal Guard)
  const cape = R.red;
  px(ctx, cx - 9 - capeShift, torsoY + 1, 7 + capeShift, 18, cape[0]);
  px(ctx, cx - 8 - capeShift, torsoY + 1, 6, 16, cape[1]);
  px(ctx, cx - 7, torsoY + 1, 3, 14, cape[2]);
  if (isKing) {
    // Ermine fur trim hem & shoulder collar
    px(ctx, cx - 9 - capeShift, torsoY + 17, 7 + capeShift, 2, R.plaster[4]);
    px(ctx, cx - 7 - capeShift, torsoY + 17, 2, 1, R.outline);
    px(ctx, cx - 3 - capeShift, torsoY + 17, 1, 1, R.outline);
  } else {
    px(ctx, cx - 8 - capeShift, torsoY + 15, 6, 2, R.gold[3]);
  }

  // Legs & heavy greaves
  const drawLeg = (lx, shift, isFront) => {
    const x = lx + shift;
    const thigh = isKing ? R.blue[isFront ? 2 : 1] : R.red[isFront ? 1 : 0];
    px(ctx, x, legY, 4, 6, thigh);
    px(ctx, x, legY + 4, 4, 3, R.gold[isFront ? 3 : 2]); // gilded knee cop
    px(ctx, x, legY + 6, 4, 5, isKing ? R.blue[isFront ? 1 : 0] : R.steel[isFront ? 3 : 2]);
    px(ctx, x, legY + 10, 5, 3, R.leather[isFront ? 2 : 1]);
    px(ctx, x - 1, legY + 13, 6, 1, R.outlineWarm);
  };
  drawLeg(cx - 5, legL, false);
  drawLeg(cx + 1, legR, true);

  // Tunic skirt & ornate cuirass
  const tunic = isKing ? R.blue : R.red;
  px(ctx, cx - 6, torsoY + 9, 12, 7, tunic[1]);
  px(ctx, cx - 5, torsoY + 9, 6, 6, tunic[2]);
  px(ctx, cx - 1, torsoY + 9, 2, 7, R.gold[3]);

  if (isKing) {
    // Royal velvet doublet with gold embroidery & ermine mantle
    px(ctx, cx - 6, torsoY, 12, 10, R.blue[1]);
    px(ctx, cx - 5, torsoY + 1, 10, 8, R.blue[2]);
    px(ctx, cx - 4, torsoY + 1, 4, 7, R.blue[3]);
    px(ctx, cx - 1, torsoY + 1, 2, 8, R.gold[3]);
    px(ctx, cx - 4, torsoY + 4, 8, 1, R.gold[4]);
    // White ermine shoulder mantle
    px(ctx, cx - 8, torsoY - 1, 16, 4, R.plaster[4]);
    px(ctx, cx - 7, torsoY, 1, 1, R.outline);
    px(ctx, cx - 3, torsoY + 1, 1, 1, R.outline);
    px(ctx, cx + 2, torsoY, 1, 1, R.outline);
    px(ctx, cx + 6, torsoY + 1, 1, 1, R.outline);
    px(ctx, cx - 1, torsoY + 1, 2, 2, R.gold[4]); // royal clasp brooch
  } else {
    // Royal Guard gleaming steel plate & gilded trim
    px(ctx, cx - 6, torsoY, 12, 10, R.steel[1]);
    for (let p = 0; p < 3; p++) {
      const py = torsoY + p * 3;
      px(ctx, cx - 5, py, 10, 3, R.steel[2]);
      px(ctx, cx - 5, py, 6, 1, R.steel[5]);
      px(ctx, cx + 2, py + 2, 3, 1, R.steel[1]);
    }
    px(ctx, cx - 1, torsoY + 1, 2, 8, R.gold[3]);
    px(ctx, cx - 2, torsoY + 3, 4, 2, R.gold[4]); // royal cross emblem
    // Massive gilded pauldrons
    px(ctx, cx - 9, torsoY - 1, 5, 6, R.gold[2]);
    px(ctx, cx - 8, torsoY - 1, 3, 3, R.gold[4]);
    px(ctx, cx + 4, torsoY - 1, 5, 6, R.gold[2]);
    px(ctx, cx + 4, torsoY - 1, 3, 3, R.gold[4]);
  }

  // Ornate belt & jewel buckle
  px(ctx, cx - 6, torsoY + 9, 12, 2, R.leather[1]);
  px(ctx, cx - 2, torsoY + 8, 4, 3, R.gold[3]);
  px(ctx, cx - 1, torsoY + 9, 2, 1, isKing ? R.red[3] : R.blue[3]);

  // Head & expressive face
  px(ctx, cx - 2, headY + 10, 4, 3, R.skin[0]);
  px(ctx, cx - 4, headY + 2, 8, 9, R.skin[1]);
  px(ctx, cx - 4, headY + 2, 5, 7, R.skin[2]);
  px(ctx, cx - 3, headY + 3, 3, 3, R.skin[3]);
  if (eyesClosed) {
    px(ctx, cx - 2, headY + 6, 2, 1, R.outline);
    px(ctx, cx + 1, headY + 6, 2, 1, R.outline);
  } else {
    px(ctx, cx - 2, headY + 6, 2, 1, '#f7f2e8');
    px(ctx, cx - 1, headY + 6, 1, 1, R.outline);
    px(ctx, cx + 1, headY + 6, 2, 1, '#f7f2e8');
    px(ctx, cx + 2, headY + 6, 1, 1, R.outline);
  }
  px(ctx, cx + 1, headY + 7, 1, 1, R.skin[0]);

  if (isKing) {
    // Noble silver-brown royal beard & side hair
    px(ctx, cx - 5, headY + 4, 2, 6, R.hairGray[1]);
    px(ctx, cx + 3, headY + 4, 2, 5, R.hairGray[1]);
    px(ctx, cx - 4, headY + 8, 8, 4, R.hairGray[2]);
    px(ctx, cx - 3, headY + 9, 6, 3, R.hairGray[3]);
    px(ctx, cx - 1, headY + 9, 2, 1, '#7a4435');
    // High golden Crown with ruby, sapphire & emerald jewels!
    px(ctx, cx - 5, headY + 1, 10, 3, R.gold[2]);
    px(ctx, cx - 5, headY + 2, 10, 1, R.gold[4]);
    px(ctx, cx - 5, headY - 3, 2, 4, R.gold[4]);
    px(ctx, cx - 1, headY - 5, 2, 6, R.gold[5]);
    px(ctx, cx + 3, headY - 3, 2, 4, R.gold[4]);
    // Gems
    px(ctx, cx - 4, headY + 1, 1, 1, R.red[4]);
    px(ctx, cx, headY + 1, 1, 1, R.blue[4]);
    px(ctx, cx + 3, headY + 1, 1, 1, R.red[4]);
    px(ctx, cx - 1, headY - 6, 2, 1, R.gold[5]);
  } else {
    // Tall crested Royal Guard great-helm with sweeping crimson plume
    px(ctx, cx - 5, headY, 10, 6, R.steel[2]);
    px(ctx, cx - 4, headY, 7, 4, R.steel[4]);
    px(ctx, cx - 3, headY, 4, 2, R.steel[5]);
    px(ctx, cx - 5, headY + 4, 10, 1, R.gold[3]); // gilded visor brow
    px(ctx, cx - 1, headY + 4, 2, 4, R.gold[4]); // nose/face guard
    // Sweeping tall crimson & gold crest plume!
    px(ctx, cx - 3, headY - 6, 5, 6, R.red[2]);
    px(ctx, cx - 5, headY - 5, 5, 5, R.red[1]);
    px(ctx, cx - 2, headY - 6, 4, 2, R.red[4]);
    px(ctx, cx - 1, headY - 1, 2, 2, R.gold[4]);
  }

  // Front arm & weapon
  const handX = cx + 6 + (weaponPose === 'slash' ? 2 : weaponPose === 'windup' ? -1 : 0);
  const handY = torsoY + 5 + armR + (weaponPose === 'windup' ? -4 : 0);
  px(ctx, cx + 4, torsoY + 3, 3, 4, isKing ? R.blue[2] : R.steel[4]);
  px(ctx, cx + 5, torsoY + 5, 2, 2, R.gold[3]);

  if (isKing) {
    // Gleaming golden royal blade / scepter sword
    drawBroadSword(ctx, handX, handY - 1, weaponPose, false);
    px(ctx, handX - 1, handY - 2, 4, 2, R.gold[4]);
  } else {
    // Tall Royal Guard halberd / long broadsword
    drawBroadSword(ctx, handX, handY - 2, weaponPose, false);
    if (weaponPose === 'upright') {
      px(ctx, handX - 1, handY - 16, 4, 3, R.steel[5]);
      px(ctx, handX + 2, handY - 12, 3, 5, R.steel[4]);
      px(ctx, handX + 4, handY - 12, 1, 5, R.gold[4]);
    }
  }

  // Off-hand ornate Royal Shield (Guard always carries gilded tower shield; King carries compact crest buckler)
  if (!isKing) {
    const shX = shieldUp ? cx - 4 : cx - 11;
    const shY = shieldUp ? torsoY - 2 : torsoY + 1 + (pose === 'walk1' ? -1 : 0);
    drawShield(ctx, shX, shY, 'tower', false);
    // Extra gold outer corner trim on Royal Guard shield
    px(ctx, shX, shY, 10, 1, R.gold[4]);
    px(ctx, shX, shY + 14, 10, 1, R.gold[3]);
  }

  if (pose === 'hurt') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 232, 214, 0.35)';
    ctx.fillRect(0, 0, 36, 48);
    ctx.globalCompositeOperation = 'source-over';
  }

  return applyAutoOutline(c);
}

export function createCharacterSprites() {
  const unitTypes = ['swordsman', 'elite_swordsman', 'archer', 'raider', 'bandit_archer'];
  const poses = [
    'idle0',
    'idle1',
    'blink',
    'walk0',
    'walk1',
    'walk2',
    'walk3',
    'attack0',
    'attack1',
    'block',
    'hurt',
    'death',
  ];

  const result = {};
  for (const type of unitTypes) {
    const isEnemy = type === 'raider' || type === 'bandit_archer';
    const isArcher = type === 'archer' || type === 'bandit_archer';
    const variantCount = isArcher ? 2 : 3;
    result[type] = [];
    for (let v = 0; v < variantCount; v++) {
      const frames = {};
      for (const pose of poses) {
        frames[pose] = buildCharacterFrame({ isEnemy, isArcher, variant: v, pose });
      }
      result[type].push(frames);
    }
  }

  // Distinct handcrafted King & Royal Guard sprites
  result.king = [{}];
  result.royal_guard = [{}];
  for (const pose of poses) {
    result.king[0][pose] = buildRoyalCharacterFrame('king', pose);
    result.royal_guard[0][pose] = buildRoyalCharacterFrame('royal_guard', pose);
  }
  return result;
}
