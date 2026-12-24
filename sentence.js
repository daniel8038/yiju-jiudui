// 遣词造句学英语：Feed 与详情页共用题库、判定、进度和画法。这里不接输入。

import { playTap, playBad, playCorrect, playWord, playSentence, prepareSpeak, stopSpeech } from './audio.js';
import { CATS, LEVELS, catName, levelName, normalizeCat, normalizeLevel, sentenceMatches } from './categories.js';

let SENTENCES = [];

export function installBank(list) {
  SENTENCES = Array.isArray(list) ? list : [];
}

export { SENTENCES };

export const game = {
  state: 'play',
  index: 0,
  order: [0],
  score: 0,
  combo: 0,
  finished: 0,
  chips: [],
  slot: [],
  result: '',
  flash: 0,
  waitNext: 0,
  cheer: 0,
  sparks: [],
  sparkSeeded: false,
  reading: false,
  afterRead: 0,
  speakLine: [],
  dim: 'all',
  tag: '',
  level: 1,
  pickLevel: 1,
};

let progressStore = null;

export function bindStore(store) {
  if (store) progressStore = store;
}

function wordsOf(en) {
  return en.trim().split(/\s+/);
}

function shuffle(list, seed) {
  const arr = list.slice();
  let s = seed >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  if (arr.length > 1 && arr.every(function (item, i) { return item.id === list[i].id; })) {
    const tmp = arr[0];
    arr[0] = arr[1];
    arr[1] = tmp;
  }
  return arr;
}

export function currentSentence() {
  return SENTENCES[game.order[game.index]] || SENTENCES[0] || { id: 0, zh: '', en: '', cat: 'life', level: 1 };
}

export function filterLabel() {
  const level = levelName(game.level);
  if (!game.tag) return level + ' · 分类：全部';
  return level + ' · ' + catName(game.tag);
}

function poolOf(cat, level) {
  const lv = normalizeLevel(level);
  return SENTENCES.map(function (item, index) { return index; }).filter(function (index) {
    const item = SENTENCES[index];
    return item.level === lv && sentenceMatches(item, cat);
  });
}

function currentIndex(store) {
  const pool = poolOf(game.tag, game.level);
  const cursor = store && typeof store.cursorOf === 'function' ? store.cursorOf(game.tag, game.level) : 0;
  if (!pool.length) {
    const fallback = poolOf('', 1);
    return fallback[cursor % Math.max(1, fallback.length)] || 0;
  }
  return pool[cursor % pool.length];
}

export function startRound(store) {
  progressStore = store || progressStore;
  if (store) {
    game.tag = normalizeCat(store.dim, store.tag);
    game.dim = game.tag ? 'cat' : 'all';
    game.level = normalizeLevel(store.level);
  }
  game.state = 'play';
  game.index = 0;
  game.score = 0;
  game.combo = 0;
  game.finished = 0;
  game.result = '';
  game.flash = 0;
  game.waitNext = 0;
  game.cheer = 0;
  game.sparks = [];
  game.sparkSeeded = false;
  game.pickLevel = game.level;
  const active = store || progressStore;
  if (active && typeof active.recordRound === 'function') active.recordRound(0, 0);
  loadSentence();
}

export function applySavedProgress(store) {
  if (!store) return;
  const idle = game.slot.length === 0 && game.chips.length > 0 && game.index === 0 && game.finished === 0;
  game.tag = normalizeCat(store.dim, store.tag);
  game.dim = game.tag ? 'cat' : 'all';
  game.level = normalizeLevel(store.level);
  if (game.state === 'pick') {
    game.pickLevel = game.level;
    return;
  }
  if (idle || game.state !== 'play') startRound(store);
}

export function openPick() {
  game.state = 'pick';
  game.pickLevel = game.level || 1;
}

export function closePick() {
  if (game.state !== 'pick') return;
  if (normalizeLevel(game.pickLevel) !== game.level) {
    applyFilter(game.tag, game.pickLevel);
    return;
  }
  game.state = 'play';
}

export function chooseLevel(level) {
  game.pickLevel = normalizeLevel(level);
}

export function chooseCat(cat) {
  applyFilter(cat === 'all' ? '' : cat, game.pickLevel);
}

function applyFilter(cat, level) {
  game.tag = normalizeCat('cat', cat);
  game.dim = game.tag ? 'cat' : 'all';
  game.level = normalizeLevel(level == null ? game.pickLevel : level);
  if (progressStore && typeof progressStore.setFilter === 'function') {
    progressStore.setFilter(game.dim, game.tag, game.level);
  }
  startRound(progressStore);
}

function loadSentence() {
  stopSpeech();
  game.order = [currentIndex(progressStore)];
  game.index = 0;
  const words = wordsOf(currentSentence().en);
  const chips = words.map(function (text, id) { return { id: id, text: text }; });
  game.chips = shuffle(chips, 97 + currentSentence().id * 13);
  game.slot = [];
  game.result = '';
  game.waitNext = 0;
  game.cheer = 0;
  game.reading = false;
  game.afterRead = 0;
  game.speakLine = words.slice();
  game.sparks = [];
  game.sparkSeeded = false;
  prepareSpeak(game.speakLine);
}

