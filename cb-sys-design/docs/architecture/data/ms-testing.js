(function () {
  // E2E suite maths: a test touches `hops` services; each hop misbehaves for non-bug reasons with probability f.
  function e2e(v) {
    const f = v.flake / 100;
    const test = 1 - Math.pow(1 - f, Math.round(v.hops));          // one test fails with no bug
    const green = Math.pow(1 - test, Math.round(v.tests));         // whole suite green when nothing is broken
    return { test, green };
  }

  SD.register({
    slug: 'ms-testing',
    domain: 10,
    title: 'Testing Microservices & Contract Tests',
    examples: 'Pact, Spring Cloud Contract, Testcontainers',
    tagline: 'Prove that many services still fit together <b>without one giant end-to-end suite</b>: fast tests inside each service, <b>consumer-driven contracts</b> at every boundary, a deploy gate that asks "is this version compatible with what is live?", and careful checks in production.',
    tldr: {
      problem: 'Each service passes its own tests, but the bug lives <b>between</b> services: a renamed field, a changed status code, a new required header. The obvious answer is one big <b>end-to-end (E2E)</b> suite: tests that start every service in a shared test environment (called <b>staging</b>) and run whole user journeys through all of them. That suite gets slower with every service and more <b>flaky</b>, meaning it fails for reasons that are not bugs. Soon every team waits on it.',
      idea: 'Test each service <b>on its own</b>, against a real database and message broker started in throwaway containers (the Testcontainers library does this). Replace most cross-service tests with <b>contracts</b>. The calling service (the <b>consumer</b>) records which requests it sends and which response fields it reads. The called service (the <b>provider</b>) replays those requests in its own build and proves it still answers that way. A <b>broker</b> stores the contracts and the results, and a check called <b>can-i-deploy</b> looks them up before every deploy.',
      insight: 'A contract test answers "can these two <b>versions</b> talk to each other?" without running them together. So the question "is it safe to deploy?" no longer needs a shared environment. It becomes a <b>lookup of stored results</b>. Contracts cannot prove everything: real load, real data and surprises from many services acting together only show up <b>in production</b>. You check those with a <b>canary</b> (the new version gets a small share of real traffic first) and <b>synthetic checks</b> (scripted test users that run all the time).',
      numbers: [
        { v: '2006', l: 'Ian Robinson publishes "Consumer-Driven Contracts" (martinfowler.com)' },
        { v: '2013', l: 'Pact first written at realestate.com.au (Pact docs)' },
        { v: '≈ 9%', l: 'chance that an end-to-end suite of 200 tests passes when nothing is broken, if each test crosses 6 services and each crossing fails 0.2% of the time for non-bug reasons (math)' }
      ]
    },

    intro: {
      what: 'A <b>microservice</b> system is one application split into small programs called <b>services</b>, each owned by a team and deployed on its own. Every team has automated tests that run on each code change. The run is called a <b>build</b> or <b>pipeline</b>, and the system that runs it is called continuous integration (CI). The smallest tests are <b>unit tests</b>: they check one piece of logic and replace everything around it with a <b>mock</b>, a hand-written fake.<br><br>Testing microservices means checking two things: that <b>each service works</b>, and that <b>services still understand each other</b> after one of them changes. The second is the hard part. When service A calls service B, A is the <b>consumer</b> and B is the <b>provider</b>. A unit test in A uses a fake B, so it cannot notice that the real B changed.<br><br>The obvious check is an <b>end-to-end (E2E) test</b>: start all services in a shared environment and run a whole user journey. It proves the real wiring. But every test depends on every service, so with many services the suite is slow and often fails for reasons that are not bugs.<br><br>A <b>contract test</b> checks the same boundary without starting both services. The consumer\'s tests write down the requests it sends and the response fields it reads. This file is the <b>contract</b>. The provider replays the file against itself in its own build and proves that it still answers that way. Because the consumer writes it, this is called a <b>consumer-driven contract</b>.<br><br>A <b>broker</b> stores every contract and every result, per version. Before a deploy, the pipeline asks the broker <b>can-i-deploy</b>: "has this version been proven to work with the versions that are live right now?" A step like this that can stop a deploy is called a <b>gate</b>.<br><br>Why it matters: with contracts, each team finds a breaking change in minutes, in its own build, and nobody waits for a shared suite. What contracts cannot see, such as real data sizes and real traffic, you test carefully in production.',
      analogy: {
        icon: '🔌',
        title: 'Plugs and sockets',
        text: 'A lamp maker does not ship every lamp to every house to see if it fits. Both sides test against the <b>plug standard</b>: the lamp maker checks the plug, the builder checks the socket. If both pass, they fit. A contract is that standard, except here the lamp makers write it: it lists only the pins they really use. The analogy stops at behaviour: a plug that fits can still carry the wrong voltage, which is why you also watch production.'
      },
      problem: 'The Orders team renames the response field <code>total</code> to <code>amount</code>. Their own tests pass and they deploy. The checkout page now shows "undefined", because the web app still reads <code>total</code>. Nobody ran the two together.<br><br>The usual reaction is a big end-to-end suite that runs every journey through all services before any deploy. Follow the numbers. The suite has 200 tests and each test crosses 6 services. Suppose each crossing fails only 0.2% of the time for reasons that are not bugs (a slow service, old test data). Then one test fails with no bug about 1.2% of the time, and <b>all 200 pass together only about 9% of the time</b>. The suite is red in ten runs out of eleven while nothing is broken.<br><br><b>How do you catch a break between two services before deploy, without running everything together first?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Mock the neighbour by hand',
          text: 'Each team unit-tests its service and replaces the other services with hand-written fakes (mocks). The tests are fast and always green. But the mock is only a guess about the other team\'s API, written once and never checked again. <b>This works until</b> the other team changes its real API.',
          scene: {
            nodes: [
              { id: 'web', label: 'Web app', sub: 'reads total', kind: 'client', at: [70, 0] },
              { id: 'mock', label: 'Hand mock', sub: 'returns total', kind: 'compute', at: [70, 110] },
              { id: 'api', label: 'Orders API', sub: 'own unit tests', kind: 'service', at: [350, 0] }
            ],
            edges: [{ from: 'web', to: 'mock' }, { from: 'web', to: 'api', dashed: true }],
            flow: ['web>mock'],
            ok: ['web', 'api'],
            badges: { web: ['tests green', 'ok'], api: ['tests green', 'ok'] }
          }
        },
        {
          stage: 'breaks',
          title: 'The mock lies, or the big suite stalls',
          text: 'Orders renames the field. The mock still returns the old one, so every test stays green until production breaks. The usual reaction is a huge end-to-end suite in the shared staging environment. It is slow, it fails for reasons unrelated to your change, and it blocks every team. <b>This is the problem:</b> the mock tells you nothing about the real service, and the big suite tells you too late and too unreliably.',
          scene: {
            nodes: [
              { id: 'web', label: 'Web app', sub: 'reads total', kind: 'client', at: [70, 0] },
              { id: 'mock', label: 'Hand mock', sub: 'still says total', kind: 'compute', at: [70, 110] },
              { id: 'api', label: 'Orders API', sub: 'now sends amount', kind: 'service', at: [350, 0] },
              { id: 'e2e', label: 'E2E on staging', sub: '45 min, flaky', kind: 'compute', at: [210, 220] }
            ],
            edges: [{ from: 'web', to: 'mock' }, { from: 'web', to: 'api' }, { from: 'e2e', to: 'web', dashed: true }, { from: 'e2e', to: 'api', dashed: true }],
            flow: ['web>api'],
            err: ['web'], warn: ['e2e', 'mock'],
            badges: { web: ['undefined', 'err'], e2e: ['red again', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'Record the contract, replay it at the provider',
          text: 'The web app\'s test records what it needs into a <b>contract file</b>. The Orders build replays that file against the real Orders API. The rename now fails <b>in the Orders pipeline</b>, minutes after the change, and a deploy gate refuses to ship it. <b>This is the fix because</b> each side is tested alone, against a file the other side really produced, so the check is fast and cannot go stale. <b>Choose a published API specification instead</b> when you do not know your consumers, as with a public API.',
          scene: {
            nodes: [
              { id: 'web', label: 'Web app', sub: 'writes contract', kind: 'client', at: [70, 0] },
              { id: 'broker', label: 'Broker', sub: 'stores contracts', kind: 'store', at: [210, 110] },
              { id: 'api', label: 'Orders API', sub: 'replays contract', kind: 'service', at: [350, 0] },
              { id: 'gate', label: 'Deploy gate', sub: 'can-i-deploy?', kind: 'policy', at: [210, 220] }
            ],
            edges: [{ from: 'web', to: 'broker' }, { from: 'broker', to: 'api', bidi: true }, { from: 'gate', to: 'broker' }],
            flow: ['web>broker', 'broker>api', 'api>broker', 'gate>broker'],
            ok: ['broker', 'gate'], warn: ['api'],
            badges: { api: ['rename fails', 'warn'], gate: ['blocked', 'ok'] }
          }
        }
      ],
      usedBy: ['Pact (open source, many languages)', 'Spring Cloud Contract', 'Testcontainers', 'Spotify (testing honeycomb)', 'Uber (SLATE test environments)', 'Lyft (staging overrides with Envoy)'],
      whenToUse: [
        'Several teams own services that <b>call each other</b> and deploy on their own schedule',
        'The shared end-to-end suite is <b>slow or flaky</b> and teams wait on it to release',
        'You can change <b>both sides\' pipelines</b> (internal APIs and events), so both can publish and verify contracts'
      ],
      whenNot: [
        'One team owns one deployable: in-process tests in a <a href="ms-monolith-vs-microservices.html">monolith</a> already cover the boundaries',
        'A public API with unknown consumers: you cannot collect their contracts, so use a published spec and <a href="api-design.html">versioning rules</a>',
        'The provider is a third party that will not run your contracts: record its real responses and re-check them on a schedule'
      ],
      glossary: [
        { term: 'Unit test and mock', def: 'A unit test checks one small piece of code. A mock (or stub) is a fake that stands in for something the code calls, such as another service.' },
        { term: 'End-to-end (E2E) test', def: 'A test that runs a whole user journey through all the real services together.' },
        { term: 'Staging', def: 'A shared test environment that is meant to look like production, where teams deploy before going live.' },
        { term: 'Flaky test', def: 'A test that sometimes fails although the code is correct, for example because another service was slow.' },
        { term: 'Pipeline and continuous integration (CI)', def: 'The automated steps that build, test and deploy a service after every code change.' },
        { term: 'Consumer / provider', def: 'The consumer makes the call or reads the event; the provider answers the call or publishes the event.' },
        { term: 'Contract (pact)', def: 'A file listing the requests one consumer sends and the minimum responses it needs from one provider. Pact is the best-known tool, and it calls the file a pact.' },
        { term: 'Consumer-driven contract', def: 'A contract written from the consumer\'s tests, so the provider learns exactly which parts of its API are in use.' },
        { term: 'Provider verification', def: 'Replaying every consumer\'s contract against the real provider in the provider\'s own build.' },
        { term: 'Broker', def: 'A service that stores contracts and verification results per version, and knows which versions are deployed where.' },
        { term: 'can-i-deploy', def: 'A query to the broker: is this version verified against every version it will meet in the target environment?' },
        { term: 'Deploy gate', def: 'A pipeline step that must pass before a deploy is allowed.' },
        { term: 'Component test', def: 'A test of one whole service through its API, with real infrastructure in containers and other services stubbed.' },
        { term: 'Ephemeral (preview) environment', def: 'A short-lived copy of part of the system created for one pull request (a proposed code change) and deleted afterwards.' },
        { term: 'Canary', def: 'A release step where the new version gets a small share of real traffic first and is compared with the old version.' },
        { term: 'Synthetic check', def: 'A scripted test user that runs a key journey against production all the time and raises an alert when it fails.' },
        { term: 'Expand–contract', def: 'A safe way to change an API: first add the new field and keep the old one, move the consumers over, then remove the old field.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Test where the logic is</b>: most tests run inside one service and finish in minutes',
        '<b>A contract per consumer–provider pair</b>, generated from the consumer\'s real client code',
        '<b>Providers verify every consumer\'s contract</b> in their own pipeline, with no other service running',
        '<b>The gate checks versions, not branches</b>: "this exact build against what is live in production now"',
        '<b>Real infrastructure in component tests</b>: the same database and broker engine as production, in containers',
        '<b>Production is a test stage</b>: release to a small share of users first (a canary), compare with the old version, roll back automatically; run scripted checks of key journeys all the time'
      ],
      nonFunctional: [
        'From code change to a pass or fail result in under 10 minutes for one service (<em>example target</em>)',
        'Flaky test rate below 1% of runs; a flaky test is fixed or deleted within a week',
        'Zero deploys blocked by another team\'s unrelated failure',
        'Every breaking API or event change caught before production (track escapes per quarter)',
        'End-to-end suite kept to a handful of critical journeys, under 15 minutes',
        'Canary detects a bad release and rolls back within minutes, at under 5% of traffic exposed'
      ],
      outOfScope: [
        '<b>The "ice-cream cone" shape</b>: mostly end-to-end and manual tests, few unit tests',
        '<b>Hand-written mocks</b> of other teams\' services that nobody verifies',
        '<b>Shared staging as the only integration proof</b>: one broken service blocks all teams',
        '<b>Contracts as functional tests</b>: asserting the provider\'s business rules through a consumer\'s contract',
        '<b>Re-running a failed suite until it passes</b> instead of fixing the flaky tests'
      ]
    },

    calculator: {
      intro: 'This shows why one big end-to-end (E2E) suite stops working as the number of services grows. An end-to-end test crosses several services. Each crossing has a small chance to fail for a reason that is <b>not a bug</b>: a slow service, old test data, a deploy in progress. These small chances multiply over the crossings and over the number of tests. Look at the second result: it is how often the whole suite passes when <b>nothing is broken</b>. Higher is better, and with the starting values it is only about 9%. Try this: lower the tests from 200 to 20 and watch it recover. The last two results compare the number of contracts with the number of service pairs.',
      inputs: [
        { id: 'svc', label: 'Services', help: 'How many services the system has.', min: 5, max: 500, value: 40, log: true },
        { id: 'deps', label: 'Services each one calls (average)', help: 'How many other services a typical service depends on. Each such link needs one contract.', min: 1, max: 10, value: 3 },
        { id: 'tests', label: 'End-to-end tests in the shared suite', help: 'How many whole-journey tests must all pass before a deploy. More tests means more chances for one false failure.', min: 10, max: 2000, value: 200, log: true },
        { id: 'hops', label: 'Services crossed by one end-to-end test', help: 'How many services one journey passes through. Each crossing (a hop) is one more thing that can misbehave.', min: 2, max: 15, value: 6 },
        { id: 'flake', label: 'Chance one crossing fails for a non-bug reason', help: 'How often a single service call in the test environment fails although the code is correct. Lower is better.', min: 0.01, max: 2, value: 0.2, step: 0.01, unit: '%', log: true },
        { id: 'mins', label: 'Time to run the end-to-end suite', help: 'How long one full run takes. Every re-run costs this much again.', min: 5, max: 240, value: 45, unit: 'min' }
      ],
      outputs: [
        { label: 'One end-to-end test fails although nothing is broken', help: 'The chance that a single test gives a false failure. Lower is better.', fmt: 'pct', f: (v) => e2e(v).test },
        { label: 'Whole suite passes when nothing is broken', help: 'The chance that every test passes in one run of a correct system. Higher is better; a low value means the suite is usually red for no reason.', fmt: 'pct', f: (v) => e2e(v).green },
        { label: 'Average wait for one passing run (re-running until it passes)', help: 'Run time ÷ the chance above. This is how long a team waits if it simply re-runs. Lower is better.', fmt: 'raw', f: (v) => { const m = v.mins / Math.max(e2e(v).green, 1e-9); return m > 6000 ? 'over 100 hours' : m >= 120 ? (m / 60).toFixed(1) + ' h' : Math.round(m) + ' min'; } },
        { label: 'Deploys per day if every deploy must pass the suite, one at a time', help: 'How many releases fit in a day, for all teams together, when the suite is the gate. Higher is better.', fmt: 'raw', f: (v) => { const d = (1440 / v.mins) * e2e(v).green; return d >= 10 ? Math.round(d) + ' / day' : d.toFixed(1) + ' / day'; } },
        { label: 'Contracts to maintain (one per consumer–provider pair)', help: 'Services × the number each one calls. This is the work that contract testing costs.', fmt: 'num', f: (v) => Math.round(v.svc * v.deps) },
        { label: 'Service pairs if you tested every pair together', help: 'Every possible pair of services. It grows with the square of the service count, which is why testing all combinations together does not scale.', fmt: 'num', f: (v) => Math.round(v.svc * (v.svc - 1) / 2) }
      ],
      note: '<b>How the numbers are worked out.</b> Each crossing is assumed to fail independently for environment reasons with chance f. This is an <em>estimate</em>; replace it with your own measured rate. One test fails with chance 1 − (1 − f)<sup>hops</sup>. The suite passes with chance (1 − that)<sup>tests</sup>. <b>What to notice:</b> noise multiplies with the number of crossings and with the number of tests. A tiny 0.2% per crossing becomes a suite that passes about one run in eleven, an average wait of about 8 hours and about 3 deploys a day for everyone. Contracts grow with the number of real dependencies (120 here), not with the square of the service count (780 pairs), and each one runs inside a single build with no crossings at all.'
    },

    api: [
      { m: 'DOC', p: 'orders-web → orders-api pact (JSON)', d: 'Generated by the consumer\'s tests. For each call (interaction) it holds: a <b>provider state</b> (the data that must exist first, such as "order 42 exists"), the request, and the expected response described with <b>matchers</b> (rules such as "a number" or a text pattern), not exact values. It lists only the fields this consumer reads.' },
      { m: 'YAML', p: 'Pipeline gate: can-i-deploy', d: 'A step before every deploy: <code>pact-broker can-i-deploy --pacticipant orders-api --version $GIT_SHA --to-environment production</code>. After the deploy: <code>record-deployment</code>, so the broker knows what is live.' },
      { m: 'POLICY', p: 'Test strategy per service', d: 'What each kind of test proves: unit (logic), integration (the code that talks to a real database), component (the whole service through its API), contract (each boundary), end-to-end (a few journeys only). Who fixes a flaky test and by when.' },
      { m: 'EVENT', p: 'Message pact for OrderPlaced', d: 'The same idea for events: the consumer states which fields of the message it needs; the provider\'s test produces a real message and verifies it. No broker needs to run.' },
      { m: 'HTTP', p: 'Synthetic check: place a test order', d: 'A scripted journey that runs against production every minute with a marked test account. Alerts on failure or latency. Its data must be excluded from billing and analytics.' },
      { m: 'ADR', p: 'ADR: replace the staging E2E gate', d: 'An architecture decision record (ADR) that states: why the shared suite stops being a release gate, what replaces each thing it proved (contracts, component tests, canary), which five journeys remain, and how bugs that still reach production (escapes) are counted.' }
    ],
    dataModel: [
      { name: 'pact_publication', store: 'Contract broker (Postgres)', fields: [['consumer', 'text', 'pk'], ['provider', 'text', 'pk'], ['consumer_version', 'text (git SHA)', 'pk'], ['branch', 'text', 'idx'], ['content_sha', 'text', 'idx'], ['content', 'jsonb']], note: 'If the content hash is unchanged from the last version, earlier verification results still apply, so a consumer build that did not change its contract needs no new provider run.' },
      { name: 'verification_result', store: 'Contract broker', fields: [['content_sha', 'text', 'pk'], ['provider_version', 'text (git SHA)', 'pk'], ['success', 'boolean'], ['failed_interactions', 'jsonb'], ['verified_at', 'timestamptz']], note: 'One row per (contract content, provider version). The set of these rows is the <b>matrix</b> that can-i-deploy reads.' },
      { name: 'deployed_version', store: 'Contract broker', fields: [['application', 'text', 'pk'], ['environment', 'text', 'pk'], ['version', 'text'], ['deployed_at', 'timestamptz'], ['currently_deployed', 'boolean', 'idx']], note: 'Written by <code>record-deployment</code> at the end of each deploy. Without it the gate cannot know what "production" means.' },
      { name: 'test_run', store: 'CI analytics', fields: [['test_id', 'text', 'pk'], ['run_id', 'uuid', 'pk'], ['commit', 'text', 'idx'], ['passed', 'boolean'], ['retried', 'boolean'], ['duration_ms', 'int']], note: 'A test that both passed and failed on the same commit is flaky by definition. Rank by flake count and quarantine the worst.' }
    ],

    architecture: {
      title: 'From commit to production: contracts, component tests, gate, canary',
      nodes: [
        { id: 'mock', label: 'Pact mock server', sub: 'records the contract', kind: 'compute', wide: [95, 0], tall: [210, 0], tip: 'Stands in for the provider during the consumer\'s tests. Every expectation the test sets up is written into the pact file, so the contract comes from real client code.' },
        { id: 'cons', label: 'Consumer CI', sub: 'orders-web build', kind: 'service', wide: [95, 115], tall: [70, 0], tip: 'Runs the consumer\'s unit and contract tests, then publishes the pact with its git SHA and branch.' },
        { id: 'broker', label: 'Contract broker', sub: 'pacts + results matrix', kind: 'store', wide: [290, 115], tall: [70, 105], tip: 'Stores every contract version and every verification result, and records which version of each application is deployed to each environment.' },
        { id: 'tc', label: 'Testcontainers', sub: 'real Postgres + Kafka', kind: 'store', wide: [490, 0], tall: [350, 0], tip: 'Starts throwaway containers of the real database and broker for the provider\'s component tests, and removes them afterwards.' },
        { id: 'prov', label: 'Provider CI', sub: 'orders-api build', kind: 'service', wide: [490, 115], tall: [350, 105], tip: 'Fetches all consumer contracts from the broker, replays them against the running provider, and publishes pass or fail for this provider version.' },
        { id: 'gate', label: 'can-i-deploy', sub: 'checks the matrix', kind: 'policy', wide: [290, 230], tall: [70, 210], tip: 'Asks the broker whether this version has a successful verification against every version it will meet in the target environment.' },
        { id: 'pipe', label: 'Deploy pipeline', sub: 'one per service', kind: 'compute', wide: [490, 230], tall: [210, 210], tip: 'Each service deploys on its own. The gate is one step; recording the deployment is the last step.' },
        { id: 'prev', label: 'Preview env', sub: 'per pull request', kind: 'compute', wide: [690, 0], tall: [350, 210], tip: 'A short-lived environment holding the changed service, either with stubs or sharing a baseline of stable services through request routing.' },
        { id: 'e2e', label: 'Small E2E suite', sub: '5 critical journeys', kind: 'compute', wide: [890, 0], tall: [350, 315], tip: 'A few end-to-end journeys (sign up, pay, refund). They prove the wiring, not every rule.' },
        { id: 'canary', label: 'Canary', sub: '5% of traffic', kind: 'service', wide: [690, 230], tall: [210, 315], tip: 'The new version takes a small share of real traffic. Error rate and latency are compared with the old version; a regression rolls back automatically.' },
        { id: 'prod', label: 'Production', sub: 'all traffic', kind: 'service', wide: [890, 230], tall: [210, 420], tip: 'The only environment with real data, real load and the real versions of every other service.' },
        { id: 'synth', label: 'Synthetic checks', sub: 'probe key journeys', kind: 'external', wide: [890, 115], tall: [350, 420], tip: 'Scripted users that run the main journeys against production all the time and alert when one fails.' }
      ],
      edges: [
        { from: 'cons', to: 'mock' },
        { from: 'cons', to: 'broker', label: 'publish' },
        { from: 'broker', to: 'prov', bidi: true, label: 'verify' },
        { from: 'prov', to: 'tc' },
        { from: 'prov', to: 'prev', dashed: true },
        { from: 'e2e', to: 'prev' },
        { from: 'pipe', to: 'gate' },
        { from: 'gate', to: 'broker' },
        { from: 'pipe', to: 'canary', bidi: true },
        { from: 'canary', to: 'prod' },
        { from: 'synth', to: 'prod' }
      ]
    },

    scenarios: [
      {
        id: 'happy', title: 'Normal day: a contract goes from test to deploy', tone: 'ok',
        steps: [
          { text: 'The web app is the <b>consumer</b>: it calls the Orders API. Its test runs the real HTTP client code against a <b>mock server</b>, a stand-in for the provider. Each expectation ("GET /orders/42 returns <code>id</code>, <code>status</code>, <code>total</code>") is written into a contract file, called a <b>pact</b>.', status: 'correct', flow: ['cons>mock'], badges: { mock: 'pact file written' } },
          { text: 'The consumer\'s build (its continuous integration, CI) uploads the pact to the <b>broker</b>, labelled with the exact code version and the branch. The version is the git commit id, a hash usually called the SHA (after the Secure Hash Algorithm that produces it). The broker then triggers the provider\'s verification build.', status: 'correct', flow: ['cons>broker', 'broker>prov'], badges: { broker: 'orders-web @ a1b2c3' } },
          { text: 'The provider\'s build starts the real Orders API with a <b>Postgres database in a container</b>. For each recorded call it creates the needed data, replays the request and compares the response with what the consumer expects.', status: 'correct', flow: ['prov>tc', 'broker>prov'], ok: ['prov'], badges: { prov: ['3 / 3 interactions', 'ok'] } },
          { text: 'The result is stored in the broker: contract a1b2c3 × provider f9e8d7 = <b>pass</b>. No shared environment was involved. Both builds ran alone.', status: 'correct', flow: ['prov>broker'], ok: ['broker'], badges: { broker: ['matrix: ✓', 'ok'] } },
          { text: 'Before deploying, each pipeline asks <b>can-i-deploy</b>. The broker checks this version against the versions recorded as live in production. The answer is yes, so the pipeline deploys and then records the new live version.', status: 'correct', flow: ['pipe>gate', 'gate>broker', 'pipe>canary', 'canary>prod'], ok: ['gate', 'prod'], badges: { gate: ['yes', 'ok'] }, tone: 'ok' },
          { text: '<b>The result:</b> two services were proven compatible in minutes, without ever running together. <b>Choose contract tests</b> for every boundary between services your own teams build, because both sides can run them. They do not fit a public API with unknown consumers; publish a specification there.', status: 'choose', nodes: ['broker', 'gate'], badges: { broker: ['every internal boundary', 'info'] } }
        ]
      },
      {
        id: 'break', title: 'The provider renames a field', tone: 'err',
        steps: [
          { text: 'An Orders developer renames <code>total</code> to <code>amount</code>. The unit tests are updated and pass. Nothing in the Orders code mentions the web app, so nothing warns the developer.', status: 'problem', nodes: ['prov'], badges: { prov: 'unit tests green' } },
          { text: 'The Orders build fetches the consumers\' contracts and replays them. The web app\'s pact expects <code>total</code>, and the response no longer has it. <b>Verification fails in the provider\'s own pipeline.</b> This is the correct result: the break is found minutes after the change, by the team that made it.', status: 'correct', flow: ['broker>prov', 'prov>broker'], err: ['prov'], badges: { prov: ['$.total missing', 'err'] }, tone: 'err' },
          { text: 'Suppose someone ignores the red build. <b>can-i-deploy</b> still says no: the live version of the web app has no successful verification against this provider version. The gate stops the bug before production.', status: 'correct', flow: ['pipe>gate', 'gate>broker'], err: ['gate'], badges: { gate: ['no', 'err'] }, tone: 'err' },
          { text: 'The fix is the <b>expand–contract</b> method. First expand: add <code>amount</code> and keep <code>total</code>. That passes every contract and can be deployed today.', status: 'fix', flow: ['prov>broker', 'pipe>gate'], ok: ['gate'], badges: { prov: ['total + amount', 'ok'] } },
          { text: 'Then the web app switches to <code>amount</code> and publishes a new pact. Once no live consumer reads <code>total</code>, removing it passes verification (the "contract" half of the method). The broker shows exactly <b>when the removal is safe</b>.', status: 'fix', flow: ['cons>broker', 'broker>prov', 'prov>broker'], ok: ['broker', 'prov'], badges: { broker: ['nobody reads total', 'ok'] }, tone: 'ok' },
          { text: '<b>Renaming or removing a field in one step is wrong</b> whenever any live consumer reads it. <b>Always choose expand–contract</b>: add, move the consumers, then remove. Adding a field is always safe, because a contract lists only what a consumer reads.', status: 'choose', nodes: ['prov', 'gate'], badges: { gate: ['add → move → remove', 'info'] } }
        ]
      },
      {
        id: 'component', title: 'Testing one whole service with a real database', tone: 'info',
        steps: [
          { text: 'A <b>component test</b> treats one whole service as a closed box: start it, call its API, then check the response and what it stored or published.', nodes: ['prov'], badges: { prov: 'whole service, one process' } },
          { text: '<b>Testcontainers</b> starts the same Postgres and Kafka versions as production in Docker containers, for this test run only. This is the right choice: a lightweight in-memory substitute would hide bugs in SQL details, locking and database migrations.', status: 'correct', flow: ['prov>tc'], ok: ['tc'], badges: { tc: ['postgres:16 · kafka', 'ok'] } },
          { text: 'Other services are replaced by <b>stubs</b> (fakes that return fixed answers). The stubs are generated from verified contracts: the pact file, or the WireMock stubs that Spring Cloud Contract produces. So they cannot drift away from the real provider, which fixes the hand-written-mock problem.', status: 'fix', flow: ['broker>prov'], badges: { prov: 'stubs from contracts' } },
          { text: 'The run takes seconds to a few minutes on a laptop or in the build. A helper container called Ryuk removes everything afterwards, even if the test process dies.', status: 'correct', flow: ['prov>tc'], ok: ['prov'], badges: { tc: ['cleaned up', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose component tests with real containers as the main body of your tests</b>: they check real behaviour and still finish in minutes. <b>Choose in-memory fakes</b> only for pure logic tests where the database does not matter. <b>Never</b> use hand-written mocks of another team\'s service as proof that you fit together.', status: 'choose', nodes: ['prov', 'tc'], badges: { tc: ['real engine by default', 'info'] } }
        ]
      },
      {
        id: 'e2e', title: 'The big end-to-end suite at 40 services', tone: 'warn',
        steps: [
          { text: 'With 5 services, 30 end-to-end tests in the shared staging environment were fine. With 40 services the suite has 200 tests and runs for 45 minutes, and every team\'s deploy waits for it.', status: 'problem', flow: ['e2e>prev'], hot: ['e2e'], labels: { e2e: { label: 'Big E2E suite', sub: '200 tests · 45 min' }, prev: { label: 'Shared staging', sub: 'all teams deploy here' } }, badges: { e2e: ['queue of 9 deploys', 'warn'] } },
          { text: 'Each test crosses about 6 services. If each crossing misbehaves 0.2% of the time for reasons unrelated to your change, the suite passes only about <b>one run in eleven</b>. A red result no longer means "there is a bug".', status: 'problem', flow: ['e2e>prev'], err: ['e2e'], labels: { e2e: { label: 'Big E2E suite', sub: '200 tests · 45 min' }, prev: { label: 'Shared staging', sub: 'all teams deploy here' } }, badges: { e2e: ['red, not your bug', 'err'] }, tone: 'err' },
          { text: 'People re-run until it passes and stop reading the failures. This is wrong: real bugs now hide among the false ones. Staging also drifts away from production, because another team\'s unfinished work is deployed there, so even a pass proves little.', status: 'wrong', nodes: ['prev'], warn: ['prev'], labels: { prev: { label: 'Shared staging', sub: 'all teams deploy here' } }, badges: { prev: ['not what is live', 'warn'] }, tone: 'warn' },
          { text: 'The fix: move each check to the cheapest place that can prove it. Business rules go into component tests. "Do we still fit together?" goes into contracts. Keep about five end-to-end journeys, and run them in a <b>preview environment</b> created for each pull request (PR), a proposed code change.', status: 'fix', flow: ['prov>tc', 'broker>prov', 'prov>prev', 'e2e>prev'], ok: ['e2e', 'prev', 'broker'], badges: { e2e: ['5 journeys · 6 min', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose end-to-end tests</b> only for a handful of journeys that matter most, such as sign up, pay and refund. <b>Do not choose a big end-to-end suite as the deploy gate</b> once you have more than a few services: it makes every team wait for every other team.', status: 'choose', nodes: ['e2e'], badges: { e2e: ['few, critical only', 'info'] } }
        ]
      },
      {
        id: 'prod', title: 'A bug that only production can find', tone: 'err',
        steps: [
          { text: 'A new Orders version passes its unit, component and contract tests. It adds a database query that is fast on test data and slow on the real 300 GB table. No test before production has that data. This is a gap that no earlier test can close.', status: 'problem', flow: ['pipe>gate', 'gate>broker'], ok: ['gate'], badges: { gate: ['yes', 'ok'] } },
          { text: 'The pipeline deploys a <b>canary</b>: 5% of the traffic goes to the new version. The other 95% of users still get the old version.', status: 'correct', flow: ['pipe>canary'], badges: { canary: '5% of traffic' } },
          { text: 'An automatic comparison of the canary with the old version shows that the slowest 1% of requests (the 99th percentile, p99) take three times longer. The pipeline <b>rolls back by itself</b>. This is the fix working: most users never saw the slow version.', status: 'fix', flow: ['canary>pipe'], err: ['canary'], badges: { canary: ['p99 ×3 → rollback', 'err'] }, tone: 'err' },
          { text: 'A <b>synthetic check</b> places a test order every minute. It covers what a canary misses: a journey that nobody happens to use at 3 a.m., or a dependency that broke without any deploy.', status: 'fix', flow: ['synth>prod'], ok: ['synth', 'prod'], badges: { synth: ['journey ok', 'ok'] } },
          { text: 'The lesson is not that the tests failed. Real data volume, the real mix of traffic and the live versions of other teams\' services exist only in production. <b>Always plan production as a test stage</b>: choose a canary with automatic rollback for every deploy, and add synthetic checks for the journeys the business depends on.', status: 'choose', nodes: ['prod', 'canary', 'synth'], ok: ['prod'], tone: 'ok' }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask of every check: <b>what is the cheapest test that can prove this?</b> A check that needs one service should not need forty. The answer puts each check in one of the places below.', status: 'choose', nodes: ['prov', 'broker', 'e2e', 'prod'] },
          { text: '<b>"Does this service work?"</b> Choose unit tests for pure logic and component tests with real containers for everything else. These are most of your tests and run in minutes.', status: 'correct', flow: ['prov>tc'], ok: ['prov', 'tc'], badges: { prov: ['most tests live here', 'ok'] }, tone: 'ok' },
          { text: '<b>"Do two services still fit together?"</b> Choose consumer-driven contracts plus the can-i-deploy gate for every internal boundary. Choose a published specification when the consumers are unknown, as for a public API.', status: 'correct', flow: ['cons>broker', 'broker>prov', 'pipe>gate', 'gate>broker'], ok: ['broker', 'gate'], badges: { gate: ['gate for every deploy', 'ok'] }, tone: 'ok' },
          { text: '<b>"Does the whole journey work?"</b> Choose a few end-to-end tests for the most important journeys, run in a preview environment per pull request. When a full copy of the system becomes too slow or costly to start, deploy only the changed service and route test requests to it.', status: 'correct', flow: ['prov>prev', 'e2e>prev'], ok: ['e2e', 'prev'], badges: { e2e: ['about 5 journeys', 'ok'] }, tone: 'ok' },
          { text: '<b>"Does it work with real data and load?"</b> Only production can say. Choose a canary with automatic rollback, plus synthetic checks.', status: 'correct', flow: ['pipe>canary', 'canary>prod', 'synth>prod'], ok: ['canary', 'synth'], badges: { canary: ['small share first', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> hand-written mocks as the only proof that services fit; a big flaky end-to-end suite as the gate for every team; re-running until the suite passes; a deploy to all users with no canary. Each one either hides real bugs or makes every team wait.', status: 'wrong', nodes: ['e2e', 'mock', 'prod'], err: ['e2e'], badges: { e2e: ['not as the gate', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are choosing the test strategy for about 40 services owned by 8 teams. Each row is one real choice: what most of your tests are, where services are tried together, what must pass before a deploy, and what you check after it. Pick one option in each row, then read the diagram, the meters and the verdict. A long green bar is good and a short red bar is bad. The meter values are <em>illustrative</em> judgements, not measurements.',
      meterHelp: {
        'Feedback time': 'How long a developer waits to learn whether a change is safe. A longer bar means a shorter wait.',
        'Flakiness': 'How often tests fail although nothing is broken. A longer bar means fewer false failures.',
        'Integration bugs caught early': 'Share of "services no longer fit together" bugs found before production. Higher is better.',
        'Team independence': 'Whether a team can deploy without waiting for other teams. Higher is better.',
        'Environment cost & upkeep': 'Money and effort spent on test environments. A shorter bar means more cost.',
        'Damage from an escaped bug': 'How many users a bug hurts when it does reach production. A longer bar means less damage.'
      },
      controls: [
        { id: 'mix', label: 'What most of your tests are (main safety net)', hint: 'The kind of test you rely on most to catch bugs.', type: 'seg', value: 'honey', options: [
          { v: 'e2e', l: 'Big end-to-end suite', hint: 'Many tests that run whole journeys through all services. Proves the real wiring. Slow, and often red for reasons that are not bugs.' },
          { v: 'honey', l: 'Component + contract tests', hint: 'Each service is tested alone with a real database, and each boundary with a contract. Fast and reliable. Needs contract tooling on both sides.' },
          { v: 'unit', l: 'Unit tests + hand mocks', hint: 'Small tests with hand-written fakes of other services and an in-memory database such as H2 (a small database that runs inside the test). Fastest and never flaky. Proves nothing about the real neighbours.' }] },
        { id: 'env', label: 'Where services are tried together (integration environment)', hint: 'The place where more than one real service runs for testing.', type: 'seg', value: 'preview', options: [
          { v: 'staging', l: 'Shared staging', hint: 'One long-lived environment for all teams. Cheap to set up. It holds everyone\'s unfinished work, so it breaks often and never matches production.' },
          { v: 'preview', l: 'Preview env per PR', hint: 'A short-lived environment created for each pull request (PR). Isolated from other teams. You pay for many environments.' },
          { v: 'route', l: 'Request routing in a shared env', hint: 'Deploy only the changed service into a stable shared environment and send only tagged test requests to it. Cheap to run at large scale. Hard to build.' }] },
        { id: 'gate', label: 'What must pass before a deploy (deploy gate)', hint: 'The check that is allowed to stop a release.', type: 'seg', value: 'cid', options: [
          { v: 'none', l: 'None', hint: 'Nothing stops a deploy. Fastest. Test results are only advice and can be ignored.' },
          { v: 'cid', l: 'can-i-deploy', hint: 'Ask the contract broker whether this version is proven against what is live. Takes seconds and checks exact versions. Covers only what contracts describe.' },
          { v: 'e2e', l: 'Full E2E must pass', hint: 'The whole end-to-end suite must pass first. Broad coverage. Every team waits in one queue behind a slow, flaky step.' }] },
        { id: 'prod', label: 'Checks in production', hint: 'What protects users after the deploy has started.', type: 'seg', value: 'synth', options: [
          { v: 'none', l: 'None', hint: 'The new version goes to all users at once. Nothing to build. Every bug that slipped through hits everyone.' },
          { v: 'canary', l: 'Canary + auto rollback', hint: 'A small share of real traffic gets the new version first, and it is rolled back automatically if it is worse. Limits the damage to a few users for minutes.' },
          { v: 'synth', l: 'Canary + synthetic checks', hint: 'A canary, plus scripted test users that run key journeys all the time. Also finds breaks in journeys nobody is using right now.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(0.97, x));
        const M = s.mix, E = s.env, G = s.gate, P = s.prod;
        const contracts = M === 'honey' || G === 'cid';
        const fb = { e2e: 0.3, honey: 0.8, unit: 0.9 }[M] + { none: 0.05, cid: 0, e2e: -0.25 }[G] + { staging: -0.1, preview: 0.03, route: 0.05 }[E];
        const flaky = { e2e: 0.25, honey: 0.8, unit: 0.92 }[M] + { none: 0, cid: 0, e2e: -0.15 }[G] + { staging: -0.15, preview: 0.03, route: 0 }[E];
        const caught = { e2e: 0.68, honey: 0.72, unit: 0.15 }[M] + { none: 0, cid: 0.2, e2e: 0.12 }[G] + { staging: 0, preview: 0.04, route: 0.08 }[E];
        const indep = { e2e: 0.35, honey: 0.82, unit: 0.85 }[M] + { none: 0.05, cid: 0, e2e: -0.3 }[G] + { staging: -0.15, preview: 0.05, route: 0.03 }[E];
        const cost = { staging: 0.6, preview: 0.42, route: 0.72 }[E] + (M === 'e2e' || G === 'e2e' ? -0.12 : 0);
        const blast = { none: 0.18, canary: 0.75, synth: 0.9 }[P] + (caught < 0.4 ? -0.1 : 0);
        const metrics = [
          { k: 'Feedback time', v: fb >= 0.7 ? 'minutes, inside one build' : fb >= 0.4 ? 'tens of minutes' : 'an hour or more, with a queue', s: clamp(fb) },
          { k: 'Flakiness', v: flaky >= 0.7 ? 'low: few moving parts per test' : flaky >= 0.4 ? 'noticeable' : 'high: red for unrelated reasons', s: clamp(flaky) },
          { k: 'Integration bugs caught early', v: caught >= 0.8 ? 'most breaking changes, before deploy' : caught >= 0.5 ? 'many, some late' : 'few: found in production', s: clamp(caught) },
          { k: 'Team independence', v: indep >= 0.7 ? 'deploy without waiting for others' : indep >= 0.4 ? 'sometimes blocked' : 'everyone waits on one gate', s: clamp(indep) },
          { k: 'Environment cost & upkeep', v: E === 'staging' ? 'one env, constant babysitting' : E === 'preview' ? 'many short-lived envs to pay for' : 'one baseline + routing to build', s: clamp(cost), hint: 'lower bar = more cost' },
          { k: 'Damage from an escaped bug', v: P === 'none' ? 'all users, until someone notices' : P === 'canary' ? 'a few % of users, minutes' : 'a few % of users; idle journeys covered too', s: clamp(blast) }
        ];
        const notes = [];
        if (M === 'e2e') notes.push('A test that crosses 6 services can fail for the reasons of any of the 6. False failures grow with the number of crossings and the number of tests; see <b>Model it</b>.');
        if (M === 'unit') notes.push('Hand-written mocks encode a guess about the other service. Nothing fails when the real service changes.');
        if (M === 'honey') notes.push('Spotify calls this shape the <b>honeycomb</b>: most tests exercise one service through its API with real infrastructure; few tests look at implementation details; as few as possible span several services.');
        if (G === 'e2e') notes.push('A full-suite gate turns independent pipelines back into one shared release: every team queues behind the slowest, flakiest step.');
        if (G === 'cid') notes.push('can-i-deploy needs <code>record-deployment</code> after each deploy. If the broker does not know what is live, its answer is meaningless.');
        if (G === 'none' && M !== 'unit') notes.push('Tests exist but nothing stops a deploy when they are red or stale. The gate is what makes the result binding.');
        if (E === 'staging') notes.push('Shared staging holds everyone\'s unfinished work, so it matches neither your branch nor production.');
        if (E === 'route') notes.push('Request routing (Uber\'s SLATE system, Lyft\'s staging overrides) deploys only the changed service and steers tagged requests to it. Every service on the path must pass the tag on (context propagation), and test data and queues must be kept separate.');
        if (P === 'none') notes.push('Without a canary the first production test of every change is 100% of users.');
        let verdict;
        if (M === 'unit' && G !== 'cid') verdict = '❌ <b>Bad for any system with more than one service.</b> Every build is green, but nothing checks the boundaries between services, so production is where you find out whether they fit. <b>To fix it:</b> choose "Component + contract tests", or at least the "can-i-deploy" gate.';
        else if (G === 'e2e' || (M === 'e2e' && E === 'staging')) verdict = '⚠ <b>Bad for teams that want to deploy independently.</b> The services deploy separately on paper, but all of them wait for one slow shared suite that is often red for no reason. <b>To fix it:</b> choose "Component + contract tests" with the "can-i-deploy" gate, and keep only a few end-to-end journeys.';
        else if (P === 'none') verdict = '⚠ <b>Risky for anything with real users.</b> Tests before production never see real data sizes or the live versions of other services, and with no check in production a bug that slips through reaches everyone. <b>To fix it:</b> choose "Canary + auto rollback".';
        else if (M === 'honey' && G === 'cid' && P === 'synth') verdict = '✅ <b>Good for a system with many services and teams.</b> Fast tests per service, verified contracts, a gate that checks exact versions, and production used as a planned test stage. The cost is tooling: a contract broker, preview environments and canary automation.';
        else if (contracts) verdict = '👍 <b>Good.</b> The boundaries between services are verified per version, which is the important part. Look at the shortest bar above: that is the next thing to improve.';
        else verdict = '👍 <b>Acceptable for a handful of services, bad for many.</b> It will not hold as the number of services grows. <b>To fix it:</b> add contract tests ("Component + contract tests" or the "can-i-deploy" gate) before you add more end-to-end tests.';
        const hide = [];
        if (!contracts) hide.push('mock', 'broker');
        if (G !== 'cid') hide.push('gate');
        if (P === 'none') hide.push('canary');
        if (P !== 'synth') hide.push('synth');
        const flow = [];
        if (contracts) flow.push('cons>mock', 'cons>broker', 'broker>prov');
        flow.push('prov>tc', 'prov>prev', 'e2e>prev');
        if (G === 'cid') flow.push('pipe>gate', 'gate>broker');
        if (P === 'none') flow.push('pipe>prod'); else flow.push('pipe>canary', 'canary>prod');
        if (P === 'synth') flow.push('synth>prod');
        const big = M === 'e2e' || G === 'e2e';
        const labels = {
          e2e: big ? { label: 'Big E2E suite', sub: '200 tests · 45 min' } : { label: 'Small E2E suite', sub: '5 critical journeys' },
          prev: E === 'staging' ? { label: 'Shared staging', sub: 'all teams deploy here' } : E === 'preview' ? { label: 'Preview env', sub: 'per pull request' } : { label: 'Sandbox routing', sub: 'tagged requests only' },
          tc: M === 'unit' ? { label: 'In-memory fakes', sub: 'H2 · hand mocks' } : { label: 'Testcontainers', sub: 'real Postgres + Kafka' }
        };
        const badges = {};
        if (big) badges.e2e = ['slow + flaky', 'warn'];
        if (G === 'cid') badges.gate = ['version-aware', 'ok'];
        if (P === 'none') badges.prod = ['100% exposed', 'err'];
        if (M === 'unit') badges.tc = ['not the real database', 'warn'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          err: P === 'none' ? ['prod'] : [],
          warn: (big ? ['e2e'] : []).concat(E === 'staging' ? ['prev'] : []),
          ok: (G === 'cid' ? ['gate'] : []).concat(P !== 'none' ? ['canary'] : []),
          hot: big ? ['e2e'] : []
        };
      }
    },

    widget: {
      title: 'Contract lab: change a field, ask can-i-deploy',
      caption: 'One provider (<b>orders-api</b>) and two consumers (<b>orders-web</b> and <b>billing</b>). Each box lists response fields: for the provider, the fields it sends; for a consumer, the fields it reads. Every app has a <b>live</b> version (in production now) and a <b>next</b> version (what you are about to deploy). Tap a field to add it to or remove it from the next version, then press a <b>Deploy</b> button. With the gate on, the deploy first asks <b>can-i-deploy</b>: the broker checks the next version against what is live on the other side. Try this order: remove <code>total</code> from orders-api and deploy. The answer is NO, which is the correct result, because both consumers still read it. Now do it the safe way: add <code>amount</code> to orders-api and deploy, switch both consumers from <code>total</code> to <code>amount</code> and deploy them, and remove <code>total</code> last. Finally turn the gate off and repeat the first step to see production break. The log says after each action whether the result is right or wrong, and what to do next.'
    },

    realWorld: {
      intro: 'The ideas are older than the word "microservices". What the last decade added is tooling (brokers, containers for tests) and published experience from companies that outgrew the shared end-to-end suite.',
      timeline: [
        { when: '2006', who: 'Ian Robinson (Thoughtworks)', title: 'Consumer-Driven Contracts', text: 'Describes how a provider can evolve safely if each consumer states its expectations in a <b>consumer contract</b>, and the provider treats the sum of them as its obligations. Consumers should validate only the parts of a message they use ("just enough" validation).', src: 0 },
        { when: '2013', who: 'realestate.com.au', title: 'Pact is written', text: 'According to the Pact docs, the tool was first written in 2013 by a team at realestate.com.au to test integrations between their new Ruby microservices without traditional integration tests. It later spread to the JVM and other languages.', src: 2 },
        { when: '2014', who: 'Toby Clemson (Thoughtworks)', title: 'Testing Strategies in a Microservice Architecture', text: 'A widely used slide-style guide on martinfowler.com that names the layers for one service: <b>unit, integration, component, contract and end-to-end</b> tests, and ends with a test pyramid for microservices.', src: 1 },
        { when: '2015', who: 'Google Testing Blog', title: 'Just Say No to More End-to-End Tests', text: 'Mike Wacker argues against building a test strategy around end-to-end tests: they are slow, flaky and poor at isolating the failing change, and smaller tests should be preferred where they can catch the same bug. A 2020 Google post, "Fixing a Test Hourglass", continues the theme.', src: 3 },
        { when: '2017–2018', who: 'Cindy Sridharan', title: 'Testing Microservices, the sane way', text: 'Argues that testing all services together in a full replica environment defeats the purpose of independent services, and treats testing as a spectrum that continues <b>in production</b>. A follow-up, "Testing in Production, the safe way", lists the forms: canaries, shadowing, feature flags, monitoring.', src: 5 },
        { when: '2018', who: 'Spotify', title: 'The testing honeycomb', text: 'Spotify\'s "Testing of Microservices" proposes a <b>honeycomb</b> instead of a pyramid: mostly integration tests of one service through its interface, few implementation-detail tests, and ideally no <b>integrated</b> tests (tests that pass or fail depending on another system\'s correctness).', src: 4 },
        { when: '2022', who: 'Lyft', title: 'Staging overrides instead of full environments', text: 'As reported by InfoQ from Lyft\'s engineering series, Lyft stopped giving each developer a full isolated environment. It <b>isolates requests</b> inside shared staging: an Envoy filter routes requests carrying override metadata to the developer\'s instance.', src: 9 },
        { when: 'Oct 2022', who: 'Uber', title: 'SLATE: short-lived test environments', text: 'Uber\'s SLATE deploys only the services under test as an isolated slice with a production runtime. Requests tagged with a tenancy are routed to them, using context (baggage) propagated on every hop. Each environment has a time-to-live, two days by default.', src: 8 },
        { when: 'today', who: 'Pact · Testcontainers', title: 'The gate and the containers', text: 'The Pact Broker\'s <b>matrix</b> of contract and verification results feeds the <code>can-i-deploy</code> command; <code>record-deployment</code> tells it what is live. Testcontainers provides APIs in several languages for starting real dependencies in Docker and cleans them up with its Ryuk container.', src: 6 }
      ],
      lessons: [
        'Push each check to the <b>lowest layer</b> that can catch the bug.',
        'A contract belongs to the <b>consumer</b>; the provider learns what is really used.',
        'Gate on <b>versions that are live</b>, not on "the latest of everything".',
        'Isolate <b>requests</b>, not whole environments, once you have many services.',
        'Production is a test stage: <b>canary, compare, roll back</b>.'
      ],
      sources: [
        { title: 'Consumer-Driven Contracts: A Service Evolution Pattern', url: 'https://www.martinfowler.com/articles/consumerDrivenContracts.html', pub: 'Ian Robinson, martinfowler.com, June 2006' },
        { title: 'Testing Strategies in a Microservice Architecture', url: 'https://www.martinfowler.com/articles/microservice-testing', pub: 'Toby Clemson, martinfowler.com, November 2014' },
        { title: 'Pact history', url: 'https://docs.pact.io/history', pub: 'Pact documentation' },
        { title: 'Just Say No to More End-to-End Tests', url: 'https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html', pub: 'Mike Wacker, Google Testing Blog, April 2015' },
        { title: 'Testing of Microservices', url: 'https://engineering.atspotify.com/2018/01/11/testing-of-microservices', pub: 'Spotify Engineering, January 2018' },
        { title: 'Testing Microservices, the sane way', url: 'https://copyconstruct.medium.com/testing-microservices-the-sane-way-9bb31d158c16', pub: 'Cindy Sridharan, December 2017' },
        { title: 'Can I Deploy', url: 'https://docs.pact.io/pact_broker/can_i_deploy', pub: 'Pact documentation' },
        { title: 'Recording deployments and releases', url: 'https://docs.pact.io/record-release', pub: 'Pact documentation' },
        { title: 'Simplifying Developer Testing Through SLATE', url: 'https://www.uber.com/blog/simplifying-developer-testing-through-slate', pub: 'Uber Engineering, October 2022' },
        { title: 'Scaling and Automating Microservice Testing at Lyft', url: 'https://www.infoq.com/news/2022/03/scaling-testing-acceptance-lyft/', pub: 'InfoQ, March 2022 (reporting Lyft Engineering)' },
        { title: 'Getting started with Testcontainers', url: 'https://testcontainers.com/getting-started/', pub: 'Testcontainers' },
        { title: 'Fixing a Test Hourglass', url: 'https://testing.googleblog.com/2020/11/fixing-test-hourglass.html', pub: 'Google Testing Blog, November 2020' },
        { title: 'Testing in Production, the safe way', url: 'https://copyconstruct.medium.com/testing-in-production-the-safe-way-18ca102d0ef1', pub: 'Cindy Sridharan, March 2018' },
        { title: 'Shifting E2E Testing Left at Uber', url: 'https://www.uber.com/blog/shifting-e2e-testing-left/', pub: 'Uber Engineering' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Checking a boundary', '<b>Contract test</b>: each side tested alone against a shared file; fast, exact failure', '<b>End-to-end test</b>: both sides running; proves the real wiring, but slow and often red for unrelated reasons', 'Contracts for every internal boundary; end-to-end for a handful of journeys that earn their cost'],
        ['Who writes the contract', '<b>Consumer-driven</b> (Pact): from consumer tests; shows what is really used', '<b>Provider-driven</b>: the provider publishes the contract (an OpenAPI specification, or Spring Cloud Contract files kept in the provider\'s code)', 'Consumer-driven when you own both sides; provider-driven for public APIs or many unknown consumers'],
        ['Dependencies in tests', '<b>Real engine in a container</b> (Testcontainers): finds SQL, migration and broker bugs', '<b>In-memory fake</b> (the H2 database, an embedded message broker): starts faster, behaves differently from the real engine', 'Containers by default; fakes only for pure logic tests where the engine does not matter'],
        ['Integration environment', '<b>Preview environment per pull request</b>: isolated, costs grow with service count', '<b>Shared stable environment + request routing</b>: deploy only what changed; every service must pass a routing tag along with each request', 'Previews while the system is small; routing once a full copy is too slow or too expensive to start'],
        ['Deploy gate', '<b>can-i-deploy</b>: seconds, version-aware, covers only what contracts state', '<b>Full regression run in staging</b> (re-running all tests to check nothing old broke): broad, slow, makes every team wait on every other', 'can-i-deploy plus a canary; keep staging regressions for regulated releases that require them'],
        ['Where to find the rest', '<b>Load and soak tests before production</b> (heavy traffic, and long-running traffic): controlled, never quite like production', '<b>Testing in production</b>: canary, shadow traffic (a copy of real requests sent to the new version, with its answers thrown away), synthetic checks', 'Both, but invest first in the canary: it tests the change with the real data and neighbours']
      ]
    },
    failures: [
      { f: 'Contract drift: mocks or stubs nobody verifies', detect: 'Integration bugs reach production while every build is green', fix: 'Generate stubs only from verified contracts. Fail the provider build when any contract has not been verified, and gate every deploy with can-i-deploy.' },
      { f: 'Over-specified contracts', detect: 'Provider builds break on harmless changes (a new field, a different example value)', fix: 'Match on the type or on a text pattern (a regular expression), not on exact values; assert only the fields the consumer reads; never test the provider\'s business rules through a contract.' },
      { f: 'Broker does not know what is live', detect: 'can-i-deploy passes, but production still breaks; the broker\'s list of deployed versions is out of date', fix: 'Make <code>record-deployment</code> the last step of every deploy pipeline, and record rollbacks too.' },
      { f: 'Flaky end-to-end gate', detect: 'Teams re-run the suite more and more often; the typical (median) time from merge to deploy grows; people skip the suite', fix: 'Take flaky tests out of the gate (quarantine), then fix or delete them; move each check to a cheaper kind of test; cut the suite to the critical journeys.' },
      { f: 'Provider states (the test data set-up a contract asks for) stop working', detect: 'Verification fails on setup, not on the response; teams disable the failing interaction', fix: 'Keep few provider states, with stable names. Build them with the service\'s own data-access code, and review changes to them like API changes.' },
      { f: 'Preview environments pile up', detect: 'Cloud bill and cluster quota grow with open pull requests', fix: 'Give every environment an expiry time after which it is deleted; deploy only the changed services, and route the rest of each request to a shared stable environment.' },
      { f: 'Test traffic pollutes production data', detect: 'Synthetic orders appear in revenue reports or trigger real emails', fix: 'Mark test accounts (test tenants) in every service they pass through. Filter them out of analytics and billing, and use the sandbox (test) modes of third-party services.' }
    ],

    interview: [
      { q: 'How does the test pyramid change for microservices?', a: '<p>The pyramid (Mike Cohn, <i>Succeeding with Agile</i>, 2009) says: many fast unit tests, fewer service-level tests, very few UI tests. It still holds as a cost rule: <b>push each check to the cheapest layer that can catch the bug</b>.</p><p>What changes is where the risk is. A small service has little internal logic and many boundaries, so the valuable tests are <b>component tests</b> (one whole service through its API, real database in a container) and <b>contract tests</b> at each boundary. Spotify draws this as a <b>honeycomb</b>: a thick middle of service-level tests, few implementation-detail tests, and as few cross-service tests as possible. Toby Clemson\'s 2014 guide names the layers: unit, integration, component, contract, end-to-end.</p>', lvl: 'core' },
      { q: 'What is a consumer-driven contract test, step by step?', a: '<ol><li>The <b>consumer</b> test runs its real client against a mock server and states the request and the minimum response it needs. The tool records this as a contract (a pact).</li><li>The pact is published to a <b>broker</b> with the consumer\'s version.</li><li>The <b>provider</b> build fetches all pacts, sets up each "provider state", replays the requests against the real service and compares the responses with the matchers.</li><li>The result is stored per (contract, provider version).</li></ol><p>Neither side needs the other running. The term comes from Ian Robinson\'s 2006 article; Pact (2013) made it a tool.</p>', fu: 'Why consumer-driven and not provider-driven?', lvl: 'core' },
      { q: 'How does can-i-deploy work, and why is it better than "the pipeline was green"?', a: '<p>The broker keeps a <b>matrix</b>: every consumer version × provider version pair and whether verification passed. It also knows which version of each application is deployed in each environment, because pipelines call <code>record-deployment</code>.</p><p><code>can-i-deploy --pacticipant X --version V --to-environment production</code> asks: for every application X integrates with, is there a <b>successful verification between V and the version of that application currently in production</b>? If any is missing or failed, the answer is no.</p><p>A green pipeline only says "compatible with the other side\'s main branch at the time". The gate checks against <b>what is actually live</b>, which is what matters when services deploy independently and in any order.</p>', lvl: 'core' },
      { q: 'What do contract tests not cover?', a: '<ul><li><b>Provider business logic</b>: a pact checks shape and examples, not that tax is computed correctly. That is the provider\'s own test.</li><li><b>Behaviour across more than two services</b>: sagas, ordering, timeouts under load.</li><li><b>Non-functional properties</b>: latency, data volume, rate limits.</li><li><b>Consumers that publish no contract</b>, such as third parties.</li><li><b>Configuration and infrastructure</b>: wrong URL, missing permission, bad network policy.</li></ul><p>So you still need component tests, a few end-to-end journeys, and canaries plus synthetic checks in production.</p>', lvl: 'core' },
      { q: 'Why do large end-to-end suites fail at scale?', a: '<p>Three compounding effects:</p><ul><li><b>Noise multiplies.</b> A test crossing 6 services fails if any of them hiccups. With 0.2% noise per hop and 200 tests, the suite is green roughly 9% of the time with no bug at all.</li><li><b>Feedback is slow and vague.</b> The suite takes tens of minutes and a failure does not say which of 40 services caused it.</li><li><b>It couples teams.</b> Everyone shares one environment and one gate, so one broken service blocks all deploys. Independent deployability is lost.</li></ul><p>Google\'s 2015 "Just Say No to More End-to-End Tests" made the same argument. The fix is not zero end-to-end tests; it is a few critical journeys, with everything else moved down.</p>', lvl: 'core' },
      { q: 'What is a component test and why use Testcontainers for it?', a: '<p>A component test exercises <b>one whole service</b> through its public API, in one process, with other services replaced by stubs. It proves the service\'s behaviour, wiring, persistence and messaging together.</p><p>Testcontainers starts the <b>real</b> database, broker or cache in Docker for the test run and removes them afterwards. An in-memory substitute (H2 for Postgres, a fake Kafka) behaves differently for SQL dialect, locking, JSON operators, migrations and transaction isolation, so tests pass and production fails. With Spring Boot 3.1+ <code>@ServiceConnection</code> wires the container into the application context; equivalent libraries exist for Go, Python, Node and Microsoft .NET.</p>', lvl: 'core' },
      { q: 'Pact or Spring Cloud Contract: how do they differ?', a: '<p><b>Pact</b> is consumer-driven and language-neutral. The consumer test generates the contract; a broker shares it; the provider verifies it. It suits polyglot systems and gives the can-i-deploy gate.</p><p><b>Spring Cloud Contract</b> usually keeps the contract (written in Groovy, YAML or a Java domain-specific language (DSL)) in the <b>producer\'s</b> repository. The build generates provider tests from it and publishes a <b>stubs jar</b> (a package of ready-made WireMock fake responses) that consumers run with Stub Runner. It fits organisations that mostly use the Java Virtual Machine (JVM) and can still be used in a consumer-driven way if consumers send contracts as pull requests to the producer.</p><p>Both cover HTTP and messaging. I would pick by ecosystem: mixed languages or a need for the deploy gate, Pact; all Spring and Maven-based sharing, Spring Cloud Contract.</p>', lvl: 'deep' },
      { q: 'How do you contract-test asynchronous events?', a: '<p>Use a <b>message pact</b>. The consumer test states the message it expects (fields and types) and runs its real handler on an example. The provider test calls the code that <b>builds</b> the message and verifies the output against the pact. No broker is needed; transport is left to integration tests.</p><p>Combine it with a <b>schema registry</b> compatibility check (for Avro or Protobuf on Kafka). The registry stops structurally incompatible schemas at publish time; the pact adds what consumers actually rely on, which lets you remove a field once nobody reads it.</p>', lvl: 'deep' },
      { q: 'Shared staging is always broken. What are the alternatives?', a: '<ul><li><b>Ephemeral (preview) environment per pull request</b>: namespace with the changed service plus stubs or a small set of dependencies; deleted on merge. Simple, but a full copy of 100 services is slow and expensive.</li><li><b>Request-level isolation</b>: keep one stable baseline, deploy only the service under test, and route requests carrying a header to it. Lyft does this in staging with an Envoy filter; Uber\'s SLATE does it with a tenancy tag carried in the request metadata (baggage) passed along on every call. It needs every hop to pass that context along and separate handling for queues and data.</li><li><b>Less need for it</b>: contracts and component tests remove most reasons to integrate before production.</li></ul>', lvl: 'deep' },
      { q: 'What does "testing in production" mean, and how do you do it safely?', a: '<p>It means planned verification with real traffic and data, not skipping tests. Forms:</p><ul><li><b>Canary release</b>: a few percent of traffic, automated comparison with the baseline, automatic rollback.</li><li><b>Dark launch / shadow traffic</b>: the new code receives copied requests; its responses are discarded and compared.</li><li><b>Feature flags</b>: code is deployed but enabled for staff or 1% of users first.</li><li><b>Synthetic checks</b>: scripted journeys run all the time against production.</li></ul><p>Safety comes from a small blast radius (few users exposed at once), fast rollback, good telemetry per version, and keeping test data out of billing and analytics. See <a href="deployment-strategies.html">deployment strategies</a>.</p>', lvl: 'core' },
      { q: 'A team wants to remove a field from a response. How do they know it is safe?', a: '<p>With contracts, they try it. The provider build replays every consumer\'s pact. If any deployed consumer still reads the field, verification fails and names that consumer. If all pass, the field is unused by every consumer that publishes a contract.</p><p>The safe sequence is <b>expand–contract</b>: add the replacement, let consumers migrate and publish new pacts, deploy them, then remove the old field once can-i-deploy is green against production. For consumers without contracts (third parties), fall back to access logs or field-level usage metrics and a deprecation window.</p>', lvl: 'deep' },
      { q: 'You join a company with 60 services and a 2-hour staging regression that gates all releases. How do you change it?', a: '<p><em>Sample plan; adapt the numbers.</em></p><ul><li><b>Measure first</b>: failure causes for the last 100 red runs. Typically most are environment or test issues, not product bugs. This is the argument that convinces people.</li><li><b>Pilot</b> contract tests on the two or three busiest boundaries with one willing team pair; add the broker and can-i-deploy to their pipelines.</li><li><b>Add a canary</b> with automatic rollback, so removing a gate does not remove safety.</li><li><b>Move tests down</b>: for each end-to-end test, name what it proves and re-home it as a component or contract test; keep about five journeys.</li><li><b>Make the old gate advisory</b> for teams that meet the new bar, then retire it.</li></ul><p>Report lead time, change failure rate and escaped integration bugs before and after. I would not ask anyone to trust the idea; I would show the pilot\'s numbers.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Node.js consumer test: the test writes the contract (Pact JS)', lang: 'js',
        code: `// npm i -D @pact-foundation/pact   (v12+), run with Jest or Vitest
const { PactV3, MatchersV3 } = require('@pact-foundation/pact');
const { integer, string, regex } = MatchersV3;
const { fetchOrder } = require('../src/ordersClient');   // the real client code

const provider = new PactV3({
  consumer: 'orders-web',
  provider: 'orders-api',
  dir: './pacts'                       // orders-web-orders-api.json is written here
});

describe('GET /orders/:id', () => {
  it('returns the fields the web app reads', () => {
    provider
      .given('order 42 exists')                        // provider state
      .uponReceiving('a request for order 42')
      .withRequest({ method: 'GET', path: '/orders/42',
                     headers: { Accept: 'application/json' } })
      .willRespondWith({
        status: 200,
        headers: { 'Content-Type': 'application/json' },
        body: {                                        // only what we use, by type
          id: integer(42),
          status: regex('PENDING|PAID|SHIPPED', 'PAID'),
          total: integer(1999),
          currency: string('EUR')
        }
      });

    return provider.executeTest(async (mockServer) => {
      const order = await fetchOrder(mockServer.url, 42);
      expect(order.total).toBe(1999);                  // our code handled the response
    });
  });
});`,
        note: 'Matchers keep the contract loose: any integer satisfies <code>total</code>, and extra fields in the real response are ignored. If the test never reads a field, leave it out, so the provider stays free to change it.'
      },
      {
        title: 'Spring Boot provider: verify every consumer\'s pact against real Postgres', lang: 'java',
        code: `// Spring Boot 3.3+, Java 21. Test deps: au.com.dius.pact.provider:junit5spring,
// org.springframework.boot:spring-boot-testcontainers, org.testcontainers:postgresql
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@Provider("orders-api")
@PactBroker   // pactbroker.url and pactbroker.auth.token come from properties / env
class OrdersApiContractVerificationTest {

  @Container @ServiceConnection          // wires spring.datasource.* to the container
  static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

  @LocalServerPort int port;
  @Autowired OrderRepository orders;

  @BeforeEach
  void target(PactVerificationContext context) {
    context.setTarget(new HttpTestTarget("localhost", port));
  }

  @TestTemplate
  @ExtendWith(PactVerificationInvocationContextProvider.class)
  void verifyInteraction(PactVerificationContext context) {
    context.verifyInteraction();         // one JUnit test per interaction, per consumer
  }

  @State("order 42 exists")              // must match the consumer's given(...)
  void order42Exists() {
    orders.deleteAll();
    orders.save(new Order(42L, OrderStatus.PAID, 1999, "EUR"));
  }
}
// In CI: -Dpact.verifier.publishResults=true -Dpact.provider.version=<git sha>
//        -Dpact.provider.branch=<branch>   so the broker can fill its matrix.`,
        note: 'This one class is both a component test (the whole service, real database) and the provider side of every contract. Publish results only from CI, never from a laptop, or the matrix will contain versions that do not exist.'
      },
      {
        title: 'Pipeline: publish, gate with can-i-deploy, record the deployment', lang: 'bash',
        code: `#!/usr/bin/env bash
# Runs in each service's own pipeline. PACT_BROKER_BASE_URL and
# PACT_BROKER_TOKEN are CI secrets; the CLI is the pact-broker client.
set -euo pipefail
APP=orders-web
VERSION=$(git rev-parse HEAD)
BRANCH=$(git rev-parse --abbrev-ref HEAD)

npm test                                   # unit + consumer contract tests

pact-broker publish ./pacts \\
  --consumer-app-version "$VERSION" --branch "$BRANCH"

# Is this exact version verified against what is live in production?
# Wait up to 2 minutes for the provider's verification build to report.
pact-broker can-i-deploy \\
  --pacticipant "$APP" --version "$VERSION" \\
  --to-environment production \\
  --retry-while-unknown 12 --retry-interval 10

./deploy.sh production "$VERSION"          # canary + automatic rollback live here

# Last step, only after the rollout finished: tell the broker what is live.
pact-broker record-deployment \\
  --pacticipant "$APP" --version "$VERSION" --environment production`,
        note: 'The provider pipeline has the same gate and the same last step. <code>--retry-while-unknown</code> covers the short window in which the provider has not yet verified a brand-new contract.'
      }
    ],

    related: ['ms-operations', 'ms-communication', 'ms-antipatterns-migration', 'deployment-strategies', 'api-design', 'platform-engineering', 'sd:feature-flags']
  });
})();
