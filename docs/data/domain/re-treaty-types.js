IA.register({
  track: 'domain',
  slug: 're-treaty-types',
  title: 'Treaty types & how losses split',
  tagline: 'Every reinsurance contract answers one question: for a given loss, <b>who pays how much?</b> <b>Proportional</b> covers split every premium and every loss by a percentage. <b>Non-proportional</b> covers pay only the slice of a loss above a retention, written as <code>limit xs retention</code>.',
  tldr: {
    problem: 'Recovery calculations go wrong in production because the code treats all treaties alike: it applies a catastrophe cover to gross losses, forgets that a layer was already used up, or computes a surplus share from today’s sum insured instead of the one at inception.',
    model: 'Two axes. <b>Scope</b>: <b>facultative</b> = one risk, offered and accepted individually; <b>treaty</b> = a whole portfolio, ceded automatically. <b>Mechanism</b>: <b>proportional</b> (quota share, surplus) shares premium and losses in the same ratio; <b>non-proportional</b> (per-risk XoL, catastrophe XoL, stop loss) pays <code>min(max(loss − retention, 0), limit)</code> for a separately negotiated price.',
    hook: '“<b>10m xs 5m</b>” reads: the cedent keeps the first 5m, the reinsurer pays the next 10m, and anything above 15m falls back to the cedent or to the next layer.',
    facts: [
      { v: '10m xs 5m', l: 'limit 10m in excess of retention 5m: attaches at 5m, exhausts at 15m' },
      { v: 'ROL = premium ÷ limit', l: 'rate on line, the price of a layer; a 2m premium for a 10m limit is 20%' },
      { v: '1 ÷ ROL', l: 'payback period in years: at 20% rate on line one full-limit loss is paid back in 5 loss-free years' }
    ]
  },
  intro: {
    what: 'A reinsurance programme is a set of rules for cutting a loss into pieces. Some rules cut by <b>percentage</b> (“you take 40% of everything”). Others cut by <b>height</b> (“you take whatever lies between 5m and 15m”). If you know these two ways of cutting, you can read any programme. The background on why insurers buy cover at all is in <a href="re-insurance-basics.html">Insurance & why reinsurance exists</a>.',
    analogy: { icon: '🍰', title: 'Slicing a cake two ways', text: 'Proportional is cutting the cake like a pie chart: each party gets the same wedge of every cake, big or small. Non-proportional is cutting it in horizontal layers: the cedent eats the bottom layer of every cake, and the reinsurer only gets cake when it is tall enough to reach its layer.' },
    steps: [
      { t: 'Facultative or treaty', d: '<b>Facultative</b> (“fac”): one named risk, such as one refinery. The cedent may offer it, the reinsurer may decline it. <b>Treaty</b>: all policies of a defined class for a period. The cedent must cede and the reinsurer must accept, with no risk-by-risk review.' },
      { t: 'Quota share', d: 'A fixed percentage of <b>every</b> premium and <b>every</b> loss. A 40% quota share on 10m premium cedes 4m. The reinsurer pays a <b>ceding commission</b> (say 30% = 1.2m) to cover the cedent’s acquisition and admin costs.' },
      { t: 'Surplus', d: 'The cedent keeps a fixed amount per risk, one <b>line</b>, and cedes only the surplus above it, up to a number of lines. Small risks are kept 100%; large risks are ceded in a high percentage. That percentage is fixed per risk and then applies to its premium and its losses.' },
      { t: 'Excess of loss (XoL)', d: 'The reinsurer pays the part of a loss above the <b>retention</b>, up to a <b>limit</b>. <b>Per risk</b>: applies to each single risk’s loss. <b>Catastrophe (per event)</b>: applies to the sum of all the cedent’s losses from one event.' },
      { t: 'Stop loss / aggregate excess', d: 'Protects the whole year. It pays when the annual loss ratio (or annual aggregate loss) exceeds a threshold, for example 20 points of loss ratio in excess of 80%.' },
      { t: 'Stack them into a programme', d: 'Layers sit on top of each other to form a <b>tower</b>, each with its own panel of reinsurers and price. Covers apply in a defined order: what one cover recovers reduces the loss for the next (it “inures to the benefit” of it).' }
    ],
    widget: 're-treaty-types-intro',
    terms: [
      ['retention / deductible / priority', 'The amount the cedent keeps before the cover responds. The start of the layer is its <b>attachment point</b>.'],
      ['limit', 'The most the reinsurer pays per loss (or per event). Attachment + limit = <b>exhaustion point</b>.'],
      ['layer', 'One slice “limit xs retention”. Several layers stacked form a tower or programme.'],
      ['ceding commission', 'Paid by the reinsurer to the cedent on proportional treaties, as a percentage of ceded premium.'],
      ['line', 'In a surplus treaty, the cedent’s retention per risk. “4 lines” = capacity of four times the retention.'],
      ['reinstatement', 'Restoring the limit of a layer after a loss has used it, usually against an extra <b>reinstatement premium</b>.'],
      ['rate on line (ROL)', 'Premium ÷ limit. Its inverse is the payback period in years.'],
      ['co-participation', 'A share of the layer the cedent keeps itself, e.g. 10%, so it stays interested in the size of the loss.']
    ]
  },
  visual: {
    title: 'Loss-layering calculator',
    caption: 'Pick a structure, set its terms and drag the loss. The bar shows who pays which part: the cedent’s net share in grey, each reinsurance layer in colour. Try a loss just below the retention, then one above the top of the cover, and compare how a quota share and an excess-of-loss tower treat the same large loss.'
  },
  gotchas: [
    { trap: 'Reading “10m xs 5m” as “pays up to 10m”', why: 'The limit is the <b>height</b> of the layer, not its top. A 10m xs 5m layer pays losses between 5m and 15m. A 12m loss recovers 7m, not 5m and not 10m.', code: 'recovery = min(max(loss - retention, 0), limit)', lang: 'text', fix: 'Store retention and limit, derive the exhaustion point. Unit-test the four cases: below retention, inside the layer, exactly at the top, above the top.' },
    { trap: 'Applying covers in the wrong order', why: 'A typical property programme runs: facultative first, then surplus or quota share, then per-risk XoL on what is left, then catastrophe XoL on the sum of net retained losses of the event. Applying the cat cover to gross losses overstates recoveries by a large amount.', fix: 'Model an explicit <b>inuring order</b> per programme and feed each cover the loss net of everything before it. Take the order from the wording. Do not hard-code it.' },
    { trap: 'Surplus share from the wrong sum insured', why: 'The cession percentage of a risk is fixed when the risk is ceded, from its sum insured (or its probable maximum loss, if the treaty says so) at that time. Recomputing it at claim time from a later, endorsed sum insured changes history.', fix: 'Persist the cession percentage per risk and per period with an effective date. A sum-insured change creates a new cession version from the endorsement date onward.' },
    { trap: 'Forgetting that a layer runs out', why: 'A catastrophe layer usually has one or two <b>reinstatements</b>. With one reinstatement, the layer pays at most twice its limit in the contract year. A system that computes each event on its own keeps booking recoveries for the third storm.', fix: 'Keep a running annual balance per layer: limit used, limit reinstated, reinstatements left. Calculate each new loss against that balance, inside a transaction that locks the layer row.' },
    { trap: 'Per risk vs per event confusion', why: 'A storm that damages 3 000 houses for 20 000 each never touches a <b>per-risk</b> XoL with a 1m retention: no single risk exceeds it. Only the <b>per-event</b> cover, which adds the losses together, responds. The reverse holds for one large factory fire.', fix: 'Carry both a risk id and a catastrophe event id on every claim. The treaty’s <code>basis</code> (PER_RISK, PER_EVENT, ANNUAL_AGGREGATE) decides which key the losses are grouped by before the layer formula runs.' },
    { trap: 'Ignoring the event definition', why: 'What counts as “one event” is contractual. An <b>hours clause</b> limits one event to losses within a time window (often 72 hours for windstorm and 168 hours for flood; the wording decides). Two storms five days apart are two events with two retentions.', fix: 'Do not hard-code windows. Store them per treaty and peril, and let a claims user assign the event with the system proposing a split. Keep the assignment auditable, because it moves millions.' }
  ],
  scenarios: [
    { title: 'Recoveries overstated after a windstorm series', symptom: 'Three storms cross the country in ten days. The system reports one event of 48m and a 38m recovery from the 40m xs 10m catastrophe cover. The reinsurers reject the cash call.', cause: 'All claims were coded to one event. Under the hours clause the storms are three events (14m, 22m and 12m), each with its own 10m retention: recoveries of 4m, 12m and 2m, 18m in total.', fix: 'Capture the date of loss per claim and group by contractual event window. Give claims handlers a tool to assign claims to events, and recompute recoveries when the assignment changes. Report on both bases until the event definition is agreed with the lead reinsurer.' },
    { title: 'Layer exhausted, recoveries still booked', symptom: 'In an active hurricane season the ledger shows 30m recovered from a layer with a 10m limit and one reinstatement.', cause: 'Each event was calculated independently with <code>min(max(loss − retention, 0), limit)</code>. Nobody tracked the annual aggregate: limit plus one reinstatement = 20m maximum.', fix: 'Add a per-layer annual ledger (used, reinstated, remaining) and compute recoveries in event-date order against it. Book the reinstatement premium in the same step. Reverse the 10m and add a reconciliation that fails the close if recoveries exceed limit × (1 + reinstatements).' },
    { title: 'Large risk silently kept net', symptom: 'A warehouse fire costs 9m. The surplus treaty (retention 1m, 4 lines) pays only 4/9 of it. The cedent expected to keep 1m and finds a net loss of 5m.', cause: 'The sum insured was 9m, above the automatic capacity of 5m (1m retention + 4m surplus). The 4m above capacity needed <b>facultative</b> cover, which the underwriter never placed. The policy system did not check.', fix: 'At binding, compare each risk’s sum insured with treaty capacity and block or flag policies above it until facultative cover is recorded. Run a nightly report of risks whose net retention exceeds the underwriting guideline.' },
    { title: 'Quota share commission booked on gross premium', symptom: 'The reinsurer’s quarterly statement shows commission 7.5m; the reinsurer calculates 3m and refuses to settle.', cause: 'The 30% ceding commission was applied to 100% of the 25m premium instead of to the 40% ceded share (10m).', fix: 'Compute in a fixed sequence: ceded premium = share × subject premium; commission = rate × ceded premium. Expose both intermediate figures on the statement (see <a href="re-contract-lifecycle.html">technical accounting</a>) so the counterparty can check them.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A tower of three layers: 5m xs 5m, 10m xs 10m, 20m xs 20m. One event costs the cedent 27m. What does each layer pay and what is the cedent’s net loss (in millions)?', code: `import java.util.List;

public class Main {
    record Layer(long retention, long limit) {
        long recovery(long loss) {
            return Math.min(Math.max(loss - retention, 0), limit);
        }
    }

    public static void main(String[] a) {
        List<Layer> tower = List.of(new Layer(5, 5), new Layer(10, 10), new Layer(20, 20));
        long loss = 27, ceded = 0;
        StringBuilder sb = new StringBuilder();
        for (Layer l : tower) {
            long r = l.recovery(loss);
            ceded += r;
            sb.append(r).append(' ');
        }
        System.out.println(sb + "net=" + (loss - ceded));
    }
}`, options: ['5 10 20 net=-8', '5 10 7 net=5', '5 10 12 net=0', '22 17 7 net=-19'], answer: 1, run: true, expect: '5 10 7 net=5', explain: 'The cedent keeps the first 5. Layer 1 (5–10) is fully used: 5. Layer 2 (10–20) is fully used: 10. Layer 3 (20–40) is hit by 27 − 20 = <b>7</b>. Net = 27 − 22 = <b>5</b>. Each layer only sees its own slice of the same loss.' },
    { kind: 'predict', q: 'A surplus treaty: retention (one line) 1m, 4 lines of capacity. Four risks have sums insured of 0.8m, 2m, 5m and 8m. What percentage of each is ceded, and how much of a 600 000 loss on the 5m risk does the reinsurer pay?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static final BigDecimal LINE = new BigDecimal("1000000");
    static final BigDecimal CAPACITY = LINE.multiply(BigDecimal.valueOf(4));

    static BigDecimal ceded(BigDecimal sumInsured) {
        return sumInsured.subtract(LINE).max(BigDecimal.ZERO).min(CAPACITY);
    }

    public static void main(String[] a) {
        StringBuilder sb = new StringBuilder();
        for (String s : new String[] {"800000", "2000000", "5000000", "8000000"}) {
            BigDecimal si = new BigDecimal(s);
            sb.append(ceded(si).multiply(BigDecimal.valueOf(100))
                    .divide(si, 0, RoundingMode.HALF_UP)).append("% ");
        }
        BigDecimal si = new BigDecimal("5000000");
        BigDecimal loss = new BigDecimal("600000");
        sb.append(loss.multiply(ceded(si)).divide(si, 0, RoundingMode.HALF_UP));
        System.out.println(sb);
    }
}`, options: ['0% 50% 80% 88% 480000', '0% 50% 80% 50% 480000', '20% 50% 80% 80% 600000', '0% 100% 100% 100% 600000'], answer: 1, run: true, expect: '0% 50% 80% 50% 480000', explain: '0.8m is below the line: nothing ceded. 2m: surplus 1m of 2m = <b>50%</b>. 5m: 4m of 5m = <b>80%</b>. 8m: capacity is only 4 lines, so 4m of 8m = <b>50%</b>; the other 3m above capacity stays with the cedent unless it buys facultative cover. The 600 000 loss on the 5m risk splits 80/20: <b>480 000</b> ceded.' },
    { kind: 'predict', q: 'A cat layer has a 10m limit, a 2m premium and <b>one</b> reinstatement at 100%, pro rata as to amount. Two events hit the layer for 6m and 8m. What reinstatement premium does each trigger, and how much limit is left afterwards?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal limit = new BigDecimal("10000000");
        BigDecimal premium = new BigDecimal("2000000");
        BigDecimal available = limit;            // limit that can still be paid right now
        BigDecimal reinstLeft = limit;           // one reinstatement = one extra limit
        StringBuilder sb = new StringBuilder();
        for (String s : new String[] {"6000000", "8000000"}) {
            BigDecimal paid = new BigDecimal(s).min(available);
            BigDecimal reinstated = paid.min(reinstLeft);
            BigDecimal rip = premium.multiply(reinstated).divide(limit, 0, RoundingMode.HALF_UP);
            reinstLeft = reinstLeft.subtract(reinstated);
            available = available.subtract(paid).add(reinstated);
            sb.append(rip).append(' ');
        }
        System.out.println(sb + "remaining=" + available);
    }
}`, options: ['1200000 1600000 remaining=10000000', '2000000 2000000 remaining=6000000', '1200000 800000 remaining=6000000', '1200000 800000 remaining=0'], answer: 2, run: true, expect: '1200000 800000 remaining=6000000', explain: 'Event 1 uses 6m; reinstating 6m of a 10m limit costs 2m × 6/10 = <b>1.2m</b>. Event 2 uses 8m, but only 4m of reinstatement is left: 2m × 4/10 = <b>0.8m</b>. Over the year the layer can pay 20m at most (limit + one reinstatement); 14m is paid, so <b>6m</b> remains. In practice the reinstatement premium is netted off the claim payment.' },
    { kind: 'predict', q: 'A stop loss covers 20 points of loss ratio in excess of 80%, on 50m premium. What does it pay in a year with 47.5m of losses, and in a year with 55m?', code: `import java.math.BigDecimal;

public class Main {
    public static void main(String[] a) {
        BigDecimal premium = new BigDecimal("50000000");
        BigDecimal attach = premium.multiply(BigDecimal.valueOf(80)).divide(BigDecimal.valueOf(100));
        BigDecimal limit = premium.multiply(BigDecimal.valueOf(20)).divide(BigDecimal.valueOf(100));
        StringBuilder sb = new StringBuilder();
        for (String s : new String[] {"47500000", "55000000"}) {
            BigDecimal annualLoss = new BigDecimal(s);
            sb.append(annualLoss.subtract(attach).max(BigDecimal.ZERO).min(limit)).append(' ');
        }
        System.out.println(sb.toString().trim());
    }
}`, options: ['7500000 15000000', '7500000 10000000', '9500000 11000000', '0 5000000'], answer: 1, run: true, expect: '7500000 10000000', explain: 'The cover attaches at 80% × 50m = 40m and has a limit of 20% × 50m = 10m. Losses of 47.5m (a 95% loss ratio) recover <b>7.5m</b>. Losses of 55m (110%) would need 15m, but the limit caps it at <b>10m</b>; the cedent bears the last 5m. It is the same min/max formula, applied to the year instead of to one loss.' },
    { kind: 'concept', q: 'An insurer has a 40% quota share with 30% ceding commission. Premium is 10m and losses are 6m. What is the reinsurer’s result before its own expenses?', options: ['+0.4m', '+1.6m', '−0.8m', '+2.4m'], answer: 0, explain: 'Ceded premium 4.0m, commission 30% × 4.0m = 1.2m, ceded losses 40% × 6m = 2.4m. Result: 4.0 − 1.2 − 2.4 = <b>+0.4m</b>. The reinsurer “follows the fortunes” of the cedent: same 60% loss ratio, and its margin depends on the commission.' },
    { kind: 'concept', q: 'A hailstorm causes 4 000 motor claims of about 3 000 each (12m in total). Which cover responds?', options: ['Per-risk XoL 2m xs 1m', 'Catastrophe XoL 20m xs 5m, per event', 'Neither: hail is always excluded', 'Both, each for its full limit'], answer: 1, explain: 'No single risk loses more than 1m, so the per-risk cover is never touched. The per-event cover adds all claims from the storm: 12m − 5m = <b>7m</b> recovered. This is why claims need an event code.' },
    { kind: 'concept', q: 'Which statement about how reinsurance premium is set is correct?', options: ['Both proportional and non-proportional reinsurers receive a share of the original premium', 'Proportional: a share of the original premium, less commission. Non-proportional: a separately priced premium, usually a rate applied to the cedent’s subject premium', 'Non-proportional premium is always a fixed percentage of the limit set by regulators', 'Proportional treaties have no premium, only commission'], answer: 1, explain: 'A quota share reinsurer gets its percentage of the cedent’s own premium, so it inherits the cedent’s pricing. An XoL reinsurer prices the layer itself (expected loss to the layer plus loadings, see <a href="re-cat-pricing-capital.html">pricing</a>) and expresses it as a rate on the subject premium or as a rate on line.' }
  ],
  interview: [
    { q: 'Facultative vs treaty reinsurance?', a: '<p><b>Facultative</b>: one individual risk. The cedent chooses whether to offer it and the reinsurer underwrites and prices that risk. It is used for risks above treaty capacity, excluded from the treaty or unusual. High handling cost per risk. <b>Treaty</b>: an agreed class of business for a period. Cession and acceptance are automatic and obligatory; the reinsurer underwrites the cedent’s portfolio and underwriting quality, not each risk.</p>', fu: 'Is there something in between? Yes: facultative-obligatory treaties (the cedent may choose which risks to cede, the reinsurer must accept them) and facilities or line slips.', lvl: 'core' },
    { q: 'Proportional vs non-proportional: what really differs?', a: '<p><b>Proportional</b>: premium and losses are shared in the same ratio from the first unit of currency; the reinsurer pays ceding commission; accounts are periodic bordereaux and statements. <b>Non-proportional</b>: the reinsurer pays only above a retention; premium is separately priced; there is no proportional link between premium share and loss share. Proportional gives capital relief and capacity. Non-proportional gives protection against severity and accumulation at a lower premium volume.</p>', lvl: 'core' },
    { q: 'Walk me through a quota share with numbers.', a: '<p>40% quota share, 30% commission. The cedent writes 10m premium: it cedes 4m and receives 1.2m commission, so 2.8m of cash goes to the reinsurer before claims. A 1m loss: the reinsurer pays 400 000. If the year’s losses are 6m, the reinsurer pays 2.4m and earns 4.0 − 1.2 − 2.4 = 0.4m. Both parties have the same loss ratio. Simple to administer, but it cedes profitable small risks along with the large ones.</p>', lvl: 'core' },
    { q: 'How does a surplus treaty work and why use it instead of a quota share?', a: '<p>The cedent sets a retention per risk (a line), say 1m, and the treaty gives capacity in lines, say 4 lines = 4m. For each risk: ceded amount = min(max(sum insured − 1m, 0), 4m), and cession % = ceded ÷ sum insured. 0.8m risk: 0%. 2m: 50%. 5m: 80%. That percentage then applies to that risk’s premium and losses. The cedent keeps all the small, predictable risks and homogenises its net portfolio: the largest net exposure per risk is one line. The price is administration: a cession record per risk.</p>', fu: 'What about a risk of 8m? Capacity is exceeded: 4m ceded (50%), 4m kept unless facultative cover is bought for the top 3m.', lvl: 'core' },
    { q: 'Per-risk XoL vs catastrophe XoL?', a: '<p>Same formula, different thing being measured. <b>Per risk</b>: retention and limit apply to the loss on each individual risk (one building). It protects against large single losses. <b>Catastrophe / per event</b>: retention and limit apply to the sum of all net losses from one event (a storm, an earthquake) as defined by the event clause. It protects against accumulation. Cat covers usually sit after per-risk recoveries: they protect the net retained account.</p>', lvl: 'core' },
    { q: 'Explain layers, attachment and exhaustion using a tower.', a: '<p>Layer 1: 5m xs 5m (attaches 5m, exhausts 10m). Layer 2: 10m xs 10m (10–20m). Layer 3: 20m xs 20m (20–40m). A 27m event: cedent 5m, layer 1 pays 5m, layer 2 pays 10m, layer 3 pays 7m. Why layers and not one 35m xs 5m cover? Low layers are hit often (“working layers”) and priced on experience; high layers are remote and priced on models, and different reinsurers want different parts. Each layer has its own price, panel and reinstatement terms.</p>', lvl: 'core' },
    { q: 'What are reinstatements and how is a reinstatement premium calculated?', a: '<p>After a loss uses part of a layer’s limit, a reinstatement restores it for the rest of the period. The number is limited (catastrophe layers often have one). The premium is commonly <b>pro rata as to amount</b>: original premium × (amount reinstated ÷ limit) × reinstatement percentage. Example: 10m limit, 2m premium, 6m loss, 100%: 2m × 6/10 = 1.2m. Some wordings add <b>pro rata as to time</b> (× remaining share of the period). Maximum recovery in the year = limit × (1 + number of reinstatements).</p>', fu: 'How is it paid? Usually deducted from the claim payment, so the cedent receives 6m − 1.2m.', lvl: 'deep' },
    { q: 'What is a stop loss and why is it rarely offered?', a: '<p>An annual aggregate cover expressed in loss-ratio points: e.g. 20% xs 80% pays when the year’s loss ratio exceeds 80%, up to 100%. It protects the bottom line against frequency and severity alike. Reinsurers are cautious: the cedent controls pricing and claims handling, so a stop loss can end up covering poor underwriting. It is common for crop and hail, less so elsewhere. The cedent normally has to keep a share of the layer.</p>', lvl: 'deep' },
    { q: 'What do rate on line and payback period tell you?', a: '<p>ROL = premium ÷ limit. A 10m layer for 2m premium has a 20% ROL and a payback of 1 ÷ 0.20 = 5 years: after a total loss the reinsurer needs five loss-free years of premium to get its money back. Low ROL (2%) means a remote layer, roughly a 1-in-50-year payback. Comparing ROL with the modelled probability of loss (loss on line) shows the margin; see <a href="re-cat-pricing-capital.html">Cat modelling, pricing & capital</a>.</p>', lvl: 'core' },
    { q: 'How would you design the recovery calculation in a system?', a: '<ul><li>A <code>Cover</code> abstraction with one function: given a loss context (risk, event, year-to-date), return the ceded amount.</li><li>A programme = ordered list of covers (the <b>inuring order</b>); each receives the loss net of earlier recoveries.</li><li>Grouping key per cover: risk, event or year.</li><li>State per layer and contract year: limit used, reinstated, annual aggregate deductible used.</li><li>Deterministic and re-runnable: recalculating after a reserve change must produce a delta. Store calculation inputs and version for audit.</li></ul>', fu: 'How do you make it idempotent? Key each calculation by (claim movement id, treaty version). A rerun overwrites its own result instead of adding a second recovery.', lvl: 'deep' },
    { q: 'What is an hours clause and why should a developer care?', a: '<p>It defines “one loss occurrence” for catastrophe covers by duration and sometimes geography: all losses from the same peril within, for instance, 72 consecutive hours count as one event, and the cedent may choose when the window starts. One retention and one limit apply per event, so the definition changes the recovery. For systems: the date and time of loss, peril and location must be reliable per claim, and event assignment must be editable and audited.</p>', lvl: 'deep' },
    { q: 'What are an annual aggregate deductible and an annual aggregate limit?', a: '<p><b>AAD</b>: the cedent first absorbs a stated amount of otherwise recoverable losses in the year before the layer pays anything. It removes expected, frequent losses and cuts the price. <b>AAL</b> (annual aggregate limit): the most the layer pays in the year, an alternative way to express limited reinstatements. Both need year-to-date state per layer, so losses must be processed in a defined order.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Covers as a sealed type (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

/** What the cover is asked: one loss amount on the cover's own basis (risk, event or year). */
sealed interface Cover permits QuotaShare, Surplus, ExcessOfLoss, StopLoss {
    BigDecimal ceded(BigDecimal loss);
}

record QuotaShare(BigDecimal share) implements Cover {                 // 0.40
    public BigDecimal ceded(BigDecimal loss) { return loss.multiply(share); }
}

/** The cession share is fixed per risk at inception from its sum insured. */
record Surplus(BigDecimal line, int lines, BigDecimal sumInsured) implements Cover {
    BigDecimal cessionShare() {
        BigDecimal cededSi = sumInsured.subtract(line).max(BigDecimal.ZERO)
                .min(line.multiply(BigDecimal.valueOf(lines)));
        return cededSi.divide(sumInsured, 10, RoundingMode.HALF_UP);
    }
    public BigDecimal ceded(BigDecimal loss) { return loss.multiply(cessionShare()); }
}

record ExcessOfLoss(BigDecimal retention, BigDecimal limit, BigDecimal coParticipation) implements Cover {
    public BigDecimal ceded(BigDecimal loss) {
        BigDecimal inLayer = loss.subtract(retention).max(BigDecimal.ZERO).min(limit);
        return inLayer.multiply(BigDecimal.ONE.subtract(coParticipation));   // cedent keeps e.g. 10%
    }
}

record StopLoss(BigDecimal subjectPremium, BigDecimal attachRatio, BigDecimal limitRatio) implements Cover {
    public BigDecimal ceded(BigDecimal annualLoss) {
        return annualLoss.subtract(subjectPremium.multiply(attachRatio)).max(BigDecimal.ZERO)
                .min(subjectPremium.multiply(limitRatio));
    }
}

final class Programme {
    /** Inuring order: each cover sees the loss net of the covers before it. */
    static BigDecimal net(BigDecimal loss, java.util.List<Cover> inOrder) {
        BigDecimal net = loss;
        for (Cover c : inOrder) net = net.subtract(c.ceded(net));
        return net.setScale(2, RoundingMode.HALF_UP);
    }
}`, note: 'A real engine also carries year-to-date state per layer (reinstatements, aggregate deductible). The sealed type keeps the switch over structures exhaustive.' },
    { title: 'Layers and per-event recoveries (Postgres)', lang: 'sql', code: `CREATE TABLE layer (
  layer_id        bigint PRIMARY KEY,
  treaty_id       bigint NOT NULL,
  layer_no        int    NOT NULL,
  basis           text   NOT NULL CHECK (basis IN ('PER_RISK','PER_EVENT','ANNUAL_AGGREGATE')),
  retention       numeric(18,2) NOT NULL,
  limit_amount    numeric(18,2) NOT NULL,
  reinstatements  int    NOT NULL DEFAULT 0,
  currency        char(3) NOT NULL,
  UNIQUE (treaty_id, layer_no)
);

-- Recovery per event and layer for one cat treaty.
-- net_claim = the cedent's loss after proportional and per-risk recoveries.
WITH event_loss AS (
  SELECT cat_event_id, sum(net_incurred) AS loss
  FROM net_claim
  WHERE cat_event_id IS NOT NULL AND uw_year = 2026
  GROUP BY cat_event_id
)
SELECT e.cat_event_id, l.layer_no, e.loss,
       least(greatest(e.loss - l.retention, 0), l.limit_amount) AS recovery
FROM event_loss e
JOIN layer l ON l.treaty_id = 4711 AND l.basis = 'PER_EVENT'
ORDER BY e.cat_event_id, l.layer_no;`, note: 'least(greatest(loss − retention, 0), limit) is the whole XoL formula. The annual cap needs the next tab.' },
    { title: 'Annual cap check: limit × (1 + reinstatements)', lang: 'sql', code: `-- Reconciliation: booked recoveries per layer and contract year must never
-- exceed the limit times (1 + number of reinstatements).
SELECT l.layer_id, r.uw_year,
       sum(r.recovery)                           AS recovered,
       l.limit_amount * (1 + l.reinstatements)   AS annual_max
FROM recovery r
JOIN layer l USING (layer_id)
GROUP BY l.layer_id, r.uw_year, l.limit_amount, l.reinstatements
HAVING sum(r.recovery) > l.limit_amount * (1 + l.reinstatements);` }
  ]
});
