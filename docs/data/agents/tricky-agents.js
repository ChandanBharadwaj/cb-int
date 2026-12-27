IA.register({
  track: 'agents',
  slug: 'tricky-agents',
  title: '★ Tricky agents (timed)',
  tagline: 'Forty timed questions from all eleven topics of the track. Short programs with a surprising output, and design decisions where three answers sound right and one is.',
  tldr: {
    problem: 'Agent interviews rarely ask for definitions. They show a run that went wrong: money paid twice, a lost instruction, a token accepted by the wrong server. Then they ask what you would change. The first idea is often “a better prompt”, and it is usually not the answer.',
    model: 'Almost every trap falls into one of six groups:<ul><li><b>Position</b>: what is at the start of the prompt, and what is cut or lost.</li><li><b>Repeats</b>: every step can run twice. Who notices?</li><li><b>Identity</b>: who is asking, and which part decides it.</li><li><b>Place of a rule</b>: prompt, tool, loop or service.</li><li><b>Time</b>: what is held open while a model or a person thinks.</li><li><b>Numbers</b>: rates multiply, averages hide, cheap runs can cost more.</li></ul>',
    hook: 'A worker pays, and crashes before it notes the payment. How often is the money paid after the restart? If you also know who must prevent it, start the drill.',
    facts: [
      { v: '40', l: 'questions from 11 topics: foundations, MCP, state and orchestration, production, Java' },
      { v: '17', l: 'are complete Python programs. The answer is their exact output. The other 23 are situations with one right decision' },
      { v: '60 s', l: 'per question by default. Slow mode gives 90 s, Fast mode 30 s. Skips and timeouts count as misses' }
    ]
  },
  intro: {
    what: 'This page is a <b>drill</b>, not a lesson. Each question shows a program or a situation, a timer and four answers. Decide first, then look at the options, then read the explanation. At the end you see your score per topic, weakest first. Every miss links to the page that explains it. A good order: read the topic pages, run the drill, and come back a week later.',
    analogy: { icon: '🧯', title: 'A fire drill', text: 'Nobody learns the way to the exit during a fire. In an incident you have a log, a few minutes and several plausible ideas. These questions train the first minute: which part of the system could stop this from happening again, and which idea only sounds good?' },
    steps: [
      { t: 'Find the rule that must hold', d: 'Say it in one sentence, such as “at most one refund per request”. Then ask which component is passed on every path. That is where the rule belongs.' },
      { t: 'Run it twice in your head', d: 'Timeout, crash, double click, resume. If the second run changes something, look for the key that makes both runs the same.' },
      { t: 'Ask who wrote the text', d: 'User, system of record, a document from outside, another server, the model itself. A hint or a description is a claim. It is not a permission.' },
      { t: 'Separate chance from guarantee', d: 'Prompts, filters and better models change how often something happens. Code, constraints and rights decide whether it can happen at all.' },
      { t: 'For programs, read line by line', d: 'Most traps here are small: <code>in</code> on a text instead of a list, a dictionary with the wrong key, a <code>bool</code> that counts as a number.' }
    ],
    terms: [
      ['idempotent', 'Running it twice has the same effect as running it once.'],
      ['at-least-once', 'A step runs one or more times. Most queues, retries and resumes work like this.'],
      ['audience', 'The service a token was issued for. Other services must refuse it.'],
      ['orphaned tool result', 'A tool result in the history whose tool call was cut off.'],
      ['pass^k', 'The chance that k runs in a row are all right.']
    ]
  },
  visual: {
    title: 'The drill',
    caption: 'Pick a module (or All), the number of questions and the time per question. Then press <b>Start</b>. <b>Skip</b> counts as a miss. At the end you get a breakdown per topic, weakest first, and every miss with its explanation and a link to its topic page.'
  },
  gotchas: [
    { trap: 'Answering “improve the prompt” to a safety question', why: 'A prompt changes probabilities. If the question says “must never”, a sentence in a prompt cannot give that. Interviewers wait for exactly this point.', fix: 'Name the place in code first: service rule, constraint, allow list, right. Then add the prompt as help for the model.' },
    { trap: 'Mixing MCP versions', why: 'Many articles describe sessions, the <code>initialize</code> handshake and requests from the server. Version 2026-07-28 removed them. Many servers in use still speak 2025-11-25 or older, where they exist.', fix: 'Start with the version: “In 2026-07-28 …, before that …”. See <a href="mcp-protocol.html">MCP from the inside</a>.' },
    { trap: 'Trusting the framework with side effects', why: 'Checkpoints save state between steps. They do not know whether the bank has already received the payment.', fix: 'For each effect name the key, the place where it is unique, and what a second call returns. See <a href="agent-durable-approval.html">Long-running runs &amp; human approval</a>.' },
    { trap: 'Reading an average as an experience', why: 'Agent runs differ a lot in the number of rounds. A few long runs shape the average, and no user has the average run.', fix: 'Ask for percentiles, the success rate and the cost per solved task. See <a href="agent-observability-cost.html">Observability, latency &amp; cost</a>.' }
  ],
  interview: [
    { q: 'How do you approach an “agent went wrong” question?', a: '<ol><li>Ask for the trace: what was in the request, which tools ran, with which arguments, and who approved.</li><li>State the rule that was broken.</li><li>Find the last place that could have stopped it.</li><li>Propose a guarantee there, and a test that fails without it.</li><li>Only then talk about prompts and models, to make the case rarer.</li></ol>', lvl: 'core' },
    { q: 'Two options both sound right. How do you choose?', a: '<p>Compare what happens in the bad case: the model is wrong, the process dies, the call arrives twice, the text comes from an attacker. One option usually still holds and the other depends on luck. Say this comparison out loud. The reasoning counts more than the letter.</p>', lvl: 'core' },
    { q: 'Which of these mistakes are the most expensive in real systems?', a: '<ul><li><b>Repeats with effects</b>: double payments and double mails after timeouts.</li><li><b>Missing tenant or user checks</b> in tools and vector searches.</li><li><b>Private data, untrusted text and a way out</b> in one agent.</li><li><b>No limit in the loop</b>: one run that calls tools all night.</li><li><b>Tests that check wording</b> and not the result, so nobody trusts them.</li></ul>', lvl: 'deep' },
    { q: 'What if you do not know the current state of a protocol or library?', a: '<p>Say what you know and for which version, and how you would check: the changelog of the specification, the upgrade notes, a ten-line program against the installed version. Agent libraries change every few months. An honest “this was true in 1.x, I would check 2.x” is a strong answer.</p>', lvl: 'core' },
    { q: 'Where do the facts on this page come from?', a: '<p>Checked on 27 December 2026.</p><ul><li>MCP: <a href="https://modelcontextprotocol.io/specification/2026-07-28/changelog" target="_blank" rel="noopener">changelog</a>, tools, authorization and multi round-trip requests in the specification 2026-07-28.</li><li>LangGraph: behaviour of interrupts, parallel writes, failed steps and threads was run with <code>langgraph</code> 1.3.6 and the in-memory checkpointer.</li><li>Spring AI 2.1.1: run with a scripted model, see <a href="java-agents-spring-ai.html">Agents in Java</a>.</li></ul><p>The 17 programs use only the Python standard library, and their output was checked automatically. Prices and rates in the questions are made up. Not checked: the PostgreSQL checkpointer for the question about a failed parallel step.</p>', lvl: 'core' }
  ]
});
