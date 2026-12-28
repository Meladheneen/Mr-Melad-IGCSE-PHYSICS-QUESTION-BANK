/* Ready Papers — owner-only download page.
   Files are stored encrypted in this repository. The content key is held by the
   ready-papers Worker and released only to a request carrying an approved owner token. */
(function () {
  'use strict';
  var KEY_ENDPOINT = 'https://ready-papers.independentschoolmelad.workers.dev/key';
  var OWNER_CHECK = 'https://melad.independentschoolmelad.workers.dev/owner/paper-sources?access=1';
  var MANIFEST = 'ready-papers-manifest.json';
  var TOKEN_KEY = 'milad_lab_token';

  var statusEl = document.querySelector('#status');
  var listEl = document.querySelector('#list');
  var unitsEl = document.querySelector('#units');
  var keys = null;
  var unlocked = Object.create(null);

  function setStatus(text, cls) {
    statusEl.textContent = text;
    statusEl.className = 'status' + (cls ? ' ' + cls : '');
  }

  function b64(s) {
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function hex(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, '0');
    return s;
  }

  function bytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(0) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }

  function label(slot) {
    return slot === 'paper-docx' ? 'Paper — Word' : slot === 'paper-pdf' ? 'Paper — PDF'
      : slot === 'sheet-docx' ? 'Teacher sheet — Word' : 'Teacher sheet — PDF';
  }

  function token() {
    try { return localStorage.getItem(TOKEN_KEY) || null; } catch (e) { return null; }
  }

  /* Same owner check the rest of the lab uses, from this page, with this device's token. */
  async function ownerApproved(t) {
    var r;
    try {
      r = await fetch(OWNER_CHECK, {
        headers: { Authorization: 'Bearer ' + t },
        cache: 'no-store', credentials: 'omit', redirect: 'error',
        signal: AbortSignal.timeout(12000)
      });
    } catch (e) { return 'network'; }
    if (r.ok) return 'ok';
    if (r.status === 401 || r.status === 403) return 'denied';
    return 'network';
  }

  async function getKeys() {
    var t = token();
    if (!t) return { reason: 'no-token' };
    var owner = await ownerApproved(t);
    if (owner === 'network') return { reason: 'network' };
    if (owner === 'denied') return { reason: 'owner-denied' };
    var r;
    try {
      r = await fetch(KEY_ENDPOINT, {
        headers: { Authorization: 'Bearer ' + t },
        cache: 'no-store', credentials: 'omit', redirect: 'error',
        signal: AbortSignal.timeout(15000)
      });
    } catch (e) { return { reason: 'network' }; }
    if (!r.ok) {
      var e2 = null;
      try { e2 = await r.json(); } catch (e) { e2 = null; }
      return { reason: 'service-denied', up: e2 && e2.up ? e2.up : 0 };
    }
    var d;
    try { d = await r.json(); } catch (e) { return { reason: 'service-denied' }; }
    if (!d || !d.k || !d.m) return { reason: 'service-denied' };
    var key = await crypto.subtle.importKey('raw', b64(d.k), 'AES-CTR', false, ['decrypt']);
    var mac = await crypto.subtle.importKey('raw', b64(d.m), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return { key: key, mac: mac };
  }

  async function unlock(unit, btn) {
    btn.disabled = true;
    btn.textContent = 'Unlocking…';
    try {
      var r = await fetch(unit.blob, { cache: 'force-cache' });
      if (!r.ok) throw new Error('file fetch failed');
      var ct = await r.arrayBuffer();
      var tag = await crypto.subtle.sign('HMAC', keys.mac, ct);
      if (hex(tag) !== hex(b64(unit.tag))) throw new Error('integrity check failed');
      var plain = await crypto.subtle.decrypt(
        { name: 'AES-CTR', counter: b64(unit.iv), length: 64 }, keys.key, ct);
      var files = {};
      for (var i = 0; i < unit.files.length; i++) {
        var f = unit.files[i];
        var slice = plain.slice(f.offset, f.offset + f.size);
        var digest = hex(await crypto.subtle.digest('SHA-256', slice));
        if (digest !== f.sha256) throw new Error('checksum mismatch: ' + f.name);
        files[f.slot] = new Blob([slice], { type: f.contentType });
      }
      unlocked[unit.n] = files;
      renderFiles(unit, btn.parentNode);
    } catch (e) {
      btn.disabled = false;
      btn.textContent = 'Try again';
      setStatus('Unit ' + unit.n + ' could not be unlocked. Reload the page and try once more.', 'bad');
    }
  }

  function renderFiles(unit, host) {
    var wrap = document.createElement('div');
    wrap.className = 'files';
    unit.files.forEach(function (f) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(unlocked[unit.n][f.slot]);
      a.download = f.name;
      var k = document.createElement('span');
      k.className = 'kind';
      k.textContent = label(f.slot);
      var m = document.createElement('span');
      m.className = 'meta';
      m.textContent = bytes(f.size);
      a.appendChild(k);
      a.appendChild(m);
      wrap.appendChild(a);
    });
    var old = host.querySelector('.files, .unlock');
    if (old) old.remove();
    host.appendChild(wrap);
    setStatus('Unit ' + unit.n + ' ready. ' + unit.files.length + ' files, checksums verified.', 'ok');
  }

  function renderUnits(manifest) {
    unitsEl.textContent = '';
    manifest.units.forEach(function (unit) {
      var card = document.createElement('section');
      card.className = 'unit';
      var h = document.createElement('h2');
      h.textContent = 'Unit ' + unit.n + ' — ' + unit.title;
      var small = document.createElement('small');
      small.textContent = 'Grade ' + unit.grade + ' · ' + unit.marks + ' marks';
      h.appendChild(small);
      card.appendChild(h);
      var btn = document.createElement('button');
      btn.className = 'unlock';
      btn.type = 'button';
      btn.textContent = 'Unlock files';
      btn.addEventListener('click', function () { unlock(unit, btn); });
      card.appendChild(btn);
      unitsEl.appendChild(card);
    });
    listEl.hidden = false;
  }

  var DENIED_TEXT = {
    'no-token': 'This device is not signed in to the lab yet. Open the Physics Lab on this device, activate it, then come back to this page.',
    'owner-denied': 'The lab did not accept this device right now. Open the Physics Lab here and approve this device again (an approval lasts 24 hours), then reload this page.',
    'service-denied': 'The key service did not accept this device. Tell Mr. Melad this page shows "key service rejected".',
    'network': 'The key service could not be reached. Check the connection and reload this page.'
  };

  async function start() {
    var res = await getKeys();
    if (!res || !res.key) {
      var why = (res && res.reason) || 'no-token';
      var line = DENIED_TEXT[why] || DENIED_TEXT['no-token'];
      if (why === 'service-denied' && res && res.up) line += ' (lab check returned ' + res.up + ')';
      setStatus(line, 'bad');
      return;
    }
    keys = res;
    setStatus('Owner verified. Loading the file list…', 'ok');
    var r;
    try { r = await fetch(MANIFEST, { cache: 'no-store' }); } catch (e) { r = null; }
    if (!r || !r.ok) { setStatus('The file list could not be loaded. Reload the page.', 'bad'); return; }
    var manifest;
    try { manifest = await r.json(); } catch (e) { manifest = null; }
    if (!manifest || !Array.isArray(manifest.units) || !manifest.units.length) {
      setStatus('The file list could not be read. Reload the page.', 'bad');
      return;
    }
    setStatus('Owner verified. ' + manifest.units.length + ' units available.', 'ok');
    renderUnits(manifest);
  }

  start();
})();
