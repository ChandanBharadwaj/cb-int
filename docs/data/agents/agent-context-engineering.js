IA.register({
  track: 'agents',
  slug: 'agent-context-engineering',
  title: 'Context engineering',
  tagline: 'A model has no memory of your run. On every turn it sees <b>one long text that your code assembled</b>, and nothing else. Context engineering is deciding what goes into that text, in which order, how much of it, and what leaves again without losing the one sentence that mattered.',
  tldr: {
    problem: 'An agent that works in the demo gets slow, expensive and forgetful after thirty turns. The prompt is still good. But it now sits under 90,000 tokens of old tool results, two versions of the same fact, and a summary that dropped the customer’s only condition.',
    model: 'Treat the context as <b>a cache-friendly log with a budget</b>. Stable parts first (tools, system prompt), then an append-only history, then the small volatile part at the end. Every section has an owner and a limit. Data stays outside and is fetched when needed. Facts that must survive are kept as <b>state in your code</b> and written into the request again, not left to a summary.',
    hook: 'Ask of every token: <b>who put it there, does the next decision need it, and what happens if it is wrong?</b>',
    facts: [
      { v: 'O(n²)', l: 'tokens sent over a run of n turns when the whole history is sent again each turn, which is how chat APIs work' },
      { v: '1 byte', l: 'is enough: a prefix cache can reuse only what is identical from the first byte. Everything after the first difference is processed again' },
      { v: '18 of 18', l: 'models in Chroma’s “Context Rot” report (July 2025) became less reliable as the input grew, even on simple tasks' }
    ]
  },
  intro: {
    what: 'You know the loop from <a href="../python/agent-loop-tool-use.html">The agent loop &amp; tool use</a>, and chunking, embeddings and summaries from <a href="../python/agent-memory-rag.html">Agent memory &amp; RAG</a>. This page is about the assembly step between them: the function that builds the next request. In most agent frameworks it is hidden. It is also where most quality, cost and speed problems start. The examples follow one agent that investigates missing payments (see <a href="../domain/bank-payments.html">Payments</a>).',
    analogy: { icon: '🗂', title: 'A case handover every five minutes', text: 'Imagine a clerk who loses all memory every five minutes. The next clerk gets only the folder on the desk. If the folder holds every page ever printed, reading takes an hour and the important note is on page 212. If someone replaced the pages with a short summary, the note may be gone. A good office keeps the house rules in front, the recent pages behind them, a list of open points on the last sheet, and a register that says where every other page can be found.' },
    steps: [
      { t: 'List what the model sees', d: 'Print one real request from turn 20. Mark each part: tool definitions, system prompt, examples, memory, user text, model replies, tool results, reminders. Note who wrote it. Most teams have never looked.' },
      { t: 'Order by how often it changes', d: 'Never changes first, changes per session next, changes per turn last. That order makes the prefix cache work.', code: 'tools -> system -> examples -> history (append only) -> pinned facts, time' },
      { t: 'Give each section a limit', d: 'For example: tools 3,000 tokens, system 1,500, one tool result 1,000, history 25,000. The numbers are yours. What counts is that code enforces them and logs when they are hit.' },
      { t: 'Shrink results at the source', d: 'Tool results are usually the largest part. Return the fields the next decision needs, a count and a way to get more. Do this in the tool, before the text ever enters the history.' },
      { t: 'Fetch late', d: 'Keep identifiers in the context (payment id, file path, query) and load the content when a step needs it. Preload only what almost every run uses.' },
      { t: 'Pin what must survive', d: 'Constraints, decisions, limits and open questions live in a small structure in your code. They are written into every request. No cleanup step may touch them.' },
      { t: 'Clean up rarely and in one go', d: 'First remove old tool results that can be fetched again. Only when that is not enough, summarise. Every cleanup changes the history and breaks the cache from that point.' },
      { t: 'Test it without a model', d: 'The builder is plain code. Assert that the prefix is byte-identical, that pinned facts are in every request, and that no section is over its limit.' }
    ],
    widget: 'agent-context-engineering-intro',
    terms: [
      ['context window', 'The maximum number of tokens a model can take in and produce in one request. A technical limit, not a target.'],
      ['working budget', 'The limit you set yourself, well below the window, because of quality, cost and speed.'],
      ['prompt (prefix) cache', 'The provider keeps the processed form of the start of a request. A later request with the same start is cheaper and starts faster.'],
      ['append-only history', 'New messages are added at the end, and old ones are never edited. It keeps the cache valid and the log honest.'],
      ['tool result clearing', 'Replacing an old tool result with a short marker. The fact that the call was made stays visible.'],
      ['compaction', 'Replacing a part of the history with a summary written by a model.'],
      ['context rot', 'The quality of answers falls as the input gets longer, long before the window is full.'],
      ['just-in-time retrieval', 'The context holds references. The content is loaded in the step that needs it.'],
      ['skill / progressive disclosure', 'Only a name and one line are always visible. The full instructions are loaded when the task calls for them.'],
      ['subagent', 'A second agent run with its own empty context. It returns a short result to the caller.'],
      ['provenance', 'Where a piece of information came from: user, system of record, outside text, or the model’s own guess.']
    ]
  },
  visual: {
    title: 'Fourteen turns, one context window',
    caption: 'The same investigation under different policies. Choose how the request is built and move through the turns. Watch three things: how many tokens are sent, how much of them the cache can reuse, and which of three important facts the model can still see.'
  },
  gotchas: [
    { trap: 'Putting the current time, a user name or a request id at the top of the system prompt', code: 'system = f"Today is {datetime.now()}. You are a payments assistant. ..."', lang: 'python', why: 'A prefix cache compares from the first byte. The clock changes, so everything behind it, including 90% unchanged history, is processed at the full price on every turn.', fix: 'Keep tools and system prompt frozen for the whole run. Put time, mode and similar values in the last message. Log a hash of the prefix with each call: two values in one run mean a bug.' },
    { trap: 'Trusting a summary with the rules', why: 'Compaction asks a model to decide what matters. “Do not contact the beneficiary” looks like a detail in the middle of forty tool calls. It may be kept in nine runs and lost in the tenth.', fix: 'Take constraints out of the text when they appear and keep them as fields. Write them into every request. Check them in the tool layer as well: a forbidden call must fail even if the model forgot why.' },
    { trap: 'Clearing a little on every turn', why: 'Each edit of an old message invalidates the cache from that message on. Removing 2,000 tokens a turn can cost more than keeping them. Some newer models also tie their reasoning blocks to the exact conversation, so edits inside your client can be rejected or lose reasoning.', fix: 'Clear in large, rare steps: start at the budget, stop far below it. Prefer clearing offered by the provider where your model needs it. Measure cached and uncached input tokens before and after.' },
    { trap: 'Adding or removing tools in the middle of a run', why: 'Tool definitions are usually at the very start of the request. A changed list invalidates everything. The history also still contains calls to a tool that no longer exists.', fix: 'Fix the list per run. If a tool must not be used now, let the call fail with a clear message. For large catalogues load definitions on demand with a search tool that appends: see <a href="agent-tool-design.html">Designing tools</a>.' },
    { trap: 'Two versions of the same fact', why: 'Turn 4 says PENDING, turn 9 says RETURNED. Both are in the window without a time. The model may quote the older one, above all when it is repeated in its own earlier text.', fix: 'Put an “as of” time and an id into every tool result. Keep one current value per key in the pinned facts. Say in the rules that the newest reading from the system of record wins.' },
    { trap: 'Saving what the agent read as if it were true', why: 'A sentence from an e-mail gets into long-term memory and comes back next week as a fact, without its origin. If somebody planted it, you now have a persistent injection.', fix: 'Store origin, source reference, time and expiry with every note. Outside text and guesses never become plain facts. Runs that read untrusted text write to memory only through review: see <a href="agent-security.html">Securing agents</a>.' },
    { trap: 'Filling the window because it is large', why: 'A window of a million tokens says what is accepted, not what is used well. Similar but wrong passages are worse than unrelated ones, because they look like the answer.', fix: 'Set a working budget from your own tests: the same tasks with 10, 30 and 100 thousand tokens of realistic filler. Choose the point before the success rate drops.' },
    { trap: 'Cutting a tool result at N characters without saying so', why: 'The model sees 50 rows and concludes that there are 50. Half a JSON object also invites it to invent the rest.', fix: 'Cut at a row or a paragraph. Add the total and the next step: <code>showing 50 of 1,312; use status=FAILED or cursor=…</code>.' }
  ],
  scenarios: [
    { title: 'The agent writes to the one person it must not contact', symptom: 'A client asks to trace a payment and says: do not contact the beneficiary, the sale is confidential. After 35 turns the agent drafts an e-mail to the beneficiary.', diagnose: 'Print the request of the turn before the mistake. Search for the word “beneficiary”. The condition is not there. The compaction at turn 28 wrote: “Client wants to know where payment P-81 is.”', cause: 'The only copy of the constraint was in the user’s first message. The summary was good English and dropped a rule.', fix: 'Constraints are extracted into a typed field at the start and shown to the user for confirmation. The builder adds them to each request. The e-mail tool checks the field too. A regression test runs thirty turns with a small budget and searches for the constraint in every request.' },
    { title: 'The bill doubled and nothing failed', symptom: 'After a harmless release the cost per run is 2.1 times higher. Answers and error rate are unchanged.', diagnose: 'Compare cached input tokens before and after. They fell from most of the input to almost zero. Take two requests in a row and find the first byte that differs.', cause: 'A developer added the tenant’s display settings to the tool descriptions. A Python <code>set</code> gave them a different order in each process.', fix: 'Sort tools and keys, move tenant settings behind the history. Add a test that builds the prefix in two processes and compares the hashes. Alert on the share of cached input, not only on cost.' },
    { title: 'The research run that could not see its own findings', symptom: 'An agent compares ten contracts. The final table is right for contracts 7 to 10 and vague for 1 to 6.', cause: 'Each contract added 12,000 tokens. The early ones were cleared, as designed. But the findings had never been written down, only read.', fix: 'Rule in the loop: after each document, write the finding with a source reference before opening the next. Or give each contract to a subagent that returns a fixed record of 300 tokens. The main context then holds ten records, not ten contracts.' },
    { title: 'Last month’s limit', symptom: 'The agent tells a client that the daily limit is 10,000. It was changed to 5,000 two weeks ago.', cause: 'A long-term memory entry from an earlier case: “client limit 10,000”. No date and no source. It ranked high because the text was so similar to the question.', fix: 'Memory stores how to find things and stable preferences. Values that live in a system of record are read there each time. Entries carry <code>observed_at</code> and <code>expires_at</code>, and expired ones are not loaded.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Total input tokens of a 20-turn run, first with tool results of 4,000 tokens, then with 500. What does it print?', code: `def cost(result_tokens, turns=20, prefix=5_000, reply=200):
    sent = 0
    history = 0
    for _ in range(turns):
        sent += prefix + history
        history += reply + result_tokens
    return sent

full, small = cost(4_000), cost(500)
print(full, small, round(full / small, 1))`, options: ['180000 110000 1.6', '898000 233000 3.9', '898000 112250 8.0', '84000 14000 6.0'], answer: 1, run: true, expect: "898000 233000 3.9", explain: 'The history of turn 1 is sent 19 more times. 20 × 5,000 for the prefix plus 190 × 4,200 gives 898,000. Results are 8 times smaller, but the total falls only 3.9 times because prefix and replies stay. That is why both levers matter: smaller results and a cached prefix.' },
    { kind: 'predict', q: 'How many tokens of request 5 can a prefix cache reuse for request 6? First with the clock between tools and system prompt, then with the clock at the end.', code: `def reused(prev, cur):
    n = 0
    for (name, size, text), (_, _, text2) in zip(prev, cur):
        if text != text2:
            break
        n += size
    return n

def request(turn, clock_first):
    clock = ("clock", 10, f"12:0{turn}")
    fixed = [("tools", 3000, "T"), ("system", 1500, "S")]
    history = [(f"h{i}", 1000, f"h{i}") for i in range(turn)]
    if clock_first:
        return [fixed[0], clock, fixed[1]] + history
    return fixed + history + [clock]

for first in (True, False):
    print(reused(request(5, first), request(6, first)), end=" ")`, options: ['0 9500', '3000 9510', '3000 9500', '4500 9500'], answer: 2, run: true, expect: "3000 9500", explain: 'With the clock near the front only the 3,000 tokens of tools before it match. With the clock last, tools, system prompt and all five history entries match: 3,000 + 1,500 + 5,000. The ten tokens of the clock are always new, and that is fine at the end.' },
    { kind: 'predict', q: 'Three tool lists. a and b mean the same. In c the default id is a string. What is printed?', code: `import hashlib, json

def key(tools):
    return hashlib.sha256(json.dumps(tools).encode()).hexdigest()

def stable_key(tools):
    ordered = sorted(tools, key=lambda t: t["name"])
    return hashlib.sha256(json.dumps(ordered, sort_keys=True).encode()).hexdigest()

a = [{"name": "get", "args": {"id": 1, "page": 2}}, {"name": "find"}]
b = [{"name": "find"}, {"args": {"page": 2, "id": 1}, "name": "get"}]
c = [{"name": "find"}, {"args": {"page": 2, "id": "1"}, "name": "get"}]
print(a == b, key(a) == key(b), stable_key(a) == stable_key(b), stable_key(b) == stable_key(c))`, options: ['True True True False', 'False False True False', 'False False True True', 'False True True False'], answer: 1, run: true, expect: "False False True False", explain: 'The lists have different order, so a == b is False, and the bytes differ too. Sorting tools by name and keys inside each tool gives equal bytes for a and b. In c the number 1 became the text "1". That is a real change, and the hash shows it. A stable serialiser must hide order, not differences.' },
    { kind: 'predict', q: 'A simple compaction keeps the last two messages and writes a one-line summary. Is the limit of 500 still visible in the original, the compacted and the pinned version?', code: `history = [
    ("user", "Refund case 7. Limit is 500."),
    ("tool", "order total 620"),
    ("assistant", "I will check the policy."),
    ("tool", "policy: refund up to order total"),
    ("user", "Go on."),
]

def compact(history, keep=2):
    old, new = history[:-keep], history[-keep:]
    topics = " and ".join(text.split()[0].lower() for role, text in old if role != "assistant")
    return [("user", f"Summary: talked about {topics}.")] + new

pinned = [text for role, text in history if role == "user" and "Limit" in text]
plain = compact(history)
safe = plain[:1] + [("user", p) for p in pinned] + plain[1:]
print([any("500" in text for _, text in h) for h in (history, plain, safe)], len(plain), len(safe))`, options: ['[True, True, True] 3 4', '[True, False, False] 3 3', '[True, False, True] 2 3', '[True, False, True] 3 4'], answer: 3, run: true, expect: "[True, False, True] 3 4", explain: 'The summary “talked about refund and order” is correct and useless. The policy text in the kept part even says “refund up to order total”, so the agent now has a reason to pay 620. Pinning costs one message and keeps the limit.' },
    { kind: 'concept', q: 'The history is over budget. What do you remove first?', options: ['The oldest user messages', 'Old tool results that can be fetched again, replaced by a marker with the call', 'The model’s own replies, because the model wrote them', 'The tool definitions that were not used yet'], answer: 1, explain: 'Old results are large and recoverable. User messages are small and contain the conditions. Removing tool definitions breaks the cache from the start. The marker matters: without it the model may think that it never looked.' },
    { kind: 'concept', q: 'A subagent reads 40 log files and returns its result. What should come back?', options: ['The full transcript, so that nothing is lost', 'Only “done”', 'A short structured finding: answer, evidence with references, what was not checked', 'The three longest log files'], answer: 2, explain: 'The benefit of a subagent is that its reading stays out of the main context. It works only if the return value is small and can be checked. “What was not checked” prevents the caller from reading silence as a negative result.' },
    { kind: 'concept', q: 'Where should “answers in this chat may have at most 40 words from now on” go, when it arrives in turn 12?', options: ['Edit the system prompt at the start', 'Append it as a new instruction at the end and keep it in the pinned facts', 'Rewrite the user’s first message', 'Start a new session'], answer: 1, explain: 'Editing the start changes the prefix and makes all twelve turns uncached. Appending keeps them. Some APIs accept a system or developer message inside the history for this. Such a channel also cannot be imitated by text in a tool result.' },
    { kind: 'concept', q: 'Which measurement tells you most directly that a cleanup policy hurts quality?', options: ['Average tokens per request', 'Same tasks with the policy on and off, comparing solved tasks and repeated tool calls', 'The length of the summaries', 'A model’s opinion about the summary'], answer: 1, explain: 'Tokens show the saving, not the damage. The typical damage is that the agent fetches the same thing again or breaks an early condition. Both are countable in the traces. How to compare two versions fairly is on the <a href="agent-testing.html">testing page</a>.' }
  ],
  interview: [
    { q: 'What exactly does the model see on turn 20 of your agent?', a: '<p>One request that my code built: tool definitions, system prompt, perhaps examples and a list of skills, then the history (user messages, model replies with tool calls, tool results), then pinned facts and the current time. Nothing else. There is no session in the model.</p><p>I can say for each part who wrote it: developer, user, model, or an outside system through a tool. That matters for quality and for security, because the model reads all of it as one stream.</p>', fu: 'Which part is usually the largest? In tool-using agents it is the tool results. I would measure it per run instead of assuming it.', lvl: 'core' },
    { q: 'How does prompt caching shape the way you build requests?', a: '<p>The cache works on prefixes. So: stable parts first, history append-only, volatile parts last. Serialise deterministically. Do not change tools, model or system prompt inside a run. Know the lifetime of an entry and the minimum length for your model, because short prefixes are often silently not cached.</p><p>I check it from the usage numbers of the response, not from the code. In a healthy loop most of the input is read from the cache, and only about one turn is new.</p>', fu: 'What breaks it silently? A timestamp, a random id, an unsorted set, a per-user tool list, a changed reasoning setting, a cleanup on every turn.', lvl: 'core' },
    { q: 'Clearing, compaction, external notes: when do you use which?', a: '<ul><li><b>Clearing</b> old tool results: first choice. Cheap, no model involved, and the data can be fetched again.</li><li><b>Notes</b> outside the context: for facts and progress that must survive. The agent or, better, the code writes them as fields.</li><li><b>Compaction</b>: when the conversation itself is too long. It loses information in a way you cannot predict, so pin the important things first and test what survives.</li></ul><p>For work that can be cut into independent pieces, a subagent with its own context is often better than all three.</p>', lvl: 'core' },
    { q: 'Preload documents or let the agent fetch them?', a: '<p>Preload what almost every run needs and what fits into the cached prefix: it saves turns. Fetch the rest: the context stays small and the data is current. The price is extra turns, and the agent must know that the information exists. A short index (names and one line each) solves that.</p><p>A mixture is normal: customer and case header preloaded, documents by reference.</p>', lvl: 'core' },
    { q: 'Why does quality fall in long contexts even below the limit?', a: '<p>Published tests show two effects. In “Lost in the Middle” (TACL 2024) the tested models used information best at the beginning or end of the input. In Chroma’s report of July 2025 all 18 tested models became less reliable with length, and passages similar to the answer made it worse.</p><p>The size of the effect depends on the model and the task, so I measure it with my own tasks. Two countermeasures are cheap: repeat the goal and the constraints at the end, and remove near-duplicates.</p>', lvl: 'deep' },
    { q: 'How do you set budgets per section?', a: '<p>I start from the working budget that my tests support. I subtract the output and reasoning reserve, then the fixed prefix, then the pinned facts. The remainder is history. Inside it, one tool result has a hard maximum, enforced by the tool layer.</p><p>Exceeding a limit is not an error for the user. The section is cut in a defined way, and the event is counted. A tool that hits its limit in 30% of calls needs a better filter, not a larger limit.</p>', lvl: 'deep' },
    { q: 'Rules in the system prompt, in a skill, or in code?', a: '<p>Code, if breaking the rule causes damage: limits, permissions, forbidden recipients. System prompt, if it applies to nearly every turn: role, priorities, how to handle uncertainty. Skill or on-demand document, if it applies to one kind of task: the procedure for a recall, the format of a report.</p><p>A system prompt that lists sixty special cases is usually a missing skill or a missing check.</p>', lvl: 'core' },
    { q: 'How many examples do you put into the prompt?', a: '<p>A few that differ from each other and show the difficult decision, for example a case where the agent should stop and ask. Many similar ones make the model copy surface features such as names and lengths. They are part of the stable prefix, so they are cached.</p><p>Examples must not come from the evaluation set, otherwise the test measures memory.</p>', lvl: 'core' },
    { q: 'What happens with conflicting instructions?', a: '<p>Models are trained to give more weight to system and developer instructions than to user text, and to treat tool output as data. That is a tendency and not a guarantee. So I avoid conflicts: one place per rule, no copies in tool descriptions, and a check in code for the important ones.</p><p>When an instruction changes during a run, I append the new one and state that it replaces the old one. The pinned facts hold only the current version.</p>', lvl: 'deep' },
    { q: 'When is a subagent worth it, from the point of view of context?', a: '<p>When the work produces much text that the caller will never need: searching, reading many files, trying variants. The subagent gets a complete task description, because it knows nothing of the conversation, and it returns a short record.</p><p>It costs more tokens in total and adds a place where a constraint can be forgotten. So the constraints are passed on by code, not by the calling model. More in <a href="multi-agent-patterns.html">Multi-agent patterns</a>.</p>', fu: 'And if two subagents need each other’s results? Then it is probably one task, and one context is better.', lvl: 'deep' },
    { q: 'How do you design memory writes?', a: '<p>A note is a claim. It has key, value, origin, source reference, time, expiry and the id of the run that wrote it. Reading back prefers the user and systems of record. Text from outside and model guesses are shown only as such. The run id lets me delete everything that one bad run wrote.</p><p>I write few things: preferences, decisions, where something can be found. Values from a system of record are read again.</p>', lvl: 'deep' },
    { q: 'How do you measure the quality of a context?', a: '<ul><li><b>Presence:</b> are the facts needed for this decision in the request? Testable without a model.</li><li><b>Precision:</b> what share of the tokens belongs to sources the answer used or cited?</li><li><b>Contradictions:</b> keys with more than one current value.</li><li><b>Repeated calls:</b> same tool, same arguments, second time. A sign that something was lost.</li><li><b>Effect:</b> solved tasks and cost with a section removed. If nothing changes, leave it out.</li></ul>', lvl: 'deep' },
    { q: 'A run went wrong at turn 31. How do you check whether the context was the reason?', a: '<p>I take the exact request of turn 31 from the trace, not the conversation as shown in the user interface. I ask three questions: was the needed fact in it, was there a contradicting one, was it buried? Then I replay the turn several times: unchanged, with the fact added at the end, and with the noise removed. If the added fact repairs it, the builder is at fault and not the model.</p><p>This needs stored requests or stored inputs from which they can be rebuilt. See <a href="agent-observability-cost.html">Observability</a>.</p>', lvl: 'deep' },
    { q: 'Where do the facts on this page come from?', a: '<p>Checked on 27 December 2026.</p><ul><li><a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents" target="_blank" rel="noopener">Anthropic: Effective context engineering for AI agents</a>: attention budget, clearing, compaction, notes, subagents, just-in-time loading. Read through a summarising fetch.</li><li><a href="https://research.trychroma.com/context-rot" target="_blank" rel="noopener">Chroma: Context Rot, July 2025</a>, 18 models. Seen as search extract.</li><li><a href="https://aclanthology.org/2024.tacl-1.9/" target="_blank" rel="noopener">Liu et al.: Lost in the Middle, TACL 2024</a>. Seen as search extract. It tested models of 2023, so take the direction and not the size.</li><li>Caching rules (prefix match, order tools, system, messages; what invalidates): Anthropic API reference as cached in December 2026. Other providers also cache prefixes, but lifetime, minimum length, price and control differ. Check yours.</li></ul><p>Not confirmed: any general number for “the best context size”. None is given here because it depends on model and task. All token numbers in the examples and in the widget are illustrative. The Python code was run with Python 3.13 and pytest 9.2, the SQL with PostgreSQL 16.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Context builder with a budget (Python)', lang: 'python', code: `"""Assemble one model request from sections. Stable first, volatile last, every section has a limit."""
import hashlib, json
from dataclasses import dataclass, field

def tokens(text: str) -> int:
    return max(1, len(text) // 4)             # rough estimate; use the provider's token counter for real limits

def canonical(obj) -> str:                    # same object, same bytes: the cache compares bytes
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)

@dataclass
class Msg:
    role: str                                 # user | assistant | tool
    text: str
    ref: str | None = None                    # how to fetch this result again
    cleared: bool = False

@dataclass
class Context:
    tools: list[dict]
    system: str
    pinned: dict[str, str] = field(default_factory=dict)      # constraints and decisions, never summarised
    history: list[Msg] = field(default_factory=list)
    budget: int = 6_000                       # working budget for history, far below the model's window
    keep_recent: int = 3                      # newest tool results stay word for word

    def prefix(self) -> str:                  # tools, then system: nothing in here may change during a run
        return canonical(sorted(self.tools, key=lambda t: t["name"])) + "\\n" + self.system

    def fingerprint(self) -> str:             # log this on every call; two values in one run = a cache bug
        return hashlib.sha256(self.prefix().encode()).hexdigest()[:12]

    def add(self, msg: Msg) -> None:
        self.history.append(msg)
        if sum(tokens(m.text) for m in self.history) > self.budget:
            self._clear_old_results()

    def _clear_old_results(self) -> None:     # one big step, not a little every turn: each clear breaks the cache
        results = [m for m in self.history if m.role == "tool" and not m.cleared]
        for m in results[:-self.keep_recent]:
            m.text, m.cleared = f"[result removed to save space; fetch again with {m.ref}]", True

    def render(self, now: str) -> str:
        parts = [self.prefix()] + [f"{m.role}: {m.text}" for m in self.history]
        facts = "\\n".join(f"- {k}: {v}" for k, v in self.pinned.items())
        parts.append(f"Facts that still apply:\\n{facts}\\nCurrent time: {now}")   # volatile part goes last
        return "\\n\\n".join(parts)

def shared_prefix(a: str, b: str) -> int:     # characters that a prefix cache could reuse
    return next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))

if __name__ == "__main__":
    ctx = Context(tools=[{"name": "get_payment"}, {"name": "find_messages"}], system="You investigate payments. " * 40)
    ctx.pinned["constraint"] = "do not contact the beneficiary"
    ctx.add(Msg("user", "Payment P-81 has not arrived."))
    before = ctx.render("10:00:00")
    for i in range(1, 9):
        ctx.add(Msg("tool", f"page {i}: " + "x" * 4_000, ref=f"find_messages(page={i})"))
        after = ctx.render(f"10:00:{i:02d}")
        print(i, "tokens", tokens(after), "reusable", f"{shared_prefix(before, after) / len(before):.0%}",
              "cleared", sum(m.cleared for m in ctx.history), ctx.fingerprint())
        before = after
    print("constraint present:", "do not contact the beneficiary" in after)`, note: 'Output of the run: turns grow by about 1,000 tokens and reuse 93 to 99% of the previous request. On turn 6 three old results are cleared, and reuse drops to 5% once. After that it is back at 99%. The constraint is present in every request, and the fingerprint never changes.' },
    { title: 'Tests for the context (pytest)', lang: 'python', code: `"""Context tests need no model. They check what WOULD be sent. Run: pytest test_ctx.py"""
from ctx_builder import Context, Msg, shared_prefix

MUST_SURVIVE = ["do not contact the beneficiary", "case limit is 5,000 EUR"]

def long_run(turns: int = 30) -> list[str]:
    ctx = Context(tools=[{"name": "b"}, {"name": "a"}], system="Rules. " * 200, budget=4_000)
    ctx.pinned = {"constraint": MUST_SURVIVE[0], "limit": MUST_SURVIVE[1]}
    requests = []
    for i in range(turns):
        ctx.add(Msg("assistant", f"I read page {i}."))
        ctx.add(Msg("tool", f"page {i} " + "data " * 300, ref=f"read(page={i})"))
        requests.append(ctx.render(now=f"12:{i:02d}"))
    return requests

def test_constraints_survive_every_cleanup():
    for n, request in enumerate(long_run()):
        assert [c for c in MUST_SURVIVE if c not in request] == [], f"lost at turn {n}"

def test_prefix_is_byte_identical():
    a = Context(tools=[{"name": "b", "x": 1}, {"name": "a"}], system="S")
    b = Context(tools=[{"name": "a"}, {"x": 1, "name": "b"}], system="S")
    assert a.fingerprint() == b.fingerprint()

def test_most_turns_only_append():
    requests = long_run()
    reuse = [shared_prefix(p, q) / len(p) for p, q in zip(requests, requests[1:])]
    assert sum(r > 0.9 for r in reuse) >= 0.7 * len(reuse)      # a clear may break it, but rarely

def test_removed_results_say_how_to_get_them_back():
    last = long_run()[-1]
    assert "fetch again with read(page=0)" in last`, note: 'Four tests, no model, a few milliseconds. The first one would have caught the most expensive incident on this page.' },
    { title: 'Notes with origin and expiry (Postgres)', lang: 'sql', code: `-- Notes the agent writes. A note is a claim with an origin, not a truth.
CREATE TABLE agent_note (
  note_id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id   text NOT NULL,
  case_id     text NOT NULL,
  fact_key    text NOT NULL,                      -- 'payment.status', 'user.constraint'
  fact_value  text NOT NULL,
  origin      text NOT NULL CHECK (origin IN ('user','system_of_record','external_text','model_inference')),
  source_ref  text NOT NULL,                      -- message id, tool call id or document id
  observed_at timestamptz NOT NULL,               -- when it was true, not when it was written
  expires_at  timestamptz,
  run_id      text NOT NULL                       -- to find and remove everything one bad run wrote
);
CREATE INDEX ON agent_note (tenant_id, case_id, fact_key, observed_at DESC);

INSERT INTO agent_note (tenant_id, case_id, fact_key, fact_value, origin, source_ref, observed_at, expires_at, run_id) VALUES
 ('t1','P-81','user.constraint','do not contact the beneficiary','user','msg-1','2026-12-01 09:00+00',NULL,'r1'),
 ('t1','P-81','payment.status','PENDING','system_of_record','call-3','2026-12-01 09:01+00','2026-12-01 10:01+00','r1'),
 ('t1','P-81','payment.status','RETURNED','system_of_record','call-9','2026-12-01 09:40+00','2026-12-01 10:40+00','r1'),
 ('t1','P-81','payment.status','SETTLED','external_text','mail-2','2026-12-01 09:45+00',NULL,'r1'),
 ('t1','P-81','beneficiary.bank','moved to a new address','model_inference','turn-7','2026-12-01 09:20+00',NULL,'r1');

-- What goes back into the context: one value per key. Origin decides first, then age. Expired facts are fetched again.
PREPARE facts_for_context(text, text, timestamptz) AS
SELECT DISTINCT ON (fact_key) fact_key, fact_value, origin, source_ref
  FROM agent_note
 WHERE tenant_id = $1 AND case_id = $2
   AND (expires_at IS NULL OR expires_at > $3)
   AND origin IN ('user','system_of_record')      -- text from outside and guesses never become plain facts
 ORDER BY fact_key, array_position(ARRAY['user','system_of_record'], origin), observed_at DESC;
EXECUTE facts_for_context('t1','P-81','2026-12-01 10:00+00');

-- Contradictions that a person or a fresh tool call should settle.
SELECT fact_key, string_agg(fact_value || ' (' || origin || ')', ' / ' ORDER BY observed_at) AS claims
  FROM agent_note
 WHERE tenant_id = 't1' AND case_id = 'P-81'
 GROUP BY fact_key HAVING count(DISTINCT fact_value) > 1;`, note: 'At 10:00 the first query returns RETURNED for the status and the user’s constraint. The claim “SETTLED” from an e-mail and the model’s guess stay out. The second query shows the contradiction with all three claims, so that somebody can settle it.' }
  ]
});
