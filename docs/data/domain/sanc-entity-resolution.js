IA.register({
  track: 'domain',
  slug: 'sanc-entity-resolution',
  title: 'Entity resolution & ownership graphs',
  tagline: 'Before you can ask “is this party sanctioned?” you must know <b>which party it is</b> and <b>who owns it</b>. Entity resolution links the many records that describe one real person, company or ship. The ownership graph links those parties to each other. A sanctions decision needs both, on the date of the deal.',
  tldr: {
    problem: 'One buyer sits in five systems under five spellings. A list update hits one of them. The other four keep trading. Or the opposite: two different companies were merged into one record, and an innocent customer is frozen. Behind the buyer stands a chain of holding companies that no list mentions.',
    model: 'Two layers. <b>Resolution</b>: block, score pairs, cluster, build a <b>golden record</b>, keep a stable id and be able to undo a merge. <b>Graph</b>: owners and stakes with dates and sources. Then run a rule over the graph. The OFAC 50 Percent Rule is a <b>level-by-level test</b>: a stake counts in full if its owner is blocked, and not at all otherwise. It is not a multiplication of percentages.',
    hook: 'Economic interest <b>multiplies</b>. The 50 Percent Rule <b>propagates</b>. 50% of 50% of 50% is 12.5% of the profit, and still 100% blocked.',
    facts: [
      { v: '50% or more', l: 'in aggregate, directly or indirectly: the OFAC 50 Percent Rule. Indirect means through entities that are themselves 50% or more owned by blocked persons' },
      { v: '20 characters', l: 'in an LEI (Legal Entity Identifier, ISO 17442): 18 characters plus 2 check digits using mod 97-10, the same scheme family as the IBAN' },
      { v: 'n(n−1)/2', l: 'pairs to compare without blocking: one million records give 499,999,500,000 pairs. Blocks of 20 records cut that to 9,500,000' }
    ]
  },
  intro: {
    what: '<b>Entity resolution</b> decides which records describe the same real-world party. It is needed because no common key exists: a booking has a typed name, the billing system has a customer number, a data vendor has its own id. An <b>ownership graph</b> stores who holds how much of whom, and who controls whom. Name screening is explained in <a href="sanc-screening.html">The screening pipeline</a>, and the 50% rule itself in <a href="sanc-basics.html">Sanctions basics</a>. This page is about getting the data right underneath them.',
    analogy: { icon: '🧬', title: 'Sorting a box of family photos', text: 'First you put the photos of the same person in one pile, although the haircut and the name on the back differ. That is entity resolution. A wrong pile is worse than a missing photo, so you keep notes about why you grouped them and you can split a pile again. Then you draw the family tree. A question such as “who inherits?” is answered on the tree, not on the photos.' },
    steps: [
      { t: 'Collect records and keep them raw', d: 'Customer master, bookings, invoices, onboarding files, registers, vendor data. Store every source record unchanged with its source and date. Links are added on top. Nothing is overwritten.' },
      { t: 'Normalise and block', d: 'Clean names and addresses. Then <b>block</b>: only compare records that share a cheap key, such as the same registration number, or the same country and phonetic name code. Use several keys so that one bad field does not hide a pair.' },
      { t: 'Score each pair', d: 'Compare field by field. A shared registration number is strong evidence. A shared country is weak. Two different dates of birth are evidence <b>against</b>. Above an upper limit: link. Below a lower limit: do not. Between: a person decides.' },
      { t: 'Cluster', d: 'Pairs become groups. If R1 = R2 and R2 = R3 then all three land in one cluster, even if R1 and R3 look different. This chaining is where false merges come from, so check the cluster as a whole.' },
      { t: 'Build the golden record', d: '<b>Survivorship</b> rules pick the best value per attribute: legal name from the register, address from the most recent verified source, phone from the customer. Keep all other values as aliases, because screening needs them.' },
      { t: 'Attach owners and controllers', d: 'Add edges: owner, entity, percentage, voting rights, board rights, valid from, valid to, source. Owners are parties too, so they go through the same resolution.' },
      { t: 'Run the rule over the graph', d: 'Start from the listed parties. Any entity in which blocked owners together hold 50% or more becomes blocked, and now counts as a blocked owner itself. Repeat until nothing changes.' },
      { t: 'Propagate changes', d: 'A list update, a share sale or a merge of two records changes the answer for parties far away in the graph. Recompute the affected part and re-screen their open business.' }
    ],
    widget: 'sanc-entity-resolution-intro',
    terms: [
      ['entity resolution', 'Deciding which records refer to the same real-world thing. Also called record linkage or matching.'],
      ['blocking (in matching)', 'Limiting comparisons to records that share a key. No relation to blocking property under sanctions law.'],
      ['golden record', 'The one trusted view of a party, assembled from all linked source records.'],
      ['survivorship', 'The rules that decide which source wins for each attribute of the golden record.'],
      ['over-merge / under-merge', 'Two different parties in one cluster, or one party split over several. The first freezes the innocent and hides facts. The second misses the listed.'],
      ['LEI', 'Legal Entity Identifier. A global 20-character code for a legal entity. Public reference data is published by GLEIF.'],
      ['direct / indirect ownership', 'Direct: a stake held in own name. Indirect: held through another entity.'],
      ['economic interest', 'The share of value that reaches an owner through the chain: percentages multiplied along each path and added over paths.'],
      ['control', 'Power to decide without majority ownership: voting agreements, the right to appoint directors, dominant influence.'],
      ['cross-holding', 'Companies that own shares in each other. It makes a cycle in the graph.'],
      ['effective dating', 'Storing from when until when a fact is true, so that you can ask “who owned it on 3 May?”.']
    ]
  },
  visual: {
    title: 'Ownership graph: who is blocked, and who only looks diluted?',
    caption: 'Click a person to add or remove the listing. Move the stakes. Each company shows two numbers: the <b>OFAC aggregate</b> (stakes held by blocked owners, counted in full) and the <b>economic interest</b> of all listed persons (multiplied through the chain). Start with the two chains and find out why one is blocked at 12.5% and the other is free at 49%.'
  },
  gotchas: [
    { trap: 'Multiplying percentages to apply the 50 Percent Rule', why: 'A listed person owns 50% of A, A owns 50% of B, B owns 50% of C. Multiplying gives 12.5% for C and the wrong answer “not blocked”. OFAC’s test looks at each level: A is 50% owned, so A is blocked. A holds 50% of B, so B is blocked. B holds 50% of C, so C is blocked.', fix: 'Propagate status, not percentages. A stake held by a blocked entity counts with its full nominal percentage. Compute economic interest separately, for beneficial-ownership and reporting purposes.' },
    { trap: 'Assuming the mistake only goes one way', why: 'A listed person owns 49% of D and D owns 100% of E. Economic interest in E is 49%, close to the line. But D is not blocked, so its stake counts as <b>zero</b> and E is not blocked under this rule. A 26% stake through a blocked company can matter more than a 49% stake through a free one.', fix: 'Compute it, and treat near misses as risk. OFAC urges caution with entities in which blocked persons hold significant minority stakes or that they may control. Send them to review rather than to auto-release.' },
    { trap: 'One transitive link merges two companies', why: 'Clustering is transitive. A shared agent address or a shared phone number of a company-formation firm can chain hundreds of unrelated shells into one “party”. Then a hit on one freezes all, or worse, the clean details of one help to clear the other.', fix: 'Cap the evidence value of attributes shared by many records. After clustering, check consistency: two different registration numbers in the same country, or two dates of birth, must split the cluster or send it to a person. Watch the size of the largest clusters.' },
    { trap: 'Merging records destructively', why: 'If the merge overwrites the source rows and deletes the losing id, a wrong merge cannot be undone. Bookings, alerts and good-guy rules that pointed to the lost id are now attached to the wrong party.', fix: 'Links are data. Keep source records, keep a merge event with the evidence, and let old ids redirect to the surviving id. Test <b>unmerge</b> as a normal operation, including what happens to the alerts decided while the records were together.' },
    { trap: 'Using the cluster number as the party id', why: 'Re-running the clustering renumbers everything. The case file from last year now points at another company.', fix: 'Mint a <b>stable party id</b> once and never reuse it. Clusters map to stable ids. When clusters merge, the older id survives by rule. When they split, the id stays with the part that holds the strongest identifier.' },
    { trap: 'Believing that parent data equals ownership data', why: 'LEI “who owns whom” data reports the direct and ultimate parent that <b>consolidates</b> the entity in its accounts. That is an accounting relation. It has no percentage, and an owner of exactly 50% or a group of three listed minority owners does not appear.', fix: 'Use LEI for identity and for hints. Take percentages from registers, annual reports, customer declarations and specialised ownership data, and store the source on each edge.' },
    { trap: 'Ignoring what you do not know', why: 'If the known stakes add up to 62%, then 38% has no known owner. A rule engine that treats “unknown” as “clean” reports a false green. Access to beneficial-ownership registers also differs by country and has been narrowed in places, for example in the EU after a 2022 court judgment.', fix: 'Return three states: blocked, not blocked, <b>cannot tell</b>. If known blocked stakes plus the unknown part reach 50%, the answer is “cannot tell” and a person asks the customer.' },
    { trap: 'Losing history when ownership changes', why: 'The regulator asks about a shipment in March. Your graph only knows today. In a rushed share sale just before or after a designation, the dates decide the case.', fix: 'Store valid time on every edge and also the time when you learned it. Ask “what was true on that date” and “what did we know on that date” as two separate queries.' }
  ],
  scenarios: [
    { title: 'The customer that existed four times', symptom: 'A trading house is designated. Screening blocks customer 1007. Two days later a shipment leaves for customer 4410, which is the same company under its trading name.', cause: 'Under-merge. The second record had no registration number and a different address, so no blocking key put it next to the first one. Candidate generation never compared them.', fix: 'Add blocking keys (phone, e-mail domain, phonetic name plus city, bank account). Run a full resolution pass over the base. Screen at the level of the resolved party and fan the hold out to every linked record and its open bookings.' },
    { title: 'Two innocent companies frozen together', symptom: 'After a data-quality project, 38 customers in one free zone go on hold within a minute. All share one listed “party”.', cause: 'Over-merge. All 38 used the same registered-agent address and the same agent phone number. Pair scores of 0.81 were enough at a link limit of 0.80, and transitivity joined the rest.', fix: 'Release through the case workflow with evidence, then unmerge: rebuild clusters from the raw records with the agent address marked as non-distinguishing. Add a consistency check that refuses to auto-link records with different registration numbers, and an alarm on cluster size.' },
    { title: 'Blocked through a chain nobody computed', symptom: 'A bank stops a payment and says the beneficiary is blocked. Your system shows 30% listed ownership.', cause: 'The engine multiplied: 50% of 40% = 20%, plus 10% held directly, gives 30%. But the listed person owns 50% of the holding, so the holding is blocked and its 40% counts in full. 40 + 10 = 50%, which is “50 percent or more”. This is the same shape as an example in OFAC’s own FAQ on the rule.', fix: 'Replace multiplication by the fixed-point rule. Re-run it on the whole base for the last years and assess past dealings with legal. Add the published example as a regression test.' },
    { title: 'Share sale on the day of the listing', symptom: 'A listed person’s stake drops from 60% to 45% one day after designation. Sales asks to reopen the account.', cause: 'The register shows a transfer to a relative on that date. The arithmetic says 45%. The facts suggest a sham transfer, and property that was blocked at the time of the designation does not become free because the percentage changes later.', fix: 'This is a legal decision. The system shows both dates, the parties, their relation and the source, keeps the hold, and does not auto-release on a falling percentage.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Five records, five scored pairs. In truth R1 to R3 are one company and R4, R5 are another. What does the clustering print at a threshold of 0.80 and at 0.85?', code: `import java.util.*;

public class Main {
    record Pair(int a, int b, double score) {}
    static int[] parent;
    static int find(int x) { while (parent[x] != x) x = parent[x]; return x; }

    static Collection<List<String>> cluster(String[] name, List<Pair> pairs, double threshold) {
        parent = new int[name.length];
        for (int i = 0; i < parent.length; i++) parent[i] = i;
        for (Pair p : pairs) if (p.score() >= threshold) parent[find(p.b())] = find(p.a());
        Map<Integer, List<String>> out = new TreeMap<>();
        for (int i = 0; i < name.length; i++) out.computeIfAbsent(find(i), k -> new ArrayList<>()).add(name[i]);
        return out.values();
    }

    public static void main(String[] a) {
        // R1..R3 are one company, R4 and R5 are another
        String[] name = {"R1", "R2", "R3", "R4", "R5"};
        List<Pair> pairs = List.of(new Pair(0, 1, 0.95), new Pair(1, 2, 0.88),
            new Pair(2, 3, 0.81), new Pair(3, 4, 0.93), new Pair(0, 3, 0.12));
        System.out.println(cluster(name, pairs, 0.80) + " then " + cluster(name, pairs, 0.85));
    }
}`, options: ['[[R1, R2, R3], [R4, R5]] then [[R1, R2, R3], [R4, R5]]', '[[R1, R2, R3, R4, R5]] then [[R1, R2, R3], [R4, R5]]', '[[R1, R2, R3], [R4, R5]] then [[R1, R2], [R3], [R4, R5]]', '[[R1, R2, R3, R4, R5]] then [[R1, R2, R3, R4, R5]]'], answer: 1, run: true, expect: '[[R1, R2, R3, R4, R5]] then [[R1, R2, R3], [R4, R5]]', explain: 'At 0.80 the single weak pair R3–R4 (0.81) joins two correct clusters into one. The pair R1–R4 scored only 0.12, which is loud evidence against, but simple transitive clustering never looks at it. A cluster-level check should.' },
    { kind: 'predict', q: 'The same graph, two questions: economic interest and the OFAC test. What is printed for C (chain of 50% stakes) and E (49% then 100%)?', code: `import java.math.BigDecimal;
import java.util.*;

public class Main {
    record Stake(String owner, String entity, int pct) {}

    public static void main(String[] a) {
        List<Stake> s = List.of(
            new Stake("LISTED", "A", 50), new Stake("A", "B", 50), new Stake("B", "C", 50),
            new Stake("LISTED", "D", 49), new Stake("D", "E", 100));
        // 1. economic interest: multiply along the path
        Map<String, BigDecimal> econ = new TreeMap<>(Map.of("LISTED", BigDecimal.ONE));
        for (Stake x : s)                                   // list is ordered top-down
            econ.merge(x.entity(), econ.get(x.owner()).multiply(BigDecimal.valueOf(x.pct(), 2)), BigDecimal::add);
        // 2. OFAC 50 Percent Rule: a stake counts in full if its owner is blocked, otherwise not at all
        Set<String> blocked = new HashSet<>(Set.of("LISTED"));
        for (Stake x : s) if (blocked.contains(x.owner()) && x.pct() >= 50) blocked.add(x.entity());
        StringJoiner out = new StringJoiner(", ");
        for (String e : List.of("C", "E"))
            out.add(e + "=" + econ.get(e).movePointRight(2).stripTrailingZeros().toPlainString()
                + "% " + (blocked.contains(e) ? "blocked" : "free"));
        System.out.println(out);
    }
}`, options: ['C=12.5% free, E=49% free', 'C=12.5% blocked, E=49% free', 'C=50% blocked, E=49% blocked', 'C=12.5% blocked, E=49% blocked'], answer: 1, run: true, expect: 'C=12.5% blocked, E=49% free', explain: 'C carries little economic interest but every level meets the 50% test, so status travels all the way down. E carries almost half the value, but the chain breaks at D (49%), so nothing passes on. This pair is the best single test case for an ownership engine.' },
    { kind: 'predict', q: 'An LEI ends with two check digits (mod 97-10). The program builds one for a made-up code, then swaps two letters. What is printed?', code: `import java.math.BigInteger;

public class Main {
    static BigInteger digits(String s) {                     // A=10 ... Z=35, digits stay
        StringBuilder sb = new StringBuilder();
        for (char c : s.toCharArray()) sb.append(Character.getNumericValue(c));
        return new BigInteger(sb.toString());
    }
    static String withCheck(String base18) {                 // ISO 17442 uses ISO 7064 mod 97-10
        int check = 98 - digits(base18 + "00").mod(BigInteger.valueOf(97)).intValue();
        return base18 + String.format("%02d", check);
    }
    static boolean valid(String lei) {
        return lei.matches("[A-Z0-9]{18}[0-9]{2}") && digits(lei).mod(BigInteger.valueOf(97)).intValue() == 1;
    }
    public static void main(String[] a) {
        String lei = withCheck("0000DEMO0BLUEHERON");
        String swapped = lei.replace("BLUE", "BULE");        // typing error: two letters swapped
        System.out.println(lei.length() + " " + valid(lei) + " " + valid(swapped));
    }
}`, options: ['20 true true', '18 true false', '20 true false', '20 false false'], answer: 2, run: true, expect: '20 true false', explain: '18 characters plus 2 check digits make 20. The check catches the swapped letters. Validate identifiers at entry: a wrong LEI that passes into matching is worse than none, because identifiers carry the strongest weight.' },
    { kind: 'concept', q: 'You link two records with scores: name agrees (+6.5), date of birth agrees (+13.2), country disagrees (−2.8). Which statement fits this way of scoring?', options: ['Any disagreement must block the link', 'Each field adds evidence for or against. A rare agreement such as a date of birth weighs much more than a common one, and the total 16.9 is compared with two limits', 'All fields should have the same weight for fairness', 'Only the name should count, because sanctions lists contain names'], answer: 1, explain: 'This is probabilistic linkage (Fellegi and Sunter). The weight is log2(m/u): m is how often the field agrees for true pairs, u how often by chance. For the name m = 0.9 and u = 0.01 gives log2(90) = 6.5. For the date of birth 0.95 / 0.0001 gives 13.2.' },
    { kind: 'concept', q: 'A Ltd owns 60% of B Ltd. B Ltd owns 60% of A Ltd. A listed person owns 10% of A Ltd. Is A Ltd blocked under the 50 Percent Rule?', options: ['Yes, because the loop adds up to more than 100%', 'No. Start from the listed parties: only 10% of A is held by a blocked owner, so nothing starts to spread', 'Yes, because B is blocked by A', 'It cannot be computed because of the cycle'], answer: 1, explain: 'The rule needs a starting point outside the loop. Growing the blocked set from the listed parties gives the correct smallest solution and always ends. An engine that starts by assuming “A blocked” would confirm itself. A person should still look at such a structure.' },
    { kind: 'concept', q: 'A and B are merged by mistake. While merged, an analyst closed an alert as a false positive using B’s registration number. After the unmerge, what happens to the decision?', options: ['It stays valid for both', 'It is reopened for A, because the evidence belonged to B', 'It is deleted from the audit log', 'Nothing, because alerts are not linked to parties'], answer: 1, explain: 'A decision is only as good as the identity behind it. An unmerge must reopen the decisions and good-guy rules that used evidence from the other party. The old decision stays in the audit trail with a note.' },
    { kind: 'concept', q: 'Known stakes in a buyer: a listed person 35%, a pension fund 40%. Nothing is known about the remaining 25%. What should the engine return?', options: ['Not blocked: 35% is below 50%', 'Blocked: assume the worst', 'Cannot tell: 35% + 25% unknown = 60%, so the unknown part could change the answer', 'Not blocked, because the pension fund is the largest owner'], answer: 2, explain: 'The honest answer is a range: listed ownership is between 35% and 60%. Because the range crosses 50%, a person must obtain the missing owners. If the listed stake were 20% with 25% unknown, the range would end at 45% and the answer would be “not blocked under this rule”.' }
  ],
  interview: [
    { q: 'What is entity resolution and why does compliance need it?', a: '<p>It decides which records describe the same real party. Compliance needs it in both directions. Without it a hit on one record does not stop the other records of the same party. With a bad version, facts of different parties are mixed and the wrong one is stopped or cleared. It also gives volume control: one alert per party instead of one per record.</p>', lvl: 'core' },
    { q: 'Walk me through the pipeline from raw records to a golden record.', a: '<p>Ingest and keep the raw records. Normalise names, addresses and identifiers. Generate candidate pairs with several blocking keys. Score each pair on many attributes and classify it: link, review or no link. Cluster the links, check each cluster for contradictions, and map it to a stable party id. Apply survivorship per attribute to build the golden record, and keep every other value as an alias. Write each merge and split as an event with its evidence.</p>', fu: 'Which metric would you report? Pairwise precision and recall on a labelled sample, plus the size of the largest clusters and the share of records with a strong identifier.', lvl: 'core' },
    { q: 'How does it differ from sanctions name screening?', a: '<p>Both compare records with fuzzy measures. Screening compares your party with a <b>list entry</b> and must not miss: high recall, a person clears the rest. Resolution compares your records <b>with each other</b> and a false link does damage, so automatic links need high precision and the doubtful middle goes to review. Do not reuse one threshold for both.</p>', lvl: 'core' },
    { q: 'Over-merge or under-merge: which is worse?', a: '<p>It depends on the use. For sanctions, an under-merge can miss a prohibited party. An over-merge can freeze an innocent one, and it can also hide a listed one, because an analyst clears the merged record with details of the clean company. My approach: link automatically only on strong evidence, show “possibly the same as” links to screening and to analysts, and make unmerge cheap.</p>', lvl: 'deep' },
    { q: 'Explain how the OFAC 50 Percent Rule works through a chain.', a: '<p>An entity is blocked if blocked persons together own 50% or more of it, directly or indirectly. Indirectly means through entities that are themselves 50% or more owned by blocked persons. So go level by level. Entity A is 50% owned by a listed person: blocked. Everything A holds now counts in full. If the chain passes through an entity below 50%, its holdings count as zero. Percentages are never multiplied.</p><p>Example: X owns 50% of A and 10% of B; A owns 40% of B. A is blocked, so B has 40 + 10 = 50% and is blocked. By multiplication you would get 30% and the wrong answer.</p>', fu: 'And where do you need multiplication? For beneficial ownership in KYC and for economic exposure. See <a href="sanc-kyc-aml.html">KYC, AML &amp; due diligence</a>.', lvl: 'core' },
    { q: 'How do the EU and the UK differ from the US here?', a: '<p>Both also look at <b>control</b>, which the US rule does not. On the percentage: the EU Council’s Best Practices have said <b>50% or more</b> since July 2024 (before that, more than 50%, which much older material still quotes) and add the holdings of several listed persons together. The UK test is <b>more than 50%</b>, and UK guidance generally does not add up different designated persons unless there is a joint arrangement. The UK asked for evidence on changing this in 2026. So the engine takes operator, limit, aggregation and control as data per regime and date.</p>', lvl: 'deep' },
    { q: 'How do you handle cycles?', a: '<p>For the 50% rule, use a fixed-point loop: start with the listed set, add entities, stop when a round adds nobody. The set only grows, so it ends, cycle or not. For economic interest, walking paths with a visited check terminates but understates cross-holdings. The exact value is the solution of a small system of linear equations, x = direct + W·x, solved by iteration. Report cycles to an analyst in any case, since they are a known way to hide control.</p>', lvl: 'deep' },
    { q: 'Postgres or a graph database?', a: '<p>Ownership graphs per customer are small and shallow. Postgres with an edge table and recursive CTEs handles them, in the same transaction as the business data. One limit: Postgres does not allow aggregates in the recursive term, so “sum of stakes of all blocked owners, then continue” needs a loop in PL/pgSQL or in the service. A graph database pays off for exploration: variable-length paths, “how are these two parties connected?”, shared addresses and directors, and visual investigation over many millions of edges. A common split is Postgres as the system of record and a graph projection for investigators.</p>', lvl: 'deep' },
    { q: 'A list update arrives at 14:00. What happens in your graph?', a: '<p>Resolve the new entry to known parties. Mark them as listed from that time. Recompute only the part of the graph that can be reached downwards from them. Compare the blocked set before and after. For each newly blocked party, emit an event with the reason chain. Consumers hold open bookings and payments and create one case per party. Unchanged parties cause nothing. The same path runs for ownership changes and for merges, because all three change the answer.</p>', fu: 'How do you know it worked? A nightly full recomputation must give the same blocked set as the incremental one.', lvl: 'deep' },
    { q: 'Which identifiers do you trust, and how much?', a: '<p>Strong when verified: company registration number together with the register’s country, LEI, tax number, IMO ship number for vessels and the IMO company number for their owners. Weak: name, address, phone. Each identifier needs a scheme and an issuer, because number 1234567 exists in many registers. Check digits catch typing errors but do not prove that the party really is the one behind the number. Fraudsters copy real numbers, so also compare the name in the register.</p>', lvl: 'core' },
    { q: 'How would you use AI agents in entity resolution?', a: '<p>For the grey zone between the two limits. An agent can fetch register extracts, read an annual report in another language, extract shareholders with page references and propose link or no link with quoted evidence. A service validates that each quote exists and that percentages add up to at most 100. A person approves the merge or the new edge. The rule over the graph stays plain code. See <a href="sanc-ai-model-governance.html">AI &amp; model governance</a>.</p>', lvl: 'deep' },
    { q: 'What do you test in an ownership engine?', a: '<p>The published examples of the rule as fixtures. The pair “50/50/50” and “49/100”. Exactly 50 and 49.99. Two listed minority owners. A loop without a listed owner. Stakes that end on the test date. Unknown remainder. Then properties: adding a listed party never unblocks anybody, and incremental and full computation agree.</p>', lvl: 'core' },
    { q: 'Where do the rules on this page come from?', a: '<p>Checked in December 2026 through <b>web-search extracts only</b>. The documents themselves could not be opened, so confirm the wording at the source.</p><ul><li><a href="https://ofac.treasury.gov/faqs/401" target="_blank" rel="noopener">OFAC FAQ 401</a> and the <a href="https://ofac.treasury.gov/faqs/topic/1521" target="_blank" rel="noopener">FAQ topic on entities owned by blocked persons</a>: aggregation, meaning of “indirectly”, worked examples</li><li><a href="https://data.consilium.europa.eu/doc/document/ST-11623-2024-INIT/en/pdf" target="_blank" rel="noopener">EU Council Best Practices, document 11623/24</a> (July 2024), read through <a href="https://www.akingump.com/en/insights/alerts/eu-publishes-new-best-practices-guidance-including-updated-ownership-test-and-additional-control-guidance" target="_blank" rel="noopener">Akin</a> and <a href="https://www.dlapiper.com/en-at/insights/publications/2024/08/changes-to-the-eu-sanctions-best-practices" target="_blank" rel="noopener">DLA Piper</a> summaries</li><li><a href="https://www.gov.uk/government/publications/uk-financial-sanctions-faqs/uk-financial-sanctions-faqs" target="_blank" rel="noopener">UK financial sanctions FAQs</a> and the <a href="https://ofsi.blog.gov.uk/2026/02/16/call-for-evidence-on-ownership-and-control-in-financial-sanctions-regulations" target="_blank" rel="noopener">OFSI call for evidence on ownership and control</a> (February 2026)</li></ul><p>The LEI structure, the matching theory and the note on EU registers are general knowledge and were not looked up.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'The 50 Percent Rule as a fixed point, with reasons (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

/** One ownership fact with its validity and its source. Percentages are BigDecimal, never double. */
record Stake(long owner, long entity, BigDecimal pct, LocalDate from, LocalDate to, String source) {
    boolean on(LocalDate d) { return !d.isBefore(from) && (to == null || d.isBefore(to)); }
}

/** Why an entity is blocked: the stakes that were counted. This is the evidence the analyst sees. */
record Finding(long entity, int round, BigDecimal aggregatePct, List<Stake> because) {}

final class FiftyPercentRule {
    private static final BigDecimal LIMIT = new BigDecimal("50");

    /** Least fixed point: start from the listed parties, add entities until a round adds nobody. */
    static Map<Long, Finding> evaluate(Set<Long> listed, List<Stake> all, LocalDate asOf) {
        Map<Long, List<Stake>> byEntity = new HashMap<>();
        for (Stake s : all) if (s.on(asOf)) byEntity.computeIfAbsent(s.entity(), k -> new ArrayList<>()).add(s);

        Set<Long> blocked = new HashSet<>(listed);
        Map<Long, Finding> findings = new LinkedHashMap<>();
        for (int round = 1; ; round++) {
            List<Finding> fresh = new ArrayList<>();
            for (var e : byEntity.entrySet()) {
                if (blocked.contains(e.getKey())) continue;
                List<Stake> counted = e.getValue().stream().filter(s -> blocked.contains(s.owner())).toList();
                BigDecimal sum = counted.stream().map(Stake::pct).reduce(BigDecimal.ZERO, BigDecimal::add);
                if (sum.compareTo(LIMIT) >= 0) fresh.add(new Finding(e.getKey(), round, sum, counted));
            }
            if (fresh.isEmpty()) return findings;          // terminates: the blocked set only grows
            fresh.forEach(f -> { blocked.add(f.entity()); findings.put(f.entity(), f); });
        }
    }

    /** Data gap check: how much of the entity do we not know the owner of? */
    static BigDecimal unknownPct(long entity, List<Stake> all, LocalDate asOf) {
        return new BigDecimal("100").subtract(all.stream()
            .filter(s -> s.entity() == entity && s.on(asOf)).map(Stake::pct).reduce(BigDecimal.ZERO, BigDecimal::add));
    }
}`, note: 'The regime differences (operator, limit, aggregation, control) belong in a rule table per jurisdiction and date, as in <a href="cmp-sanctions-trade.html">India &amp; peers compared</a>. Here only the US rule is shown.' },
    { title: 'Effective-dated edges and economic interest (Postgres)', lang: 'sql', code: `CREATE TABLE party (
  party_id  bigint PRIMARY KEY,          -- stable golden id: never reused, never re-keyed
  kind      text NOT NULL CHECK (kind IN ('PERSON','COMPANY','VESSEL')),
  name      text NOT NULL,
  listed    boolean NOT NULL DEFAULT false
);
CREATE TABLE stake (
  owner_id   bigint NOT NULL REFERENCES party,
  entity_id  bigint NOT NULL REFERENCES party,
  pct        numeric(7,4) NOT NULL CHECK (pct > 0 AND pct <= 100),
  valid_from date NOT NULL,              -- true in the real world from
  valid_to   date,                       -- open end = still true
  source     text NOT NULL,              -- register extract, customer declaration, data vendor
  PRIMARY KEY (owner_id, entity_id, valid_from)
);

-- Look-through economic interest of every listed person, as of a date, with a loop guard.
WITH RECURSIVE walk AS (
  SELECT s.owner_id AS top, s.entity_id, s.pct / 100 AS frac,
         ARRAY[s.owner_id, s.entity_id] AS path
  FROM stake s JOIN party p ON p.party_id = s.owner_id AND p.listed
  WHERE DATE '2026-12-01' >= s.valid_from AND (s.valid_to IS NULL OR DATE '2026-12-01' < s.valid_to)
  UNION ALL
  SELECT w.top, s.entity_id, w.frac * s.pct / 100, w.path || s.entity_id
  FROM walk w JOIN stake s ON s.owner_id = w.entity_id
  WHERE s.entity_id <> ALL (w.path)      -- never visit a node twice on one path
    AND DATE '2026-12-01' >= s.valid_from AND (s.valid_to IS NULL OR DATE '2026-12-01' < s.valid_to)
)
SELECT e.name, round(sum(w.frac) * 100, 2) AS economic_pct
FROM walk w JOIN party e ON e.party_id = w.entity_id
GROUP BY e.name ORDER BY economic_pct DESC;`, note: 'The visited check makes the query end on loops, but it slightly understates interest when companies hold each other. Use the iterative solution of x = direct + W·x when that matters.' },
    { title: 'The rule itself needs a loop (Postgres)', lang: 'sql', code: `-- The OFAC test is a fixed point, not a product. Postgres does not allow an aggregate
-- inside the recursive term of a CTE, so "sum of stakes held by blocked owners" needs a loop.
CREATE FUNCTION ofac_blocked(as_of date)
RETURNS TABLE (party_id bigint, round_no int, blocked_pct numeric) LANGUAGE plpgsql AS $$
DECLARE r int := 0; n int;
BEGIN
  CREATE TEMP TABLE b ON COMMIT DROP AS
    SELECT p.party_id, 0 AS round_no, 100::numeric AS blocked_pct FROM party p WHERE p.listed;
  LOOP
    r := r + 1;
    INSERT INTO b
    SELECT s.entity_id, r, sum(s.pct)                -- full stake of each blocked owner
    FROM stake s JOIN b ON b.party_id = s.owner_id
    WHERE as_of >= s.valid_from AND (s.valid_to IS NULL OR as_of < s.valid_to)
      AND s.entity_id NOT IN (SELECT b2.party_id FROM b b2)
    GROUP BY s.entity_id
    HAVING sum(s.pct) >= 50;                         -- 50 or more, aggregated over all blocked owners
    GET DIAGNOSTICS n = ROW_COUNT;
    EXIT WHEN n = 0;                                 -- nothing new: the fixed point is reached
  END LOOP;
  RETURN QUERY SELECT b.party_id, b.round_no, b.blocked_pct FROM b WHERE b.round_no > 0;
END $$;

-- What changed because of yesterday's ownership or list update? This is the re-screening worklist.
SELECT p.name, t.round_no, t.blocked_pct
FROM ofac_blocked(DATE '2026-12-01') t JOIN party p USING (party_id)
ORDER BY t.round_no, p.name;`, note: 'Tested on Postgres 16 with X owning 50% of A and 10% of B, and A owning 40% of B: A is blocked in round 1 and B in round 2, both at exactly 50%.' },
    { title: 'The same question in a graph database (Cypher)', lang: 'text', code: `// How is a buyer connected to any listed party? Great for investigators.
MATCH p = (l:Party {listed: true})-[:OWNS|CONTROLS|DIRECTOR_OF*1..6]->(b:Party {id: $buyer})
WHERE all(r IN relationships(p) WHERE r.validFrom <= $asOf AND (r.validTo IS NULL OR r.validTo > $asOf))
RETURN p ORDER BY length(p) LIMIT 20;

// Who shares an address with the buyer? A hint for resolution, never proof.
MATCH (b:Party {id: $buyer})-[:REGISTERED_AT]->(a:Address)<-[:REGISTERED_AT]-(o:Party)
WITH a, collect(o.name) AS others, count(o) AS n
WHERE n < 25                      // skip agent addresses used by hundreds of companies
RETURN a.line, others;`, note: 'Path queries show connection. They do not apply the 50% test: that still needs the level-by-level rule in code.' }
  ]
});
