// 一句就对：Feed 与详情页共用题库、判定、进度和画法。这里不接输入。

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
}

export function placeChip(id) {
  if (game.state !== 'play' || game.result === 'ok') return false;
  const chip = game.chips.find(function (item) { return item.id === id; });
  if (!chip) return false;
  game.chips = game.chips.filter(function (item) { return item.id !== id; });
  game.slot.push(chip);
  game.result = '';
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
  return true;
}

export function insertChip(id, at) {
  if (game.state !== 'play' || game.result === 'ok') return false;
  const fromSlot = game.slot.findIndex(function (item) { return item.id === id; });
  const chip = (fromSlot >= 0 ? game.slot[fromSlot] : null) || game.chips.find(function (item) { return item.id === id; });
  if (!chip) return false;
  if (fromSlot >= 0) game.slot.splice(fromSlot, 1);
  else game.chips = game.chips.filter(function (item) { return item.id !== id; });
  let dest = at;
  if (fromSlot >= 0 && fromSlot < dest) dest -= 1;
  dest = Math.max(0, Math.min(dest, game.slot.length));
  game.slot.splice(dest, 0, chip);
  game.result = '';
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
    game.waitNext = 0.85;
    if (progressStore && typeof progressStore.recordSentence === 'function') progressStore.recordSentence();
  } else {
    game.result = 'bad';
    game.combo = 0;
    game.flash = 0.35;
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

export function drawBackground(ctx, app) {
  const cw = app.canvas.width;
  const ch = app.canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#151920';
  ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = 'rgba(198,161,91,0.05)';
  ctx.fillRect(0, 0, cw, Math.max(2, Math.round(app.dpr * 2)));
}

function chipWidth(ctx, text, font) {
  ctx.font = '32px ' + font;
  return Math.max(92, Math.ceil(ctx.measureText(text).width) + 36);
}

function placeRow(items, left, right, y, ctx, font) {
  const gap = 12;
  const rows = [];
  let row = [];
  let width = 0;
  items.forEach(function (item) {
    const w = Math.min(right - left, chipWidth(ctx, item.text, font));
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
    const cy = y + rowIndex * 100;
    cells.forEach(function (cell) {
      hits.push({ id: cell.item.id, text: cell.item.text, x: x, y: cy, w: cell.w, h: 88 });
      x += cell.w + gap;
    });
  });
  return { hits: hits, height: Math.max(88, rows.length * 100 - 12), rows: rows.length };
}

export function layoutBoard(ctx, app, reserveBottom) {
  const box = app.box;
  const left = box.left + 6;
  const right = box.right - 6;
  const slotTop = box.top + 252;
  const slotItems = game.slot.length ? game.slot : [];
  const slot = slotItems.length
    ? placeRow(slotItems, left, right, slotTop + 18, ctx, app.font)
    : { hits: [], height: 88, rows: 1 };
  const trayH = Math.max(120, slot.height + 36);
  const playBottom = box.bottom - reserveBottom;
  const hintY = slotTop + trayH + 40;
  const bankProbe = placeRow(game.chips.length ? game.chips : [{ id: -1, text: '词' }], left, right, 0, ctx, app.font);
  let bankTop = hintY + 32;
  if (bankTop + bankProbe.height > playBottom) bankTop = Math.max(hintY + 16, playBottom - bankProbe.height);
  const bank = game.chips.length
    ? placeRow(game.chips, left, right, bankTop, ctx, app.font)
    : { hits: [], height: 0, rows: 0 };
  return {
    left: left,
    right: right,
    slotY: slotTop,
    trayH: trayH,
    slotHits: slot.hits,
    bankHits: bank.hits,
    bankTop: bankTop,
    hintY: hintY,
  };
}

function drawChip(ctx, app, hit, tone, pressed) {
  const y = hit.y + (pressed ? 2 : 0);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  roundRect(ctx, hit.x + 1, y + 5, hit.w, hit.h, 20);
  ctx.fill();
  ctx.fillStyle = tone === 'slot' ? '#f6f1e7' : '#eee6d6';
  if (tone === 'ok') ctx.fillStyle = '#deebd9';
  if (tone === 'bad') ctx.fillStyle = '#f1d4ce';
  roundRect(ctx, hit.x, y, hit.w, hit.h, 20);
  ctx.fill();
  ctx.strokeStyle = tone === 'slot' ? '#c6a15b' : 'rgba(198,161,91,0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#1b2430';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  app.drawFittedText(ctx, hit.text, hit.x + hit.w / 2, y + hit.h / 2, hit.w - 18, hit.h - 14, {
    fontSize: 32,
    minFontSize: 22,
    fontFamily: app.font,
    maxLines: 1,
  });
}

export function drawPlay(ctx, app, layout, pressedId, hint) {
  const box = app.box;
  const band = app.centeredBand(box.top, box.top + 240);
  const sentence = currentSentence();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#f4efe4';
  app.drawFittedText(ctx, '一句就对', band.cx, box.top + 32, band.width, 52, {
    fontSize: 48, minFontSize: 36, fontFamily: app.font, maxLines: 1,
  });
  ctx.fillStyle = 'rgba(244,239,228,0.7)';
  app.drawFittedText(ctx, '得分 ' + game.score + '    最高 ' + app.store.best + '    连对 ' + game.combo, band.cx, box.top + 82, band.width, 34, {
    fontSize: 28, minFontSize: 22, fontFamily: app.font, maxLines: 1,
  });

  ctx.fillStyle = '#c6a15b';
  app.drawFittedText(ctx, sentence.scene + '  ·  ' + (game.index + 1) + ' / ' + SENTENCES.length, band.cx, box.top + 128, band.width, 32, {
    fontSize: 28, minFontSize: 22, fontFamily: app.font, maxLines: 1,
  });
  ctx.fillStyle = '#f4efe4';
  app.drawFittedText(ctx, sentence.zh, band.cx, box.top + 176, band.width - 8, 48, {
    fontSize: 34, minFontSize: 28, fontFamily: app.font, maxLines: 2,
  });
  ctx.strokeStyle = 'rgba(198,161,91,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(band.cx - Math.min(120, band.width / 4), box.top + 214);
  ctx.lineTo(band.cx + Math.min(120, band.width / 4), box.top + 214);
  ctx.stroke();

  ctx.fillStyle = 'rgba(246,241,231,0.07)';
  roundRect(ctx, layout.left - 4, layout.slotY, layout.right - layout.left + 8, layout.trayH, 24);
  ctx.fill();
  ctx.strokeStyle = game.result === 'ok' ? '#8fbf88' : game.result === 'bad' ? '#d27b6c' : 'rgba(198,161,91,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (!layout.slotHits.length) {
    ctx.fillStyle = 'rgba(244,239,228,0.38)';
    app.drawFittedText(ctx, '把词块排进这里', band.cx, layout.slotY + layout.trayH / 2, band.width, 36, {
      fontSize: 28, minFontSize: 22, fontFamily: app.font, maxLines: 1,
    });
  }

  const tone = game.result === 'ok' ? 'ok' : game.result === 'bad' ? 'bad' : 'slot';
  layout.slotHits.forEach(function (hit) { drawChip(ctx, app, hit, tone, pressedId === 's' + hit.id); });
  layout.bankHits.forEach(function (hit) { drawChip(ctx, app, hit, 'bank', pressedId === 'b' + hit.id); });

  ctx.fillStyle = 'rgba(244,239,228,0.72)';
  app.drawFittedText(ctx, game.result === 'ok' ? '正确' : game.result === 'bad' ? '顺序不对，点词块撤回重排' : hint, band.cx, layout.hintY, band.width, 34, {
    fontSize: 28, minFontSize: 22, fontFamily: app.font, maxLines: 1,
  });

  if (game.flash > 0) {
    ctx.fillStyle = game.result === 'ok'
      ? 'rgba(143,191,136,' + (game.flash * 0.16).toFixed(2) + ')'
      : 'rgba(210,123,108,' + (game.flash * 0.16).toFixed(2) + ')';
    ctx.fillRect(0, 0, 720, 1560);
  }
}

