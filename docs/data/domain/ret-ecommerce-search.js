IA.register({
  track: 'domain',
  slug: 'ret-ecommerce-search',
  title: 'E-commerce, product data & search',
  tagline: 'An online shop is a <b>data product</b> before it is a website. Customers can only buy what they can <b>find</b>, they can only find what is <b>described well</b>, and they only trust a page whose <b>price and stock are true right now</b>. This page follows a product from the supplier’s spreadsheet to the search result, the cart and the experiment that decides whether a change stays.',
  tldr: {
    problem: 'A shop has the phone case in the warehouse, but the listing says “TPU cover, SM-S” and nobody who types “clear case for my phone” ever sees it. Another item ranks first, but it sold out an hour ago. A third shows 29.99 in the list and 34.99 in the cart. Each sale is lost in the data or in the search engine, long before payment.',
    model: '<b>Product</b> (what it is) → <b>variants</b> (the exact thing you buy, one SKU each) → <b>offers</b> (who sells it, at what price, with what stock). A <b>PIM</b> holds and enriches the descriptions and publishes them. A <b>search index</b> is a copy built for finding. <b>Ranking</b> mixes relevance with business signals. The <b>funnel</b> counts where people stop, and <b>experiments</b> show which change helped.',
    hook: 'For any product a customer sees ask: which system owns each field, how old may each copy be, why is it at this <b>position</b>, and how would we know if another order sold more?',
    facts: [
      { v: '1 / (60 + rank)', l: 'reciprocal rank fusion: the usual way to merge a keyword result list with a vector result list. 60 is the customary constant' },
      { v: 'p < 0.0005', l: 'the strict alert level Microsoft has published for a sample ratio mismatch, the sign that an A/B test’s split is broken' },
      { v: '30 days', l: 'EU rule for announced price reductions: the reference price is normally the lowest price of at least the previous 30 days' }
    ]
  },
  intro: {
    what: 'E-commerce is selling through a website or app. In a store the customer sees the shelf, touches the product and asks a person. Online all of that must come from data: names, pictures, attributes, compatibility, price, delivery date, reviews. Search and category pages replace walking the aisles. The cart and the checkout replace the counter. Everything the customer does leaves a trace, so the shop can measure and improve in a way a store never could.',
    analogy: { icon: '📚', title: 'A library where the catalogue sells the books', text: 'A good library needs three things: a careful card for each book (product data), an index sorted by author, title and subject (search), and a librarian who knows which of forty matching books to hand you first (ranking). If the card is wrong the book may as well not exist. An online shop is the same library, except that the shelf changes every minute and the librarian is also asked to think about profit.' },
    steps: [
      { t: 'Create the item', d: 'A supplier sends data in a spreadsheet, an EDI file or an industry data pool. The shop maps it to its own categories and attributes, gives each sellable variant a SKU and links it to the barcode.' },
      { t: 'Enrich it', d: 'People and tools add titles, descriptions, pictures, dimensions, compatible models and translations. Rules check that required attributes are complete before the item may go live.' },
      { t: 'Publish it', d: 'The approved version is sent to the website, the app, store tills, marketplaces and advertising feeds. Each channel wants its own format and its own category tree.' },
      { t: 'Index it', d: 'A search document is built per product: text for matching, attributes for filters, and signals for ranking such as sales, margin and stock.' },
      { t: 'Find it', d: 'The customer searches or browses. The engine matches, filters and ranks, and the page shows the first twenty of perhaps eight hundred.' },
      { t: 'Decide', d: 'The product page answers the last questions: which size, does it fit my phone, when will it arrive, what if I return it. Price and availability here must be fresh.' },
      { t: 'Cart and checkout', d: 'The cart is priced again on the server, address and delivery are chosen, the payment is authorised, and the order goes to <a href="ret-omnichannel-orders.html">order management</a>.' },
      { t: 'Measure and test', d: 'Each step is counted. A change such as a new ranking is shown to a random half of visitors first, and it stays only if the numbers support it.' }
    ],
    widget: 'ret-ecommerce-search-intro',
    terms: [
      ['variant', 'One buyable version of a product: the case in black for one phone model. Each has its own SKU and usually its own barcode (GTIN).'],
      ['offer', 'A seller’s terms for a variant: price, stock, condition, delivery. On a marketplace one variant can have many offers.'],
      ['PIM', 'Product information management: the system that owns product descriptions, attributes and media, and the workflow that approves them.'],
      ['taxonomy', 'The category tree plus the set of attributes each category requires.'],
      ['syndication', 'Sending product data to other channels in the format each one demands.'],
      ['inverted index', 'A table from each word to the list of documents that contain it. The core structure of a search engine.'],
      ['analyser', 'The steps that turn text into index terms: split, lowercase, reduce “cases” to “case”.'],
      ['facet', 'A filter with counts, such as Colour: black (42).'],
      ['zero-result rate', 'The share of searches that return nothing.'],
      ['funnel', 'The ordered steps from visit to order, with the share of people who reach each.'],
      ['headless / composable', 'The screens are separate from the commerce engine and call it through APIs, and the engine itself is several replaceable services.'],
      ['BFF', 'Backend for frontend: a small service that gathers and shapes data for one client, for example the app.']
    ]
  },
  visual: {
    title: 'Search ranking playground',
    caption: 'One search, seven products. Set how much the score listens to <b>relevance</b>, <b>margin</b> and <b>stock</b> and watch the list reorder. The numbers below use a simple model of buyers: most people look at the top, and they buy only what fits the query and is in stock. Try “Margin greedy”: the shop earns less, because the list fills with things nobody asked for.'
  },
  gotchas: [
    { trap: 'Using the search index as the source of truth', why: 'The index is a copy, updated seconds or minutes after the real change. It can also lose an update or apply two in the wrong order. If the cart takes its price from the index, the customer pays yesterday’s price.', fix: 'Descriptions and facets may come from the index. <b>Price and stock are read from their owners</b> on the product page, in the cart and at order time. Every index update carries a version, and an older version never overwrites a newer one. A nightly job compares index and source.' },
    { trap: 'Free-text attributes', why: 'One supplier sends “Midnight”, another “black”, a third “BLK”. The colour filter now shows three values, and someone who ticks “black” misses two thirds of the range.', fix: 'Keep both values: the marketing colour for display and a <b>normalised</b> colour from a controlled list for filters. Type every attribute (number with unit, list, boolean) and validate at import.' },
    { trap: 'Ranking by margin or stock without a relevance floor', why: 'A small boost for profitable items works. A large one puts expensive headphones on top of a search for a phone case. Buyers leave, and the margin never arrives.', fix: 'Match and filter first, drop results below a relevance floor, then let business signals reorder items that are <b>about equally relevant</b>. Judge a change by margin per search and by a relevance measure together.' },
    { trap: 'Synonyms in both directions by default', why: '“Cover” should find “case”. But a two-way synonym “tablet = pad” also brings charging pads to people who want a tablet.', fix: 'Prefer one-way rules, scope them to a category, and review the top queries after each change. Multi-word synonyms (“screen protector” → “tempered glass”) need testing because word positions matter.' },
    { trap: 'Caching a page that contains personal or fast-changing data', why: 'A CDN (content delivery network, caches near the user) stores whatever it is told to. If the cached page includes a name, a cart count or a member price, the next visitor sees it.', fix: 'Cache the shell and the product description, and load price, stock and personal parts with separate short-lived calls. Mark personal responses <code>private, no-store</code>. Purge by tag (for example <code>product-123</code>) when the product changes instead of clearing everything.' },
    { trap: 'Forcing an account before payment', why: 'A person who only wants a cable will not choose a password. The step adds nothing the order needs.', fix: 'Offer <b>guest checkout</b>, ask for the email once, and offer an account on the confirmation page. Link the guest order later by verified email (see <a href="ret-customer-loyalty.html">Customer data &amp; loyalty</a>).' },
    { trap: 'Stopping an A/B test when it first looks good', why: 'The p-value wanders. Checking five times during a test and stopping at the first p below 0.05 gives about a 14% chance of a false win when nothing changed, not 5%.', fix: 'Fix the sample size before the start and read once, or use a sequential method designed for repeated looks. Check the sample ratio before reading any result.' },
    { trap: 'Counting bots as customers', why: 'Scrapers and launch-day bots create sessions that never buy. Conversion drops, stock is held in carts, and the experiment data is polluted.', fix: 'Classify traffic before it reaches the reports. Keep raw events, add a bot score, and publish the funnel for human traffic. Never let “add to cart” alone hold scarce stock for long.' }
  ],
  scenarios: [
    { title: 'Revenue from search falls 9% after a “small synonym fix”', symptom: 'On Tuesday the share of searches with a click drops. There are no errors, and latency is normal. The zero-result rate even improves.', diagnose: 'Replaying the 500 most frequent queries against the old and the new configuration shows that “charger” now returns cables first, because someone added “charger = cable” as a two-way synonym.', cause: 'Search configuration was treated as content, edited live, with only the zero-result rate as a check. More results is not the same as better results.', fix: 'Roll back the synonym file. Then treat search configuration as code: versioned, reviewed and tested against a list of judged queries. Compare the top ten before and after for the biggest queries, and release behind a flag to a share of traffic. Alert on click-through and add-to-cart per search, not only on zero results.' },
    { title: 'Launch morning: pages say “in stock”, carts say “sold out”', symptom: 'A new phone goes on sale. For twenty minutes the product page promises stock while checkout refuses. Social media calls it bait.', cause: 'The availability flag was rendered into the product page and cached at the CDN for 30 minutes. Reservations were correct, but the page was not part of them.', fix: 'Availability left the cached page and became its own call with a lifetime of a few seconds, fed by the same service that takes reservations. A purge is sent when an item crosses zero. The page says “limited, confirmed at checkout” while stock is scarce. A waiting room controls the arrival rate. See <a href="ret-omnichannel-orders.html">Omnichannel orders</a> for the reservation itself.' },
    { title: 'An experiment “wins” 8%, and the win disappears after rollout', symptom: 'A new product page shows +8% conversion with a z-score above 2. After full release, conversion is unchanged.', cause: 'The test had 50,000 users in control and 48,900 in treatment, although the split was planned at 50/50. The new page crashed on an old browser before it logged the visit. The visitors who bought least were missing from the treatment group.', fix: 'Reject any test whose split fails the sample ratio check. Log the assignment on the server <b>before</b> the page renders. Find the lost users by browser, device and entry page, repair the page and run the test again.', fixCode: `-- sample ratio check for a planned 50/50 split (alert if chi2 > 12.12, i.e. p < 0.0005)
WITH n AS (
  SELECT count(*) FILTER (WHERE arm = 'control')::numeric   AS c,
         count(*) FILTER (WHERE arm = 'treatment')::numeric AS t
  FROM exposure WHERE experiment_id = 'pdp-redesign'
)
SELECT c, t, round(power(c - t, 2) / (c + t), 2) AS chi2   -- same as summing (seen - expected)^2 / expected
FROM n;`, lang: 'sql' },
    { title: 'A marketplace pays sellers for orders that were returned', symptom: 'Finance finds that several closed sellers owe the marketplace money and cannot be reached.', cause: 'Payouts ran every day for all captured orders. Returns arrive one to four weeks later. The refund was taken from the seller’s next payout, but a seller who stopped selling had no next payout.', fix: 'Keep a <b>seller ledger</b> with one entry per sale, commission, refund, fee and payout. Release money only after delivery plus a hold period, keep a rolling reserve for new or risky sellers, and stop payouts when the balance would turn negative. Verify identity and bank account before the first payout.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'One day in a shop: 200,000 sessions, 90,000 that view a product, 18,000 carts, 9,000 checkouts started, 5,400 orders. The program prints the conversion rate, the cart abandonment rate, and the extra revenue if checkout completion rises from 60% to 65% at an average order of 120.00. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal pct(long part, long whole, int scale) {
        return BigDecimal.valueOf(part).multiply(BigDecimal.valueOf(100))
            .divide(BigDecimal.valueOf(whole), scale, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        long sessions = 200_000, productViews = 90_000, carts = 18_000, checkouts = 9_000, orders = 5_400;
        BigDecimal averageOrder = new BigDecimal("120.00");

        BigDecimal conversion = pct(orders, sessions, 2);
        BigDecimal cartAbandonment = pct(carts - orders, carts, 1);
        // checkout completion improves from 60% to 65%, nothing else changes
        BigDecimal newOrders = BigDecimal.valueOf(checkouts).multiply(new BigDecimal("0.65"));
        BigDecimal extraRevenue = newOrders.subtract(BigDecimal.valueOf(orders)).multiply(averageOrder)
            .setScale(0, RoundingMode.HALF_UP);
        System.out.println(conversion + " " + cartAbandonment + " " + extraRevenue);
    }
}`, run: true, expect: '2.70 70.0 54000', options: ['2.70 40.0 54000', '2.70 70.0 54000', '6.00 70.0 32400', '2.70 30.0 648000'], answer: 1, explain: 'Conversion is 5,400 ÷ 200,000 = <b>2.70%</b>. Of 18,000 carts, 12,600 did not become orders: <b>70.0%</b> abandonment. At 65% completion the 9,000 checkouts give 5,850 orders, 450 more, worth 450 × 120 = <b>54,000</b> a day. Five points on one late step matter because everyone at that step has already decided to buy.' },
    { kind: 'predict', q: 'An A/B test planned as 50/50 ends with 50,000 users and 1,500 buyers in control, 48,900 users and 1,585 buyers in treatment. The program prints the relative lift, the z-score of the difference, and the chi-squared statistic of the split. What does it print?', code: `public class Main {
    record Arm(long users, long buyers) { double rate() { return (double) buyers / users; } }

    static double zScore(Arm c, Arm t) {
        double pooled = (double) (c.buyers() + t.buyers()) / (c.users() + t.users());
        double se = Math.sqrt(pooled * (1 - pooled) * (1.0 / c.users() + 1.0 / t.users()));
        return (t.rate() - c.rate()) / se;
    }
    /** Chi-squared statistic for a planned 50/50 split, one degree of freedom. */
    static double splitChi2(Arm c, Arm t) {
        double expected = (c.users() + t.users()) / 2.0;
        return Math.pow(c.users() - expected, 2) / expected + Math.pow(t.users() - expected, 2) / expected;
    }
    public static void main(String[] a) {
        Arm control = new Arm(50_000, 1_500), treatment = new Arm(48_900, 1_585);
        double lift = treatment.rate() / control.rate() - 1;
        double chi2 = splitChi2(control, treatment);
        String verdict = chi2 > 12.12 ? "SRM: do not read the result" : "split ok";   // 12.12 = p of 0.0005
        System.out.printf("lift %.1f%% z %.2f chi2 %.1f %s%n", 100 * lift, zScore(control, treatment), chi2, verdict);
    }
}`, run: true, expect: 'lift 8.0% z 2.18 chi2 12.2 SRM: do not read the result', options: ['lift 0.2% z 2.18 chi2 12.2 split ok', 'lift 5.7% z 1.55 chi2 12.2 SRM: do not read the result', 'lift 8.0% z 1.10 chi2 0.5 split ok', 'lift 8.0% z 2.18 chi2 12.2 SRM: do not read the result'], answer: 3, explain: 'Rates are 3.00% and 3.24%, a relative lift of 8.0%, and z = 2.18 looks significant at the 5% level. But a fair coin almost never splits 98,900 users as 50,000 and 48,900: each side is 550 from 49,450, so chi² = 2 × 550² ÷ 49,450 = 12.2. The result is a <b>sample ratio mismatch</b>. About 1,100 treatment users are missing and they are probably not typical, so the lift means nothing until the cause is found.' },
    { kind: 'predict', q: 'A shop runs keyword search and vector search side by side and merges the two lists with reciprocal rank fusion, k = 60. What order does the program print?', code: `import java.util.*;

public class Main {
    static Map<String, Double> fuse(int k, List<List<String>> rankings) {
        Map<String, Double> score = new HashMap<>();
        for (List<String> ranking : rankings)
            for (int i = 0; i < ranking.size(); i++)
                score.merge(ranking.get(i), 1.0 / (k + i + 1), Double::sum);   // rank starts at 1
        return score;
    }
    public static void main(String[] a) {
        List<String> keyword = List.of("A", "B", "C", "D");     // from the inverted index
        List<String> vector  = List.of("B", "E", "C", "A");     // from nearest-neighbour search
        Map<String, Double> score = fuse(60, List.of(keyword, vector));
        List<String> order = new ArrayList<>(score.keySet());
        order.sort(Comparator.comparingDouble((String p) -> score.get(p)).reversed());
        System.out.println(String.join(" ", order));
    }
}`, run: true, expect: 'B A C E D', options: ['A B C D E', 'B E A C D', 'B A C E D', 'A B C E D'], answer: 2, explain: 'B is 2nd and 1st: 1/62 + 1/61 = 0.0325. A is 1st and 4th: 1/61 + 1/64 = 0.0320. C is 3rd twice: 2/63 = 0.0317. E and D appear in one list only: 1/62 = 0.0161 and 1/64 = 0.0156. Items that <b>both</b> methods find rise to the top. RRF uses only ranks, so it needs no attempt to compare a keyword score with a cosine similarity, which live on different scales.' },
    { kind: 'predict', q: 'A marketplace charges sellers 12% commission, returns the commission when an order is refunded, and holds back 10% of the net as a reserve. One seller has sales of 89.90, 45.00 and 120.10, and the 45.00 order comes back. The program prints commission, net, reserve and payout. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static final BigDecimal COMMISSION = new BigDecimal("0.12");
    static final BigDecimal RESERVE = new BigDecimal("0.10");

    static BigDecimal cents(BigDecimal v) { return v.setScale(2, RoundingMode.HALF_UP); }

    public static void main(String[] a) {
        BigDecimal[] sales = {new BigDecimal("89.90"), new BigDecimal("45.00"), new BigDecimal("120.10")};
        BigDecimal refund = new BigDecimal("45.00");               // the second order comes back

        BigDecimal gross = BigDecimal.ZERO, commission = BigDecimal.ZERO;
        for (BigDecimal s : sales) {
            gross = gross.add(s);
            commission = commission.add(cents(s.multiply(COMMISSION)));     // per order, as invoiced
        }
        commission = commission.subtract(cents(refund.multiply(COMMISSION)));  // commission returned on refund
        BigDecimal net = gross.subtract(refund).subtract(commission);
        BigDecimal held = cents(net.multiply(RESERVE));
        System.out.println(commission + " " + net + " " + held + " " + net.subtract(held));
    }
}`, run: true, expect: '25.20 184.80 18.48 166.32', options: ['30.60 179.40 17.94 161.46', '25.20 184.80 18.48 166.32', '25.20 229.80 22.98 206.82', '25.20 184.80 0.00 184.80'], answer: 1, explain: 'Commission per order: 10.79 + 5.40 + 14.41 = 30.60, less 5.40 returned = <b>25.20</b>. Net = 255.00 − 45.00 − 25.20 = <b>184.80</b>. Reserve 10% = <b>18.48</b>, so <b>166.32</b> is paid now. The 18.48 still belongs to the seller and must appear as a liability in the marketplace’s books. Whether commission is returned on refunds is a contract term, so it is data and not code.' },
    { kind: 'concept', q: 'A shopper ticks “Colour: black”. In the colour filter, what should the counts next to “blue” and “red” show?', options: ['The number of items in that colour that match all the <b>other</b> filters, so the shopper can add or switch', 'Zero, because only black items are now selected', 'The number of items in the whole shop', 'They should be hidden'], answer: 0, explain: 'Values inside one facet are normally combined with OR, and different facets with AND. So each facet is counted with all filters applied <b>except its own</b>. Search engines support this with filters that are applied after the counts (post filters) or with one filtered aggregation per facet. If the counts include the facet’s own filter, every other value drops to zero and the filter looks broken.' },
    { kind: 'concept', q: 'Which queries is pure vector (embedding) search most likely to get wrong?', options: ['“something to protect my phone when I drop it”', '“gift for a runner”', 'An exact model or part number, such as “MX-4410B”', '“warm light for reading”'], answer: 2, explain: 'Embeddings capture meaning, so they are good at the descriptive queries. A part number has little meaning, and the nearest vectors may be other part numbers that look alike. Keyword search matches it exactly. That is why shops use <b>hybrid</b> retrieval: both methods, a merge, and often a re-ranking step on the top results. Hard constraints such as “fits this model” and “in stock” stay as filters in either case.' },
    { kind: 'concept', q: 'Two versions of a product change arrive at the indexer out of order: version 8 (price 29.99) and then version 7 (price 34.99). What prevents the older one from winning?', options: ['Processing messages faster', 'Rebuilding the index every hour', 'A longer cache lifetime', 'A conditional write: index only if the incoming version is higher than the stored version'], answer: 3, explain: 'Queues redeliver and reorder. If each change carries a number that rises with every update in the source, the indexer can refuse older versions. Search engines offer this as external versioning, and in SQL it is <code>WHERE version &lt; :incoming</code>. Reindexing repairs errors later but shows the wrong price until then.' },
    { kind: 'concept', q: 'A marketplace lists one variant from six sellers. What is the “buy box”?', options: ['The payment form', 'The one offer that gets the main “Add to cart” button, chosen by rules such as total price, delivery speed, stock and seller performance', 'A box where buyers post requests', 'A paid advertisement that always goes to the highest bidder'], answer: 1, explain: 'Most buyers never open the list of other sellers, so the featured offer receives most of the sales. Winning it usually depends on total price including delivery, speed, availability and seller quality (cancellations, late shipments, defects). Marketplaces publish the principles but not the exact formula. The choice also attracts competition law attention when the marketplace sells its own goods beside third parties.' }
  ],
  interview: [
    { q: 'How would you model products, variants and offers?', a: '<p><b>Product</b>: what the customer thinks of as one thing (“clear magnetic case”), with title, description, brand, category and shared media. <b>Variant</b>: the exact item, defined by the options that vary (phone model, colour). One SKU, one or more GTINs, own pictures, weight and dimensions. <b>Offer</b>: seller + variant + price + condition + stock source + validity. A single-seller shop still benefits from the split, because price and stock change by the minute and descriptions change by the month.</p><p>Around them: <b>attributes</b> typed per category, <b>media</b> with roles (main, swatch, video), <b>bundles</b> (a parent with component SKUs and quantities; its stock is the minimum of what the components allow), and <b>relations</b>: accessory of, replaces, compatible with.</p>', fu: 'How is bundle availability computed? For each component divide available units by the quantity needed, round down, and take the smallest. With 9 chargers, 20 cables and a bundle of 1 charger + 2 cables: min(9, 10) = 9 bundles.', lvl: 'core' },
    { q: 'What does a PIM do that the ERP and the website do not?', a: '<p>The ERP knows the item as a thing to buy and account for: SKU, cost, supplier, tax class. The website shows it. The <b>PIM</b> sits between and owns the description: attributes, texts, translations, pictures, category placement, compatibility. Its real value is <b>workflow and quality</b>: import from suppliers, mapping, completeness score per channel, approval, publication with a version.</p><p>Neighbours are the DAM (digital asset management: image files and their rights) and MDM (master data management: one agreed identity for products, suppliers and customers across systems). In interviews say who is the <b>owner per field</b>. A shared table that everyone may write to is the usual cause of wrong titles.</p>', lvl: 'core' },
    { q: 'How do you handle compatibility, such as “fits my phone”?', a: 'Store it as data, not as words in a title: a table of accessory variant, device model and fit type (exact, partial, needs adapter), with a source and a date. The device model is a master-data entity with aliases, because customers write names and suppliers send model codes. Then compatibility can be a hard <b>filter</b> (“show only what fits”), a check in the cart (“this case does not fit the phone in your cart”), a recommendation source, and the ground truth for any AI assistant. A wrong fit is one of the avoidable reasons for returns, so measure returns with reason “does not fit” per accessory and feed that back.', lvl: 'core' },
    { q: 'Walk me through what happens when a customer types a query.', a: '<ol><li><b>Understand</b>: normalise the text with the same analyser used at indexing, correct spelling, expand synonyms, detect intent (a brand, a category, a part number, a help question).</li><li><b>Retrieve</b>: candidates from the inverted index, scored by a text formula such as BM25 (rare words count more, repeated words count less and less), and often from a vector index too.</li><li><b>Filter</b>: market, channel, compatibility, chosen facets.</li><li><b>Rank</b>: relevance first, then signals such as sales rate, availability, margin, newness, rating. Often a machine-learned model re-ranks the top few hundred.</li><li><b>Merchandise</b>: pinned items, campaigns, labelled sponsored results.</li><li><b>Respond</b>: results, facet counts, spelling suggestion. Log the query, the list shown and the positions, because every later analysis needs them.</li></ol>', fu: 'Why log what was shown and not only what was clicked? Without impressions and positions you cannot tell “not wanted” from “never seen”, and you cannot correct for the fact that the top position gets clicks simply for being on top.', lvl: 'core' },
    { q: 'How do you measure search quality?', a: '<p><b>Online</b>: click-through and add-to-cart per search, revenue or margin per search, zero-result rate, reformulation rate (the user types again), exit after search.</p><p><b>Offline</b>: a set of queries with judged results and a score such as <b>NDCG</b> (how close is the order to the ideal order, with the top counting most) or recall at 20. Offline tests are fast and catch disasters before release. Online tests decide.</p><p>Take the zero-result list apart by cause: spelling, missing synonym, product we do not sell (useful to buyers), product we sell but describe badly (a data task), filters too strict. Each has a different owner.</p>', lvl: 'core' },
    { q: 'How do you balance relevance against margin, stock and sponsored placement?', a: '<p>As an ordering problem with guardrails. First relevance decides who may appear. Then a score such as <code>0.7 × relevance + 0.15 × margin + 0.15 × availability</code> orders items that are close in relevance. Signals are scaled to 0..1, otherwise one expensive product dominates. Out-of-stock items are demoted or shown with an alternative, not deleted, since the page still answers the customer.</p><p><b>Retail media</b> means brands pay the retailer for sponsored positions in search and category pages. It has high margin and a cost: every weak ad pushes a good result down. So sponsored items must pass the same relevance floor, are clearly labelled, and are limited in number. Measure total margin per search, ad income included, against a group that sees fewer ads.</p><p>Weights are decided by experiment, not in a meeting. In the EU, consumer rules also require shops that rank offers of several sellers to explain the main ranking parameters; check the current text for your markets.</p>', lvl: 'deep' },
    { q: 'Prices and stock change all day. How do you keep search and pages fresh without breaking the site?', a: '<p>Split fields by how fast they change. Descriptions change rarely: full documents, long cache. Price and stock change constantly: small partial updates, or not in the index at all.</p><ul><li>Source systems publish changes through an <b>outbox</b>, with a version per SKU.</li><li>The indexer groups changes (for example every second), applies only newer versions, and writes a coarse stock signal (in, low, out) instead of the exact number, so 48 → 47 causes no write.</li><li>The list page may be a minute old. The product page asks the price and availability services. The cart recalculates. The order is the only binding step.</li><li>A sweep compares index and source each night and reports drift.</li></ul><p>State the tolerance per place: search one minute, product page a few seconds, checkout zero.</p>', fu: 'The price rose while the item was in the cart. What now? Reprice on the server, tell the customer before payment, and follow a written policy such as honouring the old price for a short time. Never change the total silently.', lvl: 'deep' },
    { q: 'What makes a good cart and checkout, seen from the backend?', a: '<p>The <b>cart</b> is a list of intentions: SKU, quantity, chosen options, seller. Prices in it are a display. The server recalculates prices, promotions and tax from their owners at each step. A guest cart is found by a random token, and it is <b>merged</b> with the account cart at sign-in by a stated rule (add quantities or keep the larger, never lose an item).</p><p>The <b>checkout</b> is a short state machine: address → delivery options → payment → place order. “Place order” takes an idempotency key, so a double click or a retry returns the same order. Reserve scarce stock at checkout with an expiry, not at add-to-cart. Payment details go straight to the payment provider, see <a href="ret-pos-payments.html">POS &amp; payments</a>.</p><p>Abandonment is mostly information arriving late: delivery cost, delivery date, forced account, missing payment method. Show them earlier. Reminder messages need the consent rules of <a href="ret-customer-loyalty.html">the customer data page</a>.</p>', lvl: 'core' },
    { q: 'What is composable or headless commerce, and when would you advise against it?', a: '<p><b>Headless</b>: the storefront is its own application and talks to the commerce engine through APIs. <b>Composable</b>: the engine is a set of services too (catalogue, search, cart, promotion, content, payments), each bought or built and replaceable.</p><p>It pays when there are several channels, a special checkout, or release cycles that must be independent. The bill: you own the integration, the latency budget, consistency between services, and end-to-end monitoring. A <b>BFF</b> per client keeps the screens simple by combining calls, but keep business rules out of it.</p><p>I would advise a small team with one standard shop to stay on one platform. A middle way is to keep the platform and extract the part that hurts most, often search or content, step by step.</p>', lvl: 'deep' },
    { q: 'Design an A/B test for a new ranking. What can go wrong?', a: '<p><b>Design</b>: one primary measure (margin per user who searched), guardrails (latency, zero-result rate, returns), the unit is the <b>user</b> and not the page view, and assignment by hashing user id + experiment id so it is stable. Compute the size first. A common rule: users per arm ≈ 16 × p(1 − p) ÷ δ². For a 3% conversion rate and a wish to detect 3.0% → 3.3%: 16 × 0.03 × 0.97 ÷ 0.003² ≈ 51,700 per arm.</p><p><b>What goes wrong</b>: a <b>sample ratio mismatch</b>; peeking; testing twenty measures and reporting the one that moved; novelty (people click on anything new for a week); running for three days when weekends differ; and <b>interference</b>: if the new ranking sells out an item, the control group loses it too.</p><p>If the new version replaces only part of the list, <b>interleaving</b> (mixing results from both rankers in one list and counting which side wins clicks) needs far fewer users, but it measures preference and not revenue.</p>', fu: 'How are feature flags different from experiments? A flag decides who sees which code and lets you switch off instantly. An experiment adds random assignment, exposure logging and analysis. They share the same switch, but a gradual rollout from 1% to 100% is not by itself a test.', lvl: 'deep' },
    { q: 'How do you protect a product launch from bots?', a: '<p>Bots create accounts early, watch the page, and buy in milliseconds to resell. No single control stops them, so use layers: edge filtering by behaviour and reputation; a <b>waiting room</b> that admits a steady rate and picks at random among people who arrived before the opening, so being first by a millisecond is worth nothing; purchase limits per person, address, payment card and device; server-side checks that the steps were done in a possible time; reservation that expires; and review of suspicious orders <b>before</b> shipping.</p><p>For phones there is a stronger filter: eligibility of an existing account, a credit check or activation. Real people must still get through, so watch false positives and support accessible challenges. The US ban on ticket-buying bots (BOTS Act, 2016) covers event tickets. Bills to extend it to retail goods had been introduced, but I found no sign that one had passed by December 2026.</p>', lvl: 'deep' },
    { q: 'What changes when a shop becomes a marketplace?', a: '<p>The shop now lists, ranks and collects money for <b>other sellers</b>. New parts:</p><ul><li><b>Onboarding</b>: identity, tax and bank verification, screening, contract. In the US the INFORM Consumers Act requires marketplaces to collect and verify details of high-volume sellers (in short: 200 or more sales and 5,000 dollars or more in a 12-month period).</li><li><b>Catalogue matching</b>: is this seller’s item the same variant as ours? Match on GTIN, then on attributes. Wrong merges mix reviews of different products.</li><li><b>Offer selection</b>: the buy box.</li><li><b>Split orders</b>: one checkout, several sellers, several shipments, one payment to divide.</li><li><b>Settlement</b>: commission, fees, refunds, reserve, payout. The marketplace often books only the <b>commission</b> as revenue (agent) instead of the full sale (principal), depending on who controls the goods.</li><li><b>Trust</b>: counterfeits, unsafe goods, fake reviews. A US FTC rule in force since 21 October 2024 prohibits fake reviews, including those written by AI.</li></ul>', lvl: 'deep' },
    { q: 'How do AI shopping agents change product data and checkout?', a: '<p>An assistant that shops for a person does not see your page design. It reads <b>data</b>. So the basics gain value: clean attributes, GTINs, explicit compatibility, current price and availability, delivery and return terms. Publish them as schema.org <code>Product</code> and <code>Offer</code> markup (variants grouped with <code>ProductGroup</code>) and as product feeds, and keep feed, page and checkout price equal.</p><p>For buying, open protocols appeared. The <b>Agentic Commerce Protocol</b> is maintained by OpenAI and Stripe; its public repository calls it beta and lists 2026-04-17 as the latest dated version. The <b>Universal Commerce Protocol</b> was announced by Google with several retailers in January 2026 and describes checkout, orders and account linking over REST, MCP or agent-to-agent transports. The area moves fast: ChatGPT’s in-chat Instant Checkout started in September 2025 and was wound down in March 2026 in favour of product discovery with purchase at the merchant.</p><p>So design for change: one internal checkout API with idempotency, stock and price checks and spending limits, and a thin <b>adapter</b> per protocol. Decide how you verify that the agent acts for the customer, who bears fraud, and how the order is marked in reports.</p>', fu: 'How would you use an LLM inside the shop? Good first uses: extracting attributes from supplier texts with a confidence score and human review, turning a long question into filters, and explaining why an item fits. The model proposes, the catalogue decides. It must not state a price or a compatibility that is not in the data.', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p>Checked in December 2026. I <b>opened</b> the two protocol repositories. For the other items I saw <b>search extracts only</b>, not the full documents, so read the originals before relying on them.</p><ul><li><a href="https://github.com/agentic-commerce-protocol/agentic-commerce-protocol" target="_blank" rel="noopener">Agentic Commerce Protocol repository</a> (opened)</li><li><a href="https://github.com/Universal-Commerce-Protocol/ucp" target="_blank" rel="noopener">Universal Commerce Protocol repository</a> (opened); <a href="https://ucp.dev/documentation/announcements/" target="_blank" rel="noopener">announcements</a> (extract, latest release seen: 2026-08-25)</li><li><a href="https://www.digitalcommerce360.com/2026/03/06/openai-shifts-checkout-plans-agentic-commerce-strategy/" target="_blank" rel="noopener">Digital Commerce 360, March 2026, on Instant Checkout</a> (extract)</li><li><a href="https://www.microsoft.com/en-us/research/articles/diagnosing-sample-ratio-mismatch-in-a-b-testing/" target="_blank" rel="noopener">Microsoft Research on sample ratio mismatch</a> (extract)</li><li><a href="https://developers.google.com/search/docs/appearance/structured-data/product-variants" target="_blank" rel="noopener">Google Search Central: product variant structured data</a> (extract)</li><li><a href="https://www.ftc.gov/INFORMAct" target="_blank" rel="noopener">FTC: INFORM Consumers Act</a> and <a href="https://www.ecfr.gov/current/title-16/chapter-I/subchapter-D/part-465" target="_blank" rel="noopener">16 CFR Part 465, reviews rule</a> (extracts)</li><li><a href="https://www.rpclegal.com/snapshots/consumer/spring-2022/european-commission-publishes-guidance-on-price-promotions-under-the-omnibus-directive/" target="_blank" rel="noopener">RPC on the EU 30-day prior price rule</a> (extract); member states differ on exceptions</li><li><a href="https://www.congress.gov/119/bills/s3516/BILLS-119s3516is.htm" target="_blank" rel="noopener">S.3516, Stopping Grinch Bots Act of 2025, as introduced</a> (extract)</li></ul><p>The peeking figure (14% with five looks) was checked by simulation. Funnel, ranking and settlement numbers are invented examples.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Blended ranking and stable assignment (Java)', lang: 'java', code: `import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;

/** What the retrieval step returns: text relevance already scaled to 0..1. */
record Candidate(String sku, double relevance, double marginShare, int available, boolean sponsored) {}

record RankingWeights(String version, double relevance, double margin, double stock, double relevanceFloor) {}

record Ranked(String sku, int position, double score, String weightsVersion) {}   // logged with every impression

final class Ranker {
    List<Ranked> rank(List<Candidate> found, RankingWeights w) {
        List<Candidate> kept = found.stream()
            .filter(c -> c.relevance() >= w.relevanceFloor())           // applies to sponsored items too
            .sorted(Comparator
                .comparing((Candidate c) -> c.available() == 0)         // sold out goes last, but stays visible
                .thenComparing(Comparator.comparingDouble((Candidate c) -> score(c, w)).reversed())
                .thenComparing(Candidate::sku))                         // stable order for equal scores
            .toList();
        List<Ranked> out = new ArrayList<>();
        for (int i = 0; i < kept.size(); i++)
            out.add(new Ranked(kept.get(i).sku(), i + 1, score(kept.get(i), w), w.version()));
        return out;
    }
    private static double score(Candidate c, RankingWeights w) {
        double stock = Math.min(1.0, c.available() / 20.0);             // 20 or more units is "plenty"
        return w.relevance() * c.relevance() + w.margin() * c.marginShare() + w.stock() * stock;
    }
}

final class Assignment {
    /** The same user always gets the same arm, and different experiments split independently. */
    static String arm(String experimentId, String userId, int treatmentPercent) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256")
                .digest((experimentId + ":" + userId).getBytes(StandardCharsets.UTF_8));
            int bucket = Math.floorMod(java.nio.ByteBuffer.wrap(h).getInt(), 100);
            return bucket < treatmentPercent ? "treatment" : "control";
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}`, note: 'Scores are not money, so double is fine here. The weights version is stored with each impression: without it nobody can explain last Tuesday’s ranking.' },
    { title: 'Catalogue, offers and compatibility (Postgres)', lang: 'sql', code: `CREATE TABLE product (
  product_id  bigint PRIMARY KEY,
  title       text NOT NULL,
  brand       text NOT NULL,
  category_id text NOT NULL,
  attributes  jsonb NOT NULL DEFAULT '{}',          -- validated against the category's attribute schema
  status      text NOT NULL CHECK (status IN ('DRAFT','APPROVED','RETIRED')),
  version     bigint NOT NULL DEFAULT 1             -- rises on every change; the indexer relies on it
);
CREATE TABLE variant (
  sku         text PRIMARY KEY,
  product_id  bigint NOT NULL REFERENCES product,
  options     jsonb NOT NULL,                       -- {"colour":"Midnight","colour_norm":"black"}
  gtin        text UNIQUE,
  UNIQUE (product_id, options)                      -- the same combination cannot exist twice
);
CREATE TABLE offer (
  offer_id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sku         text NOT NULL REFERENCES variant,
  seller_id   text NOT NULL,
  price       numeric(10,2) NOT NULL CHECK (price >= 0),
  condition   text NOT NULL DEFAULT 'NEW',
  active      boolean NOT NULL DEFAULT true,
  UNIQUE (sku, seller_id, condition)
);
CREATE TABLE fits (                                 -- compatibility is data, not words in a title
  accessory_sku text NOT NULL REFERENCES variant,
  device_model  text NOT NULL,
  fit           text NOT NULL CHECK (fit IN ('EXACT','PARTIAL')),
  source        text NOT NULL,
  PRIMARY KEY (accessory_sku, device_model)
);
CREATE TABLE search_doc (sku text PRIMARY KEY, body jsonb NOT NULL, version bigint NOT NULL);

-- Out-of-order safe index update: an older version changes nothing.
INSERT INTO search_doc (sku, body, version) VALUES ('CASE-CLR-01', '{"title":"Clear case"}', 8)
ON CONFLICT (sku) DO UPDATE SET body = EXCLUDED.body, version = EXCLUDED.version
WHERE search_doc.version < EXCLUDED.version;

-- Quality gate: approved phone cases that no customer can find by model.
SELECT v.sku, p.title
FROM variant v JOIN product p USING (product_id)
LEFT JOIN fits f ON f.accessory_sku = v.sku
WHERE p.category_id = 'PHONE_CASES' AND p.status = 'APPROVED' AND f.accessory_sku IS NULL;` },
    { title: 'Search quality report (Postgres)', lang: 'sql', code: `CREATE TABLE search_event (
  search_id   uuid PRIMARY KEY,
  user_key    text NOT NULL,
  query_norm  text NOT NULL,                        -- trimmed, lowercased
  results     int  NOT NULL,
  bot_score   real NOT NULL DEFAULT 0,
  at          timestamptz NOT NULL
);
CREATE TABLE search_action (                        -- what happened after the list was shown
  search_id   uuid NOT NULL REFERENCES search_event,
  sku         text NOT NULL,
  position    int  NOT NULL,
  action      text NOT NULL CHECK (action IN ('CLICK','CART','ORDER')),
  margin      numeric(10,2)
);

-- The work list for merchandisers: frequent queries that fail, worst first.
SELECT e.query_norm,
       count(*)                                                   AS searches,
       round(100.0 * avg((e.results = 0)::int), 1)                AS zero_result_pct,
       round(100.0 * avg((a.clicks > 0)::int), 1)                 AS click_pct,
       round(sum(a.margin) / count(*), 3)                         AS margin_per_search
FROM search_event e
CROSS JOIN LATERAL (
  SELECT count(*) FILTER (WHERE action = 'CLICK')                 AS clicks,
         coalesce(sum(margin) FILTER (WHERE action = 'ORDER'), 0) AS margin
  FROM search_action s WHERE s.search_id = e.search_id
) a
WHERE e.at >= now() - interval '7 days' AND e.bot_score < 0.5
GROUP BY e.query_norm
HAVING count(*) >= 100
ORDER BY count(*) * avg((a.clicks = 0)::int) DESC
LIMIT 50;`, note: 'The ordering multiplies frequency by failure rate, so a common query that half fails outranks a rare one that always fails.' }
  ]
});
