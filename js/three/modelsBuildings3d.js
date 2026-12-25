// Crownhold 3D — Realistic Composite Medieval Architecture & 5-Stage Construction
// Authentic multi-part architectural silhouettes with overhanging eaves, arches, dormers,
// battered tower corbels, animated cranes/banners/flames/wheat/fountains, and chimney smoke anchors.

import * as THREE from 'three';

function addBox(parent, w, h, d, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h * 0.5, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addCyl(parent, rt, rb, h, segs, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
  m.position.set(x, y + h * 0.5, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addCone(parent, r, h, segs, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, segs), mat);
  m.position.set(x, y + h * 0.5, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addContactShadow(parent, mats, w, d) {
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.24, d * 1.24), mats.shadowDisc);
  sh.rotation.x = -Math.PI * 0.5;
  sh.position.y = 0.012;
  parent.add(sh);
  return sh;
}

// Sculpted gable roof with overhanging eaves, ridge cap, and decorative bargeboards
function addGableRoof(parent, w, h, d, mat, ridgeMat, x = 0, y = 0, z = 0, rotY = 0) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;

  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.5, 0);
  shape.lineTo(0, h);
  shape.lineTo(w * 0.5, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -d * 0.5);
  const roof = new THREE.Mesh(geo, mat);
  roof.castShadow = true;
  roof.receiveShadow = true;
  grp.add(roof);

  // Protective ridge cap running full length
  if (ridgeMat) {
    const cap = addBox(grp, 0.09, 0.065, d + 0.06, ridgeMat, 0, h - 0.01, 0);
    cap.castShadow = true;
    // Bargeboard fascia trims on front & back gables
    const slopeLen = Math.hypot(w * 0.5, h) + 0.04;
    const slopeAng = Math.atan2(h, w * 0.5);
    for (const fz of [-d * 0.5 - 0.015, d * 0.5 + 0.015]) {
      for (const side of [-1, 1]) {
        const board = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.055, 0.04), ridgeMat);
        board.position.set(side * w * 0.25, h * 0.5, fz);
        board.rotation.z = -side * slopeAng;
        board.castShadow = true;
        grp.add(board);
      }
    }
  }

  parent.add(grp);
  return grp;
}

// Recessed arched medieval stone doorway with timber double doors & iron straps
function addArchedDoor(parent, mats, x, y, z, w = 0.26, h = 0.42, rotY = 0) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;
  // Stone arch surround
  const archW = w + 0.1;
  const archH = h - w * 0.4;
  const frameShape = new THREE.Shape();
  frameShape.moveTo(-archW * 0.5, 0);
  frameShape.lineTo(-archW * 0.5, archH);
  frameShape.absarc(0, archH, archW * 0.5, Math.PI, 0, true);
  frameShape.lineTo(archW * 0.5, 0);
  frameShape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-w * 0.5, 0);
  hole.lineTo(-w * 0.5, archH);
  hole.absarc(0, archH, w * 0.5, Math.PI, 0, true);
  hole.lineTo(w * 0.5, 0);
  hole.closePath();
  frameShape.holes.push(hole);

  const frameGeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 });
  const frame = new THREE.Mesh(frameGeo, mats.stoneLight);
  frame.castShadow = true;
  grp.add(frame);

  // Recessed oak door panel
  const doorShape = new THREE.Shape();
  doorShape.moveTo(-w * 0.5, 0);
  doorShape.lineTo(-w * 0.5, archH);
  doorShape.absarc(0, archH, w * 0.5, Math.PI, 0, true);
  doorShape.lineTo(w * 0.5, 0);
  doorShape.closePath();
  const door = new THREE.Mesh(new THREE.ExtrudeGeometry(doorShape, { depth: 0.04, bevelEnabled: false }), mats.oak);
  door.position.z = 0.01;
  grp.add(door);

  // Iron hinge straps & handle
  addBox(grp, w * 0.9, 0.025, 0.02, mats.iron, 0, h * 0.28, 0.055, false);
  addBox(grp, w * 0.9, 0.025, 0.02, mats.iron, 0, h * 0.62, 0.055, false);
  addBox(grp, 0.03, 0.045, 0.025, mats.gold, w * 0.24, h * 0.42, 0.06, false);

  parent.add(grp);
  return grp;
}

// Detailed leaded casement window with sill, frame, cross-mullion, and optional shutters
function addWindow(parent, mats, x, y, z, w = 0.14, h = 0.17, rotY = 0, warm = true, shutters = false) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;
  addBox(grp, w + 0.04, 0.028, 0.06, mats.stoneLight, 0, -h * 0.5 - 0.018, 0.02, false);
  addBox(grp, w + 0.03, h + 0.03, 0.025, mats.oak, 0, -h * 0.5 - 0.015, 0, false);
  addBox(grp, w, h, 0.03, warm ? mats.windowWarm : mats.windowDark, 0, -h * 0.5, 0.008, false);
  addBox(grp, w, 0.018, 0.036, mats.oak, 0, -0.009, 0.012, false);
  addBox(grp, 0.018, h, 0.036, mats.oak, 0, -h * 0.5, 0.012, false);
  if (shutters) {
    addBox(grp, w * 0.42, h, 0.02, mats.blueDark, -w * 0.72, -h * 0.5, 0.02, false);
    addBox(grp, w * 0.42, h, 0.02, mats.blueDark, w * 0.72, -h * 0.5, 0.02, false);
  }
  parent.add(grp);
  return grp;
}

// Sculpted fluttering cloth banner (vertex-rippled in renderer)
function addBanner(parent, mats, x, y, z, poleH = 0.78, isKeep = false, flagsList = null, mat = null) {
  addCyl(parent, 0.024, 0.032, poleH, 8, mats.oak, x, y, z);
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), mats.gold);
  finial.position.set(x, y + poleH + 0.035, z);
  parent.add(finial);
  const fw = isKeep ? 0.56 : 0.36;
  const fh = isKeep ? 0.3 : 0.21;
  const flagGeo = new THREE.PlaneGeometry(fw, fh, 6, 2);
  flagGeo.translate(fw * 0.5, 0, 0);
  // Store rest positions for real vertex cloth ripple
  const rest = new Float32Array(flagGeo.attributes.position.array);
  flagGeo.userData.restPos = rest;
  flagGeo.userData.width = fw;

  const flag = new THREE.Mesh(flagGeo, mat || mats.blue);
  flag.position.set(x, y + poleH - fh * 0.54, z);
  flag.castShadow = true;
  parent.add(flag);

  // Gold royal heraldic stripe along cloth
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(fw * 0.85, fh * 0.18), mats.gold);
  stripe.position.set(fw * 0.44, 0, 0.005);
  flag.add(stripe);
  const stripeBack = stripe.clone();
  stripeBack.position.z = -0.005;
  flag.add(stripeBack);

  if (flagsList) flagsList.push(flag);
  return flag;
}

