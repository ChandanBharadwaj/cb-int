IA.register({
  track: 'agents',
  slug: 'mcp-protocol',
  title: 'MCP from the inside',
  tagline: 'The Model Context Protocol (MCP) is a small <b>JSON-RPC</b> contract between an AI application and the programs that give it tools and data. Write the integration once, on either side. In July 2026 the protocol dropped its <b>session</b>: every request now stands alone. That changes how you scale, how you keep state and which clients can still talk to you.',
  tldr: {
    problem: 'Each AI application needs your systems, and each system wants to be used by several AI applications. Without a shared contract every pair is a separate integration. With the older MCP versions there was a second problem: a session lived in one server process, so an ordinary round-robin load balancer broke it.',
    model: 'A <b>host</b> (the AI application) runs one <b>client</b> per <b>server</b>. The model never talks to a server: it asks for a tool, the host decides, the client sends <code>tools/call</code>, the server answers. Since revision <b>2026-07-28</b> each request carries its own version and client capabilities, so any replica can answer it.',
    hook: 'Ask of any MCP feature: <b>“who decides?”</b> The model picks tools, the application picks resources, the user picks prompts, and the host may refuse all of it. Then ask: “what does the replica need to know that is not in this request?” In the new revision the answer must be: nothing.',
    facts: [
      { v: 'N + M', l: 'integrations instead of N × M: each application speaks MCP once, each system is wrapped once' },
      { v: '0', l: 'handshakes and protocol sessions in revision 2026-07-28. <code>initialize</code> and <code>Mcp-Session-Id</code> are gone' },
      { v: '12 months', l: 'minimum time between deprecation and removal under the new policy. Roots, sampling and logging were deprecated on 2026-07-28' }
    ]
  },
  intro: {
    what: 'MCP is a wire format, much like HTTP or the Language Server Protocol. It says how a program announces its tools and how another program calls them. It does not contain a model, a loop or a memory. If you know <a href="../python/agent-loop-tool-use.html">the agent loop</a>, MCP is one way to fill the step “your code runs the tool”: the tool lives in another process, perhaps written by another team.',
    analogy: { icon: '🔌', title: 'A standard socket, not an appliance', text: 'Before standard sockets, every lamp came with its own wiring. A socket lets any lamp use any wall. It does not decide who may switch the lamp on, and it does not make a bad lamp safe. MCP is the socket: it standardises the connection. Permission, judgement and quality stay your job.' },
    widget: 'mcp-protocol-intro',
    steps: [
      { t: 'The host starts with a list of servers', d: 'The host is the AI application: a chat app, an IDE or your own agent service. For each configured server it creates one client. A client talks to exactly one server.' },
      { t: 'The client learns what is there', d: 'It may call <code>server/discover</code> for versions and capabilities, then <code>tools/list</code>. Results carry <code>ttlMs</code> and <code>cacheScope</code>, so the client can cache them.', lang: 'json', code: `{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{"_meta":{
  "io.modelcontextprotocol/protocolVersion":"2026-07-28",
  "io.modelcontextprotocol/clientCapabilities":{}}}}` },
      { t: 'The host shows the tools to the model', d: 'It copies names, descriptions and input schemas into the model request. From here on they cost tokens and they influence the model. A tool description is therefore untrusted text, not documentation.' },
      { t: 'The model asks for a tool', d: 'It returns a tool call: a name and arguments. Nothing has run yet. MCP is not involved in this step at all.' },
      { t: 'The host decides', d: 'Is this server allowed? Is this tool allowed for this user? Does a person need to confirm? The protocol does not decide this for you. It only says that a person should be able to refuse.' },
      { t: 'The client sends tools/call', d: 'Over stdio it is one line of JSON. Over HTTP it is one POST with the version, the method and the tool name copied into headers, so that a gateway can route without reading the body.', lang: 'text', code: `POST /mcp
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: get_held_payment` },
      { t: 'The server answers, or asks back', d: 'It returns <code>resultType: "complete"</code> with content, or <code>"input_required"</code> when it needs something from the user. In that case the client collects the answer and sends the <b>same call again</b>, with the answer attached.' },
      { t: 'The host gives the result to the model', d: 'The result is data from another program. The host trims it, records it and passes it on as the tool result. The loop continues.' }
    ],
    terms: [
      ['host', 'The AI application. It owns the conversation, the model connection, the user’s consent and the security policy.'],
      ['client', 'The part of the host that speaks MCP to <b>one</b> server.'],
      ['server', 'A program that offers tools, resources or prompts. It sees its own calls, not the whole conversation.'],
      ['tool', 'A function the <b>model</b> may ask for, described by a JSON Schema.'],
      ['resource', 'Readable data with a URI. The <b>application</b> decides when to read it.'],
      ['prompt', 'A template the <b>user</b> picks, for example as a slash command.'],
      ['JSON-RPC 2.0', 'Request: <code>id</code>, <code>method</code>, <code>params</code>. Reply: the same <code>id</code> with <code>result</code> or <code>error</code>. A message without <code>id</code> is a notification and gets no reply.'],
      ['Streamable HTTP', 'The remote transport: one endpoint, one POST per message. The reply is one JSON document or a short event stream.'],
      ['capability', 'A declared feature. A server may only ask for input that the client’s capabilities allow.'],
      ['elicitation', 'The server asks the user for something, through the client: a small form, or a URL to open.'],
      ['MRTR', 'Multi round-trip request: the server answers “input required”, the client retries the call with the input.'],
      ['modern / legacy / dual-era', 'The specification’s words for: 2026-07-28 and later; 2025-11-25 and earlier; software that speaks both.']
    ]
  },
  visual: {
    title: 'One tool call, two protocol generations, several replicas',
    caption: 'Pick a protocol, a situation and a set-up, then press <b>Step</b> or <b>Play</b>. The load balancer sends each request to the next replica unless you make it sticky. Watch which replica remembers what, and click any message to read it. The behaviour for sessions, shared keys and unknown versions was checked against the Python SDK (<code>mcp</code> 2.4.1).'
  },
  gotchas: [
    { trap: 'Reading an old tutorial and building a session server', why: 'Most articles from 2025 start with <code>initialize</code> and <code>Mcp-Session-Id</code>. Revision 2026-07-28 removed both, plus <code>ping</code>, <code>logging/setLevel</code>, the HTTP GET stream and <code>resources/subscribe</code>.', fix: 'Say the revision out loud in every design: “2025-11-25” or “2026-07-28”. In the new one use per-request <code>_meta</code>, <code>server/discover</code> and <code>subscriptions/listen</code>.' },
    { trap: 'Assuming that new and old can talk', why: 'A client that only speaks the new revision cannot use a server that expects a handshake. An old client cannot use a new-only server either, and it has no way to upgrade itself. The user sees a vague connection error.', fix: 'Run a <b>dual-era</b> server while old clients exist. The Python SDK 2.x serves both on one endpoint. In Spring AI 2.1 a server is started as one or the other (<code>protocol: MODERN</code> or <code>STREAMABLE</code>/<code>STATELESS</code>), so plan two endpoints or two deployments.' },
    { trap: 'A random state key per replica', why: 'When a tool asks the user something, the server packs its context into <code>requestState</code> and the client brings it back. If each process made its own key, the retry works on one replica and fails on the others. With two replicas behind round robin it fails every time; with sticky routing it fails after a deploy.', fix: 'Give every replica the same key from the secret store, and rotate with an old-plus-new list. The Python SDK and Spring AI both default to a per-process random key.' },
    { trap: 'Treating a state handle like a password', why: 'Without sessions, a server hands out ids such as a basket or batch id and the <b>model</b> carries them. They end up in transcripts, logs and other people’s screenshots.', fix: 'Make the handle a name, not a permission. Store the owner with it, compare with the verified token on every call, use random values and an expiry. Return the same message for “expired” and “not yours”.' },
    { trap: 'Putting everything into tools', why: 'Every tool definition is sent to the model on each turn. A policy document as a “tool” wastes tokens and lets the model decide whether to read something it must always see.', fix: 'Reference data the application should attach: a resource. A workflow the user starts: a prompt. Only things the model should decide to do: tools. Check that your clients support resources and prompts; support varies more than for tools.' },
    { trap: 'Confusing the two kinds of error', why: 'A JSON-RPC <code>error</code> means the request was wrong: unknown tool, bad version, malformed parameters. The model can rarely fix that. A result with <code>isError: true</code> means the tool ran and has bad news the model can act on.', fix: 'Return business and validation problems as <code>isError: true</code> with a useful sentence. Keep protocol errors for protocol problems and alert on them.' },
    { trap: 'Retrying after a broken connection', why: 'The new revision has no stream resume. If the response stream breaks, the call is lost from the client’s view and must be sent again with a new id. The server may already have done the work.', fix: 'Make writes idempotent with your own key in the arguments (see <a href="agent-tool-design.html">tool design</a>). For work that takes minutes, use the tasks extension or your own job id instead of an open stream.' },
    { trap: 'Trusting serverInfo, clientInfo or annotations', why: 'Name, version and hints such as <code>readOnlyHint</code> are written by the other side. A hostile server can call itself anything and mark a deleting tool as read-only.', fix: 'Use them for display and logs. Decide on identity, network location and your own reviewed list. See <a href="mcp-servers-production.html">building and securing MCP servers</a>.' }
  ],
  scenarios: [
    { title: 'Works on one pod, fails on three', symptom: 'A 2025-style MCP server passes every test. In the cluster about two thirds of the calls return <code>404 Session not found</code>. Clients reconnect in a loop.', diagnose: `# our two-replica test with the Python SDK, round robin, revision 2025-11-25
replica A  initialize                  HTTP 200
replica B  notifications/initialized   HTTP 404 {'code': -32600, 'message': 'Session not found'}
replica A  tools/call                  HTTP 200
replica B  tools/call                  HTTP 404 {'code': -32600, 'message': 'Session not found'}`, diagnoseLang: 'text', cause: 'The session was created in the memory of one pod. The balancer does not know that <code>Mcp-Session-Id</code> matters.', fix: 'Short term: route on the <code>Mcp-Session-Id</code> header, or run the old protocol in the SDK’s stateless mode if no tool needs to call back. Long term: serve 2026-07-28, where plain round robin is correct.' },
    { title: 'The confirmation is lost after every deploy', symptom: 'A tool asks “Release EUR 48,200?”. Users who answer during a rollout get <code>-32602 Invalid or expired requestState</code>. The rest of the day it works.', cause: 'Sticky routing hid the problem. Each pod seals <code>requestState</code> with a random key created at start. After the rollout nobody can open the old state.', fix: 'Configure a shared key: <code>RequestStateSecurity(keys=[...])</code> in Python, <code>spring.ai.mcp.server.modern.request-state-secret</code> in Spring AI. Then test with two replicas and no stickiness, as in the second code tab.' },
    { title: 'Half the company lost the connector on Monday', symptom: 'The platform team upgraded a server to the new revision. One desktop client works, another reports “failed to connect”. Server logs show <code>400</code> for <code>initialize</code>.', cause: 'The server was switched to modern-only. The older client opens with a handshake, and the specification gives it no path forward.', fix: 'Serve both generations until the logs show no legacy traffic for a few weeks. Log the protocol version per client from day one. A modern-only server should name its supported versions in the error, because that text may be all the user ever sees.' },
    { title: 'A report tool dies after 60 seconds', symptom: 'A monthly export runs four minutes. The gateway cuts the connection after one minute, the agent calls the tool again, and three exports run at once.', cause: 'A long call holds one HTTP response open. Gateways, proxies and clients all have timeouts, and the new revision cannot resume a broken stream.', fix: 'Return a durable handle quickly. Either use the tasks extension (<code>resultType: "task"</code>, then <code>tasks/get</code>) when both sides support it, or offer two tools: <code>start_export</code> with an idempotency key, and <code>get_export</code>. The second works with every client.' }
  ],
  puzzles: [
    { kind: 'predict', lang: 'python', q: 'A plain round-robin balancer in front of replicas. Old protocol with sessions in memory, then the new one. What are the status codes?', code: `from itertools import cycle

class Replica:
    def __init__(self):
        self.sessions = set()

    def old(self, method, sid=None):          # 2025-11-25, sessions in memory
        if method == "initialize":
            self.sessions.add("s1")
            return 200
        return 200 if sid in self.sessions else 404

    def new(self, method):                    # 2026-07-28, nothing to look up
        return 200

def run(era, replicas):
    lb = cycle([Replica() for _ in range(replicas)])
    if era == "new":
        return [next(lb).new("tools/call") for _ in range(3)]
    return [next(lb).old("initialize")] + [next(lb).old("tools/call", "s1") for _ in range(2)]

print(run("old", 1), run("old", 2), run("new", 2))`, options: ['[200, 200, 200] [200, 200, 200] [200, 200, 200]', '[200, 200, 200] [200, 404, 200] [200, 200, 200]', '[200, 200, 200] [200, 404, 404] [200, 200, 200]', '[200, 200, 200] [200, 404, 200] [200, 404, 200]'], answer: 1, run: true, expect: '[200, 200, 200] [200, 404, 200] [200, 200, 200]', explain: 'With one replica the session is always found. With two, the second request reaches the replica that never saw <code>initialize</code>: 404. The third returns to the first replica and works. That mix of success and failure is why the bug looks random. The new protocol has nothing to look up.' },
    { kind: 'predict', lang: 'python', q: 'A client reads five replies. What should it do next for each?', code: `import json

replies = [
    '{"jsonrpc":"2.0","id":1,"result":{"resultType":"complete","content":[],"isError":false}}',
    '{"jsonrpc":"2.0","id":2,"result":{"resultType":"complete","content":[],"isError":true}}',
    '{"jsonrpc":"2.0","id":3,"error":{"code":-32602,"message":"Unknown tool: relase"}}',
    '{"jsonrpc":"2.0","id":4,"result":{"resultType":"input_required","requestState":"x"}}',
    '{"jsonrpc":"2.0","id":5,"result":{"content":[]}}',
]

def next_step(raw):
    m = json.loads(raw)
    if "error" in m:
        return "fix-client"
    r = m["result"]
    if r.get("resultType", "complete") == "input_required":
        return "retry"
    return "model-reads-error" if r.get("isError") else "done"

print([next_step(r) for r in replies])`, options: ["['done', 'fix-client', 'fix-client', 'retry', 'done']", "['done', 'model-reads-error', 'fix-client', 'retry', 'done']", "['done', 'model-reads-error', 'model-reads-error', 'retry', 'fix-client']", "['done', 'model-reads-error', 'fix-client', 'done', 'done']"], answer: 1, run: true, expect: "['done', 'model-reads-error', 'fix-client', 'retry', 'done']", explain: '<code>isError: true</code> is a normal result that the model should read. A JSON-RPC <code>error</code> is a protocol problem. <code>input_required</code> means: collect the input and send the call again. A reply without <code>resultType</code> comes from an older server and counts as <code>complete</code>.' },
    { kind: 'predict', lang: 'python', q: 'The tool name travels in the <code>Mcp-Name</code> header. HTTP headers hold visible ASCII only. What is sent?', code: `import base64

def header_value(name: str) -> str:
    plain = all(0x21 <= ord(c) <= 0x7E for c in name)
    if plain and not (name.startswith("=?base64?") and name.endswith("?=")):
        return name
    return "=?base64?" + base64.b64encode(name.encode()).decode() + "?="

for tool in ("get_case", "café", "=?base64?x?="):
    print(header_value(tool))`, options: ['get_case\ncafé\n=?base64?x?=', 'get_case\n=?base64?Y2Fmw6k=?=\n=?base64?PT9iYXNlNjQ/eD89?=', '=?base64?Z2V0X2Nhc2U=?=\n=?base64?Y2Fmw6k=?=\n=?base64?x?=', 'get_case\n=?base64?Y2Fmw6k=?=\n=?base64?x?='], answer: 1, run: true, expect: 'get_case\n=?base64?Y2Fmw6k=?=\n=?base64?PT9iYXNlNjQ/eD89?=', explain: 'Safe names go as they are. Others are Base64-encoded UTF-8 between fixed markers. A name that already looks like the markers must be encoded too, otherwise the server would decode something that was never encoded. The server compares the decoded header with the body and rejects a mismatch with <code>-32020</code>.' },
    { kind: 'predict', lang: 'python', q: 'Two users share one gateway that caches <code>tools/list</code> with <code>cacheScope: private</code>. How many fetches reach the server?', code: `class ToolList:
    """Client-side cache for tools/list, keyed by who is asking."""
    def __init__(self):
        self.cache, self.fetches = {}, 0

    def get(self, now, token, ttl_ms=300_000, scope="private"):
        key = token if scope == "private" else "*"
        hit = self.cache.get(key)
        if hit is None or now >= hit:
            self.fetches += 1
            self.cache[key] = now + ttl_ms
        return self.fetches

    def list_changed(self):
        self.cache.clear()

c = ToolList()
c.get(0, "ann"); c.get(1_000, "ann"); c.get(2_000, "bob")
c.list_changed()
c.get(3_000, "ann"); c.get(303_000, "ann")
print(c.fetches)`, options: ['2', '3', '4', '5'], answer: 2, run: true, expect: '4', explain: 'Ann fetches once and then hits the cache. Bob has his own entry because private results must not cross users. The change notification clears everything, so Ann fetches again at 3,000 ms. That entry is fresh while <code>now &lt; 3,000 + 300,000</code>, so at exactly 303,000 ms it is stale: fetch four.' },
    { kind: 'concept', q: 'A bank’s agent needs the current “payment release policy” in every conversation about releases. What is the best MCP primitive?', options: ['A tool <code>get_policy</code>, so the model can decide', 'A resource that the application attaches', 'A prompt that the user must pick', 'Server instructions with the full policy text'], answer: 1, explain: 'The model should not have the choice, and the user should not have to remember. Resources are application-controlled. Real enforcement still belongs in the release service, not in text.' },
    { kind: 'concept', q: 'A new client sends <code>tools/call</code> to an unknown HTTP server and gets <code>400</code> with the JSON-RPC error <code>-32022</code> and a list of supported versions. What next?', options: ['Fall back to <code>initialize</code>', 'Open a GET stream for the old transport', 'Retry with a version from the list, still without a handshake', 'Report that the server is broken'], answer: 2, explain: '<code>-32022</code> is a modern error, so the server is modern and only the version is wrong. Falling back to <code>initialize</code> is right only when the body is empty or is not a recognised modern error.' },
    { kind: 'concept', q: 'What does the server know about the user’s conversation when a tool is called?', options: ['The full message history', 'The last user message', 'Only the arguments and the metadata of the request', 'The tool lists of the other servers'], answer: 2, explain: 'Keeping servers away from the conversation is a design principle of MCP. If a server needs the reason for a call, the tool must ask for it as an argument. Remember that the model writes that argument.' },
    { kind: 'concept', q: 'Which sentence about MCP and authorisation is right?', options: ['MCP decides which user may call which tool', 'MCP defines how a client obtains and presents a token; the server must still decide what that token may do', 'MCP replaces OAuth', 'With stdio the OAuth flow is mandatory'], answer: 1, explain: 'The specification covers discovery, token audience and error replies for HTTP. Mapping a user to rows, tools and amounts is your code. For stdio the specification says to take credentials from the environment instead.' }
  ],
  interview: [
    { lvl: 'core', q: 'What is MCP and what problem does it solve?', a: '<p>An open protocol between AI applications and the programs that give them tools and data. Without it, five applications and eight systems need up to 40 integrations. With it, each application implements the client side once and each system is wrapped once: 13 pieces of work.</p><p>It is JSON-RPC 2.0 over stdio for local servers and over HTTP for remote ones.</p>', fu: 'What does it not solve? Quality of the tools, authorisation inside your service, and prompt injection.' },
    { lvl: 'core', q: 'Explain host, client and server. Where are the trust boundaries?', a: '<p>The <b>host</b> is the AI application. It holds the conversation, the model key and the consent screens. It creates one <b>client</b> per <b>server</b>. The server offers tools and sees only the calls it receives.</p><p>Boundaries: the host must not trust text from a server (descriptions, results). The server must not trust arguments from the client, because a model wrote them. Two servers must not influence each other except through the host, and that path through the model’s context is exactly where attacks happen.</p>' },
    { lvl: 'core', q: 'Tools, resources, prompts: how do you choose?', a: '<ul><li><b>Tool</b>: the model decides. Actions and lookups that depend on the conversation.</li><li><b>Resource</b>: the application decides. Data with a URI, such as a file or a policy.</li><li><b>Prompt</b>: the user decides. A template with parameters, often shown as a slash command.</li></ul><p>In practice most servers offer only tools because client support for the other two varies.</p>' },
    { lvl: 'core', q: 'Walk me through one tool call from the user’s sentence to the answer.', a: '<p>The host sends the message and the tool definitions to the model. The model returns a tool call. The host checks policy and perhaps asks the user. The client POSTs <code>tools/call</code> with name, arguments and <code>_meta</code>. The server verifies the token, validates the arguments, runs the code and returns content, plus <code>structuredContent</code> if the tool has an output schema. The host trims and logs the result and gives it to the model, which answers or asks for the next tool.</p>', fu: 'Which of these steps are MCP? Only the client-to-server part and the listing.' },
    { lvl: 'core', q: 'stdio or Streamable HTTP?', a: '<p><b>stdio</b>: the host starts the server as a child process and exchanges JSON lines on stdin and stdout. Good for local files and developer tools. Credentials come from the environment. Anything you print to stdout breaks the protocol, so log to stderr.</p><p><b>Streamable HTTP</b>: a normal service with one endpoint. Good for shared systems, with OAuth, gateways and scaling. The old HTTP+SSE transport with two endpoints has been deprecated since 2025-03-26.</p>' },
    { lvl: 'deep', q: 'What changed between 2025-11-25 and 2026-07-28?', a: '<ul><li>No <code>initialize</code> handshake and no session id. Version and client capabilities travel in <code>_meta</code> of every request.</li><li>New mandatory <code>server/discover</code>; calling it is optional.</li><li>The server no longer sends requests to the client. It returns <code>input_required</code> and the client retries.</li><li><code>subscriptions/listen</code> replaces the GET stream and <code>resources/subscribe</code>.</li><li>Streams cannot be resumed.</li><li>Tasks moved from the core to an extension and were redesigned around polling.</li><li>New headers <code>Mcp-Method</code> and <code>Mcp-Name</code>, cache hints on lists, reserved error codes from <code>-32020</code>.</li><li>Deprecated: roots, sampling, logging, dynamic client registration.</li></ul>' },
    { lvl: 'deep', q: 'Why did MCP become stateless, and what does it cost?', a: '<p>Sessions tied a client to one process. That needs sticky routing or a shared session store, makes deploys painful and does not fit serverless platforms. Now any instance can serve any request.</p><p>The cost: every request is a little larger, servers cannot ask a question in the middle of a call without ending it, a tool that asks is run again from the start, and state must be named explicitly and carried by the model.</p>', fu: 'How do you stop the second run of the tool from doing the work twice? Ask before the side effect, and only do it on the round that has the answer.' },
    { lvl: 'deep', q: 'A tool needs a confirmation from the user in the new revision. What happens on the wire?', a: '<p>The server returns <code>resultType: "input_required"</code> with <code>inputRequests</code>, here an elicitation with a message and a flat schema, and an opaque <code>requestState</code>. The first request is finished. The client shows the question and sends the same call again with a <b>new id</b>, <code>inputResponses</code> and the unchanged <code>requestState</code>.</p><p>The state passed through the client, so the server must treat it as hostile: authenticate it, bind it to the user and to this call, and give it a short life. For true single use you still need a row in the database.</p>' },
    { lvl: 'deep', q: 'Is an elicitation enough as approval for a payment?', a: '<p>No. The answer comes from the client. A buggy or automated client can accept without any person. It is a good way to get missing input and a second look. For a payment I store the approval in my own system, with who, what amount and which version, and check it in the service. See <a href="agent-durable-approval.html">long-running runs and human approval</a>.</p>' },
    { lvl: 'deep', q: 'Do you still need sticky sessions?', a: '<p>Not for 2026-07-28, if two things are shared: the key for <code>requestState</code> and the store behind state handles. Change notifications need a small message bus, because the replica that sees the change may not hold the open listen stream.</p><p>For clients on 2025-11-25 you need session affinity on <code>Mcp-Session-Id</code>, a shared session store if your SDK supports one, or a server mode without sessions.</p>' },
    { lvl: 'deep', q: 'How would you migrate a running server?', a: '<p>Measure first: log the protocol version per client. Upgrade the SDK while still serving the old revision. Move session state into explicit handles, which also works for old clients. Replace server-to-client requests with the retry pattern. Turn on the new revision next to the old one, compare both with the same contract tests, and remove the old one when the traffic is gone.</p>' },
    { lvl: 'core', q: 'MCP, A2A, OpenAPI, agent framework: how do they relate?', a: '<ul><li><b>MCP</b>: an application uses a program’s tools and data.</li><li><b>A2A</b>: an agent hands a task to another agent that has its own goals and state. See <a href="multi-agent-patterns.html">multi-agent patterns</a>.</li><li><b>OpenAPI</b>: describes a REST API for any client. It can be turned into tools, usually with poor results if done one to one.</li><li><b>Framework</b>: runs the loop, memory and state. It may contain an MCP client. See <a href="../python/agent-frameworks.html">agent frameworks</a>.</li></ul>' },
    { lvl: 'deep', q: 'Where do SDKs stand at the end of 2026?', a: '<p>The Python SDK 2.x (2.4.1 checked) serves the new and the older revisions on one endpoint, and its client probes and falls back. The Java SDK added the new revision in 2.2 as a separate API that may still change in minor releases before 3.0; its modern client cannot call legacy servers and does not support tasks. Spring AI 2.1 exposes it with <code>protocol: MODERN</code>. So “the spec has it” and “my stack has it” are two different questions.</p>' },
    { lvl: 'core', q: 'Where do the facts on this page come from?', a: '<p>Read directly on 27 December 2026:</p><ul><li><a href="https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2026-07-28/changelog.mdx" target="_blank" rel="noopener">Specification 2026-07-28: changelog</a>, plus the pages on versioning, Streamable HTTP, stdio, multi round-trip requests, tools, caching, elicitation and deprecated features in the same folder</li><li><a href="https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2025-11-25/basic/transports.mdx" target="_blank" rel="noopener">Specification 2025-11-25: transports</a> for the session rules</li><li><a href="https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/extensions/overview.mdx" target="_blank" rel="noopener">MCP extensions overview</a>: tasks are listed as beta, heading for the core</li><li><a href="https://github.com/modelcontextprotocol/python-sdk" target="_blank" rel="noopener">Python SDK</a> 2.4.1, <a href="https://github.com/modelcontextprotocol/java-sdk" target="_blank" rel="noopener">Java SDK</a> 2.2.1 and <a href="https://docs.spring.io/spring-ai/reference/api/mcp/mcp-overview.html" target="_blank" rel="noopener">Spring AI MCP documentation</a> 2.1</li></ul><p>All code tabs were run. Not confirmed: which desktop and IDE clients speak the new revision today. Check your own clients, and check the changelog again, because this protocol moves quickly.</p>' }
  ],
  code: [
    { title: 'On the wire: two replicas, both generations (Python)', lang: 'python', code: `"""One server class, two replicas, a round-robin balancer that knows nothing about MCP."""
import asyncio, itertools, json
import httpx2                                   # the HTTP client the SDK itself uses
from mcp.server import MCPServer

def replica() -> MCPServer:
    mcp = MCPServer("payments", version="1.4.0", log_level="ERROR")

    @mcp.tool()
    def get_held_payment(case_id: str) -> dict:
        """Read one held payment by its case id, e.g. PC-1042."""
        return {"case_id": case_id, "status": "HELD", "version": 3}
    return mcp

BASE = {"Accept": "application/json, text/event-stream", "Host": "localhost:8000"}
CALL = {"name": "get_held_payment", "arguments": {"case_id": "PC-1042"}}

async def main() -> None:
    a, b = replica().streamable_http_app(json_response=True), replica().streamable_http_app(json_response=True)
    turn = itertools.cycle("AB")
    async with a.router.lifespan_context(a), b.router.lifespan_context(b):
        clients = {n: httpx2.AsyncClient(transport=httpx2.ASGITransport(app), base_url="http://localhost:8000")
                   for n, app in (("A", a), ("B", b))}

        async def post(body: dict, **headers: str):
            name = next(turn)                    # plain round robin, no stickiness
            r = await clients[name].post("/mcp", json=body, headers=BASE | headers)
            print(f"  replica {name}  {body['method']:<27} HTTP {r.status_code}", (r.json() if r.content else {}).get("error") or "")
            return r

        print("2025-11-25: handshake and session")
        r = await post({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {
            "protocolVersion": "2025-11-25", "capabilities": {}, "clientInfo": {"name": "wire", "version": "1"}}})
        sid = {"Mcp-Session-Id": r.headers["mcp-session-id"], "MCP-Protocol-Version": "2025-11-25"}
        await post({"jsonrpc": "2.0", "method": "notifications/initialized"}, **sid)
        await post({"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": CALL}, **sid)
        await post({"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": CALL}, **sid)

        print("2026-07-28: every request stands alone")
        meta = {"_meta": {"io.modelcontextprotocol/protocolVersion": "2026-07-28",
                          "io.modelcontextprotocol/clientCapabilities": {},
                          "io.modelcontextprotocol/clientInfo": {"name": "wire", "version": "1"}}}
        head = {"MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/call", "Mcp-Name": "get_held_payment"}
        for i in (1, 2):
            r = await post({"jsonrpc": "2.0", "id": i, "method": "tools/call", "params": CALL | meta}, **head)
        print(json.dumps(r.json(), indent=1))
        print("the balancer reads the header, the server reads the body: they must agree")
        await post({"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": CALL | meta}, **head | {"Mcp-Name": "other"})
        await post({"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": CALL | {"_meta": {
            **meta["_meta"], "io.modelcontextprotocol/protocolVersion": "2030-01-01"}}}, **head | {"MCP-Protocol-Version": "2030-01-01"})
        for c in clients.values(): await c.aclose()

asyncio.run(main())`, note: 'Run with <code>mcp</code> 2.4.1. Old protocol: 200, 404, 200, 404. New protocol: 200, 200. Then <code>-32020</code> for a header that does not match the body and <code>-32022</code> for an unknown version.' },
    { title: 'Ask the user, retry on another replica (Python)', lang: 'python', code: `"""A tool that needs the user's yes. Round 1 lands on replica A, the retry on replica B."""
import asyncio
from typing import Annotated
import httpx2
from pydantic import BaseModel
from mcp.server import MCPServer
from mcp.server.mcpserver.resolve import Elicit, Resolve
from mcp.server.request_state import RequestStateSecurity

class Confirm(BaseModel):
    release: bool

def ask(case_id: str) -> Elicit[Confirm]:
    # Build the question from server-side data, never from text the model wrote.
    return Elicit(f"Release {case_id}: EUR 48,200.00 to Nordwind GmbH?", Confirm)

def replica(keys: list[bytes] | None) -> MCPServer:
    sec = RequestStateSecurity(keys=keys, ttl=300) if keys else None      # None = random key per process
    mcp = MCPServer("payments", version="1.4.0", log_level="ERROR", request_state_security=sec)

    @mcp.tool()
    def release_payment(case_id: str, answer: Annotated[Confirm, Resolve(ask)]) -> str:
        """Release one held payment after the user confirms it."""
        return f"{case_id} released" if answer.release else f"{case_id} left on hold"
    return mcp

BASE = {"Accept": "application/json, text/event-stream", "Host": "localhost:8000",
        "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/call", "Mcp-Name": "release_payment"}
META = {"io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {"elicitation": {"form": {}}}}

async def post(server: MCPServer, rpc_id: int, meta: dict = META, **extra) -> dict:
    app = server.streamable_http_app(json_response=True)
    async with app.router.lifespan_context(app), httpx2.AsyncClient(
            transport=httpx2.ASGITransport(app), base_url="http://localhost:8000") as http:
        params = {"name": "release_payment", "arguments": {"case_id": "PC-1042"}, "_meta": meta} | extra
        r = await http.post("/mcp", headers=BASE, json={
            "jsonrpc": "2.0", "id": rpc_id, "method": "tools/call", "params": params})
        return r.json()

async def run(label: str, keys: list[bytes] | None) -> None:
    first = (await post(replica(keys), 1))["result"]
    question = next(iter(first["inputRequests"]))
    print(label, "| round 1:", first["resultType"], "|", first["inputRequests"][question]["params"]["message"])
    retry = await post(replica(keys), 2, requestState=first["requestState"],
                       inputResponses={question: {"action": "accept", "content": {"release": True}}})
    print(label, "| round 2:", retry.get("error") or retry["result"]["content"][0]["text"])

async def main() -> None:
    await run("own key per replica", None)
    await run("shared key         ", [b"0123456789abcdef0123456789abcdef"])   # from the secret store
    no_ui = META | {"io.modelcontextprotocol/clientCapabilities": {}}
    print("client without elicitation |", (await post(replica(None), 3, no_ui))["error"])

asyncio.run(main())`, note: 'Output: with one key per replica the retry fails with <code>-32602 Invalid or expired requestState</code>. With a shared key it prints <code>PC-1042 released</code>. A client that did not declare elicitation gets <code>-32021</code>.' },
    { title: 'A Java client that answers the question', lang: 'java', code: `import io.modelcontextprotocol.modern.McpSchema.CallToolResult;
import io.modelcontextprotocol.modern.McpSchema.ElicitResult;
import io.modelcontextprotocol.modern.McpSchema.Implementation;
import io.modelcontextprotocol.modern.client.McpClient;
import io.modelcontextprotocol.modern.client.transport.HttpClientMcpTransport;
import java.time.Duration;
import java.util.Map;

/** MCP Java SDK 2.2.1, 2026-07-28 client. One call() for us, two HTTP requests on the wire. */
public class AskAndCall {
  public static void main(String[] args) {
    var transport = HttpClientMcpTransport.builder("http://localhost:8000/mcp").connectTimeout(Duration.ofSeconds(3)).build();
    var client = McpClient.sync(transport)
        .clientInfo(Implementation.builder("ops-console", "1.0.0").build())
        .roundTimeout(Duration.ofSeconds(10))               // one HTTP exchange
        .callTimeout(Duration.ofMinutes(5))                 // the whole call, people included
        .maxInputRounds(3)                                  // a server may not keep asking for ever
        .formElicitation(q -> {
          System.out.println("server asks: " + q.message()); // show it as the server's words, never as your own
          return ElicitResult.accept(Map.of("release", true));
        })
        .build();

    client.listTools().list().tools().forEach(t -> System.out.println("tool: " + t.name()));
    CallToolResult r = client.tool("release_payment").arguments(Map.of("case_id", "PC-1042")).call();
    System.out.println(r.isError() + " " + r.content());
  }
}`, note: 'Run with the MCP Java SDK 2.2.1 against the Python server of the previous tab. The modern Java API may change until 3.0.' },
    { title: 'State handles instead of sessions (Postgres)', lang: 'sql', code: `-- No session any more, so state that spans calls gets a name, an owner and an end.
CREATE TABLE desk.tool_handle (
  handle     uuid        PRIMARY KEY DEFAULT gen_random_uuid(),   -- random: nothing to guess or parse
  tenant_id  text        NOT NULL,
  subject    text        NOT NULL,                                -- from the verified token
  kind       text        NOT NULL,
  state      jsonb       NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '1 hour'
);
CREATE INDEX ON desk.tool_handle (expires_at);                    -- for the clean-up job

-- create_release_batch(): the tool returns this id in its result
INSERT INTO desk.tool_handle (tenant_id, subject, kind, state)
VALUES ('bank-a', 'u-7', 'release_batch', '{"cases": []}') RETURNING handle;

-- add_case_to_batch(batch_id, case_id): any replica can do it. Owner and expiry are checked on every call.
UPDATE desk.tool_handle
   SET state = jsonb_set(state, '{cases}', (state->'cases') || to_jsonb('PC-1042'::text)),
       expires_at = now() + interval '1 hour'
 WHERE handle = :'batch_id' AND kind = 'release_batch'
   AND tenant_id = 'bank-a' AND subject = 'u-7' AND expires_at > now()
RETURNING state;
-- No row: "Batch unknown or expired. Call create_release_batch." Same words for someone else's batch.`, note: 'Run on PostgreSQL 16 with psql. With another subject the update returns no row.' }
  ]
});
