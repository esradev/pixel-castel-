// Crownhold — Declarative Modular Building Assembly Definitions
// Defines ALL 12 building types as layered compositions of reusable components.
// Same recipe drives: 5 construction stages (0..4), complete (5), variants, damage tiers (0..3), and collapse debris.
// Pure ES6+ module. Safe to import in Node tests.

// Helper to map construction stage (0..5) to continuous fill ratios for walls/foundations/roofs
// Stage 0: Foundation (0-20%), Stage 1: Frame (20-40%), Stage 2: Walls (40-65%),
// Stage 3: Roof (65-85%), Stage 4: Finishing (85-99%), Stage 5: Complete (100%)
export function getStageRatios(stage) {
  switch (stage) {
    case 0: return { foundation: 0.65, frame: 0.0, walls: 0.0, rafters: 0.0, roof: 0.0, finish: 0.0, scaffolding: true };
    case 1: return { foundation: 1.0, frame: 1.0, walls: 0.15, rafters: 0.0, roof: 0.0, finish: 0.0, scaffolding: true };
    case 2: return { foundation: 1.0, frame: 1.0, walls: 0.78, rafters: 0.25, roof: 0.0, finish: 0.0, scaffolding: true };
    case 3: return { foundation: 1.0, frame: 1.0, walls: 1.0, rafters: 1.0, roof: 0.72, finish: 0.15, scaffolding: true };
    case 4: return { foundation: 1.0, frame: 1.0, walls: 1.0, rafters: 1.0, roof: 1.0, finish: 0.75, scaffolding: true };
    default: return { foundation: 1.0, frame: 1.0, walls: 1.0, rafters: 0.0, roof: 1.0, finish: 1.0, scaffolding: false };
  }
}

export function getDamageTier(b) {
  if (!b || !b.built || b.maxHp <= 0) return 0;
  const ratio = b.hp / b.maxHp;
  if (ratio >= 0.75) return 0;
  if (ratio >= 0.50) return 1;
  if (ratio >= 0.25) return 2;
  return 3;
}

// Deterministic visual variant so neighboring houses naturally look varied across reloads & old saves
export function getBuildingVariant(b) {
  if (!b) return 0;
  if (Number.isInteger(b.variant)) return Math.abs(b.variant) % getVariantCount(b.type);
  const count = getVariantCount(b.type);
  if (count <= 1) return 0;
  const seed = Math.abs((b.tx || 0) * 73 + (b.ty || 0) * 31 + ((b.tx || 0) ^ (b.ty || 0)) * 17);
  return seed % count;
}

export function getVariantCount(type) {
  const def = BUILDING_RECIPES[type];
  return def && def.variants ? def.variants.length : 1;
}