function slotFilled() {
  return game.speakLine.length > 0 && game.slot.length === game.speakLine.length;
}

function slotCorrect() {
  return slotFilled() && game.slot.every(function (chip, i) { return chip.id === i; });
}

export function placeChip(id) {
  if (game.state !== 'play' || game.result === 'ok') return false;
  const chip = game.chips.find(function (item) { return item.id === id; });
  if (!chip) return false;
  game.chips = game.chips.filter(function (item) { return item.id !== id; });
  game.slot.push(chip);
  game.result = '';
  if (!slotCorrect()) playWord(chip.text);
  if (slotFilled()) judge();
  return true;
}

export function removeChip(id) {
  if (game.state !== 'play' || game.result === 'ok') return false;
  const at = game.slot.findIndex(function (item) { return item.id === id; });
  if (at < 0) return false;
  const chip = game.slot.splice(at, 1)[0];
  game.chips.push(chip);
  game.result = '';
  playWord(chip.text);
  return true;
}

export function insertChip(id, at) {
  if (game.state !== 'play' || game.result === 'ok') return false;
  const fromSlot = game.slot.findIndex(function (item) { return item.id === id; });
  const chip = (fromSlot >= 0 ? game.slot[fromSlot] : null) || game.chips.find(function (item) { return item.id === id; });
  if (!chip) return false;
  if (fromSlot >= 0) game.slot.splice(fromSlot, 1);
  else game.chips = game.chips.filter(function (item) { return item.id !== id; });
  const dest = Math.max(0, Math.min(at, game.slot.length));
  game.slot.splice(dest, 0, chip);
  game.result = '';
  if (!slotCorrect()) playWord(chip.text);
  if (slotFilled()) judge();
  return true;
}

function judge() {
  const ok = slotCorrect();
  if (ok) {
    game.result = 'ok';
    game.combo += 1;
    game.score += Math.min(20, 10 + Math.max(0, game.combo - 1) * 2);
    game.finished += 1;
    game.flash = 0;
    game.cheer = 0;
    game.waitNext = 0;
    game.sparks = [];
    game.sparkSeeded = false;
    game.reading = true;
    game.afterRead = 0;
    playSentence(game.speakLine, afterSentenceRead);
    if (progressStore && typeof progressStore.recordSentence === 'function') progressStore.recordSentence();
    if (progressStore && typeof progressStore.recordBest === 'function') {
      progressStore.recordBest(game.score, game.combo);
    }
    if (progressStore && typeof progressStore.setCursor === 'function') {
      const pool = poolOf(game.tag, game.level);
      const next = (progressStore.cursorOf(game.tag, game.level) + 1) % Math.max(1, pool.length);
      progressStore.setCursor(game.tag, next, game.level);
    }
  } else {
    game.result = 'bad';
    game.combo = 0;
    game.flash = 0.35;
    playBad();
  }
}

function afterSentenceRead() {
  if (game.result !== 'ok') return;
  game.afterRead = 0.3;
}

function celebrateCorrect() {
  if (game.result !== 'ok') return;
  game.reading = false;
  game.afterRead = 0;
  game.flash = 0.55;
  game.cheer = 1.28;
  game.waitNext = 1.32;
  game.sparks = [];
  game.sparkSeeded = false;
  playCorrect();
}

export function goNext() {
  if (game.state !== 'play') return;
  loadSentence();
}

function seedSparks(cx, cy) {
  const sparks = [];
  const bursts = [
    { x: cx - 140, y: cy - 70, delay: 0 },
    { x: cx, y: cy - 108, delay: 0.07 },
    { x: cx + 140, y: cy - 64, delay: 0.14 },
  ];
  bursts.forEach(function (burst, bi) {
    const rays = 18 + Math.min(6, game.combo);
    for (let i = 0; i < rays; i++) {
      const spread = (i / (rays - 1) - 0.5) * Math.PI * 1.55;
      const ang = -Math.PI / 2 + spread + (bi - 1) * 0.05;
      const speed = 280 + (i % 5) * 56 + bi * 16;
      sparks.push({
        kind: 'spark',
        delay: burst.delay,
        x: burst.x,
        y: burst.y,
        px: burst.x,
        py: burst.y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        age: 0,
        life: 0.92 + (i % 4) * 0.08,
        tone: (i + bi) % 4,
      });
    }
  });
  for (let i = 0; i < 24; i++) {
    const ang = -Math.PI * 0.92 + (i / 23) * Math.PI * 0.84;
    sparks.push({
      kind: 'confetti',
      delay: 0.04,
      x: cx + (i % 5 - 2) * 18,
      y: cy - 8,
      px: cx,
      py: cy,
      vx: Math.cos(ang) * (90 + (i % 5) * 24),
      vy: -240 - (i % 4) * 28,
      rot: i * 0.37,
      vr: (i % 2 ? 1 : -1) * (5 + (i % 4)),
      w: 10 + (i % 4),
      h: 20 + (i % 6),
      age: 0,
      life: 1.18 + (i % 3) * 0.06,
      tone: i % 4,
    });
  }
  game.sparks = sparks;
  game.sparkSeeded = true;
}

