import { createCloudProgress } from './cloud-progress.js';
import { filterKey, migrateCursorKey, normalizeCat, normalizeLevel } from './categories.js';

function validRecord(record) {
  if (!record) return false;
  if (!Number.isSafeInteger(record.best) || record.best < 0) return false;
  if (!Number.isSafeInteger(record.bestCombo) || record.bestCombo < 0) return false;
  if (!Number.isSafeInteger(record.done) || record.done < 0) return false;
  if (!Number.isSafeInteger(record.plays) || record.plays < 0) return false;
  if (record.dim != null && typeof record.dim !== 'string') return false;
  if (record.tag != null && typeof record.tag !== 'string') return false;
  if (record.level != null && record.level !== 1 && record.level !== 2 && record.level !== 3 && record.level !== 4) return false;
  if (record.cursors != null && (typeof record.cursors !== 'object' || Array.isArray(record.cursors))) return false;
  return true;
}

export function createSentenceProgress(onRestore) {
  const state = {
    best: 0,
    bestCombo: 0,
    done: 0,
    plays: 0,
    dim: 'all',
    tag: '',
    level: 1,
    cursors: {},
  };
  const cloud = createCloudProgress(() => ({
    best: state.best,
    bestCombo: state.bestCombo,
    done: state.done,
    plays: state.plays,
    dim: state.dim,
    tag: state.tag,
    level: state.level,
    cursors: state.cursors,
  }), function (record) {
    if (!validRecord(record)) throw new Error('无效的练习进度');
    state.best = Math.max(state.best, record.best);
    state.bestCombo = Math.max(state.bestCombo, record.bestCombo);
    state.done = Math.max(state.done, record.done);
    state.plays = Math.max(state.plays, record.plays);
    if (typeof record.dim === 'string' || typeof record.tag === 'string') {
      state.tag = normalizeCat(record.dim, record.tag);
      state.dim = state.tag ? 'cat' : 'all';
    }
    if (record.level != null) state.level = normalizeLevel(record.level);
    if (record.cursors && typeof record.cursors === 'object') {
      Object.keys(record.cursors).forEach(function (key) {
        const value = record.cursors[key];
        if (!Number.isSafeInteger(value) || value < 0) return;
        const nextKey = migrateCursorKey(key);
        if (state.cursors[nextKey] == null) state.cursors[nextKey] = value;
      });
    }
    onRestore?.();
  });
  return {
    get best() { return state.best; },
    get bestCombo() { return state.bestCombo; },
    get done() { return state.done; },
    get plays() { return state.plays; },
    get dim() { return state.dim; },
    get tag() { return state.tag; },
    get level() { return state.level; },
    start: cloud.start,
    cursorOf(cat, level) {
      return state.cursors[filterKey(cat, level || state.level)] || 0;
    },
    setFilter(dim, tag, level) {
      state.tag = normalizeCat(dim, tag);
      state.dim = state.tag ? 'cat' : 'all';
      if (level != null) state.level = normalizeLevel(level);
      cloud.changed();
    },
    setLevel(level) {
      const next = normalizeLevel(level);
      if (state.level === next) return;
      state.level = next;
      cloud.changed();
    },
    setCursor(cat, cursor, level) {
      const key = filterKey(cat, level || state.level);
      const next = Number.isSafeInteger(cursor) && cursor >= 0 ? cursor : 0;
      if (state.cursors[key] === next) return;
      state.cursors[key] = next;
      cloud.changed();
    },
    recordSentence() {
      state.done += 1;
      cloud.changed();
    },
    recordBest(score, combo) {
      let changed = false;
      if (Number.isSafeInteger(score) && score > state.best) {
        state.best = score;
        changed = true;
      }
      if (Number.isSafeInteger(combo) && combo > state.bestCombo) {
        state.bestCombo = combo;
        changed = true;
      }
      if (changed) cloud.changed();
    },
    recordRound(score, combo) {
      if (Number.isSafeInteger(score) && score > state.best) state.best = score;
      if (Number.isSafeInteger(combo) && combo > state.bestCombo) state.bestCombo = combo;
      state.plays += 1;
      cloud.changed();
    },
  };
}
