/* Functional map of a bank: layered, clickable blocks (does / owns / events / software / link), seven journeys that light blocks in order, and lenses. */
IA.widget('bank-functional-map', (root, ctx) => {
  const { el, svg, reduced } = ctx;
  if (!document.getElementById('w-bfm-style')) document.head.append(el('style', { id: 'w-bfm-style', html: `
.w-bfm { position: relative; }
.w-bfm-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 8px; }
.w-bfm-row > b { font-size: 12px; color: var(--text-3); font-weight: 600; min-width: 92px; }
.w-bfm-row .seg button { font-size: 13px; padding: 6px 10px; }
.w-bfm-key { font-size: 12px; color: var(--text-3); margin: 2px 0 10px; display: flex; flex-wrap: wrap; gap: 4px 14px; }
.w-bfm-map { position: relative; display: grid; gap: 5px; }
.w-bfm-l { --c: var(--k-external); display: grid; grid-template-columns: 128px minmax(0, 1fr); border: 1px solid var(--border); border-left: 4px solid var(--c); border-radius: 10px; background: color-mix(in srgb, var(--c) 6%, var(--surface)); }
.w-bfm-l > h5 { margin: 0; padding: 8px 8px 8px 10px; font-size: 12.5px; line-height: 1.25; color: var(--text); }
.w-bfm-l > h5 span { display: block; font-weight: 400; font-size: 11px; color: var(--text-3); margin-top: 2px; }
.w-bfm-t { display: grid; grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); gap: 5px; padding: 6px; }
.w-bfm-b { position: relative; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); font: inherit; font-size: 12.5px; line-height: 1.2; min-height: 42px; padding: 5px 7px; text-align: left; cursor: pointer; transition: background .2s, border-color .2s, opacity .2s, box-shadow .2s; overflow-wrap: anywhere; scroll-margin: 130px 0 230px; }
.w-bfm-b:hover { border-color: var(--c); }
.w-bfm-b:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.w-bfm-b.rec::after { content: '◆'; position: absolute; right: 4px; bottom: 2px; font-size: 8px; color: var(--c); }
.w-bfm-b.hi { background: color-mix(in srgb, var(--c) 20%, var(--surface)); border-color: var(--c); font-weight: 600; }
.w-bfm-b.lo { opacity: .5; border-style: dashed; }
.w-bfm-b.sel { box-shadow: 0 0 0 2px var(--accent); opacity: 1; }
.w-bfm-b.done { border-color: var(--accent); background: var(--accent-soft); opacity: 1; }
.w-bfm-b.now { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; opacity: 1; z-index: 3; }
.w-bfm-b.now::after { color: var(--on-accent); }
.w-bfm-b i { font-style: normal; font-family: var(--mono); font-size: 10.5px; font-weight: 700; position: absolute; top: -7px; right: -3px; background: var(--surface); color: var(--accent); border: 1px solid var(--accent); border-radius: 8px; padding: 0 4px; z-index: 4; }
.w-bfm-hop { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 2; overflow: visible; }
.w-bfm-hop path { fill: none; stroke: var(--accent); stroke-width: 2.5; stroke-linecap: round; opacity: .85; }
.w-bfm-hop path.go { stroke-dasharray: 1; stroke-dashoffset: 1; animation: w-bfm-go .5s ease forwards; }
@keyframes w-bfm-go { to { stroke-dashoffset: 0; } }
.w-bfm-d { border: 1px solid var(--accent); border-radius: 12px; background: var(--surface); padding: 12px 14px; box-shadow: var(--shadow); position: relative; z-index: 3; }
.w-bfm-d h4 { margin: 0 34px 6px 0; font-size: 16px; } .w-bfm-d .btn.x { position: absolute; right: 10px; top: 10px; padding: 2px 9px; }
.w-bfm-d dl { margin: 8px 0 0; display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 6px 12px; font-size: 14px; line-height: 1.45; }
.w-bfm-d dt { color: var(--text-3); font-size: 12.5px; padding-top: 1px; } .w-bfm-d dd { margin: 0; }
.w-bfm-d .pill { margin: 0 5px 4px 0; }
.w-bfm-p { position: sticky; bottom: 8px; z-index: 6; margin-top: 10px; border: 1px solid var(--accent); border-radius: 12px; background: var(--surface); box-shadow: var(--shadow); padding: 10px 12px; }
.w-bfm-p .bar { height: 4px; border-radius: 2px; background: var(--border); margin: 8px 0; } .w-bfm-p .bar div { height: 100%; border-radius: 2px; background: var(--accent); transition: width .25s; }
.w-bfm-p p { margin: 0; font-size: 14.5px; line-height: 1.45; min-height: 42px; } .w-bfm-p .w-controls { margin: 0; }
@media (max-width: 640px) {
  .w-bfm-l { grid-template-columns: minmax(0, 1fr); } .w-bfm-l > h5 { padding: 6px 8px 0; } .w-bfm-l > h5 span { display: inline; margin-left: 6px; }
  .w-bfm-t { grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 5px; } .w-bfm-b { font-size: 11.5px; padding: 5px 5px; min-height: 44px; } .w-bfm-b.rec { padding-bottom: 11px; }
  .w-bfm-d dl { grid-template-columns: minmax(0, 1fr); gap: 1px; } .w-bfm-d dd { margin-bottom: 7px; } .w-bfm-row > b { min-width: 100%; }
}
@media (prefers-reduced-motion: reduce) { .w-bfm-b, .w-bfm-p .bar div { transition: none; } .w-bfm-hop path.go { animation: none; stroke-dasharray: none; } }
` }));

  // block: [id, name, does, owns, events, R|B|RB, software, [slug, label], weights retail/corporate/private/investment 0-2, 1 = authoritative record, 1 = inside a classic packaged core]
  const F = { cust: 'var(--k-client)', flow: 'var(--k-edge)', prod: 'var(--k-compute)', core: 'var(--k-service)', ctrl: 'var(--k-store)', data: 'var(--k-queue)', out: 'var(--k-external)' };
  const LAYERS = [
    ['ext', 'Outside the bank', 'not yours, still on every path', F.out, [
      ['xsch', 'Payment schemes & central bank', 'Move money between banks and settle it in central bank money.', 'The final settlement position of your bank.', 'Payment received, settled, rejected', 'RB', 'Scheme connections, message gateways', ['bank-payments', 'Payments, clearing & settlement'], '2211', 0, 0],
      ['xcard', 'Card networks', 'Route authorisations and clearing files between the shop’s bank and the card’s bank.', 'Scheme rules, routing tables, clearing totals.', 'Authorisation request, clearing file, chargeback', 'RB', 'Network interfaces', ['bank-cards-open-banking', 'Cards & open banking'], '2110', 0, 0],
      ['xbur', 'Bureaus & registries', 'Answer questions about people, companies and property: credit history, company register, land register, identity schemes.', 'The external facts. You keep a dated copy of what you were told.', 'Report returned, record changed', 'RB', 'Third-party APIs and files', ['bank-lending-credit', 'Lending & credit'], '2221', 0, 0],
      ['xmkt', 'Exchanges, depositories, fund houses', 'Execute orders, hold securities centrally, issue and redeem fund units.', 'Executions, settled securities positions, official prices.', 'Execution, settlement, price published', 'RB', 'FIX, depository and transfer-agent links', ['bank-trade-lifecycle', 'Securities trade lifecycle'], '1122', 0, 0],
      ['xreg', 'Regulators & tax offices', 'Receive reports and ask questions about them.', 'The rules, and the versions of your reports they accepted.', 'Report accepted, report rejected, query', 'B', 'Reporting portals', ['bank-regulatory-reporting', 'Regulatory reporting'], '2222', 0, 0]]],
    ['chan', 'Channels', 'where a request starts', F.cust, [
      ['branch', 'Branch', 'Staff serve the customer face to face: cash, identity checks, advice.', 'Cash drawer and session, never the balance.', 'Cash paid in, service requested', 'R', 'Teller front end over the same APIs as the app', null, '2110', 0, 0],
      ['atm', 'ATM', 'Dispense and accept cash, show balances.', 'Device state and cash levels.', 'Withdrawal authorised, cash low', 'R', 'ATM switch and device monitoring', ['bank-cards-open-banking', 'Cards & open banking'], '2100', 0, 0],
      ['mobile', 'Mobile app', 'The main channel for retail customers: view, pay, apply, approve.', 'Nothing of value. Drafts and device registration only.', 'Payment requested, login, consent given', 'R', 'Native apps over a backend-for-frontend', null, '2121', 0, 0],
      ['web', 'Web banking', 'The same functions in a browser. For companies: bulk files, user rights and approval by two people.', 'Drafts and user preferences.', 'File uploaded, order entered', 'R', 'Web front end, corporate portal', null, '2222', 0, 0],
      ['contact', 'Contact centre', 'Phone and chat service. The agent needs one view of the customer.', 'Call recordings and interaction records.', 'Call ended, request logged', 'R', 'Telephony, chat, agent desktop, AI assistants', ['bank-tech-landscape', 'Bank technology now'], '2110', 0, 0],
      ['partner', 'Partner & open APIs', 'Other companies reach the bank with the customer’s permission, or resell its products.', 'Partner contracts and usage records.', 'Account data requested, payment initiated', 'R', 'Developer portal, API products', ['bank-cards-open-banking', 'Cards & open banking'], '2211', 0, 0],
      ['rm', 'Relationship manager desktop', 'The banker’s workbench: portfolio, credit, meetings and tasks for each client.', 'Notes and drafts. Everything else is read from the owner.', 'Proposal created, client meeting logged', 'R', 'Advisor workbench over CRM and product APIs', ['bank-wealth-management', 'Wealth management'], '1222', 0, 0]]],
    ['eng', 'Engagement & experience', 'who are you, what do you need', F.cust, [
      ['iam', 'Identity & access', 'Proves who is calling and what they may do. Strong customer authentication for payments.', 'Credentials, devices, sessions, roles and mandates to act for others.', 'Login, step-up required, device added', 'R', 'OAuth 2.0 / OpenID Connect server, authorisation service', ['bank-cards-open-banking', 'Cards & open banking'], '2222', 1, 0],
      ['consent', 'Consent', 'Records what a customer allowed: data sharing, marketing, a third party’s access.', 'The consent: scope, purpose, start, expiry, withdrawal.', 'Consent granted, consent withdrawn', 'R', 'Consent service, checked on each call', ['bank-cards-open-banking', 'Cards & open banking'], '2121', 1, 0],
      ['notify', 'Notifications', 'Sends push, SMS, email and secure messages.', 'Templates, delivery status, contact preferences.', 'Message sent, message failed', 'R', 'Event consumer with provider adapters', null, '2110', 0, 0],
      ['perso', 'Personal\u00ADisation', 'Chooses which offer, hint or insight a customer sees.', 'Campaigns and response history.', 'Offer shown, offer accepted', 'RB', 'Decision engine, recommendation models', ['bank-tech-landscape', 'Bank technology now'], '2110', 0, 0],
      ['crm', 'CRM', 'Manages the relationship: contacts, meetings, opportunities, campaigns.', 'Interactions, leads, relationship notes. Not balances, and usually not the legal identity.', 'Lead created, meeting held', 'R', 'Packaged CRM', null, '1222', 1, 0],
      ['service', 'Servicing & cases', 'Handles requests and complaints to a deadline: change address, dispute a card payment, close an account.', 'The case, its status, its deadlines and its evidence.', 'Case opened, case closed, deadline at risk', 'R', 'Case management', ['sanc-case-management', 'Case management'], '2211', 1, 0]]],
    ['orig', 'Onboarding & origination', 'from stranger to contract', F.cust, [
      ['app', 'Application & offer', 'Collects the application, checks it is complete, produces an offer.', 'The application and each version of the offer.', 'Application submitted, offer made', 'R', 'Origination platform', ['bank-lending-credit', 'Lending & credit'], '2220', 1, 0],
      ['kyc', 'KYC & due diligence', 'Verifies identity and owners, checks source of funds, rates the customer’s risk, repeats the check later.', 'The KYC file: evidence, risk rating, next review date.', 'KYC passed, review due, risk raised', 'RB', 'KYC platform, document and face checks', ['sanc-kyc-aml', 'KYC & AML'], '2222', 1, 0],
      ['cred', 'Credit decision', 'Scores, applies policy, checks affordability, returns approve, refer or decline with reasons.', 'The decision, its inputs, its rule and model versions.', 'Approved, referred, declined', 'RB', 'Decision engine, scoring models', ['bank-lending-credit', 'Lending & credit'], '2221', 1, 0],
      ['docs', 'Documents', 'Creates, reads and stores contracts, payslips and identity papers.', 'The document, its version and its retention date.', 'Document received, contract generated', 'RB', 'Content store, template engine, extraction models', null, '2222', 1, 0],
      ['sign', 'E-signature', 'Gets a legally valid signature and proves who signed what and when.', 'Signature evidence and certificate chain.', 'Contract signed, signature expired', 'R', 'Signature provider', null, '2221', 0, 0]]],
    ['proc', 'Process & orchestration', 'who does what next', F.flow, [
      ['work', 'Workflow & tasks', 'Moves work between people: queues, four-eyes approval, deadlines.', 'Task state and who approved what.', 'Task assigned, approved, overdue', 'R', 'BPM or workflow engine', ['sanc-case-management', 'Case management'], '2222', 0, 0],
      ['saga', 'Process orchestrator', 'Runs a long business process across systems and undoes completed steps when a later one fails (a saga).', 'Process state only. It never owns the business data it moves.', 'Step completed, step failed, compensated', 'R', 'Durable workflow engine or a state machine service', ['bank-core-modernisation', 'Modernising the core'], '2221', 0, 0],
      ['rules', 'Business rules', 'Holds decisions that change more often than code: routing, eligibility, approval levels.', 'Rule versions and their valid-from dates.', 'Rule published', 'R', 'Rule engine or versioned decision tables', null, '2222', 0, 0]]],
    ['integ', 'Integration', 'how systems talk', F.flow, [
      ['gw', 'API gateway', 'One controlled entry: authentication, limits, routing, versioning.', 'Routes, quotas, access logs.', 'Call accepted, call throttled', 'R', 'API gateway, service mesh', null, '2221', 0, 0],
      ['bus', 'Event streaming', 'Publishes facts such as “payment booked” so that many systems can react without asking the core.', 'The ordered log of events for its retention time. Not the master of the fact.', 'All of them', 'R', 'Kafka or a similar log, schema registry', ['../kafka/kafka-vs-others', 'Kafka compared with others'], '2222', 0, 0],
      ['file', 'Files & batch transfer', 'Moves bulk files on a schedule: clearing, salary runs, statements, reports.', 'File receipts, control totals, checksums.', 'File received, file incomplete', 'B', 'Managed file transfer, scheduler', null, '2221', 0, 0],
      ['adapt', 'Adapters & mapping', 'Translates formats and code sets, so one side’s quirks do not spread to the other.', 'Mapping versions.', 'Message mapped, mapping failed', 'RB', 'Integration service, anti-corruption layer', ['bank-core-modernisation', 'Modernising the core'], '2222', 0, 0]]],
    ['prod', 'Product processors', 'each runs one kind of contract', F.prod, [
      ['dep', 'Deposits & current accounts', 'Opens, runs and closes accounts: balances, holds, interest, statements. This is the classic core.', 'The account contract, every booked entry, every hold.', 'Account opened, entry booked, hold placed', 'RB', 'Core banking system', ['bank-core-platforms', 'Inside core banking platforms'], '2221', 1, 1],
      ['loan', 'Lending', 'Runs loans after the decision: drawdown, schedule, repayments, arrears.', 'Loan contract, schedule, outstanding principal, days past due.', 'Drawn, instalment due, missed, repaid', 'RB', 'Loan module of a core, or a loan servicing system', ['bank-lending-credit', 'Lending & credit'], '2221', 1, 1],
      ['mort', 'Mortgages', 'Long loans secured on property: rate fixings, offers to switch, property records.', 'Mortgage contract, rate periods, link to the property.', 'Fixing expires, rate switched, redeemed', 'RB', 'Mortgage servicing system', ['bank-lending-credit', 'Lending & credit'], '2020', 1, 0],
      ['card', 'Cards', 'Issues cards, answers authorisations in a fraction of a second, posts clearing, bills credit cards.', 'Card, token, authorisation, credit card account.', 'Authorised, declined, cleared, disputed', 'RB', 'Card management system, issuer processor', ['bank-cards-open-banking', 'Cards & open banking'], '2110', 1, 0],
      ['hub', 'Payments hub', 'Takes a payment order and gets it out safely: validate, screen, choose the rail, send, track, repair.', 'The payment order, its status and its history. Not the account balance.', 'Accepted, held, sent, settled, returned', 'R', 'Payment engine, ISO 20022 messages', ['bank-payments', 'Payments, clearing & settlement'], '2222', 1, 0],
      ['trade', 'Trade finance', 'Letters of credit, guarantees, documentary collections: the bank promises to pay against documents.', 'The instrument, its amendments and its documents.', 'Issued, documents presented, claim paid', 'R', 'Trade finance system', ['sanc-shipping-trade', 'Shipping & trade'], '0200', 1, 0],
      ['cash', 'Cash management', 'Company accounts across entities: pooling, sweeping, bulk payments, collections, liquidity view.', 'Pooling structures, sweep rules, company user rights.', 'Sweep executed, file approved', 'RB', 'Cash management platform on top of accounts and payments', ['bank-payments', 'Payments, clearing & settlement'], '0211', 1, 0],
      ['tsy', 'Treasury', 'Funds the bank: money market deals, bonds, repo, hedges, liquidity buffer.', 'Treasury deals and the funding plan.', 'Deal struck, matured, collateral called', 'RB', 'Treasury management system', ['bank-treasury-repo', 'Treasury & repo'], '1112', 1, 0],
      ['trad', 'Trading & orders', 'Captures orders and trades, prices them, shows position and profit during the day.', 'Order, execution, trade, trader’s position.', 'Order placed, executed, amended', 'R', 'Order management and trading platforms', ['bank-trade-lifecycle', 'Securities trade lifecycle'], '0122', 1, 0],
      ['cust', 'Custody & settlement', 'Holds clients’ securities, settles trades, processes dividends and other corporate actions.', 'Securities positions per client and depository.', 'Settled, failed, dividend paid', 'RB', 'Securities back office, custody system', ['bank-trade-lifecycle', 'Securities trade lifecycle'], '0122', 1, 0],
      ['weal', 'Wealth & portfolio', 'Mandates, suitability, model portfolios, rebalancing, performance.', 'Mandate, risk profile, target portfolio.', 'Profile changed, rebalanced, limit broken', 'RB', 'Portfolio management system', ['bank-wealth-management', 'Wealth management'], '1021', 1, 0]]],
    ['core', 'Core shared services', 'one answer, used by every product', F.core, [
      ['party', 'Party & customer master', 'One record per person or company, and how they relate: owner, spouse, director, guarantor.', 'Party id, legal name, addresses, relationships.', 'Party created, merged, changed', 'R', 'Customer file of the core, or a master data platform', ['sanc-entity-resolution', 'Entity resolution'], '2222', 1, 1],
      ['cat', 'Product catalogue', 'Defines what can be sold, to whom, with which features, since when.', 'Product versions and parameters.', 'Product version published, withdrawn', 'R', 'Product factory of the core, or a catalogue service', ['bank-core-platforms', 'Inside core banking platforms'], '2221', 1, 1],
      ['price', 'Pricing & fees', 'Works out the rate and fee for this customer: list price, bundle, negotiated exception.', 'Price lists, agreed exceptions, fee calculations.', 'Price changed, fee charged, fee waived', 'RB', 'Pricing engine', ['bank-core-platforms', 'Inside core banking platforms'], '2221', 1, 1],
      ['lim', 'Limits', 'Says how much is allowed: overdraft, daily payment limit, total exposure to a client or country.', 'Limit, its use, its approval.', 'Limit set, limit used up, breach', 'R', 'Limit service, central exposure engine', ['bank-risk-capital', 'Risk & capital'], '2222', 1, 1],
      ['coll', 'Collateral', 'Records what secures an exposure and what it is worth today.', 'Pledged asset, valuation, haircut, link to the exposure.', 'Pledged, revalued, released, shortfall', 'RB', 'Collateral management', ['bank-wealth-management', 'Wealth management: Lombard'], '1222', 1, 0],
      ['post', 'Posting & positions', 'Writes balanced debit and credit entries once and only once, and keeps the balance.', 'The entries and the balance built from them.', 'Entry booked, entry reversed', 'R', 'Ledger engine', ['bank-accounts-ledger', 'Accounts, ledgers & double entry'], '2222', 1, 1],
      ['int', 'Interest & accrual', 'Calculates interest every day from value-dated balances, pays or charges it on the due date.', 'Accrued interest per account and the calculation behind it.', 'Accrued, capitalised, rate reset', 'B', 'Interest module of the core', ['bank-core-platforms', 'Inside core banking platforms'], '2221', 1, 1],
      ['stmt', 'Statements & advices', 'Produces the document or file that tells the customer what happened.', 'The statement as issued. It must stay reproducible.', 'Statement issued', 'B', 'Statement engine, camt messages for companies', ['bank-payments', 'Payments, clearing & settlement'], '2221', 1, 1],
      ['taxe', 'Tax', 'Withholds tax, reports accounts to tax offices, produces tax certificates.', 'Tax status of the customer, tax withheld.', 'Tax withheld, report filed', 'B', 'Tax engine', null, '1121', 1, 0],
      ['ref', 'Reference & market data', 'Currencies, holidays, bank codes, securities, prices and rates.', 'The approved “golden copy” with source and time.', 'Price loaded, instrument created', 'RB', 'Reference data platform', ['am-reference-data', 'Reference data'], '1122', 1, 0]]],
    ['ent', 'Enterprise functions', 'finance, risk, financial crime', F.ctrl, [
      ['sub', 'Subledger & accounting rules', 'Turns business events into accounting entries under each accounting standard.', 'Accounting entries with a link back to the event.', 'Entry generated, rule changed', 'RB', 'Accounting hub', ['bank-accounts-ledger', 'Accounts, ledgers & double entry'], '1222', 1, 0],
      ['gl', 'General ledger & finance', 'The bank’s own books: balance sheet, profit and loss, closing.', 'Chart of accounts and account totals per legal entity. No individual customers.', 'Period opened, journal posted, period closed', 'B', 'ERP finance package', ['bank-accounts-ledger', 'Accounts, ledgers & double entry'], '2222', 1, 0],
      ['rep', 'Regulatory reporting', 'Builds returns on capital, liquidity, credit, trades and statistics.', 'The return as filed, with lineage to source data.', 'Return filed, resubmitted', 'B', 'Reporting engine with rule packs', ['bank-regulatory-reporting', 'Regulatory reporting'], '2222', 1, 0],
      ['risk', 'Risk', 'Measures credit, market, liquidity and operational risk; calculates capital and provisions.', 'Ratings, models, exposures, risk-weighted assets.', 'Rating changed, limit breach, provision booked', 'RB', 'Risk engines, model platform', ['bank-risk-capital', 'Risk, capital & regulation'], '2222', 1, 0],
      ['alm', 'ALM', 'Looks at the whole balance sheet: rate mismatch, funding, internal transfer prices.', 'Behavioural models, transfer prices, scenarios.', 'Curve set, gap report produced', 'B', 'ALM system fed by all products', ['bank-treasury-repo', 'Treasury & repo'], '2221', 1, 0],
      ['scr', 'Sanctions screening', 'Compares names and payments with sanctions lists before money moves.', 'Alerts, decisions and the list version used.', 'Hit, released, blocked, list updated', 'RB', 'Screening engine', ['sanc-screening', 'The screening pipeline'], '2222', 1, 0],
      ['mon', 'Transaction monitoring', 'Looks for patterns of money laundering after the event.', 'Alerts, cases and suspicious activity reports.', 'Alert raised, report filed', 'B', 'Monitoring platform, models', ['sanc-kyc-aml', 'KYC & AML'], '2221', 1, 0],
      ['fraud', 'Fraud', 'Scores a payment or login in milliseconds and can stop it.', 'Scores, rules, confirmed fraud labels.', 'Score returned, payment stopped', 'R', 'Real-time scoring service', ['bank-cards-open-banking', 'Cards & open banking'], '2210', 1, 0],
      ['hr', 'HR & procurement', 'Staff, suppliers, contracts, expenses. Feeds access rights and outsourcing registers.', 'Employee and supplier records.', 'Joiner, mover, leaver, contract signed', 'B', 'ERP and HR packages', null, '1111', 1, 0]]],
    ['data', 'Data & analytics', 'copies with a purpose', F.data, [
      ['lake', 'Data platform', 'Collects history from every system, with quality checks and lineage.', 'History and derived data. The source system still owns the fact.', 'Data loaded, quality check failed', 'RB', 'Warehouse, lakehouse, catalogue', ['bank-risk-capital', 'Risk & capital: BCBS 239'], '2222', 0, 0],
      ['bi', 'Reports & dashboards', 'Answers management questions with agreed definitions.', 'Metric definitions.', 'Report published', 'B', 'BI tools, semantic layer', null, '2222', 0, 0],
      ['ai', 'Models & AI agents', 'Trains and runs models; agents draft, extract and summarise under human control.', 'Model versions, features, evaluation results, prompts and logs.', 'Model released, drift detected', 'RB', 'Feature store, model registry, agent runtime', ['bank-tech-landscape', 'Bank technology now'], '2121', 0, 0],
      ['rec', 'Reconciliation', 'Compares two independent records of the same thing and lists the breaks.', 'Breaks, their age, their owner.', 'Matched, break opened, break closed', 'RB', 'Matching engine', ['bank-accounts-ledger', 'Accounts, ledgers & double entry'], '2222', 1, 0]]],
    ['plat', 'Platform & security', 'what everything stands on', F.data, [
      ['run', 'Compute & runtime', 'Mainframe, servers, containers, databases, cloud regions.', 'Configuration and inventory.', 'Deployed, scaled, failed over', 'RB', 'Mainframe, Kubernetes, managed databases', ['bank-core-modernisation', 'Modernising the core'], '2222', 0, 0],
      ['sec', 'Keys & secrets', 'Protects keys for cards, signatures and messages; manages certificates.', 'Keys, inside hardware security modules.', 'Key rotated, certificate expiring', 'R', 'HSM, vault, certificate management', ['bank-tech-landscape', 'Bank technology now'], '2222', 1, 0],
      ['obs', 'Observability & resilience', 'Shows whether a business service works end to end, and how it recovers.', 'Metrics, traces, recovery plans, incident records.', 'Service degraded, incident opened', 'R', 'Telemetry stack, chaos and recovery tests', ['bank-core-modernisation', 'Modernising the core'], '2222', 0, 0],
      ['aud', 'Audit log & records', 'Keeps proof of who did what, for the legally required time.', 'Unchangeable records with retention and legal holds.', 'Record written, retention expired', 'R', 'Append-only store, archive', ['bank-regulatory-reporting', 'Regulatory reporting'], '2222', 1, 0]]]
  ];
  const J = {
    open: ['Open an account', [
      ['mobile', 'Ana starts an application in the app. The app keeps a draft, nothing more.'],
      ['saga', 'The orchestrator creates a process with its own id. If Ana stops half way she can resume tomorrow.'],
      ['kyc', 'She photographs her passport and her face. The KYC service checks both and stores the evidence.'],
      ['scr', 'Her name is compared with sanctions and politically-exposed-person lists. A possible hit goes to a human, not to a silent decline.'],
      ['party', 'Is she already known? If not, one party record is created. Its id will appear in every other system.'],
      ['cat', 'The chosen product is read as a version: “Everyday Account, version 7, valid from 1 March”. Later changes will not rewrite her contract.'],
      ['docs', 'The contract is generated from that version and stored.'],
      ['sign', 'Ana signs electronically. The evidence proves who, what and when.'],
      ['dep', 'Only now does the core open the account and issue the IBAN. This is the legal start of the relationship.'],
      ['iam', 'Her login is linked to the party id and to the right to use this account.'],
      ['bus', '“AccountOpened” is published once. CRM, cards, data platform and marketing react without calling the core.'],
      ['notify', 'Ana gets a welcome message. The orchestrator marks the process complete.']]],
    sal: ['Salary arrives', [
      ['xsch', 'The employer’s bank sends a credit transfer through the payment scheme.'],
      ['hub', 'The payments hub receives the message, checks for duplicates and gives it a status. It owns the payment.'],
      ['scr', 'The parties are screened, as the bank’s policy requires. A hit would hold the payment here, before the customer sees it.'],
      ['dep', 'Does the IBAN exist, is it open, may it be credited? The core answers.'],
      ['post', 'One balanced entry: debit the clearing account, credit Ana. The payment reference is the idempotency key.'],
      ['bus', '“EntryBooked” goes out with booking date and value date.'],
      ['notify', 'Ana’s phone says the money is there.'],
      ['perso', 'The event may trigger a savings hint, if she gave marketing consent.'],
      ['int', 'Tonight interest is calculated from the new value-dated balance.'],
      ['gl', 'The general ledger receives a total for “customer deposits”. It never sees Ana.']]],
    card: ['Card purchase', [
      ['xcard', 'Ana taps in a shop. The authorisation request reaches the card’s bank through the network.'],
      ['card', 'The issuer system checks card, token, cryptogram and status.'],
      ['fraud', 'The fraud model scores merchant, place, amount and habits in milliseconds.'],
      ['lim', 'Card limits for today are checked.'],
      ['dep', 'For a debit card the core checks the available balance and places a hold. Nothing is booked yet.'],
      ['notify', '“You paid 40.00”: sent on authorisation, not on booking.'],
      ['file', 'Later, often the next day, a clearing file arrives with the final amount.'],
      ['card', 'Clearing is matched to the authorisation. Amounts can differ: fuel, tips, foreign currency.'],
      ['post', 'The entry is booked and the hold is released together.'],
      ['rec', 'Totals from the network are compared with what was booked.'],
      ['gl', 'Settlement account and customer deposits move by the same total.']]],
    inst: ['Instant payment', [
      ['mobile', 'Ana types an amount and an IBAN on a Sunday night.'],
      ['hub', 'The hub creates the order and asks the payee’s bank whether name and IBAN belong together.'],
      ['iam', 'Strong authentication, bound to this amount and this payee.'],
      ['fraud', 'New payee, late hour, unusual amount? This is the last safe moment: the payment cannot be called back afterwards.'],
      ['scr', 'Sanctions controls run in a time budget. The method depends on the scheme and the law that applies.'],
      ['lim', 'Daily limit and any cap she set herself.'],
      ['post', 'The money is reserved or debited under a lock. Two parallel payments cannot spend it twice.'],
      ['xsch', 'The order goes to the scheme. The answer comes in seconds: accepted or rejected. No answer means unknown, so ask, do not resend.'],
      ['hub', 'Accepted: status “settled”. Rejected: the reservation is released.'],
      ['notify', 'Ana sees the final result, not “processing”.'],
      ['rec', 'The settlement account is matched continuously. There is no night to hide in.']]],
    mort: ['Mortgage application', [
      ['rm', 'Ana and Ben talk to an adviser, who opens an application for both.'],
      ['app', 'Income, price of the home, own funds and wishes are collected into one versioned application.'],
      ['party', 'Two parties, one joint relationship. Ben is new, so he goes through KYC first.'],
      ['xbur', 'Credit history and land register extracts are fetched and stored with their date.'],
      ['coll', 'The home is valued. Loan divided by value gives the loan-to-value ratio.'],
      ['cred', 'Affordability and policy rules run. Result: refer to a human, because one income is irregular.'],
      ['work', 'An underwriter decides with four-eyes approval. The reason is recorded.'],
      ['price', 'The rate combines funding cost, risk, capital and margin. The offer is valid until a date.'],
      ['docs', 'Offer, contract and pledge documents are generated.'],
      ['sign', 'Signatures. In many countries a notary or registry step is still needed.'],
      ['mort', 'The mortgage contract is created with its repayment schedule.'],
      ['hub', 'On completion day the money is paid to the seller or the notary.'],
      ['post', 'Debit mortgage loan (the bank’s asset), credit the payment account.'],
      ['risk', 'Exposure, rating and collateral enter the capital and provision calculations.']]],
    fund: ['Buy a fund', [
      ['web', 'Ana wants to invest 5,000 in a fund.'],
      ['weal', 'Her profile and the type of service decide which check applies: suitability when the bank advises, appropriateness in many self-directed cases.'],
      ['ref', 'The fund’s identifier, cut-off time, currency and costs come from reference data.'],
      ['dep', 'Cash is checked and reserved. The price is not known yet, only the amount.'],
      ['trad', 'The order is recorded with a time stamp and combined with other orders for the same fund.'],
      ['xmkt', 'The order reaches the fund’s transfer agent before the cut-off. The next net asset value is the price.'],
      ['cust', 'Units are confirmed: 5,000 divided by 125.00 is 40 units. They appear in Ana’s securities account.'],
      ['post', 'On settlement date cash is debited. Securities and cash are two linked records.'],
      ['price', 'Custody and transaction fees are worked out from the price list.'],
      ['stmt', 'A contract note goes to Ana with price, units and costs.'],
      ['rec', 'Unit holdings are compared with the transfer agent’s record.']]],
    close: ['Month-end close', [
      ['int', 'The last daily accrual runs. Interest due today is added to customer accounts.'],
      ['price', 'Monthly fees are charged or waived.'],
      ['post', 'Both become ordinary balanced entries.'],
      ['stmt', 'Statements are frozen and issued.'],
      ['sub', 'Events from all products are turned into accounting entries, including accruals and valuations.'],
      ['rec', 'Each subledger is compared with its control account. Breaks must be explained before the books close.'],
      ['gl', 'Finance posts adjustments, checks the trial balance and closes the period per legal entity.'],
      ['risk', 'Exposures and provisions are calculated on the same month-end data.'],
      ['alm', 'Rate and funding gaps are updated.'],
      ['lake', 'A dated snapshot is kept so that any figure can be rebuilt.'],
      ['rep', 'Returns are built and checked against the general ledger.'],
      ['xreg', 'The regulator receives them. A resubmission months later must reproduce the old data.']]]
  };
  const LENS = {
    all: ['Everything', 'All blocks are equal. Click any block to see what it does, what it owns and where to read more.'],
    core: ['What “the core” covers', 'Highlighted: what a packaged core banking system usually contains. Banks differ. Some keep lending, pricing or the customer file outside, and call the smaller rest “the core”. Ask which blocks are meant.'],
    rec: ['Who owns records', 'Highlighted: blocks that are the authority for some data. The dimmed ones move, show or copy data. If two highlighted blocks claim the same data, you have found your next incident.'],
    0: ['Retail bank', 'Many customers, small amounts, few variations. Accounts, cards, mortgages, payments, fraud and the app do the heavy work. Trade finance and trading are nearly absent.'],
    1: ['Corporate bank', 'Few customers, large amounts, complex structures. Cash management, trade finance, limits per group of companies, credit and collateral move to the front. The channel is a portal, a file or a direct connection to the client’s ERP.'],
    2: ['Private & wealth bank', 'The portfolio is the product. Relationship manager, CRM, wealth, custody, collateral for Lombard loans and tax matter most. Cash accounts exist to serve the investments.'],
    3: ['Investment bank', 'The trade is the product, not the account. Trading, custody and settlement, market data, treasury, risk and trade reporting dominate. Cards, ATMs and branches are absent, and a retail-style core is a small part.']
  };
  // what sets each type of bank apart on the map
  const SIG = [
    ['branch', 'atm', 'mobile', 'contact', 'notify', 'perso', 'dep', 'mort', 'card', 'hub', 'fraud', 'xcard', 'int'],
    ['web', 'partner', 'file', 'work', 'xbur', 'cred', 'loan', 'hub', 'trade', 'cash', 'lim', 'coll', 'iam'],
    ['rm', 'crm', 'kyc', 'weal', 'cust', 'trad', 'coll', 'price', 'stmt', 'taxe', 'ref'],
    ['xmkt', 'xreg', 'trad', 'cust', 'tsy', 'lim', 'coll', 'ref', 'sub', 'risk', 'rep', 'rec']
  ];
  const B = {}, order = [];
  LAYERS.forEach(([lid, ln,, , bs]) => bs.forEach((b) => { B[b[0]] = { id: b[0], n: b[1], does: b[2], owns: b[3], ev: b[4], m: b[5], sw: b[6], to: b[7], w: b[8], rec: b[9], core: b[10], lid, ln }; order.push(b[0]); }));

  let lens = 'all', jr = null, st = 0, sel = null, focusId = 'dep';
  const wrap = el('div', { class: 'w-bfm' });
  const jSeg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Journeys' });
  const lSeg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Views' });
  Object.entries(J).forEach(([k, v]) => jSeg.append(el('button', { 'data-k': k, text: v[0], onclick: () => { if (jr === k) stop(); else { jr = k; st = 0; lens = 'all'; close(); draw(true); } } })));
  ['all', 'core', 'rec', '0', '1', '2', '3'].forEach((k) => lSeg.append(el('button', { 'data-k': k, text: LENS[k][0], onclick: () => { lens = k; jr = null; draw(); } })));
  const map = el('div', { class: 'w-bfm-map', role: 'group', 'aria-label': 'Functional map of a bank. Use the arrow keys to move between blocks and Enter to open one.' });
  const hop = svg('svg', { class: 'w-bfm-hop', 'aria-hidden': 'true' });
  const bands = {};
  LAYERS.forEach(([lid, ln, sub, col, bs]) => {
    const t = el('div', { class: 'w-bfm-t' });
    bs.forEach((b) => { const o = B[b[0]]; o.el = el('button', { class: 'w-bfm-b', type: 'button', tabindex: b[0] === focusId ? '0' : '-1', 'aria-expanded': 'false', onclick: () => open(b[0]) }, o.n); o.el.addEventListener('keydown', (e) => key(e, b[0])); t.append(o.el); });
    bands[lid] = el('div', { class: 'w-bfm-l', style: { '--c': col } }, el('h5', {}, ln, el('span', { text: sub })), t);
    bands[lid].style.setProperty('--c', col);
    map.append(bands[lid]);
  });
  map.append(hop);
  const panel = el('div', { class: 'w-bfm-d', id: 'w-bfm-panel', role: 'region', 'aria-label': 'Block details', 'aria-live': 'polite' });
  const capT = el('div', { class: 't' }), cap = el('div', { class: 'caption', 'aria-live': 'polite', style: { marginBottom: '10px' } }, capT);
  const pTitle = el('b', { style: { fontSize: '13px', lineHeight: '1.3', display: 'block' } }), pText = el('p', { 'aria-live': 'polite' }), pBar = el('div');
  const prev = el('button', { class: 'btn', text: '‹ Back', onclick: () => { st--; draw(true); } });
  const next = el('button', { class: 'btn primary', onclick: () => { if (st >= J[jr][1].length - 1) stop(); else { st++; draw(true); } } });
  const more = el('button', { class: 'btn', text: 'Details', onclick: () => open(J[jr][1][st][0]) });
  const player = el('div', { class: 'w-bfm-p' }, pTitle, el('div', { class: 'bar' }, pBar), pText, el('div', { class: 'w-controls', style: { marginTop: '8px' } }, prev, next, more, el('button', { class: 'btn', text: 'Stop', onclick: () => stop() })));
  wrap.append(
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Click a block to see what it does and what it owns. Or pick a journey and press Next to watch one request cross the bank.' }),
    el('div', { class: 'w-bfm-row' }, el('b', { text: 'Follow a journey' }), jSeg),
    el('div', { class: 'w-bfm-row' }, el('b', { text: 'Change the view' }), lSeg),
    el('div', { class: 'w-bfm-key' }, el('span', { text: '◆ system of record for some data' }), el('span', { text: 'numbers = order of steps in a journey' }), el('span', { text: 'keyboard: arrows move, Enter opens, Esc closes' })),
    cap, map, player);
  root.append(wrap);
  const card = root.closest('.widget-card'); if (card) card.style.overflow = 'visible';   // lets the journey player stick to the bottom of the screen

  function stop() { jr = null; st = 0; draw(); }
  function close() { sel = null; panel.remove(); }
  function open(id) {
    if (sel === id) { close(); return draw(); }
    sel = id; setFocus(id, false);
    const o = B[id], modes = { R: 'real time', B: 'batch', RB: 'real time and batch' };
    const BK = ['retail', 'corporate', 'private & wealth', 'investment'], central = BK.filter((_, i) => SIG[i].includes(id)), some = BK.filter((_, i) => o.w[i] !== '0');
    panel.innerHTML = '';
    panel.append(el('h4', { text: o.n }), el('button', { class: 'btn x', 'aria-label': 'Close details', text: '✕', onclick: () => { const f = sel; close(); draw(); B[f].el.focus(); } }),
      el('span', { class: 'pill', text: o.ln }), el('span', { class: 'pill' + (o.rec ? ' accent' : ''), text: o.rec ? '◆ system of record' : 'moves or shows data' }), el('span', { class: 'pill', text: modes[o.m] }), o.core ? el('span', { class: 'pill new', text: 'usually inside the core' }) : '',
      el('dl', {}, el('dt', { text: 'What it does' }), el('dd', { text: o.does }), el('dt', { text: 'Data it owns' }), el('dd', { text: o.owns }), el('dt', { text: 'Main events' }), el('dd', { text: o.ev }),
        el('dt', { text: 'Typical software' }), el('dd', { text: o.sw }), el('dt', { text: 'Matters most in' }), el('dd', { text: central.length ? central.join(', ') + ' banking' : some.length === 4 ? 'needed in every type of bank' : some.join(', ') + ' banking' }),
        o.to ? el('dt', { text: 'Go deeper' }) : null, o.to ? el('dd', {}, el('a', { href: o.to[0] + '.html', text: o.to[1] + ' →' })) : null));
    bands[o.lid].after(panel);
    draw();
    panel.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }
  function setFocus(id, move) { B[focusId].el.tabIndex = -1; focusId = id; B[id].el.tabIndex = 0; if (move) B[id].el.focus(); }
  function key(e, id) {
    const i = order.indexOf(id); let to = null;
    if (e.key === 'Escape' && sel) { const f = sel; close(); draw(); setFocus(f, true); return; }
    if (e.key === 'ArrowRight') to = order[i + 1]; else if (e.key === 'ArrowLeft') to = order[i - 1];
    else if (e.key === 'Home') to = order[0]; else if (e.key === 'End') to = order[order.length - 1];
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const r = B[id].el.getBoundingClientRect(), down = e.key === 'ArrowDown'; let best = Infinity;
      order.forEach((k) => { const q = B[k].el.getBoundingClientRect(), dy = down ? q.top - r.top : r.top - q.top; if (dy < 8) return; const s = dy * 4 + Math.abs(q.left + q.width / 2 - r.left - r.width / 2); if (s < best) { best = s; to = k; } });
    } else return;
    e.preventDefault(); if (to) setFocus(to, true);
  }
  function drawHop(anim) {
    hop.innerHTML = '';
    if (!jr || st === 0) return;
    const S = J[jr][1], m = map.getBoundingClientRect(), a = B[S[st - 1][0]].el.getBoundingClientRect(), b = B[S[st][0]].el.getBoundingClientRect();
    if (!m.width) return;
    const ax = a.left + a.width / 2 - m.left, ay = a.top + a.height / 2 - m.top, bx = b.left + b.width / 2 - m.left, by = b.top + b.height / 2 - m.top;
    const same = Math.abs(by - ay) < 12, dirY = by > ay ? 1 : -1, dirX = bx > ax ? 1 : -1;
    const x1 = same ? ax + dirX * a.width / 2 : ax, y1 = same ? ay : ay + dirY * a.height / 2, x2 = same ? bx - dirX * (b.width / 2 + 5) : bx, y2 = same ? by : by - dirY * (b.height / 2 + 5);
    const k = same ? 0 : Math.max(18, Math.abs(y2 - y1) * .45);
    const d = same ? `M${x1} ${y1} L${x2} ${y2}` : `M${x1} ${y1} C${x1} ${y1 + dirY * k} ${x2} ${y2 - dirY * k} ${x2} ${y2}`;
    hop.setAttribute('viewBox', `0 0 ${m.width} ${m.height}`);
    hop.append(svg('path', { d, pathLength: 1, class: anim && !reduced ? 'go' : '' }));
    const h = same ? `M${x2 - dirX * 7} ${y2 - 5} L${x2} ${y2} L${x2 - dirX * 7} ${y2 + 5}` : `M${x2 - 5} ${y2 - dirY * 7} L${x2} ${y2} L${x2 + 5} ${y2 - dirY * 7}`;
    hop.append(svg('path', { d: h }));
  }
  function draw(moved) {
    [...jSeg.children].forEach((b) => { const on = b.dataset.k === jr; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    [...lSeg.children].forEach((b) => { const on = !jr && b.dataset.k === lens; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const S = jr ? J[jr][1] : [], nums = {};
    S.forEach(([id], i) => (nums[id] = nums[id] || []).push(i));
    order.forEach((id) => {
      const o = B[id], c = ['w-bfm-b']; if (o.rec) c.push('rec'); if (sel === id) c.push('sel');
      if (jr) { const n = nums[id]; if (!n) c.push('lo'); else if (n.includes(st)) c.push('now'); else if (n.some((x) => x < st)) c.push('done'); }
      else if (lens === 'core') c.push(o.core ? 'hi' : 'lo'); else if (lens === 'rec') c.push(o.rec ? 'hi' : 'lo'); else if (lens !== 'all') c.push(...(SIG[lens].includes(id) ? ['hi'] : o.w[lens] === '0' ? ['lo'] : []));
      o.el.className = c.join(' '); o.el.setAttribute('aria-expanded', sel === id);
      const old = o.el.querySelector('i'); if (old) old.remove();
      if (jr && nums[id]) { const seen = nums[id].filter((x) => x <= st); if (seen.length) o.el.append(el('i', { text: seen.map((x) => x + 1).join('·') })); }
    });
    cap.style.display = jr ? 'none' : ''; player.style.display = jr ? '' : 'none';
    if (jr) {
      const [id, text] = S[st];
      pTitle.textContent = `${J[jr][0]} · step ${st + 1} of ${S.length} · ${B[id].n}`; pText.textContent = text; pBar.style.width = ((st + 1) / S.length * 100) + '%';
      prev.disabled = st === 0; next.textContent = st === S.length - 1 ? 'Finish ✓' : 'Next ›';
      if (moved) B[id].el.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    } else capT.textContent = LENS[lens][1] + (lens === 'all' ? '' : lens === 'core' || lens === 'rec' ? '' : ' Strong colour = what sets this bank apart, plain = needed too, dashed = rare or absent.');
    drawHop(moved);
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => drawHop(false)).observe(map);
  draw();
});

/* BIAN zoom: five levels from business area to service operation, and what BIAN is not. */
IA.widget('bank-functional-map-bian', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bian-style')) document.head.append(el('style', { id: 'w-bian-style', html: `
.w-bian { display: grid; gap: 6px; } .w-bian button { text-align: left; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); color: var(--text); padding: 8px 12px; font: inherit; font-size: 13.5px; cursor: pointer; }
.w-bian button b { display: block; } .w-bian button span { color: var(--text-3); font-size: 12.5px; }
.w-bian button.on { border-color: var(--accent); background: var(--accent-soft); } .w-bian button:focus-visible { outline: 2px solid var(--accent); }
.w-bian h5 { margin: 8px 0 2px; font-size: 12.5px; color: var(--text-3); }
.w-bian .cmp { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 6px; }
` }));
  const Z = [
    ['Business area', 'e.g. sales and service, operations and execution', 'The widest grouping, used to lay the landscape out on one page. It is a layout choice. BIAN publishes more than one view, and the grouping has changed between releases, so do not build system boundaries on it.'],
    ['Business domain', 'e.g. a group around loans and deposits', 'A group of related service domains inside an area. Also a grouping aid. The useful level is the next one.'],
    ['Service domain', 'Current Account', 'The building block. One discrete, non-overlapping business capability with one responsibility from start to end of its life cycle. “Current Account” runs current accounts; it does not decide credit and it does not send payments.'],
    ['Control record', 'Current Account Fulfillment Arrangement', 'The business object the service domain is responsible for, through its whole life. The name joins what is handled (Current Account) with the kind of work done (here: fulfil, so a fulfillment arrangement). This is the part an engineer should steal: one owner, one record type, one life cycle.'],
    ['Service operations', 'initiate, update, retrieve, execute …', 'Actions on the control record, or on a part of it called a behaviour qualifier (for example interest, or fees). BIAN publishes these as semantic APIs: they define meaning and names. You still design versions, errors, security and data types.'],
    ['Not an org chart', 'departments change, capabilities stay', 'A reorganisation moves people between boxes. The bank must still run current accounts on Monday. That is why capabilities are a steadier base for system ownership than department names.', 1],
    ['Not a microservice list', 'hundreds of domains ≠ hundreds of services', 'A service domain is a responsibility, not a deployment unit. One module of a core can cover twenty of them. One domain may need three services. Splitting by the full list gives you distributed transactions around every posting.', 1],
    ['Not a vendor product', 'a vocabulary for comparing products', 'BIAN is a not-for-profit association that publishes a reference model. A vendor may map its product to it. Ask for the mapping and its gaps; “BIAN aligned” alone tells you little.', 1]
  ];
  let i = 2; const w = el('div', { class: 'w-bian' }), cap = el('div', { class: 'caption', 'aria-live': 'polite', style: { marginTop: '10px' } }, el('div', { class: 't' })), cmp = el('div', { class: 'cmp' });
  const bs = Z.map(([t, s,, not], k) => { const b = el('button', { type: 'button', style: not ? null : { marginLeft: k * 12 + 'px' }, onclick: () => { i = k; draw(); } }, el('b', { text: t }), el('span', { text: s })); return b; });
  w.append(el('div', { class: 'tiny', text: 'Click a level to zoom in. Then click the three “not” cards.' }), ...bs.slice(0, 5), el('h5', { text: 'And what it is not' }), cmp); cmp.append(...bs.slice(5));
  function draw() { bs.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); }); cap.firstChild.textContent = Z[i][2]; }
  root.append(w, cap); draw();
});
