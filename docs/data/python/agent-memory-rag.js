IA.register({
  track: 'python',
  slug: 'agent-memory-rag',
  title: 'Agent memory & RAG',
  tagline: 'A model remembers <b>nothing</b> between calls. Its only memory is what you put in the <b>context window</b>. Short-term memory is the conversation you re-send. When it grows too big, you <b>compact</b> it: summarize old turns and trim old tool results. Long-term memory lives outside the model, as facts in a database and documents in a vector index. You bring it back with <b>retrieval-augmented generation</b> (RAG) or by giving the agent <b>memory tools</b>.',
  tldr: {
    problem: 'Demo agents get worse in production.<ul><li>Long sessions overflow the context, or answers degrade as it fills.</li><li>Users are “forgotten” between sessions.</li><li>RAG returns the wrong chunk because the question used a product code that embeddings don’t match.</li><li>The bill grows with every turn.</li></ul>',
    model: 'Memory has three tiers.<ul><li><b>Context window</b>: what the model sees on this call (system prompt, tools, messages). It is limited, and you pay per token.</li><li><b>Short-term</b>: this conversation. You keep it in your store, re-send it, and compact it when it nears a budget.</li><li><b>Long-term</b>: durable facts and documents. You retrieve them each turn with RAG (chunk, embed, store, search, inject), or the agent fetches them on demand through memory tools.</li></ul>',
    hook: '“Why not use a 1M-token context?” Because of three trade-offs. You pay for every input token on <b>every</b> turn. Latency grows with input size. And recall drops in long contexts: the model is worse at finding a fact buried among irrelevant ones. Retrieval puts the right ~2k tokens in front of the model instead.',
    facts: [
      { v: '0', l: 'bytes of state kept by the model between API calls. Memory is whatever your code re-sends' },
      { v: '~4 chars', l: 'per token for English text, a rule of thumb for budgeting. Use the token-counting endpoint for exact numbers' },
      { v: '60', l: 'the usual <code>k</code> constant in Reciprocal Rank Fusion (RRF), <code>1/(k + rank)</code>. RRF is a simple way to merge keyword and vector results' }
    ]
  },
  intro: {
    what: 'Every call to the model starts from zero. To make an agent “remember”, you decide what goes into the <b>context window</b> each time. That includes the system prompt, the tool definitions, recent messages, a summary of older ones, and facts or documents fetched from storage. <b>RAG</b> (retrieval-augmented generation) means you search your data for passages relevant to the question and include them in the prompt. The model then answers from your data, not its training. How to assemble, order and limit the whole context is on <a href="../agents/agent-context-engineering.html">Context engineering</a>.',
    analogy: { icon: '🗂️', title: 'A desk, a notebook and a filing cabinet', text: 'The context window is your desk. Only so much fits, and the more clutter, the harder it is to find things. The conversation is a notebook you keep open. When it gets thick, you write a summary page and archive the rest. The filing cabinet (database, vector index) holds everything else. You pull out a folder only when the task needs it.' },
    widget: 'agent-memory-rag-intro',
    steps: [
      { t: 'Count what you send', d: 'Every turn you send the system prompt, tools, messages and retrieved text. Count all of it.', code: `n = client.messages.count_tokens(model="claude-sonnet-5-5", system=system,  # model IDs change over time
                                 tools=tools, messages=messages).input_tokens` },
      { t: 'Compact when near a budget', d: 'Summarize old turns. Drop or shorten old tool results. Keep recent turns word for word.' },
      { t: 'Chunk and embed documents', d: 'Split documents into chunks of ~200–800 tokens, with some overlap. Store the text, metadata and an embedding for each chunk.', code: `CREATE TABLE chunks (id bigserial PRIMARY KEY, doc_id text, body text,
                     embedding vector(1024));` },
      { t: 'Retrieve per question', d: 'Run a vector search, plus a keyword search. Take the top few chunks and put them in the prompt with their source ids.', code: `SELECT body FROM chunks ORDER BY embedding <=> $1 LIMIT 5;` },
      { t: 'Or give the agent memory tools', d: 'With <code>remember(fact)</code> and <code>recall(query)</code>, the model decides when to read and write long-term memory.' }
    ],
    terms: [
      ['context window', 'The maximum number of tokens one request can hold (input + output). It is everything the model “knows” about your session.'],
      ['compaction', 'Shrinking the history: summarizing older turns, clearing stale tool results, keeping recent turns.'],
      ['embedding', 'A vector of numbers that represents a text’s meaning. Similar texts get nearby vectors.'],
      ['chunk', 'A passage of a document that is stored and retrieved as one unit.'],
      ['hybrid search', 'Running keyword search (BM25 or full-text) and vector search, then merging the two rankings. BM25 is a classic keyword-ranking formula.'],
      ['memory tool', 'A tool the agent calls to store or fetch long-term facts. You no longer inject those facts every turn.']
    ]
  },
  visual: {
    title: 'A context budget filling up, then compacted',
    caption: 'Press <b>Play</b> to run a long session. The example uses a 200k-token window; many current models have 1M, but the principle is the same. Each turn adds messages and tool results to the window. When the total crosses the <b>compaction threshold</b>, old turns are summarized and stale tool results are cleared. Switch to <b>no compaction</b> to watch it hit the limit. Switch to <b>RAG</b> to fetch only the chunks the question needs.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'Compaction with a mocked summarizer', code: `def tokens(text: str) -> int:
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
      { label: 'Chunking and a toy vector search', code: `import math, re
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
        print(f"  {cosine(embed(q), e):.2f}  {c}")` , note: 'Overlap means a short passage that crosses a chunk boundary still appears whole in at least one chunk, if the overlap is at least as long as the passage. The last query shares no words with the docs, so it scores 0. A real embedding model would still match “money back” to refunds.' },
      { label: 'Hybrid search with RRF', code: `keyword = ["doc_sku_A17", "doc_returns", "doc_faq"]          # full-text ranking
vector  = ["doc_returns", "doc_refund_policy", "doc_sku_A17"] # embedding ranking

def rrf(*rankings, k=60):
    scores = {}
    for ranking in rankings:
        for rank, doc in enumerate(ranking, start=1):
            scores[doc] = scores.get(doc, 0) + 1 / (k + rank)
    return sorted(scores.items(), key=lambda x: -x[1])

for doc, s in rrf(keyword, vector):
    print(f"{s:.4f}  {doc}")`, note: 'Docs found by both lists rise to the top. Keyword search catches exact ids like <code>A17</code>, which embeddings blur.' },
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
    { trap: 'Assuming the model remembers earlier calls', code: `client.messages.create(..., messages=[{"role": "user", "content": "And the second one?"}])`, why: 'Each request is independent. Without the earlier turns, the model cannot know what “the second one” refers to.', fix: 'Store the conversation on your server, keyed by session id. Send the relevant history with each call. Inject long-term facts explicitly.' },
    { trap: 'Filling the window because it fits', why: 'Bigger inputs cost more on every turn and add latency. They also dilute attention: models are measurably worse at using a fact buried in a long, noisy context.', fix: '<ul><li>Set a working budget well below the model’s limit.</li><li>Trim tool results to what matters.</li><li>Retrieve a few relevant chunks instead of whole documents.</li><li>Compact early.</li></ul>' },
    { trap: 'Summaries that drop the details you need later', code: `summary = "User discussed an order issue."   # which order? what was promised?`, why: 'A lossy summary erases ids, numbers, decisions and promises. Later, the agent contradicts what it said earlier.', fix: '<ul><li>Give the summarizer a schema: open tasks, decisions, ids, numbers, user preferences.</li><li>Keep the most recent turns word for word.</li><li>Keep the full transcript in storage for audits and re-reading.</li></ul>' },
    { trap: 'Chunks without overlap or metadata', why: 'If an answer is split across two chunks, retrieval never returns it whole. A chunk with no title or source can’t be cited. It also can’t be filtered by tenant, version or language.', fix: '<ul><li>Chunk on structure (headings, paragraphs), with some overlap.</li><li>Prepend the document title and section to each chunk.</li><li>Store metadata columns for filtering.</li></ul>' },
    { trap: 'Vector search only', why: 'Embeddings handle paraphrase well but match exact tokens poorly: stock-keeping units (SKUs), error codes, names. A query for “Error E1042” may retrieve generic error docs.', fix: 'Use hybrid search: full-text search (Postgres <code>tsvector</code> or BM25) plus vector search, merged with RRF. Optionally re-rank the merged list. Filter by metadata before ranking.' },
    { trap: 'Cross-tenant memory leaks', code: `SELECT body FROM chunks ORDER BY embedding <=> $1 LIMIT 5;   -- no tenant filter`, why: 'Similarity search returns another customer’s document if it is the closest match. Your own agent then delivers a data breach.', fix: '<ul><li>Always filter by tenant (and permissions) in the query.</li><li>Enforce it with row-level security (RLS).</li><li>Test with a deliberately similar document from another tenant.</li></ul>' }
  ],
  scenarios: [
    { title: 'Long support chats fail after about an hour',
      symptom: 'Sessions with many tool calls start failing with <code>400 prompt is too long</code>. Shortly before that, answers get vaguer and contradict earlier ones.',
      diagnose: `turn 48: input_tokens=171,204 (tool results: 132,880)
largest tool result: get_order_history -> 41,000 tokens of raw JSON`,
      cause: 'Every raw tool result stayed in the history forever. One tool returned a full order history. Nothing measured or compacted the context.',
      fix: '<ul><li>Trim tool output at the source: return only the fields the model needs, and paginate.</li><li>Clear old tool results once they have been used.</li><li>Compact at ~60–70% of the budget with a structured summary.</li><li>Alert on input tokens per turn.</li></ul>',
      fixCode: `def compact(messages, budget):
    # cut at a user question (plain text), so a tool_use keeps its tool_result
    asked = [i for i, m in enumerate(messages[:-5]) if m["role"] == "user" and isinstance(m["content"], str)]
    if count_tokens(messages) < 0.7 * budget or len(asked) < 2:
        return messages
    head, recent = messages[:asked[-1]], messages[asked[-1]:]
    recent = without_thinking(recent)   # Claude 5.5 and later tie these blocks to the full history
    summary = summarise(head, schema=["open_tasks", "decisions", "ids", "user_prefs"])
    return [{"role": "user", "content": f"<summary>{summary}</summary>"}] + recent` },
    { title: 'RAG answers with the wrong product’s manual',
      symptom: 'Questions about model “X200” get answers from the “X2000” manual.',
      diagnose: `SELECT doc_id, 1 - (embedding <=> $q) AS sim FROM chunks ORDER BY embedding <=> $q LIMIT 3;
 x2000-manual | 0.83
 x2000-manual | 0.82
 x200-manual  | 0.81`,
      cause: 'Retrieval used vector search only. The two manuals are worded almost identically, and embeddings don’t treat “X200” vs “X2000” as a decisive difference.',
      fix: '<ul><li>Extract the product id from the question and filter on it (<code>WHERE product = \'X200\'</code>).</li><li>Add full-text search with RRF, so exact model numbers count.</li><li>Show sources, so users can spot mismatches.</li></ul>See <a href="../sql/pgvector-similarity-search.html">pgvector similarity search</a>.' },
    { title: 'The agent “forgets” user preferences across sessions',
      symptom: 'Every week, a user tells the assistant again that they want invoices in German.',
      cause: 'The app stored only the conversation, per session. Nothing was promoted to long-term memory.',
      fix: '<ul><li>Add memory tools (<code>remember</code>, <code>recall</code>) scoped to the user.</li><li>Or, at session end, extract preferences into a profile table and inject it into the system prompt.</li><li>Let users view and delete what is stored.</li></ul>' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A compactor keeps the last 2 messages and summarizes the rest when over budget. What does this print?', code: `def tok(m):
    return len(m) // 4

BUDGET = 10
msgs = []
for text in ["a" * 16, "b" * 12, "c" * 8, "d" * 8]:
    msgs.append(text)
    if sum(tok(m) for m in msgs) > BUDGET:
        old, recent = msgs[:-2], msgs[-2:]
        msgs = [f"S{len(old)}"] + recent

print(msgs)
print(sum(tok(m) for m in msgs))`, options: ['[\'S2\', \'cccccccc\', \'dddddddd\']<br>4', '[\'S1\', \'bbbbbbbbbbbb\', \'cccccccc\', \'dddddddd\']<br>7', '[\'S1\', \'cccccccc\', \'dddddddd\']<br>4', '[\'S2\', \'dddddddd\']<br>2'], answer: 0, run: true, expect: "['S2', 'cccccccc', 'dddddddd']\n4", explain: 'The token counts are 4, 3, 2 and 2. Running totals: 4, 7, 9, then 11 &gt; 10 on “d”. Compaction keeps the last two (c, d) and replaces the two older ones with <code>S2</code>. <code>S2</code> counts as 0 tokens (<code>len // 4</code>). Real summaries cost tokens too, so budget for them.' },
    { kind: 'predict', q: 'Chunking with overlap. What does this print?', code: `words = "w0 w1 w2 w3 w4 w5 w6 w7 w8 w9".split()
size, overlap = 4, 1
step = size - overlap
chunks = [words[i:i + size] for i in range(0, len(words) - overlap, step)]
print(len(chunks))
print([c[0] + "-" + c[-1] for c in chunks])`, options: ['3<br>[\'w0-w3\', \'w3-w6\', \'w6-w9\']', '4<br>[\'w0-w3\', \'w3-w6\', \'w6-w9\', \'w9-w9\']', '3<br>[\'w0-w3\', \'w4-w7\', \'w8-w9\']', '2<br>[\'w0-w3\', \'w4-w7\']'], answer: 0, run: true, expect: "3\n['w0-w3', 'w3-w6', 'w6-w9']", explain: 'The step is 3, so chunks start at 0, 3 and 6. The range stops before 9. Each chunk shares one word with the next. Stopping at <code>len - overlap</code> avoids a last chunk that holds only overlap.' },
    { kind: 'predict', q: 'Reciprocal Rank Fusion of keyword and vector results. What does this print?', code: `kw  = ["A", "B", "C"]
vec = ["C", "A", "D"]
scores = {}
for ranking in (kw, vec):
    for rank, d in enumerate(ranking, 1):
        scores[d] = scores.get(d, 0) + 1 / (60 + rank)
print([d for d, _ in sorted(scores.items(), key=lambda x: -x[1])])`, options: ['[\'A\', \'C\', \'B\', \'D\']', '[\'C\', \'A\', \'B\', \'D\']', '[\'A\', \'B\', \'C\', \'D\']', '[\'A\', \'C\', \'D\', \'B\']'], answer: 0, run: true, expect: "['A', 'C', 'B', 'D']", explain: 'A scores 1/61 + 1/62, and C scores 1/63 + 1/61. Both appear twice, and A has the better second rank. B (1/62) beats D (1/63). Documents found by both retrievers float up.' },
    { kind: 'concept', q: 'Why not send the entire knowledge base in a large context window?', options: ['The API forbids it', 'Cost and latency grow with input tokens on every call, and quality drops when the relevant fact is surrounded by irrelevant text', 'Models ignore system prompts above 10k tokens', 'Embeddings would be needed anyway'], answer: 1, explain: 'Long context is useful. But paying for millions of irrelevant tokens every turn, and burying the relevant fact among them, is worse than retrieving the few relevant passages.' },
    { kind: 'concept', q: 'Which kind of query benefits most from adding keyword search to vector search?', options: ['“How do I get my money back?”', '“Error E1042 on firmware 3.2.1”', '“Is shipping fast?”', '“Tell me about returns”'], answer: 1, explain: 'Keyword (lexical) search is strongest on exact identifiers and codes. Embeddings are strongest on paraphrased questions. Hybrid search covers both.' },
    { kind: 'concept', q: 'What is the advantage of memory as a <b>tool</b> over always injecting memories?', options: ['It is always cheaper', 'The model decides when to save and look up facts, so only relevant memories enter the context, and it can store new facts mid-conversation', 'It avoids needing a database', 'It makes the model stateful'], answer: 1, explain: 'On-demand recall keeps the context small and lets the agent write memories. The catch: the model may forget to look. So you still inject critical facts, such as permissions and the user profile.' }
  ],
  interview: [
    { lvl: 'core', q: 'Explain the tiers of agent memory.', a: '<ul><li><b>Context window</b>: what this request contains.</li><li><b>Short-term</b>: the current conversation. You store it, re-send it, and compact it as it grows.</li><li><b>Long-term</b>: user profiles, facts, past sessions and documents in databases or vector stores. RAG or memory tools retrieve them.</li></ul><p>The model itself is stateless.</p>' },
    { lvl: 'core', q: 'Walk through a RAG pipeline.', a: '<ul><li><b>Ingest</b>: parse, clean, chunk (by structure, with overlap), embed, store with metadata (pgvector or a vector DB).</li><li><b>Query</b>: optionally rewrite the query, then embed it. Filter by metadata and tenant. Run vector and keyword search and merge with RRF. Re-rank, and put the top-k chunks with source ids in the prompt. Answer with citations.</li></ul><p>Evaluate retrieval (recall@k: is the needed passage in the top k?) separately from generation. See <a href="../../cb-ml/m12-your-stack/rag-internals.html">RAG in the ML track</a>.</p>' },
    { lvl: 'core', q: 'How do you choose chunk size?', a: '<p>Small chunks are precise but lose context. Big chunks carry noise and cost tokens. Start at ~200–800 tokens with 10–20% overlap. Split on headings and paragraphs, and prepend the title and section path. Then tune with a retrieval eval on real questions.</p>' },
    { lvl: 'core', q: 'How do you keep a long conversation within budget?', a: '<ul><li>Measure tokens per turn.</li><li>Trim tool results at the source, and clear old ones after use.</li><li>Compact at a threshold: a structured summary of older turns, plus recent turns word for word. The Claude API also offers server-side compaction and context editing (beta).</li><li>Move durable facts to long-term memory.</li><li>Use prompt caching for the stable prefix, so re-sending it costs less.</li></ul>' },
    { lvl: 'deep', q: 'Why does hybrid search work better than either alone?', a: '<p>Lexical search (BM25 or Postgres full-text) is best at rare exact tokens: ids, codes, names. Dense vectors are best at paraphrase and similar meaning. The two fail in different ways, so fusing their rankings improves recall. RRF (<code>Σ 1/(60 + rank)</code>) needs no score calibration. A cross-encoder re-ranker on the merged top 50 improves precision further. (A cross-encoder is a model that scores each query–passage pair together.)</p>' },
    { lvl: 'deep', q: 'How would you store embeddings in Postgres?', a: '<ul><li>Use pgvector: a <code>vector(n)</code> column.</li><li>Add a Hierarchical Navigable Small World (HNSW) index, an approximate nearest-neighbor index: <code>USING hnsw (embedding vector_cosine_ops)</code>.</li><li>Query with <code>ORDER BY embedding &lt;=&gt; $1 LIMIT k</code>.</li><li>Filter by tenant with row-level security (RLS).</li><li>With selective filters, check that the approximate index still returns enough rows. pgvector 0.8+ has iterative scans for this.</li><li>Keep the source text and metadata in the same row.</li></ul><p>See <a href="../sql/pgvector-similarity-search.html">pgvector similarity search</a>.</p>' },
    { lvl: 'deep', q: 'What can go wrong with summarization-based memory?', a: '<ul><li>Details get lost: ids, numbers, promises.</li><li>The summary drifts over repeated compactions.</li><li>Instructions injected by an attacker survive into summaries.</li><li>Summarizing adds latency and cost.</li></ul><p>Mitigate with a structured schema and by keeping recent turns raw. Store the full transcript so you can retrieve from it again. Evaluate answers after compaction.</p>' },
    { lvl: 'deep', q: 'What does long-term memory need beyond storage?', a: '<ul><li>Scope: per user or tenant.</li><li>Provenance: where each fact came from.</li><li>Recency and conflict handling: a newer preference wins.</li><li>Deletion and user visibility, for privacy laws such as the General Data Protection Regulation (GDPR).</li><li>Protection against poisoned memories: a document the agent read may have planted the fact it saved.</li></ul>' },
    { lvl: 'core', q: 'How do you evaluate a RAG system?', a: '<p>Evaluate two parts separately:</p><ul><li><b>Retrieval</b>: does the top k contain the passage needed? Measure recall@k and mean reciprocal rank (MRR) on a labeled question set.</li><li><b>Generation</b>: faithfulness to the retrieved text, answer correctness and citation accuracy. Teams often grade these with a large language model (LLM) as judge, plus spot checks.</li></ul><p>Track both in continuous integration (CI) as you change chunking, embeddings or prompts.</p>' }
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
ORDER BY score DESC LIMIT 8;`, note: 'Both branches filter by tenant. RRF needs only ranks, so you don’t have to normalize scores.' },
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
    return await agent_loop(system, TOOLS, session.messages, ctx)`, note: 'The app injects profile facts every turn. The agent fetches documents and memories on demand through tools.' }
  ]
});
