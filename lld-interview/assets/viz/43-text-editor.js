/* Widgets for pages/43-text-editor.html
   p43-editor    a live mini-editor: type, backspace, move, select, copy, paste, wait, undo, redo, save; the undo
                 and redo stacks drawn as chips, so coalescing, the redo reset, the history limit and the save
                 point can be seen; switch to "every key" or to mementos to compare
   p43-buffer    the text storage inside: a gap buffer (characters jump across the gap when the cursor moves) or
                 a piece table (two buffers and a list of pieces; nothing is ever copied)
   p43-classes   the class diagram (k.classDiagram); tap a class for its job
   p43-flows     three flows as sequence diagrams: typing that merges, paste over a selection, undo
   p43-states    the document's saved state as a state machine (k.stateMachine): Clean, Dirty, the
                 "save changes?" question, Closed; undo back to the save point makes it Clean again
   p43-autosave  an autosave thread and the editing thread (k.sequence): no lock, a snapshot under the lock,
                 and marking the wrong state as saved
   p43-ext       the class diagram with "what changes?" for five extensions
   P43 below is a small JavaScript copy of the design in code/43-text-editor (same commands, same coalescing
   rule, same save point by state id). */

(function () {
  if (document.getElementById('p43-style')) return;
  var st = document.createElement('style');
  st.id = 'p43-style';
  st.textContent =
    '.p43-doc{display:flex;flex-wrap:wrap;align-items:stretch;gap:2px 0;min-height:46px;padding:8px 8px;border:1.5px solid var(--border-strong);border-radius:10px;background:var(--bg-card);font:600 17px/1 var(--mono);color:var(--text)}' +
    '.p43-ch{position:relative;display:inline-flex;align-items:center;justify-content:center;min-width:15px;height:30px;padding:0 1px;cursor:text;border-radius:3px}' +
    '.p43-ch.sp{color:var(--text-soft);font-weight:400}' +
    '.p43-ch.sel{background:color-mix(in srgb,var(--v-frontier) 38%,var(--bg-card))}' +
    '.p43-ch.end{min-width:22px;flex:1 0 22px;justify-content:flex-start}' +
    '.p43-ch.caret::before{content:"";position:absolute;left:-1px;top:2px;bottom:2px;width:2.5px;border-radius:2px;background:var(--accent)}' +
    '.p43-ch.empty{color:var(--text-soft);font:italic 500 13px var(--sans)}' +
    '.p43-stack{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:7px 0 2px;min-height:28px}' +
    '.p43-stack .lbl{font:700 11px var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--text-soft);margin-right:2px;min-width:44px}' +
    '.p43-chip{position:relative;font:600 12.5px/1.35 var(--mono);padding:2px 7px;border-radius:8px;border:1.5px solid var(--border-strong);background:var(--bg-card);color:var(--text);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}' +
    '.p43-chip.s-active,.p43-chip.s-compare,.p43-chip.s-done,.p43-chip.s-bad,.p43-chip.s-frontier,.p43-chip.s-path{border-color:var(--l);background:color-mix(in srgb,var(--f) 20%,var(--bg-card))}' +
    '.p43-chip.s-bad,.p43-chip.s-dim{text-decoration:line-through}' +
    '.p43-chip.s-dim{opacity:.5}' +
    '.p43-chip.none{border-style:dashed;color:var(--text-soft);font-weight:500}' +
    '.p43-chip.base{border-style:dotted;color:var(--text-soft)}' +
    '.p43-chip .tag{display:inline-block;margin-left:5px;padding:0 4px;border-radius:5px;font:700 10.5px var(--sans);background:var(--v-path);color:var(--v-path-ink);text-decoration:none}' +
    '.p43-chip .top{display:inline-block;margin-left:5px;font:700 10.5px var(--sans);color:var(--text-soft)}' +
    '.p43-type input{font-family:var(--mono)}' +
    '.p43-pieces{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:6px 0}' +
    '.p43-pieces .lbl{font:700 11px var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--text-soft);margin-right:2px}' +
    '.p43-pc{font:600 12.5px/1.35 var(--mono);padding:2px 7px;border-radius:8px;border:1.5px solid var(--l,var(--border-strong));background:color-mix(in srgb,var(--f,var(--bg-card)) 18%,var(--bg-card));color:var(--text);white-space:nowrap}' +
    '.p43-pc small{font:600 10.5px var(--sans);color:var(--text-soft);margin-right:4px}' +
    '.p43-doc .p43-ch.s-frontier,.p43-doc .p43-ch.s-done{background:color-mix(in srgb,var(--f) 22%,var(--bg-card));border-bottom:2.5px solid var(--l)}';
  document.head.appendChild(st);
})();

function p43Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p43Chars(n) { return n + (n === 1 ? ' char' : ' chars'); }
function p43Esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function p43Show(t, max) { // a text for a chip: spaces visible, cut to max characters
  var s = String(t).replace(/ /g, '\u00b7').replace(/\n/g, '\u21b5');
  return s.length > max ? s.slice(0, max - 1) + '\u2026' : s;
}