// Wrought-iron brazier / wall torch with warm core & flickering flame tongue
function addBrazier(parent, mats, x, y, z, flamesList = null, pedestal = true) {
  if (pedestal) {
    addCyl(parent, 0.075, 0.05, 0.16, 8, mats.iron, x, y, z, true);
    addCyl(parent, 0.095, 0.065, 0.05, 8, mats.iron, x, y + 0.14, z, false);
  }
  const baseY = y + (pedestal ? 0.18 : 0.08);
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.2, 7), mats.flameOuter);
  outer.position.set(x, baseY + 0.08, z);
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.12, 6), mats.flameCore);
  core.position.set(x, baseY + 0.055, z);
  parent.add(outer, core);
  if (flamesList) flamesList.push({ outer, core, baseY: baseY + 0.08, seed: x * 13.7 + z * 9.3 });
}

function addCrenellations(parent, mat, cx, y, cz, w, d, merlonW = 0.18, merlonH = 0.18, thick = 0.14) {
  const stepX = Math.max(merlonW * 1.9, w / Math.max(2, Math.round(w / (merlonW * 2))));
  for (let x = -w * 0.5 + merlonW * 0.5; x <= w * 0.5 - merlonW * 0.4; x += stepX) {
    addBox(parent, merlonW, merlonH, thick, mat, cx + x, y, cz - d * 0.5 + thick * 0.5);
    addBox(parent, merlonW * 1.08, 0.035, thick + 0.03, mat, cx + x, y + merlonH, cz - d * 0.5 + thick * 0.5);
    addBox(parent, merlonW, merlonH, thick, mat, cx + x, y, cz + d * 0.5 - thick * 0.5);
    addBox(parent, merlonW * 1.08, 0.035, thick + 0.03, mat, cx + x, y + merlonH, cz + d * 0.5 - thick * 0.5);
  }
  const stepZ = Math.max(merlonW * 1.9, d / Math.max(2, Math.round(d / (merlonW * 2))));
  for (let z = -d * 0.5 + merlonW * 0.5; z <= d * 0.5 - merlonW * 0.4; z += stepZ) {
    addBox(parent, thick, merlonH, merlonW, mat, cx - w * 0.5 + thick * 0.5, y, cz + z);
    addBox(parent, thick + 0.03, 0.035, merlonW * 1.08, mat, cx - w * 0.5 + thick * 0.5, y + merlonH, cz + z);
    addBox(parent, thick, merlonH, merlonW, mat, cx + w * 0.5 - thick * 0.5, y, cz + z);
    addBox(parent, thick + 0.03, 0.035, merlonW * 1.08, mat, cx + w * 0.5 - thick * 0.5, y + merlonH, cz + z);
  }
}

function addBarrel(parent, mats, x, y, z, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.0),
    new THREE.Vector2(0.135, 0.14),
    new THREE.Vector2(0.11, 0.28),
    new THREE.Vector2(0.0, 0.28),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 10), mats.oak);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // Iron barrel hoops
  for (const hy of [0.06, 0.22]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.123, 0.01, 5, 10), mats.iron);
    hoop.rotation.x = Math.PI * 0.5;
    hoop.position.y = hy;
    g.add(hoop);
  }
  parent.add(g);
}

// ---------- 12 HERO MEDIEVAL BUILDINGS ----------

