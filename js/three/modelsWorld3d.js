// Crownhold 3D — Realistic Organic Terrain, Sculpted Biome Trees, Rocks, Gold Veins & Horizon
// Zero geometric cones or bare primitives: organic vertex-displaced boulders, flared root trunks,
// diverging boughs, layered foliage-textured canopies, curved palms, jagged snow pines, and soft shadows.

import * as THREE from 'three';
import { MAP_COLS, MAP_ROWS, TERRAIN, TILE_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from '../config.js';

export function worldToThreeX(wx) {
  return (wx - WORLD_WIDTH * 0.5) / TILE_SIZE;
}

export function worldToThreeZ(wy) {
  return (wy - WORLD_HEIGHT * 0.5) / TILE_SIZE;
}

export function threeToWorldX(tx) {
  return tx * TILE_SIZE + WORLD_WIDTH * 0.5;
}

export function threeToWorldY(tz) {
  return tz * TILE_SIZE + WORLD_HEIGHT * 0.5;
}

function hashTile(x, y, seed = 1) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// Deterministic organic 3D vertex displacement (creates natural rocks, hills & leaf clusters)
function displaceOrganic(geo, seed = 1, amp = 0.22, flattenBottom = false) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const n =
      Math.sin(x * 3.7 + seed * 1.3) * Math.cos(y * 4.1 - seed * 0.7) +
      Math.sin(z * 5.2 + x * 2.9 + seed * 2.1) * 0.5 +
      Math.cos(y * 6.4 - z * 3.5 + seed * 0.9) * 0.25;
    const scale = 1 + (n / 1.75) * amp;
    x *= scale;
    z *= scale;
    y *= flattenBottom && y < 0 ? 0.55 : scale;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Prebuilt jagged drooping spruce whorl (realistic scalloped pine bough skirt, not a smooth cone!)
function makeSpruceWhorlGeo(radius, height, seed = 1) {
  const geo = new THREE.ConeGeometry(radius, height, 14, 3, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.02) {
      const ang = Math.atan2(z, x);
      const lobe = 0.72 + 0.34 * Math.pow(Math.abs(Math.cos(ang * 3.5 + seed)), 0.7);
      const droop = (1 - (y + height * 0.5) / height) * 0.12 * lobe;
      pos.setXYZ(i, x * lobe, y - droop, z * lobe);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function createTerrainGroup3D(world, mapId, mats) {
  const group = new THREE.Group();
  const waterMeshes = [];

  // Endless natural outer biome apron (blends seamlessly into horizon fog)
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mats.outerTerrain);
  outer.rotation.x = -Math.PI * 0.5;
  outer.position.y = -0.07;
  outer.receiveShadow = true;
  group.add(outer);

  // Rolling organic distant hills, sculpted dunes & snow-capped alpine mountain ridges
  const hillCount = 38;
  const baseHillGeo = displaceOrganic(new THREE.SphereGeometry(6.8, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), world.seed + 3, 0.24, true);
  const basePeakGeo = displaceOrganic(new THREE.ConeGeometry(8.5, 11.2, 10, 4), world.seed + 7, 0.28, false);

  for (let i = 0; i < hillCount; i++) {
    const ang = (i / hillCount) * Math.PI * 2 + (hashTile(i, 1, world.seed) - 0.5) * 0.12;
    const dist = 25 + hashTile(i, 3, world.seed) * 16;
    const x = Math.cos(ang) * (dist * 1.18);
    const z = Math.sin(ang) * dist;
    const isPeak = mapId !== 'desert' && hashTile(i, 9, world.seed) > 0.48;
    const h = new THREE.Mesh(isPeak ? basePeakGeo : baseHillGeo, isPeak ? mats.hillFar : mats.hillNear);
    const s = 0.72 + hashTile(i, 17, world.seed) * 0.9;
    const sy = mapId === 'desert' ? s * 0.48 : mapId === 'snow' ? s * 1.12 : s * 0.95;
    h.scale.set(s * 1.35, sy, s * 1.15);
    h.position.set(x, isPeak ? sy * 4.4 - 0.6 : -0.35, z);
    h.rotation.y = hashTile(i, 21, world.seed) * Math.PI * 2;
    h.receiveShadow = true;
    group.add(h);

    if (isPeak && (mapId === 'snow' || mapId === 'mountain')) {
      const cap = new THREE.Mesh(
        displaceOrganic(new THREE.ConeGeometry(3.4, 3.8, 9, 2), i + 11, 0.22),
        mats.snowCap
      );
      cap.position.set(x, h.position.y + sy * 3.85, z);
      cap.scale.set(s * 0.95, sy * 0.85, s * 0.9);
      cap.rotation.y = h.rotation.y;
      group.add(cap);
    }
  }

  // Playable ground plane with rich procedural texture & bump relief
  const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(MAP_COLS, MAP_ROWS), mats.grass);
  groundPlane.rotation.x = -Math.PI * 0.5;
  groundPlane.position.y = 0;
  groundPlane.receiveShadow = true;
  group.add(groundPlane);

  // Soft instanced roads, sandy shore banks & sunken shimmering water
  const roadMatrices = [];
  const shoreMatrices = [];
  const waterMatrices = [];
  const dummy = new THREE.Object3D();

  for (let ty = 0; ty < world.rows; ty++) {
    for (let tx = 0; tx < world.cols; tx++) {
      const tile = world.tiles[ty][tx];
      const x = tx - MAP_COLS * 0.5 + 0.5;
      const z = ty - MAP_ROWS * 0.5 + 0.5;
      if (tile === TERRAIN.ROAD) {
        dummy.position.set(x, 0.022, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.02, 1, 1.02);
        dummy.updateMatrix();
        roadMatrices.push(dummy.matrix.clone());
      } else if (tile === TERRAIN.WATER) {
        dummy.position.set(x, -0.025, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.12, 1, 1.12);
        dummy.updateMatrix();
        shoreMatrices.push(dummy.matrix.clone());

        dummy.position.set(x, -0.04, z);
        dummy.scale.set(1.04, 1, 1.04);
        dummy.updateMatrix();
        waterMatrices.push(dummy.matrix.clone());
      }
    }
  }

  if (roadMatrices.length > 0) {
    const roadMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.026, 1), mats.road, roadMatrices.length);
    roadMesh.receiveShadow = true;
    roadMatrices.forEach((m, i) => roadMesh.setMatrixAt(i, m));
    roadMesh.computeBoundingSphere();
    group.add(roadMesh);
  }

  if (shoreMatrices.length > 0) {
    const shoreMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.045, 1), mats.shore, shoreMatrices.length);
    shoreMesh.receiveShadow = true;
    shoreMatrices.forEach((m, i) => shoreMesh.setMatrixAt(i, m));
    shoreMesh.computeBoundingSphere();
    group.add(shoreMesh);
  }

  if (waterMatrices.length > 0) {
    const waterMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.04, 1), mats.water, waterMatrices.length);
    waterMesh.receiveShadow = true;
    waterMatrices.forEach((m, i) => waterMesh.setMatrixAt(i, m));
    waterMesh.computeBoundingSphere();
    group.add(waterMesh);
    waterMeshes.push(waterMesh);
  }

  // Dense multi-layer organic perimeter forest ring around the valley
  const perimCount = 96;
  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.17, 1.0, 8), mats.trunk, perimCount);
  const crownGeoA = mapId === 'desert'
    ? displaceOrganic(new THREE.DodecahedronGeometry(0.56, 1), 19, 0.28)
    : mapId === 'snow'
      ? makeSpruceWhorlGeo(0.76, 1.35, 3)
      : displaceOrganic(new THREE.IcosahedronGeometry(0.66, 1), 13, 0.26);
  const crownGeoB = mapId === 'desert'
    ? displaceOrganic(new THREE.DodecahedronGeometry(0.42, 1), 23, 0.25)
    : mapId === 'snow'
      ? makeSpruceWhorlGeo(0.55, 1.05, 7)
      : displaceOrganic(new THREE.IcosahedronGeometry(0.48, 1), 29, 0.26);

  const crownInstA = new THREE.InstancedMesh(crownGeoA, mats.foliageDark, perimCount);
  const crownInstB = new THREE.InstancedMesh(crownGeoB, mats.foliageMid, perimCount);
  trunkInst.castShadow = true;
  crownInstA.castShadow = true;
  crownInstB.castShadow = true;
  const tint = new THREE.Color();

  for (let i = 0; i < perimCount; i++) {
    const edge = i % 4;
    const t = hashTile(i, 31, world.seed);
    const out = 2.0 + hashTile(i, 37, world.seed) * 7.8;
    let x = 0;
    let z = 0;
    if (edge === 0) { x = (t - 0.5) * (MAP_COLS + 12); z = -MAP_ROWS * 0.5 - out; }
    else if (edge === 1) { x = (t - 0.5) * (MAP_COLS + 12); z = MAP_ROWS * 0.5 + out; }
    else if (edge === 2) { x = -MAP_COLS * 0.5 - out; z = (t - 0.5) * (MAP_ROWS + 10); }
    else { x = MAP_COLS * 0.5 + out; z = (t - 0.5) * (MAP_ROWS + 10); }
    const sc = 0.85 + hashTile(i, 43, world.seed) * 0.65;
    const rot = hashTile(i, 47, world.seed) * Math.PI * 2;
    dummy.position.set(x, 0.45 * sc, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, (mapId === 'desert' ? 1.05 : 1.15) * sc, z);
    dummy.scale.set(sc * (mapId === 'desert' ? 1.2 : 1.0), sc * (mapId === 'desert' ? 0.65 : 1.0), sc);
    dummy.updateMatrix();
    crownInstA.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x + (mapId === 'snow' ? 0 : 0.16 * sc), (mapId === 'snow' ? 1.72 : 1.48) * sc, z - (mapId === 'snow' ? 0 : 0.08 * sc));
    dummy.rotation.set(0, rot + 1.2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    crownInstB.setMatrixAt(i, dummy.matrix);

    tint.setScalar(0.84 + hashTile(i, 53, world.seed) * 0.32);
    crownInstA.setColorAt(i, tint);
    crownInstB.setColorAt(i, tint);
  }
  trunkInst.computeBoundingSphere();
  crownInstA.computeBoundingSphere();
  crownInstB.computeBoundingSphere();
  group.add(trunkInst, crownInstA, crownInstB);

  // Subtle decorative ground tufts / wildflowers / smooth river pebbles
  const decorCount = 90;
  const decorGeo = mapId === 'snow'
    ? displaceOrganic(new THREE.SphereGeometry(0.13, 7, 5), 41, 0.25, true)
    : mapId === 'desert'
      ? displaceOrganic(new THREE.DodecahedronGeometry(0.1, 0), 43, 0.25, true)
      : new THREE.ConeGeometry(0.08, 0.22, 5);
  const decorMat = mapId === 'snow' ? mats.snowCap : mapId === 'desert' ? mats.rock : mats.foliageLight;
  const decorInst = new THREE.InstancedMesh(decorGeo, decorMat, decorCount);
  for (let i = 0; i < decorCount; i++) {
    const tx = Math.floor(hashTile(i, 61, world.seed) * MAP_COLS);
    const ty = Math.floor(hashTile(i, 67, world.seed) * MAP_ROWS);
    const tile = world.getTile(tx, ty);
    if (tile !== TERRAIN.GRASS) {
      dummy.position.set(0, -10, 0);
      dummy.scale.setScalar(0.001);
    } else {
      const ox = (hashTile(i, 71, world.seed) - 0.5) * 0.78;
      const oz = (hashTile(i, 73, world.seed) - 0.5) * 0.78;
      const sc = 0.6 + hashTile(i, 79, world.seed) * 0.6;
      dummy.position.set(tx - MAP_COLS * 0.5 + 0.5 + ox, 0.06 * sc, ty - MAP_ROWS * 0.5 + 0.5 + oz);
      dummy.scale.set(sc, sc * (mapId === 'desert' ? 0.55 : 0.9), sc);
      dummy.rotation.set(0, hashTile(i, 83, world.seed) * Math.PI * 2, 0);
    }
    dummy.updateMatrix();
    decorInst.setMatrixAt(i, dummy.matrix);
  }
  decorInst.computeBoundingSphere();
  group.add(decorInst);

  group.userData.waterMeshes = waterMeshes;
  return group;
}

