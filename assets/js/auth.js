(function (root) {
  'use strict';

  var STORAGE_KEY = 'bc_hunt_device_id';
  var SECRET_SALT = 'BC_HUNT_2026_9F4C8E2A7B1D6053_DEVICE_BOUND_SALT';
  var ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  var memoryDeviceId = null;
  var storageOk = false;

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

  function utf8Encode(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(String(str));
    }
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

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256FallbackHex(input) {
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

    var words = [h0, h1, h2, h3, h4, h5, h6, h7];
    var hex = '';
    for (var j = 0; j < words.length; j++) {
      hex += ('00000000' + words[j].toString(16)).slice(-8);
    }
    return hex;
  }

  function bytesToHex(buffer) {
    var bytes = new Uint8Array(buffer);
    var hex = '';
    for (var i = 0; i < bytes.length; i++) {
      hex += ('0' + bytes[i].toString(16)).slice(-2);
    }
    return hex;
  }

  function generateRandomDeviceId() {
    var chars = '';
    var cryptoObj = root && root.crypto;
    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      var arr = new Uint8Array(8);
      cryptoObj.getRandomValues(arr);
      for (var i = 0; i < 8; i++) {
        chars += ID_ALPHABET.charAt(arr[i] % ID_ALPHABET.length);
      }
      return chars;
    }
    for (var j = 0; j < 8; j++) {
      chars += ID_ALPHABET.charAt(Math.floor(Math.random() * ID_ALPHABET.length));
    }
    return chars;
  }

  function getDeviceId() {
    var storage = null;
    try {
      storage = root.localStorage;
    } catch (_) {
      storage = null;
    }

    if (storage) {
      try {
        var existing = storage.getItem(STORAGE_KEY);
        if (existing && /^[A-Z0-9]{8}$/.test(existing)) {
          storage.setItem(STORAGE_KEY, existing);
          storageOk = true;
          memoryDeviceId = existing;
          return existing;
        }
        var fresh = memoryDeviceId || generateRandomDeviceId();
        storage.setItem(STORAGE_KEY, fresh);
        storageOk = storage.getItem(STORAGE_KEY) === fresh;
        memoryDeviceId = fresh;
        return fresh;
      } catch (_) {
        storageOk = false;
      }
    } else {
      storageOk = false;
    }

    if (!memoryDeviceId) {
      memoryDeviceId = generateRandomDeviceId();
    }
    return memoryDeviceId;
  }

  function isStorageAvailable() {
    getDeviceId();
    return storageOk;
  }

  function normalizeKey(raw) {
    return String(raw || '').trim().replace(/[\s\-_]+/g, '').toUpperCase();
  }

  async function digestSha256Hex(payload) {
    var cryptoObj = root && root.crypto;
    if (cryptoObj && cryptoObj.subtle && typeof cryptoObj.subtle.digest === 'function') {
      try {
        var encoded = utf8Encode(payload);
        var digest = await cryptoObj.subtle.digest('SHA-256', encoded);
        return bytesToHex(digest);
      } catch (_) {
        // Fallback for restricted contexts where subtle.digest fails
      }
    }
    return sha256FallbackHex(payload);
  }

  async function generateClueKey(clueNumber) {
    var deviceId = getDeviceId();
    var target = 'CLUE_' + String(clueNumber);
    var payload = deviceId + '|' + target + '|' + SECRET_SALT;
    var hex = await digestSha256Hex(payload);
    var first16 = hex.slice(0, 16).toUpperCase();
    return first16.slice(0, 4) + '-' + first16.slice(4, 8) + '-' + first16.slice(8, 12) + '-' + first16.slice(12, 16);
  }

  async function verifyClueKey(clueNumber, userInput) {
    var cleaned = normalizeKey(userInput);
    if (!cleaned) return false;
    var expected = await generateClueKey(clueNumber);
    return cleaned === normalizeKey(expected);
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    getDeviceId: getDeviceId,
    isStorageAvailable: isStorageAvailable,
    normalizeKey: normalizeKey,
    generateClueKey: generateClueKey,
    verifyClueKey: verifyClueKey,
    _sha256FallbackHex: sha256FallbackHex
  };

  if (root) {
    root.BetterConnectAuth = api;
    root.generateClueKey = generateClueKey;
    root.verifyClueKey = verifyClueKey;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
