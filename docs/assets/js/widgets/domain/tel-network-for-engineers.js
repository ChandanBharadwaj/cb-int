/* Path of a data session through the 4G or 5G core: who authenticates, who assigns the IP, who enforces the throttle. */
IA.widget('tel-network-for-engineers', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-tnw-style')) document.head.append(el('style', { id: 'w-tnw-style', html: `
.w-tnw-svg { max-width: 640px; margin: 0 auto; }
.w-tnw-svg text { font-size: 9px; fill: var(--text); text-anchor: middle; }
.w-tnw-svg .sub { font-size: 6.8px; fill: var(--text-3); }
.w-tnw-svg .lane { font-size: 7.5px; fill: var(--text-3); text-anchor: start; letter-spacing: .05em; }
.w-tnw-svg rect.bg { fill: var(--surface); }
.w-tnw-svg rect.n { fill: var(--surface-2); stroke: var(--border); }
.w-tnw-svg rect.n.on { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 1.8; }
.w-tnw-svg line { stroke: var(--border); stroke-width: 1.3; }
.w-tnw-svg line.cp { stroke-dasharray: 3 3; }
.w-tnw-svg line.on { stroke: var(--accent); stroke-width: 2.6; }
.w-tnw-svg line.on.flow { stroke-dasharray: 6 4; animation: w-tnw-dash 0.9s linear infinite; }
.w-tnw-svg line.on.slow { stroke: var(--err); animation-duration: 3s; }
@keyframes w-tnw-dash { to { stroke-dashoffset: -20; } }
.w-tnw-role { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.w-tnw-role span { font-size: 11.5px; padding: 3px 8px; border: 1px solid var(--border); border-radius: 999px; color: var(--text-3); background: var(--surface-2); }
.w-tnw-role span b { font-family: var(--mono); color: var(--text); }
.w-tnw-role span.on { border-color: var(--accent); background: var(--accent-soft); }
` }));
  const W = 48, H = 26;
  const G = {
    '4G': {
      nodes: { UE: [6, 140, 'Phone', 'SIM inside'], RAN: [78, 140, 'eNodeB', 'radio'], GW1: [160, 140, 'SGW', 'serving gw'], GW2: [232, 140, 'PGW', 'IP + enforce'], NET: [306, 140, 'Internet', ''],
        MM: [78, 56, 'MME', 'mobility'], SUB: [160, 20, 'HSS', 'subscriber db'], POL: [232, 56, 'PCRF', 'policy'] },
      edges: { 'UE-RAN': 0, 'RAN-GW1': 0, 'GW1-GW2': 0, 'GW2-NET': 0, 'RAN-MM': 1, 'MM-SUB': 1, 'MM-GW1': 1, 'GW2-POL': 1 },
      roles: [['authenticates', 'MME + HSS'], ['assigns the IP', 'PGW'], ['enforces the throttle', 'PGW (rule from PCRF)']],
      steps: [
        [['UE', 'RAN', 'MM'], ['UE-RAN', 'RAN-MM'], -1, 'Attach. The phone connects to the base station (eNodeB), which forwards the attach request to the MME, the control-plane entry point of the 4G core.'],
        [['MM', 'SUB', 'UE'], ['MM-SUB'], 0, 'Authentication. The MME fetches a challenge from the HSS, which holds the same secret key as the SIM. The SIM answers the challenge; the network checks the answer. The MME also downloads the subscriber profile: allowed APNs and default QoS.'],
        [['MM', 'GW1', 'GW2'], ['MM-GW1', 'GW1-GW2'], 1, 'Session. The MME asks the SGW and PGW to create a default bearer for the internet APN. The PGW allocates the IP address.'],
        [['GW2', 'POL'], ['GW2-POL'], -1, 'Policy. The PGW asks the PCRF which rules apply to this subscriber: QoS class 9, hotspot allowed, usage to be monitored. A charging session is opened too.'],
        [['UE', 'RAN', 'GW1', 'GW2', 'NET'], ['UE-RAN', 'RAN-GW1', 'GW1-GW2', 'GW2-NET'], -1, 'Data flows on the user plane: phone, eNodeB, SGW, PGW, internet. In 4G the gateways carry packets and also take part in signalling. The PGW counts every megabyte.', 'flow'],
        [['POL', 'GW2', 'UE', 'RAN', 'GW1', 'NET'], ['GW2-POL', 'UE-RAN', 'RAN-GW1', 'GW1-GW2', 'GW2-NET'], 2, 'Threshold reached. The usage counter crosses the plan limit. The PCRF pushes a new rule and the PGW now limits the speed. Same session, same IP, different treatment.', 'slow']]
    },
    '5G': {
      nodes: { UE: [6, 140, 'Phone', 'SIM inside'], RAN: [78, 140, 'gNodeB', 'radio'], GW2: [196, 140, 'UPF', 'user plane'], NET: [306, 140, 'Internet', ''],
        MM: [60, 56, 'AMF', 'mobility'], SUB: [118, 14, 'UDM', '+ AUSF'], SM: [176, 74, 'SMF', 'sessions, IP'], POL: [250, 40, 'PCF', 'policy'] },
      edges: { 'UE-RAN': 0, 'RAN-GW2': 0, 'GW2-NET': 0, 'RAN-MM': 1, 'MM-SUB': 1, 'MM-SM': 1, 'SM-POL': 1, 'SM-GW2': 1 },
      roles: [['authenticates', 'AMF + AUSF/UDM'], ['assigns the IP', 'SMF'], ['enforces the throttle', 'UPF (rule from PCF via SMF)']],
      steps: [
        [['UE', 'RAN', 'MM'], ['UE-RAN', 'RAN-MM'], -1, 'Registration. The phone connects to the gNodeB, which forwards the registration request to the AMF. The phone sends its identity encrypted (SUCI), not the bare IMSI.'],
        [['MM', 'SUB', 'UE'], ['MM-SUB'], 0, 'Authentication. The AMF calls the AUSF and UDM over HTTP/2 service interfaces. The UDM holds the key shared with the SIM; challenge and response prove both sides are genuine. The AMF then fetches the subscription data.'],
        [['MM', 'SM', 'GW2'], ['MM-SM', 'SM-GW2'], 1, 'Session. The AMF forwards the PDU session request to the SMF. The SMF allocates the IP address, selects a UPF and programs it. Control (SMF) and packets (UPF) are now separate boxes.'],
        [['SM', 'POL'], ['SM-POL'], -1, 'Policy. The SMF asks the PCF for the rules: 5QI 9, hotspot allowed, usage monitoring. It also opens a charging session with the converged charging function.'],
        [['UE', 'RAN', 'GW2', 'NET'], ['UE-RAN', 'RAN-GW2', 'GW2-NET'], -1, 'Data flows on the user plane: phone, gNodeB, UPF, internet. No control function is in the packet path, so UPFs can be scaled and placed close to users.', 'flow'],
        [['POL', 'SM', 'GW2', 'UE', 'RAN', 'NET'], ['SM-POL', 'SM-GW2', 'UE-RAN', 'RAN-GW2', 'GW2-NET'], 2, 'Threshold reached. The PCF sends an updated rule to the SMF, which reprograms the UPF. The UPF now limits the speed. The plan’s small print has become a forwarding rule.', 'slow']]
    }
  };
  let gen = '5G', step = 0;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Network generation' });
  ['4G', '5G'].forEach((g) => {
    const b = el('button', { text: g + ' core', class: g === gen ? 'on' : '', 'aria-pressed': String(g === gen) });
    b.addEventListener('click', () => { gen = g; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  const pic = el('div'), roles = el('div', { class: 'w-tnw-role' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 'n' }), el('div', { class: 't' }));
  const prev = el('button', { class: 'btn', text: '‹ Back', onclick: () => { if (step > 0) { step--; draw(); } } });
  const next = el('button', { class: 'btn primary', text: 'Next ›', onclick: () => { step = step >= 5 ? 0 : step + 1; draw(); } });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'w-controls' }, seg, prev, next, el('span', { class: 'tiny', text: 'Toggle the generation, then step through. Dashed lines are control plane, solid lines carry user data.' })),
    pic, roles), cap);
  function draw() {
    const g = G[gen], [act, edges, role, text, mode] = g.steps[step];
    const s = svg('svg', { viewBox: '0 0 360 178', class: 'w-tnw-svg', role: 'img', 'aria-label': gen + ' core network functions and the path of a data session' });
    s.append(svg('text', { x: 4, y: 9, class: 'lane', text: 'CONTROL PLANE' }), svg('text', { x: 4, y: 132, class: 'lane', text: 'USER PLANE' }));
    Object.entries(g.edges).forEach(([k, cp]) => {
      const [a, b] = k.split('-'), A = g.nodes[a], B = g.nodes[b], on = edges.includes(k);
      const flow = on && !cp && mode && !ctx.reduced;
      s.append(svg('line', { x1: A[0] + W / 2, y1: A[1] + H / 2, x2: B[0] + W / 2, y2: B[1] + H / 2, class: (cp ? 'cp' : '') + (on ? ' on' : '') + (flow ? ' flow' : '') + (on && !cp && mode === 'slow' ? ' slow' : '') }));
    });
    Object.entries(g.nodes).forEach(([id, [x, y, label, sub]]) => {
      s.append(svg('rect', { x, y, width: W, height: H, rx: 6, class: 'bg' }), svg('rect', { x, y, width: W, height: H, rx: 6, class: 'n' + (act.includes(id) ? ' on' : '') }),
        svg('text', { x: x + W / 2, y: y + (sub ? 12 : 16), text: label }));
      if (sub) s.append(svg('text', { x: x + W / 2, y: y + 21, class: 'sub', text: sub }));
    });
    pic.innerHTML = ''; pic.append(s);
    roles.innerHTML = '';
    g.roles.forEach(([r, who], i) => roles.append(el('span', { class: i === role ? 'on' : '' }, r + ': ', el('b', { text: who }))));
    cap.children[0].textContent = (step + 1) + '/6';
    cap.children[1].textContent = text;
    prev.disabled = step === 0;
    next.textContent = step >= 5 ? '↺ Restart' : 'Next ›';
  }
  draw();
});
