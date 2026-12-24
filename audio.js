// 包内预制音频：点选、对错提示和整句朗读。实例在初始化时建好，播放时复用。

const SENTENCE_SRC = [
  'audio/s0.mp3',
  'audio/s1.mp3',
  'audio/s2.mp3',
  'audio/s3.mp3',
  'audio/s4.mp3',
  'audio/s5.mp3',
  'audio/s6.mp3',
  'audio/s7.mp3',
];

const SENTENCE_SEC = [1.65, 1.35, 1.49, 1.48, 1.54, 1.42, 1.55, 1.77];

let unlocked = false;
let hidden = false;
let voiceTimer = 0;
let voiceIndex = -1;
let voicePaused = false;

function makePool(src, size, volume) {
  const items = [];
  for (let i = 0; i < size; i++) {
    const audio = new Audio(src);
    audio.volume = volume;
    items.push(audio);
  }
  return { items: items, cursor: 0 };
}

const tapPool = makePool('audio/tap.mp3', 3, 0.7);
const okPool = makePool('audio/ok.mp3', 2, 0.8);
const badPool = makePool('audio/bad.mp3', 2, 0.75);
const voicePool = SENTENCE_SRC.map(function (src) { return makePool(src, 1, 1); });

function rewind(audio) {
  try {
    if (typeof audio.stop === 'function') audio.stop();
    else audio.currentTime = 0;
  } catch (err) {}
}

function playPool(pool) {
  if (!unlocked || hidden || !pool) return;
  const audio = pool.items[pool.cursor % pool.items.length];
  pool.cursor += 1;
  try { audio.pause(); } catch (err) {}
  rewind(audio);
  const task = audio.play();
  if (task && typeof task.catch === 'function') task.catch(function () {});
}

function stopPool(pool) {
  if (!pool) return;
  pool.items.forEach(function (audio) {
    try {
      audio.pause();
    } catch (err) {}
  });
}

export function unlockAudio() {
  unlocked = true;
}

export function playTap() {
  playPool(tapPool);
}

export function playBad() {
  playPool(badPool);
}

export function playCorrect(index) {
  playPool(okPool);
  voiceIndex = index;
  voicePaused = false;
  if (voiceTimer) clearTimeout(voiceTimer);
  voiceTimer = setTimeout(function () {
    voiceTimer = 0;
    if (voiceIndex === index) playPool(voicePool[index]);
  }, 180);
}

export function sentenceWait(index) {
  return Math.max(2.1, 0.18 + (SENTENCE_SEC[index] || 1.6) + 0.4);
}

export function pauseAudio() {
  hidden = true;
  if (voiceTimer) {
    clearTimeout(voiceTimer);
    voiceTimer = 0;
    voicePaused = voiceIndex >= 0;
  }
  stopPool(tapPool);
  stopPool(okPool);
  stopPool(badPool);
  voicePool.forEach(function (pool) {
    const audio = pool.items[0];
    if (!audio.paused && Number(audio.currentTime) > 0) voicePaused = true;
    try { audio.pause(); } catch (err) {}
  });
}

export function resumeAudio() {
  hidden = false;
  if (!unlocked || !voicePaused || voiceIndex < 0) {
    voicePaused = false;
    return;
  }
  voicePaused = false;
  playPool(voicePool[voiceIndex]);
}

export function stopVoice() {
  if (voiceTimer) clearTimeout(voiceTimer);
  voiceTimer = 0;
  voicePaused = false;
  voiceIndex = -1;
  voicePool.forEach(stopPool);
}

if (typeof dy !== 'undefined' && typeof dy.onAudioInterruptionBegin === 'function') {
  dy.onAudioInterruptionBegin(function () { pauseAudio(); });
}
if (typeof dy !== 'undefined' && typeof dy.onAudioInterruptionEnd === 'function') {
  dy.onAudioInterruptionEnd(function () { resumeAudio(); });
}
