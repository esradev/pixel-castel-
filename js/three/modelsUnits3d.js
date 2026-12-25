// Crownhold 3D — Realistic Articulated Multi-Joint Medieval Characters & Action Animations
// True heroic-medieval proportions (~1:6.5 head-to-body) with sculpted LatheGeometry torso,
// two-segment arms & legs (shoulders/elbows/hips/knees), sculpted helmets/crowns/hats/beards,
// layered heraldic weapons & shields, billowing two-part capes, carry cradles, and melee slash arcs.

import * as THREE from 'three';

function makeMesh(geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

// Reusable sculpted geometries (shared across units for speed & crisp smooth shading)
const GEO = {
  torso: new THREE.LatheGeometry([
    new THREE.Vector2(0.0, -0.02),
    new THREE.Vector2(0.11, -0.01),
    new THREE.Vector2(0.095, 0.08),
    new THREE.Vector2(0.135, 0.25),
    new THREE.Vector2(0.11, 0.31),
    new THREE.Vector2(0.055, 0.33),
    new THREE.Vector2(0.0, 0.33),
  ], 10),
  skirt: new THREE.CylinderGeometry(0.1, 0.145, 0.14, 10),
  upperArm: new THREE.CylinderGeometry(0.046, 0.038, 0.16, 8),
  forearm: new THREE.CylinderGeometry(0.038, 0.032, 0.15, 8),
  hand: new THREE.SphereGeometry(0.036, 7, 6),
  thigh: new THREE.CylinderGeometry(0.056, 0.046, 0.18, 8),
  shin: new THREE.CylinderGeometry(0.044, 0.036, 0.16, 8),
  boot: new THREE.BoxGeometry(0.072, 0.055, 0.125),
  head: new THREE.SphereGeometry(0.102, 12, 10),
  neck: new THREE.CylinderGeometry(0.04, 0.048, 0.06, 8),
  pauldron: new THREE.SphereGeometry(0.076, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.65),
};
GEO.torso.scale(1.12, 1.0, 0.78);
GEO.skirt.scale(1.1, 1.0, 0.8);
GEO.head.scale(0.95, 1.08, 1.02);

function buildSword(mats, isRoyal = false) {
  const g = new THREE.Group();
  // Leather grip & weighted pommel
  g.add(makeMesh(new THREE.CylinderGeometry(0.015, 0.016, 0.13, 6), mats.leather, 0, 0.0, 0));
  g.add(makeMesh(new THREE.SphereGeometry(0.024, 6, 5), isRoyal ? mats.gold : mats.steelDark, 0, -0.075, 0));
  // Flared crossguard
  const guard = makeMesh(new THREE.BoxGeometry(0.15, 0.024, 0.036), isRoyal ? mats.gold : mats.steelDark, 0, 0.068, 0);
  g.add(guard);
  // Tapered beveled diamond broadsword blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.024, 0);
  bladeShape.lineTo(0.024, 0);
  bladeShape.lineTo(0.016, 0.39);
  bladeShape.lineTo(0, 0.48);
  bladeShape.lineTo(-0.016, 0.39);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.01, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 });
  bladeGeo.translate(0, 0, -0.005);
  const blade = makeMesh(bladeGeo, isRoyal ? mats.gold : mats.steel, 0, 0.078, 0);
  g.add(blade);
  return g;
}

function buildAxe(mats, isRaider = false) {
  const g = new THREE.Group();
  const shaft = makeMesh(new THREE.CylinderGeometry(0.016, 0.02, isRaider ? 0.54 : 0.48, 7), mats.oak, 0, 0.2, 0);
  g.add(shaft);
  // Curved bearded axe head via ExtrudeGeometry
  const s = new THREE.Shape();
  if (isRaider) {
    s.moveTo(0, 0.04);
    s.lineTo(0.13, 0.11);
    s.quadraticCurveTo(0.19, 0.0, 0.13, -0.14);
    s.lineTo(0.04, -0.05);
    s.lineTo(0, -0.04);
  } else {
    s.moveTo(0, 0.04);
    s.lineTo(0.12, 0.09);
    s.quadraticCurveTo(0.15, 0.0, 0.12, -0.09);
    s.lineTo(0, -0.04);
  }
  s.closePath();
  const headGeo = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 });
  headGeo.translate(0, 0, -0.011);
  const blade = makeMesh(headGeo, isRaider ? mats.iron : mats.steel, 0.01, isRaider ? 0.4 : 0.36, 0);
  g.add(blade);
  return g;
}

