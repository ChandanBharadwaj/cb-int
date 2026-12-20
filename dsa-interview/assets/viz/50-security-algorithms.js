/* Widgets for pages/50-security-algorithms.html
   p50-avalanche  SHA-256 of two messages: which of the 256 output bits flip (vs String.hashCode)
   p50-timing     a timing attack on an early-exit compare vs a constant-time compare, with noise and samples
   p50-crack      password cracking cost: hash type, work factor, attacker GPUs, salt, dictionary sizes
   p50-ecb        draw a picture, encrypt it with a toy block cipher in ECB and CTR mode
   p50-dh         Diffie-Hellman with small numbers: Alice, Bob, and what Eve sees
   p50-rsa        toy RSA, step by step: keygen (extended Euclid), square-and-multiply, sign, textbook attacks
   p50-tls        the TLS 1.3 handshake as a sequence diagram: 1-RTT, 0-RTT resumption, 0-RTT replay
   p50-jwt        a JWT decoder and validator (HS256 and RS256 computed in the page, nothing sent anywhere)
   p50-merkle     a Merkle inclusion proof with RFC 6962 hashing: pick a certificate, see its proof, tamper
   All cryptography here runs in the page, on the reader's input, for learning only. */

(function () {
  if (document.getElementById('p50-style')) return;
  var st = document.createElement('style');
  st.id = 'p50-style';
  st.textContent =
    '.p50-hex{font:500 .8rem/1.5 var(--mono);color:var(--text-soft);overflow-wrap:anywhere;word-break:break-all;margin:6px 2px 0}' +
    '.p50-hex b{color:var(--v-bad);font-weight:700}.p50-hex .k{color:var(--text);font-weight:650;word-break:normal}' +
    '.p50-bit{stroke:var(--bg-card);stroke-width:1.5;transition:fill .25s}' +
    '.p50-bit.b0{fill:var(--v-idle)}.p50-bit.b1{fill:var(--v-idle-line)}.p50-bit.flip{fill:var(--v-bad)}' +
    '.p50-lab{font:600 12px var(--mono);fill:var(--text-soft);dominant-baseline:central}' +
    '.p50-lab.ink{fill:var(--text)}.p50-lab.mid{text-anchor:middle}.p50-lab.end{text-anchor:end}.p50-lab.sans{font-family:var(--sans)}' +
    '.p50-lab.ok{fill:var(--green)}.p50-lab.bad{fill:var(--red)}' +
    '.p50-bar{fill:var(--f,var(--v-idle-line));transition:height .35s,y .35s,width .35s,fill .3s}' +
    '.p50-track{fill:var(--bg-inset)}' +
    '.p50-px{stroke:var(--bg-card);stroke-width:.6}' +
    '.p50-px.c0{fill:var(--bg-inset)}.p50-px.c1{fill:var(--accent)}.p50-px.c2{fill:var(--text)}.p50-px.c3{fill:var(--amber)}' +
    '.p50-px.x0{fill:var(--v-idle-line)}.p50-px.x1{fill:var(--sky)}.p50-px.x2{fill:var(--purple)}.p50-px.x3{fill:var(--amber)}' +
    '.p50-px.x4{fill:var(--green)}.p50-px.x5{fill:var(--red)}.p50-px.x6{fill:var(--accent)}.p50-px.x7{fill:var(--text-soft)}' +
    '.p50-paint{cursor:crosshair;touch-action:none}' +
    '.p50-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px}' +
    '@media (max-width:560px){.p50-cols{grid-template-columns:1fr}}' +
    '.p50-card{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-card);font:500 .82rem/1.55 var(--mono);color:var(--text);overflow-wrap:anywhere}' +
    '.p50-card h5{margin:0 0 4px;font:700 .8rem var(--sans);color:var(--text-soft);text-transform:uppercase;letter-spacing:.04em}' +
    '.p50-card.eve{border-color:var(--v-bad);background:var(--red-soft)}.p50-card.key{border-color:var(--v-done)}' +
    '.p50-card .big{font-size:1.05rem;font-weight:700}.p50-card .ok{color:var(--green);font-weight:700}.p50-card .bad{color:var(--red);font-weight:700}' +
    '.p50-out{font:500 .82rem/1.55 var(--mono);color:var(--text-soft);margin:8px 2px 0;overflow-wrap:anywhere}' +
    '.p50-out b{color:var(--text)}.p50-out .bad{color:var(--red);font-weight:700}.p50-out .ok{color:var(--green);font-weight:700}' +
    '.p50-ta{width:100%;min-height:5.5em;font:500 .78rem/1.45 var(--mono);color:var(--text);background:var(--bg-card);border:1px solid var(--border-strong);border-radius:10px;padding:8px 10px;resize:vertical;text-transform:none;letter-spacing:0;box-sizing:border-box;word-break:break-all}' +
    '.p50-ta:focus{outline:2px solid var(--accent);border-color:var(--accent)}' +
    '.p50-tok{font:500 .8rem/1.5 var(--mono);word-break:break-all;margin:6px 2px}' +
    '.p50-tok .h{color:var(--red)}.p50-tok .p{color:var(--purple)}.p50-tok .s{color:var(--sky)}' +
    '.p50-json{font:500 .78rem/1.45 var(--mono);background:var(--bg-inset);border:1px solid var(--border);border-radius:9px;padding:6px 9px;margin:0;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--text)}' +
    '.p50-checks{list-style:none;margin:8px 0 0;padding:0;font:500 .82rem/1.45 var(--sans)}' +
    '.p50-checks li{display:grid;grid-template-columns:1.6em 1fr;gap:4px;padding:4px 6px;border-bottom:1px solid var(--border)}' +
    '.p50-checks li.pass i{color:var(--green)}.p50-checks li.fail{background:var(--red-soft)}.p50-checks li.fail i{color:var(--red)}' +
    '.p50-checks li.warn{background:var(--amber-soft)}.p50-checks li.warn i{color:var(--amber)}.p50-checks li.skip{opacity:.6}' +
    '.p50-checks i{font-style:normal;font-weight:800}' +
    '.p50-verdict{font:700 .9rem var(--sans);padding:6px 10px;border-radius:9px;margin-top:8px}' +
    '.p50-verdict.ok{background:var(--green-soft);color:var(--green)}.p50-verdict.bad{background:var(--red-soft);color:var(--red)}' +
    '.p50-msg line,.p50-msg path{stroke:var(--l,var(--v-idle-line));stroke-width:2;fill:none;transition:stroke .3s,opacity .3s}' +
    '.p50-msg text{transition:opacity .3s}.p50-msg.old{opacity:.45}.p50-msg.hide{opacity:0}' +
    '.p50-life{stroke:var(--border-strong);stroke-width:1.4;stroke-dasharray:4 4}' +
    '.p50-head rect{fill:var(--bg-inset);stroke:var(--border-strong)}' +
    '.p50-mk{fill:var(--l,var(--v-idle-line))}' +
    '.p50-merkle .g-node circle{r:19px}.p50-merkle .g-node text{font-size:12px}' +
    '@media (prefers-reduced-motion: reduce){.p50-bit,.p50-bar,.p50-msg line,.p50-msg path,.p50-msg text{transition:none}}';
  document.head.appendChild(st);
})();

function p50narrow() { return (window.innerWidth || 1000) < 560; }
function p50lab(k, x, y, txt, cls) { return k.s('text', { class: 'p50-lab' + (cls ? ' ' + cls : ''), x: x, y: y, text: txt }); }

