/* Licence determination explorer: five facts in, ordered questions out. Simplified US-style teaching model. */
IA.widget('sanc-export-controls', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-sec-style')) document.head.append(el('style', { id: 'w-sec-style', html: `
.w-sec-in { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px 12px; margin-bottom: 12px; }
.w-sec-in label { font-size: 12px; color: var(--text-3); display: grid; gap: 3px; min-width: 0; }
.w-sec-in select { width: 100%; min-width: 0; padding: 6px 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); font-size: 13px; }
.w-sec-p { list-style: none; margin: 0 0 10px; padding: 0; display: grid; gap: 5px; }
.w-sec-p li { display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 8px; border: 1px solid var(--border); border-left: 4px solid var(--ok); border-radius: 9px; padding: 7px 10px; background: var(--surface-2); font-size: 13px; }
.w-sec-p li.lic { border-left-color: var(--warn); } .w-sec-p li.stop { border-left-color: var(--err); } .w-sec-p li.key { background: var(--accent-soft); border-color: var(--accent); }
.w-sec-p li > b { font-family: var(--mono); color: var(--text-3); } .w-sec-p p { margin: 0; }
` }));
  const F = {
    item: ['Item', [['eq', 'Unlisted pump (EAR99)'], ['at', 'Mass-market encryption (5A992)'], ['mt', 'Five-axis machine tool (2B001)'], ['td', 'Drawings for that machine (2E001)'], ['ml', 'Military component (on the munitions list)']]],
    dest: ['Destination', [['ally', 'Close partner country'], ['ctrl', 'Country with a licence requirement for these reasons'], ['mil', 'Same, plus military end-use rule'], ['emb', 'Embargoed country']]],
    user: ['End user', [['ok', 'Known manufacturer'], ['sub', 'Unlisted, 60% owned by an Entity List party'], ['ent', 'On the Entity List'], ['unk', 'New trader, final user not named']]],
    use: ['End use', [['civ', 'Civil production, statement signed'], ['def', 'Work for a defence ministry'], ['wmd', 'Hint of a missile programme']]],
    way: ['How it moves', [['ship', 'Shipped'], ['cloud', 'Uploaded, foreign team can open it'], ['e2e', 'Uploaded, end-to-end encrypted, keys stay here'], ['dem', 'Shown to a foreign colleague in the home office']]]
  };
  const st = { item: 'mt', dest: 'ctrl', user: 'ok', use: 'civ', way: 'ship' };
  const box = el('div', { class: 'w-sec-in' }), path = el('ol', { class: 'w-sec-p' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  Object.entries(F).forEach(([k, [label, opts]]) => {
    const s = el('select', { 'aria-label': label }, opts.map(([v, t]) => el('option', { value: v, text: t })));
    s.value = st[k]; s.addEventListener('change', () => { st[k] = s.value; draw(); }); box.append(el('label', {}, label, s));
  });
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Change the five facts. The marked step decides. Teaching model, not a licensing tool.' }), box, path, cap));

  function decide() {
    const { item, dest, user, use, way } = st, tech = item === 'td', out = [];      // [level, text, final?]
    const add = (lvl, text) => out.push([lvl, text]);
    const data = way !== 'ship';
    if (data && !tech) add('ok', 'Transfer: this way of moving matters for software and technology. For goods, read it as sharing the related documents and classify those separately. The questions below use the item you chose.');
    else if (way === 'e2e') { add('ok', 'Transfer: unclassified technology sent or stored with end-to-end encryption under the stated conditions is not an export in the US rules. Giving somebody the key would be one.'); if (tech) return [out, 'ok', 0, 'No export so far. The moment a person abroad, or a foreign national without clearance, can read the plain text, run the whole decision again.']; }
    else if (way === 'dem') add('ok', 'Transfer: a deemed export. “Destination” now means the colleague’s most recent citizenship or permanent residence.');
    else add('ok', data ? 'Transfer: access from abroad is an export, although nothing was shipped.' : 'Transfer: a physical export. The same questions apply to a re-export from another country.');
    if (item === 'ml') { add('lic', 'Jurisdiction: on the munitions list, so ITAR and the State Department apply, not the EAR.'); return [out, dest === 'emb' ? 'err' : 'warn', out.length - 1, dest === 'emb' ? 'Defence article to an embargoed country: expect a refusal. Stop and involve specialists.' : 'An ITAR authorisation is needed for nearly every destination. The EAR questions below do not help here.']; }
    add('ok', { eq: 'Classification: subject to the EAR but not on the control list. That answers only this question.', at: 'Classification: 5A992, controlled for few reasons. Free to most countries.', mt: 'Classification: 2B001, controlled for national security and non-proliferation reasons.', td: 'Classification: 2E001. The technology is controlled like the machine.' }[item]);
    const stops = [];
    if (dest === 'emb') { add('stop', 'Destination: embargoed. Even most unlisted items need authorisation.'); stops.push([out.length - 1, 'Embargoed destination: a licence would be needed and will usually be refused. Sanctions rules apply as well.']); }
    const listed = item === 'mt' || item === 'td', need = listed && (dest === 'ctrl' || dest === 'mil');
    if (dest !== 'emb') add(need ? 'lic' : 'ok', need ? 'Destination: the control reasons apply to this country, so there is a licence requirement.' : `Destination: ${listed ? 'in this model, no licence requirement for a close partner. Real charts can still ask for one or for an exception.' : 'no control reason applies to this country.'}`);
    if (user === 'ent') { add('stop', 'End user: on the Entity List. A licence is needed for items subject to the EAR, usually including unlisted ones.'); stops.push([out.length - 1, 'The end user is on the Entity List: licence needed, normally with little chance. This is true even for a simple pump.']); }
    else if (user === 'sub') add('lic', 'End user: majority-owned by a listed party. The US 50% Affiliates Rule is suspended until 10 January 2027, so no automatic requirement today. It is a red flag that must be resolved and recorded.');
    else if (user === 'unk') { add('stop', 'End user: not known. This is an open red flag.'); stops.push([out.length - 1, 'Stop until the final user is known. Going ahead with an open red flag can count as knowledge.']); }
    else add('ok', 'End user: known, not listed, ownership checked.');
    if (use === 'wmd') { add('stop', 'End use: possible missile use. The catch-all applies to every item, listed or not.'); stops.push([out.length - 1, 'The end use decides: known or suspected weapons use needs a licence for any item. Stop, record what was said, escalate.']); }
    else if (use === 'def') { const m = dest === 'mil'; add(m ? 'stop' : 'lic', m ? 'End use: military, in a country with a military end-use rule. It covers defined items. Check whether yours is one.' : 'End use: military work, no special rule for this country in the model. Record it and check other regimes.'); if (m) stops.push([out.length - 1, 'Military end use in a country with the special rule: hold, check the item list of that rule, and expect a licence requirement.']); }
    else add('ok', 'End use: civil, statement plausible and on file.');
    if (stops.length) return [out, 'err', stops[0][0], stops[0][1] + (stops.length > 1 ? ` ${stops.length - 1} more finding${stops.length > 2 ? 's' : ''} would stop it as well.` : '')];
    if (need) { add('lic', 'Exception: does a licence exception fit all facts? If not, apply, then ship only against the licence balance.'); return [out, 'warn', out.length - 1, `A licence is required, because item and country together trigger it.${user === 'sub' ? ' The ownership question must be answered in the application.' : ''} The same item to a close partner may be free.`]; }
    if (user === 'sub' || use === 'def') return [out, 'warn', out.findIndex((x) => x[0] === 'lic'), 'No licence requirement in this model today, but a person must resolve the marked point before release. Re-check on the shipping date.'];
    return [out, 'ok', out.length - 1, 'No licence required. All questions were asked, not only the first. Record the result with the table versions, then ship.'];
  }
  function draw() {
    const [steps, cls, key, text] = decide(); path.innerHTML = '';
    steps.forEach(([l, t], i) => path.append(el('li', { class: (l === 'ok' ? '' : l) + (i === key ? ' key' : '') }, el('b', { text: String(i + 1) }), el('p', { text: t }))));
    cap.className = 'caption ' + cls; cap.firstChild.textContent = text;
  }
  draw();
});