function buildPickaxe(mats) {
  const g = new THREE.Group();
  g.add(makeMesh(new THREE.CylinderGeometry(0.015, 0.018, 0.46, 6), mats.oak, 0, 0.18, 0));
  const arc = new THREE.Shape();
  arc.moveTo(-0.15, -0.04);
  arc.quadraticCurveTo(0, 0.045, 0.15, -0.04);
  arc.quadraticCurveTo(0, -0.005, -0.15, -0.04);
  const pGeo = new THREE.ExtrudeGeometry(arc, { depth: 0.026, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 });
  pGeo.translate(0, 0, -0.013);
  g.add(makeMesh(pGeo, mats.steelDark, 0, 0.38, 0));
  return g;
}

function buildHammer(mats) {
  const g = new THREE.Group();
  g.add(makeMesh(new THREE.CylinderGeometry(0.015, 0.018, 0.36, 6), mats.plank, 0, 0.13, 0));
  g.add(makeMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 8), mats.iron, 0, 0.31, 0)).rotation.z = Math.PI * 0.5;
  return g;
}

function buildScythe(mats) {
  const g = new THREE.Group();
  g.add(makeMesh(new THREE.CylinderGeometry(0.014, 0.016, 0.62, 6), mats.oak, 0, 0.22, 0));
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.18, 0.05, 0.28, -0.08);
  s.quadraticCurveTo(0.14, -0.01, 0, -0.03);
  s.closePath();
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), mats.steel);
  blade.position.set(0, 0.5, 0);
  g.add(blade);
  return g;
}

function buildBow(mats) {
  const g = new THREE.Group();
  // Laminated recurve bow stave
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.24, -0.05),
    new THREE.Vector3(0, -0.14, 0.07),
    new THREE.Vector3(0, 0.0, 0.1),
    new THREE.Vector3(0, 0.14, 0.07),
    new THREE.Vector3(0, 0.24, -0.05),
  ]);
  const stave = makeMesh(new THREE.TubeGeometry(curve, 14, 0.015, 6, false), mats.oak, 0, 0, 0);
  g.add(stave);
  // Bowstring (scaled back visually during draw)
  const str = makeMesh(new THREE.CylinderGeometry(0.004, 0.004, 0.48, 4), mats.linen, 0, 0, -0.05, false);
  g.add(str);
  // Visible knocked arrow during aim/draw
  const nockedArrow = new THREE.Group();
  const shaft = makeMesh(new THREE.CylinderGeometry(0.007, 0.007, 0.44, 5), mats.plank, 0, 0, 0.12, false);
  shaft.rotation.x = Math.PI * 0.5;
  const tip = makeMesh(new THREE.ConeGeometry(0.018, 0.06, 4), mats.steel, 0, 0, 0.34, false);
  tip.rotation.x = Math.PI * 0.5;
  nockedArrow.add(shaft, tip);
  nockedArrow.visible = false;
  g.add(nockedArrow);
  g.userData.nockedArrow = nockedArrow;
  return g;
}

function buildShield(mats, trimMat, bodyMat, round = false) {
  const g = new THREE.Group();
  if (round) {
    const rim = makeMesh(new THREE.TorusGeometry(0.165, 0.016, 6, 16), trimMat, 0, 0, 0);
    const disc = makeMesh(new THREE.CylinderGeometry(0.162, 0.162, 0.028, 16), bodyMat, 0, 0, 0);
    disc.rotation.x = Math.PI * 0.5;
    const boss = makeMesh(new THREE.SphereGeometry(0.048, 8, 6), trimMat, 0, 0, 0.02);
    g.add(disc, rim, boss);
  } else {
    // Classic curved heraldic medieval heater shield
    const s = new THREE.Shape();
    s.moveTo(-0.125, 0.16);
    s.lineTo(0.125, 0.16);
    s.lineTo(0.125, 0.01);
    s.quadraticCurveTo(0.11, -0.14, 0, -0.2);
    s.quadraticCurveTo(-0.11, -0.14, -0.125, 0.01);
    s.closePath();
    const body = makeMesh(new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 2 }), trimMat, 0, 0, -0.013);
    g.add(body);
    const face = makeMesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), bodyMat, 0, 0, -0.012);
    face.scale.set(0.82, 0.84, 1);
    g.add(face);
    // Heraldic cross stripe
    g.add(makeMesh(new THREE.BoxGeometry(0.035, 0.22, 0.036), trimMat, 0, 0.0, 0.006, false));
    g.add(makeMesh(new THREE.BoxGeometry(0.14, 0.035, 0.036), trimMat, 0, 0.04, 0.006, false));
  }
  return g;
}