/* ---- bytes, hex, base64url ---- */
function p50utf8(str) { return new TextEncoder().encode(String(str)); }
function p50hex(b) { var s = ''; for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; }
function p50cat() {
  var n = 0, i; for (i = 0; i < arguments.length; i++) n += arguments[i].length;
  var out = new Uint8Array(n), o = 0;
  for (i = 0; i < arguments.length; i++) { out.set(arguments[i], o); o += arguments[i].length; }
  return out;
}
function p50b64u(bytes) {
  var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function p50unb64u(str) {
  if (!/^[A-Za-z0-9_-]*$/.test(str) || str.length % 4 === 1) return null;
  var s = str.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  try { var bin = atob(s), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; } catch (e) { return null; }
}

/* ---- SHA-256 on bytes (synchronous, FIPS 180-4) and HMAC-SHA256 (RFC 2104) ---- */
var p50sha256 = (function () {
  var K = [], H0 = [];
  (function () {
    function frac(x) { return ((x - Math.floor(x)) * 4294967296) >>> 0; }
    var n = 2, c = 0;
    while (c < 64) {
      var prime = true;
      for (var d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
      if (prime) { if (c < 8) H0[c] = frac(Math.pow(n, 1 / 2)); K[c] = frac(Math.pow(n, 1 / 3)); c++; }
      n++;
    }
  })();
  return function (msg) {
    var l = msg.length, nb = ((l + 8) >> 6) + 1, buf = new Uint8Array(nb * 64);
    buf.set(msg); buf[l] = 0x80;
    var bits = l * 8;
    for (var i = 0; i < 4; i++) buf[nb * 64 - 1 - i] = (bits >>> (8 * i)) & 255;
    buf[nb * 64 - 5] = Math.floor(l / 536870912) & 255;
    var h = H0.slice(), w = new Array(64);
    for (var b = 0; b < nb; b++) {
      for (i = 0; i < 64; i++) {
        if (i < 16) { var o = b * 64 + i * 4; w[i] = (buf[o] << 24) | (buf[o + 1] << 16) | (buf[o + 2] << 8) | buf[o + 3]; }
        else {
          var x = w[i - 15], y = w[i - 2];
          var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
          var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
      }
      var a = h[0], bb = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (i = 0; i < 64; i++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var t1 = (hh + S1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var t2 = (S0 + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + bb) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    var out = new Uint8Array(32);
    for (i = 0; i < 32; i++) out[i] = (h[i >> 2] >>> (24 - 8 * (i & 3))) & 255;
    return out;
  };
})();
function p50hmac(key, msg) {
  if (key.length > 64) key = p50sha256(key);
  var ip = new Uint8Array(64), op = new Uint8Array(64);
  for (var i = 0; i < 64; i++) { var kb = i < key.length ? key[i] : 0; ip[i] = kb ^ 0x36; op[i] = kb ^ 0x5c; }
  return p50sha256(p50cat(op, p50sha256(p50cat(ip, msg))));
}
function p50ctEq(a, b) { if (a.length !== b.length) return false; var d = 0; for (var i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }

/* ------------------------------------------------------------------
   1. Avalanche: change one character, about half the bits flip
   ------------------------------------------------------------------ */
function p50javaHash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; return h; }
function p50popcount(x) { x = x >>> 0; var c = 0; while (x) { c += x & 1; x >>>= 1; } return c; }
DSA.viz('p50-avalanche', function (body, k) {
  var NARROW = p50narrow(), COLS = NARROW ? 16 : 32, ROWS = 256 / COLS, W = NARROW ? 340 : 440;
  var cell = Math.floor((W - 20) / COLS), gx = (W - cell * COLS) / 2, H = cell * ROWS + 8;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'The 256 bits of SHA-256 of message B; red bits differ from message A' });
  var rects = [];
  for (var i = 0; i < 256; i++) {
    var r = k.s('rect', { class: 'p50-bit b0', x: gx + (i % COLS) * cell, y: 4 + Math.floor(i / COLS) * cell, width: cell, height: cell, rx: 2 });
    rects.push(r); svg.appendChild(r);
  }
  var fa = k.input({ label: 'Message A', value: 'Pay Alice 100 EUR', width: 200, on: run,
    help: 'The first message, up to 200 characters. Change it and both of its fingerprints change: the SHA-256 digest and Java\'s 32-bit <code>String.hashCode</code>.' });
  var fb = k.input({ label: 'Message B', value: 'Pay Alice 900 EUR', width: 200, on: run,
    help: 'The message compared with A. Change a single character and about half of the 256 squares turn red, wherever the change is, because every output bit of a cryptographic hash depends on every input bit. Make it equal to A and no square is red: a hash is a pure function.' });
  var vars = k.vars();
  var hexA = k.h('div', { class: 'p50-hex' }), hexB = k.h('div', { class: 'p50-hex' });
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  var rnd = k.rng(50);
  body.appendChild(k.tools(fa, fb));
  body.appendChild(k.tools(
    k.button('Change one character of A', function () {
      var a = fa.input.value || 'a', p = Math.floor(rnd() * a.length), ch = a.charCodeAt(p);
      var nc = ch >= 33 && ch < 126 ? ch + 1 : 97;
      fb.input.value = a.slice(0, p) + String.fromCharCode(nc) + a.slice(p + 1); run();
    }, '', 'Copies A into B with one character, at a random place, moved up by one. Press it a few times: the red count stays near 128 of 256 every time, while <code>String.hashCode</code> moves by a multiple of a power of 31 that tells you where the change was.')));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['', 'bit is 0 in both'], ['', 'bit is 1 in both'], ['bad', 'bit differs']]));
  body.appendChild(hexA); body.appendChild(hexB);
  body.appendChild(vars.el); body.appendChild(note);
  var lg = body.querySelectorAll('.viz-legend i');
  if (lg[1]) lg[1].style.background = 'var(--v-idle-line)';
  function bits(b, i) { return (b[i >> 3] >> (7 - (i & 7))) & 1; }
  function run() {
    var A = fa.input.value, B = fb.input.value;
    var ok = A.length <= 200 && B.length <= 200;
    fa.bad(!ok); fb.bad(!ok);
    if (!ok) { note.firstChild.textContent = 'Keep each message under 200 characters.'; return; }
    var ha = p50sha256(p50utf8(A)), hb = p50sha256(p50utf8(B)), diff = 0;
    for (var i = 0; i < 256; i++) {
      var x = bits(ha, i), y = bits(hb, i);
      if (x !== y) diff++;
      rects[i].setAttribute('class', 'p50-bit ' + (x !== y ? 'flip' : 'b' + y));
    }
    var sa = p50hex(ha), sb = p50hex(hb), mark = '';
    for (i = 0; i < 64; i++) mark += sa[i] === sb[i] ? sb[i] : '<b>' + sb[i] + '</b>';
    hexA.innerHTML = '<span class="k">SHA-256(A)</span> ' + sa;
    hexB.innerHTML = '<span class="k">SHA-256(B)</span> ' + mark;
    var ja = p50javaHash(A), jb = p50javaHash(B), jd = p50popcount(ja ^ jb);
    vars.set({ 'SHA-256 bits changed': diff + ' / 256', 'String.hashCode A': ja, 'String.hashCode B': jb, 'hashCode bits changed': jd + ' / 32' });
    var where = -1, nd = 0;
    for (i = 0; i < Math.min(A.length, B.length); i++) if (A[i] !== B[i]) { where = i; nd++; }
    note.firstChild.innerHTML = A === B
      ? 'The messages are equal, so the digests are equal: a hash is a pure function of its input. That is what lets you use it as a fingerprint.'
      : diff + ' of 256 output bits differ (' + Math.round(diff / 2.56) + '%). For a good cryptographic hash each bit flips with probability one half, whatever you changed, so you cannot work backwards from "which bits moved" to "what changed". ' +
        'Java\'s <code>String.hashCode</code> changed ' + jd + ' of its 32 bits' + (nd === 1 && A.length === B.length ? ', and the difference between the two values is exactly 31<sup>' + (A.length - 1 - where) + '</sup> × (the character difference): fine for a HashMap, useless against an attacker.' : '.');
  }
  run();
});

/* ------------------------------------------------------------------
   2. Timing attack: early-exit compare vs constant-time compare
   ------------------------------------------------------------------ */
DSA.viz('p50-timing', function (body, k) {
  var NARROW = p50narrow(), W = NARROW ? 340 : 440, H = 200, HEX = '0123456789abcdef';
  var mode = 'early', noise = 20, samples = 100, secret = 'c0ffee';
  var seg = k.seg([['early', 'early-exit compare'], ['ct', 'constant-time compare']], mode, function (v) { mode = v; rebuild(); },
    { name: 'Compare', help: 'How the server compares the guess with the secret <code>c0ffee</code>. <b>Early-exit</b> stops at the first wrong character, so each correct leading character adds 10 ns and the right bar stands out. <b>Constant-time</b> always checks every character, so all 16 bars differ only by noise and the attacker is left guessing.' });
  var sn = k.slider({ label: 'Noise (ns)', name: 'Noise', min: 0, max: 200, step: 5, value: noise, width: 140, on: function (v) { noise = v; rebuild(); },
    help: 'Random jitter added to every response, like a real network. At 60 ns with 100 samples the attacker gets only about half the characters (red bars), because the 10 ns signal drowns in the jitter.' });
  var ss = k.slider({ label: 'Samples per guess', name: 'Samples', min: 1, max: 1000, value: samples, width: 140, on: function (v) { samples = v; rebuild(); },
    help: 'How many times the attacker sends each candidate and averages the times. Averaging n samples shrinks the noise by √n: at 60 ns of noise, 1,000 samples recover all 6 characters again. Noise makes the attack cost more requests; it does not stop it.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sn, ss));
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Average response time for each candidate character' });
  var x0 = 30, bw = (W - x0 - 6) / 16, base = 160, bars = [], labs = [];
  svg.appendChild(k.s('line', { x1: x0, x2: W - 4, y1: base, y2: base, stroke: 'var(--border-strong)' }));
  var yl = p50lab(k, 4, 20, 'slow', ''), yl2 = p50lab(k, 4, base - 8, 'fast', '');
  svg.appendChild(yl); svg.appendChild(yl2);
  for (var i = 0; i < 16; i++) {
    var b = k.s('rect', { class: 'p50-bar', x: x0 + i * bw + 2, width: bw - 4, y: base, height: 0, rx: 2 });
    bars.push(b); svg.appendChild(b);
    var t = p50lab(k, x0 + i * bw + bw / 2, base + 14, HEX[i], 'mid ink'); labs.push(t); svg.appendChild(t);
  }
  var prefixT = p50lab(k, W / 2, 186, '', 'mid ink'); svg.appendChild(prefixT);
  var vars = k.vars();
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['done', 'slowest guess, and right'], ['bad', 'slowest guess, but wrong'], ['path', 'the true character']]));
  body.appendChild(vars.el);
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function respond(guess, r) {          // simulated server: 50 ns of fixed work, 10 ns per loop step that continues
    var n = secret.length, t = 50;
    if (mode === 'early') { for (var j = 0; j < n; j++) { if (guess[j] !== secret[j]) break; t += 10; } }
    else t += 10 * n;
    return t + noise * gauss(r);
  }
  var player = k.player({
    interval: 1300,
    draw: function (f) {
      var mx = Math.max.apply(null, f.means), mn = Math.min.apply(null, f.means), span = Math.max(20, mx - mn);
      for (var c = 0; c < 16; c++) {
        var h = 20 + 110 * (f.means[c] - mn) / span;
        if (!f.means.length || f.pos < 0) h = 0;
        bars[c].setAttribute('y', base - h); bars[c].setAttribute('height', h);
        var st = c === f.pick ? (f.pick === f.truth ? 'done' : 'bad') : (c === f.truth ? 'path' : '');
        bars[c].setAttribute('class', 'p50-bar' + (st ? ' s-' + st : ''));
      }
      prefixT.textContent = 'recovered: ' + (f.known || '') + '_'.repeat(Math.max(0, secret.length - (f.known || '').length));
      vars.set({ position: f.pos < 0 ? '-' : f.pos + 1 + ' of ' + secret.length, 'requests so far': f.requests, 'right so far': f.right + ' of ' + Math.max(0, f.pos + 1) });
    }
  });
  function rebuild() {
    var r = k.rng(7 + secret.length), frames = [], known = '', requests = 0, right = 0;
    frames.push({ pos: -1, means: [], pick: -1, truth: -1, known: '', requests: 0, right: 0,
      note: 'The server checks a token with ' + (mode === 'early' ? 'an <b>early-exit</b> loop: it stops at the first wrong character, so a guess with more correct leading characters takes longer.' : 'a <b>constant-time</b> loop: it always looks at every character, so the time does not depend on the guess.') + ' The attacker sends every candidate for one position ' + samples + ' times and averages the times.' });
    for (var pos = 0; pos < secret.length; pos++) {
      var means = [];
      for (var c = 0; c < 16; c++) {
        var g = known + HEX[c] + '0'.repeat(secret.length - pos - 1), sum = 0;
        for (var s = 0; s < samples; s++) sum += respond(g, r);
        means.push(sum / samples); requests += samples;
      }
      var pick = 0; for (c = 1; c < 16; c++) if (means[c] > means[pick]) pick = c;
      var truth = HEX.indexOf(secret[pos]);
      if (pick === truth) right++;
      known += HEX[pick];
      var why = pick === truth
        ? 'The slowest candidate is <b>' + HEX[pick] + '</b>, and it is right: with it the server compared one more byte before stopping. ' + (mode === 'ct' ? 'With a constant-time compare this is luck (1 chance in 16).' : 'The attacker keeps it and moves on.')
        : 'The slowest candidate is <b>' + HEX[pick] + '</b>, but the secret has <b>' + secret[pos] + '</b> here. ' + (mode === 'ct' ? 'Every guess takes the same time, so the bars show only noise.' : 'The noise (' + noise + ' ns) hid the 10 ns signal; more samples per guess would average it away.');
      frames.push({ pos: pos, means: means, pick: pick, truth: truth, known: known, requests: requests, right: right, note: 'Position ' + (pos + 1) + ': ' + why });
    }
    var all = known === secret;
    frames.push(Object.assign({}, frames[frames.length - 1], {
      note: all ? 'The attacker recovered <b>' + secret + '</b> with ' + requests.toLocaleString() + ' requests. Guessing blindly would need up to 16<sup>' + secret.length + '</sup> = ' + Math.pow(16, secret.length).toLocaleString() + ' tries; the timing leak turned that into 16 × ' + secret.length + ' × ' + samples + '. The fix is one line: <code>MessageDigest.isEqual</code>.'
        : 'The attacker got ' + right + ' of ' + secret.length + ' characters right and does not know which ones. ' + (mode === 'ct' ? 'The constant-time compare leaks nothing about where the guess goes wrong.' : 'Raise the samples per guess: averaging n samples shrinks the noise by √n.')
    }));
    player.set(frames);
  }
  rebuild();
});