function buildKeep(mats, animRefs) {
  const g = new THREE.Group();
  addContactShadow(g, mats, 3.1, 3.1);

  // Splayed talus stone foundation plinth
  addBox(g, 2.94, 0.22, 2.94, mats.stoneDark, 0, 0, 0);
  addBox(g, 2.74, 0.22, 2.74, mats.stone, 0, 0.22, 0);

  // Outer curtain wall & paved courtyard floor
  addBox(g, 2.48, 0.88, 2.48, mats.stone, 0, 0.44, 0);
  addBox(g, 2.26, 0.06, 2.26, mats.stoneLight, 0, 1.28, 0);
  addCrenellations(g, mats.stoneLight, 0, 1.32, 0, 2.58, 2.58, 0.22, 0.2, 0.17);

  // Grand arched Gatehouse with raised portcullis & drawbridge ramp (+Z south face)
  addBox(g, 1.12, 1.34, 0.36, mats.stone, 0, 0.22, 1.26);
  addBox(g, 1.18, 0.1, 0.42, mats.stoneLight, 0, 1.54, 1.26);
  addArchedDoor(g, mats, 0, 0.22, 1.4, 0.54, 0.82, 0);
  // Iron portcullis bars across arch top
  for (let bx = -0.2; bx <= 0.2; bx += 0.1) {
    addCyl(g, 0.015, 0.015, 0.3, 5, mats.iron, bx, 0.68, 1.44, false);
  }
  // Timber drawbridge apron ramp
  const bridge = addBox(g, 0.72, 0.07, 0.55, mats.plank, 0, 0.12, 1.66);
  bridge.rotation.x = 0.22;
  addBrazier(g, mats, -0.46, 0.82, 1.48, animRefs.flames);
  addBrazier(g, mats, 0.46, 0.82, 1.48, animRefs.flames);

  // Great Hall Citadel Keep Tower with stone buttresses
  addBox(g, 1.56, 1.68, 1.56, mats.stone, 0, 0.92, -0.1);
  // Corner stone quoins / pilaster buttresses
  for (const sx of [-0.78, 0.78]) {
    for (const sz of [-0.88, 0.68]) {
      addBox(g, 0.2, 1.72, 0.2, mats.stoneLight, sx, 0.92, sz);
    }
  }
  addBox(g, 1.68, 0.12, 1.68, mats.stoneLight, 0, 2.52, -0.1);
  // Overhanging timber machicolation gallery molding
  addBox(g, 1.6, 0.08, 1.6, mats.oak, 0, 2.44, -0.1);
  addGableRoof(g, 1.82, 0.86, 1.82, mats.roofClay, mats.gold, 0, 2.64, -0.1);

  // Dormer side gable window on Keep roof
  addBox(g, 0.34, 0.32, 0.38, mats.plasterCream, 0.62, 2.7, -0.1);
  addGableRoof(g, 0.42, 0.2, 0.44, mats.roofClay, mats.oak, 0.62, 3.02, -0.1, Math.PI * 0.5);
  addWindow(g, mats, 0.81, 2.86, -0.1, 0.14, 0.18, Math.PI * 0.5, true, false);

  // Stained rose window facing front
  const roseRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 6, 16), mats.stoneLight);
  roseRing.position.set(0, 2.18, 0.69);
  g.add(roseRing);
  const roseGlass = new THREE.Mesh(new THREE.CircleGeometry(0.16, 14), mats.windowWarm);
  roseGlass.position.set(0, 2.18, 0.685);
  g.add(roseGlass);

  // Tall glowing hall windows around all 4 facades
  for (const sx of [-0.46, 0.46]) {
    addWindow(g, mats, sx, 1.72, 0.69, 0.17, 0.34, 0, true, false);
    addWindow(g, mats, sx, 1.72, -0.89, 0.17, 0.34, Math.PI, true, false);
  }
  for (const sz of [-0.46, 0.26]) {
    addWindow(g, mats, -0.79, 1.72, sz, 0.17, 0.34, -Math.PI * 0.5, true, false);
    addWindow(g, mats, 0.79, 1.72, sz, 0.17, 0.34, Math.PI * 0.5, true, false);
  }

  // 4 Sculpted Battered Round Corner Turrets (LatheGeometry flared corbels!)
  const turretProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.41, 0.0),
    new THREE.Vector2(0.36, 0.38),
    new THREE.Vector2(0.33, 1.56),
    new THREE.Vector2(0.41, 1.78),
    new THREE.Vector2(0.42, 1.98),
    new THREE.Vector2(0.35, 1.98),
    new THREE.Vector2(0.0, 1.98),
  ];
  const turretGeo = new THREE.LatheGeometry(turretProfile, 14);
  const corners = [[-1.18, -1.18], [1.18, -1.18], [-1.18, 1.18], [1.18, 1.18]];
  for (const [cx, cz] of corners) {
    const tMesh = new THREE.Mesh(turretGeo, mats.stone);
    tMesh.position.set(cx, 0.18, cz);
    tMesh.castShadow = true;
    tMesh.receiveShadow = true;
    g.add(tMesh);

    // Conical terracotta roof + copper drip collar + golden orb spire
    addCone(g, 0.49, 0.74, 14, mats.roofClay, cx, 2.16, cz);
    addCyl(g, 0.02, 0.03, 0.24, 6, mats.gold, cx, 2.86, cz);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mats.gold);
    orb.position.set(cx, 2.9, cz);
    g.add(orb);
  }

  // Chimney stack + smoke anchor
  addBox(g, 0.24, 0.76, 0.24, mats.brick, -0.48, 2.6, -0.45);
  addCyl(g, 0.075, 0.09, 0.14, 8, mats.stoneDark, -0.48, 3.36, -0.45);
  animRefs.chimneys.push(new THREE.Vector3(-0.48, 3.54, -0.45));

  // Hero fluttering royal banner + courtyard pennants
  addBanner(g, mats, 0, 3.5, -0.1, 0.96, true, animRefs.flags, mats.blue);
  addBanner(g, mats, -1.18, 2.96, -1.18, 0.45, false, animRefs.flags, mats.blue);
  addBanner(g, mats, 1.18, 2.96, -1.18, 0.45, false, animRefs.flags, mats.blue);
  return g;
}

function buildHouse(mats, animRefs, variant = 0) {
  const g = new THREE.Group();
  addContactShadow(g, mats, 1.05, 1.05);

  const plasterMats = [mats.plasterCream, mats.plasterOchre, mats.plasterStone];
  const roofMats = [mats.roofClay, mats.roofThatch, mats.roofSlate];
  const pMat = plasterMats[variant % 3];
  const rMat = roofMats[variant % 3];

  const baseW = variant === 1 ? 0.76 : 0.72;
  const baseD = variant === 2 ? 0.76 : 0.68;
  const groundH = variant === 2 ? 0.34 : 0.3;

  // Cobble stone plinth + front entry step
  addBox(g, 0.9, 0.11, 0.88, mats.stoneDark, 0, 0, 0);
  addBox(g, 0.28, 0.06, 0.14, mats.stoneLight, 0, 0.06, baseD * 0.5 + 0.06);

  // Ground floor walls
  addBox(g, baseW, groundH, baseD, variant === 2 ? mats.stone : pMat, 0, 0.11, 0);

  // Overhanging jettied Tudor second floor (subtle authenticmedieval silhouette!)
  const jetW = variant === 0 ? baseW + 0.1 : baseW + 0.06;
  const jetD = variant === 0 ? baseD + 0.08 : baseD + 0.04;
  const upperH = variant === 2 ? 0.38 : 0.3;
  addBox(g, jetW, upperH, jetD, pMat, 0, 0.11 + groundH, 0);

  // Exposed oak jetty brackets & corner beams
  for (const sx of [-jetW * 0.5, jetW * 0.5]) {
    for (const sz of [-jetD * 0.5, jetD * 0.5]) {
      addBox(g, 0.055, upperH + 0.02, 0.055, mats.oak, sx, 0.11 + groundH, sz);
    }
  }
  addBox(g, jetW + 0.02, 0.045, jetD + 0.02, mats.oak, 0, 0.09 + groundH, 0);

  // Pitched gabled roof with bargeboards & ridge cap
  const rotY = variant === 1 ? Math.PI * 0.5 : 0;
  addGableRoof(
    g,
    (rotY ? jetD : jetW) + 0.2,
    variant === 1 ? 0.48 : 0.44,
    (rotY ? jetW : jetD) + 0.2,
    rMat,
    mats.oak,
    0,
    0.11 + groundH + upperH,
    0,
    rotY
  );

  // Recessed arched door & shuttered leaded windows
  addArchedDoor(g, mats, 0, 0.11, baseD * 0.5, 0.19, 0.28, 0);
  addWindow(g, mats, -0.22, 0.11 + groundH + upperH * 0.5, jetD * 0.5 + 0.01, 0.13, 0.14, 0, true, variant !== 1);
  addWindow(g, mats, 0.22, 0.11 + groundH + upperH * 0.5, jetD * 0.5 + 0.01, 0.13, 0.14, 0, true, variant !== 1);
  addWindow(g, mats, 0, 0.11 + groundH + upperH * 0.5, -jetD * 0.5 - 0.01, 0.13, 0.14, Math.PI, true, false);

  // Flower box beneath front window
  addBox(g, 0.18, 0.045, 0.06, mats.wood, -0.22, 0.11 + groundH + upperH * 0.5 - 0.1, jetD * 0.5 + 0.045, false);
  const f1 = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 5), mats.moss);
  f1.position.set(-0.22, 0.11 + groundH + upperH * 0.5 - 0.05, jetD * 0.5 + 0.05);
  g.add(f1);

  // Brick chimney + clay pot + smoke anchor
  const cx = baseW * 0.3;
  const cz = -baseD * 0.22;
  const topY = 0.11 + groundH + upperH + 0.45;
  addBox(g, 0.15, 0.55, 0.15, mats.brick, cx, topY - 0.42, cz);
  addBox(g, 0.19, 0.04, 0.19, mats.stoneLight, cx, topY + 0.13, cz);
  addCyl(g, 0.045, 0.055, 0.09, 7, mats.brick, cx, topY + 0.17, cz);
  animRefs.chimneys.push(new THREE.Vector3(cx, topY + 0.28, cz));

  // Cozy side barrel prop
  addBarrel(g, mats, -baseW * 0.5 - 0.08, 0.11, 0.16, 0.7);
  return g;
}