function buildCarryBundle(mats, resource) {
  const g = new THREE.Group();
  if (resource === 'wood') {
    for (const [ox, oy] of [[-0.045, 0], [0.045, 0], [0, 0.075]]) {
      const log = makeMesh(new THREE.CylinderGeometry(0.042, 0.044, 0.36, 8), mats.trunk, ox, oy, 0);
      log.rotation.z = Math.PI * 0.5;
      g.add(log);
    }
    const strap = makeMesh(new THREE.BoxGeometry(0.03, 0.16, 0.14), mats.leather, 0, 0.03, 0, false);
    g.add(strap);
  } else if (resource === 'stone') {
    g.add(makeMesh(new THREE.BoxGeometry(0.2, 0.14, 0.18), mats.stoneLight, 0, 0.04, 0));
    g.add(makeMesh(new THREE.BoxGeometry(0.16, 0.08, 0.14), mats.stone, 0.02, 0.14, 0));
  } else if (resource === 'gold') {
    g.add(makeMesh(new THREE.CylinderGeometry(0.11, 0.085, 0.12, 8), mats.oak, 0, 0.02, 0));
    for (const [gx, gz] of [[-0.04, 0.02], [0.04, -0.02], [0, 0]]) {
      g.add(makeMesh(new THREE.OctahedronGeometry(0.055, 0), mats.goldOre, gx, 0.1, gz));
    }
  } else if (resource === 'food') {
    const sack = makeMesh(new THREE.SphereGeometry(0.12, 9, 7), mats.burlap, 0, 0.06, 0);
    sack.scale.set(0.95, 1.15, 0.85);
    g.add(sack);
    g.add(makeMesh(new THREE.TorusGeometry(0.048, 0.014, 5, 8), mats.leather, 0, 0.16, 0).rotateX(Math.PI * 0.5));
  }
  return g;
}