function stepSparks(dt) {
  if (!game.sparks.length) return false;
  game.sparks.forEach(function (p) {
    p.age += dt;
    if (p.age < p.delay) return;
    p.px = p.x;
    p.py = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.kind === 'confetti' ? 360 : 540) * dt;
    p.vx *= p.kind === 'confetti' ? 0.994 : 0.988;
    if (p.kind === 'confetti') p.rot += p.vr * dt;
  });
  game.sparks = game.sparks.filter(function (p) { return p.age < p.life + p.delay; });
  return game.sparks.length > 0;
}

export function tick(dt, store) {
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt);
  if (game.cheer > 0) game.cheer = Math.max(0, game.cheer - dt);
  const sparking = stepSparks(dt);
  if (game.afterRead > 0) {
    game.afterRead -= dt;
    if (game.afterRead <= 0) celebrateCorrect();
  }
  if (game.waitNext > 0) {
    game.waitNext -= dt;
    if (game.waitNext <= 0) goNext();
  }
  return game.flash > 0 || game.cheer > 0 || sparking || game.waitNext > 0 || game.reading || game.afterRead > 0;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function hitRect(p, r) {
  return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

const SCENE_TONE = {
  生活日常: '#e0b15a',
  出行住宿: '#6eb8b0',
  吃饭购物: '#e08a62',
  学习校园: '#7ea0d6',
  工作职场: '#c9a0e0',
  健康安全: '#7eae7a',
  专业行业: '#d2a15c',
  兴趣社交: '#e09ab0',
};

const BOARD_WIDE = { chipH: 96, rowStep: 112, fontSize: 34, minW: 96, pad: 40, trayMin: 168, trayPad: 56 };
const BOARD_TIGHT = { chipH: 88, rowStep: 100, fontSize: 30, minW: 88, pad: 32, trayMin: 140, trayPad: 44 };
const CAT_TOP = 104;
const PROMPT_TOP = 248;

function contentTop(app, reserveBottom) {
  const box = app.box;
  const floor = box.bottom - (reserveBottom || 0);
  const avail = Math.max(1, floor - box.top);
  const extra = Math.max(0, avail - 860);
  return box.top + Math.min(72, Math.round(extra * 0.28));
}

const BG_COLOR = '#246864';
let frogImage = null;
let frogLoading = false;

function ensureFrogImage(app) {
  if (frogImage || frogLoading) return;
  frogLoading = true;
  const img = new Image();
  img.onload = function () {
    frogImage = img;
    frogLoading = false;
    if (app && typeof app.invalidate === 'function') app.invalidate();
  };
  img.onerror = function () {
    frogLoading = false;
  };
  img.src = 'assets/frog-lily.png';
}

export function drawBackground(ctx, app) {
  const cw = app.canvas.width;
  const ch = app.canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, cw, ch);
  ensureFrogImage(app);
  if (!frogImage || !frogImage.width || !frogImage.height) return;
  const feed = app.scene !== 'detail';
  const dw = feed ? cw * 0.26 : cw * 0.78;
  const dh = dw * (frogImage.height / frogImage.width);
  const x = feed ? cw * 0.028 : (cw - dw) / 2;
  const y = feed ? ch * 0.845 - dh : ch - dh - ch * 0.028;
  ctx.drawImage(frogImage, x, y, dw, dh);
}

function chipWidth(ctx, text, font, metrics) {
  ctx.font = metrics.fontSize + 'px ' + font;
  return Math.max(metrics.minW, Math.ceil(ctx.measureText(text).width) + metrics.pad);
}

function placeRow(items, left, right, y, ctx, font, metrics) {
  const gap = 12;
  const rows = [];
  let row = [];
  let width = 0;
  items.forEach(function (item) {
    const w = Math.min(right - left, chipWidth(ctx, item.text, font, metrics));
    if (row.length && width + gap + w > right - left) {
      rows.push(row);
      row = [];
      width = 0;
    }
    row.push({ item: item, w: w });
    width += (row.length > 1 ? gap : 0) + w;
  });
  if (row.length) rows.push(row);
  const hits = [];
  rows.forEach(function (cells, rowIndex) {
    const rowW = cells.reduce(function (sum, cell, i) { return sum + cell.w + (i ? gap : 0); }, 0);
    let x = left + Math.max(0, (right - left - rowW) / 2);
    const cy = y + rowIndex * metrics.rowStep;
    cells.forEach(function (cell) {
      hits.push({
        id: cell.item.id,
        text: cell.item.text,
        x: x,
        y: cy,
        w: cell.w,
        h: metrics.chipH,
        fontSize: metrics.fontSize,
      });
      x += cell.w + gap;
    });
  });
  return {
    hits: hits,
    height: Math.max(metrics.chipH, rows.length * metrics.rowStep - (metrics.rowStep - metrics.chipH)),
    rows: rows.length,
  };
}

