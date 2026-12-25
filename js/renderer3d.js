// Crownhold 3D — High-Fidelity Three.js WebGL RTS Renderer with 360° Camera Rotation
// Features smooth damped facing, full contextual character action animations,
// vertex-rippling banners, rotating cranes, chimney smoke puffs, falling biome weather,
// scrolling water ripple bump maps, 3D fallen corpses, and soft contact grounding.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BUILDING_DEFS,
  COMMAND_MODES,
  MAP_COLS,
  MAP_ROWS,
  TERRAIN,
  TILE_SIZE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { getBuildingCenter, getConstructionStage, getWallMask } from './buildings.js';
import { getBuildingVariant } from './art/buildingDefs.js';
import { WORKER_STATE } from './sim/simulation.js';
import { renderDebugOverlay } from './sim/debug.js';
import { getWorkerSpriteKey } from './ui/SelectionPanel.js';
import { createMaterialLibrary } from './three/materials3d.js';
import { createBuildingMesh3D } from './three/modelsBuildings3d.js';
import { animateUnitMesh3D, createUnitMesh3D, updateUnitCarryMesh } from './three/modelsUnits3d.js';
import {
  createResourceNodeMesh3D,
  createStumpMesh3D,
  createTerrainGroup3D,
  threeToWorldX,
  threeToWorldY,
  worldToThreeX,
  worldToThreeZ,
} from './three/modelsWorld3d.js';

// Pre-allocated scratch math objects (zero GC in render loop)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _raycaster = new THREE.Raycaster();

