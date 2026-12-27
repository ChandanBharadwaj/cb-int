IA.register({
  track: 'domain',
  slug: 're-life-health',
  title: 'Life & health reinsurance',
  tagline: 'Property reinsurance asks “what happens this year?”. Life reinsurance asks “what happens to these 10 000 people over the next <b>30 years</b>?”. The risks are dying too early, living too long, falling ill, and customers simply <b>stopping to pay</b>. The data is one row per person, every month.',
  tldr: {
    problem: 'Developers who know property treaties meet a life treaty and nothing fits. The premium changes every birthday. The sum at risk shrinks although the sum insured does not. The cedent can take the business back after some years. And the “bordereau” is a file with every living policyholder in it, sent again each month.',
    model: 'Four risks: <b>mortality</b> (death), <b>morbidity</b> (illness, disability), <b>longevity</b> (long life), <b>lapse</b> (policy stopped by the customer). Two main contract families: <b>yearly renewable term</b> (YRT) buys only the death risk, year by year, on the <b>net amount at risk</b>. <b>Coinsurance</b> shares the whole policy: premium, expenses, claims and reserves. <b>Modified coinsurance</b> shares everything but leaves the reserves with the cedent.',
    hook: '“YRT rents out the mortality risk. Coinsurance sells a slice of the policy. Modco sells the slice but the <b>money stays in the cedent’s vault</b>.”',
    facts: [
      { v: 'NAR = sum assured − reserve', l: 'net amount at risk: what the insurer really loses when the person dies, and the base of a YRT premium' },
      { v: '1 082 claims', l: 'classic full-credibility standard: with that many expected claims, the observed count is within ±5% of the truth with 90% probability, (1.645 ÷ 0.05)²' },
      { v: '100%', l: 'actual ÷ expected claims when experience exactly matches the assumption; 85% means 15% fewer claims than priced' }
    ]
  },
  intro: {
    what: 'A <b>life insurer</b> promises a fixed sum if a person dies, or an income while a person lives or is ill. The promise can last 20, 30 or 50 years, and the insurer cannot raise the price or cancel because the person got sick. A <b>life reinsurer</b> takes part of that promise. It brings three things a small insurer lacks: statistics on millions of lives, capital, and medical <b>underwriting</b> rules (which applicants to accept, and at what price). The general vocabulary (cedent, gross, net) is in <a href="re-insurance-basics.html">Insurance & why reinsurance exists</a>. The accounting for long contracts is in <a href="re-ifrs17-finance.html">IFRS 17 & reinsurance finance</a>.',
    analogy: { icon: '🕯️', title: 'A shop that sells candles that must all burn 30 years', text: 'You sell 10 000 candles and promise a refund if one goes out early (mortality). You also sell another kind that must be refilled for as long as it burns (longevity). Some buyers throw theirs away and stop paying the monthly fee (lapse). One candle tells you nothing. A very large box burns in a predictable pattern, and the people with the largest box know the pattern best. That is the reinsurer.' },
    steps: [
      { t: 'Know the products', d: '<b>Term life</b>: pays if death occurs within, say, 20 years; nothing at the end. <b>Whole life</b>: pays whenever death occurs, so a payment is certain and a savings reserve builds up. <b>Annuity</b>: pays an income until death. <b>Disability income</b>, <b>critical illness</b>, <b>medical</b> and <b>long-term care</b> are the health products.' },
      { t: 'Start from a life table', d: 'A <b>life table</b> gives <b>q<sub>x</sub></b>: the probability that a person aged x dies within one year. Expected claims = lives × q<sub>x</sub> × sum assured. Take 10 000 people aged 50 with 200 000 each and q = 0.30%: 30 expected deaths, 6.0m of expected claims.' },
      { t: 'Decide what is kept', d: 'The cedent keeps up to a <b>retention per life</b>, say 250 000. On a 1 000 000 policy 75% is ceded. The retention is per <b>person</b>, so all policies on the same life must be added first.' },
      { t: 'Choose the contract form', d: '<b>YRT</b> for pure death cover. <b>Coinsurance</b> to share everything, including the cost of selling the policy. <b>Modco</b> when the cedent wants to keep the assets. <b>Non-proportional</b> covers (catastrophe, stop loss) exist too and work as in <a href="re-treaty-types.html">Treaty types</a>.' },
      { t: 'Underwrite the applicants', d: 'Below agreed limits the cedent accepts applicants on its own, following the reinsurer’s <b>underwriting manual</b> (<b>automatic</b> cession). Larger or unusual cases are sent to the reinsurer for a decision (<b>facultative</b>). A person with extra risk is <b>rated</b>: “+50% mortality”.' },
      { t: 'Administer month by month', d: 'Each month the cedent sends the <b>in-force file</b> (all policies still alive) and the movements: new, changed, lapsed, dead. This is <b>seriatim</b> data: one row per policy. Premium is calculated from it.' },
      { t: 'Compare actual with expected', d: 'An <b>experience study</b> divides actual claims by expected claims (<b>A/E</b>) per age, sex, smoker status and policy year. It decides whether rates, reserves and future prices are right.' },
      { t: 'Live with it, or end it', d: 'New business can be closed, but reinsured policies stay to the end. The exceptions are <b>recapture</b> (the cedent takes the business back under agreed conditions) and the sale of a whole <b>in-force block</b>.' }
    ],
    widget: 're-life-health-intro',
    terms: [
      ['mortality / morbidity', 'The rate at which people die / become ill or disabled.'],
      ['longevity risk', 'The risk that people live longer than assumed, so annuities are paid for longer.'],
      ['lapse', 'The customer stops paying and the policy ends. Early lapse means the selling cost is never earned back.'],
      ['sum assured / face amount', 'The amount payable on death.'],
      ['reserve', 'Money held for future promises. In a level-premium policy the early premiums are higher than the early risk; the difference is saved up.'],
      ['net amount at risk (NAR)', 'Sum assured minus reserve. On death the reserve is released, so only the difference is a loss.'],
      ['YRT', 'Yearly renewable term reinsurance. Premium = ceded NAR × a rate for this year’s age. The name is historical: the treaty itself normally runs on.'],
      ['allowance', 'The reinsurer’s contribution to the cedent’s commission and expenses under coinsurance. High in year 1, low later. The life word for ceding commission.'],
      ['A/E', 'Actual claims ÷ expected claims, by number of lives or by amount.'],
      ['recapture', 'The cedent’s right to take reinsured policies back, normally only after a number of years and for the whole block.'],
      ['seriatim', 'Policy by policy (“in series”), as opposed to grouped or summarised data.'],
      ['anti-selection', 'People who know they are at higher risk buy more cover or keep it longer. After a price rise the healthy leave and the ill stay.']
    ]
  },
  visual: {
    title: 'YRT or coinsurance: whose money, in which year?',
    caption: 'The model follows 1 000 people who buy 20-year level-premium term cover of 500 000 at age 45. Half is reinsured by default. Bars show the <b>reinsurer’s</b> cash flow in each policy year: premium minus allowance minus claims. The two lines show what is left over time after setting aside reserves, for both contract forms. Click a year to see how it is built. Switch the contract form, then raise early lapses and watch who suffers: under coinsurance the reinsurer paid the selling cost in year 1 and needs the policies to stay. All rates are simple made-up assumptions, chosen to show the shape.'
  },
  gotchas: [
    { trap: 'Charging YRT on the sum assured', why: 'A whole-life policy of 1 000 000 with a reserve of 120 000 has a net amount at risk of 880 000. Charging on the full sum overbills by 14%, and the error grows every year as the reserve grows.', fix: 'Send the reserve (or an agreed NAR schedule) per policy with each in-force file. NAR = sum assured − reserve, ceded NAR = share × NAR. The treaty states which reserve and at which date; store that as a parameter.' },
    { trap: 'Retention per policy instead of per life', why: 'One person buys four policies of 200 000. Each is below the 250 000 retention, so none is ceded. The cedent holds 800 000 on one life. The same happens at the reinsurer when several cedents cede the same person.', fix: 'Build a person key across policies (name, date of birth, national id where allowed) and aggregate before applying the retention. Reinsurers run the same check across cedents. The matching methods are those of <a href="sanc-entity-resolution.html">entity resolution</a>.' },
    { trap: 'Treating lapse as good news', why: '“Fewer policies, fewer claims” is true only for the claim side. Under coinsurance the reinsurer paid a large first-year allowance and earns it back over years. A lapse in year 2 is a loss. For some products with low premiums and rich late benefits (<b>lapse-supported</b> business) the opposite holds: the insurer loses when <b>too few</b> people lapse.', fix: 'Report lapses per product and policy duration against the pricing assumption, with the money effect, not only the count. Agree clawback of allowances on very early lapses in the treaty.' },
    { trap: 'A/E by count looks fine, by amount does not', why: '95 deaths against 100 expected is 95%. If the five largest policies are among them, claims by amount can be 130% of expected. People with large sums can also behave differently from the average.', fix: 'Always show both. Split by sum band. Put the number of claims next to each ratio: with 30 expected deaths, one standard deviation is √30 ≈ 5.5, or 18%, so 85% proves nothing.' },
    { trap: 'Exposure counted wrongly in an experience study', why: 'A person who joined on 1 October was exposed for three months of that year, not twelve. Counting everyone in the year-end file as a full year overstates the expected claims and makes mortality look too good. Deaths and lapses that left the file are easily missed altogether.', fix: 'Calculate exposure in days from policy start, end and movement dates. Reconcile: opening in-force + new − lapses − deaths − maturities = closing in-force, for lives and for amounts, before anyone computes a ratio.' },
    { trap: 'Late death claims in the current study', why: 'Deaths of the last months are often not yet reported. The latest period then shows a beautiful A/E that worsens by itself later.', fix: 'Cut the study off some months before today or add an allowance for incurred but not reported claims (the idea is explained in <a href="re-reserving-claims.html">Claims & reserving</a>). Label the last quarter “incomplete”.' },
    { trap: 'Assuming lives are independent', why: 'A pandemic hits every portfolio in every country in the same months. A life book that looks perfectly diversified on ordinary mortality has one shared exposure. Group policies add a second one: hundreds of employees in one building.', fix: 'Treat pandemic as an accumulation scenario with its own limit, next to group concentrations by address. Offsets exist (annuity books gain when mortality rises) but only partly, because the ages differ. See <a href="re-underwriting-exposure.html">Underwriting & exposure</a>.' },
    { trap: 'Health data copied like any other column', why: 'Medical reports, diagnoses and test results fall under the strictest privacy rules: in the EU they are a <b>special category</b> of personal data (GDPR Article 9). A test database with real seriatim data is a reportable incident in waiting.', fix: 'Separate medical evidence from policy data, restrict by purpose, log each access, delete by schedule, use synthetic data in test. Send the reinsurer only what the treaty needs: often a policy number and a rating, not the diagnosis.' }
  ],
  scenarios: [
    { title: 'The YRT invoice jumps 9% in one month', symptom: 'The June premium for a block is 9% above May. No large new business was sold. The cedent disputes the invoice.', cause: 'The cedent upgraded its administration system. The new in-force file leaves the reserve column empty for whole-life policies, and the loader read empty as zero. Net amount at risk became the full sum assured.', fix: 'Treat a missing reserve as an error, not as 0. Compare each file with the previous month per policy: a reserve that falls to zero while the policy is still active is rejected. Add a total-level tolerance check, for example ceded NAR may not move more than 2% unless new business and lapses explain it.', fixCode: `SELECT cur.policy_no, prev.reserve AS last_month, cur.reserve AS this_month
FROM   inforce_snapshot cur
JOIN   inforce_snapshot prev
  ON   prev.treaty_id = cur.treaty_id AND prev.policy_no = cur.policy_no
 AND   prev.as_at = cur.as_at - interval '1 month'
WHERE  cur.as_at = DATE '2026-06-01'
AND    cur.status = 'ACTIVE'
AND    prev.reserve > 0
AND   (cur.reserve IS NULL OR cur.reserve = 0);`, lang: 'sql' },
    { title: 'Deaths found for policies that were never reported', symptom: 'A claim for 750 000 arrives. The reinsurer finds no matching policy in any in-force file, so it has never received a premium for it. The cedent says the cover was automatic under the treaty.', cause: 'The policy was issued with an unusual product code. The cedent’s extract filtered on a fixed list of codes, and nobody compared the extract with the full policy system. The treaty has an <b>errors and omissions</b> clause that puts honest mistakes right, so cover may still exist against back premium.', fix: 'Reconcile both ways: every policy issued under a covered product must be ceded, retained or explicitly excluded. Ask the cedent for total counts and sums by product next to the extract. On a claim without a policy, open an investigation case; do not simply reject.' },
    { title: 'Mortality improves by 12%, on paper', symptom: 'An experience study shows an A/E of 88%, down from 100%. The pricing team wants to cut rates.', cause: 'The study joined claims to the current in-force file. People who died are not in that file, and 12% of the claims found no match and were silently dropped by an inner join.', fix: 'Base the study on a policy history, not on a current snapshot. Use a left join from claims to policies and fail when unmatched claims exceed a small tolerance. Reconcile the claims in the study with the claims paid in the ledger for the same period before publishing any ratio.' },
    { title: 'Recapture requested for the good half', symptom: 'After ten years a cedent raises its retention from 250 000 to 1 000 000 and asks to recapture. The list contains only standard lives. The rated ones stay with the reinsurer.', cause: 'The clause allows recapture after ten years when the retention is raised, for <b>all</b> eligible policies of the treaty. Someone at the cedent filtered on health class. Selecting only healthy lives would leave the reinsurer with the bad risks at average rates.', fix: 'Compute the eligible list from the treaty rule (duration, issue years, uniform retention increase) on the reinsurer’s side and compare it with the request. Settle any final amounts due under the treaty. Record recaptured policies with their own end reason so that they do not appear as lapses in the next study.' }
  ],
  puzzles: [
    { kind: 'predict', q: '10 000 people aged 50, sum assured 200 000 each. Mortality is 0.30% in year 1 and 0.33% in year 2. After the deaths of year 1, 5% of the survivors lapse. What are the expected claims in each year?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal lives = new BigDecimal("10000");
        BigDecimal sum = new BigDecimal("200000");
        BigDecimal[] q = { new BigDecimal("0.0030"), new BigDecimal("0.0033") };
        BigDecimal stay = new BigDecimal("0.95");          // 5% lapse at the end of the year
        StringBuilder sb = new StringBuilder();
        for (BigDecimal qx : q) {
            BigDecimal deaths = lives.multiply(qx);
            sb.append(deaths.multiply(sum).setScale(0, RoundingMode.HALF_UP)).append(' ');
            lives = lives.subtract(deaths).multiply(stay);
        }
        System.out.println(sb + "left=" + lives.setScale(0, RoundingMode.HALF_UP));
    }
}`, options: ['6000000 6600000 left=9000', '6000000 6251190 left=8968', '6000000 6580200 left=9438', '30 31 left=8968'], answer: 1, run: true, expect: '6000000 6251190 left=8968', explain: 'Year 1: 10 000 × 0.0030 = 30 deaths, <b>6.0m</b>. Survivors: 9 970 × 0.95 = 9 471.5. Year 2: 9 471.5 × 0.0033 = 31.26 deaths, <b>6 251 190</b>. Mortality per person rose 10%, claims rose only 4%, because lapses and deaths shrink the group. This is called a <b>decrement</b> table: death and lapse both remove people.' },
    { kind: 'predict', q: 'A whole-life policy of 1 000 000 with a cedent retention of 250 000, so 75% is ceded. In policy year 10 the reserve is 120 000 and the YRT rate for the person’s age is 2.40 per 1 000 of net amount at risk. What annual reinsurance premium is due, and what would the wrong base (full sum assured) give?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static final BigDecimal THOUSAND = new BigDecimal("1000");

    static BigDecimal yrt(BigDecimal atRisk, BigDecimal share, BigDecimal ratePerMille) {
        return atRisk.multiply(share).multiply(ratePerMille)
                .divide(THOUSAND, 2, RoundingMode.HALF_UP);
    }

    public static void main(String[] a) {
        BigDecimal sum = new BigDecimal("1000000"), retention = new BigDecimal("250000");
        BigDecimal reserve = new BigDecimal("120000"), rate = new BigDecimal("2.40");
        BigDecimal share = sum.subtract(retention).divide(sum, 6, RoundingMode.HALF_UP);
        System.out.println(yrt(sum.subtract(reserve), share, rate) + " " + yrt(sum, share, rate));
    }
}`, options: ['1800.00 1584.00', '2112.00 2400.00', '1584.00 1800.00', '1512.00 1800.00'], answer: 2, run: true, expect: '1584.00 1800.00', explain: 'Net amount at risk = 1 000 000 − 120 000 = 880 000. Ceded 75% = 660 000. 660 × 2.40 = <b>1 584</b>. On the full sum it would be 1 800, or 14% too much. 1 512 comes from a different method (retention held constant at 250 000, so 880 000 − 250 000 = 630 000 is ceded). Both methods exist; the treaty says which one applies.' },
    { kind: 'predict', q: 'An experience refund gives the cedent 50% of the reinsurer’s profit: premium − claims − 10% of premium for expenses − losses brought forward. Two years: (premium 4.0m, claims 3.9m), then (premium 4.0m, claims 2.9m). What is refunded each year?', code: `import java.math.BigDecimal;

public class Main {
    public static void main(String[] a) {
        String[][] years = { {"4000000", "3900000"}, {"4000000", "2900000"} };
        BigDecimal carried = BigDecimal.ZERO;              // losses brought forward, as a positive number
        StringBuilder sb = new StringBuilder();
        for (String[] y : years) {
            BigDecimal premium = new BigDecimal(y[0]), claims = new BigDecimal(y[1]);
            BigDecimal expenses = premium.movePointLeft(1);
            BigDecimal profit = premium.subtract(claims).subtract(expenses).subtract(carried);
            BigDecimal refund = profit.max(BigDecimal.ZERO).multiply(new BigDecimal("0.5"));
            carried = profit.min(BigDecimal.ZERO).negate();
            sb.append(refund.setScale(0)).append(' ');
        }
        System.out.println(sb.toString().trim());
    }
}`, options: ['0 350000', '50000 350000', '-150000 350000', '0 200000'], answer: 3, run: true, expect: '0 200000', explain: 'Year 1: 4.0 − 3.9 − 0.4 = −0.3m, so no refund and <b>0.3m is carried forward</b>. Year 2: 4.0 − 2.9 − 0.4 = 0.7m, minus the 0.3m = 0.4m; half is <b>200 000</b>. Forgetting the carry-forward gives 350 000. It is the life cousin of the <a href="re-contract-lifecycle.html">profit commission</a>.' },
    { kind: 'concept', q: 'A cedent sells savings-type policies and invests the reserves itself. It wants to share all risks with a reinsurer, including lapse and investment, but does not want to hand over the assets. Which form fits?', options: ['Yearly renewable term', 'Modified coinsurance (modco)', 'Catastrophe excess of loss', 'Coinsurance with transfer of reserves'], answer: 1, explain: 'Under modco the cedent keeps the reserves and the assets. The reinsurer still takes its share of the result: each period a <b>reserve adjustment</b> moves the increase in reserves, less an agreed interest on them, between the parties. It also lowers the cedent’s credit risk on the reinsurer. YRT would leave lapse and investment risk with the cedent.' },
    { kind: 'concept', q: 'In a longevity swap a pension provider pays the reinsurer fixed amounts and receives the pensions actually due. For one year the fixed leg is 10.0m plus a 0.2m fee, and the pensions actually payable are 10.4m. What moves?', options: ['The reinsurer pays 0.2m net to the pension provider', 'The pension provider pays 0.4m', 'The reinsurer pays 10.4m and receives nothing', 'Nothing moves until all members have died'], answer: 0, explain: 'More people lived than assumed. The reinsurer owes 10.4m and is owed 10.2m, so <b>0.2m net</b> is paid to the pension provider. The provider now has a known cost, and the reinsurer holds the risk that people live longer. No large sum is paid at the start, and the assets stay with the provider.' },
    { kind: 'concept', q: 'An experience study has 30 expected deaths and 24 actual ones: A/E 80%. What should you conclude?', options: ['Mortality is 20% better than priced; reduce rates', 'Mortality is probably unchanged for smokers only', 'Very little: with 30 expected deaths, random variation of about ±18% (one standard deviation) is normal', 'The data must be wrong'], answer: 2, explain: 'The standard deviation of a count of about 30 is √30 ≈ 5.5, or 18%. A result of 24 is only 1.1 standard deviations away. Actuaries weigh own experience against a larger table by <b>credibility</b>. Under the classic standard, about 1 082 claims give the experience full weight.' },
    { kind: 'concept', q: 'Which statement about recapture is right?', options: ['It is the reinsurer’s right to cancel bad policies', 'It is the cedent’s right to take the business back under treaty conditions, normally after a minimum period and without picking only the good risks', 'It happens automatically when a policy lapses', 'It is another word for the experience refund'], answer: 1, explain: 'The reinsurer spent money at the start (allowances, underwriting) and needs time to earn it back. So the treaty sets a minimum duration, often tied to a general increase in the cedent’s retention, and requires a consistent rule for all eligible policies. Exact terms differ by treaty.' }
  ],
  interview: [
    { q: 'How does life reinsurance differ from property reinsurance?', a: '<ul><li><b>Duration</b>: decades instead of one year. The reinsurer usually cannot leave the in-force business.</li><li><b>Risk drivers</b>: mortality, morbidity, longevity, lapse and interest instead of storms and fires.</li><li><b>Predictability</b>: with many lives, yearly claims are stable. The danger is a wrong <b>trend</b> or a wrong assumption, which is wrong for 30 years.</li><li><b>Data</b>: one row per insured person per month, with sensitive personal data.</li><li><b>Service</b>: underwriting manuals, medical and claims expertise, and financing are part of the deal.</li></ul>', lvl: 'core' },
    { q: 'Explain YRT, coinsurance and modco.', a: '<p><b>YRT</b>: the reinsurer covers only the death risk. Premium = ceded net amount at risk × an age-dependent rate; normally no or a small allowance; the cedent keeps reserves, lapse and investment risk.</p><p><b>Coinsurance</b>: the reinsurer takes a percentage of the whole policy: premium, claims, reserves. It pays <b>allowances</b> towards commission and expenses, typically very high in year 1.</p><p><b>Modco</b>: as coinsurance, but reserves and assets stay with the cedent. A periodic <b>reserve adjustment</b> replaces the transfer.</p>', fu: 'Compute a modco adjustment. Reserves on the ceded part grow from 10.0m to 11.5m and the agreed interest rate is 4%. Adjustment = increase 1.5m − interest 0.4m = 1.1m, paid by the reinsurer to the cedent. If reserves fall, the sign turns.', lvl: 'core' },
    { q: 'What is the net amount at risk and why does it shrink?', a: '<p>With a level premium the customer pays too much in young years and too little in old years. The surplus builds a reserve. When the person dies, the insurer pays the sum assured but no longer needs the reserve, so its loss is <b>sum assured − reserve</b>. As the reserve grows, the net amount at risk falls. For pure term cover the reserve stays small, and the net amount at risk stays close to the sum assured. For whole life it falls steadily.</p>', lvl: 'core' },
    { q: 'What is a life table and how do you turn it into a claims forecast?', a: '<p>A table of q<sub>x</sub>, the one-year probability of death by age, split by sex, smoker status and often by <b>policy duration</b> (people who passed a medical check last year die less often than others of the same age; this <b>select</b> effect wears off). Forecast: start with the lives in force, multiply by q<sub>x</sub> for deaths, by the sum at risk for the amount, remove deaths and lapses, move everyone one year on, and repeat. On top comes <b>mortality improvement</b>: an assumption that q falls over calendar time.</p>', lvl: 'core' },
    { q: 'Mortality, longevity, morbidity, lapse: how does a reinsurer lose money on each?', a: '<ul><li><b>Mortality</b>: more deaths than priced, slowly (trend) or suddenly (pandemic).</li><li><b>Longevity</b>: annuitants live longer. The error compounds over many years.</li><li><b>Morbidity</b>: more disability claims, or claims that last longer; strongly linked to the economy and to claims management.</li><li><b>Lapse</b>: too many early lapses (acquisition cost not recovered), a <b>mass lapse</b> event, or too few lapses on lapse-supported products.</li></ul>', fu: 'Do mortality and longevity hedge each other? Partly. A pandemic that hurts a term book relieves an annuity book, but the insured groups differ in age, country and sum.', lvl: 'core' },
    { q: 'What is an experience study and what data does it need?', a: '<p>Actual claims divided by expected claims for the same exposure, per cell: age band, sex, smoker, duration, product, sum band, calendar year. It needs a complete policy <b>history</b> (start, changes, end and reason), claims with date of death, and the assumption table. <b>Exposure</b> is measured in time: 0.25 years for a policy active for one quarter. Results are read by lives and by amount and weighted by credibility. Example: expected 6.0m, actual 5.1m → 85%.</p>', fu: 'What is the first check? That the movement of the in-force file closes: opening + new − exits = closing, for lives and amounts.', lvl: 'core' },
    { q: 'What do automatic and facultative mean in life reinsurance?', a: '<p><b>Automatic</b>: every policy that meets the treaty conditions, up to an automatic <b>binding limit</b>, is ceded without asking. <b>Facultative</b>: the case is submitted, because of its size, its medical history or the cedent’s wish for a second opinion, and the reinsurer gives an individual decision. In between is <b>facultative-obligatory</b>: the cedent may choose, the reinsurer must accept. A second limit, the <b>jumbo limit</b>, looks at all cover in force on the person in the whole market; above it a case must go facultative.</p>', lvl: 'deep' },
    { q: 'How does automated underwriting work, and where does AI fit?', a: '<p>The applicant answers a digital questionnaire whose next question depends on the last answer (<b>reflexive</b> questions). A rules engine built from the underwriting manual gives accept, accept with loading, exclude, decline or <b>refer</b> to a human. Rules are versioned and every decision stores the rule version and the answers used. Language models help with the unstructured part: a Python agent reads a 60-page medical report, extracts conditions, dates and values <b>with the page as evidence</b>, and drafts a summary for the underwriter. It should not decide by itself.</p><p>In the EU, AI systems for risk assessment and pricing of natural persons in life and health insurance are listed as <b>high-risk</b> in Annex III of the AI Act. After the 2026 amendment those duties are reported to apply from 2 December 2027; check the current text.</p>', fu: 'How do you test it? A golden set of past cases with expert decisions, measured per condition and per applicant group, plus a random sample of auto-accepted cases reviewed by humans.', lvl: 'deep' },
    { q: 'Which attributes may not be used, and why does that reach the data model?', a: '<p>It depends on the country. In the EU, premiums and benefits for new contracts have had to be the same for men and women since 21 December 2012, after a ruling of the EU Court of Justice (the Test-Achats case). Several countries restrict <b>genetic test</b> results in life underwriting, for example by an agreement between industry and government in the UK. In the US the federal genetic non-discrimination act (GINA) covers health insurance and employment, not life insurance; some states add rules.</p><p>So the system needs a rule table by jurisdiction and effective date for “may be collected”, “may be used for pricing” and “may be passed on”. The reinsurer may still use sex internally to estimate its risk while the customer price must be neutral. Check the current national rule each time.</p>', lvl: 'deep' },
    { q: 'What are financing and capital-relief treaties?', a: '<p>Selling a policy costs more in year 1 than the premium brings, and the insurer must also set up reserves: this is <b>new business strain</b>. A reinsurer can advance money through a high first-year commission and get it back from future profits of the policies. If the policies lapse, the reinsurer may not get it back; that is what makes it reinsurance and not a loan. <b>Capital-relief</b> treaties transfer a defined risk (for example a mass lapse or a share of longevity) so that the regulator requires less capital. Supervisors and auditors test for real <b>risk transfer</b>: if the reinsurer cannot lose, it must be booked as a deposit or a loan.</p>', lvl: 'deep' },
    { q: 'What is an in-force block transaction?', a: '<p>The sale of the economics of existing policies. By reinsurance, the seller cedes, say, 100% of a block; the customer still sees the old insurer. The seller hands over assets equal to the reserves minus a <b>ceding commission</b>, the price for the future profits. Example: reserves 500m, commission 40m → 460m of assets move. Systems work: a full seriatim file with history, a cut-off date, balances reconciled per policy, admin responsibility (who runs the policies from now on) and accounting for the gain or loss.</p>', lvl: 'deep' },
    { q: 'How would you design the monthly in-force ingestion?', a: '<ul><li><b>Identity</b>: treaty + cedent policy number + coverage number + life. Policy numbers alone are not unique.</li><li><b>Snapshot plus derived movements</b>: store the file as an immutable snapshot, compare it with the previous one, and derive new, changed and ended coverages. Compare them with the movements the cedent reported.</li><li><b>Controls</b>: lives and amounts roll-forward, age consistent with date of birth, no active policy after a death claim, reserve not above sum assured, change of smoker status flagged.</li><li><b>Premium</b> is calculated by the reinsurer’s own rules and compared with the cedent’s figure within a tolerance (<b>self-administered</b> business means the cedent calculates).</li><li><b>Volume</b>: millions of rows per month, so partition by reporting month and load in bulk.</li></ul><p>File mapping and validation patterns are in <a href="re-data-automation.html">Data standards, documents & automation</a>.</p>', lvl: 'deep' },
    { q: 'Why does a pandemic matter more to a life reinsurer than to one life insurer?', a: '<p>The reinsurer has collected mortality risk from many insurers and countries, precisely because ordinary deaths are independent. A pandemic removes that independence. As an example of the arithmetic only: 100bn of net amount at risk and 1.0 extra death per 1 000 people means 100m of extra claims, from every cedent in the same quarter. Reinsurers therefore limit the total, model scenarios by age group, and transfer part to the capital market (<b>mortality bonds</b>).</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p>The mechanics (YRT, coinsurance, modco, experience studies) are standard actuarial practice. For the rules with dates I used search results in December 2026 and saw <b>search extracts, not the full documents</b>. Open the originals before you rely on them.</p><ul><li><a href="https://www.acli.com/-/media/public/pdf/news-and-analysis/publications-and-research/2025fb/6_reinsurance_acli_fact_book_2025.pdf" target="_blank" rel="noopener">ACLI Fact Book 2025, chapter on reinsurance</a>: YRT, coinsurance, modco</li><li><a href="https://soaconnect1.soa.org/4a1454/globalassets/assets/files/resources/research-report/2020/life-reinsurance-treaty-recapture.pdf" target="_blank" rel="noopener">Society of Actuaries, life reinsurance treaty recapture (2020)</a></li><li><a href="https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3" target="_blank" rel="noopener">EU AI Act Service Desk, Annex III, point 5(c)</a></li><li><a href="https://eur-lex.europa.eu/eli/reg/2026/1744/oj" target="_blank" rel="noopener">Regulation (EU) 2026/1744 amending the AI Act</a>: high-risk start dates</li><li><a href="https://pinsentmasons.com/out-law/guides/test-achats" target="_blank" rel="noopener">Pinsent Masons, Test-Achats guide</a>: gender-neutral pricing from 21 December 2012</li><li><a href="https://www.jax.org/education-and-learning/clinical-and-continuing-education/clinical-topics/gina-overview" target="_blank" rel="noopener">The Jackson Laboratory, GINA overview</a>: life insurance outside the act</li><li><a href="https://aon.com/unitedkingdom/retirement-investment/risk-settlement/longevity-swaps-explained.jsp" target="_blank" rel="noopener">Aon, longevity swaps explained</a></li></ul><p>All mortality rates, premiums and allowances on this page are invented for teaching.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'In-force snapshots and the roll-forward control (Postgres)', lang: 'sql', code: `CREATE TABLE inforce_snapshot (
  treaty_id     bigint  NOT NULL,
  as_at         date    NOT NULL,                 -- first day of the reporting month
  policy_no     text    NOT NULL,
  coverage_no   int     NOT NULL,
  life_key      bytea   NOT NULL,                 -- keyed hash (HMAC) of the person's identifiers, no names here
  birth_year    int     NOT NULL,
  smoker        boolean NOT NULL,
  rating_pct    numeric(6,2) NOT NULL DEFAULT 100,-- 150 = +50% extra mortality
  sum_assured   numeric(18,2) NOT NULL,
  reserve       numeric(18,2),                    -- NULL = not delivered, never treat as 0
  ceded_share   numeric(9,6)  NOT NULL,
  status        text    NOT NULL,                 -- ACTIVE, PAID_UP, WAIVER ...
  file_id       bigint  NOT NULL,
  PRIMARY KEY (treaty_id, as_at, policy_no, coverage_no),
  CHECK (reserve IS NULL OR reserve <= sum_assured)
) PARTITION BY RANGE (as_at);

-- Derived movements between two months, compared with what the cedent reported.
WITH prev AS (SELECT * FROM inforce_snapshot WHERE treaty_id = 77 AND as_at = DATE '2026-05-01'),
     cur  AS (SELECT * FROM inforce_snapshot WHERE treaty_id = 77 AND as_at = DATE '2026-06-01'),
     derived AS (
       SELECT CASE WHEN p.policy_no IS NULL THEN 'NEW'
                   WHEN c.policy_no IS NULL THEN 'EXIT'
                   WHEN c.sum_assured <> p.sum_assured THEN 'CHANGE'
                   ELSE 'SAME' END AS kind,
              coalesce(c.sum_assured, 0) - coalesce(p.sum_assured, 0) AS delta
       FROM prev p FULL JOIN cur c USING (treaty_id, policy_no, coverage_no))
SELECT d.kind, count(*) AS coverages, sum(d.delta) AS amount,
       max(r.coverages) AS cedent_coverages, max(r.amount) AS cedent_amount
FROM derived d
LEFT JOIN reported_movement_total r
       ON r.treaty_id = 77 AND r.as_at = DATE '2026-06-01' AND r.kind = d.kind
WHERE d.kind <> 'SAME'
GROUP BY d.kind;`, note: 'The movement totals of the cedent and the difference between two snapshots must agree. When they do not, the extract is wrong, and every premium and study built on it is wrong too.' },
    { title: 'YRT premium with a versioned rate table (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.NavigableMap;

enum NarMethod { PROPORTIONAL, CONSTANT_RETENTION }

record Coverage(String policyNo, LocalDate birthDate, boolean smoker, BigDecimal ratingPct,
                BigDecimal sumAssured, BigDecimal reserve, BigDecimal retention) { }

/** Rates per 1 000 of net amount at risk, by age. One instance per table version. */
record RateTable(String version, NavigableMap<Integer, BigDecimal> nonSmoker,
                 NavigableMap<Integer, BigDecimal> smoker) {
    BigDecimal rate(int age, boolean isSmoker) {
        var row = (isSmoker ? smoker : nonSmoker).get(age);
        if (row == null) throw new IllegalArgumentException("no rate for age " + age + " in " + version);
        return row;
    }
}

record YrtLine(String policyNo, BigDecimal cededNar, BigDecimal annualPremium, String tableVersion) { }

final class YrtCalculator {
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final BigDecimal THOUSAND = BigDecimal.valueOf(1000);

    static YrtLine premium(Coverage c, int age, NarMethod method, RateTable table) {
        if (c.reserve() == null) throw new IllegalStateException("reserve missing: " + c.policyNo());
        BigDecimal nar = c.sumAssured().subtract(c.reserve());
        BigDecimal ceded = switch (method) {
            // the ceded percentage is fixed at issue and applied to the shrinking NAR
            case PROPORTIONAL -> nar.multiply(c.sumAssured().subtract(c.retention()).max(BigDecimal.ZERO))
                    .divide(c.sumAssured(), 2, RoundingMode.HALF_UP);
            // the cedent always keeps the same amount at risk
            case CONSTANT_RETENTION -> nar.subtract(c.retention()).max(BigDecimal.ZERO);
        };
        BigDecimal premium = ceded.multiply(table.rate(age, c.smoker()))
                .multiply(c.ratingPct()).divide(HUNDRED.multiply(THOUSAND), 2, RoundingMode.HALF_UP);
        return new YrtLine(c.policyNo(), ceded, premium, table.version());
    }
}`, note: 'Two details cause most disputes: the net-amount-at-risk method and the definition of age (last birthday, nearest birthday, next birthday). Both belong to the treaty data, not to the code.' },
    { title: 'Actual / expected by cell, with exposure in days (Postgres)', lang: 'sql', code: `-- coverage_history: one row per coverage and constant state, [valid_from, valid_to)
-- mortality_rate(table_version, age, smoker, qx)
WITH study AS (SELECT DATE '2025-01-01' AS d1, DATE '2026-01-01' AS d2),
exposure AS (
  SELECT h.policy_no, h.coverage_no, h.smoker, h.age_band_from AS age,
         h.ceded_nar,
         (least(h.valid_to, s.d2) - greatest(h.valid_from, s.d1)) / 365.0 AS years
  FROM coverage_history h CROSS JOIN study s
  WHERE h.valid_from < s.d2 AND h.valid_to > s.d1),
expected AS (
  SELECT e.age, e.smoker,
         sum(e.years)                       AS life_years,
         sum(e.years * m.qx)                AS exp_deaths,
         sum(e.years * m.qx * e.ceded_nar)  AS exp_amount
  FROM exposure e
  JOIN mortality_rate m ON m.table_version = 'PRICING-2024' AND m.age = e.age AND m.smoker = e.smoker
  GROUP BY e.age, e.smoker),
actual AS (
  SELECT c.age_at_death AS age, c.smoker, count(*) AS deaths, sum(c.ceded_amount) AS amount
  FROM death_claim c CROSS JOIN study s
  WHERE c.date_of_death >= s.d1 AND c.date_of_death < s.d2
  GROUP BY c.age_at_death, c.smoker)
SELECT x.age, x.smoker, round(x.life_years, 1) AS life_years,
       coalesce(a.deaths, 0) AS deaths, round(x.exp_deaths, 1) AS exp_deaths,
       round(100 * coalesce(a.deaths, 0) / nullif(x.exp_deaths, 0), 1) AS ae_lives_pct,
       round(100 * coalesce(a.amount, 0) / nullif(x.exp_amount, 0), 1) AS ae_amount_pct,
       round(100 / sqrt(nullif(x.exp_deaths, 0)), 1)                   AS one_sigma_pct
FROM expected x LEFT JOIN actual a USING (age, smoker)
ORDER BY x.age, x.smoker;`, note: 'The last column prints the random noise next to each ratio, so nobody reads a story into five deaths.' }
  ]
});
