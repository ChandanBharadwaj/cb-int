/* Story builder: four text boxes (S, T, A, R). Real checks on the draft: "I" vs "we" in the Action,
   a number in the Result, spoken length at 140 wpm, and the share of words per part against target bands. */
SD.widget('behavioural-interviews', function (root, ctx) {
  const { el, svg } = ctx;
  const WPM = 140;
  const PARTS = [
    { k: 'S', name: 'Situation', lo: 0.05, hi: 0.20, ph: 'Two sentences: what the system or team was, and why it mattered.' },
    { k: 'T', name: 'Task', lo: 0.03, hi: 0.15, ph: 'One sentence: what you had to achieve, and your role.' },
    { k: 'A', name: 'Action', lo: 0.45, hi: 0.70, ph: 'Three to five things YOU did. Start sentences with "I".' },
    { k: 'R', name: 'Result', lo: 0.12, hi: 0.30, ph: 'What changed, with a before and after number. One line on what you learned.' }
  ];
  const I_WORDS = ['i', "i'm", "i'd", "i've", "i'll", 'my', 'me', 'myself'];
  const WE_WORDS = ['we', "we're", "we'd", "we've", "we'll", 'our', 'us', 'team'];
  const EX = {
    weak: {
      S: 'So basically we had this big legacy platform that was built about eight years ago by a vendor, and it had a lot of services, around forty I think, and the database was Oracle at first and then we moved part of it to Postgres, and there was a reorg in the middle of all this so the ownership was unclear, and the settlement batch ran every night on an old scheduler that nobody really understood, and it was failing from time to time, which was a problem for finance because they had to fix things by hand and they complained to our director about it several times.',
      T: 'We needed to do something about it.',
      A: 'We looked into it as a team and we found some issues with locking. We changed how the batch worked and we added some monitoring.',
      R: 'It went well and everyone was happy with the outcome.'
    },
    strong: {
      S: 'Our nightly settlement batch had no owner after a reorg. It failed about twice a month, and finance fixed the numbers by hand each time.',
      T: 'Nobody asked me to fix it. I decided to treat it as mine until it had a real owner.',
      A: 'I read the failure logs and traced them to one long transaction that held locks while the reporting job ran. I split the batch into chunks of 5,000 rows and made each chunk an idempotent upsert, so a retry was safe. I added a retry with backoff and an alert on failure, and I wrote a runbook. My colleague Ana reviewed the SQL. Then I proposed in planning that my team adopt the job formally, and I put it in the service catalogue.',
      R: 'There were no failed runs in the next six months, down from about 2 a month. Finance saved roughly 3 hours per incident. I learned that ownerless systems stay broken until someone names an owner.'
    }
  };

  const bar = el('div', { class: 'w-controls' });
  bar.append(
    el('button', { class: 'btn', text: 'Load weak draft', onclick: () => load('weak') }),
    el('button', { class: 'btn primary', text: 'Load strong draft', onclick: () => load('strong') }),
    el('button', { class: 'btn', text: 'Clear', onclick: () => load(null) })
  );
  root.append(bar);

  const grid = el('div', { style: { display: 'grid', gap: '8px', gridTemplateColumns: ctx.narrow ? '1fr' : '1fr 1fr', margin: '4px 0 10px' } });
  const boxes = {};
  PARTS.forEach((p) => {
    const ta = el('textarea', { rows: p.k === 'A' ? '6' : '4', placeholder: p.ph, 'aria-label': p.name,
      style: { width: '100%', boxSizing: 'border-box', font: '14px/1.45 var(--sans)', padding: '8px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', resize: 'vertical' } });
    const cnt = el('span', { class: 'muted', style: { fontSize: '13px' } });
    ta.addEventListener('input', render);
    grid.append(el('label', { style: { display: 'block', fontSize: '14px', fontWeight: '700' } },
      el('span', { text: p.k + ' · ' + p.name + ' ' }), cnt, ta));
    boxes[p.k] = { ta, cnt };
  });
  root.append(grid);

  const S = svg('svg', { role: 'img', 'aria-label': 'Share of the answer spent on each STAR part, and I versus we' });
  root.append(el('div', { class: 'w-stage', style: { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '10px', padding: '4px' } }, S));
  const stats = el('div', { class: 'w-stats', style: { marginTop: '10px' } });
  const tips = el('div', { 'aria-live': 'polite', style: { marginTop: '10px', fontSize: '14px', lineHeight: '1.5' } });
  root.append(stats, tips);

  const words = (t) => t.toLowerCase().replace(/’/g, "'").split(/\s+/).map((w) => w.replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '')).filter(Boolean);

  function analyse() {
    const w = {}; let total = 0;
    PARTS.forEach((p) => { w[p.k] = words(boxes[p.k].ta.value); total += w[p.k].length; });
    const share = {}; PARTS.forEach((p) => { share[p.k] = total ? w[p.k].length / total : 0; });
    const iN = w.A.filter((x) => I_WORDS.includes(x)).length, weN = w.A.filter((x) => WE_WORDS.includes(x)).length;
    const nums = (boxes.R.ta.value.match(/\d+(?:[.,]\d+)?/g) || []).length;
    const sentences = boxes.A.ta.value.split(/[.!?]+\s+/).filter((x) => x.trim());
    const iStarts = sentences.filter((x) => /^\s*I\b/.test(x)).length;
    const mins = total / WPM;
    let score = 0; const t = [];
    if (!total) return { w, total, share, iN, weN, nums, mins, score: 0, tips: ['Write a draft, or load an example, to see the checks.'], iStarts };
    // 1. I vs we (25)
    if (iN >= 2 && iN >= 2 * weN) score += 25; else if (iN > weN) { score += 15; t.push(['warn', 'Action still leans on <b>"we"</b> (' + iN + ' I-words, ' + weN + ' we-words). Credit the team once, then say what <b>you</b> did.']); }
    else { score += iN ? 6 : 0; t.push(['err', '<b>Weak:</b> the Action says <b>"we"</b> at least as often as "I" (' + iN + ' vs ' + weN + '). The interviewer cannot tell what your part was. <b>Fix:</b> credit the team in one sentence, then start each step with "I" and a verb.']); }
    if (w.A.length && iStarts < 2) t.push(['warn', 'Only ' + iStarts + ' Action sentence' + (iStarts === 1 ? ' starts' : 's start') + ' with "I". Aim for three to five: I measured, I proposed, I wrote.']);
    // 2. number in result (25)
    if (nums >= 2) score += 25; else if (nums === 1) { score += 18; t.push(['warn', 'Result has one number. A <b>before and an after</b> is stronger: "from 2 a month to 0".']); }
    else t.push(['err', '<b>Weak:</b> the Result has <b>no number</b>, so there is no proof that anything changed. <b>Fix:</b> add what changed and by how much, even roughly.']);
    // 3. balance (30)
    PARTS.forEach((p) => {
      const s = share[p.k];
      if (s >= p.lo && s <= p.hi) score += 7.5;
      else t.push([p.k === 'S' && s > p.hi ? 'err' : 'warn', '<b>' + p.name + '</b> is ' + Math.round(s * 100) + '% of the answer; aim for ' + Math.round(p.lo * 100) + '–' + Math.round(p.hi * 100) + '%.' + (p.k === 'S' && s > p.hi ? ' This is the rambling Situation: cut it to two sentences.' : p.k === 'A' && s < p.lo ? ' Your actions are the evidence. Add steps and the reasons for them.' : '')]);
    });
    // 4. length (20)
    if (mins >= 1.5 && mins <= 3.5) score += 20; else if (mins >= 1 && mins <= 4.5) { score += 10; t.push(['warn', 'About ' + mins.toFixed(1) + ' min spoken. Aim for 2–3 minutes.']); }
    else t.push(['warn', mins < 1 ? 'Under a minute spoken: there is not enough detail to score. Add actions and reasons.' : 'Over ' + Math.floor(mins) + ' minutes spoken: the interviewer loses time for follow-ups. Cut context first.']);
    if (!/learn|next time|differently|since then|now i/i.test(boxes.R.ta.value)) t.push(['info', 'Optional: end with one line on what you <b>learned</b> or changed afterwards.']);
    if (!t.filter((x) => x[0] !== 'info').length) t.unshift(['ok', '<b>This is a strong draft:</b> it says what you did, ends on numbers and spends most of the time on your actions. Now say it aloud three times, and prepare three follow-ups: why this option, what exactly you did, what you would change.']);
    return { w, total, share, iN, weN, nums, mins, score: Math.round(score), tips: t, iStarts };
  }

  function render() {
    const r = analyse(), narrow = ctx.narrow;
    const VW = narrow ? 360 : 560, lx = 8, bx = narrow ? 104 : 130, bw = VW - bx - (narrow ? 52 : 60), rh = 34;
    const H = 30 + PARTS.length * rh + 34 + 44;
    S.setAttribute('viewBox', '0 0 ' + VW + ' ' + H); S.innerHTML = '';
    const tx = (x, y, s, o) => S.append(svg('text', Object.assign({ x, y, fill: 'var(--text)', style: 'font:600 14px var(--sans)', text: s }, o || {})));
    tx(lx, 20, narrow ? 'Share of words (shaded = target)' : 'Share of words per part (shaded = target, green = inside it)', { style: 'font:700 15px var(--sans)' });
    PARTS.forEach((p, i) => {
      const y = 30 + i * rh, s = r.share[p.k], inBand = r.total && s >= p.lo && s <= p.hi;
      tx(lx, y + 19, narrow ? p.name : p.k + ' · ' + p.name);
      S.append(svg('rect', { x: bx, y: y + 2, width: bw, height: 24, rx: 5, fill: 'var(--surface)', stroke: 'var(--border)' }));
      S.append(svg('rect', { x: bx + bw * p.lo, y: y + 2, width: bw * (p.hi - p.lo), height: 24, fill: 'var(--accent)', opacity: 0.18 }));
      if (r.total) S.append(svg('rect', { x: bx, y: y + 8, width: Math.max(2, bw * Math.min(1, s)), height: 12, rx: 4, fill: inBand ? 'var(--ok)' : (p.k === 'S' && s > p.hi) ? 'var(--err)' : 'var(--warn)' }));
      tx(bx + bw + 6, y + 19, r.total ? Math.round(s * 100) + '%' : '–', { style: 'font:700 14px var(--mono)' });
    });
    const y2 = 30 + PARTS.length * rh + 22;
    tx(lx, y2, '"I" vs "we" in the Action', { style: 'font:700 15px var(--sans)' });
    const tot = r.iN + r.weN, yb = y2 + 10, fw = VW - 2 * lx;
    S.append(svg('rect', { x: lx, y: yb, width: fw, height: 24, rx: 5, fill: 'var(--surface)', stroke: 'var(--border)' }));
    if (tot) {
      const iw = fw * r.iN / tot;
      if (r.iN) S.append(svg('rect', { x: lx, y: yb, width: iw, height: 24, rx: 5, fill: 'var(--ok)', opacity: 0.85 }));
      if (r.weN) S.append(svg('rect', { x: lx + iw, y: yb, width: fw - iw, height: 24, rx: 5, fill: 'var(--warn)', opacity: 0.85 }));
      if (r.iN) tx(lx + 8, yb + 17, 'I: ' + r.iN, { style: 'font:700 14px var(--mono)' });
      if (r.weN) tx(lx + fw - 8, yb + 17, 'we: ' + r.weN, { 'text-anchor': 'end', style: 'font:700 14px var(--mono)' });
    } else tx(lx + 8, yb + 17, 'no I or we yet', { fill: 'var(--text-3)', style: 'font:500 14px var(--sans)' });

    PARTS.forEach((p) => { boxes[p.k].cnt.textContent = '(' + r.w[p.k].length + ' words)'; });
    stats.innerHTML = '';
    const grade = r.score >= 85 ? 'strong: ready to rehearse' : r.score >= 60 ? 'mixed: needs an edit' : 'weak: rewrite it';
    [['Score', r.total ? r.score + '/100 · ' + grade : '–'], ['Spoken length', r.total ? '≈ ' + r.mins.toFixed(1) + ' min (' + r.total + ' words)' : '–'],
      ['I : we', r.iN + ' : ' + r.weN], ['Numbers in Result', r.nums]]
      .forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', style: { fontSize: '13px' }, html: k + ': <b>' + v + '</b>' })));
    tips.innerHTML = '';
    const icon = { ok: '✅', warn: '⚠', err: '❌', info: '💡' };
    r.tips.forEach((x) => {
      const tone = Array.isArray(x) ? x[0] : 'info', text = Array.isArray(x) ? x[1] : x;
      tips.append(el('div', { style: { padding: '6px 10px', margin: '4px 0', borderRadius: '8px', border: '1px solid var(--border)', borderLeft: '4px solid var(--' + (tone === 'info' ? 'accent' : tone) + ')', background: 'var(--surface-2)' }, html: icon[tone] + ' ' + text }));
    });
  }

  function load(name) {
    PARTS.forEach((p) => { boxes[p.k].ta.value = name ? EX[name][p.k] : ''; });
    render();
  }
  ctx.onResize((n) => { grid.style.gridTemplateColumns = n ? '1fr' : '1fr 1fr'; render(); });
  load('weak');
});