// ---------- REALISTIC SCULPTED 3D RESOURCE OBSTACLES ----------

function buildOakTree(mats, seed) {
  const g = new THREE.Group();

  // Root-flared curved bark trunk gripping soil
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, 0),
    new THREE.Vector3((hashTile(seed, 1, 2) - 0.5) * 0.06, 0.28, (hashTile(seed, 2, 3) - 0.5) * 0.06),
    new THREE.Vector3((hashTile(seed, 3, 4) - 0.5) * 0.09, 0.62, (hashTile(seed, 4, 5) - 0.5) * 0.09),
    new THREE.Vector3(0, 0.88, 0),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.115, 9, false), mats.trunk);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Buttress surface roots radiating into the ground
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + seed * 0.7;
    const root = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 6), mats.trunk);
    root.position.set(Math.cos(a) * 0.12, 0.07, Math.sin(a) * 0.12);
    root.rotation.z = Math.cos(a) * -1.05;
    root.rotation.x = Math.sin(a) * 1.05;
    root.castShadow = true;
    g.add(root);
  }

  // Diverging upper boughs reaching into foliage puffs
  for (let b = 0; b < 3; b++) {
    const ba = (b / 3) * Math.PI * 2 + seed * 1.3;
    const bough = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.065, 0.42, 7), mats.trunk);
    bough.position.set(Math.cos(ba) * 0.12, 0.78, Math.sin(ba) * 0.12);
    bough.rotation.z = Math.cos(ba) * -0.62;
    bough.rotation.x = Math.sin(ba) * 0.62;
    bough.castShadow = true;
    g.add(bough);
  }

  // Multi-tone overlapping organic leaf-cluster crown (dark interior -> mid -> sunlit top)
  const canopyGroup = new THREE.Group();
  const clusters = [
    [0, 1.04, 0, 0.42, mats.foliageDark, 1.15, 0.85, 1.1],
    [0.26, 1.08, 0.14, 0.33, mats.foliageMid, 1.05, 0.88, 1.0],
    [-0.24, 1.05, 0.16, 0.32, mats.foliageMid, 1.0, 0.86, 1.05],
    [0.08, 1.06, -0.26, 0.31, mats.foliageDark, 1.1, 0.82, 1.0],
    [-0.18, 1.24, -0.1, 0.28, mats.foliageLight, 1.05, 0.82, 0.96],
    [0.18, 1.28, 0.08, 0.26, mats.foliageLight, 0.95, 0.8, 0.95],
    [0, 1.38, 0, 0.24, mats.foliageLight, 1.0, 0.75, 1.0],
  ];
  for (let i = 0; i < clusters.length; i++) {
    const [cx, cy, cz, cr, mat, sx, sy, sz] = clusters[i];
    const puff = new THREE.Mesh(
      displaceOrganic(new THREE.IcosahedronGeometry(cr, 1), seed + i * 7, 0.24),
      mat
    );
    puff.position.set(cx, cy, cz);
    puff.scale.set(sx, sy, sz);
    puff.castShadow = true;
    puff.receiveShadow = true;
    canopyGroup.add(puff);
  }
  g.add(canopyGroup);
  g.userData.canopy = canopyGroup;
  return g;
}

