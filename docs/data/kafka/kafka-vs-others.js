IA.register({
  track: 'kafka',
  slug: 'kafka-vs-others',
  title: 'Kafka vs RabbitMQ, SQS, Pulsar & co.',
  tagline: 'Two families hide behind “message broker”. A <b>log</b> (Kafka, Pulsar, Kinesis, Redis Streams) keeps records after they are read and lets many groups replay them. A <b>queue</b> (RabbitMQ, SQS, Azure Service Bus) hands each message to one consumer, tracks acks <b>per message</b>, and forgets it once acknowledged.',
  tldr: {
    problem: 'Teams pick Kafka for a task queue and fight per-message retries and partition-bound parallelism; or pick a queue for event sourcing and discover they cannot replay last week’s events for a new service.',
    model: '<b>Log</b>: append-only, retained by time/size, consumers track an <b>offset</b> per partition; ordering and parallelism are per partition. <b>Queue</b>: broker tracks each message’s state, competing consumers scale freely, per-message ack/redelivery/DLQ, rich routing, but no replay once consumed.',
    hook: 'Ask: “Will <b>someone else</b> want to read these events later, or from the start?” Yes → a log. “Is each message a <b>job</b> that one worker must finish?” → a queue.',
    facts: [
      { v: '1:1', l: 'in Kafka, max active consumers in a group per partition: parallelism is capped by partitions (share groups, KIP-932, production-ready since Kafka 4.2, lift that limit)' },
      { v: '14 days', l: 'maximum SQS message retention (default 4 days); a Kafka topic can retain forever' },
      { v: '10', l: 'default max delivery count in Azure Service Bus before a message is dead-lettered' }
    ]
  },
  intro: {
    what: 'All of these move messages between services, but they make different promises. Kafka is like a shared, ordered <b>journal</b>: every reader keeps its own bookmark and can re-read. RabbitMQ, SQS and Service Bus are like a <b>to-do tray</b>: a worker takes a task, does it, and it is gone. Pulsar and Redis Streams sit in between.',
    analogy: { icon: '📰', title: 'Newspaper archive vs ticket counter', text: 'A newspaper archive (log) keeps every edition; anyone can come and read from any date, at their own pace. A deli counter (queue) calls the next ticket; each customer is served once, and nobody replays yesterday’s tickets.' },
    steps: [
      { t: 'Log: read without removing', d: 'Consumers store an offset. Two consumer groups each get every record. A new service can start from the beginning.' },
      { t: 'Queue: take, ack, delete', d: 'The broker delivers a message to one consumer and waits for an ack. No ack in time → redelivered; too many failures → dead-letter queue.' },
      { t: 'Routing', d: 'RabbitMQ exchanges route by key patterns and headers; SNS fans out to many SQS queues; Kafka routing is “pick the topic and key” in the producer.' },
      { t: 'Operations', d: 'Managed queues (SQS, Service Bus) are nearly zero-ops. Self-hosted Kafka/Pulsar need capacity planning, but give the highest throughput and retention.' }
    ],
    widget: 'kafka-vs-others-intro',
    terms: [
      ['competing consumers', 'Many workers pulling from one queue; each message goes to one of them.'],
      ['per-message ack', 'The broker tracks success of each message individually, not a position in a log.'],
      ['visibility timeout / lock', 'While a consumer works on a message, the broker hides it from others; if not acked in time it reappears.'],
      ['DLQ', 'Dead-letter queue: where messages go after too many failed attempts.'],
      ['replay', 'Re-reading old messages, e.g. to rebuild a projection or onboard a new consumer.']
    ]
  },
  visual: {
    title: 'Requirements → broker',
    caption: 'Toggle the requirements of your system. Each broker gets points for what it does natively and loses points for what you would have to build around it. The top pick and the reasons update live. This is a heuristic, not a verdict: team skills and the cloud you are on matter as much.'
  },
  gotchas: [
    { trap: 'Kafka as a job queue with slow, variable work', why: 'Offsets are per partition, so one slow message blocks all later messages in that partition (head-of-line blocking), and you cannot have more active consumers than partitions. Retrying one message means pausing or re-publishing it.', fix: 'Use a queue (SQS, RabbitMQ, Service Bus) for jobs. If you stay on Kafka: retry topics + DLT, parallel consumers keyed by message key (Confluent Parallel Consumer), or share groups (KIP-932, production-ready since Kafka 4.2).' },
    { trap: 'Expecting replay from a queue', why: 'Once acked, a message is gone from RabbitMQ classic/quorum queues, SQS and Service Bus. A new service cannot catch up on history and a buggy consumer cannot reprocess.', fix: 'If replay matters, use a log (Kafka, Pulsar, Kinesis, RabbitMQ Streams 3.9+, Event Hubs) or archive messages to storage.' },
    { trap: 'SQS standard queue ordering', why: 'Standard queues offer at-least-once with <b>best-effort</b> ordering, so messages can arrive out of order and occasionally twice.', fix: 'Use FIFO queues with a <code>MessageGroupId</code> for per-entity ordering (and dedup ids), knowing their lower throughput limits; or make consumers tolerate reordering.' },
    { trap: 'Redis Streams as a durable log', why: 'Redis keeps streams in memory; durability depends on AOF/RDB settings and replication is asynchronous, so a failover can lose acknowledged writes. Capacity is bounded by RAM (<code>MAXLEN</code> trimming).', fix: 'Fine for lightweight, short-retention fan-out with consumer groups. For a system of record with long retention, use Kafka or Pulsar.' },
    { trap: 'Underestimating Kafka operations', why: 'Self-managed Kafka means brokers, KRaft controllers, partition planning, rebalancing, upgrades, disk and monitoring. For 50 messages/second this cost dwarfs the benefit.', fix: 'Use a managed service (MSK, Confluent Cloud, Event Hubs Kafka endpoint, Aiven) or a managed queue if you do not need log semantics.' }
  ],
  scenarios: [
    { title: 'Image-processing jobs pile up on Kafka', symptom: 'Jobs take 1 s to 10 min. Lag grows on some partitions while consumers on others sit idle; adding pods beyond 12 (partition count) does nothing.', cause: 'Head-of-line blocking per partition and partition-bound parallelism. Long jobs also exceed <code>max.poll.interval.ms</code>, causing rebalances.', fix: 'Move the jobs to a queue (SQS / RabbitMQ) where workers scale independently and each message is acked individually. Keep Kafka for the event stream that triggers them.' },
    { title: 'New analytics service needs 6 months of orders', symptom: 'Orders are published to RabbitMQ; the new service only sees messages from the moment it binds a queue.', cause: 'Queue semantics: messages exist only for queues bound when they were published, and are deleted on ack.', fix: 'Publish domain events to a log with long retention (Kafka, or a RabbitMQ stream) and backfill history from the database once.' },
    { title: 'Choosing on Azure', symptom: 'Team on Azure needs commands between services with sessions, scheduled delivery and DLQ, plus telemetry ingestion at 50 MB/s.', fix: 'Service Bus for the commands (sessions, DLQ, deferral), Event Hubs (Kafka-compatible endpoint) for telemetry. See <a href="../azure/messaging-choice.html">Azure messaging choice</a>.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Five events go through a log with two consumer groups, and through a queue with two competing consumers. How many deliveries happen in each?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        List<String> events = List.of("e1", "e2", "e3", "e4", "e5");
        // log: every group reads every record
        int logDeliveries = 0;
        for (String group : List.of("billing", "analytics"))
            for (String e : events) logDeliveries++;
        // queue: each message to exactly one of the competing consumers
        Map<String, Integer> perWorker = new TreeMap<>();
        for (int i = 0; i < events.size(); i++)
            perWorker.merge(i % 2 == 0 ? "w1" : "w2", 1, Integer::sum);
        System.out.println(logDeliveries + " " + perWorker);
    }
}`, options: ['5 {w1=5, w2=5}', '10 {w1=3, w2=2}', '10 {w1=5, w2=5}', '5 {w1=3, w2=2}'], answer: 1, run: true, expect: '10 {w1=3, w2=2}', explain: 'Each consumer group gets the full log (2 × 5 = <b>10</b>). Competing consumers split the queue (round robin here: <b>3 and 2</b>).' },
    { kind: 'concept', q: 'You need flexible routing: messages with routing key <code>eu.orders.*</code> go to three services and <code>*.payments.#</code> to two others. Most natural fit?', options: ['Kafka', 'RabbitMQ topic exchange', 'Redis Streams', 'SQS standard queue'], answer: 1, explain: 'RabbitMQ topic exchanges match routing keys with <code>*</code> (one word) and <code>#</code> (zero or more words) and bind many queues. Kafka would need a topic per route or consumer-side filtering.' },
    { kind: 'concept', q: 'What is the key architectural difference of Apache Pulsar from Kafka?', options: ['Pulsar has no partitions', 'Stateless brokers with storage in Apache BookKeeper, so storage and serving scale separately', 'Pulsar only supports queues', 'Pulsar stores messages in Redis'], answer: 1, explain: 'Pulsar brokers serve traffic while BookKeeper “bookies” store segments; it also has multi-tenancy, geo-replication, tiered storage and both stream and per-message-ack (shared) subscriptions.' },
    { kind: 'concept', q: 'Strict ordering per customer, 1 000 msg/s, managed on AWS, no replay needed. Best option?', options: ['SQS standard', 'SQS FIFO with MessageGroupId = customerId (high-throughput mode)', 'SNS alone', 'Redis Streams on EC2'], answer: 1, explain: 'FIFO preserves order within a message group and deduplicates. 1 000 msg/s exceeds the classic 300 TPS (3 000 batched) per queue, so enable high-throughput FIFO or batch. MSK would also work but costs more to run.' },
    { kind: 'concept', q: 'In Redis Streams, which command claims messages that a dead consumer read but never acknowledged?', options: ['XADD', 'XACK', 'XAUTOCLAIM (or XCLAIM)', 'XTRIM'], answer: 2, explain: 'Unacked entries sit in the group’s pending entries list (PEL). <code>XAUTOCLAIM</code> (Redis 6.2+) transfers idle pending entries to another consumer.' },
    { kind: 'concept', q: 'Which statement about Kafka and per-message acknowledgement is true for classic consumer groups?', options: ['Each message is acked individually', 'The consumer commits an offset: everything before it in that partition counts as processed', 'The broker redelivers unacked messages after a timeout', 'Kafka deletes a message once all groups ack it'], answer: 1, explain: 'Offsets are positional. You cannot ack message 7 while 5 is still failing without committing past 5. Retention, not consumption, deletes data.' }
  ],
  interview: [
    { q: 'Log vs queue: what is the fundamental difference?', a: '<p>A log is an append-only, retained sequence; consumers track their own position (offset) and can rewind; many groups read independently. A queue tracks each message’s delivery state; consumers compete; acked messages are removed. Logs excel at fan-out, replay, ordering per partition and throughput; queues at work distribution, per-message retries and routing.</p>', lvl: 'core' },
    { q: 'When would you choose RabbitMQ over Kafka?', a: '<ul><li>Task/work queues with variable processing time and per-message ack, retry, TTL, priority.</li><li>Complex routing (topic/headers exchanges), request-reply.</li><li>Moderate throughput, low latency, no need for long retention.</li></ul><p>RabbitMQ also has quorum queues (Raft-replicated) and Streams (3.9+) for log-style use.</p>', lvl: 'core' },
    { q: 'SQS/SNS vs Kafka on AWS?', a: '<p>SQS: fully managed queue, scales without capacity planning, per-message visibility timeout, DLQ via redrive policy, retention ≤ 14 days, no replay. SNS: pub/sub fan-out to SQS, Lambda, HTTP. Typical pattern: SNS topic → one SQS queue per subscriber. Kafka (MSK): replay, long retention, stream processing, ordered partitions, higher ops/cost floor.</p>', lvl: 'core' },
    { q: 'What does Pulsar offer that Kafka doesn’t (or didn’t)?', a: '<p>Compute/storage separation (brokers + BookKeeper) so partitions move without copying data; native multi-tenancy (tenants/namespaces); built-in geo-replication; tiered storage; subscription types exclusive, failover, shared (per-message ack) and key_shared. Kafka has since added tiered storage (early access 3.6, GA 3.9) and share groups (early access 4.0, production-ready 4.2). Trade-off: more moving parts, smaller ecosystem.</p>', lvl: 'deep' },
    { q: 'Where do Redis Streams fit?', a: '<p>Lightweight log in Redis: <code>XADD</code>, consumer groups with <code>XREADGROUP</code>, per-entry <code>XACK</code>, pending lists and <code>XAUTOCLAIM</code>. Good for small fan-out, short retention and when Redis is already there. Limits: memory-bound, async replication, weaker durability.</p>', lvl: 'core' },
    { q: 'Azure Service Bus vs Event Hubs vs Kafka?', a: '<p>Service Bus: enterprise queue/topics with sessions (ordered per session id), transactions, scheduled messages, deferral, duplicate detection, DLQ (max delivery count 10 by default). Event Hubs: partitioned log for telemetry with a Kafka-compatible endpoint. Kafka/Confluent: full ecosystem (Streams, Connect, Schema Registry).</p>', lvl: 'core' },
    { q: 'How do ordering guarantees compare?', a: '<ul><li>Kafka: per partition (choose a key).</li><li>RabbitMQ: per queue with a single consumer; competing consumers and requeues break it.</li><li>SQS standard: best effort; FIFO: per message group.</li><li>Service Bus: per session.</li><li>Pulsar: per partition / per key with key_shared.</li></ul>', lvl: 'core' },
    { q: 'How do DLQs differ?', a: '<p>Queues have them built in: SQS redrive policy (<code>maxReceiveCount</code>), Service Bus <code>$DeadLetterQueue</code>, RabbitMQ dead-letter exchanges. Kafka has none at the broker: clients implement retry topics and a dead-letter topic (Spring Kafka <code>DeadLetterPublishingRecoverer</code>, <code>@RetryableTopic</code>; Kafka Connect <code>errors.deadletterqueue.topic.name</code>).</p>', lvl: 'core' },
    { q: 'What about cost and operations?', a: '<p>Managed queues are pay-per-request with near-zero ops: cheapest at low/variable volume. Kafka has a fixed floor (brokers, storage, cross-AZ replication traffic) but the lowest cost per message at high sustained throughput. Self-hosting either adds on-call burden; for most teams start managed.</p>', lvl: 'deep' },
    { q: 'Give a decision guide in one breath.', a: '<p>Need replay, many independent consumers, stream processing or very high throughput → <b>Kafka</b> (or Pulsar for multi-tenant/geo). Need jobs with per-message retry and routing → <b>RabbitMQ</b> or a cloud queue. On AWS with simple fan-out → <b>SNS + SQS</b>. On Azure enterprise messaging → <b>Service Bus</b>. Already on Redis, small scale → <b>Redis Streams</b>.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Same intent, different APIs (Java)', lang: 'java', code: `// Kafka: publish to a log, key decides partition/order
kafkaTemplate.send("orders", order.customerId(), event);

// RabbitMQ (Spring AMQP): exchange + routing key, broker routes to queues
rabbitTemplate.convertAndSend("shop.events", "eu.orders.placed", event);

// SQS (AWS SDK v2): FIFO queue, ordering per message group
sqs.sendMessage(b -> b.queueUrl(url)
    .messageBody(json)
    .messageGroupId(order.customerId())
    .messageDeduplicationId(event.id()));

// Azure Service Bus: session = ordered stream per customer
sender.sendMessage(new ServiceBusMessage(json).setSessionId(order.customerId()));` },
    { title: 'Spring Boot: Kafka and RabbitMQ side by side', lang: 'yaml', code: `spring:
  kafka:
    bootstrap-servers: kafka:9092
    consumer:
      group-id: billing
      auto-offset-reset: earliest      # new group replays from the start
  rabbitmq:
    host: rabbit
    listener:
      simple:
        acknowledge-mode: auto         # ack per message after the listener returns
        prefetch: 10
        default-requeue-rejected: false   # failed -> dead-letter exchange
        retry:
          enabled: true
          max-attempts: 3              # Boot 4: max-retries (3 attempts = max-retries: 2)` },
    { title: 'Inspect each broker', lang: 'bash', code: `# Kafka: where is each group in the log?
kafka-consumer-groups.sh --bootstrap-server kafka:9092 --describe --group billing

# RabbitMQ: messages ready vs unacked per queue
rabbitmqctl list_queues name messages_ready messages_unacknowledged

# SQS: approximate depth and in-flight
aws sqs get-queue-attributes --queue-url "$URL" \\
  --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible

# Redis Streams: pending entries per consumer
redis-cli XPENDING orders billing` }
  ]
});
