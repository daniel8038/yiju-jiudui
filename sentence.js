// 遣词造句学英语：Feed 与详情页共用题库、判定、进度和画法。这里不接输入。

import { playTap, playBad, playCorrect, sentenceWait, stopVoice } from './audio.js';

export const SENTENCES = [
  { scene: '出行', zh: '我需要一张去车站的票。', en: 'I need a ticket to the station.' },
  { scene: '点餐', zh: '我能来一杯茶吗？', en: 'Can I have a cup of tea?' },
  { scene: '问路', zh: '最近的地铁站在哪？', en: 'Where is the nearest subway?' },
  { scene: '购物', zh: '这个蓝色的包多少钱？', en: 'How much is this blue bag?' },
  { scene: '出行', zh: '火车今晚八点开。', en: 'The train leaves at eight tonight.' },
  { scene: '点餐', zh: '请现在把账单拿来。', en: 'Please bring me the bill now.' },
  { scene: '问路', zh: '在第二个红绿灯左转。', en: 'Turn left at the second light.' },
  { scene: '购物', zh: '我今天只是随便看看。', en: 'I am just looking around today.' },
];

export const game = {
  state: 'play',
  index: 0,
  order: [0, 1, 2, 3, 4, 5, 6, 7],
  score: 0,
  combo: 0,
  roundBestCombo: 0,
  finished: 0,
  chips: [],
  slot: [],
  result: '',
  flash: 0,
  waitNext: 0,
};

let progressStore = null;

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
  return SENTENCES[game.order[game.index]];
}

export function startRound(store) {
  progressStore = store || progressStore;
  const shift = (store && store.plays ? store.plays : 0) % SENTENCES.length;
  game.state = 'play';
  game.index = 0;
  game.order = SENTENCES.map(function (_, i) { return (i + shift) % SENTENCES.length; });
  game.score = 0;
  game.combo = 0;
  game.roundBestCombo = 0;
  game.finished = 0;
  game.result = '';
  game.flash = 0;
  game.waitNext = 0;
  loadSentence();
}

function loadSentence() {
  const words = wordsOf(currentSentence().en);
  const chips = words.map(function (text, id) { return { id: id, text: text }; });
  game.chips = shuffle(chips, 97 + game.index * 17 + game.order[game.index] * 13);
  game.slot = [];
  game.result = '';
  game.waitNext = 0;
  stopVoice();
}

export function placeChip(id) {
  if (game.state !== 'play' || game.result === 'ok') return false;
  const chip = game.chips.find(function (item) { return item.id === id; });
  if (!chip) return false;
  game.chips = game.chips.filter(function (item) { return item.id !== id; });
  game.slot.push(chip);
  game.result = '';
  playTap();
  if (game.slot.length === wordsOf(currentSentence().en).length) judge();
  return true;
}

export function removeChip(id) {
  if (game.state !== 'play' || game.result === 'ok') return false;
  const at = game.slot.findIndex(function (item) { return item.id === id; });
  if (at < 0) return false;
  const chip = game.slot.splice(at, 1)[0];
  game.chips.push(chip);
  game.result = '';
  playTap();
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
  playTap();
  if (game.slot.length === wordsOf(currentSentence().en).length) judge();
  return true;
}

function judge() {
  const ok = game.slot.every(function (chip, i) { return chip.id === i; });
  if (ok) {
    game.result = 'ok';
    game.combo += 1;
    game.roundBestCombo = Math.max(game.roundBestCombo, game.combo);
    game.score += Math.min(20, 10 + Math.max(0, game.combo - 1) * 2);
    game.finished += 1;
    game.flash = 0.45;
    game.waitNext = sentenceWait(game.order[game.index]);
    playCorrect(game.order[game.index]);
    if (progressStore && typeof progressStore.recordSentence === 'function') progressStore.recordSentence();
  } else {
    game.result = 'bad';
    game.combo = 0;
    game.flash = 0.35;
    playBad();
  }
}

export function goNext(store) {
  if (game.state !== 'play') return;
  if (game.index >= SENTENCES.length - 1) {
    endRound(store);
    return;
  }
  game.index += 1;
  loadSentence();
}

function endRound(store) {
  game.state = 'over';
  game.waitNext = 0;
  store.recordRound(game.score, game.roundBestCombo, game.finished);
}

export function tick(dt, store) {
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt);
  if (game.waitNext > 0) {
    game.waitNext -= dt;
    if (game.waitNext <= 0) goNext(store);
  }
  return game.flash > 0 || game.waitNext > 0;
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
  出行: '#e0b15a',
  点餐: '#e08a62',
  问路: '#6eb8b0',
  购物: '#c9a0e0',
};

const BOARD_WIDE = { chipH: 96, rowStep: 112, fontSize: 34, minW: 96, pad: 40, trayMin: 168, trayPad: 56 };
const BOARD_TIGHT = { chipH: 88, rowStep: 100, fontSize: 30, minW: 88, pad: 32, trayMin: 140, trayPad: 44 };