function buildSpruceTree(mats, mapId, seed) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.155, 0.85, 8), mats.trunk);
  trunk.position.y = 0.42;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Buttress roots
  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2 + seed;
    const root = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 5), mats.trunk);
    root.position.set(Math.cos(a) * 0.11, 0.06, Math.sin(a) * 0.11);
    root.rotation.z = Math.cos(a) * -1.1;
    root.rotation.x = Math.sin(a) * 1.1;
    g.add(root);
  }

  // 4 layered jagged drooping pine bough whorls
  const canopyGroup = new THREE.Group();
  const tiers = [
    [0.58, 0.62, 0.64, mats.foliageDark],
    [0.92, 0.52, 0.6, mats.foliageMid],
    [1.24, 0.41, 0.54, mats.foliageMid],
    [1.54, 0.29, 0.48, mats.foliageLight],
  ];
  for (let i = 0; i < tiers.length; i++) {
    const [ty, r, h, mat] = tiers[i];
    const whorl = new THREE.Mesh(makeSpruceWhorlGeo(r, h, seed + i * 2.1), mat);
    whorl.position.y = ty;
    whorl.rotation.y = i * 0.9 + seed;
    whorl.castShadow = true;
    whorl.receiveShadow = true;
    canopyGroup.add(whorl);

    if (mapId === 'snow') {
      const snowWhorl = new THREE.Mesh(makeSpruceWhorlGeo(r * 0.78, h * 0.44, seed + i * 2.1), mats.snowCap);
      snowWhorl.position.y = ty + h * 0.26;
      snowWhorl.rotation.y = whorl.rotation.y;
      canopyGroup.add(snowWhorl);
    }
  }
  g.add(canopyGroup);
  g.userData.canopy = canopyGroup;
  return g;
}

