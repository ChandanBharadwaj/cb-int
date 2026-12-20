#!/usr/bin/env python3
"""Regenerates pages/27-problem-map.html from the anchored problem blocks on all
topic pages. Run from the repo root after adding problems:  python3 tools/gen-map.py
Every <details class="sol" id="..."> on pages 01-24, 26 and 28-54 becomes one table row;
the "why this concept" cue comes from CUES below (add a line per new problem)."""
import re, glob, sys

PAGES = [
    ('01', '01-arrays-hashing.html',      'Arrays & Hashing'),
    ('02', '02-two-pointers.html',        'Two Pointers'),
    ('03', '03-sliding-window.html',      'Sliding Window'),
    ('04', '04-prefix-sum.html',          'Prefix Sum'),
    ('05', '05-matrix.html',              'Matrix & 2D Simulation'),
    ('06', '06-sorting.html',             'Sorting'),
    ('07', '07-binary-search.html',       'Binary Search'),
    ('08', '08-linked-lists.html',        'Linked Lists'),
    ('09', '09-stacks-queues.html',       'Stacks & Queues'),
    ('10', '10-recursion-backtracking.html', 'Recursion & Backtracking'),
    ('11', '11-trees.html',               'Trees & BSTs'),
    ('12', '12-heaps.html',               'Heaps & Priority Queues'),
    ('13', '13-tries.html',               'Tries'),
    ('14', '14-strings-advanced.html',    'String Algorithms'),
    ('15', '15-graphs-basics.html',       'Graph Basics'),
    ('16', '16-graphs-advanced.html',     'Graphs Advanced'),
    ('17', '17-shortest-paths.html',      'Shortest Paths & MST'),
    ('18', '18-dp-1d.html',               'Dynamic Programming 1D'),
    ('19', '19-dp-2d.html',               'Dynamic Programming 2D'),
    ('20', '20-dp-advanced.html',         'DP Advanced'),
    ('21', '21-greedy-intervals.html',    'Greedy & Intervals'),
    ('22', '22-bit-manipulation.html',    'Bit Manipulation'),
    ('23', '23-math-geometry.html',       'Math & Geometry'),
    ('24', '24-advanced-structures.html', 'Advanced Structures & Design'),
    ('26', '26-interview-playbook.html',  'Interview Playbook drills'),
    ('42', '42-game-theory.html',         'Game Theory'),
    ('43', '43-randomized-algorithms.html', 'Randomized Algorithms'),
    ('44', '44-advanced-trees.html',      'Advanced Trees'),
    ('45', '45-advanced-range-queries.html', 'Advanced Range Queries'),
]

# One line per concept: where this pattern shows up in production (links into page 25).
REAL = {
    '01': 'recommendation co-visitation counting and item similarity (<a href="25-real-world-systems.html#reco">reco systems</a>), hash indexes and dedup (<a href="25-real-world-systems.html#db">databases</a>)',
    '02': 'merge steps inside databases and log compaction (<a href="25-real-world-systems.html#db">databases</a>), diff tools (<a href="25-real-world-systems.html#git">Git</a>)',
    '03': 'trending counters and stream analytics (<a href="25-real-world-systems.html#sched">streaming</a>), rate limiters (<a href="25-real-world-systems.html#infra">infra</a>)',
    '04': 'pre-aggregated metrics and OLAP cubes (<a href="25-real-world-systems.html#db">databases</a>), capacity planning (<a href="25-real-world-systems.html#sched">schedulers</a>)',
    '05': 'image transforms, spreadsheet engines, cellular-automata simulation (<a href="25-real-world-systems.html#sched">simulation</a>)',
    '06': 'external sort in databases and MapReduce shuffles (<a href="25-real-world-systems.html#db">databases</a>)',
    '07': 'index lookups and LSM-tree reads (<a href="25-real-world-systems.html#db">databases</a>), autoscaling thresholds (<a href="25-real-world-systems.html#infra">infra</a>)',
    '08': 'LRU chains in caches (<a href="25-real-world-systems.html#infra">infra</a>), free lists in allocators',
    '09': 'undo stacks, expression parsers and compilers, monotonic price spans in trading (<a href="25-real-world-systems.html#sched">streaming</a>)',
    '10': 'config-space search, dependency resolution back-off, puzzle/route solvers (<a href="25-real-world-systems.html#maps">navigation</a>)',
    '11': 'B-tree indexes and file systems (<a href="25-real-world-systems.html#db">databases</a>), DOM/AST processing (<a href="25-real-world-systems.html#git">Git trees</a>)',
    '12': 'top-K ranking stages (<a href="25-real-world-systems.html#reco">reco systems</a>), task queues (<a href="25-real-world-systems.html#sched">schedulers</a>)',
    '13': 'search typeahead (<a href="25-real-world-systems.html#reco">reco systems</a>), IP routing tables, spell-check (<a href="25-real-world-systems.html#db">search engines</a>)',
    '14': 'plagiarism and dedup fingerprinting, grep/editors, DNA matching (<a href="25-real-world-systems.html#db">search engines</a>)',
    '15': '"users like you" traversal (<a href="25-real-world-systems.html#reco">reco systems</a>), degrees of separation (<a href="25-real-world-systems.html#social">social networks</a>)',
    '16': 'build systems and package managers (topological order), community detection (<a href="25-real-world-systems.html#social">social networks</a>), Git DAG (<a href="25-real-world-systems.html#git">Git</a>)',
    '17': 'turn-by-turn routing (<a href="25-real-world-systems.html#maps">Google Maps</a>), network routing protocols (<a href="25-real-world-systems.html#infra">infra</a>)',
    '18': 'retry/backoff planning, resource allocation, spell-correct scoring (<a href="25-real-world-systems.html#db">search</a>)',
    '19': 'diff algorithms (<a href="25-real-world-systems.html#git">Git</a>), bioinformatics alignment, translation memories',
    '20': 'trading-strategy state machines, matrix-chain query planners (<a href="25-real-world-systems.html#db">databases</a>)',
    '21': 'meeting/room scheduling (<a href="25-real-world-systems.html#sched">schedulers</a>), interval maps in storage engines (<a href="25-real-world-systems.html#db">databases</a>)',
    '22': 'permission masks, bitmap indexes (<a href="25-real-world-systems.html#db">databases</a>), feature flags, bloom-filter internals (<a href="25-real-world-systems.html#infra">infra</a>)',
    '23': 'sharding and consistent hashing arithmetic (<a href="25-real-world-systems.html#infra">infra</a>), weighted load balancing, A/B bucketing',
    '24': 'caches at every layer (<a href="25-real-world-systems.html#infra">infra</a>), rate limiters, time-series and versioned stores (<a href="25-real-world-systems.html#db">databases</a>)',
    '26': 'the interview itself — one problem, many algorithms, and the constraints that flip the verdict',
    '42': 'chess and game engines (minimax, alpha-beta), endgame tablebases, adversarial search and worst-case planning (<a href="42-game-theory.html#realworld">where it runs</a>)',
    '43': 'random pivots and shuffles in standard libraries, hash seeds against flooding (<a href="29-hashing-at-scale.html">hashing at scale</a>), skip lists in Redis and LevelDB, sampling in analytics',
    '44': 'org charts and permission trees as nested sets or ltree paths, Git merge-base, file systems, network routing trees',
    '45': 'block min/max summaries such as PostgreSQL BRIN indexes and Parquet statistics, persistent versions in immutable data and MVCC snapshots',
}