function findChip(id) {
  return game.slot.find(function (item) { return item.id === id; })
    || game.chips.find(function (item) { return item.id === id; })
    || null;
}

function isOverSlot(x, y, layout) {
  return y >= layout.slotY - 28 && y <= layout.slotY + layout.trayH + 36
    && x >= layout.left - 8 && x <= layout.right + 8;
}

function findInsertIndex(hits, x, y) {
  const real = hits.filter(function (hit) { return hit.id >= 0; });
  if (!real.length) return 0;
  let bestY = real[0].y;
  let bestDist = Infinity;
  real.forEach(function (hit) {
    const dist = Math.abs(y - (hit.y + hit.h / 2));
    if (dist < bestDist) {
      bestDist = dist;
      bestY = hit.y;
    }
  });
  const row = real.filter(function (hit) { return hit.y === bestY; }).sort(function (a, b) { return a.x - b.x; });
  for (let i = 0; i < row.length; i++) {
    if (x < row[i].x + row[i].w / 2) return real.indexOf(row[i]);
  }
  return real.indexOf(row[row.length - 1]) + 1;
}

function dragLists(drag, insertAt, overSlot) {
  const chip = findChip(drag.chipId);
  const slot = game.slot.filter(function (item) { return item.id !== drag.chipId; });
  const bank = game.chips.filter(function (item) { return item.id !== drag.chipId; });
  if (!chip) return { slot: game.slot.slice(), bank: game.chips.slice(), chip: null };
  if (overSlot || drag.kind === 'slot') {
    const at = Math.max(0, Math.min(insertAt, slot.length));
    slot.splice(at, 0, { id: -2, text: chip.text, placeholder: true });
  }
  return { slot: slot, bank: bank, chip: chip };
}

function wrapPromptLines(ctx, text, maxWidth, maxLines) {
  const raw = String(text || '');
  if (!raw) return [''];
  if (maxLines <= 1 || ctx.measureText(raw).width <= maxWidth) return [raw];
  const lines = [];
  let rest = raw;
  while (rest && lines.length < maxLines - 1) {
    if (ctx.measureText(rest).width <= maxWidth) break;
    let cut = 1;
    for (let i = 1; i <= rest.length; i += 1) {
      if (ctx.measureText(rest.slice(0, i)).width > maxWidth) break;
      cut = i;
    }
    lines.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) lines.push(rest);
  return lines;
}

function fitPromptText(ctx, text, font, maxWidth, maxLines, fontSize, minFontSize) {
  let chosen = fontSize;
  let lines = [String(text || '')];
  for (let size = fontSize; size >= minFontSize; size -= 1) {
    ctx.font = size + 'px ' + font;
    const next = wrapPromptLines(ctx, text, maxWidth, maxLines);
    const widest = next.reduce(function (max, line) { return Math.max(max, ctx.measureText(line).width); }, 0);
    chosen = size;
    lines = next;
    if (widest <= maxWidth + 0.5 && next.length <= maxLines) break;
  }
  return { fontSize: chosen, lines: lines };
}

function layoutPrompt(ctx, app, left, right, top) {
  const sentence = currentSentence();
  const tag = sentence.cat || '练习';
  const zh = sentence.zh || '';
  ctx.font = '28px ' + app.font;
  const tagW = Math.max(96, Math.ceil(ctx.measureText(tag).width) + 36);
  const tagH = 40;
  const tagX = left + 16;
  const zhX = tagX + tagW + 12;
  const zhW = Math.max(48, right - 16 - zhX);
  let fit = fitPromptText(ctx, zh, app.font, zhW, 1, 34, 24);
  ctx.font = fit.fontSize + 'px ' + app.font;
  if (ctx.measureText(zh).width > zhW + 0.5) {
    fit = fitPromptText(ctx, zh, app.font, zhW, 2, 34, 24);
  }
  const lineCount = Math.max(1, fit.lines.length);
  const height = lineCount > 1 ? Math.max(60, 16 + Math.ceil(lineCount * fit.fontSize * 1.25) + 16) : 60;
  const mid = top + height / 2;
  return {
    top: top,
    height: height,
    bottom: top + height,
    tag: { text: tag, x: tagX, y: mid - tagH / 2, w: tagW, h: tagH },
    zh: { text: zh, x: zhX, y: mid, w: zhW, h: height - 12, fontSize: fit.fontSize, lines: fit.lines },
  };
}