/* ------------------------------------------------------------------
   3. Password cracking cost: what the work factor buys
   Model (stated on the page as order-of-magnitude assumptions for ONE high-end GPU):
     SHA-256      2e10 guesses/s
     PBKDF2       2e10 SHA-256 compressions/s, 2 per iteration  -> 1e10 / iterations
     bcrypt       1.8e5 guesses/s at cost 5, halving per +1 cost
     Argon2id     memory-bandwidth bound: 1e12 bytes/s / (3 x m KiB x 1024 x t)
   Defender, one server core (rough): SHA-256 1 us; PBKDF2 0.28 us/iteration; bcrypt 0.07 ms x 2^cost; Argon2id 1 us per KiB per pass
   ------------------------------------------------------------------ */
DSA.viz('p50-crack', function (body, k) {
  var NARROW = p50narrow(), W = NARROW ? 340 : 440;
  var algo = 'bcrypt', param = { sha: 0, pbkdf2: 600000, bcrypt: 10, argon: 19 }, gpus = 8, salted = true, users = 10;
  var SPEC = {
    sha: { name: 'SHA-256, one pass', min: 0, max: 0, step: 1, fmt: function () { return 'none'; } },
    pbkdf2: { name: 'PBKDF2-HMAC-SHA256', min: 1000, max: 2000000, step: 1000, fmt: function (v) { return v.toLocaleString() + ' iterations'; } },
    bcrypt: { name: 'bcrypt', min: 4, max: 16, step: 1, fmt: function (v) { return 'cost ' + v + ' (2^' + v + ' rounds)'; } },
    argon: { name: 'Argon2id, t = 2', min: 1, max: 256, step: 1, fmt: function (v) { return v + ' MiB'; } }
  };
  var seg = k.seg([['sha', 'SHA-256'], ['pbkdf2', 'PBKDF2'], ['bcrypt', 'bcrypt'], ['argon', 'Argon2id']], algo, function (v) {
    algo = v; var s = SPEC[v];
    ps.input.min = s.min; ps.input.max = s.max; ps.input.step = s.step; ps.set(param[v]); ps.input.disabled = v === 'sha'; draw();
  }, { name: 'Hash', help: 'How the stored passwords were hashed. <b>SHA-256</b> is built to be fast, so 8 GPUs try billions of guesses a second and the bars stay short. <b>PBKDF2</b>, <b>bcrypt</b> and <b>Argon2id</b> repeat work on purpose (Argon2id also needs memory per guess), so every bar grows by the same large factor.' });
  var ps = k.slider({ label: 'Work factor', min: 4, max: 16, value: 10, width: 170, fmt: function (v) { return SPEC[algo].fmt(v); }, on: function (v) { param[algo] = v; draw(); },
    help: 'How much work one hash costs: iterations for PBKDF2, the cost for bcrypt (each +1 doubles it), MiB of memory for Argon2id. Raise it and every bar moves right, but "your login cost" climbs by the same factor: you pay it on every login.' });
  var saltSeg = k.seg([['on', 'salted'], ['off', 'no salt']], 'on', function (v) { salted = v === 'on'; draw(); },
    { name: 'Salt', help: '<b>Salted</b>: each of the 10 million users has a random salt, so the attacker must run each list once per user and every time is 10 million times longer. <b>No salt</b>: one pass over a list tests every user at once.' });
  body.appendChild(k.tools(seg, saltSeg));
  body.appendChild(k.tools(ps));
  var DICTS = [
    ['10,000 most common passwords', 1e4],
    ['14 million leaked passwords', 1.4e7],
    ['8 chars, lowercase + digits', Math.pow(36, 8)],
    ['4 random words (diceware)', Math.pow(7776, 4)],
    ['12 random letters + digits', Math.pow(62, 12)]
  ];
  var RH = 46, H = DICTS.length * RH + 34, x0 = 8, x1 = W - 8;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Time to try every password in each list, on a log scale' });
  var rows = DICTS.map(function (d, i) {
    var y = 10 + i * RH;
    var name = p50lab(k, x0, y + 6, d[0], 'ink sans'), time = p50lab(k, x1, y + 6, '', 'end ink');
    var track = k.s('rect', { class: 'p50-track', x: x0, y: y + 16, width: x1 - x0, height: 12, rx: 6 });
    var bar = k.s('rect', { class: 'p50-bar', x: x0, y: y + 16, width: 10, height: 12, rx: 6 });
    svg.appendChild(name); svg.appendChild(time); svg.appendChild(track); svg.appendChild(bar);
    return { time: time, bar: bar };
  });
  var ticks = [['1 s', 0], ['1 day', Math.log10(86400)], ['1 year', Math.log10(3.15e7)], ['1,000 years', Math.log10(3.15e10)]];
  var LMAX = 13;
  ticks.forEach(function (t) {
    var x = x0 + (x1 - x0) * t[1] / LMAX;
    svg.appendChild(k.s('line', { x1: x, x2: x, y1: 18, y2: H - 22, stroke: 'var(--border-strong)', 'stroke-dasharray': '3 4' }));
    svg.appendChild(p50lab(k, Math.min(x, x1 - 40), H - 10, t[0], t[1] === 0 ? '' : 'mid'));
  });
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  body.appendChild(k.stage(svg)); body.appendChild(vars.el); body.appendChild(note);
  function rate(a, v) {            // guesses per second for one GPU
    if (a === 'sha') return 2e10;
    if (a === 'pbkdf2') return 1e10 / v;
    if (a === 'bcrypt') return 1.8e5 * Math.pow(2, 5 - v);
    return 1e12 / (3 * v * 1024 * 1024 * 2);
  }
  function serverMs(a, v) {
    if (a === 'sha') return 0.001;
    if (a === 'pbkdf2') return v * 0.00028;
    if (a === 'bcrypt') return 0.07 * Math.pow(2, v) / 1;
    return v * 1024 * 2 * 0.001;
  }
  function human(sec) {
    if (sec < 1) return 'under 1 s';
    var u = [['years', 3.15e7], ['days', 86400], ['hours', 3600], ['min', 60], ['s', 1]];
    for (var i = 0; i < u.length; i++) if (sec >= u[i][1]) {
      var n = sec / u[i][1];
      if (u[i][0] === 'years' && n >= 1e6) return n.toExponential(1).replace('e+', '×10^') + ' years';
      return (n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString()) + ' ' + u[i][0];
    }
  }
  function draw() {
    var v = param[algo], g = rate(algo, v) * gpus;
    var per = salted ? users * 1e6 : 1;   // with salts, every user is a separate job
    DICTS.forEach(function (d, i) {
      var sec = d[1] * per / g, L = sec <= 1 ? 0 : Math.min(LMAX, Math.log10(sec));
      rows[i].bar.setAttribute('width', Math.max(12, (x1 - x0) * L / LMAX));
      rows[i].bar.setAttribute('class', 'p50-bar ' + (sec < 86400 ? 's-bad' : sec < 3.15e9 ? 's-compare' : 's-done'));
      rows[i].time.textContent = human(sec);
    });
    var ms = serverMs(algo, v);
    vars.set({ 'attacker guesses/s': Math.round(g).toLocaleString(), 'your login cost': ms < 1 ? ms.toFixed(3) + ' ms' : Math.round(ms) + ' ms', 'jobs': salted ? (users + ' M (one per salt)') : '1 (no salt)' });
    var warn = ms > 1000 ? ' Your own login would take over a second: an attacker could exhaust your CPU with login requests.' : '';
    note.firstChild.innerHTML = (algo === 'sha'
      ? 'A plain SHA-256 is built to be fast: ' + gpus + ' GPU' + (gpus > 1 ? 's try' : ' tries') + ' about ' + Math.round(g).toExponential(0).replace('e+', '×10^') + ' passwords a second. '
      : SPEC[algo].name + ' at ' + SPEC[algo].fmt(v) + ' makes every guess cost the attacker what one login costs you, about ' + (ms < 1 ? ms.toFixed(2) : Math.round(ms)) + ' ms of one core. ') +
      (salted ? 'Each user has a different salt, so the attacker must run the whole list once per user: the times above are for all ' + users + ' million users. ' : 'Without salts, one pass over the list tests every user at once, and a precomputed table makes even that pass free. ') +
      (algo === 'sha' ? 'Switch to a slow hash and watch the first two bars.' : 'Compared with one SHA-256, this hash makes the attacker about ' + Math.round(rate('sha', 0) / rate(algo, v)).toLocaleString() + ' times slower. Against one targeted user, the 10,000 most common passwords still take only ' + human(1e4 / g) + ': no hash saves "123456", so also block known-leaked passwords at sign-up.') + warn;
  }
  ps.input.min = 4; ps.input.max = 16; ps.set(10);
  draw();
});

/* ------------------------------------------------------------------
   4. ECB vs CTR on a picture you draw (toy 8-bit block cipher)
   ------------------------------------------------------------------ */
