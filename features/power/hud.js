(function () {
  'use strict';

  window.EP = window.EP || {};

  var GAUGE_TICKS = [25, 50, 75, 100];
  var ARC_STEPS = 22;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(c1, c2, t) {
    var u = clamp(t, 0, 1);
    var r = Math.round(lerp(c1[0], c2[0], u));
    var g = Math.round(lerp(c1[1], c2[1], u));
    var b = Math.round(lerp(c1[2], c2[2], u));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  // Color ramp: amber -> orange -> red above 85%.
  function powerColors(pct) {
    var p = clamp(pct, 0, 100);
    var amber = [248, 198, 76];
    var orange = [238, 122, 44];
    var red = [232, 54, 46];

    if (p <= 55) {
      return {
        top: lerpColor(amber, orange, (p / 55) * 0.45),
        bottom: '#b86c22',
        glow: 'rgba(255, 196, 82, 0.72)'
      };
    }
    if (p <= 85) {
      var midT = (p - 55) / 30;
      return {
        top: lerpColor(amber, orange, 0.45 + midT * 0.55),
        bottom: lerpColor([184, 108, 34], [176, 68, 28], midT),
        glow: 'rgba(245, 134, 54, 0.8)'
      };
    }
    var hotT = (p - 85) / 15;
    return {
      top: lerpColor(orange, red, hotT),
      bottom: lerpColor([176, 68, 28], [148, 28, 28], hotT),
      glow: 'rgba(240, 68, 52, 0.92)'
    };
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function overlapArea(a, b) {
    var ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
    var oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    return ox * oy;
  }

  function drawTrajectory(ctx, V, A) {
    if (!ctx || !A) return;

    ctx.save();
    ctx.translate(V.ox, V.oy);
    ctx.scale(V.s, V.s);

    // Translucent ground ellipse at the landing point.
    ctx.beginPath();
    ctx.ellipse(A.x, A.y, 21, 10.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 198, 86, 0.16)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255, 222, 132, 0.72)';
    ctx.stroke();

    // Contrasting dotted projected sample curve including endpoint.
    if (A.T > 0 && window.EP && typeof window.EP.sample === 'function') {
      ctx.beginPath();
      for (var i = 0; i <= ARC_STEPS; i += 1) {
        var t = (A.T * i) / ARC_STEPS;
        var pt = window.EP.sample(A, t);
        var py = pt.y - 0.55 * pt.z;
        if (i === 0) {
          ctx.moveTo(pt.x, py);
        } else {
          ctx.lineTo(pt.x, py);
        }
      }

      ctx.lineCap = 'round';
      ctx.setLineDash([1.5, 6.5]);

      ctx.lineWidth = 4.2;
      ctx.strokeStyle = 'rgba(16, 12, 18, 0.75)';
      ctx.stroke();

      ctx.lineWidth = 2.1;
      ctx.strokeStyle = 'rgba(255, 232, 168, 0.94)';
      ctx.stroke();

      ctx.setLineDash([]);
    }

    // Endpoint marker on the ground plane.
    ctx.beginPath();
    ctx.arc(A.x, A.y, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 12, 18, 0.85)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(A.x, A.y, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe69e';
    ctx.fill();

    ctx.restore();
  }

  function createEl(tag, className, id) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (id) el.id = id;
    return el;
  }

  function mountHud(field) {
    if (!field) {
      return function () {};
    }

    var aimtag = field.querySelector('#aimtag');

    // Build #powerGauge
    var powerGauge = createEl('div', 'power-gauge', 'powerGauge');
    powerGauge.setAttribute('role', 'progressbar');
    powerGauge.setAttribute('aria-valuemin', '0');
    powerGauge.setAttribute('aria-valuemax', '100');
    powerGauge.setAttribute('aria-valuenow', '0');
    powerGauge.setAttribute('aria-hidden', 'true');

    var powerLabel = createEl('div', 'power-label', 'powerLabel');
    powerLabel.textContent = 'POWER 0%';

    var clip = createEl('div', 'power-clip');
    var powerFill = createEl('div', 'power-fill', 'powerFill');
    var mask = createEl('div', 'power-mask');
    clip.appendChild(powerFill);
    clip.appendChild(mask);

    var powerMarker = createEl('div', 'power-marker', 'powerMarker');

    powerGauge.appendChild(powerLabel);
    powerGauge.appendChild(clip);
    for (var i = 0; i < GAUGE_TICKS.length; i += 1) {
      var tick = createEl('span', 'tick');
      tick.style.bottom = GAUGE_TICKS[i] + '%';
      tick.setAttribute('data-pct', String(GAUGE_TICKS[i]));
      powerGauge.appendChild(tick);
    }
    powerGauge.appendChild(powerMarker);
    field.appendChild(powerGauge);

    // Build #reticle (40 CSS px amber luminous ring, 4 ticks, center dot)
    var reticle = createEl('div', 'reticle hidden', 'reticle');
    reticle.setAttribute('aria-hidden', 'true');
    reticle.appendChild(createEl('span', 'reticle-tick reticle-top'));
    reticle.appendChild(createEl('span', 'reticle-tick reticle-right'));
    reticle.appendChild(createEl('span', 'reticle-tick reticle-bottom'));
    reticle.appendChild(createEl('span', 'reticle-tick reticle-left'));
    reticle.appendChild(createEl('span', 'reticle-dot'));
    field.appendChild(reticle);

    var wasAiming = false;
    var displayPower = 0;

    function positionAimTag(V, sx, sy) {
      if (!aimtag || !V) return;

      var cw = V.cw || field.clientWidth || 360;
      var ch = V.ch || field.clientHeight || 480;
      var tagW = aimtag.offsetWidth || 148;
      var tagH = aimtag.offsetHeight || 24;
      var pad = 8;

      var gaugeH = clamp(ch * 0.45, 150, 320);
      var gaugeTop = (ch - gaugeH) * 0.5;
      var gaugeBox = { x: 4, y: Math.max(0, gaugeTop - 28), w: 94, h: gaugeH + 34 };
      var pointerBox = { x: sx - 36, y: sy - 36, w: 72, h: 72 };

      var enemyTL = window.EP.screen(V, { x: 175, y: 34 });
      var enemyBR = window.EP.screen(V, { x: 305, y: 150 });
      var enemyFort = {
        x: enemyTL.x,
        y: enemyTL.y,
        w: Math.max(10, enemyBR.x - enemyTL.x),
        h: Math.max(10, enemyBR.y - enemyTL.y)
      };

      var homeTL = window.EP.screen(V, { x: 175, y: 495 });
      var homeBR = window.EP.screen(V, { x: 305, y: 615 });
      var homeFort = {
        x: homeTL.x,
        y: homeTL.y,
        w: Math.max(10, homeBR.x - homeTL.x),
        h: Math.max(10, homeBR.y - homeTL.y)
      };

      var candidates = [
        { x: Math.max(pad, cw - tagW - pad), y: Math.max(pad, ch - tagH - pad) },
        { x: Math.max(pad, cw - tagW - pad), y: pad },
        { x: pad, y: pad },
        { x: pad, y: Math.max(pad, ch - tagH - pad) }
      ];

      var best = candidates[0];
      var bestScore = Infinity;

      for (var c = 0; c < candidates.length; c += 1) {
        var box = { x: candidates[c].x, y: candidates[c].y, w: tagW, h: tagH };
        var score = c * 0.5;
        if (rectsOverlap(box, pointerBox)) score += overlapArea(box, pointerBox) + 2000;
        if (rectsOverlap(box, gaugeBox)) score += overlapArea(box, gaugeBox) + 2000;
        if (rectsOverlap(box, enemyFort)) score += overlapArea(box, enemyFort) + 1200;
        if (rectsOverlap(box, homeFort)) score += overlapArea(box, homeFort) + 1200;
        if (score < bestScore) {
          bestScore = score;
          best = candidates[c];
        }
      }

      aimtag.style.left = Math.round(best.x) + 'px';
      aimtag.style.top = Math.round(best.y) + 'px';
      aimtag.style.right = 'auto';
      aimtag.style.bottom = 'auto';
    }

    return function render(ctx, V, A, dt) {
      if (!A) {
        wasAiming = false;
        reticle.classList.add('hidden');
        if (aimtag) aimtag.classList.add('hidden');
        powerGauge.classList.remove('is-active');
        powerGauge.setAttribute('aria-hidden', 'true');
        return;
      }

      drawTrajectory(ctx, V, A);

      var targetPower = clamp(Number.isFinite(A.power) ? A.power : 0, 0, 100);
      var safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;

      if (!wasAiming) {
        displayPower = targetPower;
        wasAiming = true;
      } else {
        var alpha = safeDt > 0 ? 1 - Math.exp(-18 * safeDt) : 1;
        displayPower += (targetPower - displayPower) * alpha;
      }

      var roundedPower = Math.round(targetPower);
      var colors = powerColors(displayPower);

      powerGauge.classList.add('is-active');
      powerGauge.setAttribute('aria-hidden', 'false');
      powerGauge.setAttribute('aria-valuenow', String(roundedPower));
      powerLabel.textContent = 'POWER ' + roundedPower + '%';

      var pctStr = displayPower.toFixed(2) + '%';
      powerFill.style.height = pctStr;
      powerFill.style.background = 'linear-gradient(to top, ' + colors.bottom + ', ' + colors.top + ')';
      powerFill.style.boxShadow = '0 0 12px ' + colors.glow;
      powerMarker.style.bottom = pctStr;
      powerMarker.style.boxShadow = '0 0 9px ' + colors.glow;

      var screenPt = window.EP.screen(V, A);
      reticle.classList.remove('hidden');
      reticle.style.left = screenPt.x + 'px';
      reticle.style.top = screenPt.y + 'px';

      if (aimtag) {
        var peak = A.T > 0 && typeof window.EP.sample === 'function'
          ? window.EP.sample(A, A.T * 0.5).z
          : 0;
        aimtag.textContent = 'D ' + Math.round(A.r) + ' · H ' + Math.round(peak) + ' · ' + roundedPower + '%';
        aimtag.classList.remove('hidden');
        positionAimTag(V, screenPt.x, screenPt.y);
      }
    };
  }

  EP.mountHud = mountHud;
}());
