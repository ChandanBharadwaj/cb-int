#!/usr/bin/env python3
"""Writes home/study-plan.html: one ordered path through the site for a senior Java backend + AI agents interview.
Edit STAGES / LATER / SKIP below and run:  python3 tools/site/gen_study_plan.py
It stops with an error if a page does not exist. Reading time = visible words in the page's source / 200 per minute."""
import html, json, os, re, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))

A = lambda track, slugs: [f'atlas/{track}/{s}' for s in slugs.split()]
SD = lambda slugs: [f'cb-sys-design/system-design/systems/{s}' for s in slugs.split()]
AR = lambda slugs: [f'cb-sys-design/architecture/topics/{s}' for s in slugs.split()]
ML = lambda slugs: [f'cb-ml/{s}' for s in slugs.split()]
DS = lambda slugs: [f'dsa-interview/pages/{s}' for s in slugs.split()]
LL = lambda slugs: [f'lld-interview/pages/{s}' for s in slugs.split()]

STAGES = [
 ('Java', 'Interviewers start here. Finish with the drill and fix what you miss.', A('java',
  'equals-hashcode hashmap-internals choosing-collections exceptions streams-collectors java-memory-model locks-synchronized concurrent-collections threads-executors completablefuture virtual-threads concurrency-bugs jvm-memory-areas garbage-collection leaks-oom java-versions tricky-java')),
 ('SQL & Postgres', 'Run the playground queries yourself; do not only read them.', A('sql',
  'null-three-valued-logic joins join-fan-out window-ranking latest-per-key schema-design index-types btree-internals index-not-used explain statistics join-algorithms mvcc-vacuum isolation-levels locking deadlocks-optimistic upsert-merge pagination partitioning connection-pooling replication-failover postgres-in-production tricky-50')),
 ('Spring & Spring Boot', 'The proxy pages explain most of the trick questions.', A('spring',
  'ioc-di bean-lifecycle-scopes auto-configuration externalized-config aop-proxies transactions-propagation mvc-request-flow errors-validation spring-data jpa-n-plus-1 hikari-pooling security-filter-chain oauth2-jwt http-clients resilience caching async-scheduling boot-testing actuator-observability boot-4-migration tricky-spring')),
 ('Kafka', 'Ordering, duplicates and lost messages: the three questions behind every Kafka question.', A('kafka',
  'topics-partitions-offsets producers consumer-groups replication-isr delivery-semantics ordering-idempotency outbox-cdc-debezium kafka-in-production') + A('spring', 'kafka-messaging')),
 ('DSA patterns', 'Run this alongside the other stages: one or two problems a day, not one big block.', DS(
  '00-foundations 01-arrays-hashing 02-two-pointers 03-sliding-window 04-prefix-sum 06-sorting 07-binary-search 08-linked-lists 09-stacks-queues 10-recursion-backtracking 11-trees 12-heaps 13-tries 15-graphs-basics 16-graphs-advanced 17-shortest-paths 18-dp-1d 19-dp-2d 21-greedy-intervals 26-interview-playbook')),
 ('Low-level design', 'Write each design yourself before you open the solution.', LL(
  '02-lld-round 05-design-principles 06-creational-patterns 07-structural-patterns 08-behavioural-patterns 10-state-lifecycles 11-concurrency 13-classes-to-tables 23-parking-lot 24-movie-booking 26-lru-cache 27-rate-limiter 31-task-scheduler 35-digital-wallet')),
 ('System design', 'Ideas first, then building blocks, then full systems. Practise them out loud.', AR(
  'cap-pacelc consistency-models resiliency-patterns event-driven-sagas api-design zero-downtime-migrations') + SD(
  'load-balancer rate-limiter unique-id distributed-cache replication-models relational-db-scaling message-queue url-shortener notifications job-scheduler ticket-booking payment-gateway chat newsfeed search-engine observability')),
 ('Python & AI agents', 'Python for a Java developer, then how agents are built, tested and secured.', A('python',
  'python-for-java-devs asyncio gil concurrency-choice typing dataclasses-pydantic fastapi pytest agent-loop-tool-use') + ML(
  'm05-transformer/recap-the-transformer m11-llm-era/recap-llms-and-slms m12-your-stack/rag-internals m12-your-stack/reranking-and-retrieval-quality m12-your-stack/rag-evaluation m08-fine-tuning/finetune-vs-rag-vs-prompt') + A('sql', 'pgvector-similarity-search') + A('agents',
  'agent-context-engineering agent-tool-design mcp-protocol mcp-servers-production langgraph-state agent-durable-approval multi-agent-patterns agent-testing agent-security agent-observability-cost java-agents-spring-ai tricky-agents') + SD('rag-agent-platform')),
 ('Kubernetes', 'Enough to run and debug a JVM service.', A('kubernetes',
  'pods deployments-rollouts services probes resources-qos jvm-on-k8s autoscaling disruptions-pdb debugging tricky-k8s')),
 ('Behavioural', 'The stories on these pages are examples. Write your own true ones.', AR(
  'behavioural-interviews ownership-failure-stories career-motivation-questions')),
]
LATER = [
 ('Software architecture (the rest)', 'atlas:cb-sys-design/architecture/index', 'For architect or staff rounds. Start with DDD, architectural styles, identity (OAuth/OIDC), SLOs and observability. The ms-* pages overlap these.'),
 ('System design (the rest)', 'cb-sys-design/system-design/index', 'Second pass. For Indian fintech roles, add UPI payments and IRCTC booking.'),
 ('AI & Machine Learning course', 'cb-ml/index', 'The full course is for understanding models from the inside. An agent-building role needs only the pages in stage 8.'),
 ('DSA production algorithms', 'dsa-interview/index', 'Rarely asked in coding rounds, but they strengthen system design answers. Start with 30 to 32, 39 to 41, 46, 47, 50 and 52; for agent work, 34 and 53.'),
 ('Domain knowledge', 'atlas/domain/index', 'Read only the industry you worked in or are interviewing for. Company figures date quickly: recheck them the day before.'),
 ('Azure', 'atlas/azure/index', 'If the job uses Azure: identity, Container Apps or AKS, Postgres, Service Bus, Key Vault and OpenAI.'),
 ('Spark and Databricks', 'atlas/spark/index', 'Only for data-heavy roles.'),
]
SKIP = [
 ('Vue, TypeScript, Modern frontend, Node.js', 'Skip them unless the job is full-stack.'),
 ('Beginner pages: java-*, spring-*, variables, first program', 'You use these every day. Open one only if a drill shows a gap.'),
 ('DSA 35 to 38, 42 to 45, 48, 49, 51 and 54', 'Competitive programming or specialist topics, not normal senior Java interviews.'),
]

