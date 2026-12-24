// 包内预制音频：点选、对错提示和单词读音。播放器少量复用，点到再加载对应单词。

import { WORD_AUDIO } from './word-audio.js';

let unlocked = false;
let hidden = false;
let speakToken = 0;
let speakQueue = [];
let speakIndex = 0;
let speakDone = null;
let speakActive = false;
let speakTimer = 0;
let speakWatch = 0;
let speakRetry = 0;
let readyLine = [];

function makePool(src, size, volume) {
  const items = [];
  for (let i = 0; i < size; i++) {
    const audio = new Audio(src);
    audio.volume = volume;
    items.push(audio);
  }
  return { items: items, cursor: 0 };
}

const tapPool = makePool('audio/tap.mp3', 3, 0.55);
const okPool = makePool('audio/ok.mp3', 2, 0.92);
const badPool = makePool('audio/bad.mp3', 2, 0.75);
const voicePool = makePool('', 2, 1);

function currentSrc(audio) {
  if (!audio) return '';
  const attr = audio.getAttribute && audio.getAttribute('src');
  return String(attr || audio.src || '');
}

function sameSrc(audio, src) {
  const now = currentSrc(audio);
  if (!now || !src) return false;
  return now === src || now.slice(-src.length) === src;
}

function rewind(audio) {
  if (!audio) return;
  try { audio.pause(); } catch (err) {}
  try {
    if (typeof audio.stop === 'function') audio.stop();
  } catch (err) {}
  try { audio.currentTime = 0; } catch (err) {}
}