function drawLeftPrompt(ctx, app, prompt) {
  const lines = prompt.zh.lines && prompt.zh.lines.length ? prompt.zh.lines : [prompt.zh.text];
  const size = prompt.zh.fontSize || 34;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = size + 'px ' + app.font;
  const step = size * 1.2;
  const startY = prompt.zh.y - ((lines.length - 1) * step) / 2;
  lines.forEach(function (line, index) {
    ctx.fillText(line, prompt.zh.x, startY + index * step);
  });
  ctx.textAlign = 'center';
}

function buildBoard(ctx, app, reserveBottom, metrics, lists) {
  const box = app.box;
  const origin = contentTop(app, reserveBottom);
  const left = box.left + 8;
  const right = box.right - 8;
  const prompt = layoutPrompt(ctx, app, left, right, origin + PROMPT_TOP);
  const slotTop = prompt.bottom + 12;
  const sourceSlot = lists ? lists.slot : game.slot;
  const sourceBank = lists ? lists.bank : game.chips;
  const slotItems = sourceSlot.length ? sourceSlot : [];
  const wordItems = wordsOf(currentSentence().en).map(function (text, id) {
    return { id: id, text: text };
  });
  const slot = slotItems.length
    ? placeRow(slotItems, left + 14, right - 14, slotTop + 28, ctx, app.font, metrics)
    : { hits: [], height: metrics.chipH, rows: 1 };
  const ghosts = slotItems.length
    ? { hits: [], height: metrics.chipH, rows: 1 }
    : placeRow(wordItems, left + 14, right - 14, slotTop + 28, ctx, app.font, metrics);
  const fullTray = placeRow(wordItems, left + 14, right - 14, slotTop + 28, ctx, app.font, metrics);
  const trayInnerH = Math.max(slot.height, fullTray.height);
  let trayH = Math.max(metrics.trayMin, trayInnerH + metrics.trayPad);
  const playBottom = box.bottom - reserveBottom;
  let hintY = slotTop + trayH + 34;
  const bankProbe = placeRow(sourceBank.length ? sourceBank : [{ id: -1, text: '词' }], left + 16, right - 16, 0, ctx, app.font, metrics);
  let bankTop = hintY + 52;
  const bankLimit = playBottom - 10;
  if (bankTop + bankProbe.height > bankLimit) {
    const overflow = bankTop + bankProbe.height - bankLimit;
    trayH = Math.max(metrics.chipH + 36, trayH - overflow);
    hintY = slotTop + trayH + 34;
    bankTop = hintY + 52;
  }
  if (bankTop + bankProbe.height > bankLimit) bankTop = Math.max(hintY + 40, bankLimit - bankProbe.height);
  const bank = sourceBank.length
    ? placeRow(sourceBank, left + 16, right - 16, bankTop, ctx, app.font, metrics)
    : { hits: [], height: 0, rows: 0 };
  return {
    origin: origin,
    prompt: prompt,
    left: left,
    right: right,
    slotY: slotTop,
    chipFont: metrics.fontSize,
    trayH: trayH,
    slotHits: slot.hits,
    slotGhosts: ghosts.hits,
    bankHits: bank.hits,
    bankTop: bankTop,
    hintY: hintY,
    chipH: metrics.chipH,
    overflow: bank.hits.some(function (hit) { return hit.y + hit.h > bankLimit; }) || hintY + 18 > bankTop - 16,
  };
}

function withCatHit(app, layout) {
  const origin = layout.origin;
  layout.catHit = {
    x: layout.left,
    y: origin + CAT_TOP,
    w: layout.right - layout.left,
    h: 88,
  };
  return layout;
}

function pickBoard(ctx, app, reserveBottom, lists) {
  const wide = buildBoard(ctx, app, reserveBottom, BOARD_WIDE, lists);
  if (!wide.overflow) return withCatHit(app, wide);
  return withCatHit(app, buildBoard(ctx, app, reserveBottom, BOARD_TIGHT, lists));
}

export function layoutBoard(ctx, app, reserveBottom, drag) {
  if (!drag || !drag.moved || game.state !== 'play' || game.result === 'ok') {
    return pickBoard(ctx, app, reserveBottom, null);
  }
  const chip = findChip(drag.chipId);
  if (!chip) return pickBoard(ctx, app, reserveBottom, null);
  const remain = {
    slot: game.slot.filter(function (item) { return item.id !== drag.chipId; }),
    bank: game.chips.filter(function (item) { return item.id !== drag.chipId; }),
  };
  const probe = pickBoard(ctx, app, reserveBottom, remain);
  const overSlot = isOverSlot(drag.px, drag.py, probe);
  let insertAt = remain.slot.length;
  if (overSlot) insertAt = findInsertIndex(probe.slotHits, drag.px, drag.py);
  else if (drag.kind === 'slot') {
    insertAt = game.slot.findIndex(function (item) { return item.id === drag.chipId; });
  }
  const lists = dragLists(drag, insertAt, overSlot);
  const layout = pickBoard(ctx, app, reserveBottom, lists);
  const ph = layout.slotHits.find(function (hit) { return hit.id === -2; });
  layout.drag = {
    chip: chip,
    insertAt: insertAt,
    overSlot: overSlot,
    px: drag.px,
    py: drag.py,
    grabX: drag.grabX,
    grabY: drag.grabY,
    moved: true,
    w: ph ? ph.w : Math.max(metricsWidth(ctx, chip.text, app.font), 96),
    h: layout.chipH || 96,
    fontSize: layout.chipFont || 34,
  };
  return layout;
}

