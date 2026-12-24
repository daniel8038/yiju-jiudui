import {
  game, startRound, placeChip, removeChip, insertChip, tick, drawBackground, drawPlay,
  layoutBoard, layoutPick, drawPick, findHit, hitRect, openPick, closePick,
  chooseLevel, chooseCat, bindStore,
} from '../sentence.js';

export async function prepareScene() {}

export function createScene() {
  let app = null;
  let drag = null;
  let lastLayout = null;

  return {
    mount(hostApp) {
      app = hostApp;
      drag = null;
      bindStore(app.store);
      if (game.chips.length + game.slot.length === 0) startRound(app.store);
    },
    unmount() {
      drag = null;
      app = null;
    },
    onLayout() {
      drag = null;
    },
    cancelPress() { drag = null; },
    update(dt) {
      return tick(dt, app.store) || !!drag;
    },

    onPointer(type, p, e) {
      if (!app || !app.box) return;
      if (type === 'pointerdown') {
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
          if (drag.kind === 'cat') {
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
      if (game.state === 'pick') {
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