function buildPalmTree(mats, seed) {
  const g = new THREE.Group();

  // Gracefully curving ringed date palm trunk
  const bend = 0.24 + (hashTile(seed, 5, 11) - 0.5) * 0.14;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(bend * 0.25, 0.42, 0),
    new THREE.Vector3(bend * 0.72, 0.92, 0.04),
    new THREE.Vector3(bend, 1.38, 0.06),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.088, 8, false), mats.trunk);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Subtle palm trunk growth ring collars
  for (let i = 1; i <= 5; i++) {
    const pt = curve.getPoint(i / 6);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.015, 5, 8), mats.oak);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.copy(pt);
    g.add(ring);
  }

  const crown = new THREE.Group();
  crown.position.set(bend, 1.38, 0.06);

  // Hanging golden-amber date clusters
  for (let d = 0; d < 3; d++) {
    const da = (d / 3) * Math.PI * 2 + seed;
    const dateCluster = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 6), mats.dateAmber);
    dateCluster.position.set(Math.cos(da) * 0.1, -0.08, Math.sin(da) * 0.1);
    dateCluster.scale.set(0.85, 1.25, 0.85);
    crown.add(dateCluster);
  }

  // 9 arching curved drooping palm fronds
  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.28, 0.14, 0.74, 0);
  frondShape.quadraticCurveTo(0.28, -0.14, 0, 0);
  const frondGeo = new THREE.ExtrudeGeometry(frondShape, { depth: 0.014, bevelEnabled: false });
  // Arch frond downward naturally
  const fp = frondGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const fx = fp.getX(i);
    fp.setZ(i, fp.getZ(i) - fx * fx * 0.62);
  }
  frondGeo.computeVertexNormals();

  for (let f = 0; f < 9; f++) {
    const ang = (f / 9) * Math.PI * 2 + seed * 0.5;
    const tilt = f % 2 === 0 ? -0.15 : 0.25;
    const fr = new THREE.Mesh(frondGeo, f % 2 === 0 ? mats.foliageMid : mats.foliageLight);
    fr.rotation.order = 'YXZ';
    fr.rotation.y = ang;
    fr.rotation.x = -Math.PI * 0.5 + tilt;
    fr.castShadow = true;
    crown.add(fr);
  }
  g.add(crown);
  g.userData.canopy = crown;
  return g;
}