function buildWoodcutter(mats, animRefs) {
  const g = new THREE.Group();
  addContactShadow(g, mats, 2.0, 2.0);
  addBox(g, 1.9, 0.06, 1.9, mats.soil, 0, 0, 0, false);

  // Log-cabin chalet with notched corner logs
  addBox(g, 1.02, 0.6, 0.9, mats.wood, -0.34, 0.06, -0.34);
  for (let ly = 0.12; ly < 0.62; ly += 0.14) {
    addCyl(g, 0.055, 0.055, 1.14, 7, mats.trunk, -0.34, ly, 0.12).rotation.z = Math.PI * 0.5;
    addCyl(g, 0.055, 0.055, 1.14, 7, mats.trunk, -0.34, ly, -0.8).rotation.z = Math.PI * 0.5;
  }
  addGableRoof(g, 1.24, 0.46, 1.14, mats.roofThatch, mats.oak, -0.34, 0.66, -0.34);
  addArchedDoor(g, mats, -0.34, 0.06, 0.12, 0.24, 0.36, 0);
  addWindow(g, mats, -0.66, 0.38, 0.12, 0.14, 0.14, 0, true, false);
  // Chimney + smoke
  addBox(g, 0.16, 0.48, 0.16, mats.stone, -0.68, 0.72, -0.58);
  animRefs.chimneys.push(new THREE.Vector3(-0.68, 1.26, -0.58));

  // Open covered sawing lean-to shed
  for (const [px, pz] of [[0.34, -0.76], [0.84, -0.76], [0.34, -0.02], [0.84, -0.02]]) {
    addBox(g, 0.07, 0.62, 0.07, mats.oak, px, 0.06, pz);
  }
  const leanRoof = addBox(g, 0.76, 0.07, 0.94, mats.roofClay, 0.6, 0.68, -0.39);
  leanRoof.rotation.z = -0.18;

  // Pyramid of debarked timber logs with bright cut heartwood ends
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3 - row; i++) {
      const ly = 0.14 + row * 0.14;
      const lz = 0.38 + (i - (2 - row) * 0.5) * 0.18;
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.086, 0.64, 9), mats.trunk);
      log.rotation.z = Math.PI * 0.5;
      log.position.set(0.42, ly, lz);
      log.castShadow = true;
      g.add(log);
      for (const side of [-0.325, 0.325]) {
        const end = new THREE.Mesh(new THREE.CircleGeometry(0.078, 9), mats.heartwood);
        end.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        end.position.set(0.42 + side, ly, lz);
        g.add(end);
      }
    }
  }

  // Chopping stump with realistic embedded felling axe
  addCyl(g, 0.16, 0.21, 0.24, 10, mats.trunk, -0.38, 0.06, 0.56);
  const topHeart = new THREE.Mesh(new THREE.CircleGeometry(0.15, 10), mats.heartwood);
  topHeart.rotation.x = -Math.PI * 0.5;
  topHeart.position.set(-0.38, 0.305, 0.56);
  g.add(topHeart);
  const axeGrp = new THREE.Group();
  axeGrp.position.set(-0.38, 0.3, 0.56);
  axeGrp.rotation.z = 0.38;
  addCyl(axeGrp, 0.016, 0.02, 0.38, 6, mats.plank, 0, 0, 0);
  addBox(axeGrp, 0.15, 0.09, 0.025, mats.steel, -0.04, 0.02, 0);
  g.add(axeGrp);

  return g;
}

function buildQuarry(mats, animRefs) {
  const g = new THREE.Group();
  addContactShadow(g, mats, 2.0, 2.0);
  addBox(g, 1.92, 0.08, 1.92, mats.stoneDark, 0, 0, 0, false);

  // Rotating timber jib crane derrick
  addBox(g, 0.34, 0.16, 0.34, mats.stoneLight, -0.22, 0.08, -0.18);
  const cranePivot = new THREE.Group();
  cranePivot.position.set(-0.22, 0.24, -0.18);
  addBox(cranePivot, 0.14, 1.38, 0.14, mats.oak, 0, 0, 0);
  const boom = addBox(cranePivot, 1.24, 0.1, 0.1, mats.wood, 0.42, 1.18, 0);
  boom.rotation.z = 0.28;
  const brace = addBox(cranePivot, 0.62, 0.08, 0.08, mats.oak, 0.24, 0.82, 0);
  brace.rotation.z = 0.72;
  // Cable & suspended cut ashlar stone block
  addCyl(cranePivot, 0.014, 0.014, 0.62, 6, mats.iron, 0.82, 0.78, 0);
  addBox(cranePivot, 0.32, 0.26, 0.28, mats.stoneLight, 0.82, 0.52, 0);
  addBox(cranePivot, 0.34, 0.04, 0.3, mats.iron, 0.82, 0.64, 0);
  g.add(cranePivot);
  animRefs.swivels.push({ obj: cranePivot, baseY: 0, amp: 0.42, speed: 0.45 });

  // Dressed ashlar masonry pallets
  addBox(g, 0.46, 0.05, 0.42, mats.plank, -0.56, 0.08, 0.48);
  addBox(g, 0.4, 0.24, 0.34, mats.stone, -0.56, 0.13, 0.48);
  addBox(g, 0.38, 0.22, 0.32, mats.stoneLight, -0.1, 0.08, 0.52);
  addBox(g, 0.34, 0.22, 0.3, mats.stoneLight, -0.34, 0.36, 0.5);

  // Mason's tool shed with slate roof
  addBox(g, 0.68, 0.5, 0.6, mats.wood, -0.52, 0.08, -0.55);
  addGableRoof(g, 0.82, 0.3, 0.72, mats.roofSlate, mats.iron, -0.52, 0.58, -0.55);
  addArchedDoor(g, mats, -0.52, 0.08, -0.25, 0.22, 0.34, 0);

  // Stepped terraced quarry rock cliff outcrop
  const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), mats.rock);
  cliff.position.set(0.56, 0.3, 0.48);
  cliff.scale.set(1.18, 0.82, 1.0);
  cliff.castShadow = true;
  cliff.receiveShadow = true;
  g.add(cliff);

  addBarrel(g, mats, 0.08, 0.08, -0.66, 0.85);
  return g;
}

