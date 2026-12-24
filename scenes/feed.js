import {
  game, startRound, placeChip, removeChip, tick, drawBackground, drawPlay, drawOver,
  drawButton, layoutBoard, layoutPick, drawPick, findHit, hitRect, openPick, closePick, chooseLevel,
  chooseCat, bindStore,
} from '../sentence.js';

const TAP_SLOP = 22;
const TAP_TIME = 750;
const ENTRY_MIN_WIDTH = 96;

export function createScene() {
  let app = null;
  let press = null;
  let cachedBox = null;
  let cached = null;
  let lastLayout = null;

  function layout() {
    const box = app.box;
    const safe = app.safe || box;
    if (cachedBox === box && cached && cached.state === game.state) return cached;
    const safeWidth = safe.right - safe.left;
    const entry = app.selfDrawnDetail ? (function () {
      const eBox = app.placeCenteredHitbox({
        width: Math.min(300, safeWidth - 16),
        height: 88,
        preferredY: safe.bottom - 44 - 28,
        hardMinWidth: ENTRY_MIN_WIDTH,
        minHeight: 88,
        bottomGap: 24,
      });
      return { x: eBox.x, y: eBox.y, w: eBox.width, h: eBox.height };
    })() : null;
    const retry = game.state === 'over' ? (function () {
      const r = app.placeCenteredHitbox({
        width: Math.min(280, safeWidth - 16),
        height: 88,
        preferredY: entry ? entry.y - 70 : safe.bottom - 80,
        hardMinWidth: ENTRY_MIN_WIDTH,
        minHeight: 88,
        bottomGap: entry ? Math.max(24, safe.bottom - entry.y + 12) : 24,
      });
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    })() : null;
    cachedBox = box;
    cached = { entry: entry, retry: retry, state: game.state };
    return cached;
  }

  return {
    mount(hostApp) {
      app = hostApp;
      press = null;
      cachedBox = null;
      cached = null;
      bindStore(app.store);
      if (game.chips.length + game.slot.length === 0 && game.state !== 'pick') startRound(app.store);
    },
    unmount() {
      press = null;
      cachedBox = null;
      cached = null;
      app = null;
    },
    onLayout() {
      press = null;
      cachedBox = null;
      cached = null;
    },
    cancelPress() { press = null; },
    update(dt) { return tick(dt, app.store); },

    onPointer(type, p, e) {
      if (!app || !app.box) return;
      const ui = layout();
      if (type === 'pointerdown') {
        if (!press || e.timeStamp - press.time > TAP_TIME) {
          let hit = null;
          if (hitRect(p, ui.entry)) hit = 'entry';
          else if (game.state === 'over' && hitRect(p, ui.retry)) hit = 'retry';
          else if (game.state === 'pick' && lastLayout && app.isPointInteractive(p)) {
            const level = lastLayout.levels.find(function (item) { return hitRect(p, item); });
            const cat = lastLayout.cats.find(function (item) { return hitRect(p, item); });
            if (level) hit = 'level:' + level.id;
            else if (cat) hit = 'pick:' + cat.id;
            else if (hitRect(p, lastLayout.back)) hit = 'back';
          } else if (app.isPointInteractive(p) && lastLayout) {
            if (hitRect(p, lastLayout.catHit)) hit = 'cat';
            else {
              const slot = findHit(p, lastLayout.slotHits);
              const bank = findHit(p, lastLayout.bankHits);
              if (slot) hit = 'slot:' + slot.id;
              else if (bank) hit = 'bank:' + bank.id;
            }
          }
          if (hit) {
            press = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, moved: false, hit: hit };
            app.invalidate();
          }
        }
        return;
      }
      if (!press || e.pointerId !== press.id) return;
      if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) press.moved = true;
      let action;
      if (type === 'pointerup' && !press.moved && e.timeStamp - press.time <= TAP_TIME) {
        if (press.hit === 'entry' && hitRect(p, ui.entry)) action = 'enter-detail';
        else if (press.hit === 'retry' && hitRect(p, ui.retry)) {
          startRound(app.store);
          app.vibrate();
        } else if (press.hit === 'cat' && lastLayout && hitRect(p, lastLayout.catHit)) {
          openPick();
          app.vibrate();
        } else if (press.hit === 'back' && lastLayout && hitRect(p, lastLayout.back)) {
          closePick();
          app.vibrate();
        } else if (press.hit.indexOf('level:') === 0 && lastLayout) {
          const level = lastLayout.levels.find(function (item) { return String(item.id) === press.hit.slice(6) && hitRect(p, item); });
          if (level) {
            chooseLevel(level.id);
            app.vibrate();
          }
        } else if (press.hit.indexOf('pick:') === 0 && lastLayout) {
          const cat = lastLayout.cats.find(function (item) { return item.id === press.hit.slice(5) && hitRect(p, item); });
          if (cat) {
            chooseCat(cat.id);
            app.vibrate();
          }
        } else if (press.hit.indexOf('bank:') === 0 && lastLayout) {
          const id = Number(press.hit.slice(5));
          if (findHit(p, lastLayout.bankHits)) {
            placeChip(id);
            app.vibrate();
          }
        } else if (press.hit.indexOf('slot:') === 0 && lastLayout) {
          const id = Number(press.hit.slice(5));
          if (findHit(p, lastLayout.slotHits)) {
            removeChip(id);
            app.vibrate();
          }
        }
      }
      if (type === 'pointerup' || type === 'pointercancel') {
        press = null;
        app.invalidate();
      }
      return action;
    },

    render(ctx) {
      if (!app) return;
      drawBackground(ctx, app);
      if (!app.box) return;
      app.applyDesignTransform(ctx);
      const ui = layout();
      if (game.state === 'over') {
        lastLayout = null;
        drawOver(ctx, app, ui.retry, press?.hit === 'retry' && !press.moved);
      } else if (game.state === 'pick') {
        lastLayout = layoutPick(app, ui.entry ? 168 : 40);
        drawPick(ctx, app, lastLayout, press && !press.moved ? press.hit : '');
      } else {
        lastLayout = layoutBoard(ctx, app, ui.entry ? 168 : 40);
        const pressedId = press && !press.moved
          ? (press.hit === 'cat' ? 'cat' : press.hit.indexOf('slot:') === 0 ? 's' + press.hit.slice(5) : press.hit.indexOf('bank:') === 0 ? 'b' + press.hit.slice(5) : '')
          : '';
        drawPlay(ctx, app, lastLayout, pressedId, '点下方词块，按顺序组成句子');
      }
      if (ui.entry) drawButton(ctx, app, '进入完整练习', ui.entry, press?.hit === 'entry' && !press.moved);
    },
  };
}
