// 包内预制音频：点选和对错提示。整句朗读已去掉。实例在初始化时建好，播放时复用。

let unlocked = false;
let hidden = false;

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
const okPool = makePool('audio/ok.mp3', 2, 0.92);
const badPool = makePool('audio/bad.mp3', 2, 0.75);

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

export function playCorrect() {
  playPool(okPool);
}

export function pauseAudio() {
  hidden = true;
  stopPool(tapPool);
  stopPool(okPool);
  stopPool(badPool);
}

export function resumeAudio() {
  hidden = false;
}

if (typeof dy !== 'undefined' && typeof dy.onAudioInterruptionBegin === 'function') {
  dy.onAudioInterruptionBegin(function () { pauseAudio(); });
}
if (typeof dy !== 'undefined' && typeof dy.onAudioInterruptionEnd === 'function') {
  dy.onAudioInterruptionEnd(function () { resumeAudio(); });
}
