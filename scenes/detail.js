import {
  game, startRound, placeChip, removeChip, insertChip, tick, drawBackground, drawPlay,
  drawOver, layoutBoard, layoutPick, drawPick, findHit, hitRect, openPick, closePick,
  chooseLevel, chooseCat, bindStore,
} from '../sentence.js';

export async function prepareScene() {}

export function createScene() {
  let app = null;
  let drag = null;
  let lastLayout = null;
  let retry = null;
  let cachedBox = null;

  function layoutRetry() {
    const box = app.box;
    if (cachedBox === box && retry !== undefined) return retry;
    cachedBox = box;
    if (game.state !== 'over' || !box) {
      retry = null;
      return retry;
    }
    const r = app.placeCenteredHitbox({
      width: Math.min(300, box.right - box.left - 16),
      height: 96,
      preferredY: box.bottom - 70,
      hardMinWidth: 120,
      minHeight: 88,
      bottomGap: 20,
    });
    retry = { x: r.x, y: r.y, w: r.width, h: r.height };
    return retry;
  }

  return {
    mount(hostApp) {
      app = hostApp;
      drag = null;
      cachedBox = null;
      retry = undefined;
      bindStore(app.store);
      if (game.chips.length + game.slot.length === 0) startRound(app.store);
    },
    unmount() {
      drag = null;
      app = null;
    },
    onLayout() {
      drag = null;
      cachedBox = null;
      retry = undefined;
    },
    cancelPress() { drag = null; },
    update(dt) {
      cachedBox = null;
      retry = undefined;
      return tick(dt, app.store) || !!drag;
    },

    onPointer(type, p, e) {
      if (!app || !app.box) return;
      const btn = layoutRetry();
      if (type === 'pointerdown') {
        if (game.state === 'over' && hitRect(p, btn)) {
          drag = { id: e.pointerId, kind: 'retry' };
          return;
        }
        if (game.state === 'pick' && lastLayout && app.isPointInteractive(p)) {
          drag = { id: e.pointerId, kind: 'pick', x: e.clientX, y: e.clientY, moved: false, p: p };
          return;
        }
        if (!app.isPointInteractive(p) || !lastLayout || game.state !== 'play') return;
        if (hitRect(p, lastLayout.catHit)) {
          drag = { id: e.pointerId, kind: 'cat' };
          return;
        }
        const slot = findHit(p, lastLayout.slotHits);
        const bank = findHit(p, lastLayout.bankHits);
        const hit = slot || bank;
        if (hit) {
          drag = {
            id: e.pointerId,
            kind: slot ? 'slot' : 'bank',
            chipId: hit.id,
            x: e.clientX,
            y: e.clientY,
            px: p.x,
            py: p.y,
            grabX: p.x - hit.x,
            grabY: p.y - hit.y,
            moved: false,
            insertAt: 0,
            overSlot: false,
          };
        }
        app.invalidate();
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      if (type === 'pointermove') {
        drag.px = p.x;
        drag.py = p.y;
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 16) drag.moved = true;
        app.invalidate();
        return;
      }
      if (type === 'pointerup' || type === 'pointercancel') {
        if (type === 'pointerup') {
          if (drag.kind === 'retry' && hitRect(p, btn)) startRound(app.store);
          else if (drag.kind === 'cat') {
            openPick();
            app.vibrate();
          } else if (drag.kind === 'pick' && lastLayout) {
            const level = lastLayout.levels.find(function (item) { return hitRect(p, item); });
            const cat = lastLayout.cats.find(function (item) { return hitRect(p, item); });
            if (level) chooseLevel(level.id);
            else if (cat) chooseCat(cat.id);
            else if (hitRect(p, lastLayout.back)) closePick();
            app.vibrate();
          } else if (drag.kind === 'bank') {
            if (!drag.moved) placeChip(drag.chipId);
            else if (drag.overSlot) insertChip(drag.chipId, drag.insertAt);
            else placeChip(drag.chipId);
            app.vibrate();
          } else if (drag.kind === 'slot') {
            if (!drag.moved) removeChip(drag.chipId);
            else if (drag.overSlot) insertChip(drag.chipId, drag.insertAt);
            else removeChip(drag.chipId);
            app.vibrate();
          }
        }
        drag = null;
        app.invalidate();
      }
    },

    render(ctx) {
      if (!app) return;
      drawBackground(ctx, app);
      if (!app.box) return;
      app.applyDesignTransform(ctx);
      const btn = layoutRetry();
      if (game.state === 'over') {
        lastLayout = null;
        drawOver(ctx, app, btn, drag?.kind === 'retry');
      } else if (game.state === 'pick') {
        lastLayout = layoutPick(app, 48);
        drawPick(ctx, app, lastLayout, '');
      } else {
        lastLayout = layoutBoard(ctx, app, 48, drag && drag.moved ? drag : null);
        if (drag && lastLayout.drag) {
          if (drag.moved && drag.insertAt !== lastLayout.drag.insertAt) app.vibrate();
          drag.insertAt = lastLayout.drag.insertAt;
          drag.overSlot = lastLayout.drag.overSlot;
        }
        const pressedId = drag && !drag.moved
          ? (drag.kind === 'slot' ? 's' + drag.chipId : drag.kind === 'bank' ? 'b' + drag.chipId : '')
          : '';
        drawPlay(ctx, app, lastLayout, pressedId, '拖动词块排序，也可点选填入');
      }
    },
  };
}
