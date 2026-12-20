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
<!-- pages 38+ added later -->
