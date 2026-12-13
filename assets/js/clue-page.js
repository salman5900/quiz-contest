(function () {
  'use strict';

  var prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ========================================================================
     Copy-to-Clipboard Controller
     ======================================================================== */

  var COPY_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>' +
    '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>' +
    '</svg>';

  var CHECK_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polyline points="20 6 9 17 4 12"></polyline>' +
    '</svg>';

  function fallbackCopyText(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand('copy');
    } finally {
      document.body.removeChild(ta);
    }
  }

  function setupCopyCard(nextKey) {
    var codeEl = document.getElementById('key-code');
    var copyBtn = document.getElementById('key-copy-btn');
    var statusEl = document.getElementById('key-copy-status');
    if (!codeEl || !copyBtn || !nextKey) return;

    codeEl.textContent = nextKey;
    copyBtn.disabled = false;

    if (copyBtn.dataset.bound === 'true') {
      copyBtn.dataset.copyValue = nextKey;
      return;
    }

    copyBtn.dataset.bound = 'true';
    copyBtn.dataset.copyValue = nextKey;
    var resetTimer = null;

    function showCopiedFeedback() {
      copyBtn.classList.add('is-copied');
      copyBtn.innerHTML = CHECK_ICON_SVG + '<span>Copied Access Key</span>';
      if (statusEl) {
        statusEl.textContent = 'Access key copied to clipboard.';
      }
      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(function () {
        copyBtn.classList.remove('is-copied');
        copyBtn.innerHTML = COPY_ICON_SVG + '<span>Copy Access Key</span>';
        if (statusEl) {
          statusEl.textContent = '';
        }
      }, 2200);
    }

    copyBtn.addEventListener('click', function () {
      var val = copyBtn.dataset.copyValue || '';
      if (!val) return;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(val).then(showCopiedFeedback, function () {
          fallbackCopyText(val);
          showCopiedFeedback();
        });
      } else {
        fallbackCopyText(val);
        showCopiedFeedback();
      }
    });
  }

  function initBrowserTip() {
    var tip = document.getElementById('browser-tip');
    var tipText = document.getElementById('browser-tip-text');
    var tipClose = document.getElementById('browser-tip-close');
    if (!tip) return;

    var auth = window.BetterConnectAuth;
    if (auth && !auth.isStorageAvailable() && tipText) {
      tip.classList.add('is-warning');
      tipText.textContent =
        'Private/Incognito mode detected: open this QR link in your main Chrome or Safari browser so your keys persist across clues.';
    }

    if (tipClose) {
      tipClose.addEventListener('click', function () {
        tip.hidden = true;
      });
    }
  }

  /* ========================================================================
     Better Connect Confetti Celebration (Clue 5)
     ======================================================================== */

  function launchConfetti() {
    if (prefersReducedMotion || typeof document === 'undefined') return;

    var existing = document.querySelector('.confetti-canvas');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }

    var canvas = document.createElement('canvas');
    canvas.className = 'confetti-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var width = window.innerWidth;
    var height = window.innerHeight;

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener('resize', resize);

    var COLORS = ['#FE5E01', '#FF8533', '#141414', '#FFD166', '#FFFFFF'];
    var particles = [];

    function spawnBurst(originX, originY, angleDeg, spreadDeg, count, speedMin, speedMax) {
      for (var i = 0; i < count; i++) {
        var angle = ((angleDeg + (Math.random() - 0.5) * spreadDeg) * Math.PI) / 180;
        var speed = speedMin + Math.random() * (speedMax - speedMin);
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          w: 7 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.24,
          wobble: Math.random() * Math.PI * 2,
          vWobble: 0.08 + Math.random() * 0.08,
          alpha: 1,
          circle: Math.random() < 0.22
        });
      }
    }

    spawnBurst(width * 0.12, height * 0.72, -62, 42, 42, 9, 17);
    spawnBurst(width * 0.88, height * 0.72, -118, 42, 42, 9, 17);

    var topBurstTimer = window.setTimeout(function () {
      spawnBurst(width * 0.5, height * 0.18, 90, 150, 56, 4, 12);
    }, 280);

    var startTime = Date.now();
    var MAX_DURATION = 3600;

    function tick() {
      var elapsed = Date.now() - startTime;
      ctx.clearRect(0, 0, width, height);

      var fadeStart = 2400;
      var activeCount = 0;

      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.34;
        p.wobble += p.vWobble;
        p.x += p.vx + Math.sin(p.wobble) * 0.8;
        p.y += p.vy;
        p.rot += p.vRot;

        if (elapsed > fadeStart) {
          p.alpha = Math.max(0, 1 - (elapsed - fadeStart) / (MAX_DURATION - fadeStart));
        }

        if (p.alpha > 0.02 && p.y < height + 40) {
          activeCount++;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          if (p.circle) {
            ctx.beginPath();
            ctx.arc(0, 0, p.w * 0.42, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          }
          ctx.restore();
        }
      }

      if (elapsed < MAX_DURATION && (activeCount > 0 || elapsed < 500)) {
        window.requestAnimationFrame(tick);
      } else {
        window.clearTimeout(topBurstTimer);
        window.removeEventListener('resize', resize);
        if (canvas.parentNode) {
          canvas.parentNode.removeChild(canvas);
        }
      }
    }

    window.requestAnimationFrame(tick);
  }

  /* ========================================================================
     Config Hydration & Device-Bound Passkey Gate Controller
     ======================================================================== */

  function hydrateConfig() {
    var cfg = window.BETTER_CONNECT_CONFIG;
    if (!cfg) return null;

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

    if (!clueId || !cfg.clues || !cfg.clues[clueId]) return null;
    var clueData = cfg.clues[clueId];

    if (!clueData.locked) {
      var clueImg = document.getElementById('clue-image');
      if (clueImg && clueData.image) {
        clueImg.src = assetBase + '/assets/clues/' + clueData.image;
        if (clueData.alt) {
          clueImg.alt = clueData.alt;
        }
      }

      initBrowserTip();

      var auth = window.BetterConnectAuth;
      if (auth && clueData.nextClueNumber) {
        auth.generateClueKey(clueData.nextClueNumber).then(function (dynamicKey) {
          setupCopyCard(dynamicKey);
        });
      }
    }

    return clueData;
  }

  function initWelcomeCurtain(onCurtainSplit) {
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
      if (typeof onCurtainSplit === 'function') {
        onCurtainSplit(true);
      }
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
      if (typeof onCurtainSplit === 'function') {
        timers.push(
          window.setTimeout(function () {
            onCurtainSplit(false);
          }, 220)
        );
      }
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

  function initPasskeyGate(clueCfg) {
    if (!clueCfg || !clueCfg.locked) return null;

    var modal = document.getElementById('passkey-modal');
    var dialog = document.getElementById('passkey-dialog');
    var form = document.getElementById('passkey-form');
    var input = document.getElementById('passkey-input');
    var pasteBtn = document.getElementById('passkey-paste');
    var errorEl = document.getElementById('passkey-error');
    var clueContent = document.getElementById('clue-content');
    var clueImg = document.getElementById('clue-image');
    var lbImg = document.getElementById('lightbox-image');

    if (!modal || !dialog || !form || !input || !clueContent || !clueImg) return null;

    var clueNumber = parseInt(document.body.getAttribute('data-clue'), 10);
    var assetBase = document.body.getAttribute('data-asset-base') || '.';
    var savedHtmlOverflow = '';
    var savedBodyOverflow = '';
    var modalOpened = false;
    var unlockedDone = false;
    var isVerifying = false;

    function openModal(immediate) {
      if (modalOpened || unlockedDone) return;
      modalOpened = true;

      savedHtmlOverflow = document.documentElement.style.overflow;
      savedBodyOverflow = document.body.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';

      modal.classList.remove('is-closing', 'is-open');
      modal.hidden = false;

      if (immediate || prefersReducedMotion) {
        modal.classList.add('is-open');
        input.focus();
      } else {
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () {
            modal.classList.add('is-open');
            input.focus();
          });
        });
      }
    }

    function triggerShakeError(message) {
      if (errorEl) {
        errorEl.textContent = message;
      }
      dialog.classList.remove('is-shaking');
      void dialog.offsetWidth;
      dialog.classList.add('is-shaking');
      input.focus();
      input.select();
    }

    if (pasteBtn) {
      pasteBtn.addEventListener('click', function () {
        if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
          navigator.clipboard.readText().then(
            function (text) {
              if (text) {
                input.value = text.trim();
                if (errorEl) errorEl.textContent = '';
                input.focus();
              } else {
                triggerShakeError('Clipboard is empty — paste or type your key.');
              }
            },
            function () {
              if (errorEl) {
                errorEl.textContent = 'Long-press the input box to paste your key.';
              }
              input.focus();
            }
          );
        } else {
          if (errorEl) {
            errorEl.textContent = 'Long-press the input box to paste your key.';
          }
          input.focus();
        }
      });
    }

    input.addEventListener('input', function () {
      if (errorEl && errorEl.textContent) {
        errorEl.textContent = '';
      }
    });

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (unlockedDone || isVerifying) return;

      var raw = input.value ? input.value.trim() : '';
      if (!raw) {
        triggerShakeError('Please enter the access key from Clue ' + clueCfg.prevClueNumber + '.');
        return;
      }

      var auth = window.BetterConnectAuth;
      if (!auth) {
        triggerShakeError('Authentication module unavailable. Please reload the page.');
        return;
      }

      isVerifying = true;
      var valid = false;
      try {
        valid = await auth.verifyClueKey(clueNumber, raw);
      } catch (_) {
        valid = false;
      }

      if (!valid) {
        isVerifying = false;
        triggerShakeError(
          'Invalid key — make sure this key is from Clue ' +
            clueCfg.prevClueNumber +
            ' scanned on the same phone and main browser (Chrome/Safari, not Incognito).'
        );
        return;
      }

      unlockedDone = true;
      isVerifying = false;
      if (errorEl) errorEl.textContent = '';

      if (clueCfg.image) {
        var resolvedSrc = assetBase + '/assets/clues/' + clueCfg.image;
        clueImg.src = resolvedSrc;
        if (lbImg) lbImg.src = resolvedSrc;
      }
      if (clueCfg.alt) {
        clueImg.alt = clueCfg.alt;
        if (lbImg) lbImg.alt = clueCfg.alt;
      }

      if (clueCfg.nextClueNumber) {
        try {
          var nextKey = await auth.generateClueKey(clueCfg.nextClueNumber);
          setupCopyCard(nextKey);
        } catch (_) {
          // Non-fatal; key generation fallback already handled inside auth.js
        }
      }

      modal.classList.remove('is-open');
      modal.classList.add('is-closing');

      var closeDelay = prefersReducedMotion ? 150 : 240;
      window.setTimeout(function () {
        modal.hidden = true;
        modal.classList.remove('is-closing');
        document.documentElement.style.overflow = savedHtmlOverflow;
        document.body.style.overflow = savedBodyOverflow;

        clueContent.hidden = false;
        if (prefersReducedMotion) {
          clueContent.classList.add('is-unlocked');
        } else {
          clueContent.classList.add('is-unlocking');
          window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
              clueContent.classList.add('is-unlocked');
              clueContent.classList.remove('is-unlocking');
            });
          });
        }

        if (clueCfg.isFinal) {
          window.setTimeout(launchConfetti, prefersReducedMotion ? 0 : 180);
        }
      }, closeDelay);
    });

    return openModal;
  }

  /* ========================================================================
     Apple-Style Origin-Aware Fullscreen Zoom & Pan Lightbox
     ======================================================================== */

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

    lbImg.addEventListener('dblclick', function (event) {
      event.preventDefault();
      var next = scale > 1.05 ? 1 : 2.5;
      zoomToPoint(next, event.clientX, event.clientY, true);
    });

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

    window.addEventListener('resize', function () {
      if (isOpen && scale > 1) {
        applyTransform(false);
      }
    });
  }

  /* ========================================================================
     Viewport Scroll & Zoom Guards (Allow Zoom ONLY Inside Lightbox)
     ======================================================================== */

  function initViewportGuards() {
    function isLightboxOpen() {
      var lb = document.getElementById('lightbox');
      return !!(lb && !lb.hidden);
    }

    function blockGesture(event) {
      if (!isLightboxOpen()) {
        event.preventDefault();
      }
    }

    document.addEventListener('gesturestart', blockGesture, { passive: false });
    document.addEventListener('gesturechange', blockGesture, { passive: false });
    document.addEventListener('gestureend', blockGesture, { passive: false });

    document.addEventListener(
      'touchmove',
      function (event) {
        if (!isLightboxOpen()) {
          event.preventDefault();
        }
      },
      { passive: false }
    );

    document.addEventListener(
      'wheel',
      function (event) {
        if (!isLightboxOpen()) {
          event.preventDefault();
        }
      },
      { passive: false }
    );

    document.addEventListener('dblclick', function (event) {
      if (isLightboxOpen()) return;
      var tag = event.target && event.target.tagName;
      if (tag === 'INPUT' || tag === 'CODE') return;
      event.preventDefault();
    });
  }

  if (typeof document !== 'undefined') {
    initViewportGuards();
    var activeClueCfg = hydrateConfig();
    var openPasskeyModal = initPasskeyGate(activeClueCfg);
    initWelcomeCurtain(openPasskeyModal);
    initLightbox();
  }
})();
