import test from 'node:test';
import assert from 'node:assert/strict';

import { AssistanceSettings, ASSISTANCE_STORAGE_KEY } from '../js/assistance/AssistanceSettings.js';
import { TutorialManager } from '../js/assistance/TutorialManager.js';
import { evaluateAdvisorRules } from '../js/assistance/AdvisorRules.js';
import { AdvisorManager } from '../js/assistance/AdvisorManager.js';
import { translations } from '../js/i18n.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map,
  };
}

function createFakeGame(overrides = {}) {
  const listeners = new Map();
  return {
    isTitleMode: false,
    state: 'PLAYING',
    waveNumber: 1,
    resources: { wood: 150, stone: 50, food: 100, gold: 50, iron: 0 },
    buildings: [
      { id: 'b1', type: 'keep', tx: 11, ty: 7, width: 3, height: 3, hp: 900, maxHp: 900, built: true },
      { id: 'b2', type: 'house', tx: 9, ty: 9, width: 1, height: 1, hp: 180, maxHp: 180, built: true },
    ],
    units: [
      { id: 'u1', type: 'king', team: 'player', x: 400, y: 340, hp: 600, maxHp: 600 },
      { id: 'u2', type: 'royal_guard', team: 'player', x: 420, y: 350, hp: 350, maxHp: 350 },
    ],
    workers: [
      { id: 'w1', state: 'IDLE', workplaceId: null, x: 380, y: 360, carryingAmount: 0 },
    ],
    economy: { deliveries: [] },
    camera: { x: 400, y: 320, zoom: 1.3 },
    clampCamera() {},
    notify() {},
    on(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
      return () => listeners.get(name).delete(fn);
    },
    emit(name, payload = null) {
      const set = listeners.get(name);
      if (set) set.forEach((fn) => fn(payload));
    },
    ...overrides,
  };
}

test('AssistanceSettings persists separately and prevents completed/skipped auto-launch', () => {
  const storage = createMemoryStorage();
  const s1 = new AssistanceSettings(storage);
  assert.equal(s1.shouldAutoLaunchTutorial(), true);
  assert.equal(s1.get('advisorEnabled'), true);

  s1.set('tutorialCompleted', true);
  assert.equal(storage._map.has(ASSISTANCE_STORAGE_KEY), true);

  const s2 = new AssistanceSettings(storage);
  assert.equal(s2.shouldAutoLaunchTutorial(), false);
  assert.equal(s2.getTutorialStatusKey(), 'tut_statusCompleted');

  s2.resetTutorialProgress();
  assert.equal(s2.shouldAutoLaunchTutorial(), true);
  assert.equal(s2.get('tutorialStepIndex'), 0);
});

test('TutorialManager auto-launches on first game, gates action steps, and advances on real events', () => {
  const storage = createMemoryStorage();
  const settings = new AssistanceSettings(storage);
  const game = createFakeGame();
  const tut = new TutorialManager(game, settings, null);
  tut.bindEvents();

  game.emit('gameStarted');
  assert.equal(tut.active, true);
  assert.equal(tut.getCurrentStep().id, 'welcome');

  // Informational step advances on Continue
  tut.continueStep();
  assert.equal(tut.getCurrentStep().id, 'resources');

  // Action step must NOT advance via Continue
  tut.continueStep();
  assert.equal(tut.getCurrentStep().id, 'resources');

  // Real gameplay event advances step immediately
  game.emit('resourceInspected', { resource: 'wood' });
  assert.equal(tut.getCurrentStep().id, 'build_woodcutter');

  // Prior action: placing woodcutter & worker selection & delivery
  game.emit('buildingPlaced', { building: { id: 'wc1', type: 'woodcutter', hp: 200 } });
  assert.equal(tut.getCurrentStep().id, 'manage_workers');

  game.emit('workerSelected', { worker: game.workers[0] });
  assert.equal(tut.getCurrentStep().id, 'gather_store');

  game.emit('resourceDelivered', { resource: 'wood', amount: 5 });
  assert.equal(tut.getCurrentStep().id, 'expand_economy');

  game.emit('depositSelected', { tx: 4, ty: 4, resource: 'stone' });
  assert.equal(tut.getCurrentStep().id, 'manage_kingdom');

  game.emit('sheetOpened', { tab: 'kingdom' });
  assert.equal(tut.getCurrentStep().id, 'protect_kingdom');

  game.emit('soldierCommanded', { command: 'move', units: [game.units[0]] });
  assert.equal(tut.getCurrentStep().id, 'ready');

  // Final Finish completes tutorial and persists
  tut.continueStep();
  assert.equal(tut.active, false);
  assert.equal(settings.get('tutorialCompleted'), true);
  assert.equal(settings.shouldAutoLaunchTutorial(), false);

  tut.destroy();
});