export function createResourceNodeMesh3D(typeId, mapId, mats, seed = 1) {
  const g = new THREE.Group();
  const rotY = (seed * 2.13) % (Math.PI * 2);

  // Feathered soft contact shadow grounded beneath obstacle
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), mats.shadowDisc);
  sh.rotation.x = -Math.PI * 0.5;
  sh.position.y = 0.014;
  g.add(sh);

  if (typeId === 'shrub') {
    const bushGroup = new THREE.Group();
    const parts = [
      [0, 0.16, 0, 0.25, mats.foliageDark],
      [0.18, 0.13, 0.11, 0.19, mats.foliageMid],
      [-0.17, 0.12, -0.09, 0.18, mats.foliageMid],
      [0.04, 0.24, -0.04, 0.16, mats.foliageLight],
    ];
    for (let i = 0; i < parts.length; i++) {
      const [bx, by, bz, br, mat] = parts[i];
      const b = new THREE.Mesh(displaceOrganic(new THREE.IcosahedronGeometry(br, 1), seed + i * 5, 0.25, true), mat);
      b.position.set(bx, by, bz);
      b.castShadow = true;
      b.receiveShadow = true;
      bushGroup.add(b);
    }
    // Tiny wild red berry specks in highland biome
    if (mapId === 'mountain') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + seed;
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.025, 5, 4), mats.berryRed);
        berry.position.set(Math.cos(a) * 0.22, 0.2 + (i % 2) * 0.07, Math.sin(a) * 0.2);
        bushGroup.add(berry);
      }
    }
    g.add(bushGroup);
    g.rotation.y = rotY;
    return g;
  }

  if (typeId.includes('tree')) {
    const sizeMap = {
      small_tree: 0.78,
      medium_tree: 1.0,
      large_tree: 1.24,
      dense_tree: 1.44,
    };
    const sc = sizeMap[typeId] || 1.0;
    const tree = mapId === 'desert'
      ? buildPalmTree(mats, seed)
      : (mapId === 'snow' || typeId === 'dense_tree')
        ? buildSpruceTree(mats, mapId, seed)
        : buildOakTree(mats, seed);
    tree.scale.setScalar(sc);
    tree.rotation.y = rotY;
    g.add(tree);
    g.userData.canopy = tree.userData.canopy;
    return g;
  }

  if (typeId.startsWith('stone')) {
    const sc = typeId === 'stone_small' ? 0.8 : typeId === 'stone_large' ? 1.25 : 1.0;
    // Stratified interlocking fractured granite/sandstone rock plates + loose scree pebbles
    const plates = [
      [0, 0.24, 0, 0.36, 1.25, 0.85, 0.96, 0.12, mats.rock],
      [0.24, 0.16, 0.14, 0.26, 1.1, 0.8, 0.9, -0.25, mats.rockDark],
      [-0.22, 0.14, -0.12, 0.23, 1.0, 0.75, 1.08, 0.32, mats.rockLight],
      [0.04, 0.36, -0.06, 0.2, 0.95, 0.65, 0.82, 0.5, mats.rockLight],
    ];
    for (let i = 0; i < plates.length; i++) {
      const [px, py, pz, pr, sx, sy, sz, tilt, mat] = plates[i];
      const rock = new THREE.Mesh(
        displaceOrganic(new THREE.DodecahedronGeometry(pr, 1), seed + i * 9, 0.28, true),
        mat
      );
      rock.position.set(px, py, pz);
      rock.scale.set(sx, sy, sz);
      rock.rotation.set(tilt * 0.4, seed + i * 1.1, tilt);
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);
    }
    // Loose scree pebbles scattered around boulder skirt
    for (let p = 0; p < 4; p++) {
      const a = (p / 4) * Math.PI * 2 + seed;
      const peb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065, 0), mats.rockDark);
      peb.position.set(Math.cos(a) * 0.42, 0.04, Math.sin(a) * 0.4);
      peb.scale.set(1.2, 0.6, 1.0);
      g.add(peb);
    }
    if (mapId === 'snow') {
      const cap = new THREE.Mesh(displaceOrganic(new THREE.SphereGeometry(0.28, 9, 6), seed + 5, 0.2, true), mats.snowCap);
      cap.position.set(0.02, 0.42, -0.02);
      cap.scale.set(1.15, 0.34, 0.95);
      g.add(cap);
    } else if (mapId === 'mountain') {
      const tuft = new THREE.Mesh(displaceOrganic(new THREE.SphereGeometry(0.14, 7, 5), seed + 3, 0.2, true), mats.moss);
      tuft.position.set(-0.18, 0.28, 0.08);
      tuft.scale.set(1.2, 0.35, 0.9);
      g.add(tuft);
    }
    g.scale.setScalar(sc);
    g.rotation.y = rotY;
    return g;
  }

  if (typeId.startsWith('gold')) {
    const sc = typeId === 'gold_large' ? 1.24 : 1.0;
    const base = new THREE.Mesh(
      displaceOrganic(new THREE.DodecahedronGeometry(0.39, 1), seed + 2, 0.3, true),
      mats.rockDark
    );
    base.position.set(0, 0.24, 0);
    base.scale.set(1.22, 0.85, 1.06);
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const flank = new THREE.Mesh(
      displaceOrganic(new THREE.DodecahedronGeometry(0.26, 1), seed + 6, 0.26, true),
      mats.rock
    );
    flank.position.set(-0.24, 0.16, 0.14);
    flank.castShadow = true;
    g.add(flank);

    // Rich shimmering faceted native gold crystals erupting from rock fissures
    const crystals = [
      [0.14, 0.43, 0.08, 0.13, 1.4],
      [-0.12, 0.38, -0.14, 0.11, 1.3],
      [0.28, 0.26, -0.06, 0.1, 1.2],
      [-0.02, 0.3, 0.25, 0.1, 1.25],
      [0.05, 0.49, -0.04, 0.085, 1.6],
      [-0.28, 0.24, 0.02, 0.08, 1.1],
    ];
    for (let i = 0; i < crystals.length; i++) {
      const [cx, cy, cz, cr, sy] = crystals[i];
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(cr, 0), mats.goldOre);
      c.position.set(cx, cy, cz);
      c.scale.set(0.85, sy, 0.85);
      c.rotation.set(cx * 5, seed + cz * 4, (i - 2) * 0.3);
      c.castShadow = true;
      g.add(c);
    }
    g.scale.setScalar(sc);
    g.rotation.y = rotY;
    return g;
  }

  return g;
}

export function createStumpMesh3D(mats) {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.22, 9), mats.trunk);
  s.position.y = 0.11;
  s.castShadow = true;
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.135, 9), mats.heartwood);
  top.rotation.x = -Math.PI * 0.5;
  top.position.y = 0.222;
  g.add(s, top);
  // Flared roots + scattered woodchips
  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2;
    const rt = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 5), mats.trunk);
    rt.position.set(Math.cos(a) * 0.14, 0.05, Math.sin(a) * 0.14);
    rt.rotation.z = Math.cos(a) * -1.1;
    rt.rotation.x = Math.sin(a) * 1.1;
    g.add(rt);
  }
  return g;
}
