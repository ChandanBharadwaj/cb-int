/* Beginner intro: before (Kafka + ZooKeeper) vs after (KRaft controllers inside Kafka). */
IA.widget('kraft-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-krafti-style')) document.head.append(el('style', { id: 'w-krafti-style', html: `
.w-krafti-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
.w-krafti-c { border: 1px solid var(--border); border-radius: 12px; padding: 10px; background: var(--surface-2); transition: all .3s; }
.w-krafti-c h5 { margin: 0 0 6px; font-size: 13px; }
.w-krafti-n { display: inline-block; font-size: 12px; font-family: var(--mono); border: 1.5px solid var(--border); border-radius: 8px; padding: 3px 7px; margin: 2px; background: var(--surface); transition: all .3s; }
.w-krafti-n.on { border-color: var(--accent); background: var(--accent-soft); font-weight: 700; }
.w-krafti-n.zk { border-color: var(--text-3); border-style: dashed; }
.w-krafti-c.dim { opacity: .4; }
` }));
  const zk = el('div', { class: 'w-krafti-c' }, el('h5', { text: 'Before 4.0: two systems' }), el('div', {}, ['zk-1', 'zk-2', 'zk-3'].map((t) => el('span', { class: 'w-krafti-n zk', text: t }))), el('div', {}, ['broker 1', 'broker 2 (controller)', 'broker 3'].map((t) => el('span', { class: 'w-krafti-n', text: t }))));
  const ctl = ['controller 1', 'controller 2', 'controller 3'].map((t) => el('span', { class: 'w-krafti-n', text: t }));
  const kr = el('div', { class: 'w-krafti-c' }, el('h5', { text: 'KRaft (3.3+, only option in 4.0): one system' }), el('div', {}, ctl), el('div', {}, ['broker 1', 'broker 2', 'broker 3'].map((t) => el('span', { class: 'w-krafti-n', text: t }))));
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Press “Show me” to compare the old and the new way of storing cluster metadata.' }));
  const btn = el('button', { class: 'btn primary', text: '▶ Show me' });
  root.append(el('div', { class: 'w-krafti-g' }, zk, kr), el('div', { class: 'w-controls', style: { marginTop: '12px', justifyContent: 'center' } }, btn), cap);
  let gen = 0;
  const F = [
    [() => { zk.classList.remove('dim'); kr.classList.add('dim'); }, 'Before: metadata lived in a separate ZooKeeper ensemble. One broker acted as controller and had to load everything from ZooKeeper when it took over.'],
    [() => { zk.classList.add('dim'); kr.classList.remove('dim'); ctl.forEach((c) => c.classList.remove('on')); }, 'KRaft: a few Kafka nodes act as controllers. No ZooKeeper to run.'],
    [() => ctl[1].classList.add('on'), 'They vote. Controller 2 wins a majority and becomes the <b>active controller</b>.'],
    [() => {}, 'It writes every change (new topic, new partition leader) into a log. The others copy it; brokers read it to stay up to date.'],
    [() => { ctl[1].classList.remove('on'); ctl[1].style.opacity = '.3'; ctl[0].classList.add('on'); }, 'If it dies, controller 1 already has the full log and takes over within seconds.']
  ];
  btn.addEventListener('click', async () => {
    const g = ++gen; ctl.forEach((c) => { c.style.opacity = ''; c.classList.remove('on'); });
    for (const [fn, t] of F) { fn(); cap.firstChild.innerHTML = t; if (!reduced) { await sleep(2200); if (g !== gen) return; } }
  });
});
