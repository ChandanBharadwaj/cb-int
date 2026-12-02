# Plain-language rules (architecture track)

Every architecture topic must teach someone who has **never met the topic**. The page structure is fixed: do not add sections or headings. Put the teaching into the existing fields.

**Reference topic:** `docs/architecture/data/cap-pacelc.js` and `docs/architecture/widgets/cap-pacelc.js`. Read both before you write. Match their depth and tone.

## The reader
A developer who knows how to code and has not studied this topic. They do not know the jargon, the abbreviations or why the topic matters.

## Writing
- Short sentences. Everyday words. One idea per sentence.
- Define each technical term in the sentence where it first appears: "This is a **partition**: the replicas are alive but cannot talk to each other."
- Keep the precise term next to the plain wording. Do not remove accuracy, numbers, names or sources.
- Expand every abbreviation the first time it appears in page reading order: "recovery point objective (RPO)", "99th percentile (p99): the slowest 1% of requests". Afterwards the short form is fine.
- Use one concrete example with real values and follow it through.
- No new claims about real companies. Do not change `realWorld`, `sources`, `code` or the diagram node ids.
- Strings are single-quoted JS: escape apostrophes (`\'`) or avoid them. HTML allowed: `<b> <i> <code> <em> <br>`.

## Fields to rewrite or add

### `tldr`, `intro`
- `tldr.idea` / `tldr.insight`: spell out what every letter or abbreviation stands for.
- `intro.what`: build the concept from zero in 4 to 6 short paragraphs separated by `<br><br>`. Start with the background the topic assumes, then each key term, then the main idea, then why it matters.
- `intro.problem`: one worked example with real values, showing what goes wrong without this idea.
- `intro.story` (keep exactly 3 frames: naive, breaks, fix): each frame's text ends with a judgement. Frame 1: "This works until…". Frame 2: "This is the problem: …". Frame 3: "This is the fix because…", plus when to choose otherwise.
- `intro.glossary`: plain definitions; add any term used on the page that is missing.

### `scenarios` ("Architecture in motion")
- Plain titles: "Network cut, choice 1: refuse (CP)", not "Partition, CP: minority refuses".
- Every step has a `status` where a judgement applies: `problem`, `wrong`, `fix`, `correct`, `tradeoff`, `choose`. At least 60% of steps carry one. The engine shows it as a coloured chip.
- Every scenario ends with a step that states the result: what was right or wrong, and **when to choose this option** (`status: 'choose'` for most).
- The last scenario has `id: 'choose'` and a title such as "So which do you choose?". Its steps compare the options: choose X when…, choose Y when…, never use Z for….
- Keep the existing `flow`, `nodes`, `ok`, `warn`, `err`, `badges` keys valid for the diagram (node ids must exist in `architecture.nodes`).

### `calculator` ("Model it")
- `intro`: what is being modelled, what each main input means, what to look for, and one thing to try.
- Every input and every output gets `help`: one sentence in plain words, saying which direction is better where that applies.
- Labels in plain words. `note`: starts with "How the numbers are worked out", in plain words, then "What to notice".

### `knobs` ("Decide")
- `intro`: the situation being configured and how to read the panel.
- Every control gets `hint` (what real-world choice this is). Every option gets `hint` (what it does, its benefit and its cost). Option hints are shown as visible text.
- Every meter gets a description, either `what` on the metric or `knobs.meterHelp: { '<meter label>': '…' }`: what it measures and whether higher or lower is better.
- Every `verdict` says three things: **good or bad**, **for what kind of system or data**, and **what to change to fix it** when it is bad.
- Do not change the maths in `evaluate()`; change wording only.

### `widget` ("Interactive deep dive")
- `widget.caption`: what you are looking at, an order of actions to try, and what to notice.
- In `widgets/<slug>.js`: on-screen messages after each action say whether the result is right or a problem, and for what. Plain button labels. Do not change the mechanism.

### Everything else
`requirements`, `api`, `tradeoffs`, `failures`: expand abbreviations and simplify the hardest sentences. `interview`: expand abbreviations only.

## Check before you finish
```bash
node tools/check_plain.js <slug>
node -e "global.SD={register(){},widget(){},fmt:{}};require('./docs/architecture/data/<slug>.js')"
```
`check_plain.js` must print `✓` with no errors. Fix abbreviation warnings that are real abbreviations (proper names and query keywords can stay).