function buildGoldMine(mats, animRefs) {
  const g = new THREE.Group();
  addContactShadow(g, mats, 2.0, 2.0);
  addBox(g, 1.92, 0.08, 1.92, mats.stoneDark, 0, 0, 0, false);

  // Layered craggy rocky hillside
  const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.86, 1), mats.rockDark);
  mound.position.set(0, 0.48, -0.28);
  mound.scale.set(1.22, 0.94, 0.86);
  mound.castShadow = true;
  mound.receiveShadow = true;
  g.add(mound);
  const subRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.54, 1), mats.rock);
  subRock.position.set(-0.56, 0.32, -0.18);
  subRock.castShadow = true;
  g.add(subRock);
  const rightCrag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 1), mats.rock);
  rightCrag.position.set(0.58, 0.28, -0.12);
  rightCrag.castShadow = true;
  g.add(rightCrag);

  // Sparkling gold crystal seams protruding from rock strata
  for (const [gx, gy, gz, sc] of [[0.58, 0.62, -0.02, 0.12], [-0.46, 0.72, -0.1, 0.11], [0.22, 0.94, -0.16, 0.13], [-0.66, 0.36, 0.16, 0.1], [0.42, 0.36, 0.2, 0.09]]) {
    const vein = new THREE.Mesh(new THREE.OctahedronGeometry(sc, 0), mats.goldOre);
    vein.position.set(gx, gy, gz);
    vein.rotation.set(gx * 4, gz * 3, 0.4);
    vein.scale.set(1.2, 0.75, 0.9);
    g.add(vein);
  }

  // Heavy timber-framed adit tunnel portal + dark shaft recess
  addBox(g, 0.15, 0.76, 0.28, mats.oak, -0.35, 0.08, 0.28);
  addBox(g, 0.15, 0.76, 0.28, mats.oak, 0.35, 0.08, 0.28);
  addBox(g, 0.94, 0.15, 0.3, mats.oak, 0, 0.78, 0.28);
  addBox(g, 0.58, 0.7, 0.28, mats.windowDark, 0, 0.08, 0.2, false);
  // Flickering hanging oil lantern at portal entrance
  addBrazier(g, mats, 0.44, 0.62, 0.44, animRefs.flames, false);

  // Narrow-gauge steel rails on timber sleepers
  addBox(g, 0.04, 0.03, 0.92, mats.steel, -0.18, 0.08, 0.58, false);
  addBox(g, 0.04, 0.03, 0.92, mats.steel, 0.18, 0.08, 0.58, false);
  for (let tz = 0.2; tz <= 0.92; tz += 0.17) {
    addBox(g, 0.54, 0.025, 0.06, mats.oak, 0, 0.08, tz, false);
  }

  // Wheeled iron-banded minecart heaped with gleaming gold nuggets (gently rolls!)
  const cart = new THREE.Group();
  cart.position.set(0, 0.14, 0.64);
  addBox(cart, 0.44, 0.24, 0.52, mats.wood, 0, 0.04, 0);
  addBox(cart, 0.47, 0.04, 0.55, mats.iron, 0, 0.25, 0);
  for (const wx of [-0.19, 0.19]) {
    for (const wz of [-0.16, 0.16]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 10), mats.iron);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(wx, 0.02, wz);
      cart.add(wheel);
    }
  }
  for (const [nx, nz, sc] of [[-0.08, -0.06, 0.09], [0.09, 0.0, 0.1], [0, 0.1, 0.085], [-0.05, 0.05, 0.08]]) {
    const nug = new THREE.Mesh(new THREE.OctahedronGeometry(sc, 0), mats.goldOre);
    nug.position.set(nx, 0.31, nz);
    cart.add(nug);
  }
  g.add(cart);
  animRefs.carts.push({ obj: cart, baseZ: 0.64, amp: 0.12, speed: 0.9 });

  return g;
}

