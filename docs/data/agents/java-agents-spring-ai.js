IA.register({
  track: 'agents',
  slug: 'java-agents-spring-ai',
  title: 'Agents in Java: Spring AI & LangChain4j',
  tagline: 'The agent loop is thirty lines in any language. What Java brings is everything around it: <b>transactions, security, connection pools and tests you already trust</b>. This page shows where those meet the loop, and where they break it. Spring AI 2.1.1 on Spring Boot 4.2.1 and LangChain4j 1.25.0.',
  tldr: {
    problem: 'A team adds <code>ChatClient</code> to a service that has worked for years. The chat method sits under <code>@Transactional</code> like all the others. With ten users, the connection pool is empty and the whole service stops. After a timeout the client tries again, and one refund is booked twice.',
    model: 'Three zones. <b>Request</b>: login, session id, idempotency key. <b>Loop</b>: advisors, model calls, seconds of waiting, no database transaction. <b>Tool</b>: a normal service method with its own short transaction, the identity of the user, and a unique key against repeats. The framework runs the middle zone. The other two are your work.',
    hook: 'For every tool ask: <b>who is calling, what is locked while the model thinks, and what happens if this runs twice?</b>',
    facts: [
      { v: '1 loop', l: 'Since Spring AI 2.0 the tool loop lives in the <code>ToolCallingAdvisor</code> of <code>ChatClient</code>. A bare <code>ChatModel</code> no longer runs tools' },
      { v: '40 / 150', l: 'default limits in Spring AI: calls per tool and calls in total within one turn (since 2.0.1). LangChain4j stops after 100 rounds' },
      { v: '4×', l: 'slower in our test: 8 chats on a pool of 2 connections took about 1.6 s with a transaction around the chat and 0.4 s without' }
    ]
  },
  intro: {
    what: 'You know the loop from <a href="../python/agent-loop-tool-use.html">The agent loop &amp; tool use</a> and how to shape tools from <a href="agent-tool-design.html">Designing tools over your services</a>. This page builds the same payments agent in Java. It reads a payment, issues a refund after a person agreed, remembers the chat in Postgres and streams its answer. All code in the tabs was compiled and tested with a scripted fake model, so no API key is needed.',
    analogy: { icon: '🏦', title: 'A trainee at the bank counter', text: 'The trainee (the model) speaks with the customer and fills in slips. The slips go through a hatch to the back office (your services). The back office checks who sent the slip, books it in one go and stamps the slip number, so the same slip never counts twice. Nobody keeps the vault open while the trainee is thinking.' },
    steps: [
      { t: 'Add the starters', d: 'Import the <code>spring-ai-bom</code>, then <code>spring-ai-starter-model-anthropic</code> (or another provider), <code>-model-session-jdbc</code>, <code>-vector-store-pgvector</code> and <code>-mcp-server-webmvc</code> as needed. Spring AI 2.1 needs Spring Boot 4.2, 2.0 needs 4.1. Java 17 is the minimum, 21 gives you virtual threads.' },
      { t: 'Write tools as thin adapters', d: 'A <code>@Tool</code> method translates between the model and one service method. Name, description and <code>@ToolParam</code> texts are the prompt. Rules live in the service.' },
      { t: 'Pass the identity beside the model', d: 'The controller puts the logged-in user into <code>toolContext</code>. The tool reads it from <code>ToolContext</code>. The model never sees it and cannot change it.' },
      { t: 'Keep transactions inside tools', d: '<code>@Transactional</code> belongs on the service method the tool calls. It lasts milliseconds. The chat method has none.' },
      { t: 'Order the advisors', d: 'Advisors wrap the call like servlet filters. The tool loop sits at a fixed place in the chain. Lower order runs outside: once per question. Higher order runs inside: once per model call.' },
      { t: 'Store the session', d: 'Session memory writes every message, tool calls included, to Postgres. Each call names its session id. Take the user into the id, so nobody can open another person’s chat.' },
      { t: 'Pause for a person', d: 'A tool with <code>requiresConfirmation = true</code> does not run. The reply comes back with open calls, your UI asks, and a second request continues.' },
      { t: 'Test with a script', d: 'A fake <code>ChatModel</code> returns prepared steps and records every prompt. Then you check money, tenants and transactions like in any other integration test.' }
    ],
    widget: 'java-agents-spring-ai-intro',
    terms: [
      ['ChatClient', 'The fluent entry point of Spring AI. It holds the model, default tools, default advisors and the system prompt.'],
      ['advisor', 'An interceptor around the model call. It can change the request, change the answer, or call the rest of the chain several times.'],
      ['ToolCallingAdvisor', 'The advisor that runs the tool loop. It is added on its own and has a fixed order.'],
      ['ToolContext', 'A map from your code to the tool method. It is not part of the tool schema and is not sent to the model.'],
      ['session memory', 'Since Spring AI 2.1 the store for conversations. It replaces <code>ChatMemory</code>, which is deprecated and planned for removal in 3.0.'],
      ['compaction', 'Shortening an old conversation, for example to the last ten turns. See <a href="agent-context-engineering.html">Context engineering</a>.'],
      ['VectorStore', 'The interface over pgvector and other stores: add documents, search by similarity with a metadata filter.'],
      ['MCP starter', 'Turns your <code>@McpTool</code> beans into an MCP server, or makes remote MCP tools usable like local ones.'],
      ['AI Service', 'LangChain4j’s style: you write an interface with annotations, the library writes the implementation.'],
      ['fake model', 'A test class that implements the model interface and answers from a script. No network, no cost, the same result every time.']
    ]
  },
  visual: {
    title: 'One refund, from HTTP request to answer',
    caption: 'The request is always the same: “Refund 40 on P-100”. The connection drops at the end, so the client sends it again. Step through it, then switch on a mistake. Watch four numbers: how long a database connection is held, how often the documents are searched, whose data is read, and how much money moves. The times are examples.'
  },
  gotchas: [
    { trap: '@Transactional around the chat call', code: '@Transactional\npublic String answer(String q) {\n    var c = customers.load(id);\n    return agent.prompt(q).call().content();  // waits for seconds, holds it\n}', lang: 'java', why: 'The transaction holds its connection until the method returns. A model call takes seconds, a loop several of them. Ten chats use up a pool of ten, and requests without AI wait too. A rollback also cannot take back an e-mail that a tool sent, so one big transaction promises an “all or nothing” that does not exist.', fix: 'Load, let the transaction end, talk to the model, then write in a new short transaction. Each tool call gets its own. The first scenario below has a guard for it. Be careful with <code>spring.jpa.open-in-view</code>: it can keep the connection for the whole web request.' },
    { trap: 'Virtual threads as the cure for a slow pool', why: 'Virtual threads make waiting cheap, so many model calls can run at once. They do not make more database connections. With the transaction mistake above you only reach the empty pool faster.', fix: 'Turn them on with <code>spring.threads.virtual.enabled=true</code> on Java 21 or later, and limit model calls yourself, for example with a <code>Semaphore</code>. The provider has limits as well.' },
    { trap: 'Reading SecurityContextHolder inside a tool', why: 'It works with <code>.call()</code>, because the tool runs on the request thread. With <code>.stream()</code> the loop moves to a Reactor worker thread and the holder is empty there. We saw <code>null</code> in our test.', fix: 'Read the user once in the controller and pass it on with <code>toolContext</code>. If a value is missing, the tool must fail and never fall back to “all tenants”.' },
    { trap: 'Exception messages that travel to the model', why: 'By default Spring AI sends the message of a <code>RuntimeException</code> to the model as the tool result, and LangChain4j does the same. A SQL error names tables and columns, and the model may repeat it to the user.', fix: 'Register a <code>ToolExecutionExceptionProcessor</code> bean that lets only your own business messages pass (code tab 2). In LangChain4j use <code>ToolExecutionErrorHandler.failInvocationUnlessVisibleToLlm()</code>.' },
    { trap: 'RAG advisor inside the tool loop', why: '<code>QuestionAnswerAdvisor</code> has order 0. That is behind the tool loop, so it searches again before every model call. With three rounds we counted three embeddings for the same question. It also has no tenant filter until you add one.', fix: 'Give it an order smaller than <code>ToolCallingAdvisor.DEFAULT_ORDER</code>, and build the filter from the caller. Or offer search as a tool, so the model asks only when it needs to.' },
    { trap: 'Money as a JSON number', why: 'A JSON number may pass through a <code>double</code>. In our test the value 12345678901234567.89 arrived at a <code>BigDecimal</code> parameter as 12345678901234568.', fix: 'Declare the amount as <code>String</code> and convert with <code>new BigDecimal(text)</code>. Say in the description how it should look: <code>40.00</code>.' },
    { trap: 'Leaving the MCP protocol setting empty', why: 'In 2.1.1 a WebMVC MCP server without <code>spring.ai.mcp.server.protocol</code> still starts the old HTTP+SSE transport, which is deprecated. And a server on the new 2026-07-28 protocol does not talk to a client on an older one.', fix: 'Set it. <code>STREAMABLE</code> works with most clients today, <code>MODERN</code> is the stateless 2026-07-28 version. The client side has its own setting per connection. See <a href="mcp-protocol.html">MCP from the inside</a>.' }
  ],
  scenarios: [
    { title: 'The whole service hangs at 10 chats', symptom: 'Health checks fail. The log shows “Connection is not available, request timed out” from HikariCP. CPU is low. Endpoints without any AI are slow too.', cause: 'The chat service class has <code>@Transactional</code> on class level. Each chat keeps a connection for 12 to 20 seconds of model time.', fix: 'Remove it from the class and annotate the short methods. Add the guard below so that it cannot come back (for <code>.stream()</code> implement <code>StreamAdvisor</code> as well). Raising the pool size only moves the limit, because every added user holds another connection.', fixCode: '@Component\nclass NoOpenTransactionAdvisor implements CallAdvisor {\n  public ChatClientResponse adviseCall(ChatClientRequest req, CallAdvisorChain chain) {\n    if (TransactionSynchronizationManager.isActualTransactionActive())\n      throw new IllegalStateException("Model call inside an open DB transaction");\n    return chain.nextCall(req);\n  }\n  public String getName() { return "no-open-transaction"; }\n  public int getOrder() { return Ordered.LOWEST_PRECEDENCE - 100; }\n}', lang: 'java' },
    { title: 'A refund is booked twice after a timeout', symptom: 'The gateway gives up after 30 seconds and the app sends the request again. Two rows, two payouts. The tool had an idempotency key.', cause: 'The key was made from the tool call id. The second run is a new conversation with the model, which hands out new ids. So the key was new as well.', fix: 'Build the key from something that is the same in both attempts: user, the <code>Idempotency-Key</code> of the HTTP request, tool name and payment id. Put a unique constraint on it. Insert the key in the same transaction as the booking (<code>on conflict do nothing</code>). A <code>select</code> before it is not enough, because two requests can both see nothing. If the key comes again with another amount, refuse.' },
    { title: 'After the upgrade to 2.x tools are never called', symptom: 'The code compiles. The model asks for a tool, and the application shows an empty answer.', cause: 'The code calls <code>chatModel.call(prompt)</code> directly. In 1.x the model classes ran the tools. In 2.0 that inner loop was removed.', fix: 'Use <code>ChatClient</code>, or run the loop yourself with <code>ToolCallingManager.executeToolCalls(prompt, response)</code> until the reply has no tool calls.' }
  ],
  puzzles: [
    { kind: 'predict', lang: 'java', q: 'A small copy of the advisor chain. <code>rag</code> has a lower order than the loop, <code>log</code> a higher one. The model needs two tool rounds before it answers. What is printed?', code: `import java.util.*;
import java.util.function.*;

public class Main {
    static Map<String, Integer> seen = new TreeMap<>();
    static int modelCalls = 0;

    static UnaryOperator<Supplier<String>> advisor(String name) {
        return next -> () -> { seen.merge(name, 1, Integer::sum); return next.get(); };
    }
    public static void main(String[] a) {
        Supplier<String> model = () -> ++modelCalls < 3 ? "TOOL" : "ANSWER";
        Supplier<String> inner = advisor("log").apply(model);
        Supplier<String> loop = () -> {
            String r;
            do { r = inner.get(); } while (r.equals("TOOL"));
            return r;
        };
        String out = advisor("rag").apply(loop).get();
        System.out.println(out + " " + modelCalls + " " + seen);
    }
}`, options: ['ANSWER 3 {log=1, rag=1}', 'ANSWER 3 {log=3, rag=3}', 'ANSWER 3 {log=3, rag=1}', 'ANSWER 2 {log=2, rag=1}'], answer: 2, run: true, expect: 'ANSWER 3 {log=3, rag=1}', explain: 'Two tool rounds and the final answer are three model calls. What sits inside the loop runs each time, what sits outside runs once. The same rule decides how often a real RAG, logging or guardrail advisor runs.' },
    { kind: 'predict', lang: 'java', q: 'The identity is stored in a <code>ThreadLocal</code> and also handed over as a parameter. The tool runs on another thread, as it does with streaming. What is printed?', code: `import java.util.function.*;

public class Main {
    static final ThreadLocal<String> CURRENT_USER = new ThreadLocal<>();

    static String tool(String fromContext) {
        return CURRENT_USER.get() + " / " + fromContext;
    }
    public static void main(String[] a) throws Exception {
        CURRENT_USER.set("ana");
        String[] out = new String[1];
        Thread worker = Thread.ofVirtual().start(() -> out[0] = tool("ana"));
        worker.join();
        System.out.println(out[0]);
        System.out.println(tool("ana"));
    }
}`, options: ['null / ana<br>ana / ana', 'ana / ana<br>ana / ana', 'null / null<br>ana / ana', 'null / ana<br>null / ana'], answer: 0, run: true, expect: 'null / ana\nana / ana', explain: 'A <code>ThreadLocal</code> belongs to one thread. <code>SecurityContextHolder</code> works like this by default. The parameter arrives in both cases. That is why the caller belongs into <code>toolContext</code>.' },
    { kind: 'predict', lang: 'java', q: 'A model sends an amount once as a JSON number that is read into a <code>double</code>, and once as text. What is printed?', code: `import java.math.BigDecimal;

public class Main {
    public static void main(String[] a) {
        String json = "12345678901234567.89";
        BigDecimal viaDouble = BigDecimal.valueOf(Double.parseDouble(json));
        BigDecimal viaText = new BigDecimal(json);
        System.out.println(viaDouble.toPlainString());
        System.out.println(viaText.toPlainString());
        System.out.println(new BigDecimal("40.0").equals(new BigDecimal("40.00")));
    }
}`, options: ['12345678901234567.89<br>12345678901234567.89<br>true', '12345678901234568<br>12345678901234567.89<br>true', '12345678901234567.89<br>12345678901234567.89<br>false', '12345678901234568<br>12345678901234567.89<br>false'], answer: 3, run: true, expect: '12345678901234568\n12345678901234567.89\nfalse', explain: 'A <code>double</code> has about 16 correct digits. The text keeps all of them. The third line is an old trap that matters for idempotency: <code>equals</code> also compares the scale. Compare amounts with <code>compareTo</code>.' },
    { kind: 'predict', q: 'The client sends the same request twice, because the first answer got lost. The model runs again and hands out a new tool call id. Two ways to build the key. How much money moves in each case?', code: `def run(key_from):
    booked, total = set(), 0
    for attempt, call_id in enumerate(["toolu_a1", "toolu_b7"]):
        request_id = "req-7"                  # the client repeats the same header
        key = {"call": call_id, "request": request_id}[key_from] + ":refund:P-100"
        if key in booked:                     # unique constraint in the database
            continue
        booked.add(key)
        total += 40
    return total

print(run("call"), run("request"))`, options: ['40 40', '40 80', '80 40', '80 80'], answer: 2, run: true, expect: '80 40', explain: 'The tool call id is new in each run, so it protects only against repeats inside one run. The id of the request stays the same.' },
    { kind: 'predict', q: 'A pool of 10 connections. One chat has 3 model calls of 4 seconds and 2 tool calls of 20 ms. How many chats per second can the pool carry at most, if the connection is held for the whole chat, and if it is held only in the tools?', code: `pool = 10
model_s, tool_s = 3 * 4.0, 2 * 0.020

whole_chat = pool / (model_s + tool_s)
tools_only = pool / tool_s
print(f"{whole_chat:.2f} {tools_only:.0f}")`, options: ['0.83 250', '2.50 250', '0.83 25', '10.00 500'], answer: 0, run: true, expect: '0.83 250', explain: 'Throughput = connections divided by the time each is held. With the transaction around the chat, less than one chat per second fits through. With short transactions the database is no longer the limit.' },
    { kind: 'concept', q: 'The model asks for two calls in one reply: <code>find_payment</code> and <code>refund_payment</code>. Only the second has <code>requiresConfirmation = true</code>. What does Spring AI 2.1 do?', options: ['It runs find_payment and pauses only for the refund', 'It runs nothing and returns the whole reply with open calls', 'It runs both and marks the refund as unconfirmed', 'It rejects the reply and asks the model for one call at a time'], answer: 1, explain: 'The whole reply pauses before any call runs. When you continue, every call of that reply needs a decision, <code>find_payment</code> too. LangChain4j’s approval works in the same way.' },
    { kind: 'concept', q: 'Spring AI retries a model call after a network error. Can this retry run your refund tool twice?', options: ['Yes, the retry repeats the whole turn with all its tools', 'Yes, if the tool has no requiresConfirmation flag', 'No, because Spring AI removes duplicate tool calls', 'No, it repeats one model call, and tools run between those calls'], answer: 3, explain: 'The retry sits around a single request to the provider. The tool results are already in that request. A repeat of the <b>whole turn</b> comes from outside: the browser, the gateway, a job queue. Against that only your idempotency key helps.' }
  ],
  interview: [
    { q: 'Explain the tool loop in Spring AI 2.x. Where does it run?', a: '<p>In the <code>ToolCallingAdvisor</code>, which <code>ChatClient</code> adds by itself. It calls the rest of the chain, looks for tool calls in the reply, runs them through the <code>ToolCallingManager</code>, adds the results and calls the chain again. In 1.x this loop was hidden inside each <code>ChatModel</code>.</p><p>So you can place advisors before or behind the loop, and code that uses a bare <code>ChatModel</code> must run the loop itself.</p>', lvl: 'core', fu: ['How do you stop a loop that never ends? <code>spring.ai.tools.limits.*</code>: 40 calls per tool and 150 in total by default. Lower them. By default the turn ends with the finish reason <code>toolCallLimitExceeded</code>.'] },
    { q: 'How do you bring the user’s identity to a tool?', a: '<p>Spring Security checks the login. The controller builds a small immutable object (user, tenant, rights) and passes it with <code>.toolContext(...)</code>. The tool takes a <code>ToolContext</code> parameter, which is not in the schema. Never make <code>tenantId</code> a tool parameter: the model fills those in, and text in the conversation can influence the model. In LangChain4j it is <code>InvocationParameters</code>.</p><p>Then the <b>service</b> checks, not the tool: <code>where id = ? and tenant = ?</code>. For a remote MCP server, send a token that was issued for that server. Do not forward the token of the browser.</p>', lvl: 'core', fu: ['Does @PreAuthorize work on a tool’s service? Yes with <code>.call()</code>, because it runs on the request thread. With <code>.stream()</code> the context is missing, unless you propagate it. An explicit parameter works in both.'] },
    { q: 'How does chat memory work with Postgres in Spring AI 2.1?', a: '<p>With <b>session memory</b>: starter <code>spring-ai-starter-model-session-jdbc</code>, tables <code>AI_SESSION</code>, <code>AI_SESSION_INDEX</code> and <code>AI_SESSION_EVENT</code>. <code>SessionAdvisors</code> loads and saves the messages, tool calls and results included. A compaction strategy keeps the last turns.</p><p>The old <code>ChatMemory</code> types are deprecated since 2.1. Their JDBC repository could not store tool messages.</p><p>Allow only one running call per session, because two at once mix their messages.</p>', lvl: 'deep' },
    { q: 'RAG with pgvector in Spring AI: what do you decide yourself?', a: '<p>The starter gives you a <code>VectorStore</code>, and <code>QuestionAnswerAdvisor</code> puts the found texts into the prompt. Left to you:</p><ul><li>chunk size and metadata, above all the tenant</li><li>the filter for each request</li><li>the threshold and <code>topK</code>: the default takes the four nearest documents, even if they do not fit</li><li>whether search is an advisor (always) or a tool (when needed)</li><li>who creates the schema: a migration tool in production, not <code>initialize-schema</code></li></ul><p>Chunking and index types are on <a href="../python/agent-memory-rag.html">Agent memory &amp; RAG</a>.</p>', lvl: 'deep' },
    { q: 'What does structured output guarantee?', a: '<p><code>.entity(Decision.class)</code> adds the JSON schema to the prompt and converts the answer. With <code>useProviderStructuredOutput()</code> the provider enforces the schema, if the model supports it. With <code>validateSchema()</code> Spring AI checks the answer and repeats the call with the error, up to three times.</p><p>All of this is about <b>form</b>. A valid amount can still be wrong. Check the business rules in your service. Each repeat is one more paid call, and the validation does not work with streaming.</p>', lvl: 'deep' },
    { q: 'How does a Spring Boot service become an MCP server?', a: '<p>Add <code>spring-ai-starter-mcp-server-webmvc</code>, annotate a bean method with <code>@McpTool</code> and set the protocol. In our test a client with <code>protocol: MODERN</code> found the tool and called it through a <code>ChatClient</code>, with Spring Security in front.</p><p>Two protocol families exist. The older one, up to version 2025-11-25, starts with a handshake and may use sessions. Version 2026-07-28 is stateless, so any instance can answer any request. A server speaks the one you configure. LangChain4j’s client tries the new one first and falls back.</p><p>More in <a href="mcp-servers-production.html">Building &amp; securing MCP servers</a>.</p>', lvl: 'deep' },
    { q: 'Spring AI or LangChain4j?', a: '<div class="tscroll"><table class="t"><tr><th></th><th>Spring AI 2.1</th><th>LangChain4j 1.25</th></tr><tr><td>Style</td><td>Fluent <code>ChatClient</code> with advisors</td><td>Interface with annotations</td></tr><tr><td>Runs in</td><td>Spring Boot 4</td><td>Plain Java, Spring Boot, Quarkus</td></tr><tr><td>Multi-agent</td><td><code>Agent&lt;I, O&gt;</code> and graphs: separate experimental project, planned for 3.0</td><td><code>langchain4j-agentic</code>: sequence, loop, parallel, supervisor. Marked experimental</td></tr><tr><td>Guardrails</td><td>Write an advisor</td><td>Input, output and tool guardrails. Marked experimental</td></tr><tr><td>Test model</td><td>Write your own fake</td><td><code>MockChatModel</code> in <code>langchain4j-test</code></td></tr></table></div><p>In a Spring Boot shop Spring AI fits the configuration and metrics you have. On Quarkus or plain Java, take LangChain4j. But read its notes: on Quarkus its new tool approval is not applied yet, so such tools run without asking. For one provider and a few calls, the official Java SDK (Anthropic, OpenAI, Google) is enough. You write the loop yourself then.</p>', lvl: 'core' },
    { q: 'Java or Python for the agent?', a: '<div class="tscroll"><table class="t"><tr><th>Question</th><th>Points to Java</th><th>Points to Python</th></tr><tr><td>Where are the rules and data?</td><td>In a Spring service in the same process</td><td>Behind APIs anyway</td></tr><tr><td>How complex is the control flow?</td><td>One loop, a few tools, one approval</td><td>Long graphs with resume and branches: LangGraph is mature here</td></tr><tr><td>Evaluation and experiments</td><td>JUnit with a fake, a small eval set</td><td>Most eval tools, notebooks and data work</td></tr><tr><td>Who is on call?</td><td>Java team</td><td>Python team</td></tr><tr><td>New provider features</td><td>Often later in frameworks, fast in the official SDKs</td><td>Usually first</td></tr></table></div><p><b>The split</b> is often the best answer. The agent runs in Python. The Java services stay the owner of rules, transactions and rights, and offer a few well-shaped tools through MCP or REST. The price: one more hop, contracts to version, and tracing across two languages. For one small use case and one team it is too much.</p>', lvl: 'core' },
    { q: 'How do you test an agent in Java without calling a model?', a: '<p>Three levels.</p><ol><li><b>Service tests</b> without AI: rules, tenants, double booking.</li><li><b>Loop tests</b> with a scripted <code>ChatModel</code> and a real Postgres from Testcontainers with a pgvector image. Check database rows and the recorded prompts, not nice words.</li><li><b>Evals</b> with the real model, on a schedule, with a pass rate instead of one assert.</li></ol><p>The fake throws if the agent asks more often than the script allows. That finds loops. See <a href="agent-testing.html">Testing &amp; evaluating agents</a>.</p>', lvl: 'core' },
    { q: 'What do you monitor, and what is missing by default?', a: '<p>Micrometer gets observations for <code>spring.ai.chat.client</code>, <code>spring.ai.advisor</code>, <code>spring.ai.tool</code>, <code>gen_ai.client.operation</code> and vector queries, and the counter <code>gen_ai.client.token.usage</code>. With the OpenTelemetry starter they become traces.</p><p>Not there by default: prompt and answer texts (good, they hold personal data), all traces (Boot samples 10%), the cost per tenant, and an alarm when a turn needs too many rounds. See <a href="agent-observability-cost.html">Observability, latency &amp; cost</a>.</p>', lvl: 'deep' },
    { q: 'You must move an agent from Spring AI 1.x to 2.x. What do you plan?', a: '<ul><li><b>Platform first.</b> Spring Boot 4 with Jackson 3. That is the larger part.</li><li><b>Tool loop.</b> Search for direct <code>ChatModel</code> calls with tools, <code>internalToolExecutionEnabled</code>, <code>toolNames(...)</code> and <code>ToolCallAdvisor</code>. All were removed or renamed.</li><li><b>Memory.</b> The conversation id is mandatory. The JDBC table got a <code>sequence_id</code> column. In 2.1 go straight to session memory.</li><li><b>Options.</b> Immutable, built with builders. Many property names lost the <code>.options</code> part. There is no default temperature any more.</li><li><b>Modules.</b> The vector store advisor and the MCP annotations have new names, the Azure OpenAI module is gone in favour of the OpenAI one.</li></ul><p>OpenRewrite recipes exist for the MCP renames. Write the loop tests <b>before</b> the upgrade. Nothing else notices when a tool is quietly no longer called.</p>', lvl: 'deep' },
    { q: 'Where do the facts on this page come from?', a: '<p>Checked on 27 December 2026 against sources and Maven Central.</p><ul><li><a href="https://github.com/spring-projects/spring-ai/tree/v2.1.1" target="_blank" rel="noopener">Spring AI 2.1.1</a>: code and reference manual in the repository, with the upgrade notes for 2.0 and 2.1.</li><li><a href="https://github.com/langchain4j/langchain4j/tree/1.25.0" target="_blank" rel="noopener">LangChain4j 1.25.0</a>. The agentic module is 1.25.0-beta35.</li><li>Spring Boot 4.2.1, MCP Java SDK 2.2.1, <a href="https://modelcontextprotocol.io/specification/2026-07-28" target="_blank" rel="noopener">MCP specification 2026-07-28</a>.</li><li><a href="https://github.com/anthropics/anthropic-sdk-java" target="_blank" rel="noopener">Anthropic Java SDK</a> 3.27.0, OpenAI Java 5.12.1, Google GenAI 2.12.0: versions only.</li></ul><p>The code tabs were compiled and tested with JDK 21, PostgreSQL 16 and pgvector 0.6.0: 20 tests, scripted model, no provider call. The fourfold time comes from a fake model that waits 400 ms. It shows the effect and is no benchmark.</p><p>Not confirmed: the Testcontainers setup was compiled but not run, because Docker was not available. No real provider was called. The separate <code>spring-ai-agent</code> project (0.8.1) was read about, not tried.</p>', lvl: 'core' }
  ],
  code: [
    { title: "Tools and service: identity, short transaction, no double refund", lang: 'java', code: `// Imports are left out in all tabs.
record Caller(String userId, String tenant, boolean canRefund) {}

@Component
class PaymentTools {
  private final PaymentService payments;
  PaymentTools(PaymentService payments) { this.payments = payments; }

  @Tool(name = "find_payment", description = "Look up one payment by id. Returns amount and refunded so far.")
  PaymentService.Payment find(@ToolParam(description = "Payment id, e.g. P-100") String id, ToolContext ctx) {
    return payments.find(caller(ctx), id);
  }

  @Tool(name = "refund_payment", requiresConfirmation = true,
        description = "Refund part or all of a payment. A person confirms before it runs.")
  PaymentService.Refund refund(@ToolParam(description = "Payment id") String id,
                               @ToolParam(description = "Amount as text, e.g. 40.00") String amount, ToolContext ctx) {
    var who = caller(ctx);
    var key = who.tenant() + ":" + who.userId() + ":" + ctx.getContext().get("requestId") + ":refund:" + id;
    return payments.refund(who, id, new BigDecimal(amount), key);
  }

  private static Caller caller(ToolContext ctx) { return (Caller) ctx.getContext().get("caller"); }
}

@Service
class PaymentService {
  record Payment(String id, BigDecimal amount, BigDecimal refunded) {}
  record Refund(String paymentId, BigDecimal amount, boolean replayed) {}
  private final JdbcClient db;
  PaymentService(JdbcClient db) { this.db = db; }

  Payment find(Caller who, String id) {
    return db.sql("select id, amount, refunded from payment where id = ? and tenant = ?")
        .params(id, who.tenant()).query(Payment.class).optional()
        .orElseThrow(() -> new IllegalArgumentException("No payment " + id + ". Ask the user for the id."));
  }

  @Transactional                                    // short: starts and ends inside one tool call
  Refund refund(Caller who, String id, BigDecimal amount, String idemKey) {
    if (!who.canRefund()) throw new IllegalArgumentException("This user may not issue refunds.");
    var p = db.sql("select id, amount, refunded from payment where id = ? and tenant = ? for update")
        .params(id, who.tenant()).query(Payment.class).optional()
        .orElseThrow(() -> new IllegalArgumentException("No payment " + id + "."));
    int added = db.sql("insert into refund(idem_key, payment_id, amount, requested_by) values (?,?,?,?) on conflict do nothing")
        .params(idemKey, id, amount, who.userId()).update();
    if (added == 0) {                                  // the key is known: a retry, or a changed request
      var first = db.sql("select amount from refund where idem_key = ?").param(idemKey).query(BigDecimal.class).single();
      if (first.compareTo(amount) != 0) throw new IllegalArgumentException("This request already refunded " + first + ".");
      return new Refund(id, first, true);              // nothing happens twice
    }
    if (amount.signum() <= 0 || p.refunded().add(amount).compareTo(p.amount()) > 0)
      throw new IllegalArgumentException("Refund exceeds what is left on " + id + ".");
    db.sql("update payment set refunded = refunded + ? where id = ?").params(amount, id).update();
    return new Refund(id, amount, false);
  }
}`, note: "<code>requestId</code> is the <code>Idempotency-Key</code> header of the HTTP request. A refund that breaks a rule throws, so the row with the key is rolled back and a corrected request can follow. Tested: the second approval of the same call moves no money." },
    { title: "Agent bean and endpoints: chat, approval, SSE", lang: 'java', code: `@Configuration
class AgentConfig {
  /** The model may read our own messages. A SQL error or a stack trace stays here. */
  @Bean
  ToolExecutionExceptionProcessor toolErrors() {
    return ex -> {
      if (ex.getCause() instanceof IllegalArgumentException ours) return "Error: " + ours.getMessage();
      throw ex;
    };
  }

  @Bean
  ChatClient paymentsAgent(ChatClient.Builder builder, SessionService sessions, PaymentTools tools, NoOpenTransactionAdvisor noTx) {
    return builder
        .defaultSystem("You help payment operations staff. Never invent an id or an amount.")
        .defaultTools(tools)
        .defaultAdvisors(noTx)
        .defaultAdvisors(SessionAdvisors.builder(sessions)
            .compaction(new TurnCountTrigger(20), WindowCompactionStrategy.builder().lastTurns(10).build())
            .build())
        .build();
  }
}

@RestController
class ChatController {
  record Ask(String text) {}
  record Pending(String key, String tool, String arguments) {}
  record Reply(String text, List<Pending> needsApproval) {}

  private final ChatClient agent; private final SessionService sessions;
  private final ToolCallingManager manager; private final PaymentTools tools;
  ChatController(ChatClient agent, SessionService sessions, ToolCallingManager manager, PaymentTools tools) {
    this.agent = agent; this.sessions = sessions; this.manager = manager; this.tools = tools; }

  static Caller caller(Authentication auth) {                       // from the verified login, never from the model
    var may = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_REFUNDS"));
    return new Caller(auth.getName(), "acme", may);
  }

  @PostMapping("/chats/{chatId}")
  Reply chat(@PathVariable String chatId, @RequestHeader("Idempotency-Key") String requestId,
             @RequestBody Ask ask, Authentication auth) {           // note: no @Transactional here
    ChatResponse r = agent.prompt().user(ask.text())
        .toolContext(Map.of("caller", caller(auth), "requestId", requestId))
        .advisors(SessionAdvisors.session(auth.getName() + ":" + chatId))
        .call().chatResponse();
    var waiting = ToolCallDecisions.awaitingDecision(r);
    var calls = r.getResult().getOutput().getToolCalls();
    return new Reply(r.getResult().getOutput().getText(), waiting.isEmpty() ? List.of()
        : calls.stream().map(c -> new Pending(c.id(), c.name(), c.arguments())).toList());
  }

  record Decision(String key, boolean allow) {}

  @PostMapping("/chats/{chatId}/decisions")
  Reply decide(@PathVariable String chatId, @RequestHeader("Idempotency-Key") String requestId,
               @RequestBody List<Decision> body, Authentication auth) {
    var session = auth.getName() + ":" + chatId;
    var paused = sessions.getMessages(session).getLast();          // the server's copy, not what the browser sends
    if (!(paused instanceof AssistantMessage reply) || !reply.hasToolCalls()) throw new IllegalStateException("Nothing to decide");
    var context = Map.<String, Object>of("caller", caller(auth), "requestId", requestId);
    var options = ToolCallingChatOptions.builder().toolCallbacks(ToolCallbacks.from(tools)).toolContext(context).build();
    var decisions = ToolCallDecisions.of(body.stream().map(d -> d.allow()
        ? ToolCallDecision.allow(d.key()) : ToolCallDecision.deny(d.key(), "The user said no.")).toArray(ToolCallDecision[]::new));
    var ran = manager.executeToolCalls(new Prompt(List.of(), options), new ChatResponse(List.of(new Generation(reply))), decisions);
    var text = agent.prompt().messages(ran.conversationHistory().getLast())      // hand the result to the model
        .toolContext(context).advisors(SessionAdvisors.session(session)).call().content();
    return new Reply(text, List.of());
  }

  @PostMapping(value = "/chats/{chatId}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
  Flux<String> stream(@PathVariable String chatId, @RequestHeader("Idempotency-Key") String requestId,
                      @RequestBody Ask ask, Authentication auth) {
    return agent.prompt().user(ask.text())
        .toolContext(Map.of("caller", caller(auth), "requestId", requestId))
        .advisors(SessionAdvisors.session(auth.getName() + ":" + chatId))
        .stream().content();
  }
}`, note: "No <code>@Transactional</code> in this class. The approval uses the reply stored on the server, not one sent by the browser. Spring AI does not check who approves, so do that here for real rules (second person, limits). When you continue the run later or on another instance, store the first request id with the open call. Set <code>initialize-schema</code> to never in production and create the tables with your migration tool." },
    { title: "Tests with a scripted model", lang: 'java', code: `/** A fake model: each request takes the next scripted step, and every prompt is recorded. */
class ScriptedChatModel implements ChatModel {
  final Deque<Function<Prompt, AssistantMessage>> steps = new ArrayDeque<>();
  final List<Prompt> seen = new ArrayList<>();
  Runnable onCall = () -> {};

  ScriptedChatModel callsTool(String id, String name, String json) {
    return step(p -> AssistantMessage.builder().content("")
        .toolCalls(List.of(new AssistantMessage.ToolCall(id, "function", name, json))).build());
  }
  ScriptedChatModel says(String text) { return step(p -> new AssistantMessage(text)); }
  ScriptedChatModel step(Function<Prompt, AssistantMessage> s) { steps.add(s); return this; }
  void reset() { steps.clear(); seen.clear(); onCall = () -> {}; }

  @Override public ChatResponse call(Prompt p) {
    seen.add(p); onCall.run();
    if (steps.isEmpty()) throw new AssertionError("The agent asked the model once more than the script allows");
    return new ChatResponse(List.of(new Generation(steps.pop().apply(p))));
  }
  @Override public Flux<ChatResponse> stream(Prompt p) { return Flux.defer(() -> Flux.just(call(p))); }
  @Override public ChatOptions getOptions() { return ToolCallingChatOptions.builder().build(); }
}

@SpringBootTest(properties = "spring.ai.model.chat=none")      // the fake is a bean in a @TestConfiguration
class AgentTest {
  // Postgres: a PostgreSQLContainer bean with @ServiceConnection, image pgvector/pgvector:pg16
  // ask(text, requestId, who) = agent.prompt().user(..).toolContext(..).advisors(SessionAdvisors.session(chat))

  @Test void refundWaitsForApprovalThenRunsOnce() {
    model.callsTool("c1", "refund_payment", "{\\"id\\":\\"P-100\\",\\"amount\\":\\"40.00\\"}");
    var paused = ask("Refund 40 on P-100", "r7", ANA).call().chatResponse();
    assertThat(ToolCallDecisions.awaitingDecision(paused)).containsExactly("c1");
    assertThat(refunded()).isEqualByComparingTo("0");

    var opts = ToolCallingChatOptions.builder().toolCallbacks(ToolCallbacks.from(tools))
        .toolContext(Map.of("caller", ANA, "requestId", "r7")).build();
    for (int i = 0; i < 2; i++) {             // the approver double-clicks
      manager.executeToolCalls(new Prompt(List.of(), opts), paused, ToolCallDecisions.of(ToolCallDecision.allow("c1")));
    }
    assertThat(refunded()).isEqualByComparingTo("40.00");
  }

  @Test void toolTransactionIsShort() {
    List<Boolean> active = new ArrayList<>();
    model.onCall = () -> active.add(TransactionSynchronizationManager.isActualTransactionActive());
    model.callsTool("c1", "find_payment", "{\\"id\\":\\"P-100\\"}").says("ok");
    ask("x", "r1", ANA).call().content();
    assertThat(active).containsExactly(false, false);
  }
}`, note: "The fake answers from a script, so the tests are fast and always give the same result. The second test would fail if somebody put a transaction around the chat." },
    { title: "LangChain4j 1.25: AI Service, guardrail, small agent loop", lang: 'java', code: `class Lc4j {
  interface PaymentsAssistant {
    @SystemMessage("You help payment operations staff. Never invent an id or an amount.")
    Result<String> chat(@UserMessage String question, InvocationParameters who);
  }

  static class Tools {
    private final PaymentService payments;
    Tools(PaymentService payments) { this.payments = payments; }

    @Tool(name = "find_payment", value = "Look up one payment by id.")
    PaymentService.Payment find(@P("Payment id, e.g. P-100") String id, InvocationParameters who) {
      return payments.find(who.get("caller"), id);          // hidden from the model, like ToolContext
    }
  }

  static class NoCardNumbers implements OutputGuardrail {
    @Override public OutputGuardrailResult validate(AiMessage reply) {
      return reply.text().matches("(?s).*\\\\b\\\\d{16}\\\\b.*") ? reprompt("Contains a card number", "Answer again without the card number.") : success();
    }
  }

  static PaymentsAssistant assistant(ChatModel model, PaymentService payments) {
    return AiServices.builder(PaymentsAssistant.class)
        .chatModel(model).tools(new Tools(payments))
        .maxToolCallingRoundTrips(6)                         // the default is 100
        .toolExecutionErrorHandler(ToolExecutionErrorHandler.failInvocationUnlessVisibleToLlm())
        .outputGuardrails(new NoCardNumbers())
        .build();
  }

  public interface Drafter { @UserMessage("Write a short reply to this customer: {{question}}. Fix: {{review}}")
    @Agent(value = "Writes the reply", outputKey = "draft") String draft(@V("question") String question, @V("review") String review); }
  public interface Reviewer { @UserMessage("Reply OK or say what is wrong with: {{draft}}")
    @Agent(value = "Checks the reply", outputKey = "review") String review(@V("draft") String draft); }

  static String draftAndReview(ChatModel model, String question) {
    var drafter = AgenticServices.agentBuilder(Drafter.class).chatModel(model).build();
    var reviewer = AgenticServices.agentBuilder(Reviewer.class).chatModel(model).build();
    var loop = AgenticServices.loopBuilder().subAgents(drafter, reviewer).maxIterations(3)
        .exitCondition(s -> s.readState("review", "").startsWith("OK")).outputKey("draft").build();
    return (String) loop.invoke(Map.of("question", question, "review", "nothing yet"));
  }
}`, note: "Compile with <code>-parameters</code>. Agent interfaces must be public. The guardrail and the agentic module are marked experimental in 1.25. By default the output guardrail checks at most two answers." }
  ]
});