function metricsWidth(ctx, text, font) {
  ctx.font = '34px ' + font;
  return Math.ceil(ctx.measureText(text).width) + 40;
}

function drawChip(ctx, app, hit, tone, pressed, lifted) {
  const y = hit.y + (pressed ? 3 : 0) - (lifted ? 10 : 0);
  const face = tone === 'ok' ? '#e7f3df' : tone === 'bad' ? '#f7e0d8' : tone === 'slot' ? '#fff8ec' : '#f4e4c4';
  const lip = tone === 'ok' ? '#b7d0a8' : tone === 'bad' ? '#d7a090' : '#c9a45a';
  ctx.fillStyle = lifted ? 'rgba(8,10,14,0.5)' : 'rgba(8,10,14,0.38)';
  roundRect(ctx, hit.x + (lifted ? 6 : 2), y + (lifted ? 16 : 10), hit.w, hit.h, 24);
  ctx.fill();
  ctx.fillStyle = lip;
  roundRect(ctx, hit.x, y + 6, hit.w, hit.h, 24);
  ctx.fill();
  ctx.fillStyle = face;
  roundRect(ctx, hit.x, y, hit.w, hit.h - 4, 24);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  roundRect(ctx, hit.x + 10, y + 8, hit.w - 20, 16, 8);
  ctx.fill();
  ctx.strokeStyle = lifted ? '#e0b15a' : tone === 'slot' ? '#b8893c' : 'rgba(140,104,48,0.55)';
  ctx.lineWidth = lifted ? 3 : 2;
  roundRect(ctx, hit.x, y, hit.w, hit.h - 4, 24);
  ctx.stroke();
  ctx.fillStyle = '#1a2230';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = hit.fontSize || 34;
  app.drawFittedText(ctx, hit.text, hit.x + hit.w / 2, y + hit.h / 2, Math.max(24, hit.w - 18), hit.h - 18, {
    fontSize: fontSize,
    minFontSize: 18,
    fontFamily: app.font,
    maxLines: 1,
  });
}

function drawGhost(ctx, hit, active) {
  ctx.fillStyle = active ? 'rgba(224,177,90,0.22)' : 'rgba(90,70,40,0.08)';
  roundRect(ctx, hit.x, hit.y, hit.w, hit.h - 4, 24);
  ctx.fill();
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = active ? '#e0b15a' : 'rgba(168,128,64,0.45)';
  ctx.lineWidth = active ? 3 : 2;
  roundRect(ctx, hit.x, hit.y, hit.w, hit.h - 4, 24);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = active ? 'rgba(224,177,90,0.7)' : 'rgba(90,70,40,0.28)';
  ctx.fillRect(hit.x + hit.w * 0.28, hit.y + hit.h / 2 + 8, hit.w * 0.44, 3);
}