function detectSoftwareGlFromContext(gl) {
  try {
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createSafeWebGLRenderer(canvas) {
  // Never create a throwaway probe canvas or call loseContext() before initializing
  // Three.js — doing so can poison Chromium's CanvasManagerChild context slot.
  const attempts = [
    { canvas, antialias: true, powerPreference: 'high-performance', alpha: false, failIfMajorPerformanceCaveat: false },
    { canvas, antialias: false, powerPreference: 'default', alpha: false, failIfMajorPerformanceCaveat: false },
    { canvas, antialias: false, alpha: true },
  ];
  let lastErr = null;
  for (const opts of attempts) {
    try {
      const r = new THREE.WebGLRenderer(opts);
      const gl = r.getContext();
      if (gl && !gl.isContextLost()) {
        return r;
      }
      r.dispose();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('WebGL context could not be created.');
}

function dampAngle(current, target, factor) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * factor;
}

export class Renderer3D {
  constructor(canvas, sprites) {
    this.canvas = canvas;
    this.sprites = sprites;
    this.dpr = 1;
    this.viewW = 320;
    this.viewH = 240;
    this.contextLost = false;
    this.lastTime = 0;

    // WebGL Renderer setup FIRST (so if WebGL is unavailable we leave the DOM untouched for 2D fallback)
    this.webgl = createSafeWebGLRenderer(this.canvas);
    this.isSoftwareGl = detectSoftwareGlFromContext(this.webgl.getContext());

    this.webgl.outputColorSpace = THREE.SRGBColorSpace;
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = 1.08;
    this.webgl.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.webgl.shadowMap.enabled = !this.isSoftwareGl;
    this.webgl.shadowMap.type = THREE.PCFSoftShadowMap;

    // Handle context loss / restore gracefully without spamming shader errors
    this.onContextLost = (e) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestored = () => {
      this.contextLost = false;
      this.buildEnvironment();
      this.currentMapKey = null;
    };
    this.canvas.addEventListener('webglcontextlost', this.onContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored, false);

    // Lightweight pointer-events:none 2D overlay canvas for crisp HP bars, popups & marquee
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.className = 'hud-overlay-canvas';
    this.overlayCanvas.setAttribute('aria-hidden', 'true');
    if (canvas.parentNode) {
      canvas.parentNode.insertBefore(this.overlayCanvas, canvas.nextSibling);
    }
    this.overlayCtx = this.overlayCanvas.getContext('2d');

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.camera3d = new THREE.PerspectiveCamera(42, 16 / 9, 0.4, 240);
    this.envRT = null;
    this.buildEnvironment();

    // Balanced warm/cool outdoor lighting rig (1 shadow-casting key light)
    this.hemiLight = new THREE.HemisphereLight(0xc2e2fa, 0x4e592f, 0.94);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0d4, 2.3);
    this.sunLight.position.set(16, 26, 14);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 70;
    const sd = 20;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x9bc7f0, 0.62);
    this.rimLight.position.set(-18, 12, -16);
    this.scene.add(this.rimLight);

    // Scene layer groups
    this.terrainLayer = new THREE.Group();
    this.nodesLayer = new THREE.Group();
    this.buildingsLayer = new THREE.Group();
    this.unitsLayer = new THREE.Group();
    this.fxLayer = new THREE.Group();
    this.scene.add(this.terrainLayer, this.nodesLayer, this.buildingsLayer, this.unitsLayer, this.fxLayer);

    // Reusable caches
    this.currentMapKey = null;
    this.mats = null;
    this.terrainGroup = null;
    this.nodeMeshes = new Map();
    this.buildingMeshes = new Map();
    this.unitMeshes = new Map();
    this.workerMeshes = new Map();
    this.corpseMeshes = new Map();
    this.arrowPool = [];
    this.particlePool = [];
    this.ripplePool = [];
    this.smokePool = [];
    this.smokeTimer = 0;
    this.weatherPoints = null;
    this.weatherVel = null;
    this.ghost = { key: null, mesh: null };

    // Shared FX geometries & rings
    this.selectionRingGeo = new THREE.RingGeometry(0.42, 0.54, 28);
    this.selectionRingGeo.rotateX(-Math.PI * 0.5);
    this.rangeRingMesh = null;
    this.activeSelRing = null;
    this.activeDepositRing = null;
    this.arrowGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.44, 6);
    this.arrowGeo.rotateX(Math.PI * 0.5);
    this.arrowTipGeo = new THREE.ConeGeometry(0.045, 0.13, 5);
    this.arrowTipGeo.rotateX(Math.PI * 0.5);
    this.particleGeo = new THREE.BoxGeometry(0.085, 0.085, 0.085);
    this.rippleGeo = new THREE.RingGeometry(0.28, 0.36, 24);
    this.rippleGeo.rotateX(-Math.PI * 0.5);

    this.resize();
  }

  buildEnvironment() {
    if (this.contextLost) return;
    const gl = this.webgl.getContext();
    if (!gl || gl.isContextLost()) return;
    try {
      if (this.envRT) {
        this.envRT.dispose();
        this.envRT = null;
      }
      const pmrem = new THREE.PMREMGenerator(this.webgl);
      this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      this.scene.environment = this.envRT.texture;
      pmrem.dispose();
    } catch {
      // Keep rendering cleanly even if PMREM fails on a constrained GPU
    }
  }

  afterDraw(cb) {
    try {
      const gl = this.webgl.getContext();
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            setTimeout(cb, 80);
          }
        };
        setTimeout(poll, 5);
        return;
      }
    } catch {
      // Fallback below
    }
    setTimeout(cb, 80);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(1, Math.floor(rect.width || window.innerWidth || 320));
    this.viewH = Math.max(1, Math.floor(rect.height || window.innerHeight || 240));
    this.dpr = this.isSoftwareGl ? 1 : Math.min(2, window.devicePixelRatio || 1);

    this.webgl.setPixelRatio(this.dpr);
    this.webgl.setSize(this.viewW, this.viewH, false);
    this.camera3d.aspect = this.viewW / this.viewH;
    this.camera3d.updateProjectionMatrix();

    this.overlayCanvas.width = Math.floor(this.viewW * this.dpr);
    this.overlayCanvas.height = Math.floor(this.viewH * this.dpr);
    this.overlayCanvas.style.width = `${this.viewW}px`;
    this.overlayCanvas.style.height = `${this.viewH}px`;
  }

  updateCamera3D(camera) {
    const tx = worldToThreeX(camera.x);
    const tz = worldToThreeZ(camera.y);
    const zoom = Math.max(0.5, camera.zoom || 1.35);
    const yaw = camera.yaw || 0;
    const pitch = THREE.MathUtils.clamp(camera.pitch ?? 0.78, 0.36, 1.42);
    const dist = 21 / zoom;

    const horiz = Math.cos(pitch) * dist;
    const vert = Math.sin(pitch) * dist;

    this.camera3d.position.set(
      tx + Math.sin(yaw) * horiz,
      vert,
      tz + Math.cos(yaw) * horiz
    );
    this.camera3d.lookAt(tx, 0.28, tz);
    this.camera3d.updateMatrixWorld();

    // Keep shadow frustum tightly centered around active view
    this.sunLight.position.set(tx + 14, 24, tz + 12);
    this.sunLight.target.position.set(tx, 0, tz);
    this.sunLight.target.updateMatrixWorld();
  }

  screenToWorld(sx, sy, camera) {
    this.updateCamera3D(camera);
    _ndc.set(
      (sx / Math.max(1, this.viewW)) * 2 - 1,
      -(sy / Math.max(1, this.viewH)) * 2 + 1
    );
    _raycaster.setFromCamera(_ndc, this.camera3d);
    const hit = _raycaster.ray.intersectPlane(_groundPlane, _v3A);
    if (!hit) return { x: camera.x, y: camera.y };
    return {
      x: threeToWorldX(hit.x),
      y: threeToWorldY(hit.z),
    };
  }

  worldToScreen(wx, wy, camera, heightY = 0) {
    this.updateCamera3D(camera);
    _v3B.set(worldToThreeX(wx), heightY, worldToThreeZ(wy));
    _v3B.project(this.camera3d);
    return {
      x: (_v3B.x * 0.5 + 0.5) * this.viewW,
      y: (-_v3B.y * 0.5 + 0.5) * this.viewH,
    };
  }

  clearGroup(group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  initWeatherParticles(mapId) {
    const count = mapId === 'snow' ? 180 : mapId === 'desert' ? 90 : 75;
    const positions = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * (MAP_COLS + 10);
      positions[i * 3 + 1] = 0.6 + Math.random() * 8.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * (MAP_ROWS + 10);
      if (mapId === 'snow') {
        vel[i * 3] = 0.45 + Math.random() * 0.3;
        vel[i * 3 + 1] = -(0.9 + Math.random() * 0.7);
        vel[i * 3 + 2] = 0.25 + (Math.random() - 0.5) * 0.25;
      } else if (mapId === 'desert') {
        vel[i * 3] = 1.6 + Math.random() * 1.1;
        vel[i * 3 + 1] = -0.18 + (Math.random() - 0.5) * 0.22;
        vel[i * 3 + 2] = 0.4 + (Math.random() - 0.5) * 0.3;
      } else {
        vel[i * 3] = 0.28 + (Math.random() - 0.5) * 0.2;
        vel[i * 3 + 1] = -0.12 + Math.sin(i) * 0.08;
        vel[i * 3 + 2] = 0.16 + (Math.random() - 0.5) * 0.18;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: this.mats.biome.weatherColor,
      size: mapId === 'snow' ? 0.14 : mapId === 'desert' ? 0.12 : 0.09,
      transparent: true,
      opacity: mapId === 'snow' ? 0.78 : mapId === 'desert' ? 0.42 : 0.35,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(geo, mat);
    this.weatherVel = vel;
    this.fxLayer.add(this.weatherPoints);
  }

  rebuildWorld(game) {
    const mapId = game.mapId || 'mountain';
    const key = `${mapId}:${game.world.seed}`;
    if (this.currentMapKey === key && this.mats) return;
    this.currentMapKey = key;

    this.clearGroup(this.terrainLayer);
    this.clearGroup(this.nodesLayer);
    this.clearGroup(this.buildingsLayer);
    this.clearGroup(this.unitsLayer);
    this.clearGroup(this.fxLayer);
    this.nodeMeshes.clear();
    this.buildingMeshes.clear();
    this.unitMeshes.clear();
    this.workerMeshes.clear();
    this.corpseMeshes.clear();
    this.smokePool.forEach((s) => s.spr.material.dispose());
    this.arrowPool = [];
    this.particlePool = [];
    this.ripplePool = [];
    this.smokePool = [];
    this.ghost = { key: null, mesh: null };

    if (this.mats) this.mats.dispose();
    this.mats = createMaterialLibrary(this.webgl, mapId);

    const b = this.mats.biome;
    this.scene.background = new THREE.Color(b.sky);
    this.scene.fog = new THREE.FogExp2(b.fog, 0.011);
    this.hemiLight.color.setHex(b.hemiSky);
    this.hemiLight.groundColor.setHex(b.hemiGround);
    this.sunLight.color.setHex(b.sun);
    this.sunLight.intensity = b.sunIntensity;

    this.terrainGroup = createTerrainGroup3D(game.world, mapId, this.mats);
    this.terrainLayer.add(this.terrainGroup);

    // Selection & range rings
    this.activeSelRing = new THREE.Mesh(this.selectionRingGeo, this.mats.ringGold);
    this.activeSelRing.visible = false;
    this.activeSelRing.position.y = 0.04;
    this.fxLayer.add(this.activeSelRing);

    this.activeDepositRing = new THREE.Mesh(this.selectionRingGeo, this.mats.ringBlue);
    this.activeDepositRing.visible = false;
    this.activeDepositRing.position.y = 0.04;
    this.fxLayer.add(this.activeDepositRing);

    const rangeGeo = new THREE.RingGeometry(0.97, 1.0, 56);
    rangeGeo.rotateX(-Math.PI * 0.5);
    this.rangeRingMesh = new THREE.Mesh(rangeGeo, this.mats.ringGold);
    this.rangeRingMesh.visible = false;
    this.rangeRingMesh.position.y = 0.045;
    this.fxLayer.add(this.rangeRingMesh);

    this.initWeatherParticles(mapId);

    if (!this.isSoftwareGl && !this.contextLost && !this.webgl.getContext().isContextLost()) {
      this.webgl.compile(this.scene, this.camera3d);
    }
  }

  syncNodes(game) {
    const w = game.world;
    const seen = new Set();
    for (let ty = 0; ty < w.rows; ty++) {
      for (let tx = 0; tx < w.cols; tx++) {
        const tile = w.tiles[ty][tx];
        if (tile !== TERRAIN.TREE && tile !== TERRAIN.ROCK && tile !== TERRAIN.GOLD) continue;
        const k = w.key(tx, ty);
        seen.add(k);
        const info = w.getNodeInfo(tx, ty);
        const depleted = !info || info.reserve <= 0;
        const existing = this.nodeMeshes.get(k);
        const wx = tx - MAP_COLS * 0.5 + 0.5;
        const wz = ty - MAP_ROWS * 0.5 + 0.5;

        if (!existing || existing.depleted !== depleted || existing.typeId !== (info ? info.typeId : null)) {
          if (existing) this.nodesLayer.remove(existing.mesh);
          let mesh;
          if (depleted && tile === TERRAIN.TREE) {
            mesh = createStumpMesh3D(this.mats);
          } else if (depleted) {
            mesh = new THREE.Group();
          } else {
            mesh = createResourceNodeMesh3D(info.typeId, game.mapId, this.mats, tx * 13 + ty * 31 + w.seed);
          }
          mesh.position.set(wx, 0, wz);
          this.nodesLayer.add(mesh);
          this.nodeMeshes.set(k, {
            mesh,
            canopy: mesh.userData.canopy || null,
            typeId: info ? info.typeId : null,
            depleted,
            isTree: tile === TERRAIN.TREE && !depleted,
            phase: tx * 0.7 + ty * 1.1,
          });
        } else if (!depleted && existing.mesh) {
          // Subtle natural shrink as harvested down
          const r = 0.68 + 0.32 * (info.ratio || 1);
          const baseScale = existing.typeId === 'shrub' ? 1 : (info.def.scale || 1);
          existing.mesh.scale.setScalar(baseScale * r);
          // Organic gentle wind sway ONLY on tree canopy (roots stay locked firmly in soil!)
          if (existing.canopy) {
            existing.canopy.rotation.z = Math.sin(game.time * 1.35 + existing.phase) * 0.032;
            existing.canopy.rotation.x = Math.cos(game.time * 1.05 + existing.phase * 1.3) * 0.02;
          }
        }
      }
    }
    for (const [k, rec] of this.nodeMeshes) {
      if (!seen.has(k)) {
        this.nodesLayer.remove(rec.mesh);
        this.nodeMeshes.delete(k);
      }
    }
  }

  syncBuildings(game, dt) {
    const alive = new Set();
    const smokeAnchors = [];

    for (let i = 0; i < game.buildings.length; i++) {
      const b = game.buildings[i];
      if (b.hp <= 0) continue;
      alive.add(b.id);
      const variant = b.type === 'house' ? (b.variant ?? getBuildingVariant(b)) : 0;
      const wallMask = b.type === 'wall' ? getWallMask(game.buildings, b.tx, b.ty) : 0;
      const stageIdx = b.built ? 4 : getConstructionStage(b).index;
      const sig = `${b.type}|${variant}|${wallMask}|${b.built ? 1 : 0}|${stageIdx}`;

      let rec = this.buildingMeshes.get(b.id);
      if (!rec || rec.sig !== sig) {
        if (rec) this.buildingsLayer.remove(rec.mesh);
        const mesh = createBuildingMesh3D(b.type, this.mats, {
          variant,
          wallMask,
          built: b.built,
          stageIdx,
        });
        const c = getBuildingCenter(b);
        mesh.position.set(worldToThreeX(c.x), 0, worldToThreeZ(c.y));
        this.buildingsLayer.add(mesh);
        rec = { mesh, sig };
        this.buildingMeshes.set(b.id, rec);
      } else {
        const c = getBuildingCenter(b);
        rec.mesh.position.set(worldToThreeX(c.x), 0, worldToThreeZ(c.y));
      }

      const refs = rec.mesh.userData.animRefs;
      if (refs) {
        const bPhase = (i + 1) * 1.37 + b.tx * 0.5 + b.ty * 0.3;
        // Real vertex-wave cloth fluttering on all banners!
        for (let f = 0; f < refs.flags.length; f++) {
          const fl = refs.flags[f];
          const pos = fl.geometry.attributes.position;
          const rest = fl.geometry.userData.restPos;
          const fw = fl.geometry.userData.width || 0.4;
          if (rest) {
            for (let vi = 0; vi < pos.count; vi++) {
              const rx = rest[vi * 3];
              const weight = rx / fw;
              const wave = Math.sin(game.time * 6.2 - weight * 4.5 + f + bPhase) * 0.065 * weight;
              pos.setZ(vi, wave);
            }
            pos.needsUpdate = true;
          }
          fl.rotation.y = Math.sin(game.time * 2.1 + bPhase) * 0.12;
        }
        // Flickering braziers & torches
        for (let t = 0; t < refs.flames.length; t++) {
          const fl = refs.flames[t];
          const flick = 0.85 + Math.sin(game.time * 13.5 + fl.seed) * 0.19;
          fl.outer.scale.set(flick, 0.88 + Math.cos(game.time * 16 + fl.seed) * 0.25, flick);
          fl.core.scale.setScalar(flick);
        }
        // Rotating quarry jib crane derrick
        for (let s = 0; s < refs.swivels.length; s++) {
          const sw = refs.swivels[s];
          sw.obj.rotation.y = sw.baseY + Math.sin(game.time * sw.speed + bPhase) * sw.amp;
        }
        // Gentle gold minecart roll along tracks
        for (let c = 0; c < refs.carts.length; c++) {
          const ct = refs.carts[c];
          ct.obj.position.z = ct.baseZ + Math.sin(game.time * ct.speed + bPhase) * ct.amp;
        }
        // Wind-rippled golden wheat field
        for (let cr = 0; cr < refs.crops.length; cr++) {
          refs.crops[cr].rotation.z = Math.sin(game.time * 2.4 + bPhase) * 0.018;
        }
        // Bubbling market fountain spout
        for (let fo = 0; fo < refs.fountains.length; fo++) {
          const fs = refs.fountains[fo];
          fs.scale.setScalar(0.85 + Math.abs(Math.sin(game.time * 7 + fo)) * 0.35);
          fs.position.y = 0.42 + Math.sin(game.time * 9 + fo) * 0.02;
        }
        // Collect world positions of active chimneys for rising smoke puffs
        if (b.built && refs.chimneys.length > 0) {
          for (let ch = 0; ch < refs.chimneys.length; ch++) {
            const p = refs.chimneys[ch];
            smokeAnchors.push({
              x: rec.mesh.position.x + p.x,
              y: rec.mesh.position.y + p.y,
              z: rec.mesh.position.z + p.z,
            });
          }
        }
      }
    }

    for (const [id, rec] of this.buildingMeshes) {
      if (!alive.has(id)) {
        this.buildingsLayer.remove(rec.mesh);
        this.buildingMeshes.delete(id);
      }
    }

    // Emit gentle rising smoke puffs from chimneys
    this.smokeTimer += dt;
    if (this.smokeTimer > 0.45 && smokeAnchors.length > 0 && this.smokePool.length < 36) {
      this.smokeTimer = 0;
      const pick = smokeAnchors[Math.floor(Math.random() * smokeAnchors.length)];
      const spr = new THREE.Sprite(this.mats.smokePuff.clone());
      spr.position.set(pick.x, pick.y, pick.z);
      spr.scale.setScalar(0.24);
      this.fxLayer.add(spr);
      this.smokePool.push({ spr, age: 0, life: 2.6 + Math.random() * 0.9, driftX: 0.28 + Math.random() * 0.14 });
    }
    for (let i = this.smokePool.length - 1; i >= 0; i--) {
      const s = this.smokePool[i];
      s.age += dt;
      if (s.age >= s.life) {
        this.fxLayer.remove(s.spr);
        s.spr.material.dispose();
        this.smokePool.splice(i, 1);
      } else {
        const k = s.age / s.life;
        s.spr.position.y += dt * 0.55;
        s.spr.position.x += dt * s.driftX;
        s.spr.scale.setScalar(0.22 + k * 0.65);
        s.spr.material.opacity = (1 - k) * 0.42;
      }
    }
  }

  resolveSoldierAction(u, moving) {
    if ((u.hurtAnimTimer || 0) > 0.04) return { action: 'hurt', ratio: 0 };
    if ((u.blockAnimTimer || 0) > 0.04) return { action: 'block', ratio: 0 };
    if ((u.attackAnimTimer || 0) > 0) {
      const dur = u.attackDuration || 0.34;
      const ratio = 1 - Math.max(0, Math.min(1, u.attackAnimTimer / dur));
      const isRanged = u.type === 'archer' || u.type === 'bandit_archer';
      return { action: isRanged ? 'attack_bow' : 'attack_melee', ratio };
    }
    return { action: moving ? 'walk' : 'idle', ratio: 0 };
  }

  resolveWorkerAction(w, moving, profKey) {
    if (moving) {
      return w.carrying && (w.carryingAmount || 0) > 0 ? 'carry_walk' : 'walk';
    }
    if (w.state === WORKER_STATE.CONSTRUCTING || w.state === WORKER_STATE.REPAIRING) {
      return w.workMode === 'saw' ? 'work_saw' : 'work_build';
    }
    if (w.state === WORKER_STATE.GATHERING) {
      if (profKey === 'farmer_unit') return 'gather_farm';
      if (profKey === 'miner_unit' || profKey === 'gold_miner_unit') return 'gather_mine';
      if (w.targetDeposit) {
        if (w.targetDeposit.terrain === TERRAIN.ROCK || w.targetDeposit.terrain === TERRAIN.GOLD) {
          return 'gather_mine';
        }
        return 'gather_chop';
      }
      return 'gather_chop';
    }
    return 'idle';
  }

  syncUnitsAndWorkers(game, dt) {
    const yawDamp = Math.min(1, dt * 12);

    // Build quick lookup maps for exact target facing
    const unitById = new Map();
    for (let i = 0; i < game.units.length; i++) unitById.set(game.units[i].id, game.units[i]);
    const bldgById = new Map();
    for (let i = 0; i < game.buildings.length; i++) bldgById.set(game.buildings[i].id, game.buildings[i]);

    // Soldiers, King, Royal Guard, Raiders
    const aliveUnits = new Set();
    for (let i = 0; i < game.units.length; i++) {
      const u = game.units[i];
      if (u.hp <= 0) continue;
      aliveUnits.add(u.id);
      let rec = this.unitMeshes.get(u.id);
      if (!rec || rec.key !== u.type) {
        if (rec) this.unitsLayer.remove(rec.mesh);
        const mesh = createUnitMesh3D(u.type, this.mats, { isWorker: false });
        const ring = new THREE.Mesh(
          this.selectionRingGeo,
          u.team === 'enemy' ? this.mats.ringRed : this.mats.ringGold
        );
        ring.scale.setScalar(u.type === 'king' ? 0.96 : 0.82);
        ring.position.y = 0.032;
        ring.visible = false;
        mesh.add(ring);
        mesh.userData.selRing = ring;
        this.unitsLayer.add(mesh);
        rec = { mesh, key: u.type, lastX: u.x, lastY: u.y, yaw: u.facing < 0 ? -Math.PI * 0.5 : Math.PI * 0.5 };
        this.unitMeshes.set(u.id, rec);
      }

      const dx = u.x - rec.lastX;
      const dy = u.y - rec.lastY;
      const distMoved = Math.hypot(dx, dy);
      const moving = distMoved > 0.06 || Math.hypot(u.vx || 0, u.vy || 0) > 2;

      let targetYaw = rec.yaw;
      const tu = u.targetUnitId ? unitById.get(u.targetUnitId) : null;
      const tb = u.targetBuildingId ? bldgById.get(u.targetBuildingId) : null;
      if ((u.attackAnimTimer || 0) > 0 && tu && tu.hp > 0) {
        targetYaw = Math.atan2(tu.x - u.x, tu.y - u.y);
      } else if ((u.attackAnimTimer || 0) > 0 && tb && tb.hp > 0) {
        const c = getBuildingCenter(tb);
        targetYaw = Math.atan2(c.x - u.x, c.y - u.y);
      } else if (distMoved > 0.05) {
        targetYaw = Math.atan2(dx, dy);
      }
      rec.yaw = dampAngle(rec.yaw, targetYaw, yawDamp);
      rec.lastX = u.x;
      rec.lastY = u.y;

      rec.mesh.position.set(worldToThreeX(u.x), 0, worldToThreeZ(u.y));
      rec.mesh.rotation.y = rec.yaw;
      if (rec.mesh.userData.selRing) {
        rec.mesh.userData.selRing.visible = Boolean(u.selected);
      }

      const { action, ratio } = this.resolveSoldierAction(u, moving);
      animateUnitMesh3D(rec.mesh, {
        action,
        attackRatio: ratio,
        time: game.time,
        phase: u.idlePhase || 0,
      });
    }
    for (const [id, rec] of this.unitMeshes) {
      if (!aliveUnits.has(id)) {
        this.unitsLayer.remove(rec.mesh);
        this.unitMeshes.delete(id);
      }
    }

    // Workers (professions + exact facing toward trees/rocks/gold/buildings + carry cradle!)
    const aliveWorkers = new Set();
    for (let i = 0; i < game.workers.length; i++) {
      const w = game.workers[i];
      aliveWorkers.add(w.id);
      const profKey = getWorkerSpriteKey(w, game.buildings);
      let rec = this.workerMeshes.get(w.id);
      if (!rec || rec.key !== profKey) {
        if (rec) this.unitsLayer.remove(rec.mesh);
        const mesh = createUnitMesh3D('worker', this.mats, { isWorker: true, profession: profKey });
        const ring = new THREE.Mesh(this.selectionRingGeo, this.mats.ringGold);
        ring.scale.setScalar(0.76);
        ring.position.y = 0.032;
        ring.visible = false;
        mesh.add(ring);
        mesh.userData.selRing = ring;
        this.unitsLayer.add(mesh);
        rec = { mesh, key: profKey, lastX: w.x, lastY: w.y, yaw: 0 };
        this.workerMeshes.set(w.id, rec);
      }

      const dx = w.x - rec.lastX;
      const dy = w.y - rec.lastY;
      const distMoved = Math.hypot(dx, dy);
      const moving =
        w.state === WORKER_STATE.MOVING ||
        w.state === WORKER_STATE.RETURNING ||
        w.state === WORKER_STATE.TRANSPORTING ||
        distMoved > 0.06;

      let targetYaw = rec.yaw;
      if (!moving && w.state === WORKER_STATE.GATHERING && w.targetDeposit) {
        const nx = (w.targetDeposit.tx + 0.5) * TILE_SIZE;
        const ny = (w.targetDeposit.ty + 0.5) * TILE_SIZE;
        targetYaw = Math.atan2(nx - w.x, ny - w.y);
      } else if (!moving && (w.state === WORKER_STATE.CONSTRUCTING || w.state === WORKER_STATE.REPAIRING) && w.taskBuildingId) {
        const tb = bldgById.get(w.taskBuildingId);
        if (tb) {
          const c = getBuildingCenter(tb);
          targetYaw = Math.atan2(c.x - w.x, c.y - w.y);
        }
      } else if (!moving && w.state === WORKER_STATE.GATHERING && w.workplaceId) {
        const wb = bldgById.get(w.workplaceId);
        if (wb) {
          const c = getBuildingCenter(wb);
          targetYaw = Math.atan2(c.x - w.x, c.y - w.y);
        }
      } else if (distMoved > 0.05) {
        targetYaw = Math.atan2(dx, dy);
      }
      rec.yaw = dampAngle(rec.yaw, targetYaw, yawDamp);
      rec.lastX = w.x;
      rec.lastY = w.y;

      rec.mesh.position.set(worldToThreeX(w.x), 0, worldToThreeZ(w.y));
      rec.mesh.rotation.y = rec.yaw;
      if (rec.mesh.userData.selRing) {
        rec.mesh.userData.selRing.visible = Boolean(w.selected || game.selectedWorkerId === w.id);
      }

      const carryRes = w.carrying && (typeof w.carrying === 'string' ? w.carrying : w.carrying.amount > 0 ? w.carrying.type : null);
      updateUnitCarryMesh(rec.mesh, carryRes || null, this.mats);

      animateUnitMesh3D(rec.mesh, {
        action: this.resolveWorkerAction(w, moving, profKey),
        time: game.time,
        phase: w.idlePhase || 0,
      });
    }
    for (const [id, rec] of this.workerMeshes) {
      if (!aliveWorkers.has(id)) {
        this.unitsLayer.remove(rec.mesh);
        this.workerMeshes.delete(id);
      }
    }

    // 3D Fallen Corpses (smooth collapse tilt onto ground + gradual fade)
    const corpses = game.corpses || [];
    const aliveCorpses = new Set();
    for (let i = 0; i < corpses.length; i++) {
      const cp = corpses[i];
      const ck = `${cp.id || i}:${cp.x.toFixed(0)}:${cp.y.toFixed(0)}`;
      aliveCorpses.add(ck);
      let cm = this.corpseMeshes.get(ck);
      if (!cm) {
        cm = createUnitMesh3D(cp.type || 'raider', this.mats, { isWorker: false });
        cm.position.set(worldToThreeX(cp.x), 0, worldToThreeZ(cp.y));
        cm.rotation.y = (i * 1.9) % (Math.PI * 2);
        cm.userData.fallT = 0;
        this.unitsLayer.add(cm);
        this.corpseMeshes.set(ck, cm);
      }
      cm.userData.fallT = Math.min(1, (cm.userData.fallT || 0) + dt * 2.8);
      const ease = 1 - Math.pow(1 - cm.userData.fallT, 3);
      cm.rotation.x = -ease * (Math.PI * 0.48);
      cm.position.y = ease * 0.08;
    }
    for (const [ck, cm] of this.corpseMeshes) {
      if (!aliveCorpses.has(ck)) {
        this.unitsLayer.remove(cm);
        this.corpseMeshes.delete(ck);
      }
    }
  }

  syncPlacementGhost(game) {
    if (game.commandMode !== COMMAND_MODES.BUILDING || !game.placingType || !game.hoverTile) {
      if (this.ghost.mesh) this.ghost.mesh.visible = false;
      return;
    }
    const def = BUILDING_DEFS[game.placingType];
    if (!def) return;
    const variant = game.placingType === 'house' ? (game.placingVariant || 0) : 0;
    const gKey = `${def.id}:${variant}`;
    if (this.ghost.key !== gKey) {
      if (this.ghost.mesh) this.fxLayer.remove(this.ghost.mesh);
      const m = createBuildingMesh3D(def.id, this.mats, { variant, built: true, stageIdx: 4 });
      this.fxLayer.add(m);
      this.ghost = { key: gKey, mesh: m };
    }
    const { tx, ty } = game.hoverTile;
    const res = game.world.canPlaceBuilding(def, tx, ty, game.buildings, null);
    const valid = res.ok && game.canAfford(def.cost);
    const tintMat = valid ? this.mats.ghostValid : this.mats.ghostInvalid;

    this.ghost.mesh.visible = true;
    this.ghost.mesh.position.set(
      tx + def.width * 0.5 - MAP_COLS * 0.5,
      0.04,
      ty + def.height * 0.5 - MAP_ROWS * 0.5
    );
    this.ghost.mesh.traverse((child) => {
      if (child.isMesh) {
        child.material = tintMat;
        child.castShadow = false;
      }
    });
  }

  syncSelectionIndicators(game) {
    const selB = game.selectedBuildingId
      ? game.buildings.find((b) => b.id === game.selectedBuildingId && b.hp > 0)
      : null;
    if (selB) {
      const c = getBuildingCenter(selB);
      this.activeSelRing.visible = true;
      this.activeSelRing.position.set(worldToThreeX(c.x), 0.05, worldToThreeZ(c.y));
      this.activeSelRing.scale.setScalar(Math.max(selB.width, selB.height) * 1.25);

      const def = BUILDING_DEFS[selB.type];
      if (def && def.attackRange) {
        this.rangeRingMesh.visible = true;
        this.rangeRingMesh.position.set(worldToThreeX(c.x), 0.055, worldToThreeZ(c.y));
        this.rangeRingMesh.scale.setScalar(def.attackRange / TILE_SIZE);
      } else {
        this.rangeRingMesh.visible = false;
      }
    } else {
      this.activeSelRing.visible = false;
      this.rangeRingMesh.visible = false;
    }

    if (game.selectedDeposit) {
      this.activeDepositRing.visible = true;
      this.activeDepositRing.position.set(
        game.selectedDeposit.tx - MAP_COLS * 0.5 + 0.5,
        0.05,
        game.selectedDeposit.ty - MAP_ROWS * 0.5 + 0.5
      );
      this.activeDepositRing.scale.setScalar(1.12);
    } else {
      this.activeDepositRing.visible = false;
    }
  }

  syncEffects(game, dt) {
    // Update drifting biome weather (snow / desert dust / pollen)
    if (this.weatherPoints && this.weatherVel) {
      const pos = this.weatherPoints.geometry.attributes.position;
      const halfX = (MAP_COLS + 10) * 0.5;
      const halfZ = (MAP_ROWS + 10) * 0.5;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i) + this.weatherVel[i * 3] * dt;
        let y = pos.getY(i) + this.weatherVel[i * 3 + 1] * dt;
        let z = pos.getZ(i) + this.weatherVel[i * 3 + 2] * dt;
        if (y < 0.1 || y > 9.5) y = 8.8;
        if (x > halfX) x = -halfX;
        if (z > halfZ) z = -halfZ;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
    }

    // Arrows in 3D parabolic flight
    const arrows = game.projectiles || [];
    while (this.arrowPool.length < arrows.length) {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(this.arrowGeo, this.mats.oak);
      const tip = new THREE.Mesh(this.arrowTipGeo, this.mats.steel);
      tip.position.z = 0.24;
      g.add(shaft, tip);
      this.fxLayer.add(g);
      this.arrowPool.push(g);
    }
    for (let i = 0; i < this.arrowPool.length; i++) {
      const g = this.arrowPool[i];
      if (i >= arrows.length) {
        g.visible = false;
        continue;
      }
      const p = arrows[i];
      const t = Math.max(0, Math.min(1, p.progress || 0));
      const arc = Math.sin(t * Math.PI) * ((p.arcHeight || 16) / TILE_SIZE) * 1.45;
      g.visible = true;
      g.position.set(worldToThreeX(p.x), 0.58 + arc, worldToThreeZ(p.y));
      g.rotation.y = Math.atan2(p.targetX - p.startX, p.targetY - p.startY);
      g.rotation.x = -(0.5 - t) * 0.9;
    }

    // 3D particles (sparks, wood chips, dust, stone rubble)
    const parts = game.particles || [];
    while (this.particlePool.length < parts.length) {
      const m = new THREE.Mesh(this.particleGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
      this.fxLayer.add(m);
      this.particlePool.push(m);
    }
    for (let i = 0; i < this.particlePool.length; i++) {
      const m = this.particlePool[i];
      if (i >= parts.length) {
        m.visible = false;
        continue;
      }
      const p = parts[i];
      const ratio = Math.max(0, p.life / (p.maxLife || 0.5));
      m.visible = true;
      m.position.set(worldToThreeX(p.x), 0.36 + (1 - ratio) * 0.85, worldToThreeZ(p.y));
      m.scale.setScalar(Math.max(0.4, (p.size || 2) * 0.52 * ratio));
      m.material.color.set(p.color || '#ffffff');
      m.material.opacity = ratio;
    }

    // Ground order ripples
    const ripples = game.ripples || [];
    while (this.ripplePool.length < ripples.length) {
      const m = new THREE.Mesh(this.rippleGeo, new THREE.MeshBasicMaterial({ color: 0xf6df82, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      this.fxLayer.add(m);
      this.ripplePool.push(m);
    }
    for (let i = 0; i < this.ripplePool.length; i++) {
      const m = this.ripplePool[i];
      if (i >= ripples.length) {
        m.visible = false;
        continue;
      }
      const r = ripples[i];
      const progress = 1 - Math.max(0, r.life / (r.maxLife || 0.45));
      m.visible = true;
      m.position.set(worldToThreeX(r.x), 0.055, worldToThreeZ(r.y));
      m.scale.setScalar(0.6 + progress * 2.2);
      m.material.color.set(r.color || '#f6df82');
      m.material.opacity = (1 - progress) * 0.85;
    }
  }

  renderOverlay2D(game) {
    const ctx = this.overlayCtx;
    if (!ctx) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    for (let i = 0; i < game.buildings.length; i++) {
      const b = game.buildings[i];
      if (b.hp <= 0) continue;
      if (b.built && b.hp >= b.maxHp && b.id !== game.selectedBuildingId) continue;
      const c = getBuildingCenter(b);
      const topY = b.type === 'keep' ? 4.0 : b.type === 'watchtower' ? 2.9 : 1.85;
      const pt = this.worldToScreen(c.x, c.y, game.camera, topY);
      if (pt.x < -60 || pt.x > this.viewW + 60 || pt.y < -40 || pt.y > this.viewH + 40) continue;
      const w = b.width >= 3 ? 52 : b.width === 2 ? 40 : 28;
      const ratio = b.built ? b.hp / b.maxHp : b.buildProgress / Math.max(0.01, b.buildTime);
      this.drawBar(ctx, pt.x - w * 0.5, pt.y, w, ratio, !b.built);
    }

    for (let i = 0; i < game.units.length; i++) {
      const u = game.units[i];
      if (u.hp <= 0) continue;
      if (!u.selected && u.hp >= u.maxHp) continue;
      const pt = this.worldToScreen(u.x, u.y, game.camera, u.type === 'king' ? 1.56 : 1.3);
      if (pt.x < -40 || pt.x > this.viewW + 40 || pt.y < -30 || pt.y > this.viewH + 30) continue;
      this.drawBar(ctx, pt.x - 13, pt.y, 26, u.hp / Math.max(1, u.maxHp), false);
    }

    if (game.popups && game.popups.length > 0) {
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < game.popups.length; i++) {
        const f = game.popups[i];
        const pt = this.worldToScreen(f.x, f.y, game.camera, 1.55);
        const alpha = Math.max(0, Math.min(1, f.life / (f.maxLife || 0.85)));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#180f08';
        ctx.fillText(f.text, pt.x + 1, pt.y + 1);
        ctx.fillStyle = f.color || '#ffe17a';
        ctx.fillText(f.text, pt.x, pt.y);
      }
      ctx.globalAlpha = 1;
    }

    if (game.selectBox) {
      const { x0, y0, x1, y1 } = game.selectBox;
      const rx = Math.min(x0, x1);
      const ry = Math.min(y0, y1);
      const rw = Math.abs(x1 - x0);
      const rh = Math.abs(y1 - y0);
      ctx.fillStyle = 'rgba(248, 212, 102, 0.16)';
      ctx.strokeStyle = 'rgba(248, 212, 102, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
    }

    renderDebugOverlay(ctx, game, game.camera);
  }

  drawBar(ctx, x, y, w, ratio, isBuild) {
    const clamped = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = '#180f0b';
    ctx.fillRect(x - 1, y - 1, w + 2, 6);
    ctx.fillStyle = '#3d261a';
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = isBuild ? '#4c94db' : clamped > 0.55 ? '#65b34b' : clamped > 0.28 ? '#e3b33d' : '#d14334';
    ctx.fillRect(x, y, Math.max(1, Math.round(w * clamped)), 4);
  }

  renderMinimap(canvas, game) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const sx = w / MAP_COLS;
    const sy = h / MAP_ROWS;
    const b = this.mats ? this.mats.biome : null;

    ctx.fillStyle = b ? b.groundBase : '#567038';
    ctx.fillRect(0, 0, w, h);

    for (let ty = 0; ty < game.world.rows; ty++) {
      for (let tx = 0; tx < game.world.cols; tx++) {
        const t = game.world.tiles[ty][tx];
        if (t === TERRAIN.GRASS) continue;
        if (t === TERRAIN.ROAD) ctx.fillStyle = b ? b.roadBase : '#b5996e';
        else if (t === TERRAIN.WATER) ctx.fillStyle = '#2c789c';
        else if (t === TERRAIN.TREE) ctx.fillStyle = '#2e5224';
        else if (t === TERRAIN.ROCK) ctx.fillStyle = '#8b8e91';
        else if (t === TERRAIN.GOLD) ctx.fillStyle = '#e6bd42';
        ctx.fillRect(tx * sx, ty * sy, sx + 0.5, sy + 0.5);
      }
    }

    for (const bldg of game.buildings) {
      if (bldg.hp <= 0) continue;
      ctx.fillStyle = bldg.type === 'keep' ? '#f6d567' : '#d9ccb2';
      ctx.fillRect(bldg.tx * sx, bldg.ty * sy, bldg.width * sx, bldg.height * sy);
    }

    for (const u of game.units) {
      if (u.hp <= 0) continue;
      ctx.fillStyle = u.team === 'enemy' ? '#e3483b' : u.type === 'king' ? '#ffe066' : '#58a8ff';
      ctx.fillRect((u.x / TILE_SIZE) * sx - 1.5, (u.y / TILE_SIZE) * sy - 1.5, 3, 3);
    }

    const cx = (game.camera.x / WORLD_WIDTH) * w;
    const cy = (game.camera.y / WORLD_HEIGHT) * h;
    ctx.strokeStyle = '#ffe582';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.stroke();
    const yaw = game.camera.yaw || 0;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - Math.sin(yaw) * 10, cy - Math.cos(yaw) * 10);
    ctx.stroke();
  }

  render(game) {
    const gl = this.webgl.getContext();
    if (this.contextLost || !gl || gl.isContextLost()) return;

    this.rebuildWorld(game);

    const now = game.time || 0;
    const dt = Math.min(0.08, Math.max(0.004, now - this.lastTime || 0.016));
    this.lastTime = now;

    // Live scrolling water ripple bump map + subtle shimmer
    if (this.mats && this.mats.waterBump) {
      this.mats.waterBump.offset.x = (now * 0.05) % 1;
      this.mats.waterBump.offset.y = (now * 0.03) % 1;
    }
    if (this.terrainGroup && this.terrainGroup.userData.waterMeshes) {
      const wm = this.terrainGroup.userData.waterMeshes;
      for (let i = 0; i < wm.length; i++) {
        wm[i].position.y = Math.sin(now * 1.9 + i) * 0.012;
      }
    }

    this.syncNodes(game);
    this.syncBuildings(game, dt);
    this.syncUnitsAndWorkers(game, dt);
    this.syncSelectionIndicators(game);
    this.syncPlacementGhost(game);
    this.syncEffects(game, dt);

    this.updateCamera3D(game.camera);
    this.webgl.render(this.scene, this.camera3d);
    this.renderOverlay2D(game);

    const compassEl = document.getElementById('compass-needle');
    if (compassEl) {
      const deg = ((game.camera.yaw || 0) * 180) / Math.PI;
      compassEl.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    }
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.smokePool.forEach((s) => s.spr.material.dispose());
    if (this.overlayCanvas && this.overlayCanvas.parentNode) {
      this.overlayCanvas.parentNode.removeChild(this.overlayCanvas);
    }
    if (this.mats) this.mats.dispose();
    if (this.envRT) this.envRT.dispose();
    this.webgl.dispose();
  }
}