export function drawBackground(ctx, app) {
  const cw = app.canvas.width;
  const ch = app.canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#10151d';
  ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = '#182230';
  ctx.beginPath();
  ctx.arc(cw * 0.92, ch * 0.08, Math.max(cw, ch) * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141c28';
  ctx.beginPath();
  ctx.arc(-cw * 0.06, ch * 0.86, Math.max(cw, ch) * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(224,177,90,0.12)';
  ctx.beginPath();
  ctx.arc(cw * 0.16, ch * 0.14, Math.max(cw, ch) * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(110,184,176,0.08)';
  ctx.beginPath();
  ctx.arc(cw * 0.88, ch * 0.72, Math.max(cw, ch) * 0.2, 0, Math.PI * 2);
  ctx.fill();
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
      hits.push({ id: cell.item.id, text: cell.item.text, x: x, y: cy, w: cell.w, h: metrics.chipH });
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

function buildBoard(ctx, app, reserveBottom, metrics, lists) {
  const box = app.box;
  const left = box.left + 8;
  const right = box.right - 8;
  const slotTop = box.top + 276;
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
  const panelTop = bankTop - 40;
  const minBankH = Math.max(metrics.chipH + 56, bank.height + 60);
  const bankH = Math.max(minBankH, Math.min(playBottom - panelTop - 4, bankLimit - panelTop + 8));
  return {
    left: left,
    right: right,
    slotY: slotTop,
    trayH: trayH,
    slotHits: slot.hits,
    slotGhosts: ghosts.hits,
    bankHits: bank.hits,
    bankTop: bankTop,
    bankH: bankH,
    hintY: hintY,
    chipH: metrics.chipH,
    overflow: bank.hits.some(function (hit) { return hit.y + hit.h > bankLimit; }) || hintY + 18 > bankTop - 16,
  };
}

function pickBoard(ctx, app, reserveBottom, lists) {
  const wide = buildBoard(ctx, app, reserveBottom, BOARD_WIDE, lists);
  if (!wide.overflow) return wide;
  return buildBoard(ctx, app, reserveBottom, BOARD_TIGHT, lists);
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
  app.drawFittedText(ctx, hit.text, hit.x + hit.w / 2, y + hit.h / 2, hit.w - 18, hit.h - 18, {
    fontSize: 34,
    minFontSize: 22,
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

function drawPill(ctx, app, text, x, y, w, h, accent) {
  ctx.fillStyle = accent ? 'rgba(224,177,90,0.16)' : 'rgba(255,248,236,0.08)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = accent ? 'rgba(224,177,90,0.55)' : 'rgba(212,176,106,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f7f1e4';
  app.drawFittedText(ctx, text, x + w / 2, y + h / 2, w - 12, h - 8, {
    fontSize: 24, minFontSize: 18, fontFamily: app.font, maxLines: 1,
  });
}

export function drawPlay(ctx, app, layout, pressedId, hint) {
  const box = app.box;
  const band = app.centeredBand(box.top, box.top + 268);
  const sentence = currentSentence();
  const toneColor = SCENE_TONE[sentence.scene] || '#e0b15a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(224,177,90,0.88)';
  app.drawFittedText(ctx, '场景组句', band.cx, box.top + 10, band.width, 24, {
    fontSize: 22, minFontSize: 18, fontFamily: app.font, maxLines: 1,
  });
  ctx.fillStyle = '#f7f1e4';
  app.drawFittedText(ctx, '遣词造句学英语', band.cx, box.top + 48, band.width, 56, {
    fontSize: 48, minFontSize: 32, fontFamily: app.font, maxLines: 1,
  });
  ctx.fillStyle = '#e0b15a';
  roundRect(ctx, band.cx - 36, box.top + 78, 72, 5, 3);
  ctx.fill();

  const pillW = Math.min(124, (band.width - 24) / 3);
  const pillH = 42;
  const pillY = box.top + 94;
  const gap = 10;
  const pillsW = pillW * 3 + gap * 2;
  const pillX = band.cx - pillsW / 2;
  drawPill(ctx, app, '得分 ' + game.score, pillX, pillY, pillW, pillH, true);
  drawPill(ctx, app, '最高 ' + app.store.best, pillX + pillW + gap, pillY, pillW, pillH, false);
  drawPill(ctx, app, '连对 ' + game.combo, pillX + (pillW + gap) * 2, pillY, pillW, pillH, false);

  const dots = SENTENCES.length;
  const dotGap = 34;
  const dotsW = (dots - 1) * dotGap;
  const dy = box.top + 156;
  ctx.fillStyle = 'rgba(255,248,236,0.07)';
  roundRect(ctx, band.cx - dotsW / 2 - 18, dy - 14, dotsW + 36, 28, 14);
  ctx.fill();
  let dx = band.cx - dotsW / 2;
  for (let i = 0; i < dots; i++) {
    if (i === game.index) {
      ctx.beginPath();
      ctx.arc(dx, dy, 14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(224,177,90,0.28)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(dx, dy, i === game.index ? 10 : 7, 0, Math.PI * 2);
    ctx.fillStyle = i <= game.index ? toneColor : 'rgba(247,241,228,0.42)';
    ctx.fill();
    dx += dotGap;
  }

  const cardX = layout.left;
  const cardW = layout.right - layout.left;
  ctx.fillStyle = 'rgba(255,248,236,0.07)';
  roundRect(ctx, cardX, box.top + 178, cardW, 86, 22);
  ctx.fill();
  ctx.fillStyle = toneColor;
  roundRect(ctx, cardX, box.top + 178, 8, 86, 4);
  ctx.fill();

  const tag = sentence.scene;
  ctx.font = '24px ' + app.font;
  const tagW = Math.max(84, Math.ceil(ctx.measureText(tag).width) + 32);
  roundRect(ctx, cardX + 22, box.top + 190, tagW, 32, 16);
  ctx.fillStyle = toneColor;
  ctx.fill();
  ctx.fillStyle = '#1a2230';
  app.drawFittedText(ctx, tag, cardX + 22 + tagW / 2, box.top + 206, tagW - 10, 26, {
    fontSize: 24, minFontSize: 18, fontFamily: app.font, maxLines: 1,
  });

  ctx.fillStyle = '#f7f1e4';
  app.drawFittedText(ctx, sentence.zh, cardX + cardW / 2 + 8, box.top + 238, cardW - 36, 40, {
    fontSize: 32, minFontSize: 24, fontFamily: app.font, maxLines: 1,
  });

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

  ctx.fillStyle = game.result === 'ok' ? '#b7d6ae' : game.result === 'bad' ? '#f0b2a6' : 'rgba(244,239,228,0.78)';
  const hintText = game.result === 'ok'
    ? '正确'
    : game.result === 'bad'
      ? '顺序不对，点词块撤回重排'
      : layout.drag && layout.drag.moved
        ? (layout.drag.overSlot ? '松手放到亮起的空位' : '拖回下方可放回待选')
        : hint;
  app.drawFittedText(ctx, hintText, band.cx, layout.hintY, band.width, 34, {
    fontSize: 28, minFontSize: 22, fontFamily: app.font, maxLines: 1,
  });

  ctx.fillStyle = 'rgba(8,12,18,0.42)';
  roundRect(ctx, layout.left, layout.bankTop - 44, layout.right - layout.left, layout.bankH, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(224,177,90,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(247,241,228,0.72)';
  app.drawFittedText(ctx, '待选词块', band.cx, layout.bankTop - 20, band.width, 28, {
    fontSize: 24, minFontSize: 20, fontFamily: app.font, maxLines: 1,
  });
  layout.bankHits.forEach(function (hit) { drawChip(ctx, app, hit, 'bank', pressedId === 'b' + hit.id); });

  if (layout.drag && layout.drag.moved && layout.drag.chip) {
    drawChip(ctx, app, {
      text: layout.drag.chip.text,
      x: layout.drag.px - layout.drag.grabX,
      y: layout.drag.py - layout.drag.grabY,
      w: layout.drag.w,
      h: layout.drag.h,
    }, 'slot', false, true);
  }

  if (game.flash > 0) {
    ctx.fillStyle = game.result === 'ok'
      ? 'rgba(126,174,122,' + (game.flash * 0.18).toFixed(2) + ')'
      : 'rgba(210,123,108,' + (game.flash * 0.18).toFixed(2) + ')';
    ctx.fillRect(0, 0, 720, 1560);
  }
}

export function drawOver(ctx, app, retry, pressed) {
  const box = app.box;
  const band = app.centeredBand(box.top + 240, box.top + 780);
  const cardW = Math.min(560, band.width);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3e6cc';
  roundRect(ctx, band.cx - cardW / 2, box.top + 260, cardW, 340, 34);
  ctx.fill();
  ctx.fillStyle = '#e0b15a';
  roundRect(ctx, band.cx - 36, box.top + 292, 72, 5, 3);
  ctx.fill();
  ctx.fillStyle = '#a78445';
  app.drawFittedText(ctx, '遣词造句学英语', band.cx, box.top + 328, band.width, 36, {
    fontSize: 28, minFontSize: 20, fontFamily: app.font, maxLines: 1,
  });
  ctx.fillStyle = '#1a2230';
  app.drawFittedText(ctx, '本轮完成', band.cx, box.top + 392, band.width, 60, {
    fontSize: 52, minFontSize: 36, fontFamily: app.font, maxLines: 1,
  });
  ctx.fillStyle = 'rgba(26,34,48,0.78)';
  app.drawFittedText(ctx, '得分 ' + game.score, band.cx, box.top + 468, band.width, 44, {
    fontSize: 40, minFontSize: 28, fontFamily: app.font, maxLines: 1,
  });
  app.drawFittedText(ctx, '最高 ' + app.store.best + '    最高连对 ' + app.store.bestCombo, band.cx, box.top + 524, band.width, 34, {
    fontSize: 26, minFontSize: 20, fontFamily: app.font, maxLines: 1,
  });
  if (retry) drawButton(ctx, app, '再来一局', retry, pressed);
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

export function findHit(p, hits) {
  for (let i = hits.length - 1; i >= 0; i--) {
    if (hitRect(p, hits[i])) return hits[i];
  }
  return null;
}

startRound({ plays: 0, recordRound: function () {}, recordSentence: function () {} });
