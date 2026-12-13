(function () {
  'use strict';

  var prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ========================================================================
     Key Normalization, Pure-JS SHA-256 (FIPS 180-4) & Payload Decryption
     ======================================================================== */

  var SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function normalizeKey(raw) {
    return String(raw || '').replace(/[\s\-_]+/g, '').toUpperCase();
  }

  function utf8Encode(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      if (code < 0x80) {
        out.push(code);
      } else if (code < 0x800) {
        out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
        var next = str.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
          i++;
          out.push(
            0xf0 | (code >> 18),
            0x80 | ((code >> 12) & 0x3f),
            0x80 | ((code >> 6) & 0x3f),
            0x80 | (code & 0x3f)
          );
        } else {
          out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
        }
      } else {
        out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    }
    return new Uint8Array(out);
  }

  function utf8Decode(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8').decode(bytes);
    }
    var bin = '';
    for (var i = 0; i < bytes.length; i++) {
      bin += '%' + ('0' + bytes[i].toString(16)).slice(-2);
    }
    return decodeURIComponent(bin);
  }

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256Bytes(input) {
    var msg = utf8Encode(String(input));
    var bitLenHi = Math.floor((msg.length * 8) / 0x100000000);
    var bitLenLo = (msg.length * 8) >>> 0;

    var paddedLen = Math.ceil((msg.length + 9) / 64) * 64;
    var padded = new Uint8Array(paddedLen);
    padded.set(msg, 0);
    padded[msg.length] = 0x80;

    var view = new DataView(padded.buffer);
    view.setUint32(paddedLen - 8, bitLenHi, false);
    view.setUint32(paddedLen - 4, bitLenLo, false);

    var h0 = 0x6a09e667;
    var h1 = 0xbb67ae85;
    var h2 = 0x3c6ef372;
    var h3 = 0xa54ff53a;
    var h4 = 0x510e527f;
    var h5 = 0x9b05688c;
    var h6 = 0x1f83d9ab;
    var h7 = 0x5be0cd19;

    var w = new Uint32Array(64);

    for (var offset = 0; offset < paddedLen; offset += 64) {
      var i;
      for (i = 0; i < 16; i++) {
        w[i] = view.getUint32(offset + i * 4, false);
      }
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      var a = h0;
      var b = h1;
      var c = h2;
      var d = h3;
      var e = h4;
      var f = h5;
      var g = h6;
      var h = h7;

      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (S0 + maj) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
      h5 = (h5 + f) >>> 0;
      h6 = (h6 + g) >>> 0;
      h7 = (h7 + h) >>> 0;
    }

    var digest = new Uint8Array(32);
    var dv = new DataView(digest.buffer);
    dv.setUint32(0, h0, false);
    dv.setUint32(4, h1, false);
    dv.setUint32(8, h2, false);
    dv.setUint32(12, h3, false);
    dv.setUint32(16, h4, false);
    dv.setUint32(20, h5, false);
    dv.setUint32(24, h6, false);
    dv.setUint32(28, h7, false);
    return digest;
  }

  function sha256Hex(input) {
    var bytes = sha256Bytes(input);
    var hex = '';
    for (var i = 0; i < bytes.length; i++) {
      hex += ('0' + bytes[i].toString(16)).slice(-2);
    }
    return hex;
  }

  function base64ToBytes(b64) {
    if (typeof atob === 'function') {
      var bin = atob(b64);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) {
        arr[i] = bin.charCodeAt(i);
      }
      return arr;
    }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }

  function decryptPayload(b64Payload, normKey) {
    var cipher = base64ToBytes(b64Payload);
    var plain = new Uint8Array(cipher.length);
    var offset = 0;
    var block = 0;

    while (offset < cipher.length) {
      var stream = sha256Bytes(normKey + ':block:' + block);
      for (var i = 0; i < stream.length && offset < cipher.length; i++) {
        plain[offset] = cipher[offset] ^ stream[i];
        offset++;
      }
      block++;
    }

    return JSON.parse(utf8Decode(plain));
  }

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
      var val = copyBtn.dataset.copyValue || codeEl.textContent || '';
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

    // Dual side cannons
    spawnBurst(width * 0.12, height * 0.72, -62, 42, 42, 9, 17);
    spawnBurst(width * 0.88, height * 0.72, -118, 42, 42, 9, 17);

    // Top celebratory follow-up burst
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
     Config Hydration & Passkey Gate Controller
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
      if (clueData.nextKey) {
        setupCopyCard(clueData.nextKey);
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

    var assetBase = document.body.getAttribute('data-asset-base') || '.';
    var savedHtmlOverflow = '';
    var savedBodyOverflow = '';
    var modalOpened = false;
    var unlockedDone = false;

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

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (unlockedDone) return;

      var norm = normalizeKey(input.value);
      if (!norm) {
        triggerShakeError('Please enter the access key from Clue ' + clueCfg.prevClueNumber + '.');
        return;
      }

      if (sha256Hex(norm) !== clueCfg.keyHash) {
        triggerShakeError('Invalid passkey — check the key from Clue ' + clueCfg.prevClueNumber + '.');
        return;
      }

      var unlocked;
      try {
        unlocked = decryptPayload(clueCfg.payload, norm);
      } catch (_) {
        triggerShakeError('Unable to unlock clue. Please re-enter your passkey.');
        return;
      }

      unlockedDone = true;
      if (errorEl) errorEl.textContent = '';

      if (unlocked && unlocked.image) {
        var resolvedSrc = assetBase + '/assets/clues/' + unlocked.image;
        clueImg.src = resolvedSrc;
        if (lbImg) lbImg.src = resolvedSrc;
      }
      if (unlocked && unlocked.alt) {
        clueImg.alt = unlocked.alt;
        if (lbImg) lbImg.alt = unlocked.alt;
      }
      if (unlocked && unlocked.nextKey) {
        setupCopyCard(unlocked.nextKey);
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

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      normalizeKey: normalizeKey,
      sha256Hex: sha256Hex,
      decryptPayload: decryptPayload
    };
  }

  if (typeof document !== 'undefined') {
    initViewportGuards();
    var activeClueCfg = hydrateConfig();
    var openPasskeyModal = initPasskeyGate(activeClueCfg);
    initWelcomeCurtain(openPasskeyModal);
    initLightbox();
  }
})();
