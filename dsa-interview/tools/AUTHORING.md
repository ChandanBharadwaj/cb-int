# Authoring a DSA Runbook page

One page = three things you own:

| What | Where |
|---|---|
| The page | `pages/NN-slug.html` |
| Its visuals | `assets/viz/NN-slug.js` (one file per page) |
| Its runnable Java | `code/NN-slug/*.java` (one class per file, self-checking `main`) |

Shared files are **read-only for page authors**: `assets/style.css`, `assets/app.js`, `assets/viz.js`, `index.html`, `README.md`, `tools/*`. If the kit lacks something, build it inside your own viz file and mention it in your report.

Reference material, read before writing:
- `pages/kit-gallery.html` + `assets/viz/kit-gallery.js`: ten working widgets (including the three UML diagrams) and every static block. Open the page, read the source.
- `assets/viz.js`: the kit. Each primitive has a comment block with its full API.
- `assets/style.css`: sections "Infographic blocks" and "Viz kit".

Check your work (must print `ok`):

```bash
node tools/check_page.cjs --shots /tmp/shots-NN pages/NN-slug.html   # then LOOK at the PNGs
bash tools/verify_java.sh                                            # all Java, or see "Java" below for one folder
```

---

## 1. Who reads this

Someone meeting the topic **for the first time**. They can program (Java), but they have not seen this algorithm, do not know its vocabulary, and are reading on a phone or laptop without a teacher. If a sentence needs knowledge the page has not given yet, the sentence is wrong.

They are also preparing for interviews and building real systems, so the page must end up deep. Plain first, deep second. Never shallow.

## 2. Writing rules

**Order of explanation, for every idea**
1. The concrete problem, with small real numbers. ("You have 1 billion usernames and 1 GB of RAM. Is `chandan42` taken?")
2. The obvious way, and exactly what goes wrong with it (too slow, too much memory: say how much).
3. The idea that fixes it, in one or two plain sentences.
4. A picture or widget of that idea working on the small example.
5. Only now: the general rule, the code, the cost, the edge cases, the variants.

**Sentences**
- One idea per sentence. Aim for under 25 words. The checker flags pages with several sentences over 45 words.
- Say "you". Use the active voice. Use the simple word: "use" not "utilize", "needs" not "necessitates".
- **Define every term where it first appears**, in the same sentence, in plain words, and mark it: `<dfn>invariant</dfn> (a rule that stays true every time the loop comes around)`. This includes terms you think are common: amortized, invariant, monotonic, in place, stable, frontier, predicate, idempotent, quorum.
- If the page depends on an earlier page's idea, give a one-line reminder and a link. Do not just link.
- Every cost claim carries its reason in the same sentence: "O(log n), because each step halves what is left."
- When you write a formula, read it out once in words.
- No em dashes (—). Use a full stop, a comma, a colon or brackets.
- No filler and no hype. The checker has the banned list (`BANNED` in `tools/check_page.cjs`): leverage, robust, seamless, crucial, under the hood, magic, obviously, trivial, and so on.
- No showy headings or idioms a non-native reader must decode ("the three-pointer dance", "price of admission", "secretly", "one class to rule them both"). A heading says what the section teaches: "Reversing a list with three references".
- No rhetorical questions as section openers. No "Let's" tours. No "In this section we will".
- Do not tell the reader something is easy, simple or obvious.
- Symbols are fine after you explain them once: `log₂ n` is "how many times you can halve n before reaching 1".

**Accuracy**
- Keep every fact from the existing page unless it is wrong. Fix what is wrong.
- Name real systems only for things you are sure of, and be specific ("Cassandra keeps one Bloom filter per SSTable"). If unsure of a product detail, describe the technique without naming the product.
- State versions when behaviour depends on them ("Java 8+ turns a bucket into a red-black tree after 8 collisions"). The repo targets Java 21.
- No invented benchmarks or statistics.

**Before / after**

> ❌ Merge sort's secret weapon is the merge step — a two-pointer walk that leverages sortedness, giving O(n log n) always.
>
> ✅ Merge sort rests on one small job: combining two lists that are **already sorted** into one sorted list. Look only at the front item of each list. Take the smaller one. Repeat. Each item is taken once, so merging n items costs n steps.

## 3. Visual rules

The old site pushed every algorithm through one grey-box stepper. Do the opposite. **Start from the picture a good teacher would draw on a whiteboard for this specific idea, then build that.**