export function createUnitMesh3D(type, mats, { isWorker = false, profession = 'worker' } = {}) {
  const root = new THREE.Group();
  const scale = type === 'king' ? 1.2 : type === 'royal_guard' ? 1.12 : type === 'elite_swordsman' ? 1.06 : 0.98;

  // Soft feathered radial contact shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.68 * scale, 0.68 * scale), mats.shadowDisc);
  shadow.rotation.x = -Math.PI * 0.5;
  shadow.position.y = 0.014;
  root.add(shadow);

  // Pelvis pivot for stride bob & lunge
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.36;
  pelvis.scale.setScalar(scale);
  root.add(pelvis);

  // Role palettes & armor loadouts
  let torsoMat = mats.blue;
  let sleeveMat = mats.blue;
  let trouserMat = mats.leather;
  let trimMat = mats.steel;
  let helmMat = null;
  let capeMat = null;
  let hasCrown = false;
  let hasPlume = false;
  let hasHorns = false;
  let hasStrawHat = false;
  let hasHood = false;
  let hasQuiver = false;
  let hasBeard = false;
  let hasPauldrons = false;
  let bootMat = mats.leather;
  let skinMat = mats.skin;

  if (isWorker) {
    if (profession === 'woodcutter_unit') {
      torsoMat = mats.redDark; sleeveMat = mats.linen; trouserMat = mats.oak; hasBeard = true;
    } else if (profession === 'miner_unit') {
      torsoMat = mats.greyCloth; sleeveMat = mats.greyCloth; trouserMat = mats.stoneDark; hasBeard = true;
    } else if (profession === 'gold_miner_unit') {
      torsoMat = mats.leather; sleeveMat = mats.leatherLight; trouserMat = mats.stoneDark; helmMat = mats.gold; trimMat = mats.gold;
    } else if (profession === 'builder_unit') {
      torsoMat = mats.leatherLight; sleeveMat = mats.linen; trouserMat = mats.leather;
    } else if (profession === 'farmer_unit') {
      torsoMat = mats.green; sleeveMat = mats.linen; trouserMat = mats.leather; hasStrawHat = true;
    } else {
      torsoMat = mats.linen; sleeveMat = mats.linen; trouserMat = mats.leatherLight;
    }
  } else {
    switch (type) {
      case 'king':
        torsoMat = mats.gold; sleeveMat = mats.blue; trouserMat = mats.steelDark; bootMat = mats.gold;
        helmMat = mats.gold; trimMat = mats.gold; capeMat = mats.red;
        hasCrown = true; hasBeard = true; hasPauldrons = true;
        break;
      case 'royal_guard':
        torsoMat = mats.steel; sleeveMat = mats.chainmail; trouserMat = mats.steelDark; bootMat = mats.steelDark;
        helmMat = mats.steel; trimMat = mats.gold; capeMat = mats.red;
        hasPlume = true; hasPauldrons = true;
        break;
      case 'elite_swordsman':
        torsoMat = mats.steel; sleeveMat = mats.chainmail; trouserMat = mats.steelDark; bootMat = mats.steelDark;
        helmMat = mats.steel; trimMat = mats.gold; hasPauldrons = true;
        break;
      case 'swordsman':
        torsoMat = mats.chainmail; sleeveMat = mats.blue; trouserMat = mats.leather; bootMat = mats.leather;
        helmMat = mats.steel; trimMat = mats.steel;
        break;
      case 'archer':
        torsoMat = mats.green; sleeveMat = mats.leatherLight; trouserMat = mats.leather; bootMat = mats.leather;
        trimMat = mats.leather; hasHood = true; hasQuiver = true;
        break;
      case 'raider':
        torsoMat = mats.leather; sleeveMat = mats.redDark; trouserMat = mats.oak; bootMat = mats.iron;
        helmMat = mats.iron; trimMat = mats.iron; hasHorns = true; hasBeard = true; skinMat = mats.skinWarm;
        break;
      case 'bandit_archer':
        torsoMat = mats.redDark; sleeveMat = mats.leather; trouserMat = mats.oak; bootMat = mats.leather;
        trimMat = mats.leather; hasHood = true; hasQuiver = true; skinMat = mats.skinWarm;
        break;
    }
  }

  // Spine / Torso (counter-rotates naturally in walk & attack!)
  const torsoGrp = new THREE.Group();
  pelvis.add(torsoGrp);
  torsoGrp.add(makeMesh(GEO.torso, torsoMat, 0, 0, 0));
  // Flared armored surcoat / tunic skirt
  const skirt = makeMesh(GEO.skirt, isWorker ? torsoMat : (type === 'raider' ? mats.red : mats.blueDark), 0, -0.02, 0);
  torsoGrp.add(skirt);
  // Leather belt & metallic buckle
  const belt = makeMesh(new THREE.TorusGeometry(0.108, 0.02, 6, 12), mats.leather, 0, 0.04, 0);
  belt.rotation.x = Math.PI * 0.5;
  belt.scale.set(1.06, 0.82, 1);
  torsoGrp.add(belt);
  torsoGrp.add(makeMesh(new THREE.BoxGeometry(0.055, 0.048, 0.03), trimMat, 0, 0.04, 0.095, false));

  // Crossed heraldic surcoat sash for soldiers/heroes
  if (!isWorker && type !== 'raider' && type !== 'bandit_archer') {
    const sash = makeMesh(new THREE.BoxGeometry(0.06, 0.3, 0.21), type === 'king' ? mats.red : mats.blue, 0, 0.17, 0);
    sash.rotation.z = 0.22;
    torsoGrp.add(sash);
  }

  // Two-segment billowing cape (Royal / King / Guard)
  let capeUpper = null;
  let capeLower = null;
  if (capeMat) {
    capeUpper = new THREE.Group();
    capeUpper.position.set(0, 0.3, -0.1);
    capeUpper.add(makeMesh(new THREE.BoxGeometry(0.28, 0.24, 0.03), capeMat, 0, -0.12, 0));
    capeLower = new THREE.Group();
    capeLower.position.set(0, -0.24, 0);
    capeLower.add(makeMesh(new THREE.BoxGeometry(0.32, 0.26, 0.028), capeMat, 0, -0.13, 0));
    capeUpper.add(capeLower);
    torsoGrp.add(capeUpper);
  }

  // Back quiver with feathered arrows for archers
  if (hasQuiver) {
    const q = makeMesh(new THREE.CylinderGeometry(0.042, 0.036, 0.25, 7), mats.leather, 0.07, 0.2, -0.11);
    q.rotation.z = -0.38;
    torsoGrp.add(q);
    for (const ax of [-0.015, 0.015]) {
      const fletch = makeMesh(new THREE.ConeGeometry(0.016, 0.05, 4), mats.linen, 0.12 + ax, 0.34, -0.11, false);
      fletch.rotation.z = -0.38;
      torsoGrp.add(fletch);
    }
  }

  // Neck + Sculpted Head
  const headGrp = new THREE.Group();
  headGrp.position.set(0, 0.34, 0);
  headGrp.add(makeMesh(GEO.neck, skinMat, 0, 0.01, 0));
  headGrp.add(makeMesh(GEO.head, skinMat, 0, 0.11, 0));
  // Subtle nose bridge + dark eyes facing +Z
  headGrp.add(makeMesh(new THREE.ConeGeometry(0.018, 0.038, 4), skinMat, 0, 0.105, 0.108, false)).rotation.x = Math.PI * 0.5;
  headGrp.add(makeMesh(new THREE.SphereGeometry(0.014, 5, 4), mats.iron, -0.036, 0.125, 0.094, false));
  headGrp.add(makeMesh(new THREE.SphereGeometry(0.014, 5, 4), mats.iron, 0.036, 0.125, 0.094, false));

  if (hasBeard) {
    const beard = makeMesh(new THREE.ConeGeometry(0.072, 0.11, 7), type === 'king' ? mats.hairGrey : mats.hairBrown, 0, 0.038, 0.068);
    beard.rotation.x = Math.PI;
    headGrp.add(beard);
  }

  if (hasCrown) {
    headGrp.add(makeMesh(new THREE.CylinderGeometry(0.11, 0.102, 0.08, 10), mats.gold, 0, 0.21, 0));
    headGrp.add(makeMesh(new THREE.SphereGeometry(0.088, 8, 6), mats.red, 0, 0.21, 0));
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      headGrp.add(makeMesh(new THREE.ConeGeometry(0.024, 0.075, 4), mats.gold, Math.cos(ang) * 0.092, 0.27, Math.sin(ang) * 0.092));
    }
  } else if (hasStrawHat) {
    headGrp.add(makeMesh(new THREE.CylinderGeometry(0.22, 0.24, 0.025, 12), mats.wheat, 0, 0.19, 0));
    headGrp.add(makeMesh(new THREE.CylinderGeometry(0.095, 0.125, 0.095, 10), mats.wheat, 0, 0.24, 0));
  } else if (hasHood) {
    const hood = makeMesh(new THREE.ConeGeometry(0.145, 0.22, 9), torsoMat, 0, 0.2, -0.025);
    hood.rotation.x = -0.22;
    headGrp.add(hood);
  } else if (helmMat) {
    // Rounded medieval steel sallet / spangenhelm dome + nasal visor rim
    const dome = makeMesh(new THREE.SphereGeometry(0.118, 11, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), helmMat, 0, 0.14, -0.005);
    headGrp.add(dome);
    const rim = makeMesh(new THREE.TorusGeometry(0.112, 0.015, 5, 12), trimMat, 0, 0.15, -0.005);
    rim.rotation.x = Math.PI * 0.5;
    headGrp.add(rim);
    if (hasPlume) {
      const plume = makeMesh(new THREE.ConeGeometry(0.05, 0.22, 6), mats.red, 0, 0.28, -0.04);
      plume.rotation.x = -0.55;
      plume.scale.set(0.7, 1, 1.4);
      headGrp.add(plume);
    }
    if (hasHorns) {
      for (const side of [-1, 1]) {
        const horn = makeMesh(new THREE.ConeGeometry(0.026, 0.14, 6), mats.linen, side * 0.11, 0.22, 0);
        horn.rotation.z = -side * 0.78;
        headGrp.add(horn);
      }
    }
  } else {
    headGrp.add(makeMesh(new THREE.SphereGeometry(0.106, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.hairBrown, 0, 0.135, -0.01));
  }
  torsoGrp.add(headGrp);

  // Articulated Left & Right 2-segment Arms (Shoulder -> Elbow -> Hand)
  const buildArm = (side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.165, 0.275, 0);
    if (hasPauldrons) {
      sh.add(makeMesh(GEO.pauldron, trimMat, side * 0.015, 0.025, 0));
    }
    sh.add(makeMesh(GEO.upperArm, sleeveMat, 0, -0.075, 0));
    const el = new THREE.Group();
    el.position.set(0, -0.15, 0);
    el.add(makeMesh(GEO.forearm, hasPauldrons ? mats.steelDark : sleeveMat, 0, -0.07, 0));
    el.add(makeMesh(GEO.hand, hasPauldrons ? mats.steel : skinMat, 0, -0.15, 0));
    sh.add(el);
    torsoGrp.add(sh);
    return { shoulder: sh, elbow: el };
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Articulated Left & Right 2-segment Legs (Hip -> Knee -> Boot)
  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.072, -0.02, 0);
    hip.add(makeMesh(GEO.thigh, trouserMat, 0, -0.09, 0));
    const knee = new THREE.Group();
    knee.position.set(0, -0.175, 0);
    knee.add(makeMesh(GEO.shin, bootMat, 0, -0.08, 0));
    knee.add(makeMesh(GEO.boot, bootMat, 0, -0.165, 0.025));
    hip.add(knee);
    pelvis.add(hip);
    return { hip, knee };
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Attach weapons, shields & tools directly onto forearm/hand joints
  let bowObj = null;
  if (isWorker) {
    let tool = null;
    if (profession === 'woodcutter_unit') tool = buildAxe(mats, false);
    else if (profession === 'miner_unit' || profession === 'gold_miner_unit') tool = buildPickaxe(mats);
    else if (profession === 'builder_unit') tool = buildHammer(mats);
    else if (profession === 'farmer_unit') tool = buildScythe(mats);
    if (tool) {
      tool.position.set(0, -0.15, 0.03);
      tool.rotation.x = Math.PI * 0.42;
      rightArm.elbow.add(tool);
    }
  } else {
    if (type === 'archer' || type === 'bandit_archer') {
      bowObj = buildBow(mats);
      bowObj.position.set(0, -0.15, 0.06);
      bowObj.rotation.x = Math.PI * 0.5;
      leftArm.elbow.add(bowObj);
    } else if (type === 'raider') {
      const axe = buildAxe(mats, true);
      axe.position.set(0, -0.15, 0.04);
      axe.rotation.x = Math.PI * 0.4;
      rightArm.elbow.add(axe);
      const sh = buildShield(mats, mats.iron, mats.oak, true);
      sh.position.set(-0.045, -0.1, 0.05);
      sh.rotation.y = -Math.PI * 0.42;
      leftArm.elbow.add(sh);
    } else {
      const isRoyal = type === 'king' || type === 'royal_guard';
      const sw = buildSword(mats, isRoyal);
      sw.position.set(0, -0.15, 0.04);
      sw.rotation.x = Math.PI * 0.4;
      rightArm.elbow.add(sw);
      const sh = buildShield(mats, trimMat, type === 'king' ? mats.blue : mats.blueDark, false);
      sh.position.set(-0.045, -0.1, 0.055);
      sh.rotation.y = -Math.PI * 0.42;
      leftArm.elbow.add(sh);
    }
  }

  // Sweeping luminous melee slash arc (flashes cleanly during melee swings!)
  const slashGeo = new THREE.RingGeometry(0.32, 0.58, 12, 1, -Math.PI * 0.42, Math.PI * 0.84);
  slashGeo.rotateX(-Math.PI * 0.5);
  const slashArc = new THREE.Mesh(slashGeo, mats.slashArc);
  slashArc.position.set(0, 0.24, 0.14);
  slashArc.visible = false;
  torsoGrp.add(slashArc);

  // Carried resource bundle cradle positioned cleanly in front of arms
  const carrySlot = new THREE.Group();
  carrySlot.position.set(0, 0.12, 0.23);
  torsoGrp.add(carrySlot);

  root.userData.parts = {
    pelvis,
    torsoGrp,
    headGrp,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    capeUpper,
    capeLower,
    carrySlot,
    slashArc,
    bowObj,
    carryResource: null,
  };
  root.userData.key = isWorker ? profession : type;
  root.userData.isRanged = type === 'archer' || type === 'bandit_archer';
  root.userData.scale = scale;

  return root;
}