test('TutorialManager recognizes pre-completed actions and supports pause/resume/skip/restart', () => {
  const storage = createMemoryStorage();
  const settings = new AssistanceSettings(storage);
  const game = createFakeGame({
    buildings: [
      { id: 'b1', type: 'keep', tx: 11, ty: 7, width: 3, height: 3, hp: 900, maxHp: 900, built: true },
      { id: 'wc1', type: 'woodcutter', tx: 5, ty: 5, width: 2, height: 2, hp: 200, maxHp: 200, built: true },
    ],
  });
  const tut = new TutorialManager(game, settings, null);
  tut.bindEvents();
  game.emit('gameStarted');

  // Pre-build recognition: advancing past resources skips woodcutter automatically
  game.emit('resourceInspected', { resource: 'wood' });
  assert.equal(tut.getCurrentStep().id, 'welcome'); // still on welcome first
  tut.continueStep();
  assert.equal(tut.getCurrentStep().id, 'manage_workers'); // skipped both resources AND build_woodcutter!

  // Pause & Resume
  tut.pause();
  assert.equal(tut.paused, true);
  assert.equal(settings.get('tutorialPaused'), true);
  tut.resume();
  assert.equal(tut.paused, false);

  // Skip persists without completing
  tut.skip();
  assert.equal(tut.active, false);
  assert.equal(settings.get('tutorialSkipped'), true);
  assert.equal(settings.shouldAutoLaunchTutorial(), false);

  // Restart resets cleanly
  tut.restart();
  assert.equal(tut.active, true);
  assert.equal(tut.getCurrentStep().id, 'welcome');
  assert.equal(settings.get('tutorialSkipped'), false);
  tut.destroy();
});

test('AdvisorRules prioritize critical threats over economy and respect affordability', () => {
  // Starting game: no woodcutter, can afford -> build_woodcutter (P3) beats quarry (P6)
  const game = createFakeGame();
  const startRecs = evaluateAdvisorRules(game);
  assert.equal(startRecs[0].id, 'build_woodcutter');
  assert.equal(startRecs[0].priority, 3);

  // Unaffordable buildings must NEVER be recommended
  const brokeGame = createFakeGame({ resources: { wood: 0, stone: 0, food: 0, gold: 0 } });
  const brokeRecs = evaluateAdvisorRules(brokeGame);
  assert.equal(brokeRecs.some((r) => r.id === 'build_woodcutter'), false);
  assert.equal(brokeRecs.some((r) => r.id === 'build_farm'), false);

  // Enemy threat (P1) jumps to top immediately
  const threatGame = createFakeGame({
    units: [
      ...game.units,
      { id: 'e1', type: 'raider', team: 'enemy', x: 500, y: 340, hp: 85, maxHp: 85 },
    ],
  });
  const threatRecs = evaluateAdvisorRules(threatGame);
  assert.equal(threatRecs[0].id, 'enemy_approaching');
  assert.equal(threatRecs[0].priority, 1);

  // Idle worker with open workplace (P4) when basic production exists
  const idleGame = createFakeGame({
    buildings: [
      ...game.buildings,
      { id: 'wc', type: 'woodcutter', tx: 4, ty: 4, width: 2, height: 2, hp: 200, maxHp: 200, built: true },
      { id: 'fm', type: 'farm', tx: 6, ty: 4, width: 2, height: 2, hp: 210, maxHp: 210, built: true },
    ],
    workers: [{ id: 'w1', state: 'IDLE', workplaceId: null, x: 380, y: 360 }],
  });
  const idleRecs = evaluateAdvisorRules(idleGame);
  assert.equal(idleRecs[0].id, 'idle_workers');
  assert.equal(idleRecs[0].priority, 4);
});

test('AdvisorManager dismisses current suggestion without disabling and honors stability cooldown', () => {
  const storage = createMemoryStorage();
  const settings = new AssistanceSettings(storage);
  const game = createFakeGame();
  const adv = new AdvisorManager(game, settings, null);

  const first = adv.evaluate(true, 1000);
  assert.equal(first.id, 'build_woodcutter');

  // Dismiss hides that suggestion temporarily but keeps advisor ENABLED
  adv.dismissCurrent(1000);
  assert.equal(adv.isEnabled(), true);
  assert.notEqual(adv.current.id, 'build_woodcutter');
  assert.equal(adv.current.id, 'build_farm');

  // Urgent higher-priority threat preempts stability cooldown immediately
  game.units.push({ id: 'e1', type: 'raider', team: 'enemy', x: 500, y: 300, hp: 85, maxHp: 85 });
  const urgent = adv.evaluate(false, 1200);
  assert.equal(urgent.id, 'enemy_approaching');

  // Disabling advisor hides display while still tracking background evaluations
  adv.setEnabled(false);
  assert.equal(adv.isEnabled(), false);
  assert.equal(settings.get('advisorEnabled'), false);
  const bg = adv.evaluate(true, 2000);
  assert.equal(bg.id, 'enemy_approaching');

  adv.destroy();
});

test('All Tutorial, Advisor, and Assistance Settings strings exist in both English and Persian', () => {
  const requiredPrefixes = ['tut_', 'adv_', 'set_assistance', 'set_autoTutorial', 'set_restartTutorial', 'set_tutorialStatus', 'set_advisor'];
  const enKeys = Object.keys(translations.en).filter((k) => requiredPrefixes.some((p) => k.startsWith(p)));
  assert.ok(enKeys.length >= 45, `Expected >= 45 assistance keys, got ${enKeys.length}`);
  for (const key of enKeys) {
    assert.ok(translations.en[key] && translations.en[key].length > 0, `Missing EN key: ${key}`);
    assert.ok(translations.fa[key] && translations.fa[key].length > 0, `Missing FA key: ${key}`);
  }
});
