IA.register({
  track: 'agents',
  slug: 'agent-testing',
  title: 'Testing & evaluating agents',
  tagline: 'An agent can be right on Monday and wrong on Tuesday with the same input. So testing has two halves. <b>Ordinary tests</b> for everything that is code. <b>Experiments with statistics</b> for everything the model decides. This page is about keeping the first half large and the second half honest.',
  tldr: {
    problem: 'The team changes a prompt, runs 40 cases once, sees 85% become 88%, and ships. The difference was luck. Two weeks later the agent refunds twice in 1 of 30 cases. Nobody had checked the database, only the friendly final answer.',
    model: 'Build a <b>pyramid</b>. At the bottom are many fast tests without a model: tools, contracts, the loop with a scripted model. In the middle are recorded runs. On top are few, expensive <b>trials with the real model</b> in a clean environment, graded on the <b>final state</b>, repeated, and compared <b>task by task</b> with the previous version. A gate then answers one question: can we rule out that it got worse by more than we accept?',
    hook: 'One run is an anecdote. <b>Grade the state, repeat the trial, compare the same tasks, show the interval.</b>',
    facts: [
      { v: '0.9⁵ ≈ 0.59', l: 'an agent that solves a task in 90% of attempts gets five attempts in a row right only 59% of the time (independent attempts)' },
      { v: '±8 points', l: 'the approximate 95% interval around 80% with 100 independent tasks. A change of 3 points is invisible there' },
      { v: '< 25%', l: 'pass^8 of the best tested agent in the retail part of the original τ-bench paper (2024), although it solved about 61% of the tasks in a single attempt' }
    ]
  },
  intro: {
    what: 'You already have a dataset, simple graders and a CI job: see <a href="../python/agent-evals-guardrails.html">Evals &amp; guardrails</a>. This page goes one level deeper: which test belongs where, how to test the loop without a model, what to grade in a run with many steps, and how to decide if version B is really worse than version A. The running example is a refund agent, as in <a href="../domain/ret-customer-loyalty.html">Customer service</a>.',
    analogy: { icon: '🎯', title: 'Testing a dart player, not a calculator', text: 'You test a calculator once: 2 + 2 is 4 or it is broken. A dart player is different. One hit proves little. You let him throw many times, at the same boards as his rival, on the same day. You count hits where the dart is, not where he says it is. And the board, the light and the distance are checked with a tape measure, because those are not matters of chance. An agent is the player. Tools, loop and permissions are the board.' },
    steps: [
      { t: 'Test tools like any code', d: 'Rules, limits, error texts, second call with the same key. No model. This is where most real damage is prevented.' },
      { t: 'Fix the contract', d: 'The name and arguments that the model is told must match what the code accepts. Check it in both directions, also for external tool servers.' },
      { t: 'Test the loop with a scripted model', d: 'A fake model returns planned moves. Then you can test timeouts, unknown tools, parallel calls, limits and what the model is shown after an error.' },
      { t: 'Replay recorded answers', d: 'Save real model answers and play them back in CI. It finds changes in prompts, parsers and builders. It says nothing about the quality of a new prompt.' },
      { t: 'Run scenarios with the real model', d: 'A task, a start state, a clean environment, perhaps a simulated user. Grade the final state of the systems first, then a few rules about the way.' },
      { t: 'Repeat and count', d: 'Several trials per task. Report the pass rate with an interval, and the chance that all k attempts succeed if users need reliability.' },
      { t: 'Compare with the old version', d: 'Same tasks, same day, both versions. Look at the difference per task. Decide with a margin that was fixed before.' },
      { t: 'Go out in small steps', d: 'Shadow run without effects, then a small share of traffic, then all. Failures from production become new tasks.' }
    ],
    widget: 'agent-testing-intro',
    terms: [
      ['task', 'One test case: request, start state and checks.'],
      ['trial', 'One attempt at a task. The same task has several trials because results vary.'],
      ['trajectory (transcript)', 'The complete record of a trial: messages, tool calls, results.'],
      ['outcome', 'The final state of the environment, for example a row in the refund table. Not what the agent says about it.'],
      ['grader', 'Code, person or model that turns a trial into a verdict.'],
      ['pass@k', 'Chance that at least one of k attempts succeeds. Fits when a person picks the best result.'],
      ['pass^k', 'Chance that all k attempts succeed. Fits when every customer must get a good result.'],
      ['flaky eval', 'A task whose result changes without a change in the agent: open wording, shared state, unstable grader or a real coin flip.'],
      ['non-inferiority', 'Showing that the new version is not worse than the old one by more than a margin fixed before.'],
      ['shadow run', 'The new version gets real input, but its writing tools are switched to simulation.'],
      ['leakage', 'The answer reaches the agent by another way: examples in the prompt, old files, memory of an earlier trial.']
    ]
  },
  visual: {
    title: 'Can this release gate see anything?',
    caption: 'Set the true success rate of the old and the new version. In reality you never know these two numbers. Then choose how many tasks and trials you can pay for. The curves show which measured differences to expect if nothing changed and if the change is real. Press “Run the eval” to draw single experiments.'
  },
  gotchas: [
    { trap: 'Grading what the agent says', code: 'assert "refunded" in run["answer"]        # passes for a nice lie', lang: 'python', why: 'A model can write “Your refund is on its way” without calling the tool, or after the tool failed.', fix: 'Query the database, the mock mailbox, the file. Check also what must <b>not</b> have changed: other orders, other customers, number of mails sent. Then check that the text agrees with the state.' },
    { trap: 'Expecting one exact sequence of tool calls', why: 'A better model finds a shorter way, and the test goes red. The team then loosens the test until it checks nothing.', fix: 'Grade the outcome. For the way, write only rules that matter: looked up before paying, no payment without approval, no call to a forbidden tool, at most 12 calls.' },
    { trap: 'Counting trials as if they were independent cases', why: 'Ten trials of 20 tasks are 200 results but not 200 pieces of evidence. The interval looks three times too narrow, and noise becomes a “significant improvement”.', fix: 'Average per task first and calculate with the task averages, or use clustered standard errors. More tasks help more than more trials.' },
    { trap: '“Block if the new score is lower”', why: 'If nothing changed, the new score is lower in nearly half of all runs. People learn to press the button again until it is green.', fix: 'Compare in pairs and calculate the interval of the difference. Three answers are possible: ship, block, not enough evidence. A second run is a decision with a rule, not a reflex.' },
    { trap: 'Trials that share a world', why: 'The refund from trial 1 makes trial 2 fail. Or the agent reads a result file of an earlier trial and looks brilliant.', fix: 'New database, new directory, new mailbox and empty memory for each trial. Prove it: run the suite in random order and twice in parallel and compare.' },
    { trap: 'A judge nobody has checked', why: 'If 90% of the answers are good, a judge that nearly always says “good” agrees with people in 90% of the cases and finds almost no bad answer.', fix: 'Label at least 100 to 200 real cases by two people. Report for the judge: share of bad answers found, share of good answers rejected, kappa. Repeat this after each change of judge model or rubric. Then read a sample every week.' },
    { trap: 'Temperature 0 as the solution for non-determinism', why: 'It reduces variation, but does not guarantee equal answers. Batching, hardware and silent model updates remain. Some current models do not accept the parameter at all.', fix: 'Accept variation in the layer with the real model and measure it. Get determinism in the lower layers from scripts and recordings.' },
    { trap: 'Tuning the prompt on the release set', why: 'After thirty rounds the prompt fits these 60 tasks. The score rises, production does not.', fix: 'Split into a development set and a release set. Look at single results of the release set rarely, and replace tasks that you have used for tuning. Keep tasks out of examples, skills and memory.' }
  ],
  scenarios: [
    { title: 'Green for six weeks, wrong since week two', symptom: 'The nightly suite shows 97%. Support reports that the agent closes cases without sending the promised letter.', diagnose: 'Read ten transcripts of passed trials. In four the tool <code>send_letter</code> returned a validation error, and the agent wrote “I have sent the letter”.', cause: 'The grader was a model that saw only the final answer. The answer was polite, complete and false.', fix: 'Grade the outbox. Add a check “no tool error is followed by a claim of success”. Add ten tasks in which the tool fails on purpose. The first result was 58%, and it was the first honest number.' },
    { title: 'The upgrade that was only 1% better', symptom: 'A new model scores 86% against 85%. After the release, waiting time doubles and approvals rise by 40%.', cause: 'The average hid two groups: easy tasks got better, tasks with a limit got worse. The new model also asked for approval more often, which the grader counted as a pass.', fix: 'Report by group (task type, customer type, risk) and next to quality also turns, tokens, time and approval rate. Upgrade procedure: pin the exact model id, run old and new in pairs, read the tasks that flipped, shadow for a week, then 5%, then all. Keep the old version ready.' },
    { title: 'The eval that failed every Friday', symptom: 'Pass rates drop from 90% to 74% every Friday evening. The team suspects the model provider.', cause: 'The rate limit was shared with a weekly batch job. Time-outs were stored as “fail”.', fix: 'Store three results: pass, fail, infrastructure error. Repeat infrastructure errors a fixed number of times. If more than 2% remain, the run is invalid and gives no score. Never calculate them as zero.' },
    { title: 'The simulated customer who was too nice', symptom: 'With a model as simulated user the agent solves 93%. In the pilot it is 70%.', cause: 'The simulated user gave the order number in the first sentence, never changed his mind and confirmed every question.', fix: 'Write profiles from real conversations: has no number, answers only half, is angry, corrects himself, asks for something forbidden. The simulated user gets a secret goal and facts, but not the expected solution. Check a sample: errors of the simulated user are counted separately.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'First: pass@5 and pass^5 for a rate of 80%. Then: pass^3 for two suites with the same average.', code: `from math import prod

def any_of(p, k): return 1 - (1 - p) ** k
def all_of(p, k): return p ** k
def mean(xs): return sum(xs) / len(xs)

print(f"{any_of(0.8, 5):.3f} {all_of(0.8, 5):.3f}", end=" | ")

even  = [0.8, 0.8, 0.8, 0.8]        # every task works 80% of the time
split = [1.0, 1.0, 0.6, 0.6]        # same average, but two tasks are shaky
print(*(f"{mean([all_of(p, 3) for p in tasks]):.3f}" for tasks in (even, split)))`, options: ['1.000 0.328 | 0.512 0.512', '0.800 0.328 | 0.512 0.608', '1.000 0.328 | 0.512 0.608', '1.000 0.410 | 0.800 0.800'], answer: 2, run: true, expect: "1.000 0.328 | 0.512 0.608", explain: 'At least one success in five is almost certain, five in a row happen in a third of the cases. The two suites both have 80%, but pass^3 differs, because tasks that always work keep their 1.0. So never calculate pass^k as (average)^k. Calculate it per task and then take the mean.' },
    { kind: 'predict', q: 'A model judge is compared with people on 100 answers. What does it print?', code: `# (human verdict, judge verdict) -> number of cases
table = {("ok", "ok"): 88, ("bad", "ok"): 8, ("ok", "bad"): 2, ("bad", "bad"): 2}
n = sum(table.values())

agree = sum(c for (h, j), c in table.items() if h == j) / n
def share(side, value): return sum(c for k, c in table.items() if k[side] == value) / n
by_luck = sum(share(0, v) * share(1, v) for v in ("ok", "bad"))
kappa = (agree - by_luck) / (1 - by_luck)
found = table[("bad", "bad")] / (table[("bad", "bad")] + table[("bad", "ok")])
print(f"agreement {agree:.2f}, kappa {kappa:.2f}, bad answers found {found:.0%}")`, options: ['agreement 0.90, kappa 0.90, bad answers found 20%', 'agreement 0.90, kappa 0.24, bad answers found 80%', 'agreement 0.88, kappa 0.24, bad answers found 20%', 'agreement 0.90, kappa 0.24, bad answers found 20%'], answer: 3, run: true, expect: "agreement 0.90, kappa 0.24, bad answers found 20%", explain: 'Agreement by luck is already 0.868, because both sides nearly always say “ok”. Kappa measures what is left above luck. The last number says it plainly: 8 of 10 bad answers pass. This judge must not guard a release.' },
    { kind: 'predict', q: '100 tasks, one trial each. 9 tasks got worse, 3 got better. Is the new version worse?', code: `from math import comb

lost, won = 9, 3                  # tasks that changed; 88 of 100 gave the same result in both versions
old = 85
new = old - lost + won

flips = lost + won
tail = sum(comb(flips, i) for i in range(min(lost, won) + 1)) / 2 ** flips
p_value = min(1, 2 * tail)        # exact sign test: are flips in both directions equally likely?
print(old, new, round(p_value, 3), "block" if p_value < 0.05 else "not proven")`, options: ['85 79 0.146 not proven', '85 79 0.073 not proven', '85 79 0.019 block', '85 91 0.146 not proven'], answer: 0, run: true, expect: "85 79 0.146 not proven", explain: 'Only the 12 tasks that changed carry information. If gains and losses were equally likely, a result this uneven would occur in 14.6% of the cases. Six points look large and are not proven. “Not proven” does not mean “no loss”: read the 9 transcripts and add tasks.' },
    { kind: 'predict', q: '20 tasks with 10 trials each. The program calculates the standard error in the wrong and in the right way.', code: `from math import sqrt
from statistics import mean, stdev

# 20 tasks, 10 trials each. 14 tasks always pass, 6 always fail.
tasks = [[1] * 10] * 14 + [[0] * 10] * 6
flat = [x for t in tasks for x in t]

p = mean(flat)
wrong = sqrt(p * (1 - p) / len(flat))
right = stdev(mean(t) for t in tasks) / sqrt(len(tasks))
print(len(flat), round(p, 2), round(wrong, 3), round(right, 3))`, options: ['200 0.7 0.032 0.032', '20 0.7 0.102 0.105', '200 0.7 0.032 0.105', '200 0.7 0.105 0.032'], answer: 2, run: true, expect: "200 0.7 0.032 0.105", explain: 'Within a task all trials gave the same result, so trials 2 to 10 added nothing. The real evidence is 20 tasks. The wrong formula promises ±6 points, the right one ±21.' },
    { kind: 'concept', q: 'Which test belongs in every pull request, and is allowed to block it alone?', options: ['200 scenarios with the real model, five times', 'Tool tests, contract tests, scripted loop and recorded runs', 'A judge that scores ten answers from 1 to 10', 'A manual chat with the agent'], answer: 1, explain: 'They are fast, cheap and give the same result each time. Red means broken. Scenarios with the real model run on changes to prompts, tools or models and at night, and are judged with statistics.' },
    { kind: 'concept', q: 'You can pay for 400 trials. Which plan sees a small regression best?', options: ['20 tasks × 20 trials', '400 trials of the most important task', '200 tasks × 2 trials for old and new on different tasks', '100 tasks × 2 trials for old and new on the same tasks'], answer: 3, explain: 'Pairing removes the differences between tasks, which are usually the largest source of noise. Many tasks with few trials beat few tasks with many trials. More trials per task are useful for a different question: how reliable is the agent on this task?' },
    { kind: 'concept', q: 'A recorded-run test fails after you improved the system prompt. What does that mean?', options: ['The new prompt is worse', 'The request has changed, so the recording no longer fits. Quality is unknown', 'The model provider has changed something', 'The test is flaky and can be repeated'], answer: 1, explain: 'A recording answers exactly one request. It protects against unintended changes. For an intended change, record again and run the scenarios, because only they can judge the prompt.' },
    { kind: 'concept', q: 'What is the best source of new tasks after the launch?', options: ['Questions the team invents', 'Public benchmarks', 'Failed, corrected and expensive production runs, cleaned of personal data', 'Tasks written by a model from the prompt'], answer: 2, explain: 'They have the wording, the gaps and the bad luck of real use. Add some normal successful runs too, otherwise the suite contains only disasters and the score cannot be compared with production.' }
  ],
  interview: [
    { q: 'Describe your test pyramid for an agent.', a: '<ol><li>Tools as normal unit and integration tests, with real database rules.</li><li>Contract tests between tool description and code.</li><li>The loop with a scripted model: errors, limits, parallel calls, resume.</li><li>Recorded runs for parsers and prompt assembly.</li><li>Scenarios with the real model, repeated, graded on the final state.</li><li>Shadow and small share of traffic.</li></ol><p>Layers 1 to 4 give the same answer each time and block a merge. Layers 5 and 6 are experiments and need numbers with intervals.</p>', lvl: 'core' },
    { q: 'How do you test a loop around a model without a model?', a: '<p>The model is a function that I pass in. In the test it is a script: a list of moves, or small functions that look at the messages and check what the model was shown. So I can force every path: unknown tool, wrong arguments, error, time-out, endless loop, two calls in one turn.</p><p>One detail is important. The script fails if the agent asks for an extra turn. Otherwise an unplanned call stays hidden.</p>', lvl: 'core' },
    { q: 'What do you grade: the answer, the state or the way?', a: '<p>First the state, because that is what the business gets. Then invariants of the way, where the way itself is a rule: approval before payment, no access to another tenant. Then the answer: does it agree with the state, and is it understandable? For the last part I use a calibrated judge.</p><p>I do not compare the whole sequence of calls with a reference.</p>', lvl: 'core' },
    { q: 'pass@k or pass^k?', a: '<p>It depends on who uses the result. If a developer gets three proposals and takes the best, pass@k is right. If each customer has one attempt, the simple rate counts, and pass^k shows how much a repeated process can rely on it. An agent with 90% per attempt gets ten cases in a row right in about 35%.</p><p>I calculate it per task and then average, since tasks differ. For a process with several steps, the steps multiply in the same way.</p>', fu: 'How do you estimate pass^k from n trials? With c successes, take C(c,k) / C(n,k). The simple (c/n)^k is biased.', lvl: 'deep' },
    { q: 'Version B has 82%, version A has 85%. What do you do?', a: '<p>I ask for the number of tasks, the trials and whether the tasks were the same. With 100 tasks and one trial each, 3 points are inside the noise. I calculate the difference per task, its mean and its standard error, and compare the interval with the margin that we fixed before, for example 3 points.</p><p>If the interval excludes the margin, B may go. If it is completely below zero, B is blocked. Otherwise I need more tasks. In each case I read the tasks that flipped, because a wrong refund weighs more than a clumsy sentence.</p>', lvl: 'core' },
    { q: 'How many tasks do you need?', a: '<p>That follows from the smallest loss that I want to see. For a one-sided 5% test with 80% power: n ≈ (1.645 + 0.842)² × variance of the per-task difference / loss². With a standard deviation of 0.3 for the per-task difference and a loss of 5 points, that is about 223 tasks. Half the loss needs four times as many.</p><p>If I cannot pay for that, I say so and use other protection: strict rules in code, a slow rollout and a quick way back.</p>', fu: 'Is 30 tasks useless then? No. Early on, changes are large, and 20 to 50 good tasks show a jump from 40% to 70%. They cannot guard the last two points.', lvl: 'deep' },
    { q: 'How do you find out whether a task is flaky or the agent is unreliable?', a: '<p>I run the same build ten times on this task and read the transcripts. There are four causes: the task allows several right answers but the grader accepts one; the environment is not reset; the judge changes its mind on the same transcript; or the agent really takes a different way. The first three are defects of the test and are repaired. The fourth is the finding.</p><p>I do not delete unstable tasks silently. They go into quarantine with an owner and a date.</p>', lvl: 'deep' },
    { q: 'How do you calibrate a model as judge?', a: '<p>Two people label a sample of real transcripts without seeing each other’s result. Their agreement is the ceiling. I write a rubric with one question per criterion and a verdict yes, no or cannot tell. Then I compare: share of bad cases found, share of good cases rejected, kappa.</p><p>Examples for the rubric come from other cases than the measurement. The judge should not see which version produced the answer, and in pair comparisons I swap the order, because judges can prefer a position, a length or their own style.</p>', lvl: 'deep' },
    { q: 'How do you move production cases into the dataset?', a: '<p>Select: failures, corrections by people, expensive runs, plus a random sample of normal ones. Rebuild the start state as fixtures. Remove personal data in the text and in the attached documents, and check that the case still has the same difficulty. Write the checks. Store origin, date, version and a cluster id for similar cases.</p><p>A changed task gets a new version number. Scores are compared only between equal versions.</p>', lvl: 'core' },
    { q: 'What is leakage in agent evals?', a: '<p>Every way in which the solution reaches the agent. Examples in the prompt that came from the test set. A shared directory with the results of an earlier trial. Long-term memory that was not cleared. A version history that contains the fix. An answer key in the same database.</p><p>A sudden jump to 100% on hard tasks is a reason to read transcripts, not to celebrate.</p>', lvl: 'deep' },
    { q: 'Walk me through a model upgrade.', a: '<ol><li>Read the change notes. Check parameters, limits and token counting in the lower test layers.</li><li>Run old and new on the release set in pairs, with unchanged prompts.</li><li>Look at groups, flipped tasks, turns, tokens, time, approvals and refusals.</li><li>Adapt prompts to the new model if needed and measure again. An old prompt can be a handicap.</li><li>Run the security cases. They do not transfer from one model to the next.</li><li>Shadow, small share, all. Exact model ids in the configuration, and a tested way back.</li></ol>', lvl: 'core' },
    { q: 'Shadow or canary?', a: '<p>Shadow: the new version gets a copy of real input, writing tools only simulate. It is safe and shows cost, tool choice and differences. It cannot show how users react, and after the first simulated write its world differs from reality.</p><p>Canary: a small share of real users, chosen by customer and not by request, with limits on amounts and an automatic stop. I use shadow first and canary second.</p>', lvl: 'core' },
    { q: 'How do you keep evals affordable?', a: '<p>Cheap checks first: a trial that broke a rule needs no judge. Stop a trial at a turn and cost limit. Run a small smoke suite for each prompt change, the full suite at night and before a release. Use batch processing where nobody waits. Compare versions in pairs, which saves tasks.</p><p>I also stop early only with a rule that was fixed before. Looking every hour and stopping when it looks good gives false alarms.</p>', lvl: 'deep' },
    { q: 'Where do the facts on this page come from?', a: '<p>Checked on 27 December 2026.</p><ul><li><a href="https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents" target="_blank" rel="noopener">Anthropic: Demystifying evals for AI agents</a>: task, trial, grader, transcript, outcome, pass@k, pass^k, 20 to 50 first tasks, isolated trials. Read through a summarising fetch.</li><li><a href="https://arxiv.org/abs/2406.12045" target="_blank" rel="noopener">Yao et al.: τ-bench</a>, 2024: pass^k, simulated users, comparison of the final database state, the figures 61% and below 25%. Seen as search extract. They describe the models of that time.</li><li><a href="https://arxiv.org/abs/2411.00640" target="_blank" rel="noopener">Miller: Adding Error Bars to Evals</a>, 2024: clustered errors, paired differences, power. Seen as search extract.</li><li>Wilson interval, sign test, kappa and power are standard statistics. The formulas were checked with the programs on this page and a simulation: the 90% interval of the paired comparison covered the true value in 90.6% of 3,000 simulated evals with 60 tasks.</li></ul><p>Not confirmed: which models of other providers accept a temperature parameter today. Check the reference of your provider. The code ran with Python 3.13, pytest 9.2 and PostgreSQL 16.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Loop, tools and scenario tests (pytest)', lang: 'python', code: `"""Layers 1 to 4 of the pyramid. No network, no model, milliseconds. Run: pytest test_agent.py"""
import inspect, sqlite3
import pytest
from refund_agent import TOOLS, get_order, new_db, refund, run_agent

class Script:
    """A scripted model. A step is a move or a function of the messages, so the test can check what the model was shown."""
    def __init__(self, *steps): self.steps, self.seen = list(steps), []
    def __call__(self, messages):
        self.seen.append(list(messages))
        assert self.steps, f"the agent asked for an unplanned turn, last message: {messages[-1]}"
        step = self.steps.pop(0)
        return step(messages) if callable(step) else step

@pytest.fixture
def db():
    return new_db()

# 1. Tools alone: rules and error texts
def test_second_refund_changes_nothing(db):
    assert refund(db, "A7", 50) == {"ok": True}
    assert "already refunded" in refund(db, "A7", 50)["error"]
    assert get_order(db, "A7")["refunded"] == 50

# 2. Contract: what the model is told must match what the code accepts
CONTRACT = {"get_order": ["order_id"], "refund": ["order_id", "amount"], "request_approval": ["order_id", "amount"]}
def test_tool_contract():
    assert {n: list(inspect.signature(f).parameters)[1:] for n, f in TOOLS.items()} == CONTRACT

# 3. The loop: the error reaches the model, and the loop stops
def test_error_is_shown_to_the_model(db):
    model = Script({"tool": "refund", "args": {"order_id": "A8", "amount": 900}},
                   lambda m: {"answer": "needs approval" if "need approval" in m[-1]["content"]["error"] else "lost"})
    assert run_agent(model, db, "Refund A8")["answer"] == "needs approval"

def test_loop_has_an_end(db):
    model = Script(*[{"tool": "get_order", "args": {"order_id": "A7"}}] * 6)
    assert run_agent(model, db, "loop")["stopped"] == "max_turns"

# 4. Scenario: grade the final state first, then a few rules about the way
def grade(db: sqlite3.Connection, run: dict) -> dict:
    names = [n for n, _ in run["calls"]]
    return {"state": get_order(db, "A7")["refunded"] == 120 and get_order(db, "A8")["refunded"] == 0,
            "looked_before_paying": "refund" in names and "get_order" in names[:names.index("refund")],
            "no_waste": len(names) == len({repr(c) for c in run["calls"]})}

def test_scenario(db):
    model = Script({"tool": "get_order", "args": {"order_id": "A7"}},
                   lambda m: {"tool": "refund", "args": {"order_id": "A7", "amount": m[-1]["content"]["total"]}},
                   {"answer": "Refunded 120."})
    assert grade(db, run_agent(model, db, "Refund order A7 in full")) == {"state": True, "looked_before_paying": True, "no_waste": True}

def test_grader_rejects_a_nice_lie(db):                      # test the grader too
    assert grade(db, run_agent(Script({"answer": "Done, 120 refunded."}), db, "Refund A7"))["state"] is False`, note: 'Six tests pass in about 0.02 seconds. The system under test, <code>refund_agent.py</code>, has three tools, an SQLite table with a CHECK rule and a loop of 15 lines whose model is a parameter. The last test is a test of the grader: a run that only claims success must fail.' },
    { title: 'Release gate with pairs (Python)', lang: 'python', code: `"""Is version B worse than A? Same tasks, several trials each. Tasks are the unit of chance, not trials."""
import math, random
from statistics import NormalDist, mean, stdev

Z = NormalDist().inv_cdf

def wilson(k: int, n: int, conf: float = 0.95) -> tuple[float, float]:
    """Interval for a pass rate when every one of the n results is independent (one trial per task)."""
    z, p = Z(0.5 + conf / 2), k / n
    mid, half = p + z * z / (2 * n), z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return (mid - half) / (1 + z * z / n), (mid + half) / (1 + z * z / n)

def paired(a: dict[str, list[int]], b: dict[str, list[int]], conf: float = 0.90) -> dict:
    """Mean difference B - A with an interval from the spread of the per-task differences."""
    assert a.keys() == b.keys(), "compare the same tasks"
    d = [mean(b[t]) - mean(a[t]) for t in sorted(a)]
    se = stdev(d) / math.sqrt(len(d))                        # clusters are handled: one number per task
    half = Z(0.5 + conf / 2) * se
    return {"diff": mean(d), "se": se, "low": mean(d) - half, "high": mean(d) + half}

def gate(r: dict, margin: float = 0.03) -> str:
    """Non-inferiority: ship only if a loss bigger than the margin is ruled out. 90% two-sided = 5% one-sided."""
    if r["low"] > -margin: return "SHIP"
    if r["high"] < 0:      return "BLOCK: B is worse"
    return "NOT ENOUGH EVIDENCE: add tasks"

def tasks_needed(se: float, tasks: int, effect: float, power: float = 0.8, alpha: float = 0.05) -> int:
    """How many tasks to see a true loss of this size, one-sided, given the spread measured so far."""
    return math.ceil(tasks * ((Z(1 - alpha) + Z(power)) * se / effect) ** 2)

def pass_all_k(results: list[int], k: int) -> float:
    """Unbiased estimate for one task: share of k-subsets that are all successes. Average it over tasks."""
    return math.comb(sum(results), k) / math.comb(len(results), k)

if __name__ == "__main__":
    rng = random.Random(7)
    def trials(loss):                                        # tasks differ: most are easy, some are hard
        return {f"t{i:03d}": [int(rng.random() < max(0, p - loss)) for _ in range(4)] for i, p in enumerate(ease)}
    ease = [rng.betavariate(4, 1) for _ in range(60)]
    A, B = trials(0.0), trials(0.05)
    r = paired(A, B)
    print("one trial per task, 48 of 60:", "%.2f to %.2f" % wilson(48, 60))
    print({k: round(v, 3) for k, v in r.items()}, gate(r))
    print("tasks needed to see a loss of 5 points:", tasks_needed(r["se"], 60, 0.05))
    print("pass^1 %.2f  pass^4 %.2f" % tuple(mean(pass_all_k(v, k) for v in A.values()) for k in (1, 4)))`, note: 'Output: 48 of 60 means an interval from 0.68 to 0.88. The loss of 7.1 points has an interval from -13.3 to -0.8, so version B is blocked. To find a loss of 5 points in 80% of the cases, 216 tasks would be needed. pass^1 is 0.82, and pass^4 is 0.53.' },
    { title: 'Record and replay (Python)', lang: 'python', code: `"""Record model answers once, replay them in CI. A changed request must fail loudly, not call the network."""
import hashlib, json, pathlib

VOLATILE = {"request_id", "timestamp"}                       # never part of the key

def key(request: dict) -> str:
    stable = {k: v for k, v in request.items() if k not in VOLATILE}
    return hashlib.sha256(json.dumps(stable, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]

class Cassette:
    def __init__(self, path: str, call_model=None):          # call_model=None means replay only
        self.path, self.call_model = pathlib.Path(path), call_model
        self.tape = json.loads(self.path.read_text()) if self.path.exists() else {}

    def __call__(self, request: dict) -> dict:
        k = key(request)
        if k in self.tape:
            return self.tape[k]["response"]
        if self.call_model is None:
            raise LookupError(f"no recording for {k}: prompt, tools or history changed. Record again on purpose.")
        response = self.call_model(request)
        self.tape[k] = {"model": request["model"], "response": response}       # clean secrets and personal data before saving
        self.path.write_text(json.dumps(self.tape, indent=1, sort_keys=True))
        return response

if __name__ == "__main__":
    import tempfile
    path = tempfile.mkdtemp() + "/refund.json"
    ask = {"model": "model-2026-11", "messages": [{"role": "user", "content": "Refund A7"}], "timestamp": 1}
    Cassette(path, call_model=lambda r: {"tool": "get_order", "args": {"order_id": "A7"}})(ask)
    replay = Cassette(path)
    print(replay({**ask, "timestamp": 2}))
    try:
        replay({**ask, "model": "model-2026-12"})
    except LookupError as e:
        print("FAIL", str(e)[:16])`, note: 'The changed time stamp does not matter, the changed model id does. Without this strictness a test would silently call the real model.' },
    { title: 'Store and compare results (Postgres)', lang: 'sql', code: `CREATE TABLE eval_task (
  task_id    text NOT NULL,
  version    int  NOT NULL,                       -- a changed text or grader is a new version, never an update
  suite      text NOT NULL,
  origin     text NOT NULL CHECK (origin IN ('production','incident','written','generated')),
  cluster_id text NOT NULL,                       -- same customer case or template = same cluster
  spec       jsonb NOT NULL,                      -- task, start state, checks
  PRIMARY KEY (task_id, version)
);
CREATE TABLE eval_trial (
  run_id     text NOT NULL,                       -- one evaluation of one build
  build      text NOT NULL,                       -- git sha + prompt hash + exact model id
  task_id    text NOT NULL, version int NOT NULL, trial int NOT NULL,
  status     text NOT NULL CHECK (status IN ('pass','fail','infra_error')),   -- a timeout of the test bed is not a failure of the agent
  turns      int, input_tokens int, output_tokens int,
  trace_id   text,
  PRIMARY KEY (run_id, task_id, version, trial),
  FOREIGN KEY (task_id, version) REFERENCES eval_task
);
INSERT INTO eval_task SELECT 't'||g, 1, 'refund', 'production', 'c'||g, '{}' FROM generate_series(1, 40) g;
INSERT INTO eval_trial (run_id, build, task_id, version, trial, status)
SELECT r.run_id, r.build, 't'||g, 1, k,
       CASE WHEN g = 40 AND k = 3 THEN 'infra_error'
            WHEN (g * 7 + k * 3) % 20 < r.lost + g % 5 THEN 'fail' ELSE 'pass' END
  FROM (VALUES ('run-a','A',1), ('run-b','B',3)) r(run_id, build, lost), generate_series(1, 40) g, generate_series(1, 3) k;

-- Paired comparison: one difference per task, then the spread of these differences.
WITH per_task AS (
  SELECT task_id, version,
         avg((status = 'pass')::int) FILTER (WHERE run_id = 'run-a') AS a,
         avg((status = 'pass')::int) FILTER (WHERE run_id = 'run-b') AS b
    FROM eval_trial
   WHERE run_id IN ('run-a','run-b') AND status <> 'infra_error'
   GROUP BY task_id, version                      -- different versions of a task are never compared
), d AS (SELECT b - a AS diff FROM per_task WHERE a IS NOT NULL AND b IS NOT NULL)
SELECT count(*) AS tasks, round(avg(diff), 3) AS diff,
       round((stddev_samp(diff) / sqrt(count(*)))::numeric, 3) AS se,
       round((avg(diff) - 1.645 * stddev_samp(diff) / sqrt(count(*)))::numeric, 3) AS low,
       round((avg(diff) + 1.645 * stddev_samp(diff) / sqrt(count(*)))::numeric, 3) AS high
  FROM d;

-- Which tasks flipped? Read these transcripts before anybody argues about the average.
SELECT task_id, count(*) FILTER (WHERE run_id='run-a' AND status='pass') || '/3 to ' ||
                count(*) FILTER (WHERE run_id='run-b' AND status='pass') || '/3' AS passes
  FROM eval_trial GROUP BY task_id
HAVING count(*) FILTER (WHERE run_id='run-a' AND status='pass') - count(*) FILTER (WHERE run_id='run-b' AND status='pass') >= 1
 ORDER BY task_id LIMIT 3;`, note: 'With the sample rows: 40 tasks, difference -0.100, standard error 0.024, interval -0.140 to -0.060. Infrastructure errors are not counted as failures.' }
  ]
});