export function updateUnitCarryMesh(unitGroup, resource, mats) {
  const parts = unitGroup.userData.parts;
  if (!parts || parts.carryResource === resource) return;
  parts.carryResource = resource;
  while (parts.carrySlot.children.length > 0) {
    parts.carrySlot.remove(parts.carrySlot.children[0]);
  }
  if (resource) {
    parts.carrySlot.add(buildCarryBundle(mats, resource));
  }
}

function resetLimbs(p) {
  p.pelvis.position.set(0, 0.36, 0);
  p.pelvis.rotation.set(0, 0, 0);
  p.torsoGrp.rotation.set(0, 0, 0);
  p.headGrp.rotation.set(0, 0, 0);
  p.leftArm.shoulder.rotation.set(0, 0, -0.08);
  p.leftArm.elbow.rotation.set(-0.18, 0, 0);
  p.rightArm.shoulder.rotation.set(0, 0, 0.08);
  p.rightArm.elbow.rotation.set(-0.18, 0, 0);
  p.leftLeg.hip.rotation.set(0, 0, 0);
  p.leftLeg.knee.rotation.set(0, 0, 0);
  p.rightLeg.hip.rotation.set(0, 0, 0);
  p.rightLeg.knee.rotation.set(0, 0, 0);
  p.slashArc.visible = false;
  if (p.bowObj && p.bowObj.userData.nockedArrow) {
    p.bowObj.userData.nockedArrow.visible = false;
  }
}

