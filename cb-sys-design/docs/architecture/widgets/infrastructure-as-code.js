/* Plan/apply simulator: code vs state vs cloud, console drift, plan diff, revert/codify, state lock race, in-place vs immutable update. */
SD.widget('infrastructure-as-code', function (root, ctx) {
  const { el, svg } = ctx;
  const BASE = [
    { id: 'sg', addr: 'aws_security_group.web', short: 'sg.web', key: 'ssh from', v: '10.0.0.0/8', bad: '0.0.0.0/0', mode: 'update' },
    { id: 's3', addr: 'aws_s3_bucket_public_access_block.logs', short: 's3.logs', key: 'public', v: 'blocked', bad: 'ALLOWED', mode: 'update' },
    { id: 'ec2', addr: 'aws_instance.web', short: 'ec2.web', key: 'type', v: 't3.small', bad: 't3.xlarge', mode: 'type' },
    { id: 'db', addr: 'aws_db_instance.main', short: 'rds.main', key: 'multi_az', v: 'true', bad: 'false', mode: 'update' }
  ];
  let gen = 0, timers = [];
  const st = { rows: [], serial: 12, lock: null, locking: true, immutable: false, lastExit: '–', downtime: '–', planned: null };

  function reset() {
    st.rows = BASE.map((r) => ({ ...r, code: r.v, state: r.v, cloud: r.v }));
    st.serial = 12; st.lock = null; st.lastExit = '–'; st.downtime = '–'; st.planned = null;
  }

  function build(narrow) {
    const my = ++gen;
    timers.forEach(clearTimeout); timers = [];
    root.innerHTML = '';
    if (!st.rows.length) reset();
    const W = narrow ? 360 : 640, F = narrow ? 14 : 15, F2 = 13;
    const NX = 4, C0 = narrow ? 96 : 220, CW = narrow ? 87 : 138, RH = narrow ? 50 : 44, TOP = 58;
    const cols = ['code', 'state', 'cloud'], heads = narrow ? ['Code', 'State', 'Cloud'] : ['Code (wanted)', 'State (recorded)', 'Cloud (real)'];

    const bClick = el('button', { class: 'btn', text: '🖱 Change by hand (console)' });
    const bPlan = el('button', { class: 'btn primary', text: '▶ Plan (show differences)' });
    const bRevert = el('button', { class: 'btn', text: '⟲ Apply: cloud back to code' });
    const bCodify = el('button', { class: 'btn', text: '✎ Codify: code follows cloud' });
    const bEdit = el('button', { class: 'btn', text: '✍ Code change: resize server' });
    const bMode = el('button', { class: 'btn', text: '' });
    const bRace = el('button', { class: 'btn', text: '👥 Two people apply at once' });
    const bLock = el('button', { class: 'btn', text: '' });
    const bReset = el('button', { class: 'btn', text: 'Reset' });
    root.append(el('div', { class: 'w-controls' }, bClick, bPlan, bRevert, bCodify, bEdit, bMode, bRace, bLock, bReset));

    const stage = el('div', { class: 'w-stage' });
    const H = TOP + RH * 5 + 10;
    const S_ = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Code, state and cloud for each resource' });
    stage.append(S_); root.append(stage);
    const planBox = el('pre', { class: 'w-log', style: { fontFamily: 'var(--mono)', fontSize: '13px', whiteSpace: 'pre-wrap', margin: '8px 0 0', minHeight: '3em' } });
    const stats = el('div', { class: 'w-stats' });
    const log = el('div', { class: 'w-log', 'aria-live': 'polite' });
    root.append(planBox, stats, log);

    const T = (x, y, txt, o) => svg('text', { x, y, 'text-anchor': (o && o.a) || 'start', fill: (o && o.fill) || 'var(--text)', style: `font:${(o && o.w) || 600} ${(o && o.f) || F}px var(${o && o.mono ? '--mono' : '--sans'})`, text: txt });
    const lockT = T(W - 6, 20, '', { a: 'end', f: F2, w: 700 });
    S_.append(T(NX, 20, narrow ? 'resource' : 'resource · attribute', { f: F2, fill: 'var(--text-3)' }), lockT);
    heads.forEach((h, j) => S_.append(T(C0 + j * CW + CW / 2, 46, h, { a: 'middle', f: F2, w: 700, fill: 'var(--text-3)' })));
    const cells = [];
    for (let i = 0; i < 5; i++) {
      const y = TOP + i * RH;
      const name = T(NX, y + (narrow ? 20 : RH / 2 + 2), '', { mono: true, w: 700, f: narrow ? F2 : F });
      const key = T(NX, y + (narrow ? 38 : RH / 2 + 18), '', { f: F2, fill: 'var(--text-3)' });
      const boxes = cols.map((c, j) => {
        const r = svg('rect', { x: C0 + j * CW + 3, y: y + 5, width: CW - 6, height: RH - 10, rx: 6, fill: 'var(--surface-2)', stroke: 'var(--border)' });
        const t = T(C0 + j * CW + CW / 2, y + RH / 2 + 5, '', { a: 'middle', mono: true, f: F2, w: 700 });
        S_.append(r, t); return { r, t };
      });
      S_.append(name, key);
      cells.push({ name, key, boxes });
    }

    function paint() {
      cells.forEach((c, i) => {
        const r = st.rows[i];
        c.name.textContent = r ? (narrow ? r.short : r.addr.replace('aws_', '').replace('_public_access_block', '_pab')) : '';
        c.key.textContent = r ? (r.untracked ? 'created in console' : r.key) : '';
        c.boxes.forEach((b, j) => {
          const v = r ? r[cols[j]] : null;
          b.r.setAttribute('opacity', r ? 1 : 0);
          b.t.textContent = r ? (v === null ? '—' : v) : '';
          const drift = r && v !== null && j === 2 && r.cloud !== r.code;
          const stale = r && j === 1 && r.state !== r.cloud;
          b.r.setAttribute('stroke', drift ? 'var(--err)' : stale ? 'var(--warn)' : 'var(--border)');
          b.r.setAttribute('stroke-width', drift || stale ? 2.5 : 1);
          b.t.setAttribute('fill', drift ? 'var(--err)' : v === null ? 'var(--text-3)' : 'var(--text)');
        });
      });
      lockT.textContent = st.lock ? '🔒 ' + st.lock : (st.locking ? 'lock: free' : 'locking OFF');
      lockT.setAttribute('fill', st.lock ? 'var(--warn)' : st.locking ? 'var(--ok)' : 'var(--err)');
      bMode.textContent = st.immutable ? '♻ Server updates: replace' : '🔧 Server updates: in place';
      bLock.textContent = st.locking ? '🔒 Locking: on' : '🔓 Locking: off';
      const drifted = st.rows.filter((r) => !r.untracked && r.cloud !== r.code).length;
      const unmanaged = st.rows.filter((r) => r.untracked && r.code === null).length;
      stats.innerHTML = '';
      [['resources that differ from the code (drift)', drifted], ['resources no code or state knows (plan cannot see them)', unmanaged], ['last plan exit code (0 = same, 2 = differences)', st.lastExit], ['state version (serial)', st.serial], ['downtime of last server change', st.downtime]]
        .forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));
    }
    function say(t) { if (my !== gen) return; log.prepend(el('div', { html: t })); while (log.children.length > 25) log.lastChild.remove(); }
    const later = (ms, f) => timers.push(setTimeout(() => { if (my === gen) f(); }, ctx.reduced ? 0 : ms));

    function plan() {
      // refresh: state learns what the cloud really has (managed resources only)
      const lines = [];
      st.rows.forEach((r) => {
        if (r.untracked && r.code === null) return;
        r.state = r.cloud;
        if (r.cloud === r.code) return;
        if (r.mode === 'type' && st.immutable) lines.push(`-/+ ${r.addr} (replace: new instance from image)\n      ${r.key}: "${r.cloud}" → "${r.code}"`);
        else lines.push(`  ~ ${r.addr} (update in-place)\n      ${r.key}: "${r.cloud}" → "${r.code}"`);
      });
      const n = lines.length;
      st.lastExit = n ? '2 (changes)' : '0 (clean)';
      st.planned = n ? lines : null;
      planBox.textContent = n ? lines.join('\n') + `\n\nPlan: 0 to add, ${lines.filter((l) => l.startsWith('  ~')).length} to change, 0 to destroy` + (lines.some((l) => l.startsWith('-/+')) ? ' (+1 replace)' : '') + '.\nexit code 2'
        : 'No changes. Your infrastructure matches the configuration.\nexit code 0';
      const hidden = st.rows.filter((r) => r.untracked && r.code === null);
      if (hidden.length) say(`⚠ <b>Problem that plan cannot show:</b> plan says nothing about <b>${hidden.map((r) => r.short).join(', ')}</b>, because that resource is in no state file. Plan only checks what the tool already owns. The fix is <b>Codify</b>: an <code>import</code> block brings it under the code.`);
      say(n ? `Plan found <b>${n}</b> difference(s) and ended with exit code 2. It changed nothing in the cloud; it only refreshed the state column to what really exists. Now decide. If the difference is an unwanted hand-made change, <b>Apply</b> is right: the cloud goes back to the code. If the change was wanted, <b>Codify</b> is right. If it is your own code change, Apply carries it out.` : '✅ Plan: no differences (exit code 0). Code, state and cloud agree. This is the healthy state.');
      paint();
    }

    bClick.onclick = () => {
      const managed = st.rows.filter((r) => !r.untracked && r.cloud === r.code);
      const room = st.rows.length < 5 && !st.rows.some((r) => r.id === 'dbg');
      if (room && (!managed.length || Math.random() < 0.25)) {
        st.rows.push({ id: 'dbg', addr: 'aws_security_group.debug', short: 'sg.debug', key: 'created in console', untracked: true, code: null, state: null, cloud: '22 open', mode: 'update' });
        say('🖱 Someone created a new firewall rule, <b>sg.debug</b>, by hand in the console. <b>This is a problem:</b> it exists in the cloud only. No code describes it and no state file knows it, so a plan will not report it.'); paint(); return;
      }
      if (!managed.length) { say('Every resource already differs from the code. Run Plan to see the differences.'); return; }
      const r = managed[Math.floor(Math.random() * managed.length)];
      r.cloud = r.bad;
      say(`🖱 Changed by hand in the console: <b>${r.short}</b> ${r.key} is now <b>${r.bad}</b>. <b>This is drift:</b> the code and the state file still say ${r.state}, and nothing recorded the change. Run Plan to find it.`);
      paint();
    };
    bPlan.onclick = plan;
    bRevert.onclick = () => {
      if (!st.planned) { say('Run <b>Plan</b> first. Apply only carries out a plan that was shown and reviewed, nothing else. That rule is what makes changes safe.'); return; }
      if (st.locking && st.lock) { say('The state is locked by ' + st.lock + '. Waiting is correct: the lock stops two applies from overwriting each other.'); return; }
      const ec2 = st.rows.find((r) => r.id === 'ec2' && r.cloud !== r.code);
      st.lock = st.locking ? 'ci (apply)' : null; paint();
      later(700, () => {
        st.rows.forEach((r) => { if (!(r.untracked && r.code === null)) { r.cloud = r.code; r.state = r.code; } });
        if (ec2) st.downtime = st.immutable ? '0 s (new up, then old destroyed)' : '≈ 60 s (stop → resize → start)';
        st.serial++; st.lock = null; st.planned = null; st.lastExit = '–';
        planBox.textContent = 'Apply complete. State serial ' + st.serial + '.';
        say(ec2 ? (st.immutable ? '♻ The server was <b>replaced</b>: a new one was started from the image, checked for health, and only then was the old one destroyed (create_before_destroy). <b>No downtime, and no leftovers from old changes. This is the better way for servers that hold no data.</b>' : '🔧 The server was changed <b>in place</b>: stopped, resized and started again. <b>This cost about 60 s of downtime</b>, and the same machine keeps every change ever made to it. Switch server updates to "replace" and try again.') : '⟲ Applied: the cloud matches the code again. <b>This is the right fix when the hand-made change was not wanted</b>, such as an open login port. If it was wanted, Codify would have been the right button.');
        paint();
      });
    };
    bCodify.onclick = () => {
      let n = 0;
      st.rows.forEach((r) => {
        if (r.untracked && r.code === null) { r.code = r.cloud; r.state = r.cloud; r.key = 'imported'; n++; say(`✎ Added <code>import { to = ${r.addr} }</code> to the code and generated its description. The resource is now owned by the code and visible to plan. This is the right fix for a resource nobody recorded.`); st.serial++; }
        else if (r.cloud !== r.code) { r.code = r.cloud; r.state = r.cloud; n++; }
      });
      st.planned = null;
      if (!n) { say('Nothing to codify: the code already matches the cloud.'); return; }
      say(`✎ Code change merged: the code now matches the cloud for ${n} resource(s). <b>This is right only when the hand-made change was wanted.</b> If it was a mistake (an open port, a public bucket), you have just made the mistake official: Apply would have been the right button.`);
      planBox.textContent = 'Code updated. Run plan: it should be clean.'; paint();
    };
    bEdit.onclick = () => {
      const r = st.rows.find((x) => x.id === 'ec2');
      r.code = r.code === 't3.small' ? 't3.medium' : 't3.small';
      say(`✍ A reviewed code change sets the server size to <b>${r.code}</b>. This is the correct way to change infrastructure: code first. Run Plan: it will show ${st.immutable ? '<b>-/+ replace</b> (a new server)' : '<b>~ update in-place</b> (the same server is changed)'}.`); st.planned = null; paint();
    };
    bMode.onclick = () => { st.immutable = !st.immutable; st.planned = null; say(st.immutable ? '♻ Server updates: <b>replace</b> (immutable). A change builds a new server from an image and swaps it in. Choose this for servers that hold no data.' : '🔧 Server updates: <b>in place</b>. A change stops and modifies the existing server. Simpler, but it costs downtime and the server collects history.'); paint(); };
    bLock.onclick = () => { st.locking = !st.locking; say(st.locking ? '🔒 Locking <b>on</b>: only one apply at a time may write the state. This is the correct setting, always.' : '🔓 Locking <b>off</b>: two applies can now write the state at the same moment. <b>This is never a good setting.</b> Press "Two people apply at once" to see what it costs.'); paint(); };
    bReset.onclick = () => { reset(); planBox.textContent = ''; log.innerHTML = ''; paint(); };
    bRace.onclick = () => {
      if (st.lock) return;
      const s0 = st.serial;
      say(`👥 Alice (adds a subnet) and Bob (changes a tag) both run apply at the same moment. Both read the state at <b>version (serial) ${s0}</b>.`);
      if (st.locking) {
        st.lock = 'alice'; paint();
        later(500, () => say(`⏳ Bob gets <code>Error acquiring the state lock</code>. Lock Info: ID 9f2c…, Who alice@laptop, Operation OperationTypeApply. <b>This error is the lock working:</b> Bob waits and nothing is damaged.`));
        later(1500, () => { st.serial = s0 + 1; st.lock = 'bob'; say(`✅ Alice is done (serial ${s0 + 1}) and the lock is released. Bob plans again on top of her result, then applies.`); paint(); });
        later(2500, () => { st.serial = s0 + 2; st.lock = null; say(`✅ Bob is done (serial ${s0 + 2}). <b>Right outcome:</b> both changes are in the state, one after the other.`); paint(); });
      } else {
        later(900, () => {
          st.serial = s0 + 1;
          if (st.rows.length < 5) st.rows.push({ id: 'subnet', addr: 'aws_subnet.alice', short: 'subnet.c', key: 'orphaned', untracked: true, code: null, state: null, cloud: '10.0.9.0/24', v: '', mode: 'update' });
          say(`💥 <b>Wrong outcome: a lost update.</b> Both wrote serial ${s0 + 1}. Bob wrote last and <b>overwrote</b> the state Alice had written. Her subnet exists in the cloud, but no state knows it (an orphan): it costs money and no plan will show it. Fix this one with <b>Codify</b> (an import block), and prevent the next by turning locking back on.`);
          paint();
        });
      }
    };

    paint();
    if (!log.children.length) say('All three columns agree: this is the healthy state. Try: 🖱 <b>Change by hand</b> → ▶ <b>Plan</b> (finds it, exit code 2) → ⟲ <b>Apply</b> if the change was unwanted, or ✎ <b>Codify</b> if it was wanted. Then turn locking off and press 👥 <b>Two people apply at once</b>.');
  }
  build(ctx.narrow);
  ctx.onResize(build);
});