# "Why this concept applies" — one line per problem, keyed "page:id".
CUES = {
    '42:lc292': 'Losing positions repeat with period 4: reason from the end of the game.',
    '42:lc1025': 'Win/lose by parity; prove it by trying the small cases bottom-up.',
    '42:lc877': 'Score-difference interval DP; with an even number of piles the first player can even force a win.',
    '42:lc486': 'Minimax as score difference over an interval: dp[i][j] = max(take left, take right).',
    '42:lc1908': 'Plain Nim: the XOR of the piles decides who wins.',
    '42:lc464': 'Win/lose DP over the set of used numbers, kept as a bitmask.',
    '42:lc1140': 'Score-difference DP with an extra state (M), suffix sums for the totals.',
    '42:lc1406': 'Take 1 to 3 from the front: suffix DP of the best score difference.',
    '42:lc1510': 'Win/lose DP: a position wins if some square move leads to a losing one.',
    '42:p-split-piles': 'Sprague-Grundy: mex over moves, XOR over independent piles.',
    '42:lc913': 'Games that can loop: retrograde BFS from known results on (mouse, cat, turn) states.',
    '43:lc384': 'Fisher-Yates: swap position i with a random position in the untouched part.',
    '43:lc382': 'Unknown length: reservoir sampling with k = 1.',
    '43:lc398': 'Reservoir sampling over the matching indexes, O(1) extra memory.',
    '43:lc528': 'Prefix sums of the weights plus binary search on a random number.',
    '43:lc470': 'Rejection sampling: build a uniform 1..49 and throw away 41..49.',
    '43:lc380': 'Array plus index map: delete by swapping with the last element.',
    '43:lc381': 'Same as 380 with a set of indexes per value.',
    '43:lc215': 'Quickselect with a random pivot: expected O(n).',
    '43:lc519': 'Virtual Fisher-Yates: a map remaps taken cells to the end of the range.',
    '43:p-treap-rank': 'Treap with subtree sizes: random priorities keep it balanced, sizes give ranks.',
    '44:lc1245': 'Diameter: BFS from any node to the farthest, then BFS again from there.',
    '44:lc310': 'Centres of the diameter path (or peel leaves): the roots of minimum height.',
    '44:lc1519': 'Subtree counts: merge child label counts bottom-up, or use entry/exit times.',
    '44:lc1483': 'Binary lifting: up[k][v] jumps 2^k ancestors, k-th ancestor in O(log n).',
    '44:lc834': 'Rerooting DP: one pass down for subtree sums, one pass to move the root across each edge.',
    '44:lc2246': 'Diameter-style DP: combine the two best child chains through each node.',
    '44:lc2322': 'Entry/exit times give O(1) ancestor tests; XOR of subtrees by prefix.',
    '44:lc2458': 'Euler order: the height without a subtree is the best depth outside its range.',
    '44:lc2846': 'LCA plus per-weight prefix counts along root paths.',
    '44:p-path-sum': 'Heavy-light decomposition: a path is O(log n) chain ranges in a segment tree.',
    '44:p-colours': 'Small-to-large merging: keep the biggest child set, merge smaller ones into it.',
    '44:p-paths-k': 'Centroid decomposition: count paths through each centroid, recurse on the parts.',
    '45:lc307': 'Square-root blocks: a partial block cell by cell, full blocks by their totals.',
    '45:lc2250': 'Offline: sort points and queries, sweep with a structure over heights.',
    '45:lc315': 'Compress the values, walk from the right, count with a Fenwick tree.',
    '45:lc493': 'Compression plus Fenwick (or merge sort) to count pairs across positions.',
    '45:lc2179': 'Map to positions in the other array, count smaller-before and larger-after with Fenwick trees.',
    '45:lc327': 'Prefix sums, then count earlier prefixes in a value range: compress plus Fenwick.',
    '45:lc1157': 'Random candidates or a segment tree of majority votes, checked with position lists.',
    '45:lc2407': 'DP over values with a max segment tree over the previous k values.',
    '45:lc699': 'Compress the coordinates, range max with range assign in a segment tree.',
    '45:p-dquery': "Distinct values in ranges: Mo's algorithm, or an offline sweep keeping only each value's last position.",
    '45:p-kth-range': 'Persistent segment tree over values: version r minus version l-1, then walk down by counts.',
    '01:lc217': 'Seen-before test — one HashSet membership check per element.',
    '01:lc242': 'Frequency counting: two strings are anagrams iff their count maps match.',
    '01:lc1':   'Complement lookup: “have I seen target−x?” is one HashMap probe.',
    '01:lc49':  'Canonical key (sorted word / count signature) groups anagrams in one map.',
    '01:lc347': 'Count map + bucket-by-frequency beats sorting for top-K.',
    '01:lc238': 'Prefix × suffix products — the no-division two-pass trick.',
    '01:lc128': 'Set membership lets each streak be walked once from its true start.',
    '01:lc41':  'Index-as-hash: cyclic sort puts value v at index v−1; the first hole answers.',
    '01:lc383': 'Frequency counting as inventory: stock the magazine, spend on the note.',
    '01:lc169': 'HashMap count — or Boyer-Moore voting for O(1) space.',
    '01:lc205': 'Bijection check: two maps, one per direction.',
    '01:lc290': 'The same bijection, letters ↔ whole words.',
    '01:lc202': 'Repeat detection: HashSet of seen values (or Floyd at two speeds).',
    '01:lc219': 'A windowed HashSet: membership over only the last k elements.',
    '01:lc448': 'The array is its own hash table — mark presence by negating.',
    '01:lc271': 'No delimiter is safe → length-prefix framing, like network protocols.',
    '01:lc2013':'Fix the diagonal partner; the two forced corners are O(1) count lookups.',
    '02:lc125': 'Converging pointers compare both ends, skipping non-alphanumerics.',
    '02:lc167': 'Sorted input: move the pair inward based on sum vs target.',
    '02:lc26':  'Reader/writer parallel pointers compact the array in place.',
    '02:lc11':  'Move the shorter wall inward — the classic discard argument.',
    '02:lc15':  'Sort, fix one element, two-pointer the remaining pair; skip duplicates.',
    '02:lc42':  'Water at i = min(maxLeft, maxRight) − height; two pointers track both maxes.',
    '02:lc344': 'The converging-pointer skeleton with nothing else attached.',
    '02:lc27':  'Reader/writer: reader scans all, writer advances over keepers.',
    '02:lc283': 'Reader/writer compaction plus a zero-filled tail.',
    '02:lc977': 'Largest squares live at the ends — converge and fill backwards.',
    '02:lc680': 'Converge; the one deletion must happen at the first mismatch.',
    '02:lc16':  '3Sum’s pointer engine, recording the closest miss instead of exact hits.',
    '02:lc18':  'kSum recursion: fix two, two-pointer the rest, dedup every level.',
    '02:lc287': 'i → nums[i] is a linked list; the duplicate is the cycle entrance (Floyd).',
    '03:lc121': 'Min-so-far scan = a window whose left edge only jumps at a new low.',
    '03:lc643': 'Fixed window: add the entering element, subtract the leaving one.',
    '03:lc3':   'Variable window + last-seen map; jump the left edge past repeats.',
    '03:lc567': 'Fixed-size window comparing 26-letter histograms.',
    '03:lc76':  'Expand to cover, shrink to minimal — the canonical variable window.',
    '03:lc239': 'Monotonic deque keeps the window maximum at the front.',
    '03:lc485': 'The degenerate window: grow on 1s, hard-reset on a 0.',
    '03:lc1456':'Fixed window, one counter — update only what enters and leaves.',
    '03:lc209': 'Shrink while it still qualifies — positivity makes the sum monotonic.',
    '03:lc904': '“At most 2 distinct types” = count-map window that shrinks on a third.',
    '03:lc424': 'Legal while size − maxFreq ≤ k; the stale maxFreq is provably safe.',
    '03:lc1004':'“Flip ≤ k zeros” reframed: window may contain at most k zeros.',
    '03:lc438': 'Histogram window + an agreement counter for O(1) slides.',
    '04:lc1480':'The definition of a prefix sum, verbatim.',
    '04:lc303': 'Precompute once; any range sum becomes two lookups.',
    '04:lc560': 'Prefix + HashMap: count earlier prefixes equal to currentSum − k.',
    '04:lc525': 'Map 0→−1; equal 0/1 counts mean the same prefix value seen twice.',
    '04:lc238': 'Prefix/suffix products — the additive trick with × instead of +.',
    '04:lc1094':'Difference array: +passengers at pickup, − at drop-off, then scan.',
    '04:lc724': 'One running left sum + the total: right side by subtraction.',
    '04:lc304': '2D prefix table; any rectangle = four lookups (inclusion–exclusion).',
    '04:lc974': 'Divisible subarray ⇔ two prefixes share a remainder class.',
    '04:lc523': 'Remember each remainder’s FIRST index; distance ≥ 2 seals it.',
    '04:lc1109':'Range adds become two point edits; integrate once at the end.',
    '04:lc862': 'Negatives kill the window — prefix sums + monotonic deque of starts.',
    '05:lc867': 'Pure index gymnastics: out[c][r] = in[r][c].',
    '05:lc54':  'Four shrinking boundaries walk the spiral layer by layer.',
    '05:lc48':  'Transpose + reverse each row = 90° rotation in place.',
    '05:lc73':  'First row/column double as zero markers — O(1) extra space.',
    '05:lc289': 'Encode the next state in spare bits for an in-place simulation.',
    '05:lc36':  'Row/column/box seen-sets checked in a single sweep.',
    '05:lc566': 'One linear index k ↔ (k/cols, k%cols) bridges both shapes.',
    '05:lc766': 'Whole-diagonal constancy collapses to “equal up-left neighbor”.',
    '05:lc59':  'The spiral boundaries again, writing 1..n² instead of reading.',
    '05:lc240': 'Top-right staircase: each compare discards a full row or column.',
    '05:lc1329':'Diagonals are named by row − col: group by key, sort each group.',
    '06:lc88':  'Merge from the back so nothing gets overwritten.',
    '06:lc1365':'Value range 0–100 → counting sort beats comparisons.',
    '06:lc75':  'Dutch national flag: three-way partition in one pass.',
    '06:lc215': 'Quickselect: partition until the pivot lands at index k.',
    '06:lc179': 'Custom comparator: order by (a+b) vs (b+a) concatenation.',
    '06:lc148': 'Merge sort is the natural O(n log n) for linked lists.',
    '06:lc315': 'Merge sort counts cross-half inversions while it merges.',
    '06:lc905': 'Quicksort’s partition step bare, with “is even” as the pivot test.',
    '06:lc1122':'Counting sort emitting in a custom order: arr2 first, leftovers ascending.',
    '06:lc912': 'Implement the engines: merge, random-pivot 3-way quick, heap.',
    '06:lc274': 'Clamp citations at n — the range becomes bounded, counting sort applies.',
    '06:lc164': 'Pigeonhole: the max sorted gap must span a bucket boundary.',
    '07:lc704': 'The classic halving template.',
    '07:lc278': 'Boundary search: first index where the predicate flips to true.',
    '07:lc35':  'lowerBound: first index with value ≥ target.',
    '07:lc34':  'Two boundary searches: first ≥ target and first &gt; target.',
    '07:lc33':  'One half is always sorted — decide which, then recurse into it.',
    '07:lc153': 'Compare mid with the right end to find the unrotated minimum.',
    '07:lc875': 'Binary search the answer: “can Koko finish at speed s?” is monotonic.',
    '07:lc1011':'Search on capacity; each feasibility check is a greedy scan.',
    '07:lc4':   'Partition both arrays so the left halves hold exactly half the elements.',
    '07:lc69':  'Last k with k² ≤ x — answer-space search; cast to long before squaring.',
    '07:lc74':  'Row-chained matrix = one sorted list; search the flat index.',
    '07:lc162': 'No sortedness needed — the slope at mid is the direction oracle.',
    '07:lc540': 'Search where pair-start index parity flips from even to odd.',
    '07:lc410': 'Minimize-the-max ⇒ binary search the cap + greedy feasibility.',
    '08:lc206': 'The three-pointer rewire loop every list problem builds on.',
    '08:lc21':  'Dummy head + tail-append merge.',
    '08:lc141': 'Floyd: the fast pointer catches the slow one iff a cycle exists.',
    '08:lc876': 'Fast moves 2, slow moves 1 — slow stops at the middle.',
    '08:lc19':  'Two pointers n apart reach the end and the target together.',
    '08:lc2':   'Schoolbook digit-by-digit addition with a carry.',
    '08:lc143': 'Middle + reverse the second half + interleave.',
    '08:lc138': 'Interleave copies between originals (or an old→new map).',
    '08:lc142': 'After the meeting, reset one pointer to head; they meet at the cycle start.',
    '08:lc25':  'Reverse k nodes at a time; count the group before committing.',
    '08:lc83':  'Sorted = duplicates adjacent; splice without advancing.',
    '08:lc234': 'Middle + reverse second half + lockstep compare — three skills chained.',
    '08:lc160': 'Pointer-switch: both travel a+c+b steps and align on the shared tail.',
    '08:lc24':  'k-group reversal with k=2 — the arrow-order rehearsal.',
    '08:lc86':  'Two builder lists then stitch; sever the old tail link.',
    '08:lc61':  'Close into a ring, cut at n − k%n.',
    '09:lc20':  'A stack of expected closing brackets.',
    '09:lc155': 'Each node stores min-so-far alongside its value.',
    '09:lc232': 'Two stacks: transfer reverses order, amortized O(1).',
    '09:lc150': 'Postfix evaluation: push operands, pop two per operator.',
    '09:lc739': 'Monotonic decreasing stack of not-yet-answered days.',
    '09:lc853': 'Sort by position; fleets form where arrival times collide.',
    '09:lc22':  'Backtracking on open/close counts — the call stack is the stack.',
    '09:lc84':  'Monotonic stack finds each bar’s nearer-smaller boundaries.',
    '09:lc496': 'The monotonic-stack hello-world: each arrival resolves all smaller waiters.',
    '09:lc225': 'One queue, rotate after push — the O(n) lives on the write side.',
    '09:lc735': 'A monotonic stack whose pop condition is a physics rule.',
    '09:lc394': 'Nesting = a stack of (count, prefix) call frames.',
    '09:lc71':  '“..” undoes the latest directory — textbook LIFO.',
    '09:lc227': '* and / bind to the previous term now; + and − defer as signed pushes.',
    '10:lc78':  'Include/exclude decision per element — the subset tree.',
    '10:lc46':  'Choose each unused element per slot (swap or used[] array).',
    '10:lc17':  'Cartesian product via one recursion depth per digit.',
    '10:lc39':  'Reuse allowed → stay on the same index after choosing it.',
    '10:lc79':  'Grid DFS with mark-and-unmark of the visited cell.',
    '10:lc131': 'Cut at every palindromic prefix, recurse on the remainder.',
    '10:lc51':  'Column/diagonal sets prune before each queen is placed.',
    '10:lc77':  'The start index forcing ascending picks = the sets-not-sequences switch.',
    '10:lc90':  'Sort + skip the same value at the same level (i > start).',
    '10:lc40':  'Combination Sum with i+1 (single use) plus the level-dedup line.',
    '10:lc93':  'Four segments of length 1–3; validation is the whole game.',
    '10:lc37':  'Choose/recurse/erase with a boolean threading “solved” up the stack.',
    '11:lc104': 'Depth = 1 + max of children — structural recursion.',
    '11:lc226': 'Swap the children at every node.',
    '11:lc100': 'Compare both trees node-by-node in lockstep.',
    '11:lc543': 'Diameter through a node = left depth + right depth; track a global max.',
    '11:lc102': 'BFS with a per-level size snapshot.',
    '11:lc98':  'Pass down (min,max) bounds — parent-child checks are not enough.',
    '11:lc235': 'BST order: the LCA is where p and q split.',
    '11:lc230': 'In-order traversal visits a BST in sorted order; stop at k.',
    '11:lc297': 'Preorder with null markers round-trips the exact shape.',
    '11:lc101': 'Recurse on pairs with crossed children: outer-outer, inner-inner.',
    '11:lc110': 'One post-order pass; −1 smuggles “unbalanced” up the stack.',
    '11:lc572': 'Outer walk picks the anchor, inner Same-Tree checks it.',
    '11:lc199': 'Level order keeping each level’s last node.',
    '11:lc105': 'Preorder hands out roots in order; inorder splits the spans.',
    '11:lc236': 'Post-order reports: the node where both sides answer is the LCA.',
    '11:lc124': 'Arch (both sides, record) vs segment (one side, return up).',
    '12:lc703': 'Size-k min-heap: the root IS the kth largest.',
    '12:lc1046':'Max-heap: repeatedly smash the two heaviest stones.',
    '12:lc973': 'Size-k max-heap by distance keeps the k closest points.',
    '12:lc347': 'Count map + size-k min-heap (compare with page 01’s buckets).',
    '12:lc621': 'Most-frequent-first greedy with a cooldown queue.',
    '12:lc23':  'A heap of the k list heads; pop-push until all lists drain.',
    '12:lc295': 'Two heaps split the stream; the median lives at their tops.',
    '12:lc767': 'Most-plentiful-first with a one-slot cooldown (Task Scheduler, no idles).',
    '12:lc355': 'A news feed IS Merge k Sorted Lists, read from the tails.',
    '12:lc373': 'Heap frontier over the implicit sorted pair grid — touch only O(k) cells.',
    '12:lc502': 'Sorted unlock lane (capital) feeding a max-heap of wants (profit).',
    '13:lc14':  'Vertical scan = walking a single trie path.',
    '13:lc208': 'The node-per-character structure itself.',
    '13:lc648': 'Walk each word; stop at the first root flag you meet.',
    '13:lc211': 'Trie DFS that branches on “.” wildcards.',
    '13:lc677': 'Store running prefix sums on every node during insert.',
    '13:lc1268':'Trie walk carrying the 3 lexicographically-first completions per node.',
    '13:lc212': 'One trie for all words; DFS the grid against it, pruning dead branches.',
    '13:lc720': '“Every prefix is a word” = every node on the trie path is flagged.',
    '13:lc421': 'A 32-bit number is a binary string — trie + opposite-bit greedy.',
    '13:lc1032':'Reverse the words: stream suffixes become trie prefixes.',
    '14:lc125': 'Two pointers from both ends (page 02’s pattern on strings).',
    '14:lc459': 'If s occurs inside (s+s) minus its end characters, s is a repeated unit.',
    '14:lc443': 'Read/write pointers compress character runs in place.',
    '14:lc5':   'Expand around each of the 2n−1 palindrome centers.',
    '14:lc647': 'Same center expansion, counting every palindrome hit.',
    '14:lc28':  'KMP’s failure function skips re-matching known prefixes.',
    '14:lc13':  'One rule: a symbol smaller than its right neighbor is subtractive.',
    '14:lc8':   'Spec discipline: spaces, one sign, digits, clamp inside the loop.',
    '14:lc38':  'Run-length encode the previous term, n−1 times.',
    '14:lc151': 'Carve words scanning backwards (or double-reversal in place).',
    '14:lc68':  'Greedy fill; spaces via div/mod with the remainder leftmost.',
    '15:lc733': 'Repaint from the seed — the hello-world of graph traversal.',
    '15:lc200': 'Each DFS flood consumes one island; count the launches.',
    '15:lc695': 'A flood fill that returns the size of its region.',
    '15:lc994': 'Multi-source BFS: every rotten cell starts at distance 0.',
    '15:lc542': 'Multi-source BFS from all zeros gives every distance at once.',
    '15:lc133': 'Traverse with an old→new map to clone as you go.',
    '15:lc417': 'Reverse thinking: search inward from both oceans.',
    '15:lc1091':'Unweighted shortest path = plain BFS, eight directions.',
    '15:lc463': 'No traversal: 4 per cell, −2 per shared edge, counted once.',
    '15:lc130': 'Solve the complement: flood from the border, flip the unmarked.',
    '15:lc909': 'BFS on square numbers; the 2D board is just a lookup table.',
    '15:lc127': 'Words are nodes, one-letter edits are edges — BFS the ladder.',
    '16:lc547': 'Union-find (or DFS) over the adjacency matrix counts components.',
    '16:lc207': 'A cycle in the prerequisite digraph = impossible; Kahn’s in-degrees.',
    '16:lc210': 'The topological order IS the answer.',
    '16:lc684': 'The first edge whose endpoints already share a root closes the cycle.',
    '16:lc721': 'Union the emails; the components are the people.',
    '16:lc785': 'Two-color with BFS; any odd cycle breaks bipartiteness.',
    '16:lc269': 'Extract edges from adjacent word pairs, then topo-sort the letters.',
    '16:lc802': 'Three-color DFS: gray finds cycles, black memoizes safety.',
    '16:lc310': 'Peel leaves inward — Kahn’s algorithm converging on the tree’s center.',
    '16:lc1319':'Union-find counts components; redundant edges are the movable cables.',
    '16:lc332': 'Eulerian path via Hierholzer: post-order append, dead ends sink last.',
    '17:lc1091':'Unweighted grid → BFS; DP fails because moves go all 8 ways (cycles).',
    '17:lc743': 'Classic Dijkstra with a lazy-deletion heap.',
    '17:lc787': 'Edge-count cap → Bellman-Ford, whose rounds mean “≤ k+1 edges”.',
    '17:lc1584':'Not shortest path — connect everything cheaply: Kruskal’s MST.',
    '17:lc1631':'Minimize the max edge → Dijkstra variant or binary search + BFS.',
    '17:lc778': 'Same minimize-the-max family, on rising water.',
    '17:lc1514':'Dijkstra re-aimed: maximize a product with a max-heap.',
    '17:lc399': 'Division facts = weighted edges; answers = path products.',
    '17:lc1976':'Dijkstra + ways[]: strictly-better resets, ties accumulate.',
    '18:lc70':  'f(n) = f(n−1) + f(n−2): memo → table → two variables.',
    '18:lc746': 'The same recurrence with step costs; finish from either last step.',
    '18:lc198': 'Rob-or-skip choice: dp[i] = max(dp[i−1], dp[i−2] + v).',
    '18:lc322': 'Unbounded min-coins: try every coin from every amount.',
    '18:lc139': 'dp[i]: can s[0..i) be segmented? Try every word ending at i.',
    '18:lc300': 'LIS: O(n²) table, then patience piles + binary search for O(n log n).',
    '18:lc152': 'Track max AND min products — a negative flips them.',
    '18:lc213': 'The circle constraint = two linear house-robber runs.',
    '18:lc53':  'Kadane: best sum ENDING here — extend or restart.',
    '18:lc91':  'Climbing stairs with validity gates; the zeros are the exam.',
    '18:lc279': 'Coin Change with coins {1, 4, 9, 16, …}.',
    '18:lc740': 'Bucket by value, then House Robber along the value axis.',
    '19:lc62':  'paths(r,c) = up + left; a combinatorics shortcut exists too.',
    '19:lc64':  'Grid DP works because moves only go right/down — the grid is a DAG.',
    '19:lc1143':'The 2D subsequence table: match → diag+1, else max(up, left).',
    '19:lc72':  'Three edit operations = three table neighbors; LCS’s harder sibling.',
    '19:lc416': 'Subset-sum knapsack: can some subset hit total/2?',
    '19:lc518': 'Count combinations: coins outer, amounts inner — loop order matters.',
    '19:lc97':  'dp[i][j]: can prefixes of s1 and s2 interleave into s3’s prefix?',
    '19:lc516': 'LPS = LCS(s, reverse(s)), or interval DP straight on the string.',
    '19:lc63':  'Same recurrence — obstacles are just states pinned to zero.',
    '19:lc221': 'Side ending at each bottom-right corner: 1 + min of three supports.',
    '19:lc494': 'One line of algebra: P = (total+target)/2 → count subsets.',
    '19:lc115': 'The LCS table counting ways instead of maximizing.',
    '20:lc122': 'Hold/cash two-state machine.',
    '20:lc309': 'Add a cooldown state — a three-state machine.',
    '20:lc337': 'Tree DP: each node returns (robbed, skipped).',
    '20:lc312': 'Interval DP: choose the LAST balloon popped in each range.',
    '20:lc877': 'Game DP on the score difference; the current player maximizes.',
    '20:lc698': 'Bitmask over chosen elements, pruned bucket by bucket.',
    '20:lc188': 'k transactions → a 2k-state machine over (day, txn, holding).',
    '20:lc1049':'Smashing = signing: minimize |sum(A) − sum(B)| via subset sum.',
    '20:lc329': 'Strict increase kills cycles — the grid is a DAG, memo DFS is the DP.',
    '20:lc10':  '“x*” is the unit: delete it (j−2) or expand one copy (i−1, same j).',
    '21:lc55':  'Track the furthest reach; one scan decides.',
    '21:lc763': 'Each letter’s last occurrence bounds its partition.',
    '21:lc56':  'Sort by start; overlapping intervals absorb into one.',
    '21:lc435': 'Sort by end; keep the earliest-ending compatible interval.',
    '21:lc253': 'Peak overlap count = rooms; min-heap of end times or a sweep line.',
    '21:lc134': 'Failure at i eliminates every start ≤ i; the net total decides feasibility.',
    '21:lc57':  'Sorted disjoint input → before/absorb/after in one pass.',
    '21:lc452': 'Interval scheduling inverted: shoot at the earliest end.',
    '21:lc45':  'BFS layers compressed to two ints: layer end, furthest reach.',
    '21:lc678': 'Carry the RANGE of possible open counts; “*” just widens it.',
    '21:lc846': 'The smallest remaining card is FORCED to lead a group (TreeMap).',
    '21:lc135': 'Split the two-sided constraint into two sweeps; max merges them.',
    '22:lc136': 'XOR cancels pairs; the survivor remains.',
    '22:lc338': 'bits(i) = bits(i&gt;&gt;1) + (i&amp;1) — DP on the bits themselves.',
    '22:lc268': 'XOR indices against values; the missing one survives.',
    '22:lc191': 'n &amp; (n−1) clears the lowest set bit — count the iterations.',
    '22:lc190': 'Peel bits off one end, push them onto the other.',
    '22:lc371': 'XOR = sum without carry, AND≪1 = carry; loop until the carry dies.',
    '22:lc137': 'Count bits mod 3 (or the two-register state machine).',
    '22:lc476': 'XOR with a same-length mask of 1s = flip only significant bits.',
    '22:lc260': 'XOR-all = a^b; split everyone on one differing bit, XOR each side.',
    '22:lc201': 'Only the endpoints’ common binary prefix survives a range AND.',
    '23:lc204': 'The sieve: mark multiples starting from each prime squared.',
    '23:lc50':  'Square-and-multiply halves the exponent every step.',
    '23:lc384': 'Fisher-Yates: swap each i with a uniform j ≤ i.',
    '23:lc1071':'The s1+s2 == s2+s1 test, then Euclid on the lengths.',
    '23:lc171': 'Bijective base-26 parsing: result = result·26 + digit.',
    '23:lc528': 'Prefix sums turn weights into ranges; binary-search the dart.',
    '23:lc189': 'Three reversals rotate in place; normalize with k %= n first.',
    '23:lc9':   'Reverse only half the digits — overflow becomes impossible.',
    '23:lc7':   'Check the overflow BEFORE the multiply (MAX/10 with digit 7/−8).',
    '23:lc43':  'Digit i × digit j lands at positions i+j and i+j+1.',
    '23:lc398': 'Reservoir sampling: keep match k with probability 1/k.',
    '23:lc149': 'Anchor a point; equal gcd-reduced slopes = same line.',
    '24:lc146': 'HashMap + doubly linked list = O(1) get/put in recency order.',
    '24:lc380': 'Array + index map; swap-with-last makes remove O(1).',
    '24:lc307': 'Fenwick tree: point update and prefix query, both O(log n).',
    '24:lc729': 'TreeMap neighbors: only the floor and ceiling bookings can conflict.',
    '24:lc362': 'Timestamp queue vs 300 circular buckets — the window-counting trade.',
    '24:lc981': 'Floor binary search over an append-only (hence sorted) version list.',
    '24:lc460': 'Frequency buckets of LinkedHashSets plus a minFreq pointer.',
    '24:lc706': 'Separate chaining from scratch: hash → bucket → chain walk.',
    '24:lc622': 'Ring buffer: head + size dodges the full/empty ambiguity.',
    '24:lc1396':'Open-session map + per-route running (sum, count) aggregates.',
    '24:lc715': 'Disjoint TreeMap intervals; every op is floor/ceiling neighbor surgery.',
    '26:p-drill-1-find-a-pair-summing-to-target-3-algorithms': 'Brute force vs HashMap vs sort + two pointers — memory and sortedness flip the verdict.',
    '26:p-drill-2-top-k-elements-4-algorithms': 'Sort vs heap vs quickselect vs buckets — n, k, and streaming decide.',
    '26:p-drill-3-count-the-connected-groups-3-algorithms': 'DFS vs BFS vs union-find — static counting vs dynamic merging.',
    '26:p-drill-4-cheapest-path-through-a-grid-4-algorithms': 'Grid DP vs BFS vs Dijkstra vs minimize-max — the movement rules decide (the screenshot problem).',
    '26:p-drill-5-how-many-meeting-rooms-4-algorithms': 'Heap vs sweep line vs difference array vs TreeMap — same counting, four costumes.',
    '26:p-drill-6-sum-of-a-range-many-times-4-structures': 'Recompute vs prefix vs Fenwick vs segment tree — the update/query mix decides.',
    '26:p-drill-7-best-contiguous-stretch-window-vs-prefix-m': 'Window vs prefix-map vs Kadane — negatives and the objective decide.',
}

