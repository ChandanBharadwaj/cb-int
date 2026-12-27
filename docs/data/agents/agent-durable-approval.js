IA.register({
  track: 'agents',
  slug: 'agent-durable-approval',
  title: 'Long-running runs & human approval',
  tagline: 'An agent prepares a payment on Friday. A person approves it on Monday. In between there are two deploys, the claim amount changed, and somebody clicked twice. A safe design treats <b>the run, the question, the answer and the effect as four separate records</b>, and checks the world again before it acts.',
  tldr: {
    problem: 'Most approval flows are a button that says “continue”. They do not record what exactly was approved, by whom, until when, or on which facts. So a late click pays an old amount, a double click pays twice, and an auditor gets a chat screenshot.',
    model: 'The agent writes a <b>proposal</b>: the exact call, a hash of its arguments, the facts it relies on, the risk tier and an expiry. A person decides on that record. The decision is one database transaction. Later a worker <b>validates again</b>, uses up the approval and writes the effect into an outbox in the same commit. The effect is sent with an idempotency key.',
    hook: 'An approval is not “yes, go on”. It is “<b>yes to this call, with these arguments, while these facts hold, until Tuesday 16:00</b>”.',
    facts: [
      { v: '4 records', l: 'run, approval, vote, effect. Each has its own life. Mixing two of them is behind most of the incidents on this page' },
      { v: '2 checks', l: 'of the same rules: when the person decides, and again when the worker executes. Time passes in between' },
      { v: '51,200', l: 'events is Temporal’s default limit for the history of one workflow (or 50 MB), with a warning from 10,240. Long agent loops must be split' }
    ]
  },
  intro: {
    what: 'You know the pause itself from <a href="langgraph-state.html">LangGraph: state, checkpoints &amp; resume</a> and background jobs from <a href="../python/serving-agents.html">Serving agents</a>. This page covers what is around the pause: the data model, the rules for people, the engines that keep a run alive for days, and the last metre before money moves. The example is a claim payment. The business side is in <a href="../domain/re-reserving-claims.html">Claims &amp; reserving</a> and <a href="../domain/bank-payments.html">Payments</a>.',
    analogy: { icon: '🧾', title: 'A signed cheque', text: 'You do not sign “the clerk may pay”. You sign a cheque with a payee, an amount and a date. If somebody changes the amount, the signature is worth nothing. The bank takes each cheque once. A very old cheque is refused. And if the invoice behind it was cancelled, a good clerk notices before posting the cheque, although the signature is real.' },
    steps: [
      { t: 'Propose', d: 'The model drafts a call. Code validates it, reads the facts from the system of record and works out the risk tier. The tier never comes from the model.' },
      { t: 'Freeze', d: 'Store tool, arguments, hash of the arguments, versions of the facts, policy version, requester and expiry in one row. The run goes to <code>waiting_approval</code> in the same transaction. No process, thread or open transaction waits.' },
      { t: 'Notify', d: 'Send a link with the id. The message is only a pointer. The page behind it loads the stored call and today’s facts. Opening the link must never approve anything.' },
      { t: 'Decide', d: 'Lock the row. Check expiry, tenant, authority limit, own request and the hash the person has seen. Store the vote. Wake the run. All in one commit.' },
      { t: 'Validate again', d: 'The worker checks the rules and the versions of the facts once more. If anything moved, the approval becomes <code>superseded</code> and the agent asks again. It never quietly adjusts the amount.' },
      { t: 'Use up and enqueue', d: 'The approval becomes <code>consumed</code> and an outbox row is written in the same commit. The approval id is its primary key, so a second effect is impossible in the database.' },
      { t: 'Send', d: 'A sender calls the bank with a key derived from the approval id. After a crash it sends again with the same key.' },
      { t: 'Close the loop', d: 'Match the provider’s status with your outbox. Show the requester what happened. Keep the whole chain for the audit.' }
    ],
    widget: 'agent-durable-approval-intro',
    terms: [
      ['approval record', 'The question as data: exact call, hash, facts, risk, requester, votes needed, expiry, status.'],
      ['separation of duties', 'The person who asks for something may not approve it. With agents the requester is the human behind the run, not the agent’s service account.'],
      ['four eyes', 'Two different people must agree. In the table this is <code>votes_needed = 2</code> and one vote per person.'],
      ['time of check, time of use', 'The gap between deciding and acting. What was true at the check may be false at the use.'],
      ['superseded', 'Approved, but no longer valid because the facts or the policy changed. A new question is needed.'],
      ['lease', 'A worker owns a run for a limited time. If it dies, another worker may take the run when the lease ends.'],
      ['fencing (epoch)', 'A number that grows with each lease. A write with an old number is refused, so a worker that wakes up late can do no harm.'],
      ['outbox', 'A table with the effects to send. It is written in the same transaction as the state change, and a separate sender works through it.'],
      ['durable execution', 'An engine stores the result of each step. After a crash it runs the workflow code again and hands back the stored results.'],
      ['deterministic replay', 'The rule behind it: given the same history, the workflow code must ask for the same steps in the same order.'],
      ['compensation', 'A new action that cancels the business effect of an old one, such as a payment recall. It can fail as well.'],
      ['approval fatigue', 'People who get too many questions stop reading them and click Approve.']
    ]
  },
  visual: {
    title: 'One payment, one approval, and everything that can happen in between',
    caption: 'Add trouble: a slow reviewer, a changed amount, a double click, a crash after the bank call. Then switch the four protections on and off. The list shows what happens hour by hour, and the box below compares what was approved with what was paid. This is a simplified model with example amounts and times. It does not run the code further down.'
  },
  gotchas: [
    { trap: 'Approving a summary', why: 'The reviewer reads “Pay the Miller claim, about 1,200 euros”, written by the model. The call that runs has another IBAN. The text and the call come from the same model, but only one of them moves money.', fix: 'Render the page from the stored arguments, with labels made by code. Show the agent’s explanation in its own box, marked as such. Put the hash of what was shown into the decision, and refuse the decision if it does not match.' },
    { trap: 'Taking the risk tier from the model', code: '{"tool": "pay_claim", "amount_cents": 950000, "risk": "low"}', lang: 'json', why: 'A manipulated document can make the model write “low”. Then the attacker decides whether anyone looks.', fix: 'Compute the tier in code from amount, payee, country, customer and history. Unknown means high. Also count what was approved automatically today, or somebody splits one payment into twenty small ones.' },
    { trap: 'A link in an e-mail that approves with GET', why: 'Mail scanners, chat previews and browser prefetch open links. One of them will approve your payment before the person has seen the message.', fix: 'The link only opens the page. The decision is a POST from a logged-in session with CSRF protection. For high tiers ask for a fresh login. For chat buttons verify the signature of the platform and map the chat user to your own user.' },
    { trap: 'Checking the rules only at the click', why: 'The payment runs hours later. By then the claim may be closed, the payee may be blocked, the approver may have left, or the limit may have changed.', fix: 'Run the same check function again in the transaction that uses up the approval. Compare versions of the facts, not only values. If a check fails, ask again and show what changed.' },
    { trap: 'Trusting a sweeper job for expiry', why: 'The job that marks old approvals runs every five minutes, or it has been down since yesterday. In that window an expired approval still says <code>open</code>.', fix: 'Compare <code>expires_at</code> with the clock inside the decision and again at execution. The sweeper is only for waking runs and sending reminders. Use <code>clock_timestamp()</code>: in Postgres <code>now()</code> is the start of the transaction, which may have waited for a lock.' },
    { trap: 'Putting model calls or clocks into workflow code', code: `@DBOS.workflow()
def claim_payment(claim_id):
    action = llm.plan(claim_id)          # wrong: a new answer on every replay
    if datetime.now().hour > 18: ...     # wrong: a new branch on every replay`, lang: 'python', why: 'Engines that replay run this function again after a crash. If it takes another path, the stored history no longer fits.', fix: 'Model calls, time, random values and all input and output belong in steps or activities, whose results are stored. The workflow body only decides from those results.' },
    { trap: 'Asking about everything', why: 'A reviewer with 200 questions a day approves 200 a day. The control exists on paper and lengthens the process.', fix: 'Ask only for actions that are hard to undo or outside a limit. Allow the rest by rule and check samples afterwards. Group items that belong together, but show totals and outliers and let people remove single lines. Measure: time per decision, share of rejections, and whether planted wrong items are found.' }
  ],
  scenarios: [
    { title: 'The amount changed over the weekend',
      symptom: 'A reviewer approves 1,200.00 on Friday. On Saturday the expert’s report lowers the claim to 700.00. On Monday the worker pays 1,200.00.',
      diagnose: `approval  created Fri 15:02  args {"amount_cents": 120000}  facts {"claim_version": 3}
claim     updated Sat 10:40  version 4  amount_cents 70000
effect    sent    Mon 08:00  amount_cents 120000`,
      lang: 'text',
      cause: 'The worker executed the approved arguments without looking at the claim again. The other obvious design, reading the new amount and paying that, is just as wrong: nobody approved 700.00.',
      fix: 'Compare the claim version at execution. If it differs, mark the approval as superseded, create a new question and show both values side by side.' },
    { title: 'Two pods, one approval, two payments',
      symptom: 'A payment appears twice, 40 seconds apart. The log shows the same run id on two pods.',
      cause: 'Pod A took the job and froze during a long garbage collection. The lease ran out and pod B took over. Both called the bank, each with its own random key.',
      fix: 'Three independent layers. The outbox has the approval id as primary key, so the second insert fails. The key for the bank is derived from the approval id, so a repeated call is recognised. Every save checks the lease epoch, so the old worker cannot write.',
      fixCode: `UPDATE agent_run SET status = 'done', lease_until = NULL
 WHERE run_id = :run AND lease_epoch = :mine AND status = 'running';
-- 0 rows: somebody else owns the run now. Roll back everything.`, lang: 'sql' },
    { title: 'A release breaks every waiting run',
      symptom: 'After a deploy, 340 workflows that were waiting for approval fail with a non-determinism error as soon as the answer arrives.',
      cause: 'The new version calls a fraud check before the approval. The stored history says that the second step was the approval, but the code now asks for the fraud check.',
      fix: 'Keep old workers running until their runs are finished (version pinning), or put the new step behind the engine’s patch function, so that old runs skip it. And keep workflows short: one per decision, not one per customer relationship.' },
  ],
  puzzles: [
    { kind: 'predict', q: 'Hashes of the approved arguments. What does this print?', code: `import hashlib, json

def digest(args, canonical=True):
    opts = {"sort_keys": True, "separators": (",", ":")} if canonical else {}
    return hashlib.sha256(json.dumps(args, **opts).encode()).hexdigest()

shown   = {"claim": "C-77", "amount_cents": 120000}
stored  = {"amount_cents": 120000, "claim": "C-77"}     # came back from jsonb in another order
floaty  = {"claim": "C-77", "amount_cents": 120000.0}
changed = {"claim": "C-77", "amount_cents": 210000}

print(digest(shown, False) == digest(stored, False))
print(digest(shown) == digest(stored))
print(digest(shown) == digest(floaty))
print(digest(shown) == digest(changed))`, options: ['True<br>True<br>True<br>False', "False<br>True<br>False<br>False", 'False<br>True<br>True<br>False', 'False<br>False<br>False<br>False'], answer: 1, run: true, expect: "False\nTrue\nFalse\nFalse", explain: 'Without sorted keys the same call gets two hashes, because <code>jsonb</code> does not keep the key order. With a canonical form the order no longer matters. But 120000 and 120000.0 are different texts: keep money as whole cents, everywhere.' },
    { kind: 'predict', q: 'A tiny replay engine. Version 2 of the workflow adds a step while a run is waiting. What does this print?', code: `class NonDeterminism(Exception): pass

def replay(workflow, history):
    pos, live = 0, []
    def step(name, fn):
        nonlocal pos
        if pos < len(history):                  # already happened: check it, return the old result
            old_name, result = history[pos]
            if old_name != name:
                raise NonDeterminism(f"history has {old_name}, code wants {name}")
        else:
            result = fn(); live.append(name)
            history.append((name, result))
        pos += 1
        return result
    out = workflow(step)
    return out, live

def v1(step):
    amount = step("load", lambda: 1200)
    ok = step("approval", lambda: "yes")
    return step("pay", lambda: f"paid {amount} {ok}")

def v2(step):
    amount = step("load", lambda: 9999)         # the claim has changed by now
    step("fraud_check", lambda: "clean")        # new step in the middle
    ok = step("approval", lambda: "yes")
    return step("pay", lambda: f"paid {amount} {ok}")

saved = [("load", 1200), ("approval", "yes")]   # a run that waited over the weekend
print(replay(v1, list(saved)))
try:
    print(replay(v2, list(saved)))
except NonDeterminism as e:
    print("stuck:", e)`, options: ["('paid 1200 yes', ['pay'])<br>('paid 1200 yes', ['fraud_check', 'pay'])", "('paid 1200 yes', ['load', 'approval', 'pay'])<br>stuck: history has approval, code wants fraud_check", "('paid 1200 yes', ['pay'])<br>('paid 9999 yes', ['pay'])", "('paid 1200 yes', ['pay'])<br>stuck: history has approval, code wants fraud_check"], answer: 3, run: true, expect: "('paid 1200 yes', ['pay'])\nstuck: history has approval, code wants fraud_check", explain: 'Version 1 only runs <code>pay</code>, the other results come from the history. Note that <code>load</code> returns the old 1200, even if the claim has changed. Replay gives you the past. That is why the check for fresh facts must be a <b>new</b> step after the approval.' },
    { kind: 'predict', q: 'Worker A freezes, worker B takes over, A wakes up. What does this print?', code: `run = {"epoch": 0, "saved_by": None}
log = []

def lease():
    run["epoch"] += 1
    return run["epoch"]

def save(worker, epoch, fenced):
    if fenced and epoch != run["epoch"]:
        log.append(f"{worker} refused")
        return
    run["saved_by"] = worker
    log.append(f"{worker} saved")

for fenced in (False, True):
    log.clear()
    a = lease()          # worker A takes the run, then freezes for two minutes
    b = lease()          # the lease ran out, worker B takes over
    save("B", b, fenced)
    save("A", a, fenced) # A wakes up and finishes its old work
    print(fenced, log, "->", run["saved_by"])`, options: ["False ['B saved', 'A saved'] -> A<br>True ['B saved', 'A refused'] -> B", "False ['B saved', 'A saved'] -> A<br>True ['B refused', 'A saved'] -> A", "False ['B saved', 'A refused'] -> B<br>True ['B saved', 'A refused'] -> B", "False ['A saved', 'B saved'] -> B<br>True ['A saved', 'B refused'] -> A"], answer: 0, run: true, expect: "False ['B saved', 'A saved'] -> A\nTrue ['B saved', 'A refused'] -> B", explain: 'A lease alone does not stop a worker that thinks it still owns the run. The epoch in the WHERE clause does. It protects your database, not the bank: for the bank you still need the idempotency key.' },
    { kind: 'predict', lang: 'java', q: 'The approval is valid “for one day”. The clocks change that night. What does this Java program print?', code: `import java.time.*;

public class Main {
  public static void main(String[] a) {
    ZoneId berlin = ZoneId.of("Europe/Berlin");          // clocks go forward on 28 March 2027
    ZonedDateTime asked = ZonedDateTime.of(2027, 3, 27, 16, 0, 0, 0, berlin);
    ZonedDateTime oneDay = asked.plusDays(1);
    ZonedDateTime day24h = asked.plusHours(24);
    System.out.println(oneDay.toLocalTime() + " " + day24h.toLocalTime());
    System.out.println(Duration.between(asked, oneDay).toHours());
    Instant click = LocalDateTime.of(2027, 3, 28, 16, 30).atZone(berlin).toInstant();
    System.out.println(click.isBefore(oneDay.toInstant()) + " " + click.isBefore(day24h.toInstant()));
  }
}`, options: ['16:00 16:00<br>24<br>false false', '16:00 17:00<br>24<br>true true', "16:00 17:00<br>23<br>false true", '17:00 16:00<br>25<br>true false'], answer: 2, run: true, expect: "16:00 17:00\n23\nfalse true", explain: 'A calendar day had 23 hours. A click at 16:30 is too late for one rule and in time for the other. Decide which one you mean, store an absolute time (<code>timestamptz</code>) and show it to the reviewer with the time zone.' },
    { kind: 'predict', q: 'Two votes are needed. Ria is the requester, and some people click twice. What does this print?', code: `votes, status, payments = {}, "open", []

def decide(who, verdict, needed=2, requester="ria"):
    global status
    if votes.get(who) == verdict:
        return "already recorded"
    if status != "open":
        return "closed"
    if who == requester:
        return "own request"
    votes[who] = verdict
    if verdict == "reject":
        status = "rejected"
    elif sum(v == "approve" for v in votes.values()) >= needed:
        status = "approved"
        payments.append("P1")
    return status

for who in ["bo", "bo", "ria", "cy", "cy", "di"]:
    print(who, "->", decide(who, "approve"))
print(len(votes), len(payments))`, options: ['bo -> open<br>bo -> approved<br>ria -> closed<br>cy -> closed<br>cy -> closed<br>di -> closed<br>1 1', 'bo -> open<br>bo -> already recorded<br>ria -> approved<br>cy -> closed<br>cy -> closed<br>di -> closed<br>2 1', 'bo -> open<br>bo -> already recorded<br>ria -> own request<br>cy -> approved<br>cy -> closed<br>di -> closed<br>2 2', "bo -> open<br>bo -> already recorded<br>ria -> own request<br>cy -> approved<br>cy -> already recorded<br>di -> closed<br>2 1"], answer: 3, run: true, expect: "bo -> open\nbo -> already recorded\nria -> own request\ncy -> approved\ncy -> already recorded\ndi -> closed\n2 1", explain: 'One vote per person makes the double click harmless and stops one person from being two pairs of eyes. The repeated click gets a friendly answer, not an error. In a real system the primary key <code>(approval_id, approver)</code> and the row lock do this work.' },
    { kind: 'concept', q: 'The reviewer changes the amount from 1,200 to 900 on the page and clicks Approve. What should the system do?', options: ['Pay 900, because the reviewer has the authority', 'Pay 1,200, because that was proposed', 'Create a new proposal with 900. The editor now counts as its author, so on tiers with separation of duties somebody else approves', 'Let the model decide which amount is right'], answer: 2, explain: 'An edit is a new call with a new hash. It has to pass the same validation. If the editor could also approve it, one person could send any payment through the agent.' },
    { kind: 'concept', q: 'A user cancels the run. The outbox row says <code>sent</code>, but no confirmation has arrived. What is the right status?', options: ['Cancelled', 'Failed', 'Cancellation requested. Ask the bank for the status, then confirm, or start a recall as a new action with its own approval', 'Done'], answer: 2, explain: 'You cannot take back a call that may have worked. No answer means unknown, not failed. A recall is a compensation: a new business action that can be refused.' },
  ],
  interview: [
    { lvl: 'core', q: 'Design human approval for an agent that can pay claims.', a: '<p>Four tables. <b>Run</b>: state, lease, code version. <b>Approval</b>: exact call, hash, fact versions, tier, policy version, requester, expiry. <b>Vote</b>: who, what, which hash they saw. <b>Effect</b>: the outbox row, keyed by the approval id.</p><p>The decision is one transaction with a row lock. A worker validates again, consumes the approval and writes the effect in one commit. A sender calls the bank with a derived key. Rules about people and money are in code and in the database, never in the prompt.</p>', fu: 'What if the bank offers no idempotency key? Send a unique reference, and before any repeat search for it. If you cannot search, a person must clear the unknown case.' },
    { lvl: 'core', q: 'Why is the approval not just a field in the agent’s state?', a: '<ul><li>Other people and systems must query it: my open items, overdue items, everything Ana approved in March.</li><li>It needs its own locks, constraints and rights.</li><li>It must live as long as the audit rules say. Checkpoints are deleted earlier.</li><li>The agent process must not be able to write “approved”. With a separate table you can give it no right to do so.</li></ul>' },
    { lvl: 'core', q: 'Which states does a run have, and who moves it?', a: '<p><code>queued → running → waiting_approval → queued → running → done</code>, plus <code>rejected</code>, <code>expired</code>, <code>cancelled</code> and <code>failed</code>. Workers move it between queued and running with a lease. The decision transaction or the expiry job wakes it. Every change has a condition on the old status in the WHERE clause, so an event that comes too late changes zero rows.</p>', fu: 'Where is “asked for more information”? It is an answer without a decision. The question is closed as superseded, the agent adds the facts, and a new question is opened.' },
    { lvl: 'deep', q: 'Graph checkpointer or durable execution engine?', a: '<ul><li><b>A checkpointer</b> stores the state after each step and starts again at the unfinished node. The code before that node is not replayed. You bring your own workers, timers, locks and versioning.</li><li><b>A replaying engine</b> (Temporal, DBOS, Restate, Azure Durable Functions) stores each step result and runs the workflow function again from the top, feeding in the stored results. In return the code must be deterministic. You get timers, retries, signals and recovery.</li></ul><p>For a run that is mostly an agent loop with one pause I take a graph plus my own approval tables. For a process with many systems, deadlines and thousands of waiting runs I take an engine and call the agent inside a step.</p>' },
    { lvl: 'deep', q: 'Compare Temporal, DBOS, Restate, Azure Durable Functions and plain Postgres jobs.', a: '<ul><li><b>Temporal</b>: a separate service with workers in many languages. Work goes into activities. Runs can be pinned to a worker version, or changed with patches. Histories are limited, so long loops continue as a new run.</li><li><b>DBOS</b>: a library that keeps its state in your Postgres. Steps run at least once and are not repeated after they complete. <code>recv</code> waits for a message, with a time-out.</li><li><b>Restate</b>: a server in front of your handlers with a journal. A running call stays on the deployment where it began. Its docs advise against handlers that run for months.</li><li><b>Azure Durable Functions</b>: orchestrator functions with external events and timers. The same rules for deterministic code.</li><li><b>Postgres jobs</b>: <code>SKIP LOCKED</code> and a lease. No replay rules and full control, but you build timers, retries and views yourself.</li></ul>', fu: 'Which one is exactly once? None, for the outside world. All of them can repeat a step that crashed after its effect.' },
    { lvl: 'deep', q: 'How do you release new code while hundreds of runs are waiting?', a: '<p>First know what is waiting: count runs by version and step. Then one of three ways.</p><ul><li><b>Pin</b>: old runs stay on old workers until they are finished. Needs an upper limit for the waiting time.</li><li><b>Patch</b>: the new code has a branch for old runs, removed when none is left.</li><li><b>Close and ask again</b>: supersede open questions and start again. Honest and simple, if it is rare.</li></ul><p>A graph with a checkpointer always runs the newest code, so changes must be compatible. Policy changes are a separate matter: store the policy version with the approval and decide whether old approvals stay valid.</p>' },
    { lvl: 'deep', q: 'A double click must not pay twice. What stops it?', a: '<p>At five points, each enough on its own for its own case:</p><ol><li>The page disables the button. This is only comfort.</li><li>The row lock and the primary key of the vote make the second click a no-op.</li><li>The status change <code>open → approved</code> happens once.</li><li>The outbox has the approval id as primary key.</li><li>The bank receives a key derived from the approval id.</li></ol><p>We fired four parallel clicks at the function in the SQL tab: one returned <code>approve_final</code>, three returned <code>already_recorded</code>. A crash after the bank call led to two calls and one payment.</p>' },
    { lvl: 'core', q: 'What does the reviewer’s page have to show?', a: '<ul><li>The action in plain words, made from the stored arguments by code.</li><li>What is unusual about it, first.</li><li>The evidence with links to the source, and what the agent could not find out.</li><li>Facts then and now, if they differ.</li><li>Who asked, how long the question is open, when it ends, and what happens if nobody answers.</li><li>Approve, reject with a reason, ask for more, and edit as a new proposal. No option is preselected.</li></ul><p>It must work with a keyboard and on a phone, because approvals often happen away from the desk.</p>' },
    { lvl: 'deep', q: 'How do you decide what needs approval at all?', a: '<p>By damage and by how easy it is to undo, not by how sure the model is.</p><ul><li><b>Tier 0</b>: reading, drafts. Allowed by rule and logged.</li><li><b>Tier 1</b>: can be undone, small amount, known payee. Allowed within daily limits, checked by samples.</li><li><b>Tier 2</b>: money above a limit, new payee, external message. One person.</li><li><b>Tier 3</b>: large, legal or safety effect. Two people, fresh login.</li><li><b>Never</b>: some actions are simply not a tool of this agent.</li></ul><p>Then measure and move the borders, with the risk owner’s signature.</p>' },
    { lvl: 'deep', q: 'What evidence will an auditor want?', a: '<p>For one payment: who asked, the exact proposal and its hash, the facts and policy version at that time, who approved with which authority, when, what they saw, the result of the second check, the call to the bank and its answer. For the whole control: that requesters cannot approve, that the agent’s database role cannot write votes, and that expired items were not executed.</p><p>I write an append-only event in the same transaction as each change. I store model and prompt versions as information, but the proof does not depend on them.</p>', fu: 'Does the law ask for it? That depends on the case. The EU AI Act asks for human oversight of high-risk systems. According to law firm summaries, the 2026 “digital omnibus” moved the date for stand-alone high-risk systems to 2 December 2027. Check scope and dates with your legal team.' },
    { lvl: 'core', q: 'How do time-outs and escalation work without a waiting thread?', a: '<p>Times are data. The approval has <code>expires_at</code>, and a job that runs every minute finds what is due: a reminder at half time, a deputy at 80%, expiry at the end. Each action is recorded, so running the job twice does not send twice. Silence is never a yes: “approved automatically after 24 hours” turns every holiday into a hole. The deputy needs the same limit and must not be the requester. Engines offer the same as durable timers. In both cases the decision function checks the clock itself.</p><p>Office hours matter. A deadline of four hours that starts on Friday at 17:00 needs a calendar, not a timer.</p>' },
    { lvl: 'deep', q: 'Cancel, roll back, compensate: what is possible?', a: '<p><b>Cancel</b> before the approval is used up: set the run to cancelled and close the question in one transaction. <b>After that</b>, stop the outbox row if it is still pending. <b>After sending</b> there is no rollback across systems. You start a compensation: recall, credit note, correction letter. It is a business action with its own rules and often its own approval. Plan it when you add the tool. If a tool has no compensation, it belongs in a higher tier.</p>' },
    { lvl: 'core', q: 'Where do the facts on this page come from?', a: '<p>Checked on 27 December 2026.</p><ul><li>Temporal: <a href="https://github.com/temporalio/documentation/blob/main/docs/encyclopedia/workflow/workflow-definition.mdx" target="_blank" rel="noopener">workflow definition and determinism</a>, <a href="https://github.com/temporalio/documentation/blob/main/docs/encyclopedia/workflow/workflow-execution/limits.mdx" target="_blank" rel="noopener">limits</a>, <a href="https://github.com/temporalio/documentation/blob/main/docs/develop/python/workflows/versioning.mdx" target="_blank" rel="noopener">versioning in Python</a> (documentation source, read directly)</li><li>DBOS: <a href="https://github.com/dbos-inc/dbos-docs/blob/main/docs/python/tutorials/workflow-tutorial.md" target="_blank" rel="noopener">workflows</a>, <a href="https://github.com/dbos-inc/dbos-docs/blob/main/docs/python/tutorials/workflow-communication.md" target="_blank" rel="noopener">messages</a>, <a href="https://github.com/dbos-inc/dbos-docs/blob/main/docs/python/tutorials/upgrading-workflows.md" target="_blank" rel="noopener">upgrades</a> (read directly, code run with 3.9.0)</li><li>Restate: <a href="https://github.com/restatedev/docs-restate/blob/main/docs/services/versioning.mdx" target="_blank" rel="noopener">versioning</a> (read directly)</li><li>Azure: <a href="https://learn.microsoft.com/azure/azure-functions/durable/durable-functions-code-constraints" target="_blank" rel="noopener">orchestrator code constraints</a> (search extracts only)</li><li>EU AI Act dates: <a href="https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/" target="_blank" rel="noopener">Gibson Dunn summary</a> (search extracts only)</li></ul><p>Not run here: Temporal, Restate and Azure code. The tiers, limits and times on this page are examples, not recommendations from a standard.</p>' }
  ],
  code: [
    { title: 'Schema and decision', lang: 'sql', code: `-- PostgreSQL 16. The run is a row, the question is a row, the answer is a row, the effect is a row.
CREATE TABLE claim (                                   -- business truth, owned by the claims service
  claim_id text PRIMARY KEY, amount_cents bigint NOT NULL, payee_iban text NOT NULL,
  status text NOT NULL, version int NOT NULL DEFAULT 1);

CREATE TABLE approver (                                -- authority lives here, not in the request
  username text PRIMARY KEY, tenant text NOT NULL, limit_cents bigint NOT NULL);

CREATE TABLE agent_run (
  run_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant text NOT NULL, claim_id text NOT NULL REFERENCES claim, requester text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN
    ('queued','running','waiting_approval','done','rejected','expired','cancelled','failed')),
  state jsonb NOT NULL DEFAULT '{"next":"propose"}', code_version int NOT NULL DEFAULT 1,
  wake_at timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz, lease_epoch bigint NOT NULL DEFAULT 0, attempts int NOT NULL DEFAULT 0);
CREATE INDEX agent_run_due ON agent_run (wake_at) WHERE status IN ('queued','running');

CREATE TABLE approval (
  approval_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES agent_run,
  tool text NOT NULL, args jsonb NOT NULL, args_sha256 text NOT NULL,  -- the exact call, not a summary
  facts jsonb NOT NULL,                                -- what the reviewer relied on, with versions
  amount_cents bigint NOT NULL, risk_tier int NOT NULL, policy_version text NOT NULL,
  requester text NOT NULL, votes_needed int NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'open' CHECK (status IN
    ('open','approved','rejected','expired','superseded','consumed')),
  created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL);
CREATE UNIQUE INDEX one_live_question ON approval (run_id) WHERE status IN ('open','approved');

CREATE TABLE approval_vote (
  approval_id uuid REFERENCES approval, approver text, verdict text NOT NULL, reason text,
  seen_sha256 text NOT NULL, voted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (approval_id, approver));                -- one person, one vote

CREATE TABLE effect (                                  -- outbox: at most one effect per approval
  approval_id uuid PRIMARY KEY REFERENCES approval, tool text NOT NULL, args jsonb NOT NULL,
  idem_key text NOT NULL UNIQUE, status text NOT NULL DEFAULT 'pending', provider_ref text);

-- The whole decision in one function, so the web app, the Slack handler and the tests share it.
CREATE FUNCTION decide_approval(p_tenant text, p_id uuid, p_approver text, p_limit_cents bigint,
                                p_verdict text, p_seen_sha256 text, p_reason text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE a approval; n int;
BEGIN
  SELECT ap.* INTO a FROM approval ap JOIN agent_run r USING (run_id)
   WHERE ap.approval_id = p_id AND r.tenant = p_tenant FOR UPDATE OF ap;  -- a second click waits here
  IF NOT FOUND                        THEN RETURN 'not_found';     END IF;
  IF EXISTS (SELECT 1 FROM approval_vote WHERE approval_id = p_id
             AND approver = p_approver AND verdict = p_verdict) THEN RETURN 'already_recorded'; END IF;
  IF a.status <> 'open'               THEN RETURN 'closed_' || a.status; END IF;
  IF a.expires_at <= clock_timestamp() THEN RETURN 'expired';       END IF;  -- never trust the sweeper
  IF p_verdict NOT IN ('approve','reject') THEN RETURN 'bad_verdict'; END IF;
  IF a.args_sha256 <> p_seen_sha256   THEN RETURN 'stale_view';    END IF;
  IF p_verdict = 'approve' AND a.requester = p_approver THEN RETURN 'own_request'; END IF;
  IF p_verdict = 'approve' AND a.amount_cents > p_limit_cents THEN RETURN 'over_limit'; END IF;

  INSERT INTO approval_vote (approval_id, approver, verdict, reason, seen_sha256)
  VALUES (p_id, p_approver, p_verdict, p_reason, p_seen_sha256)
  ON CONFLICT (approval_id, approver) DO UPDATE
    SET verdict = excluded.verdict, reason = excluded.reason, voted_at = now();
  SELECT count(*) INTO n FROM approval_vote WHERE approval_id = p_id AND verdict = 'approve';

  IF p_verdict = 'approve' AND n < a.votes_needed THEN RETURN 'recorded_needs_more'; END IF;
  UPDATE approval SET status = CASE p_verdict WHEN 'approve' THEN 'approved' ELSE 'rejected' END
   WHERE approval_id = p_id;
  UPDATE agent_run SET status = 'queued', wake_at = now(),
         state = jsonb_set(state, '{next}', '"after_decision"')
   WHERE run_id = a.run_id AND status = 'waiting_approval';
  RETURN p_verdict || '_final';
END $$;`, note: 'Run on PostgreSQL 16, including four parallel clicks, a stale view, an own request and a foreign tenant.' },
    { title: 'Worker and outbox', lang: 'python', code: `# Python 3.11+, psycopg 3.3. Runs as many copies as you like against the schema tab.
import hashlib
import json
from psycopg.types.json import Jsonb

POLICY = "pay-2026-11"
LEASE = "60 seconds"

CLAIM = f"""
UPDATE agent_run r SET status = 'running', attempts = attempts + 1,
       lease_epoch = lease_epoch + 1, lease_until = now() + interval '{LEASE}'
 WHERE run_id = (SELECT run_id FROM agent_run
                  WHERE (status = 'queued' AND wake_at <= now())
                     OR (status = 'running' AND lease_until < now())      -- its worker died
                  ORDER BY wake_at LIMIT 1 FOR UPDATE SKIP LOCKED)
RETURNING *"""


def sha(args: dict) -> str:
    return hashlib.sha256(json.dumps(args, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def tier(cents: int) -> tuple[int, int]:               # (risk tier, votes needed): code, not prompt
    return (1, 1) if cents < 500_000 else (2, 2)


class LostLease(Exception): ...


def finish_step(c, run, status, state):
    """Save only if we still own the lease: a paused old worker must not overwrite a new one."""
    n = c.execute("UPDATE agent_run SET status=%s, state=%s, lease_until=NULL "
                  "WHERE run_id=%s AND lease_epoch=%s AND status='running'",
                  (status, Jsonb(state), run["run_id"], run["lease_epoch"])).rowcount
    if n != 1:
        raise LostLease(run["run_id"])


def propose(c, run):
    cl = c.execute("SELECT * FROM claim WHERE claim_id=%s", (run["claim_id"],)).fetchone()
    # In the real agent the model drafts this call. The server then reads the facts itself.
    args = {"claim_id": cl["claim_id"], "amount_cents": cl["amount_cents"], "payee_iban": cl["payee_iban"]}
    risk, votes = tier(cl["amount_cents"])
    c.execute("INSERT INTO approval (run_id, tool, args, args_sha256, facts, amount_cents, risk_tier,"
              " policy_version, requester, votes_needed, expires_at)"
              " VALUES (%s,'pay_claim',%s,%s,%s,%s,%s,%s,%s,%s, now() + interval '2 days')",
              (run["run_id"], Jsonb(args), sha(args), Jsonb({"claim_version": cl["version"]}),
               cl["amount_cents"], risk, POLICY, run["requester"], votes))
    finish_step(c, run, "waiting_approval", {"next": "after_decision"})


def after_decision(c, run):
    a = c.execute("SELECT *, expires_at > clock_timestamp() AS in_time FROM approval"
                  " WHERE run_id=%s ORDER BY created_at DESC LIMIT 1 FOR UPDATE", (run["run_id"],)).fetchone()
    if a["status"] in ("rejected", "expired"):
        return finish_step(c, run, a["status"], {"next": None})
    cl = c.execute("SELECT * FROM claim WHERE claim_id=%s FOR UPDATE", (run["claim_id"],)).fetchone()
    fresh = (a["status"] == "approved" and a["in_time"] and sha(a["args"]) == a["args_sha256"]
             and cl["version"] == a["facts"]["claim_version"] and cl["status"] == "open"
             and a["policy_version"] == POLICY)
    if not fresh:                                      # the world changed: ask again, never "adjust"
        c.execute("UPDATE approval SET status='superseded' WHERE approval_id=%s", (a["approval_id"],))
        return finish_step(c, run, "queued", {"next": "propose"})
    c.execute("UPDATE approval SET status='consumed' WHERE approval_id=%s", (a["approval_id"],))
    c.execute("INSERT INTO effect (approval_id, tool, args, idem_key) VALUES (%s,%s,%s,%s)",
              (a["approval_id"], a["tool"], Jsonb(a["args"]), f"approval:{a['approval_id']}"))
    c.execute("UPDATE claim SET status='paying', version=version+1 WHERE claim_id=%s", (cl["claim_id"],))
    finish_step(c, run, "done", {"next": None})        # same commit as the outbox row


STEPS = {"propose": propose, "after_decision": after_decision}


def work_once(conn) -> bool:
    with conn.transaction():
        run = conn.execute(CLAIM).fetchone()           # short transaction: take the lease
    if not run:
        return False
    # Model calls belong here, outside any transaction, while the lease is held.
    with conn.transaction():
        STEPS[run["state"]["next"]](conn, run)
    return True


def dispatch_once(conn, bank) -> bool:
    """Outbox sender. A crash after bank.pay() repeats the call with the SAME key."""
    with conn.transaction():
        e = conn.execute("SELECT * FROM effect WHERE status='pending'"
                         " LIMIT 1 FOR UPDATE SKIP LOCKED").fetchone()
        if not e:
            return False
        ref = bank.pay(**e["args"], idempotency_key=e["idem_key"])       # keep a short timeout
        conn.execute("UPDATE effect SET status='sent', provider_ref=%s WHERE approval_id=%s",
                     (ref, e["approval_id"]))
    return True


def expire(conn) -> int:                               # every minute; also send reminders from here
    return conn.execute("""
        WITH x AS (UPDATE approval SET status='expired'
                    WHERE status='open' AND expires_at <= now() RETURNING run_id)
        UPDATE agent_run r SET status='queued', wake_at=now() FROM x
         WHERE r.run_id = x.run_id AND r.status='waiting_approval'""").rowcount`, note: 'Run with psycopg 3.3.11 (autocommit connection, <code>dict_row</code>). Tested: changed amount, expiry, rejection, crash after the bank call, and an old worker that saves too late.' },
    { title: 'Spring endpoint', lang: 'java', code: `package demo;

import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/approvals")
class ApprovalController {

  enum Verdict { approve, reject }
  record DecisionBody(Verdict verdict, String seenSha256, String reason) {}
  record Approver(String username, String tenant, long limitCents) {}
  /** What the reviewer sees: the stored call and today's facts, never the agent's own summary alone. */
  record View(UUID approvalId, String status, String tool, String args, String argsSha256,
              String requester, int riskTier, boolean claimChanged, String expiresAt) {}

  private final JdbcClient jdbc;
  ApprovalController(JdbcClient jdbc) { this.jdbc = jdbc; }

  @GetMapping("/{id}")                      // read only: mail scanners and chat previews open links
  View show(@PathVariable UUID id, Authentication auth) {
    return jdbc.sql("""
        SELECT a.approval_id, a.status, a.tool, a.args::text AS args, a.args_sha256, a.requester, a.risk_tier,
               c.version <> (a.facts ->> 'claim_version')::int AS claim_changed, a.expires_at::text AS expires_at
          FROM approval a JOIN agent_run r USING (run_id) JOIN claim c USING (claim_id)
         WHERE a.approval_id = :id AND r.tenant = :tenant""")
        .param("id", id).param("tenant", approver(auth).tenant())
        .query(View.class).optional()
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
  }

  @PostMapping("/{id}/decision")
  ResponseEntity<Map<String, String>> decide(@PathVariable UUID id, @RequestBody DecisionBody body,
                                             Authentication auth) {
    if (body.verdict() == null || body.seenSha256() == null)
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "verdict and seenSha256 are required");
    Approver me = approver(auth);           // name, tenant and limit come from the server side
    String result = jdbc.sql("SELECT decide_approval(:tenant, :id, :who, :limit, :verdict, :seen, :reason)")
        .param("tenant", me.tenant()).param("id", id).param("who", me.username())
        .param("limit", me.limitCents()).param("verdict", body.verdict().name())
        .param("seen", body.seenSha256()).param("reason", body.reason(), java.sql.Types.VARCHAR)
        .query(String.class).single();      // one statement = one transaction
    HttpStatus status = switch (result) {
      case "approve_final", "reject_final", "recorded_needs_more", "already_recorded" -> HttpStatus.OK;
      case "own_request", "over_limit" -> HttpStatus.FORBIDDEN;
      case "expired", "closed_expired" -> HttpStatus.GONE;
      case "not_found" -> HttpStatus.NOT_FOUND;
      default -> HttpStatus.CONFLICT;       // stale_view, closed_approved, closed_superseded, ...
    };
    return ResponseEntity.status(status).body(Map.of("result", result));
  }

  private Approver approver(Authentication auth) {
    return jdbc.sql("SELECT username, tenant, limit_cents FROM approver WHERE username = :u")
        .param("u", auth.getName()).query(Approver.class).optional()
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "not an approver"));
  }
}`, note: 'Compiled and called through MockMvc with Spring Boot 4.2.1, Spring Security and Java 21 against the schema tab. CSRF protection stays on.' },
    { title: 'The same wait in DBOS', lang: 'python', code: `# dbos 3.9.0 on the same Postgres. The workflow body is replayed; only steps may touch the world.
from dbos import DBOS

WEEK = 7 * 24 * 3600


@DBOS.step()
def draft_action(claim_id: str) -> dict:             # model call: recorded once, never re-asked
    return {"claim_id": claim_id, "amount_cents": 120_000}


@DBOS.step()
def ask_reviewer(workflow_id: str, action: dict) -> None:
    print("ask", workflow_id, action)                # insert the approval row, send the link


@DBOS.step(retries_allowed=True, max_attempts=5)
def pay_if_still_true(key: str, action: dict) -> str:
    print("pay", key)                                # re-read the facts, then call with the key
    return "B1"


@DBOS.workflow()
def claim_payment(claim_id: str) -> str:
    action = draft_action(claim_id)
    ask_reviewer(DBOS.workflow_id, action)
    decision = DBOS.recv("decision", timeout_seconds=WEEK)   # durable wait: survives a deploy
    if decision is None:
        return "expired"
    if decision["verdict"] != "approve":
        return "rejected"
    return "paid " + pay_if_still_true(f"claim-pay:{claim_id}", action)


# Start once per claim: the workflow id is the idempotency key of the whole run.
#     with SetWorkflowID(f"claim:{claim_id}"):
#         DBOS.start_workflow(claim_payment, claim_id)
# The decision endpoint, after decide_approval() has committed:
#     DBOS.send(f"claim:{claim_id}", {"verdict": "approve"}, "decision", idempotency_key=approval_id)`, note: 'Run with dbos 3.9.0: the process was killed while waiting. A new process received the answer and paid once, and the first two steps were not repeated. <code>recv(…, suspend=True)</code> also frees memory during long waits.' }
  ]
});
