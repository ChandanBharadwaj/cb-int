# DSA Interview Runbook

Data structures and algorithms for a working Java engineer: the interview patterns first, then the algorithms that real systems run in production.

**Live site:** https://chandanbharadwaj.github.io/cb-int/dsa-interview/

**Or locally:** open [`index.html`](index.html) in any browser. There is no build step and no server, and nothing is loaded from the internet.

## What's inside

**Part 1: interview core (pages 00 to 27 and 42 to 45).** Foundations, then arrays and core patterns, sorting and binary search, lists, stacks and queues, recursion, trees, heaps and tries, strings, graphs and shortest paths, dynamic programming and greedy, bits, math and advanced structures. Page 25 bridges to Part 2 by following one request through a real system. Page 26 is the interview playbook, with decision tools and a study planner. Pages 42 to 45 are advanced interview topics, read after page 26: game theory, randomized algorithms, advanced trees (binary lifting, heavy-light decomposition, rerooting) and advanced range queries (square-root decomposition, Mo's algorithm, persistent segment trees). Page 27 is the problem map, generated from every worked problem on the site.

**Part 2: production algorithms (pages 28 to 41 and 46 to 54).**

| Page | Topic |
|---|---|
| 28 | Probabilistic structures: Bloom and cuckoo filters, Count-Min Sketch, HyperLogLog, MinHash, reservoir sampling |
| 29 | Hashing at scale: HashMap internals, open addressing, cuckoo hashing, consistent, rendezvous and jump hashing |
| 30 | Storage engines: B+ trees, write-ahead logs, LSM trees and compaction, skip lists |
| 31 | Caching and eviction: LRU, CLOCK, LFU, W-TinyLFU, stampedes |
| 32 | Rate limiting and scheduling: token bucket, window counters, GCRA, timing wheels, load balancing, backoff |
| 33 | Search engines: analysis, inverted index, postings compression, BM25, segments |
| 34 | Vector search: exact kNN, LSH, IVF, product quantization, HNSW |
| 35 | Text algorithms in production: Myers and patience diff, rsync, content-defined chunking, Aho-Corasick, regex engines and ReDoS, SimHash |
| 36 | Compression and encoding: entropy, Huffman, LZ77, DEFLATE, integer encodings, Roaring bitmaps, Gorilla |
| 37 | Graphs at scale: SCCs, max flow and matching, PageRank, contraction hierarchies, CSR, Pregel |
| 38 | Geospatial indexing: haversine, geohash, quadtrees, R-trees, Z-order and Hilbert curves, S2 and H3, PostGIS |
| 39 | Distributed algorithms: logical and vector clocks, gossip, quorums, Merkle trees, Raft, sagas and the outbox, CRDTs, Snowflake ids |
| 40 | Concurrent data structures: the Java memory model, CAS, Treiber stack and ABA, ConcurrentHashMap, thread pools, ring buffers, work stealing |
| 41 | Memory management: allocators, reference counting, tracing and generational GC, the JVM collectors |
| 46 | Query execution: how PostgreSQL scans, joins, sorts and plans a query; statistics, EXPLAIN, MVCC and VACUUM |
| 47 | Stream processing: windows, event time and watermarks, state and checkpoints, exactly-once, stream joins, heavy hitters |
| 48 | Scheduling and allocation: CPU scheduling, thread pools, bin packing and the Kubernetes scheduler, fair sharing and DRF, autoscaling |
| 49 | Builds and dependencies: Maven and Gradle conflict rules, version solving, lockfiles, incremental builds and build caches |
| 50 | Security algorithms: hashes, HMAC, password hashing, AES-GCM, DH and RSA, TLS 1.3, JWT pitfalls, Merkle proofs |
| 51 | Collaborative editing: three-way merge, operational transformation, text CRDTs, presence and cursors |
| 52 | Connection pools and backpressure: queueing and Little's law, pool sizing, retry storms, adaptive concurrency limits, timeouts in layers |
| 53 | Retrieval for AI agents: chunking, BM25 and vector hybrid search, rank fusion, MMR reranking, context packing, retrieval metrics, pgvector |
| 54 | Observability maths: percentiles and histograms, rate() and counters, cardinality, SLOs and burn-rate alerts, anomaly detection, sampling |

**Interactive visuals.** Each page has its own widgets, built for its algorithm rather than forced into one format: played traces with a code marker, things you drag or tap, sliders that show a trade-off, and live simulations. Every widget runs the real algorithm on input you type. The site has light and dark themes, and diagram text stays readable on a phone.

**Progress tracking.** Mark a page done at its end. The index then ticks it, shows a progress bar per part, offers to resume where you left off, and builds a review queue from the check-yourself questions of finished pages. Rate each one Got it or Again: spaced repetition brings it back after 1, 3, 7, 16, 35 or 90 days, or in 10 minutes if you missed it.

**Mock interviews.** On the problem map, pick coding or system design, a level and a time limit. You get a random problem with its statement shown and the answer closed, a timer that follows you around the site, and a log of Solved / Partly / Missed per level. It is stored only in your browser.

**Every page** explains the problem in plain words first, then the idea, the picture and the rule. It then gives Java templates, real-world uses, worked problems (Part 1) or system-design questions (Part 2), check-yourself questions and a glossary.

## Runnable Java

Every worked solution and every Part 2 algorithm is mirrored in `code/` as a standalone class with a self-checking `main`. Check them all with:

```bash
./tools/verify_java.sh     # prints passed and failed counts, exits 1 on any failure
```

Each `main` refuses to run without `-ea`, so a check can never pass silently. Helper classes such as `ListNode` are copied into each file on purpose, so every class compiles and runs on its own.

## Python versions

Every Part 2 algorithm also has a standard-library Python 3.11+ version in [`code-py/`](code-py/), with the same self-checks as the Java. Run them all with `./tools/verify_python.sh`. The [`code-py/README.md`](code-py/README.md) notes where Python really differs for a Java developer: no CAS or volatile, the GIL, two different ThreadPoolExecutors, and no AES-GCM in the standard library.

## Tools for authors

- `tools/AUTHORING.md`: the writing, visual and page-shape rules, plus the page map.
- `tools/check_page.cjs`: headless check of one page or `--all` (JS errors, widgets, overflow on a phone, links and anchors, wording rules). Add `--shots <dir>` for per-widget screenshots.
- `tools/gen-map.py`: regenerates `pages/27-problem-map.html` from the `details.sol` blocks on every page. Run it after adding a problem.
- `assets/viz.js`: the widget kit. `pages/kit-gallery.html` shows reference examples of each building block.

Built with plain HTML, CSS and JavaScript.
