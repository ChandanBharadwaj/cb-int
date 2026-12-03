(function () {
  // Page-weight model: n micro-frontends on one page, each with its own code, sharing (or not) one framework runtime.
  function mf(v) {
    const n = Math.round(v.mfes), k = Math.min(n + 1, Math.round(v.copies));
    const shared = v.runtime + n * v.own;
    const dup = k * v.runtime + n * v.own;
    return { n, k, shared, dup, extra: dup - shared };
  }
  const kb = (x) => Math.round(x).toLocaleString('en-US') + ' kB';

  SD.register({
    slug: 'micro-frontends',
    domain: 4,
    title: 'Micro-Frontends',
    examples: 'Module Federation, IKEA, Spotify, Zalando',
    tagline: 'Split one large web frontend into parts that <b>separate teams build, test and deploy on their own</b>, then compose them into one page: at build time, in the browser, on the server or edge, or with iframes. You gain teams that do not wait for each other. You pay with <b>a heavier page, a less uniform look and more things to operate</b>.',
    tldr: {
      problem: 'The backend is already split into small services, each owned by one team. But every team still commits to <b>one frontend codebase</b> that is built and released as one unit. A release where everybody\'s changes ship together is called a <b>release train</b>. A fix to the cart waits for the checkout team\'s broken test, a framework upgrade is a company-wide project, and nobody owns the total size of the download.',
      idea: 'Cut the frontend <b>vertically by business area</b> (catalog, cart, checkout), not by technical layer. Each team owns its slice from the screen down to the data and ships its own <b>bundle</b> (the packed JavaScript file the browser downloads). A thin <b>app shell</b> (a small host program) puts the slices together behind one URL. Each slice is a <b>micro-frontend (MFE)</b>. The slices share only a <b>design system</b> (one library of buttons, colours and spacing) and a few libraries with fixed versions. They talk through <b>URLs and browser events</b>, not through shared data in memory.',
      insight: 'Micro-frontends solve an <b>organisational</b> problem (teams blocking each other), not a technical one. How you join the parts matters less than three rules: <b>each team deploys alone</b>, <b>no data in memory is shared between slices</b>, and <b>one framework version on the page at a time</b> unless you are in a planned migration. With two or three teams, one well-structured frontend (a "modular monolith") is cheaper.',
      numbers: [
        { v: '2016 → 2019', l: 'Thoughtworks Radar: Assess (Nov 2016), Trial (May 2018), Adopt (Nov 2019)' },
        { v: '5 ways', l: 'to join the parts: packages at build time, JavaScript (JS) loaded in the browser, HTML joined on the server or edge, iframes, web components' },
        { v: '1 copy', l: 'of the framework per page is the target; each extra copy is tens of kilobytes (kB) of JavaScript to download and run (rule of thumb)' }
      ]
    },

    intro: {
      what: 'A web <b>frontend</b> is the code that runs in the browser: HTML, CSS and JavaScript. Most companies build it as <b>one application</b>. A build tool packs all the JavaScript into files called <b>bundles</b>, and the whole thing is released at once. Often it is a <b>single-page application (SPA)</b>: the browser loads one page, and JavaScript swaps the screens without a full reload.<br><br>One application works well for one team. With many teams it becomes a queue. Everybody shares one codebase, one build and one release, so one team\'s broken test stops every other team from shipping.<br><br>A <b>micro-frontend (MFE)</b> is a part of the web application that <b>one team builds, tests and deploys on its own</b>, the way a microservice works on the backend. The split follows business areas, for example catalog, cart and checkout. Such a part is called a <b>vertical slice</b>, because the team owns everything for that area, from the screen down to the data.<br><br>The user still sees <b>one website</b>. A small host program called the <b>app shell</b> decides which slice belongs to the current URL, loads it and places it on the page. Joining the slices is called <b>composition</b>. It can happen in four places: when the code is built, in the browser while the page runs, on a server or on the <b>content delivery network (CDN)</b> (servers close to the user that deliver files, also called the edge), or by putting each slice in its own <b>iframe</b> (a page inside the page).<br><br>Two things are shared on purpose. A <b>design system</b> is one library of buttons, colours and spacing, so the slices look like one product and the user experience (UX) stays the same everywhere. The <b>framework</b> (for example React) is the library every slice is written in. Every copy of it must be downloaded and run by the browser, so the page should carry one copy, not one per slice.<br><br>Why this matters: micro-frontends buy <b>team independence</b>. The price is a heavier page, more effort to keep the look consistent, and more moving parts to run. They pay off with many teams and cost more than they give with few.',
      analogy: {
        icon: '🏬',
        title: 'A shopping mall with independent shops',
        text: 'A mall gives every shop the same corridors, signs, opening hours and electricity. Each shop decorates, stocks and renovates its own space without closing the mall. The mall owner is the app shell; the shared rules are the design system. The analogy breaks in one place: shops in a mall do not slow each other down, but every micro-frontend adds JavaScript to the <b>same page</b> and the same main thread.'
      },
      problem: 'Forty developers in six teams work on one single-page app with one build and one release. Six teams means 15 pairs of teams that can block each other.<br><br>The Cart team has a one-line fix ready. The Checkout team\'s test is failing for an unrelated reason. Because there is <b>one pipeline</b>, the Cart fix cannot ship until Checkout is green again.<br><br>The framework needs a major upgrade. In one codebase that means changing every screen of all six teams at the same time, so it is postponed for two years.<br><br>A bug in the product page throws an error, and the checkout goes blank too, because all the code is one bundle running in one page.<br><br>None of these is a coding mistake. They all come from <b>many teams sharing one deployable unit</b>. The question this page answers is: <b>how do several teams ship one frontend without waiting for each other?</b>',
      story: [
        {
          stage: 'naive',
          title: 'One frontend, many teams',
          text: 'All teams commit to one repository and one build. A single pipeline produces one bundle, and everything is released together. It is simple, looks consistent and is the lightest page you can ship. <b>This works until</b> there are so many teams that they start to queue behind each other, roughly more than three.',
          scene: {
            nodes: [
              { id: 'a', label: 'Catalog team', sub: 'commits', kind: 'team', at: [70, 0] },
              { id: 'b', label: 'Cart team', sub: 'commits', kind: 'team', at: [210, 0] },
              { id: 'c', label: 'Checkout team', sub: 'commits', kind: 'team', at: [350, 0] },
              { id: 'app', label: 'One SPA', sub: 'one build, one deploy', kind: 'service', at: [210, 110] },
              { id: 'u', label: 'Browser', sub: 'one bundle', kind: 'client', at: [210, 220] }
            ],
            edges: [{ from: 'a', to: 'app' }, { from: 'b', to: 'app' }, { from: 'c', to: 'app' }, { from: 'app', to: 'u' }],
            flow: [['a>app', 'b>app', 'c>app'], 'app>u'],
            badges: { app: ['release train', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'Everyone waits for everyone',
          text: 'With more teams the single pipeline becomes a queue. One failing test stops all releases, the bundle grows and nobody owns its size, and a framework upgrade needs every team at once. <b>This is the problem:</b> the teams are independent on the backend and <b>tied together again in the browser</b>. Here Catalog and Cart are ready, and both wait for Checkout.',
          scene: {
            nodes: [
              { id: 'a', label: 'Catalog team', sub: 'ready to ship', kind: 'team', at: [70, 0] },
              { id: 'b', label: 'Cart team', sub: 'ready to ship', kind: 'team', at: [210, 0] },
              { id: 'c', label: 'Checkout team', sub: 'test is red', kind: 'team', at: [350, 0] },
              { id: 'app', label: 'One SPA', sub: 'release blocked', kind: 'service', at: [210, 110] },
              { id: 'u', label: 'Browser', sub: 'old version', kind: 'client', at: [210, 220] }
            ],
            edges: [{ from: 'a', to: 'app' }, { from: 'b', to: 'app' }, { from: 'c', to: 'app' }, { from: 'app', to: 'u', dashed: true }],
            flow: [['a>app', 'b>app', 'c>app']],
            err: ['app', 'c'], warn: ['a', 'b'],
            badges: { app: ['blocked', 'err'], a: ['waiting', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'A shell composes independently shipped parts',
          text: 'Each team ships its own bundle. A thin <b>app shell</b> owns the URL routing and the page layout, and loads the slices while the page runs. Checkout can be failing without blocking Cart. A shared <b>design system</b> keeps the slices looking like one product. <b>This is the fix because</b> a release now involves one team only. <b>Choose otherwise</b> with one to three teams: one frontend with clear folder ownership is lighter and simpler.',
          scene: {
            nodes: [
              { id: 'a', label: 'Catalog MFE', sub: 'own deploy', kind: 'service', at: [70, 0] },
              { id: 'b', label: 'Cart MFE', sub: 'own deploy', kind: 'service', at: [210, 0] },
              { id: 'c', label: 'Checkout MFE', sub: 'own deploy', kind: 'service', at: [350, 0] },
              { id: 'app', label: 'App shell', sub: 'routes + layout', kind: 'edge', at: [210, 110] },
              { id: 'u', label: 'Browser', sub: 'one website', kind: 'client', at: [210, 220] }
            ],
            edges: [{ from: 'a', to: 'app' }, { from: 'b', to: 'app' }, { from: 'c', to: 'app' }, { from: 'app', to: 'u' }],
            flow: ['b>app', 'app>u'],
            ok: ['a', 'b', 'app'], warn: ['c'],
            badges: { b: ['shipped alone', 'ok'], c: ['still red', 'warn'] }
          }
        }
      ],
      usedBy: ['IKEA (edge-side includes)', 'Zalando (Mosaic, then Interface Framework)', 'Spotify (earlier desktop client)', 'webpack Module Federation', 'single-spa', 'Thoughtworks Technology Radar'],
      whenToUse: [
        '<b>Many teams</b> (roughly five or more) share one frontend and block each other\'s releases',
        'The product splits cleanly into <b>business areas with few shared screens</b>',
        'You must <b>migrate a legacy frontend piece by piece</b> while it stays in production'
      ],
      whenNot: [
        'One to three teams: a <b>modular monolith frontend</b> in one repository is simpler and lighter',
        'The teams are split by layer, not by business area: fix the organisation first (see <a href="conways-law.html">Conway\'s Law</a>)',
        'Every screen needs data from every area: you would only move the coupling into the browser (see <a href="ms-service-boundaries.html">service boundaries</a>)'
      ],
      glossary: [
        { term: 'Micro-frontend (MFE)', def: 'A part of a web user interface that one team builds and deploys on its own. On this page it is also called a slice.' },
        { term: 'Bundle', def: 'The packed JavaScript file (or files) a build tool produces and the browser downloads.' },
        { term: 'Single-page application (SPA)', def: 'A web app that loads one page and then changes screens with JavaScript, without full page reloads.' },
        { term: 'Vertical slice', def: 'One business area (for example the cart) owned by one team, from the screen down to the data.' },
        { term: 'Release train', def: 'A release in which the changes of all teams ship together. If one change is not ready, everything waits.' },
        { term: 'App shell (host)', def: 'The thin application that owns the URL, the page layout and the loading of micro-frontends. It holds no business logic.' },
        { term: 'Composition', def: 'Joining the slices into one page: at build time, in the browser, on a server or the edge, or with iframes.' },
        { term: 'Remote', def: 'A micro-frontend bundle that the shell loads while the page runs, from a separate deployment.' },
        { term: 'Manifest', def: 'A small list that maps each slice name to the address and version of its current bundle. Changing one line deploys or rolls back a slice.' },
        { term: 'Module Federation', def: 'A feature of the webpack bundler that lets separately built bundles load code from each other in the browser and share libraries.' },
        { term: 'Shared singleton', def: 'A library, such as the framework, that must exist only once on the page. The bundles agree on which single copy everybody uses.' },
        { term: 'Version range (semver)', def: 'A rule such as <code>^18.2.0</code>: any version 18.x.x from 18.2.0 upwards is acceptable, version 19 is not.' },
        { term: 'Server-side or edge composition', def: 'Joining pieces of HTML from several teams on a server or on the content delivery network (CDN) before the page reaches the browser.' },
        { term: 'Content delivery network (CDN) / edge', def: 'Servers close to the user that deliver files quickly and can do small jobs such as joining HTML pieces.' },
        { term: 'Design system', def: 'A versioned library of user-interface components and style values (tokens) that keeps separately built parts looking the same.' },
        { term: 'Backend for frontend (BFF)', def: 'A small API owned by a frontend team. It collects and shapes backend data for that one frontend, so the browser makes one call.' },
        { term: 'Error boundary', def: 'A wrapper around a part of the page that catches its errors and shows a fallback, so the rest of the page keeps working.' },
        { term: 'Custom event', def: 'A named message a script sends inside the browser page. Any other script can listen for it. The sender does not wait for an answer.' },
        { term: 'Largest contentful paint (LCP)', def: 'The time until the biggest visible element of the page is drawn. A common target is 2.5 seconds or less.' },
        { term: 'Modular monolith frontend', def: 'One codebase and one build, with strict internal borders and a named owner per folder. The alternative for a small number of teams.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Vertical slices</b>: split by business area, one team owns the user interface, the backend for frontend (BFF, a small API for this one frontend) and the data for its slice',
        '<b>Independent deploys</b>: a team releases without rebuilding or redeploying the shell or other slices',
        '<b>Thin shell</b>: routing, layout, authentication session and loading only; no business logic',
        '<b>No shared runtime state</b> (no data in browser memory that several slices read and write): communicate through the URL, custom events and backend APIs',
        '<b>One design system</b>: versioned components and tokens, owned as a product',
        '<b>Isolation</b>: prefixed CSS and events, an error boundary and a fallback around every slice'
      ],
      nonFunctional: [
        'Lead time: a one-line UI fix reaches production in under 1 hour without another team (<em>example target</em>)',
        'Performance budget per route, e.g. JavaScript ≤ 200 kB gzipped (compressed for transfer) and largest contentful paint (LCP), the time until the biggest visible element is drawn, ≤ 2.5 s for 75% of page loads (written p75). The budget is checked in continuous integration (CI), the automated build and test run on every change',
        'One copy of the framework runtime per page outside planned migrations',
        'A failed slice degrades its own area only; the rest of the page stays usable',
        'Design-system adoption: at most two major versions live at once',
        'Rollback of one slice in under 5 minutes by repointing to the previous bundle'
      ],
      outOfScope: [
        '<b>Micro-frontend anarchy</b>: mixing several frameworks on one page with no migration plan',
        '<b>Shared global store</b>: one object in browser memory (for example a Redux store) that all slices read and write',
        '<b>Horizontal split</b>: teams cut by technical layer, such as a "header team" and a "forms team", instead of by business area',
        '<b>Fat shell</b>: business rules and data fetching creeping into the host',
        '<b>Nano-frontends</b>: a deployable per button, each with its own pipeline'
      ]
    },

    calculator: {
      intro: 'This models what micro-frontends cost the user and save the organisation. A page shows several micro-frontends. Each has its <b>own code</b>, and all of them need the <b>framework</b>. If they share one framework copy the page is as light as it can be. Every extra copy is downloaded again. Sizes are <b>gzipped</b>, which means compressed for transfer, in kilobytes (kB). The last two results count how many agreements between teams must be kept. <b>Try this:</b> move "Framework copies on the page" from 3 down to 1 and watch the extra download drop to zero. Then raise "Teams" and watch how fast the number of team pairs grows.',
      inputs: [
        { id: 'mfes', label: 'Micro-frontends on one page', help: 'How many separately deployed slices appear on the same page. More slices mean more code and more requests.', min: 1, max: 12, value: 4 },
        { id: 'runtime', label: 'Size of one framework copy (gzipped)', help: 'Download size of the framework itself, for example React. Each copy on the page costs this much. Smaller is better.', min: 10, max: 150, value: 45, unit: 'kB' },
        { id: 'own', label: 'Own code per micro-frontend (gzipped)', help: 'Download size of the code one team wrote for its slice, without the framework. Smaller is better.', min: 5, max: 200, value: 40, unit: 'kB' },
        { id: 'copies', label: 'Framework copies on the page (1 = shared)', help: '1 means every slice uses the same copy, which is the goal. A higher number means some slices bring their own copy. Lower is better.', min: 1, max: 6, value: 3 },
        { id: 'mbps', label: 'Connection speed of the user', help: 'Download speed in megabits per second (Mbps). 1.6 Mbps is a slow mobile connection. Slower connections make every extra kilobyte hurt more.', min: 0.4, max: 50, value: 1.6, step: 0.1, unit: 'Mbps', log: true },
        { id: 'teams', label: 'Frontend teams', help: 'How many teams work on this frontend. Used only for the last result.', min: 2, max: 40, value: 8 }
      ],
      outputs: [
        { label: 'JavaScript on the page with one shared framework copy', help: 'The best case: one framework copy plus the own code of every slice. Lower is better.', fmt: 'raw', f: (v) => kb(mf(v).shared) },
        { label: 'JavaScript on the page with the copies you chose', help: 'What the user really downloads with your number of framework copies. Lower is better.', fmt: 'raw', f: (v) => kb(mf(v).dup) },
        { label: 'Extra download caused by duplicate framework copies', help: 'The difference between the two rows above, and how long it takes to download at the chosen speed. 0 is the goal.', fmt: 'raw', f: (v) => { const x = mf(v); return kb(x.extra) + ' · ' + (x.extra * 8 / (v.mbps * 1000)).toFixed(1) + ' s'; } },
        { label: 'Extra requests before the page first shows', help: 'Each slice needs two files: a small entry file and its main code file (chunk). More requests mean a slower first screen. Lower is better.', fmt: 'raw', f: (v) => (2 * mf(v).n) + ' requests' },
        { label: 'Agreements to keep stable: through the shell · slice to slice', help: 'First number: one agreement (contract) per slice if slices only talk through the shell. Second: the number if every slice imports from every other. Lower is better, so keep slices from calling each other directly.', fmt: 'raw', f: (v) => { const n = mf(v).n; return n + ' · ' + (n * (n - 1) / 2); } },
        { label: 'Pairs of teams that must coordinate if all share one release', help: 'With one shared release, every team can block every other team. This counts the pairs. Micro-frontends remove these pairs.', fmt: 'raw', f: (v) => { const t = Math.round(v.teams); return (t * (t - 1) / 2) + ' pairs'; } }
      ],
      note: '<b>How the numbers are worked out.</b> Page weight = framework copies × framework size + slices × own code. The extra download is the weight of the copies beyond the first, and its time is that weight divided by the connection speed. The copies slider is capped at slices + 1 (each slice plus the shell). Sizes are transfer sizes and <em>estimates</em>; measure your own bundles. The time ignores parsing and running the code, which on a mid-range phone often costs as much again. The last two rows are counting: agreements through the shell grow in step with the number of slices, direct imports between slices grow with the square, and so do pairs of teams on one release. <b>What to notice:</b> micro-frontends <b>remove the team pairs and add bytes and requests</b>. That is the whole trade.'
    },

    api: [
      { m: 'DOC', p: 'Slice contract: <acme-mini-cart>', d: 'What a slice exposes to others: element or module name, attributes/props, events it emits and listens to, and the URL paths it owns. This is the only thing other teams may depend on.' },
      { m: 'YAML', p: 'mfe-manifest (remote registry)', d: 'Maps slice name → bundle URL, version, integrity hash (a checksum that proves the file was not changed) and rollout ring (which group of users gets it first). The shell reads it at run time, so a deploy or rollback is a pointer change, not a shell release.' },
      { m: 'POLICY', p: 'Shared dependency policy', d: 'Which libraries are shared singletons (framework, router, design system), the allowed version range, and who approves a major upgrade. Everything else is bundled privately.' },
      { m: 'EVENT', p: 'cart:item-added (browser CustomEvent)', d: 'Namespaced event with a small, versioned payload: <code>{ sku, qty }</code>. Fire and forget; no slice may require a listener to exist.' },
      { m: 'ADR', p: 'ADR-031: Run-time composition with Module Federation', d: 'Why this composition style, how the split follows team boundaries, performance budget per route, fallback behaviour and when a slice may be merged back.' },
      { m: 'SLO', p: 'Per-route web vitals', d: 'A service level objective (SLO) is a measurable target you promise to keep. Here: largest contentful paint (LCP), interaction to next paint (INP), which is how fast the page reacts to a click or tap, and JavaScript weight per route, each with an owner. A slice that breaks the budget blocks its own release, not everybody\'s.' }
    ],
    dataModel: [
      { name: 'mfe_release', store: 'Postgres (manifest service)', fields: [['name', 'text', 'pk'], ['version', 'text', 'pk'], ['ring', 'canary|stable', 'pk'], ['url', 'text'], ['integrity', 'text'], ['active', 'boolean', 'idx'], ['deployed_at', 'timestamptz']], note: 'One active row per (name, ring). Rollback flips <code>active</code> to the previous version; bundles are immutable and content-hashed on the CDN.' },
      { name: 'shared_dependency', store: 'Policy file in the platform repo', fields: [['package', 'text', 'pk'], ['range', 'semver range'], ['singleton', 'boolean'], ['owner_team', 'text'], ['upgrade_deadline', 'date']], note: 'The continuous integration (CI) run compares each slice\'s <code>package.json</code> against this file and fails on a framework version outside the range.' },
      { name: 'route_ownership', store: 'Shell configuration', fields: [['path_prefix', 'text', 'pk'], ['slice', 'text', 'fk'], ['team', 'text'], ['fallback', 'text'], ['js_budget_kb', 'int']], note: 'The shell\'s router table. One prefix has exactly one owner; inside the prefix the slice routes on its own.' }
    ],

    architecture: {
      title: 'Run-time composition: shell, remotes, a BFF per slice',
      nodes: [
        { id: 'user', label: 'Browser', sub: 'one URL, one page', kind: 'client', wide: [90, 0], tall: [70, 0], tip: 'The user sees one site. All slices run in the same document and on the same main thread.' },
        { id: 'cdn', label: 'CDN / edge', sub: 'immutable bundles', kind: 'edge', wide: [280, 0], tall: [210, 0], tip: 'Serves the shell and every slice\'s content-hashed bundle. With edge composition this node also assembles HTML fragments.' },
        { id: 'shell', label: 'App shell', sub: 'routes · layout · auth', kind: 'service', wide: [470, 0], tall: [210, 105], tip: 'Thin host. Owns the top-level router and layout slots, loads the slice for the current route, wraps each in an error boundary. Custom events between slices travel through the shared window it owns.' },
        { id: 'manifest', label: 'Remote manifest', sub: 'name → URL@version', kind: 'store', wide: [680, 0], tall: [350, 0], tip: 'Tells the shell where each slice\'s current bundle lives. Deploy and rollback change this pointer.' },
        { id: 'ds', label: 'Design system', sub: 'tokens + components', kind: 'compute', wide: [90, 115], tall: [70, 105], tip: 'A versioned package every slice imports. Shared as a singleton at run time so the page loads it once.' },
        { id: 'cat', label: 'Catalog MFE', sub: 'team Catalog', kind: 'service', wide: [280, 115], tall: [70, 210], tip: 'Owns /products. Built and deployed by the Catalog team on its own pipeline.' },
        { id: 'cart', label: 'Cart MFE', sub: 'team Cart', kind: 'service', wide: [470, 115], tall: [210, 210], tip: 'Owns /cart and exposes a mini-cart element other pages can embed.' },
        { id: 'chk', label: 'Checkout MFE', sub: 'team Checkout', kind: 'service', wide: [680, 115], tall: [350, 210], tip: 'Owns /checkout. Often the first slice to be isolated because its risk and release rhythm differ.' },
        { id: 'bffa', label: 'Catalog BFF', sub: 'owned by Catalog', kind: 'service', wide: [280, 230], tall: [70, 315], tip: 'Backend for frontend: shapes data for this slice only, so the slice makes one call instead of five.' },
        { id: 'bffb', label: 'Cart BFF', sub: 'owned by Cart', kind: 'service', wide: [470, 230], tall: [210, 315], tip: 'Same team as the Cart MFE. UI and BFF deploy together when the contract between them changes.' },
        { id: 'bffc', label: 'Checkout BFF', sub: 'owned by Checkout', kind: 'service', wide: [680, 230], tall: [350, 315], tip: 'Holds the session with the payment provider; the browser never sees those credentials.' },
        { id: 'svc', label: 'Domain services', sub: 'orders · stock · pricing', kind: 'service', wide: [470, 340], tall: [210, 420], tip: 'The microservices behind the BFFs. Slices never call them directly.' }
      ],
      edges: [
        { from: 'user', to: 'cdn' },
        { from: 'cdn', to: 'shell' },
        { from: 'shell', to: 'manifest' },
        { from: 'shell', to: 'cat', bidi: true },
        { from: 'shell', to: 'cart', bidi: true },
        { from: 'shell', to: 'chk', bidi: true },
        { from: 'ds', to: 'cat', dashed: true },
        { from: 'cat', to: 'bffa' },
        { from: 'cart', to: 'bffb' },
        { from: 'chk', to: 'bffc' },
        { from: 'bffa', to: 'svc' },
        { from: 'bffb', to: 'svc' },
        { from: 'bffc', to: 'svc' }
      ]
    },

    scenarios: [
      {
        id: 'load', title: 'Loading a page: the shell joins the parts in the browser', tone: 'info',
        steps: [
          { text: 'The browser requests <code>/products/42</code>. The content delivery network (CDN) returns the <b>app shell</b>: a small HTML page and a small script. It contains no business code yet.', flow: ['user>cdn', 'cdn>shell'], badges: { shell: 'tiny host' } },
          { text: 'The shell reads the <b>manifest</b>, a list that says where the current bundle of each slice lives (for example "cart is at version 87"). The shell itself was built without knowing any slice version. This is what lets a team deploy without a shell release.', status: 'correct', flow: ['shell>manifest'], badges: { manifest: 'cart → v87' } },
          { text: 'The URL <code>/products</code> belongs to the Catalog team, so the shell loads the <b>Catalog</b> bundle. It also loads the small cart icon (the mini-cart) from the Cart bundle for the page header. A bundle loaded this way is called a <b>remote</b>.', flow: [['shell>cat', 'shell>cart']], ok: ['cat', 'cart'], badges: { cat: 'route owner', cart: 'header slot' } },
          { text: 'The bundles agree on <b>shared libraries</b>: the framework and the design system are downloaded once and used by all slices. Everything else stays private to its slice. One copy keeps the page light.', status: 'correct', flow: ['ds>cat'], ok: ['ds'], badges: { ds: ['loaded once', 'ok'] } },
          { text: 'Each slice calls <b>its own backend for frontend (BFF)</b>, a small API owned by the same team, which collects data from the services behind it.', status: 'correct', flow: [['cat>bffa', 'cart>bffb'], ['bffa>svc', 'bffb>svc']], ok: ['bffa', 'bffb'], tone: 'ok' },
          { text: '<b>The result is right:</b> one website for the user, three separate deployments for the organisation. <b>Choose this run-time composition</b> for app-like products with many teams. The cost is extra requests before the page shows, so it needs the loading fixes shown in the "ten slices" scenario.', status: 'choose', nodes: ['shell', 'cat', 'cart'], ok: ['shell'], badges: { shell: ['1 site, 3 deploys', 'ok'] } }
        ]
      },
      {
        id: 'comm', title: 'Add to cart: slices talk through events, not shared data', tone: 'info',
        steps: [
          { text: 'The user clicks "Add to cart" inside the <b>Catalog</b> slice. Catalog contains no Cart code and does not import any.', nodes: ['cat'], badges: { cat: 'click' } },
          { text: 'Catalog sends the request to the Cart API through its BFF. Then it sends a browser event named <code>cart:item-added</code> on the page\'s shared <code>window</code> object. An event is a small message that anyone may listen for. The sender does not wait for an answer.', status: 'correct', flow: ['cat>bffa', 'bffa>svc', 'cat>shell'], badges: { shell: 'cart:item-added' } },
          { text: 'The <b>mini-cart</b> listens for that event and fetches the new count from its own BFF. If the mini-cart is not on the page, nothing breaks, because nobody was waiting for a reply.', status: 'correct', flow: ['shell>cart', 'cart>bffb'], ok: ['cart'], badges: { cart: ['count = 3', 'ok'] } },
          { text: 'Moving between screens works the same way. Catalog simply links to <code>/checkout</code>, and the shell swaps the slice. <b>The URL is the agreement</b> between teams.', status: 'correct', flow: ['shell>chk'], ok: ['chk'], tone: 'ok' },
          { text: '<b>Choose URLs and events</b> between slices: each team can change its internals freely as long as the event name and the URL stay the same. <b>Do not share a global store</b> (one object in memory that all slices read and write). Then every slice depends on its exact shape, and one team\'s change breaks the others while the page runs.', status: 'choose', nodes: ['shell', 'cat', 'cart'], badges: { shell: ['events + URL', 'info'] } }
        ]
      },
      {
        id: 'ship', title: 'A bad release of one slice, and the rollback', tone: 'err',
        steps: [
          { text: 'The Cart team deploys version 88 at 14:00. They upload a new bundle to the CDN and change one line in the manifest. <b>No shell release and no other team is involved.</b>', status: 'correct', flow: ['shell>manifest'], badges: { manifest: 'cart → v88', cart: 'v88' } },
          { text: 'Version 88 throws an error when it draws the cart for logged-out users. Without protection, that one error would remove the whole page from the screen.', status: 'problem', flow: ['shell>cart'], err: ['cart'], badges: { cart: ['render error', 'err'] }, tone: 'err' },
          { text: 'The shell wraps every slice in an <b>error boundary with a timeout</b>: a wrapper that catches the error, or gives up waiting, and shows a fallback. The cart area shows a plain "Cart" link. Catalog and checkout keep working.', status: 'fix', flow: ['shell>cat'], warn: ['cart'], ok: ['cat', 'chk'], badges: { cart: ['fallback link', 'warn'] }, tone: 'warn' },
          { text: 'The error alert carries the slice name and version, so it wakes the <b>Cart team only</b>. They point the manifest back to version 87. Old bundles are never changed or deleted, so the rollback takes effect at once.', status: 'fix', flow: ['shell>manifest', 'shell>cart'], ok: ['cart', 'manifest'], badges: { manifest: ['cart → v87', 'ok'] }, tone: 'ok' },
          { text: '<b>This is the main benefit of micro-frontends:</b> one team\'s mistake damages one area and is undone by one team. <b>It only holds if</b> every slice has an error boundary and a fallback. A slice without them can still take the whole page down.', status: 'choose', nodes: ['shell', 'cart'], ok: ['shell'], badges: { shell: ['boundary per slice', 'ok'] } }
        ]
      },
      {
        id: 'clash', title: 'Two framework versions on one page', tone: 'err',
        steps: [
          { text: 'The Checkout team upgrades to the next <b>major</b> framework version on its own. A major version is one that may break existing code. The shell and the other slices stay on the old one.', status: 'problem', nodes: ['chk'], warn: ['chk'], badges: { chk: 'framework v19', shell: 'framework v18' } },
          { text: 'There are two bad outcomes. If the framework is a <b>shared singleton</b> (only one copy allowed on the page), Checkout must run on a version it was not built for and fails while the page runs. If it is not shared, the page downloads <b>two copies</b>.', status: 'wrong', flow: ['shell>chk'], err: ['chk'], badges: { chk: ['version mismatch', 'err'] }, tone: 'err' },
          { text: 'Two copies also break shared user-interface parts. A design-system component drawn by one copy cannot use data or features provided by the other copy (in React: context and hooks).', status: 'wrong', flow: ['ds>cat'], warn: ['ds'], badges: { ds: ['2 runtimes', 'warn'] }, tone: 'warn' },
          { text: '<b>The fix is a shared dependency policy.</b> The framework is a singleton with an agreed version range. The continuous integration (CI) run, which builds and tests every change, rejects a slice outside the range. A major upgrade becomes a planned migration with a deadline, led by the platform team.', status: 'fix', nodes: ['shell', 'cat', 'cart', 'chk'], ok: ['shell', 'cat', 'cart', 'chk'], badges: { shell: ['one range', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose one framework version for the whole page.</b> Allow two only for a limited time, while you move an old frontend to a new framework piece by piece. "Every team picks its own framework" sounds like freedom, but the user pays for every copy.', status: 'choose', nodes: ['shell', 'ds'], badges: { ds: ['1 copy', 'ok'] } }
        ]
      },
      {
        id: 'scale', title: 'Two years later: ten slices and a slow page', tone: 'warn',
        steps: [
          { text: 'The home page now embeds ten slices from eight teams. Each one adds an entry file, a main code file (chunk) and a call to its BFF.', status: 'problem', flow: [['shell>cat', 'shell>cart', 'shell>chk']], hot: ['shell'], badges: { shell: ['10 remotes', 'warn'] } },
          { text: 'The browser finds these files <b>one after another</b>: first the shell, then the manifest, then the entry files, then the chunks, then the data. This chain is called a <b>request waterfall</b>. The largest contentful paint (LCP), the time until the biggest visible element appears, reaches 4.8 s. The usual target is 2.5 s. Nobody owns the total.', status: 'problem', flow: ['user>cdn', 'cdn>shell', 'shell>manifest'], warn: ['user'], badges: { user: ['LCP 4.8 s', 'err'] }, tone: 'err' },
          { text: '<b>Fix the loading.</b> The shell carries the manifest inside its own HTML and tells the browser early which files this URL needs (<b>preload</b>). Slices further down the page load only when needed. The first screen is drawn as HTML on the server or the edge, which is called server-side rendering (SSR).', status: 'fix', flow: ['cdn>shell', ['shell>cat', 'shell>cart']], ok: ['cdn'], badges: { cdn: ['preload + SSR', 'ok'] } },
          { text: '<b>Fix the ownership.</b> Each URL gets a <b>performance budget</b> checked in CI, and one team answers for it. Small slices that are always released together are <b>merged back</b> into one. LCP drops to 2.1 s.', status: 'fix', nodes: ['shell', 'cat'], ok: ['user'], badges: { user: ['LCP 2.1 s', 'ok'] }, tone: 'ok' },
          { text: '<b>Split by URL first</b> (one slice per route). <b>Put several slices on one page only</b> where the page truly needs another team\'s part, such as the mini-cart. More slices per page always means more requests, so each one has to earn its place.', status: 'choose', nodes: ['shell'], badges: { shell: ['budget per route', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask first: <b>how many teams block each other today?</b> Micro-frontends are a cure for teams waiting on each other. If nobody waits, there is nothing to cure.', status: 'choose', nodes: ['shell'], badges: { shell: ['count the teams', 'info'] } },
          { text: '<b>One to three teams:</b> do not split. Keep one frontend with strict folder ownership (a modular monolith). It is the lightest page and the least to run.', status: 'correct', nodes: ['shell'], ok: ['shell'], badges: { shell: ['one build is fine', 'ok'] }, tone: 'ok' },
          { text: '<b>Many teams, app-like product</b> (dashboards, tools, logged-in areas): choose <b>run-time composition</b>. The shell loads each slice from the manifest, and each team deploys and rolls back alone.', status: 'correct', flow: ['shell>manifest', ['shell>cat', 'shell>cart']], ok: ['shell', 'manifest'], badges: { manifest: ['deploy = 1 line', 'ok'] }, tone: 'ok' },
          { text: '<b>Many teams, content or shop pages</b> where the first screen must appear fast: choose <b>server or edge composition</b>. The pieces arrive as ready HTML, so the page shows before any JavaScript runs.', status: 'correct', flow: ['user>cdn', 'cdn>shell'], ok: ['cdn'], badges: { cdn: ['HTML joined here', 'ok'] }, tone: 'ok' },
          { text: '<b>Old or third-party screens</b> you cannot change: put them in an <b>iframe</b>. It gives the strongest separation, but it is awkward for sizing, links and accessibility, so use it for single screens and not for the whole site.', status: 'tradeoff', nodes: ['chk'], warn: ['chk'], badges: { chk: ['iframe island', 'info'] } },
          { text: '<b>In every case:</b> one shared framework version and one design system, a BFF per slice, and URLs and events between slices. <b>Never:</b> a shared global store, several frameworks on one page without a migration plan, or teams split by technical layer.', status: 'wrong', nodes: ['ds', 'shell', 'bffa', 'bffb', 'bffc'], ok: ['ds'], err: ['shell'], badges: { ds: ['share this', 'ok'], shell: ['no global store', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are deciding how to split one web frontend between several teams. Pick one option in each row, then read the diagram, the six meters and the verdict below them. On every meter a <b>longer, green bar is better</b> and a short, red bar is worse. The meter values are <em>illustrative</em> judgements, not measurements.',
      meterHelp: {
        'Independent deploys': 'Can a team release its part without waiting for, or rebuilding, anyone else? A longer bar is better.',
        'Page weight & speed': 'How much JavaScript the user downloads and how fast the page shows, compared with one single app. A longer bar means lighter and faster.',
        'UX consistency': 'Does the whole site look and behave like one product? UX means user experience. A longer bar is better.',
        'Failure isolation': 'If one slice crashes, how much of the page survives? A longer bar means the damage stays smaller.',
        'Coupling between teams': 'How much one team\'s change can break another team. A longer bar means <b>less</b> coupling, which is better.',
        'Build & run complexity': 'How many extra moving parts you must build and operate, such as a manifest, version rules and real user monitoring (RUM), which is speed and error data collected from real visitors. A longer bar means <b>simpler</b>, which is better.'
      },
      controls: [
        { id: 'compose', label: 'Where the slices are joined into one page', hint: 'The composition choice. It decides whether teams can deploy alone and how heavy the page is.', type: 'seg', value: 'runtime', options: [
          { v: 'build', l: 'At build time (packages)', hint: 'Each slice is a package (npm) that the shell compiles into one bundle. Lightest page. But every change needs a new shell build and release, so teams still wait for each other.' },
          { v: 'runtime', l: 'In the browser (Module Federation)', hint: 'The shell loads each slice while the page runs. Teams deploy and roll back alone. You must manage shared library versions and extra requests.' },
          { v: 'edge', l: 'On the server or edge (HTML includes)', hint: 'Each team serves a piece of HTML, and a server or the content delivery network joins them. Very fast first screen. Interactive features that span several pieces are harder.' },
          { v: 'iframe', l: 'Iframes', hint: 'Each slice is a separate page inside the page. Strongest separation of styles and crashes. Heavy, and awkward for sizing, links and accessibility.' }] },
        { id: 'deps', label: 'Framework and design system', hint: 'Whether every slice brings its own copy of the big libraries or all slices use one.', type: 'seg', value: 'shared', options: [
          { v: 'own', l: 'Each slice brings its own copy', hint: 'No agreement on versions is needed. The user downloads and runs the framework several times, and the look can drift apart.' },
          { v: 'shared', l: 'One shared copy, agreed version range', hint: 'A shared singleton: one copy on the page. Light and consistent. All teams must stay inside the agreed version range.' }] },
        { id: 'gran', label: 'Size of a slice', hint: 'How finely the page is cut up between teams.', type: 'seg', value: 'page', options: [
          { v: 'page', l: 'One slice per URL (route)', hint: 'Each page belongs to one team. Few requests and few agreements between teams. The usual starting point.' },
          { v: 'frag', l: 'Several slices on one page', hint: 'One page shows parts from several teams. Flexible, but each part adds requests and one more agreement to keep stable.' }] },
        { id: 'comm', label: 'How slices talk to each other', hint: 'The channel between slices decides how tightly the teams are tied together.', type: 'seg', value: 'events', options: [
          { v: 'events', l: 'URL + events', hint: 'Slices only link to URLs and send small named messages. Each team can change its internals freely. The recommended choice.' },
          { v: 'store', l: 'Shared global store', hint: 'One object in memory that every slice reads and writes. Convenient at first. Later one team\'s change breaks the others while the page runs.' }] },
        { id: 'teams', label: 'Frontend teams', hint: 'How many teams work on this frontend. Under about four, the split costs more than it gives.', type: 'range', min: 2, max: 40, step: 1, value: 8 }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(0.97, x));
        const C = s.compose, own = s.deps === 'own', frag = s.gran === 'frag', store = s.comm === 'store', T = s.teams;
        const auton = { build: 0.25, runtime: 0.9, edge: 0.85, iframe: 0.95 }[C] - (store ? 0.3 : 0) - (C === 'build' && T > 10 ? 0.1 : 0);
        const weight = { build: 0.85, runtime: 0.72, edge: 0.8, iframe: 0.32 }[C] - (own ? (C === 'iframe' ? 0.05 : 0.28) : 0) - (frag ? 0.12 : 0);
        const cons = { build: 0.85, runtime: 0.7, edge: 0.68, iframe: 0.4 }[C] + (own ? -0.18 : 0.1) - (frag ? 0.05 : 0);
        const iso = { build: 0.2, runtime: 0.6, edge: 0.72, iframe: 0.95 }[C] - (store ? 0.25 : 0) - (own ? 0 : 0.05);
        const coup = (store ? 0.25 : 0.8) - (C === 'build' ? 0.2 : 0) - (own ? 0 : 0.08) - (frag ? 0.05 : 0);
        const ops = { build: 0.85, runtime: 0.45, edge: 0.4, iframe: 0.6 }[C] - (frag ? 0.12 : 0) - (own ? 0.05 : 0);
        const metrics = [
          { k: 'Independent deploys', v: auton >= 0.75 ? 'each team ships alone' : auton >= 0.45 ? 'mostly, with coordination' : 'lockstep: shell rebuild per change', s: clamp(auton) },
          { k: 'Page weight & speed', v: weight >= 0.7 ? 'close to a single app' : weight >= 0.45 ? 'noticeably heavier' : 'heavy: duplicated runtimes', s: clamp(weight) },
          { k: 'UX consistency', v: cons >= 0.75 ? 'one look, one behaviour' : cons >= 0.5 ? 'drifts without governance' : 'visible seams', s: clamp(cons) },
          { k: 'Failure isolation', v: iso >= 0.8 ? 'a slice cannot break the page' : iso >= 0.5 ? 'contained by error boundaries' : 'one bug takes the page down', s: clamp(iso) },
          { k: 'Coupling between teams', v: coup >= 0.65 ? 'low: contracts only' : coup >= 0.4 ? 'medium' : 'high: shared state or shared build', s: clamp(coup) },
          { k: 'Build & run complexity', v: ops >= 0.7 ? 'low' : ops >= 0.4 ? 'moderate: manifest, versions, monitoring' : 'high: many moving parts', s: clamp(ops), hint: 'shorter bar = harder' }
        ];
        const notes = [];
        if (C === 'build') notes.push('Slices are npm packages compiled into one bundle. The bundler dedupes well, but <b>every change needs a new shell build and release</b>: one big application with extra steps. Good as a first step, or for a small number of teams.');
        if (C === 'runtime') notes.push('The shell loads each slice\'s entry file at run time. Deploy and rollback are a manifest change. You must manage <b>shared versions</b> and a request waterfall.');
        if (C === 'edge') notes.push('Each team serves HTML fragments; the CDN or a layout service joins them, using edge-side includes (ESI), server-side includes (SSI) or streaming. Both kinds of include are placeholders in the HTML that the server or edge replaces with another team\'s piece. Best first screen for content-heavy pages; interactive state across fragments is harder.');
        if (C === 'iframe') notes.push('The strongest isolation the browser has: separate document, styles and globals. You pay with sizing, focus, deep links, accessibility and no sharing of code. Right for embedding untrusted or legacy screens.');
        if (own && C !== 'iframe') notes.push('Each slice ships its own framework copy. Upgrades are free of coordination, but the page downloads and runs the runtime several times.');
        if (!own && C === 'iframe') notes.push('Iframes cannot share JavaScript modules. A "shared" framework only helps through the HTTP cache when every frame loads the same URL.');
        if (store) notes.push('A shared store means every slice depends on its shape. One team\'s refactor breaks the others at run time: the coupling you removed from the build is back.');
        if (frag) notes.push('Several slices per page multiplies requests and contracts. Split by route first; embed a fragment only where a page truly needs another team\'s widget.');
        let verdict;
        if (T < 4 && C !== 'build') verdict = '⚠ <b>Bad fit: too few teams.</b> With ' + T + ' teams, the cost of running separate deployments is higher than the gain in independence. <b>To fix it:</b> keep one frontend with clear folder ownership (a modular monolith), or choose build-time packages.';
        else if (store) verdict = '❌ <b>Bad for any number of teams.</b> A shared global store ties every slice to its exact shape, so one team\'s change breaks the others while the page runs. You deploy separately but fail together. <b>To fix it:</b> switch to URL + events, and let each slice get its data from its own backend for frontend (BFF).';
        else if (C === 'build' && T >= 10) verdict = '⚠ <b>Bad for ' + T + ' teams.</b> Every change needs a shell rebuild, so all teams queue behind one build. That is the problem you set out to solve. <b>To fix it:</b> join the slices in the browser or on the server or edge.';
        else if (C === 'iframe') verdict = '👍 <b>Good for single old or third-party screens, bad for a whole site.</b> Iframes separate slices completely, but they are heavy and awkward to size, link and make accessible. <b>For the rest of the site,</b> choose browser or server/edge composition.';
        else if (own) verdict = '⚠ <b>Bad for users on slow connections or phones.</b> Teams are independent, but the page downloads and runs a framework copy per slice. <b>To fix it:</b> choose one shared copy with an agreed version range.';
        else if (C === 'runtime') verdict = '✅ <b>Good for app-like products with many teams.</b> Slices are joined in the browser, one framework version is shared, slices talk through events and URLs, and each has its own BFF. This is the common target. The cost: a manifest, version rules and loading order to look after.';
        else if (C === 'edge') verdict = '✅ <b>Good for content and shop pages.</b> The HTML is joined on the server or edge, so the first screen appears fast, and teams still deploy alone. The cost: interactive features that span several pieces are harder to build.';
        else verdict = '👍 <b>Good for a few teams.</b> Simple and light, with one release for everyone. <b>Change it when</b> teams start waiting in the build queue: then join the slices in the browser or on the server or edge.';
        const hide = [];
        if (C !== 'runtime') hide.push('manifest');
        const labels = {
          shell: C === 'build' ? { label: 'One app bundle', sub: 'slices as npm packages' } : C === 'iframe' ? { label: 'App shell', sub: 'one iframe per slice' } : C === 'edge' ? { label: 'Layout service', sub: 'stitches HTML fragments' } : { label: 'App shell', sub: 'routes · layout · auth' },
          cdn: C === 'edge' ? { label: 'CDN / edge', sub: 'joins HTML + caches' } : { label: 'CDN / edge', sub: 'immutable bundles' },
          ds: own ? { label: 'Design system', sub: 'copied into each slice' } : { label: 'Design system', sub: 'shared singleton' }
        };
        const badges = {};
        if (store) badges.shell = ['global store', 'err'];
        if (own && C !== 'build') badges.cat = ['+ own runtime', 'warn'];
        if (C === 'build') badges.shell = ['rebuild per change', 'warn'];
        if (C === 'iframe') badges.chk = ['isolated document', 'ok'];
        const flow = ['user>cdn', 'cdn>shell'];
        if (C === 'runtime') flow.push('shell>manifest');
        flow.push(['shell>cat', 'shell>cart'], ['cat>bffa', 'cart>bffb']);
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          err: store ? ['shell'] : [],
          warn: (own && C !== 'build' ? ['cat', 'cart', 'chk'] : []).concat(C === 'build' ? ['shell'] : []),
          ok: !store && !own && (C === 'runtime' || C === 'edge') ? ['shell', 'ds'] : [],
          hot: frag ? ['shell'] : []
        };
      }
    },

    widget: {
      title: 'Shared dependency lab: which framework copy does each slice get?',
      caption: 'Four separately built parts load on one page: the <b>Shell</b> and three slices. Each was built with its own framework version and accepts a <b>range</b>: <code>^18.2.0</code> means "any 18.x from 18.2.0 up, but not 19". The widget runs the real rule that <b>Module Federation</b> uses to decide which framework copy each part gets. <b>Try this order:</b> (1) Press <b>Load page</b> with everything off. Checkout needs version 19, so the page downloads two copies. That works, but it is heavier. (2) Turn on <b>One copy only</b>. Now there is one copy, but some part runs on a version it was not built for, which is risky. (3) Turn on <b>Fail on wrong version</b>. Every part that cannot accept the chosen version now refuses to load. A visible failure is safer than a hidden bug, but the real cure is the next step. (4) Set all four versions inside one major version, for example 18.x. You get one copy and no warnings, which is the goal. The line under the picture says after each change whether the result is good or a problem, and how to fix it.'
    },

    realWorld: {
      intro: 'The idea was named around 2016. The organisations below published how they composed their pages, and several later simplified what they had built.',
      timeline: [
        { when: '2016', who: 'Zalando', title: 'Project Mosaic and Tailor', text: 'Zalando moved its shop off a monolith to pages built from <b>fragments owned by different teams</b>. Its open-source <b>Tailor</b> is a Node.js layout service that fetches fragments and <b>streams</b> the assembled page to the browser.', src: 3 },
        { when: 'Nov 2016', who: 'Thoughtworks', title: 'Micro frontends on the Technology Radar', text: 'The Radar listed micro frontends at <b>Assess</b> in November 2016, noting that teams had split the backend but still built frontend monoliths. It moved to <b>Trial</b> in May 2018 and to <b>Adopt</b> in 2019.', src: 1 },
        { when: '2018', who: 'IKEA', title: 'Pages and fragments with ESI', text: 'Gustaf Nilsson Kotte described IKEA\'s approach: teams own <b>pages</b> and <b>fragments</b>, and <b>Edge Side Includes</b> stitch them, "like an image tag, but for HTML". He prefers vertical, self-contained systems where one team builds backend and frontend, and stresses the design is not right for everyone.', src: 6 },
        { when: '2019', who: 'Cam Jackson (Thoughtworks)', title: 'The reference article', text: 'Defines micro frontends as "an architectural style where independently deliverable frontend applications are composed into a greater whole", and compares server-side composition, build-time integration and run-time integration via iframes, JavaScript and web components. It also lists the costs: payload size and operational complexity.', src: 0 },
        { when: '2020', who: 'webpack', title: 'Module Federation', text: 'webpack 5 added <b>Module Federation</b>: separately built bundles act as <b>hosts</b> and <b>remotes</b>, load each other\'s modules at run time, and negotiate <b>shared</b> libraries with options such as <code>singleton</code>, <code>requiredVersion</code> and <code>strictVersion</code>. Rspack accepts the same plugin options.', src: 9 },
        { when: '2021', who: 'Zalando', title: 'From fragments to renderers', text: 'Zalando wrote that Mosaic let many teams work on the site independently, but that the <b>fragments approach had limits</b>. Its successor, the Interface Framework, composes views declaratively and also feeds content to the native apps.', src: 4 },
        { when: '2021', who: 'Spotify', title: 'One codebase for desktop and web player', text: 'Spotify\'s desktop client and web player had grown apart. The team <b>converged them into a single codebase</b> built on the web player. Secondary coverage (SD Times) describes the earlier desktop client as using an iframe per feature. A reminder that splitting is reversible, and sometimes reversed.', src: 8 },
        { when: 'Radar', who: 'Thoughtworks', title: 'Micro frontend anarchy', text: 'A separate Radar entry warns that the style is sometimes used as an excuse to <b>mix competing frameworks on one page</b>, such as React and Angular, outside a deliberate transition, and recommends consistent styling and integration approaches across teams.', src: 2 },
        { when: '2023', who: 'IKEA', title: 'History of IKEA.com', text: 'IKEA\'s engineering blog looked back: ESI is a web standards proposal from 2001, the CDN already supported it, and static files plus includes let teams deploy without waiting for each other.', src: 7 }
      ],
      lessons: [
        'Split by <b>business area and team</b>, never by technical layer.',
        'The composition technique is a detail; <b>independent deploys and no shared state</b> are the point.',
        'Keep <b>one framework version</b> on a page unless you are migrating, with a deadline.',
        'Give every route a <b>performance budget and an owner</b>; nobody owns the total by default.',
        'Be ready to <b>merge slices back</b>: several organisations simplified after their first design.'
      ],
      sources: [
        { title: 'Micro Frontends', url: 'https://martinfowler.com/articles/micro-frontends.html', pub: 'Cam Jackson, martinfowler.com, 2019' },
        { title: 'Micro frontends (Technology Radar)', url: 'https://www.thoughtworks.com/en-us/radar/techniques/micro-frontends', pub: 'Thoughtworks, 2016–2019' },
        { title: 'Micro frontend anarchy (Technology Radar)', url: 'https://thoughtworks.com/radar/techniques/micro-frontend-anarchy', pub: 'Thoughtworks' },
        { title: 'Better streaming layouts for frontend microservices with Tailor', url: 'https://engineering.zalando.com/posts/2016/06/frontend-microservices-tailor.html', pub: 'Zalando Engineering, 2016' },
        { title: 'Micro Frontends: from Fragments to Renderers (Part 1)', url: 'https://engineering.zalando.com/posts/2021/03/micro-frontends-part1.html', pub: 'Zalando Engineering, 2021' },
        { title: 'Building a Modular Portal with Webpack Module Federation', url: 'https://engineering.zalando.com/posts/2024/10/building-modular-portal-with-webpack-module-federation.html', pub: 'Zalando Engineering, 2024' },
        { title: 'Experiences Using Micro Frontends at IKEA', url: 'https://www.infoq.com/news/2018/08/experiences-micro-frontends', pub: 'InfoQ, August 2018' },
        { title: 'History of IKEA.com: Static files and Microfrontends', url: 'https://medium.com/flat-pack-tech/history-of-ikea-com-static-files-and-microfrontends-6def9d7c4285', pub: 'Gustaf Nilsson Kotte, IKEA Flat Pack Tech, 2023' },
        { title: 'Building the Future of Our Desktop Apps', url: 'https://engineering.atspotify.com/2021/4/building-the-future-of-our-desktop-apps', pub: 'Spotify Engineering, April 2021' },
        { title: 'Module Federation (concepts)', url: 'https://webpack.js.org/concepts/module-federation', pub: 'webpack documentation' },
        { title: 'ModuleFederationPlugin (shared, singleton, requiredVersion, strictVersion)', url: 'https://webpack.js.org/plugins/module-federation-plugin', pub: 'webpack documentation' },
        { title: 'Micro Frontends: extending the microservice idea to frontend development', url: 'https://micro-frontends.org/', pub: 'Michael Geers' },
        { title: 'Building Micro-Frontends, chapter 4: Discovering Micro-Frontend Architectures', url: 'https://www.oreilly.com/library/view/building-micro-frontends/9781492082989/ch04.html', pub: 'Luca Mezzalira, O\'Reilly' },
        { title: 'ModuleFederationPlugin', url: 'https://rspack.rs/plugins/webpack/module-federation-plugin', pub: 'Rspack documentation' },
        { title: 'Spotify\'s Journey to a Unified Codebase for Its Web and Desktop Clients', url: 'https://www.infoq.com/news/2021/04/spotify-web-desktop-unification/', pub: 'InfoQ, April 2021' },
        { title: 'Starting from scratch may sometimes be the best option when trying to improve your applications', url: 'https://sdtimes.com/softwaredev/starting-from-scratch-may-sometimes-be-the-best-option-when-trying-to-improve-your-applications/', pub: 'SD Times (secondary coverage of Spotify\'s desktop client)' }
      ]
    },

    tradeoffs: {
      headers: ['Composition', 'How it works', 'Strength', 'Cost', 'Pick when…'],
      rows: [
        ['<b>Build-time packages</b>', 'Each slice is an npm package; the shell bundles them', 'One optimised bundle, simple runtime', 'Every change needs a shell release, so all teams release together', 'Few teams, or as a first step toward a split'],
        ['<b>Run-time JavaScript</b> (Module Federation, import maps, single-spa)', 'The shell loads each slice\'s entry file in the browser', 'Independent deploy and rollback; shared libraries', 'Bundles must agree on library versions, files load one after another (request waterfall), more to monitor', 'App-like products with many teams'],
        ['<b>Server / edge composition</b> (server-side includes (SSI), edge-side includes (ESI), streaming layout)', 'Pieces of HTML are joined before the page reaches the browser', 'Fast first screen, works without JavaScript, can be cached', 'Cross-fragment interactivity and local dev are harder', 'Content and commerce pages'],
        ['<b>Iframes</b>', 'Each slice is its own document', 'Strongest isolation of styles, globals and crashes', 'Sizing, focus, deep links, accessibility; no code sharing', 'Legacy or third-party screens'],
        ['<b>Web components</b>', 'Slices are custom HTML elements; the page\'s element tree, the document object model (DOM), is the interface', 'A contract that works with any framework; styles stay inside the element (shadow DOM)', 'Server rendering and shared state need care', 'As the <i>interface</i> of a slice, combined with one of the above'],
        ['<b>Modular monolith frontend</b>', 'One repo and build, strict module boundaries and owners', 'Lightest and most consistent', 'One release train', 'One to three teams']
      ]
    },
    failures: [
      { f: 'Duplicated or mismatched framework versions', detect: 'Bundle analysis shows several runtimes; "invalid hook call" style errors at slice borders', fix: 'Shared singleton with an agreed range, checked in CI; planned major upgrades with a deadline.' },
      { f: 'Shared global state between slices', detect: 'A slice breaks after another team\'s deploy; imports from another slice\'s store', fix: 'URL, custom events and each slice\'s own backend for frontend (BFF); an automatic code check (lint rule) that forbids imports from another slice.' },
      { f: 'A failing remote takes down the page', detect: 'White screen when one entry file returns a server error (HTTP status 500 to 599) or times out', fix: 'Error boundary and load timeout per slot with a static fallback; alerts tagged by slice and version.' },
      { f: 'CSS and global leaks', detect: 'A slice\'s styles change another slice; globals overwritten on <code>window</code>', fix: 'Scoped CSS (modules, shadow DOM, prefixes); unique bundle names; no global resets outside the shell.' },
      { f: 'Request waterfall and slow first paint', detect: 'Largest contentful paint (LCP) and JavaScript weight rise with each added slice; long chains in the browser\'s network panel', fix: 'Preload entries from an inlined manifest; lazy-load below the fold; render the first screen on the server or edge; budgets in CI.' },
      { f: 'Inconsistent user experience (UX)', detect: 'Different buttons, spacing and error messages per area', fix: 'A design system run as a product with its own team, versioning and adoption tracking.' },
      { f: 'Wrong split', detect: 'Most features need changes in three slices and the shell', fix: 'Cut again along business areas; merge slices that always change together.' }
    ],

    interview: [
      { q: 'What is a micro-frontend, and what problem does it solve?', a: '<p>Cam Jackson\'s definition (2019): "an architectural style where <b>independently deliverable</b> frontend applications are composed into a greater whole". Each part is owned by one team, built and deployed on its own.</p><p>It solves a <b>scaling-the-organisation</b> problem: many teams blocked by one frontend codebase and one release train. It does not make a page faster or code better. A common misreading is that it is about using several frameworks; that is a side effect to avoid, not a goal.</p>', lvl: 'core' },
      { q: 'What are the ways to compose micro-frontends, and how do you choose?', a: '<ul><li><b>Build time</b>: slices as packages in one bundle. Light, but releases stay coupled.</li><li><b>Run time in the browser</b>: the shell loads remote bundles (Module Federation, import maps, single-spa). Independent deploys; needs version management.</li><li><b>Server or edge</b>: HTML fragments stitched by server-side includes (SSI), edge-side includes (ESI) or a streaming layout service. Best first paint.</li><li><b>Iframes</b>: strongest isolation, weakest integration.</li><li><b>Web components</b>: a framework-neutral interface for a slice, used with one of the above.</li></ul><p>I choose by product type and team count: content or commerce pages lean to edge composition; app-like products with many teams lean to run-time composition; legacy or third-party screens get iframes.</p>', fu: 'Which of these keeps deploys independent?', lvl: 'core' },
      { q: 'How does Module Federation share a library between separately built bundles?', a: '<p>Each build declares <code>shared</code> libraries. At startup every container registers the versions it can provide in a <b>share scope</b>. When code asks for the library, the runtime picks a version:</p><ul><li>Normal sharing: the <b>highest registered version that satisfies</b> the consumer\'s <code>requiredVersion</code>; otherwise the consumer falls back to its own bundled copy.</li><li><code>singleton: true</code>: only one version is used for everybody. A consumer whose range is not satisfied gets a <b>warning</b>, or an <b>error</b> with <code>strictVersion: true</code>.</li></ul><p>So singleton trades duplicate downloads for the risk of running on an unexpected version. Use it for libraries with global state: the framework, the router, the design system.</p>', lvl: 'deep' },
      { q: 'How should micro-frontends communicate with each other?', a: '<p>As little as possible, and never through shared mutable state.</p><ul><li><b>URL</b>: the main contract. Navigation and deep links carry ids and filters.</li><li><b>Custom events</b> on the window or a tiny pub/sub: namespaced, small versioned payloads, fire and forget.</li><li><b>Props or attributes</b> from the shell downward, callbacks or events upward.</li><li><b>Backend</b>: if two slices need the same data, each asks its own backend for frontend (BFF); the server is the source of truth.</li></ul><p>If two slices chat constantly, they are probably one slice.</p>', lvl: 'core' },
      { q: 'How do you keep the user experience consistent across teams?', a: '<p>With a <b>design system run as a product</b>: tokens and components, versioned, documented, with its own owners and a contribution model. It should hold user-interface (UI) building blocks only, no business logic.</p><p>At run time it is a shared singleton so the page loads it once. Governance is light but real: an allowed version range, a deadline to leave old majors, and visual regression tests at slice borders. Shared things like the header, login state and error pages belong to the shell or a clearly named owning team.</p>', lvl: 'core' },
      { q: 'What does it cost in performance, and how do you control it?', a: '<ul><li><b>Bytes</b>: duplicated libraries, plus an entry file and chunk per slice.</li><li><b>Round trips</b>: shell → manifest → entries → chunks → data is a waterfall.</li><li><b>Main thread</b>: every slice boots on the same thread.</li></ul><p>Controls: share the framework; inline the manifest and preload the route\'s entries; lazy-load below the fold; render the first screen on the server or edge; set a <b>budget per route</b>, checked in the automated build (continuous integration, CI), with a named owner; watch real-user web vitals tagged by slice and version.</p>', lvl: 'deep' },
      { q: 'How do micro-frontends relate to the backend for frontend (BFF) pattern and to Conway\'s Law?', a: '<p>A slice works best as a <b>vertical</b>: the user interface (UI), a BFF and the services behind it, owned by one team that serves one business area end to end (a stream-aligned team). The BFF gives the slice one tailored API, hides service fan-out and keeps tokens off the browser. See <a href="ms-edge-bff.html">Edge & BFF</a>.</p><p><a href="conways-law.html">Conway\'s Law</a> says the system will mirror the communication structure anyway. Micro-frontends are an <b>inverse Conway manoeuvre</b> for the UI: draw the technical seams where you want the team seams. If teams are organised by layer, the split will fail.</p>', lvl: 'core' },
      { q: 'One remote fails to load in production. What should the user see, and how is that designed?', a: '<p>The rest of the page, with a fallback in that slot. Design:</p><ul><li>The shell loads each slice inside an <b>error boundary</b> with a <b>timeout</b>, and renders a static fallback (a link, a cached fragment, or nothing).</li><li>Critical slots (checkout on the checkout route) fail loudly with a retry; decorative ones fail silently.</li><li>Bundles are <b>immutable and content-hashed</b>; the manifest points to a version, so rollback is a pointer flip.</li><li>Errors and web vitals carry <b>slice and version tags</b> so the alert reaches the owning team.</li></ul>', lvl: 'deep' },
      { q: 'How do you handle authentication and routing across slices?', a: '<p><b>Authentication</b> belongs to the shell and the BFFs. The shell establishes the session once (ideally an HttpOnly cookie managed by a BFF or gateway); slices never handle raw tokens and learn "who is the user" from the shell or their BFF.</p><p><b>Routing</b> is two-level: the shell owns the top-level prefixes (<code>/cart</code> → Cart slice); each slice routes inside its prefix. Slices link to each other with plain URLs, so they never import each other\'s router.</p>', lvl: 'deep' },
      { q: 'When would you advise against micro-frontends?', a: '<ul><li><b>Few teams</b>: under roughly four or five, a modular monolith frontend gives the same boundaries with one build.</li><li><b>Highly interwoven UI</b>, such as a design tool or spreadsheet, where every part shares live state.</li><li><b>No platform capacity</b> to own the shell, manifest, design system and monitoring.</li><li><b>Team structure by layer</b>: the split will follow the org chart and produce horizontal slices.</li></ul><p>I would say in the interview: start with strict module boundaries in one repo, measure where teams actually block each other, and split only those seams.</p>', lvl: 'core' },
      { q: 'How would you migrate a large legacy single-page app to micro-frontends?', a: '<p>As a <a href="strangler-fig.html">strangler fig</a>: put a thin shell in front that owns the router; mount the <b>old app as one big slice</b>; then carve out one route at a time, starting with one that has a clear owner and few shared screens.</p><p>Extract the design system early so old and new look the same. Allow two framework versions only at the route level and with a deadline. Track progress as the share of routes served by new slices, and delete old code as you go.</p>', lvl: 'deep' },
      { q: 'Tell me about a time you had to convince teams to change a frontend architecture.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: seven teams shared one single-page application (SPA); releases went out twice a week and about one in three was delayed by another team\'s failing test. <b>Task</b>: reduce lead time without a rewrite and without hurting page speed. <b>Action</b>: measured the waiting time per team for a month and showed it to the leads; wrote an architecture decision record (ADR) proposing run-time composition for the three areas with the most contention only, a shared dependency policy and a per-route performance budget; ran a two-week spike on checkout with the most sceptical team; kept the other areas in the modular monolith. <b>Result</b>: the three areas moved to on-demand deploys several times a day, page weight grew by a few percent and stayed within budget, and two smaller areas were deliberately left unsplit.</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'Module Federation: shell (host) and cart (remote) with a shared singleton', lang: 'js',
        code: `// shell/webpack.config.js  (webpack 5; Rspack accepts the same plugin options)
const { ModuleFederationPlugin } = require('webpack').container;
const deps = require('./package.json').dependencies;

const shared = {
  // One copy on the page. A slice built for another major fails fast.
  react: { singleton: true, strictVersion: true, requiredVersion: deps.react },
  'react-dom': { singleton: true, strictVersion: true, requiredVersion: deps['react-dom'] },
  '@acme/design-system': { singleton: true, requiredVersion: deps['@acme/design-system'] }
};

module.exports = {
  entry: './src/index.js',            // index.js contains only: import('./bootstrap')
  output: { publicPath: 'auto', uniqueName: 'shell' },
  plugins: [
    new ModuleFederationPlugin({
      name: 'shell',
      remotes: { cart: 'cart@https://cdn.acme.example/cart/remoteEntry.js' },
      shared
    })
  ]
};

// cart/webpack.config.js  (separate repository, separate pipeline)
module.exports = {
  entry: './src/index.js',
  output: { publicPath: 'auto', uniqueName: 'cart' },
  plugins: [
    new ModuleFederationPlugin({
      name: 'cart',
      filename: 'remoteEntry.js',
      exposes: { './MiniCart': './src/MiniCart' },   // the public contract
      shared                                         // same policy file in real life
    })
  ]
};

// shell/src/Header.jsx: lazy remote inside an error boundary with a fallback
// const MiniCart = React.lazy(() => import('cart/MiniCart'));
// <ErrorBoundary fallback={<a href="/cart">Cart</a>}><Suspense fallback={null}><MiniCart /></Suspense></ErrorBoundary>`,
        note: 'The async <code>import(\'./bootstrap\')</code> entry gives the runtime a moment to negotiate shared versions before any app code runs. A hard-coded remote URL couples the shell to the cart\'s location; in production, resolve it from the manifest below.'
      },
      {
        title: 'Spring Boot 3: manifest service, deploy and rollback as a pointer flip', lang: 'java',
        code: `// Spring Boot 3.3+, Java 21, Postgres. Table: mfe_release(name, version, ring, url, integrity, active)
@RestController
@RequestMapping("/mfe")
public class ManifestController {
  public record Remote(String name, String version, String url, String integrity) {}

  private final JdbcClient jdbc;
  public ManifestController(JdbcClient jdbc) { this.jdbc = jdbc; }

  @GetMapping("/manifest.json")
  public ResponseEntity<Map<String, Remote>> manifest(
      @RequestParam(defaultValue = "stable") String ring) {
    Map<String, Remote> body = jdbc.sql("""
        SELECT name, version, url, integrity FROM mfe_release
        WHERE ring = :ring AND active ORDER BY name""")
        .param("ring", ring)
        .query(Remote.class).list().stream()
        .collect(Collectors.toMap(Remote::name, r -> r, (a, b) -> a, LinkedHashMap::new));
    // Short cache: a rollback reaches every user within 30 seconds.
    return ResponseEntity.ok()
        .cacheControl(CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic())
        .body(body);
  }

  @PostMapping("/{name}/activate")
  @Transactional   // exactly one active version per (name, ring), switched atomically
  public ResponseEntity<Void> activate(@PathVariable String name,
      @RequestParam String version, @RequestParam(defaultValue = "stable") String ring) {
    jdbc.sql("UPDATE mfe_release SET active = false WHERE name = :n AND ring = :r AND active")
        .param("n", name).param("r", ring).update();
    int changed = jdbc.sql("""
        UPDATE mfe_release SET active = true
        WHERE name = :n AND ring = :r AND version = :v""")
        .param("n", name).param("r", ring).param("v", version).update();
    if (changed == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "unknown version");
    return ResponseEntity.noContent().build();
  }
}`,
        note: 'Bundles on the CDN are immutable and cached for a year; only this small JSON is short-lived. A partial unique index <code>ON mfe_release (name, ring) WHERE active</code> makes "two active versions" impossible. Protect <code>activate</code> with the deploying team\'s identity.'
      },
      {
        title: 'TypeScript: a custom element as the slice contract, events between slices', lang: 'js',
        code: `// Owned by the Cart team. Other teams depend on the tag name, the attribute
// and the event name only: never on Cart's source code or framework.
type ItemAdded = { sku: string; qty: number };

class MiniCart extends HTMLElement {
  static observedAttributes = ['locale'];
  #count = 0;
  #onAdded = (e: Event) => {
    this.#count += (e as CustomEvent<ItemAdded>).detail.qty;
    this.#render();
  };

  connectedCallback() {
    window.addEventListener('cart:item-added', this.#onAdded);
    this.#render();
  }
  disconnectedCallback() {                      // always clean up: slices come and go
    window.removeEventListener('cart:item-added', this.#onAdded);
  }
  attributeChangedCallback() { this.#render(); }

  #render() {
    const label = this.getAttribute('locale') === 'de' ? 'Warenkorb' : 'Cart';
    this.textContent = label + ' (' + this.#count + ')';
  }
}
if (!customElements.get('acme-mini-cart')) customElements.define('acme-mini-cart', MiniCart);

// Owned by the Catalog team: no import from Cart, only the documented event.
export function announceAdded(sku: string, qty = 1): void {
  window.dispatchEvent(new CustomEvent<ItemAdded>('cart:item-added', { detail: { sku, qty } }));
}

// Any page, any framework:  <acme-mini-cart locale="de"></acme-mini-cart>`,
        note: 'The guard around <code>customElements.define</code> matters: defining the same tag twice throws, which happens when two bundles ship the same element. Keep payloads small and versioned; if the count must be exact, the element re-reads it from the Cart BFF instead of trusting events.'
      }
    ],

    related: ['ms-edge-bff', 'conways-law', 'strangler-fig', 'platform-engineering', 'ms-service-boundaries', 'sd:cdn', 'sd:api-gateway']
  });
})();