/* ================= the design, in JavaScript (same rules as TextEditor.java) ================= */
var P43 = (function () {
  var WINDOW = 1000;
  function isSpace(c) { return /\s/.test(c); }
  function caret(at) { return { a: at, h: at }; }
  function start(s) { return Math.min(s.a, s.h); }
  function end(s) { return Math.max(s.a, s.h); }
  function ins(pos, text, before, typed, at) { return { kind: 'ins', pos: pos, text: text, before: before, after: caret(pos + text.length), typed: typed, last: at }; }
  function del(pos, len, before, back, at) { return { kind: 'del', pos: pos, len: len, removed: '', before: before, after: caret(pos), back: back, last: at }; }
  function grp(name, parts) { return { kind: 'grp', name: name, parts: parts }; }
  function apply(ed, c) {
    if (c.kind === 'ins') ed.text = ed.text.slice(0, c.pos) + c.text + ed.text.slice(c.pos);
    else if (c.kind === 'del') { c.removed = ed.text.substr(c.pos, c.len); ed.text = ed.text.slice(0, c.pos) + ed.text.slice(c.pos + c.len); }
    else c.parts.forEach(function (p) { apply(ed, p); });
  }
  function revert(ed, c) {
    if (c.kind === 'ins') ed.text = ed.text.slice(0, c.pos) + ed.text.slice(c.pos + c.text.length);
    else if (c.kind === 'del') ed.text = ed.text.slice(0, c.pos) + c.removed + ed.text.slice(c.pos);
    else for (var i = c.parts.length - 1; i >= 0; i--) revert(ed, c.parts[i]);
  }
  function before(c) { return c.kind === 'grp' ? before(c.parts[0]) : c.before; }
  function after(c) { return c.kind === 'grp' ? after(c.parts[c.parts.length - 1]) : c.after; }
  function held(c) { return c.kind === 'ins' ? c.text.length : c.kind === 'del' ? c.removed.length : c.parts.reduce(function (s, p) { return s + held(p); }, 0); }
  function label(c) {
    if (c.kind === 'ins') return '+"' + p43Show(c.text, 12) + '"';
    if (c.kind === 'del') return '\u2212"' + p43Show(c.removed, 12) + '"';
    var last = c.parts[c.parts.length - 1];
    return c.name + ' "' + p43Show(last.text, 8) + '"';
  }
  /* null when `n` may merge into `top`, else the reason it may not (the coalescing rule of the page) */
  function whyNot(top, n) {
    if (top.kind === 'grp') return whyNot(top.parts[top.parts.length - 1], n);
    if (top.kind !== n.kind) return 'it is a different kind of edit';
    if (top.kind === 'ins') {
      if (!top.typed || !n.typed) return 'pasted text is never merged';
      if (n.pos !== top.pos + top.text.length) return 'it is not right after the last key: the cursor moved';
      if (n.last - top.last > WINDOW) return 'it came ' + ((n.last - top.last) / 1000).toFixed(1) + ' s after the last key, more than the 1 s window';
      if (isSpace(top.text.slice(-1)) && !isSpace(n.text.charAt(0))) return 'a new word starts after a space';
      return null;
    }
    if (!top.back || !n.back) return 'only backspaces merge';
    if (n.pos + n.len !== top.pos) return 'it is not right before the last deletion';
    if (n.last - top.last > WINDOW) return 'it came more than 1 s after the last key';
    return null;
  }
  function absorb(top, n) {
    if (top.kind === 'grp') return absorb(top.parts[top.parts.length - 1], n);
    if (top.kind === 'ins') { top.text += n.text; top.after = n.after; top.last = n.last; }
    else { top.removed = n.removed + top.removed; top.pos = n.pos; top.len += n.len; top.after = n.after; top.last = n.last; }
  }

  function Editor(o) {
    o = o || {};
    this.text = ''; this.sel = caret(0); this.undo = []; this.redo = []; this.limit = o.limit || 8; this.merge = o.merge !== false;
    this.next = 1; this.base = 0; this.saved = 0; this.clock = 0; this.clip = ''; this.dropped = 0;
  }
  Editor.prototype.stateId = function () { return this.undo.length ? this.undo[this.undo.length - 1].id : this.base; };
  Editor.prototype.dirty = function () { return this.stateId() !== this.saved; };
  Editor.prototype.seal = function () { if (this.undo.length) this.undo[this.undo.length - 1].sealed = true; };
  /* runs c and records it; returns what happened, for the caption */
  Editor.prototype.run = function (c, sealAfter) {
    var snap = this.text, r = { cleared: this.redo.slice(), merged: false, why: null, dropped: null };
    apply(this, c);
    this.sel = after(c);
    this.redo = [];
    var top = this.undo[this.undo.length - 1];
    if (top && this.merge) {
      r.why = top.sealed ? 'the step on top is sealed (a cursor move, undo, paste or save came in between)' : whyNot(top.cmd, c);
      if (!r.why) { absorb(top.cmd, c); top.id = this.next++; r.merged = true; r.step = top; }
    } else if (top && !this.merge) r.why = 'grouping is off';
    if (!r.merged) {
      var s = { cmd: c, id: this.next++, sealed: false, snap: snap };
      this.undo.push(s); r.step = s;
      if (this.undo.length > this.limit) { var d = this.undo.shift(); this.base = d.id; this.dropped++; r.dropped = d; }
    }
    if (sealAfter) this.seal();
    return r;
  };
  Editor.prototype.type = function (s) {
    this.clock += 100;
    if (this.sel.a === this.sel.h) return this.run(ins(this.sel.h, s, this.sel, true, this.clock));
    var at = start(this.sel);
    return this.run(grp('type', [del(at, end(this.sel) - at, this.sel, false, this.clock), ins(at, s, caret(at), true, this.clock)]));
  };
  Editor.prototype.backspace = function () {
    this.clock += 100;
    if (this.sel.a !== this.sel.h) { var a = start(this.sel); return this.run(del(a, end(this.sel) - a, this.sel, false, this.clock), true); }
    if (this.sel.h === 0) return null;
    return this.run(del(this.sel.h - 1, 1, this.sel, true, this.clock));
  };
  Editor.prototype.select = function (a, h) {
    var n = this.text.length;
    this.sel = { a: Math.max(0, Math.min(n, a)), h: Math.max(0, Math.min(n, h)) };
    this.seal();
  };
  Editor.prototype.copy = function () { if (this.sel.a !== this.sel.h) { this.clip = this.text.slice(start(this.sel), end(this.sel)); return true; } return false; };
  Editor.prototype.paste = function () {
    if (!this.clip) return null;
    this.clock += 100;
    if (this.sel.a === this.sel.h) return this.run(ins(this.sel.h, this.clip, this.sel, false, this.clock), true);
    var at = start(this.sel);
    return this.run(grp('paste', [del(at, end(this.sel) - at, this.sel, false, this.clock), ins(at, this.clip, caret(at), false, this.clock)]), true);
  };
  Editor.prototype.doUndo = function () {
    var s = this.undo.pop(); if (!s) return null;
    s.sealed = true; revert(this, s.cmd); this.sel = before(s.cmd); this.redo.push(s); return s;
  };
  Editor.prototype.doRedo = function () {
    var s = this.redo.pop(); if (!s) return null;
    apply(this, s.cmd); this.sel = after(s.cmd); this.undo.push(s); return s;
  };
  Editor.prototype.save = function () { this.seal(); this.saved = this.stateId(); };
  Editor.prototype.heldCommands = function () { var n = 0; this.undo.concat(this.redo).forEach(function (s) { n += held(s.cmd); }); return n; };
  Editor.prototype.heldMementos = function () { var n = 0; this.undo.concat(this.redo).forEach(function (s) { n += s.snap.length; }); return n; };
  return { Editor: Editor, label: label, held: held, start: start, end: end, WINDOW: WINDOW };
})();

