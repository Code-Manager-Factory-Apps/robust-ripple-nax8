(function () {
  'use strict';

  window.EP = window.EP || {};

  function bindAim(canvas, button, options) {
    options = options || {};
    var getView = options.getView;
    var canAim = options.canAim;
    var setAim = options.setAim;
    var fire = options.fire;
    var activeId = null;
    var captureNode = null;
    var fromButton = false;
    var enteredField = false;
    var aim = null;
    var latestClient = null;
    var raf = 0;
    var disposed = false;

    function allowed() {
      return !disposed && typeof canAim === 'function' && canAim();
    }

    function currentView() {
      return typeof getView === 'function' ? getView() : null;
    }

    function fieldPoint(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return null;
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
        inside: clientX >= rect.left && clientX <= rect.right &&
          clientY >= rect.top && clientY <= rect.bottom
      };
    }

    function solveAt(x, y) {
      var V = currentView();
      if (!V || typeof window.EP.solve !== 'function') return null;
      return window.EP.solve(V, {
        x: Math.max(0, Math.min(V.cw, x)),
        y: Math.max(0, Math.min(V.ch, y))
      });
    }

    function belowMinimum(A) {
      var V = currentView();
      return !A || A.power < 12 || !V || A.r * V.s < 40;
    }

    function publish(next) {
      aim = next;
      if (typeof setAim === 'function') setAim(next);
    }

    function centerAim() {
      var V = currentView();
      if (!V) return null;
      var M = window.EP.M || { x: 268, y: 570 };
      var point = window.EP.screen(V, M);
      return solveAt(point.x, point.y);
    }

    function releaseCapture() {
      var node = captureNode;
      var id = activeId;
      captureNode = null;
      if (node && id !== null && typeof node.releasePointerCapture === 'function') {
        try {
          if (!node.hasPointerCapture || node.hasPointerCapture(id)) {
            node.releasePointerCapture(id);
          }
        } catch (ignore) {
          // Capture may already have been released by the browser.
        }
      }
    }

    function stopFrame() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    function clearState(clearAim) {
      stopFrame();
      var oldId = activeId;
      activeId = null;
      fromButton = false;
      enteredField = false;
      latestClient = null;
      releaseCapture();
      if (clearAim) publish(null);
      return oldId;
    }

    function cancel() {
      clearState(true);
    }

    function processClient(clientX, clientY) {
      if (!allowed()) {
        cancel();
        return null;
      }
      var point = fieldPoint(clientX, clientY);
      if (!point) return null;
      if (point.inside) enteredField = true;
      if (fromButton && !enteredField) return null;
      var next = solveAt(point.x, point.y);
      if (next) publish(next);
      return next;
    }

    function queueClient(clientX, clientY) {
      latestClient = { x: clientX, y: clientY };
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        if (activeId === null || !latestClient) return;
        var point = latestClient;
        latestClient = null;
        processClient(point.x, point.y);
      });
    }

    function capture(node, id) {
      captureNode = node;
      try {
        if (node.setPointerCapture) node.setPointerCapture(id);
      } catch (ignore) {
        // Pointer capture can fail if the pointer has already ended.
      }
    }

    function onPointerDown(event, fromFireButton) {
      if (event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
      if (!allowed() || activeId !== null) return;
      event.preventDefault();
      activeId = event.pointerId;
      fromButton = !!fromFireButton;
      enteredField = false;
      latestClient = { x: event.clientX, y: event.clientY };
      capture(event.currentTarget, event.pointerId);
      if (fromButton) {
        publish(centerAim());
      } else {
        enteredField = true;
        processClient(event.clientX, event.clientY);
      }
    }

    function onPointerMove(event) {
      if (event.pointerId !== activeId) return;
      if (!allowed()) {
        cancel();
        return;
      }
      queueClient(event.clientX, event.clientY);
    }

    function onPointerUp(event) {
      if (event.pointerId !== activeId) return;
      event.preventDefault();
      var wasButton = fromButton;
      var entered = enteredField;
      var finalAim = null;
      if (allowed()) {
        var point = fieldPoint(event.clientX, event.clientY);
        if (point && point.inside) entered = true;
        if (!wasButton || entered) finalAim = processClient(event.clientX, event.clientY);
      }
      clearState(false);
      if (!finalAim) {
        publish(null);
        return;
      }
      // Do not fire a zero-distance tap or a reticle returned to the muzzle.
      if (belowMinimum(finalAim)) {
        publish(null);
        return;
      }
      publish(null);
      if (allowed()) fire(finalAim);
    }

    function onPointerCancel(event) {
      if (event.pointerId === activeId) cancel();
    }

    function onLostCapture(event) {
      if (event.pointerId === activeId) cancel();
    }

    function isEditable(target) {
      if (!target || !target.closest) return false;
      return !!target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]');
    }

    function onKeyDown(event) {
      if (event.defaultPrevented || event.isComposing || !allowed() || isEditable(event.target)) return;
      var key = event.key;
      if (event.repeat && !key.startsWith('Arrow')) return;
      if (key === 'Escape') {
        if (aim || activeId !== null) {
          event.preventDefault();
          cancel();
        }
        return;
      }
      if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'ArrowUp' &&
          key !== 'ArrowDown' && key !== ' ' && key !== 'Spacebar') return;
      if (activeId !== null) return;
      event.preventDefault();
      if (key === ' ' || key === 'Spacebar') {
        if (!aim) return;
        var shot = aim;
        publish(null);
        if (allowed() && !belowMinimum(shot)) fire(shot);
        return;
      }
      var V = currentView();
      if (!V) return;
      var base = aim ? window.EP.screen(V, aim) : window.EP.screen(V, window.EP.M);
      var dx = key === 'ArrowLeft' ? -10 : (key === 'ArrowRight' ? 10 : 0);
      var dy = key === 'ArrowUp' ? -10 : (key === 'ArrowDown' ? 10 : 0);
      publish(solveAt(base.x + dx, base.y + dy));
    }

    function onResize() {
      if (activeId !== null && fromButton && !enteredField) {
        publish(centerAim());
      } else if (activeId !== null && latestClient) {
        queueClient(latestClient.x, latestClient.y);
      } else if (aim) {
        var V = currentView();
        if (V) {
          var point = window.EP.screen(V, aim);
          publish(solveAt(point.x, point.y));
        }
      }
    }

    function onBlur() {
      cancel();
    }

    canvas.addEventListener('pointerdown', function (event) { onPointerDown(event, false); });
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('lostpointercapture', onLostCapture);
    if (button) {
      button.addEventListener('pointerdown', function (event) { onPointerDown(event, true); });
      button.addEventListener('pointermove', onPointerMove);
      button.addEventListener('pointerup', onPointerUp);
      button.addEventListener('pointercancel', onPointerCancel);
      button.addEventListener('lostpointercapture', onLostCapture);
      button.addEventListener('click', function (event) { event.preventDefault(); });
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) cancel();
    });

    return {
      tick: function () {
        if (!allowed() && (activeId !== null || aim)) cancel();
      },
      cancel: cancel
    };
  }

  window.EP.bindAim = bindAim;
}());