export function drawPlay(ctx, app, layout, pressedId, hint) {
  const origin = layout.origin;
  const band = app.centeredBand(origin, origin + 220);
  const sentence = currentSentence();
  const toneColor = SCENE_TONE[sentence.cat] || '#e0b15a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(224,177,90,0.88)';

  ctx.fillStyle = '#f7f1e4';
  app.drawFittedText(ctx, '遣词造句学英语', band.cx, origin + 48, band.width, 56, {
    fontSize: 48, minFontSize: 32, fontFamily: app.font, maxLines: 1,
  });
  ctx.fillStyle = '#e0b15a';
  roundRect(ctx, band.cx - 36, origin + 78, 72, 5, 3);
  ctx.fill();

  if (layout.catHit) drawButton(ctx, app, filterLabel(), layout.catHit, pressedId === 'cat');

  const cardX = layout.left;
  const cardW = layout.right - layout.left;
  const prompt = layout.prompt || layoutPrompt(ctx, app, cardX, layout.right, origin + PROMPT_TOP);
  ctx.fillStyle = 'rgba(255,248,236,0.07)';
  roundRect(ctx, cardX, prompt.top, cardW, prompt.height, 24);
  ctx.fill();
  ctx.fillStyle = toneColor;
  roundRect(ctx, cardX, prompt.top, 8, prompt.height, 4);
  ctx.fill();

  roundRect(ctx, prompt.tag.x, prompt.tag.y, prompt.tag.w, prompt.tag.h, 20);
  ctx.fillStyle = toneColor;
  ctx.fill();
  ctx.fillStyle = '#1a2230';
  app.drawFittedText(ctx, prompt.tag.text, prompt.tag.x + prompt.tag.w / 2, prompt.tag.y + prompt.tag.h / 2, prompt.tag.w - 12, 32, {
    fontSize: 28, minFontSize: 18, fontFamily: app.font, maxLines: 1,
  });

  ctx.fillStyle = '#f7f1e4';
  drawLeftPrompt(ctx, app, prompt);

  ctx.fillStyle = '#f3e6cc';
  roundRect(ctx, layout.left, layout.slotY, layout.right - layout.left, layout.trayH, 30);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  roundRect(ctx, layout.left + 12, layout.slotY + 12, layout.right - layout.left - 24, 16, 8);
  ctx.fill();
  ctx.strokeStyle = game.result === 'ok' ? '#7eae7a' : game.result === 'bad' ? '#d27b6c' : layout.drag && layout.drag.overSlot ? '#e0b15a' : 'rgba(168,128,64,0.62)';
  ctx.lineWidth = layout.drag && layout.drag.overSlot ? 4 : 3;
  roundRect(ctx, layout.left, layout.slotY, layout.right - layout.left, layout.trayH, 30);
  ctx.stroke();

  if (!layout.slotHits.length) {
    (layout.slotGhosts || []).forEach(function (hit) { drawGhost(ctx, hit, false); });
  }

  const tone = game.result === 'ok' ? 'ok' : game.result === 'bad' ? 'bad' : 'slot';
  layout.slotHits.forEach(function (hit) {
    if (hit.id === -2) drawGhost(ctx, hit, true);
    else drawChip(ctx, app, hit, tone, pressedId === 's' + hit.id);
  });

  if (game.result !== 'ok') {
    ctx.fillStyle = game.result === 'bad' ? '#f0b2a6' : '#f4efe4';
    const hintText = game.result === 'bad'
      ? '顺序不对，点词块撤回重排'
      : layout.drag && layout.drag.moved
        ? (layout.drag.overSlot ? '松手放到亮起的空位' : '拖回下方可放回待选')
        : hint;
    app.drawFittedText(ctx, hintText, band.cx, layout.hintY, band.width, 34, {
      fontSize: 28, minFontSize: 22, fontFamily: app.font, maxLines: 1,
    });
  }

  layout.bankHits.forEach(function (hit) { drawChip(ctx, app, hit, 'bank', pressedId === 'b' + hit.id); });

  if (layout.drag && layout.drag.moved && layout.drag.chip) {
    drawChip(ctx, app, {
      text: layout.drag.chip.text,
      x: layout.drag.px - layout.drag.grabX,
      y: layout.drag.py - layout.drag.grabY,
      w: layout.drag.w,
      h: layout.drag.h,
      fontSize: layout.chipFont || 34,
    }, 'slot', false, true);
  }

  if (game.flash > 0) {
    ctx.fillStyle = game.result === 'ok'
      ? 'rgba(224,196,90,' + Math.min(0.14, game.flash * 0.18).toFixed(2) + ')'
      : 'rgba(210,123,108,' + (game.flash * 0.18).toFixed(2) + ')';
    ctx.fillRect(0, 0, 720, 1560);
  }

  if (game.result === 'ok' && game.cheer > 0) drawCheer(ctx, app, layout);
}

