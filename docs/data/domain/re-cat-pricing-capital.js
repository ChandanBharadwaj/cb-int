IA.register({
  track: 'domain',
  slug: 're-cat-pricing-capital',
  title: 'Cat modelling, pricing & capital',
  tagline: 'Thirty years of claims history say almost nothing about a 1-in-200-year earthquake. So the industry <b>simulates</b> tens of thousands of possible years, reads prices and capital off the resulting <b>exceedance probability curve</b>, and holds enough capital to survive the far end of it.',
  tldr: {
    problem: 'Catastrophe losses are rare, huge and correlated: one hurricane hits every policy in a region. History is too short to price them, and adding up “worst cases” per region gives nonsense. Developers meet this as large event tables, return periods that people misread, and numbers that jump when a model version changes.',
    model: 'A <b>cat model</b> = hazard (simulated events with annual rates) × exposure (what is insured, where) × vulnerability (how badly it is damaged) → financial terms → an <b>event loss table</b>. From it: <b>AAL</b> (average annual loss), the <b>EP curve</b> (loss versus probability of exceeding it) and the <b>expected loss to a layer</b>. <b>Price</b> = expected loss + capital load + expenses + margin. <b>Capital</b> is set at an extreme point of the curve by a regulator or rating agency.',
    hook: '“A 1-in-100 loss does not come once every 100 years. It has a <b>1% chance every single year</b>, and about a 63% chance of happening at least once in 100 years.”',
    facts: [
      { v: '63.4%', l: 'chance of at least one 1-in-100-year loss within 100 years: 1 − 0.99^100' },
      { v: '99.5%', l: 'Solvency II (EU): the solvency capital requirement is the one-year value at risk at this level, a 1-in-200-year loss of own funds' },
      { v: '1 Jan 2023', l: 'IFRS 17 Insurance Contracts applies to annual periods beginning on or after this date' }
    ]
  },
  intro: {
    what: 'For car accidents an insurer has millions of data points and can price from history. For a major earthquake under a big city it may have none. A <b>catastrophe model</b> replaces missing history with physics and engineering: it generates a large catalogue of events that <b>could</b> happen, each with a probability, and works out what each would cost for the buildings actually insured. Everything else on this page (price, retrocession, capital) is read from that output. The structures being priced are explained in <a href="re-treaty-types.html">Treaty types</a>.',
    analogy: { icon: '🎲', title: 'Rolling the year 10 000 times', text: 'You cannot learn the odds of a loaded die from three rolls. But if you know how the die is built, you can roll a simulated copy 10 000 times. Sort the results from worst to best: the 100th worst of 10 000 is your 1-in-100 result. A cat model does this with simulated storm seasons instead of dice.' },
    steps: [
      { t: 'Hazard: a catalogue of events', d: 'Scientists build a stochastic <b>event set</b>: tens of thousands of simulated hurricanes, earthquakes or floods, each with an annual rate and a footprint (wind speed, ground shaking or water depth at every location).' },
      { t: 'Exposure: what is insured', d: 'The cedent’s portfolio: each location’s address or coordinates, construction type, occupancy, year built, sums insured and policy terms. Poor exposure data is the largest practical source of error.' },
      { t: 'Vulnerability: how much breaks', d: 'Damage functions turn the hazard intensity at a location into a damage ratio for that kind of building. A timber house and a steel-frame warehouse react differently to the same wind.' },
      { t: 'Financial: who pays', d: 'Deductibles, limits and reinsurance terms are applied to the damage to get the insured loss per event. The result is an <b>event loss table</b> (ELT): event, annual rate, loss.' },
      { t: 'From events to years', d: 'Simulating many years gives a <b>year loss table</b> (YLT). Sorting the years by loss gives the EP curve: <b>OEP</b> uses the largest single event in each year, <b>AEP</b> the sum of all events in the year.' },
      { t: 'Price and capital', d: 'The mean of the simulated annual losses is the <b>AAL</b>, the pure premium. The tail of the curve (1-in-100, 1-in-250) drives how much capital must stand behind the business, and so the loading on top of the pure premium.' }
    ],
    widget: 're-cat-pricing-capital-intro',
    terms: [
      ['return period', '1 ÷ annual exceedance probability. A 250-year loss has a 0.4% chance of being exceeded in any one year.'],
      ['AAL', 'Average annual loss: the expected loss per year, equal to the sum of rate × loss over all events. (In treaty wordings the same letters can mean annual aggregate limit.)'],
      ['OEP / AEP', 'Occurrence exceedance probability: the largest event in a year. Aggregate exceedance probability: the total of all events in a year. AEP ≥ OEP at every return period.'],
      ['PML', 'Probable maximum loss. In cat usage, the loss at a chosen return period. Always ask: which return period, OEP or AEP, gross or net?'],
      ['VaR / TVaR', 'Value at risk: the loss at a percentile. Tail value at risk (expected shortfall): the average of all losses beyond that percentile.'],
      ['loss on line / rate on line', 'Expected loss to a layer ÷ limit, and premium ÷ limit. Their ratio is the price multiple.'],
      ['ILS', 'Insurance-linked securities: capital-market instruments such as catastrophe bonds that transfer insurance risk to investors.'],
      ['SCR', 'Solvency capital requirement under Solvency II: capital to withstand a 1-in-200 year over a one-year horizon.']
    ]
  },
  visual: {
    title: 'Exceedance-probability explorer',
    caption: 'The widget simulates 10 000 years. Each year gets a random number of events (Poisson with the chosen frequency), each with a random size (lognormal). The solid line is the OEP curve, the dashed line the AEP curve; the return period axis is logarithmic. The shaded band is a per-occurrence layer. Make events more frequent, or the tail heavier, and watch the 1-in-100 loss move much more than the average. Then slide the layer up the curve and see its expected loss fall.'
  },
  gotchas: [
    { trap: '“We had the 1-in-100 last year, so we are safe for a century”', why: 'Return period is a probability, not a schedule. Years are treated as independent: after a 1-in-100 loss the chance of another next year is still 1%. Over 10 years the chance of at least one is 1 − 0.99^10 = 9.6%.', fix: 'Present annual probabilities next to return periods, and show the probability over the planning horizon. Never write code or reports that imply a waiting time.' },
    { trap: 'Mixing OEP and AEP', why: 'A per-occurrence layer responds to single events, so OEP is the relevant curve. Annual aggregate covers and capital need AEP. For perils with many medium events per year (hail, flood) the two differ widely; reading the wrong one misprices the cover.', fix: 'Store the perspective (OEP or AEP) and the financial basis (ground-up, gross, net of reinsurance) with every curve point. Refuse to compare numbers whose metadata differs.' },
    { trap: 'Adding up PMLs', why: 'The 1-in-250 loss of Europe plus the 1-in-250 loss of Japan is not the 1-in-250 loss of the portfolio: that would need both to happen in the same year. Tail metrics are not additive, and summing them overstates capital.', fix: 'Combine portfolios at the event or simulated-year level (join the year loss tables on the simulation year, add, then re-sort). Only AAL is additive.' },
    { trap: 'Treating AAL as a typical year', why: 'For a high layer, most simulated years have zero loss and a few have a total loss. An AAL of 1.3m on a 50m layer does not mean “about 1.3m a year”. It means roughly “nothing in most years, 50m once in a long while”.', fix: 'Report AAL with the probability of attachment and exhaustion and the standard deviation. Price on expected loss <b>plus</b> a load for volatility.' },
    { trap: 'Trusting model output built on bad exposure data', why: 'Locations geocoded to a postcode or city centroid can sit outside a flood zone on the map and inside it in reality. Unknown construction or occupancy falls back to defaults. The model then produces a precise but wrong number.', fix: 'Measure data quality as a first-class output: share of sums insured geocoded at address level, share with known construction, occupancy and year built. Reinsurers load the price for poor data.' },
    { trap: 'Comparing results across model versions', why: 'A vendor model update can change a portfolio’s 1-in-250 loss by a large percentage with no change in the portfolio. Trend charts that mix versions show risk “growing” when only the model changed.', fix: 'Stamp every result with vendor, model, version, event-set id and settings. On a model change, run old and new side by side on the same exposure and report the change in a separate “model change” column.' },
    { trap: 'Assuming the model covers everything', why: 'Models exist for the main perils and regions. Losses also come from non-modelled perils and effects: a peril without a model in that country, business interruption far from the event, post-event price surges for repairs. Actual losses then exceed the modelled ones.', fix: 'Keep an explicit list of non-modelled exposures with a loading or scenario for each. Track actual versus modelled loss per event to calibrate.' }
  ],
  scenarios: [
    { title: 'The 1-in-250 jumps 20% overnight', symptom: 'The quarterly capital report shows the net 1-in-250 windstorm loss up 20%. Underwriters wrote no new business. Management asks who took the extra risk.', cause: 'The modelling team moved to a new version of the vendor’s windstorm model. Hazard and vulnerability assumptions changed; the exposure did not. The report had no version field and plotted the two results on one trend line.', fix: 'Version every model run. Rerun the prior quarter’s exposure on the new model to separate “model change” from “portfolio change”. Phase the new view into pricing and limits by an explicit governance decision, and tell cedents and rating agencies before they find out themselves.' },
    { title: 'Flood losses in a zone with “no exposure”', symptom: 'After a river flood a cedent reports 40m of claims in a postcode area where the accumulation system showed almost no flood-exposed sums insured.', cause: 'Thirty per cent of locations had only a postcode. They were geocoded to the centroid of the postcode area, which lies on a hill. The insured industrial estates lie along the river.', fix: 'Capture coordinates or full addresses at underwriting. For low-resolution records, distribute the exposure over the area in proportion to building density instead of placing it at the centroid, and flag the resolution. Report geocoding quality with every accumulation and model result.' },
    { title: 'Capital figure built by summing regional tails', symptom: 'A spreadsheet adds the 1-in-200 losses of five regions to get a group catastrophe capital of 900m. The internal model says 520m. Both cannot be right.', cause: 'The spreadsheet assumed all five extreme years coincide. The regions are largely independent, so the group 1-in-200 year is far below the sum.', fix: 'Aggregate on simulated years: one common year loss table across perils and regions, then take the percentile. If only standalone figures exist, use a correlation matrix: for two independent risks of 100 each the combined figure is √(100² + 100²) = 141, not 200.' },
    { title: 'Burning cost says the layer is free', symptom: 'A new 50m xs 50m layer has had no losses in ten years. The experience-rated price is zero. The underwriter quotes a very low rate; the next year a storm costs the full limit.', cause: 'Ten loss-free years say nothing about a layer that attaches at roughly a 1-in-25 event. Experience rating only works where losses are frequent enough to be credible.', fix: 'Price high layers from exposure and model output: expected loss from the event loss table plus a capital load. Use burning cost for working layers, blend the two in between, and show the modelled probability of attachment on the pricing sheet.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Chance of at least one exceedance: a 100-year loss within 1 year, a 100-year loss within 100 years, and a 250-year loss over a 30-year mortgage. What does this print?', code: `import java.util.Locale;

public class Main {
    static double atLeastOnce(int returnPeriod, int years) {
        return 100 * (1 - Math.pow(1 - 1.0 / returnPeriod, years));
    }

    public static void main(String[] a) {
        System.out.println(String.format(Locale.ROOT, "%.1f%% %.1f%% %.1f%%",
                atLeastOnce(100, 1), atLeastOnce(100, 100), atLeastOnce(250, 30)));
    }
}`, options: ['1.0% 100.0% 12.0%', '1.0% 63.4% 11.3%', '1.0% 50.0% 8.3%', '0.0% 63.4% 30.0%'], answer: 1, run: true, expect: '1.0% 63.4% 11.3%', explain: 'One year: 1 ÷ 100 = <b>1%</b>. A hundred years: 1 − 0.99^100 = 1 − 0.366 = <b>63.4%</b>, not 100%. A 250-year loss over 30 years: 1 − 0.996^30 = <b>11.3%</b>, slightly less than the naive 30 ÷ 250 = 12% because two occurrences are counted once.' },
    { kind: 'predict', q: 'An event loss table with five events (annual rate, loss in millions). What are the average annual loss, the expected loss to a 50 xs 50 layer, and the layer’s loss on line?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    record Event(String rate, String loss) { }

    public static void main(String[] a) {
        Event[] elt = {
            new Event("0.10", "10"), new Event("0.04", "40"), new Event("0.02", "80"),
            new Event("0.01", "150"), new Event("0.004", "300")
        };
        BigDecimal attach = new BigDecimal("50"), limit = new BigDecimal("50");
        BigDecimal aal = BigDecimal.ZERO, layer = BigDecimal.ZERO;
        for (Event e : elt) {
            BigDecimal rate = new BigDecimal(e.rate()), loss = new BigDecimal(e.loss());
            aal = aal.add(rate.multiply(loss));
            layer = layer.add(rate.multiply(loss.subtract(attach).max(BigDecimal.ZERO).min(limit)));
        }
        BigDecimal lol = layer.multiply(BigDecimal.valueOf(100)).divide(limit, 2, RoundingMode.HALF_UP);
        System.out.println("aal=" + aal.setScale(2, RoundingMode.HALF_UP)
                + " el=" + layer.setScale(2, RoundingMode.HALF_UP) + " lol=" + lol + "%");
    }
}`, options: ['aal=6.90 el=1.30 lol=2.60%', 'aal=116.00 el=26.00 lol=52.00%', 'aal=6.90 el=1.70 lol=3.40%', 'aal=6.90 el=1.30 lol=1.30%'], answer: 0, run: true, expect: 'aal=6.90 el=1.30 lol=2.60%', explain: 'AAL = 0.10×10 + 0.04×40 + 0.02×80 + 0.01×150 + 0.004×300 = 1 + 1.6 + 1.6 + 1.5 + 1.2 = <b>6.9</b>. Only the last three events reach the layer, for 30, 50 and 50: 0.6 + 0.5 + 0.2 = <b>1.3</b>. Loss on line = 1.3 ÷ 50 = <b>2.6%</b>. A reinsurer charging a 5% rate on line (2.5m) prices at a multiple of about 1.9 times expected loss.' },
    { kind: 'predict', q: 'Five simulated years, each with a list of event losses. The program computes the average annual loss, the worst year by largest single event (occurrence view) and the worst year by annual total (aggregate view).', code: `import java.util.List;

public class Main {
    public static void main(String[] a) {
        List<List<Integer>> years = List.of(
            List.of(), List.of(30, 25), List.of(60), List.of(10, 10, 10), List.of(45, 40));
        int total = 0, worstOccurrence = 0, worstAggregate = 0;
        for (List<Integer> y : years) {
            int sum = y.stream().mapToInt(Integer::intValue).sum();
            int max = y.stream().mapToInt(Integer::intValue).max().orElse(0);
            total += sum;
            worstOccurrence = Math.max(worstOccurrence, max);
            worstAggregate = Math.max(worstAggregate, sum);
        }
        System.out.println("aal=" + total / years.size()
                + " oepMax=" + worstOccurrence + " aepMax=" + worstAggregate);
    }
}`, options: ['aal=46 oepMax=60 aepMax=60', 'aal=46 oepMax=60 aepMax=85', 'aal=57 oepMax=60 aepMax=85', 'aal=46 oepMax=85 aepMax=85'], answer: 1, run: true, expect: 'aal=46 oepMax=60 aepMax=85', explain: 'Annual totals are 0, 55, 60, 30 and 85: mean <b>46</b>. The largest single event is 60 (year 3), but the worst <b>year</b> is year 5 with 45 + 40 = <b>85</b>. A per-occurrence layer cares about the 60; the balance sheet cares about the 85. That is the difference between OEP and AEP.' },
    { kind: 'concept', q: 'A catastrophe bond pays out to the sponsor if the industry-wide insured loss from a US hurricane, as reported by an independent agency, exceeds 40bn. What kind of trigger is this, and what risk does the sponsor keep?', options: ['Indemnity trigger; no residual risk', 'Industry index trigger; basis risk, because the sponsor’s own loss may differ from what the index implies', 'Parametric trigger; credit risk', 'Modelled loss trigger; no residual risk'], answer: 1, explain: 'An industry index trigger pays on the market’s loss, not the sponsor’s. It is transparent and quick for investors, but the sponsor bears <b>basis risk</b>: its portfolio may be hit harder than the market share assumed. An indemnity trigger removes basis risk but needs the sponsor’s own claims to develop, which takes longer and requires more disclosure.' },
    { kind: 'concept', q: 'Which module of a catastrophe model turns “wind speed of 180 km/h at this address” into “35% of the building’s value is damaged”?', options: ['Hazard', 'Exposure', 'Vulnerability', 'Financial'], answer: 2, explain: 'Hazard produces the intensity at the location. <b>Vulnerability</b> applies a damage function for the building’s construction, occupancy, age and height to get a damage ratio. The financial module then applies deductibles, limits and reinsurance.' },
    { kind: 'concept', q: 'Solvency II calibrates the solvency capital requirement to a 99.5% value at risk over one year. The Swiss Solvency Test uses a 99% expected shortfall. Which statement is right?', options: ['They are the same measure with different names', 'VaR is the loss at the percentile; expected shortfall is the average of all losses beyond the percentile, so it looks at how bad the tail is, not only where it starts', '99% is always less strict than 99.5%', 'Expected shortfall ignores the tail'], answer: 1, explain: 'VaR answers “how bad is the 1-in-200 year?”. Expected shortfall (tail value at risk) answers “given we are in the worst 1% of years, how bad is it on average?”. The two were calibrated to be broadly comparable, but they react differently to very heavy tails.' },
    { kind: 'concept', q: 'Two independent portfolios each need 100 of capital on a standalone basis. Roughly how much does the combined portfolio need if capital is aggregated with a correlation of zero?', options: ['200', '141', '100', '50'], answer: 1, explain: 'With zero correlation the aggregation is √(100² + 100²) = √20 000 ≈ <b>141</b>. The saving of 59 is the diversification benefit. This is the economic core of reinsurance: a global reinsurer holds many peak risks that do not happen together, so it needs less capital per unit of risk than a local insurer.' }
  ],
  interview: [
    { q: 'What is a catastrophe model and what are its components?', a: '<p>A simulation that estimates the probability distribution of losses from natural (or man-made) catastrophes for a given portfolio. Four modules: <b>hazard</b> (a stochastic event set with annual rates and intensity footprints), <b>exposure</b> (locations, building characteristics, values, policy terms), <b>vulnerability</b> (damage functions per building type) and <b>financial</b> (policy and reinsurance terms). Output: event loss tables, year loss tables, EP curves, AAL. Well-known commercial vendors are Verisk and Moody’s RMS; many reinsurers adjust vendor output with their own view of risk.</p>', lvl: 'core' },
    { q: 'Explain return period, and the 63% rule.', a: '<p>Return period = 1 ÷ annual exceedance probability. A 100-year loss is exceeded with 1% probability in any year. The chance of at least one exceedance in n years is 1 − (1 − 1/T)^n. For T = n = 100: 1 − 0.99^100 = 63.4%. In general, the chance of seeing a T-year event within T years tends to 1 − 1/e ≈ 63%. So such events are not rare over a career, and two in consecutive years are perfectly possible.</p>', lvl: 'core' },
    { q: 'OEP vs AEP: when do you use which?', a: '<p><b>OEP</b>: the probability that the largest single event in a year exceeds a loss. Used for per-occurrence structures such as cat excess of loss, and for event limits. <b>AEP</b>: the probability that the sum of all events in a year exceeds a loss. Used for annual aggregate covers, stop loss, budgets and capital. AEP is always at or above OEP. They are close for rare-event perils (earthquake) and far apart for frequency perils (severe convective storm).</p>', lvl: 'core' },
    { q: 'What are AAL, PML and TVaR?', a: '<ul><li><b>AAL</b>: the mean of the annual loss distribution; Σ rate × loss over the event table. It is the pure premium and it is additive across portfolios.</li><li><b>PML</b>: loosely, the loss at a stated return period (e.g. 1-in-250 OEP). It is a point on the curve, i.e. a VaR.</li><li><b>TVaR</b>: the average loss in the years beyond that point. It captures tail shape and is sub-additive, which makes it better for allocating capital.</li></ul>', fu: 'Why is “PML” dangerous? Because it is underspecified: return period, OEP or AEP, peril, gross or net, and model version all change the number.', lvl: 'core' },
    { q: 'How do you price an excess-of-loss layer?', a: '<p>Technical premium = <b>expected loss</b> to the layer + <b>risk load</b> (the cost of the capital the layer consumes, often driven by its volatility or its contribution to the tail) + <b>expenses</b> (brokerage, internal costs) + <b>margin</b>. Example: a 50m xs 50m layer with expected loss 1.3m (loss on line 2.6%); add 0.8m capital load, 0.25m expenses and 0.15m margin: 2.5m, a rate on line of 5%. The market price then moves around the technical price with the <a href="re-insurance-basics.html">underwriting cycle</a>.</p>', lvl: 'core' },
    { q: 'Experience rating vs exposure rating?', a: '<p><b>Experience rating (burning cost)</b>: take the cedent’s historical losses, restate them to today’s terms (inflation, exposure growth, development to ultimate, see <a href="re-reserving-claims.html">reserving</a>), apply the layer, and divide by restated subject premium. Works for working layers with frequent losses. <b>Exposure rating</b>: use the current risk profile (policies by size band) and market curves (exposure curves for property, increased limit factors for liability) to allocate expected losses to the layer. Needed for high layers with no loss history. Catastrophe layers use model output. Underwriters blend the methods by credibility.</p>', lvl: 'deep' },
    { q: 'Why does exposure data quality matter so much?', a: '<p>The model can only be as good as the description of what is insured. Key attributes: location (address-level geocode versus postcode), construction, occupancy, year built, number of storeys, values split by building, contents and business interruption. Flood and hail vary over tens of metres, so coarse geocoding can move a location in or out of the hazard. Missing attributes fall back to conservative or average defaults. <b>Accumulation control</b>, the monitoring of total sums insured per zone against limits, depends on the same data (see <a href="re-underwriting-exposure.html">Underwriting & exposure</a>).</p>', lvl: 'core' },
    { q: 'What is alternative capital? Explain a cat bond.', a: '<p>Capital from investors (pension funds, specialist funds) instead of reinsurers’ balance sheets. <b>Cat bond</b>: a sponsor (insurer or reinsurer) enters a reinsurance contract with a special purpose vehicle. The SPV issues notes; the proceeds sit in a collateral account in safe short-term assets. Investors receive the collateral yield plus a risk spread funded by the sponsor’s premium. If the trigger is hit during the term (typically around three years), collateral is paid to the sponsor and investors lose principal. Triggers: <b>indemnity</b> (sponsor’s actual loss), <b>industry index</b>, <b>parametric</b> (measured wind speed or magnitude), modelled loss. Also: <b>sidecars</b> (investors take a quota share of a reinsurer’s book) and <b>collateralised reinsurance</b> (a fund writes a normal contract and posts the full limit as collateral).</p>', fu: 'Why do investors buy it? The risk is largely uncorrelated with equity and credit markets. Why do sponsors like it? Multi-year capacity with almost no counterparty credit risk, because the limit is fully collateralised.', lvl: 'deep' },
    { q: 'What is retrocession used for and what limits it?', a: '<p>Reinsurers buy it to cap peak accumulations (for example US wind) and to manage earnings volatility and capital. Forms mirror reinsurance: quota share retro, excess of loss on the reinsurer’s whole portfolio, industry loss warranties that pay on a market-wide loss. Limits: it is the first capacity to disappear after large events, prices swing the most, and the reinsurer must still be able to pay its cedents if a retrocessionaire fails. See the parties in <a href="re-insurance-basics.html">Insurance & why reinsurance exists</a>.</p>', lvl: 'deep' },
    { q: 'How is a reinsurer’s capital requirement determined?', a: '<ul><li><b>Solvency II</b> (EU, in force since 1 January 2016): SCR = 99.5% one-year VaR of own funds, by standard formula or approved internal model, plus a lower minimum capital requirement. Three pillars: quantitative requirements; governance and supervisory review, including the own risk and solvency assessment; reporting and disclosure.</li><li><b>Swiss Solvency Test</b>: 99% expected shortfall over one year, on a market-consistent balance sheet.</li><li><b>Rating agencies</b>: their own capital models; for reinsurers the rating is commercially vital, so this is often the binding constraint.</li><li><b>Risk-based capital</b> regimes elsewhere (for example the US) follow the same idea with factor-based charges.</li></ul><p>All reward diversification and charge for catastrophe, reserve, market and counterparty risk. Compare with bank capital in <a href="bank-risk-capital.html">Risk & capital</a>.</p>', lvl: 'deep' },
    { q: 'What does IFRS 17 change for a (re)insurer, in principle?', a: '<p>Effective for annual periods beginning on or after 1 January 2023. Insurance contracts are measured as <b>fulfilment cash flows</b> (probability-weighted, discounted future cash flows plus a <b>risk adjustment</b> for non-financial risk) and a <b>contractual service margin</b> (CSM): the unearned profit, released to the P&L as cover is provided. Expected losses on onerous contracts are recognised immediately. Short contracts may use a simplified premium allocation approach. Reinsurance held is measured separately from the underlying contracts. For systems it means cash-flow projections per group of contracts and cohort, discount curves, and much more granular data. The exact treatment of a given contract should be checked against the standard. A worked example is in <a href="re-ifrs17-finance.html">IFRS 17 & reinsurance finance</a>.</p>', lvl: 'deep' },
    { q: 'Why can a reinsurer take risks that a primary insurer cannot?', a: '<p><b>Diversification.</b> A regional insurer’s earthquake risk is concentrated; for a global reinsurer the same risk is one of many largely independent ones (Japanese earthquake, US hurricane, European windstorm, mortality, liability). The capital needed for the pool is far less than the sum of standalone needs: two independent risks of 100 each need about 141 together. That lower capital cost per risk is what the reinsurer sells. It also explains why reinsurers watch <b>correlation</b> closely: a peril or trend that hits many lines at once destroys the benefit.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Event loss table → layer metrics (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

record EltRow(long eventId, BigDecimal annualRate, BigDecimal loss) { }

record Layer(BigDecimal attachment, BigDecimal limit) {
    BigDecimal lossToLayer(BigDecimal eventLoss) {
        return eventLoss.subtract(attachment).max(BigDecimal.ZERO).min(limit);
    }
}

record LayerMetrics(BigDecimal expectedLoss, BigDecimal lossOnLine,
                    BigDecimal attachProbability, BigDecimal exhaustProbability) { }

final class LayerPricer {
    /** Uses mean event losses only; a full model also samples the uncertainty around each event. */
    static LayerMetrics metrics(List<EltRow> elt, Layer layer) {
        BigDecimal el = BigDecimal.ZERO, attachRate = BigDecimal.ZERO, exhaustRate = BigDecimal.ZERO;
        BigDecimal top = layer.attachment().add(layer.limit());
        for (EltRow e : elt) {
            el = el.add(e.annualRate().multiply(layer.lossToLayer(e.loss())));
            if (e.loss().compareTo(layer.attachment()) > 0) attachRate = attachRate.add(e.annualRate());
            if (e.loss().compareTo(top) >= 0) exhaustRate = exhaustRate.add(e.annualRate());
        }
        // For small rates, the annual probability of at least one such event is close to the rate.
        return new LayerMetrics(el, el.divide(layer.limit(), 6, RoundingMode.HALF_UP), attachRate, exhaustRate);
    }

    /** Technical premium: expected loss + capital load + expenses as a share of premium. */
    static BigDecimal technicalPremium(BigDecimal expectedLoss, BigDecimal capitalLoad, BigDecimal expenseRatio) {
        return expectedLoss.add(capitalLoad)
                .divide(BigDecimal.ONE.subtract(expenseRatio), 2, RoundingMode.HALF_UP);
    }
}`, note: 'With the five-event table from the puzzle and a 50 xs 50 layer: expected loss 1.3, loss on line 2.6%, attachment rate 3.4% a year, exhaustion rate 1.4%.' },
    { title: 'EP curve from a year loss table (Postgres)', lang: 'sql', code: `-- ylt(model_run_id, sim_year, event_id, loss)   10 000 simulated years;
-- a year without events has no rows, so start from generate_series.
WITH y AS (
  SELECT g.sim_year,
         coalesce(max(l.loss), 0) AS occurrence_loss,     -- largest event of the year
         coalesce(sum(l.loss), 0) AS aggregate_loss       -- all events of the year
  FROM generate_series(1, 10000) AS g(sim_year)
  LEFT JOIN ylt l ON l.sim_year = g.sim_year AND l.model_run_id = 77
  GROUP BY g.sim_year
),
ranked AS (
  SELECT occurrence_loss, aggregate_loss,
         row_number() OVER (ORDER BY occurrence_loss DESC) AS rk_occ,
         row_number() OVER (ORDER BY aggregate_loss  DESC) AS rk_agg
  FROM y
)
SELECT rp.years AS return_period,
       (SELECT occurrence_loss FROM ranked WHERE rk_occ = 10000 / rp.years + 1) AS oep_loss,
       (SELECT aggregate_loss  FROM ranked WHERE rk_agg = 10000 / rp.years + 1) AS aep_loss
FROM (VALUES (10), (50), (100), (250), (1000)) AS rp(years)
ORDER BY rp.years;

-- Average annual loss: the only metric you may add across portfolios.
-- SELECT avg(aggregate_loss) FROM y;`, note: 'The loss at return period T is the value that N ÷ T simulated years exceed. To combine two portfolios, join their tables on sim_year, add the losses, then rank again.' },
    { title: 'Model runs must be versioned (Postgres)', lang: 'sql', code: `CREATE TABLE model_run (
  model_run_id   bigint PRIMARY KEY,
  portfolio_id   bigint NOT NULL,
  exposure_as_at date   NOT NULL,          -- which snapshot of the exposure data
  vendor         text   NOT NULL,
  model_name     text   NOT NULL,
  model_version  text   NOT NULL,
  peril          text   NOT NULL,          -- TROPICAL_CYCLONE, EARTHQUAKE, FLOOD, SCS, WILDFIRE
  perspective    text   NOT NULL CHECK (perspective IN ('GROUND_UP','GROSS','NET')),
  geocode_address_pct numeric(5,2),        -- data quality travels with the result
  run_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ep_point (
  model_run_id   bigint NOT NULL REFERENCES model_run,
  curve          text   NOT NULL CHECK (curve IN ('OEP','AEP')),
  return_period  int    NOT NULL,
  loss           numeric(18,2) NOT NULL,
  PRIMARY KEY (model_run_id, curve, return_period)
);

-- Model change vs portfolio change: same exposure snapshot, two model versions.
SELECT a.return_period, a.loss AS old_model, b.loss AS new_model,
       round(100 * (b.loss - a.loss) / a.loss, 1) AS model_change_pct
FROM ep_point a
JOIN ep_point b USING (curve, return_period)
WHERE a.model_run_id = 77 AND b.model_run_id = 91 AND a.curve = 'OEP';` }
  ]
});