export function animateUnitMesh3D(unitGroup, {
  action = 'idle', // 'idle' | 'walk' | 'carry_walk' | 'attack_melee' | 'attack_bow' | 'gather_chop' | 'gather_mine' | 'gather_farm' | 'work_build' | 'work_saw' | 'hurt' | 'block'
  attackRatio = 0, // 0..1 progress through active attack swing/shot
  time = 0,
  phase = 0,
}) {
  const p = unitGroup.userData.parts;
  if (!p) return;
  resetLimbs(p);

  const isMoving = action === 'walk' || action === 'carry_walk';

  if (action === 'hurt') {
    p.torsoGrp.rotation.x = -0.34;
    p.headGrp.rotation.x = -0.22;
    p.leftArm.shoulder.rotation.set(-0.6, 0, -0.35);
    p.rightArm.shoulder.rotation.set(-0.4, 0, 0.35);
    p.pelvis.position.y = 0.33;
  } else if (action === 'block') {
    p.torsoGrp.rotation.set(0.16, -0.28, 0);
    p.leftArm.shoulder.rotation.set(-1.1, 0.45, -0.15);
    p.leftArm.elbow.rotation.x = -0.85;
    p.rightArm.shoulder.rotation.set(-0.55, 0, 0.25);
    p.leftLeg.hip.rotation.x = -0.25;
    p.leftLeg.knee.rotation.x = 0.3;
    p.rightLeg.hip.rotation.x = 0.25;
    p.rightLeg.knee.rotation.x = 0.22;
    p.pelvis.position.y = 0.32;
  } else if (action === 'attack_bow') {
    const t = THREE.MathUtils.clamp(attackRatio, 0, 1);
    const draw = t < 0.65 ? t / 0.65 : Math.max(0, 1 - (t - 0.65) * 4);
    p.torsoGrp.rotation.y = -0.78;
    p.headGrp.rotation.y = 0.72;
    // Left arm straight forward aiming bow
    p.leftArm.shoulder.rotation.set(-1.55, 0.75, 0);
    p.leftArm.elbow.rotation.x = -0.05;
    // Right arm draws string back to cheek
    p.rightArm.shoulder.rotation.set(-1.45, -0.2 + draw * 0.4, 0.2);
    p.rightArm.elbow.rotation.x = -0.55 - draw * 1.1;
    p.leftLeg.hip.rotation.x = -0.18;
    p.rightLeg.hip.rotation.x = 0.2;
    if (p.bowObj && p.bowObj.userData.nockedArrow) {
      p.bowObj.userData.nockedArrow.visible = t < 0.72;
      p.bowObj.userData.nockedArrow.position.z = -draw * 0.14;
    }
  } else if (action === 'attack_melee') {
    const t = THREE.MathUtils.clamp(attackRatio, 0, 1);
    if (t < 0.32) {
      // Dramatic wind-up coil
      const k = t / 0.32;
      p.torsoGrp.rotation.set(-0.14 * k, -0.55 * k, 0);
      p.rightArm.shoulder.rotation.set(-2.35 * k, -0.2 * k, 0.45 * k);
      p.rightArm.elbow.rotation.x = -0.65 * k;
      p.leftArm.shoulder.rotation.set(-0.85 * k, 0.3 * k, -0.2);
      p.leftLeg.hip.rotation.x = -0.22 * k;
      p.rightLeg.hip.rotation.x = 0.22 * k;
    } else if (t < 0.62) {
      // Explosive diagonal cleave lunge + luminous slash arc!
      const k = (t - 0.32) / 0.3;
      const ease = 1 - Math.pow(1 - k, 3);
      p.torsoGrp.rotation.set(0.28 * ease, -0.55 + 1.25 * ease, 0);
      p.rightArm.shoulder.rotation.set(-2.35 + 2.6 * ease, -0.2 + 0.65 * ease, 0.35 - 0.6 * ease);
      p.rightArm.elbow.rotation.x = -0.2;
      p.leftArm.shoulder.rotation.set(-0.6, 0.25, -0.35);
      p.leftLeg.hip.rotation.x = -0.38 * ease;
      p.leftLeg.knee.rotation.x = 0.32 * ease;
      p.rightLeg.hip.rotation.x = 0.34 * ease;
      p.pelvis.position.set(0, 0.33, 0.09 * ease);
      p.slashArc.visible = k > 0.12 && k < 0.92;
      p.slashArc.rotation.y = -0.7 + ease * 1.4;
      p.slashArc.rotation.z = 0.28;
    } else {
      // Smooth recovery back to guard stance
      const k = (t - 0.62) / 0.38;
      p.torsoGrp.rotation.set(0.28 * (1 - k), 0.7 * (1 - k), 0);
      p.rightArm.shoulder.rotation.set(0.25 * (1 - k) - 0.35 * k, 0.4 * (1 - k), -0.15 * (1 - k));
      p.leftArm.shoulder.rotation.set(-0.6, 0.2, -0.2);
      p.pelvis.position.set(0, 0.33 + 0.03 * k, 0.09 * (1 - k));
    }
  } else if (action === 'gather_chop' || action === 'gather_mine') {
    const cyc = (time * (action === 'gather_mine' ? 1.9 : 1.7) + phase) % 1;
    // Two-handed heavy overhead raise -> powerful slam -> brief impact shudder
    const lift = cyc < 0.55 ? cyc / 0.55 : cyc < 0.74 ? 1 - (cyc - 0.55) / 0.19 : 0;
    const slam = cyc >= 0.55 && cyc < 0.78 ? Math.sin(((cyc - 0.55) / 0.23) * Math.PI) : 0;
    const ang = -0.6 - lift * 1.85 + (cyc >= 0.74 ? 0.85 : 0);
    p.rightArm.shoulder.rotation.set(ang, 0, 0.08);
    p.rightArm.elbow.rotation.x = -0.45 + lift * 0.25;
    p.leftArm.shoulder.rotation.set(ang * 0.9, 0.35, -0.15);
    p.leftArm.elbow.rotation.x = -0.55;
    p.torsoGrp.rotation.x = -0.24 * lift + 0.38 * slam + (cyc >= 0.74 ? 0.25 : 0);
    p.leftLeg.hip.rotation.x = -0.22;
    p.rightLeg.hip.rotation.x = 0.22;
    p.pelvis.position.y = 0.35 - 0.035 * slam;
  } else if (action === 'gather_farm') {
    const sweep = Math.sin(time * 4.2 + phase);
    p.torsoGrp.rotation.set(0.45 + Math.abs(sweep) * 0.08, sweep * 0.42, 0);
    p.rightArm.shoulder.rotation.set(-0.95, sweep * 0.4, 0.2);
    p.leftArm.shoulder.rotation.set(-0.85, sweep * 0.25, -0.15);
    p.pelvis.position.y = 0.31;
    p.leftLeg.hip.rotation.x = -0.3; p.leftLeg.knee.rotation.x = 0.4;
    p.rightLeg.hip.rotation.x = 0.25; p.rightLeg.knee.rotation.x = 0.25;
  } else if (action === 'work_saw') {
    const saw = Math.sin(time * 10 + phase);
    p.torsoGrp.rotation.x = 0.32 + saw * 0.1;
    p.rightArm.shoulder.rotation.set(-1.1 + saw * 0.42, 0, 0.05);
    p.rightArm.elbow.rotation.x = -0.4 - saw * 0.35;
    p.leftArm.shoulder.rotation.set(-0.95 - saw * 0.15, 0.25, -0.15);
    p.pelvis.position.y = 0.33;
  } else if (action === 'work_build') {
    const tap = Math.sin(time * 13 + phase);
    p.torsoGrp.rotation.x = 0.16 + Math.max(0, tap) * 0.12;
    p.rightArm.shoulder.rotation.set(-1.4 + tap * 0.95, 0, 0.12);
    p.rightArm.elbow.rotation.x = -0.65 + tap * 0.3;
    p.leftArm.shoulder.rotation.set(-0.65, 0.32, -0.2);
  } else if (isMoving) {
    const heavy = action === 'carry_walk';
    const spd = heavy ? 8.2 : 10.6;
    const w = time * spd + phase;
    const s = Math.sin(w);
    const c = Math.cos(w);
    const stride = heavy ? 0.44 : 0.62;

    p.leftLeg.hip.rotation.x = s * stride;
    p.leftLeg.knee.rotation.x = Math.max(0, -c) * (heavy ? 0.55 : 0.72);
    p.rightLeg.hip.rotation.x = -s * stride;
    p.rightLeg.knee.rotation.x = Math.max(0, c) * (heavy ? 0.55 : 0.72);

    p.pelvis.position.y = 0.35 + Math.abs(s) * (heavy ? 0.028 : 0.042);
    p.torsoGrp.rotation.y = -s * (heavy ? 0.06 : 0.14);
    p.torsoGrp.rotation.x = heavy ? -0.12 : 0.09;

    if (heavy) {
      // Arms bent cradling heavy resource load
      p.leftArm.shoulder.rotation.set(-1.05, 0.28, -0.1);
      p.leftArm.elbow.rotation.x = -0.82;
      p.rightArm.shoulder.rotation.set(-1.05, -0.28, 0.1);
      p.rightArm.elbow.rotation.x = -0.82;
    } else {
      p.leftArm.shoulder.rotation.set(-s * 0.48 - 0.15, 0, -0.12);
      p.leftArm.elbow.rotation.x = -0.35 - Math.max(0, -s) * 0.3;
      p.rightArm.shoulder.rotation.set(s * 0.44 - 0.15, 0, 0.12);
      p.rightArm.elbow.rotation.x = -0.35 - Math.max(0, s) * 0.3;
    }
  } else {
    // Alive breathing idle + subtle head glance
    const br = Math.sin(time * 2.1 + phase);
    p.pelvis.position.y = 0.36 + br * 0.012;
    p.torsoGrp.rotation.x = br * 0.025;
    p.headGrp.rotation.y = Math.sin(time * 0.9 + phase * 1.7) * 0.14;
    p.leftArm.shoulder.rotation.x = -0.1 + br * 0.04;
    p.rightArm.shoulder.rotation.x = -0.14 - br * 0.04;
    if (p.carryResource) {
      p.leftArm.shoulder.rotation.set(-0.98, 0.25, -0.1);
      p.leftArm.elbow.rotation.x = -0.78;
      p.rightArm.shoulder.rotation.set(-0.98, -0.25, 0.1);
      p.rightArm.elbow.rotation.x = -0.78;
    }
  }

  // Two-part cape billows naturally with stride & breeze
  if (p.capeUpper && p.capeLower) {
    const breeze = Math.sin(time * 4.4 + phase) * 0.08;
    const baseTilt = isMoving ? 0.44 : action === 'attack_melee' ? 0.35 : 0.12;
    p.capeUpper.rotation.x = baseTilt + breeze * 0.7;
    p.capeLower.rotation.x = (isMoving ? 0.22 : 0.06) + Math.sin(time * 5.2 + phase - 0.8) * 0.14;
  }
}