var P50_SBOX = [0xC, 5, 6, 0xB, 9, 0, 0xA, 0xD, 3, 0xE, 0xF, 8, 4, 7, 1, 2];   // the PRESENT cipher's 4-bit S-box
function p50toyCipher(keyStr) {          // a 4-round Feistel network on 8-bit blocks: a real permutation, a toy size
  var kb = p50sha256(p50utf8(keyStr)), rk = [kb[0] & 15, kb[1] & 15, kb[2] & 15, kb[3] & 15];
  return function (x) {
    var L = x >> 4, R = x & 15;
    for (var r = 0; r < 4; r++) { var t = L ^ P50_SBOX[(R ^ rk[r]) & 15] ^ ((R << 1 | R >> 3) & 15); L = R; R = t; }
    return (L << 4) | R;
  };
}
DSA.viz('p50-ecb', function (body, k) {
  var NARROW = p50narrow(), W = NARROW ? 340 : 440, C = 16, R = 12, PB = 4;      // 2x2 pixels of 2 bits = one 8-bit block
  var gap = 10, cs = NARROW ? 10 : Math.floor((W - 2 * gap - 8) / (3 * C) * 10) / 10, pw = cs * C, ph = R * cs + 22;
  var H = NARROW ? 2 * ph + 12 : ph + 4;
  // where each panel goes: one row on wide screens, picture on top and ECB | CTR below on phones
  var spots = NARROW ? [[(W - pw) / 2, 0], [(W - 2 * pw - gap) / 2, ph + 12], [(W - 2 * pw - gap) / 2 + pw + gap, ph + 12]]
                     : [[4, 0], [4 + pw + gap, 0], [4 + 2 * (pw + gap), 0]];
  function pix(b, j) { var bx = b % (C / 2), by = Math.floor(b / (C / 2)); return (2 * by + (j >> 1)) * C + 2 * bx + (j & 1); }   // a block is a 2x2 square
  var img = [], key = 'k1', nonce = 17, brush = 1, painting = false;
  var SMILE = [
    '................', '.....111111.....', '...1111111111...', '..111211112111..', '..111211112111..', '..111111111111..',
    '..113111111311..', '...1133333311...', '....11111111....', '.....111111.....', '................', '................'];
  function preset(rows) { img = []; rows.forEach(function (r) { for (var i = 0; i < C; i++) img.push(r[i] === '.' ? 0 : +r[i]); }); }
  preset(SMILE);
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Your picture, then encrypted in ECB mode, then in CTR mode' });
  var panels = ['your picture', 'ECB', 'CTR'].map(function (t, p) {
    var x = spots[p][0], y0 = spots[p][1], g = k.s('g', { class: p === 0 ? 'p50-paint' : '' }), cells = [];
    svg.appendChild(p50lab(k, x + pw / 2, y0 + 9, t, 'mid ink'));
    for (var i = 0; i < C * R; i++) {
      var r = k.s('rect', { class: 'p50-px c0', x: x + (i % C) * cs, y: y0 + 20 + Math.floor(i / C) * cs, width: cs, height: cs });
      r.dataset.i = i; cells.push(r); g.appendChild(r);
    }
    svg.appendChild(g);
    return cells;
  });
  function paintAt(e) {
    var t = document.elementFromPoint(e.clientX, e.clientY);
    if (!t || !t.dataset || t.dataset.i == null || panels[0].indexOf(t) < 0) return;
    var i = +t.dataset.i; if (img[i] !== brush) { img[i] = brush; draw(); }
  }
  svg.addEventListener('pointerdown', function (e) { painting = true; paintAt(e); });
  svg.addEventListener('pointermove', function (e) { if (painting) paintAt(e); });
  window.addEventListener('pointerup', function () { painting = false; });
  var bseg = k.seg([[0, 'eraser'], [1, 'blue'], [2, 'ink'], [3, 'amber']], 1, function (v) { brush = v; },
    { name: 'Colour', help: 'The colour you paint with; eraser paints the background. Whatever you draw, ECB turns each kind of 2 × 2 block into one fixed ciphertext colour, so the shape stays readable.' });
  body.appendChild(k.tools(bseg,
    k.button('Reset', function () { preset(SMILE); key = 'k1'; draw(); }),
    k.button('Clear', function () { img = img.map(function () { return 0; }); draw(); }),
    k.button('New key', function () { key = 'k' + Math.floor(Math.random() * 1e6); draw(); }, '',
      'Encrypts with a fresh random key. The ECB colours change, but your shape is still there, because equal blocks still give equal ciphertext under the new key. The CTR panel stays noise.')));
  k.explain('Draw on your picture', 'Press and drag on your picture to paint pixels. Every block you change is encrypted again at once, so you can watch a new shape appear in ECB and nowhere in CTR.');
  body.appendChild(k.stage(svg));
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  body.appendChild(vars.el); body.appendChild(note);
  function draw() {
    var E = p50toyCipher(key), nb = C * R / PB, seen = {}, distinctP = {}, ecbOut = [], ctrOut = [];
    for (var b = 0; b < nb; b++) {
      var p = 0; for (var j = 0; j < PB; j++) p = (p << 2) | img[pix(b, j)];
      distinctP[p] = 1;
      var e = E(p), c = p ^ E((nonce + b) & 255);         // CTR: encrypt the counter, XOR it into the data
      seen[e] = 1;
      for (j = 0; j < PB; j++) { ecbOut[pix(b, j)] = e & 7; ctrOut[pix(b, j)] = c & 7; }   // one colour per ciphertext block
    }
    for (var i = 0; i < C * R; i++) {
      panels[0][i].setAttribute('class', 'p50-px c' + img[i]);
      panels[1][i].setAttribute('class', 'p50-px x' + ecbOut[i]);
      panels[2][i].setAttribute('class', 'p50-px x' + ctrOut[i]);
    }
    var nd = Object.keys(distinctP).length;
    vars.set({ blocks: nb, 'different plaintext blocks': nd, 'different ECB blocks': Object.keys(seen).length, key: key, nonce: nonce });
    note.firstChild.innerHTML = 'The picture is ' + nb + ' blocks of 2 × 2 pixels, and only ' + nd + ' of them are different. Each encrypted block is drawn as one colour taken from its value, so equal ciphertext blocks look equal. ECB encrypts each block on its own with the same key, so equal blocks give equal ciphertext: each of the ' + nd + ' kinds of block always becomes the same ciphertext, and the outline of your drawing survives. CTR encrypts a counter (nonce + block number) instead and XORs the result into the data, so every position gets a different mask and equal blocks no longer look equal. Draw on your picture.';
  }
  draw();
});

/* ------------------------------------------------------------------
   5. Diffie-Hellman with small numbers
   ------------------------------------------------------------------ */