PART2 = [
    ('28', '28-probabilistic-structures.html', 'Probabilistic structures'),
    ('29', '29-hashing-at-scale.html',         'Hashing at scale'),
    ('30', '30-storage-engines.html',          'Storage engines'),
    ('31', '31-caching-eviction.html',         'Caching and eviction'),
    ('32', '32-rate-limiting-scheduling.html', 'Rate limiting and scheduling'),
    ('33', '33-search-engines.html',           'Search engines'),
    ('34', '34-vector-search.html',            'Vector search'),
    ('35', '35-text-algorithms-production.html', 'Text algorithms in production'),
    ('36', '36-compression-encoding.html',     'Compression and encoding'),
    ('37', '37-graphs-at-scale.html',          'Graphs at scale'),
    ('38', '38-geospatial-indexing.html',      'Geospatial indexing'),
    ('39', '39-distributed-algorithms.html',   'Distributed algorithms'),
    ('40', '40-concurrent-structures.html',    'Concurrent data structures'),
    ('41', '41-memory-management.html',        'Memory management'),
    ('46', '46-query-execution.html',          'Query execution'),
    ('47', '47-stream-processing.html',        'Stream processing'),
    ('48', '48-scheduling-allocation.html',    'Scheduling and allocation'),
    ('49', '49-builds-dependencies.html',      'Builds and dependencies'),
    ('50', '50-security-algorithms.html',      'Security algorithms'),
    ('51', '51-collaborative-editing.html',    'Collaborative editing'),
    ('52', '52-connection-pools-backpressure.html', 'Connection pools and backpressure'),
    ('53', '53-retrieval-for-agents.html',     'Retrieval for AI agents'),
    ('54', '54-observability-math.html',       'Observability maths'),
]

