(function () {
  'use strict';

  window.EP = window.EP || {};

  var BASE_W = 480;
  var BASE_H = 640;

  var cache = {
    key: '',
    canvas: null,
    minX: 0,
    minY: 0,
    w: BASE_W,
    h: BASE_H
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function laneX(y) {
    if (window.EP && typeof window.EP.lane === 'function') {
      return window.EP.lane(y);
    }
    var u = clamp((y - 136) / 424, 0, 1);
    return 240 + 18 * Math.sin(2 * Math.PI * u);
  }

  function roadHalfWidth(y) {
    var u = clamp((y - 136) / 424, 0, 1);
    return 19 + 16 * u;
  }

  function riverCenterY(x) {
    var dx = x - 240;
    return 348 + 15 * Math.sin(dx * 0.013) + 5 * (Math.cos(dx * 0.029) - 1);
  }

  function riverHalfWidth(x) {
    return 17.5 + 2.8 * Math.sin((x - 240) * 0.019 + 1.1);
  }

  function getBounds(V) {
    if (!V || !Number.isFinite(V.s) || V.s <= 0) {
      return { minX: 0, minY: 0, maxX: BASE_W, maxY: BASE_H, w: BASE_W, h: BASE_H, s: 1 };
    }
    var cw = Number.isFinite(V.cw) ? V.cw : BASE_W;
    var ch = Number.isFinite(V.ch) ? V.ch : BASE_H;
    var tl = window.EP.world(V, 0, 0);
    var br = window.EP.world(V, cw, ch);
    var minX = Math.floor(tl.x) - 2;
    var minY = Math.floor(tl.y) - 2;
    var maxX = Math.ceil(br.x) + 2;
    var maxY = Math.ceil(br.y) + 2;
    return {
      minX: minX,
      minY: minY,
      maxX: maxX,
      maxY: maxY,
      w: Math.max(1, maxX - minX),
      h: Math.max(1, maxY - minY),
      s: V.s
    };
  }

  function hillY(layer, x) {
    if (layer === 0) return 100 + 8 * Math.sin(x * 0.009 + 0.6) + 4 * Math.cos(x * 0.023);
    if (layer === 1) return 114 + 10 * Math.sin(x * 0.011 - 0.8) + 4 * Math.cos(x * 0.019 + 1.2);
    if (layer === 2) return 195 + 14 * Math.sin(x * 0.0085 + 1.4) + 6 * Math.cos(x * 0.017);
    if (layer === 3) return 295 + 12 * Math.sin(x * 0.0075 - 0.5) + 5 * Math.cos(x * 0.015 + 2.1);
    return 448 + 15 * Math.sin(x * 0.008 + 2.3) + 6 * Math.cos(x * 0.016 - 0.9);
  }

  function paintSky(ctx, b, rng) {
    var skyTop = Math.min(b.minY, -20);
    var skyBot = 132;
    var grad = ctx.createLinearGradient(0, skyTop, 0, skyBot);
    grad.addColorStop(0, '#16172f');
    grad.addColorStop(0.28, '#343052');
    grad.addColorStop(0.58, '#86546a');
    grad.addColorStop(0.82, '#d77b58');
    grad.addColorStop(1, '#ffd078');
    ctx.fillStyle = grad;
    ctx.fillRect(b.minX, skyTop, b.w, skyBot - skyTop);

    // Faint twilight stars in upper sky
    var starCount = Math.floor(26 * (b.w / BASE_W));
    for (var i = 0; i < starCount; i += 1) {
      var sx = b.minX + rng() * b.w;
      var sy = skyTop + rng() * Math.max(1, (skyBot - skyTop) * 0.15);
      var fade = clamp(1 - (sy - 5) / 62, 0, 1);
      if (fade <= 0.05) continue;
      var r = 0.5 + rng() * 0.9;
      ctx.fillStyle = 'rgba(255, 244, 224, ' + (0.18 + rng() * 0.35) * fade + ')';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Low amber sun and broad horizon bloom.
    var sunX = 70;
    var sunY = 112;
    var outerGlow = ctx.createRadialGradient(sunX, sunY, 5, sunX, sunY, 178);
    outerGlow.addColorStop(0, 'rgba(255, 239, 177, 0.96)');
    outerGlow.addColorStop(0.15, 'rgba(255, 195, 101, 0.68)');
    outerGlow.addColorStop(0.52, 'rgba(255, 143, 83, 0.20)');
    outerGlow.addColorStop(1, 'rgba(255, 143, 83, 0)');
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 178, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 248, 225, 0.94)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 16, 0, Math.PI * 2);
    ctx.fill();

    // Long cloud streaks with cool violet crowns and lit undersides.
    for (var c = 0; c < 5; c += 1) {
      var cy = 35 + c * 15 + Math.sin(c * 1.7) * 5;
      var cx = b.minX + ((c * 113 + 40) % Math.max(1, b.w));
      var cw = 72 + (c % 3) * 24;
      ctx.lineCap = 'round';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(45, 37, 65, 0.58)';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + cw * .45, cy - 5, cx + cw, cy - 1); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 196, 126, 0.46)';
      ctx.beginPath(); ctx.moveTo(cx + 4, cy + 3); ctx.quadraticCurveTo(cx + cw * .45, cy, cx + cw - 3, cy + 2); ctx.stroke();
    }
  }

  function paintWatchtower(ctx, x, y, scale, brokenDir) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(-9, 14);
    ctx.lineTo(-8, -14);
    if (brokenDir >= 0) {
      ctx.lineTo(-3, -18);
      ctx.lineTo(1, -13);
      ctx.lineTo(6, -16);
      ctx.lineTo(8, -7);
    } else {
      ctx.lineTo(-5, -10);
      ctx.lineTo(0, -16);
      ctx.lineTo(5, -19);
      ctx.lineTo(8, -14);
    }
    ctx.lineTo(9, 14);
    ctx.closePath();
    ctx.fill();

    // Small ruined battlement notch or slit
    ctx.fillStyle = 'rgba(240, 178, 126, 0.25)';
    ctx.fillRect(-1.5, -6, 3, 5);
    ctx.restore();
  }

  function paintRidges(ctx, b) {
    var step = 12;

    // Far ridge silhouette
    ctx.fillStyle = '#333650';
    ctx.beginPath();
    ctx.moveTo(b.minX, 140);
    for (var x = b.minX; x <= b.maxX + step; x += step) {
      ctx.lineTo(x, hillY(0, x));
    }
    ctx.lineTo(b.maxX + step, 140);
    ctx.closePath();
    ctx.fill();

    // Broken watchtowers on far/mid crests (kept clear of enemy citadel center)
    ctx.fillStyle = '#363952';
    paintWatchtower(ctx, 118, hillY(0, 118) - 2, 0.95, 1);
    paintWatchtower(ctx, 376, hillY(0, 376) - 2, 0.85, -1);
    if (b.minX < -20) paintWatchtower(ctx, -46, hillY(0, -46) - 2, 0.8, 1);
    if (b.maxX > 500) paintWatchtower(ctx, 534, hillY(0, 534) - 2, 0.9, -1);

    // Horizon mist band
    var mist = ctx.createLinearGradient(0, 92, 0, 124);
    mist.addColorStop(0, 'rgba(242, 198, 160, 0)');
    mist.addColorStop(0.55, 'rgba(242, 198, 160, 0.24)');
    mist.addColorStop(1, 'rgba(242, 198, 160, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(b.minX, 92, b.w, 32);

    // Closer mid-ridge silhouette
    ctx.fillStyle = '#3f474d';
    ctx.beginPath();
    ctx.moveTo(b.minX, 145);
    for (var x2 = b.minX; x2 <= b.maxX + step; x2 += step) {
      ctx.lineTo(x2, hillY(1, x2));
    }
    ctx.lineTo(b.maxX + step, 145);
    ctx.closePath();
    ctx.fill();
  }

  function paintGroundHills(ctx, b, rng) {
    var topY = 112;
    var baseGrad = ctx.createLinearGradient(b.minX, topY, b.maxX * 0.85, b.maxY);
    baseGrad.addColorStop(0, '#5a6d3c');
    baseGrad.addColorStop(0.35, '#485d32');
    baseGrad.addColorStop(0.75, '#384c27');
    baseGrad.addColorStop(1, '#2c3d1e');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(b.minX, topY, b.w, Math.max(1, b.maxY - topY));

    // Rolling shaded hill layers
    var layerColors = ['#4d6235', '#42562d', '#374a25'];
    var highlightColors = ['rgba(222, 196, 114, 0.16)', 'rgba(214, 188, 108, 0.13)', 'rgba(198, 174, 98, 0.11)'];
    var step = 14;

    for (var i = 0; i < 3; i += 1) {
      var layerIdx = i + 2;
      ctx.fillStyle = layerColors[i];
      ctx.beginPath();
      ctx.moveTo(b.minX, b.maxY + 2);
      for (var x = b.minX; x <= b.maxX + step; x += step) {
        ctx.lineTo(x, hillY(layerIdx, x));
      }
      ctx.lineTo(b.maxX + step, b.maxY + 2);
      ctx.closePath();
      ctx.fill();

      // Sunlit upper ridge rim
      ctx.strokeStyle = highlightColors[i];
      ctx.lineWidth = 7;
      ctx.beginPath();
      for (var xh = b.minX; xh <= b.maxX + step; xh += step) {
        var yh = hillY(layerIdx, xh) + 2;
        if (xh === b.minX) ctx.moveTo(xh, yh);
        else ctx.lineTo(xh, yh);
      }
      ctx.stroke();
    }

    // Warm pools of light from upper-left sun
    var pools = [
      { x: 112, y: 176, rx: 110, ry: 52, a: 0.17 },
      { x: 320, y: 242, rx: 95, ry: 44, a: 0.11 },
      { x: 126, y: 424, rx: 115, ry: 56, a: 0.14 },
      { x: 356, y: 486, rx: 105, ry: 50, a: 0.10 }
    ];
    for (var p = 0; p < pools.length; p += 1) {
      var pl = pools[p];
      ctx.save();
      ctx.translate(pl.x, pl.y);
      ctx.scale(1, pl.ry / pl.rx);
      var pg = ctx.createRadialGradient(0, 0, 4, 0, 0, pl.rx);
      pg.addColorStop(0, 'rgba(246, 206, 118, ' + pl.a + ')');
      pg.addColorStop(0.6, 'rgba(220, 180, 92, ' + (pl.a * 0.45) + ')');
      pg.addColorStop(1, 'rgba(220, 180, 92, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(0, 0, pl.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Broad low-angle spill keeps the full playable ground in the same sunset light.
    var groundSpill = ctx.createLinearGradient(36, 118, 350, b.maxY);
    groundSpill.addColorStop(0, 'rgba(255, 190, 104, 0.13)');
    groundSpill.addColorStop(0.42, 'rgba(235, 155, 83, 0.055)');
    groundSpill.addColorStop(1, 'rgba(30, 30, 25, 0.025)');
    ctx.fillStyle = groundSpill;
    ctx.fillRect(b.minX, topY, b.w, Math.max(1, b.maxY - topY));

    // Fine seeded grass texture strokes (kept clear of center road and river)
    var strokeCount = Math.floor(720 * (b.w / BASE_W));
    ctx.lineCap = 'round';
    for (var s = 0; s < strokeCount; s += 1) {
      var gx = b.minX + rng() * b.w;
      var gy = 120 + rng() * Math.max(40, b.maxY - 122);
      if (Math.abs(gx - laneX(gy)) < roadHalfWidth(gy) + 12) continue;
      if (Math.abs(gy - riverCenterY(gx)) < riverHalfWidth(gx) + 9) continue;

      var len = 3.2 + rng() * 5.2;
      var lean = -1.6 + rng() * 3.2;
      var tone = rng();
      ctx.strokeStyle = tone < 0.35
        ? 'rgba(34, 48, 22, 0.34)'
        : (tone < 0.72 ? 'rgba(98, 122, 58, 0.28)' : 'rgba(174, 168, 86, 0.22)');
      ctx.lineWidth = 0.9 + rng() * 0.7;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + lean, gy - len);
      ctx.stroke();
    }
  }

  function paintRoadAndRuts(ctx) {
    var yStart = 134;
    var yEnd = 564;
    var step = 6;
    var leftPts = [];
    var rightPts = [];
    var y;

    for (y = yStart; y <= yEnd; y += step) {
      var cx = laneX(y);
      var hw = roadHalfWidth(y);
      leftPts.push({ x: cx - hw, y: y });
      rightPts.push({ x: cx + hw, y: y });
    }

    // Soft dusty shoulder
    ctx.beginPath();
    ctx.moveTo(leftPts[0].x - 4, leftPts[0].y);
    for (var i = 1; i < leftPts.length; i += 1) ctx.lineTo(leftPts[i].x - 4, leftPts[i].y);
    for (var j = rightPts.length - 1; j >= 0; j -= 1) ctx.lineTo(rightPts[j].x + 4, rightPts[j].y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(116, 98, 68, 0.42)';
    ctx.fill();

    // Main packed dirt roadbed
    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (var i2 = 1; i2 < leftPts.length; i2 += 1) ctx.lineTo(leftPts[i2].x, leftPts[i2].y);
    for (var j2 = rightPts.length - 1; j2 >= 0; j2 -= 1) ctx.lineTo(rightPts[j2].x, rightPts[j2].y);
    ctx.closePath();
    var roadGrad = ctx.createLinearGradient(200, yStart, 290, yEnd);
    roadGrad.addColorStop(0, '#96805c');
    roadGrad.addColorStop(0.5, '#a68e67');
    roadGrad.addColorStop(1, '#8e7754');
    ctx.fillStyle = roadGrad;
    ctx.fill();

    // Subtle sunlit crown down the center of the road
    ctx.strokeStyle = 'rgba(210, 184, 134, 0.2)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (y = yStart + 4; y <= yEnd - 4; y += step) {
      var mx = laneX(y) - 2;
      if (y === yStart + 4) ctx.moveTo(mx, y);
      else ctx.lineTo(mx, y);
    }
    ctx.stroke();

    // Worn curving wheel ruts following lane(y) from y136 to y560
    var sides = [-0.45, 0.45];
    for (var s = 0; s < sides.length; s += 1) {
      ctx.strokeStyle = 'rgba(68, 52, 34, 0.34)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (y = 136; y <= 560; y += step) {
        var rx = laneX(y) + roadHalfWidth(y) * sides[s];
        if (y === 136) ctx.moveTo(rx, y);
        else ctx.lineTo(rx, y);
      }
      ctx.stroke();
    }
  }

  function paintRiverBed(ctx, b, rng) {
    var step = 10;
    var topBank = [];
    var botBank = [];

    for (var x = b.minX; x <= b.maxX + step; x += step) {
      var cy = riverCenterY(x);
      var hw = riverHalfWidth(x);
      topBank.push({ x: x, y: cy - hw });
      botBank.push({ x: x, y: cy + hw });
    }

    // Outer earth banks
    ctx.beginPath();
    ctx.moveTo(topBank[0].x, topBank[0].y - 5);
    for (var i = 1; i < topBank.length; i += 1) ctx.lineTo(topBank[i].x, topBank[i].y - 5);
    for (var j = botBank.length - 1; j >= 0; j -= 1) ctx.lineTo(botBank[j].x, botBank[j].y + 6);
    ctx.closePath();
    ctx.fillStyle = '#5c523c';
    ctx.fill();

    // Shaded far bank lip
    ctx.strokeStyle = '#2d3324';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (var t = 0; t < topBank.length; t += 1) {
      if (t === 0) ctx.moveTo(topBank[t].x, topBank[t].y - 1);
      else ctx.lineTo(topBank[t].x, topBank[t].y - 1);
    }
    ctx.stroke();

    // Sunlit near bank lip
    ctx.strokeStyle = '#8d7b58';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (var k = 0; k < botBank.length; k += 1) {
      if (k === 0) ctx.moveTo(botBank[k].x, botBank[k].y + 1.5);
      else ctx.lineTo(botBank[k].x, botBank[k].y + 1.5);
    }
    ctx.stroke();

    // Water channel base
    ctx.beginPath();
    ctx.moveTo(topBank[0].x, topBank[0].y);
    for (var i2 = 1; i2 < topBank.length; i2 += 1) ctx.lineTo(topBank[i2].x, topBank[i2].y);
    for (var j2 = botBank.length - 1; j2 >= 0; j2 -= 1) ctx.lineTo(botBank[j2].x, botBank[j2].y);
    ctx.closePath();
    var waterGrad = ctx.createLinearGradient(0, 326, 0, 372);
    waterGrad.addColorStop(0, '#1d3b49');
    waterGrad.addColorStop(0.45, '#2b5868');
    waterGrad.addColorStop(0.85, '#214554');
    waterGrad.addColorStop(1, '#193542');
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Soft sky/apricot reflection band along mid-channel
    ctx.strokeStyle = 'rgba(226, 174, 128, 0.2)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    for (var xw = b.minX; xw <= b.maxX + step; xw += step) {
      var wy = riverCenterY(xw) - 1;
      if (xw === b.minX) ctx.moveTo(xw, wy);
      else ctx.lineTo(xw, wy);
    }
    ctx.stroke();

    // Small bank pebbles
    var stoneCount = Math.floor(28 * (b.w / BASE_W));
    for (var st = 0; st < stoneCount; st += 1) {
      var sx = b.minX + rng() * b.w;
      if (Math.abs(sx - 240) < 38) continue;
      var side = rng() < 0.5 ? -1 : 1;
      var sy = riverCenterY(sx) + side * (riverHalfWidth(sx) + 2 + rng() * 3);
      ctx.fillStyle = rng() < 0.5 ? '#6e6a60' : '#8b8374';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 2 + rng() * 2.5, 1.3 + rng() * 1.4, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function paintVignette(ctx, b) {
    var cx = BASE_W * 0.5;
    var cy = BASE_H * 0.5;
    var rOuter = Math.hypot(b.w * 0.56, b.h * 0.56);
    var rInner = Math.min(BASE_W, BASE_H) * 0.38;
    var vig = ctx.createRadialGradient(cx, cy, rInner, cx, cy, rOuter);
    vig.addColorStop(0, 'rgba(10, 12, 18, 0)');
    vig.addColorStop(1, 'rgba(10, 12, 18, 0.24)');
    ctx.fillStyle = vig;
    ctx.fillRect(b.minX, b.minY, b.w, b.h);
  }

  function buildStaticCache(b) {
    var scale = Math.max(1, Math.min(2, b.s));
    var maxDim = 2048;
    if (b.w * scale > maxDim) scale = maxDim / b.w;
    if (b.h * scale > maxDim) scale = maxDim / b.h;
    scale = Math.max(0.5, scale);

    var c = cache.canvas || document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(b.w * scale));
    c.height = Math.max(1, Math.ceil(b.h * scale));

    var octx = c.getContext('2d');
    octx.setTransform(scale, 0, 0, scale, -b.minX * scale, -b.minY * scale);

    var rng = mulberry32(133742);
    paintSky(octx, b, rng);
    paintRidges(octx, b);
    paintGroundHills(octx, b, rng);
    paintRoadAndRuts(octx);
    paintRiverBed(octx, b, rng);
    paintVignette(octx, b);

    cache.canvas = c;
    cache.minX = b.minX;
    cache.minY = b.minY;
    cache.w = b.w;
    cache.h = b.h;
  }

  function ensureCache(V) {
    var b = getBounds(V);
    var key = b.minX + ',' + b.minY + ',' + b.maxX + ',' + b.maxY + ',' + b.s.toFixed(2);
    if (cache.key !== key || !cache.canvas) {
      cache.key = key;
      buildStaticCache(b);
    }
    return b;
  }

  function paintCloudsAndBirds(ctx, b, now) {
    // Moving cloud ribbons
    var span = b.w + 260;
    var clouds = [
      { base: 0.14, y: 26, w: 120, h: 11, speed: 4.5, tint: 'rgba(232, 166, 134, 0.22)' },
      { base: 0.56, y: 40, w: 155, h: 13, speed: 3.1, tint: 'rgba(244, 186, 140, 0.25)' },
      { base: 0.84, y: 58, w: 105, h: 9, speed: 5.4, tint: 'rgba(248, 200, 152, 0.2)' },
      { base: 0.34, y: 74, w: 140, h: 10, speed: 3.8, tint: 'rgba(245, 190, 146, 0.18)' }
    ];

    for (var i = 0; i < clouds.length; i += 1) {
      var cl = clouds[i];
      var cx = b.minX - 130 + ((cl.base * span + now * cl.speed) % span);
      ctx.fillStyle = cl.tint;
      ctx.beginPath();
      ctx.ellipse(cx, cl.y, cl.w * 0.5, cl.h * 0.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cl.w * 0.24, cl.y + 2, cl.w * 0.3, cl.h * 0.42, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cl.w * 0.26, cl.y + 1.5, cl.w * 0.32, cl.h * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant gliding birds
    var birdSpan = b.w + 140;
    var flockOffset = (now * 9.5) % birdSpan;
    var birds = [
      { dx: 0, dy: 0, phase: 0, s: 1 },
      { dx: -14, dy: 5, phase: 1.2, s: 0.85 },
      { dx: -26, dy: -4, phase: 2.4, s: 0.9 },
      { dx: -38, dy: 7, phase: 0.7, s: 0.75 }
    ];
    ctx.strokeStyle = 'rgba(38, 30, 48, 0.68)';
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    for (var j = 0; j < birds.length; j += 1) {
      var bd = birds[j];
      var bx = b.minX - 70 + ((190 + flockOffset + bd.dx + birdSpan) % birdSpan);
      var by = 50 + bd.dy + Math.sin(now * 1.4 + bd.phase) * 2.5;
      var flap = Math.sin(now * 5.2 + bd.phase) * 2.4 * bd.s;
      var wing = 5.2 * bd.s;
      ctx.beginPath();
      ctx.moveTo(bx - wing, by - flap);
      ctx.quadraticCurveTo(bx - wing * 0.45, by - 2.2 * bd.s, bx, by);
      ctx.quadraticCurveTo(bx + wing * 0.45, by - 2.2 * bd.s, bx + wing, by - flap);
      ctx.stroke();
    }
  }

  function paintRiverRipples(ctx, b, now) {
    var spacing = 38;
    var drift = (now * 16) % spacing;
    ctx.lineCap = 'round';

    for (var x = b.minX - spacing + drift; x <= b.maxX + spacing; x += spacing) {
      var cy = riverCenterY(x);
      var hw = riverHalfWidth(x) - 4;
      var phase = x * 0.05 + now * 2.2;
      var offset = Math.sin(phase) * (hw * 0.42);
      var ry = cy + offset;
      var len = 7 + 4 * Math.cos(x * 0.07);

      // Sunlit reflection streak
      ctx.strokeStyle = 'rgba(248, 224, 186, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - len, ry);
      ctx.lineTo(x + len, ry + 0.8 * Math.sin(x * 0.03));
      ctx.stroke();

      // Cool current ripple
      ctx.strokeStyle = 'rgba(130, 186, 204, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - len * 0.6 + 14, cy - offset * 0.65);
      ctx.lineTo(x + len * 0.6 + 14, cy - offset * 0.65);
      ctx.stroke();
    }
  }

  function paintBridge(ctx) {
    var bx = laneX(348);
    var by = riverCenterY(bx);
    var halfDeckW = 29;
    var halfSpanH = 24;

    ctx.save();
    ctx.translate(bx, by);

    // Bridge shadow on water (lower-right from upper-left sun)
    ctx.fillStyle = 'rgba(14, 24, 30, 0.34)';
    ctx.fillRect(-halfDeckW + 5, -halfSpanH + 4, halfDeckW * 2, halfSpanH * 2);

    // Stone abutments at north and south banks
    ctx.fillStyle = '#736c60';
    ctx.fillRect(-halfDeckW - 3, -halfSpanH - 4, halfDeckW * 2 + 6, 8);
    ctx.fillRect(-halfDeckW - 3, halfSpanH - 4, halfDeckW * 2 + 6, 8);

    // Timber plank deck carrying the road & unit paths
    ctx.fillStyle = '#8b6a46';
    ctx.fillRect(-halfDeckW, -halfSpanH, halfDeckW * 2, halfSpanH * 2);

    // Individual horizontal timber planks with subtle wear
    for (var py = -halfSpanH + 3; py < halfSpanH; py += 5) {
      ctx.strokeStyle = 'rgba(54, 38, 22, 0.42)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-halfDeckW + 3, py);
      ctx.lineTo(halfDeckW - 3, py);
      ctx.stroke();
    }

    // Subtle wheel rut wear across the timber deck
    ctx.fillStyle = 'rgba(66, 48, 30, 0.22)';
    ctx.fillRect(-14, -halfSpanH, 4, halfSpanH * 2);
    ctx.fillRect(10, -halfSpanH, 4, halfSpanH * 2);

    // Stone parapets on left and right edges
    var parapetW = 5.5;
    // Left parapet (sunlit)
    ctx.fillStyle = '#9c9484';
    ctx.fillRect(-halfDeckW - 1, -halfSpanH - 2, parapetW, halfSpanH * 2 + 4);
    ctx.fillStyle = '#b9b09e';
    ctx.fillRect(-halfDeckW - 1, -halfSpanH - 2, 2.2, halfSpanH * 2 + 4);

    // Right parapet (shaded)
    ctx.fillStyle = '#7f786a';
    ctx.fillRect(halfDeckW - parapetW + 1, -halfSpanH - 2, parapetW, halfSpanH * 2 + 4);
    ctx.fillStyle = '#625c50';
    ctx.fillRect(halfDeckW - 1.2, -halfSpanH - 2, 2.2, halfSpanH * 2 + 4);

    // Corner stone posts
    var corners = [
      [-halfDeckW - 2, -halfSpanH - 3],
      [halfDeckW - 5, -halfSpanH - 3],
      [-halfDeckW - 2, halfSpanH - 4],
      [halfDeckW - 5, halfSpanH - 4]
    ];
    for (var c = 0; c < corners.length; c += 1) {
      ctx.fillStyle = '#a89f8e';
      ctx.fillRect(corners[c][0], corners[c][1], 7, 7);
      ctx.strokeStyle = 'rgba(48, 42, 34, 0.45)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(corners[c][0], corners[c][1], 7, 7);
    }

    ctx.restore();
  }

  function landscape(ctx, V, now) {
    if (!ctx) return;
    var t = Number.isFinite(now) ? now : 0;
    var b = ensureCache(V);

    if (cache.canvas) {
      ctx.drawImage(cache.canvas, cache.minX, cache.minY, cache.w, cache.h);
    }

    paintCloudsAndBirds(ctx, b, t);
    paintRiverRipples(ctx, b, t);
    paintBridge(ctx);
  }

  window.EP.landscape = landscape;
}());