def src(rel):
    p = rel.split('/')
    if p[0] == 'atlas': return f'docs/{p[1]}/{p[2]}.html', f'docs/data/{p[1]}/{p[2]}.js'
    if p[0] == 'cb-sys-design': return f'cb-sys-design/docs/{"/".join(p[1:])}.html', f'cb-sys-design/docs/{p[1]}/data/{p[3]}.js'
    return rel + '.html', rel + '.html'

def info(rel):
    page, data = (os.path.join(ROOT, x) for x in src(rel))
    for f in (page, data):
        if not os.path.exists(f): sys.exit(f'study plan: no such page {rel} ({f})')
    t = open(data, encoding='utf-8').read()
    if data.endswith('.js'):
        title = re.search(r"\btitle:\s*(['\"`])((?:\\.|(?!\1).)*)\1", t).group(2).replace("\\'", "'")
    else:
        title = re.sub(r'<[^>]+>', '', re.search(r'<h1[^>]*>(.*?)</h1>', t, re.S).group(1)).strip()
        t = re.sub(r'<(script|style|svg)\b.*?</\1>', ' ', t, flags=re.S)
    words = len(re.findall(r"[A-Za-z][A-Za-z'’-]+", re.sub(r'<[^>]+>', ' ', t)))
    return html.unescape(title), max(1, round(words / 200))

def main():
    stages, seen, total = [], set(), 0
    for name, why, pages in STAGES:
        rows = []
        for r in pages:
            if r in seen: sys.exit('study plan: listed twice: ' + r)
            seen.add(r); title, m = info(r); total += m
            rows.append({'h': r + '.html', 't': title, 'm': m})
        stages.append({'n': name, 'w': why, 'p': rows})
    e = html.escape
    later = ''.join(f'<li><a href="{h.replace("atlas:", "")}.html">{e(n)}</a>: {e(w)}</li>' for n, h, w in LATER)
    skip = ''.join(f'<li><b>{e(n)}</b>: {e(w)}</li>' for n, w in SKIP)
    tpl = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'study_plan.tmpl.html'), encoding='utf-8').read()
    out = tpl.replace('__STAGES__', json.dumps(stages, ensure_ascii=False).replace('</', '<\\/')).replace('__LATER__', later).replace('__SKIP__', skip) \
             .replace('__COUNT__', str(len(seen))).replace('__HOURS__', str(round(total / 60)))
    open(os.path.join(ROOT, 'home', 'study-plan.html'), 'w', encoding='utf-8').write(out)
    print(len(seen), 'pages,', round(total / 60), 'hours of reading'); [print(' ', s['n'], len(s['p']), round(sum(p['m'] for p in s['p'])/60, 1)) for s in stages]
main()
