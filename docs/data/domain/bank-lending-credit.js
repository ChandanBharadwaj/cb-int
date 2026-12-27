IA.register({
  track: 'domain',
  slug: 'bank-lending-credit',
  title: 'Lending & the credit lifecycle',
  tagline: 'A loan is a promise that lives for years. The bank must decide whether to believe it, price it, document it, pay it out, collect it on schedule and know what to do when it breaks. Every step is a state change on one record, and <b>every number later in the bank (interest, arrears, provisions, capital) depends on that record being right</b>.',
  tldr: {
    problem: 'Developers often see lending as “a form and a repayment table”. Then a rounding cent stops thousands of loans from closing, a payment holiday resets the arrears counter, or a customer asks “why was I declined?” and nobody can replay the decision.',
    model: 'Four phases. <b>Decide</b>: application, identity, bureau data, score, affordability, price. <b>Commit</b>: contract, collateral, drawdown. <b>Service</b>: schedule, accruals, payments, rate resets, covenants. <b>Resolve</b>: arrears, forbearance, provisions, write-off, recovery. The schedule says what <i>should</i> be paid, the ledger says what <i>was</i> paid, and arrears is the difference.',
    hook: 'Each instalment pays the interest first and the principal with what is left. That is why an early extra payment saves far more than the same payment near the end.',
    facts: [
      { v: 'i = r / 12', l: 'monthly rate in the instalment formula: payment = P × i / (1 − (1 + i)^−n). 12,000 at 12% over 12 months gives 1,066.19' },
      { v: '30 / 90 DPD', l: 'IFRS 9 backstops, both rebuttable: over 30 days past due suggests a significant increase in credit risk, 90 days past due suggests default' },
      { v: 'LTV = loan / value', l: 'a 320,000 loan on a 400,000 home is 80% loan-to-value; a 25% fall in the price takes it above 100%' }
    ]
  },
  intro: {
    what: 'A <b>loan</b> gives a borrower money now against a contract to pay it back with interest. <b>Retail</b> loans (personal, car, cards) are small, numerous and decided by rules and scores. <b>Mortgages</b> are large, long and secured on property. <b>SME</b> loans mix a score with a look at the accounts. <b>Corporate</b> loans are few, large and negotiated: an analyst writes a credit paper, a committee approves it and lawyers draft the contract. The lifecycle is the same for all four. What changes is how much a human does. For PD, LGD, expected loss and capital see <a href="bank-risk-capital.html">Risk, capital &amp; regulation</a>.',
    analogy: { icon: '🧗', title: 'A climbing rope', text: 'Before the climb you check the climber (credit decision), agree the route (contract and schedule) and fix anchors (collateral). During the climb you watch the rope tension (payments and covenants). If the climber slips a little you give help early (forbearance). If the climber falls, the anchors limit how far (recovery). Checking the rope only after a fall is too late.' },
    steps: [
      { t: 'Apply and identify', d: 'The customer states purpose, amount and term. The bank verifies identity (<a href="sanc-kyc-aml.html">KYC</a>), links the application to one customer record and collects consent to fetch data.' },
      { t: 'Gather evidence', d: 'A <b>credit bureau</b> returns existing debts, repayment history and searches. Income comes from payslips, tax data or bank transactions (see <a href="bank-cards-open-banking.html">open banking</a>). Companies send accounts and forecasts.' },
      { t: 'Score, check, decide', d: 'A <b>score</b> ranks the chance of default. <b>Policy rules</b> are hard stops (undischarged bankruptcy, too young). <b>Affordability</b> asks whether income covers this instalment too. Result: approve, decline or refer to a person, always with reasons.' },
      { t: 'Price it', d: 'The rate must cover funding, expected loss, running cost and a return on capital. Example: 3.0% + 0.9% + 1.0% + 1.2% = <b>6.1%</b>.' },
      { t: 'Document and secure', d: 'Offer, contract, disclosures and signatures. For secured loans the bank takes a <b>lien</b>: a registered right to the asset if the loan is not repaid. Conditions that must be met before money moves are <b>conditions precedent</b>.' },
      { t: 'Draw down', d: 'Money leaves the bank and the loan appears as an asset. A mortgage pays out once, a construction loan in stages, a revolving facility whenever the client asks. Only the drawn amount earns interest; the undrawn commitment earns a smaller fee.' },
      { t: 'Service', d: 'Accrue interest daily, bill instalments, match payments, reset floating rates, handle early repayments, check covenants, send statements.' },
      { t: 'Resolve', d: 'Most loans end with a final payment and a released lien. The others go through arrears, contact, a changed payment plan, default, enforcement, write-off and recovery.' }
    ],
    widget: 'bank-lending-credit-intro',
    terms: [
      ['amortisation', 'Paying a loan down in instalments, so that the balance is zero at the end. A <b>bullet</b> loan repays all principal on the last day.'],
      ['EMI', 'Equated monthly instalment: the constant payment that covers interest and repays the loan exactly over the term.'],
      ['APR', 'Annual percentage rate: the yearly cost of credit including mandatory fees, so that offers can be compared. Exact rules differ by country.'],
      ['DTI', 'Debt-to-income: monthly debt payments divided by monthly income. A common affordability measure.'],
      ['LTV', 'Loan-to-value: loan divided by the value of the collateral. The lower it is, the more the price can fall before the bank loses.'],
      ['lien / charge', 'The lender’s legal right over an asset. A <b>first</b> lien is paid from the sale before a <b>second</b> lien.'],
      ['covenant', 'A promise in the contract that the borrower stays within limits, for example debt no more than 4 times EBITDA (operating profit before depreciation).'],
      ['DPD', 'Days past due: how long the oldest unpaid amount has been overdue.'],
      ['forbearance', 'A concession given because the borrower is in financial difficulty: lower payments, a pause, a longer term.'],
      ['write-off', 'Removing a loan the bank does not expect to collect from its balance sheet. It is an accounting act: the customer still owes the money.'],
      ['syndicated loan', 'One large loan funded by several banks, with one <b>agent bank</b> running the payments.'],
      ['origination', 'Everything from application to drawdown. After drawdown the work is called <b>servicing</b>.']
    ]
  },
  visual: {
    title: 'Amortisation and early repayment explorer',
    caption: 'Set the loan, then add an extra monthly payment or a one-off payment and choose when it happens. The upper chart splits each year’s payments into interest and principal. The lower chart compares the balance with and without the extra money. Move the one-off payment from year 1 to year 20 and watch the saving shrink.'
  },
  gotchas: [
    { trap: 'Assuming every instalment is the same to the cent', why: 'The exact instalment has endless decimals and the billed one has two. Over 12 months of a 12,000 loan at 12%, the rounded 1,066.19 collects 5 cents too much, and those cents must go somewhere.', fix: 'Round once per instalment with a documented mode and let the <b>last instalment</b> absorb the difference: last principal = remaining balance. Store the generated schedule; do not recompute history from a formula.' },
    { trap: 'Reading the nominal rate as the cost of the loan', why: 'A 6% loan with a 3% arrangement fee costs more than a 6.5% loan without one if the term is short. A <b>flat rate</b> quoted on the original amount is worse still: 6% flat over one year is close to 11% on the declining balance.', fix: 'Keep nominal rate, fees and APR as separate fields with their calculation basis, and show the disclosed figure from one tested calculation service.' },
    { trap: 'Treating the score as the decision', why: 'A score only ranks risk. The decision also needs policy rules, affordability, fraud checks and an amount limit. Two people with the same score can rightly get different answers because one already spends half the income on debt.', fix: 'Model the steps separately and store each result: score and model version, every rule fired, affordability inputs, final outcome, reasons and any human override.' },
    { trap: 'Declining without a reason you can explain', why: 'In the US, Regulation B requires specific principal reasons in an adverse action notice. In the EU, consumers have rights around automated creditworthiness decisions. “The model said no” answers neither, and “your data changed since” makes the case impossible to defend.', fix: 'Freeze the inputs at decision time, map model drivers to plain reason codes that were reviewed by people, and make the decision replayable with the same model and rule versions.' },
    { trap: 'Confusing “no payment due” with “paid”', why: 'During a payment holiday nothing is due, so days past due stop growing. The borrower may still be in difficulty, and interest usually continues to accrue and is added to the balance.', fix: 'Keep three separate facts: contractual schedule version, days past due, and a <b>forborne</b> flag with start date and review date. Risk staging must read all three.' },
    { trap: 'Counting days past due from the last payment', why: 'A customer who pays half of every instalment pays every month, yet falls further behind each time.', fix: 'Allocate payments to the oldest unpaid instalment first, then count from the due date of the <b>oldest instalment not fully covered</b> (above any materiality threshold that applies).' },
    { trap: 'Assuming collateral value is what the bank will get', why: 'A forced sale takes months, costs money and often clears below valuation. Someone else may hold an earlier claim, or the lien may never have been registered correctly.', fix: 'Record lien rank, registration proof, valuation date and method, and apply a haircut plus sale costs. Alert on missing registrations and stale valuations.' },
    { trap: 'Thinking write-off means forgiveness', why: 'Write-off removes the asset from the balance sheet. The legal claim normally survives, recoveries may arrive years later, and the debt may be sold to a collector.', fix: 'Keep the loan account open in a written-off state with its own recovery postings. Use a different event, <b>debt forgiveness</b>, when the claim is really waived.' }
  ],
  scenarios: [
    { title: 'Thousands of loans refuse to close', symptom: 'At month end 3,400 fully paid personal loans remain active with balances between 0.01 and 0.09. Customers receive reminder letters for one cent, and some are reported to the bureau as late.', cause: 'The schedule rounded every instalment, but the last one was also the standard amount. The servicing engine kept interest at full precision while billing used two decimals, so a residue remained.', fix: 'Set the last instalment to remaining principal plus its interest. Reconcile schedule principal to the loan amount when the schedule is created. Add a small-balance tolerance with its own ledger account and approval, and block letters and bureau reports below it.', fixCode: `-- A schedule must repay exactly the amount drawn. Run before activation.
SELECT l.loan_id, l.principal, sum(s.principal_due) AS scheduled
FROM   loan l
JOIN   schedule_line s ON s.loan_id = l.loan_id AND s.version = l.current_schedule_version
GROUP  BY l.loan_id, l.principal
HAVING sum(s.principal_due) <> l.principal;`, lang: 'sql' },
    { title: 'Arrears fall sharply, then losses jump', symptom: 'After a relief programme the share of loans over 30 days late halves in one month. Management is pleased. Six months later defaults are well above plan.', cause: 'Each modified loan got a new schedule. The arrears job read only the new schedule, so days past due restarted at zero, and the forbearance flag never reached the provisioning system.', fix: 'Treat a modification as a new schedule <b>version</b> on the same loan, with a reason. Send the forborne flag, previous arrears and a probation period to risk staging. Report arrears before and after modifications side by side.' },
    { title: 'A customer disputes a decline made nine months ago', symptom: 'The complaints team must explain a declined application. The bureau file has changed, the model was replaced and the rules engine shows only today’s rules.', cause: 'The system stored the final outcome only. Inputs were fetched live and not kept.', fix: 'Write an immutable <b>decision record</b> at the moment of decision: input snapshot or hash plus stored copy, model and rule-set version, every rule result, reason codes, channel, and who overrode what. Test replay as part of each release.' },
    { title: 'Agent bank sends the wrong interest shares', symptom: 'In a 100 million syndicated loan, two of five lenders complain that their interest is wrong. One had sold part of its share in the middle of the period.', cause: 'The agent system split interest by the lender shares on the payment date rather than by each day’s shares over the interest period.', fix: 'Store lender positions with effective dates, accrue per lender per day, and settle the sum. Reconcile the total distributed to the amount received from the borrower before releasing payments.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A 12,000 loan at 12% a year runs for 12 months. Each instalment is rounded to two decimals and the last one clears the balance. What are the instalment, the total interest and the last instalment?', code: `import java.math.*;

public class Main {
    static final MathContext MC = new MathContext(20);
    public static void main(String[] a) {
        BigDecimal balance = new BigDecimal("12000.00"), i = new BigDecimal("0.01");
        int n = 12;
        BigDecimal factor = BigDecimal.ONE.subtract(BigDecimal.ONE.divide(BigDecimal.ONE.add(i).pow(n), MC));
        BigDecimal emi = balance.multiply(i).divide(factor, 2, RoundingMode.HALF_UP);
        BigDecimal totalInterest = BigDecimal.ZERO, last = null;
        for (int k = 1; k <= n; k++) {
            BigDecimal interest = balance.multiply(i).setScale(2, RoundingMode.HALF_UP);
            BigDecimal principal = k == n ? balance : emi.subtract(interest);
            last = principal.add(interest);
            balance = balance.subtract(principal);
            totalInterest = totalInterest.add(interest);
        }
        System.out.println(emi + " " + totalInterest + " " + last + " " + balance);
    }
}`, options: ['1066.19 794.23 1066.14 0.00', '1066.19 794.28 1066.19 0.05', '1120.00 1440.00 1120.00 0.00', '1066.18 794.23 1066.14 0.00'], answer: 0, run: true, expect: '1066.19 794.23 1066.14 0.00', explain: 'The unrounded instalment is 1,066.1855, billed as 1,066.19. The customer pays a fraction too much each month, so the last instalment is <b>5 cents lower</b>. If the last one were also 1,066.19 the loan would end with a wrong balance. The 1,120.00 option is flat-rate interest on the original amount, which is how a “12% flat” loan costs far more than 12%.' },
    { kind: 'predict', q: 'Three instalments of 500 were due on 1 March, 1 April and 1 May. The customer has paid 500, 300 and 300. Payments go to the oldest instalment first. What are the arrears and the days past due on 20 May 2026?', code: `import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

public class Main {
    public static void main(String[] a) {
        LocalDate today = LocalDate.of(2026, 5, 20);
        SortedMap<LocalDate, Integer> due = new TreeMap<>(Map.of(
            LocalDate.of(2026, 3, 1), 500, LocalDate.of(2026, 4, 1), 500, LocalDate.of(2026, 5, 1), 500));
        int paid = 500 + 300 + 300, arrears = 0;
        LocalDate oldestUnpaid = null;
        for (var e : due.entrySet()) {
            int covered = Math.min(paid, e.getValue());
            paid -= covered;
            int open = e.getValue() - covered;
            if (open > 0 && oldestUnpaid == null) oldestUnpaid = e.getKey();
            arrears += open;
        }
        long dpd = oldestUnpaid == null ? 0 : ChronoUnit.DAYS.between(oldestUnpaid, today);
        System.out.println(arrears + " " + oldestUnpaid + " " + dpd);
    }
}`, options: ['400 2026-04-01 49', '400 2026-05-01 19', '200 2026-04-01 49', '400 2026-03-01 80'], answer: 1, run: true, expect: '400 2026-05-01 19', explain: 'The 1,100 paid covers March (500) and April (500) and leaves 100 for May. So 400 of May is open and the clock starts on 1 May: <b>19 days</b>. Without the last 300, April would be 200 short and the count would be 49.' },
    { kind: 'predict', q: 'An agent bank distributes 100,000.00 of interest to three lenders who each hold one third, rounding down and giving the leftover cents to the first lender. What is printed?', code: `import java.math.*;
import java.util.*;

public class Main {
    public static void main(String[] a) {
        BigDecimal total = new BigDecimal("100000.00");
        int lenders = 3;
        List<BigDecimal> shares = new ArrayList<>();
        BigDecimal used = BigDecimal.ZERO;
        for (int i = 0; i < lenders; i++) {
            BigDecimal s = total.divide(BigDecimal.valueOf(lenders), 2, RoundingMode.DOWN);
            shares.add(s);
            used = used.add(s);
        }
        shares.set(0, shares.get(0).add(total.subtract(used)));
        BigDecimal check = shares.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        System.out.println(shares + " " + check);
    }
}`, options: ['[33333.33, 33333.33, 33333.33] 99999.99', '[33333.34, 33333.34, 33333.34] 100000.02', '[33333.34, 33333.33, 33333.33] 100000.00', '[33333.33, 33333.33, 33333.34] 100000.00'], answer: 2, run: true, expect: '[33333.34, 33333.33, 33333.33] 100000.00', explain: 'Rounding each share down loses one cent. The rule that assigns the leftover must be written down and repeatable, and the control is always “shares add up to the amount received”.' },
    { kind: 'scenario', q: 'A home is sold after default for 330,000. Costs are 30,000. A first lien secures 250,000 and a second lien secures 100,000. How much does the second lender recover?', options: ['100,000', '80,000', '50,000', '0'], answer: 2, explain: '330,000 − 30,000 = 300,000 net. The first lien takes 250,000. The second gets what is left: <b>50,000</b>, half of its claim. Its loss given default is 50% (before any claim on the borrower personally).' },
    { kind: 'concept', q: 'A company loan has a covenant “net debt / EBITDA must not exceed 4.0”. Net debt is 50 million and EBITDA falls from 14 to 12 million. All payments are on time. What has happened?', options: ['A covenant breach: the ratio rose from 3.6 to 4.2, which gives lenders the right to renegotiate or act', 'Nothing, because payments are on time', 'The loan is 90 days past due', 'The loan must be written off'], answer: 0, explain: '50 / 14 = 3.57 and 50 / 12 = 4.17. A financial covenant is an early-warning trip wire. Lenders often grant a <b>waiver</b> in return for a fee, a higher margin or more security.' },
    { kind: 'concept', q: 'A borrower repays 20,000 early on an amortising mortgage. Which choice saves the most interest?', options: ['Keep the term and lower the instalment', 'Neither saves any interest', 'Both save the same', 'Keep the instalment and shorten the term'], answer: 3, explain: 'Keeping the instalment high repays principal faster, so later interest is charged on a smaller balance for a shorter time. Lowering the instalment helps monthly cash flow but saves less. The system must ask which one the customer chose and honour any early-repayment charge.' },
    { kind: 'concept', q: 'A loan pays “compounded SOFR + 2.10%”. When is the exact interest amount for the period known?', options: ['On the first day of the period', 'Only near the end of the period, because it depends on each overnight rate', 'When the loan matures', 'One year before'], answer: 1, explain: 'SOFR is an <b>overnight</b> rate, compounded over the period in arrears. Contracts use a lookback of a few business days so that the invoice can be issued before payment is due. The old LIBOR style fixed a term rate at the start; Term SOFR loans still do.' },
    { kind: 'concept', q: 'What should the bank’s system do first when a model scores an applicant very low and the policy says “refer to an underwriter”?', options: ['Ask an LLM to make the final decision', 'Decline automatically and store the score', 'Create a case with the frozen inputs, score drivers and rules fired, and record the underwriter’s decision and reasoning', 'Call the bureau again until the score improves'], answer: 2, explain: 'A referral is a human decision that needs evidence, authority limits and an audit trail. An AI assistant may summarise documents for the case, but it should not own the decision.' }
  ],
  interview: [
    { q: 'Walk me through the life of a loan.', a: 'Application, identity checks, bureau and income data, score and policy rules, affordability, pricing, approval within delegated authority, contract and collateral, conditions precedent, drawdown. Then servicing: daily accrual, billing, payment matching, rate resets, covenants, changes. It ends with final payment and lien release, or with arrears, forbearance, default, enforcement, write-off and recovery. I would then name the records behind it: application, decision, facility, loan, schedule version, posting, collateral, case.', lvl: 'core' },
    { q: 'Explain the EMI formula and work an example.', a: 'The instalment makes the present value of all payments equal to the loan: <code>P × i / (1 − (1 + i)^−n)</code>, where i is the rate per period. For 12,000 at 12% a year over 12 months, i = 1% and the instalment is <b>1,066.19</b>. Month 1 interest is 120.00, so principal is 946.19 and the balance becomes 11,053.81. Month 2 interest is 110.54, so more of the same instalment goes to principal.', fu: 'What happens when i = 0? The formula divides by zero; use P / n.', lvl: 'core' },
    { q: 'How does a credit decision engine work?', a: 'It is a pipeline with an audit trail. Input snapshot → eligibility and fraud rules → score → affordability → limit and price → outcome with reason codes. Hard rules come before the model where possible, because they are cheap and explainable. Rules and models are versioned with effective dates, new versions run in <b>shadow</b> or on a small share of traffic first (champion/challenger), and every result can be replayed.', fu: 'How do you test a new score? Compare rank ordering, approval rate, bad rate and fairness on the same applications, and remember reject inference: you do not know how declined applicants would have paid.', lvl: 'deep' },
    { q: 'How do you make an automated decline explainable?', a: 'Three layers. (1) <b>Facts</b>: the exact inputs used. (2) <b>Drivers</b>: which inputs pushed the score down, from the model’s structure or an attribution method such as SHAP. (3) <b>Reasons</b>: a reviewed mapping from drivers to plain statements, such as “debt payments are high compared with income”. In the US the notice must state specific principal reasons. In the EU, the new consumer credit directive applies from 20 November 2026 and includes a right to human intervention for automated creditworthiness assessments. Credit scoring of individuals is also listed as high-risk in the EU AI Act; those duties were postponed to 2 December 2027.', lvl: 'deep' },
    { q: 'How is a loan priced?', a: 'Add the cost of each thing the bank gives up. <ul><li>Funding for the same term, from <a href="bank-treasury-repo.html">transfer pricing</a>: 3.0%</li><li>Expected loss: PD 2% × LGD 45% = 0.9%</li><li>Operating cost: 1.0%</li><li>Return on capital: 100% risk weight × 12% capital × 10% target return = 1.2%</li></ul> Total <b>6.1%</b>. Competition then decides whether the bank can charge that. This simple sum ignores tax and the fact that capital itself funds part of the loan.', lvl: 'deep' },
    { q: 'Fixed or floating: what is the difference and what does it mean for systems?', a: 'Fixed: the rate is set for the whole term or for a period, so the bank carries rate risk and may charge for early repayment. Floating: a <b>benchmark plus a margin</b>. Common benchmarks are overnight rates: <b>SOFR</b> (USD, secured by US Treasuries), <b>SARON</b> (CHF, secured), <b>€STR</b> (EUR, unsecured) and SONIA (GBP, unsecured). EURIBOR, a term rate, is still widely used for EUR loans. Systems need the rate source, reset calendar, lookback, compounding method, floor and fallback wording as data on the contract.', fu: 'What replaced LIBOR? These risk-free overnight rates. The main USD LIBOR panel settings ended in June 2023 and the last synthetic USD settings on 30 September 2024, so LIBOR no longer exists. Many US loans use <b>Term SOFR</b>, a forward-looking rate known at the start of the period.', lvl: 'core' },
    { q: 'What are covenants, and how would you monitor them?', a: '<b>Financial</b> covenants set ratios (leverage, interest cover). <b>Information</b> covenants require documents, such as accounts within 120 days. <b>Negative</b> covenants forbid acts, such as pledging assets to others. I model each covenant with formula, definition, test date, threshold and evidence. A scheduled job opens a task before each test date. Extraction from financial statements can be automated, but the definition of “EBITDA” in that contract matters more than the parsing.', lvl: 'deep' },
    { q: 'How does a syndicated loan work?', a: 'An <b>arranger</b> structures the loan and finds lenders. Each lender commits a share. The <b>agent bank</b> collects payments from the borrower and distributes them, tracks each lender’s share, sends rate notices and runs votes on waivers. Lenders can sell their share in the secondary market by assignment or participation. If one lender fails, the others are normally not obliged to cover it. For the data model this means one facility, many tranches, many lender positions with effective dates.', lvl: 'deep' },
    { q: 'What are DPD buckets and why do they matter?', a: 'Loans are grouped by how late the oldest unpaid amount is: 1–29, 30–59, 60–89, 90+. The buckets drive contact strategy, bureau reporting, provisions and the default definition. The key report is the <b>roll rate</b>: the share of loans moving from one bucket to the next. If 1,000 loans are in 30–59 and 250 of them reach 60–89 next month, the roll rate is 25%. A rise there warns before defaults do.', lvl: 'core' },
    { q: 'How do provisioning stages link to servicing data?', a: 'Under IFRS 9 a performing loan sits in <b>stage 1</b> with 12 months of expected loss. A significant increase in credit risk moves it to <b>stage 2</b> with lifetime expected loss, and a credit-impaired loan is <b>stage 3</b>. The 30-day mark is a backstop, so watch-list status, forbearance and a worse score should move a loan earlier. US GAAP (CECL) books lifetime expected loss from the start. So wrong arrears, a lost forbearance flag or a stale rating becomes a wrong profit figure. The arithmetic is on the <a href="bank-risk-capital.html">risk page</a>.', lvl: 'deep' },
    { q: 'Forbearance, restructuring, write-off, recovery: put them in order.', a: 'Forbearance comes first: a temporary or permanent concession so that the customer can recover. A deeper change of terms is a restructuring. If that fails the loan defaults and the bank enforces security. Write-off happens when there is no reasonable expectation of recovering the amount: the loan leaves the balance sheet and uses up the allowance. Recovery is any cash that arrives later, booked as income. Order matters less than evidence: each step needs a date, a reason and an owner.', lvl: 'core' },
    { q: 'How do you design early repayment?', a: 'As a <b>quote</b>, then an <b>event</b>. The quote gives principal, accrued interest to a stated date, fees or break costs, and an expiry. The payment references the quote. On receipt the service allocates the money, creates a new schedule version (shorter term or lower instalment, as the customer chose), releases any unneeded accrual and, for a full repayment, starts lien release. Idempotency matters because the customer may retry. Whether a charge is allowed depends on country and product.', lvl: 'deep' },
    { q: 'Where would AI agents help in lending, and where not?', a: 'Good uses: reading payslips and accounts into structured fields with page references, checking a file for missing documents, drafting the credit paper from approved data, finding covenant clauses, summarising collection calls. The output is a <b>proposal with evidence</b> that a rule or a person confirms. Poor uses: letting an LLM approve or decline, or invent a reason for a decline. The decision should stay in versioned rules and validated models. See <a href="sanc-ai-model-governance.html">AI &amp; model governance</a>.', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: 'Date-sensitive points were checked by web search in December 2026. I read search extracts, not the full legal texts, so check the source before relying on a detail. <ul><li><a href="https://eur-lex.europa.eu/eli/dir/2023/2225" target="_blank" rel="noopener">Directive (EU) 2023/2225 on consumer credit</a>: applies from 20 November 2026; national laws differ</li><li><a href="https://www.lewissilkin.com/insights/2026/07/27/the-digital-omnibus-on-ai-enters-into-force-today-102nedo" target="_blank" rel="noopener">Lewis Silkin on the AI omnibus</a>, 27 July 2026: high-risk duties for listed uses moved to 2 December 2027</li><li><a href="https://www.consumerfinance.gov/rules-policy/regulations/1002/2026-07-21/" target="_blank" rel="noopener">CFPB, Regulation B as of 21 July 2026</a>: US adverse action rules. The April 2026 amendment removed disparate-impact liability from the regulation and is being challenged in court</li><li><a href="https://www.pwc.com/gx/en/audit-services/ifrs/publications/ifrs-9/pwc-in-the-spotlight-changing-criteria-for-a-significant-increase-in-credit-risk-banking.pdf" target="_blank" rel="noopener">PwC on IFRS 9 credit-risk criteria</a> for the 30 and 90 day presumptions</li><li><a href="https://www.fca.org.uk/news/press-releases/end-libor" target="_blank" rel="noopener">FCA on the end of LIBOR</a> (October 2024)</li></ul> The formulas, loan structures and benchmark descriptions are standard industry knowledge. The prices in the examples are invented.', lvl: 'core' }
  ],
  code: [
    { title: 'Schedule generator (Java)', lang: 'java', code: `import java.math.*;
import java.time.LocalDate;
import java.util.*;

public record ScheduleLine(int no, LocalDate due, BigDecimal interest, BigDecimal principal, BigDecimal balanceAfter) {

    static List<ScheduleLine> annuity(BigDecimal amount, BigDecimal yearlyRate, int months, LocalDate firstDue) {
        MathContext mc = MathContext.DECIMAL64;
        BigDecimal i = yearlyRate.divide(BigDecimal.valueOf(12), mc);
        BigDecimal emi = i.signum() == 0
            ? amount.divide(BigDecimal.valueOf(months), 2, RoundingMode.HALF_UP)
            : amount.multiply(i).divide(
                BigDecimal.ONE.subtract(BigDecimal.ONE.divide(BigDecimal.ONE.add(i).pow(months, mc), mc)),
                2, RoundingMode.HALF_UP);

        List<ScheduleLine> out = new ArrayList<>(months);
        BigDecimal balance = amount;
        for (int k = 1; k <= months; k++) {
            BigDecimal interest = balance.multiply(i).setScale(2, RoundingMode.HALF_UP);
            BigDecimal principal = k == months ? balance : emi.subtract(interest);   // last line absorbs rounding
            balance = balance.subtract(principal);
            out.add(new ScheduleLine(k, firstDue.plusMonths(k - 1), interest, principal, balance));
        }
        return List.copyOf(out);
    }
}`, note: 'plusMonths from the <b>first</b> due date, not from the previous one: 31 Jan → 28 Feb → 31 Mar. Chaining would drift to the 28th for ever. Many real contracts accrue by actual days instead of rate / 12.' },
    { title: 'Decision with reasons (Java)', lang: 'java', code: `import java.math.*;
import java.util.*;

record Applicant(int score, BigDecimal netIncome, BigDecimal existingDebtPayments, boolean openBankruptcy) {}

sealed interface Decision permits Approved, Declined, Referred {}
record Approved(BigDecimal limit) implements Decision {}
record Declined(List<Reason> reasons) implements Decision {}
record Referred(List<Reason> reasons) implements Decision {}

enum Reason { OPEN_BANKRUPTCY, DEBT_TOO_HIGH_FOR_INCOME, SCORE_BELOW_CUTOFF, SCORE_IN_REVIEW_BAND }

final class Policy {
    static final String VERSION = "2026-11";                         // stored with every decision
    static final BigDecimal MAX_DTI = new BigDecimal("0.40");        // illustrative limits
    static final int CUTOFF = 540, REVIEW = 600;

    static Decision decide(Applicant a, BigDecimal newInstalment, BigDecimal amount) {
        List<Reason> hard = new ArrayList<>();
        if (a.openBankruptcy()) hard.add(Reason.OPEN_BANKRUPTCY);
        BigDecimal debts = a.existingDebtPayments().add(newInstalment);
        if (debts.compareTo(a.netIncome().multiply(MAX_DTI)) > 0) hard.add(Reason.DEBT_TOO_HIGH_FOR_INCOME);
        if (a.score() < CUTOFF) hard.add(Reason.SCORE_BELOW_CUTOFF);
        if (!hard.isEmpty()) return new Declined(List.copyOf(hard));  // collect all reasons, do not stop at the first
        if (a.score() < REVIEW) return new Referred(List.of(Reason.SCORE_IN_REVIEW_BAND));
        return new Approved(amount);
    }
}`, note: 'Persist the applicant snapshot, the policy version and the score model version next to the result. That row is what you show to the customer, the auditor and the regulator.' },
    { title: 'Arrears and buckets (Postgres)', lang: 'sql', code: `CREATE TABLE loan (
  loan_id bigint PRIMARY KEY, customer_id bigint NOT NULL, principal numeric(18,2) NOT NULL,
  currency char(3) NOT NULL, status text NOT NULL
    CHECK (status IN ('APPROVED','ACTIVE','DEFAULTED','WRITTEN_OFF','CLOSED')),
  current_schedule_version int NOT NULL, forborne_since date, probation_until date
);
CREATE TABLE schedule_line (                       -- a modification adds a version, never edits one
  loan_id bigint REFERENCES loan, version int, line_no int, due_date date NOT NULL,
  principal_due numeric(18,2) NOT NULL, interest_due numeric(18,2) NOT NULL,
  PRIMARY KEY (loan_id, version, line_no)
);

-- Oldest-first allocation with window functions: which instalments are not fully covered?
WITH due AS (
  SELECT s.loan_id, s.due_date, s.principal_due + s.interest_due AS amount,
         sum(s.principal_due + s.interest_due) OVER (PARTITION BY s.loan_id ORDER BY s.due_date) AS cum_due
  FROM   schedule_line s JOIN loan l ON l.loan_id = s.loan_id AND l.current_schedule_version = s.version
  WHERE  s.due_date <= :as_of
), paid AS (
  SELECT loan_id, sum(amount) AS total FROM loan_payment WHERE value_date <= :as_of GROUP BY loan_id
), arrears AS (
  SELECT d.loan_id, min(d.due_date) AS oldest_unpaid,
         max(d.cum_due) - coalesce(max(p.total), 0) AS overdue
  FROM   due d LEFT JOIN paid p USING (loan_id)
  WHERE  d.cum_due > coalesce(p.total, 0)
  GROUP  BY d.loan_id
)
SELECT CASE WHEN dpd >= 90 THEN '90+' WHEN dpd >= 60 THEN '60-89'
            WHEN dpd >= 30 THEN '30-59' WHEN dpd >= 1 THEN '1-29' ELSE 'due today' END AS bucket,
       count(*) AS loans, sum(overdue) AS overdue
FROM  (SELECT *, CAST(:as_of AS date) - oldest_unpaid AS dpd FROM arrears) x
GROUP BY 1 ORDER BY min(dpd);`, note: 'In this simple model a modification must carry already-paid amounts into the new version. Fees and penalty interest usually have their own position in the allocation order.' }
  ]
});
