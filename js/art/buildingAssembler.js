// Crownhold — Modular Building Assembler & Offscreen Canvas Cache
// Compiles declarative BUILDING_RECIPES into crisp cached <canvas> sprites keyed by
// (type, variant, stage, damageTier[, mask]). Zero per-frame component redrawing!

import { makeArtCanvas } from './materials.js';
import * as C from './components.js';
import { BUILDING_RECIPES, ALL_BUILDING_TYPES } from './buildingDefs.js';

export class BuildingAssembler {
  constructor() {
    this.cache = new Map();
  }

  getKey(type, variant = 0, stage = 5, damageTier = 0, mask = 10) {
    if (type === 'wall' && stage >= 5) {
      return `wall_m${mask}_s${stage}_d${damageTier}`;
    }
    return `${type}_v${variant}_s${stage}_d${damageTier}`;
  }

  getSprite(type, opts = {}) {
    const recipe = BUILDING_RECIPES[type];
    if (!recipe) return null;

    const variantCount = recipe.variants ? recipe.variants.length : 1;
    const variant = Math.abs(opts.variant || 0) % variantCount;
    const stage = opts.stage === undefined ? 5 : Math.max(0, Math.min(5, opts.stage));
    const damageTier = stage < 5 ? 0 : Math.max(0, Math.min(3, opts.damageTier || 0));
    const mask = opts.mask === undefined ? 10 : opts.mask;

    const key = this.getKey(type, variant, stage, damageTier, mask);
    const cached = this.cache.get(key);
    if (cached) return cached;

    const { c, ctx } = makeArtCanvas(recipe.canvasW, recipe.canvasH);
    const variantDef = recipe.variants ? recipe.variants[variant] : null;
    recipe.build(ctx, C, { stage, damageTier, variant, variantDef, mask });

    this.cache.set(key, c);
    return c;
  }

  prewarmCommon() {
    // Pre-cache completed stage 5 variants and walls so first frame renders with zero hitch
    for (const type of ALL_BUILDING_TYPES) {
      const recipe = BUILDING_RECIPES[type];
      if (type === 'wall') {
        for (let m = 0; m < 16; m++) {
          this.getSprite('wall', { stage: 5, damageTier: 0, mask: m });
          this.getSprite('wall', { stage: 5, damageTier: 2, mask: m });
        }
        continue;
      }
      const vc = recipe.variants ? recipe.variants.length : 1;
      for (let v = 0; v < vc; v++) {
        this.getSprite(type, { variant: v, stage: 5, damageTier: 0 });
      }
    }
  }

  getCacheSize() {
    return this.cache.size;
  }

  clear() {
    this.cache.clear();
  }
}

export function createBuildingSpriteBundle() {
  const assembler = new BuildingAssembler();
  assembler.prewarmCommon();

  const buildings = {};
  const buildingVariants = {};
  const constructionStages = {};

  for (const type of ALL_BUILDING_TYPES) {
    if (type === 'wall' || type === 'farm') continue;
    const recipe = BUILDING_RECIPES[type];
    const vc = recipe.variants ? recipe.variants.length : 1;
    buildingVariants[type] = [];
    for (let v = 0; v < vc; v++) {
      buildingVariants[type].push(assembler.getSprite(type, { variant: v, stage: 5, damageTier: 0 }));
    }
    buildings[type] = buildingVariants[type][0];
    // Pre-build all 5 construction stages (0..4)
    constructionStages[type] = [0, 1, 2, 3, 4].map((st) =>
      assembler.getSprite(type, { variant: 0, stage: st, damageTier: 0 })
    );
  }

  // Farm & Wall 5-stage construction arrays
  constructionStages.farm = [0, 1, 2, 3, 4].map((st) =>
    assembler.getSprite('farm', { variant: 0, stage: st, damageTier: 0 })
  );
  constructionStages.wall = [0, 1, 2, 3, 4].map((st) =>
    assembler.getSprite('wall', { variant: 0, stage: st, damageTier: 0, mask: 10 })
  );

  const walls = [];
  const wallsDamaged = [];
  for (let m = 0; m < 16; m++) {
    walls.push(assembler.getSprite('wall', { stage: 5, damageTier: 0, mask: m }));
    wallsDamaged.push(assembler.getSprite('wall', { stage: 5, damageTier: 2, mask: m }));
  }

  return {
    assembler,
    buildings,
    buildingVariants,
    constructionStages,
    walls,
    wallsDamaged,
  };
}
