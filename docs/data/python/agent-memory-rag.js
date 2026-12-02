IA.register({
  track: 'python',
  slug: 'agent-memory-rag',
  title: 'Agent memory & RAG',
  tagline: 'A model remembers <b>nothing</b> between calls: its only memory is what you put in the <b>context window</b>. Short-term memory is the conversation you re-send; when it grows too big you <b>compact</b> it (summarise, trim old tool results). Long-term memory lives outside: facts in a database and documents in a vector index, brought back by <b>retrieval</b> (RAG) or by giving the agent <b>memory tools</b>.',
  tldr: {
    problem: 'Agents that work in a demo degrade in production: long sessions overflow the context or quietly get worse as it fills, users are “forgotten” between sessions, RAG returns the wrong chunk because the question used a product code that embeddings don’t match, and the bill grows with every turn.',
    model: 'Three tiers. <b>Context window</b>: what the model sees on this call (system + tools + messages), limited and paid per token. <b>Short-term</b>: this conversation, kept in your store and re-sent, compacted when it nears a budget. <b>Long-term</b>: durable facts and documents, retrieved per turn (RAG: chunk → embed → store → search → inject) or on demand through memory tools.',
    hook: '“Why not just use a 1M-token context?” Cost and latency scale with input tokens on <b>every</b> turn, and quality drops when the relevant fact is buried among irrelevant ones. Retrieval puts the right 2k tokens in front of the model.',
    facts: [
      { v: '0', l: 'bytes of state kept by the model between API calls. Memory is whatever your code re-sends' },
      { v: '~4 chars', l: 'per token for English text, a rule of thumb for budgeting. Use the token-counting endpoint for exact numbers' },
      { v: '60', l: 'the usual <code>k</code> constant in Reciprocal Rank Fusion (<code>1/(k + rank)</code>), the simple way to merge keyword and vector results' }
    ]
  },
  intro: {
    what: 'Every call to the model starts from zero. To make an agent “remember”, you decide what goes into the <b>context window</b> each time: the system prompt, the tool definitions, recent messages, a summary of older ones, and facts or documents fetched from storage. <b>RAG</b> (retrieval-augmented generation) means: search your data for passages relevant to the question and include them, so the model answers from your data rather than from its training.',
    analogy: { icon: '🗂️', title: 'A desk, a notebook and a filing cabinet', text: 'The context window is your desk: only so much fits, and the more clutter, the harder it is to find things. The conversation is a notebook you keep open; when it gets thick you write a summary page and archive the rest. The filing cabinet (database, vector index) holds everything else; you pull out a folder only when the task needs it.' },
    widget: 'agent-memory-rag-intro',
    steps: [
      { t: 'Count what you send', d: 'System + tools + messages + retrieved text, every turn.', code: `n = client.messages.count_tokens(model="claude-sonnet-5-5", system=system,
                                 tools=tools, messages=messages).input_tokens` },
      { t: 'Compact when near a budget', d: 'Summarise old turns, drop or shorten old tool results, keep recent turns verbatim.' },
      { t: 'Chunk and embed documents', d: 'Split into ~200–800 token chunks with overlap; store text, metadata and an embedding.', code: `CREATE TABLE chunks (id bigserial PRIMARY KEY, doc_id text, body text,
                     embedding vector(1024));` },
      { t: 'Retrieve per question', d: 'Vector search (plus keyword search), take the top few, put them in the prompt with their source ids.', code: `SELECT body FROM chunks ORDER BY embedding <=> $1 LIMIT 5;` },
      { t: 'Or give the agent memory tools', d: '<code>remember(fact)</code> and <code>recall(query)</code> let the model decide when to read and write long-term memory.' }
    ],
    terms: [
      ['context window', 'The maximum tokens one request can hold (input + output). Everything the model “knows” about your session.'],
      ['compaction', 'Shrinking history: summarising older turns, clearing stale tool results, keeping recent turns.'],
      ['embedding', 'A vector representing meaning; similar texts get nearby vectors.'],
      ['chunk', 'A passage of a document stored and retrieved as one unit.'],
      ['hybrid search', 'Combining keyword (BM25/full-text) and vector search, then merging the rankings.'],
      ['memory tool', 'A tool the agent calls to store or fetch long-term facts, instead of you injecting them every turn.']
    ]
  },
  visual: {
    title: 'A context budget filling up, then compacted',
    caption: 'Press <b>Play</b> to run a long session. Each turn adds messages and tool results to the window. When the total crosses the <b>compaction threshold</b>, old turns are summarised and stale tool results cleared. Switch to <b>no compaction</b> to watch it hit the limit, or to <b>RAG</b> to fetch only the chunks the question needs.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'Compaction with a mocked summariser', code: `def tokens(text: str) -> int:
    return max(1, len(text) // 4)          # rough rule of thumb

TOPICS: list[str] = []                    # what the summary has covered so far
def fake_summarise(msgs) -> str:           # a real app calls a cheap model with a schema here
    TOPICS.extend(m["content"].split()[1].rstrip(":") for m in msgs
                  if m["role"] == "user" and not m["content"].startswith("[memory]"))
    return f"Summary so far; user asked about: {', '.join(TOPICS)}"

BUDGET, KEEP_RECENT = 300, 4
messages = []

def add(role, content):
    messages.append({"role": role, "content": content})
    total = sum(tokens(m["content"]) for m in messages)
    if total > BUDGET:
        old, recent = messages[:-KEEP_RECENT], messages[-KEEP_RECENT:]
        summary = {"role": "user", "content": "[memory] " + fake_summarise(old)}
        messages[:] = [summary] + recent
        after = sum(tokens(m["content"]) for m in messages)
        print(f"  compacted: {total} -> {after} tokens ({len(old)} messages folded into the summary)")

for topic in ["billing", "refunds", "shipping", "invoices", "returns", "vat"]:
    add("user", f"About {topic}: " + "details " * 30)
    add("assistant", f"Here is what I found about {topic}. " + "answer " * 25)
    print(f"after {topic:9} messages={len(messages):2} tokens={sum(tokens(m['content']) for m in messages)}")

print(messages[0]["content"])` },
      { label: 'Chunking + toy vector search', code: `import math, re
from collections import Counter

DOC = """Refunds are issued within 14 days of receiving the return.
Shipping to the EU takes 3-5 business days. Express shipping takes 1 day.
Invoices are emailed after payment. VAT is included for EU customers.
Order ids look like A123. Contact support for damaged items."""

def chunks(text, size=12, overlap=4):
    words = text.split()
    step = size - overlap
    return [" ".join(words[i:i + size]) for i in range(0, max(1, len(words) - overlap), step)]

def embed(text):                       # toy embedding: bag of words (a real one is a model call)
    return Counter(re.findall(r"[a-z0-9]+", text.lower()))

def cosine(a, b):
    dot = sum(a[t] * b[t] for t in a)
    return dot / (math.sqrt(sum(v * v for v in a.values())) * math.sqrt(sum(v * v for v in b.values())) or 1)

index = [(c, embed(c)) for c in chunks(DOC)]
print(f"{len(index)} chunks")
for q in ["how long does shipping to the EU take", "how many days until refunds are issued", "when do I get my money back"]:
    best = sorted(index, key=lambda x: cosine(embed(q), x[1]), reverse=True)[:2]
    print("\\nQ:", q)
    for c, e in best:
        print(f"  {cosine(embed(q), e):.2f}  {c}")` , note: 'Overlap keeps a sentence that straddles a boundary retrievable from at least one chunk. The last query shares no words with the docs and scores 0: a real embedding model would still match “money back” to refunds.' },
      { label: 'Hybrid search with RRF', code: `keyword = ["doc_sku_A17", "doc_returns", "doc_faq"]          # full-text ranking
vector  = ["doc_returns", "doc_refund_policy", "doc_sku_A17"] # embedding ranking

def rrf(*rankings, k=60):
    scores = {}
    for ranking in rankings:
        for rank, doc in enumerate(ranking, start=1):
            scores[doc] = scores.get(doc, 0) + 1 / (k + rank)
    return sorted(scores.items(), key=lambda x: -x[1])

for doc, s in rrf(keyword, vector):
    print(f"{s:.4f}  {doc}")`, note: 'Docs found by both lists rise to the top. Keyword search catches exact ids like <code>A17</code> that embeddings blur.' },
      { label: 'Memory as a tool (mock loop)', code: `import json

MEMORY: dict[str, list[str]] = {}            # per-user long-term store (a DB table in reality)

def remember(user, fact):
    MEMORY.setdefault(user, []).append(fact); return "saved"
def recall(user, query):
    hits = [f for f in MEMORY.get(user, []) if any(w in f.lower() for w in query.lower().split())]
    return json.dumps(hits or ["no memories match"])

# scripted model turns for two separate sessions
SESSION_1 = [{"name": "remember", "input": {"fact": "prefers invoices in German"}}]
SESSION_2 = [{"name": "recall", "input": {"query": "invoices language"}}]

for i, calls in enumerate([SESSION_1, SESSION_2], start=1):
    print(f"session {i} (fresh context window)")
    for c in calls:
        fn = {"remember": remember, "recall": recall}[c["name"]]
        print(f"  tool {c['name']}({c['input']}) -> {fn('u42', *c['input'].values())}")` }
    ]
  },
  gotchas: [
    { trap: 'Assuming the model remembers earlier calls', code: `client.messages.create(..., messages=[{"role": "user", "content": "And the second one?"}])`, why: 'Each request is independent. Without the earlier turns the model has no idea what “the second one” refers to.', fix: 'Store the conversation server-side (by session id) and send the relevant history each call; inject long-term facts explicitly.' },
    { trap: 'Filling the window because it fits', why: 'Bigger inputs cost more on every turn, add latency, and dilute attention: models are measurably worse at using a fact buried in a long, noisy context.', fix: 'Set a working budget well below the model limit, trim tool results to what matters, retrieve a few relevant chunks instead of whole documents, and compact early.' },
    { trap: 'Summaries that drop the details you need later', code: `summary = "User discussed an order issue."   # which order? what was promised?`, why: 'Lossy compaction erases ids, numbers, decisions and promises, and the agent later contradicts itself.', fix: 'Give the summariser a schema: open tasks, decisions, ids, numbers, user preferences. Keep the most recent turns verbatim, and keep the full transcript in storage for audit and re-reading.' },
    { trap: 'Chunks without overlap or metadata', why: 'An answer split across two chunks is never retrieved whole; a chunk with no title or source can’t be cited or filtered (tenant, version, language).', fix: 'Chunk on structure (headings, paragraphs) with some overlap, prepend the document title/section to each chunk, and store metadata columns for filtering.' },
    { trap: 'Vector search only', why: 'Embeddings are great at paraphrase and weak at exact tokens: SKUs, error codes, names. “Error E1042” may retrieve generic error docs.', fix: 'Hybrid: full-text (Postgres <code>tsvector</code> or BM25) plus vector, merged with RRF, optionally re-ranked. Filter by metadata before ranking.' },
    { trap: 'Cross-tenant memory leaks', code: `SELECT body FROM chunks ORDER BY embedding <=> $1 LIMIT 5;   -- no tenant filter`, why: 'Similarity search happily returns another customer’s document if it is the closest match. That is a data breach delivered by your own agent.', fix: 'Always filter by tenant (and permissions) in the query, enforce with row-level security, and test with a deliberately similar document from another tenant.' }
  ],
  scenarios: [
    { title: 'Long support chats fail after about an hour',
      symptom: 'Sessions with many tool calls start returning <code>400 prompt is too long</code>; shortly before, answers get vaguer and contradict earlier ones.',
      diagnose: `turn 48: input_tokens=171,204 (tool results: 132,880)
largest tool result: get_order_history -> 41,000 tokens of raw JSON`,
      cause: 'Every raw tool result stayed in the history forever, and one tool returned a full order history. Nothing measured or compacted the context.',
      fix: 'Trim tool output at the source (fields the model needs, paginate), clear old tool results once used, compact at ~60–70% of the budget with a structured summary, and alert on input tokens per turn.',
      fixCode: `def compact(messages, budget):
    if count_tokens(messages) < 0.7 * budget:
        return messages
    head, recent = messages[:-6], messages[-6:]
    summary = summarise(head, schema=["open_tasks", "decisions", "ids", "user_prefs"])
    return [{"role": "user", "content": f"<summary>{summary}</summary>"}] + recent` },
    { title: 'RAG answers with the wrong product’s manual',
      symptom: 'Questions about model “X200” get answers from the “X2000” manual.',
      diagnose: `SELECT doc_id, 1 - (embedding <=> $q) AS sim FROM chunks ORDER BY embedding <=> $q LIMIT 3;
 x2000-manual | 0.83
 x2000-manual | 0.82
 x200-manual  | 0.81`,
      cause: 'Pure vector search: the two manuals are almost identical in wording, and embeddings don’t treat “X200” vs “X2000” as decisive.',
      fix: 'Extract the product id from the question and filter (<code>WHERE product = \'X200\'</code>), add full-text search with RRF so exact model numbers count, and show sources so users can spot mismatches. See <a href="../sql/pgvector-similarity-search.html">pgvector similarity search</a>.' },
    { title: 'The agent “forgets” user preferences across sessions',
      symptom: 'A user tells the assistant every week that they want invoices in German.',
      cause: 'Only the conversation was stored, per session. Nothing was promoted to long-term memory.',
      fix: 'Add memory tools (<code>remember</code>, <code>recall</code>) scoped to the user, or extract preferences at session end into a profile table that is injected into the system prompt. Let users view and delete what is stored.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A compactor keeps the last 2 messages and summarises the rest when over budget. What does this print?', code: `def tok(m):
    return len(m) // 4

BUDGET = 10
msgs = []
for text in ["a" * 16, "b" * 12, "c" * 8, "d" * 8]:
    msgs.append(text)
    if sum(tok(m) for m in msgs) > BUDGET:
        old, recent = msgs[:-2], msgs[-2:]
        msgs = [f"S{len(old)}"] + recent

print(msgs)
print(sum(tok(m) for m in msgs))`, options: ['[\'S2\', \'cccccccc\', \'dddddddd\']<br>4', '[\'S1\', \'bbbbbbbbbbbb\', \'cccccccc\', \'dddddddd\']<br>7', '[\'S1\', \'cccccccc\', \'dddddddd\']<br>4', '[\'S2\', \'dddddddd\']<br>2'], answer: 0, run: true, expect: "['S2', 'cccccccc', 'dddddddd']\n4", explain: 'Token counts are 4, 3, 2, 2. Running totals: 4, 7, 9, then 11 &gt; 10 on “d”. Compaction keeps the last two (c, d) and replaces the two older ones with <code>S2</code>, whose <code>len // 4</code> is 0. Real summaries cost tokens too: budget for them.' },
    { kind: 'predict', q: 'Chunking with overlap. What does this print?', code: `words = "w0 w1 w2 w3 w4 w5 w6 w7 w8 w9".split()
size, overlap = 4, 1
step = size - overlap
chunks = [words[i:i + size] for i in range(0, len(words) - overlap, step)]
print(len(chunks))
print([c[0] + "-" + c[-1] for c in chunks])`, options: ['3<br>[\'w0-w3\', \'w3-w6\', \'w6-w9\']', '4<br>[\'w0-w3\', \'w3-w6\', \'w6-w9\', \'w9-w9\']', '3<br>[\'w0-w3\', \'w4-w7\', \'w8-w9\']', '2<br>[\'w0-w3\', \'w4-w7\']'], answer: 0, run: true, expect: "3\n['w0-w3', 'w3-w6', 'w6-w9']", explain: 'Step = 3, starts at 0, 3, 6 (range stops before 9). Each chunk shares one word with the next. Stopping at <code>len - overlap</code> avoids a final chunk that is pure overlap.' },
    { kind: 'predict', q: 'Reciprocal Rank Fusion of keyword and vector results. What does this print?', code: `kw  = ["A", "B", "C"]
vec = ["C", "A", "D"]
scores = {}
for ranking in (kw, vec):
    for rank, d in enumerate(ranking, 1):
        scores[d] = scores.get(d, 0) + 1 / (60 + rank)
print([d for d, _ in sorted(scores.items(), key=lambda x: -x[1])])`, options: ['[\'A\', \'C\', \'B\', \'D\']', '[\'C\', \'A\', \'B\', \'D\']', '[\'A\', \'B\', \'C\', \'D\']', '[\'A\', \'C\', \'D\', \'B\']'], answer: 0, run: true, expect: "['A', 'C', 'B', 'D']", explain: 'A: 1/61 + 1/62; C: 1/63 + 1/61; both appear twice and A has the better second rank. B (1/62) beats D (1/63). Documents found by both retrievers float up.' },
    { kind: 'concept', q: 'Why not simply send the entire knowledge base in a large context window?', options: ['The API forbids it', 'Cost and latency grow with input tokens on every call, and quality drops when the relevant fact is surrounded by irrelevant text', 'Models ignore system prompts above 10k tokens', 'Embeddings would be needed anyway'], answer: 1, explain: 'Long context is useful, but paying for and diluting with millions of irrelevant tokens every turn is worse than retrieving the few relevant passages.' },
    { kind: 'concept', q: 'Which kind of query most benefits from adding keyword search to vector search?', options: ['“How do I get my money back?”', '“Error E1042 on firmware 3.2.1”', '“Is shipping fast?”', '“Tell me about returns”'], answer: 1, explain: 'Exact identifiers and codes are where lexical search shines; paraphrased questions are where embeddings shine. Hybrid covers both.' },
    { kind: 'concept', q: 'What is the advantage of memory as a <b>tool</b> over always injecting memories?', options: ['It is always cheaper', 'The model decides when to save and look up facts, so only relevant memories enter the context, and it can store new facts mid-conversation', 'It avoids needing a database', 'It makes the model stateful'], answer: 1, explain: 'On-demand recall keeps the context lean and lets the agent write memories. The trade-off: it may forget to look, so critical facts (permissions, profile) are still injected.' }
  ],
  interview: [
    { lvl: 'core', q: 'Explain the tiers of agent memory.', a: '<ul><li><b>Context window</b>: what this request contains.</li><li><b>Short-term</b>: the current conversation, stored by you and re-sent, compacted as it grows.</li><li><b>Long-term</b>: user profiles, facts, past sessions and documents in databases / vector stores, retrieved by RAG or memory tools.</li></ul><p>The model itself is stateless.</p>' },
    { lvl: 'core', q: 'Walk through a RAG pipeline.', a: '<p><b>Ingest</b>: parse → clean → chunk (structure-aware, overlap) → embed → store with metadata (pgvector, a vector DB). <b>Query</b>: (optionally rewrite the query) → embed → filter by metadata/tenant → vector + keyword search → merge (RRF) → re-rank → put top-k chunks with source ids in the prompt → answer with citations. Evaluate retrieval (recall@k) separately from generation. See <a href="../../cb-ml/p2-rag.html">RAG in the ML track</a>.</p>' },
    { lvl: 'core', q: 'How do you choose chunk size?', a: '<p>Small chunks are precise but lose context; big ones carry noise and cost tokens. Start around 200–800 tokens with 10–20% overlap, split on headings/paragraphs, prepend the title/section path, and tune with a retrieval eval on real questions.</p>' },
    { lvl: 'core', q: 'How do you keep a long conversation within budget?', a: '<ul><li>Measure tokens per turn.</li><li>Trim tool results at the source and clear old ones after use.</li><li>Compact at a threshold: structured summary of older turns + recent turns verbatim.</li><li>Move durable facts to long-term memory.</li><li>Use prompt caching for the stable prefix so re-sending is cheaper.</li></ul>' },
    { lvl: 'deep', q: 'Why does hybrid search work better than either alone?', a: '<p>Lexical search (BM25 / Postgres full-text) excels at rare exact tokens: ids, codes, names. Dense vectors excel at paraphrase and semantic similarity. Their failures are different, so fusing rankings (RRF: <code>Σ 1/(60 + rank)</code>, which needs no score calibration) improves recall. A cross-encoder re-ranker on the merged top-50 improves precision further.</p>' },
    { lvl: 'deep', q: 'How would you store embeddings in Postgres?', a: '<p>pgvector: a <code>vector(n)</code> column, an HNSW index (<code>USING hnsw (embedding vector_cosine_ops)</code>), query with <code>ORDER BY embedding &lt;=&gt; $1 LIMIT k</code>. Filter by tenant with RLS; with selective filters, check that the approximate index still returns enough rows (iterative scans in pgvector 0.8+). Keep source text and metadata in the same row. See <a href="../sql/pgvector-similarity-search.html">pgvector similarity search</a>.</p>' },
    { lvl: 'deep', q: 'What can go wrong with summarisation-based memory?', a: '<p>Lost details (ids, numbers, promises), summary drift over repeated compactions, injected instructions surviving into summaries, and extra latency/cost. Mitigate with a structured schema, keeping recent turns raw, storing the full transcript for re-retrieval, and evaluating answers after compaction.</p>' },
    { lvl: 'deep', q: 'What does long-term memory need beyond storage?', a: '<p>Scope (per user/tenant), provenance (where a fact came from), recency and conflict handling (newer preference wins), deletion and user visibility (privacy/GDPR), and protection against poisoned memories: anything the agent saves may have been injected by a document it read.</p>' },
    { lvl: 'core', q: 'How do you evaluate a RAG system?', a: '<p>Separately: <b>retrieval</b> (does top-k contain the passage needed? recall@k, MRR on a labelled question set) and <b>generation</b> (faithfulness to retrieved text, answer correctness, citation accuracy, often with an LLM judge plus spot checks). Track both in CI as you change chunking, embeddings or prompts.</p>' }
  ],
  code: [
    { title: 'Hybrid retrieval in Postgres (pgvector + full-text, RRF)', lang: 'sql', code: `WITH q AS (SELECT $1::vector AS emb, websearch_to_tsquery('english', $2) AS ts),
vec AS (
  SELECT id, row_number() OVER (ORDER BY c.embedding <=> q.emb) AS r
  FROM chunks c, q
  WHERE c.tenant_id = $3
  ORDER BY c.embedding <=> q.emb LIMIT 50),
kw AS (
  SELECT id, row_number() OVER (ORDER BY ts_rank_cd(c.tsv, q.ts) DESC) AS r
  FROM chunks c, q
  WHERE c.tenant_id = $3 AND c.tsv @@ q.ts
  ORDER BY ts_rank_cd(c.tsv, q.ts) DESC LIMIT 50)
SELECT c.id, c.doc_title, c.body,
       COALESCE(1.0 / (60 + vec.r), 0) + COALESCE(1.0 / (60 + kw.r), 0) AS score
FROM chunks c
LEFT JOIN vec USING (id) LEFT JOIN kw USING (id)
WHERE vec.id IS NOT NULL OR kw.id IS NOT NULL
ORDER BY score DESC LIMIT 8;`, note: 'Tenant filter in both branches; RRF needs only ranks, no score normalisation.' },
    { title: 'RAG + memory tools in the agent loop', lang: 'python', code: `TOOLS = [
  {"name": "search_docs", "description": "Search the product docs. Returns passages with source ids.",
   "input_schema": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}},
  {"name": "remember", "description": "Save a durable fact about the user (preferences, ids).",
   "input_schema": {"type": "object", "properties": {"fact": {"type": "string"}}, "required": ["fact"]}},
  {"name": "recall", "description": "Look up saved facts about the user.",
   "input_schema": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}},
]

async def search_docs(ctx, query: str) -> str:
    emb = await embed(query)
    rows = await ctx.db.fetch(HYBRID_SQL, emb, query, ctx.tenant_id)
    return "\\n\\n".join(f"[{r['id']}] {r['doc_title']}\\n{r['body']}" for r in rows)

async def handle_turn(ctx, session, user_msg):
    session.messages.append({"role": "user", "content": user_msg})
    session.messages = await compact_if_needed(session.messages, budget=60_000)
    profile = await ctx.db.fetchval("SELECT summary FROM user_profile WHERE user_id=$1", ctx.user_id)
    system = f"You are a support agent. Cite sources as [id].\\n<user_profile>{profile}</user_profile>"
    return await agent_loop(system, TOOLS, session.messages, ctx)`, note: 'Profile facts are injected; documents and memories are fetched on demand through tools.' }
  ]
});
