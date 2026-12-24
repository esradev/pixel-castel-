// Crownhold — Assistance Settings & Persistence (Tutorial + Kingdom Advisor)
// Stored strictly separately from campaign save data (`crownhold_save_v1`).
// Safe in headless Node tests where localStorage may not exist.

export const ASSISTANCE_STORAGE_KEY = 'crownhold_assistance_v1';

export const TUTORIAL_STATUS = {
  NOT_STARTED: 'not_started',
  ACTIVE: 'active',
  PAUSED: 'paused',
  COMPLETED: 'completed',
  SKIPPED: 'skipped',
};

const VALID_STATUSES = new Set(Object.values(TUTORIAL_STATUS));

export const DEFAULT_ASSISTANCE_SETTINGS = {
  autoTutorial: true,
  tutorialStatus: TUTORIAL_STATUS.NOT_STARTED, // not_started | active | paused | completed | skipped
  tutorialCompleted: false,
  tutorialSkipped: false,
  tutorialStepIndex: 0,
  tutorialPaused: false,
  advisorEnabled: true,
  advisorActivated: false,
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

function deriveStatusFromLegacy(parsed) {
  if (VALID_STATUSES.has(parsed.tutorialStatus)) return parsed.tutorialStatus;
  if (parsed.tutorialCompleted) return TUTORIAL_STATUS.COMPLETED;
  if (parsed.tutorialSkipped) return TUTORIAL_STATUS.SKIPPED;
  if (parsed.tutorialPaused) return TUTORIAL_STATUS.PAUSED;
  if ((Number(parsed.tutorialStepIndex) || 0) > 0) return TUTORIAL_STATUS.ACTIVE;
  return TUTORIAL_STATUS.NOT_STARTED;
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
      const status = deriveStatusFromLegacy(parsed);
      const autoTutorial = typeof parsed.autoTutorial === 'boolean' ? parsed.autoTutorial : true;
      const advisorEnabled = typeof parsed.advisorEnabled === 'boolean' ? parsed.advisorEnabled : true;
      const next = {
        ...DEFAULT_ASSISTANCE_SETTINGS,
        autoTutorial,
        tutorialStatus: status,
        tutorialCompleted: status === TUTORIAL_STATUS.COMPLETED,
        tutorialSkipped: status === TUTORIAL_STATUS.SKIPPED,
        tutorialPaused: status === TUTORIAL_STATUS.PAUSED,
        tutorialStepIndex: Math.max(0, Number.isFinite(parsed.tutorialStepIndex) ? Math.floor(parsed.tutorialStepIndex) : 0),
        advisorEnabled,
        advisorActivated: false,
      };
      // Derive persisted activation flag safely
      next.advisorActivated = Boolean(
        advisorEnabled &&
          (status === TUTORIAL_STATUS.COMPLETED ||
            status === TUTORIAL_STATUS.SKIPPED ||
            (!autoTutorial && status === TUTORIAL_STATUS.NOT_STARTED))
      );
      return next;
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
    this.update({ [key]: value });
  }

  update(patch = {}) {
    let changed = false;
    const normalized = { ...patch };

    // Keep tutorialStatus and legacy boolean flags strictly synchronized
    if ('tutorialStatus' in normalized && VALID_STATUSES.has(normalized.tutorialStatus)) {
      const st = normalized.tutorialStatus;
      normalized.tutorialCompleted = st === TUTORIAL_STATUS.COMPLETED;
      normalized.tutorialSkipped = st === TUTORIAL_STATUS.SKIPPED;
      normalized.tutorialPaused = st === TUTORIAL_STATUS.PAUSED;
    } else if ('tutorialCompleted' in normalized && normalized.tutorialCompleted) {
      normalized.tutorialStatus = TUTORIAL_STATUS.COMPLETED;
      normalized.tutorialSkipped = false;
      normalized.tutorialPaused = false;
    } else if ('tutorialSkipped' in normalized && normalized.tutorialSkipped) {
      normalized.tutorialStatus = TUTORIAL_STATUS.SKIPPED;
      normalized.tutorialCompleted = false;
      normalized.tutorialPaused = false;
    } else if ('tutorialPaused' in normalized) {
      if (normalized.tutorialPaused) {
        if (this.data.tutorialStatus !== TUTORIAL_STATUS.COMPLETED && this.data.tutorialStatus !== TUTORIAL_STATUS.SKIPPED) {
          normalized.tutorialStatus = TUTORIAL_STATUS.PAUSED;
        }
      } else if (this.data.tutorialStatus === TUTORIAL_STATUS.PAUSED) {
        normalized.tutorialStatus = TUTORIAL_STATUS.ACTIVE;
      }
    }

    for (const [k, v] of Object.entries(normalized)) {
      if (k in DEFAULT_ASSISTANCE_SETTINGS && this.data[k] !== v) {
        this.data[k] = v;
        changed = true;
      }
    }
    if (changed) this.save();
    return changed;
  }

  shouldAutoLaunchTutorial() {
    const st = this.data.tutorialStatus;
    return Boolean(
      this.data.autoTutorial &&
        st !== TUTORIAL_STATUS.COMPLETED &&
        st !== TUTORIAL_STATUS.SKIPPED
    );
  }

  /**
   * Explicit Kingdom Advisor activation gate.
   * NEVER activates while tutorial is active or paused, or while an auto-launched
   * tutorial has not yet been completed or skipped.
   * If tutorial is disabled (`autoTutorial === false`), treats it as satisfied for
   * advisor activation without falsely marking tutorialStatus as completed.
   */
  canActivateAdvisor() {
    if (!this.data.advisorEnabled) return false;
    const st = this.data.tutorialStatus;
    if (st === TUTORIAL_STATUS.ACTIVE || st === TUTORIAL_STATUS.PAUSED) return false;
    if (st === TUTORIAL_STATUS.COMPLETED || st === TUTORIAL_STATUS.SKIPPED) return true;
    // st === 'not_started': only activate when auto-tutorial is explicitly disabled
    return !this.data.autoTutorial;
  }

  resetTutorialProgress() {
    this.update({
      tutorialStatus: TUTORIAL_STATUS.NOT_STARTED,
      tutorialCompleted: false,
      tutorialSkipped: false,
      tutorialPaused: false,
      tutorialStepIndex: 0,
      advisorActivated: false,
    });
  }

  getTutorialStatusKey() {
    switch (this.data.tutorialStatus) {
      case TUTORIAL_STATUS.COMPLETED: return 'tut_statusCompleted';
      case TUTORIAL_STATUS.SKIPPED: return 'tut_statusSkipped';
      case TUTORIAL_STATUS.PAUSED: return 'tut_statusPaused';
      case TUTORIAL_STATUS.ACTIVE: return 'tut_statusInProgress';
      default: return 'tut_statusNotStarted';
    }
  }
}