/* ================= the live mini-editor ================= */
DSA.viz('p43-editor', function (body, k) {
  var mode = 'grouped', ed, flash = {}, note = p43Note(k), vars = k.vars();
  var doc = k.h('div', { class: 'p43-doc', role: 'textbox', 'aria-label': 'the document; tap to move the cursor' });
  var stacks = k.h('div');
  k.explain('Tap the text', 'Puts the cursor before the character you tapped (or at the end). A cursor move is not an undo step, so the stacks do not change, but it seals the top step: the next key starts a new one.');

  function reset(msg) {
    ed = new P43.Editor({ limit: 8, merge: mode !== 'perkey' });
    flash = {};
    draw(msg);
  }
  function draw(msg) {
    doc.textContent = '';
    var t = ed.text, s0 = P43.start(ed.sel), s1 = P43.end(ed.sel);
    for (var i = 0; i <= t.length; i++) {
      var ch = i < t.length ? t.charAt(i) : '';
      var cls = 'p43-ch' + (i === t.length ? ' end' : '') + (ch === ' ' ? ' sp' : '') + (i >= s0 && i < s1 ? ' sel' : '') + (i === ed.sel.h ? ' caret' : '');
      var c = k.h('span', { class: cls, text: ch === ' ' ? '\u00b7' : ch, 'data-i': i });
      if (!t.length && i === 0) { c.classList.add('empty'); c.textContent = '(empty: type something)'; }
      doc.appendChild(c);
    }
    stacks.textContent = '';
    var memento = mode === 'memento';
    function chipFor(st, where) {
      var txt = memento ? '"' + p43Show(st.snap, 12) + '"' : P43.label(st.cmd);
      var c = k.h('span', { class: 'p43-chip', text: txt, title: memento ? 'a copy of the whole text before this step' : 'what undo reverses' });
      var f = flash[st.id];
      if (f) c.classList.add('s-' + f);
      if (st.id === ed.saved) c.appendChild(k.h('span', { class: 'tag', text: 'saved' }));
      return c;
    }
    var row = k.h('div', { class: 'p43-stack' }, k.h('span', { class: 'lbl', text: 'undo' }));
    (flash.droppedSteps || []).forEach(function (d) { row.appendChild(k.h('span', { class: 'p43-chip s-dim', text: memento ? '"' + p43Show(d.snap, 8) + '"' : P43.label(d.cmd), title: 'dropped: over the limit of 8' })); });
    var base = k.h('span', { class: 'p43-chip base', text: ed.dropped ? 'older steps gone' : 'start' });
    if (ed.saved === ed.base) base.appendChild(k.h('span', { class: 'tag', text: 'saved' }));
    row.appendChild(base);
    ed.undo.forEach(function (st, i) {
      var c = chipFor(st, 'undo');
      if (i === ed.undo.length - 1) c.appendChild(k.h('span', { class: 'top', text: '\u2190 top' }));
      row.appendChild(c);
    });
    stacks.appendChild(row);
    var rrow = k.h('div', { class: 'p43-stack' }, k.h('span', { class: 'lbl', text: 'redo' }));
    if (!ed.redo.length && !(flash.cleared || []).length) rrow.appendChild(k.h('span', { class: 'p43-chip none', text: 'empty' }));
    (flash.cleared || []).forEach(function (st) { rrow.appendChild(k.h('span', { class: 'p43-chip s-bad', text: memento ? '"' + p43Show(st.snap, 8) + '"' : P43.label(st.cmd), title: 'cleared by the new edit' })); });
    ed.redo.forEach(function (st, i) {
      var c = chipFor(st, 'redo');
      if (i === ed.redo.length - 1) c.appendChild(k.h('span', { class: 'top', text: '\u2190 top' }));
      rrow.appendChild(c);
    });
    stacks.appendChild(rrow);
    vars.set({
      time: (ed.clock / 1000).toFixed(1) + ' s',
      file: ed.dirty() ? 'unsaved changes' : 'saved',
      steps: ed.undo.length + ' of 8',
      clipboard: ed.clip ? '"' + p43Show(ed.clip, 10) + '"' : 'empty',
      'commands hold': p43Chars(ed.heldCommands()),
      'mementos hold': p43Chars(ed.heldMementos())
    });
    if (msg) note.say(msg);
    flash = {};
  }
  function report(r, what) {
    if (!r) return;
    var out = '';
    if (r.merged) { flash[r.step.id] = 'compare'; out = what + ' merged into the step on top: it came right after the last key, within 1 s, and did not start a new word. Undo will remove it together with the rest of the step.'; }
    else { flash[r.step.id] = 'active'; out = what + ' is a new step' + (r.why ? ', because ' + r.why + '.' : '.'); }
    if (r.cleared.length) { flash.cleared = r.cleared; out += ' <b>The redo stack was cleared</b> (' + r.cleared.length + ' step' + (r.cleared.length === 1 ? '' : 's') + ' struck out): they were made for a text that no longer exists, so they can never be redone.'; }
    if (r.dropped) { flash.droppedSteps = [r.dropped]; out += ' The undo stack holds at most 8 steps, so the oldest one was dropped and can no longer be undone.'; }
    return out;
  }
  function typeText(s) {
    if (!s) return;
    if (ed.text.length + s.length > 40) { typeField.bad(true); note.say('This small editor holds at most 40 characters. Press Reset or delete some text first.'); return; }
    typeField.bad(false);
    var keys = s.split(''), merged = 0, steps = 0, reasons = [], last = null, cleared = [], dropped = [];
    keys.forEach(function (ch) {
      var r = ed.type(ch); last = r;
      if (r.cleared.length) cleared = cleared.concat(r.cleared);
      if (r.dropped) dropped.push(r.dropped);
      if (r.merged) { merged++; flash[r.step.id] = 'compare'; }
      else { steps++; flash[r.step.id] = 'active'; if (r.why && reasons.indexOf(r.why) < 0) reasons.push(r.why); }
    });
    var msg = '<b>' + keys.length + ' key' + (keys.length === 1 ? '' : 's') + '</b>, 100 ms apart. ';
    if (mode === 'perkey') msg += 'Grouping is off, so every key is its own step: Undo would remove one letter at a time.';
    else msg += steps + ' new step' + (steps === 1 ? '' : 's') + ', ' + merged + ' key' + (merged === 1 ? '' : 's') + ' merged into the step before.' + (reasons.length ? ' A new step started because ' + reasons.join('; and because ') + '.' : '');
    if (cleared.length) { flash.cleared = cleared; msg += ' <b>The redo stack was cleared</b> (struck out): the first new key made those steps impossible to redo.'; }
    if (dropped.length) { flash.droppedSteps = dropped; msg += ' Only 8 steps are kept, so ' + dropped.length + ' oldest step' + (dropped.length === 1 ? ' was' : 's were') + ' dropped (struck out on the left).'; }
    if (mode === 'memento') msg += ' In memento mode each chip is a full copy of the text before its step: compare the two "hold" counters.';
    draw(msg);
  }

  var typeField = k.input({ label: 'Text to type', value: 'hello world', width: 170, grow: true });
  typeField.classList.add('p43-type');
  typeField.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); typeText(typeField.input.value); } });
  var typeRow = k.tools(typeField, k.button('Type it', function () { typeText(typeField.input.value); }, 'primary'));
  k.explain('Text to type / Type it', 'Types the text one key at a time, 100 ms apart, at the cursor (or over the selection). With grouping on, keys that follow each other merge into one step; a new word after a space, a pause or a cursor move starts a new one. Watch the undo row.', typeRow);

  function move(d) { var p = (ed.sel.a !== ed.sel.h) ? (d < 0 ? P43.start(ed.sel) : P43.end(ed.sel)) : ed.sel.h + d; ed.select(p, p); draw('Cursor at ' + ed.sel.h + '. <b>Not an undo step</b>: the stacks did not change. Undo means "change the text back", and a cursor move changes no text. It did seal the top step, so the next key starts a new one.'); }
  var editRow = k.tools(
    k.button('\u232b Backspace', function () {
      var r = ed.backspace();
      if (!r) { draw('The cursor is at the start, so there is nothing to delete. <b>Nothing is recorded</b>: an undo step that changes nothing would make the next Undo look broken.'); return; }
      draw(report(r, 'The deletion') || '');
    }),
    k.button('\u2190', function () { move(-1); }),
    k.button('\u2192', function () { move(1); }),
    k.button('Select word', function () {
      var t = ed.text, e = ed.sel.h; while (e > 0 && t.charAt(e - 1) === ' ') e--;
      var s = e; while (s > 0 && t.charAt(s - 1) !== ' ') s--;
      if (s === e) { draw('There is no word before the cursor to select.'); return; }
      ed.select(s, e); draw('Selected <b>"' + p43Esc(t.slice(s, e)) + '"</b>: the anchor is at ' + s + ' and the head (the cursor) at ' + e + '. Typing or pasting now replaces it in one step. Selecting is not an undo step either.');
    }),
    k.button('Copy', function () { draw(ed.copy() ? 'Copied <b>"' + p43Esc(ed.clip) + '"</b> to the clipboard. Copying changes no text, so it is not an undo step.' : 'Nothing is selected, so there is nothing to copy. Press Select word first.'); }),
    k.button('Paste', function () {
      var hadSel = ed.sel.a !== ed.sel.h;
      var r = ed.paste();
      if (!r) { draw('The clipboard is empty. Select a word and Copy first.'); return; }
      var m = report(r, 'The paste');
      draw((hadSel ? '<b>Paste over a selection</b> is a delete and an insert, recorded as ONE group step, so one Undo puts the old word back. ' : '') + m);
    }),
    k.button('Wait 2 s', function () { ed.clock += 2000; draw('Two seconds pass with no key. The next key comes more than 1 s after the last one, so it will start a new step even mid-word.'); })
  );
  k.explain('Edit keys', '<b>Backspace</b> deletes the selection or the character before the cursor; backspaces in a row merge. <b>\u2190 \u2192</b> and <b>Select word</b> move the cursor or select the word before it: not undo steps. <b>Copy</b> and <b>Paste</b> use the clipboard; a paste over a selection is one group step. <b>Wait 2 s</b> moves the clock on, so the next key starts a new step.', editRow);

  var histRow = k.tools(
    k.button('Undo', function () {
      var s = ed.doUndo();
      if (!s) { draw('<b>Nothing to undo.</b> The stack is empty, so nothing happens and nothing breaks. A real editor greys out the Undo button here.'); return; }
      flash[s.id] = 'frontier';
      draw('Undo popped <b>' + p43Esc(P43.label(s.cmd)) + '</b>, reversed it, and pushed it on the redo stack. The cursor went back to where it was before that step (' + P43.start(ed.sel) + (ed.sel.a !== ed.sel.h ? ' to ' + P43.end(ed.sel) + ', the old selection' : '') + '). ' + (ed.dirty() ? 'The text differs from the saved one.' : '<b>This is the save point again, so the file is clean.</b>'));
    }),
    k.button('Redo', function () {
      var s = ed.doRedo();
      if (!s) { draw('<b>Nothing to redo.</b> The redo stack is empty: nothing was undone, or a new edit cleared it.'); return; }
      flash[s.id] = 'frontier';
      draw('Redo popped <b>' + p43Esc(P43.label(s.cmd)) + '</b>, applied it again and pushed it back on the undo stack. ' + (ed.dirty() ? '' : '<b>Back at the save point: clean.</b>'));
    }),
    k.button('Save', function () { ed.save(); draw('Saved. The editor remembers <b>which step</b> was on top (tagged <b>saved</b>). Undo or redo back to that step and the file is clean again; any other step is unsaved. The top step is sealed, so new typing starts a new step.'); }),
    k.button('Reset', function () { reset('An empty document and empty stacks. Press <b>Type it</b>.'); })
  );
  k.explain('Undo / Redo / Save', '<b>Undo</b> reverses the top step and moves it to the redo stack; the cursor goes back too. <b>Redo</b> does it again. <b>Save</b> marks the step on top as the save point. Try: type, Save, type, Undo: the file is clean again.', histRow);

  var seg = k.seg([['grouped', 'Grouped'], ['perkey', 'Every key'], ['memento', 'Mementos']], mode, function (v) {
    mode = v;
    reset(v === 'perkey' ? '<b>Every key is a step.</b> Type "hello world": 11 steps, but only 8 are kept, so the oldest are dropped. Undo would remove one letter at a time.' :
      v === 'memento' ? '<b>Mementos:</b> the same grouping, but each step keeps a full copy of the text before it instead of the change. Type twice and compare "commands hold" with "mementos hold".' :
      '<b>Grouped:</b> keys merge into one step while they come right after each other, within 1 s, inside one word.');
  }, { name: 'Grouped / Every key / Mementos', help: 'Grouped merges typing into word-sized steps (the page\u2019s rule). Every key turns grouping off, so each letter is its own step and the 8-step limit is reached fast. Mementos keeps the grouping but shows what a snapshot history stores: a copy of the whole text per step.' });

  doc.addEventListener('click', function (e) {
    var c = e.target.closest('.p43-ch'); if (!c) return;
    var i = +c.getAttribute('data-i'); ed.select(i, i);
    draw('Cursor at ' + i + '. <b>Not an undo step</b>: the stacks did not change. It sealed the top step, so the next key you type starts a new one.');
  });

  body.appendChild(typeRow);
  body.appendChild(editRow);
  body.appendChild(histRow);
  body.appendChild(k.tools(seg));
  body.appendChild(vars.el);
  body.appendChild(k.stage(doc, stacks));
  body.appendChild(k.legend([['active', 'new step'], ['compare', 'merged into'], ['frontier', 'just moved'], ['bad', 'cleared by a new edit'], ['path', 'save point']]));
  body.appendChild(note);
  reset('An empty document. Press <b>Type it</b> to type "hello world", then Undo, Undo, and type again: watch the redo row.');
});

