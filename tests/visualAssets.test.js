import test from 'node:test';
import assert from 'node:assert/strict';

import { BUILDING_DEFS, CONSTRUCTION_STAGES } from '../js/config.js';
import { getConstructionStage } from '../js/buildings.js';
import { MATERIALS, getRamp } from '../js/art/materials.js';
import * as C from '../js/art/components.js';
import {
  ALL_BUILDING_TYPES,
  BUILDING_RECIPES,
  getBuildingVariant,
  getDamageTier,
  getStageRatios,
  getVariantCount,
} from '../js/art/buildingDefs.js';

function makeMockCtx() {
  return {
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillRect() {},
    drawImage() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    arc() {},
    stroke() {},
    fill() {},
  };
}

test('5 progressive construction stages map cleanly across 0–100%', () => {
  assert.equal(CONSTRUCTION_STAGES.length, 5);
  assert.deepEqual(
    CONSTRUCTION_STAGES.map((s) => s.label),
    ['Foundation', 'Frame', 'Walls', 'Roof', 'Finishing']
  );

  const b = { buildTime: 10, buildProgress: 0 };
  assert.equal(getConstructionStage({ ...b, buildProgress: 1.0 }).index, 0);
  assert.equal(getConstructionStage({ ...b, buildProgress: 3.0 }).index, 1);
  assert.equal(getConstructionStage({ ...b, buildProgress: 5.5 }).index, 2);
  assert.equal(getConstructionStage({ ...b, buildProgress: 7.5 }).index, 3);
  assert.equal(getConstructionStage({ ...b, buildProgress: 9.5 }).index, 4);
  assert.equal(getConstructionStage({ ...b, buildProgress: 10.0 }).index, 4);
});

test('all 12 buildings have modular recipes and valid stage ratios', () => {
  const expected = Object.keys(BUILDING_DEFS);
  for (const type of expected) {
    assert.ok(BUILDING_RECIPES[type], `Missing modular recipe for ${type}`);
    const rec = BUILDING_RECIPES[type];
    assert.ok(rec.canvasW > 0 && rec.canvasH > 0);
    assert.ok(rec.drawW > 0 && rec.drawH > 0);
    assert.ok(rec.debris && rec.debris.count > 0);
  }
  assert.equal(ALL_BUILDING_TYPES.length, expected.length);

  for (let st = 0; st <= 5; st++) {
    const r = getStageRatios(st);
    assert.ok(r.foundation >= 0 && r.foundation <= 1);
    assert.ok(r.walls >= 0 && r.walls <= 1);
    assert.ok(r.roof >= 0 && r.roof <= 1);
  }
});

test('house supports 3 distinct deterministic variants across neighboring tiles', () => {
  assert.equal(getVariantCount('house'), 3);
  const seen = new Set();
  for (let tx = 0; tx < 6; tx++) {
    for (let ty = 0; ty < 6; ty++) {
      const v = getBuildingVariant({ type: 'house', tx, ty });
      assert.ok(v >= 0 && v < 3);
      seen.add(v);
      // Deterministic repeat call
      assert.equal(getBuildingVariant({ type: 'house', tx, ty }), v);
    }
  }
  assert.equal(seen.size, 3, 'Expected all 3 house variants to appear');
});

test('damage tiers step cleanly across intact, light, moderate, and heavy states', () => {
  assert.equal(getDamageTier({ built: false, hp: 10, maxHp: 100 }), 0);
  assert.equal(getDamageTier({ built: true, hp: 100, maxHp: 100 }), 0);
  assert.equal(getDamageTier({ built: true, hp: 80, maxHp: 100 }), 0);
  assert.equal(getDamageTier({ built: true, hp: 60, maxHp: 100 }), 1);
  assert.equal(getDamageTier({ built: true, hp: 40, maxHp: 100 }), 2);
  assert.equal(getDamageTier({ built: true, hp: 15, maxHp: 100 }), 3);
});

test('every building recipe executes cleanly across all 6 stages and 4 damage tiers', () => {
  const ctx = makeMockCtx();
  for (const type of ALL_BUILDING_TYPES) {
    const rec = BUILDING_RECIPES[type];
    const variants = rec.variants || [null];
    for (let v = 0; v < variants.length; v++) {
      for (let st = 0; st <= 5; st++) {
        for (let dmg = 0; dmg <= (st === 5 ? 3 : 0); dmg++) {
          rec.build(ctx, C, {
            stage: st,
            damageTier: dmg,
            variant: v,
            variantDef: variants[v],
            mask: type === 'wall' ? (st * 3) % 16 : 10,
          });
        }
      }
    }
  }
});

test('all core material ramps exist with 7 stops', () => {
  const required = [
    'limestone', 'darkStone', 'roughStone', 'brick', 'wood', 'oakTimber',
    'thatch', 'clayTile', 'slateTile', 'iron', 'steel', 'copper', 'gold',
    'fabricBlue', 'fabricRed', 'fabricGreen', 'leather', 'grass',
  ];
  for (const name of required) {
    assert.ok(Array.isArray(MATERIALS[name]), `Missing material ramp: ${name}`);
    assert.equal(getRamp(name).length, 7, `Expected 7-stop ramp for ${name}`);
  }
});