function p50modpow(b, e, m) {            // Numbers only; safe while m < 2^26
  var r = 1; b = b % m;
  while (e > 0) { if (e & 1) r = (r * b) % m; b = (b * b) % m; e = Math.floor(e / 2); }
  return r;
}
function p50isPrime(n) { if (n < 2 || n !== Math.floor(n)) return false; for (var d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; }
DSA.viz('p50-dh', function (body, k) {
  var p = 23, g = 5, a = 6, b = 15;
  function num(label, name, v, w, set, help) {
    var f = k.input({ label: label, name: name, value: v, width: w || 70, help: help, on: function (t) { var x = /^\d{1,5}$/.test(String(t).trim()) ? +t : NaN; set(x); run(); } });
    return f;
  }
  var fp = num('prime p', 'Prime p', p, 80, function (x) { p = x; },
    'The public prime, from 5 to 50,000; every result is taken mod p. A bigger p lets the secrets be bigger, and Eve must try exponents one by one: with p = 7919, g = 7 and a = 5000 she needs 5,000 tries, while Alice and Bob still do one modular power each.');
  var fg = num('base g', 'Base g', g, 70, function (x) { g = x; },
    'The public base, 2 ≤ g &lt; p. A good g produces all p − 1 values; a weak one, like g = 2 with p = 23, produces only 11, so the key falls into a smaller set and Eve\'s search gets shorter.');
  var SECRETS = 'Alice\'s and Bob\'s private exponents, from 1 to p − 2; neither is ever sent. Change either one: A or B changes, yet both cards still end with the same key, because (g<sup>b</sup>)<sup>a</sup> = (g<sup>a</sup>)<sup>b</sup> mod p. Eve\'s tries grow with a.';
  var fa = num('Alice secret a', 'Secrets a and b', a, 90, function (x) { a = x; }, SECRETS);
  var fb = num('Bob secret b', 'Secrets a and b', b, 90, function (x) { b = x; }, SECRETS);
  body.appendChild(k.tools(fp, fg, fa, fb));
  body.appendChild(k.tools(
    k.button('Reset', function () { p = 23; g = 5; a = 6; b = 15; fp.input.value = 23; fg.input.value = 5; fa.input.value = 6; fb.input.value = 15; run(); })));
  var alice = k.h('div', { class: 'p50-card' }), wire = k.h('div', { class: 'p50-card eve' }), bob = k.h('div', { class: 'p50-card' });
  body.appendChild(k.h('div', { class: 'p50-cols' }, alice, wire, bob));
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  body.appendChild(note);
  function run() {
    var okP = p50isPrime(p) && p >= 5 && p <= 50000, okG = okP && g >= 2 && g < p, okA = okP && a >= 1 && a < p - 1, okB = okP && b >= 1 && b < p - 1;
    fp.bad(!okP); fg.bad(!okG); fa.bad(!okA); fb.bad(!okB);
    if (!(okP && okG && okA && okB)) { note.firstChild.innerHTML = 'Use a prime p between 5 and 50,000, a base g with 2 ≤ g &lt; p, and secrets from 1 to p − 2.'; return; }
    var A = p50modpow(g, a, p), B = p50modpow(g, b, p), sA = p50modpow(B, a, p), sB = p50modpow(A, b, p);
    // Eve's brute force: find any x with g^x = A
    var x = 1, v = g % p, tries = 1; while (v !== A && tries < p) { v = (v * g) % p; x++; tries++; }
    var eveKey = v === A ? p50modpow(B, x, p) : null;
    // how many different values g can produce (the size of the group g generates)
    var ord = 1, y = g % p; while (y !== 1 && ord < p) { y = (y * g) % p; ord++; }
    alice.innerHTML = '<h5>Alice (secret a)</h5>a = ' + a + '<br>A = g<sup>a</sup> mod p<br>= ' + g + '<sup>' + a + '</sup> mod ' + p + ' = <b>' + A + '</b><br>receives B = ' + B + '<br>key = B<sup>a</sup> mod p<br>= ' + B + '<sup>' + a + '</sup> mod ' + p + ' = <span class="big ok">' + sA + '</span>';
    bob.innerHTML = '<h5>Bob (secret b)</h5>b = ' + b + '<br>B = g<sup>b</sup> mod p<br>= ' + g + '<sup>' + b + '</sup> mod ' + p + ' = <b>' + B + '</b><br>receives A = ' + A + '<br>key = A<sup>b</sup> mod p<br>= ' + A + '<sup>' + b + '</sup> mod ' + p + ' = <span class="big ok">' + sB + '</span>';
    wire.innerHTML = '<h5>Eve sees the wire</h5>p = ' + p + ', g = ' + g + '<br>A = ' + A + ', B = ' + B + '<br>A × B mod p = ' + (A * B % p) + ' <span class="bad">(not the key)</span><br>brute force: tried x = 1, 2, … and found g<sup>' + x + '</sup> = A after <b>' + tries.toLocaleString() + '</b> tries, so her key = ' + (eveKey == null ? '?' : '<span class="bad">' + eveKey + '</span>');
    note.firstChild.innerHTML = 'Both sides computed g<sup>ab</sup> mod p = <b>' + sA + '</b> without ever sending a or b. Eve saw p, g, A and B. To get the key she must find a from A, the <dfn>discrete logarithm</dfn>; here she does it by trying every exponent, ' + tries.toLocaleString() + ' tries. ' +
      (ord < p - 1 ? 'Note: g = ' + g + ' produces only ' + ord + ' different values mod ' + p + ', which makes her search even shorter; real groups are chosen so this cannot happen. ' : 'g = ' + g + ' produces all ' + (p - 1) + ' values from 1 to ' + (p - 1) + '. ') +
      'With a 2048-bit p (or the 255-bit curve X25519) no known method finds a in any useful time, while Alice and Bob still need only one modular power each.';
  }
  run();
});

/* ------------------------------------------------------------------
   6. Toy RSA: key generation, encrypt or sign, and why textbook RSA fails
   ------------------------------------------------------------------ */
function p50gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
DSA.viz('p50-rsa', function (body, k) {
  var P = 61, Q = 53, E = 17, M = 65, mode = 'enc';
  function num(label, v, w, set, help) {
    return k.input({ label: label, name: label === 'public e' ? 'Public e' : 'Primes p and q', value: v, width: w, help: help, on: function (t) { set(/^\d{1,4}$/.test(String(t).trim()) ? +t : NaN); rebuild(); } });
  }
  var PQ = 'The two secret primes, from 3 to 997, whose product is above the message 65. Change them and n, φ and the whole Euclid table change, and so does d: d can only be computed from φ, which needs p and q. Try 101 and 113.';
  var fp = num('prime p', P, 70, function (x) { P = x; }, PQ), fq = num('prime q', Q, 70, function (x) { Q = x; }, PQ);
  var fe = num('public e', E, 70, function (x) { E = x; },
    'The public exponent. It must share no factor with φ, or no d exists and the box turns red. A small e such as 3 makes encryption cheap; the table shows how d is then found from it.');
  var seg = k.seg([['enc', 'encrypt'], ['sign', 'sign']], mode, function (v) { mode = v; rebuild(); },
    { name: 'Encrypt or sign', help: 'The last three steps for the message m = 65. <b>Encrypt</b> uses the public e and only d undoes it. <b>Sign</b> runs the other way: only d makes s, and anyone checks it with e. Each ends with the attack that breaks textbook RSA without padding.' });
  body.appendChild(k.tools(fp, fq, fe));
  body.appendChild(k.tools(seg));
  var gridBox = k.h('div'), vars = k.vars(), grid = null;
  body.appendChild(k.stage(gridBox)); body.appendChild(vars.el);
  var player = k.player({
    interval: 1500,
    draw: function (f) {
      if (grid && f.rows) grid.set({
        v: function (r, c) { return r < f.rowsShown ? (c === 1 && r >= f.rowsShown - 1 && !f.dDone ? '' : f.rows[r][c]) : null; },
        cls: function (r, c) { return r === f.rowsShown - 1 && f.hl ? 'active' : (r < f.rowsShown ? (f.rows[r][2] === f.d && c === 2 && f.dDone ? 'done' : null) : null); }
      });
      vars.set(f.vars);
    }
  });
  function par(x) { return x < 0 ? '(' + x + ')' : x; }
  function bad(msg) {
    gridBox.textContent = ''; grid = null;
    player.set([{ vars: {}, note: msg }, { vars: {}, note: msg }, { vars: {}, note: msg }]);
  }
  function rebuild() {
    var okP = p50isPrime(P) && P >= 3 && P <= 997, okQ = p50isPrime(Q) && Q >= 3 && Q <= 997 && Q !== P;
    fp.bad(!okP); fq.bad(!okQ);
    if (!okP || !okQ) return bad('Pick two different primes p and q between 3 and 997 (try 61 and 53, or 101 and 113).');
    var n = P * Q, phi = (P - 1) * (Q - 1);
    if (n <= M) { fp.bad(true); fq.bad(true); return bad('n = p × q = ' + n + ' must be bigger than the message m = ' + M + ': RSA works on numbers from 0 to n − 1. Pick bigger primes.'); }
    var okE = E >= 3 && E < phi && p50gcd(E, phi) === 1; fe.bad(!okE);
    if (!okE) return bad('e must be between 3 and φ = ' + phi + ' and share no factor with it (gcd(e, φ) = 1). With p = ' + P + ', q = ' + Q + ' try e = ' + [3, 5, 7, 11, 13, 17, 19, 23, 65537].filter(function (x) { return x < phi && p50gcd(x, phi) === 1; }).slice(0, 3).join(', ') + '.');
    // extended Euclid on (phi, E): rows [r, quotient, t]
    var rows = [[phi, '', 0], [E, '', 1]];
    while (rows[rows.length - 1][0] > 1) {
      var r0 = rows[rows.length - 2], r1 = rows[rows.length - 1], q = Math.floor(r0[0] / r1[0]);
      r1[1] = q;
      rows.push([r0[0] - q * r1[0], '', r0[2] - q * r1[2]]);
    }
    var d = ((rows[rows.length - 1][2] % phi) + phi) % phi;
    gridBox.textContent = '';
    grid = k.grid({ rows: rows.length, cols: 3, colHead: ['remainder r', 'quotient', 't'], rowHead: rows.map(function (_, i) { return i; }) });
    gridBox.appendChild(grid.el);
    var frames = [], base = { p: P, q: Q };
    function push(o) { o.rows = rows; o.d = d; frames.push(o); }
    push({ rowsShown: 0, vars: Object.assign({}, base, { n: n }), note: 'Multiply the two secret primes: n = p × q = ' + P + ' × ' + Q + ' = <b>' + n + '</b>. n is public. Recovering p and q from n is <dfn>factoring</dfn>, which is easy for ' + n + ' and out of reach for a 2048-bit n.' });
    push({ rowsShown: 0, vars: Object.assign({}, base, { n: n, 'φ': phi }), note: 'φ = (p − 1)(q − 1) = ' + (P - 1) + ' × ' + (Q - 1) + ' = <b>' + phi + '</b>: how many numbers below n share no factor with it. Only someone who knows p and q can compute φ. The public exponent e = ' + E + ' shares no factor with φ, so it has an inverse.' });
    for (var i = 1; i <= rows.length; i++) {
      var txt = i <= 2 ? (i === 1 ? 'Find d with d × e = 1 (mod φ) by the <dfn>extended Euclidean algorithm</dfn>. Row 0 holds φ, row 1 holds e; t tracks how many e\'s each remainder is worth.' : 'Row 1: r = e = ' + E + ', t = 1.')
        : 'Divide: ' + rows[i - 3][0] + ' = ' + rows[i - 2][1] + ' × ' + rows[i - 2][0] + ' + ' + rows[i - 1][0] + ', and t = ' + par(rows[i - 3][2]) + ' − ' + rows[i - 2][1] + ' × ' + par(rows[i - 2][2]) + ' = ' + rows[i - 1][2] + '.' + (rows[i - 1][0] === 1 ? ' The remainder reached 1, so t × e = 1 (mod φ).' : '');
      push({ rowsShown: i, hl: true, vars: Object.assign({}, base, { n: n, 'φ': phi }), note: txt });
    }
    push({ rowsShown: rows.length, dDone: true, vars: { 'public key': '(n=' + n + ', e=' + E + ')', 'private key': 'd=' + d }, note: 'd = ' + rows[rows.length - 1][2] + ' mod ' + phi + ' = <b>' + d + '</b>. Check: ' + d + ' × ' + E + ' = ' + (d * E) + ' = ' + Math.floor(d * E / phi) + ' × ' + phi + ' + 1. Throw p, q and φ away; keep d secret.' });
    var all = { rowsShown: rows.length, dDone: true };
    if (mode === 'enc') {
      var c = p50modpow(M, E, n), back = p50modpow(c, d, n);
      push(Object.assign({}, all, { vars: { m: M, c: c }, note: 'Encrypt with the public key: c = m<sup>e</sup> mod n = ' + M + '<sup>' + E + '</sup> mod ' + n + ' = <b>' + c + '</b>. Computers do this by <dfn>square-and-multiply</dfn>: about log₂ e squarings, not e − 1 multiplications.' }));
      push(Object.assign({}, all, { vars: { m: M, c: c, 'c^d mod n': back }, note: 'Decrypt with the private key: c<sup>d</sup> mod n = ' + c + '<sup>' + d + '</sup> mod ' + n + ' = <b>' + back + '</b>, the original message. This works because m<sup>ed</sup> = m (mod n) whenever ed = 1 (mod φ).' }));
      var c2 = (c * p50modpow(2, E, n)) % n, m2 = p50modpow(c2, d, n);
      push(Object.assign({}, all, { vars: { c: c, "attacker's c'": c2, 'decrypts to': m2 }, note: 'Why <b>textbook</b> RSA is unsafe. 1: it is deterministic, so the same m always gives ' + c + ' and an attacker can test guesses. 2: it is <dfn>malleable</dfn>: without knowing m, an attacker multiplies c by 2<sup>e</sup> mod n and gets c\' = ' + c2 + ', which decrypts to 2m mod n = <b>' + m2 + '</b>. OAEP padding adds randomness and structure that make both attacks fail.' }));
    } else {
      var s = p50modpow(M, d, n), v = p50modpow(s, E, n);
      push(Object.assign({}, all, { vars: { m: M, signature: s }, note: 'Sign with the private key: s = m<sup>d</sup> mod n = <b>' + s + '</b>. In practice m is a hash of the document, padded with PSS.' }));
      push(Object.assign({}, all, { vars: { m: M, signature: s, 's^e mod n': v }, note: 'Anyone verifies with the public key: s<sup>e</sup> mod n = ' + v + (v === M ? ' = m, so the signature is valid.' : '.') + ' Only the holder of d could have produced s.' }));
      var fs = 2, fm2 = p50modpow(fs, E, n);
      push(Object.assign({}, all, { vars: { 'forged s': fs, 'message it "signs"': fm2 }, note: 'Why textbook signatures fail: an attacker picks any s, say 2, computes m = 2<sup>e</sup> mod n = <b>' + fm2 + '</b>, and now holds a valid pair (m, s) without the private key. The message is junk, but a system that signs or checks raw numbers accepts it. Signing a padded hash (PSS) stops this.' }));
    }
    player.set(frames);
  }
  rebuild();
});

/* ------------------------------------------------------------------
   7. TLS 1.3 handshake as a sequence diagram (RFC 8446 message flow)
   ------------------------------------------------------------------ */
DSA.viz('p50-tls', function (body, k) {
  var NARROW = p50narrow(), W = NARROW ? 340 : 440, mode = 'full';
  var cx = 34, sx = W - 34, ex = W / 2;
  // each message: [from, to, label, protection, client knows, server knows, eve note, caption]
  // protection: plain | hs (handshake keys) | app (application keys) | early (0-RTT keys from the PSK)
  var FLOWS = {
    full: [
      ['C', 'S', 'ClientHello + key_share', 'plain', 'x (secret), X = x·G', '', 'X, versions, cipher suites, server name',
        'The client sends a random value, the versions and cipher suites it supports, and a <dfn>key share</dfn>: X = x·G, the public half of a fresh X25519 key pair (Diffie-Hellman on an elliptic curve). x never leaves the client. Everything here is readable by anyone on the path.'],
      ['S', 'C', 'ServerHello + key_share', 'plain', '', 'y (secret), Y = y·G; shared = y·X', 'Y',
        'The server picks the cipher suite and sends its own share Y = y·G. It can already compute the shared secret y·X. Eve has X and Y, but getting x·y·G from them is the elliptic-curve discrete log problem.'],
      ['S', 'C', 'EncryptedExtensions', 'hs', 'shared = x·Y → handshake keys', 'handshake keys', 'only sizes and timing',
        'Both sides derive <b>handshake keys</b> from the shared secret and a hash of the messages so far (with HKDF). From here on, everything is encrypted: other server settings, such as the application protocol (h2), travel hidden.'],
      ['S', 'C', 'Certificate', 'hs', '', '', 'nothing (encrypted)',
        'The server sends its certificate chain: "this public key belongs to example.com", signed by a CA. In TLS 1.2 this went in the clear; in 1.3 an observer cannot see which certificate was used.'],
      ['S', 'C', 'CertificateVerify', 'hs', 'checks chain + signature', '', 'nothing (encrypted)',
        'The server signs a hash of the whole handshake so far with the certificate\'s private key. This proves it owns the certificate <i>and</i> ties that proof to this connection\'s key shares, so a man in the middle cannot swap in its own share.'],
      ['S', 'C', 'Finished', 'hs', 'checks MAC', 'application keys', 'nothing (encrypted)',
        'Finished is an HMAC over the whole handshake with a key from the handshake secret. If any byte of any earlier message had been changed on the way, the MACs would not match.'],
      ['C', 'S', 'Finished', 'hs', 'application keys', 'checks MAC', 'nothing (encrypted)',
        'The client checks the chain, the signature and the server\'s Finished, then sends its own Finished. One round trip has passed since ClientHello.'],
      ['C', 'S', 'GET /orders', 'app', '', '', 'encrypted record, about its length',
        'The client sends its request right after its Finished: TLS 1.3 needs <b>one round trip</b> before application data (TLS 1.2 needed two). The keys came from x and y, which both sides now delete: a later leak of the server\'s certificate key cannot decrypt this recording. That is <dfn>forward secrecy</dfn>.'],
      ['S', 'C', '200 OK', 'app', '', '', 'encrypted record',
        'Application data flows both ways under the application keys. The server can also send a NewSessionTicket so the next connection can resume with a <dfn>pre-shared key</dfn> (PSK).']
    ],
    zero: [
      ['C', 'S', 'ClientHello + key_share + PSK', 'plain', 'PSK from last ticket', '', 'X, ticket id',
        'A returning client sends ClientHello with a fresh key share <i>and</i> the ticket from last time (the <dfn>pre-shared key</dfn> identity), plus the early_data extension.'],
      ['C', 'S', '(0-RTT) POST /transfer', 'early', 'early keys from PSK', '', 'encrypted, but can be recorded',
        'Without waiting, it sends <b>0-RTT data</b> encrypted with keys derived only from the PSK. The request reaches the server with zero round trips of delay. These keys do not include a fresh Diffie-Hellman, so this data is not forward secret.'],
      ['S', 'C', 'ServerHello + key_share + PSK', 'plain', '', 'accepts PSK; shared = y·X', 'Y',
        'The server finds the ticket, accepts the early data, and replies with its own share. The rest of the connection mixes in a fresh (EC)DHE secret, as in a full handshake.'],
      ['S', 'C', 'EncryptedExtensions', 'hs', 'handshake keys', 'handshake keys', 'nothing (encrypted)',
        'No Certificate or CertificateVerify this time: the PSK already proves this is the same server the client talked to before.'],
      ['S', 'C', 'Finished', 'hs', 'checks MAC', 'application keys', 'nothing (encrypted)', 'The server\'s Finished MAC covers everything so far.'],
      ['C', 'S', 'EndOfEarlyData, Finished', 'hs', 'application keys', 'checks MAC', 'nothing (encrypted)', 'The client marks the end of the early data and finishes. From now on, data uses the normal application keys.'],
      ['S', 'C', '200 OK', 'app', '', '', 'encrypted record', '0-RTT saved one round trip for the first request. The cost is in the next scenario.']
    ],
    replay: [
      ['C', 'S', 'ClientHello + PSK + early data', 'plain', 'PSK', '', 'records every byte',
        'The client sends ClientHello and its 0-RTT request: <b>POST /transfer amount=100</b>. Eve, on the network path, records the bytes. She cannot read them.'],
      ['S', 'C', 'ServerHello ... Finished', 'hs', '', 'executes the transfer', 'nothing new',
        'Server instance 1 accepts the early data and runs the transfer. The handshake completes normally.'],
      ['E', 'S', 'replayed copy', 'early', '', 'decrypts the same request', 'resends the copy',
        'Eve sends the recorded ClientHello and early data again, perhaps to another server instance behind the same name. The 0-RTT data depends only on the PSK, not on anything fresh from the server, so it decrypts correctly again.'],
      ['S', 'E', 'ServerHello ...', 'hs', '', 'executes the transfer twice', 'cannot finish the handshake',
        'Eve cannot complete the handshake (she has no PSK), but it is too late: the server acted on the request before Finished. <b>The transfer ran twice.</b> RFC 8446 says TLS does not protect 0-RTT data against replay across connections.'],
      ['S', 'E', '425 Too Early', 'hs', '', 'refuses early POST', '',
        'The fix: a server that receives a non-idempotent request as early data answers 425 Too Early (RFC 8470) instead of running it. A real client then retries after the handshake; a replayed copy does nothing. Other defences: servers can accept each ticket only once or remember recent ClientHellos (both hard across many machines); applications should allow 0-RTT only for <dfn>idempotent</dfn> requests (safe to run twice, like GET).']
    ]
  };
  var seg = k.seg([['full', 'full handshake (1-RTT)'], ['zero', 'resumption with 0-RTT'], ['replay', '0-RTT replay']], mode, function (v) { mode = v; rebuild(); },
    { name: 'Scenario', help: '<b>Full handshake</b>: a first visit, with a fresh key exchange and the certificate, one round trip before the request. <b>0-RTT</b>: a returning client sends its request in the first message, using a key from last time, so it saves that round trip. <b>Replay</b>: why that saving costs safety: a recorded 0-RTT request can be run twice.' });
  body.appendChild(k.tools(seg));
  var RH = 32, TOP = 40, svg = k.s('svg', { role: 'img', 'aria-label': 'TLS 1.3 handshake messages between client and server' });
  var mid = 'p50tlsar' + Math.floor(Math.random() * 1e6);
  var defs = k.s('defs');
  ['plain', 'hs', 'app', 'early'].forEach(function (p) {
    var cl = { plain: '', hs: 's-compare', app: 's-done', early: 's-frontier' }[p];
    defs.appendChild(k.s('marker', { id: mid + p, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' },
      k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'p50-mk ' + cl })));
  });
  svg.appendChild(defs);
  var g = k.s('g'); svg.appendChild(g);
  var vars = k.vars();
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['', 'plaintext'], ['compare', 'handshake keys'], ['done', 'application keys'], ['frontier', '0-RTT keys (from the PSK)']]));
  body.appendChild(vars.el);
  var arrows = [];
  var player = k.player({
    interval: 1700,
    draw: function (f, i) {
      arrows.forEach(function (a, j) { a.setAttribute('class', 'p50-msg ' + a.dataset.cls + (j > i - 1 ? ' hide' : j < i - 1 ? ' old' : '')); });
      vars.set(f.vars);
    }
  });
  function rebuild() {
    var flow = FLOWS[mode], H = TOP + flow.length * RH + 14, hasE = mode === 'replay';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    g.textContent = ''; arrows = [];
    var heads = [['client', cx], ['server', sx]]; if (hasE) heads.push(['Eve', ex]);
    heads.forEach(function (hd) {
      g.appendChild(k.s('line', { class: 'p50-life', x1: hd[1], x2: hd[1], y1: 26, y2: H - 4 }));
      var gg = k.s('g', { class: 'p50-head' }, k.s('rect', { x: hd[1] - 30, y: 4, width: 60, height: 20, rx: 6 }), p50lab(k, hd[1], 14, hd[0], 'mid ink sans'));
      g.appendChild(gg);
    });
    var cKnow = [], sKnow = [], frames = [{ vars: { client: 'nothing yet', server: 'certificate + private key', eve: 'the network path' },
      note: mode === 'full' ? 'A browser opens https://shop.example. Step through the TLS 1.3 handshake: watch which messages are readable (grey) and which are encrypted, and what each side knows.' : mode === 'zero' ? 'The same client comes back later. It kept a session ticket (a pre-shared key) from the last connection, so it can send data in its very first flight.' : 'Eve records a client\'s 0-RTT flight and plays it back. This is the replay risk RFC 8446 warns about.' }];
    flow.forEach(function (m, i) {
      var y = TOP + i * RH + 18, X = { C: cx, S: sx, E: ex }, x1 = X[m[0]], x2 = X[m[1]];
      var cls = { plain: '', hs: 's-compare', app: 's-done', early: 's-frontier' }[m[3]];
      var dir = x2 > x1 ? 1 : -1;
      var a = k.s('g', { class: 'p50-msg ' + cls },
        k.s('line', { x1: x1 + dir * 2, x2: x2 - dir * 3, y1: y, y2: y, class: cls, 'marker-end': 'url(#' + mid + m[3] + ')' }),
        p50lab(k, (x1 + x2) / 2, y - 9, m[2], 'mid ink sans'));
      a.dataset.cls = cls;
      g.appendChild(a); arrows.push(a);
      if (m[4]) cKnow.push(m[4]); if (m[5]) sKnow.push(m[5]);
      frames.push({ vars: { client: cKnow.length ? cKnow[cKnow.length - 1] : 'nothing yet', server: sKnow.length ? sKnow[sKnow.length - 1] : 'certificate + private key', eve: m[6] || '-' }, note: m[7] });
    });
    player.set(frames);
  }
  rebuild();
});