/* ================= the buffer inside: gap buffer or piece table ================= */
DSA.viz('p43-buffer', function (body, k) {
  var CAP = 12, START = 'the cat', LETTERS = 'sun!abcdefgh';
  var mode = 'gap', note = p43Note(k), vars = k.vars(), stage = k.stage();
  var g, pt, nextLetter;
  var tapeA = k.tape({ n: CAP, name: 'the array (12 slots)' });
  var tOrig = k.tape({ name: 'original buffer (read-only)', ptrs: false });
  var tAdd = k.tape({ name: 'add buffer (append-only)', ptrs: false, minN: 1 });
  var pieceRow = k.h('div', { class: 'p43-pieces' }), textRow = k.h('div', { class: 'p43-doc' });
  var typeBtn;

  function resetGap() {
    var cells = START.split('').map(function (c, i) { return { id: 'c' + i, v: c }; });
    g = { arr: cells.concat(new Array(CAP - cells.length).fill(null)), gs: cells.length, ge: CAP, moved: 0, last: 0, uid: cells.length };
  }
  function resetPt() { pt = { orig: START, add: '', pieces: [{ buf: 'orig', from: 0, len: START.length }], cur: START.length, uid: 0 }; }
  function len() { return mode === 'gap' ? CAP - (g.ge - g.gs) : pt.pieces.reduce(function (s, p) { return s + p.len; }, 0); }
  function cur() { return mode === 'gap' ? g.gs : pt.cur; }

  /* ---- gap buffer ---- */
  function gapMove(pos) {
    var n = 0;
    if (g.gs === g.ge) { g.gs = g.ge = pos; g.last = 0; return 0; } // an empty gap moves for free
    while (pos < g.gs) { g.gs--; g.ge--; g.arr[g.ge] = g.arr[g.gs]; g.arr[g.gs] = null; n++; }
    while (pos > g.gs) { g.arr[g.gs] = g.arr[g.ge]; g.arr[g.ge] = null; g.gs++; g.ge++; n++; }
    g.moved += n; g.last = n;
    return n;
  }
  function drawGap(msg) {
    var items = [], cls = [];
    for (var i = 0; i < CAP; i++) {
      var c = g.arr[i];
      if (i >= g.gs && i < g.ge) { items.push({ id: 'gap' + i, label: '' }); cls.push('dim'); }
      else { items.push({ id: c.id, v: c.v, label: c.v === ' ' ? '\u00b7' : c.v }); cls.push(c.fresh ? 'done' : 'frontier'); }
    }
    var ptrs = { cursor: { at: g.gs, color: 'var(--accent)' } };
    if (g.ge < CAP) ptrs['gap end'] = { at: g.ge, color: 'var(--v-compare)' };
    tapeA.set({ items: items, cls: cls, ptrs: ptrs, win: g.ge > g.gs ? [g.gs, g.ge - 1] : null });
    vars.set({ text: '"' + textOf() + '"', gapStart: g.gs, gapEnd: g.ge, 'gap size': g.ge - g.gs, 'copied by this key': g.last, 'copied in all': g.moved });
    note.say(msg);
  }
  function textOf() {
    if (mode === 'gap') return g.arr.filter(function (c, i) { return c && (i < g.gs || i >= g.ge); }).map(function (c) { return c.v; }).join('');
    return pt.pieces.map(function (p) { return (p.buf === 'orig' ? pt.orig : pt.add).substr(p.from, p.len); }).join('');
  }

  /* ---- piece table ---- */
  function ptSplit(pos) { // makes a piece boundary at pos; returns the index of the piece that starts there
    var at = 0;
    for (var i = 0; i < pt.pieces.length; i++) {
      var p = pt.pieces[i];
      if (pos === at) return i;
      if (pos < at + p.len) {
        var a = { buf: p.buf, from: p.from, len: pos - at }, b = { buf: p.buf, from: p.from + (pos - at), len: p.len - (pos - at) };
        pt.pieces.splice(i, 1, a, b); return i + 1;
      }
      at += p.len;
    }
    return pt.pieces.length;
  }
  function ptInsert(ch) {
    var i = ptSplit(pt.cur), prev = pt.pieces[i - 1], merged = false;
    if (prev && prev.buf === 'add' && prev.from + prev.len === pt.add.length) { prev.len++; merged = true; }
    else pt.pieces.splice(i, 0, { buf: 'add', from: pt.add.length, len: 1 });
    pt.add += ch; pt.cur++;
    return merged;
  }
  function ptDelete() {
    ptSplit(pt.cur); var i = ptSplit(pt.cur - 1);
    var p = pt.pieces[i]; p.from++; p.len--; // a piece of length 1 at [cur-1]: drop its character
    if (!p.len) pt.pieces.splice(i, 1);
    pt.cur--;
    ptTidy();
  }
  function ptTidy() { // joins neighbours that continue each other, as a real piece table does
    for (var i = pt.pieces.length - 1; i > 0; i--) {
      var a = pt.pieces[i - 1], b = pt.pieces[i];
      if (a.buf === b.buf && a.from + a.len === b.from) { a.len += b.len; pt.pieces.splice(i, 1); }
    }
    pt.pieces = pt.pieces.filter(function (p) { return p.len > 0; });
  }
  function drawPt(msg, freshPiece) {
    tOrig.set({ items: pt.orig.split('').map(function (c, i) { return { id: 'o' + i, v: c, label: c === ' ' ? '\u00b7' : c }; }), cls: pt.orig.split('').map(function () { return 'frontier'; }) });
    tAdd.set({ items: pt.add ? pt.add.split('').map(function (c, i) { return { id: 'a' + i, v: c, label: c === ' ' ? '\u00b7' : c }; }) : [{ id: 'none', label: '' }], cls: pt.add ? pt.add.split('').map(function () { return 'done'; }) : ['dim'] });
    pieceRow.textContent = '';
    pieceRow.appendChild(k.h('span', { class: 'lbl', text: 'pieces' }));
    pt.pieces.forEach(function (p, i) {
      var c = k.h('span', { class: 'p43-pc s-' + (p.buf === 'orig' ? 'frontier' : 'done') }, k.h('small', { text: p.buf }), p.from + '+' + p.len);
      pieceRow.appendChild(c);
    });
    textRow.textContent = '';
    var at = 0;
    pt.pieces.forEach(function (p) {
      var s = (p.buf === 'orig' ? pt.orig : pt.add).substr(p.from, p.len);
      s.split('').forEach(function (ch) {
        textRow.appendChild(k.h('span', { class: 'p43-ch s-' + (p.buf === 'orig' ? 'frontier' : 'done') + (at === pt.cur ? ' caret' : '') + (ch === ' ' ? ' sp' : ''), text: ch === ' ' ? '\u00b7' : ch }));
        at++;
      });
    });
    textRow.appendChild(k.h('span', { class: 'p43-ch end' + (at === pt.cur ? ' caret' : '') }));
    vars.set({ text: '"' + textOf() + '"', cursor: pt.cur, pieces: pt.pieces.length, 'add buffer': pt.add.length + ' chars', 'chars copied': 0 });
    note.say(msg);
  }

  function draw(msg) { if (mode === 'gap') drawGap(msg); else drawPt(msg); }
  function act(what) {
    var c = cur(), n = len();
    if (what === 'left' || what === 'right' || what === 'home' || what === 'end') {
      var to = what === 'left' ? c - 1 : what === 'right' ? c + 1 : what === 'home' ? 0 : n;
      to = Math.max(0, Math.min(n, to));
      if (to === c) { draw('The cursor is already ' + (to === 0 ? 'at the start.' : 'at the end.')); return; }
      if (mode === 'gap') {
        var full = g.gs === g.ge, moved = gapMove(to);
        if (full) { drawGap('Cursor to ' + to + '. The gap is empty (the array is full), so there is nothing to move. The next key needs a bigger array.'); return; }
        drawGap('Cursor to ' + to + ': the gap moved with it, so <b>' + moved + ' character' + (moved === 1 ? '' : 's') + ' jumped across the gap</b> (watch ' + (moved === 1 ? 'it' : 'them') + ' slide). A move of d positions copies d characters, so jumping from one end of a large file to the other is the slow case.');
      } else {
        pt.cur = to;
        drawPt('Cursor to ' + to + '. In a piece table the cursor is a number: nothing is copied and the pieces do not change until you type.');
      }
      return;
    }
    if (what === 'type') {
      var ch = LETTERS.charAt(nextLetter % LETTERS.length);
      if (mode === 'gap') {
        if (g.ge === g.gs) { drawGap('<b>The gap is full.</b> A real gap buffer now allocates a bigger array (often double the size) and copies everything once; that happens rarely, so typing still costs O(1) per key on average. This drawing stops at 12 slots: press Reset.'); return; }
        g.arr[g.gs] = { id: 'n' + (g.uid++), v: ch, fresh: true }; g.gs++; g.last = 0; nextLetter++;
        drawGap('Typed <b>"' + ch + '"</b>: it went into the first free slot of the gap and gapStart moved up by one. <b>Nothing else was copied.</b> This is why typing at one place is fast: the gap is already where you type.');
      } else {
        if (pt.add.length >= 12) { drawPt('The drawing of the add buffer stops at 12 characters: press Reset.'); return; }
        var merged = ptInsert(ch); nextLetter++;
        drawPt('Typed <b>"' + ch + '"</b>: appended to the end of the add buffer. ' + (merged ? 'The piece before the cursor already ends at the end of the add buffer, so it grew by one.' : 'The piece under the cursor was split in two and a new piece pointing into the add buffer went between them.') + ' The original text was not touched and no character was copied.');
      }
      typeBtn.textContent = 'Type "' + LETTERS.charAt(nextLetter % LETTERS.length) + '"';
      return;
    }
    if (what === 'back') {
      if (c === 0) { draw('The cursor is at the start: nothing to delete.'); return; }
      if (mode === 'gap') { g.gs--; g.arr[g.gs] = null; g.last = 0; drawGap('Backspace: gapStart moved down by one, so the character before the cursor is now part of the gap. Nothing was copied or erased; the slot will be overwritten by the next key.'); }
      else { ptDelete(); drawPt('Backspace: the piece that held that character was shortened (or split). The character is still in its buffer, which is why undo in a piece table can be as cheap as putting the old piece list back.'); }
    }
  }
  var row = k.tools(
    k.button('\u2190', function () { act('left'); }),
    k.button('\u2192', function () { act('right'); }),
    k.button('Home', function () { act('home'); }),
    k.button('End', function () { act('end'); }),
    typeBtn = k.button('Type "s"', function () { act('type'); }, 'primary'),
    k.button('\u232b', function () { act('back'); }),
    k.button('Reset', function () { start(); })
  );
  k.explain('Cursor and key buttons', '<b>\u2190 \u2192 Home End</b> move the cursor. <b>Type</b> types the next letter of "sun!abc\u2026" at the cursor, and <b>\u232b</b> deletes the character before it. In the gap buffer, watch characters jump across the gap when the cursor moves; in the piece table, watch the pieces split while nothing is copied.', row);
  var seg = k.seg([['gap', 'Gap buffer'], ['piece', 'Piece table']], mode, function (v) { mode = v; start(); }, {
    name: 'Gap buffer / Piece table',
    help: 'Switches the storage inside the TextBuffer interface. Both start from "the cat" with the cursor at the end. The gap buffer keeps one array with a hole at the cursor; the piece table keeps the original text, an add buffer and a list of pieces.'
  });
  function start() {
    nextLetter = 0; typeBtn.textContent = 'Type "s"';
    stage.textContent = '';
    if (mode === 'gap') {
      resetGap();
      stage.appendChild(tapeA.el);
      drawGap('"the cat" fills slots 0 to 6; the <b>gap</b> (faded) is slots 7 to 11, right at the cursor. Press <b>Type</b> a few times, then <b>Home</b>: every character before the cursor jumps across the gap.');
    } else {
      resetPt();
      stage.appendChild(tOrig.el); stage.appendChild(tAdd.el); stage.appendChild(pieceRow); stage.appendChild(textRow);
      drawPt('The <b>original buffer</b> holds the file as loaded and never changes. Typed text is appended to the <b>add buffer</b>. The document is the <b>pieces</b> read in order: each says which buffer, where it starts, and how long it is. Press Home, then Type.');
    }
  }
  body.appendChild(k.tools(seg));
  body.appendChild(row);
  body.appendChild(vars.el);
  body.appendChild(stage);
  body.appendChild(k.legend([['frontier', 'from the original file'], ['done', 'typed by you'], ['dim', 'the gap: free slots']]));
  body.appendChild(note);
  start();
});

