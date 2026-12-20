# Python mirrors of the Java code

Every file here is an idiomatic Python version of one Java class in `../code/`. Same algorithm, same test cases, same brute-force comparisons, written the way a Python developer would write it: dataclasses and named tuples, type hints, `heapq`, `bisect`, `collections`, `itertools`, `hashlib`, `struct`, `zlib`.

- **Python 3.11 or newer, standard library only.** No numpy, no pip installs.
- **One file stands alone.** No file imports another, so you can copy any of them into a project or a notebook. Small helpers (a hash function, a fake clock) are repeated on purpose.
- **Naming.** `code/NN-slug/BloomFilter.java` becomes `code-py/NN-slug/bloom_filter.py`.
- **Each file starts with a docstring** that names the Java file and page section it mirrors, and says what differs in Python (64-bit masking, the GIL, a scaled-down test).

## Run one file

```bash
cd code-py/28-probabilistic-structures
python3 bloom_filter.py          # prints one "OK" line, or fails with an AssertionError
```

## Run them all

```bash
./tools/verify_python.sh         # from the repository root; prints passed and failed counts, exits 1 on any failure
```

The runner starts each file from its own directory with `python3 -I` (isolated mode: no user site-packages, no `PYTHON*` variables) and a 60-second limit per file. Every file finishes in a few seconds on a laptop.

## Asserts must be on

The checks are plain `assert` statements, and `python3 -O` deletes them. Each file therefore refuses to run under `-O`:

```python
if not __debug__:
    raise SystemExit("run without -O: the checks use assert")
```

## Things a Java developer should know

- **Ints never overflow.** Java hashes rely on `long` and `int` wrap-around. The Python versions mask by hand (`& 0xFFFFFFFFFFFFFFFF`, `& 0xFFFFFFFF`) and convert to signed where Java's sign matters, so FNV-1a, MurmurHash3's finisher, `String.hashCode` and CRC-32 give the same bits as the Java code.
- **`hash(str)` is randomized per process** (`PYTHONHASHSEED`). Files that need repeatable hashing reimplement Java's `String.hashCode` instead.
- **`random.Random(seed)` is not `java.util.Random(seed)`.** Seeded runs are repeatable, but the random streams differ from Java, so statistical tests check the same bounds rather than the same numbers. Where a Java test asserts exact output (BM25 scores, Huffman codes, LZ77 tokens, SimHash distances), the Python version produces the same output.
- **The GIL.** Threads help with blocking I/O (see `single_flight.py`) but not with CPU-bound work; use processes for that (see `regex_timeout.py`).
- **No compare-and-swap.** Python has no user-level CAS and no `volatile`. The page 40 files (`ms_queue.py`, `treiber_stack.py`, `striped_counter.py`) emulate CAS with a tiny lock so the retry loops read like the Java; they are therefore not lock-free. What carries over is the logic (helping, the ABA problem and its stamp, copy-on-write snapshots); what does not is the speed argument, because under the GIL threads take turns. The everyday Python answers are `queue.Queue`, `collections.deque` (whose `append`/`popleft` are atomic in CPython) and a `threading.Lock` around plain data.
- **`concurrent.futures.ThreadPoolExecutor` is not `java.util.concurrent.ThreadPoolExecutor`.** Python's pool has one size, starts a thread per submit up to `max_workers` *before* it queues anything, uses an unbounded queue and never rejects work. `pool_behaviour.py` checks this on the real class and re-implements Java's core/queue/max/rejection rules next to it. Also: `queue.Queue(maxsize=0)` means unbounded, not a `SynchronousQueue`.
- **Fork/join.** There is no `ForkJoinPool`. Do not fork and join recursively inside a bounded `ThreadPoolExecutor`: a task waiting on its own subtask can take the last worker and deadlock. Split the work up front and `map` it; for CPU-bound work use `ProcessPoolExecutor` (see `work_stealing.py`).
- **Memory.** CPython frees an object the moment its reference count reaches zero, and adds a cycle collector (the `gc` module) for the cycles pure counting leaks; objects never move, so there is no copying or compacting collector. `ref_count_heap.py` shows all of this on real objects, `bump_allocator.py` prints `sys.getsizeof` for a few. The allocators themselves are index arithmetic over `array.array` or plain lists, as the Java ones are over `int[]`.
- **Iterators are generators.** The Volcano model's `open`/`next`/`close` is Python's iterator protocol: `volcano_operators.py` builds the same plans from generators, `itertools.islice` (LIMIT) and `sorted()` (a blocking sort). `watermark_windows.py` yields window results as a stream is consumed.
- **Crypto.** `hashlib`, `hmac`, `secrets`, `hashlib.pbkdf2_hmac`, `hashlib.scrypt` and `hmac.compare_digest` are in the standard library; AES, AES-GCM and RSA are not. `aes_gcm_demo.py` is an HMAC-based encrypt-then-MAC toy that shows the same properties and says, in a boxed warning, to use the `cryptography` package's `AESGCM` for real; `toy_rsa_dh.py` skips the Java file's OAEP/PSS part for the same reason. Every hand-rolled crypto file is marked FOR LEARNING ONLY. JSON parsing uses `json`, which the JDK lacks; base64 decoding uses `validate=True`, because Python's decoder skips junk characters by default.
- **Ordered maps.** There is no `TreeMap`. Files use a sorted list with `bisect` (sessions, index nested-loop join), a heap, or `sorted()` at the point where order matters. Plain `dict` keeps insertion order like `LinkedHashMap`, but use `collections.OrderedDict.popitem(last=False)` to expire the oldest entry (see `dedup_with_ttl.py`).
- **Speed.** A few tests are scaled down where pure Python would take too long. Each such file says so in its docstring and in a comment beside the changed number.