/* ------------------------------------------------------------------
   8. JWT decoder and validator (all in the page; nothing is sent anywhere)
   ------------------------------------------------------------------ */
var P50_RSA = {          // a deliberately small 1024-bit DEMO key, generated for this page and published: never use it
  n: BigInt('0xdaefd2b7faf89c42c4838c04364b1d844f4c2ff8f75078be4769f2d6a55a40debf2f7c554111fda5241bb6678385a092f5471d9e8f28700ed863dbfe734c809a0503c593cbb020e9b62c69a907b6357e125ff199f27b9e7f4d8888b3f6b31991f023762d5a2d33f1971a3ea381bc356482692b223a37469815fe5a59543af2fd'),
  e: 65537n,
  d: BigInt('0xbdd2ad8aa2e926e2a4ebc15c6d8e971afe7dfa220c9c12f4378adee7c81a06a09a771b7ff79917a8353469e43a1e83e8a70d6fdae818917fed92374dd8bdfdc8f2004a000e217a9df4ea255cee45fb3ae8fad6ded2784f6a4dc0f9133eabdedc789bc3827f49e27782d6c4910d5470c6d52630602ae4f649a59ad3a22ed7e1e9'),
  pem: '-----BEGIN PUBLIC KEY-----\nMIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDa79K3+vicQsSDjAQ2Sx2ET0wv\n+PdQeL5HafLWpVpA3r8vfFVBEf2lJBu2Z4OFoJL1Rx2ejyhwDthj2/5zTICaBQPF\nk8uwIOm2LGmpB7Y1fhJf8Znye55/TYiIs/azGZHwI3YtWi0z8ZcaPqOBvDVkgmkr\nIjo3RpgV/lpZVDry/QIDAQAB\n-----END PUBLIC KEY-----\n'
};
function p50bigPow(b, e, m) { var r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; }
function p50bytesToBig(b) { var h = p50hex(b); return h ? BigInt('0x' + h) : 0n; }
function p50bigToBytes(x, len) { var h = x.toString(16); while (h.length < len * 2) h = '0' + h; var o = new Uint8Array(len); for (var i = 0; i < len; i++) o[i] = parseInt(h.substr(i * 2, 2), 16); return o; }
function p50pkcs1(hash) {                // EMSA-PKCS1-v1_5 for SHA-256, 128-byte modulus
  var di = [0x30, 0x31, 0x30, 0x0d, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01, 0x05, 0x00, 0x04, 0x20];
  var em = new Uint8Array(128); em[0] = 0; em[1] = 1;
  var ps = 128 - 3 - di.length - 32;
  for (var i = 0; i < ps; i++) em[2 + i] = 0xff;
  em[2 + ps] = 0; em.set(di, 3 + ps); em.set(hash, 3 + ps + di.length);
  return em;
}
function p50rs256sign(input) { return p50bigToBytes(p50bigPow(p50bytesToBig(p50pkcs1(p50sha256(p50utf8(input)))), P50_RSA.d, P50_RSA.n), 128); }
function p50rs256verify(input, sig) {
  if (sig.length !== 128) return false;
  var em = p50bigToBytes(p50bigPow(p50bytesToBig(sig), P50_RSA.e, P50_RSA.n), 128);
  return p50ctEq(em, p50pkcs1(p50sha256(p50utf8(input))));
}
DSA.viz('p50-jwt', function (body, k) {
  var SECRET = 'demo-hs256-secret-0123456789abcdef', T0 = 1798761600;   // 2027-01-01T00:00:00Z, the demo "issued at"
  var curSub = null;
  var cfg = { alg: 'HS256', iss: 'https://auth.shop.example', aud: 'orders-api', mins: 5, mode: 'strict' };
  function enc(o) { return p50b64u(p50utf8(JSON.stringify(o))); }
  function make(header, claims, how) {
    var input = enc(header) + '.' + enc(claims), sig;
    if (how === 'hs') sig = p50b64u(p50hmac(p50utf8(SECRET), p50utf8(input)));
    else if (how === 'rs') sig = p50b64u(p50rs256sign(input));
    else if (how === 'pem') sig = p50b64u(p50hmac(p50utf8(P50_RSA.pem), p50utf8(input)));
    else sig = '';
    return input + '.' + sig;
  }
  var claims = { sub: '42', name: 'Ada', role: 'user', iss: 'https://auth.shop.example', aud: 'orders-api', iat: T0, exp: T0 + 900 };
  function C(extra) { return Object.assign({}, claims, extra || {}); }
  var PRESETS = [
    ['Valid HS256', function () { return make({ alg: 'HS256', typ: 'JWT' }, C(), 'hs'); }, { alg: 'HS256', mins: 5 }],
    ['Valid RS256', function () { return make({ alg: 'RS256', typ: 'JWT', kid: 'demo-1' }, C(), 'rs'); }, { alg: 'RS256', mins: 5 }],
    ['Edited payload', function () { var t = make({ alg: 'HS256', typ: 'JWT' }, C(), 'hs').split('.'); return t[0] + '.' + enc(C({ role: 'admin' })) + '.' + t[2]; }, { alg: 'HS256', mins: 5 }],
    ['alg: none', function () { return make({ alg: 'none', typ: 'JWT' }, C({ role: 'admin' }), 'none'); }, { alg: 'HS256', mins: 5 }],
    ['RS256 → HS256 confusion', function () { return make({ alg: 'HS256', typ: 'JWT' }, C({ role: 'admin' }), 'pem'); }, { alg: 'RS256', mins: 5 }],
    ['Wrong audience', function () { return make({ alg: 'HS256', typ: 'JWT' }, C({ aud: 'billing-api' }), 'hs'); }, { alg: 'HS256', mins: 5 }],
    ['Expired', function () { return make({ alg: 'HS256', typ: 'JWT' }, C(), 'hs'); }, { alg: 'HS256', mins: 40 }],
    ['Secret in payload', function () { return make({ alg: 'HS256', typ: 'JWT' }, C({ password: 'hunter2', card: '4111111111111111' }), 'hs'); }, { alg: 'HS256', mins: 5 }]
  ];
  var ta = k.h('textarea', { class: 'p50-ta', spellcheck: 'false', 'aria-label': 'JWT', rows: 4 });
  ta.addEventListener('input', function () { run(); });
  ta.addEventListener('keydown', function (e) { e.stopPropagation(); });
  var presetSeg = k.seg(PRESETS.map(function (p, i) { return [i, p[0]]; }), 0, function (i) { load(i); },
    { name: 'Demo tokens', help: 'Loads a token and sets the server up for it: an HS256 server with a shared secret, or an RS256 server with only the issuer\'s public key. The server expects issuer <code>https://auth.shop.example</code> and audience <code>orders-api</code>, and the clock reads 5 minutes after issue (40 for <b>Expired</b>; tokens live 15 minutes). The two Valid tokens pass; each other one trips a different check below.' });
  var modeSeg = k.seg([['strict', 'strict verifier'], ['naive', 'naive verifier']], cfg.mode, function (v) { cfg.mode = v; run(); },
    { name: 'Verifier', help: '<b>Strict</b> pins the algorithm in its configuration and checks exp, iss and aud. <b>Naive</b> takes the algorithm from the token\'s own header and skips the claims. Four demo tokens turn from rejected to accepted: <b>Wrong audience</b> and <b>Expired</b> because nothing reads the claims, and <b>alg: none</b> and <b>RS256 → HS256 confusion</b> because the attacker chose how their own token is checked.' });
  var taField = k.h('label', { class: 'viz-field', style: { display: 'block' } }, 'Token (paste your own demo token; it never leaves the page)', ta);
  k.explain('Token', 'The raw token: header.payload.signature, each part Base64url. Change one character of the middle part and the token is rejected: either the payload no longer decodes, or it decodes to different claims and the signature check fails, because the signature covers the exact bytes. The <b>Edited payload</b> demo shows the second case.', taField);
  body.appendChild(k.label('Demo tokens'));
  body.appendChild(k.tools(presetSeg));
  body.appendChild(taField);
  body.appendChild(k.tools(modeSeg));
  var tok = k.h('div', { class: 'p50-tok' }), hdr = k.h('pre', { class: 'p50-json' }), pay = k.h('pre', { class: 'p50-json' });
  var checks = k.h('ul', { class: 'p50-checks' }), verdict = k.h('div', { class: 'p50-verdict' });
  body.appendChild(tok);
  body.appendChild(k.h('div', { class: 'grid2', style: { gap: '8px' } }, k.h('div', k.label('Header (decoded)'), hdr), k.h('div', k.label('Payload (decoded)'), pay)));
  body.appendChild(checks); body.appendChild(verdict);
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  body.appendChild(note);
  function load(i) {
    var p = PRESETS[i]; ta.value = p[1]();
    cfg.alg = p[2].alg; cfg.mins = p[2].mins;
    run();
  }
  function parseJson(b) { if (!b) return null; try { var o = JSON.parse(new TextDecoder().decode(b)); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; } }
  function esc(s) { return k.esc(String(s)); }
  function run() {
    var t = ta.value.trim().replace(/\s+/g, ''), parts = t.split('.');
    var list = [], ok = true; curSub = null;
    function add(st, txt) { list.push([st, txt]); if (st === 'fail') ok = false; }
    if (parts.length !== 3) {
      tok.textContent = ''; hdr.textContent = ''; pay.textContent = '';
      add('fail', 'A JWS compact token has exactly three parts separated by dots: header.payload.signature. This has ' + parts.length + '.');
      return show(list, ok, 'Pick a demo token above.');
    }
    tok.innerHTML = '<span class="h">' + esc(parts[0]) + '</span>.<span class="p">' + esc(parts[1]) + '</span>.<span class="s">' + esc(parts[2]) + '</span>';
    var H = parseJson(p50unb64u(parts[0])), P = parseJson(p50unb64u(parts[1])), sig = p50unb64u(parts[2]);
    hdr.textContent = H ? JSON.stringify(H, null, 1) : '(not valid Base64url JSON)';
    pay.textContent = P ? JSON.stringify(P, null, 1) : '(not valid Base64url JSON)';
    curSub = P && P.sub;
    if (!H || !P || !sig) { add('fail', 'Header or payload is not Base64url-encoded JSON, or the signature is not Base64url.'); return show(list, ok, ''); }
    var input = parts[0] + '.' + parts[1], alg = H.alg, now = T0 + cfg.mins * 60, skew = 60;
    var naive = cfg.mode === 'naive';
    var useAlg = naive ? alg : cfg.alg;    // the naive verifier lets the token choose the algorithm
    if (!naive) add(alg === cfg.alg ? 'pass' : 'fail', 'alg in header is <code>' + esc(alg) + '</code>; the server only accepts <code>' + cfg.alg + '</code> (algorithm pinned by configuration, never taken from the token).');
    else add(alg === 'none' ? 'warn' : 'pass', 'Naive: the verifier reads <code>alg: ' + esc(alg) + '</code> from the token and checks the signature that way.');
    var key = cfg.alg === 'HS256' ? SECRET : P50_RSA.pem;   // the one key the server is configured with
    var sigOk = false;
    if (useAlg === 'none') { sigOk = true; add('warn', '<code>alg: none</code> means "no signature". A naive verifier accepts it, and the attacker wrote any claims they liked.'); }
    else if (useAlg === 'HS256') {
      sigOk = p50ctEq(p50hmac(p50utf8(key), p50utf8(input)), sig);
      add(sigOk ? 'pass' : 'fail', 'HMAC-SHA256 over header.payload with the server\'s ' + (cfg.alg === 'HS256' ? 'shared secret' : '<b>RSA public key text</b> used as the HMAC secret') + ': ' + (sigOk ? 'matches.' : 'does not match.') + (sigOk && cfg.alg === 'RS256' ? ' The public key is public, so anyone could have made this tag.' : ''));
    } else if (useAlg === 'RS256') {
      sigOk = cfg.alg === 'RS256' && p50rs256verify(input, sig);
      add(sigOk ? 'pass' : 'fail', 'RSA PKCS#1 v1.5 signature check with the issuer\'s public key: ' + (sigOk ? 'valid.' : cfg.alg === 'RS256' ? 'invalid.' : 'the server has no RSA public key configured.'));
    } else add('fail', 'Unknown algorithm <code>' + esc(useAlg) + '</code>.');
    if (!sigOk) ok = false;
    if (naive) {
      add('skip', 'Naive: does not check exp, iss or aud.');
    } else {
      if (typeof P.exp !== 'number') add('fail', 'No <code>exp</code> claim: a token without an expiry is valid forever.');
      else add(now <= P.exp + skew ? 'pass' : 'fail', 'exp: expires ' + Math.round((P.exp - T0) / 60) + ' min after issue; the clock says ' + cfg.mins + ' min (with 60 s of allowed clock skew). ' + (now <= P.exp + skew ? 'Not expired.' : '<b>Expired.</b>'));
      if (typeof P.nbf === 'number') add(now + skew >= P.nbf ? 'pass' : 'fail', 'nbf (not before): ' + (now + skew >= P.nbf ? 'already valid.' : 'not valid yet.'));
      add(P.iss === cfg.iss ? 'pass' : 'fail', 'iss is <code>' + esc(P.iss) + '</code>, expected <code>' + esc(cfg.iss) + '</code>.');
      var auds = Array.isArray(P.aud) ? P.aud : [P.aud];
      add(auds.indexOf(cfg.aud) >= 0 ? 'pass' : 'fail', 'aud is <code>' + esc(JSON.stringify(P.aud)) + '</code>, this service is <code>' + esc(cfg.aud) + '</code>. ' + (auds.indexOf(cfg.aud) >= 0 ? '' : 'A token minted for another service must not work here.'));
    }
    var secretish = Object.keys(P).filter(function (n) { return /pass|secret|card|ssn|iban|token/i.test(n); });
    if (secretish.length) add('warn', 'The payload contains <code>' + esc(secretish.join(', ')) + '</code>. A JWT is signed, not encrypted: anyone holding it can Base64-decode and read every claim.');
    var msg = naive && ok ? 'The naive verifier accepted this token. ' + (alg === 'none' || (alg === 'HS256' && cfg.alg === 'RS256') ? 'This is the attack: switch to the strict verifier to see it rejected.' : '') : '';
    show(list, ok, msg);
  }
  function show(list, ok, msg) {
    checks.textContent = '';
    list.forEach(function (c) {
      checks.appendChild(k.h('li', { class: c[0] }, k.h('i', { text: { pass: '✓', fail: '✗', warn: '!', skip: '–' }[c[0]] }), k.h('span', { html: c[1] })));
    });
    verdict.className = 'p50-verdict ' + (ok ? 'ok' : 'bad');
    verdict.textContent = ok ? 'Accepted: the request runs as user ' + String(curSub) + '.' : 'Rejected with 401 Unauthorized.';
    note.firstChild.innerHTML = msg || 'The header and payload are only Base64url: the page decodes them without any key. The signature is what a server checks, and the server, not the token, must decide how to check it.';
  }
  load(0);
});

