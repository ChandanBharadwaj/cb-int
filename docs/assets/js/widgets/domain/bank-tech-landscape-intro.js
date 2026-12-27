/* Beginner intro: read a headline, guess the real status, see which words gave it away. */
IA.widget('bank-tech-landscape-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-btli-style')) document.head.append(el('style', { id: 'w-btli-style', html: `
.w-btli-q { border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); padding: 12px 14px; font-size: 16px; line-height: 1.45; color: var(--text); margin: 8px 0 12px; }
.w-btli-q mark { background: var(--accent-soft); color: var(--accent); border-radius: 4px; padding: 0 3px; font-weight: 600; }
.w-btli-b { display: flex; flex-wrap: wrap; gap: 6px; } .w-btli-b .right { border-color: var(--ok); color: var(--ok); } .w-btli-b .wrong { border-color: var(--err); color: var(--err); }
.w-btli-n { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 12px; }
` }));
  const LV = ['Announced', 'Pilot', 'Live in some banks', 'Live at scale'];
  // text parts: plain strings and ['marked']; answer; explanation
  const Q = [
    [['“Bank completes the first purchase by an AI agent ', ['in a controlled environment'], ', using its live payment system.”'], 1, 'It used real infrastructure, but “first” and “controlled” say that it is a test. It shows that something is possible. It says nothing about volume, fraud or liability.'],
    [['“Instant transfers were ', ['25% of all credit transfers'], ' in euro-area retail systems in the ', ['second half of 2025'], ', the central bank reports.”'], 3, 'A share of a whole market, a period, and an authority that collects the data. This is what strong evidence looks like.'],
    [['“Lawmakers ', ['reach a provisional agreement'], ' on the digital euro. A first issue ', ['could'], ' come in 2029.”'], 0, 'A provisional agreement is a real political step. For your system nothing exists yet: no final law, no decision to issue, no interface in production.'],
    [['“Token platform of a large bank has processed ', ['over 4 trillion since launch'], ', the bank says.”'], 2, 'It is live and used by clients of that bank. But the total covers several years and the source is the operator. Ask for the volume last month and compare it with a normal rail.'],
    [['“', ['80% of firms'], ' deploy AI agents, regulator survey finds; ', ['2% give them broad autonomy'], '.”'], 2, 'Both halves are true and come from a regulator. Agents that help people are live in many firms. Agents that decide alone are rare. A headline with only the first half misleads.']
  ];
  let i = 0, pick = -1, score = 0, seen = 0;
  const q = el('div', { class: 'w-btli-q' }), btns = el('div', { class: 'w-btli-b' }), pos = el('span', { class: 'tiny' });
  const next = el('button', { type: 'button', class: 'btn', text: 'Next headline →' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  next.addEventListener('click', () => { i = (i + 1) % Q.length; pick = -1; if (i === 0) { score = 0; seen = 0; } draw(); });
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', text: 'Read the headline and click the status you believe. The words that decide it light up afterwards.' }), q, btns, el('div', { class: 'w-btli-n' }, pos, next)), cap);
  function draw() {
    const [parts, ans, why] = Q[i], done = pick >= 0;
    q.innerHTML = '';
    parts.forEach((p) => q.append(Array.isArray(p) ? (done ? el('mark', { text: p[0] }) : p[0]) : p));
    btns.innerHTML = '';
    LV.forEach((l, k) => {
      const b = el('button', { type: 'button', class: 'btn' + (done && k === ans ? ' right' : done && k === pick ? ' wrong' : ''), text: l + (done && k === ans ? ' ✓' : '') });
      b.disabled = done && k !== ans && k !== pick;
      b.addEventListener('click', () => { if (pick >= 0) return; pick = k; seen++; if (k === ans) score++; draw(); });
      btns.append(b);
    });
    pos.textContent = `Headline ${i + 1} of ${Q.length}, ${score} of ${seen} right`;
    cap.className = 'caption' + (!done ? '' : pick === ans ? ' ok' : ' warn');
    cap.firstChild.textContent = done ? (pick === ans ? 'Yes. ' : `Rather “${LV[ans]}”. `) + why : 'Look for a period, a market share, the name of the source, and small words such as “plans”, “first” or “since launch”.';
  }
  draw();
});
