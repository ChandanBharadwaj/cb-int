IA.register({
  track: 'domain',
  slug: 'bank-regulatory-reporting',
  title: 'Regulatory reporting & market conduct',
  tagline: 'After every trade a second, invisible message leaves the bank: the one for the regulator. It must be <b>complete, correct and on time</b>, for the right regime, with the right identifiers, and you must be able to prove it years later. It looks like an export job. It is one of the strictest data-quality problems in finance.',
  tldr: {
    problem: 'Reporting is often built as a nightly extract at the end of the chain. Then trades are silently filtered out, rejected reports sit in a queue, two regimes disagree about the same trade, and the first person to notice is the supervisor.',
    model: 'A pipeline with five duties: decide <b>if</b> a trade is reportable and where, <b>enrich</b> it with identifiers, <b>submit</b> it, handle the <b>answer</b> (accepted or rejected), and <b>reconcile</b> back to the trading books to prove nothing is missing. <b>Market conduct</b> uses the same data to look for insider dealing and manipulation.',
    hook: 'An accepted report proves that the <b>format</b> was good. It does not prove that the content is right, or that the trade that was never sent exists.',
    facts: [
      { v: 'T+1', l: 'deadline for most trade and transaction reports in the EU, UK and Switzerland: the working day after the trade' },
      { v: '203 fields', l: 'in an EU derivatives report since EMIR Refit went live on 29 April 2024 (it was 129)' },
      { v: '20 · 12 · 12 · up to 52', l: 'characters in an LEI (who), an ISIN (which security), a UPI (which type of OTC product) and a UTI (which trade)' }
    ]
  },
  intro: {
    what: 'Regulators collect trades for two reasons. <b>Market abuse</b>: a complete record of who bought what, when and for whom lets them find insider dealing and manipulation. This is <b>transaction reporting</b>. <b>Systemic risk</b>: after 2008 nobody knew who owed what to whom in OTC derivatives, so contracts must now be reported to <b>trade repositories</b>. This is <b>trade reporting</b>. A third family, <b>prudential returns</b>, reports the bank’s own capital, risks and results. Trade basics are in <a href="bank-trade-lifecycle.html">Securities trade lifecycle</a>, derivative events in <a href="bank-fx-rates-derivatives.html">FX, rates &amp; derivatives</a>, and the investment manager’s duties in <a href="am-regulatory-stewardship.html">asset-manager reporting</a>.',
    analogy: { icon: '🛫', title: 'The passenger list', text: 'An airline must send the passenger list to the destination before landing. A missing passenger, a misspelled name or a late list are three different failures. The border agency’s reply “file received” says only that the file could be read. The airline still has to count: seats taken, names sent, names accepted. Trade reporting needs the same count every day.' },
    steps: [
      { t: 'Capture the event', d: 'Not only new trades: also changes, corrections, terminations, valuations and margin. Take them as events from the trading systems, not from a report table.' },
      { t: 'Decide eligibility', d: 'Which regimes apply? It depends on product, venue, legal entity, branch, trader location and counterparty type. One trade can go to several regimes. Store the decision and the reason, also when it is “not reportable”.' },
      { t: 'Enrich', d: 'Add LEIs, ISIN or UPI, UTI, decision maker, venue code, time stamps in UTC, valuation, collateral.' },
      { t: 'Validate', d: 'Check format and business rules before sending, with the regulator’s published validation rules.' },
      { t: 'Submit', d: 'Send to an approved reporting mechanism, a trade repository or the authority, usually as ISO 20022 XML. Keep the exact message.' },
      { t: 'Process the answer', d: '<b>ACK</b>: accepted. <b>NACK</b>: rejected with a reason. A rejected report counts as not reported until it is fixed and sent again.' },
      { t: 'Pair and match', d: 'In two-sided regimes the repository compares your report with the other side’s. Pairing finds the same UTI. Matching compares the fields.' },
      { t: 'Reconcile and correct', d: 'Compare books, reports sent and data held by the repository or regulator. Fix the cause, then repair the past: <b>back-reporting</b>.' }
    ],
    widget: 'bank-regulatory-reporting-intro',
    terms: [
      ['LEI', 'Legal entity identifier (ISO 17442): 20 characters, the last two are check digits. Must be renewed every year to stay current.'],
      ['ISIN', 'International securities identification number (ISO 6166): 12 characters for one security or listed instrument.'],
      ['UPI', 'Unique product identifier (ISO 4914) for OTC derivatives: describes the type of product, not the single contract. Issued by the Derivatives Service Bureau.'],
      ['UTI', 'Unique transaction identifier (ISO 23897): one shared id for one trade, up to 52 characters, starting with the LEI of the party that created it.'],
      ['ARM', 'Approved reporting mechanism: a licensed firm that sends transaction reports to regulators for others.'],
      ['trade repository (TR)', 'A supervised database that collects derivatives or securities financing reports. In the US: swap data repository (SDR).'],
      ['NCA', 'National competent authority: the country’s markets regulator.'],
      ['delegated reporting', 'Another firm sends your report. The legal responsibility usually stays with you.'],
      ['back-reporting', 'Sending missing or corrected reports for past dates.'],
      ['STOR', 'Suspicious transaction and order report: what a firm in the EU or UK sends when surveillance suspects market abuse.'],
      ['WORM', 'Write once, read many: storage in which a record cannot be changed or deleted before its time.'],
      ['COREP / FINREP', 'EU standard returns of banks: COREP for capital, risk and liquidity, FINREP for financial statements.']
    ]
  },
  visual: {
    title: 'Reporting pipeline with injected errors',
    caption: 'Send ten trades through the pipeline. Then inject one error and see <b>which control catches it</b>. Some errors are found by your own validation, some by the repository, some only by matching with the other side, and two of them by nobody until you reconcile against the trading books.'
  },
  gotchas: [
    { trap: 'Measuring quality by the acceptance rate', why: '99.9% accepted sounds perfect. It says nothing about trades that were never sent, sent twice, or sent with a wrong but valid price.', fix: 'Three measures: <b>completeness</b> (everything that should be reported was), <b>accuracy</b> (fields agree with the source), <b>timeliness</b>. Test accuracy by sampling back to the order record.' },
    { trap: 'Filtering without a trace', why: 'An eligibility rule that returns false and drops the trade leaves no evidence. When the rule is wrong, the loss is invisible.', fix: 'Every trade gets one eligibility record per regime: reportable yes or no, rule id, rule version, inputs. Report the counts of “no” by reason and watch for jumps.' },
    { trap: 'Correcting by deleting', why: 'A cancelled trade, an error report and a changed trade are different things to the regulator. Using the wrong action type changes history in the repository.', fix: 'Model action types explicitly: new, modify, correct, terminate, error, revive, valuation, margin. Derive them from the business event and test each path.' },
    { trap: 'Both sides creating their own UTI', why: 'If each party makes its own identifier, the repository sees two different trades. Nothing can be paired.', fix: 'Agree who generates it. International guidance gives an order of precedence (a “waterfall”: venue, CCP, confirmation platform, agreement, tie-break). Share the UTI electronically and early: EU rules ask for it by 10:00 the next morning.' },
    { trap: 'Reporting local time', why: 'Surveillance puts orders from many firms in one sequence. One hour of offset makes a normal trade look like trading before the news.', fix: 'Synchronise clocks to UTC with the accuracy the rules ask for, store UTC with the precision of the source, and keep the time zone only for display.' },
    { trap: 'Thinking that delegation moves the responsibility', why: 'If a dealer or vendor reports for you and misses 5% of trades, the finding usually has your name on it.', fix: 'Get a daily file of what was reported on your behalf and reconcile it to your own books. Put data access and error handling in the contract.' },
    { trap: 'Fixing today and forgetting yesterday', why: 'A mapping error found in June may have affected every report since January. Supervisors ask first: how many, since when, and have you told us?', fix: 'Each fix starts an impact query over history, a back-reporting plan and a decision on notifying the regulator. Keep raw inputs and rule versions so that old reports can be rebuilt.' },
    { trap: 'Hard-coding one version of the rules', why: 'Field lists, validation rules and scope change regularly and at different dates per jurisdiction. In 2026 the EU, the UK and the US all have simplification projects open.', fix: 'Rules as versioned data or code, chosen by <b>trade or event date</b> and jurisdiction. Run the new version in parallel before the switch.' }
  ],
  scenarios: [
    { title: 'A new desk is missing for eleven months', symptom: 'An internal review finds 48,000 share trades that were never sent. The dashboard was green the whole time: 100% of submitted reports were accepted.', cause: 'The desk used a new book code. The eligibility filter had a list of known books and quietly ignored others. There was no comparison with the trading system.', fix: 'Daily completeness check from the golden trade source to acknowledged reports. Unknown reference values must <b>fail loudly</b>, never default to “not reportable”. Then back-report, tell the regulator and record the root cause.', fixCode: `-- Every trade must end in exactly one place: accepted, or not reportable for a known reason
SELECT t.trade_date, t.book, count(*) AS trades,
       count(*) FILTER (WHERE e.trade_id IS NULL)                                   AS never_assessed,
       count(*) FILTER (WHERE e.reportable AND r.status IS DISTINCT FROM 'ACCEPTED') AS not_accepted,
       count(*) FILTER (WHERE e.reportable IS FALSE)                                AS excluded
FROM   trade t
LEFT   JOIN eligibility e   ON e.trade_id = t.trade_id AND e.regime = 'MIFIR'
LEFT   JOIN latest_report r ON r.trade_id = t.trade_id AND r.regime = 'MIFIR'
WHERE  t.trade_date = :d
GROUP  BY t.trade_date, t.book
HAVING count(*) FILTER (WHERE e.trade_id IS NULL) > 0
    OR count(*) FILTER (WHERE e.reportable AND r.status IS DISTINCT FROM 'ACCEPTED') > 0;`, lang: 'sql' },
    { title: 'Matching rate collapses after a release', symptom: 'Derivatives reports are accepted as before, but the share matched with counterparties falls from 92% to 61% in one day.', cause: 'The release changed the sign rule for the direction field when the bank receives fixed. The format stayed valid, so validation passed.', fix: 'Compare field by field with the last good version on the same trades (<b>regression with production data</b>). Treat a fall in matching as an incident with an alert. Correct the affected reports with the right action type.' },
    { title: 'A NACK queue nobody owned', symptom: '2,300 rejected reports are found, the oldest from four months ago. All failed for an expired counterparty LEI.', cause: 'The system stored rejections but only sent an email to a team that no longer existed. Nobody checked LEI status before trading.', fix: 'A rejection opens a case with owner, reason, age and deadline. Show age, not only count. Check LEI status daily for active counterparties and warn before expiry. “No LEI, no trade” is the preventive control where it is required.' },
    { title: 'Surveillance that alerts on everything', symptom: 'The spoofing model creates 900 alerts a day. Analysts close 99.5% as normal within seconds. A real case is closed the same way and is found later by the exchange.', cause: 'Alerts used the raw cancel ratio. Market makers cancel most quotes by design, so they always triggered.', fix: 'Use the pattern, not one ratio: a large order on one side, executions on the other side, then quick cancellation, repeated, compared with the trader’s own normal behaviour. Tune with labelled cases, sample closed alerts and measure quality per scenario. The alert workflow is like <a href="sanc-case-management.html">alerts &amp; cases</a>.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'An LEI uses the ISO 7064 mod 97-10 check, like an IBAN: letters become numbers (A = 10 … Z = 35) and the whole number mod 97 must be 1. The first code below is a made-up valid one; in the second, two letters are swapped. What is printed?', code: `import java.math.BigInteger;

public class Main {
    static boolean valid(String lei) {
        if (!lei.matches("[0-9A-Z]{18}[0-9]{2}")) return false;
        StringBuilder digits = new StringBuilder();
        for (char c : lei.toCharArray()) digits.append(Character.getNumericValue(c));
        return new BigInteger(digits.toString()).mod(BigInteger.valueOf(97)).intValue() == 1;
    }
    public static void main(String[] a) {
        System.out.println(valid("9999TESTDEMO00000108") + " " + valid("9999TETSDEMO00000108") + " " + valid("SHORT"));
    }
}`, options: ['true true false', 'true false false', 'false false false', 'true false true'], answer: 1, run: true, expect: 'true false false', explain: 'The check digits catch swapped characters. They do not tell you whether the code exists, belongs to this company, or is still renewed. For that you need the public GLEIF data.' },
    { kind: 'predict', q: 'The books hold trades 101 to 106. Trade 104 is not reportable for a known reason. The regulator’s acknowledgements are below. What does the completeness check find?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        Set<Integer> books = new TreeSet<>(List.of(101, 102, 103, 104, 105, 106));
        Set<Integer> excluded = Set.of(104);
        Map<Integer, String> answers = new TreeMap<>(Map.of(101, "ACK", 102, "NACK", 103, "ACK", 105, "ACK", 199, "ACK"));
        Set<Integer> missing = new TreeSet<>(), rejected = new TreeSet<>();
        for (int id : books) {
            if (excluded.contains(id)) continue;
            String s = answers.get(id);
            if (s == null) missing.add(id);
            else if (s.equals("NACK")) rejected.add(id);
        }
        Set<Integer> overReported = new TreeSet<>(answers.keySet());
        overReported.removeAll(books);
        System.out.println(missing + " " + rejected + " " + overReported);
    }
}`, options: ['[104, 106] [102] []', '[106] [102] [199]', '[106] [] [199]', '[102, 106] [] []'], answer: 1, run: true, expect: '[106] [102] [199]', explain: '<b>106</b> was never sent. <b>102</b> was rejected and therefore still counts as not reported. <b>199</b> is <b>over-reported</b>: the regulator holds a trade that your books do not know. All three are breaches. The acceptance dashboard shows only the second.' },
    { kind: 'predict', q: 'Reports are due on the working day after the trade. Friday 3 April 2026 and Monday 6 April 2026 are holidays. Which of the three reports is late?', code: `import java.time.*;
import java.util.*;

public class Main {
    static final Set<LocalDate> HOLIDAYS = Set.of(LocalDate.of(2026, 4, 3), LocalDate.of(2026, 4, 6));
    static LocalDate due(LocalDate trade) {
        LocalDate d = trade.plusDays(1);
        while (d.getDayOfWeek().getValue() > 5 || HOLIDAYS.contains(d)) d = d.plusDays(1);
        return d;
    }
    public static void main(String[] a) {
        LocalDate[][] r = {
            { LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 2) },
            { LocalDate.of(2026, 4, 2), LocalDate.of(2026, 4, 7) },
            { LocalDate.of(2026, 4, 7), LocalDate.of(2026, 4, 9) } };
        StringBuilder out = new StringBuilder();
        for (LocalDate[] x : r) out.append(due(x[0])).append(x[1].isAfter(due(x[0])) ? " LATE; " : " ok; ");
        System.out.println(out.toString().trim());
    }
}`, options: ['2026-04-02 ok; 2026-04-03 LATE; 2026-04-08 LATE;', '2026-04-02 ok; 2026-04-07 ok; 2026-04-09 ok;', '2026-04-02 ok; 2026-04-07 ok; 2026-04-08 LATE;', '2026-04-02 ok; 2026-04-06 LATE; 2026-04-08 LATE;'], answer: 2, run: true, expect: '2026-04-02 ok; 2026-04-07 ok; 2026-04-08 LATE;', explain: 'Thursday’s trade is due after the long weekend, on Tuesday 7 April. The trade of 7 April was due on the 8th, so the 9th is <b>late</b>. Which holiday calendar counts is part of the rule and differs per regime.' },
    { kind: 'concept', q: 'A French fund buys a listed share through a German broker. A bank and a company in the EU agree an OTC interest-rate swap. Which reports are the main ones?', options: ['Both EMIR', 'Share: SFTR. Swap: MiFIR', 'Share: MiFIR transaction report. Swap: EMIR trade report', 'Both COREP'], answer: 2, explain: 'MiFIR transaction reporting covers instruments traded on, or linked to, trading venues. EMIR covers derivatives and goes to a trade repository. A derivative traded on a venue can need <b>both</b>.' },
    { kind: 'concept', q: 'What is the difference between spoofing and layering?', options: ['No order is placed in spoofing', 'Spoofing needs inside information', 'Layering is legal', 'Spoofing: orders you intend to cancel, to mislead others. Layering: a form of it with several orders at different prices'], answer: 3, explain: 'Both create a false picture of supply or demand. The trader executes on the other side at a better price and then cancels. Cancelling orders is normal by itself: <b>intent and pattern</b> make it abuse.' },
    { kind: 'scenario', q: 'You find that a price field was wrong by a factor of 100 for one product since March. What is the right order?', options: ['Fix the code and wait for questions', 'Fix, measure the affected reports, decide on notifying the regulator, correct the history, prove it by reconciliation', 'Delete the old reports', 'Correct only the last month'], answer: 1, explain: 'The regulator’s data stays wrong until you correct it. Being first to report your own error, with numbers and a plan, is a very different conversation from being asked about it.' },
    { kind: 'concept', q: 'A buy order for 10,000 shares arrives when the market price is 50.00. It is filled at an average of 50.04 plus 0.01 of fees per share. What is the cost against the arrival price?', options: ['10 basis points', '1 basis point', '50 basis points', '0.4 basis points'], answer: 0, explain: '0.05 / 50.00 = 0.10% = <b>10 basis points</b>, or 500 in money. This <b>implementation shortfall</b> is a common best-execution measure. One trade proves nothing: compare many trades by venue, size and time of day.' },
    { kind: 'concept', q: 'Why is it not enough to store the reported values in a table that is updated?', options: ['Tables are too slow', 'XML is required by law for storage', 'You must show exactly what was sent, when, under which rules, and what was answered', 'Regulators read your database'], answer: 2, explain: 'Keep each submission as an immutable version: source event, rule version, exact message, answer. An updated row answers “what is true now”. An audit asks “what did you know and send on that day?”' }
  ],
  interview: [
    { q: 'Why do regulators want trade data at all?', a: 'Two aims. To detect <b>market abuse</b>, they need complete orders and trades with the people behind them. To see <b>systemic risk</b>, they need open derivative and financing positions between firms: in 2008 no authority could say who was exposed to a failing dealer. The aim shapes the data: abuse needs time and person, risk needs valuation, collateral and maturity.', lvl: 'core' },
    { q: 'Compare MiFIR, EMIR, SFTR and the US swap rules.', a: '<ul><li><b>MiFIR</b> (EU, with a UK version): transactions in financial instruments, to the national regulator directly or through an ARM, by the end of the next working day. It includes who decided and who executed.</li><li><b>EMIR</b>: derivatives, to a trade repository, by T+1, normally from <b>both</b> sides, during the whole life: valuation and margin too.</li><li><b>SFTR</b>: repo, securities lending and margin loans, to a trade repository, both sides, about 155 fields. It includes reuse of collateral.</li><li><b>US</b>: the CFTC covers swaps and the SEC security-based swaps. <b>One</b> side reports to a data repository, and prices are also published in near real time.</li></ul>', fu: 'Why does two-sided reporting cost more? You need a shared UTI and agreement on every field, but it finds errors that one-sided reporting never sees.', lvl: 'deep' },
    { q: 'What do LEI, ISIN, UPI and UTI identify?', a: 'LEI: <b>who</b>. ISIN: <b>which security</b>. UPI: <b>which kind of OTC product</b>. UTI: <b>which trade</b>. Together they let a regulator join reports from two firms in two countries. For engineers: keep them as first-class keys with their validity, check digits and source, and never put an internal id in their place. More on instrument identifiers in <a href="am-reference-data.html">reference data</a>.', lvl: 'core' },
    { q: 'Design a trade reporting pipeline.', a: 'Trade events through an outbox to a log. An <b>eligibility</b> service writes one decision per regime. <b>Enrichment</b> joins versioned reference data as of the event time. A <b>mapping</b> layer per regime and version builds a canonical report, then the message. Validation runs before sending. A <b>submission</b> service handles batching, rate limits, idempotency and answers. An <b>exception</b> service creates cases. A separate <b>reconciliation</b> job, using a different path from the trading books, checks completeness. All steps keep versions, so any report can be rebuilt.', fu: 'Batch or streaming? Stream inside, so that errors surface early in the day, and submit in windows. The deadline gives hours, but repair time is what you run out of.', lvl: 'deep' },
    { q: 'How do you handle ACKs and NACKs?', a: 'Each report version has its state: created, sent, accepted, rejected, corrected. Answers arrive later, sometimes in another file, and sometimes twice, so matching is idempotent on message id. A technical rejection (bad file) retries automatically. A business rejection (unknown LEI) opens a case. Silence is a state too: “no answer after N hours” alerts. Several levels may answer: the vendor, the repository and the authority.', lvl: 'core' },
    { q: 'What reconciliations prove completeness and accuracy?', a: '<b>Front to report</b>: trading books against eligibility and submissions. <b>Report to repository</b>: what I think is open against the repository’s state file. <b>Report to counterparty</b>: pairing and matching results. <b>Report to regulator</b>: some authorities give firms samples of what they hold. For accuracy, take a random sample and compare each field with the original order, chat or confirmation, and not with the reporting database.', lvl: 'deep' },
    { q: 'What is the state of the rules at the end of 2026?', a: 'Moving, in the direction of simplification. <b>EU</b>: ESMA published a final report in July 2026 that recommends a “report once” model across MiFIR, EMIR and SFTR; it needs new legislation. The revised detailed rules for MiFIR transaction reporting were postponed and are not expected before October 2027. <b>UK</b>: the FCA published final rules in August 2026 for a simpler regime in its own handbook, with FX derivatives out of scope; legal summaries give 3 April 2028 as the start. <b>US</b>: the CFTC and SEC asked for comments in June 2026 on aligning swap reporting. So I design for change and check dates before I quote them.', lvl: 'deep' },
    { q: 'How does Switzerland do it?', a: 'The <b>Financial Market Infrastructure Act</b> (FinMIA, also FMIA or FinfraG) requires derivatives to be reported to a trade repository that FINMA has authorised or recognised, by the next working day. It is <b>one-sided</b>: a cascade says which party reports, in general the larger financial firm, or the seller between two equals. Small non-financial firms were given a deferral until 2028, and a revision of the act that would relieve small counterparties is in the legislative process. Securities transactions on Swiss venues have their own reporting duty.', lvl: 'deep' },
    { q: 'What does best execution mean in practice?', a: 'The firm must take steps to get the best result for the client, looking at price, cost, speed, likelihood of execution and size. The EU rule asks for “all sufficient steps”. In the US, FINRA Rule 5310 asks for reasonable diligence to find the best market. The SEC’s own proposed rule was withdrawn in June 2025. For systems: record quotes and venue choice at the time of the order, calculate cost against benchmarks (arrival price, VWAP), and review by order type. Without the market snapshot you cannot prove anything later.', lvl: 'core' },
    { q: 'What is market abuse and what does surveillance look for?', a: '<b>Insider dealing</b>: trading on non-public, price-sensitive information, or passing it on. <b>Manipulation</b>: misleading the market. Patterns: spoofing and layering, wash trades (buying from yourself), marking the close, ramping, front-running a client order. Surveillance joins orders, trades, market data, news, restricted lists, employee accounts and communications. In the EU and UK a reasonable suspicion leads to a STOR, sent without delay and without telling the client.', lvl: 'core' },
    { q: 'How would you detect layering in code?', a: 'For each trader and instrument take short windows. Look for (1) several visible orders on one side away from the best price, (2) an execution by the same trader on the <b>other</b> side, (3) cancellation of most of the first orders within seconds after it, (4) a repeat of the pattern. Compare with that trader’s normal cancel behaviour and exclude quoting obligations. Rank by repetition and profit. The output is a replay of the order book for an analyst and not a verdict.', lvl: 'deep' },
    { q: 'What must be recorded and for how long?', a: 'Orders, trades, advice, and <b>communications</b> that lead to a trade: phone, email, chat, video. Under MiFID II recordings are kept for five years, up to seven if the authority asks. US broker-dealers under SEC Rule 17a-4 keep records mostly for three or six years, the first two easily accessible, in WORM storage or, since the 2022 amendment, in a system with a complete audit trail. The hard cases are private messaging apps, voice in many languages, legal holds that stop deletion, and privacy law that demands it.', fu: 'WORM or audit trail? WORM prevents change. The audit-trail option allows a change as long as the original can be recreated.', lvl: 'deep' },
    { q: 'What are COREP and FINREP?', a: 'Harmonised returns that banks in the EU send to their supervisors. COREP covers own funds, risk-weighted assets, large exposures, leverage and liquidity. FINREP covers balance sheet and income. They use a common data model from the European Banking Authority with many validation rules. The US has its own family, such as Call Reports and the FR Y-9C. The pipeline differs from trade reporting: fewer messages, much more aggregation, and lineage from cell to source (<a href="bank-risk-capital.html">BCBS 239</a>).', lvl: 'core' },
    { q: 'Where can AI agents help, and what would you not give them?', a: 'Helpful: grouping rejections by cause and proposing a fix, comparing a new rule text with the current mapping and listing affected fields, writing test cases from validation rules, transcribing and searching communications, summarising a surveillance case with links to the evidence. Not: deciding eligibility at run time, changing a submitted value, closing alerts alone. The rules should be deterministic code, tested and versioned. Industry already shares interpretations as open, executable code: ISDA’s Digital Regulatory Reporting on the Common Domain Model.', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: 'Checked by web search in December 2026 from search extracts, not from the full documents: <ul><li><a href="https://www.esma.europa.eu/sites/default/files/2026-07/ESMA12-1406959660-3235_Final_Report_on_the_Call_for_Evidence_on_a_comprehensive_approach_for_the_simplification_of_financial_transaction_reporting.pdf" target="_blank" rel="noopener">ESMA final report on simplifying transaction reporting</a> (July 2026)</li><li><a href="https://www.regulationtomorrow.com/2025/10/european-commission-deprioritises-non-essential-level-2-acts/" target="_blank" rel="noopener">Regulation Tomorrow on postponed EU technical rules</a> (October 2025)</li><li><a href="https://www.fca.org.uk/publications/policy-statements/ps26-15-improving-uk-transaction-reporting-regime" target="_blank" rel="noopener">FCA PS26/15</a> (August 2026) and <a href="https://www.kroll.com/en/publications/financial-compliance-regulation/fca-overhauls-uk-transaction-reporting-regime" target="_blank" rel="noopener">Kroll on its start date</a></li><li><a href="https://www.cftc.gov/PressRoom/PressReleases/9261-26" target="_blank" rel="noopener">CFTC release 9261-26</a> and <a href="https://www.cftc.gov/PressRoom/PressReleases/8659-23" target="_blank" rel="noopener">release 8659-23</a> on swap data and the UPI</li><li><a href="https://www.deloitte.com/uk/en/Industries/financial-services/blogs/2023/emir-refit-key-changes-and-challenges.html" target="_blank" rel="noopener">Deloitte on EMIR Refit</a>: fields and dates. The UK version started on 30 September 2024</li><li><a href="https://www.six-group.com/dam/download/securities-services/trade-repository/six-tr-reporting-workflow.pdf" target="_blank" rel="noopener">SIX trade repository workflow</a> for Switzerland</li><li><a href="https://www.esma.europa.eu/node/204124" target="_blank" rel="noopener">ESMA Q&amp;A on record keeping</a> and <a href="https://www.law.cornell.edu/cfr/text/17/240.17a-4" target="_blank" rel="noopener">SEC Rule 17a-4</a></li><li><a href="https://chambers.com/practice-guides/guides/derivatives-2026/switzerland/trends-and-developments" target="_blank" rel="noopener">Chambers, Derivatives 2026: Switzerland</a> on the revision of the act</li><li><a href="https://www.paulhastings.com/insights/client-alerts/sec-withdraws-14-pending-rule-proposals" target="_blank" rel="noopener">Paul Hastings on the withdrawn SEC best execution proposal</a> (June 2025)</li></ul> Penalties are left out on purpose. Volumes and rates in the scenarios are invented.', lvl: 'core' }
  ],
  code: [
    { title: 'Eligibility with a recorded reason (Java)', lang: 'java', code: `import java.time.*;
import java.util.*;
import java.util.function.Predicate;

enum Regime { MIFIR, EMIR, SFTR, CFTC, FINMIA }
enum Product { EQUITY, BOND, OTC_DERIVATIVE, LISTED_DERIVATIVE, REPO, SECURITIES_LOAN }
record TradeFacts(String tradeId, Product product, boolean onEuVenueOrLinked, String entityCountry,
                  boolean euEntity, boolean usPerson, LocalDate tradeDate) {}
record Rule(Regime regime, String id, LocalDate from, LocalDate to, Predicate<TradeFacts> applies) {
    boolean activeOn(LocalDate d) { return !d.isBefore(from) && (to == null || d.isBefore(to)); }
}
record Eligibility(String tradeId, Regime regime, boolean reportable, String ruleId, Instant decidedAt) {}

final class EligibilityService {
    private static final Set<Product> DERIVATIVES = Set.of(Product.OTC_DERIVATIVE, Product.LISTED_DERIVATIVE);
    private static final Set<Product> FINANCING = Set.of(Product.REPO, Product.SECURITIES_LOAN);
    private final List<Rule> rules = List.of(          // simplified; dates are placeholders for effective-dated config
        new Rule(Regime.MIFIR, "MIFIR-1", LocalDate.of(2018, 1, 3), null, t -> t.euEntity() && t.onEuVenueOrLinked() && !FINANCING.contains(t.product())),
        new Rule(Regime.EMIR, "EMIR-2", LocalDate.of(2024, 4, 29), null, t -> t.euEntity() && DERIVATIVES.contains(t.product())),
        new Rule(Regime.SFTR, "SFTR-1", LocalDate.of(2020, 7, 13), null, t -> t.euEntity() && FINANCING.contains(t.product())),
        new Rule(Regime.CFTC, "CFTC-1", LocalDate.of(2022, 12, 5), null, t -> t.usPerson() && t.product() == Product.OTC_DERIVATIVE),
        new Rule(Regime.FINMIA, "CH-1", LocalDate.of(2018, 1, 1), null, t -> "CH".equals(t.entityCountry()) && DERIVATIVES.contains(t.product())));

    /** One record per regime, also for "no": silence is not evidence. */
    List<Eligibility> assess(TradeFacts t, Clock clock) {
        List<Eligibility> out = new ArrayList<>();
        for (Regime r : Regime.values()) {
            Optional<Rule> hit = rules.stream()
                .filter(x -> x.regime() == r && x.activeOn(t.tradeDate()) && x.applies().test(t)).findFirst();
            out.add(new Eligibility(t.tradeId(), r, hit.isPresent(), hit.map(Rule::id).orElse("NO_RULE_MATCHED"), clock.instant()));
        }
        return out;
    }
}`, note: 'Real eligibility has many more facts: branch, trader location, counterparty class, exemptions, delegated reporting. Unknown facts should raise an exception, not return “no”.' },
    { title: 'Immutable report versions (Postgres)', lang: 'sql', code: `CREATE TABLE report_version (
  report_id uuid, version int, trade_id text NOT NULL, regime text NOT NULL, uti text,
  action text NOT NULL CHECK (action IN ('NEW','MODIFY','CORRECT','TERMINATE','ERROR','REVIVE','VALUATION','MARGIN')),
  source_event_id text NOT NULL, mapping_version text NOT NULL,
  attempt int NOT NULL DEFAULT 1,                                   -- 2, 3, ... only when repairing a NACK
  payload_sha256 char(64) NOT NULL, payload_uri text NOT NULL,      -- exact message in immutable storage
  due_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (report_id, version),
  UNIQUE (regime, source_event_id, action, attempt)                 -- a replayed event is attempt 1 again: nothing new
);
CREATE TABLE report_status (                                        -- append only
  report_id uuid, version int, status text NOT NULL
    CHECK (status IN ('SENT','ACCEPTED','REJECTED','PAIRED','MATCHED','MISMATCHED')),
  reason_code text, received_at timestamptz NOT NULL, message_id text NOT NULL,
  PRIMARY KEY (message_id, report_id, version, status),
  FOREIGN KEY (report_id, version) REFERENCES report_version
);

-- Work list: rejected, unanswered or late, oldest deadline first
WITH last_status AS (
  SELECT DISTINCT ON (report_id, version) * FROM report_status ORDER BY report_id, version, received_at DESC
), newest AS (
  SELECT DISTINCT ON (report_id) * FROM report_version ORDER BY report_id, version DESC
)
SELECT c.regime, c.trade_id, coalesce(s.status, 'NOT_SENT') AS status, s.reason_code, c.due_at, now() > c.due_at AS late
FROM   newest c LEFT JOIN last_status s USING (report_id, version)
WHERE  s.status IS NULL OR s.status = 'REJECTED' OR (s.status = 'SENT' AND s.received_at < now() - interval '4 hours')
ORDER  BY c.due_at;` },
    { title: 'Layering pattern (Postgres)', lang: 'sql', code: `-- Big visible interest on one side, an execution on the other side, then fast cancellation
WITH fills AS (
  SELECT trader_id, isin, side, event_time, price, qty FROM order_event WHERE event_type = 'FILL' AND event_time::date = :d
), candidates AS (
  SELECT f.trader_id, f.isin, f.side AS filled_side, f.event_time AS fill_time, f.qty AS filled_qty,
         count(DISTINCT n.order_id) AS layers, sum(n.qty) AS layered_qty
  FROM   fills f
  JOIN   order_event n ON n.event_type = 'NEW' AND n.trader_id = f.trader_id AND n.isin = f.isin
         AND n.side <> f.side AND n.event_time BETWEEN f.event_time - interval '30 seconds' AND f.event_time
  JOIN   order_event c ON c.order_id = n.order_id AND c.event_type = 'CANCEL'
         AND c.event_time BETWEEN f.event_time AND f.event_time + interval '5 seconds'
  GROUP  BY f.trader_id, f.isin, f.side, f.event_time, f.qty
)
SELECT trader_id, isin, count(*) AS repetitions, round(avg(layered_qty / filled_qty), 1) AS avg_size_ratio
FROM   candidates
WHERE  layers >= 3 AND layered_qty >= 5 * filled_qty
GROUP  BY trader_id, isin
HAVING count(*) >= 3
ORDER  BY repetitions DESC;`, note: 'The limits (30 s, 5 s, 3 layers, 5 times) are starting points for tuning. Exclude registered market makers with care: they can abuse the market too.' }
  ]
});