HEAD = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>27 · Problem Map — DSA Interview Runbook</title>
<link rel="stylesheet" href="../assets/style.css">
<script src="../assets/app.js"></script>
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

<h1>The Problem Map</h1>
<p class="subtitle">Every worked problem on this site in one place, grouped by the idea that solves it.</p>

<div class="tldr">
  <div class="k">In one line</div>
  <p>A topic page teaches you a pattern. This page answers the opposite question: which problems does that pattern solve, and why?</p>
  <div class="facts">
    <div class="fact"><b>@@NPROB@@</b><span>interview problems</span></div>
    <div class="fact"><b>@@NDESIGN@@</b><span>system design questions</span></div>
    <div class="fact"><b>@@NPAGES@@</b><span>topic pages indexed</span></div>
  </div>
</div>

<ol class="steps">
  <li><strong>Find.</strong> Type in the box below to filter by problem name, LeetCode number or keyword.</li>
  <li><strong>Quiz yourself.</strong> Read a problem name, say out loud which idea solves it, then check the last column.</li>
  <li><strong>Open the solution.</strong> Each row links to the full worked answer on its topic page.</li>
</ol>

<h2 id="mock">Mock interview</h2>
<p>Practise under time pressure: get a random problem, solve it on paper or in your IDE before the timer runs out, then open the solution and record how it went.
The timer follows you onto the problem's page. Your history stays in this browser.</p>
<section id="mock-panel" class="mock-panel" aria-label="Mock interview"><p class="small muted">Loading…</p></section>