function drawCheer(ctx, app, layout) {
  const cx = (layout.left + layout.right) / 2;
  const cy = layout.slotY + layout.trayH / 2;
  if (!game.sparkSeeded) seedSparks(cx, cy);
  const fade = game.cheer > 0.28 ? 1 : Math.max(0, game.cheer / 0.28);
  const colors = ['#e0b15a', '#fff6d8', '#8fd18a', '#f0b27a'];
  const bursts = [
    { x: cx - 140, y: cy - 70, delay: 0 },
    { x: cx, y: cy - 108, delay: 0.07 },
    { x: cx + 140, y: cy - 64, delay: 0.14 },
  ];

  bursts.forEach(function (burst, i) {
    const age = Math.max(0, 1.28 - game.cheer - burst.delay);
    if (age <= 0 || age > 0.22) return;
    const pop = 1 - age / 0.22;
    ctx.globalAlpha = 0.55 * pop * fade;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(burst.x, burst.y, 10 + (1 - pop) * 18, 0, Math.PI * 2);
    ctx.fill();
  });

  game.sparks.forEach(function (p) {
    if (p.age < p.delay) return;
    const lived = p.age - p.delay;
    const left = Math.max(0, 1 - lived / p.life);
    ctx.globalAlpha = left * fade;
    ctx.strokeStyle = colors[p.tone];
    ctx.fillStyle = colors[p.tone];
    if (p.kind === 'spark') {
      ctx.lineWidth = 4 + left * 2.4;
      ctx.beginPath();
      const dx = p.x - p.px;
      const dy = p.y - p.py;
      if (dx * dx + dy * dy < 36) {
        const mag = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1;
        const len = 16 + left * 28;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - (p.vx / mag) * len, p.y - (p.vy / mag) * len);
      } else {
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.6 + left * 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
  });
  ctx.globalAlpha = 1;
}

export function drawButton(ctx, app, label, rect, pressed) {
  const pad = pressed ? 2 : 0;
  ctx.fillStyle = 'rgba(8,10,14,0.36)';
  roundRect(ctx, rect.x + 1, rect.y + 8, rect.w, rect.h, 26);
  ctx.fill();
  ctx.fillStyle = '#c9a45a';
  roundRect(ctx, rect.x + pad, rect.y + 6 + pad, rect.w - pad * 2, rect.h - 6 - pad, 26);
  ctx.fill();
  ctx.fillStyle = pressed ? '#ecc888' : '#e0b15a';
  roundRect(ctx, rect.x + pad, rect.y + pad, rect.w - pad * 2, rect.h - 8 - pad, 26);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  roundRect(ctx, rect.x + 16, rect.y + 10, rect.w - 32, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#1a2230';
  app.drawFittedText(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w - 24, rect.h - 16, {
    fontSize: 34, minFontSize: 26, fontFamily: app.font, maxLines: 1,
  });
}

export function layoutPick(app, reserveBottom) {
  const box = app.box;
  const origin = contentTop(app, reserveBottom);
  const left = box.left + 8;
  const right = box.right - 8;
  const width = right - left;
  const levelCols = Math.floor((width - 18) / 4) >= 88 ? 4 : 2;
  const levelW = Math.max(88, Math.floor((width - (levelCols - 1) * 6) / levelCols));
  const levelRows = Math.ceil(LEVELS.length / levelCols);
  const levels = LEVELS.map(function (level, i) {
    const col = i % levelCols;
    const row = Math.floor(i / levelCols);
    const rowW = Math.min(levelCols, LEVELS.length - row * levelCols) * levelW + (Math.min(levelCols, LEVELS.length - row * levelCols) - 1) * 6;
    const rowLeft = left + Math.max(0, (width - rowW) / 2);
    return { id: level.id, text: level.name, x: rowLeft + col * (levelW + 6), y: origin + 108 + row * 96, w: levelW, h: 88 };
  });
  const catTop = origin + 108 + levelRows * 96 + 8;
  const catCols = Math.floor((width - 18) / 3) >= 88 ? 3 : 2;
  const catW = Math.max(88, Math.floor((width - (catCols - 1) * 6) / catCols));
  const cats = CATS.map(function (cat, i) {
    const col = i % catCols;
    const row = Math.floor(i / catCols);
    const rowW = Math.min(catCols, CATS.length - row * catCols) * catW + (Math.min(catCols, CATS.length - row * catCols) - 1) * 6;
    const rowLeft = left + Math.max(0, (width - rowW) / 2);
    return { id: cat.id, text: cat.name, x: rowLeft + col * (catW + 6), y: catTop + row * 96, w: catW, h: 88 };
  });
  const navY = box.bottom - (reserveBottom || 40) - 100;
  const backW = Math.min(280, width);
  return {
    origin: origin,
    levels: levels,
    cats: cats,
    back: { x: left + (width - backW) / 2, y: navY, w: backW, h: 88 },
  };
}

export function drawPick(ctx, app, layout, pressedId) {
  const origin = layout.origin;
  const band = app.centeredBand(origin, origin + 110);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f7f1e4';
  app.drawFittedText(ctx, '选择难度和分类', band.cx, origin + 32, band.width, 44, {
    fontSize: 40, minFontSize: 28, fontFamily: app.font, maxLines: 1,
  });
  ctx.fillStyle = 'rgba(247,241,228,0.72)';
  app.drawFittedText(ctx, '先选难度，再选分类。初级是小学句子', band.cx, origin + 76, band.width, 28, {
    fontSize: 24, minFontSize: 18, fontFamily: app.font, maxLines: 1,
  });
  layout.levels.forEach(function (hit) {
    const on = game.pickLevel === hit.id;
    drawPickChip(ctx, app, hit, on, pressedId === 'level:' + hit.id);
  });
  layout.cats.forEach(function (hit) {
    const on = hit.id === 'all' ? !game.tag : game.tag === hit.id;
    drawPickChip(ctx, app, hit, on, pressedId === 'pick:' + hit.id);
  });
  drawButton(ctx, app, '返回练习', layout.back, pressedId === 'back');
}

function drawPickChip(ctx, app, hit, on, pressed) {
  const y = hit.y + (pressed ? 2 : 0);
  ctx.fillStyle = on ? '#e0b15a' : '#f4e4c4';
  roundRect(ctx, hit.x, y, hit.w, hit.h - 4, 22);
  ctx.fill();
  ctx.fillStyle = '#1a2230';
  app.drawFittedText(ctx, hit.text, hit.x + hit.w / 2, y + (hit.h - 4) / 2, hit.w - 16, hit.h - 18, {
    fontSize: 28, minFontSize: 20, fontFamily: app.font, maxLines: 1,
  });
}

export function findHit(p, hits) {
  for (let i = hits.length - 1; i >= 0; i--) {
    if (hitRect(p, hits[i])) return hits[i];
  }
  return null;
}