function buildFarm(mats, animRefs) {
  const g = new THREE.Group();
  addContactShadow(g, mats, 2.0, 2.0);
  addBox(g, 1.92, 0.06, 1.92, mats.soil, 0, 0, 0, false);

  // Swaying rows of golden wheat sheaves
  const wheatField = new THREE.Group();
  for (let z = 0.08; z <= 0.78; z += 0.21) {
    addBox(wheatField, 1.64, 0.07, 0.14, mats.soil, 0, 0.04, z, false);
    const stalk = addBox(wheatField, 1.58, 0.22, 0.11, mats.wheat, 0, 0.08, z);
    stalk.castShadow = true;
  }
  for (let x = 0.24; x <= 0.76; x += 0.22) {
    addBox(wheatField, 0.12, 0.22, 0.7, mats.wheat, x, 0.08, -0.44);
  }
  g.add(wheatField);
  animRefs.crops.push(wheatField);

  // Warm stone-and-thatch farmhouse cottage
  addBox(g, 0.88, 0.5, 0.76, mats.plasterCream, -0.44, 0.06, -0.46);
  addGableRoof(g, 1.04, 0.42, 0.92, mats.roofThatch, mats.oak, -0.44, 0.56, -0.46);
  addArchedDoor(g, mats, -0.44, 0.06, -0.08, 0.2, 0.3, 0);
  addWindow(g, mats, -0.7, 0.34, -0.08, 0.14, 0.14, 0, true, false);
  addBox(g, 0.14, 0.44, 0.14, mats.brick, -0.74, 0.62, -0.62);
  animRefs.chimneys.push(new THREE.Vector3(-0.74, 1.12, -0.62));

  // Scarecrow in wheat field
  addCyl(g, 0.02, 0.02, 0.52, 5, mats.oak, 0.48, 0.06, 0.46);
  addBox(g, 0.38, 0.04, 0.04, mats.oak, 0.48, 0.36, 0.46);
  addBox(g, 0.14, 0.16, 0.08, mats.blueDark, 0.48, 0.24, 0.46);
  addCyl(g, 0.14, 0.16, 0.025, 8, mats.wheat, 0.48, 0.46, 0.46);
  const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 6), mats.burlap);
  sHead.position.set(0.48, 0.43, 0.46);
  g.add(sHead);

  // Fence posts & rails
  for (let x = -0.86; x <= 0.86; x += 0.43) {
    addBox(g, 0.06, 0.24, 0.06, mats.oak, x, 0.06, 0.9);
  }
  addBox(g, 1.78, 0.04, 0.04, mats.plank, 0, 0.18, 0.9);
  // Rolled hay bales
  for (const [bx, bz] of [[0.5, -0.02], [0.72, -0.02]]) {
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 10), mats.wheat);
    bale.rotation.z = Math.PI * 0.5;
    bale.position.set(bx, 0.18, bz);
    bale.castShadow = true;
    g.add(bale);
  }
  return g;
}

function buildStockpile(mats) {
  const g = new THREE.Group();
  addContactShadow(g, mats, 2.0, 2.0);
  addBox(g, 1.92, 0.12, 1.92, mats.stoneDark, 0, 0, 0);
  addBox(g, 1.74, 0.06, 1.74, mats.plank, 0, 0.12, 0);

  // Timber-framed blue-striped shelter canopy
  for (const [px, pz] of [[-0.8, -0.8], [0.06, -0.8], [-0.8, 0.06], [0.06, 0.06]]) {
    addBox(g, 0.085, 0.74, 0.085, mats.oak, px, 0.18, pz);
  }
  addGableRoof(g, 1.08, 0.28, 1.06, mats.stripeBlue, mats.oak, -0.37, 0.92, -0.37);

  // Stacked timber log pyramid
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 3 - r; i++) {
      const ly = 0.26 + r * 0.14;
      const lz = -0.44 + (i - (2 - r) * 0.5) * 0.18;
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.64, 9), mats.trunk);
      log.rotation.z = Math.PI * 0.5;
      log.position.set(0.42, ly, lz);
      log.castShadow = true;
      g.add(log);
      const end = new THREE.Mesh(new THREE.CircleGeometry(0.075, 9), mats.heartwood);
      end.rotation.y = Math.PI * 0.5;
      end.position.set(0.745, ly, lz);
      g.add(end);
    }
  }
  // Pallet of cut limestone blocks + iron-bound crates + barrels
  addBox(g, 0.36, 0.24, 0.34, mats.stoneLight, 0.42, 0.18, 0.36);
  addBox(g, 0.34, 0.22, 0.32, mats.stone, 0.42, 0.42, 0.36);
  addBox(g, 0.34, 0.32, 0.34, mats.wood, -0.44, 0.18, 0.44);
  addBox(g, 0.36, 0.04, 0.36, mats.iron, -0.44, 0.32, 0.44);
  addBox(g, 0.28, 0.26, 0.28, mats.plank, -0.08, 0.18, 0.54);
  addBarrel(g, mats, -0.42, 0.18, -0.36, 1.0);
  addBarrel(g, mats, -0.18, 0.18, -0.32, 0.9);
  return g;
}

function buildGranary(mats, animRefs) {
  const g = new THREE.Group();
  addContactShadow(g, mats, 2.0, 2.0);
  addBox(g, 1.9, 0.14, 1.9, mats.stoneDark, 0, 0, 0);

  // Elevated ribbed cylindrical stone silo with hoarding & hoist boom
  addCyl(g, 0.52, 0.57, 1.18, 14, mats.stone, -0.32, 0.14, -0.22);
  addCyl(g, 0.59, 0.53, 0.14, 14, mats.oak, -0.32, 1.24, -0.22);
  addCone(g, 0.66, 0.56, 14, mats.roofThatch, -0.32, 1.38, -0.22);
  addCyl(g, 0.025, 0.035, 0.18, 6, mats.copper, -0.32, 1.94, -0.22);
  // Loading hoist arm extending from silo roof
  addBox(g, 0.06, 0.06, 0.52, mats.oak, -0.32, 1.32, 0.42);
  addCyl(g, 0.012, 0.012, 0.52, 5, mats.iron, -0.32, 0.8, 0.64);

  // Timber weighing hall annex
  addBox(g, 0.9, 0.64, 0.88, mats.plasterOchre, 0.42, 0.14, 0.22);
  addGableRoof(g, 1.04, 0.38, 1.0, mats.roofClay, mats.oak, 0.42, 0.78, 0.22);
  addArchedDoor(g, mats, 0.42, 0.14, 0.66, 0.26, 0.38, 0);
  addWindow(g, mats, 0.87, 0.46, 0.22, 0.16, 0.16, Math.PI * 0.5, true, false);

  // Tied plump burlap grain sacks
  for (const [sx, sz] of [[-0.22, 0.56], [-0.48, 0.52], [-0.34, 0.4]]) {
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.14, 9, 7), mats.burlap);
    sack.scale.set(0.95, 1.05, 0.92);
    sack.position.set(sx, 0.26, sz);
    sack.castShadow = true;
    g.add(sack);
  }
  addBanner(g, mats, 0.78, 0.78, -0.18, 0.68, false, animRefs.flags, mats.stripeGold);
  return g;
}