| Idea | A fitting picture |
|---|---|
| Sorting, partitioning, selection | bars with height that physically swap (`k.bars` with item ids) |
| Windows, two pointers, prefix sums | a tape with gliding pointers and a bracket (`k.tape`) |
| Binary search | a number line that shrinks; dimmed discarded half |
| Hash tables | buckets with chains; keys dropping into slots; resize as a re-deal |
| Linked lists | boxes with arrows that get re-pointed (custom SVG) |
| Stacks, queues, call stack | things pushed and popped along one axis |
| Trees, heaps, tries | `k.tree` / `k.graph`; pair a heap with its array |
| Graph traversals | `k.graph` with a frontier colour and the queue or stack shown beside it |
| Dynamic programming | `k.grid` that fills, with the cells each cell reads lit up |
| Probability and estimates | let the reader add items and watch the error |
| Systems (rate limiter, cache, LSM tree, hash ring, Raft) | a live simulation (`k.loop`) or a poke-at-it widget with buttons and sliders |
| Growth, trade-offs | a small chart drawn in SVG; sliders that move it |
| Structure, layers, pipelines, decision flow | a static `<figure class="fig">` SVG, or `.steps`, `.versus`, `.decide` |
| Classes and their relations (LLD) | `k.classDiagram`; colour what a change touches (changed / new / untouched) |
| Who calls whom, in what order | `k.sequence` / `k.sequencePlayer`, stepped one message at a time |
| Objects with a lifecycle (order, ticket, vending machine, connection) | `k.stateMachine` + `k.stateButtons`, so the reader can try an illegal event |

**Requirements**
- No legacy stepper: no `class="anim"`, no `new Stepper(`.
- Each topic page has **at least 3 widgets**, and they must not all be the same kind. Mix: a played trace, something the reader drives with their own input, a live simulation or parameter slider, static figures. Flagship ideas get the richest widget.
- Put a widget **where the idea is introduced**, not in a gallery at the end.
- Build frames by **running the real algorithm** inside the widget and recording a snapshot per step. Never hand-type a frame list. Then the reader's own input works, so offer it (`k.input`, `k.slider`, `k.seg`, click a node, Shuffle).
- **Few controls, each explained.** Keep a control only if removing it would cost the reader an insight the page teaches: at most 4 reader controls per widget (5 is the hard limit; player transport and Reset / Clear / Random / Shuffle / Restart do not count). A parameter that does not earn a control becomes a fixed value, named in the hint or caption. Every control gets a `help` text of one or two sentences: what it changes → what you will see → why. `k.slider({ …, help })`, `k.input({ …, help })`, `k.seg(options, value, on, { name, help })`, `k.button(label, fn, cls, help)`; a row of related buttons is explained once with `k.explain(name, text, rowEl)`, and tapping or dragging on the stage gets `k.explain('Tap a node', text)`. The kit lists them under the widget as "What the controls do". Check every claim in a help text by running the widget. The checker fails a widget with more than 5 controls or a control without help.
- Every frame's `note` says what happened **and why**, in a full sentence, with the actual values. Not "i = 3". If the caption depends on something `draw` works out, call the fourth argument instead: `draw(f, i, frames, say)` then `say(html)`; it replaces `f.note` for that frame.
- Show the state the algorithm keeps (`k.vars`; chips flash when a value changes, pass `k.vars({ flash: false })` for a live simulation that changes them every tick), and when code matters show it next to the picture and move the marker (`k.code`). Code panel lines: 42 characters or fewer (`k.split` gives the panel a bit under half the width; use `k.row` for an even split).
- Colour means the same thing everywhere. States: `active` (the thing being worked on), `compare` (being looked at), `done` (final), `frontier` (waiting / seen), `path` (the answer), `bad` (violation, rejected), `dim` (ruled out). Add a `k.legend` when you use three or more.
- Custom SVG is encouraged. Draw with `k.s(...)`, reuse classes `g-node`, `g-edge`, `g-wt`, `g-badge` plus `s-<state>` so both themes work. Never hard-code a colour: use `var(--v-*)`, `var(--accent)`, `var(--text)`, `var(--text-soft)`, `var(--border)`.
- **Phone first.** Everything must read at 390 px wide. SVG text shrinks with the drawing, so keep a `viewBox` with text at 440 units wide or less and font size 12 or more. `app.js` holds every diagram label at 11 px or more on screen, so small text grows on phones: leave room for it, or labels collide. The checker fails a page with a label under 10 px or two labels that overlap at 390 px. On wide screens an SVG inside `.viz-stage` or `figure.fig` is capped at 640 px and centred, so a 440-unit drawing never balloons (add class `wide` to the `<svg>` to opt out). Tapes: 12 cells or fewer. Grids: 8 columns or fewer. Tool rows wrap; test it.
- Motion explains, never decorates. No autoplay loops that distract. Honour `k.reduced`.
- Small helpers for custom drawings: class `viz-glide` (adds transform/opacity/fill transitions to any element you move), `<div class="viz-meter" style="--pct:40%"><i></i></div>` (a progress bar; `--mc` sets its colour). If you need more CSS, inject one `<style id="pNN-style">` from your viz file and prefix every class with `pNN-`.
- Widget ids are `pNN-name` (for example `p06-merge`), unique across the site.
- Field and widget labels (`.viz-field`, `.viz-label`) are uppercased by CSS, except anything inside `<code>`.
- A widget must not throw for any input the reader can type. Validate with `k.ints` and mark bad input with `field.bad(true)`.