<div class="map-filter">
  <input id="map-q" type="search" placeholder="Filter problems, for example: window, 146, cache" aria-label="Filter problems">
  <span id="map-n" class="muted small"></span>
</div>
<style>
.map-filter { position: sticky; top: 8px; z-index: 5; display: flex; gap: 12px; align-items: center; flex-wrap: wrap;
  padding: 10px 12px; margin: 18px 0; border: 1px solid var(--line, #d0d7de); border-radius: 12px; background: var(--card, var(--bg, #fff)); }
.map-filter input { flex: 1 1 220px; min-width: 0; font: inherit; padding: 8px 12px; border-radius: 8px;
  border: 1px solid var(--line, #d0d7de); background: transparent; color: inherit; }
.map-hide { display: none !important; }
</style>
"""

TAIL = """
<div class="pager">
  <a class="prev" href="45-advanced-range-queries.html"><div class="dir">← Previous</div><div class="name">45 · Advanced range queries</div></a>
  <a class="next" href="28-probabilistic-structures.html"><div class="dir">Next →</div><div class="name">28 · Probabilistic Structures</div></a>
</div>

</div>
<script>
(function () {
  var q = document.getElementById('map-q'), n = document.getElementById('map-n');
  var secs = [].slice.call(document.querySelectorAll('section.map-sec'));
  function run() {
    var t = q.value.trim().toLowerCase(), shown = 0, total = 0;
    secs.forEach(function (sec) {
      var any = false;
      [].forEach.call(sec.querySelectorAll('tr[data-k]'), function (tr) {
        total++;
        var ok = !t || tr.getAttribute('data-k').indexOf(t) >= 0;
        tr.classList.toggle('map-hide', !ok);
        if (ok) { any = true; shown++; }
      });
      sec.classList.toggle('map-hide', !any);
    });
    n.textContent = t ? shown + ' of ' + total + ' shown' : total + ' problems';
  }
  q.addEventListener('input', run); run();
})();
</script>
</body>
</html>
"""

def clean(t):
    """House style: no em dashes in prose."""
    t = re.sub(r'\s*—\s*', ': ', t, count=1)
    return re.sub(r'\s*—\s*', ', ', t)

def scan(fname):
    try:
        src = open('pages/' + fname).read()
    except FileNotFoundError:
        return None
    rows = []
    for m in re.finditer(
            r'<details class="sol" id="([^"]+)">\s*<summary><span class="badge ([a-z0-9 ]+)">[^<]*</span>\s*(.*?)</summary>',
            src, re.S):
        aid, diff, raw = m.group(1), m.group(2).split()[0], m.group(3)
        title = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', raw)).strip()
        title = re.sub(r'\s*—\s*(?=LeetCode)', ' — ', title)
        rows.append((aid, diff, title))
    return rows

def esc(t):
    return t.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')

def main():
    out, missing, nprob, ndesign, npages = [], [], 0, 0, 0
    body = []
    toc = ' ·\n  '.join(f'<a href="#m-{n}">{n} {t}</a>' for n, _f, t in PAGES + PART2
                        if scan(_f))
    body.append(f'<p class="muted small" style="line-height:2">Jump to:\n  {toc}\n</p>\n')
    body.append('\n<h2 id="part1">Part 1 · Interview problems</h2>\n')
    for num, fname, title in PAGES:
        rows = scan(fname) or []
        if not rows:
            continue
        npages += 1
        body.append(f'\n<section class="map-sec">\n<h3 id="m-{num}"><a href="{fname}">{num} · {title}</a></h3>\n<div class="tablewrap">\n<table>')
        body.append('\n  <tr><th>Problem</th><th>LC</th><th>Level</th><th>Why this idea fits</th></tr>')
        for aid, diff, t in rows:
            lc = re.search(r'LeetCode (\d+)', t)
            disp = clean(re.sub(r'\s*—\s*LeetCode \d+.*$', '', t))
            cue = CUES.get(f'{num}:{aid}')
            if cue is None:
                cue = ''
                missing.append(f'{num}:{aid}')
            cue = clean(cue)
            known = diff in ('easy', 'medium', 'hard')
            lcn = lc.group(1) if lc else ''
            key = esc(f'{disp} {lcn} {diff} {re.sub("<[^>]+>", "", cue)} {num}'.lower())
            body.append(f'\n  <tr data-k="{key}"><td><a href="{fname}#{aid}">{disp}</a></td>'
                        f'<td>{lcn}</td>'
                        f'<td><span class="badge {diff if known else "medium"}">{diff if known else "drill"}</span></td>'
                        f'<td>{cue}</td></tr>')
            nprob += 1
        body.append('\n</table>\n</div>')
        body.append(f'\n<p class="small"><strong>In real systems:</strong> {clean(REAL[num])}.</p>\n</section>\n')

    body.append('\n<h2 id="part2">Part 2 · System design questions</h2>\n'
                '<p>These come from the production pages. There is no single right answer, so each one links to a worked discussion of the trade-offs.</p>\n')
    for num, fname, title in PART2:
        rows = scan(fname)
        if not rows:
            continue
        npages += 1
        body.append(f'\n<section class="map-sec">\n<h3 id="m-{num}"><a href="{fname}">{num} · {title}</a></h3>\n<div class="tablewrap">\n<table>')
        body.append('\n  <tr><th>Question</th><th>Kind</th><th>Level</th></tr>')
        for aid, diff, t in rows:
            parts = [x.strip() for x in t.rsplit('·', 1)]
            disp, kind = (parts[0], parts[1]) if len(parts) == 2 else (t, 'system design')
            lcm = re.search(r'\s*—\s*LeetCode (\d+).*$', disp)
            if lcm:  # a worked interview problem on a production page
                disp, kind = clean(disp[:lcm.start()]), f'interview problem (LC {lcm.group(1)})'
            known = diff in ('easy', 'medium', 'hard')
            key = esc(f'{disp} {kind} {diff} {title}'.lower())
            body.append(f'\n  <tr data-k="{key}"><td><a href="{fname}#{aid}">{disp}</a></td>'
                        f'<td>{kind}</td>'
                        f'<td><span class="badge {diff if known else "medium"}">{diff if known else "open"}</span></td></tr>')
            if lcm: nprob += 1
            else: ndesign += 1
        body.append('\n</table>\n</div>\n</section>\n')

    head = (HEAD.replace('@@NPROB@@', str(nprob)).replace('@@NDESIGN@@', str(ndesign))
                .replace('@@NPAGES@@', str(npages)))
    open('pages/27-problem-map.html', 'w').write(head + ''.join(body) + TAIL)
    print(f'wrote pages/27-problem-map.html: {nprob} problems, {ndesign} design questions, {npages} pages')
    if missing:
        print('MISSING CUES (add to tools/gen-map.py):')
        for k in missing:
            print(' ', k)

if __name__ == '__main__':
    main()
