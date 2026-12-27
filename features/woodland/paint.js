(function () {
  'use strict';

  var EP = window.EP = window.EP || {};
  var cachedTrees = null;
  var cachedGround = null;
  var TAU = Math.PI * 2;

  function rng(seed) {
    var state = seed >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) | 0;
      var t = Math.imul(state ^ state >>> 15, 1 | state);
      t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function lane(y) { return EP.lane ? EP.lane(y) : 240; }

  function treeSafe(x, y, radius) {
    if (Math.abs(x - lane(y)) < 67 + radius * 0.28) return false;
    if (y < 165 && Math.abs(x - 240) < 82 + radius * 0.3) return false;
    if (y > 510 && Math.abs(x - 268) < 79 + radius * 0.3) return false;
    return true;
  }

  // All dense geometry is generated once. A fixed seed keeps the grove stable
  // across frames and viewport resizes; drawing is then clipped by the canvas.
  function makeTrees() {
    if (cachedTrees) return cachedTrees;
    var random = rng(0xE6B3A91D);
    var trees = [];
    for (var side = 0; side < 2; side += 1) {
      for (var i = 0; i < 760; i += 1) {
        var y = -520 + random() * 1690;
        var depth = clamp((y + 520) / 1690, 0, 1);
        // Most trunks hug the borders; occasional groves step inward where the
        // lane and the two gate approaches leave room.
        var inward = Math.pow(random(), 2.2) * (64 + depth * 44);
        var x = side === 0
          ? -355 + random() * 450 + inward
          : 385 + random() * 450 - inward;
        var scale = 0.48 + random() * 0.8;
        if (random() < 0.2) scale *= 0.67;
        var kind = random() < 0.19 ? 'pine' : (random() < 0.055 ? 'snag' : 'oak');
        var radius = (kind === 'pine' ? 23 : 29) * scale;
        if (!treeSafe(x, y, radius)) continue;
        trees.push({ x: x, y: y, s: scale, kind: kind, seed: random(), side: side });
      }
    }
    trees.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    cachedTrees = trees;
    return trees;
  }

  function makeGround() {
    if (cachedGround) return cachedGround;
    var random = rng(0x73A115F2);
    var marks = [];
    for (var i = 0; i < 900; i += 1) {
      var x = -400 + random() * 1280;
      var y = -520 + random() * 1690;
      if (Math.abs(x - lane(y)) < 58 || (y < 152 && Math.abs(x - 240) < 77) || (y > 520 && Math.abs(x - 268) < 74)) continue;
      marks.push({ x: x, y: y, r: 0.7 + random() * 2.2, a: random() * TAU, type: random() });
    }
    cachedGround = marks;
    return marks;
  }

  function drawOak(ctx, tree) {
    var x = tree.x, y = tree.y, s = tree.s, seed = tree.seed;
    var crown = 25 * s;
    var trunkH = 26 * s;
    ctx.save();
    ctx.translate(x, y);
    // Ground shadow falls away from the consistent upper-left light.
    ctx.fillStyle = 'rgba(25,38,34,.19)';
    ctx.beginPath();
    ctx.ellipse(4 * s, 2 * s, crown * 1.12, 6 * s, 0, 0, TAU);
    ctx.fill();

    ctx.fillStyle = tree.kind === 'snag' ? '#594638' : '#654936';
    ctx.beginPath();
    ctx.moveTo(-5 * s, 2 * s); ctx.lineTo(-3.2 * s, -trunkH);
    ctx.lineTo(3 * s, -trunkH - 2 * s); ctx.lineTo(6 * s, 2 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(202,157,99,.48)'; ctx.lineWidth = Math.max(.7, 1.15 * s);
    ctx.beginPath(); ctx.moveTo(-2.2 * s, -5 * s); ctx.lineTo(-1.5 * s, -trunkH + 2 * s); ctx.stroke();

    if (tree.kind === 'snag') {
      ctx.strokeStyle = '#533e31'; ctx.lineWidth = Math.max(1.1, 2.8 * s); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -trunkH); ctx.lineTo(-1.5 * s, -trunkH - 28 * s);
      ctx.lineTo(-13 * s, -trunkH - 36 * s); ctx.moveTo(-1.5 * s, -trunkH - 28 * s);
      ctx.lineTo(10 * s, -trunkH - 40 * s); ctx.moveTo(-2 * s, -trunkH - 29 * s);
      ctx.lineTo(-8 * s, -trunkH - 47 * s); ctx.stroke();
      ctx.restore(); return;
    }

    if (tree.kind === 'pine') {
      var h = 63 * s;
      ctx.fillStyle = '#315548';
      ctx.beginPath(); ctx.moveTo(0, -trunkH - h); ctx.lineTo(-24 * s, -trunkH + 2 * s); ctx.lineTo(24 * s, -trunkH + 2 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#436b51';
      ctx.beginPath(); ctx.moveTo(-1.5 * s, -trunkH - h); ctx.lineTo(-15 * s, -trunkH - 19 * s); ctx.lineTo(1 * s, -trunkH - 24 * s); ctx.lineTo(13 * s, -trunkH - 18 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#29483f';
      ctx.beginPath(); ctx.moveTo(0, -trunkH - h); ctx.lineTo(24 * s, -trunkH + 2 * s); ctx.lineTo(4 * s, -trunkH + 2 * s); ctx.closePath(); ctx.fill();
      ctx.restore(); return;
    }

    var offsets = [
      [-.63, -.9, .74], [-.07, -1.02, .91], [.59, -.86, .73],
      [-.12, -.57, .81]
    ];
    // Four overlapping irregular crown masses, warm on their upper-left faces.
    for (var j = 0; j < offsets.length; j += 1) {
      var o = offsets[j], wobble = 0.9 + ((seed * (j + 3) * 13) % 17) / 100;
      var cx = o[0] * crown, cy = -trunkH + o[1] * crown;
      var rx = crown * o[2] * wobble, ry = crown * (0.62 + (j % 2) * 0.1) * wobble;
      ctx.fillStyle = j === 3 ? '#315444' : '#3c624b';
      ctx.beginPath(); ctx.ellipse(cx + 2 * s, cy + 2 * s, rx, ry, -0.15, 0, TAU); ctx.fill();
      ctx.fillStyle = j === 3 ? '#557a51' : '#648558';
      ctx.beginPath(); ctx.ellipse(cx - 3.4 * s, cy - 3.2 * s, rx * .76, ry * .73, -0.17, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(157,171,105,.24)';
      ctx.beginPath(); ctx.ellipse(cx - rx * .22, cy - ry * .42, rx * .42, ry * .18, -.25, Math.PI, TAU); ctx.fill();
    }
    // Short branch arms remain visible beneath the crown edge.
    ctx.strokeStyle = '#604531'; ctx.lineWidth = Math.max(.8, 1.6 * s); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -trunkH + 9 * s); ctx.lineTo(-12 * s, -trunkH - 2 * s); ctx.moveTo(1 * s, -trunkH + 4 * s); ctx.lineTo(13 * s, -trunkH - 11 * s); ctx.stroke();
    ctx.restore();
  }

  function drawGroundMarks(ctx, marks, bounds) {
    for (var i = 0; i < marks.length; i += 1) {
      var m = marks[i];
      if (m.x < bounds.left - 10 || m.x > bounds.right + 10 || m.y < bounds.top - 10 || m.y > bounds.bottom + 10) continue;
      var open = Math.abs(m.x - lane(m.y)) < 63 || (m.y < 155 && Math.abs(m.x - 240) < 83) || (m.y > 518 && Math.abs(m.x - 268) < 82);
      if (open) continue;
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.a);
      if (m.type < .3) {
        ctx.fillStyle = '#83775d'; ctx.beginPath(); ctx.ellipse(0, 0, m.r * 1.8, m.r, -.15, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(225,206,160,.45)'; ctx.beginPath(); ctx.ellipse(-m.r * .35, -m.r * .2, m.r * .65, m.r * .27, -.15, 0, TAU); ctx.fill();
      } else if (m.type < .68) {
        ctx.strokeStyle = '#8b9861'; ctx.lineWidth = .85;
        ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-m.r, -m.r * 2); ctx.moveTo(0, 2); ctx.lineTo(m.r * .4, -m.r * 2.2); ctx.stroke();
      } else {
        ctx.fillStyle = m.type > .86 ? '#d6a957' : '#c48c87';
        ctx.fillRect(-.9, -.9, 1.8, 1.8);
      }
      ctx.restore();
    }
  }

  function drawBush(ctx, x, y, s, seed) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(30,48,39,.2)'; ctx.beginPath(); ctx.ellipse(3, 5, 17, 5, 0, 0, TAU); ctx.fill();
    var r = 0.9 + seed * .12;
    [[-10, 0, 9], [0, -4, 12], [11, 0, 8]].forEach(function (b, i) {
      ctx.fillStyle = i === 1 ? '#53714c' : '#3e6047'; ctx.beginPath(); ctx.arc(b[0], b[1], b[2] * r, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(176,177,111,.3)'; ctx.beginPath(); ctx.arc(b[0] - 3, b[1] - 3, b[2] * .43, 0, TAU); ctx.fill();
    });
    ctx.restore();
  }

  function drawForeground(ctx, bottom, left, right, randomSeed) {
    var y = bottom - 4;
    ctx.save();
    var shade = ctx.createLinearGradient(0, y - 25, 0, bottom + 12);
    shade.addColorStop(0, 'rgba(30,48,36,0)'); shade.addColorStop(.52, 'rgba(28,43,33,.52)'); shade.addColorStop(1, 'rgba(18,30,27,.88)');
    ctx.fillStyle = shade; ctx.fillRect(left, y - 28, right - left, 42);
    // A broken, low fence follows the actual viewport bottom.
    ctx.strokeStyle = 'rgba(63,47,34,.75)'; ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.moveTo(left, y + 2); ctx.lineTo(right, y + 2); ctx.stroke();
    var start = Math.floor(left / 43) * 43;
    for (var x = start; x < right + 20; x += 43) {
      if ((Math.floor(x / 43) % 4) === 2) continue;
      ctx.fillStyle = '#49382d'; ctx.fillRect(x, y - 8, 3.2, 13);
      ctx.fillStyle = '#766047'; ctx.fillRect(x, y - 8, 1.1, 7);
    }
    var rand = rng(randomSeed);
    for (var k = 0; k < Math.ceil((right - left) / 5); k += 1) {
      var gx = left + rand() * (right - left), gh = 5 + rand() * 18;
      ctx.strokeStyle = rand() > .5 ? '#1e392f' : '#294634'; ctx.lineWidth = 1.3 + rand() * 1.7;
      ctx.beginPath(); ctx.moveTo(gx, bottom + 1); ctx.quadraticCurveTo(gx - 3 + rand() * 6, y - gh * .55, gx - 2 + rand() * 5, y - gh); ctx.stroke();
    }
    ctx.restore();
  }

  function drawVignette(ctx, V) {
    var tr = ctx.getTransform ? ctx.getTransform() : null;
    if (!tr || !ctx.setTransform) return;
    var dpr = Math.hypot(tr.a, tr.b) / (V.s || 1);
    if (!Number.isFinite(dpr) || dpr <= 0) return;
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var g = ctx.createRadialGradient(V.cw * .5, V.ch * .46, Math.min(V.cw, V.ch) * .28, V.cw * .5, V.ch * .48, Math.max(V.cw, V.ch) * .72);
    g.addColorStop(0, 'rgba(18,28,30,0)'); g.addColorStop(.72, 'rgba(18,28,30,.025)'); g.addColorStop(1, 'rgba(13,23,27,.22)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, V.cw, V.ch); ctx.restore();
  }

  function woodland(ctx, V, now) {
    if (!ctx || !V || V.s <= 0) return;
    var a = EP.world(V, 0, 0), b = EP.world(V, V.cw, V.ch);
    var bounds = { left: a.x, top: a.y, right: b.x, bottom: b.y };
    var trees = makeTrees();
    var marks = makeGround();
    ctx.save();
    // Warm low ground pools and soft, cool edge shade.
    var light = ctx.createRadialGradient(-40, -85, 5, 40, 35, 430);
    light.addColorStop(0, 'rgba(255,218,139,.10)'); light.addColorStop(.48, 'rgba(238,193,111,.035)'); light.addColorStop(1, 'rgba(238,193,111,0)');
    ctx.fillStyle = light; ctx.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);

    for (var i = 0; i < marks.length; i += 1) {
      var mark = marks[i];
      if (mark.x < bounds.left - 20 || mark.x > bounds.right + 20 || mark.y < bounds.top - 30 || mark.y > bounds.bottom + 30) continue;
      if (mark.type > .72 && mark.x < lane(mark.y) - 78 || mark.type > .72 && mark.x > lane(mark.y) + 78) drawBush(ctx, mark.x, mark.y, .48 + mark.r / 5, mark.a / TAU);
    }
    drawGroundMarks(ctx, marks, bounds);
    // Depth sorting lets nearer trunks and crowns naturally cover distant roots.
    for (var t = 0; t < trees.length; t += 1) {
      var tree = trees[t];
      if (tree.x < bounds.left - 90 || tree.x > bounds.right + 90 || tree.y < bounds.top - 100 || tree.y > bounds.bottom + 100) continue;
      drawOak(ctx, tree);
    }
    var seed = 0x2189 + Math.floor((now || 0) * 0); // fixed silhouette, no frame-to-frame flicker
    drawForeground(ctx, bounds.bottom, bounds.left, bounds.right, seed);
    ctx.restore();
    drawVignette(ctx, V);
  }

  EP.woodland = woodland;
}());
