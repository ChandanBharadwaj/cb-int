IA.register({
  track: 'agents',
  slug: 'agent-observability-cost',
  title: 'Observability, latency & cost',
  tagline: 'An agent can answer with status 200 and still be wrong, slow and expensive. You need one trace per run, a check of the outcome, and one number that joins quality and money: <b>cost per solved task</b>.',
  tldr: {
    problem: 'Classic monitoring sees requests, errors and seconds. An agent run is a chain of model calls and tools with a different length each time. The same question costs 3 calls today and 14 tomorrow. Without a trace nobody can say why, and without an outcome nobody knows if it was worth it.',
    model: 'Record each run as a <b>tree of spans</b>: run, model calls, tool calls, with tokens, versions and a business id, but without customer content. Add later whether the case was <b>solved</b>. Then steer by cost per solved task and p95 time. Save money in this order: fewer turns, smaller results, a stable prefix for the cache, then batch, effort and smaller models, always measured against the solved rate.',
    hook: 'Do not ask “what does a run cost?” Ask <b>“what does a solved case cost, and how many are left for people?”</b>',
    facts: [
      { v: 'v0.1.0', l: 'is the first separate release of the OpenTelemetry GenAI conventions. All of them still have the status Development, so names can change' },
      { v: '×3.5', l: 'input tokens when an example run has 20 turns instead of 10, because every call sends the whole history again (calculated in puzzle 2)' },
      { v: 'cached ⊂ input', l: 'In OpenTelemetry the input tokens already include cached ones, and output includes reasoning. Some provider APIs count differently. Adding everything doubles your bill on paper' }
    ]
  },
  intro: {
    what: 'Deployment, scaling and streaming servers are in <a href="../python/serving-agents.html">Serving agents</a>. How to decide whether a run was good is in <a href="agent-testing.html">Testing &amp; evaluating agents</a>. Why the context grows is in <a href="agent-context-engineering.html">Context engineering</a>. This page is about seeing, calculating and limiting in production.',
    analogy: { icon: '🚕', title: 'The taxi company', text: 'Counting trips per day says little. The owner wants to know: did the passenger arrive, what did the trip cost, where was the time lost? So each car records its route: start, stops, traffic jam, end. A cheap car that drops one of three passengers half-way is not cheap, because somebody must fetch them. And there is a meter with a limit, so that a lost driver does not circle the city all night.' },
    steps: [
      { t: 'One trace per run', d: 'The run is the root span. Each model call and each tool call is a child. A model that calls a second agent gets one deeper level.' },
      { t: 'Put versions on it', d: 'Model, prompt version, tool version, build. Without them you cannot say what changed on Tuesday.' },
      { t: 'Add the business id', d: 'Case, tenant and run id, so that a complaint leads to the trace in one search. No names, no account numbers.' },
      { t: 'Decide about content', d: 'Prompts and results are customer data. The default is off. If you need them: separate store, short retention, few readers.' },
      { t: 'Bring back the outcome', d: 'Solved, not solved, handed over, reopened after three days. This often arrives hours later and is joined by the run id.' },
      { t: 'Calculate per solved task', d: 'All runs are paid, only solved ones count. Add the price of the person who does the rest.' },
      { t: 'Set limits before the call', d: 'Turns, time and money per run and tenant, reserved before the request is sent. A loop is stopped and not reported next month.' },
      { t: 'Pull levers in order', d: 'First those without loss of quality. Then the others, each with an eval.' }
    ],
    widget: 'agent-observability-cost-intro',
    terms: [
      ['span', 'One timed step with a name, attributes and a parent.'],
      ['trace', 'All spans of one run, joined by a trace id.'],
      ['conversation id', 'Joins several runs of the same chat. It is not the trace id.'],
      ['p95', '95% of the runs are faster than this. An average hides the slow ones.'],
      ['time to first token', 'Waiting time until the first piece of text. It decides how fast a chat feels.'],
      ['cache read', 'The provider reuses a prefix it has processed before. Cheaper and faster.'],
      ['reasoning tokens', 'Tokens the model uses for thinking. They are part of the output and you pay for them even if you do not see them.'],
      ['effort', 'A setting of some models for how much they think and write.'],
      ['cascade', 'A cheap model tries first, a check decides whether a stronger one is needed.'],
      ['circuit breaker', 'Code that stops a run or a tenant when a limit is reached.'],
      ['tail sampling', 'The decision to keep a trace is made at the end, when you know whether it was slow, wrong or expensive.']
    ]
  },
  visual: {
    title: 'Where do time and money go in one run?',
    caption: 'A run of an example agent as a waterfall. Click a bar to see its attributes. Then pull the levers and watch the time, the tokens and the cost per solved task. All prices are units and can be changed. The effects on quality are assumptions that you set yourself.'
  },
  gotchas: [
    { trap: 'Adding cached and reasoning tokens again', code: 'total = input_tokens + cache_read + output_tokens + reasoning', lang: 'python', why: 'In OpenTelemetry <code>gen_ai.usage.input_tokens</code> includes cached tokens and <code>output_tokens</code> includes reasoning. Some provider APIs report input without the cached part. One formula for all is wrong for somebody.', fix: 'Convert each provider’s answer to one internal shape (fresh, cache read, cache write, output) directly after the call. Test the conversion against a real invoice line.' },
    { trap: '“Status OK” as success', why: 'A run that ends with a friendly wrong answer is green on every technical dashboard. So is a run that stopped at the turn limit.', fix: 'Record the stop reason and an outcome from a check of the final state. Show runs without a known outcome as their own number.' },
    { trap: 'Tool errors that look like success', why: 'The tool returns <code>{"error": "timeout"}</code> as normal text for the model. The span is green, the model tries again five times.', fix: 'Set <code>error.type</code> and the span status when the result says error. Watch the error rate and the repeats per tool.' },
    { trap: 'Prompts in the tracing system', why: 'Now customer data is in a tool with many readers and a long retention, perhaps in another country. Exception messages can carry it as well.', fix: 'Content off by default. In the conventions these attributes are opt-in, too. If needed, store content elsewhere and put only a reference in the span. Record the type of an exception and not its message.' },
    { trap: 'Cheaper model, more expensive case', why: 'It needs more turns, solves fewer cases, and the rest goes to people. The price per token fell, the price per solved case rose.', fix: 'Compare cost per solved task including handover, with the same tasks and enough of them.' },
    { trap: 'Alarm on the monthly bill', why: 'A loop on Friday evening is visible on the invoice at the end of the month.', fix: 'Limits per run stop it in minutes. In addition an alarm on cost per hour and tenant against the usual value.' },
    { trap: 'Counting every parallel tool as saved money', why: 'Parallel calls shorten the wait. They do not reduce tokens. Three results arrive in the context just the same.', fix: 'Use parallel tools for latency. Use smaller results and fewer turns for cost. Do not run writes in parallel that depend on each other.' },
    { trap: 'Attribute names from an old library', why: 'The conventions are young. Example: “cache_creation” became <code>gen_ai.usage.cache_write.input_tokens</code>, while the Python constants package 0.67b2 still has the old name.', fix: 'Write the names in one file of your own, record the version, and change dashboards and code together.' }
  ],
  scenarios: [
    { title: 'Costs tripled overnight, traffic did not', symptom: 'Cost per solved task rises from 0.019 to 0.060 units. Solved rate and number of runs are unchanged.', diagnose: 'Compare one normal trace with one new trace. The number of calls is equal and total input is equal. <code>cache_read</code> is zero in every call. The prompt version changed on the evening before.', cause: 'Someone put the current time in the first line of the system prompt. The prefix is different in each request, so nothing can be read from the cache.', fix: 'Move changing values to the end of the context. A test builds the request twice and compares the first part byte by byte. An alarm watches the share of cached tokens per build. See <a href="agent-context-engineering.html">Context engineering</a>.' },
    { title: '“The assistant is slow”', symptom: 'Median 6 seconds, p95 70 seconds. The model provider reports normal times.', diagnose: 'Sort traces by duration and look at the longest child spans. In the slow ones there is one tool with 30 seconds, twice.', cause: 'A search service without an index for one tenant. The tool has a time-out of 30 seconds and one retry. The model waits for both.', fix: 'Time-out of 5 seconds, a clear error result with advice, and the index. The remaining time of the run is passed to each tool, so that no tool gets more than what is left.' },
    { title: 'One bad run, step by step', symptom: 'A customer complains about a wrong statement in case 4711.', diagnose: '<ol><li>Case id → run id → trace.</li><li>Stop reason and versions: normal, but a new tool version.</li><li>Go through the spans backwards from the wrong sentence: which tool result contains it?</li><li>None does. The result of <code>get_trace</code> was cut after 4,000 characters.</li><li>Replay the run with recorded tool results: same error. With the full result: correct.</li></ol>', cause: 'The new tool version cuts long results without saying so. The model filled the gap.', fix: 'The tool returns the newest entries, the total number and a note how to get more. The recorded run becomes a test case. A metric counts cut results.' },
    { title: 'The cascade that saved nothing', symptom: 'A small model now answers first. Token costs fall by 40%. The team lead sees more open cases.', cause: 'The small model decides itself whether it is sure. It is always sure. In addition the change to the large model loses the cache.', fix: 'The check is code or an independent test, not the model’s own opinion. Cases are divided by type before the start: simple status questions to the small model, everything else directly to the large one. Before that, try the large model with less effort.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A run costs 40 cents with the large model and 10 with the small one. An unsolved case costs 400 cents of a person’s time. What does a solved case cost: tokens only, and everything?', code: `runs = {                       # runs, solved, tokens cost per run in cents
    "large": (100, 90, 40),
    "small": (100, 60, 10),
}
person = 400                   # cents when a person has to finish the case

lines = []
for name, (n, solved, cents) in runs.items():
    tokens_only = n * cents / solved
    everything = (n * cents + (n - solved) * person) / solved
    lines.append(f"{name} {tokens_only:.0f} {everything:.0f}")
print(" | ".join(lines))`, options: ['large 44 89 | small 17 283', 'large 40 80 | small 10 170', 'large 44 44 | small 17 17', 'large 44 484 | small 17 417'], answer: 0, run: true, expect: "large 44 89 | small 17 283", explain: 'With tokens alone the small model looks nearly three times cheaper. With the 40 unsolved cases it is three times more expensive. Put in your own numbers. If open cases cost little, the result turns round.' },
    { kind: 'predict', q: 'Each turn adds 2,000 tokens and each call sends the whole history. How many input tokens are sent with 5, 10 and 20 turns?', code: `start, per_turn = 4_000, 2_000       # tokens at the first call, tokens added by each turn

def tokens_sent(turns):              # every call sends the whole history again
    return sum(start + per_turn * t for t in range(turns))

print(tokens_sent(5), tokens_sent(10), tokens_sent(20))`, options: ['14000 24000 44000', '40000 80000 160000', '40000 130000 460000', '30000 60000 120000'], answer: 2, run: true, expect: "40000 130000 460000", explain: 'Twice the turns mean about 3.5 times the tokens here. That is why “fewer turns” and “smaller results” are the first levers. A cache lowers the price of the repeated part, but it does not make it disappear.' },
    { kind: 'predict', q: 'Out of 100 runs 5 are very slow. In addition each model call has a 5% chance of being slow. What is printed?', code: `import math

seconds = sorted([4] * 90 + [6] * 5 + [60] * 5)

def percentile(xs, p):               # nearest rank
    return xs[math.ceil(p / 100 * len(xs)) - 1]

turns = 8
slow_call = 0.05                     # share of model calls that are slow
print(percentile(seconds, 50), percentile(seconds, 95), percentile(seconds, 99), sum(seconds) / len(seconds))
print(f"{1 - (1 - slow_call) ** turns:.0%}")`, options: ['4 60 60 6.9\n5%', '4 6 60 6.9\n34%', '4 6 60 4.1\n40%', '6 60 60 6.9\n34%'], answer: 1, run: true, expect: "4 6 60 6.9\n34%", explain: 'p95 is 6 and misses the problem exactly, p99 shows it, and the average 6.9 describes no run at all. With eight calls in a row every third run meets a slow call. Watch p95 <b>and</b> p99, and use fewer sequential calls.' },
    { kind: 'predict', q: 'Two dashboards read the same usage numbers in the OpenTelemetry meaning. What do they show?', code: `usage = {"input_tokens": 10_000, "cache_read": 8_000, "output_tokens": 600, "reasoning": 400}
fresh_price, cache_price, output_price = 10, 1, 50        # example units per 1,000 tokens

def dashboard_a(u):                                       # "add up everything"
    return (u["input_tokens"] * fresh_price + u["cache_read"] * cache_price
            + (u["output_tokens"] + u["reasoning"]) * output_price) // 1000

def dashboard_b(u):                                       # cached is part of input, reasoning is part of output
    fresh = u["input_tokens"] - u["cache_read"]
    return (fresh * fresh_price + u["cache_read"] * cache_price + u["output_tokens"] * output_price) // 1000

print(dashboard_a(usage), dashboard_b(usage))`, options: ['158 58', '58 58', '138 58', '158 138'], answer: 0, run: true, expect: "158 58", explain: 'Dashboard A pays for 8,000 cached tokens twice, first at the full price, and for reasoning twice. Its result is 2.7 times too high. Such an error does not show itself, because the curve has the right shape. Compare the sum with an invoice once a month.' },
    { kind: 'concept', q: 'Which measure would you put first on the dashboard of a case-handling agent?', options: ['Tokens per day', 'Average response time of the model API', 'Solved rate and cost per solved task, with the number of unchecked runs', 'Number of tool calls'], answer: 2, explain: 'The others explain a change, but they do not say whether the agent is useful. The number of unchecked runs shows how far you can trust the rate.' },
    { kind: 'concept', q: 'You can keep only 5% of the traces. Which rule is best?', options: ['Every twentieth run at the start', 'Keep all errors, stops by limit, slow, expensive, refused and complained runs, and a random share of the rest', 'Only runs of large customers', 'Only errors'], answer: 1, explain: 'The decision falls at the end, when you know the result. The random share is needed to know what is normal. Metrics and cost are counted over all runs, before sampling. Audit records of effects are not sampled at all.' },
    { kind: 'concept', q: 'Where is the best place for the budget check?', options: ['In a nightly job over the costs', 'In the system prompt: “use at most 10 calls”', 'Before each model call: reserve the worst case, correct afterwards', 'After each model call'], answer: 2, explain: 'With a check afterwards, 50 parallel runs can all pass and then exceed the limit together. Reserving first is the same pattern as an authorisation for a card payment. A sentence in the prompt is a wish.' },
    { kind: 'concept', q: 'Which lever may reduce quality and therefore needs an eval before use?', options: ['Stable prefix for the cache', 'Lower effort or a smaller model', 'Batch processing for a report at night', 'Parallel reading tools'], answer: 1, explain: 'Cache and batch change price and time but not the text that the model sees. Smaller results and fewer turns also change the context. They often improve quality, but measure them as well.' }
  ],
  interview: [
    { q: 'What do you want to see in the trace of an agent?', a: '<p>The root span is the run: agent, build, case id, tenant, stop reason, turns, total tokens. Children are model calls with model, finish reason, input, cached and output tokens and time to first token. Tool spans have name, call id, duration, error type and size of the result. For risky effects also the policy decision and the approval id.</p><p>No content by default. Prompt version and tool version are important, because most regressions are changes of ours.</p>', lvl: 'core' },
    { q: 'What is the state of the OpenTelemetry conventions for GenAI?', a: '<p>They have moved to their own repository and had a first release v0.1.0. Everything has the status “Development”. The important span names are <code>invoke_agent {agent}</code>, <code>chat {model}</code> and <code>execute_tool {tool}</code>, with attributes such as <code>gen_ai.operation.name</code>, <code>gen_ai.provider.name</code>, <code>gen_ai.request.model</code>, <code>gen_ai.usage.input_tokens</code>.</p><p>I use them, because backends understand them. I keep the names in one file, so that a change is one commit.</p>', fu: 'How do spans of an MCP server join? The MCP specification of 28 July 2026 reserves <code>traceparent</code>, <code>tracestate</code> and <code>baggage</code> in <code>_meta</code>.', lvl: 'core' },
    { q: 'Which metrics matter, and which are noise?', a: '<p>First: solved rate, cost per solved task, p95 time, share handed over to people. These four belong together. If one improves, I look at the other three.</p><p>For the cause: turns per run, error rate per tool, repeated calls, size of results, share of cached tokens, stops by limit, approval rate and time to approval. Noise on its own: tokens per day, number of calls.</p><p>An approval rate of 100% is also a signal. Either the question is unnecessary or nobody reads it.</p>', lvl: 'core' },
    { q: 'How do you calculate cost per solved task?', a: '<p>Sum of all runs, including the failed ones, their retries, judge calls and tool fees, divided by the number of solved tasks. For decisions I add the handling of unsolved cases by people. One case with three runs counts as one task.</p><p>I store tokens and calculate with a price table that has dates, so that I can compute again when a price changes. Decimal, not float.</p>', fu: 'And wrong answers that nobody noticed? They have the highest price. I estimate them with a checked random sample.', lvl: 'core' },
    { q: 'Where does the time of a run go?', a: '<p>Per model call: queue, processing of the input, then output tokens one by one. Input that is in the cache is processed faster. Long answers and hidden reasoning cost most, because output is sequential. Then the tools. Then our own things: approval, waiting for a slot, retries.</p><p>For a run the calls add up. So the first question is not “which model is faster?” but “which calls are not needed, and which can run side by side?”</p>', lvl: 'core' },
    { q: 'What does streaming improve and what not?', a: '<p>It improves the felt waiting time. The total time is the same. In an agent the user should see the steps: “looking up the payment”. I do not stream text that must be checked first, for example an answer with amounts, or I mark it as a draft.</p><p>Streaming also allows me to abort. But an aborted call still costs what was already produced.</p>', lvl: 'core' },
    { q: 'In which order do you lower costs?', a: '<ol><li>Remove unneeded turns: better tools, one call instead of five, clear stop rule.</li><li>Smaller tool results and fewer tool definitions.</li><li>Stable prefix for the cache.</li><li>Batch for work that can wait, if the provider offers it.</li><li>Less effort for simple steps.</li><li>Routing by type of task, smaller model for parts, cascade with a real check.</li></ol><p>The first three usually do not harm quality or even improve it. The last two need an eval. After each lever I compare cost per solved task.</p>', lvl: 'deep' },
    { q: 'Why can changing the model in the middle of a run be expensive?', a: '<p>Prompt caches belong to one model. The second model reads the whole history at the full price. Depending on the provider a change of tools or settings also breaks the cache. In addition the second model did not make the plan and may ask again.</p><p>So I route before the start, or give a sub-task with a short, own context to the other model.</p>', lvl: 'deep' },
    { q: 'How do you build budgets and circuit breakers?', a: '<p>Per run: turns, tool calls, time and money. Per tenant and hour: money and parallel runs. Before the call I reserve the worst case: input tokens plus maximum output. Afterwards I correct to the real number. If the call fails without an answer, the reservation stays.</p><p>In addition a check for progress: a hash over tool, arguments and result. The same three times means stop. A stop is a normal end: save the state, tell the user what is known, create a task for a person.</p>', fu: 'Why the result in the hash? Asking for a status several times is fine as long as the answer changes.', lvl: 'deep' },
    { q: 'How do you detect anomalies without a flood of alarms?', a: '<p>I compare with the same agent’s own past: the median of the last days, per hour or weekday if the load needs it. An alarm needs a factor and a minimum number of runs. I watch causes separately, because they are more stable: share of cached tokens, turns, tool errors.</p><p>Every alarm contains three example traces and the last changes of build, prompt and model.</p>', lvl: 'deep' },
    { q: 'Which SLOs would you define?', a: '<p>For example, as a form and not as a recommended number: X% of the runs of type “status” end within Y seconds. X% of the checked runs are solved. 100% of the effects have a policy decision and, where required, an approval. No run costs more than its limit.</p><p>Quality has delay, because outcomes come later. So I combine it with a quick signal such as code checks at the end of the run. If the error budget is used up, prompt and tool changes stop.</p>', lvl: 'deep' },
    { q: 'How do you find the cause of one bad run?', a: '<ol><li>From the case to the trace.</li><li>Stop reason, versions, turns: is anything unusual?</li><li>Find the first wrong step, not the last. Was the information in the context? Then it is a model or prompt problem. If not, it is a tool or context problem.</li><li>Replay with recorded tool results, several times. Is it always wrong or only sometimes?</li><li>Change one thing and replay.</li><li>Search other runs with the same pattern, add a test.</li></ol>', lvl: 'core' },
    { q: 'What about content in traces under data protection rules?', a: '<p>Default off. Spans carry ids, sizes, hashes and types. If content is needed for quality work, it goes to a store with encryption, access per case, short retention and deletion by customer id. The span has only a reference. Masking by patterns helps, but it misses things, so it is no reason to open the store.</p><p>Audit records of effects are a different thing: complete, unsampled and kept as the business requires.</p>', lvl: 'core' },
    { q: 'Where do the facts on this page come from?', a: '<p>Checked on 27 December 2026.</p><ul><li><a href="https://github.com/open-telemetry/semantic-conventions-genai" target="_blank" rel="noopener">OpenTelemetry GenAI conventions</a>, read as a copy of the repository of 24 December 2026: v0.1.0, status Development, span names, token meaning, opt-in content, rename to cache_write.</li><li><a href="https://pypi.org/project/opentelemetry-sdk/" target="_blank" rel="noopener">opentelemetry-sdk 1.46.2</a> and opentelemetry-semantic-conventions 0.67b2: installed, code run with them. Attributes that start with <code>app.</code> are our own.</li><li><a href="https://modelcontextprotocol.io/specification/2026-07-28/basic" target="_blank" rel="noopener">MCP specification 2026-07-28</a> for trace context in <code>_meta</code>.</li><li><a href="https://platform.claude.com/docs/en/build-with-claude/prompt-caching" target="_blank" rel="noopener">Anthropic, prompt caching</a> as an example of a usage format where input excludes cached tokens.</li></ul><p>Not confirmed: how each other provider counts, and your prices, discounts and cache rules. Read them in your contract. All numbers in the examples and in the widget are invented to show a calculation. They are not measurements.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'A traced agent loop (OpenTelemetry)', lang: 'python', code: `"""One trace per run. Names follow the OpenTelemetry GenAI conventions v0.1.0 (status: Development)."""
import json, time
from contextlib import contextmanager
from opentelemetry import trace
from opentelemetry.trace import SpanKind, Status, StatusCode

tracer = trace.get_tracer("payments-agent")
RECORD_CONTENT = False                                  # prompts, arguments and results: only on purpose, only to a protected store

@contextmanager
def span(name: str, kind=SpanKind.INTERNAL, **attributes):
    with tracer.start_as_current_span(name, kind=kind, record_exception=False, set_status_on_exception=False) as s:
        s.set_attributes({k.replace("__", "."): v for k, v in attributes.items() if v is not None})
        try:
            yield s
        except Exception as e:                          # the type is safe to store, the message may hold customer data
            s.set_attribute("error.type", type(e).__name__)
            s.set_status(Status(StatusCode.ERROR))
            raise

def run(model, tools, task: str, *, case_id: str, chat_id: str, tenant: str, prompt_version: str, max_turns: int = 8) -> str | None:
    with span("invoke_agent payment-tracer", gen_ai__operation__name="invoke_agent", gen_ai__agent__name="payment-tracer",
              gen_ai__conversation__id=chat_id, app__tenant=tenant, app__case_id=case_id) as root:
        messages, total_in, total_out = [task], 0, 0
        for turn in range(1, max_turns + 1):
            with span(f"chat {model.name}", SpanKind.CLIENT, gen_ai__operation__name="chat", gen_ai__provider__name=model.provider,
                      gen_ai__request__model=model.name, gen_ai__prompt__version=prompt_version, app__turn=turn) as s:
                move, u = model(messages)
                total_in, total_out = total_in + u["input"], total_out + u["output"]
                s.set_attributes({"gen_ai.usage.input_tokens": u["input"],                    # includes cached tokens
                                  "gen_ai.usage.cache_read.input_tokens": u["cache_read"],
                                  "gen_ai.usage.output_tokens": u["output"],                  # includes reasoning tokens
                                  "gen_ai.response.finish_reasons": [move["finish"]]})
            messages.append(move)
            if "answer" in move:
                break
            with span(f"execute_tool {move['tool']}", gen_ai__operation__name="execute_tool", gen_ai__tool__name=move["tool"],
                      gen_ai__tool__call__id=move["id"]) as s:
                if RECORD_CONTENT:
                    s.set_attribute("gen_ai.tool.call.arguments", json.dumps(move["args"]))
                result = tools[move["tool"]](**move["args"])
                s.set_attribute("app.result_chars", len(json.dumps(result)))                 # finds the tool that fills the context
                if "error" in result:                                                        # an error result is an error, too
                    s.set_attribute("error.type", result["error"])
                    s.set_status(Status(StatusCode.ERROR))
            messages.append(result)
        root.set_attributes({"gen_ai.usage.input_tokens": total_in, "gen_ai.usage.output_tokens": total_out, "app.turns": turn,
                             "app.stop": "answer" if "answer" in move else "max_turns"})     # "solved" is decided later, by a check
        return move.get("answer")

if __name__ == "__main__":
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import SimpleSpanProcessor
    from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
    memory, provider = InMemorySpanExporter(), TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(memory))
    trace.set_tracer_provider(provider)

    class Scripted:
        name, provider = "demo-model", "example"
        steps = [({"tool": "get_payment", "id": "c1", "args": {"id": "P-81"}, "finish": "tool_call"}, {"input": 4_700, "cache_read": 0, "output": 90}),
                 ({"tool": "get_trace", "id": "c2", "args": {"id": "P-81"}, "finish": "tool_call"}, {"input": 5_100, "cache_read": 4_700, "output": 80}),
                 ({"answer": "Returned, wrong account number.", "finish": "stop"}, {"input": 5_300, "cache_read": 5_100, "output": 160})]
        def __call__(self, messages):
            time.sleep(0.01)
            return self.steps[(len(messages) - 1) // 2]

    run(Scripted(), {"get_payment": lambda id: {"status": "RETURNED"}, "get_trace": lambda id: {"error": "timeout"}},
        "Where is P-81?", case_id="CASE-7", chat_id="chat-55", tenant="t1", prompt_version="2026-12-01")
    for s in sorted(memory.get_finished_spans(), key=lambda s: s.start_time):
        a = s.attributes
        print("  " * (s.parent is not None) + s.name, a.get("gen_ai.usage.input_tokens", ""), a.get("gen_ai.usage.cache_read.input_tokens", ""), a.get("error.type", ""))
    print("customer data in spans:", any("P-81" in str(s.attributes) for s in memory.get_finished_spans()))`, note: 'Ran with opentelemetry-sdk 1.46.2 and an exporter in memory: one <code>invoke_agent</code> span, three <code>chat</code>, two <code>execute_tool</code>, the second with <code>error.type = timeout</code>, and no payment id in any attribute. In production use the batch processor and an OTLP exporter.' },
    { title: 'Usage and price', lang: 'python', code: `"""Normalise usage, then calculate. Prices are data with a date, never constants in code."""
from dataclasses import dataclass
from decimal import Decimal as D

@dataclass(frozen=True)
class Usage:                                   # same meaning for every provider
    fresh: int                                 # input processed at the normal price
    cache_read: int
    cache_write: int
    output: int                                # including reasoning
    reasoning: int = 0                         # part of output, never added again

def from_input_excludes_cache(u: dict) -> Usage:      # Anthropic Messages API: the three input numbers are separate
    return Usage(u["input_tokens"], u.get("cache_read_input_tokens", 0), u.get("cache_creation_input_tokens", 0), u["output_tokens"])

def from_input_includes_cache(u: dict) -> Usage:      # APIs whose input count already contains the cached part, and OpenTelemetry
    read, write = u.get("cached", 0), u.get("cache_write", 0)
    return Usage(u["input"] - read - write, read, write, u["output"], u.get("reasoning", 0))

@dataclass(frozen=True)
class Price:                                   # per 1,000,000 tokens, loaded from a table: provider, model, valid_from
    fresh: D; cache_read: D; cache_write: D; output: D

def cost(u: Usage, p: Price) -> D:
    return (u.fresh * p.fresh + u.cache_read * p.cache_read + u.cache_write * p.cache_write + u.output * p.output) / D(1_000_000)

def per_solved(run_costs: list[D], solved: int, human_cost: D = D(0)) -> D | None:
    """All runs are paid, only the solved ones count. Open cases go to a person, and that has a price too."""
    return None if solved == 0 else (sum(run_costs) + human_cost * (len(run_costs) - solved)) / solved

if __name__ == "__main__":
    price = Price(fresh=D(1), cache_read=D("0.1"), cache_write=D("1.25"), output=D(5))        # example ratios, not a price list
    a = from_input_excludes_cache({"input_tokens": 400, "cache_read_input_tokens": 30_000, "cache_creation_input_tokens": 1_600, "output_tokens": 500})
    b = from_input_includes_cache({"input": 32_000, "cached": 30_000, "cache_write": 1_600, "output": 500, "reasoning": 350})
    print(a.fresh == b.fresh, cost(a, price), cost(b, price))
    wrong = Usage(32_000, 30_000, 1_600, 500 + 350)                                            # double counting
    print("double counting makes it", round(cost(wrong, price) / cost(a, price), 1), "times too high")
    strong, small = [D("0.40")] * 100, [D("0.10")] * 100
    print("tokens only:", round(per_solved(strong, 90), 3), round(per_solved(small, 60), 3))
    print("with people:", round(per_solved(strong, 90, D(4)), 3), round(per_solved(small, 60, D(4)), 3))`, note: 'Both provider formats give the same cost, 0.0079. The naive sum is 5.2 times too high. The last lines compare a strong and a small model with and without the cost of people: the order turns round.' },
    { title: 'Budget and circuit breaker', lang: 'python', code: `"""Limits that act before the money is spent. One object per run, one shared counter per tenant."""
import hashlib, json, time
from collections import Counter
from dataclasses import dataclass, field

class Stop(Exception):
    """Ends the run in a controlled way: save the state, tell the user, hand over to a person."""

@dataclass
class TenantBudget:                             # in production: one row, UPDATE ... SET used = used + :n WHERE used + :n <= max
    limit: int
    used: int = 0
    def reserve(self, n: int) -> None:
        if self.used + n > self.limit: raise Stop("tenant budget")
        self.used += n
    def settle(self, reserved: int, real: int) -> None:
        self.used += real - reserved            # give back what was not needed

@dataclass
class RunBudget:
    tenant: TenantBudget
    max_units: int                              # cost units, already weighted by price
    max_turns: int = 20
    seconds: float = 120
    max_repeats: int = 3
    clock: object = time.monotonic
    used: int = 0
    turns: int = 0
    seen: Counter = field(default_factory=Counter)
    def __post_init__(self): self.deadline = self.clock() + self.seconds

    def model_call(self, call, worst_case: int):
        """worst_case = weighted input plus max output. call returns (result, real units)."""
        self.turns += 1
        if self.turns > self.max_turns:            raise Stop("turns")
        if self.clock() > self.deadline:           raise Stop("deadline")
        if self.used + worst_case > self.max_units: raise Stop("run budget")
        self.tenant.reserve(worst_case)
        real = worst_case                       # if the call fails after sending, count the worst case
        try:
            result, real = call()
            return result
        finally:
            self.used += real
            self.tenant.settle(worst_case, real)

    def tool_call(self, name: str, args: dict, result: dict) -> None:
        key = hashlib.sha256(json.dumps([name, args, result], sort_keys=True).encode()).hexdigest()
        self.seen[key] += 1                     # same question AND same answer: no progress. Polling with a new answer is fine
        if self.seen[key] >= self.max_repeats:     raise Stop(f"no progress in {name}")

if __name__ == "__main__":
    tenant = TenantBudget(limit=10_000)
    run = RunBudget(tenant, max_units=5_000)
    try:
        for _ in range(10):
            run.model_call(lambda: ("tool", 700), worst_case=1_500)
            run.tool_call("get_status", {"id": 7}, {"status": "PENDING"})
    except Stop as e:
        print("stopped:", e, "| used", run.used, "| tenant", tenant.used)
    other = RunBudget(tenant, max_units=5_000)
    try:
        while True: other.model_call(lambda: ("tool", 1_200), worst_case=1_500)
    except Stop as e:
        print("stopped:", e, "| used", other.used, "| tenant", tenant.used)`, note: 'The first run stops at the third identical answer. The second stops before a call that could exceed 5,000 units. With several processes the tenant counter must live in a database or Redis, and reserve must be one atomic step.' },
    { title: 'Cost per solved task and alarm (Postgres)', lang: 'sql', code: `CREATE TABLE agent_run (
  run_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), trace_id text NOT NULL, tenant_id text NOT NULL,
  case_id text NOT NULL,                              -- business id: the bridge from a complaint to a trace
  build text NOT NULL, started_at timestamptz NOT NULL,
  turns int NOT NULL, seconds numeric(8,2) NOT NULL,
  fresh_tokens bigint NOT NULL, cache_read_tokens bigint NOT NULL, output_tokens bigint NOT NULL,
  cost numeric(12,6) NOT NULL,                        -- calculated once with the price valid at that time
  stop text NOT NULL,                                 -- answer | max_turns | budget | error
  solved boolean                                      -- NULL = not checked yet. Set by a check on the final state or by a person
);
INSERT INTO agent_run (trace_id, tenant_id, case_id, build, started_at, turns, seconds, fresh_tokens, cache_read_tokens, output_tokens, cost, stop, solved)
SELECT 'tr'||d||'-'||i, CASE WHEN i % 4 = 0 THEN 't2' ELSE 't1' END, 'CASE-'||i, 'b1', timestamptz '2026-12-01' + d * interval '1 day' + i * interval '1 minute',
       6 + i % 5, 20 + (i * 7) % 40, 6000, CASE WHEN d = 8 THEN 0 ELSE 40000 END, 900,
       CASE WHEN d = 8 THEN 0.052 ELSE 0.016 END, 'answer', CASE WHEN i % 10 = 0 THEN NULL ELSE i % 6 <> 0 END
  FROM generate_series(1, 8) d, generate_series(1, 40) i;

-- Solved tasks and money per day. Unchecked runs are shown, not hidden.
CREATE VIEW agent_day AS
SELECT date_trunc('day', started_at AT TIME ZONE 'UTC')::date AS day, count(*) AS runs,
       round(avg(solved::int), 2) AS solved_rate, count(*) FILTER (WHERE solved IS NULL) AS unchecked,
       round(sum(cost) FILTER (WHERE solved IS NOT NULL) / nullif(count(*) FILTER (WHERE solved), 0), 4) AS cost_per_solved,
       percentile_cont(0.95) WITHIN GROUP (ORDER BY seconds) AS p95_seconds,
       round(sum(cache_read_tokens)::numeric / sum(cache_read_tokens + fresh_tokens), 2) AS cache_share
  FROM agent_run GROUP BY 1;
SELECT * FROM agent_day ORDER BY day DESC LIMIT 3;

-- Alarm: compare with the median of the seven days before. A median ignores one odd day.
SELECT d.day, d.cost_per_solved, m.usual, round(d.cost_per_solved / m.usual, 1) AS factor, d.cache_share
  FROM agent_day d CROSS JOIN LATERAL (
       SELECT percentile_disc(0.5) WITHIN GROUP (ORDER BY p.cost_per_solved) AS usual, count(*) AS n
         FROM agent_day p WHERE p.day BETWEEN d.day - 7 AND d.day - 1) m
 WHERE m.n >= 5 AND d.cost_per_solved > 1.5 * m.usual;`, note: 'Ran on PostgreSQL 16. The last query returns one row: 9 December, factor 3.2, cached share 0.00. The second number is already the cause. Unchecked runs are left out of the cost per solved task and shown in their own column.' }
  ]
});