**Design diagrams (UML)**: three primitives for low-level design pages. Full API in the comment above each in `assets/viz.js`; working examples `ex-classes`, `ex-sequence`, `ex-vending` in the gallery. All three size their own text: on a narrow screen they redraw with larger text and larger boxes, so text never drops under 11.5 px and app.js never has to enlarge it. Positions are box **centres** in viewBox units; keep the viewBox 440 wide.
- `k.classDiagram({ classes, relations, width, layout, cols, compact, maxBox })` → `{ el, set(states), highlight(ids, state, rest), onClass(fn), compact() }`. Class: `{ id, name, kind: 'interface'|'abstract'|'enum'|'record', fields: ['- id: String'], methods: ['+ park(v): Ticket'], x, y }`; `layout: 'grid'` places boxes in rows instead. Relation: `{ from, to, type, label, fromMult, toMult, directed, via }`. Direction rule: `inherits` / `implements` go child → parent (triangle at the parent); `composition` / `aggregation` go whole → part (diamond at the whole); `dependency` goes user → used (dashed open arrow); `association` is a plain line (`directed: true` adds an arrow). `set({ Level: 'active', EVSpot: 'done', Lot: 'dim', 'EVSpot-Spot': 'done' })` colours boxes and relations (a relation key is `from-to`); `'gone'` hides a class that a toggle will add later.
  Phone: on a screen under 520 px the diagram goes **compact** by itself (stereotype and name only; members stay in the hover title), because member lines do not fit there at a readable size. So never put the lesson only in the member lines: say it in the caption too. Boxes cap at 42% of the width and cut longer lines with …; keep member lines to about 24 characters. Plan 2 to 3 boxes per row and about 120 units between rows when boxes show members.
- `k.sequence({ actors: [{ id, name, short }], messages: [{ from, to, text, kind: 'call'|'return'|'async'|'self', note }], future: 'hide'|'dim' })` → `{ el, show(i) }`. Calls open an activation bar on the callee; a return closes it. The quickest use is `k.sequencePlayer(spec, { interval, intro })`, which adds the diagram and a player in one line; each `note` becomes the caption (write it as the usual "what happened and why" sentence).
  Phone: at most **5 actors**. At 5, an actor name gets about 7 characters per line on two lines (it wraps at spaces or camelCase; give `short` for longer names) and a message about 14 characters; at 3 actors, about 12 and 25.
- `k.stateMachine({ states: [{ id, name, x, y, initial, final }], transitions: [{ from, to, event, guard, guardText, action, note, side }], current })` → `{ el, fire(event, arg), current(), name(id), legal(), reset(), on(fn) }`. `fire` returns `{ ok, from, to, reason }`; an event with no arrow from the current state is refused (`reason: 'No "pay" transition from Idle'`) and the state flashes red. `guard` is a string to show or a function (give it `guardText`); `action` updates your own variables. Two arrows between the same pair curve apart; self-loops go on `side` top / bottom / right / left. Pair it with `k.stateButtons(sm, [['coin', 'Insert coin'], 'refund'], { name, help })` → `{ row, note }`: one explained row of event buttons plus Reset (one control for the checker) and a caption that reports every move and every refusal.
  Phone: 3 to 5 states in 440 units, at least about 150 units apart; keep `event [guard]` labels under about 20 characters, since a label sits beside its arrow and grows on a phone.

**Static blocks** (see the gallery for markup): `.tldr` + `.facts` (the page in one breath, right under the badges), `.analogy`, `ol.steps`, `.cx` cost tiles, `.versus`, `.decide`, `.usedin`, `dl.gloss`, `details.check`, `figure.fig`, plus the callouts `.note` `.tip` `.warn` `.why`, tables in `.tablewrap`, and `.card` / `.grid2` / `.grid3`. Use them when they carry information better than a paragraph. Do not use them as decoration, and do not force every section into the same blocks.