/* ================= class diagram ================= */
function p43Phone(body) { var w = body.getBoundingClientRect().width || window.innerWidth; return w < 520; }
var P43_POS = {
  wide: { Clipboard: [62, 50], Editor: [222, 78], Selection: [380, 50], TextBuffer: [95, 262], History: [338, 262], GapBuffer: [62, 430], SimpleBuffer: [192, 430], Command: [338, 430], Insert: [250, 590], Delete: [338, 655], Group: [405, 590] },
  phone: { Clipboard: [70, 40], Editor: [220, 40], Selection: [370, 40], TextBuffer: [100, 150], History: [340, 150], GapBuffer: [55, 255], SimpleBuffer: [160, 320], Command: [340, 255], Insert: [255, 360], Delete: [322, 430], Group: [400, 360] }
};
function p43Classes(phone) {
  var P = P43_POS[phone ? 'phone' : 'wide'];
  var C = [
    { id: 'Clipboard', name: 'Clipboard', kind: 'interface', methods: ['+ get(), set(s)'] },
    { id: 'Editor', name: 'Editor', fields: ['- sel: Selection'], methods: ['+ type, backspace', '+ paste, replaceAll', '+ undo, redo', '+ snapshot()'] },
    { id: 'Selection', name: 'Selection', kind: 'record', fields: ['anchor, head'] },
    { id: 'TextBuffer', name: 'TextBuffer', kind: 'interface', methods: ['+ insert(pos, s)', '+ delete(pos, n)'] },
    { id: 'History', name: 'History', fields: ['- undo, redo: stacks', '- savedId'], methods: ['+ push(cmd)', '+ isDirty()'] },
    { id: 'GapBuffer', name: 'GapBuffer', fields: ['- char[] + gap'] },
    { id: 'SimpleBuffer', name: 'SimpleBuffer', fields: ['- StringBuilder'] },
    { id: 'Command', name: 'Command', kind: 'interface', methods: ['+ apply(buf)', '+ revert(buf)', '+ absorb(next)'] },
    { id: 'Insert', name: 'Insert', fields: ['pos, text'] },
    { id: 'Delete', name: 'Delete', fields: ['pos, removed'] },
    { id: 'Group', name: 'Group', fields: ['parts'] }
  ];
  C.forEach(function (c) { c.x = P[c.id][0]; c.y = P[c.id][1]; });
  return C;
}
function p43Rels() {
  return [
    { from: 'Editor', to: 'Clipboard', type: 'association', directed: true },
    { from: 'Editor', to: 'Selection', type: 'association', directed: true },
    { from: 'Editor', to: 'TextBuffer', type: 'composition', label: 'buf' },
    { from: 'Editor', to: 'History', type: 'composition' },
    { from: 'History', to: 'Command', type: 'composition', toMult: '*' },
    { from: 'GapBuffer', to: 'TextBuffer', type: 'implements' },
    { from: 'SimpleBuffer', to: 'TextBuffer', type: 'implements' },
    { from: 'Insert', to: 'Command', type: 'implements' },
    { from: 'Delete', to: 'Command', type: 'implements' },
    { from: 'Group', to: 'Command', type: 'implements' }
  ];
}
var P43_ROLE = {
  Editor: ['Editor (the facade)', 'The one object the user interface talks to: type, backspace, move, select, copy, cut, paste, replace-all, undo, redo, save. It turns each request into a command, runs it, and hands it to History. It owns the cursor and the selection. It does not know how text is stored.', ['TextBuffer', 'History', 'Selection', 'Clipboard']],
  Clipboard: ['Clipboard (interface)', 'Where copied text goes. Behind an interface so tests use an in-memory one and the real app uses the system clipboard. Copying is not an undo step.', ['Editor']],
  Selection: ['Selection (a record)', 'Two numbers: <b>anchor</b>, where the selection started, and <b>head</b>, where the cursor is. Equal means a plain cursor. Keeping the direction matters: Shift+\u2190 after selecting to the right shrinks the selection from the head, not the anchor.', ['Editor']],
  TextBuffer: ['TextBuffer (interface)', '<code>insert(pos, s)</code>, <code>delete(pos, n)</code> that returns the removed text, <code>length()</code> and <code>substring()</code>. Commands only call these, so the storage can change from a StringBuilder to a gap buffer, a piece table or a rope without touching anything else.', ['GapBuffer', 'SimpleBuffer', 'Editor']],
  GapBuffer: ['GapBuffer', 'One array with a gap of free slots at the cursor. Typing writes into the gap: O(1) per key. Moving the cursor d places copies d characters. The default in the code.', ['TextBuffer']],
  SimpleBuffer: ['SimpleBuffer', 'A plain StringBuilder. An insert in the middle shifts everything after it, so it costs O(n) per key. Fine for short texts and for tests; the differential test checks the gap buffer against it.', ['TextBuffer']],
  History: ['History', 'Two stacks of steps. <code>push</code> clears the redo stack, then merges typing into the top step or adds a new one, and drops the oldest past the limit. Every step has an id; <code>savedId</code> is the id that was on top at the last save, so <code>isDirty()</code> is one comparison.', ['Command', 'Editor']],
  Command: ['Command (interface)', '<code>apply(buf)</code> makes the change, <code>revert(buf)</code> reverses it exactly, and <code>absorb(next)</code> lets typing merge into it. Each command also stores the selection before and after, so undo and redo put the cursor back.', ['Insert', 'Delete', 'Group', 'History']],
  Insert: ['Insert', 'Holds a position and the text. Undo deletes that many characters at that position. Nothing else needs storing.', ['Command']],
  Delete: ['Delete', 'Holds a position and a length, and <b>captures the removed text when it runs</b>. Undo inserts that text back. Without the captured text, undo would not know what to put back.', ['Command']],
  Group: ['Group (a macro, the composite pattern)', 'Several commands that run in order and are reversed in the opposite order, as one undo step: paste over a selection (delete + insert), typing over a selection, replace-all.', ['Command']]
};
DSA.viz('p43-classes', function (body, k) {
  var note = p43Note(k), stage = k.stage(), legend = k.h('div'), cd = null, phone = null;
  k.explain('Tap a class', 'Lights up the class and the classes it works with, and the caption says what it holds and does. On a phone the boxes show names only; the members are in the caption and on hover.');
  function build() {
    var p = p43Phone(body); if (p === phone && cd) return; phone = p;
    stage.textContent = '';
    cd = k.classDiagram({ label: 'text editor classes', classes: p43Classes(phone), relations: p43Rels(), maxBox: 200 });
    cd.el.setAttribute('data-help', '');
    cd.onClass(function (id) {
      var r = P43_ROLE[id]; if (!r) return;
      var m = {};
      Object.keys(P43_ROLE).forEach(function (x) { m[x] = 'dim'; });
      r[2].forEach(function (x) { m[x] = 'compare'; });
      m[id] = 'active';
      cd.set(m);
      legend.textContent = ''; legend.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
      note.say('<b>' + r[0] + '.</b> ' + r[1]);
    });
    stage.appendChild(cd.el);
  }
  body.appendChild(stage);
  body.appendChild(legend);
  body.appendChild(note);
  build();
  note.say('<b>Two families meet in Editor.</b> On the left, <b>where text lives</b>: the TextBuffer interface and two ways to store it. On the right, <b>how changes are remembered</b>: History keeps two stacks of Commands, and every Command can reverse itself. Group holds other commands, so a multi-part edit is one step. Tap a class.');
  if ('ResizeObserver' in window) new ResizeObserver(function () { if (p43Phone(body) !== phone) { build(); legend.textContent = ''; } }).observe(body);
});