// ---------------------------------------------------------------------------
// Declarative Recipe Catalog (draw dimensions match existing game hitboxes 1:1)
// ---------------------------------------------------------------------------
export const BUILDING_RECIPES = {
  // ===== 1. HOUSE (Reference building with 3 distinct medieval variants!) =====
  house: {
    canvasW: 72,
    canvasH: 92,
    drawOffsetX: -2,
    drawOffsetY: -14,
    drawW: 36,
    drawH: 46,
    debris: { stone: 'limestone', wood: 'oakTimber', roof: 'clayTile', count: 14 },
    variants: [
      { id: 'cottage_clay', wallKind: 'plaster', wallMat: 'plaster', roofMat: 'clayTile', roofStyle: 'tile', shutterMat: 'fabricRed', prop: 'flowerbox' },
      { id: 'stone_slate', wallKind: 'stone', wallMat: 'limestone', roofMat: 'slateTile', roofStyle: 'slate', shutterMat: 'fabricBlue', prop: 'barrel' },
      { id: 'timber_thatch', wallKind: 'timber', wallMat: 'plaster', roofMat: 'thatch', roofStyle: 'thatch', shutterMat: 'fabricGreen', prop: 'woodpile' },
    ],
    build(ctx, C, { stage, damageTier, variantDef }) {
      const r = getStageRatios(stage);
      const { wallKind, wallMat, roofMat, roofStyle, shutterMat, prop } = variantDef;

      // Ground shadow & stakes at Stage 0
      if (stage === 0) {
        C.stakesAndString(ctx, 8, 52, 56, 32);
        C.stoneFoundation(ctx, 10, 56, 52, 26, 'roughStone', 11, r.foundation);
        C.masonryStack(ctx, 6, 74);
        C.timberStack(ctx, 48, 76, 16);
        return;
      }

      // Base foundation
      C.stoneFoundation(ctx, 10, 58, 52, 24, 'roughStone', 11, 1);

      // Structural timber posts (Stage 1+)
      if (stage === 1) {
        C.timberPost(ctx, 11, 38, 4, 42, 'oakTimber');
        C.timberPost(ctx, 57, 38, 4, 42, 'oakTimber');
        C.timberPost(ctx, 34, 32, 4, 48, 'oakTimber');
        C.timberBeam(ctx, 10, 42, 52, 4, 'oakTimber');
        C.timberBeam(ctx, 10, 58, 52, 4, 'oakTimber');
        C.roofRafters(ctx, 10, 22, 52, 20, 'plankLight', 0.65);
        C.scaffolding(ctx, 4, 42, 10, 38, 1);
        C.ladder(ctx, 56, 44, 34);
        C.wheelbarrow(ctx, 18, 74, 'limestone');
        return;
      }

      // Walls (Stage 2+): varied material per variant!
      const wallY = 44;
      const wallH = 38;
      if (wallKind === 'stone') {
        C.stoneWall(ctx, 11, wallY, 50, wallH, { mat: wallMat, fillRatio: r.walls, damageTier, seed: 23 });
      } else if (wallKind === 'timber') {
        C.timberPlanks(ctx, 11, wallY + 18, 50, wallH - 18, { mat: 'wood', fillRatio: Math.min(1, r.walls * 1.25), damageTier, seed: 19 });
        if (r.walls > 0.35) {
          C.stoneWall(ctx, 11, wallY, 50, 20, { mat: wallMat, fillRatio: (r.walls - 0.3) / 0.7, mossBase: false, damageTier, seed: 14 });
        }
      } else {
        // Classic wattle-and-daub plaster with stone plinth
        C.stoneWall(ctx, 11, 66, 50, 16, { mat: 'roughStone', fillRatio: Math.min(1, r.walls * 1.6), damageTier, seed: 7 });
        if (r.walls > 0.3) {
          C.stoneWall(ctx, 11, wallY, 50, 24, { mat: wallMat, fillRatio: Math.min(1, (r.walls - 0.25) / 0.75), mossBase: false, border: true, damageTier, seed: 13 });
        }
      }

      // Half-timber framing beams visible once walls start rising
      if (stage >= 2) {
        C.timberPost(ctx, 11, wallY, 4, wallH, 'oakTimber');
        C.timberPost(ctx, 57, wallY, 4, wallH, 'oakTimber');
        if (wallKind !== 'stone') {
          C.timberBeam(ctx, 11, 60, 50, 3, 'oakTimber');
          C.timberPost(ctx, 29, wallY, 3, 18, 'oakTimber');
          C.timberPost(ctx, 41, wallY, 3, 18, 'oakTimber');
        }
      }

      // Rafters & Roof (Stage 3+)
      if (stage === 2) {
        C.scaffolding(ctx, 5, 36, 12, 44, 2);
        C.ladder(ctx, 55, 38, 42);
        C.masonryStack(ctx, 46, 74);
        return;
      }

      if (stage === 3) {
        C.roofRafters(ctx, 8, 16, 56, 30, 'oakTimber', 1);
        C.pitchedRoof(ctx, 10, 16, 52, 30, { mat: roofMat, style: roofStyle, fillRatio: r.roof, damageTier: 0, seed: 29 });
        C.scaffolding(ctx, 4, 34, 12, 46, 2);
        C.toolBox(ctx, 48, 76);
        return;
      }

      // Full Roof & Chimney (Stage 4 & 5)
      C.chimney(ctx, 44, 10, 9, 20, 'brick', damageTier);
      C.pitchedRoof(ctx, 10, 16, 52, 30, { mat: roofMat, style: roofStyle, fillRatio: 1, damageTier, seed: 29 });

      // Finishing details: door, windows, shutters, cozy yard prop
      C.woodDoor(ctx, 30, 62, 12, 20, { ironBands: true, arched: true });
      const winBroken = damageTier >= 2;
      C.windowFrame(ctx, 17, 52, 9, 8, { lit: !winBroken && damageTier < 3, shutters: true, shutterMat, broken: winBroken });
      C.windowFrame(ctx, 46, 52, 9, 8, { lit: damageTier < 2, shutters: true, shutterMat, broken: damageTier >= 3 });

      if (prop === 'flowerbox') {
        C.flowerBox(ctx, 15, 61, 13);
      } else if (prop === 'barrel') {
        C.barrel(ctx, 52, 71, 8, 11);
      } else {
        C.woodPile(ctx, 46, 72, 2, 3);
      }

      // Stage 4 finishing still shows light ladder/tools
      if (stage === 4) {
        C.ladder(ctx, 54, 42, 40);
        C.sawhorse(ctx, 10, 76);
      } else if (damageTier >= 3) {
        C.stoneRubble(ctx, 8, 74, 56, 12, 'roughStone', 55);
      }
    },
  },

  // ===== 2. KEEP (Royal 3x3 Stone Citadel) =====
  keep: {
    canvasW: 192,
    canvasH: 236,
    drawOffsetX: 0,
    drawOffsetY: -22,
    drawW: 96,
    drawH: 118,
    debris: { stone: 'limestone', wood: 'oakTimber', roof: 'slateTile', count: 28 },
    build(ctx, C, { stage, damageTier }) {
      const r = getStageRatios(stage);

      if (stage === 0) {
        C.stakesAndString(ctx, 10, 76, 172, 146);
        C.stoneFoundation(ctx, 14, 86, 164, 134, 'roughStone', 31, r.foundation);
        C.masonryStack(ctx, 16, 198);
        C.masonryStack(ctx, 148, 198);
        C.timberStack(ctx, 74, 206, 40);
        return;
      }

      // Grand stepped base plinth
      C.stoneFoundation(ctx, 14, 184, 164, 38, 'darkStone', 31, 1);

      if (stage === 1) {
        // Massive corner tower skeletons + central donjon timber frame
        const towers = [[16, 74], [142, 74], [16, 138], [142, 138]];
        for (const [tx, ty] of towers) {
          C.timberPost(ctx, tx, ty, 5, 76, 'oakTimber');
          C.timberPost(ctx, tx + 28, ty, 5, 76, 'oakTimber');
          C.timberBeam(ctx, tx, ty + 28, 33, 4, 'oakTimber');
        }
        C.timberPost(ctx, 64, 36, 6, 162, 'oakTimber');
        C.timberPost(ctx, 122, 36, 6, 162, 'oakTimber');
        C.timberBeam(ctx, 64, 72, 64, 5, 'oakTimber');
        C.timberBeam(ctx, 64, 120, 64, 5, 'oakTimber');
        C.scaffolding(ctx, 8, 96, 18, 118, 3);
        C.scaffolding(ctx, 166, 96, 18, 118, 3);
        C.wheelbarrow(ctx, 76, 204, 'limestone');
        return;
      }

      // Central Donjon Keep Tower
      C.stoneWall(ctx, 56, 42, 80, 152, { mat: 'limestone', fillRatio: r.walls, damageTier, seed: 101 });
      // Side curtain walls connecting front towers
      C.stoneWall(ctx, 20, 108, 152, 104, { mat: 'limestone', fillRatio: r.walls, damageTier, seed: 107 });
      // Left & Right front bastion towers
      C.stoneWall(ctx, 14, 78, 36, 138, { mat: 'limestone', fillRatio: r.walls, damageTier, seed: 113 });
      C.stoneWall(ctx, 142, 78, 36, 138, { mat: 'limestone', fillRatio: r.walls, damageTier, seed: 119 });

      if (stage === 2) {
        C.scaffolding(ctx, 6, 92, 16, 124, 3);
        C.scaffolding(ctx, 170, 92, 16, 124, 3);
        C.ladder(ctx, 88, 110, 96);
        C.masonryStack(ctx, 42, 202);
        return;
      }

      // Battlements & Tower Roofs (Stage 3+)
      C.battlements(ctx, 54, 32, 84, { mat: 'limestone', merlonW: 10, gapW: 5, merlonH: 10, damageTier });
      if (stage === 3) {
        C.roofRafters(ctx, 58, 12, 76, 24, 'oakTimber', 1);
        C.pitchedRoof(ctx, 60, 12, 72, 24, { mat: 'slateTile', style: 'slate', fillRatio: r.roof, damageTier: 0 });
        C.scaffolding(ctx, 12, 128, 22, 86, 2);
        C.ladder(ctx, 156, 112, 102);
        return;
      }

      // Corner turrets + Royal Slate Conical Spires + Keep Crown Roof
      C.battlements(ctx, 12, 68, 40, { mat: 'limestone', merlonW: 8, gapW: 4, merlonH: 9, damageTier });
      C.battlements(ctx, 140, 68, 40, { mat: 'limestone', merlonW: 8, gapW: 4, merlonH: 9, damageTier });
      C.battlements(ctx, 48, 98, 96, { mat: 'limestone', merlonW: 9, gapW: 5, merlonH: 8, damageTier });

      C.conicalSpire(ctx, 32, 34, 42, 38, 'slateTile', 33);
      C.conicalSpire(ctx, 160, 34, 42, 38, 'slateTile', 37);
      // Central flag pole base (live animated flag drawn in renderer.js at bx+49, by-20)
      C.timberPost(ctx, 95, 2, 4, 36, 'oakTimber');

      // Decorative stringcourse trims
      C.stoneTrim(ctx, 54, 78, 84, 5, 'limestone');
      C.stoneTrim(ctx, 14, 146, 36, 4, 'limestone');
      C.stoneTrim(ctx, 142, 146, 36, 4, 'limestone');

      // Grand arched portcullis gatehouse + steps
      C.stoneStairs(ctx, 74, 210, 44, 3, 'roughStone');
      C.stoneArch(ctx, 76, 166, 40, 46, 'limestone', true);
      C.woodDoubleDoor(ctx, 78, 174, 36, 36, { mat: 'oakTimber', ironBands: true });
      // Gatehouse torch sconces (animated flames drawn by renderer.js at bx+40.5,by+70 and bx+55.5,by+70)
      C.torchSconce(ctx, 81, 182);
      C.torchSconce(ctx, 111, 182);

      // Royal heraldic banners & upper lit windows
      C.banner(ctx, 64, 118, 10, 26, 'fabricBlue', true);
      C.banner(ctx, 118, 118, 10, 26, 'fabricBlue', true);
      C.windowFrame(ctx, 88, 56, 16, 16, { lit: damageTier < 3, broken: damageTier >= 3 });
      C.windowFrame(ctx, 26, 100, 10, 12, { lit: damageTier < 2, broken: damageTier >= 2, mullion: false });
      C.windowFrame(ctx, 156, 100, 10, 12, { lit: damageTier < 2, broken: damageTier >= 2, mullion: false });
      C.windowFrame(ctx, 26, 158, 10, 14, { lit: false, broken: damageTier >= 3, mullion: false });
      C.windowFrame(ctx, 156, 158, 10, 14, { lit: false, broken: damageTier >= 3, mullion: false });

      if (stage === 4) {
        C.ladder(ctx, 42, 126, 86);
        C.wheelbarrow(ctx, 124, 204, 'limestone');
      } else if (damageTier >= 3) {
        C.stoneRubble(ctx, 16, 202, 160, 18, 'limestone', 81);
      }
    },
  },

  // ===== 3. WATCHTOWER (1x1 Tall Defensive Stone Tower) =====
  watchtower: {
    canvasW: 72,
    canvasH: 128,
    drawOffsetX: -2,
    drawOffsetY: -30,
    drawW: 36,
    drawH: 64,
    debris: { stone: 'limestone', wood: 'oakTimber', roof: 'clayTile', count: 16 },
    build(ctx, C, { stage, damageTier }) {
      const r = getStageRatios(stage);

      if (stage === 0) {
        C.stakesAndString(ctx, 10, 82, 52, 36);
        C.stoneFoundation(ctx, 12, 86, 48, 32, 'roughStone', 17, r.foundation);
        C.masonryStack(ctx, 10, 106);
        return;
      }

      C.stoneFoundation(ctx, 12, 92, 48, 28, 'darkStone', 17, 1);

      if (stage === 1) {
        C.timberPost(ctx, 14, 34, 4, 82, 'oakTimber');
        C.timberPost(ctx, 54, 34, 4, 82, 'oakTimber');
        C.timberBeam(ctx, 14, 62, 44, 4, 'oakTimber');
        C.timberBeam(ctx, 14, 88, 44, 4, 'oakTimber');
        C.scaffolding(ctx, 6, 42, 12, 74, 2);
        C.ladder(ctx, 52, 44, 72);
        return;
      }

      C.stoneWall(ctx, 14, 36, 44, 82, { mat: 'limestone', fillRatio: r.walls, damageTier, seed: 47 });
      if (stage === 2) {
        C.scaffolding(ctx, 6, 38, 12, 78, 2);
        C.ladder(ctx, 52, 42, 74);
        return;
      }

      // Overhanging timber hoarding / parapet deck
      C.timberBeam(ctx, 8, 36, 56, 6, 'oakTimber');
      C.battlements(ctx, 8, 24, 56, { mat: 'limestone', merlonW: 9, gapW: 4, merlonH: 10, damageTier });

      if (stage === 3) {
        C.roofRafters(ctx, 12, 6, 48, 20, 'oakTimber', 1);
        C.scaffolding(ctx, 6, 46, 10, 68, 2);
        return;
      }

      // Banner staff (live animated pennant rendered at bx+17, by-29)
      C.timberPost(ctx, 35, 1, 2, 26, 'oakTimber');
      C.stoneTrim(ctx, 12, 72, 48, 4, 'limestone');
      C.woodDoor(ctx, 27, 96, 18, 22, { ironBands: true, arched: true });
      // Arrow slits
      C.windowFrame(ctx, 24, 50, 5, 12, { lit: false, mullion: false, broken: damageTier >= 3 });
      C.windowFrame(ctx, 43, 50, 5, 12, { lit: false, mullion: false, broken: damageTier >= 3 });
      C.banner(ctx, 31, 78, 10, 14, 'fabricBlue', true);

      if (stage === 4) {
        C.ladder(ctx, 52, 40, 76);
      } else if (damageTier >= 3) {
        C.stoneRubble(ctx, 8, 108, 56, 12, 'limestone', 61);
      }
    },
  },

  // ===== 4. BARRACKS (2x2 Military Garrison & Training Yard) =====
  barracks: {
    canvasW: 136,
    canvasH: 156,
    drawOffsetX: -2,
    drawOffsetY: -14,
    drawW: 68,
    drawH: 78,
    debris: { stone: 'limestone', wood: 'oakTimber', roof: 'clayTile', count: 22 },
    build(ctx, C, { stage, damageTier }) {
      const r = getStageRatios(stage);

      if (stage === 0) {
        C.stakesAndString(ctx, 8, 70, 120, 78);
        C.stoneFoundation(ctx, 10, 76, 116, 68, 'roughStone', 29, r.foundation);
        C.masonryStack(ctx, 10, 124);
        C.timberStack(ctx, 98, 128, 24);
        return;
      }

      C.stoneFoundation(ctx, 10, 124, 116, 22, 'darkStone', 29, 1);

      if (stage === 1) {
        C.timberPost(ctx, 12, 48, 5, 92, 'oakTimber');
        C.timberPost(ctx, 119, 48, 5, 92, 'oakTimber');
        C.timberPost(ctx, 66, 48, 5, 92, 'oakTimber');
        C.timberBeam(ctx, 12, 72, 112, 4, 'oakTimber');
        C.roofRafters(ctx, 10, 20, 116, 32, 'oakTimber', 0.8);
        C.scaffolding(ctx, 4, 54, 14, 86, 2);
        C.ladder(ctx, 118, 58, 82);
        C.wheelbarrow(ctx, 48, 128, 'limestone');
        return;
      }

      // Main garrison stone hall
      C.stoneWall(ctx, 12, 54, 112, 76, { mat: 'limestone', fillRatio: r.walls, damageTier, seed: 53 });
      // Stone corner buttresses
      if (r.walls > 0.4) {
        C.stonePillar(ctx, 10, 54, 12, 78, 'darkStone', 5);
        C.stonePillar(ctx, 114, 54, 12, 78, 'darkStone', 9);
      }

      if (stage === 2) {
        C.scaffolding(ctx, 6, 46, 16, 94, 2);
        C.ladder(ctx, 112, 50, 88);
        return;
      }

      if (stage === 3) {
        C.roofRafters(ctx, 8, 18, 120, 38, 'oakTimber', 1);
        C.pitchedRoof(ctx, 10, 18, 116, 38, { mat: 'clayTile', style: 'tile', fillRatio: r.roof, damageTier: 0, seed: 67 });
        C.scaffolding(ctx, 104, 58, 18, 80, 2);
        return;
      }

      // Complete terracotta roof & stone battlements parapet accent
      C.pitchedRoof(ctx, 10, 18, 116, 38, { mat: 'clayTile', style: 'tile', fillRatio: 1, damageTier, seed: 67 });
      C.stoneTrim(ctx, 10, 54, 116, 4, 'limestone');

      // Wide double doors + banners + upper windows
      C.stoneArch(ctx, 48, 86, 40, 44, 'darkStone', true);
      C.woodDoubleDoor(ctx, 50, 92, 36, 36, { mat: 'oakTimber', ironBands: true });
      C.banner(ctx, 28, 66, 10, 26, 'fabricRed', true);
      C.banner(ctx, 98, 66, 10, 26, 'fabricRed', true);
      C.windowFrame(ctx, 26, 98, 12, 12, { lit: damageTier < 2, broken: damageTier >= 2 });
      C.windowFrame(ctx, 98, 98, 12, 12, { lit: damageTier < 2, broken: damageTier >= 2 });

      // Training courtyard props
      C.weaponRack(ctx, 14, 126, 20);
      C.trainingDummy(ctx, 96, 124);
      C.bullseye(ctx, 114, 116);

      if (stage === 4) {
        C.sawhorse(ctx, 44, 134);
        C.toolBox(ctx, 78, 136);
      } else if (damageTier >= 3) {
        C.stoneRubble(ctx, 16, 128, 104, 16, 'limestone', 73);
      }
    },
  },

  // ===== 5. WOODCUTTER'S HUT (2x2 Rustic Timber Workshop) =====
  woodcutter: {
    canvasW: 136,
    canvasH: 156,
    drawOffsetX: -2,
    drawOffsetY: -14,
    drawW: 68,
    drawH: 78,
    debris: { stone: 'roughStone', wood: 'wood', roof: 'thatch', count: 18 },
    build(ctx, C, { stage, damageTier }) {
      const r = getStageRatios(stage);
      if (stage === 0) {
        C.stakesAndString(ctx, 10, 74, 114, 72);
        C.stoneFoundation(ctx, 14, 80, 74, 52, 'roughStone', 12, r.foundation);
        C.timberStack(ctx, 88, 112, 26);
        return;
      }

      C.stoneFoundation(ctx, 14, 114, 76, 18, 'roughStone', 12, 1);

      if (stage === 1) {
        C.timberPost(ctx, 16, 54, 4, 72, 'oakTimber');
        C.timberPost(ctx, 82, 54, 4, 72, 'oakTimber');
        C.roofRafters(ctx, 12, 24, 78, 34, 'wood', 0.85);
        C.scaffolding(ctx, 6, 58, 12, 68, 2);
        C.sawhorse(ctx, 94, 118);
        return;
      }

      C.timberPlanks(ctx, 16, 56, 70, 62, { mat: 'wood', horizontal: true, fillRatio: r.walls, damageTier, seed: 37 });
      if (stage === 2) {
        C.scaffolding(ctx, 6, 56, 12, 68, 2);
        C.timberStack(ctx, 90, 114, 24);
        return;
      }

      if (stage === 3) {
        C.roofRafters(ctx, 10, 22, 82, 36, 'oakTimber', 1);
        C.pitchedRoof(ctx, 14, 22, 74, 36, { mat: 'thatch', style: 'thatch', fillRatio: r.roof, damageTier: 0, seed: 41 });
        C.ladder(ctx, 84, 52, 68);
        return;
      }

      C.chimney(ctx, 66, 14, 9, 24, 'roughStone', damageTier);
      C.pitchedRoof(ctx, 14, 22, 74, 36, { mat: 'thatch', style: 'thatch', fillRatio: 1, damageTier, seed: 41 });
      C.woodDoor(ctx, 40, 88, 18, 30, { ironBands: true });
      C.windowFrame(ctx, 22, 76, 12, 11, { lit: damageTier < 2, broken: damageTier >= 2 });

      // Logging yard props (logs, chopping block, sawhorse)
      C.woodPile(ctx, 88, 106, 3, 5);
      C.sawhorse(ctx, 16, 126);
      C.barrel(ctx, 88, 128, 10, 12);
      C.ropeCoil(ctx, 62, 128);
      if (stage === 4) C.toolBox(ctx, 36, 130);
    },
  },

  // ===== 6. STONE QUARRY (2x2 Stone Yard + Crane Winch) =====
  quarry: {
    canvasW: 136,
    canvasH: 156,
    drawOffsetX: -2,
    drawOffsetY: -14,
    drawW: 68,
    drawH: 78,
    debris: { stone: 'roughStone', wood: 'oakTimber', roof: 'slateTile', count: 22 },
    build(ctx, C, { stage, damageTier }) {
      const r = getStageRatios(stage);
      if (stage === 0) {
        C.stakesAndString(ctx, 8, 68, 120, 78);
        C.stoneFoundation(ctx, 12, 76, 112, 66, 'roughStone', 19, r.foundation);
        C.stonePile(ctx, 24, 114, 5);
        return;
      }

      // Stepped stone work platform
      C.stoneFoundation(ctx, 10, 106, 116, 38, 'roughStone', 19, 1);

      if (stage === 1) {
        C.timberPost(ctx, 16, 56, 4, 68, 'oakTimber');
        C.timberPost(ctx, 74, 56, 4, 68, 'oakTimber');
        C.craneWinch(ctx, 94, 42, 74);
        C.wheelbarrow(ctx, 38, 126, 'limestone');
        return;
      }

      // Masonry shed
      C.stoneWall(ctx, 16, 58, 62, 54, { mat: 'darkStone', fillRatio: r.walls, damageTier, seed: 61 });
      if (stage === 2) {
        C.scaffolding(ctx, 8, 52, 14, 72, 2);
        C.craneWinch(ctx, 94, 44, 72);
        return;
      }

      if (stage === 3) {
        C.pitchedRoof(ctx, 16, 34, 62, 26, { mat: 'slateTile', style: 'slate', fillRatio: r.roof, damageTier: 0, seed: 13 });
        C.craneWinch(ctx, 94, 42, 74);
        return;
      }

      C.pitchedRoof(ctx, 16, 34, 62, 26, { mat: 'slateTile', style: 'slate', fillRatio: 1, damageTier, seed: 13 });
      C.woodDoor(ctx, 36, 86, 18, 26, { ironBands: true });
      C.craneWinch(ctx, 94, 38, 78);
      C.stonePile(ctx, 80, 116, 21);
      C.masonryStack(ctx, 18, 122);
      C.wheelbarrow(ctx, 48, 124, 'limestone');
      if (damageTier >= 3) C.stoneRubble(ctx, 16, 122, 104, 18, 'darkStone', 44);
    },
  },

  // ===== 7. GOLD MINE (2x2 Hillside Shaft Entrance + Cart) =====
  gold_mine: {
    canvasW: 136,
    canvasH: 156,
    drawOffsetX: -2,
    drawOffsetY: -14,
    drawW: 68,
    drawH: 78,
    debris: { stone: 'darkStone', wood: 'oakTimber', roof: 'slateTile', count: 22 },
    build(ctx, C, { stage, damageTier }) {
      const r = getStageRatios(stage);
      if (stage === 0) {
        C.stakesAndString(ctx, 10, 68, 116, 78);
        C.stoneFoundation(ctx, 14, 74, 108, 66, 'darkStone', 22, r.foundation);
        C.orePile(ctx, 86, 120, 'gold');
        return;
      }

      C.stoneFoundation(ctx, 10, 114, 116, 30, 'darkStone', 22, 1);

      if (stage === 1) {
        C.timberPost(ctx, 42, 66, 6, 56, 'oakTimber');
        C.timberPost(ctx, 88, 66, 6, 56, 'oakTimber');
        C.timberBeam(ctx, 36, 60, 64, 7, 'oakTimber');
        C.scaffolding(ctx, 12, 62, 18, 64, 2);
        C.wheelbarrow(ctx, 80, 124, 'gold');
        return;
      }

      // Rocky hill mound around mine shaft
      C.stoneWall(ctx, 16, 40, 104, 80, { mat: 'darkStone', fillRatio: r.walls, damageTier, seed: 79, mossBase: true });
      if (stage === 2) {
        C.scaffolding(ctx, 12, 54, 16, 72, 2);
        C.orePile(ctx, 88, 122, 'gold');
        return;
      }

      if (stage === 3) {
        C.pitchedRoof(ctx, 20, 26, 96, 20, { mat: 'slateTile', style: 'slate', fillRatio: r.roof, damageTier: 0, seed: 17 });
        C.timberPost(ctx, 44, 70, 6, 52, 'oakTimber');
        C.timberPost(ctx, 86, 70, 6, 52, 'oakTimber');
        C.timberBeam(ctx, 40, 64, 56, 6, 'oakTimber');
        return;
      }

      // Timber-shored dark shaft portal + mine rails + cart loaded with gleaming gold ore
      C.stoneArch(ctx, 46, 68, 44, 54, 'darkStone', true);
      C.timberPost(ctx, 42, 66, 6, 56, 'oakTimber');
      C.timberPost(ctx, 88, 66, 6, 56, 'oakTimber');
      C.timberBeam(ctx, 38, 60, 60, 7, 'oakTimber');
      // Rails
      C.timberBeam(ctx, 56, 120, 6, 20, 'iron');
      C.timberBeam(ctx, 74, 120, 6, 20, 'iron');
      // Torch sconces flanking tunnel
      C.torchSconce(ctx, 38, 86);
      C.torchSconce(ctx, 98, 86);
      C.mineCart(ctx, 20, 118, 'gold');
      C.orePile(ctx, 90, 118, 'gold');
      C.orePile(ctx, 72, 128, 'gold');
    },
  },

  // ===== 8. FARM (2x2 Wheat Fields + Wind/Thatch Barn Shed) =====
  farm: {
    canvasW: 128,
    canvasH: 128,
    drawOffsetX: 0,
    drawOffsetY: 0,
    drawW: 64,
    drawH: 64,
    debris: { stone: 'roughStone', wood: 'wood', roof: 'thatch', count: 14 },
    build(ctx, C, { stage, damageTier }) {
      const r = getStageRatios(stage);
      if (stage === 0) {
        C.stakesAndString(ctx, 6, 6, 116, 116);
        C.stoneFoundation(ctx, 10, 12, 46, 36, 'dirt', 3, r.foundation);
        return;
      }
      // Low split-rail wooden fence
      C.woodFence(ctx, 6, 110, 116, 'wood');
      if (stage <= 1) {
        C.timberPost(ctx, 12, 22, 4, 38, 'oakTimber');
        C.timberPost(ctx, 56, 22, 4, 38, 'oakTimber');
        C.sawhorse(ctx, 76, 86);
        return;
      }
      // Cozy grain shed corner
      C.timberPlanks(ctx, 12, 28, 46, 32, { mat: 'wood', fillRatio: r.walls, damageTier, seed: 5 });
      if (stage >= 4) {
        C.pitchedRoof(ctx, 12, 10, 46, 20, { mat: 'thatch', style: 'thatch', fillRatio: 1, damageTier, seed: 9 });
        C.grainSack(ctx, 64, 42);
        C.grainSack(ctx, 74, 44, 1);
      } else {
        C.pitchedRoof(ctx, 12, 10, 46, 20, { mat: 'thatch', style: 'thatch', fillRatio: r.roof, damageTier: 0, seed: 9 });
      }
    },
  },

  // ===== 9. STOCKPILE (2x2 Open Timber & Stone Yard) =====
  stockpile: {
    canvasW: 128,
    canvasH: 128,
    drawOffsetX: 0,
    drawOffsetY: 0,
    drawW: 64,
    drawH: 64,
    debris: { stone: 'limestone', wood: 'plankLight', roof: 'wood', count: 16 },
    build(ctx, C, { stage, damageTier }) {
      const r = getStageRatios(stage);
      if (stage === 0) {
        C.stakesAndString(ctx, 4, 6, 120, 116);
        C.stoneFoundation(ctx, 8, 12, 112, 104, 'dirt', 8, r.foundation);
        return;
      }
      // Timber planked platform floor
      C.woodFloor(ctx, 8, 10, 112, 108, 'plankLight', 15);
      if (stage <= 1) {
        C.timberStack(ctx, 14, 18, 34);
        C.masonryStack(ctx, 76, 80);
        return;
      }
      // Low corner bollards
      C.timberPost(ctx, 8, 8, 5, 16, 'oakTimber');
      C.timberPost(ctx, 115, 8, 5, 16, 'oakTimber');
      C.timberPost(ctx, 8, 104, 5, 16, 'oakTimber');
      C.timberPost(ctx, 115, 104, 5, 16, 'oakTimber');
      if (stage >= 2) {
        C.woodPile(ctx, 18, 20, 3, 5);
        C.crate(ctx, 80, 22, 18, 16);
      }
      if (stage >= 3) {
        C.stonePile(ctx, 18, 72, 27);
        C.barrel(ctx, 100, 26, 10, 13);
      }
      if (stage >= 4) {
        C.masonryStack(ctx, 72, 74);
        C.crate(ctx, 96, 82, 16, 14);
        C.ropeCoil(ctx, 54, 56);
      }
      if (damageTier >= 2) {
        C.crackedOverlay(ctx, 10, 12, 108, 104, damageTier, 63);
      }
    },
  },

  // ===== 10. GRANARY (2x2 Raised Timber Food Storehouse) =====
  granary: {
    canvasW: 136,
    canvasH: 156,
    drawOffsetX: -2,
    drawOffsetY: -14,
    drawW: 68,
    drawH: 78,
    debris: { stone: 'roughStone', wood: 'wood', roof: 'clayTile', count: 18 },
    build(ctx, C, { stage, damageTier }) {
      const r = getStageRatios(stage);
      if (stage === 0) {
        C.stakesAndString(ctx, 10, 72, 116, 74);
        C.stoneFoundation(ctx, 14, 78, 108, 64, 'roughStone', 14, r.foundation);
        return;
      }

      // Raised stilt stone pillars (authentic medieval rat-proof granary!)
      C.stoneFoundation(ctx, 12, 122, 112, 22, 'roughStone', 14, 1);
      for (const px of [18, 52, 86, 112]) {
        C.stonePillar(ctx, px, 108, 8, 24, 'limestone', px);
      }

      if (stage === 1) {
        C.timberPost(ctx, 16, 52, 4, 58, 'oakTimber');
        C.timberPost(ctx, 116, 52, 4, 58, 'oakTimber');
        C.roofRafters(ctx, 12, 18, 112, 36, 'oakTimber', 0.8);
        C.scaffolding(ctx, 4, 58, 12, 74, 2);
        return;
      }

      C.timberPlanks(ctx, 16, 52, 104, 58, { mat: 'plankLight', fillRatio: r.walls, damageTier, seed: 27 });
      if (stage === 2) {
        C.scaffolding(ctx, 118, 54, 14, 78, 2);
        return;
      }

      if (stage === 3) {
        C.roofRafters(ctx, 10, 16, 116, 38, 'oakTimber', 1);
        C.pitchedRoof(ctx, 14, 16, 108, 38, { mat: 'thatch', style: 'thatch', fillRatio: r.roof, damageTier: 0, seed: 31 });
        return;
      }

      C.pitchedRoof(ctx, 14, 16, 108, 38, { mat: 'thatch', style: 'thatch', fillRatio: 1, damageTier, seed: 31 });
      C.woodDoubleDoor(ctx, 50, 74, 36, 36, { mat: 'wood', ironBands: true });
      C.stoneStairs(ctx, 52, 112, 32, 3, 'wood');
      C.grainSack(ctx, 18, 122);
      C.grainSack(ctx, 28, 124, 1);
      C.barrel(ctx, 102, 118, 10, 14);
      C.crate(ctx, 86, 122, 14, 12);
    },
  },

  // ===== 11. MARKET (2x2 Striped Awning Trading Hall) =====
  market: {
    canvasW: 136,
    canvasH: 156,
    drawOffsetX: -2,
    drawOffsetY: -14,
    drawW: 68,
    drawH: 78,
    debris: { stone: 'limestone', wood: 'plankLight', roof: 'fabricRed', count: 16 },
    build(ctx, C, { stage, damageTier }) {
      const r = getStageRatios(stage);
      if (stage === 0) {
        C.stakesAndString(ctx, 8, 68, 120, 78);
        C.stoneFoundation(ctx, 12, 74, 112, 68, 'limestone', 3, r.foundation);
        return;
      }

      // Cobblestone plaza floor
      C.stoneFoundation(ctx, 10, 100, 116, 44, 'limestone', 3, 1);

      if (stage === 1) {
        C.timberPost(ctx, 14, 48, 4, 72, 'oakTimber');
        C.timberPost(ctx, 118, 48, 4, 72, 'oakTimber');
        C.timberBeam(ctx, 14, 48, 108, 4, 'oakTimber');
        C.crate(ctx, 26, 118, 16, 14);
        return;
      }

      // Back stall stone counter wall
      C.stoneWall(ctx, 14, 58, 108, 48, { mat: 'plaster', fillRatio: r.walls, damageTier, seed: 43, mossBase: false });
      C.timberBeam(ctx, 12, 92, 112, 10, 'wood'); // merchant counter desk

      if (stage <= 2) {
        C.scaffolding(ctx, 6, 52, 12, 74, 2);
        return;
      }

      if (stage === 3) {
        C.roofRafters(ctx, 10, 22, 116, 36, 'oakTimber', 1);
        C.marketAwning(ctx, 14, 52, 108, 18, 'fabricRed', 'fabricCream');
        return;
      }

      // Full pitched market hall roof + iconic red & cream striped awning
      C.pitchedRoof(ctx, 12, 20, 112, 34, { mat: 'clayTile', style: 'tile', fillRatio: 1, damageTier, seed: 51 });
      C.marketAwning(ctx, 14, 52, 108, 22, 'fabricRed', 'fabricCream');
      C.signpost(ctx, 104, 112);
      // Display crates, sacks & barrels (animated merchant NPC is drawn by renderer at bx+29, by+35)
      C.crate(ctx, 16, 114, 16, 14);
      C.grainSack(ctx, 34, 116);
      C.barrel(ctx, 84, 116, 10, 14);
      C.orePile(ctx, 56, 118, 'gold');
    },
  },

  // ===== 12. WALL (1x1 Autotiled Stone Fortification) =====
  wall: {
    canvasW: 64,
    canvasH: 80,
    drawOffsetX: 0,
    drawOffsetY: -8,
    drawW: 32,
    drawH: 40,
    debris: { stone: 'limestone', wood: 'oakTimber', roof: 'limestone', count: 14 },
    build(ctx, C, { stage, damageTier, mask = 10 }) {
      const r = getStageRatios(stage);
      if (stage === 0) {
        C.stoneFoundation(ctx, 4, 42, 56, 32, 'roughStone', 17, r.foundation);
        return;
      }
      if (stage === 1) {
        C.stoneFoundation(ctx, 4, 50, 56, 26, 'roughStone', 17, 1);
        C.timberPost(ctx, 8, 26, 4, 44, 'oakTimber');
        C.timberPost(ctx, 52, 26, 4, 44, 'oakTimber');
        C.scaffolding(ctx, 6, 30, 52, 42, 1);
        return;
      }

      const connectN = (mask & 1) !== 0;
      const connectE = (mask & 2) !== 0;
      const connectS = (mask & 4) !== 0;
      const connectW = (mask & 8) !== 0;

      // Base core stone pier
      const x0 = connectW ? 0 : 12;
      const x1 = connectE ? 64 : 52;
      const w = x1 - x0;
      C.stoneWall(ctx, x0, 22, w, 54, { mat: 'limestone', fillRatio: r.walls, damageTier, seed: 83 + mask });

      if (connectN) {
        C.stoneWall(ctx, 18, 0, 28, 32, { mat: 'limestone', fillRatio: r.walls, border: false, mossBase: false, damageTier, seed: 91 });
      }
      if (connectS) {
        C.stoneWall(ctx, 18, 52, 28, 28, { mat: 'limestone', fillRatio: r.walls, border: false, damageTier, seed: 97 });
      }

      if (stage >= 3) {
        C.battlements(ctx, x0, 12, w, { mat: 'limestone', merlonW: 9, gapW: 4, merlonH: 9, damageTier });
      }
      if (damageTier >= 3) {
        C.stoneRubble(ctx, 4, 62, 56, 14, 'limestone', 71);
      }
    },
  },
};

export const ALL_BUILDING_TYPES = Object.keys(BUILDING_RECIPES);
