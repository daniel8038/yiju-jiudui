import { createCloudProgress } from './cloud-progress.js';

function validRecord(record) {
  return record &&
    Number.isSafeInteger(record.best) && record.best >= 0 &&
    Number.isSafeInteger(record.bestCombo) && record.bestCombo >= 0 &&
    Number.isSafeInteger(record.done) && record.done >= 0 &&
    Number.isSafeInteger(record.plays) && record.plays >= 0;
}

export function createSentenceProgress(onRestore) {
  const state = { best: 0, bestCombo: 0, done: 0, plays: 0 };
  const cloud = createCloudProgress(() => ({
    best: state.best,
    bestCombo: state.bestCombo,
    done: state.done,
    plays: state.plays,
  }), function (record) {
    if (!validRecord(record)) throw new Error('无效的练习进度');
    state.best = Math.max(state.best, record.best);
    state.bestCombo = Math.max(state.bestCombo, record.bestCombo);
    state.done = Math.max(state.done, record.done);
    state.plays = Math.max(state.plays, record.plays);
    onRestore?.();
  });
  return {
    get best() { return state.best; },
    get bestCombo() { return state.bestCombo; },
    get done() { return state.done; },
    get plays() { return state.plays; },
    start: cloud.start,
    recordSentence() {
      state.done += 1;
      cloud.changed();
    },
    recordRound(score, combo) {
      if (Number.isSafeInteger(score) && score > state.best) state.best = score;
      if (Number.isSafeInteger(combo) && combo > state.bestCombo) state.bestCombo = combo;
      state.plays += 1;
      cloud.changed();
    },
  };
}
