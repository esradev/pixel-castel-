// Crownhold — Assistance Settings & Persistence (Tutorial + Kingdom Advisor)
// Stored strictly separately from campaign save data (`crownhold_save_v1`).
// Safe in headless Node tests where localStorage may not exist.

export const ASSISTANCE_STORAGE_KEY = 'crownhold_assistance_v1';

export const DEFAULT_ASSISTANCE_SETTINGS = {
  autoTutorial: true,
  tutorialCompleted: false,
  tutorialSkipped: false,
  tutorialStepIndex: 0,
  tutorialPaused: false,
  advisorEnabled: true,
};

function getSafeStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  try {
    if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
  } catch {
    // Ignore storage access errors (private browsing, sandboxed iframes)
  }
  return null;
}

export class AssistanceSettings {
  constructor(storage = null) {
    this.storage = getSafeStorage(storage);
    this.data = this.load();
  }

  load() {
    const store = this.storage;
    if (!store) return { ...DEFAULT_ASSISTANCE_SETTINGS };
    try {
      const raw = store.getItem(ASSISTANCE_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_ASSISTANCE_SETTINGS };
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_ASSISTANCE_SETTINGS,
        autoTutorial: typeof parsed.autoTutorial === 'boolean' ? parsed.autoTutorial : true,
        tutorialCompleted: Boolean(parsed.tutorialCompleted),
        tutorialSkipped: Boolean(parsed.tutorialSkipped),
        tutorialStepIndex: Math.max(0, Number.isFinite(parsed.tutorialStepIndex) ? Math.floor(parsed.tutorialStepIndex) : 0),
        tutorialPaused: Boolean(parsed.tutorialPaused),
        advisorEnabled: typeof parsed.advisorEnabled === 'boolean' ? parsed.advisorEnabled : true,
      };
    } catch {
      return { ...DEFAULT_ASSISTANCE_SETTINGS };
    }
  }

  save() {
    const store = this.storage;
    if (!store) return false;
    try {
      store.setItem(ASSISTANCE_STORAGE_KEY, JSON.stringify(this.data));
      return true;
    } catch {
      return false;
    }
  }

  get(key) {
    return this.data[key];
  }

  set(key, value) {
    if (!(key in DEFAULT_ASSISTANCE_SETTINGS)) return;
    this.data[key] = value;
    this.save();
  }

  update(patch = {}) {
    let changed = false;
    for (const [k, v] of Object.entries(patch)) {
      if (k in DEFAULT_ASSISTANCE_SETTINGS && this.data[k] !== v) {
        this.data[k] = v;
        changed = true;
      }
    }
    if (changed) this.save();
    return changed;
  }

  shouldAutoLaunchTutorial() {
    return Boolean(this.data.autoTutorial && !this.data.tutorialCompleted && !this.data.tutorialSkipped);
  }

  resetTutorialProgress() {
    this.data.tutorialCompleted = false;
    this.data.tutorialSkipped = false;
    this.data.tutorialStepIndex = 0;
    this.data.tutorialPaused = false;
    this.save();
  }

  getTutorialStatusKey() {
    if (this.data.tutorialCompleted) return 'tut_statusCompleted';
    if (this.data.tutorialSkipped) return 'tut_statusSkipped';
    if (this.data.tutorialPaused) return 'tut_statusPaused';
    if (this.data.tutorialStepIndex > 0) return 'tut_statusInProgress';
    return 'tut_statusNotStarted';
  }
}