function buildMarket(mats, animRefs) {
  const g = new THREE.Group();
  addContactShadow(g, mats, 2.0, 2.0);
  addBox(g, 1.94, 0.08, 1.94, mats.stoneLight, 0, 0, 0, false);

  // Central ornamental stone plaza fountain
  addCyl(g, 0.32, 0.35, 0.16, 12, mats.stone, 0.32, 0.08, 0.34);
  const fWater = new THREE.Mesh(new THREE.CircleGeometry(0.26, 12), mats.water);
  fWater.rotation.x = -Math.PI * 0.5;
  fWater.position.set(0.32, 0.245, 0.34);
  g.add(fWater);
  addCyl(g, 0.05, 0.07, 0.28, 8, mats.stoneLight, 0.32, 0.14, 0.34);
  const fSpout = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mats.water);
  fSpout.position.set(0.32, 0.43, 0.34);
  g.add(fSpout);
  animRefs.fountains.push(fSpout);

  // 3 colorful striped merchant stalls
  const stalls = [
    { x: -0.46, z: -0.46, cloth: mats.stripeBlue, rotY: 0 },
    { x: 0.48, z: -0.44, cloth: mats.stripeRed, rotY: -0.18 },
    { x: -0.4, z: 0.48, cloth: mats.stripeGold, rotY: Math.PI * 0.5 },
  ];
  for (const s of stalls) {
    const sg = new THREE.Group();
    sg.position.set(s.x, 0.08, s.z);
    sg.rotation.y = s.rotY;
    addBox(sg, 0.74, 0.34, 0.44, mats.wood, 0, 0, 0);
    for (const dx of [-0.33, 0.33]) {
      addBox(sg, 0.05, 0.72, 0.05, mats.oak, dx, 0, -0.19);
      addBox(sg, 0.05, 0.62, 0.05, mats.oak, dx, 0, 0.19);
    }
    const awning = addBox(sg, 0.84, 0.06, 0.6, s.cloth, 0, 0.68, 0);
    awning.rotation.x = 0.22;
    // Wares: wheat basket, copper pots, rolled cloth
    addBox(sg, 0.17, 0.11, 0.16, mats.wheat, -0.18, 0.34, 0);
    addCyl(sg, 0.065, 0.055, 0.11, 8, mats.copper, 0.12, 0.34, 0.02);
    addCyl(sg, 0.05, 0.05, 0.18, 7, mats.red, 0.24, 0.34, -0.06).rotation.z = Math.PI * 0.5;
    g.add(sg);
  }
  addBarrel(g, mats, 0.66, 0.08, 0.62, 0.9);
  addBanner(g, mats, 0.78, 0.08, 0.08, 1.15, false, animRefs.flags, mats.blue);
  return g;
}

function buildBarracks(mats, animRefs) {
  const g = new THREE.Group();
  addContactShadow(g, mats, 2.0, 2.0);
  addBox(g, 1.94, 0.12, 1.94, mats.stoneDark, 0, 0, 0);

  // Main fortified garrison hall with corner buttresses
  addBox(g, 1.5, 0.92, 1.1, mats.stone, 0, 0.12, -0.32);
  addGableRoof(g, 1.66, 0.56, 1.28, mats.roofSlate, mats.steelDark, 0, 1.04, -0.32);
  for (const sx of [-0.75, 0.75]) {
    addBox(g, 0.2, 1.02, 0.24, mats.stoneLight, sx, 0.12, 0.2);
  }
  addArchedDoor(g, mats, 0, 0.12, 0.23, 0.42, 0.58, 0);
  // Heraldic crest shield above archway
  addBox(g, 0.2, 0.24, 0.05, mats.gold, 0, 0.76, 0.24, false);
  addBox(g, 0.16, 0.19, 0.06, mats.blue, 0, 0.785, 0.245, false);

  addWindow(g, mats, -0.48, 0.68, 0.24, 0.14, 0.2, 0, true, false);
  addWindow(g, mats, 0.48, 0.68, 0.24, 0.14, 0.2, 0, true, false);

  // Chimney + smoke
  addBox(g, 0.18, 0.52, 0.18, mats.brick, -0.52, 1.12, -0.58);
  animRefs.chimneys.push(new THREE.Vector3(-0.52, 1.7, -0.58));

  // Weapon rack with gleaming spears & halberds
  addBox(g, 0.58, 0.06, 0.08, mats.oak, -0.48, 0.12, 0.62);
  addBox(g, 0.58, 0.06, 0.08, mats.oak, -0.48, 0.44, 0.62);
  for (const sx of [-0.64, -0.48, -0.32]) {
    addCyl(g, 0.018, 0.018, 0.7, 6, mats.plank, sx, 0.12, 0.62);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.13, 5), mats.steel);
    tip.position.set(sx, 0.86, 0.62);
    g.add(tip);
  }

  // Painted straw archery target stand with bullseye rings
  const stand = new THREE.Group();
  stand.position.set(0.54, 0.12, 0.58);
  addBox(stand, 0.05, 0.48, 0.05, mats.oak, -0.1, 0, -0.06);
  addBox(stand, 0.05, 0.48, 0.05, mats.oak, 0.1, 0, -0.06);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.08, 14), [mats.wheat, mats.archeryTarget, mats.wheat]);
  disc.rotation.x = Math.PI * 0.5;
  disc.position.set(0, 0.34, 0);
  disc.castShadow = true;
  stand.add(disc);
  g.add(stand);

  // Courtyard brazier & fluttering garrison banner
  addBrazier(g, mats, 0.05, 0.12, 0.72, animRefs.flames);
  addBanner(g, mats, 0.72, 1.04, -0.7, 0.84, false, animRefs.flags, mats.blue);
  return g;
}

function buildWatchtower(mats, animRefs) {
  const g = new THREE.Group();
  addContactShadow(g, mats, 1.08, 1.08);
  addBox(g, 0.9, 0.18, 0.9, mats.stoneDark, 0, 0, 0);

  // Battered flared stone tower shaft (LatheGeometry)
  const prof = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.43, 0.0),
    new THREE.Vector2(0.36, 0.42),
    new THREE.Vector2(0.32, 1.56),
    new THREE.Vector2(0.41, 1.78),
    new THREE.Vector2(0.0, 1.78),
  ];
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(prof, 10), mats.stone);
  shaft.position.y = 0.18;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Overhanging timber hoarding gallery + crenellated parapet
  addBox(g, 0.9, 0.24, 0.9, mats.wood, 0, 1.9, 0);
  addBox(g, 0.98, 0.1, 0.98, mats.stoneLight, 0, 2.1, 0);
  addCrenellations(g, mats.stoneLight, 0, 2.2, 0, 0.98, 0.98, 0.17, 0.17, 0.12);

  addArchedDoor(g, mats, 0, 0.18, 0.37, 0.2, 0.34, 0);
  addBox(g, 0.055, 0.24, 0.06, mats.windowDark, 0, 1.18, 0.34, false);
  addBrazier(g, mats, 0, 2.2, 0.36, animRefs.flames);
  addBanner(g, mats, 0.28, 2.2, -0.28, 0.72, false, animRefs.flags, mats.blue);
  return g;
}