export function drawOver(ctx, app, retry, pressed) {
  const box = app.box;
  const band = app.centeredBand(box.top + 260, box.top + 760);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c6a15b';
  app.drawFittedText(ctx, '一句就对', band.cx, box.top + 300, band.width, 40, {
    fontSize: 32, minFontSize: 26, fontFamily: app.font, maxLines: 1,
  });
  ctx.fillStyle = '#f4efe4';
  app.drawFittedText(ctx, '本轮完成', band.cx, box.top + 372, band.width, 60, {
    fontSize: 52, minFontSize: 36, fontFamily: app.font, maxLines: 1,
  });
  ctx.fillStyle = 'rgba(244,239,228,0.78)';
  app.drawFittedText(ctx, '得分 ' + game.score + '    最高 ' + app.store.best, band.cx, box.top + 456, band.width, 36, {
    fontSize: 30, minFontSize: 24, fontFamily: app.font, maxLines: 1,
  });
  app.drawFittedText(ctx, '最高连对 ' + app.store.bestCombo, band.cx, box.top + 508, band.width, 34, {
    fontSize: 28, minFontSize: 22, fontFamily: app.font, maxLines: 1,
  });
  if (retry) drawButton(ctx, app, '再来一局', retry, pressed);
}

export function drawButton(ctx, app, label, rect, pressed) {
  const pad = pressed ? 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  roundRect(ctx, rect.x + 1, rect.y + 6, rect.w, rect.h, 22);
  ctx.fill();
  ctx.fillStyle = pressed ? '#d8b56a' : '#c6a15b';
  roundRect(ctx, rect.x + pad, rect.y + pad, rect.w - pad * 2, rect.h - pad * 2, 22);
  ctx.fill();
  ctx.fillStyle = '#1b2430';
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