## Pages and files

| Page | Files |
|---|---|
| 28 Probabilistic structures | `bloom_filter.py`, `count_min_sketch.py`, `cuckoo_filter.py`, `hyper_log_log.py`, `min_hash.py`, `reservoir_sampler.py` |
| 29 Hashing at scale | `consistent_hash_ring.py`, `cuckoo_hash_map.py`, `jump_hash.py`, `rendezvous_hash.py`, `robin_hood_map.py` |
| 30 Storage engines | `b_plus_tree.py`, `mini_lsm.py`, `skip_list.py`, `write_ahead_log.py` |
| 31 Caching and eviction | `clock_cache.py`, `lfu_cache.py`, `lru_cache.py`, `single_flight.py`, `tiny_lfu_cache.py` |
| 32 Rate limiting and scheduling | `backoff.py`, `circuit_breaker.py`, `fixed_window_counter.py`, `gcra.py`, `hashed_timing_wheel.py`, `power_of_two_choices.py`, `sliding_window_counter.py`, `sliding_window_log.py`, `smooth_weighted_round_robin.py`, `token_bucket.py` |
| 33 Search engines | `bm25.py`, `fuzzy_terms.py`, `inverted_index.py`, `postings_intersect.py`, `v_byte.py` |
| 34 Vector search | `brute_force_knn.py`, `hnsw.py`, `hyperplane_lsh.py`, `ivf_index.py`, `product_quantizer.py` |
| 35 Text algorithms in production | `aho_corasick.py`, `myers_diff.py`, `nfa_regex.py`, `regex_timeout.py`, `rolling_checksum.py`, `sim_hash.py` |
| 36 Compression and encoding | `deflate_cap.py`, `delta_rle.py`, `gorilla.py`, `huffman.py`, `lz77.py`, `mini_roaring.py`, `varint.py` |
| 37 Graphs at scale | `bidirectional_bfs.py`, `bipartite_matching.py`, `csr_graph.py`, `edmonds_karp.py`, `page_rank.py`, `tarjan_scc.py` |
| 38 Geospatial indexing | `geohash.py`, `grid_nearby.py`, `haversine.py`, `hilbert.py`, `quad_tree.py`, `z_order.py` |
| 39 Distributed algorithms | `g_counter.py`, `merkle_tree.py`, `or_set.py`, `quorum_math.py`, `raft_election.py`, `snowflake_id.py`, `vector_clock.py` |
| 40 Concurrent structures | `cow_list.py`, `ms_queue.py`, `spsc_ring_buffer.py`, `striped_counter.py`, `treiber_stack.py`, `work_stealing.py` |
| 41 Memory management | `buddy_allocator.py`, `bump_allocator.py`, `copying_heap.py`, `free_list_allocator.py`, `mark_sweep_heap.py`, `ref_count_heap.py` |
| 46 Query execution | `external_sort.py`, `hash_join.py`, `join_order_dp.py`, `merge_join.py`, `mvcc_visibility.py`, `nested_loop_join.py`, `volcano_operators.py` |
| 47 Stream processing | `barrier_snapshot.py`, `dedup_with_ttl.py`, `delivery_semantics.py`, `heavy_hitters.py`, `watermark_windows.py`, `window_assigners.py` |
| 48 Scheduling and allocation | `bin_packing.py`, `course_schedule_iii.py`, `cpu_schedulers.py`, `deficit_round_robin.py`, `drf.py`, `hpa_simulation.py`, `list_scheduling.py`, `parallel_courses_iii.py`, `pool_behaviour.py`, `process_tasks_using_servers.py`, `single_threaded_cpu.py` |
| 49 Builds and dependencies | `build_matrix.py`, `incremental_build.py`, `maven_mediation.py`, `merkle_dir.py`, `sort_items_by_groups.py`, `version_solver.py` |
| 50 Security algorithms | `aes_gcm_demo.py`, `hmac_from_scratch.py`, `jwt_hs256.py`, `length_extension.py`, `merkle_proof.py`, `pbkdf2_demo.py`, `toy_rsa_dh.py` |
| 51 Collaborative editing | `ot_transform.py`, `relative_cursor.py`, `rga_list.py`, `three_way_merge.py` |
| 52 Connection pools and backpressure | `aimd_limiter.py`, `bounded_pool.py`, `deadline_propagation.py`, `mmc_simulator.py`, `retry_budget.py` |
| 53 Retrieval for AI agents | `bm25_index.py`, `chunker.py`, `context_packer.py`, `cosine_top_k.py`, `fusion.py`, `mmr.py`, `retrieval_metrics.py` |
| 54 Observability maths | `anomaly_detector.py`, `bucket_histogram.py`, `burn_rate_alerts.py`, `counter_rate.py`, `log_linear_histogram.py`, `percentiles.py` |
