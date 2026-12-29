IA.register({
  track: 'kafka',
  slug: 'schema-registry-evolution',
  title: 'Schema Registry & schema evolution',
  tagline: 'Kafka stores bytes. A <b>schema registry</b> stores the contracts: each message carries a <b>magic byte + 4-byte schema id</b>, and every new schema version is checked against a <b>compatibility mode</b> before producers may use it. The mode decides whether you upgrade <b>consumers first</b> or <b>producers first</b>.',
  tldr: {
    problem: 'A producer renames a field or changes a type, deploys, and every consumer starts throwing deserialization errors, or silently reads defaults. Topics retain old data for days, so readers must handle several versions at once.',
    model: 'Schemas are registered per <b>subject</b> (by default <code>&lt;topic&gt;-value</code> and <code>&lt;topic&gt;-key</code>). The serializer registers or looks up the schema and prefixes each record with its id; the deserializer fetches the writer schema by id and resolves it against the reader schema. The registry rejects versions that break the subject’s compatibility mode.',
    hook: '<b>BACKWARD</b> = new readers can read old data → upgrade <b>consumers first</b>. <b>FORWARD</b> = old readers can read new data → upgrade <b>producers first</b>. <b>FULL</b> = both → any order.',
    facts: [
      { v: '5 bytes', l: 'Confluent wire-format header: magic byte <code>0</code> + 4-byte big-endian schema id (Protobuf adds message indexes after it)' },
      { v: 'BACKWARD', l: 'default compatibility mode in Confluent Schema Registry; checks only against the latest version' },
      { v: '7', l: 'modes: BACKWARD, FORWARD, FULL, their _TRANSITIVE variants, and NONE' }
    ]
  },
  intro: {
    what: 'Producers and consumers agree on the shape of messages with a <b>schema</b> (Avro, Protobuf or JSON Schema). A <b>schema registry</b> is a small service that stores every version of every schema and gives each one an id. Messages carry only the id, not the whole schema. When someone tries to register a new version, the registry checks it is <b>compatible</b> with what is already there, so a careless change is rejected before it reaches production.',
    analogy: { icon: '📑', title: 'Forms with a version number', text: 'Each form has a version printed in the corner. The clerk keeps every version on file. Adding an optional box is fine: old clerks ignore it, new clerks treat it as blank on old forms. Removing a mandatory box breaks whoever still expects it.' },
    steps: [
      { t: 'Register', d: 'The producer serializer registers the schema under subject <code>orders-value</code> (or looks it up) and gets id 42.' },
      { t: 'Write id + data', d: 'Each record value = <code>0x00</code> + id 42 (4 bytes) + Avro binary. No field names travel on the wire.' },
      { t: 'Read with resolution', d: 'The consumer fetches schema 42 (cached), then Avro resolves the <i>writer</i> schema against its own <i>reader</i> schema: ignore unknown fields, fill defaults for missing ones.' },
      { t: 'Evolve safely', d: 'The registry rejects a new version that breaks the subject’s mode. Add fields <b>with defaults</b> and most changes stay compatible both ways.', code: '{"name": "currency", "type": "string", "default": "EUR"}', lang: 'json' }
    ],
    widget: 'schema-registry-evolution-intro',
    terms: [
      ['subject', 'The name under which schema versions are registered, e.g. <code>orders-value</code>.'],
      ['schema id', 'Globally unique integer the registry assigns to a schema; written into every message.'],
      ['writer / reader schema', 'The schema the data was written with vs the one the consuming code expects.'],
      ['compatibility mode', 'Rule the registry enforces when a new version is registered.'],
      ['transitive', 'Checked against <b>all</b> previous versions, not only the latest.']
    ]
  },
  visual: {
    title: 'Is this change allowed, and who upgrades first?',
    caption: 'Pick an Avro schema change and a compatibility mode. The widget shows whether new readers can read old data (backward), old readers can read new data (forward), whether the registry accepts it, and the safe <b>deploy order</b>.'
  },
  gotchas: [
    { trap: 'Adding a field without a default', code: `{"name": "currency", "type": "string"}   // no default`, why: 'Under BACKWARD (the default) the new reader must read old records, which lack <code>currency</code>, and Avro has no value to fill in. The registry rejects the version (HTTP 409).', fix: 'Give new fields a default (<code>"default": "EUR"</code>, or a union <code>["null", "string"]</code> with <code>"default": null</code>).', lang: 'js' },
    { trap: 'Renaming a field', why: 'Avro matches fields by <b>name</b>. A rename looks like “remove old + add new”. Without defaults/aliases it breaks both directions; with an alias on the reader it is backward-only.', fix: 'Add the new field with a default, dual-write both for a while, migrate readers, then remove the old one. Or use <code>aliases</code> in the reader schema (backward only).' },
    { trap: 'Believing BACKWARD protects all history', why: 'Non-transitive modes check only against the <b>latest</b> version. v1→v2 and v2→v3 can each pass while v3 cannot read v1 data still on the topic (or needed for a replay from the beginning).', fix: 'Use <code>BACKWARD_TRANSITIVE</code> / <code>FULL_TRANSITIVE</code> for topics you replay or retain long-term.' },
    { trap: 'auto.register.schemas in production', why: 'With the default <code>auto.register.schemas=true</code>, any producer build with a modified class registers a new version on first send, including accidental changes from a codegen upgrade.', fix: 'Register schemas from CI (Maven/Gradle plugin, REST) and set <code>auto.register.schemas=false</code> and <code>use.latest.version=true</code> (or a fixed id) in production producers.' },
    { trap: 'Reusing a Protobuf field number', code: `message Order {
  string id = 1;
  // int32 qty = 2;   removed...
  string note = 2;    // reused number!
}`, why: 'Protobuf identifies fields by number on the wire. Old data with qty=2 (varint) is decoded as <code>note</code>, giving garbage or a parse error.', fix: 'Never reuse numbers or names: <code>reserved 2; reserved "qty";</code>.', lang: 'text' },
    { trap: 'Many event types on one topic with TopicNameStrategy', why: 'With the default subject <code>&lt;topic&gt;-value</code>, every event type must be compatible with one evolving schema, so <code>OrderPlaced</code> and <code>OrderCancelled</code> cannot share the topic.', fix: 'Use <code>RecordNameStrategy</code> or <code>TopicRecordNameStrategy</code> (subject per record type), or a union/oneOf schema as the topic’s schema.' }
  ],
  scenarios: [
    { title: 'Producer deploy fails with 409', symptom: 'The new order-service version crashes on first send: <code>Schema being registered is incompatible with an earlier schema; error code: 409</code>.', cause: 'A developer added a required field <code>channel</code> (no default). Subject <code>orders-value</code> uses BACKWARD.', fix: 'Add a default and redeploy. The registry did its job: without it, every consumer would have failed on old records.', fixCode: '{"name": "channel", "type": "string", "default": "web"}', lang: 'js' },
    { title: 'Consumers crash after a “safe” change', symptom: 'After the producer deploy, old consumers fail: <code>AvroTypeException: Found long, expecting int</code>.', cause: 'Field <code>qty</code> changed int → long. That is BACKWARD-compatible (Avro promotes int to long for new readers), so the registry accepted it, but old consumers (int readers) cannot read long data. Producers were deployed first.', fix: 'Under BACKWARD, <b>upgrade consumers first</b>, then producers. Or use FULL so such changes are rejected outright.' },
    { title: 'Replay from offset 0 fails', symptom: 'A new analytics consumer reading from the beginning of a 1-year compacted topic fails on early records.', cause: 'Compatibility was BACKWARD (non-transitive). v5 could read v4, but a field removed in v3 and re-added in v5 with a different type made v1 data unreadable by v5.', fix: 'Switch the subject to <code>BACKWARD_TRANSITIVE</code> before further changes and test new schemas against all versions.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A record value starts with these bytes. Which schema id does it reference?', code: `import java.nio.ByteBuffer;

public class Main {
    public static void main(String[] a) {
        byte[] value = {0x00, 0x00, 0x00, 0x01, 0x2C, 0x0A, 0x6F, 0x2D, 0x34, 0x32};
        ByteBuffer buf = ByteBuffer.wrap(value);
        byte magic = buf.get();
        int schemaId = buf.getInt();          // big-endian by default
        System.out.println("magic=" + magic + " id=" + schemaId + " payload=" + buf.remaining());
    }
}`, options: ['magic=0 id=1 payload=9', 'magic=0 id=300 payload=5', 'magic=0 id=44 payload=5', 'magic=1 id=300 payload=5'], answer: 1, run: true, expect: 'magic=0 id=300 payload=5', explain: 'Byte 0 is the magic byte. The next 4 bytes <code>00 00 01 2C</code> are big-endian 0x12C = <b>300</b>. The remaining 5 bytes are the Avro payload.' },
    { kind: 'concept', q: 'Subject is BACKWARD. You add an optional field with a default. Which deploy order is safe?', options: ['Producers first', 'Consumers first (any order also works here)', 'Both at the same instant', 'Neither; it is rejected'], answer: 1, explain: 'A field with a default is FULL-compatible, so any order works. The BACKWARD rule of thumb (consumers first) is always safe.' },
    { kind: 'concept', q: 'Which change passes FORWARD but fails BACKWARD in Avro?', options: ['Add a field with a default', 'Add a field without a default', 'Remove a field without a default', 'Change int to long'], answer: 1, explain: 'Old readers ignore the unknown new field (forward OK), but a new reader cannot fill the missing field for old data (backward fails).' },
    { kind: 'concept', q: 'Which change passes BACKWARD but fails FORWARD?', options: ['Add a field with a default', 'Remove a field that has a default', 'Remove a field that has no default', 'Add an optional union field'], answer: 2, explain: 'New readers simply ignore the removed field in old data (backward OK). Old readers expect it, have no default, and fail on new data (forward fails).' },
    { kind: 'concept', q: 'Subject history: v1, v2, v3. Mode BACKWARD. Against what is v4 checked?', options: ['v1, v2 and v3', 'Only v3', 'Only v1', 'Nothing until a consumer reads it'], answer: 1, explain: 'Non-transitive modes compare only with the latest registered version. <code>BACKWARD_TRANSITIVE</code> checks all of them.' },
    { kind: 'predict', q: 'Model of Avro resolution: the writer had fields {id, qty, coupon}; the reader expects {id, qty, currency = "EUR"}. What is printed?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        Map<String, Object> written = new LinkedHashMap<>();
        written.put("id", "o-1"); written.put("qty", 2); written.put("coupon", "X");
        Map<String, Object> readerDefaults = new LinkedHashMap<>();
        readerDefaults.put("id", null); readerDefaults.put("qty", null); readerDefaults.put("currency", "EUR");
        Map<String, Object> result = new LinkedHashMap<>();
        for (var f : readerDefaults.entrySet())
            result.put(f.getKey(), written.getOrDefault(f.getKey(), f.getValue()));
        System.out.println(result);
    }
}`, options: ['{id=o-1, qty=2, coupon=X}', '{id=o-1, qty=2, currency=EUR}', '{id=o-1, qty=2, coupon=X, currency=EUR}', 'Exception: missing currency'], answer: 1, run: true, expect: '{id=o-1, qty=2, currency=EUR}', explain: 'Resolution walks the <i>reader</i> schema: fields only the writer has (<code>coupon</code>) are skipped; fields only the reader has take their default. That is why defaults make changes compatible.' }
  ],
  interview: [
    { q: 'Why use a schema registry with Kafka?', a: '<p>Kafka is schema-agnostic. A registry gives a central contract, compact messages (an id instead of the schema or field names), and an enforcement point: incompatible versions are rejected at registration time instead of breaking consumers at runtime. It also documents topics and enables code generation.</p>', lvl: 'core' },
    { q: 'Describe the wire format.', a: '<p>Byte 0: magic byte <code>0</code>. Bytes 1–4: schema id, big-endian int. Then the serialized payload (Avro binary; for Protobuf a varint list of message indexes precedes it; JSON Schema is the JSON bytes). The deserializer reads the id, fetches and caches the schema, and decodes.</p>', lvl: 'core' },
    { q: 'Explain BACKWARD, FORWARD and FULL and their deploy orders.', a: '<ul><li><b>BACKWARD</b> (default): consumers using the new schema can read data written with the previous one. Upgrade <b>consumers first</b>.</li><li><b>FORWARD</b>: data written with the new schema can be read by consumers on the previous one. Upgrade <b>producers first</b>.</li><li><b>FULL</b>: both, so any order.</li><li><b>_TRANSITIVE</b>: against all versions, not just the latest. <b>NONE</b>: no checks.</li></ul>', lvl: 'core' },
    { q: 'Which Avro changes are safe?', a: '<ul><li>Add field with default: FULL.</li><li>Remove field with default: FULL.</li><li>Add field without default: FORWARD only.</li><li>Remove field without default: BACKWARD only.</li><li>Promote int → long/float/double: BACKWARD only (reader-side promotion). string ↔ bytes promotes both ways: FULL.</li><li>Rename: breaking unless aliases (backward).</li><li>Add enum symbol: BACKWARD; forward needs an enum default (Avro 1.9+).</li></ul>', lvl: 'deep' },
    { q: 'What are subject naming strategies?', a: '<p><code>TopicNameStrategy</code> (default): <code>&lt;topic&gt;-key</code>/<code>-value</code>, one schema lineage per topic. <code>RecordNameStrategy</code>: fully-qualified record name, the same type evolves together across topics and many types can share one topic. <code>TopicRecordNameStrategy</code>: <code>&lt;topic&gt;-&lt;record&gt;</code>, many types per topic with per-topic lineage.</p>', lvl: 'core' },
    { q: 'Avro vs Protobuf vs JSON Schema?', a: '<p><b>Avro</b>: compact, needs the writer schema to decode, strong resolution rules, popular in the Kafka/Hadoop world. <b>Protobuf</b>: field numbers on the wire, decodes without the exact writer schema, great codegen and gRPC synergy; every field is optional in proto3. <b>JSON Schema</b>: human-readable payloads and easy debugging, bigger messages, compatibility rules are trickier (open vs closed content models).</p>', lvl: 'core' },
    { q: 'Protobuf evolution rules?', a: '<p>Add fields with new numbers; never change the number or wire type of an existing field; never reuse numbers or names of deleted fields (<code>reserved</code>); removing fields is fine for readers (unknown fields are kept/skipped). Changing a field into or out of a <code>oneof</code> and type changes across incompatible wire types are breaking.</p>', lvl: 'deep' },
    { q: 'How do you make a breaking change anyway?', a: '<p>Create a new topic (e.g. <code>orders.v2</code>) or a new subject, dual-publish during the migration (often via a stream processor that translates v1 → v2), move consumers over, then retire the old topic. Do not set the mode to NONE on a live subject.</p>', lvl: 'core' },
    { q: 'How do you register schemas in CI instead of at runtime?', a: '<p>Use the schema-registry Maven/Gradle plugin (<code>test-compatibility</code> then <code>register</code>) or the REST API (<code>POST /compatibility/subjects/{subject}/versions/latest</code>). Set <code>auto.register.schemas=false</code> and <code>use.latest.version=true</code> in producers so a build cannot register on the fly.</p>', lvl: 'deep' },
    { q: 'What happens if the registry is down?', a: '<p>Serializers and deserializers cache schemas by id, so running clients keep working for known schemas. New producers that must register/look up, or consumers meeting a never-seen id, fail. Run it highly available; schemas are stored in a compacted Kafka topic (<code>_schemas</code>).</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Spring Boot producer/consumer with Avro', lang: 'yaml', code: `spring:
  kafka:
    producer:
      key-serializer: org.apache.kafka.common.serialization.StringSerializer
      value-serializer: io.confluent.kafka.serializers.KafkaAvroSerializer
    consumer:
      value-deserializer: io.confluent.kafka.serializers.KafkaAvroDeserializer
    properties:
      schema.registry.url: http://schema-registry:8081
      auto.register.schemas: false          # register from CI only
      use.latest.version: true
      specific.avro.reader: true            # generated classes, not GenericRecord
      value.subject.name.strategy: io.confluent.kafka.serializers.subject.TopicNameStrategy` },
    { title: 'Evolving an Avro schema safely', lang: 'js', code: `{
  "type": "record", "name": "OrderPlaced", "namespace": "shop.events",
  "fields": [
    {"name": "orderId", "type": "string"},
    {"name": "qty",     "type": "int"},
    {"name": "currency", "type": "string", "default": "EUR"},           // v2: added with default
    {"name": "coupon",   "type": ["null", "string"], "default": null}   // v3: optional
  ]
}`, note: 'Both additions are FULL-compatible: any deploy order works.' },
    { title: 'Registry REST: check, register, set mode', lang: 'bash', code: `SR=http://schema-registry:8081
# test a candidate against the latest version
curl -s -X POST -H 'Content-Type: application/vnd.schemaregistry.v1+json' \\
  --data @order-v3.json $SR/compatibility/subjects/orders-value/versions/latest
# {"is_compatible":true}

# make the subject check all history
curl -s -X PUT -H 'Content-Type: application/vnd.schemaregistry.v1+json' \\
  --data '{"compatibility":"FULL_TRANSITIVE"}' $SR/config/orders-value

curl -s $SR/subjects/orders-value/versions          # [1,2,3]
curl -s $SR/schemas/ids/300                          # fetch by id` },
    { title: 'Java: reading the id from raw bytes', lang: 'java', code: `static int schemaId(byte[] value) {
  ByteBuffer buf = ByteBuffer.wrap(value);
  if (buf.get() != 0) throw new SerializationException("Unknown magic byte");
  return buf.getInt();               // 4-byte big-endian schema id
}` }
  ]
});