/* ================= key flows ================= */
function p43SeqWidget(body, k, FLOWS, key, opts) {
  var stage = k.stage(), seq = null;
  function build(kk) {
    stage.textContent = '';
    var ms = FLOWS[kk].msgs.map(function (m, i, a) { // a call with no reply draws as a plain arrow, so no activation bar is left open
      var nx = a[i + 1], replied = nx && nx.kind === 'return' && nx.from === m.to;
      return !m.kind && m.from !== m.to && !replied && i > 0 ? Object.assign({}, m, { kind: 'async' }) : m;
    });
    seq = k.sequence({ actors: FLOWS[kk].actors, messages: ms, label: 'sequence: ' + kk });
    stage.appendChild(seq.el);
    return [{ i: -1, note: FLOWS[kk].intro + ' Press Play, or step with the arrows.' }].concat(FLOWS[kk].msgs.map(function (m, i) { return { i: i, note: m.note }; }));
  }
  body.appendChild(k.tools(k.seg(Object.keys(FLOWS).map(function (x) { return [x, FLOWS[x].label]; }), key, function (v) { player.set(build(v)); }, opts)));
  body.appendChild(stage);
  var player = k.player({ frames: build(key), interval: 1800, draw: function (f) { seq.show(f.i); } });
}
DSA.viz('p43-flows', function (body, k) {
  var UI = { id: 'u', name: 'UI' }, E = { id: 'e', name: 'Editor' }, H = { id: 'h', name: 'History' }, C = { id: 'c', name: 'Command' }, B = { id: 'b', name: 'Buffer' };
  var FLOWS = {
    typing: { label: 'Typing "hi"', actors: [UI, E, C, B, H], intro: 'The document is empty. The user presses <b>h</b>, then <b>i</b> 100 ms later.', msgs: [
      { from: 'u', to: 'e', text: 'type("h")', note: 'The key arrives at the Editor, the facade. The cursor is at 0 and nothing is selected.' },
      { from: 'e', to: 'c', text: 'new Insert(0,"h")', note: 'The Editor makes a command: insert "h" at 0, typed at time 100 ms. It also records the selection before (the cursor at 0).' },
      { from: 'c', to: 'b', text: 'insert(0, "h")', note: 'The command changes the buffer. The Editor moves the cursor to the command\u2019s "after" selection: 1.' },
      { from: 'e', to: 'h', text: 'push(cmd)', note: 'History clears the redo stack (empty already), sees an empty undo stack, and pushes a new step with id 1.' },
      { from: 'u', to: 'e', text: 'type("i")', note: 'The second key, 100 ms later.' },
      { from: 'e', to: 'c', text: 'new Insert(1,"i")', note: 'A second command: insert "i" at 1.' },
      { from: 'c', to: 'b', text: 'insert(1, "i")', note: 'Applied: the buffer now holds "hi".' },
      { from: 'e', to: 'h', text: 'push(cmd)', note: 'History asks the top step whether it can absorb this one.' },
      { from: 'h', to: 'h', text: 'top.absorb(next)', note: 'Same kind, typed, starts right where "h" ended, 100 ms later (inside the 1 s window), not a new word: <b>merged</b>. The top step is now "insert \u2018hi\u2019 at 0" and gets a new id, 2. One Undo removes both letters.' }
    ] },
    paste: { label: 'Paste over a selection', actors: [UI, E, C, B, H], intro: 'The text is "the cat sat", "sat" is selected (8 to 11), and the clipboard holds "cat".', msgs: [
      { from: 'u', to: 'e', text: 'paste()', note: 'The user pastes while "sat" is selected.' },
      { from: 'e', to: 'c', text: 'new Group(\u2026)', note: 'Two changes are needed: delete "sat", then insert "cat". The Editor wraps them in one <b>Group</b>, so they undo together.' },
      { from: 'c', to: 'b', text: 'delete(8, 3)', note: 'The Delete part runs and <b>captures the removed text, "sat"</b>, inside the command. Undo will need it.' },
      { from: 'b', to: 'c', text: '"sat"', kind: 'return', note: 'The buffer returns what it removed.' },
      { from: 'c', to: 'b', text: 'insert(8, "cat")', note: 'The Insert part runs. The text is "the cat cat"; the cursor goes to 11.' },
      { from: 'e', to: 'h', text: 'push(group)', note: 'History clears the redo stack and pushes the group as ONE step. It is sealed: a paste never merges with typing.' }
    ] },
    undo: { label: 'Undo the paste', actors: [UI, E, H, C, B], intro: 'Right after the paste: "the cat cat", cursor at 11. The user presses Undo.', msgs: [
      { from: 'u', to: 'e', text: 'undo()', note: 'Undo arrives at the Editor.' },
      { from: 'e', to: 'h', text: 'undo()', note: 'History pops the top step (the group) and pushes it onto the redo stack.' },
      { from: 'h', to: 'e', text: 'group', kind: 'return', note: 'It returns the command to reverse. If the stack had been empty it would return nothing, and undo would do nothing.' },
      { from: 'e', to: 'c', text: 'revert(buf)', note: 'A group reverses its parts <b>in the opposite order</b>: the last thing done is the first thing undone.' },
      { from: 'c', to: 'b', text: 'delete(8, 3)', note: 'Undo the insert: remove the 3 pasted characters at 8.' },
      { from: 'c', to: 'b', text: 'insert(8, "sat")', note: 'Undo the delete: put back the text it captured, "sat".' },
      { from: 'e', to: 'e', text: 'sel = before()', note: 'The Editor restores the selection from before the paste: "sat" selected, anchor 8, head 11. The user is exactly where they were.' }
    ] }
  };
  p43SeqWidget(body, k, FLOWS, 'typing', { name: 'Flow', help: 'Picks one flow: two keys that merge into one step, a paste over a selection recorded as one group, and the undo of that paste, which reverses the parts in the opposite order and restores the selection.' });
});

