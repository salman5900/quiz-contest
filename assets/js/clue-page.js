(function () {
  'use strict';

  var prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function hydrateConfig() {
    var cfg = window.BETTER_CONNECT_CONFIG;
    if (!cfg) return;

    var assetBase = document.body.getAttribute('data-asset-base') || '.';
    var clueId = document.body.getAttribute('data-clue');

    var siteLink = document.querySelector('[data-link="website"]');
    if (siteLink && cfg.websiteUrl) {
      siteLink.href = cfg.websiteUrl;
      var siteLabel = siteLink.querySelector('[data-link-label]');
      if (siteLabel && cfg.websiteLabel) {
        siteLabel.textContent = cfg.websiteLabel;
      }
    }

    var igLink = document.querySelector('[data-link="instagram"]');
    if (igLink && cfg.instagramUrl) {
      igLink.href = cfg.instagramUrl;
      var igLabel = igLink.querySelector('[data-link-label]');
      if (igLabel && cfg.instagramLabel) {
        igLabel.textContent = cfg.instagramLabel;
      }
    }

    if (clueId && cfg.clues && cfg.clues[clueId]) {
      var clueData = cfg.clues[clueId];
      var clueImg = document.getElementById('clue-image');
      if (clueImg && clueData.image) {
        clueImg.src = assetBase + '/assets/clues/' + clueData.image;
        if (clueData.alt) {
          clueImg.alt = clueData.alt;
        }
      }
    }
  }

  function initWelcomeCurtain() {
    var root = document.documentElement;
    var curtain = document.getElementById('welcome-curtain');

    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch (_) {
      window.scrollTo(0, 0);
    }

    if (!curtain || prefersReducedMotion) {
      if (curtain) curtain.hidden = true;
      root.classList.add('page-revealed');
      return;
    }

    var timers = [];
    var splitStarted = false;

    function clearAllTimers() {
      for (var i = 0; i < timers.length; i++) {
        window.clearTimeout(timers[i]);
      }
      timers = [];
    }

    function startSplit() {
      if (splitStarted) return;
      splitStarted = true;
      clearAllTimers();

      curtain.classList.add('is-entered', 'is-splitting');
      timers.push(
        window.setTimeout(function () {
          root.classList.add('page-revealed');
        }, 110)
      );
      timers.push(
        window.setTimeout(function () {
          curtain.hidden = true;
          curtain.classList.add('is-done');
        }, 720)
      );
    }

    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        curtain.classList.add('is-entered');
        timers.push(window.setTimeout(startSplit, 860));
      });
    });

    curtain.addEventListener('click', startSplit);
    document.addEventListener('keydown', function onCurtainKey(event) {
      if (splitStarted) {
        document.removeEventListener('keydown', onCurtainKey);
        return;
      }
      if (event.key === 'Escape' || event.key === ' ' || event.key === 'Enter') {
        startSplit();
        document.removeEventListener('keydown', onCurtainKey);
      }
    });
  }

  function initLightbox() {
    var trigger = document.getElementById('clue-trigger');
    var clueImg = document.getElementById('clue-image');
    var lightbox = document.getElementById('lightbox');
    var stage = document.getElementById('lightbox-stage');
    var lbImg = document.getElementById('lightbox-image');
    var closeBtn = document.getElementById('lightbox-close');
    var zoomOutBtn = document.getElementById('zoom-out');
    var zoomInBtn = document.getElementById('zoom-in');
    var zoomResetBtn = document.getElementById('zoom-reset');

    if (!trigger || !clueImg || !lightbox || !stage || !lbImg) return;

    var MIN_SCALE = 1;
    var MAX_SCALE = 4;
    var scale = 1;
    var tx = 0;
    var ty = 0;
    var isOpen = false;
    var closeTimer = null;
    var savedHtmlOverflow = '';
    var savedBodyOverflow = '';

    // Drag / pinch interaction state
    var pointerDragging = false;
    var didDragMove = false;
    var dragStartX = 0;
    var dragStartY = 0;
    var dragStartTx = 0;
    var dragStartTy = 0;

    var pinching = false;
    var pinchStartDist = 0;
    var pinchStartScale = 1;
    var pinchStartTx = 0;
    var pinchStartTy = 0;
    var pinchCenterOffsetX = 0;
    var pinchCenterOffsetY = 0;

    var lastTapTime = 0;
    var lastTapX = 0;
    var lastTapY = 0;

    function clamp(val, min, max) {
      return Math.max(min, Math.min(max, val));
    }

    function getMaxPan(targetScale) {
      var baseW = lbImg.offsetWidth || 0;
      var baseH = lbImg.offsetHeight || 0;
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var maxX = Math.max(0, (baseW * targetScale - vw * 0.92) / 2);
      var maxY = Math.max(0, (baseH * targetScale - vh * 0.80) / 2);
      return { x: maxX, y: maxY };
    }

    function applyTransform(smooth) {
      if (scale <= 1.001) {
        scale = 1;
        tx = 0;
        ty = 0;
      } else {
        var bounds = getMaxPan(scale);
        tx = clamp(tx, -bounds.x, bounds.x);
        ty = clamp(ty, -bounds.y, bounds.y);
      }

      if (smooth && !prefersReducedMotion) {
        lbImg.classList.add('is-smooth');
      } else {
        lbImg.classList.remove('is-smooth');
      }

      lbImg.classList.toggle('is-zoomed', scale > 1);
      lbImg.style.transform =
        'translate3d(' + tx.toFixed(2) + 'px, ' + ty.toFixed(2) + 'px, 0) scale(' + scale.toFixed(4) + ')';

      updateHud();
    }

    function updateHud() {
      var pct = Math.round(scale * 100);
      if (zoomResetBtn) {
        zoomResetBtn.textContent = pct + '%';
        zoomResetBtn.classList.toggle('is-active', scale > 1);
      }
      if (zoomOutBtn) zoomOutBtn.disabled = scale <= MIN_SCALE + 0.01;
      if (zoomInBtn) zoomInBtn.disabled = scale >= MAX_SCALE - 0.01;
    }

    function zoomToPoint(nextScale, clientX, clientY, smooth) {
      var clampedScale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
      if (clampedScale === 1) {
        scale = 1;
        tx = 0;
        ty = 0;
        applyTransform(smooth);
        return;
      }

      var rect = stage.getBoundingClientRect();
      var cx = clientX !== undefined ? clientX - (rect.left + rect.width / 2) : 0;
      var cy = clientY !== undefined ? clientY - (rect.top + rect.height / 2) : 0;
      var ratio = clampedScale / scale;

      tx = cx - (cx - tx) * ratio;
      ty = cy - (cy - ty) * ratio;
      scale = clampedScale;
      applyTransform(smooth);
    }

    function computeOriginOffset() {
      if (prefersReducedMotion) {
        return { x: 0, y: 0 };
      }
      var rect = trigger.getBoundingClientRect();
      var maxShiftX = window.innerWidth * 0.28;
      var maxShiftY = window.innerHeight * 0.28;
      var rawX = rect.left + rect.width / 2 - window.innerWidth / 2;
      var rawY = rect.top + rect.height / 2 - window.innerHeight / 2;
      return {
        x: clamp(rawX * 0.65, -maxShiftX, maxShiftX),
        y: clamp(rawY * 0.65, -maxShiftY, maxShiftY)
      };
    }

    function openLightbox() {
      if (isOpen) return;
      if (closeTimer) {
        window.clearTimeout(closeTimer);
        closeTimer = null;
      }

      isOpen = true;
      scale = 1;
      tx = 0;
      ty = 0;

      lbImg.src = clueImg.currentSrc || clueImg.src;
      lbImg.alt = clueImg.alt || 'Clue preview';
      applyTransform(false);

      var offset = computeOriginOffset();
      stage.style.setProperty('--origin-x', offset.x.toFixed(1) + 'px');
      stage.style.setProperty('--origin-y', offset.y.toFixed(1) + 'px');

      savedHtmlOverflow = document.documentElement.style.overflow;
      savedBodyOverflow = document.body.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';

      trigger.classList.add('is-dimmed');
      lightbox.classList.remove('is-closing', 'is-open');
      lightbox.hidden = false;

      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          lightbox.classList.add('is-open');
          if (closeBtn) closeBtn.focus();
        });
      });
    }

    function finishClose() {
      lightbox.hidden = true;
      lightbox.classList.remove('is-open', 'is-closing');
      document.documentElement.style.overflow = savedHtmlOverflow;
      document.body.style.overflow = savedBodyOverflow;
      trigger.classList.remove('is-dimmed');
      scale = 1;
      tx = 0;
      ty = 0;
      applyTransform(false);
      isOpen = false;
      trigger.focus();
    }

    function closeLightbox() {
      if (!isOpen) return;
      var offset = computeOriginOffset();
      stage.style.setProperty('--origin-x', offset.x.toFixed(1) + 'px');
      stage.style.setProperty('--origin-y', offset.y.toFixed(1) + 'px');

      lightbox.classList.remove('is-open');
      lightbox.classList.add('is-closing');

      var exitDuration = prefersReducedMotion ? 150 : 250;
      closeTimer = window.setTimeout(finishClose, exitDuration);
    }

    trigger.addEventListener('click', openLightbox);
    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);

    if (zoomInBtn) {
      zoomInBtn.addEventListener('click', function () {
        zoomToPoint(scale + 0.5, undefined, undefined, true);
      });
    }

    if (zoomOutBtn) {
      zoomOutBtn.addEventListener('click', function () {
        zoomToPoint(scale - 0.5, undefined, undefined, true);
      });
    }

    if (zoomResetBtn) {
      zoomResetBtn.addEventListener('click', function () {
        zoomToPoint(1, undefined, undefined, true);
      });
    }

    // Double-click desktop zoom toggle
    lbImg.addEventListener('dblclick', function (event) {
      event.preventDefault();
      var next = scale > 1.05 ? 1 : 2.5;
      zoomToPoint(next, event.clientX, event.clientY, true);
    });

    // Mouse drag pan + click-outside backdrop close
    stage.addEventListener('mousedown', function (event) {
      if (!isOpen || event.button !== 0) return;
      if (event.target === lbImg && scale > 1) {
        pointerDragging = true;
        didDragMove = false;
        dragStartX = event.clientX;
        dragStartY = event.clientY;
        dragStartTx = tx;
        dragStartTy = ty;
        lbImg.classList.add('is-dragging');
        lbImg.classList.remove('is-smooth');
        event.preventDefault();
      }
    });

    window.addEventListener('mousemove', function (event) {
      if (!pointerDragging) return;
      var dx = event.clientX - dragStartX;
      var dy = event.clientY - dragStartY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        didDragMove = true;
      }
      tx = dragStartTx + dx;
      ty = dragStartTy + dy;
      applyTransform(false);
    });

    window.addEventListener('mouseup', function () {
      if (!pointerDragging) return;
      pointerDragging = false;
      lbImg.classList.remove('is-dragging');
      window.setTimeout(function () {
        didDragMove = false;
      }, 40);
    });

    stage.addEventListener('click', function (event) {
      if (!isOpen || didDragMove) return;
      if (event.target === stage) {
        closeLightbox();
      }
    });

    // Mouse wheel zoom
    stage.addEventListener(
      'wheel',
      function (event) {
        if (!isOpen) return;
        event.preventDefault();
        var delta = event.deltaY < 0 ? 0.35 : -0.35;
        zoomToPoint(scale + delta, event.clientX, event.clientY, false);
      },
      { passive: false }
    );

    // Touch pinch-to-zoom, 1-finger pan, and double-tap zoom toggle
    function touchDistance(t1, t2) {
      var dx = t2.clientX - t1.clientX;
      var dy = t2.clientY - t1.clientY;
      return Math.sqrt(dx * dx + dy * dy);
    }

    stage.addEventListener(
      'touchstart',
      function (event) {
        if (!isOpen) return;
        if (event.touches.length === 2) {
          pinching = true;
          pointerDragging = false;
          pinchStartDist = touchDistance(event.touches[0], event.touches[1]);
          pinchStartScale = scale;
          pinchStartTx = tx;
          pinchStartTy = ty;
          var rect = stage.getBoundingClientRect();
          var midX = (event.touches[0].clientX + event.touches[1].clientX) / 2;
          var midY = (event.touches[0].clientY + event.touches[1].clientY) / 2;
          pinchCenterOffsetX = midX - (rect.left + rect.width / 2);
          pinchCenterOffsetY = midY - (rect.top + rect.height / 2);
          lbImg.classList.remove('is-smooth');
          event.preventDefault();
        } else if (event.touches.length === 1) {
          var t = event.touches[0];
          didDragMove = false;
          if (scale > 1 && event.target === lbImg) {
            pointerDragging = true;
            dragStartX = t.clientX;
            dragStartY = t.clientY;
            dragStartTx = tx;
            dragStartTy = ty;
            lbImg.classList.remove('is-smooth');
          }
        }
      },
      { passive: false }
    );

    stage.addEventListener(
      'touchmove',
      function (event) {
        if (!isOpen) return;
        if (pinching && event.touches.length === 2) {
          event.preventDefault();
          var dist = touchDistance(event.touches[0], event.touches[1]);
          if (pinchStartDist > 0) {
            var nextScale = clamp(pinchStartScale * (dist / pinchStartDist), MIN_SCALE, MAX_SCALE);
            var ratio = nextScale / pinchStartScale;
            scale = nextScale;
            tx = pinchCenterOffsetX - (pinchCenterOffsetX - pinchStartTx) * ratio;
            ty = pinchCenterOffsetY - (pinchCenterOffsetY - pinchStartTy) * ratio;
            applyTransform(false);
          }
        } else if (pointerDragging && event.touches.length === 1) {
          event.preventDefault();
          var t = event.touches[0];
          var dx = t.clientX - dragStartX;
          var dy = t.clientY - dragStartY;
          if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
            didDragMove = true;
          }
          tx = dragStartTx + dx;
          ty = dragStartTy + dy;
          applyTransform(false);
        }
      },
      { passive: false }
    );

    stage.addEventListener('touchend', function (event) {
      if (!isOpen) return;
      if (pinching && event.touches.length < 2) {
        pinching = false;
      }
      if (event.touches.length === 0) {
        pointerDragging = false;
        if (!didDragMove && event.target === lbImg && event.changedTouches.length === 1) {
          var now = Date.now();
          var touch = event.changedTouches[0];
          var dt = now - lastTapTime;
          var distTap = Math.hypot(touch.clientX - lastTapX, touch.clientY - lastTapY);
          if (dt > 0 && dt < 280 && distTap < 36) {
            event.preventDefault();
            var next = scale > 1.05 ? 1 : 2.5;
            zoomToPoint(next, touch.clientX, touch.clientY, true);
            lastTapTime = 0;
          } else {
            lastTapTime = now;
            lastTapX = touch.clientX;
            lastTapY = touch.clientY;
          }
        }
      }
    });

    // Global keyboard shortcuts while lightbox is open
    document.addEventListener('keydown', function (event) {
      if (!isOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeLightbox();
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoomToPoint(scale + 0.5, undefined, undefined, true);
      } else if (event.key === '-') {
        event.preventDefault();
        zoomToPoint(scale - 0.5, undefined, undefined, true);
      } else if (event.key === '0') {
        event.preventDefault();
        zoomToPoint(1, undefined, undefined, true);
      }
    });

    // Re-clamp pan bounds on viewport resize/orientation change
    window.addEventListener('resize', function () {
      if (isOpen && scale > 1) {
        applyTransform(false);
      }
    });
  }

  hydrateConfig();
  initWelcomeCurtain();
  initLightbox();
})();
