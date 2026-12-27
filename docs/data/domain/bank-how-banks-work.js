IA.register({
  track: 'domain',
  slug: 'bank-how-banks-work',
  title: 'How a bank works',
  tagline: 'A bank borrows money short term from depositors and lends it long term to borrowers. It lives on the <b>difference between the two interest rates</b>, plus fees and trading. Everything else (capital rules, risk, the systems you build) exists because that simple trade is fragile.',
  tldr: {
    problem: 'Developers in a bank often know their own system very well but cannot say what the bank does with it, why a “deposit” is on the liabilities side, or why a small loss can end a bank. Interviewers ask exactly that.',
    model: 'A bank is a <b>balance sheet</b>. <b>Assets</b> (loans, bonds, cash at the central bank) are what it owns or is owed. <b>Liabilities</b> (customer deposits, borrowed money) are what it owes. <b>Equity</b> is the thin slice left over for the owners: <code>assets = liabilities + equity</code>. Income is net interest, fees and trading.',
    hook: 'Say “the bank owes you your deposit”. If that sentence feels natural, the rest follows: deposits are debt, loans are the bank’s investments, and equity is the cushion that takes losses first.',
    facts: [
      { v: 'A = L + E', l: 'the accounting identity: every unit of assets is funded either by liabilities (deposits, debt) or by equity' },
      { v: '3 lines', l: 'of defence: the business owns the risk, risk & compliance oversee it, internal audit checks both independently' },
      { v: '10×', l: 'leverage means equity is 10% of assets, so a 10% fall in asset value wipes the owners out' }
    ]
  },
  intro: {
    what: 'A bank takes money from people who have it now (depositors, investors) and gives it to people who need it now (home buyers, companies, governments). It also moves money (payments), keeps assets safe (custody) and helps clients invest or raise capital. It earns the spread between what it pays and what it charges, and fees for services.',
    analogy: { icon: '🏦', title: 'A warehouse that lends out the goods', text: 'Imagine a grain warehouse that promises every farmer “take your grain back any day” but lends most of it to bakers for a year. It works as long as farmers do not all come on the same day. That promise plus that lending is a bank, and “everyone comes on the same day” is a bank run.' },
    steps: [
      { t: 'Deposits come in (liability)', d: 'A customer pays in 100. The bank now holds 100 of cash (asset) and owes the customer 100 (liability). The customer’s account balance is the bank’s debt to them.' },
      { t: 'The bank lends (asset)', d: 'The bank keeps a part liquid (cash at the central bank, government bonds) and lends the rest as mortgages and company loans. Loans are assets: someone owes the bank.' },
      { t: 'It earns the spread', d: 'Borrowers pay, say, 5%. Depositors get 1.5%. The difference is <b>net interest income</b>. Divided by interest-earning assets it is the <b>net interest margin</b> (NIM).' },
      { t: 'Plus fees and trading', d: 'Payment and card fees, account fees, custody and advisory fees, commissions on trades, underwriting fees for bond and share issues, and trading income from making markets for clients.' },
      { t: 'Equity absorbs losses', d: 'If a borrower defaults, the loan is written down. Depositors are still owed the full amount, so the loss comes out of equity. When equity is gone the bank is insolvent.' },
      { t: 'Liquidity keeps it alive day to day', d: 'Deposits can leave today; loans come back over years. This <b>maturity transformation</b> is the service a bank sells and its main weakness. See <a href="bank-risk-capital.html">Risk, capital & regulation</a>.' }
    ],
    widget: 'bank-how-banks-work-intro',
    terms: [
      ['asset', 'Something the bank owns or is owed: loans, securities, cash at the central bank.'],
      ['liability', 'Something the bank owes: customer deposits, bonds it issued, money borrowed from other banks.'],
      ['equity (capital)', 'Assets minus liabilities. Belongs to shareholders and takes losses first.'],
      ['net interest margin (NIM)', 'Net interest income divided by average interest-earning assets, as a percentage.'],
      ['leverage', 'Total assets divided by equity. 20× means 5% equity.'],
      ['maturity transformation', 'Funding long-term assets with short-term liabilities.'],
      ['bank run', 'Many depositors withdrawing at once because they fear the bank cannot pay.'],
      ['universal bank', 'One group that does retail, corporate, wealth management, investment banking and asset management.']
    ]
  },
  visual: {
    title: 'A bank balance sheet you can break',
    caption: 'Total assets are fixed at 100. Move the sliders for the share lent out, the equity cushion and the two interest rates and watch net interest margin, leverage and return on equity. Then pull the deposit-outflow slider: the bank first pays from liquid assets, then has to sell loans at a 10% discount, and the loss comes out of equity. Numbers are illustrative.'
  },
  gotchas: [
    { trap: 'Thinking of deposits as the bank’s money', why: 'From the bank’s side a customer deposit is a debt. That is why <b>crediting</b> a customer account increases it: credits increase liabilities. Many ledger bugs come from mixing the customer’s view (“my asset”) with the bank’s view (“our liability”).', fix: 'Always state whose books you are describing. In the bank’s ledger: deposit accounts are liabilities, loan accounts are assets. See <a href="bank-accounts-ledger.html">Accounts, ledgers & double entry</a>.' },
    { trap: 'Confusing illiquid with insolvent', why: '<b>Insolvent</b>: assets are worth less than liabilities (equity ≤ 0). <b>Illiquid</b>: assets are fine but cannot be turned into cash fast enough to pay what is due today. A solvent bank can die of illiquidity, and a run can turn illiquidity into insolvency through fire sales.', fix: 'Name both when asked “why do banks fail”. Capital rules address solvency; liquidity rules (LCR, NSFR) and central bank lending address liquidity.' },
    { trap: '“Banks lend out deposits one for one”', why: 'When a bank grants a loan it credits the borrower’s account: a new loan (asset) and a new deposit (liability) appear together. What limits lending is capital, liquidity and demand, not a pile of deposits waiting in a vault.', fix: 'In an interview say: lending creates a deposit; the constraint is the capital ratio and funding the outflow when the borrower spends the money at another bank.' },
    { trap: 'Assuming high NIM is free profit', why: 'A wide margin usually means riskier borrowers or a larger rate mismatch (fixed-rate long loans funded by floating short deposits). When rates rise, funding costs reprice first and fixed-rate bonds lose market value.', fix: 'Look at NIM together with credit losses (cost of risk) and interest-rate risk in the banking book (IRRBB).' },
    { trap: 'Mixing up the investment bank and asset management', why: 'The <b>sell side</b> (investment bank) advises issuers, underwrites, and makes markets. The <b>buy side</b> (asset manager) invests client money in those markets. They sit behind information barriers (“Chinese walls”) because one has inside information the other must not use.', fix: 'Describe the business line you worked for with its side. See <a href="am-how-it-works.html">How asset management works</a>.' },
    { trap: 'Thinking the back office is “just operations”', why: 'Settlement, reconciliation, payments and reference data are where money actually moves and where breaks become losses. A front-office trade is only a promise until the back office settles it.', fix: 'When you describe a system, place it: front (client and trading), middle (risk, P&L, limits, compliance checks), back (confirmation, settlement, accounting, reconciliation).' },
    { trap: 'Treating the second line as the owner of risk', why: 'In the three-lines model the <b>first line</b> (business and its IT) owns and manages risk. Risk and compliance (second line) set policy and challenge. Audit (third line) is independent assurance. “Compliance approved it” does not transfer ownership.', fix: 'Controls in your service (limits, four-eyes approval, audit trail) are first-line controls. Build them as part of the product, not as an afterthought.' }
  ],
  scenarios: [
    { title: 'A run on a solvent bank', symptom: 'Rumours spread on social media on a Thursday. By Friday mobile-banking outflows are several times the normal daily volume. The liquid-asset buffer is shrinking by the hour, although loan quality has not changed.', cause: 'Maturity transformation. Deposits are payable on demand and, with instant payments and mobile apps, can leave in hours. Uninsured and concentrated deposits leave first. Selling long-dated bonds or loans quickly realises losses that were only on paper before.', fix: 'Business: diversified and insured funding, enough high-quality liquid assets, pre-positioned collateral at the central bank, a tested contingency funding plan. IT: intraday liquidity dashboards fed by real-time payment flows instead of an end-of-day batch, and payment systems that scale under peak load rather than failing and feeding the panic.' },
    { title: 'Rates rise and the margin shrinks', symptom: 'Policy rates rise by 3 percentage points in a year. Net interest income falls and the bond portfolio shows large unrealised losses.', cause: 'The bank had funded fixed-rate 10-year mortgages and bonds with deposits that reprice quickly. Depositors move to products that pay more; assets still earn the old low rate.', fix: 'Asset-liability management (ALM): measure the repricing gap, hedge with <a href="bank-fx-rates-derivatives.html">interest-rate swaps</a>, price deposits by behaviour. Systems: the treasury needs cash-flow level data from every product system, with consistent customer and product identifiers. This is one reason for <a href="bank-risk-capital.html">BCBS 239</a> data-aggregation work.' },
    { title: 'Front office books a trade the back office cannot settle', symptom: 'A new product is launched in the trading system. Trades are booked, risk looks fine, but settlement instructions fail and the general ledger shows a growing suspense balance.', cause: 'The product was set up front to back only in the front. Static data (settlement instructions, accounting rules, product mapping) was missing downstream. Front, middle and back office use different systems and need the same reference data.', fix: 'A new-product approval process that signs off every function before the first trade, shared reference data with one owner, and daily front-to-back reconciliations that raise breaks instead of letting them pile up in suspense accounts.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A simple bank: 800 of loans at 5%, 200 of bonds at 2%, funded by 900 of deposits at 1.5% and 100 of equity. What are net interest income and NIM?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal loans = new BigDecimal("800"), bonds = new BigDecimal("200"), deposits = new BigDecimal("900");
        BigDecimal income = loans.multiply(new BigDecimal("0.05")).add(bonds.multiply(new BigDecimal("0.02")));
        BigDecimal expense = deposits.multiply(new BigDecimal("0.015"));
        BigDecimal nii = income.subtract(expense);
        BigDecimal nim = nii.multiply(new BigDecimal("100"))
                .divide(loans.add(bonds), 2, RoundingMode.HALF_UP);
        System.out.println(nii.setScale(2, RoundingMode.HALF_UP) + " " + nim + "%");
    }
}`, options: ['44.00 4.40%', '30.50 3.05%', '30.50 3.39%', '26.50 2.65%'], answer: 1, run: true, expect: '30.50 3.05%', explain: 'Interest income = 800 × 5% + 200 × 2% = 44. Interest expense = 900 × 1.5% = 13.5. Net interest income = <b>30.5</b>. NIM divides by interest-earning <b>assets</b> (1,000), not by deposits: <b>3.05%</b>.' },
    { kind: 'predict', q: 'Deposits of 900, liquid assets of 150, equity of 100. 20% of deposits leave. Whatever liquid assets cannot cover is raised by selling loans at 90 cents per 1 of face value. What does the bank have left?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal deposits = new BigDecimal("900"), liquid = new BigDecimal("150"), equity = new BigDecimal("100");
        BigDecimal outflow = deposits.multiply(new BigDecimal("0.20"));
        BigDecimal shortfall = outflow.subtract(liquid).max(BigDecimal.ZERO);
        // selling face F at 0.90 raises 0.90 * F of cash
        BigDecimal faceSold = shortfall.divide(new BigDecimal("0.90"), 2, RoundingMode.HALF_UP);
        BigDecimal loss = faceSold.subtract(shortfall);
        System.out.println("shortfall=" + shortfall.setScale(2) + " loss=" + loss + " equity=" + equity.subtract(loss));
    }
}`, options: ['shortfall=30.00 loss=3.00 equity=97.00', 'shortfall=30.00 loss=3.33 equity=96.67', 'shortfall=180.00 loss=18.00 equity=82.00', 'shortfall=30.00 loss=0.00 equity=100.00'], answer: 1, run: true, expect: 'shortfall=30.00 loss=3.33 equity=96.67', explain: 'Outflow = 180. Liquid assets cover 150, so 30 must be raised. To get 30 of cash at 90 cents the bank sells 33.33 of loans and books a loss of <b>3.33</b>. Depositors are paid in full; equity pays for the fire sale.' },
    { kind: 'concept', q: 'A customer pays 1,000 in cash into a current account. What happens on the bank’s balance sheet?', options: ['Assets +1,000 and equity +1,000', 'Assets +1,000 (cash) and liabilities +1,000 (customer deposit)', 'Liabilities −1,000 and assets −1,000', 'Only an off-balance-sheet entry'], answer: 1, explain: 'The bank holds more cash (asset) and owes the customer the same amount (liability). Equity does not change: the bank is not richer, it is bigger.' },
    { kind: 'concept', q: 'A bank has assets of 1,000 and equity of 50. Borrowers default and 6% of assets are lost. Result?', options: ['Equity falls to 44', 'Equity falls to 47', 'The loss (60) exceeds equity (50): the bank is insolvent', 'Depositors lose 6% each'], answer: 2, explain: 'Leverage is 20×. A 6% asset loss is 60, more than the 50 of equity. Liabilities are unchanged, so assets no longer cover them. This is why regulators set minimum capital ratios.' },
    { kind: 'concept', q: 'Which activity belongs to the <b>investment bank</b> (sell side) of a universal bank?', options: ['Managing a mutual fund for retail investors', 'Underwriting a company’s bond issue and making markets in it', 'Granting a mortgage', 'Running a discretionary portfolio for a wealthy family'], answer: 1, explain: 'Underwriting (capital markets) and market-making (sales & trading) are investment-bank activities. Mutual funds are asset management, mortgages are retail banking, discretionary portfolios are <a href="bank-wealth-management.html">wealth management</a>.' },
    { kind: 'concept', q: 'Where does a market-risk limit monitoring system sit?', options: ['Front office', 'Middle office', 'Back office', 'Internal audit'], answer: 1, explain: 'The middle office independently measures risk and P&L and checks limits on what the front office traded. The back office confirms and settles. Audit reviews all of them.' },
    { kind: 'concept', q: 'Policy rates rise sharply. A bank holds many fixed-rate long loans funded by on-demand deposits. Most likely first effect on NIM?', options: ['NIM widens because loans pay more', 'NIM narrows: funding reprices upward quickly while fixed-rate assets keep the old rate', 'No effect, rates cancel out', 'Equity rises'], answer: 1, explain: 'Liabilities reprice faster than assets, so interest expense grows before interest income does. A bank with floating-rate assets and sticky cheap deposits would see the opposite.' }
  ],
  interview: [
    { q: 'Explain in one minute how a bank makes money.', a: '<p>Three sources. <b>Net interest income</b>: it pays depositors and lenders less than it charges borrowers and earns on its bonds. <b>Fees and commissions</b>: payments, cards, accounts, custody, wealth and asset-management fees on assets under management, advisory and underwriting fees. <b>Trading income</b>: spreads earned from making markets for clients in FX, rates, credit and equities. Costs are staff, technology, credit losses and the cost of capital and funding.</p>', fu: 'Which of the three was your system closest to?', lvl: 'core' },
    { q: 'Why is a customer deposit a liability for the bank?', a: '<p>Because the bank owes that money back, usually on demand. The customer’s asset is the bank’s debt. In the ledger a deposit account has a credit balance; crediting it increases what the bank owes. Loans are the mirror image: the customer owes the bank, so a loan is a bank asset with a debit balance.</p>', lvl: 'core' },
    { q: 'What is maturity transformation and why does it cause runs?', a: '<p>The bank funds long-term, illiquid assets (a 25-year mortgage) with short-term liabilities (deposits payable today). It works because, normally, only a small share of depositors withdraw at once. If depositors doubt the bank, the rational move is to withdraw first. The bank must then sell assets quickly at a discount, which creates real losses and confirms the fear. Defences: deposit insurance, liquidity buffers, the central bank as lender of last resort.</p>', fu: 'What changed with mobile banking and instant payments? (Outflows that took days now take hours.)', lvl: 'core' },
    { q: 'What are the business lines of a universal bank?', a: '<ul><li><b>Retail / personal banking</b>: accounts, cards, mortgages, consumer loans.</li><li><b>Corporate banking</b>: loans, cash management, trade finance for companies.</li><li><b>Wealth management</b>: advice, portfolios and lending for wealthy clients.</li><li><b>Investment bank</b>: advisory (M&A), capital markets (equity and debt issuance), sales & trading, research.</li><li><b>Asset management</b>: funds and mandates for institutions and retail investors.</li></ul><p>Group functions sit across them: treasury, risk, compliance, finance, operations, technology.</p>', lvl: 'core' },
    { q: 'Front, middle and back office: what does each do?', a: '<p><b>Front office</b> faces the client or market and creates business: client advisors, traders, sales; systems are CRM, order management, trading and pricing. <b>Middle office</b> controls it: risk measurement, limits, P&L validation, trade support, some compliance checks. <b>Back office</b> completes it: confirmation, settlement, payments, custody, accounting, reconciliation. A transaction flows front to back; data quality problems flow the other way as breaks.</p>', lvl: 'core' },
    { q: 'What are the three lines of defence?', a: '<p><b>First line</b>: the business and its operations and IT own the risks and run the controls. <b>Second line</b>: independent risk management and compliance set the framework, monitor and challenge. <b>Third line</b>: internal audit gives independent assurance to the board. For engineers: access controls, four-eyes approvals, limits and audit logs in your application are first-line controls, and auditors will ask for evidence that they worked.</p>', lvl: 'core' },
    { q: 'What is leverage and why are banks so leveraged?', a: '<p>Leverage = assets / equity. Banks typically run with equity of a few percent of total assets because deposits are cheap, stable funding and returns on equity come from the spread multiplied by leverage. The price is fragility: with 20× leverage a 5% loss on assets removes all equity. Regulation therefore sets a risk-weighted capital ratio and a simple leverage ratio. See <a href="bank-risk-capital.html">Risk, capital & regulation</a>.</p>', lvl: 'core' },
    { q: 'How does lending create deposits?', a: '<p>When a bank grants a loan it does not hand over someone else’s deposit. It books a loan asset and credits the borrower’s account: both sides of its balance sheet grow. When the borrower pays a supplier at another bank, the lending bank must settle that payment in central bank money, so it needs liquidity. Lending is limited by capital requirements, liquidity, credit risk appetite and loan demand.</p>', lvl: 'deep' },
    { q: 'What does the treasury / ALM function do?', a: '<p>It manages the balance sheet as a whole: funding and liquidity (enough liquid assets, a funding mix by maturity and currency), interest-rate risk in the banking book (the repricing mismatch between assets and liabilities), capital planning, and internal <b>funds transfer pricing</b>, which charges business lines for the funding their assets use and credits them for the deposits they bring. Worked examples in <a href="bank-treasury-repo.html">Treasury, funding &amp; securities financing</a>.</p>', fu: 'Why does treasury need data from every product system?', lvl: 'deep' },
    { q: 'What is the difference between the banking book and the trading book?', a: '<p>The <b>banking book</b> holds positions intended to be held, such as loans and deposits, mostly measured at amortised cost with credit-loss provisions. The <b>trading book</b> holds positions held for short-term resale or market-making, measured at fair value daily through P&L and subject to market-risk capital. The boundary matters because the capital treatment differs, and regulators restrict moving positions across it.</p>', lvl: 'deep' },
    { q: 'Where do IT systems sit in a bank? Give a map.', a: '<ul><li><b>Channels</b>: e-banking, mobile, advisor workbench, APIs.</li><li><b>Product processors</b>: core banking (accounts, deposits, <a href="bank-lending-credit.html">loans</a>), payments engine, <a href="bank-cards-open-banking.html">cards</a>, trading and order management, securities settlement and custody.</li><li><b>Reference data</b>: customer master, instrument master, prices, settlement instructions.</li><li><b>Control</b>: screening and transaction monitoring, risk engines, limits.</li><li><b>Finance</b>: sub-ledgers, general ledger, regulatory reporting.</li><li><b>Data</b>: warehouse / lake, reconciliation tools.</li></ul><p>Events flow from channels through processors into ledgers and reporting; reconciliations prove nothing was lost on the way. More and more of this runs in real time, because instant payments work around the clock, while many cores still close the day in a batch. The full picture with owners and data flows is in <a href="bank-functional-map.html">the functional map</a>; the centre of it is in <a href="bank-core-platforms.html">inside core banking platforms</a>; what is live and what is hype is in <a href="bank-tech-landscape.html">bank technology now</a>.</p>', lvl: 'core' },
    { q: 'Tell me about the domain you worked in. How would you structure the answer?', a: '<p>Four sentences. (1) The business: which line, which clients, how it earns. (2) The flow: what a transaction is and its lifecycle front to back. (3) Your system: where it sits in that flow, its inputs and outputs, its key entities. (4) What can go wrong: the control or reconciliation that catches it and one incident you handled. Use numbers (volumes, cut-offs, service levels) only if you are sure of them, and do not disclose confidential internals.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Balance sheet as a model (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

// Money is BigDecimal, never double. Positions are grouped by side.
enum Side { ASSET, LIABILITY, EQUITY }

record Position(String name, Side side, BigDecimal amount, BigDecimal rate) {
    BigDecimal interest() { return amount.multiply(rate); }
}

record BalanceSheet(java.util.List<Position> positions) {
    BigDecimal total(Side s) {
        return positions.stream().filter(p -> p.side() == s)
                .map(Position::amount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
    void assertBalanced() {            // A = L + E must hold after every posting
        if (total(Side.ASSET).compareTo(total(Side.LIABILITY).add(total(Side.EQUITY))) != 0)
            throw new IllegalStateException("balance sheet does not balance");
    }
    BigDecimal netInterestIncome() {
        return positions.stream().map(p -> switch (p.side()) {
            case ASSET -> p.interest();
            case LIABILITY -> p.interest().negate();
            case EQUITY -> BigDecimal.ZERO;
        }).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
    BigDecimal leverage() {
        return total(Side.ASSET).divide(total(Side.EQUITY), 1, RoundingMode.HALF_UP);
    }
}`, note: 'The invariant <code>assets = liabilities + equity</code> is the same invariant a double-entry ledger enforces posting by posting.' },
    { title: 'Income by business line (SQL)', lang: 'sql', code: `-- Management view: where does the bank earn? One row per booked income item.
CREATE TABLE income_item (
  id            bigserial PRIMARY KEY,
  booking_date  date        NOT NULL,
  business_line text        NOT NULL CHECK (business_line IN
                 ('RETAIL','CORPORATE','WEALTH','INVESTMENT_BANK','ASSET_MGMT')),
  income_type   text        NOT NULL CHECK (income_type IN
                 ('NET_INTEREST','FEES_COMMISSIONS','TRADING')),
  amount        numeric(18,2) NOT NULL,
  currency      char(3)     NOT NULL
);

SELECT business_line,
       sum(amount) FILTER (WHERE income_type = 'NET_INTEREST')     AS net_interest,
       sum(amount) FILTER (WHERE income_type = 'FEES_COMMISSIONS') AS fees,
       sum(amount) FILTER (WHERE income_type = 'TRADING')          AS trading,
       round(100.0 * sum(amount) FILTER (WHERE income_type = 'NET_INTEREST')
             / nullif(sum(amount), 0), 1)                          AS pct_interest
FROM   income_item
WHERE  booking_date >= date_trunc('year', current_date) AND currency = 'CHF'
GROUP  BY business_line
ORDER  BY sum(amount) DESC;`, note: 'Retail and corporate banking are usually interest-heavy; wealth and asset management are fee-heavy; the investment bank mixes fees and trading.' }
  ]
});
