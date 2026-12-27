(function () {
  'use strict';

  window.EP = window.EP || {};

  var M = { x: 268, y: 570 };
  var BASE_W = 480;
  var BASE_H = 640;
  var GRAVITY = 430;
  var SIN_2_THETA = Math.sin(Math.PI / 3);

  function finiteOr(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
  }

  function view(cw, ch) {
    cw = Math.max(0, finiteOr(cw, 0));
    ch = Math.max(0, finiteOr(ch, 0));
    var s = Math.min(cw / BASE_W, ch / BASE_H);
    var ox = (cw - BASE_W * s) / 2;
    var oy = (ch - BASE_H * s) / 2;
    var V = { cw: cw, ch: ch, s: s, ox: ox, oy: oy, max: 0 };

    var corners = [
      world(V, 0, 0),
      world(V, cw, 0),
      world(V, 0, ch),
      world(V, cw, ch)
    ];
    for (var i = 0; i < corners.length; i += 1) {
      var dx = corners[i].x - M.x;
      var dy = corners[i].y - M.y;
      V.max = Math.max(V.max, Math.hypot(dx, dy));
    }
    return V;
  }

  function world(V, cx, cy) {
    if (!V || V.s <= 0) return { x: M.x, y: M.y };
    return {
      x: (finiteOr(cx, V.ox) - V.ox) / V.s,
      y: (finiteOr(cy, V.oy) - V.oy) / V.s
    };
  }

  function screen(V, P) {
    return {
      x: V.ox + finiteOr(P && P.x, M.x) * V.s,
      y: V.oy + finiteOr(P && P.y, M.y) * V.s
    };
  }

  function lane(y) {
    var u = Math.max(0, Math.min(1, (finiteOr(y, 136) - 136) / 424));
    return 240 + 18 * Math.sin(2 * Math.PI * u);
  }

  function towerHit(P) {
    return !!P && Math.abs(P.x - 240) <= 58 && P.y >= 44 && P.y <= 140;
  }

  // P is a canvas-local CSS pixel. Clamping happens in that space so the
  // inverse projection still reaches every visible point, including gutters.
  function solve(V, P) {
    var cx = Math.max(0, Math.min(V.cw, finiteOr(P && P.x, 0)));
    var cy = Math.max(0, Math.min(V.ch, finiteOr(P && P.y, 0)));
    var target = world(V, cx, cy);
    var dx = target.x - M.x;
    var dy = target.y - M.y;
    var r = Math.hypot(dx, dy);
    var reach = Math.min(620, Math.max(360, V.max));
    var power = reach > 0 ? Math.max(0, Math.min(100, 100 * r / reach)) : 0;
    // Keep the 30° ballistic family while letting vertical pointer travel
    // steepen the preview. The landing point remains the pointer itself.
    var angle = Math.atan2(Math.abs(dy), Math.max(1, Math.abs(dx)));
    angle = Math.max(Math.PI / 9, Math.min(Math.PI * 0.43, Math.PI / 6 + angle * 0.22));
    var v = r > 0 ? Math.sqrt(GRAVITY * r / Math.max(0.2, Math.sin(2 * angle))) : 0;
    var T = r > 0 ? r / Math.max(1, v * Math.cos(angle)) : 0;
    var elevation = Math.max(24, Math.abs(dy) * 0.52 + Math.abs(dx) * 0.16);
    return { x: target.x, y: target.y, r: r, power: power, T: T, v: v, angle: angle, elevation: elevation };
  }

  function sample(A, t) {
    var duration = Math.max(0, finiteOr(A && A.T, 0));
    var u = duration > 0
      ? Math.max(0, Math.min(1, finiteOr(t, 0) / duration))
      : 1;
    var x = M.x + (finiteOr(A && A.x, M.x) - M.x) * u;
    var y = M.y + (finiteOr(A && A.y, M.y) - M.y) * u;
    var z = duration > 0
      ? 4 * (Number.isFinite(A && A.elevation) ? A.elevation : GRAVITY * duration * duration / 8) * u * (1 - u)
      : 0;
    return { x: x, y: y, z: Math.max(0, z) };
  }

  EP.M = M;
  EP.view = view;
  EP.world = world;
  EP.screen = screen;
  EP.lane = lane;
  EP.towerHit = towerHit;
  EP.solve = solve;
  EP.sample = sample;
}());