## 4. Page shape

There is **no fixed section template**. Let the topic decide the order. A data-structure page, a pattern page and a systems page should not look alike. Required pieces only:

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>NN · Title — DSA Interview Runbook</title>
<link rel="stylesheet" href="../assets/style.css">
<script src="../assets/app.js"></script>
<script src="../assets/viz.js"></script>
<script src="../assets/viz/NN-slug.js"></script>
</head>
<body>
<header class="site">
  <div class="wrap">
    <a class="brand" href="../index.html">⟵ DSA Runbook</a>
    <nav>
      <a href="../index.html#curriculum">All topics</a>
      <a href="../index.html#cheatsheet">Cheat-sheet</a>
    </nav>
  </div>
</header>
<div class="wrap">
<h1>Title</h1>
<p class="subtitle">One plain sentence: what this is and why you would want it.</p>
<p><span class="badge phase">Phase N</span> <span class="badge freq">how often / where it matters</span></p>
<div class="tldr">…</div>

… the page: every <h2> has an id …

<div class="pager"> <a class="prev" href="…"><div class="dir">← Previous</div><div class="name">…</div></a>
                    <a class="next" href="…"><div class="dir">Next →</div><div class="name">…</div></a> </div>
</div>
</body>
</html>
```

Every page should, somewhere and in whatever order suits it: say what you need to know first (with links), teach the ideas, give the costs with reasons, show where it runs in real software, warn about the mistakes people make, and let the reader test themselves (`details.check`, 4 to 8 questions).

**Rewriting an existing page (00 to 26)**
- Keep every `id` that exists today on `<h2>` and on `<details class="sol">`. Other pages and the problem map link to them.
- Keep every worked problem (`<details class="sol" id="lc…">`): same id, same summary line format `<span class="badge easy">easy</span> Name — LeetCode 123` (the map generator parses the summary, so the em dash there stays), same Java code. Rewrite the prose around the code under these rules. Fix code only if it has a bug, and then fix the mirror in `code/` too.
- Do not drop content. Reorder, merge and rename freely.
- Add depth where the page is thin: how it works inside, why the cost is what it is, the variants used in practice, the failure cases, what real libraries do. Each page should name the more advanced, real-world relative of its topic and either teach it or link to the Part 2 page that does.

**Writing a new Part 2 page (28 to 41): production algorithms**
- Lead with the real problem at real scale, and why the textbook structure fails there.
- At least 4 widgets, at least one hands-on and one that shows the trade-off moving (a slider that changes error, memory, latency or load).
- Runnable Java for the core of each main algorithm, small enough to read (40 to 120 lines each), shown on the page and mirrored in `code/NN-slug/`.
- A section on where it runs, with specifics you are sure of, and one on how it fails in production.
- "Asked in interviews" as `details.sol` blocks with id `qNN-…` and a summary like `<span class="badge medium">medium</span> Design a … · system design` (no LeetCode number, no em dash), each with a full written answer.
- Target 45 to 75 KB of HTML.
- Badges: `<span class="badge phase">Part 2 · Production algorithms</span> <span class="badge prod">Runs inside …</span>`.

## 5. Java

- Every code block on a page that is a complete solution has a mirror in `code/NN-slug/ClassName.java`: package-less, one public class, standalone (copy helper types in), with a `main` that asserts on several cases and **refuses to run without `-ea`** (copy the guard from any existing file).
- Java 21, standard library only.
- In HTML, escape `<` `>` `&` inside `<pre class="code"><code>`.
- Check one folder quickly:

```bash
d=code/NN-slug; o=$(mktemp -d); javac -d $o $d/*.java && for f in $d/*.java; do java -ea -cp $o $(basename $f .java) || echo "FAIL $f"; done
```

## 6. Page map

Parts and pager order (previous → next):

```
00 foundations → 01 arrays-hashing → 02 two-pointers → 03 sliding-window → 04 prefix-sum → 05 matrix
→ 06 sorting → 07 binary-search → 08 linked-lists → 09 stacks-queues → 10 recursion-backtracking
→ 11 trees → 12 heaps → 13 tries → 14 strings-advanced → 15 graphs-basics → 16 graphs-advanced
→ 17 shortest-paths → 18 dp-1d → 19 dp-2d → 20 dp-advanced → 21 greedy-intervals → 22 bit-manipulation
→ 23 math-geometry → 24 advanced-structures → 25 real-world-systems → 26 interview-playbook
→ Advanced interview topics (still Part 1):
42-game-theory                 minimax, win/lose DP, alpha-beta, Nim and Sprague-Grundy
43-randomized-algorithms       expected time, quickselect, Las Vegas vs Monte Carlo, Fisher-Yates, randomized hashing, treaps
44-advanced-trees              binary lifting LCA, Euler tour, heavy-light decomposition, rerooting DP, centroid decomposition
45-advanced-range-queries      sqrt decomposition, Mo's algorithm, persistent segment tree, offline queries, coordinate compression
→ 27 problem-map
→ Part 2:
28-probabilistic-structures    Bloom and cuckoo filters, Count-Min Sketch, HyperLogLog, MinHash, reservoir sampling, t-digest
29-hashing-at-scale            HashMap internals, open addressing (linear, Robin Hood, Swiss tables), cuckoo hashing, hash functions and flooding, consistent / rendezvous / jump hashing
30-storage-engines             B+ trees, LSM trees (memtable, WAL, SSTables, compaction), skip lists, read/write/space amplification
31-caching-eviction            LRU, CLOCK, LFU, 2Q/ARC, W-TinyLFU (Caffeine), TTL expiry, stampedes
32-rate-limiting-scheduling    token/leaky bucket, window counters, GCRA, timing wheels, delay queues, load balancing (power of two choices), backoff with jitter
33-search-engines              inverted index, postings compression and skip pointers, TF-IDF and BM25, top-k, segments and merges, fuzzy and prefix search
34-vector-search               distance metrics, exact kNN, why KD-trees fail in high dimensions, LSH, IVF, product quantization, HNSW, recall vs latency
35-text-algorithms-production  Myers diff and patience diff, rsync rolling checksum, Aho-Corasick, regex engines (NFA vs backtracking, ReDoS), SimHash
36-compression-encoding        entropy, Huffman, LZ77, DEFLATE, LZ4/Snappy/zstd, varint and zigzag, delta, RLE, dictionary, bit packing, Roaring bitmaps, Gorilla
37-graphs-at-scale             strongly connected components, max flow / min cut, bipartite matching, PageRank, bidirectional search and contraction hierarchies, CSR storage
38-geospatial-indexing         haversine, grids, geohash, quadtrees, R-trees, Hilbert curve, S2 and H3, "find nearby"
39-distributed-algorithms      Lamport and vector clocks, gossip, quorums, Merkle trees, Raft, two-phase commit, CRDTs, Snowflake ids
40-concurrent-structures       CAS, Treiber stack and ABA, Michael-Scott queue, ConcurrentHashMap, copy-on-write, ring buffer (Disruptor), concurrent skip list, work stealing, LongAdder
41-memory-management           bump, free-list, buddy and slab allocators; reference counting; mark-sweep, copying, generational and concurrent (tri-colour) collectors
46-query-execution             scans, nested-loop / hash / merge joins, external sort, hash aggregation, cost-based planning, MVCC and vacuum (PostgreSQL)
47-stream-processing           windows, event vs processing time, watermarks, exactly-once, stream joins, streaming top-k (Kafka Streams, Flink)
48-scheduling-allocation       bin packing (Kubernetes filter and score), fair queuing, DRF, DAG schedulers, priority inversion, autoscaling loops
49-builds-dependencies         Maven nearest-wins vs version solving (PubGrub, SAT), lockfiles, incremental builds, content hashing, remote caches
50-security-algorithms         hash vs HMAC vs signature, password hashing, JWT pitfalls, Merkle proofs, constant-time compare, TLS 1.3 handshake
51-collaborative-editing       operational transformation, text CRDTs (RGA, Yjs-style), three-way merge, presence
52-connection-pools-backpressure  queueing and Little's law, pool sizing, retry storms, adaptive concurrency limits, timeouts
53-retrieval-for-agents        chunking, BM25 + vector hybrid search, RRF, MMR, context packing, retrieval metrics, pgvector
54-observability-math          percentiles, histograms, rate(), cardinality, SLOs and burn-rate alerts, anomaly detection, sampling
→ back to the index
```

Link across pages freely (`28-probabilistic-structures.html#bloom`), but only to ids that exist: the checker verifies them. For Part 2 pages still being written, link to the page without an anchor. The checker skips links to pages 28 to 59 that do not exist yet (not with STRICT=1).

## 7. Done means

- `node tools/check_page.cjs --shots <dir> pages/NN-slug.html` prints `ok`.
- You opened the screenshots (both widths) and each widget is legible, nothing overlaps, nothing is cut off, and the picture actually teaches the idea.
- Your Java compiles and its asserts pass.
- You re-read the first screen of the page as a newcomer and understood every sentence.
