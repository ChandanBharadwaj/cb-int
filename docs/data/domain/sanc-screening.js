IA.register({
  track: 'domain',
  slug: 'sanc-screening',
  title: 'The screening pipeline',
  tagline: 'Screening compares the names, places, vessels and goods in your business data with sanctions lists and stops anything that might match. The hard part is that <b>names are not keys</b>: the same person is spelled ten ways, so matching must be fuzzy, and fuzzy matching produces mostly false alarms that people must clear.',
  tldr: {
    problem: 'A list says “MUHAMMAD AL-TARZOUKI”. Your booking says “Mohamed Altarzouki Trading LLC”. Exact comparison misses it and you carry cargo for a sanctioned party. Loose comparison flags every Mohamed and the operation stops under thousands of alerts.',
    model: 'A pipeline: <b>ingest lists</b> (versioned) → <b>normalise</b> both sides → <b>generate candidates</b> cheaply (index) → <b>score</b> each candidate with fuzzy and phonetic measures → <b>adjust</b> with secondary data (date of birth, country, identifiers) → compare with a <b>threshold</b> → above it, create an <b>alert</b> and hold the transaction → a person decides. Every step is deterministic and recorded.',
    hook: 'Recall first, then precision. A miss (false negative) is a violation; a false alarm (false positive) is a cost. You tune to push cost down <b>without</b> giving up recall, and you prove it with tests.',
    facts: [
      { v: '0.9611', l: 'Jaro-Winkler similarity of MARTHA and MARHTA, the standard textbook check for an implementation (Jaro alone is 0.9444)' },
      { v: '4 chars', l: 'maximum common prefix that Jaro-Winkler rewards, with the standard scaling factor 0.1' },
      { v: '3', l: 'moments to screen: at onboarding, at every transaction or booking, and again for the whole base whenever a list changes' }
    ]
  },
  intro: {
    what: 'A screening system answers one question many times a second: “does this name, or this ship, port, country or cargo, look like something on a sanctions list?” If the answer is “possibly”, the booking or payment is put on hold and a person looks at it. The system never decides that someone <b>is</b> sanctioned. It decides that a record is <b>close enough to need a human</b>. What happens next is in <a href="sanc-case-management.html">Alerts, cases &amp; audit</a>.',
    analogy: { icon: '🛂', title: 'Border officer with a photo book', text: 'The officer compares each traveller with a book of wanted faces. No traveller looks exactly like the photo: glasses, beard, age. So the officer stops everyone who looks similar enough and checks the passport number and date of birth. Stopping too few lets a wanted person through. Stopping too many makes the queue leave the building.' },
    steps: [
      { t: 'Load the lists', d: 'Download from official sources (OFAC, EU, UK, UN) or a commercial aggregator that merges and enriches them. Store each file as an immutable <b>version</b> with a hash and timestamps. Compute the <b>delta</b>: entries added, changed, removed.' },
      { t: 'Clean both sides the same way', d: '<b>Normalise</b>: upper-case, strip accents and punctuation, transliterate other scripts to Latin, remove legal-form words such as LTD, LLC, GMBH. Apply the identical function to list entries and to your data.', code: `"Société ZORVANEK-Shipping Co., Ltd."  ->  "SOCIETE ZORVANEK SHIPPING"`, lang: 'text' },
      { t: 'Find candidates fast', d: 'You cannot score one name against every entry of every list for every transaction. An index (n-grams, phonetic keys, tokens) returns a few dozen plausible entries. This step is called <b>blocking</b> or candidate generation. It must be loose: an entry lost here can never be found later.' },
      { t: 'Score the candidates', d: 'Compare with several measures: edit distance, Jaro-Winkler, token-based comparison that ignores word order, phonetic codes. Combine into one score between 0 and 1.' },
      { t: 'Use the other fields', d: 'Date of birth, nationality, country, registration number, IMO number. A matching identifier raises the score; a clearly different one lowers it. Missing data must not lower it.' },
      { t: 'Decide and record', d: 'Score at or above the threshold: create an alert and hold. Below: pass. In both cases store the input, the list version, the score and the rule that fired.' }
    ],
    widget: 'sanc-screening-intro',
    terms: [
      ['false positive', 'An alert on a record that turns out not to be the listed party. Costs analyst time and delays the customer.'],
      ['false negative', 'A real listed party that produced no alert. The error that causes a violation.'],
      ['recall / precision', 'Recall: share of real matches that were alerted. Precision: share of alerts that were real matches.'],
      ['threshold', 'The score at or above which an alert is created.'],
      ['alias / AKA', 'Another name for the same listed party. A “weak alias” is a common or vague one that authorities flag as low quality.'],
      ['transliteration', 'Writing a name from one script (Cyrillic, Arabic, Chinese) in another (Latin). There is no single correct result.'],
      ['good-guy list', 'Stored decisions that a specific customer is not a specific list entry, used to suppress the same false alert next time. Also called whitelist or suppression rule.'],
      ['delta screening', 'Re-screening only what changed: new or changed list entries against all customers, or changed customers against the full list.']
    ]
  },
  visual: {
    title: 'Fuzzy matching against a watchlist',
    caption: 'All names here are invented. Type a name or click a test name, then move the threshold. Bars show the score of your input against each list entry. The test set below shows what the same threshold does to twelve names whose truth is known: real matches caught, real matches missed, and innocent names stopped.'
  },
  gotchas: [
    { trap: 'Exact or case-insensitive matching', why: 'Lists hold one or a few spellings. Real data has typos, different transliterations (Mohammed, Muhammad, Mohamed), swapped word order (“ZORVANEK, Mikhail”), missing middle names and glued words (“Altarzouki” for “al-Tarzouki”). Exact matching finds almost none of these.', fix: 'Normalise, then use fuzzy measures. Keep exact matching only as a fast path and for identifiers such as IMO numbers, registration numbers and BIC codes.' },
    { trap: 'One algorithm, one score', why: 'Edit distance punishes word-order changes: “MIKHAIL ZORVANEK” vs “ZORVANEK MIKHAIL” is far apart by Levenshtein but the same name. Jaro-Winkler is good on short person names and weak on long company names. Phonetic codes such as Soundex were built for English surnames and collapse too much.', fix: 'Combine: token-sorted and token-set comparison for word order and extra words, Jaro-Winkler per token, phonetic keys mainly for candidate generation. Use different profiles for individuals, companies and vessels.' },
    { trap: 'Tuning the threshold on alert volume alone', why: 'Raising the threshold from 0.85 to 0.92 can cut alerts by half. It also silently drops real matches that scored 0.88. Nobody notices a missing alert.', fix: 'Keep a labelled test set of known true matches and their variants. A threshold change ships only if recall on that set is unchanged, with the results signed off and stored. See below-the-line testing in <a href="sanc-case-management.html">Alerts, cases &amp; audit</a>.' },
    { trap: 'Treating missing secondary data as a mismatch', why: 'The list entry has a date of birth, your customer record has none. Lowering the score because “dates differ” hides a real match. Only a present and clearly different value is evidence against.', fix: 'Three states per attribute: match (raise), conflict (lower), unknown (no change). Never auto-clear on a year-only or approximate date of birth.' },
    { trap: 'Good-guy rules that live forever', why: 'A whitelist entry says “customer C is not list entry E”. If the customer’s name, address or owner changes, or the list entry gains a new alias or address, the old decision may no longer hold. A permanent rule becomes a hole.', fix: 'Bind the rule to the exact customer data hash and list entry version. Invalidate it when either changes, and give it an expiry date that forces a periodic re-review.' },
    { trap: 'Screening only at onboarding', why: 'A customer who was clean in January can be designated in June. Lists change several times a week and take effect immediately.', fix: 'On every list delta, screen the new and changed entries against the whole customer and open-transaction base within hours. Transactions are screened in real time anyway, against the latest list.' },
    { trap: 'Letting a language model make the decision', why: 'An LLM can produce a different answer for the same input, cannot be replayed against the list version of that day, and cannot be explained to a regulator as a rule. It can also be steered by text inside the data it reads.', fix: 'Keep the hit/no-hit decision in deterministic, versioned code. Use embeddings or LLMs around it: to rank alerts, summarise evidence, draft the analyst’s narrative. A human or a deterministic rule closes the alert. The controls are in <a href="sanc-ai-model-governance.html">AI &amp; model governance</a>.' }
  ],
  scenarios: [
    { title: 'Alert flood after a normalisation change', symptom: 'After a release, daily alerts triple. Most new alerts are short company names matching each other: “ABC Trading” against “XYZ Trading”.', cause: 'The legal-form stop-word list was extended with business words such as TRADING, SHIPPING, INTERNATIONAL. After removal the remaining strings became very short, and short strings score high on small overlaps. The opposite mistake also exists: not removing LTD and LLC makes every limited company look alike.', fix: 'Remove only true legal forms. Down-weight common business words (inverse document frequency weighting) instead of deleting them. Add a minimum-length guard. Run the labelled regression set and compare alert volume on a replay of last week’s traffic before releasing a matching change.' },
    { title: 'Missed match on a transliterated name', symptom: 'An audit finds a consignee that was a listed entity. The booking carried the name in a spelling derived from Cyrillic with “W” and “FF” (“WOLKOFF”), the list has “VOLKOV”. No alert was created.', cause: 'The candidate index used the first letter as blocking key. V and W never met, so the scorer never saw the pair. The threshold was irrelevant.', fix: 'Use blocking keys that survive transliteration: phonetic keys (Double Metaphone), character n-grams, and transliteration equivalence classes (V/W, I/Y, KH/H, OU/U). Measure the recall of the candidate step separately from the scorer.' },
    { title: 'List update arrives but bookings pass on the old list', symptom: 'A designation is published at 16:00. A booking for the new target is confirmed at 18:30 without an alert. The list file was loaded at 02:00 the next night.', cause: 'List ingestion was a nightly batch. Sanctions take effect on publication, not on your batch schedule.', fix: 'Poll sources frequently or subscribe to the aggregator’s push feed. Activate a new version atomically, stamp every screening result with the version, alert on “list older than N hours”, and trigger delta re-screening of open bookings as part of activation.' },
    { title: 'Real-time screening times out at peak', symptom: 'Booking confirmation calls screening synchronously with a 2 second timeout. At peak, timeouts rise and the booking service “temporarily” treats a timeout as a pass.', cause: 'Fail-open on a preventive control. Every timeout is an unscreened transaction.', fix: 'Fail closed: no result means hold, not pass. Make the hold cheap by decoupling: accept the booking in a <code>PENDING_SCREENING</code> state, screen asynchronously with retries and an idempotency key, and release on the result. Size the candidate index for peak and cache nothing that depends on the list version without the version in the key.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Levenshtein edit distance and a similarity in percent (rounded) for three pairs. What is printed?', code: `public class Main {
    static int levenshtein(String s, String t) {
        int[] prev = new int[t.length() + 1], cur = new int[t.length() + 1];
        for (int j = 0; j <= t.length(); j++) prev[j] = j;
        for (int i = 1; i <= s.length(); i++) {
            cur[0] = i;
            for (int j = 1; j <= t.length(); j++) {
                int cost = s.charAt(i - 1) == t.charAt(j - 1) ? 0 : 1;
                cur[j] = Math.min(Math.min(cur[j - 1] + 1, prev[j] + 1), prev[j - 1] + cost);
            }
            int[] tmp = prev; prev = cur; cur = tmp;
        }
        return prev[t.length()];
    }

    public static void main(String[] a) {
        String[][] pairs = { { "MOHAMMED", "MUHAMMAD" }, { "VOLKOV", "WOLKOW" }, { "KITTEN", "SITTING" } };
        for (String[] p : pairs) {
            int d = levenshtein(p[0], p[1]);
            int max = Math.max(p[0].length(), p[1].length());
            System.out.println(d + " " + Math.round(100.0 * (max - d) / max));
        }
    }
}`, options: ['2 75\n2 67\n3 57', '2 75\n2 67\n2 71', '3 63\n2 67\n3 57', '2 80\n4 33\n3 57'], answer: 0, run: true, expect: '2 75\n2 67\n3 57', explain: 'MOHAMMED → MUHAMMAD: O→U and E→A, 2 edits over 8 characters, (8−2)/8 = 75%. VOLKOV → WOLKOW: V→W twice, 2 edits over 6, 67%. KITTEN → SITTING is the classic 3 (two substitutions and one insertion) over 7, 57%. Two real transliteration variants score only 67–75%, which is why edit distance alone is not enough.' },
    { kind: 'predict', q: 'A correct Jaro and Jaro-Winkler implementation. What does it print?', code: `public class Main {
    static double jaro(String s, String t) {
        if (s.equals(t)) return 1.0;
        int window = Math.max(0, Math.max(s.length(), t.length()) / 2 - 1);
        boolean[] sm = new boolean[s.length()], tm = new boolean[t.length()];
        int m = 0;
        for (int i = 0; i < s.length(); i++) {
            int lo = Math.max(0, i - window), hi = Math.min(t.length() - 1, i + window);
            for (int j = lo; j <= hi; j++) {
                if (tm[j] || s.charAt(i) != t.charAt(j)) continue;
                sm[i] = tm[j] = true; m++; break;
            }
        }
        if (m == 0) return 0.0;
        int k = 0, half = 0;                      // count matched chars that are out of order
        for (int i = 0; i < s.length(); i++) {
            if (!sm[i]) continue;
            while (!tm[k]) k++;
            if (s.charAt(i) != t.charAt(k)) half++;
            k++;
        }
        double tr = half / 2.0;
        return (m / (double) s.length() + m / (double) t.length() + (m - tr) / m) / 3.0;
    }

    static double jaroWinkler(String s, String t) {
        double j = jaro(s, t);
        int prefix = 0;
        while (prefix < Math.min(4, Math.min(s.length(), t.length())) && s.charAt(prefix) == t.charAt(prefix)) prefix++;
        return j + prefix * 0.1 * (1 - j);
    }

    public static void main(String[] a) {
        System.out.printf("%.4f %.4f%n", jaro("MARTHA", "MARHTA"), jaroWinkler("MARTHA", "MARHTA"));
        System.out.printf("%.4f %.4f%n", jaro("DWAYNE", "DUANE"), jaroWinkler("DWAYNE", "DUANE"));
    }
}`, options: ['0.9444 0.9611\n0.8222 0.8400', '0.9444 0.9444\n0.8222 0.8222', '0.9611 0.9444\n0.8400 0.8222', '1.0000 1.0000\n0.8222 0.8400'], answer: 0, run: true, expect: '0.9444 0.9611\n0.8222 0.8400', explain: 'MARTHA/MARHTA: 6 matching characters, one transposition (T and H swapped): (6/6 + 6/6 + 5/6)/3 = 0.9444. Common prefix MAR = 3, so JW = 0.9444 + 3 × 0.1 × (1 − 0.9444) = 0.9611. DWAYNE/DUANE: 4 matches, no transposition: (4/6 + 4/5 + 1)/3 = 0.8222; prefix D = 1 gives 0.8400. Winkler only ever raises the score, and only for a shared prefix of up to 4 characters.' },
    { kind: 'predict', q: 'A normalisation key: upper-case, strip punctuation, drop legal forms, sort tokens. What is printed?', code: `import java.util.*;
import java.util.stream.*;

public class Main {
    static final Set<String> STOP = Set.of("LTD", "LIMITED", "LLC", "CO", "COMPANY", "THE");

    static String key(String raw) {
        return Arrays.stream(raw.toUpperCase().replaceAll("[^A-Z0-9 ]", " ").trim().split("\\\\s+"))
            .filter(t -> !STOP.contains(t))
            .sorted()
            .collect(Collectors.joining(" "));
    }

    public static void main(String[] a) {
        String listed = key("Zorvanek Shipping Co., Ltd.");
        System.out.println(listed);
        System.out.println(listed.equals(key("THE SHIPPING COMPANY ZORVANEK LIMITED")));
        System.out.println(listed.equals(key("Zorvanek-Shipping LLC")));
        System.out.println(listed.equals(key("Zorvaneck Shipping Ltd")));
    }
}`, options: ['SHIPPING ZORVANEK\ntrue\ntrue\nfalse', 'ZORVANEK SHIPPING\ntrue\ntrue\ntrue', 'SHIPPING ZORVANEK\ntrue\nfalse\nfalse', 'SHIPPING ZORVANEK\nfalse\ntrue\nfalse'], answer: 0, run: true, expect: 'SHIPPING ZORVANEK\ntrue\ntrue\nfalse', explain: 'Sorting removes word-order differences and the stop-word filter removes CO, LTD, THE, COMPANY, LIMITED, LLC. The hyphen becomes a space. The last name has a typo (“Zorvaneck”), so an exact key comparison fails. Normalisation fixes format differences; you still need fuzzy scoring for spelling differences.' },
    { kind: 'concept', q: 'A team raises the match threshold from 0.85 to 0.93 and reports “alerts down 60%, no customer complaints”. What is the most important missing evidence?', options: ['The new average latency', 'Proof that known true matches and their name variants still alert at 0.93', 'The number of analysts saved', 'The number of list entries'], answer: 1, explain: 'Fewer alerts and happy customers are what a broken screening system also looks like. The change must be tested against labelled true matches (recall) and by sampling records just below the new threshold.' },
    { kind: 'concept', q: 'The list entry has date of birth 1971-03-04. Your customer with a 0.91 name score has no date of birth on file. What should the score adjustment be?', options: ['Lower the score: the dates do not match', 'No change: unknown is not a conflict; the alert goes to review', 'Auto-clear the alert', 'Raise the score to 1.0'], answer: 1, explain: 'Only a present, reliable and clearly different value counts against a match. Missing data is neutral. The analyst may ask for the date of birth to resolve it.' },
    { kind: 'concept', q: 'Why is candidate generation (blocking) the most dangerous place for a bug?', options: ['It is the slowest step', 'A pair it never produces is never scored, so it creates silent false negatives regardless of the threshold', 'It produces too many alerts', 'It changes the list'], answer: 1, explain: 'The scorer and threshold only see what the index returns. Recall of the whole pipeline is capped by recall of the candidate step, so test it separately with transliteration and word-order variants.' },
    { kind: 'concept', q: 'Which is the best use of a large language model in a screening pipeline?', options: ['Deciding whether to release a held payment', 'Replacing the fuzzy matcher', 'Summarising the evidence of an alert for the analyst and drafting the disposition note, with the analyst deciding', 'Deciding which list entries to load'], answer: 2, explain: 'Assistance around the decision is useful and low-risk. The decision itself must be reproducible, explainable and replayable against a list version, which is what deterministic matching and human sign-off give you.' }
  ],
  interview: [
    { q: 'Walk me through a screening pipeline end to end.', a: '<p>Lists are ingested from official sources or an aggregator, stored as immutable versions and indexed. A request arrives with the parties and other fields of a booking or payment. Each field is normalised with the same function used for the list. An index returns candidate list entries. Each candidate is scored with several similarity measures and adjusted with secondary attributes. Scores at or above the threshold become alerts; the business object is held. The response carries a decision id, the list versions and the hits. Analysts work the alerts; their decision releases or stops the object. Separately, each list delta triggers re-screening of the stored base.</p>', lvl: 'core' },
    { q: 'What exactly do you screen in a shipping context and in a payment context?', a: '<p><b>Shipping</b>: shipper, consignee, notify party, freight forwarder, booking party, sometimes the ultimate buyer; countries and ports of load, transshipment and discharge; the vessel (by IMO number), its owner, operator and flag; the cargo description and HS code. See <a href="sanc-shipping-trade.html">Shipping &amp; trade compliance</a>. <b>Payments</b>: ordering and beneficiary customer, their banks, intermediary banks, free-text remittance information, country codes; see <a href="sanc-payments-crypto.html">Payment screening</a> for the message fields and <a href="bank-payments.html">Payments</a> for the rails. In both, free text matters because that is where evaders put the real name.</p>', lvl: 'core' },
    { q: 'Why is name matching hard?', a: '<ul><li>Transliteration: one Arabic, Russian or Chinese name has many Latin spellings.</li><li>Word order and structure: family name first or last, patronymics, “bin”, “al-”, initials.</li><li>Missing or extra parts: middle names, titles, legal forms.</li><li>Typos and OCR errors.</li><li>Common names: thousands of innocent people share a listed name.</li><li>Weak aliases: short nicknames on the list that match everything.</li><li>Companies: generic words (TRADING, SHIPPING) dominate the string.</li></ul>', lvl: 'core' },
    { q: 'Compare Levenshtein, Jaro-Winkler, token-based and phonetic matching.', a: '<p><b>Levenshtein</b>: minimum number of single-character inserts, deletes and substitutions. Simple, good for typos, sensitive to length and word order. <b>Jaro-Winkler</b>: counts matching characters within a window and transpositions, then boosts a shared prefix. Works well for short names. <b>Token set/sort</b>: split into words, compare as sets or after sorting, so order and extra words matter less. <b>N-grams</b>: overlap of character pairs or triples; robust and index-friendly. <b>Phonetic</b> (Soundex, Double Metaphone): encode how a name sounds; coarse, language-biased, best for candidate generation.</p>', fu: 'Which would you use for vessel names, and why is the IMO number better?', lvl: 'core' },
    { q: 'How do you make it scale to millions of customers and thousands of bookings per minute?', a: '<p>Two stages. Stage one is a cheap, high-recall lookup in an inverted index: n-gram and phonetic fields, in Elasticsearch/OpenSearch or Postgres <code>pg_trgm</code>, returning tens of candidates. Stage two runs the expensive scorer only on those. The list is small (tens of thousands of entries with aliases), so it fits in memory per version. For re-screening after a delta, flip the direction: the few changed entries are the queries and the customer index is the target. Partition batch work and make it restartable.</p>', lvl: 'deep' },
    { q: 'How do you choose and defend a threshold?', a: '<p>With data, not by feel. Build a labelled set: known true matches, synthetic variants of list names (transliteration, typos, reorder, truncation) and known false positives. Plot recall and alert volume against the threshold. Choose the highest threshold that keeps the required recall, per entity type and risk segment. Document it, get compliance sign-off, re-test after every list or algorithm change, and sample below the threshold regularly to check that nothing real sits there.</p>', lvl: 'deep' },
    { q: 'How do you reduce false positives safely?', a: '<ul><li>Secondary attributes: date of birth, country, identifiers, entity type (a vessel is not a person).</li><li>Better normalisation and weighting of common tokens.</li><li>Good-guy rules bound to data versions, with expiry.</li><li>Deduplication: one alert per customer and list entry, not one per booking.</li><li>Segment thresholds by risk.</li></ul><p>Each measure is proven against the labelled set before release. Nothing that suppresses alerts is permanent or unowned.</p>', lvl: 'core' },
    { q: 'Real-time versus batch screening: when do you use which?', a: '<p><b>Real-time</b> in the transaction path: booking, payment, release of cargo. It must answer in well under a second for the common no-hit case, and the business flow must be able to wait in a pending state when there is a hit or an outage. <b>Batch</b>: customer base re-screening after list changes, periodic full re-screens, back-testing. Batch must finish before the next change makes it stale, so delta screening is the normal mode and full runs are the safety net.</p>', fu: 'The screening service is down. What does the booking service do?', lvl: 'core' },
    { q: 'What must be stored for each screening decision?', a: '<p>The exact input as received and as normalised, the list version ids, algorithm and configuration version, each candidate with its score and the attributes compared, the threshold, the outcome, timestamps and a correlation id to the business object. For no-hit results too, because the question after an incident is “did we screen it, and against what?” Records are append-only and retained for the regulatory period (10 years under OFAC rules since March 2025).</p>', lvl: 'core' },
    { q: 'Where can embeddings or LLMs help, and where must they not be used?', a: '<p>Help: multilingual name embeddings as an extra candidate source; ranking alerts by likely outcome so analysts see probable true matches first; extracting party names from free-text cargo descriptions or documents; summarising adverse media; drafting the narrative. Not: the final hit/no-hit or release decision, and not as the only candidate source. Reasons: non-determinism, model drift across versions, no replay against the list of that day, prompt injection through transaction text, and the regulator’s expectation of an explainable rule. Any model in the loop needs versioning, monitoring and a deterministic fallback.</p>', lvl: 'deep' },
    { q: 'How do you handle list updates correctly?', a: '<p>Fetch often; verify the file (hash, schema, entry count sanity check so a truncated download does not delete half the list); load as a new version; diff against the previous version; activate atomically; then screen the delta against customers and open transactions, and invalidate good-guy rules that reference changed entries. Removed entries close related open alerts with a reason, but past decisions keep pointing at the old version.</p>', lvl: 'deep' },
    { q: 'How would you test a matching engine?', a: '<p>Unit tests with textbook values (MARTHA/MARHTA = 0.9611). Property tests: symmetry, identity scores 1, score within 0..1. A golden regression set of name pairs with expected hit/no-hit. Synthetic variant generation from the live list to measure recall. Replay of production traffic through old and new versions to compare alert volume (champion/challenger). And a monitor in production for “zero alerts in the last hour”, which is as suspicious as a flood.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Normalise, then score (Java 21)', lang: 'java', code: `import java.text.Normalizer;
import java.util.*;
import java.util.stream.Collectors;

public final class NameMatcher {
    private static final Set<String> LEGAL_FORMS = Set.of("LTD", "LIMITED", "LLC", "INC", "GMBH", "SA", "FZE", "CO");

    /** Same function for list entries and for business data. Versioned: a change re-screens everything. */
    public static List<String> tokens(String raw) {
        String ascii = Normalizer.normalize(raw, Normalizer.Form.NFD).replaceAll("\\\\p{M}", ""); // strip accents
        return Arrays.stream(ascii.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9 ]", " ").trim().split("\\\\s+"))
            .filter(t -> !t.isEmpty() && !LEGAL_FORMS.contains(t))
            .toList();
    }

    public record Score(double value, String method) {}

    /** Best of: whole string, and token-sorted string (word order ignored). */
    public static Score score(String input, String listed) {
        List<String> a = tokens(input), b = tokens(listed);
        if (a.isEmpty() || b.isEmpty()) return new Score(0, "EMPTY");
        double full = JaroWinkler.similarity(String.join(" ", a), String.join(" ", b));
        double sorted = JaroWinkler.similarity(
            a.stream().sorted().collect(Collectors.joining(" ")),
            b.stream().sorted().collect(Collectors.joining(" ")));
        return full >= sorted ? new Score(full, "JW_FULL") : new Score(sorted, "JW_TOKEN_SORT");
    }

    public enum Attr { MATCH, CONFLICT, UNKNOWN }

    /** Secondary attributes: unknown never lowers the score. */
    public static double adjust(double nameScore, Attr dateOfBirth, Attr country) {
        double s = nameScore;
        if (dateOfBirth == Attr.MATCH) s += 0.05;
        if (dateOfBirth == Attr.CONFLICT) s -= 0.10;
        if (country == Attr.CONFLICT) s -= 0.03;
        return Math.max(0, Math.min(1, s));
    }
}`, note: 'The weights are illustrative. In a real system they are configuration, versioned and approved by compliance, and the method name is stored with the hit so the alert can be explained.' },
    { title: 'Candidate generation with trigrams (Postgres)', lang: 'sql', code: `CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE list_name (
  list_version_id bigint NOT NULL,
  source_uid      text   NOT NULL,
  name_type       text   NOT NULL CHECK (name_type IN ('PRIMARY','ALIAS','WEAK_ALIAS')),
  name_norm       text   NOT NULL            -- output of the shared normaliser
);
CREATE INDEX list_name_trgm ON list_name USING gin (name_norm gin_trgm_ops);

-- Stage 1: loose and fast. Lower the limit so recall is high; stage 2 does the real scoring.
SET pg_trgm.similarity_threshold = 0.3;

SELECT source_uid, name_type, name_norm,
       similarity(name_norm, 'MOHAMED ALTARZOUKI') AS trigram_sim
FROM list_name
WHERE list_version_id = 4711
  AND name_norm % 'MOHAMED ALTARZOUKI'       -- uses the GIN index
ORDER BY trigram_sim DESC
LIMIT 50;`, note: 'Trigrams tolerate typos and glued words. Add a phonetic or transliteration-class key as a second candidate source so V/W-style variants are not lost.' },
    { title: 'Screening result as evidence (Postgres)', lang: 'sql', code: `CREATE TABLE screening_request (
  request_id      uuid PRIMARY KEY,           -- idempotency key supplied by the caller
  business_ref    text NOT NULL,              -- booking or payment id
  payload         jsonb NOT NULL,             -- exactly what was received
  payload_norm    jsonb NOT NULL,             -- what was actually compared
  list_versions   bigint[] NOT NULL,
  engine_version  text NOT NULL,              -- matcher code + config version
  threshold       numeric(4,3) NOT NULL,
  outcome         text NOT NULL CHECK (outcome IN ('NO_HIT','HIT')),
  screened_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE screening_hit (
  request_id   uuid NOT NULL REFERENCES screening_request,
  field        text NOT NULL,                 -- 'consignee.name', 'vessel.imo'
  source_uid   text NOT NULL,                 -- list entry
  score        numeric(5,4) NOT NULL,
  method       text NOT NULL,
  suppressed_by bigint,                       -- good-guy rule id, if one applied
  PRIMARY KEY (request_id, field, source_uid)
);

-- A retried call with the same request_id returns the stored result instead of screening twice.
INSERT INTO screening_request (request_id, business_ref, payload, payload_norm, list_versions, engine_version, threshold, outcome)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
ON CONFLICT (request_id) DO NOTHING;`, note: 'No-hit results are stored too. After an incident the first question is whether the item was screened and against which list version.' }
  ]
});
