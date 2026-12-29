IA.register({
  track: 'agents',
  slug: 'agent-tool-design',
  title: 'Designing tools over your services',
  tagline: 'Your REST endpoints were designed for programmers who read documentation once and write code that runs for years. A model reads your tool description <b>on every turn</b>, chooses in one step and cannot ask a colleague. Good tools are <b>small tasks with clear words</b>, short answers and errors that say what to do next.',
  tldr: {
    problem: 'The quick way is to turn every endpoint into a tool. The agent then needs five calls for one question, carries ids it does not understand, reads thousands of tokens it does not need, and one day repeats a write after a timeout.',
    model: 'A tool is a <b>user interface for a model</b>. Name and description help it <b>choose</b>. The schema helps it <b>fill in</b>. The result and the error help it <b>decide the next step</b>. Safety is not in any of these: it is in your service and your database, because the model will sometimes choose wrong.',
    hook: 'Read your tool list aloud to a new colleague on their first day. If they ask “which of these two should I use?” or “what is a <code>type_cd</code>?”, the model has the same question. It just does not ask. It guesses.',
    facts: [
      { v: '1 task', l: 'per tool, named the way a user would say it, instead of one tool per endpoint' },
      { v: '3 parts', l: 'to every useful error: what was wrong, what is allowed, what to do next' },
      { v: '2 steps', l: 'for a risky write: a preview that changes nothing, then a commit that refers to that preview' }
    ]
  },
  intro: {
    what: 'This page is about the design of the tools themselves. How a tool call works is in <a href="../python/agent-loop-tool-use.html">the agent loop</a>. How tools are offered to several applications is in <a href="mcp-protocol.html">MCP from the inside</a>. The rules here are the same whether you use MCP, Spring AI <code>@Tool</code> or plain function calling.',
    analogy: { icon: '🧰', title: 'A labelled drawer, not the whole warehouse', text: 'Give a visiting electrician the keys of your warehouse and he will search for an hour. Give him a drawer with six labelled tools and a note “cut the power first”, and he starts at once. The warehouse still exists. You chose what goes into the drawer and what the labels say.' },
    widget: 'agent-tool-design-intro',
    steps: [
      { t: 'Start from questions, not endpoints', d: 'Collect twenty real requests. “Why is PC-1042 on hold?” “Which name matches are open?” “Release it.” The tools are the verbs in this list.' },
      { t: 'Fold the calls that always go together', d: 'Case, party and events are three endpoints and one question. The server makes the three calls, because it is faster, cheaper and never mixes up an id.' },
      { t: 'Write the description like a note to a colleague', d: 'What it does, when to use it, when <b>not</b> to use it, and which tool to take instead.', lang: 'text', code: `get_case_brief
Explain one held payment: status, reason, amount, creditor and what happened last.
Use this before you answer any question about a single case.
For a list use find_held_payments.` },
      { t: 'Make wrong input impossible', d: 'Enums instead of free text, patterns for ids, minimum and maximum, few arguments, no free-form “options” object. Then validate it again in code.' },
      { t: 'Return a short answer', d: 'Names next to ids, only useful fields, a page size, and a cursor. Offer <code>detail: CONCISE | FULL</code> if some questions need more.' },
      { t: 'Turn failures into directions', d: '“400 Bad Request” ends the run. “hold_reason must be NAME_MATCH, LIMIT or MISSING_DATA” leads to a correct second call.' },
      { t: 'Separate reading from writing', d: 'Different tools, different permissions, different database login. A write gets a preview, a version check and an idempotency key.' },
      { t: 'Measure, then change one thing', d: 'Run a fixed set of requests. Count the right choices, errors, calls and tokens for each tool. Change one description and run again.' }
    ],
    terms: [
      ['endpoint-shaped', 'One tool per REST operation. Easy to generate, hard to use.'],
      ['task-shaped', 'One tool per thing a user wants done. It may call several endpoints.'],
      ['schema', 'JSON Schema for the arguments. The model sees it, and your code checks it.'],
      ['enum', 'A closed list of allowed values. The strongest hint you can give.'],
      ['idempotency key', 'An id for one intended effect. The same key twice gives one effect and the same answer.'],
      ['preview / commit', 'The first call shows what would happen. The second does exactly that, or refuses.'],
      ['precondition', 'A condition checked at the moment of the write, for example “version is still 3”.'],
      ['curated view', 'A database view made for the agent: few columns, clear names, no sensitive data.'],
      ['deferred loading', 'The model first sees a search tool; full definitions enter the context when they are found.'],
      ['code execution', 'The model writes a small program that calls tools in a sandbox; only the final output enters the context.'],
      ['selection accuracy', 'How often the right tool was chosen, over a graded set of requests.']
    ]
  },
  visual: {
    title: 'Tool design lab: 100 requests against your choices',
    caption: 'Switch the design choices and watch the counters. <b>Illustrative only:</b> this is a small fixed formula with round numbers that we chose to show the direction of each effect. It is not a benchmark, and your own numbers will differ.'
  },
  gotchas: [
    { trap: 'Generating tools one to one from OpenAPI', why: 'Forty operations become forty tools with names like <code>getCaseUsingGET_1</code>. The definitions fill the context on every turn, similar tools compete, and simple questions need long chains.', fix: 'Use generation for a first experiment only. Then keep the five to ten tasks that people really ask for. Keep the API as it is; add a thin layer.' },
    { trap: 'Two tools that sound alike', lang: 'text', code: `search_payments   "Search payments."
list_payments     "List payments by filter."`, why: 'If a person cannot say when to use which, the model picks by chance, and the evaluation shows a tool that is “picked when wanted” only half of the time.', fix: 'Merge them, or say the border in both descriptions: “For one known case use …”. Rename until the difference is in the name.' },
    { trap: 'Returning the whole DTO', why: 'Forty fields, half of them <code>null</code>, internal codes and a base64 logo. You pay for these tokens now and on every later turn, because the result stays in the history. Sensitive fields travel to the model provider as well.', fix: 'Write a result type for the tool. Start with nothing and add a field when a question needs it.' },
    { trap: 'Asking the model for an idempotency key', why: 'After a timeout the model makes a new “unique” key, or uses the same one for a different payment. Both defeat the purpose.', fix: 'Let the server create the key. With preview and commit, the <code>preview_id</code> is the key: a repeated commit finds the same row and returns the same answer.' },
    { trap: 'A <code>dry_run</code> flag with default false', why: 'One missing argument turns a question into a write. Clients also cannot treat the two cases differently, because it is the same tool.', fix: 'Two tools. If you must use a flag, make the harmless value the default. Better still, let the commit accept only a <code>preview_id</code>.' },
    { trap: 'An <code>execute_sql</code> tool on the service database', why: 'It looks like the most flexible tool. It gives the model your internal schema, half-finished states, personal data and the ability to run a query for twenty minutes. A description that says “read only” protects nothing.', fix: 'Named tools for frequent questions. For free analysis: a separate read copy, curated views, a read-only role, row-level security, a statement timeout and a row limit, all enforced by the database.' },
    { trap: 'Hiding a cut-off', why: 'The tool returns the first 25 of 60 rows and says nothing. The model answers “there are 25 open cases”, politely and wrongly.', fix: 'Say it in the result: “25 shown, more exist, pass cursor to continue”. If totals are asked often, add a tool that counts.' },
    { trap: 'Loading every tool for every request', why: 'Definitions cost tokens on each turn and make the choice harder. OpenAI’s guide suggests, as a soft target, fewer than 20 functions at the start of a turn. The right number for you comes from your own evaluation.', fix: 'Give each agent only the tools for its job. Beyond that use tool search with deferred loading and keep the three to five most used tools always visible.' }
  ],
  scenarios: [
    { title: 'Paid twice after a timeout', symptom: 'The network drops the reply of <code>release_payment(case_id)</code>. The agent sees an error and calls again. The service accepts both calls, and two payment messages leave the bank.', cause: 'The retry carried no link to the first intention. The server saw two valid, independent requests.', fix: 'Commit a stored preview. The update has a precondition, and a repeat returns the first result.', fixLang: 'sql', fixCode: `UPDATE desk.payment_case SET status = 'RELEASED', version = version + 1
 WHERE case_id = $1 AND version = $2 AND status = 'HELD';
-- 0 rows: it changed after the preview. Do not guess, preview again.` },
    { title: 'The agent tries the same wrong value six times', symptom: 'Traces show six calls with <code>hold_reason="name match"</code>, <code>"Name Match"</code>, <code>"name-match"</code> … and then “I could not access the system”.', cause: 'The schema said <code>type: string</code>, and the API answered “400 Bad Request”. The model had no way to learn the allowed values.', fix: 'An enum in the schema, and an error that lists the values. Also limit identical failures in the loop: after two, stop and tell the user.', fixLang: 'text', fixCode: `hold_reason must be one of NAME_MATCH, LIMIT, MISSING_DATA. Did you mean NAME_MATCH?` },
    { title: 'Good answers, but every run costs ten times more than planned', symptom: 'The cost per conversation is far above the estimate. The answers are fine.', diagnose: `find_held_payments  avg tokens 1003
get_case_brief      avg tokens   87`, diagnoseLang: 'text', cause: 'The model takes the list tool for questions about one case. Each list result stays in the history and is sent again on every later turn.', fix: 'Add to the list description: “For one known case use get_case_brief.” Return the concise format by default. Compare tokens per <b>solved request</b> before and after, not tokens per call.' },
    { title: 'Better description, worse results', symptom: 'Somebody improves the text of <code>get_case_brief</code>. The next day the agent answers questions about lists with a loop of forty single-case calls.', cause: 'Descriptions compete. Making one tool more attractive takes requests away from its neighbours. Nobody ran the evaluation, because “only a text” had changed.', fix: 'Treat descriptions as code: version control, review, a selection test on the <b>whole</b> tool set, and a version number in the trace. See <a href="agent-testing.html">testing agents</a>.' }
  ],
  puzzles: [
    { kind: 'predict', lang: 'python', q: 'Sixty tools of 220 tokens each. Compare five turns with all of them loaded against tool search. How many definition tokens are sent to the context?', code: `CATALOGUE = {f"svc{i}_op{j}": 220 for i in range(6) for j in range(10)}   # 60 tools, 220 tokens each
ALWAYS = ["svc0_op0", "svc0_op1", "svc1_op0"]
SEARCH_TOOL = 180

def eager(turns):
    return turns * sum(CATALOGUE.values())

def deferred(turns, found_at_turn):
    """Found tools enter the context on the turn they are found, and stay."""
    base = SEARCH_TOOL + sum(CATALOGUE[t] for t in ALWAYS)
    return sum(base + sum(n * 220 for at, n in found_at_turn if at <= t) for t in range(1, turns + 1))

print(eager(5), deferred(5, [(2, 3), (4, 2)]))`, options: ['66000 7720', '13200 7720', '66000 4200', '66000 5300'], answer: 0, run: true, expect: '66000 7720', explain: 'Eager: 60 × 220 = 13,200 tokens on each of five turns. Deferred: a base of 180 + 3 × 220 = 840 per turn, plus three tools from turn 2 and two more from turn 4. The numbers are parameters of the exercise. The search itself costs extra calls and may miss a tool, so it is worth it only for large sets. Prompt caching lowers the price of repeated definitions but not the space they take.' },
    { kind: 'predict', lang: 'python', q: 'What does the model read after each call?', code: `import difflib

CASES = {"PC-1042": "HELD", "PC-1043": "RELEASED"}
REASONS = ["NAME_MATCH", "LIMIT", "MISSING_DATA"]

def release_check(case_id, reason):
    if reason not in REASONS:
        near = difflib.get_close_matches(reason.upper().replace(" ", "_"), REASONS, n=1)
        hint = f" Did you mean {near[0]}?" if near else ""
        return f"reason must be one of {', '.join(REASONS)}.{hint}"
    if case_id not in CASES:
        return f"No case {case_id}."
    return "ok" if CASES[case_id] == "HELD" else f"{case_id} is already {CASES[case_id]}."

for args in (("PC-1042", "name match"), ("PC-1043", "LIMIT"), ("PC-9", "fraud")):
    print(release_check(*args))`, options: ['reason must be one of NAME_MATCH, LIMIT, MISSING_DATA. Did you mean NAME_MATCH?\nPC-1043 is already RELEASED.\nreason must be one of NAME_MATCH, LIMIT, MISSING_DATA.', 'ok\nPC-1043 is already RELEASED.\nNo case PC-9.', 'reason must be one of NAME_MATCH, LIMIT, MISSING_DATA. Did you mean NAME_MATCH?\nPC-1043 is already RELEASED.\nNo case PC-9.', 'reason must be one of NAME_MATCH, LIMIT, MISSING_DATA.\nok\nreason must be one of NAME_MATCH, LIMIT, MISSING_DATA.'], answer: 0, run: true, expect: 'reason must be one of NAME_MATCH, LIMIT, MISSING_DATA. Did you mean NAME_MATCH?\nPC-1043 is already RELEASED.\nreason must be one of NAME_MATCH, LIMIT, MISSING_DATA.', explain: 'The first call gets a suggestion, the second learns the real state. In the third, two things are wrong but only the first is reported, so the model needs one more round. It is better to collect all validation errors and return them together. Notice that the tool <b>suggests</b> NAME_MATCH and does not silently use it. For a write, guessing is the wrong kind of help.' },
    { kind: 'predict', lang: 'python', q: 'Two previews of the same case, then four commits. What is printed?', code: `class Desk:
    def __init__(self):
        self.version, self.status, self.previews, self.effects = 3, "HELD", {}, 0

    def preview(self):
        pid = f"p{len(self.previews) + 1}"
        self.previews[pid] = {"version": self.version, "done": False}
        return pid

    def commit(self, pid):
        p = self.previews.get(pid)
        if p is None:
            return "unknown"
        if p["done"]:
            return "repeated"
        if p["version"] != self.version or self.status != "HELD":
            return "changed"
        self.status, self.version, p["done"] = "RELEASED", self.version + 1, True
        self.effects += 1
        return "released"

d = Desk()
a, b = d.preview(), d.preview()
print([d.commit(a), d.commit(a), d.commit(b), d.commit("PC-1042")], d.effects)`, options: ["['released', 'released', 'changed', 'unknown'] 2", "['released', 'repeated', 'changed', 'unknown'] 1", "['released', 'repeated', 'released', 'unknown'] 2", "['released', 'changed', 'changed', 'unknown'] 1"], answer: 1, run: true, expect: "['released', 'repeated', 'changed', 'unknown'] 1", explain: 'The second commit of the same preview is a retry: same answer, no second effect. The second preview was made for version 3, and the case is now at version 4, so it is refused. A case id is not a preview id. Note the order of the checks: “done” comes before “changed”, otherwise a harmless retry would look like a conflict.' },
    { kind: 'predict', lang: 'python', q: 'One case is released between page 1 and page 2. Is PC-1004 seen with offset paging, and with keyset paging?', code: `ROWS = [f"PC-{1000 + i}" for i in range(1, 8)]          # 7 open cases

def offset_page(rows, page, size):
    return rows[page * size:(page + 1) * size]

def keyset_page(rows, after, size):
    return [r for r in rows if r > after][:size]

seen_o = offset_page(ROWS, 0, 3)
seen_k = keyset_page(ROWS, "", 3)
now = [r for r in ROWS if r != "PC-1002"]               # one case is released between the calls
seen_o += offset_page(now, 1, 3)
seen_k += keyset_page(now, seen_k[-1], 3)
print("PC-1004" in seen_o, "PC-1004" in seen_k, len(seen_o), len(seen_k))`, options: ['True True 6 6', 'False True 6 6', 'False False 5 6', 'True False 6 5'], answer: 1, run: true, expect: 'False True 6 6', explain: 'With offsets, removing one row from page 1 moves everything up by one, and PC-1004 falls through the gap. Keyset paging asks for “after PC-1003” and does not care. Agents make this worse, because minutes can pass between two pages while the model works on the first.' },
    { kind: 'concept', q: 'Which set of tools is best for “Why is PC-1042 on hold, and who is the creditor?”', options: ['<code>get_case</code>, <code>get_party</code>, <code>get_events</code>', '<code>call_api(method, path, body)</code>', '<code>get_case_brief(case_id, detail)</code>', '<code>execute_sql(query)</code>'], answer: 2, explain: 'It is one question, so it is one call. The server resolves the creditor id into a name. The generic tools move the work of an integration programmer into every single run.' },
    { kind: 'concept', q: 'A tool needs a customer. The user says “Nordwind”. What should the argument be?', options: ['A free-text name; the tool takes the first match', 'The internal numeric id; the model must know it', 'An id such as <code>CU-301</code>, plus a search tool that returns ids with names and cities', 'The full customer record as JSON'], answer: 2, explain: 'Names are not unique, so a write must use an id. The model gets it from a search result that shows enough to tell two Nordwinds apart. If the search returns several, the agent should ask the user.' },
    { kind: 'concept', q: 'An agent must compare 3,000 payments with a list and report the differences. What fits best?', options: ['Page through all rows with the list tool', 'One tool that does the comparison on the server, or code execution in a sandbox', 'A larger model', 'Raise the page size to 3,000'], answer: 1, explain: 'Rows that the model does not need to read should not enter the context. If the task repeats, build a tool. If the tasks vary a lot, let the model write code that calls the tools and returns only the differences. The sandbox then needs its own limits and permissions.' },
    { kind: 'concept', q: 'Selection accuracy is 95%, but <code>commit_release</code> was chosen once although a preview was wanted. What do you do?', options: ['Nothing, 95% is good', 'Write “IMPORTANT: always preview first” in capitals', 'Make sure the commit cannot work without a valid <code>preview_id</code>, then improve the description', 'Remove the preview'], answer: 2, explain: 'An average hides the one mistake that matters. The structure must make the wrong choice harmless: without a preview the commit returns an error that says what to do. Words only make it rarer.' }
  ],
  interview: [
    { lvl: 'core', q: 'How do you turn an existing REST service into tools for an agent?', a: '<p>I start with real user requests, not with the API. I group them into a few tasks and write one tool per task. The tool calls the existing endpoints, resolves ids into names, returns only what the task needs and translates errors into sentences. Reads come first. Writes follow with preview, version check and idempotency. Then I measure on a fixed set of requests before I add more tools.</p>' },
    { lvl: 'core', q: 'What makes a good tool description?', a: '<p>It says what the tool does, when to use it, when not to, and which tool to take instead. It explains arguments with an example value and states limits, such as “at most 25 rows”. It uses the words of the users. It does not contain marketing or shouting.</p>', fu: 'How do you know it is good? By selection accuracy on a graded set, not by reading it.' },
    { lvl: 'core', q: 'Why are enums and patterns better than instructions?', a: '<p>They are visible to the model and checked by code. With strict or schema-constrained tool calls, where the provider offers them, a wrong value cannot even be produced. An instruction is a wish. Still validate in the service, because a correct format can hold a wrong value.</p>' },
    { lvl: 'core', q: 'How should a tool report an error?', a: '<p>In a form the model can act on: what was wrong, what is allowed, what to do next, and whether to retry. “Rate limited, wait 30 s, then retry once.” “The user may not see this case. Do not retry; tell the user.” No stack trace, no SQL, no internal host names. Technical details go to the log with an id.</p>' },
    { lvl: 'core', q: 'How big may a tool result be?', a: '<p>As small as the next decision allows. The result stays in the history and is paid for on every later turn. I set a page size and a hard cap, return a concise form by default, and say clearly when something was cut. Large data goes to a file or a handle that other tools can use. See <a href="agent-context-engineering.html">context engineering</a>.</p>' },
    { lvl: 'deep', q: 'Design a safe write tool for releasing a held payment.', a: '<p><code>preview_release(case_id)</code> checks rights and state, stores a row with user, case version and expiry, and returns a summary with a <code>preview_id</code>. The application shows the summary to a person. <code>commit_release(preview_id)</code> locks the row, checks owner, expiry and version, updates the case with a condition, marks the preview as done and answers. A repeat gives the same answer. The service keeps its own rules, such as four-eyes approval and limits.</p>', fu: 'Is the preview an approval? No. The model could commit at once. If a person must agree, the approval is a separate record that the commit checks. See <a href="agent-durable-approval.html">human approval</a>.' },
    { lvl: 'deep', q: 'SQL tool or named tools?', a: '<p>Named tools for known questions: testable, cheap and safe. An SQL tool for open analysis, never on the service’s tables. I give it views with clear names and comments, a read-only role, row-level security, a statement timeout, a row cap, and a log of each query. A parser that blocks “dangerous” words is an extra, not the protection.</p>', fu: 'What about views and row-level security in Postgres? A view runs with its owner’s rights unless you set <code>security_invoker</code> (PostgreSQL 15 and later), so a plain view can bypass the policy.' },
    { lvl: 'deep', q: 'You have 300 internal tools. What now?', a: '<p>First ask whether one agent needs them all. Usually each agent needs ten. Then remove duplicates and fold chains. If many remain, use tool search: the model sees a search tool and a few core tools, and definitions load when they are found. Clear names and prefixes matter more then, because the search works on them. Measure how often the search finds the right tool: a tool that is not found cannot be chosen.</p>' },
    { lvl: 'deep', q: 'When is code execution better than many tool calls?', a: '<p>When the steps are mechanical: loops, filters, joins, large intermediate data. The model writes one program, the data flows inside the sandbox, and only the result comes back. The price is a sandbox with limits on time, memory and network, harder approvals, because one program can contain many calls, and harder tracing. I keep writes as separate, visible tool calls.</p>' },
    { lvl: 'deep', q: 'Where does authorisation belong when a model calls the tool?', a: '<p>In the service and the database, with the identity of the user from the verified token. The tool layer never accepts a user or tenant as an argument. Hiding a tool from the list helps selection but is not a control, because a model or a client can still send the name. Details in <a href="mcp-servers-production.html">building and securing MCP servers</a>.</p>' },
    { lvl: 'core', q: 'How do you measure tool quality?', a: '<p>From traces of a graded set: <b>recall</b> per tool (picked when it was wanted), <b>precision</b> (right when it was picked), error rate, calls per solved request and tokens per result. In production I also watch repeated identical calls, chains that always occur together, and tools nobody uses. The last two tell me what to fold and what to delete.</p>' },
    { lvl: 'deep', q: 'How do you version tools?', a: '<p>A trace must say which text and schema the model saw, so I record a hash of the tool set. Optional additions are fine. A changed meaning gets a new name next to the old one. Runs that wait for days, for example for an approval, may resume with an old call, so the server accepts the old form until those runs are finished.</p>' },
    { lvl: 'deep', q: 'The tool result contains text from a customer. Is that a problem?', a: '<p>Yes, it is untrusted input that the model will read. A payment reference can contain an instruction. I mark such fields as data, return as few of them as possible, and make sure that nothing dangerous can follow without a check outside the model. I test with a harmless canary sentence. See <a href="agent-security.html">agent security</a>.</p>' },
    { lvl: 'core', q: 'Where do the facts on this page come from?', a: '<p>Checked on 27 December 2026. The code was run with Python 3.13, psycopg 3.3, PostgreSQL 16, and with Spring AI 2.1.1 on Spring Boot 4.2.1 and Java 21. The commit test starts eight parallel commits of one preview and finds exactly one effect.</p><p>Design advice was compared with these guides, which we saw as search extracts and did not open in full:</p><ul><li><a href="https://www.anthropic.com/engineering/writing-tools-for-agents" target="_blank" rel="noopener">Anthropic: Writing effective tools for agents</a>, <a href="https://www.anthropic.com/engineering/advanced-tool-use" target="_blank" rel="noopener">advanced tool use</a> and <a href="https://www.anthropic.com/engineering/code-execution-with-mcp" target="_blank" rel="noopener">code execution with MCP</a></li><li><a href="https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool" target="_blank" rel="noopener">Claude tool search</a>: the advice to keep three to five tools loaded</li><li><a href="https://developers.openai.com/api/docs/guides/function-calling" target="_blank" rel="noopener">OpenAI function calling</a>: fewer than 20 functions as a soft target</li></ul><p>Read directly: <a href="https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2026-07-28/server/tools.mdx" target="_blank" rel="noopener">MCP specification: tools</a>. The numbers in the lab and in the puzzles are ours and only show how to calculate.</p>' }
  ],
  code: [
    { title: '1. Preview and commit: the table (Postgres)', lang: 'sql', code: `-- A preview is a row: what was shown, to whom, for which version of the case. Its id is the idempotency key.
CREATE TABLE desk.release_preview (
  preview_id   uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    text        NOT NULL DEFAULT current_setting('app.tenant'),
  subject      text        NOT NULL,
  case_id      text        NOT NULL,
  case_version int         NOT NULL,
  expires_at   timestamptz NOT NULL DEFAULT now() + interval '10 minutes',
  committed_at timestamptz,
  FOREIGN KEY (tenant_id, case_id) REFERENCES desk.payment_case
);
ALTER TABLE desk.release_preview ENABLE ROW LEVEL SECURITY;
CREATE POLICY one_tenant ON desk.release_preview USING (tenant_id = current_setting('app.tenant', true));

-- The write tools get their own login. It can change two columns of a case and nothing else about it.
CREATE ROLE mcp_writer LOGIN PASSWORD 'from-the-secret-store';
ALTER ROLE mcp_writer SET statement_timeout = '3s';
GRANT USAGE ON SCHEMA desk TO mcp_writer;
GRANT SELECT (tenant_id, case_id, status, hold_reason, amount, currency, creditor, version),
      UPDATE (status, version) ON desk.payment_case TO mcp_writer;
GRANT SELECT, INSERT, UPDATE (committed_at) ON desk.release_preview TO mcp_writer;`, note: 'Run on PostgreSQL 16, on top of the read model from <a href="mcp-servers-production.html">the MCP server page</a>.' },
    { title: '2. Two write tools (Python)', lang: 'python', code: `"""Two tools instead of one: preview_release shows, commit_release does. psycopg 3, no framework."""
from contextlib import contextmanager
from uuid import UUID
import psycopg
from psycopg.rows import dict_row

class ToolError(Exception):
    """Its text goes to the model, so it says what to do next. Every other exception stays in our log."""

@contextmanager
def session(dsn: str, tenant: str):                       # tenant and subject come from the verified token
    with psycopg.connect(dsn, row_factory=dict_row) as db:                    # one transaction per tool call
        db.execute("SELECT set_config('app.tenant', %s, true)", (tenant,))
        yield db

def preview_release(dsn: str, tenant: str, subject: str, case_id: str) -> dict:
    """Show what releasing a held payment would do. Changes nothing. Show the summary to the user, then,
    if they agree, call commit_release with the preview_id."""
    with session(dsn, tenant) as db:
        c = db.execute("SELECT case_id, status, amount, currency, creditor, version FROM desk.payment_case"
                       " WHERE case_id = %s", (case_id,)).fetchone()
        if c is None:
            raise ToolError(f"No case {case_id}. Use find_held_payments to see the open cases.")
        if c["status"] != "HELD":
            raise ToolError(f"{case_id} is already {c['status']}. Nothing to release.")
        p = db.execute("INSERT INTO desk.release_preview (subject, case_id, case_version) VALUES (%s,%s,%s)"
                       " RETURNING preview_id::text", (subject, case_id, c["version"])).fetchone()
        return {"preview_id": p["preview_id"], "valid_minutes": 10,
                "summary": f"Release {case_id}: {c['currency']} {c['amount']:,.2f} to {c['creditor']}"}

def commit_release(dsn: str, tenant: str, subject: str, preview_id: str) -> dict:
    """Release the payment shown by preview_release. Safe to repeat with the same preview_id."""
    try:
        UUID(preview_id)
    except ValueError:
        raise ToolError("preview_id must be the id returned by preview_release, not a case id.") from None
    with session(dsn, tenant) as db:
        p = db.execute("SELECT *, expires_at < now() AS expired FROM desk.release_preview"
                       " WHERE preview_id = %s AND subject = %s FOR UPDATE", (preview_id, subject)).fetchone()
        if p is None:
            raise ToolError("Unknown preview_id. Call preview_release first.")
        if p["committed_at"]:                              # a retry after a lost reply: same answer, no second effect
            return {"case_id": p["case_id"], "status": "RELEASED", "repeated": True}
        if p["expired"]:
            raise ToolError("This preview is older than 10 minutes. Call preview_release again.")
        done = db.execute("UPDATE desk.payment_case SET status = 'RELEASED', version = version + 1"
                          " WHERE case_id = %s AND version = %s AND status = 'HELD' RETURNING version",
                          (p["case_id"], p["case_version"])).fetchone()
        if done is None:
            raise ToolError(f"{p['case_id']} changed after the preview. Call preview_release again and show the "
                            "user the new summary. Do not commit without a new yes.")
        db.execute("UPDATE desk.release_preview SET committed_at = now() WHERE preview_id = %s", (preview_id,))
        return {"case_id": p["case_id"], "status": "RELEASED", "repeated": False}`, note: 'Tests against a real database: a repeated commit, a case changed after the preview, another user’s preview, and eight commits at once. All give at most one effect.' },
    { title: '3. Three endpoints, one tool (Spring AI)', lang: 'java', code: `package demo;

import java.math.BigDecimal;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.springframework.ai.tool.annotation.*;
import org.springframework.http.HttpStatusCode;
import org.springframework.web.client.*;

/** Three REST endpoints stay as they are. The model sees one task: "brief me on this case". */
class CaseBriefTool {

  enum Detail { CONCISE, FULL }
  record CaseDto(String id, String status, String reason, BigDecimal amount, String currency, String creditorId, int version) {}
  record PartyDto(String id, String name, String country) {}
  record EventDto(String at, String text) {}
  record Brief(String summary, int version, @Nullable List<String> events, @Nullable String hint) {}

  private final RestClient api;
  CaseBriefTool(RestClient api) { this.api = api; }

  @Tool(name = "get_case_brief", description = """
      Explain one held payment: status, reason, amount, creditor and what happened last.
      Use this before you answer any question about a single case. For a list use find_held_payments.""")
  Brief brief(
      @ToolParam(description = "Payment case id, e.g. PC-1042. Not a customer name.") String caseId,
      @ToolParam(required = false, description = "CONCISE (default) or FULL, which adds the last events") Detail detail) {
    if (!caseId.matches("PC-\\\\d{1,9}"))
      throw new IllegalArgumentException("caseId looks like PC-1042, got '" + caseId + "'. Find it with find_held_payments.");
    var c = get("/cases/{id}", CaseDto.class, caseId);
    var p = get("/parties/{id}", PartyDto.class, c.creditorId());         // ids resolved here, the model reads names
    var line = "%s is %s (%s): %s %s to %s, %s".formatted(c.id(), c.status(), c.reason(), c.currency(),
        c.amount().toPlainString(), p.name(), p.country());
    if (detail != Detail.FULL) return new Brief(line, c.version(), null, "Ask with detail=FULL for the last events.");
    var events = List.of(get("/cases/{id}/events?limit=5", EventDto[].class, caseId));
    return new Brief(line, c.version(), events.stream().map(e -> e.at() + " " + e.text()).toList(), null);
  }

  /** HTTP status codes become sentences the model can act on. Bodies and stack traces go to the log only. */
  private <T> T get(String path, Class<T> type, String id) {
    return api.get().uri(path, id).retrieve()
        .onStatus(HttpStatusCode::isError, (rq, rs) -> {
          throw new IllegalStateException(switch (rs.getStatusCode().value()) {
            case 404 -> "Nothing found for " + id + ". Use find_held_payments to see the open cases.";
            case 403 -> "The user may not see " + id + ". Do not retry; tell the user.";
            case 429 -> "The case service is busy. Wait " + rs.getHeaders().getFirst("Retry-After") + " s, then retry once.";
            default -> "The case service failed. Retry once, then tell the user it is not available.";
          });
        }).body(type);
  }
}`, note: 'Run with Spring AI 2.1.1. The tests use a mock REST server and check the brief itself, a wrong id, and the sentences for 404 and 429.' },
    { title: '4. Which tools hurt? (Python)', lang: 'python', code: `"""Which tools hurt? Read it from the traces you already have. Standard library only."""
from collections import defaultdict

# One row per tool call from a graded run: expected tool, chosen tool, error flag, result tokens.
CALLS = [
    ("get_case_brief",     "get_case_brief",     False, 90),
    ("get_case_brief",     "find_held_payments", False, 1450),     # took the list tool for one case
    ("get_case_brief",     "get_case_brief",     False, 85),
    ("find_held_payments", "find_held_payments", True,  60),       # hold_reason="name match"
    ("find_held_payments", "find_held_payments", False, 1500),
    ("preview_release",    "preview_release",    False, 70),
    ("preview_release",    "commit_release",     True,  40),       # skipped the preview
]

def report(calls):
    stats = defaultdict(lambda: {"wanted": 0, "right": 0, "chosen": 0, "errors": 0, "tokens": 0})
    for want, got, error, tokens in calls:
        stats[want]["wanted"] += 1
        stats[want]["right"] += want == got
        stats[got]["chosen"] += 1
        stats[got]["errors"] += error
        stats[got]["tokens"] += tokens
    for name, s in sorted(stats.items()):
        recall = f"{s['right']}/{s['wanted']}" if s["wanted"] else "-"
        precision = f"{s['right']}/{s['chosen']}" if s["chosen"] else "-"
        avg = s["tokens"] // max(1, s["chosen"])
        print(f"{name:<19} picked when wanted {recall:<4} right when picked {precision:<4} errors {s['errors']} avg tokens {avg}")

report(CALLS)`, note: 'Prints for example <code>get_case_brief picked when wanted 2/3, right when picked 2/2</code> and an average of 1,003 tokens for <code>find_held_payments</code>. The rows are sample data; feed it your own traces.' }
  ]
});