function playPool(pool) {
  if (!unlocked || hidden || !pool) return;
  const audio = pool.items[pool.cursor % pool.items.length];
  pool.cursor += 1;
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

export function wordKey(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9']+$/g, '');
}

function wordSrc(text) {
  const key = wordKey(text);
  return key ? WORD_AUDIO[key] || '' : '';
}

function lineSrcs(line) {
  const words = Array.isArray(line) ? line : String(line || '').trim().split(/\s+/);
  return words.map(wordSrc).filter(Boolean);
}

function clearSpeakTimers() {
  if (speakTimer) {
    clearTimeout(speakTimer);
    speakTimer = 0;
  }
  if (speakWatch) {
    clearTimeout(speakWatch);
    speakWatch = 0;
  }
  if (speakRetry) {
    clearTimeout(speakRetry);
    speakRetry = 0;
  }
}

function clipLimitMs(audio) {
  const duration = audio && audio.duration;
  if (duration && isFinite(duration) && duration > 0) {
    return Math.min(1600, Math.ceil(duration * 1000) + 40);
  }
  return 1600;
}

function prepareVoice(audio, src) {
  if (!audio || !src) return;
  if (!sameSrc(audio, src)) audio.src = src;
}

function preloadReadyLine() {
  readyLine.forEach(function (src, index) {
    if (index >= voicePool.items.length) return;
    prepareVoice(voicePool.items[index], src);
  });
}

function preloadNextSpeak() {
  if (speakIndex >= speakQueue.length) return;
  const idle = voicePool.items[voicePool.cursor % voicePool.items.length];
  prepareVoice(idle, speakQueue[speakIndex]);
}

function stopVoice() {
  speakToken += 1;
  speakQueue = [];
  speakIndex = 0;
  speakDone = null;
  speakActive = false;
  clearSpeakTimers();
  stopPool(voicePool);
}

function finishSpeak(token) {
  if (token !== speakToken) return;
  const done = speakDone;
  speakQueue = [];
  speakIndex = 0;
  speakDone = null;
  speakActive = false;
  clearSpeakTimers();
  if (typeof done === 'function') done();
}

function playVoiceSrc(src, token, onEnded) {
  if (!src || !unlocked || hidden) {
    onEnded();
    return;
  }
  const audio = voicePool.items[voicePool.cursor % voicePool.items.length];
  voicePool.cursor += 1;
  rewind(audio);
  let settled = false;
  let started = false;
  let retried = false;
  function done() {
    if (settled) return;
    settled = true;
    clearSpeakTimers();
    audio.onended = null;
    audio.onerror = null;
    audio.onloadedmetadata = null;
    audio.onplay = null;
    if (token === speakToken) onEnded();
  }
  function markStarted() {
    started = true;
  }
  function armLimit() {
    if (settled || token !== speakToken) return;
    if (!sameSrc(audio, src)) return;
    if (typeof audio.readyState === 'number' && audio.readyState < 1) {
      if (speakTimer) clearTimeout(speakTimer);
      speakTimer = setTimeout(done, 1600);
      return;
    }
    if (speakTimer) clearTimeout(speakTimer);
    speakTimer = setTimeout(done, clipLimitMs(audio));
  }
  function watchEnd() {
    if (settled || token !== speakToken) return;
    const duration = audio.duration;
    const now = audio.currentTime;
    if (!started && now > 0.02) started = true;
    if (started && duration && isFinite(duration) && duration > 0 && sameSrc(audio, src) && now >= duration - 0.02) {
      done();
      return;
    }
    speakWatch = setTimeout(watchEnd, 30);
  }
  function startPlay() {
    if (settled || token !== speakToken) return;
    const task = audio.play();
    if (task && typeof task.catch === 'function') {
      task.catch(function () {
        if (settled || token !== speakToken) return;
        if (!retried) {
          retried = true;
          speakRetry = setTimeout(startPlay, 40);
          return;
        }
        done();
      });
    }
  }
  audio.onplay = markStarted;
  audio.onended = function () {
    if (!started && audio.currentTime < 0.05) return;
    done();
  };
  audio.onerror = done;
  audio.onloadedmetadata = armLimit;
  prepareVoice(audio, src);
  armLimit();
  startPlay();
  speakWatch = setTimeout(watchEnd, 30);
}

function playNextSpeak(token) {
  if (token !== speakToken) return;
  if (hidden) return;
  if (speakIndex >= speakQueue.length) {
    finishSpeak(token);
    return;
  }
  const src = speakQueue[speakIndex];
  speakIndex += 1;
  playVoiceSrc(src, token, function () {
    playNextSpeak(token);
  });
  preloadNextSpeak();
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

export function prepareSpeak(line) {
  readyLine = lineSrcs(line);
  if (!speakActive) preloadReadyLine();
}

export function playWord(text) {
  if (!unlocked || hidden) return;
  const src = wordSrc(text);
  if (!src) {
    playTap();
    return;
  }
  stopVoice();
  const token = speakToken;
  speakActive = true;
  playVoiceSrc(src, token, function () {
    if (token === speakToken) speakActive = false;
  });
}

export function playSentence(line, onDone) {
  stopVoice();
  speakQueue = readyLine.length ? readyLine.slice() : lineSrcs(line);
  speakIndex = 0;
  speakDone = typeof onDone === 'function' ? onDone : null;
  speakActive = speakQueue.length > 0;
  const token = speakToken;
  if (!speakActive) {
    finishSpeak(token);
    return;
  }
  playNextSpeak(token);
}

export function stopSpeech() {
  stopVoice();
}

export function isSpeaking() {
  return speakActive;
}

export function pauseAudio() {
  hidden = true;
  clearSpeakTimers();
  stopPool(tapPool);
  stopPool(okPool);
  stopPool(badPool);
  stopPool(voicePool);
}

export function resumeAudio() {
  hidden = false;
  if (speakActive && speakQueue.length) playNextSpeak(speakToken);
}

if (typeof dy !== 'undefined' && typeof dy.onAudioInterruptionBegin === 'function') {
  dy.onAudioInterruptionBegin(function () { pauseAudio(); });
}
if (typeof dy !== 'undefined' && typeof dy.onAudioInterruptionEnd === 'function') {
  dy.onAudioInterruptionEnd(function () { resumeAudio(); });
}
