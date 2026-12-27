(function () {
  'use strict';

  var EP = window.EP = window.EP || {};

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function hash(seed, idx) {
    var n = Math.sin(seed * 127.1 + idx * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function palette(enemy) {
    if (enemy) {
      return {
        stone: '#4f5e76',
        stoneLit: '#687a96',
        light: '#93a5bd',
        shade: '#273044',
        midShade: '#3c4960',
        deep: '#151926',
        roof: '#23293d',
        roofAlt: '#353f59',
        roofEdge: '#8395b5',
        glow: '#b57bdf',
        glowCore: '#ecd4ff',
        banner: '#713f82',
        bannerShade: '#4e295b',
        bannerTrim: '#c89bff',
        deck: '#29354a',
        deckTrim: '#6f829e',
        metal: '#313a4d',
        metalRim: '#aab9cf'
      };
    }
    return {
      stone: '#aa764d',
      stoneLit: '#c79060',
      light: '#e8b97c',
      shade: '#6a4231',
      midShade: '#8b5c3e',
      deep: '#382219',
      roof: '#543b3b',
      roofAlt: '#6e4c46',
      roofEdge: '#e2b875',
      glow: '#ffc45c',
      glowCore: '#fff3c4',
      banner: '#b44836',
      bannerShade: '#7d2e22',
      bannerTrim: '#f3cb7d',
      deck: '#674331',
      deckTrim: '#d8a566',
      metal: '#303238',
      metalRim: '#cbb997'
    };
  }

  function traceKeepPath(ctx, breached, enemy) {
    var bSide = enemy ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(-54, 31);
    ctx.lineTo(-52, 10);
    ctx.lineTo(-46, 8);
    ctx.lineTo(-44, -32);
    ctx.lineTo(-24, -32);
    ctx.lineTo(-22, -14);

    if (breached) {
      if (bSide < 0) {
        ctx.lineTo(-14, -14);
        ctx.lineTo(-9, -4);
        ctx.lineTo(-3, -10);
        ctx.lineTo(4, -3);
        ctx.lineTo(11, -14);
        ctx.lineTo(22, -14);
      } else {
        ctx.lineTo(-11, -14);
        ctx.lineTo(-4, -3);
        ctx.lineTo(3, -10);
        ctx.lineTo(9, -4);
        ctx.lineTo(14, -14);
        ctx.lineTo(22, -14);
      }
    } else {
      ctx.lineTo(22, -14);
    }

    ctx.lineTo(24, -32);
    ctx.lineTo(44, -32);
    ctx.lineTo(46, 8);
    ctx.lineTo(52, 10);
    ctx.lineTo(54, 31);
    ctx.closePath();
  }

  function drawContactShadow(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 9, 14, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 32, 57, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(8, 9, 14, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 31, 49, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMasonry(ctx, pal, seed, breached, enemy) {
    ctx.save();
    traceKeepPath(ctx, breached, enemy);
    ctx.clip();

    // Base left-to-right directional shading (warm upper-left light)
    var grad = ctx.createLinearGradient(-54, -32, 54, 31);
    grad.addColorStop(0, pal.stoneLit);
    grad.addColorStop(0.45, pal.stone);
    grad.addColorStop(1, pal.midShade);
    ctx.fillStyle = grad;
    ctx.fillRect(-56, -34, 112, 68);

    // Individual ashlar courses
    var rowH = 6;
    var blockW = 11;
    for (var row = 0; row < 11; row += 1) {
      var yy = -32 + row * rowH;
      var offset = (row % 2) * 5.5;
      for (var col = -5; col <= 5; col += 1) {
        var xx = col * blockW + offset - 3;
        var h = hash(seed, row * 29 + col + 11);
        if (h < 0.28) {
          ctx.fillStyle = pal.stoneLit;
          ctx.globalAlpha = 0.55;
        } else if (h < 0.62) {
          ctx.fillStyle = pal.midShade;
          ctx.globalAlpha = 0.5;
        } else if (h < 0.85) {
          ctx.fillStyle = pal.shade;
          ctx.globalAlpha = 0.42;
        } else {
          continue;
        }
        ctx.fillRect(xx, yy, blockW - 1, rowH - 1);

        // Top highlight & bottom mortar shadow per block
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = pal.light;
        ctx.fillRect(xx, yy, blockW - 1, 1);
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = pal.shade;
        ctx.fillRect(xx, yy + rowH - 1, blockW, 1);
        ctx.fillRect(xx + blockW - 1, yy, 1, rowH);
      }
    }

    // Side buttress shadow planes for depth
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = pal.shade;
    ctx.fillRect(36, -32, 18, 64);
    ctx.fillRect(-24, -32, 3, 46);
    ctx.fillRect(21, -32, 3, 46);
    ctx.restore();
  }

  function drawBattlements(ctx, pal, hpRatio, enemy) {
    var breached = hpRatio <= 1 / 3;
    var fractured = hpRatio <= 2 / 3;
    var bSide = enemy ? -1 : 1;

    // Corbel shadow band under central parapet
    ctx.fillStyle = pal.shade;
    ctx.fillRect(-22, -14, 44, 2.5);

    // Central merlons
    var centralXs = [-20, -10, 0, 10];
    for (var i = 0; i < centralXs.length; i += 1) {
      var mx = centralXs[i];
      if (breached && ((bSide < 0 && mx <= 0 && mx >= -12) || (bSide > 0 && mx >= -10 && mx <= 2))) {
        continue;
      }
      var chip = fractured && i === 1 ? 2 : 0;
      ctx.fillStyle = pal.midShade;
      ctx.fillRect(mx, -19 + chip, 7, 6 - chip);
      ctx.fillStyle = pal.stoneLit;
      ctx.fillRect(mx, -19 + chip, 5, 5 - chip);
      ctx.fillStyle = pal.light;
      ctx.fillRect(mx, -19 + chip, 7, 1.2);
      ctx.fillStyle = pal.shade;
      ctx.fillRect(mx + 5.5, -19 + chip, 1.5, 6 - chip);
    }

    // Flanking tower battlements
    var towerMerlons = [-44, -37, -30, 24, 31, 38];
    for (var j = 0; j < towerMerlons.length; j += 1) {
      var tx = towerMerlons[j];
      if (breached && ((bSide < 0 && tx === -30) || (bSide > 0 && tx === 31))) {
        continue;
      }
      ctx.fillStyle = pal.midShade;
      ctx.fillRect(tx, -36, 5.5, 5);
      ctx.fillStyle = pal.stoneLit;
      ctx.fillRect(tx, -36, 4, 4);
      ctx.fillStyle = pal.light;
      ctx.fillRect(tx, -36, 5.5, 1.1);
      ctx.fillStyle = pal.shade;
      ctx.fillRect(tx + 4, -36, 1.5, 5);
    }
  }

  function drawTiledRoofs(ctx, pal, seed, breached, enemy) {
    var centers = [-34, 34];
    var bSide = enemy ? -1 : 1;

    for (var c = 0; c < centers.length; c += 1) {
      var rx = centers[c];
      var isDamagedRoof = breached && ((bSide < 0 && rx < 0) || (bSide > 0 && rx > 0));

      ctx.save();
      // Left-lit / right-shaded cone
      ctx.beginPath();
      ctx.moveTo(rx - 13, -34);
      ctx.lineTo(rx, -51);
      ctx.lineTo(rx + 13, -34);
      ctx.closePath();
      ctx.fillStyle = pal.roof;
      ctx.fill();

      // Lit left half
      ctx.beginPath();
      ctx.moveTo(rx - 13, -34);
      ctx.lineTo(rx, -51);
      ctx.lineTo(rx, -34);
      ctx.closePath();
      ctx.fillStyle = pal.roofAlt;
      ctx.fill();

      // Tiled shingle rows
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(rx - 13, -34);
      ctx.lineTo(rx, -51);
      ctx.lineTo(rx + 13, -34);
      ctx.closePath();
      ctx.clip();

      for (var row = 1; row <= 4; row += 1) {
        var ry = -51 + row * 4.2;
        var hw = row * 3.1;
        ctx.strokeStyle = pal.deep;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rx - hw, ry);
        ctx.lineTo(rx + hw, ry);
        ctx.stroke();

        for (var sx = rx - hw + 1; sx < rx + hw - 1; sx += 3.2) {
          var th = hash(seed + c * 13, row * 17 + Math.round(sx));
          ctx.fillStyle = th > 0.5 ? pal.roofEdge : pal.roofAlt;
          ctx.globalAlpha = th > 0.5 ? 0.35 : 0.6;
          ctx.fillRect(sx, ry - 2.4, 2.2, 2);
        }
      }
      ctx.globalAlpha = 1;

      if (isDamagedRoof) {
        ctx.fillStyle = pal.deep;
        ctx.beginPath();
        ctx.moveTo(rx - 4, -42);
        ctx.lineTo(rx + 5, -45);
        ctx.lineTo(rx + 7, -36);
        ctx.lineTo(rx - 2, -37);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Roof outline
      ctx.strokeStyle = pal.light;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(rx - 13, -34);
      ctx.lineTo(rx, -51);
      ctx.lineTo(rx + 13, -34);
      ctx.stroke();

      // Finial tip
      ctx.fillStyle = pal.roofEdge;
      ctx.beginPath();
      ctx.arc(rx, -51.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPortcullis(ctx, pal) {
    // Stone arch surround
    ctx.save();
    ctx.fillStyle = pal.midShade;
    ctx.beginPath();
    ctx.moveTo(-14, 31);
    ctx.lineTo(-14, 15);
    ctx.arc(0, 15, 14, Math.PI, 0);
    ctx.lineTo(14, 31);
    ctx.closePath();
    ctx.fill();

    // Recessed dark gate opening
    ctx.fillStyle = '#110f15';
    ctx.beginPath();
    ctx.moveTo(-10.5, 31);
    ctx.lineTo(-10.5, 15);
    ctx.arc(0, 15, 10.5, Math.PI, 0);
    ctx.lineTo(10.5, 31);
    ctx.closePath();
    ctx.fill();

    // Inner arch bevel glow
    ctx.strokeStyle = pal.glow;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Portcullis iron bars + crossbars
    ctx.strokeStyle = '#b9a882';
    ctx.lineWidth = 1.25;
    for (var gx = -7; gx <= 7; gx += 3.5) {
      var topY = 15 - Math.sqrt(Math.max(0, 10.5 * 10.5 - gx * gx)) + 1.5;
      ctx.beginPath();
      ctx.moveTo(gx, topY);
      ctx.lineTo(gx, 28);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-10, 17);
    ctx.lineTo(10, 17);
    ctx.moveTo(-10, 23);
    ctx.lineTo(10, 23);
    ctx.stroke();

    // Outer arch rim
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 15, 13.5, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawSlitsAndEmblem(ctx, pal, now, enemy) {
    var pulse = 0.78 + 0.22 * Math.sin(now * 3.4 + (enemy ? 1.2 : 0));
    var slits = [
      [-37, -4, 2.5, 10],
      [-30, -4, 2.5, 10],
      [27.5, -4, 2.5, 10],
      [34.5, -4, 2.5, 10],
      [-35, -26, 2.2, 7],
      [32.8, -26, 2.2, 7]
    ];

    ctx.save();
    for (var i = 0; i < slits.length; i += 1) {
      var s = slits[i];
      // Stone recess
      ctx.fillStyle = pal.deep;
      ctx.fillRect(s[0] - 1, s[1] - 1, s[2] + 2, s[3] + 2);
      // Warm/violet glow
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 7 * pulse;
      ctx.fillStyle = pal.glow;
      ctx.fillRect(s[0], s[1], s[2], s[3]);
      ctx.shadowBlur = 0;
      ctx.fillStyle = pal.glowCore;
      ctx.globalAlpha = 0.75 * pulse;
      ctx.fillRect(s[0] + 0.5, s[1] + 1, s[2] - 1, s[3] - 2);
      ctx.globalAlpha = 1;
    }

    // Central keep crystal emblem (kept below y=-17 so clear of nameplate)
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = enemy ? 11 : 6;
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(4.5, -5);
    ctx.lineTo(0, 1);
    ctx.lineTo(-4.5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = pal.glowCore;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(2, -5);
    ctx.lineTo(0, -1);
    ctx.lineTo(-2, -5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBanners(ctx, pal, now, enemy) {
    // Placed on outer tower peaks and waving outward so center nameplate stays clear
    var specs = [
      { bx: -34, dir: -1, phase: 0 },
      { bx: 34, dir: 1, phase: 1.5 }
    ];
    var t = now * 3.1 + (enemy ? 0.9 : 0);

    ctx.save();
    for (var i = 0; i < specs.length; i += 1) {
      var sp = specs[i];
      var w1 = Math.sin(t + sp.phase) * 1.9;
      var w2 = Math.cos(t * 1.25 + sp.phase) * 2.4;

      // Pole
      ctx.strokeStyle = '#dbc99d';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sp.bx, -51);
      ctx.lineTo(sp.bx, -57);
      ctx.stroke();

      // Pennant waving outward (max x = ±52, min y = -57)
      ctx.fillStyle = pal.banner;
      ctx.beginPath();
      ctx.moveTo(sp.bx, -56.5);
      ctx.quadraticCurveTo(sp.bx + sp.dir * 9, -55 + w1, sp.bx + sp.dir * 18, -53 + w2);
      ctx.lineTo(sp.bx + sp.dir * 14, -49.5 + w2);
      ctx.quadraticCurveTo(sp.bx + sp.dir * 7, -50 + w1, sp.bx, -48.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = pal.bannerTrim;
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTorch(ctx, pal, tx, ty, now, phase) {
    var flicker = Math.sin(now * 14.5 + phase) * 0.8 + Math.cos(now * 23.0 + phase * 1.7) * 0.5;
    var h = 5.5 + flicker * 1.2;

    ctx.save();
    // Iron sconce
    ctx.fillStyle = pal.metal;
    ctx.fillRect(tx - 1.2, ty, 2.4, 4);

    // Glow halo
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 9 + flicker * 2;
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.moveTo(tx - 2.3, ty);
    ctx.quadraticCurveTo(tx + flicker * 0.6, ty - h, tx + 2.3, ty);
    ctx.closePath();
    ctx.fill();

    // Bright core
    ctx.shadowBlur = 0;
    ctx.fillStyle = pal.glowCore;
    ctx.beginPath();
    ctx.arc(tx + flicker * 0.25, ty - 1.8, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCannonDeckAndCannon(ctx, pal, x, y, enemy, aim) {
    // Timber & iron cannon platform
    ctx.save();
    ctx.fillStyle = pal.deck;
    ctx.fillRect(-50, 21, 100, 10);
    ctx.fillStyle = pal.deep;
    ctx.fillRect(-50, 29, 100, 2);
    ctx.fillStyle = pal.deckTrim;
    ctx.fillRect(-50, 21, 100, 1.4);
    for (var px = -46; px < 48; px += 8) {
      ctx.fillStyle = pal.deep;
      ctx.fillRect(px, 22, 1, 7);
    }

    if (enemy) {
      // Enemy cannon on the left flank pointing downfield (+y)
      ctx.save();
      ctx.translate(-28, 30);
      ctx.rotate(Math.PI / 2);
      drawBarrel(ctx, pal, 24);
      ctx.restore();
    } else {
      // Home cannon: barrel tip MUST be at exact EP.M
      var mx = (EP.M ? EP.M.x : x + 28) - x;
      var my = (EP.M ? EP.M.y : y + 10) - y;
      var ang = -Math.PI / 2;
      if (aim && Number.isFinite(aim.x) && Number.isFinite(aim.y)) {
        var dx = aim.x - (x + mx);
        var dy = aim.y - (y + my);
        if (Math.hypot(dx, dy) > 4) {
          ang = Math.atan2(dy, dx);
        }
      }

      // Swivel timber carriage beneath breech/trunnion
      var breechDist = 11;
      var cx = mx - Math.cos(ang) * breechDist;
      var cy = my - Math.sin(ang) * breechDist;
      ctx.fillStyle = '#7a5133';
      ctx.strokeStyle = '#382214';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Draw barrel ending at (0,0) in local space = exact (mx, my) = exact EP.M
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);
      drawBarrel(ctx, pal, 16);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBarrel(ctx, pal, len) {
    // Tip is at local (0, 0); breech extends to (-len, 0)
    ctx.fillStyle = pal.metal;
    ctx.strokeStyle = pal.metalRim;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-len, -4.4);
    ctx.lineTo(-2, -3.3);
    ctx.lineTo(0, -4.2);
    ctx.lineTo(0, 4.2);
    ctx.lineTo(-2, 3.3);
    ctx.lineTo(-len, 4.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cascabel breech knob
    ctx.fillStyle = pal.metal;
    ctx.beginPath();
    ctx.arc(-len - 2, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Reinforcing bands & metallic highlight
    ctx.fillStyle = pal.metalRim;
    ctx.fillRect(-len * 0.55, -3.8, 2, 7.6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(-len + 2, -2.1, len - 4, 1.4);

    // Muzzle bore at (0, 0)
    ctx.fillStyle = '#14151a';
    ctx.beginPath();
    ctx.arc(-0.5, 0, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawDamage(ctx, pal, hpRatio, now, seed, enemy) {
    if (hpRatio > 2 / 3) return;

    var fractured = hpRatio <= 2 / 3;
    var breached = hpRatio <= 1 / 3;
    var bSide = enemy ? -1 : 1;

    ctx.save();
    if (fractured) {
      // Wall fractures & scorch marks
      ctx.strokeStyle = pal.deep;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-36, -16);
      ctx.lineTo(-29, -6);
      ctx.lineTo(-34, 4);
      ctx.lineTo(-24, 14);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(31, -22);
      ctx.lineTo(26, -10);
      ctx.lineTo(33, 2);
      ctx.stroke();

      // Scorch smudges
      ctx.fillStyle = 'rgba(18, 13, 18, 0.52)';
      ctx.beginPath();
      ctx.arc(bSide * 30, 8, 6.5, 0, Math.PI * 2);
      ctx.arc(-bSide * 18, -6, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Light rubble at base
      for (var r = 0; r < 5; r += 1) {
        var rx = -44 + hash(seed, 90 + r) * 88;
        var ry = 30 + hash(seed, 110 + r) * 4;
        var rr = 2 + hash(seed, 130 + r) * 2.2;
        ctx.fillStyle = r % 2 === 0 ? pal.midShade : pal.stone;
        ctx.beginPath();
        ctx.arc(rx, ry, rr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Drifting smoke puffs
      for (var s = 0; s < 3; s += 1) {
        var age = (now * 0.48 + s * 0.33 + (enemy ? 0.2 : 0)) % 1;
        var sx = bSide * (24 + s * 5) + Math.sin(now * 1.8 + s * 2.1) * 4;
        var sy = 4 - age * 36;
        ctx.globalAlpha = (1 - age) * 0.55;
        ctx.fillStyle = '#332f38';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.5 + age * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (breached) {
      // Heavy rubble piles along base
      for (var k = 0; k < 10; k += 1) {
        var kx = -48 + hash(seed, 200 + k) * 96;
        var ky = 29 + hash(seed, 220 + k) * 5.5;
        var kw = 4 + hash(seed, 240 + k) * 4.5;
        var kh = 2.6 + hash(seed, 260 + k) * 2.5;
        ctx.fillStyle = k % 3 === 0 ? pal.light : (k % 2 === 0 ? pal.midShade : pal.shade);
        ctx.fillRect(kx - kw / 2, ky - kh / 2, kw, kh);
      }

      // Active fires in breach and on flanking wall
      var fireSpots = [
        [bSide * 2, -6, 1.0],
        [bSide * 31, 13, 0.85],
        [-bSide * 26, 20, 0.75]
      ];
      for (var f = 0; f < fireSpots.length; f += 1) {
        var fx = fireSpots[f][0];
        var fy = fireSpots[f][1];
        var fs = fireSpots[f][2];
        var flk = Math.sin(now * 13 + f * 2.3) * 1.6;

        ctx.shadowColor = '#ff6332';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#f87940';
        ctx.beginPath();
        ctx.moveTo(fx - 5 * fs, fy + 3);
        ctx.quadraticCurveTo(fx + flk, fy - 12 * fs, fx + 5 * fs, fy + 3);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffd66b';
        ctx.beginPath();
        ctx.moveTo(fx - 2.4 * fs, fy + 2);
        ctx.quadraticCurveTo(fx - flk * 0.5, fy - 6.5 * fs, fx + 2.4 * fs, fy + 2);
        ctx.closePath();
        ctx.fill();
      }

      // Darker rising breach smoke
      for (var bs = 0; bs < 4; bs += 1) {
        var bAge = (now * 0.6 + bs * 0.25) % 1;
        var bsx = bSide * 4 + Math.sin(now * 2.2 + bs * 1.7) * 5;
        var bsy = -8 - bAge * 34;
        ctx.globalAlpha = (1 - bAge) * 0.65;
        ctx.fillStyle = '#232026';
        ctx.beginPath();
        ctx.arc(bsx, bsy, 4.5 + bAge * 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function keep(ctx, x, y, enemy, hpRatio, now, aim) {
    var ratio = Number.isFinite(hpRatio) ? clamp(hpRatio, 0, 1) : 1;
    var t = Number.isFinite(now) ? now : 0;
    var isEnemy = !!enemy;
    var pal = palette(isEnemy);
    var seed = isEnemy ? 17 : 53;
    var breached = ratio <= 1 / 3;

    ctx.save();
    ctx.translate(x, y);

    drawContactShadow(ctx);
    drawMasonry(ctx, pal, seed, breached, isEnemy);

    // Keep outline
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 1.35;
    ctx.lineJoin = 'round';
    traceKeepPath(ctx, breached, isEnemy);
    ctx.stroke();

    drawBattlements(ctx, pal, ratio, isEnemy);
    drawTiledRoofs(ctx, pal, seed, breached, isEnemy);
    drawBanners(ctx, pal, t, isEnemy);
    drawPortcullis(ctx, pal);
    drawSlitsAndEmblem(ctx, pal, t, isEnemy);

    // Flickering torches flanking gate and outer bastions
    drawTorch(ctx, pal, -16, 13, t, 0.3);
    drawTorch(ctx, pal, 16, 13, t, 2.1);
    drawTorch(ctx, pal, -45, 5, t, 4.0);
    drawTorch(ctx, pal, 45, 5, t, 5.4);

    drawCannonDeckAndCannon(ctx, pal, x, y, isEnemy, aim);
    drawDamage(ctx, pal, ratio, t, seed, isEnemy);

    ctx.restore();
  }

  EP.keep = keep;
}());
