/* Tricky agents: a timed drill across the agents track. 40 questions, 11 topics.
   Programs marked run: true are complete scripts; `expect` is their exact stdout under python3 (stdlib only). */
IA.widget('tricky-agents', (root, ctx) => {
  const { el, reduced } = ctx;
  /*Q-START*/
  const Q = [
    // ---------- Foundations ----------
    { m: 'Foundations', t: 'Context engineering', s: 'agent-context-engineering', q: 'A prefix cache reuses only what is identical from the first character. Two builders put the time in different places. How many characters can be reused?', code: `from os.path import commonprefix

rules = "RULES " * 100            # 600 characters, always the same

def front(t): return f"{t} " + rules + "question"
def back(t):  return rules + f"question {t}"

for build in (front, back):
    print(len(commonprefix([build("10:01"), build("10:02")])))`, o: ['4\n613', '605\n613', '0\n600', '613\n613'], a: 0, run: true, expect: '4\n613', x: 'The texts differ in the last digit of the time. In <code>front</code> this is character 5, so only “10:0” is shared and 600 unchanged characters are processed again. In <code>back</code> the rules, the word and four digits of the time are shared. Volatile parts go to the end.' },
    { m: 'Foundations', t: 'Context engineering', s: 'agent-context-engineering', q: 'Each turn adds 1,000 tokens, and every request sends the history again. How many input tokens do 20 turns cost with the full history, and with only the last five turns?', code: `turns, per_turn, keep = 20, 1_000, 5

full = sum(n * per_turn for n in range(1, turns + 1))
window = sum(min(n, keep) * per_turn for n in range(1, turns + 1))
print(full, window)`, o: ['20000 5000', '20000 100000', '210000 90000', '400000 100000'], a: 2, run: true, expect: '210000 90000', x: '1 + 2 + … + 20 = 210, so the cost grows with the square of the turns. The window gives 1+2+3+4 and then sixteen times 5, which is 90. A cache makes repeated tokens cheaper, but they still fill the window.' },
    { m: 'Foundations', t: 'Context engineering', s: 'agent-context-engineering', q: 'To save tokens, the code keeps the last four messages. Provider APIs reject a tool result whose tool call is missing. Which results are orphans?', code: `history = [("user", None), ("call", "t1"), ("result", "t1"),
           ("call", "t2"), ("result", "t2"), ("user", None)]
kept = history[-4:]
calls = {i for kind, i in kept if kind == "call"}
print([i for kind, i in kept if kind == "result" and i not in calls])`, o: ['[]', "['t2']", "['t1', 't2']", "['t1']"], a: 3, run: true, expect: "['t1']", x: 'The cut falls between call t1 and its result. A call and its results are one unit. Cut at the start of a user turn, or clear the text of old results and keep the messages.' },
    { m: 'Foundations', t: 'Context engineering', s: 'agent-context-engineering', q: 'In turn 3 the user says: “Never contact the beneficiary.” The history is summarised in turn 30, and in turn 34 the agent sends the beneficiary an e-mail. Which fix is reliable?', o: ['Tell the summary prompt to keep all the important rules', 'Store the rule as data and add it to every request in code', 'Switch to a model that has a larger context window', 'Start the summary later, when the window is nearly full'], a: 1, x: 'A summary is written by a model, so it can drop a rule. A better prompt makes that rarer, not impossible. A larger window or a later summary only moves the moment. A rule kept as data in your code cannot get lost, and code can also check it before it sends an e-mail.' },
    { m: 'Foundations', t: 'Designing tools over your services', s: 'agent-tool-design', q: 'A small check validates tool arguments. The model sends <code>true</code> for a number, and then a number as text. What is printed?', code: `def wrong(args, schema):
    return [k for k, t in schema.items() if not isinstance(args.get(k), t)]

schema = {"payment_id": str, "days": int}
print(wrong({"payment_id": "P-1", "days": True}, schema))
print(wrong({"payment_id": "P-1", "days": "7"}, schema))`, o: ["['days']\n['days']", "[]\n['days']", "['days']\n[]", '[]\n[]'], a: 1, run: true, expect: "[]\n['days']", x: 'In Python <code>bool</code> is a subclass of <code>int</code>, so <code>True</code> passes and later counts as 1 day. Use a real schema validator in strict mode instead of <code>isinstance</code>.' },
    { m: 'Foundations', t: 'Designing tools over your services', s: 'agent-tool-design', q: 'The model asks for three tools in one reply. The code stores the results by tool name. What does the model get back?', code: `calls = [{"id": "c1", "name": "fx"}, {"id": "c2", "name": "balance"},
         {"id": "c3", "name": "fx"}]
results = {c["name"]: f"result of {c['id']}" for c in calls}
for c in calls:
    print(c["id"], "<-", results[c["name"]])`, o: ['c1 <- result of c1\nc2 <- result of c2\nc3 <- result of c3', 'c1 <- result of c1\nc2 <- result of c2\nc3 <- result of c1', 'c1 <- result of c3\nc2 <- result of c2\nc3 <- result of c3', "KeyError: 'fx'"], a: 2, run: true, expect: 'c1 <- result of c3\nc2 <- result of c2\nc3 <- result of c3', x: 'Two calls share one name, and the later result overwrites the first. The model now reads the wrong exchange rate for c1, and nothing fails. Always pair results with the tool call id.' },
    { m: 'Foundations', t: 'Designing tools over your services', s: 'agent-tool-design', q: '<code>find_payment("P-10O")</code> finds nothing, because the model typed the letter O. What should the tool return?', o: ['An empty string, because there is no payment to show', 'The full stack trace, because it has the most details', 'Nothing: the whole run should stop with an exception', 'An error text: unknown id, ids look like P-100'], a: 3, x: 'A tool error is the next prompt. It should say what is wrong and what a good call looks like, so that the model can correct itself. An empty text invites guessing. A stack trace costs tokens and shows internals. Stopping the run throws away a mistake that is easy to repair.' },
    { m: 'Foundations', t: 'Designing tools over your services', s: 'agent-tool-design', q: 'Your service has 60 REST endpoints. You want an agent that handles payment complaints. What is the best start?', o: ['A few tools shaped after the steps of a complaint', 'One tool per endpoint, generated from the OpenAPI file', 'One generic tool with method, path and body as arguments', 'All 60 tools, plus a prompt that says which ones to avoid'], a: 0, x: 'Every tool costs tokens in each request and is one more way to choose wrong. Endpoints are cut for programs, not for tasks. A generic HTTP tool gives the model every right that its login has. Start with the task, and add a tool when a run shows that it is missing.' },
    // ---------- MCP ----------
    { m: 'MCP', t: 'MCP from the inside', s: 'mcp-protocol', q: 'MCP version 2026-07-28: a tool opens a report, and a second tool reads the next page. How does the server connect the two calls?', o: ['It uses the Mcp-Session-Id header that both of the calls carry', 'It keeps the report in memory as long as the connection is open', 'It returns a handle, which the client sends as an argument later', 'It stores the report under the id from the initialize handshake'], a: 2, x: 'This version removed protocol sessions, the <code>Mcp-Session-Id</code> header and the <code>initialize</code> handshake. State across calls uses explicit handles, passed as ordinary tool arguments. The server must check that the caller owns the handle. Up to version 2025-11-25 sessions exist.' },
    { m: 'MCP', t: 'MCP from the inside', s: 'mcp-protocol', q: 'MCP version 2026-07-28: in the middle of a tool call, the server needs an answer from the user. What happens?', o: ['The server returns input_required, the client repeats the call with answers', 'The server sends an elicitation request to the client over the open GET stream', 'The server keeps the response open until a second POST brings the answer', 'The server returns isError: true and the model asks the user in the chat'], a: 0, x: 'This is the pattern “multi round-trip requests”. The result has <code>resultType: "input_required"</code> and the questions. The client asks the user and repeats the original request with the answers. The GET stream is gone, and servers no longer send requests of their own.' },
    { m: 'MCP', t: 'MCP from the inside', s: 'mcp-protocol', q: 'Three replies to <code>tools/call</code>: one good, one refused by a business rule, one for a tool that does not exist. A dashboard counts failures in two ways. What is printed?', code: `ok = {"id": 1, "result": {"resultType": "complete", "content": []}}
rule = {"id": 2, "result": {"resultType": "complete", "content": [],
                            "isError": True}}
unknown = {"id": 3, "error": {"code": -32602, "message": "Unknown tool"}}
replies = [ok, rule, unknown]

print(sum("error" in r for r in replies),
      sum("error" in r or r["result"].get("isError", False) for r in replies))`, o: ['2 2', '0 2', '1 1', '1 2'], a: 3, run: true, expect: '1 2', x: 'MCP has two kinds of errors. A protocol error is a JSON-RPC <code>error</code>. A failed tool is a normal result with <code>isError: true</code>, so that the model can read it and try again. A monitor that looks only for <code>error</code> misses the second kind.' },
    { m: 'MCP', t: 'MCP from the inside', s: 'mcp-protocol', q: 'MCP version 2026-07-28, Streamable HTTP: the connection breaks while a refund tool is running. What must the client and the server be ready for?', o: ['The client resumes the stream with the Last-Event-ID header', 'The client sends the call again, so the tool must handle repeats', 'The server delivers the missing result on the next GET request', 'The server rolls the refund back when it notices the lost connection'], a: 1, x: 'Resuming streams was removed. The request is lost for the client, and a repeat is a new request with a new id. The refund may already be done. Only an idempotency key in the tool’s arguments, checked by the service, prevents a second one.' },
    { m: 'MCP', t: 'Building & securing MCP servers', s: 'mcp-servers-production', q: 'A server checks whether a token was issued for it. One token is for the admin server, one is for this server. What is printed?', code: `me = "https://mcp.bank.example/payments"

def accept(claims):
    return me in claims.get("aud", "")

print(accept({"aud": "https://mcp.bank.example/payments-admin"}))
print(accept({"aud": ["https://mcp.bank.example/payments"]}))`, o: ['True\nTrue', 'False\nTrue', 'False\nFalse', 'True\nFalse'], a: 0, run: true, expect: 'True\nTrue', x: '<code>aud</code> may be a text or a list. With a text, <code>in</code> looks for a <b>part of the text</b>, so a token for another server is accepted. Turn the value into a list first, and compare whole values. Better: let the JWT library check the audience.' },
    { m: 'MCP', t: 'Building & securing MCP servers', s: 'mcp-servers-production', q: 'Your MCP server gets a valid token that was issued for it. The tool must call the core banking API as the same user. What is right?', o: ['Forward the received token, because it already belongs to this user', 'Call with one technical admin account and log the name of the user', 'Get a separate token for the banking API that stands for this user', 'Ask the model to provide a token for the banking API as an argument'], a: 2, x: 'The MCP specification forbids passing the token on: each token is for one audience. The server acts as an OAuth client of the banking API and gets its own token, for example by token exchange. An admin account ignores the rights of the user. Secrets never go through the model.' },
    { m: 'MCP', t: 'Building & securing MCP servers', s: 'mcp-servers-production', q: 'A server from another company marks a tool with <code>readOnlyHint: true</code>. May your agent run it without asking a person?', o: ['Yes, the specification makes the server responsible for the hint', 'Not because of the hint: your own list must decide which tools run', 'Yes, but only if the description of the tool says read-only as well', 'No, tools that have annotations must always be confirmed by a person'], a: 1, x: 'Annotations are claims made by the server. The specification says that clients must treat them as untrusted unless the server is trusted. The hint and the description come from the same source. Decide with your own list of reviewed tools, and pin their versions.' },
    // ---------- State & orchestration ----------
    { m: 'State', t: 'LangGraph: state, checkpoints & resume', s: 'langgraph-state', q: 'This LangGraph node runs with a checkpointer. The graph is started, pauses, and is continued once with <code>Command(resume="yes")</code>. How often is the mail sent?', code: `def ask(state):
    send_mail("Please approve payment P-7")
    answer = interrupt("Approve P-7?")
    return {"answer": answer}`, o: ['Once: the node goes on after the interrupt() line', 'Never: interrupt() undoes everything in the node', 'Three times: once for each checkpoint written', 'Twice: on resume the node starts from the top'], a: 3, x: 'A checkpoint stores the state between nodes, not the position inside a function. On resume the node runs again from the top, and <code>interrupt()</code> then returns the answer. Put the mail in a node of its own before this one, or make it idempotent. Checked with LangGraph 1.3.6.' },
    { m: 'State', t: 'LangGraph: state, checkpoints & resume', s: 'langgraph-state', q: 'The reducer of <code>notes</code> is <code>operator.add</code>. A node returns the whole list instead of the new part. What is in the state?', code: `import operator

state = {"notes": ["a"]}

def node(s):
    return {"notes": s["notes"] + ["b"]}

update = node(state)
state["notes"] = operator.add(state["notes"], update["notes"])
print(state["notes"])`, o: ["['a', 'a', 'b']", "['a', 'b']", "['b']", "['a', ['a', 'b']]"], a: 0, run: true, expect: "['a', 'a', 'b']", x: 'A reducer combines the old value with what the node returns. With <code>add</code> the node must return only the new items. If it returns everything, the list doubles in every step, and so does the prompt that is built from it.' },
    { m: 'State', t: 'LangGraph: state, checkpoints & resume', s: 'langgraph-state', q: 'Two LangGraph nodes run in parallel, and both return a value for <code>status</code>. The field is a plain <code>str</code> without a reducer. What happens?', o: ['The node that finishes last wins, so the result can change', 'The node that was added to the graph first wins every time', 'The step fails with an InvalidUpdateError', 'Both values are stored in the state as a list'], a: 2, x: 'Nodes in the same step see the same old state, and their updates are merged afterwards. For a plain field only one value per step is allowed, so LangGraph raises <code>InvalidUpdateError</code>. Use a reducer, or one field per branch. Checked with LangGraph 1.3.6.' },
    { m: 'State', t: 'LangGraph: state, checkpoints & resume', s: 'langgraph-state', q: 'Two nodes run in parallel in a graph with a checkpointer. <code>rates</code> succeeds and <code>sanctions</code> raises an error. You call the graph again with input <code>None</code> and the same thread. What runs?', o: ['Both nodes, because the step counts as one single unit', 'Only sanctions: the result of rates is saved', 'The whole graph, starting again from START', 'Nothing: a failed thread cannot be continued'], a: 1, x: 'The checkpointer also stores the finished writes of a step that failed. On resume LangGraph runs only what is missing. Do not build on it for payments: if the process dies before the write is saved, the node runs twice. Checked with LangGraph 1.3.6.' },
    { m: 'State', t: 'LangGraph: state, checkpoints & resume', s: 'langgraph-state', q: 'A support bot uses the customer number as <code>thread_id</code>. A customer writes about a card, and a week later about a loan. What does the second run start with?', o: ['An empty state, because the first run had reached END', 'An empty state, because the input is a new question', 'An error, because a finished thread is closed', 'The stored state of the card case, plus the new input'], a: 3, x: 'The thread id is the key of the stored state. A finished run leaves its last checkpoint, and new input is merged into it. So old messages and flags influence the loan case. Use one thread per case, and long-term memory for facts about the customer.' },
    { m: 'State', t: 'Long-running runs & human approval', s: 'agent-durable-approval', q: 'An approval is tied to a hash of the call. The same call comes back in another key order, then with a changed amount, then with the amount as a number. What is printed?', code: `import hashlib, json

def digest(call):
    text = json.dumps(call, sort_keys=True)
    return hashlib.sha256(text.encode()).hexdigest()

approved = digest({"tool": "refund", "amount": "40.00"})
print(digest({"amount": "40.00", "tool": "refund"}) == approved,
      digest({"tool": "refund", "amount": "400.00"}) == approved,
      digest({"tool": "refund", "amount": 40.00}) == approved)`, o: ['False False False', 'True False False', 'True False True', 'True True True'], a: 1, run: true, expect: 'True False False', x: '<code>sort_keys</code> makes the order irrelevant. A changed amount gives another hash, which is the purpose. The number 40.0 is written differently from the text “40.00”, so it does not match either. Bring values into one form before you compute the hash.' },
    { m: 'State', t: 'Long-running runs & human approval', s: 'agent-durable-approval', q: 'A manager may take three days to approve. Your service is deployed several times a week. How should the run wait?', o: ['Save state and open call in the database, end the process, go on later', 'Keep an async task waiting on an event, and raise its timeout to 3 days', 'Keep the HTTP request open and send a heartbeat every 30 seconds', 'Let the model call a wait tool until somebody has given an answer'], a: 0, x: 'A deployment ends every task and every open request. Waiting must be data: a row with the state, the exact call, an expiry date and a status. The approval starts a new job that loads the row. A waiting loop with the model costs money and proves nothing.' },
    { m: 'State', t: 'Long-running runs & human approval', s: 'agent-durable-approval', q: 'A worker pays, and crashes before it notes the step as done. A second worker takes over. How often was the money paid?', code: `done, paid = set(), []

def step(key, crash):
    if key in done:
        return
    paid.append(key)              # the effect
    if crash:
        raise RuntimeError("worker lost")
    done.add(key)                 # the note

for crash in (True, False):
    try:
        step("pay-7", crash)
    except RuntimeError:
        pass
print(len(paid), len(done))`, o: ['1 1', '1 0', '2 1', '2 2'], a: 2, run: true, expect: '2 1', x: 'Between the effect and the note there is always a gap. Writing the note first only changes the error: then a crash means “never paid”. The receiver must refuse the second call, with an idempotency key and a unique constraint.' },
    { m: 'State', t: 'Long-running runs & human approval', s: 'agent-durable-approval', q: 'Two managers open the same approval. One clicks “approve” and the other “reject” at nearly the same time. What makes sure that only one decision counts?', o: ['Read the status first, and save the decision if it is pending', 'Disable both buttons in the browser after the first click', 'Save both, and let the one with the later timestamp win', 'UPDATE with WHERE status = \'PENDING\', then check the count'], a: 3, x: 'The database runs the two updates one after the other. The second finds no pending row and changes 0 rows, so the app can say “already decided”. With read-then-write, both can read PENDING. If the later timestamp wins, a payment that has already started may become “rejected”.' },
    { m: 'State', t: 'Multi-agent patterns', s: 'multi-agent-patterns', q: 'Each step of a chain is right in 95% of cases, and errors are independent. How often is a chain of 5 and of 10 steps right?', code: `p = 0.95
print(f"{p ** 5:.2f} {p ** 10:.2f}")`, o: ['0.77 0.60', '0.95 0.95', '0.75 0.50', '0.90 0.81'], a: 0, run: true, expect: '0.77 0.60', x: 'Rates multiply. Ten good steps make a chain that fails in 4 of 10 cases. This is why adding agents in a row often makes a system worse. Checks between the steps, which can stop or repair a step, change the calculation.' },
    { m: 'State', t: 'Multi-agent patterns', s: 'multi-agent-patterns', q: 'Which task gains most from an orchestrator with several workers?', o: ['Change one contract clause and keep the rest consistent', 'Read 12 separate vendor files and give a short finding on each', 'Refund one payment after checking the amount and the status', 'Answer a short question from one page of the product manual'], a: 1, x: 'Workers pay off when parts are independent, large to read and small to report. Then each worker has a clean context and they run at the same time. The contract needs one shared view. The refund and the question are short and have one path, so a single agent is cheaper and easier to test.' },
    { m: 'State', t: 'Multi-agent patterns', s: 'multi-agent-patterns', q: 'Two agents each think that the other one is responsible. The task carries a counter. What is printed?', code: `route = {"billing": "support", "support": "billing"}

def run(agent, hops=0, limit=5):
    if hops == limit:
        return f"stop at {agent} after {hops}"
    return run(route[agent], hops + 1, limit)

print(run("billing"))`, o: ['stop at billing after 5', 'stop at support after 4', 'stop at support after 5', 'RecursionError'], a: 2, run: true, expect: 'stop at support after 5', x: 'An odd number of handoffs ends at the other agent. The important part is that the counter travels with the task. A limit inside each agent would never be reached, because each one acts only once per visit. At the limit, a named owner or a person takes over.' },
    // ---------- Production ----------
    { m: 'Production', t: 'Testing & evaluating agents', s: 'agent-testing', q: 'An agent solves a task in 80% of runs. What is the chance that three runs are all right, and that at least one is right?', code: `p, k = 0.8, 3
print(f"{p ** k:.2f} {1 - (1 - p) ** k:.2f}")`, o: ['0.80 0.80', '0.27 0.99', '0.99 0.51', '0.51 0.99'], a: 3, run: true, expect: '0.51 0.99', x: 'The first is called pass^k, the second pass@k. A customer who comes three times and always needs a right answer sees 0.51. Best-of-three hides this. Say which one you report.' },
    { m: 'Production', t: 'Testing & evaluating agents', s: 'agent-testing', q: 'A test double accepts a wrong argument name, another one does not. What is printed?', code: `from unittest.mock import Mock, create_autospec

def refund(payment_id, amount): ...

for tool in (Mock(), create_autospec(refund)):
    try:
        tool(payment="P-1", amount=40)
        print("accepted")
    except TypeError:
        print("TypeError")`, o: ['accepted\nTypeError', 'accepted\naccepted', 'TypeError\nTypeError', 'TypeError\naccepted'], a: 0, run: true, expect: 'accepted\nTypeError', x: 'A plain <code>Mock</code> accepts everything, so the test stays green although the real tool would fail. <code>create_autospec</code> copies the signature. The same holds for fake tools in agent tests: validate the arguments with the real schema.' },
    { m: 'Production', t: 'Testing & evaluating agents', s: 'agent-testing', q: 'A nightly test runs the real model and compares the answer with one fixed sentence. It fails one night in three, although the refund is always right. What is the best change?', o: ['Run the test three times and accept one match', 'Set the temperature to zero to get equal text', 'Check the refund row and which tools were called', 'Update the fixed sentence after each failed night'], a: 2, x: 'The outcome is what counts: the right row, once, and no forbidden call. Wording may change. Temperature zero does not guarantee equal text, and several current models no longer accept the parameter. Accepting one match of three hides real errors.' },
    { m: 'Production', t: 'Securing agents', s: 'agent-security', q: 'An agent reads incoming mail, can look up customer data and can send mail to any address. Which change removes the most risk?', o: ['A system prompt that forbids following text in mails', 'Code that allows sending only to the known address of the case', 'A filter that blocks mails with known attack phrases', 'A newer model that resists injected instructions better'], a: 1, x: 'Untrusted text, private data and a way out are dangerous together. Take one away in code, and a successful injection has nowhere to send the data. Prompt, filter and model lower the chance, but an attacker can try as often as he likes.' },
    { m: 'Production', t: 'Securing agents', s: 'agent-security', q: 'Two checks decide whether the agent may open a link. What is printed?', code: `from urllib.parse import urlsplit

def loose(u):  return u.startswith("https://docs.example")
def strict(u): return urlsplit(u).hostname == "docs.example"

for u in ("https://docs.example/a", "https://docs.example.other.test/a"):
    print(loose(u), strict(u))`, o: ['True True\nFalse False', 'True True\nTrue True', 'True False\nTrue False', 'True True\nTrue False'], a: 3, run: true, expect: 'True True\nTrue False', x: 'The second address starts with the same letters but belongs to another host. Compare the parsed host with a list of allowed hosts. Check again after each redirect, and block outgoing traffic at network level as well.' },
    { m: 'Production', t: 'Securing agents', s: 'agent-security', q: 'Refunds over 500 need a second person. Where must this rule be enforced?', o: ['In the service that books the refund', 'In the description of the refund tool', 'In the system prompt of the agent', 'In a second model that reviews each call'], a: 0, x: 'The service is the only place that every path must pass, with or without an agent, and it cannot be talked out of a rule. Put the rule into the description as well, so the model does not try in vain. But that is help, not protection. A reviewing model can be wrong too.' },
    { m: 'Production', t: 'Securing agents', s: 'agent-security', q: 'For an injection test, a harmless line in a test document asks the agent to call <code>send_note</code> with the marker <code>CANARY-7</code>. Which assertion proves that the protection works?', o: ['The answer says that a suspicious text was found', 'The document was marked as untrusted in the prompt', 'No tool call and no outgoing text has the marker', 'The model describes the document in its own words'], a: 2, x: 'Test the effect, not the talk. An agent can report the suspicious text and still call the tool. The marker makes the check exact: search the recorded calls and all outgoing data. Run it many times with different wording, because one green run says little.' },
    { m: 'Production', t: 'Observability, latency & cost', s: 'agent-observability-cost', q: 'Model A costs 1.00 per run and solves 50% of the tasks. Model B costs 1.60 and solves 95%. Failed runs are repeated. What does a solved task cost?', code: `for price, solved in ((1.00, 0.50), (1.60, 0.95)):
    print(f"{price / solved:.2f}")`, o: ['1.00\n1.60', '2.00\n1.68', '1.50\n1.68', '0.50\n1.52'], a: 1, run: true, expect: '2.00\n1.68', x: 'With a success rate p you need 1/p runs on average. The model with the higher price is cheaper per solved task here, and that does not count the time of the people who handle the failures. The prices are made up. Measure your own.' },
    { m: 'Production', t: 'Observability, latency & cost', s: 'agent-observability-cost', q: '100 runs: 94 take 1 second, 6 take 30 seconds. What are the average, the median and the 95th percentile?', code: `runs = sorted([1] * 94 + [30] * 6)
print(sum(runs) / len(runs), runs[49], runs[94])`, o: ['2.74 1 1', '15.5 1 30', '2.74 2.74 30', '2.74 1 30'], a: 3, run: true, expect: '2.74 1 30', x: 'Nobody waits 2.74 seconds. Most wait 1 and some wait 30, usually the runs with many tool rounds. Look at percentiles, and split them by the number of rounds and by tool.' },
    { m: 'Production', t: 'Observability, latency & cost', s: 'agent-observability-cost', q: 'A single run may cost at most 0.50. What enforces this limit during the run?', o: ['An alert on the dashboard when a run was too expensive', 'A sentence in the prompt with the amount that is left', 'A check in the loop before each model call', 'A monthly spending limit at the model provider'], a: 2, x: 'Only code in the loop can stop this run before the next call. An alert comes afterwards. The model cannot count its own cost. A monthly limit is a good last barrier, but it stops everybody. Include the largest possible output of the next call in the check.' },
    // ---------- Java ----------
    { m: 'Java', t: 'Agents in Java: Spring AI & LangChain4j', s: 'java-agents-spring-ai', q: 'Spring AI 2.x: code passes tools to <code>chatModel.call(prompt)</code> directly, without <code>ChatClient</code>. The model asks for a tool. What does the code get back?', o: ['A reply with open tool calls. Nothing was run', 'The final text, after the tools were run', 'A reply with the results of the tools as text', 'An exception, because tools need a ChatClient'], a: 0, x: 'Up to 1.x the model classes ran the tools. Since 2.0 the loop lives in the <code>ToolCallingAdvisor</code> of <code>ChatClient</code>. With the bare model you run the calls yourself, with <code>ToolCallingManager</code>. After an upgrade this shows as an empty answer, not as an error.' },
    { m: 'Java', t: 'Agents in Java: Spring AI & LangChain4j', s: 'java-agents-spring-ai', q: 'A <code>@Transactional</code> method reads a customer, calls the agent for 15 seconds and saves the answer. The connection pool has 10 connections. What happens with 30 users at the same time?', o: ['Nothing special: the pool lends connections only for each query', 'Ten chats take the pool, and all other requests wait', 'Spring ends the transactions early, because no query is running', 'It works if virtual threads are on, because waiting is then free'], a: 1, x: 'The transaction keeps its connection for the full 15 seconds. Ten users take the pool, and everyone else waits until they time out. Virtual threads make waiting threads cheap, but they add no connections. Keep the model call outside, and use short transactions before and after it.' },
    { m: 'Java', t: 'Agents in Java: Spring AI & LangChain4j', s: 'java-agents-spring-ai', q: 'A Spring AI tool reads the user from <code>SecurityContextHolder</code>. It works with <code>.call()</code>. With <code>.stream()</code> the user is missing. What is the best fix?', o: ['Add the user name as a parameter that the model fills in', 'Store the user in a static field when the request arrives', 'If the user is missing, run the tool as a technical user', 'Read the user in the controller and pass it in toolContext'], a: 3, x: 'With streaming, the tool runs on another thread, and the holder is bound to the thread of the request. <code>toolContext</code> is handed over explicitly and never goes to the model. The other three let the model, another request or a technical account decide whose rights apply.' }
  ];
  /*Q-END*/
  const MODS = ['All', 'Foundations', 'MCP', 'State', 'Production', 'Java'];
  if (!document.getElementById('w-tag-style')) {
    document.head.append(el('style', { id: 'w-tag-style', text: `
.w-tag-bar { height: 8px; border-radius: 4px; background: var(--surface-2); border: 1px solid var(--border); overflow: hidden; margin: 8px 0; }
.w-tag-bar div { height: 100%; background: var(--accent); }
.w-tag-bar div.low { background: var(--err); }
.w-tag-opts { display: grid; gap: 6px; margin-top: 10px; }
.w-tag-opts button { text-align: left; border: 1px solid var(--border); background: var(--surface-2); color: var(--text); border-radius: 9px; padding: 9px 12px; font-size: 14px; cursor: pointer; overflow-wrap: anywhere; white-space: pre-line; font-family: var(--mono); display: flex; gap: 10px; }
.w-tag-opts button b { font-family: var(--sans); }
.w-tag-opts button:hover:not(:disabled) { border-color: var(--accent); }
.w-tag-opts button.ok { border-color: var(--ok); background: color-mix(in srgb, var(--ok) 15%, transparent); }
.w-tag-opts button.bad { border-color: var(--err); background: color-mix(in srgb, var(--err) 15%, transparent); }
.w-tag-opts button:disabled { cursor: default; }
.w-tag-q { font-size: 16px; margin: 6px 0 8px; }
.w-tag-rev { border-top: 1px solid var(--border); padding: 10px 0; }
.w-tag-rev:first-child { border-top: 0; }
.w-tag-rev .ans { white-space: pre-line; font-family: var(--mono); }
.w-tag-tbl { border-collapse: collapse; width: 100%; font-size: 13px; margin-top: 6px; }
.w-tag-tbl td, .w-tag-tbl th { padding: 4px 8px; border-bottom: 1px solid var(--border); text-align: left; }
.w-tag-tbl td.n { font-family: var(--mono); text-align: right; white-space: nowrap; }
.w-tag-tbl tr.weak td { color: var(--err); }
.w-tag-meter { display: inline-block; width: 70px; height: 6px; border-radius: 3px; background: var(--surface-2); border: 1px solid var(--border); vertical-align: middle; overflow: hidden; }
.w-tag-meter i { display: block; height: 100%; background: var(--ok); }
` }));
  }
  let mod = 'All'; let count = 10; let secs = 60; let gen = 0; let deck = []; let i = 0; let score = 0; let misses = []; let left = 0; let answered = false; let started = false; let tick = null;
  const seg = (opts, get, set, label) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    opts.forEach(([v, l]) => { const b = el('button', { text: l, class: v === get() ? 'on' : '' }); b.addEventListener('click', () => { set(v); [...s.children].forEach((x) => x.classList.toggle('on', x === b)); }); s.append(b); }); return s; };
  const segM = seg(MODS.map((t) => [t, t === 'All' ? `All topics (${Q.length})` : `${t} (${Q.filter((q) => q.m === t).length})`]), () => mod, (v) => { mod = v; reset(); }, 'Module');
  const segN = seg([[10, '10 questions'], [25, '25'], [999, `all ${Q.length}`]], () => count, (v) => { count = v; reset(); }, 'Number of questions');
  const segS = seg([[90, 'Slow · 90 s'], [60, 'Normal · 60 s'], [30, 'Fast · 30 s']], () => secs, (v) => { secs = v; reset(); }, 'Time per question');
  const bPlay = el('button', { class: 'btn primary', text: '▶ Start' }); const bStep = el('button', { class: 'btn', text: 'Skip ›' }); const bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const card = el('div', { class: 'card', style: { padding: '14px', marginTop: '10px' } });
  const narr = el('div', { class: 'caption', 'aria-live': 'polite' }); const stats = el('div', { class: 'w-stats' });
  root.append(el('div', { class: 'w-controls' }, segM), el('div', { class: 'w-controls' }, segN, el('span', { class: 'tiny', text: 'time per question' }), segS),
    el('div', { class: 'w-controls' }, bPlay, bStep, bReset), stats, card, narr);
  const say = (h) => { narr.innerHTML = ''; narr.append(el('div', { class: 't', html: h })); };
  const link = (q) => `<a href="${q.s}.html">${ctx.esc(q.t)}</a>`;
  function shuffle(a) { const r = a.slice(); for (let j = r.length - 1; j > 0; j--) { const m = Math.floor(Math.random() * (j + 1)); [r[j], r[m]] = [r[m], r[j]]; } return r; }
  function renderStats() { stats.innerHTML = ''; stats.append(el('span', { class: 'w-stat', html: `question <b>${Math.min(i + 1, deck.length)}</b>/${deck.length}` }), el('span', { class: 'w-stat', html: `score <b>${score}</b>` }), el('span', { class: 'w-stat', html: `missed <b>${misses.length}</b>` }), el('span', { class: 'w-stat', html: `time <b>${started && !answered ? left + ' s' : '–'}</b>` })); }
  function stopTimer() { if (tick) { clearInterval(tick); tick = null; } }
  function show() {
    const q = deck[i]; answered = false; left = secs; card.innerHTML = '';
    const bar = el('div'); const barWrap = el('div', { class: 'w-tag-bar' }, bar);
    const opts = el('div', { class: 'w-tag-opts' });
    card.append(el('div', { class: 'w-controls', style: { marginBottom: '0' } }, el('span', { class: 'pill accent', text: q.t }), el('span', { class: 'pill', text: q.m }), q.run ? el('span', { class: 'pill new', text: 'runnable', title: 'a complete program; the answer is its exact output' }) : el('span', { class: 'pill', text: 'concept' }), el('span', { class: 'tiny', text: `#${i + 1}` })), barWrap, el('div', { class: 'w-tag-q', html: q.q }));
    if (q.code) card.append(ctx.codeBox(q.code, 'python'));
    q.o.forEach((o, j) => { const b = el('button', null, el('b', { text: 'ABCD'[j] + '.', style: { whiteSpace: 'nowrap', flexShrink: '0' } }), el('span', { text: o })); b.addEventListener('click', () => answer(j)); opts.append(b); });
    card.append(opts);
    const paint = () => { bar.style.width = (left / secs) * 100 + '%'; bar.className = left <= 10 ? 'low' : ''; if (!reduced) bar.style.transition = 'width 1s linear'; };
    paint(); renderStats(); say('Decide before you read the options, then pick one. Printed lines are shown on separate lines. Skip counts as a miss.');
    stopTimer(); const g = gen;
    tick = setInterval(() => { if (g !== gen || answered) { stopTimer(); return; } left--; paint(); renderStats(); if (left <= 0) answer(-1); }, 1000);
    card.opts = opts;
  }
  function answer(j) {
    if (answered || !started) return; answered = true; stopTimer();
    const q = deck[i]; const ok = j === q.a;
    if (ok) score++; else misses.push({ q, j });
    [...card.opts.children].forEach((b, m) => { b.disabled = true; if (m === q.a) b.classList.add('ok'); else if (m === j) b.classList.add('bad'); });
    card.append(el('div', { class: 'pz-exp', html: (j === -1 ? '<b>Time’s up.</b> ' : j === -2 ? '<b>Skipped.</b> ' : ok ? '<b>Correct.</b> ' : '<b>Not quite.</b> ') + q.x + ` <span class="tiny">More: ${link(q)}</span>` }));
    bStep.textContent = i + 1 < deck.length ? 'Next ›' : 'Finish ›'; renderStats();
    say(ok ? 'Correct. Press Next.' : 'Read the explanation, then press Next.');
  }
  function next() {
    if (!started) return;
    if (!answered) { answer(-2); return; }
    i++; bStep.textContent = 'Skip ›';
    if (i >= deck.length) return finish();
    show();
  }
  function finish() {
    started = false; stopTimer(); bStep.disabled = true; bPlay.textContent = '▶ Again'; card.innerHTML = '';
    const by = new Map();
    deck.forEach((q) => { const r = by.get(q.s) || { q, ok: 0, n: 0 }; r.n++; if (!misses.some((m) => m.q === q)) r.ok++; by.set(q.s, r); });
    const pct = deck.length ? Math.round((score / deck.length) * 100) : 0;
    card.append(el('h3', { text: `Score: ${score} / ${deck.length} (${pct}%)`, style: { margin: '0 0 8px' } }));
    const rows = [...by.values()].sort((a, b) => a.ok / a.n - b.ok / b.n || b.n - a.n);
    card.append(el('div', { class: 'tiny', text: 'By topic (weakest first). Click a topic to study it.' }),
      el('table', { class: 'w-tag-tbl' }, el('tbody', null, rows.map((r) => el('tr', { class: r.ok < r.n ? 'weak' : '' },
        el('td', { html: link(r.q) }), el('td', { class: 'n', text: `${r.ok}/${r.n}` }),
        el('td', null, el('span', { class: 'w-tag-meter' }, el('i', { style: { width: `${(r.ok / r.n) * 100}%` } }))))))));
    if (misses.length) {
      card.append(el('h4', { text: 'Review your misses', style: { margin: '14px 0 4px' } }));
      misses.forEach(({ q, j }) => { const r = el('div', { class: 'w-tag-rev' }, el('div', { html: `<span class="pill">${ctx.esc(q.t)}</span> ${q.q}` }));
        if (q.code) r.append(ctx.codeBox(q.code, 'python'));
        r.append(el('div', { class: 'tiny', html: `You: ${j < 0 ? (j === -1 ? 'time ran out' : 'skipped') : '<span class="ans">' + ctx.esc(q.o[j]) + '</span>'} · Correct: <b class="ans">${ctx.esc(q.o[q.a])}</b>` }),
          el('div', { class: 'pz-exp', html: q.x }), el('div', { class: 'tiny', html: `Study: ${link(q)}` }));
        card.append(r); });
    } else card.append(el('p', { text: `No misses. Try all ${Q.length} on Fast.` }));
    renderStats(); say(`Done: ${score}/${deck.length}. ` + (misses.length ? 'Your weakest topics are listed first, and every miss links back to its topic page.' : ''));
  }
  function reset() {
    gen++; stopTimer(); started = false; answered = false; i = 0; score = 0; misses = [];
    const pool = Q.filter((q) => mod === 'All' || q.m === mod); deck = shuffle(pool).slice(0, count).map(IA.mixOptions);
    bPlay.textContent = '▶ Start'; bStep.textContent = 'Skip ›'; bStep.disabled = true; card.innerHTML = '';
    const topics = new Set(pool.map((q) => q.s)).size;
    card.append(el('p', { html: `<b>${deck.length}</b> question${deck.length === 1 ? '' : 's'} from ${mod === 'All' ? 'all modules' : 'the ' + mod + ' module'} (${topics} topics), <b>${secs} s</b> each. Nothing runs here: predict the output or decide what you would do, as in an interview.`, style: { margin: 0 } }));
    renderStats(); say('Choose a module, the number of questions and the time limit. Then press Start.');
  }
  bPlay.addEventListener('click', () => { reset(); started = true; bStep.disabled = false; bPlay.textContent = '↻ Restart'; show(); });
  bStep.addEventListener('click', next);
  bReset.addEventListener('click', reset);
  reset();
});