function buildWall(mats, mask = 0) {
  const g = new THREE.Group();
  const hasN = Boolean(mask & 1);
  const hasE = Boolean(mask & 2);
  const hasS = Boolean(mask & 4);
  const hasW = Boolean(mask & 8);
  const isCorner = (hasN || hasS) && (hasE || hasW);
  const isIsolated = mask === 0;

  // Battered talus base + core ashlar block
  addBox(g, 0.66, 0.14, 0.66, mats.stoneDark, 0, 0, 0);
  addBox(g, 0.54, 0.88, 0.54, mats.stone, 0, 0.14, 0);

  if (isCorner || isIsolated) {
    addBox(g, 0.64, 0.12, 0.64, mats.stoneLight, 0, 0.96, 0);
    addCrenellations(g, mats.stoneLight, 0, 1.08, 0, 0.64, 0.64, 0.16, 0.15, 0.12);
  }
  const addArm = (x, z, w, d) => {
    addBox(g, w + 0.06, 0.14, d + 0.06, mats.stoneDark, x, 0, z);
    addBox(g, w, 0.8, d, mats.stone, x, 0.14, z);
    addBox(g, w, 0.06, d, mats.plank, x, 0.94, z);
  };
  if (hasN) addArm(0, -0.34, 0.44, 0.38);
  if (hasS) addArm(0, 0.34, 0.44, 0.38);
  if (hasE) addArm(0.34, 0, 0.38, 0.44);
  if (hasW) addArm(-0.34, 0, 0.38, 0.44);

  if (hasE && hasW && !hasN && !hasS) {
    addBox(g, 0.22, 0.17, 0.11, mats.stoneLight, 0, 1.0, -0.18);
    addBox(g, 0.22, 0.17, 0.11, mats.stoneLight, 0, 1.0, 0.18);
  }
  if (hasN && hasS && !hasE && !hasW) {
    addBox(g, 0.11, 0.17, 0.22, mats.stoneLight, -0.18, 1.0, 0);
    addBox(g, 0.11, 0.17, 0.22, mats.stoneLight, 0.18, 1.0, 0);
  }
  return g;
}

function buildConstructionScaffold(mats, w, h, stageIdx) {
  const g = new THREE.Group();
  // Dug foundation earth + stone perimeter trench
  addBox(g, w - 0.08, 0.07, h - 0.08, mats.soil, 0, 0, 0, false);
  addBox(g, w - 0.2, 0.06, h - 0.2, mats.stoneDark, 0, 0.04, 0, false);

  const scaffoldH = stageIdx <= 0 ? 0.26 : stageIdx === 1 ? 0.78 : stageIdx === 2 ? 1.15 : 1.4;
  const hw = w * 0.44;
  const hd = h * 0.44;
  for (const [px, pz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) {
    addBox(g, 0.065, scaffoldH, 0.065, mats.oak, px, 0.06, pz);
  }
  // Stacked supply materials awaiting builders
  addBox(g, 0.28, 0.14, 0.2, mats.stoneLight, -hw + 0.16, 0.08, hd + 0.04);
  if (stageIdx >= 1) {
    addBox(g, w * 0.88, 0.05, 0.05, mats.plank, 0, scaffoldH * 0.52, -hd);
    addBox(g, w * 0.88, 0.05, 0.05, mats.plank, 0, scaffoldH * 0.52, hd);
    addBox(g, 0.05, 0.05, h * 0.88, mats.plank, -hw, scaffoldH * 0.52, 0);
    addBox(g, 0.05, 0.05, h * 0.88, mats.plank, hw, scaffoldH * 0.52, 0);
    // Wooden ladder leaned against scaffold
    const ladder = new THREE.Group();
    ladder.position.set(hw * 0.2, 0.06, hd + 0.1);
    ladder.rotation.x = -0.25;
    addBox(ladder, 0.035, scaffoldH * 0.9, 0.035, mats.oak, -0.09, 0, 0);
    addBox(ladder, 0.035, scaffoldH * 0.9, 0.035, mats.oak, 0.09, 0, 0);
    for (let ry = 0.15; ry < scaffoldH * 0.85; ry += 0.2) {
      addBox(ladder, 0.18, 0.025, 0.025, mats.plank, 0, ry, 0);
    }
    g.add(ladder);
  }
  return g;
}

export function createBuildingMesh3D(type, mats, { variant = 0, wallMask = 0, built = true, stageIdx = 4 } = {}) {
  const root = new THREE.Group();
  const animRefs = { flags: [], flames: [], swivels: [], carts: [], crops: [], fountains: [], chimneys: [] };
  let model;
  switch (type) {
    case 'keep': model = buildKeep(mats, animRefs); break;
    case 'house': model = buildHouse(mats, animRefs, variant); break;
    case 'woodcutter': model = buildWoodcutter(mats, animRefs); break;
    case 'quarry': model = buildQuarry(mats, animRefs); break;
    case 'gold_mine': model = buildGoldMine(mats, animRefs); break;
    case 'farm': model = buildFarm(mats, animRefs); break;
    case 'stockpile': model = buildStockpile(mats); break;
    case 'granary': model = buildGranary(mats, animRefs); break;
    case 'market': model = buildMarket(mats, animRefs); break;
    case 'barracks': model = buildBarracks(mats, animRefs); break;
    case 'watchtower': model = buildWatchtower(mats, animRefs); break;
    case 'wall': model = buildWall(mats, wallMask); break;
    default: model = buildHouse(mats, animRefs, 0); break;
  }

  const footW = type === 'keep' ? 3 : (type === 'house' || type === 'watchtower' || type === 'wall' ? 1 : 2);
  const footH = footW;

  if (!built) {
    // Progressive 5-stage 3D construction rise + timber scaffolding + ladders
    const scaleY = stageIdx === 0 ? 0.08 : stageIdx === 1 ? 0.3 : stageIdx === 2 ? 0.58 : stageIdx === 3 ? 0.82 : 0.96;
    if (stageIdx >= 1) {
      model.scale.y = scaleY;
      root.add(model);
    }
    root.add(buildConstructionScaffold(mats, footW, footH, stageIdx));
    animRefs.chimneys = []; // No smoke until building is complete
  } else {
    root.add(model);
  }

  root.userData.animRefs = animRefs;
  root.userData.footprint = footW;
  root.userData.modelGroup = model;
  return root;
}