/* ================= saved state: a state machine ================= */
DSA.viz('p43-states', function (body, k) {
  var m; // the history model: ids on the undo path, a pointer, the saved id
  function resetModel() { m = { path: [0], at: 0, next: 1, saved: 0 }; }
  resetModel();
  function idNow() { return m.path[m.at]; }
  function preview(op) { // the state id after op, without doing it
    if (op === 'type') return m.next;
    if (op === 'undo') return m.at > 0 ? m.path[m.at - 1] : null;
    if (op === 'redo') return m.at < m.path.length - 1 ? m.path[m.at + 1] : null;
    return idNow();
  }
  var sm = k.stateMachine({
    label: 'saved state of the document',
    states: [
      { id: 'clean', name: 'Clean', x: 70, y: 60, initial: true },
      { id: 'dirty', name: 'Dirty', x: 370, y: 60 },
      { id: 'ask', name: 'SaveChanges?', x: 330, y: 270 },
      { id: 'closed', name: 'Closed', x: 80, y: 270, final: true }
    ],
    transitions: [
      { from: 'clean', to: 'dirty', event: 'change' },
      { from: 'dirty', to: 'clean', event: 'change', guard: function (a) { return !!a && a.clean; }, guardText: 'is saved id' },
      { from: 'dirty', to: 'dirty', event: 'change', guard: function (a) { return !a || !a.clean; }, guardText: 'else', side: 'top' },
      { from: 'dirty', to: 'clean', event: 'save' },
      { from: 'clean', to: 'closed', event: 'close' },
      { from: 'dirty', to: 'ask', event: 'close' },
      { from: 'ask', to: 'dirty', event: 'cancel' },
      { from: 'ask', to: 'closed', event: 'save' },
      { from: 'ask', to: 'closed', event: 'discard' }
    ]
  });
  var vars = k.vars(), note = p43Note(k), line = k.h('div');
  function drawLine() {
    line.textContent = '';
    var row = k.h('div', { class: 'p43-stack' }, k.h('span', { class: 'lbl', text: 'history' }));
    m.path.forEach(function (id, i) {
      var c = k.h('span', { class: 'p43-chip' + (i === m.at ? ' s-active' : i > m.at ? ' s-dim' : ''), text: id === 0 ? 'opened' : 'step ' + id, title: i > m.at ? 'on the redo stack' : '' });
      c.style.textDecoration = 'none';
      if (id === m.saved) c.appendChild(k.h('span', { class: 'tag', text: 'saved' }));
      if (i === m.at) c.appendChild(k.h('span', { class: 'top', text: '\u2190 now' }));
      row.appendChild(c);
    });
    line.appendChild(row);
    vars.set({ state: sm.name(sm.current()), 'state id now': idNow(), 'saved id': m.saved === -1 ? 'none' : m.saved, 'title bar': sm.current() === 'dirty' || sm.current() === 'ask' ? 'notes.txt \u25cf' : 'notes.txt' });
  }
  function apply(op) {
    if (op === 'type') { m.path = m.path.slice(0, m.at + 1); m.path.push(m.next++); m.at++; }
    else if (op === 'undo') m.at--; else if (op === 'redo') m.at++;
  }
  function act(op) {
    var cs = sm.current();
    if (cs === 'closed') { note.say('The document is closed. Press Reset to open it again.'); return; }
    if (op === 'type' || op === 'undo' || op === 'redo') {
      if (cs === 'ask') { sm.fire('change'); note.say('<b>Refused.</b> The "save changes?" dialog is open: the user must answer it before editing. ' + legalNow()); return; }
      var to = preview(op);
      if (to == null) { note.say('<b>Nothing to ' + op + '.</b> No event is sent, so the state stays ' + sm.name(cs) + '.'); return; }
      var wasSaved = m.saved, dropsSave = op === 'type' && m.path.slice(m.at + 1).indexOf(m.saved) >= 0;
      var res = sm.fire('change', { clean: to === m.saved });
      apply(op);
      if (dropsSave) m.saved = -1;
      var why = op === 'type' ? 'A new edit makes a new state, step ' + idNow() + '.' + (dropsSave ? ' <b>It also cleared the redo stack, which held the saved step</b>: the saved text can never be reached by undo or redo again, so only a save makes this clean.' : '') :
        (op === 'undo' ? 'Undo' : 'Redo') + ' moved to ' + (idNow() === 0 ? 'the opened state' : 'step ' + idNow()) + '.';
      var where = res.to === 'clean' ? ' <b>That is the save point, so the document is Clean</b>: the text equals the file on disk, even though edits happened.' : ' The saved state is ' + (wasSaved === -1 || dropsSave ? 'gone' : (wasSaved === 0 ? 'the opened state' : 'step ' + wasSaved)) + ', so the document is Dirty.';
      drawLine(); note.say('<b>' + op + '</b> sent the event <b>change</b>. ' + why + where);
      return;
    }
    var r = sm.fire(op);
    if (!r.ok) { drawLine(); note.say('<b>Refused.</b> ' + p43Esc(r.reason) + '. ' + (op === 'save' && cs === 'clean' ? 'The text already equals the file, so editors grey out Save here. ' : '') + legalNow()); return; }
    if (op === 'save') m.saved = idNow();
    var msgs = {
      save: r.to === 'closed' ? 'Saved, then closed. Nothing is lost.' : 'Saved: the saved id is now ' + idNow() + '. Undo from here and the document is Dirty; redo back and it is Clean again.',
      close: r.to === 'closed' ? 'Closed straight away: the document was Clean, so there is nothing to lose.' : 'The document is Dirty, so closing asks <b>"Save changes?"</b> first. Save, Discard or Cancel.',
      cancel: 'Cancelled: back to editing, still Dirty.',
      discard: 'Closed without saving. The unsaved steps are gone; the file on disk is the saved state.'
    };
    drawLine(); note.say(msgs[op]);
  }
  function legalNow() { var l = sm.legal(); return l.length ? 'Allowed here: ' + l.join(', ') + '.' : 'No event leaves this state.'; }
  var row = k.tools(
    k.button('Type', function () { act('type'); }),
    k.button('Undo', function () { act('undo'); }),
    k.button('Redo', function () { act('redo'); }),
    k.button('Save', function () { act('save'); }),
    k.button('Close', function () { act('close'); }),
    k.button('Cancel', function () { act('cancel'); }),
    k.button('Discard', function () { act('discard'); }),
    k.button('Reset', function () { resetModel(); sm.reset(); drawLine(); note.say('A freshly opened file: Clean, and the saved state is the opened one. Type twice, Save, then Undo and Redo.'); })
  );
  k.explain('Event buttons', '<b>Type, Undo and Redo</b> each change the text, so each sends the event <b>change</b>; the guard checks whether the new state id is the saved one. <b>Save</b> records the current id as saved. <b>Close</b> asks "save changes?" only when Dirty; <b>Cancel</b> and <b>Discard</b> answer it. Refused events flash red.', row);
  body.appendChild(row);
  body.appendChild(vars.el);
  body.appendChild(line);
  body.appendChild(k.stage(sm.el));
  body.appendChild(note);
  drawLine();
  note.say('A freshly opened file is <b>Clean</b>. Type twice, Save, then Undo: Dirty. Redo: Clean again, because the state id is back to the saved one.');
});

