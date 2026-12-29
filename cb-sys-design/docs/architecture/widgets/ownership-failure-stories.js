/* Failure-story checker: five text boxes and a question type. Pattern checks for blame phrases, minimising,
   fake failures, an explicit "my mistake" sentence, a number in the cost, a systemic change and a lesson applied since. */
SD.widget('ownership-failure-stories', function (root, ctx) {
  const { el, svg } = ctx;
  const FIELDS = [
    { k: 'what', name: 'What happened, and my part', ph: 'One sentence naming YOUR decision or mistake, then the minimum context.' },
    { k: 'cost', name: 'Cost / impact', ph: 'What it cost, with a number: minutes, orders, emails, weeks.' },
    { k: 'resp', name: 'What I did', ph: 'How you noticed, contained it, and who you told.' },
    { k: 'changed', name: 'What I changed afterwards', ph: 'The guardrail, check, process or test you added.' },
    { k: 'lesson', name: 'Lesson, and what I would do differently', ph: 'The lesson, and one time you have applied it since.' }
  ];
  const TYPES = [
    { v: 'failure', l: 'Failure' }, { v: 'wrong', l: 'I was wrong' }, { v: 'disagree', l: 'Disagree & commit' }, { v: 'ownership', l: 'Beyond my remit' }
  ];
  const BLAME = [/\bthey\b/gi, /\bthe other team\b/gi, /\bQA\b/g, /\bmanagement\b/gi, /not my fault/gi, /nobody told me/gi, /had no choice/gi, /unrealistic (deadline|timeline)/gi, /their fault/gi, /because (he|she|the pm|my manager)\b/gi, /\bwasn'?t my\b/gi, /\bblame/gi];
  const MINIMISE = [/just a (small|minor|tiny)/gi, /only a few/gi, /\btechnically\b/gi, /\bbarely\b/gi, /not (really|that) (bad|big)/gi, /\bkind of\b/gi];
  const FAKE = /too hard|perfectionis|care too much|too detail|work too much|too high standards|high standards/i;
  const OWN = /\bI (made|missed|assumed|chose|forgot|shipped|set|changed|underestimated|ignored|skipped|pushed|merged|deployed|was wrong|argued|insisted|wanted|proposed|recommended|estimated)\b|\bmy (mistake|change|decision|fault|estimate|config)\b|\bI should have\b/i;
  const SYSTEMIC = /\b(CI|check|alert|test|tests|runbook|checklist|guardrail|lint|dashboard|idempoten\w*|automat\w*|template|contract|review step|kill switch|flag)\b/i;
  const PERSONAL = /more careful|double[- ]check|try harder|pay more attention|be careful/i;
  const APPLIED = /\bsince\b|\bnow I\b|\bnext time\b|\bdifferently\b|\bever since\b|\blater\b/i;
  const TYPE_CHECK = {
    failure: null,
    wrong: { re: /\b(data|benchmark|measured|test|showed|evidence|EXPLAIN|numbers|profil\w*|proved)\b/i, ok: 'Shows the <b>evidence</b> that changed your mind.', miss: 'A "wrong" story needs the <b>evidence</b> that changed your mind: a test, a benchmark, data.' },
    disagree: { re: /\b(committed|supported|built|delivered|took|helped|implemented)\b/i, re2: /\b(raised|proposed|wrote|argued|objected|flagged|disagreed)\b/i, ok: 'Shows both halves: you <b>raised</b> the concern and then <b>committed</b>.', miss: 'Disagree and commit needs both halves: how you <b>raised</b> it (wrote, proposed) and what you did to <b>commit</b> (built, supported).' },
    ownership: { re: /not (my|mine|our)|no owner|nobody owned|outside (my|our)|another team|wasn'?t (mine|ours)|orphan/i, ok: 'Makes clear the problem was <b>not formally yours</b>.', miss: 'Say why it was <b>not your job</b> ("no owner after the reorg"), or it reads as normal work.' }
  };
  const EX = {
    blame: { type: 'failure',
      what: 'We had an outage on checkout because QA did not test the config properly and the platform team had no canary. They had been told about it many times but management never prioritised it.',
      cost: 'It was just a small outage, technically only some customers.',
      resp: 'We rolled back once they noticed.',
      changed: 'They added a canary later and I am more careful now.',
      lesson: 'Communication is important.' },
    fake: { type: 'failure',
      what: 'My biggest failure is that I care too much about quality and hold myself to high standards.',
      cost: 'Sometimes it takes me longer than others.',
      resp: 'I try to delegate more.',
      changed: 'I try harder to let go.',
      lesson: 'Nobody is perfect.' },
    strong: { type: 'failure',
      what: 'I renamed the consumer group of our notification service while its offset reset was earliest, so the new group had no saved offsets. My change replayed two days of order events.',
      cost: 'About 30,000 duplicate emails were sent over 6 minutes.',
      resp: 'I saw the send-rate spike on the dashboard, paused the consumer at minute 6, and told support and product in the incident channel. I wrote the apology copy with product.',
      changed: 'I added an idempotency key per event, checked in Postgres before every send, and a CI check that rejects an unapproved consumer group rename. Review had no checklist for consumer config, so I added one.',
      lesson: 'Consumers will see events again, so side effects must be idempotent. Since then we replayed topics twice on purpose with zero duplicates.' },
    commit: { type: 'disagree',
      what: 'I wanted a two-week hardening sprint before the pricing launch. My manager chose to launch on time behind a flag. I wrote one page with three risks and asked for a revisit trigger, then I committed.',
      cost: 'Risk: wrong prices in one region. One incident happened in launch week, fixed in 4 minutes.',
      resp: 'I built a kill switch per region and a price-diff dashboard, wrote the runbook and took the first on-call week.',
      changed: 'The kill switch and dashboard became our template for launches.',
      lesson: 'My job in a disagreement is to reduce the risk of the chosen plan. I have used the same approach on two launches since.' }
  };
  let type = 'failure';

  const typeBar = el('div', { class: 'w-controls' });
  const typeBtns = TYPES.map((t) => { const b = el('button', { class: 'btn', text: t.l, onclick: () => { type = t.v; render(); } }); typeBar.append(b); return [t.v, b]; });
  const exBar = el('div', { class: 'w-controls' });
  exBar.append(
    el('button', { class: 'btn', text: 'Blame draft (weak)', onclick: () => load('blame') }),
    el('button', { class: 'btn', text: 'Humble-brag (weak)', onclick: () => load('fake') }),
    el('button', { class: 'btn primary', text: 'Strong failure', onclick: () => load('strong') }),
    el('button', { class: 'btn', text: 'Disagree & commit', onclick: () => load('commit') }),
    el('button', { class: 'btn', text: 'Clear', onclick: () => load(null) })
  );
  root.append(el('div', { style: { fontSize: '14px', fontWeight: '700', margin: '2px 0' }, text: 'Question type' }), typeBar,
    el('div', { style: { fontSize: '14px', fontWeight: '700', margin: '6px 0 2px' }, text: 'Load an example' }), exBar);

  const grid = el('div', { style: { display: 'grid', gap: '8px', gridTemplateColumns: ctx.narrow ? '1fr' : '1fr 1fr', margin: '6px 0 10px' } });
  const boxes = {};
  FIELDS.forEach((f) => {
    const ta = el('textarea', { rows: '3', placeholder: f.ph, 'aria-label': f.name,
      style: { width: '100%', boxSizing: 'border-box', font: '14px/1.45 var(--sans)', padding: '8px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', resize: 'vertical' } });
    ta.addEventListener('input', render);
    grid.append(el('label', { style: { display: 'block', fontSize: '14px', fontWeight: '700' } }, el('span', { text: f.name }), ta));
    boxes[f.k] = ta;
  });
  root.append(grid);

  const S = svg('svg', { role: 'img', 'aria-label': 'Strength of each signal in the draft' });
  root.append(el('div', { class: 'w-stage', style: { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '10px', padding: '4px' } }, S));
  const stats = el('div', { class: 'w-stats', style: { marginTop: '10px' } });
  const flagsBox = el('div', { style: { marginTop: '8px', fontSize: '14px', lineHeight: '1.6' } });
  const tips = el('div', { 'aria-live': 'polite', style: { marginTop: '8px', fontSize: '14px', lineHeight: '1.5' } });
  root.append(stats, flagsBox, tips);

  const val = (k) => boxes[k].value.trim();
  const find = (list, text) => { const out = []; list.forEach((re) => { (text.match(re) || []).forEach((m) => out.push(m.toLowerCase())); }); return out; };

  function analyse() {
    const all = FIELDS.map((f) => val(f.k)).join(' \n ');
    if (!all.trim()) return null;
    const blame = find(BLAME, all), mini = find(MINIMISE, all), fake = FAKE.test(all);
    const owned = OWN.test(val('what')) || OWN.test(val('resp'));
    const costNum = /\d/.test(val('cost'));
    const sys = SYSTEMIC.test(val('changed')), pers = PERSONAL.test(val('changed'));
    const lessonLen = val('lesson').split(/\s+/).filter(Boolean).length, applied = APPLIED.test(val('lesson'));
    const respI = (val('resp').match(/\bI\b/g) || []).length;
    const t = [];
    const sig = {};
    sig.Accountability = Math.max(0, (owned ? 1 : 0.3) - 0.2 * Math.min(3, blame.length) - (fake ? 0.5 : 0));
    sig.Cost = costNum ? (mini.length ? 0.55 : 1) : (val('cost') ? 0.35 : 0);
    sig.Response = Math.min(1, respI * 0.35 + (val('resp') ? 0.2 : 0));
    sig.Change = sys ? 1 : pers ? 0.3 : val('changed') ? 0.45 : 0;
    sig.Lesson = applied ? 1 : lessonLen >= 6 ? 0.55 : lessonLen ? 0.3 : 0;
    const tc = TYPE_CHECK[type];
    let typeOk = true;
    if (tc) { typeOk = tc.re.test(all) && (!tc.re2 || tc.re2.test(all)); sig['Type fit'] = typeOk ? 1 : 0.25; }
    if (fake) t.push(['err', '<b>Red flag:</b> this reads as a <b>humble-brag</b> ("care too much", "high standards"), a boast dressed as a failure. <b>Fix:</b> choose a real mistake with a real cost.']);
    if (blame.length) t.push(['err', '<b>Red flag: blame language</b> found. The story points at other people. <b>Fix:</b> name your own decision first, then re-word other causes as gaps in the system ("review had no migration checklist").']);
    if (!owned && !fake) t.push(['err', '<b>Weak:</b> no sentence names <b>your own</b> mistake or decision. <b>Fix:</b> start with "I chose…", "I assumed…", "My change…".']);
    if (mini.length) t.push(['warn', '<b>Minimising</b> words make the cost sound smaller than it was. State it as a number without adjectives.']);
    if (!costNum) t.push(['warn', 'The cost has <b>no number</b>. Minutes, orders, emails, weeks, money: anything measurable.']);
    if (respI < 2) t.push(['warn', 'The response has few <b>"I"</b> actions. How did <b>you</b> notice, contain and communicate?']);
    if (!sys) t.push([pers ? 'err' : 'warn', pers ? '"Be more careful" is a <b>habit</b>, not a fix. Name a guardrail: a check, an alert, a test, a checklist.' : 'No <b>systemic change</b> found. What did you add so the next person cannot make the same mistake?']);
    if (!applied) t.push(['warn', 'The lesson is not shown as <b>applied since</b>. Add one later situation where you used it.']);
    if (tc) t.push(typeOk ? ['ok', tc.ok] : ['warn', tc.miss]);
    const keys = Object.keys(sig);
    const score = Math.round(100 * keys.reduce((a, k) => a + sig[k], 0) / keys.length - (fake ? 25 : 0));
    if (!t.filter((x) => x[0] === 'err' || x[0] === 'warn').length) t.unshift(['ok', '<b>This is a strong draft:</b> no red flags found. It owns the mistake, states the cost, and shows a change and a lesson. Rehearse it aloud and prepare "whose fault was it?" and "what would you do differently?".']);
    return { sig, blame, mini, fake, score: Math.max(0, score), tips: t };
  }

  function render() {
    typeBtns.forEach(([v, b]) => b.classList.toggle('primary', v === type));
    const r = analyse(), narrow = ctx.narrow;
    const keys = ['Accountability', 'Cost', 'Response', 'Change', 'Lesson'].concat(TYPE_CHECK[type] ? ['Type fit'] : []);
    const VW = narrow ? 360 : 560, lx = 8, bx = narrow ? 124 : 150, bw = VW - bx - 16, rh = 34, H = 34 + keys.length * rh;
    S.setAttribute('viewBox', '0 0 ' + VW + ' ' + H); S.innerHTML = '';
    const tx = (x, y, s, o) => S.append(svg('text', Object.assign({ x, y, fill: 'var(--text)', style: 'font:600 14px var(--sans)', text: s }, o || {})));
    tx(lx, 20, narrow ? 'Signal strength (green = strong)' : 'Signal strength in this draft (green = strong, red = weak)', { style: 'font:700 15px var(--sans)' });
    keys.forEach((k, i) => {
      const y = 30 + i * rh, v = r ? r.sig[k] : 0;
      tx(lx, y + 19, k);
      S.append(svg('rect', { x: bx, y: y + 4, width: bw, height: 22, rx: 5, fill: 'var(--surface)', stroke: 'var(--border)' }));
      if (r) S.append(svg('rect', { x: bx, y: y + 4, width: Math.max(3, bw * v), height: 22, rx: 5, fill: v >= 0.75 ? 'var(--ok)' : v >= 0.4 ? 'var(--warn)' : 'var(--err)', opacity: 0.85 }));
    });
    stats.innerHTML = '';
    const grade = !r ? '–' : r.score >= 85 ? r.score + '/100 · strong: ready to rehearse' : r.score >= 60 ? r.score + '/100 · mixed: needs an edit' : r.score + '/100 · weak: rewrite it';
    [['Score', grade], ['Blame phrases', r ? r.blame.length : 0], ['Minimising', r ? r.mini.length : 0], ['Type', TYPES.find((x) => x.v === type).l]]
      .forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', style: { fontSize: '13px' }, html: k + ': <b>' + v + '</b>' })));
    flagsBox.innerHTML = '';
    if (r && (r.blame.length || r.mini.length)) {
      const chip = (w, tone) => el('span', { text: w, style: { display: 'inline-block', margin: '2px 4px 2px 0', padding: '1px 8px', borderRadius: '999px', border: '1px solid var(--' + tone + ')', color: 'var(--text)', background: 'var(--surface-2)', fontSize: '13px' } });
      flagsBox.append(el('span', { text: 'Flagged words: ', style: { fontWeight: '700' } }));
      [...new Set(r.blame)].forEach((w) => flagsBox.append(chip(w, 'err')));
      [...new Set(r.mini)].forEach((w) => flagsBox.append(chip(w, 'warn')));
    }
    tips.innerHTML = '';
    const icon = { ok: '✅', warn: '⚠', err: '❌', info: '💡' };
    (r ? r.tips : [['info', 'Write a draft, or load an example, to see the checks.']]).forEach(([tone, text]) => {
      tips.append(el('div', { style: { padding: '6px 10px', margin: '4px 0', borderRadius: '8px', border: '1px solid var(--border)', borderLeft: '4px solid var(--' + (tone === 'info' ? 'accent' : tone) + ')', background: 'var(--surface-2)' }, html: icon[tone] + ' ' + text }));
    });
  }

  function load(name) {
    if (name) type = EX[name].type;
    FIELDS.forEach((f) => { boxes[f.k].value = name ? EX[name][f.k] : ''; });
    render();
  }
  ctx.onResize((n) => { grid.style.gridTemplateColumns = n ? '1fr' : '1fr 1fr'; render(); });
  load('blame');
});