/* ------------------------------------------------------------------
   9. Merkle inclusion proof, RFC 6962 hashing
   ------------------------------------------------------------------ */
DSA.viz('p50-merkle', function (body, k) {
  var NARROW = p50narrow(), W = NARROW ? 340 : 440, names = ['shop.example', 'api.bank', 'mail.org', 'cdn.net', 'blog.dev', 'pay.io'], sel = 2, tamper = false;
  function leafH(s) { return p50sha256(p50cat(new Uint8Array([0]), p50utf8(s))); }
  function nodeH(l, r) { return p50sha256(p50cat(new Uint8Array([1]), l, r)); }
  function split(n) { var x = 1; while (x * 2 < n) x *= 2; return x; }
  // build the tree: returns { id, h, kids:[l,r], lo, hi, depth }
  function build(lo, hi, depth, data) {
    if (hi - lo === 1) return { id: 'L' + lo, h: leafH(data[lo]), lo: lo, hi: hi, depth: depth, leaf: true };
    var kk = split(hi - lo), l = build(lo, lo + kk, depth + 1, data), r = build(lo + kk, hi, depth + 1, data);
    return { id: 'N' + lo + '_' + hi, h: nodeH(l.h, r.h), kids: [l, r], lo: lo, hi: hi, depth: depth };
  }
  var fin = k.input({ label: 'Certificates in the log (2 to 8, comma separated)', name: 'Certificates in the log', value: names.join(', '), width: 260,
    help: 'The log entries, 2 to 8 names. With 3, 5 or 6 the tree is not a perfect binary tree: RFC 6962 splits at the largest power of two below the count, so leaves on the short side get a proof one hash shorter. A proof never needs more than about log₂ n hashes.', on: function (v) {
    var a = String(v).split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var ok = a.length >= 2 && a.length <= 8 && a.every(function (x) { return x.length <= 24; }); fin.bad(!ok);
    if (ok) { names = a; sel = Math.min(sel, a.length - 1); setup(); }
  } });
  var tb = k.button('Tamper with the selected certificate', function () { tamper = !tamper; tb.textContent = tamper ? 'Undo tampering' : 'Tamper with the selected certificate'; draw(); }, '',
    'Adds " (forged)" to the selected certificate\'s name. Its leaf hash changes, every hash you recompute on the way up changes, and the root turns red: one changed byte anywhere is caught at the top.');
  k.explain('Click a leaf', 'Picks the certificate to prove. The amber nodes are the proof the log sends you, one sibling per level, and the path to the root is what you recompute.');
  body.appendChild(k.tools(fin)); body.appendChild(k.tools(tb));
  var stage = k.stage(), out = k.h('div', { class: 'p50-out' }), note = k.h('div', { class: 'viz-note' }, k.h('div'));
  body.appendChild(stage);
  body.appendChild(k.legend([['active', 'the certificate you check'], ['compare', 'proof: sibling hashes sent to you'], ['path', 'recomputed by you'], ['done', 'published root']]));
  body.appendChild(out); body.appendChild(note);
  var graph = null, root = null, all = [], nameEls = [];
  function setup() {
    root = build(0, names.length, 0, names); all = [];
    var maxD = 0;
    (function walk(n) { all.push(n); maxD = Math.max(maxD, n.depth); if (n.kids) n.kids.forEach(walk); })(root);
    var pad = 24, sp = (W - 2 * pad) / Math.max(1, names.length - 1), dy = 58, H = 30 + maxD * dy + 46;
    var pos = {};
    (function place(n) {
      if (n.leaf) pos[n.id] = { x: pad + n.lo * sp, y: 26 + n.depth * dy };
      else { n.kids.forEach(place); pos[n.id] = { x: (pos[n.kids[0].id].x + pos[n.kids[1].id].x) / 2, y: 26 + n.depth * dy }; }
    })(root);
    var nodes = all.map(function (n) { return { id: n.id, x: pos[n.id].x, y: pos[n.id].y, label: p50hex(n.h).slice(0, 4) }; });
    var edges = []; all.forEach(function (n) { if (n.kids) n.kids.forEach(function (c) { edges.push([n.id, c.id]); }); });
    stage.textContent = '';
    graph = k.graph({ w: W, h: H, nodes: nodes, edges: edges, r: 18, label: 'Merkle tree of the log' });
    graph.el.setAttribute('class', 'p50-merkle');
    nameEls = names.map(function (nm, i) {
      var p = pos['L' + i], t = p50lab(k, p.x, p.y + 30 + (names.length > 4 && i % 2 ? 14 : 0), nm.length > 10 ? nm.slice(0, 9) + '…' : nm, 'mid ink sans');
      graph.el.appendChild(t); return t;
    });
    graph.el.setAttribute('class', 'p50-merkle');
    graph.onNode(function (id) { if (id[0] === 'L') { sel = +id.slice(1); tamper = false; tb.textContent = 'Tamper with the selected certificate'; draw(); } });
    stage.appendChild(graph.el);
    draw();
  }
  function draw() {
    var st = {}, proof = [], onPath = {};
    (function walk(n) {                     // the leaf's ancestors, and the sibling at each level
      onPath[n.id] = 1;
      if (n.leaf) return;
      var goLeft = sel < n.kids[1].lo, next = goLeft ? n.kids[0] : n.kids[1], sib = goLeft ? n.kids[1] : n.kids[0];
      proof.unshift({ node: sib, side: goLeft ? 'right' : 'left' });
      walk(next);
    })(root);
    var h = leafH(names[sel] + (tamper ? ' (forged)' : '')), steps = [];
    steps.push('leaf = SHA-256(0x00 ‖ "' + k.esc(names[sel]) + (tamper ? ' (forged)' : '') + '") = <b>' + p50hex(h).slice(0, 8) + '</b>');
    proof.forEach(function (p) {
      h = p.side === 'right' ? nodeH(h, p.node.h) : nodeH(p.node.h, h);
      steps.push('SHA-256(0x01 ‖ ' + (p.side === 'right' ? 'mine ‖ ' + p50hex(p.node.h).slice(0, 4) : p50hex(p.node.h).slice(0, 4) + ' ‖ mine') + ') = <b>' + p50hex(h).slice(0, 8) + '</b>');
    });
    var match = p50ctEq(h, root.h);
    all.forEach(function (n) {
      if (n.id === 'L' + sel) st[n.id] = tamper ? 'bad' : 'active';
      else if (n === root) st[n.id] = match ? 'done' : 'bad';
      else if (onPath[n.id]) st[n.id] = 'path';
      else if (proof.some(function (p) { return p.node === n; })) st[n.id] = 'compare';
      else st[n.id] = 'dim';
    });
    graph.set({ node: st, label: tamper ? (function () { var o = {}; o['L' + sel] = p50hex(leafH(names[sel] + ' (forged)')).slice(0, 4); return o; })() : (function () { var o = {}; o['L' + sel] = p50hex(leafH(names[sel])).slice(0, 4); return o; })() });
    out.innerHTML = '<b>Proof for ' + k.esc(names[sel]) + ':</b> ' + proof.length + ' hash' + (proof.length === 1 ? '' : 'es') + ' (' + proof.map(function (p) { return p50hex(p.node.h).slice(0, 4); }).join(', ') + ')<br>' + steps.join('<br>') +
      '<br>published root ' + p50hex(root.h).slice(0, 8) + ': ' + (match ? '<span class="ok">matches, so this certificate is in the log</span>' : '<span class="bad">does not match: the certificate was changed, or it is not in the log</span>');
    note.firstChild.innerHTML = 'You hold the log\'s signed root and one certificate. The log sends only the ' + proof.length + ' sibling hashes on the way up (amber), and you recompute every node on the path to the root yourself. With ' + names.length + ' entries that is ' + proof.length + ' hashes; with a billion entries it would be about 30, because each level halves the tree. Click another leaf, or tamper with this one.';
  }
  setup();
});