/* ================= autosave and the editing thread ================= */
DSA.viz('p43-autosave', function (body, k) {
  var UI = { id: 'u', name: 'UI thread', short: 'UI' }, ED = { id: 'e', name: 'Editor' }, AS = { id: 'a', name: 'Autosave', short: 'Autosave' }, D = { id: 'd', name: 'Disk' };
  var FLOWS = {
    nolock: { label: 'No lock', actors: [UI, ED, AS, D], intro: 'The text is "aaaa". The user runs replace-all "aaaa" \u2192 "bbbb": a group of a delete and an insert. An autosave thread wakes up at the same moment. Nothing is locked.', msgs: [
      { from: 'u', to: 'e', text: 'replaceAll()', note: 'The UI thread starts the group.' },
      { from: 'e', to: 'e', text: 'delete(0, 4)', note: 'The delete part runs. The buffer is now <b>empty</b>: a state that is only correct as the middle of one step.' },
      { from: 'a', to: 'e', text: 'text()', note: 'The autosave thread reads the buffer right now, with no lock.' },
      { from: 'e', to: 'a', text: '""', kind: 'return', note: 'It gets the empty middle state. With a gap buffer or StringBuilder it could even read half-copied characters or fail with an index error, because the array is changing under it.' },
      { from: 'a', to: 'd', text: 'write("")', note: '<b>A torn save.</b> The file on disk is empty, a text the user never had. If the program crashes now, that is what they get back.' },
      { from: 'e', to: 'e', text: 'insert(0,"bbbb")', note: 'The insert part finishes. The editor is fine; the file is not.' }
    ] },
    lock: { label: 'Snapshot under the lock', actors: [UI, ED, AS, D], intro: 'The same two threads. Now every edit runs while holding the editor\u2019s lock, and autosave takes a copy while holding the same lock.', msgs: [
      { from: 'u', to: 'e', text: 'lock + replaceAll', note: 'The UI thread takes the lock and runs the whole group: delete, then insert.' },
      { from: 'a', to: 'e', text: 'snapshot()', note: 'The autosave thread asks for a snapshot. It needs the same lock, so it <b>waits</b> until the group is done.' },
      { from: 'u', to: 'e', text: 'unlock', note: 'The group finished; "bbbb" is in place. The lock is released.' },
      { from: 'e', to: 'a', text: '("bbbb", id 7)', kind: 'return', note: 'Autosave gets an <b>immutable copy</b> of the whole text and the state id it belongs to, 7. Copying 4 characters (or a few megabytes) takes far less time than writing a file.' },
      { from: 'a', to: 'd', text: 'write("bbbb")', note: 'The slow write happens <b>outside the lock</b>, from the copy. The user keeps typing meanwhile; the copy cannot change.' },
      { from: 'a', to: 'e', text: 'markSaved(7)', note: 'Autosave marks state 7 as saved. If the user is still at 7, the document is Clean.' }
    ] },
    wrongid: { label: 'Wrong save point', actors: [UI, ED, AS, D], intro: 'The text is "one" (state 5). Autosave takes its snapshot, and the user types "two" while the file is being written.', msgs: [
      { from: 'a', to: 'e', text: 'snapshot()', note: 'Autosave copies "one", state id 5, under the lock.' },
      { from: 'u', to: 'e', text: 'type("two")', note: 'While the slow write runs, the user types "two". The state is now 6.' },
      { from: 'a', to: 'd', text: 'write("one")', note: 'The disk gets "one", which is what was copied.' },
      { from: 'a', to: 'e', text: 'markSaved(now)', note: '<b>The bug:</b> marking the CURRENT state (6) as saved. The editor now shows Clean, but "onetwo" is not on disk. Close without a prompt, and "two" is lost.' },
      { from: 'a', to: 'e', text: 'markSaved(5)', note: '<b>The fix:</b> mark the state that was WRITTEN, the id from the snapshot. The editor stays Dirty at 6, the close prompt still appears, and undo back to 5 shows Clean. The Java and Python tests check exactly this.' }
    ] }
  };
  p43SeqWidget(body, k, FLOWS, 'nolock', { name: 'Scheme', help: 'Picks how autosave reads the text: with no lock (it can save a half-applied edit), with a snapshot taken under the editor\u2019s lock and written outside it, or the subtle bug of marking the current state as saved instead of the one written.' });
});

/* ================= extensions ================= */
DSA.viz('p43-ext', function (body, k) {
  var phone = p43Phone(body);
  var POS = phone ?
    { Editor: [195, 40], TextBuffer: [365, 40], History: [330, 140], Command: [330, 240], Group: [330, 335], X1: [95, 165], X2: [95, 290] } :
    { Editor: [190, 60], TextBuffer: [368, 60], History: [335, 205], Command: [335, 335], Group: [335, 455], X1: [95, 235], X2: [95, 385] };
  var CORE = ['Editor', 'TextBuffer', 'History', 'Command', 'Group'];
  var EXT = { cursors: ['Cursors'], find: ['Finder'], listen: ['Listener', 'Highlighter'], collab: ['SyncClient'], persist: ['HistoryStore'] };
  function at(id, p) { return { x: POS[p][0], y: POS[p][1] }; }
  var classes = [
    Object.assign({ id: 'Editor', name: 'Editor', methods: ['+ type, paste, undo'] }, at('Editor', 'Editor')),
    Object.assign({ id: 'TextBuffer', name: 'TextBuffer', kind: 'interface' }, at('TextBuffer', 'TextBuffer')),
    Object.assign({ id: 'History', name: 'History', fields: ['- undo, redo'] }, at('History', 'History')),
    Object.assign({ id: 'Command', name: 'Command', kind: 'interface' }, at('Command', 'Command')),
    Object.assign({ id: 'Group', name: 'Group', fields: ['parts'] }, at('Group', 'Group')),
    Object.assign({ id: 'Cursors', name: 'Cursors', fields: ['- list: Selection[]'] }, at('Cursors', 'X1')),
    Object.assign({ id: 'Finder', name: 'Finder', kind: 'interface', methods: ['+ matches(text)'] }, at('Finder', 'X1')),
    Object.assign({ id: 'Listener', name: 'Listener', kind: 'interface', methods: ['+ changed(range)'] }, at('Listener', 'X1')),
    Object.assign({ id: 'Highlighter', name: 'Highlighter' }, at('Highlighter', 'X2')),
    Object.assign({ id: 'SyncClient', name: 'SyncClient', fields: ['- server revision'] }, at('SyncClient', 'X1')),
    Object.assign({ id: 'HistoryStore', name: 'HistoryStore', methods: ['+ save(steps)'] }, at('HistoryStore', 'X1'))
  ];
  var rels = [
    { from: 'Editor', to: 'TextBuffer', type: 'composition' },
    { from: 'Editor', to: 'History', type: 'composition' },
    { from: 'History', to: 'Command', type: 'composition', toMult: '*' },
    { from: 'Group', to: 'Command', type: 'implements' },
    { from: 'Editor', to: 'Cursors', type: 'composition' },
    { from: 'Editor', to: 'Finder', type: 'dependency' },
    { from: 'Editor', to: 'Listener', type: 'association', directed: true, label: 'notifies' },
    { from: 'Highlighter', to: 'Listener', type: 'implements' },
    { from: 'Editor', to: 'SyncClient', type: 'association', directed: true },
    { from: 'History', to: 'HistoryStore', type: 'dependency' }
  ];
  var cd = k.classDiagram({ label: 'text editor classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CASES = {
    now: { changed: [], added: [], say: '<b>Today:</b> the core in five classes (Clipboard, Selection and the concrete commands are left out to make room). Pick an extension to see which classes change and what is new.' },
    cursors: { changed: ['Editor', 'Group'], added: ['Cursors'], say: '<b>Multiple cursors.</b> The Editor holds a list of selections instead of one. A key becomes a <b>Group</b> with one Insert per cursor, applied from the rightmost cursor to the leftmost so earlier positions stay valid, and undone as one step. Coalescing now merges a group into a group. TextBuffer, History and Command do not change.' },
    find: { changed: ['Editor'], added: ['Finder'], say: '<b>Find and replace.</b> A <b>Finder</b> (plain text, whole word, regular expression: a strategy) returns the match ranges. "Replace" is a Group of a Delete and an Insert; "replace all" is a Group of all of them, applied from the right, one undo step. Only the Editor learns new methods.' },
    listen: { changed: ['Editor'], added: ['Listener', 'Highlighter'], say: '<b>Syntax highlighting (the observer pattern).</b> After every apply, revert or redo, the Editor tells its <b>Listeners</b> which range changed. The <b>Highlighter</b> re-colours only the lines touched. Undo must notify too, or the colours go stale. Commands and buffers do not change.' },
    collab: { changed: ['Editor', 'History', 'Command'], added: ['SyncClient'], say: '<b>Collaborative editing.</b> Edits from other people arrive while you type, so a position in your command may be wrong by the time it is sent or undone. Commands must be <b>transformed</b> against remote edits (operational transformation) or positions replaced by character ids (a CRDT), and undo removes only <b>your own</b> edits. DSA page 51 teaches both.' },
    persist: { changed: ['History', 'Command'], added: ['HistoryStore'], say: '<b>Undo history that survives a restart.</b> Commands must become plain data (kind, position, text), not objects holding references, so they can be written out. A <b>HistoryStore</b> saves them with the file\u2019s content hash, and on reopen the history is used only if the file still matches. History learns to load and save.' }
  };
  var note = p43Note(k);
  function show(key) {
    var cs = CASES[key], mm = {};
    CORE.forEach(function (id) { mm[id] = key === 'now' ? null : 'dim'; });
    Object.keys(EXT).forEach(function (x) { EXT[x].forEach(function (id) { mm[id] = 'gone'; }); });
    cs.changed.forEach(function (id) { mm[id] = 'active'; });
    cs.added.forEach(function (id) { mm[id] = 'done'; });
    cd.set(mm);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['cursors', 'Multi-cursor'], ['find', 'Find/replace'], ['listen', 'Highlighting'], ['collab', 'Collaborative'], ['persist', 'Saved history']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. Purple classes must change, green ones are new, and faded ones are untouched.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
