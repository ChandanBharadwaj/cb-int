# Authoring guide: LLD Runbook

The LLD Runbook shares its front end and tools with the DSA Runbook. Read `../dsa-interview/tools/AUTHORING.md` first: its rules for prose, widgets, colours, phone layout, controls ("few controls, each explained"), Java files and checks all apply here. This file lists only what is different or extra for LLD.

## Files
- Page: `pages/NN-slug.html`. Widgets: `assets/viz/NN-slug.js`. Java: `code/NN-slug/*.java`. Python: `code-py/NN-slug/*.py`.
- Pages load the shared files through relative paths. Copy the head of an existing LLD page:
  ```html
  <html lang="en" data-track="lld">
  <link rel="stylesheet" href="../../dsa-interview/assets/style.css">
  <script src="../../dsa-interview/assets/app.js"></script>
  <script src="../../dsa-interview/assets/viz.js"></script>
  <script src="../assets/viz/NN-slug.js"></script>
  ```
  The header brand reads `⟵ LLD Runbook` and links to `../index.html`. The nav links go to `../index.html#curriculum` (All topics) and `../index.html#problems` (Problems).
- `data-track="lld"` keeps LLD progress separate from DSA progress. Never leave it out.
- Badge under the title: `<span class="badge phase">Part 1 · Knowledge</span>` or `<span class="badge phase">Part 2 · Problem</span>`, then a `badge prod` naming where the idea is used in real software.
- Pager: previous and next page in index order. The first page's previous link and the last page's next link go to `../index.html`.

## Page map
Part 1 (knowledge): 00 what LLD is · 01 guide to every topic · 02 how an LLD round works · 03 OOP essentials · 04 modelling a domain · 05 design principles · 06 creational patterns · 07 structural patterns · 08 behavioural patterns · 09 modern patterns and anti-patterns · 10 state and lifecycles · 11 concurrency · 12 contracts and testing · 13 classes to tables, APIs and services.

Part 2 (problems): 20 vending machine · 21 ATM · 22 elevator · 23 parking lot · 24 movie booking · 25 room booking · 26 LRU/LFU cache · 27 rate limiter · 28 logging framework · 29 pub-sub · 30 key-value store · 31 task scheduler · 32 notification service · 33 Splitwise · 34 cart and pricing · 35 digital wallet · 36 food delivery · 37 ride matching · 38 online auction · 39 library · 40 tic-tac-toe to chess · 41 snake and ladder · 42 file system · 43 text editor · 44 spreadsheet.

The exact slugs are the card links in `index.html`. Pages 14 to 19 are left free for more Part 1 topics.

## Writing for a first-time reader (the most important rule)
- Assume the reader has never heard the term. Define each term in plain words the first time it appears, before you use it, and add it to the page glossary.
- Start every idea from a small concrete situation: a vending machine taking a coin, two people clicking the same seat at the same second. Then show the picture, then the code, then the general rule.
- Use short sentences and everyday words, with one idea per paragraph. Avoid unexplained jargon and acronyms, and never write "obviously", "simply" or "just".
- Every pattern or principle answers five questions, in this order:
  1. What goes wrong without it?
  2. What is the idea, in one sentence, with an everyday analogy?
  3. What does the code look like?
  4. Where is it used in real software (JDK, Spring, Python standard library, well-known products)?
  5. When should you not use it?
- Show bad code before good code, and say exactly what hurts in the bad code: "to add a bike, you must edit these three classes".

## Page structure
Part 1 pages:
- title
- subtitle
- badges
- `tldr` (in one line + facts)
- "What you need first"
- sections in the order of the page's subtopic checklist
- an "In the interview" block (how this topic is asked and what a strong answer sounds like)
- common mistakes
- check yourself
- glossary
- pager

Part 2 problem pages (this order, every time):
1. **The task:** `<section id="task" data-mock-page="Design a …">`. It holds the paragraphs labelled `<strong>The problem.</strong>`, `<strong>Requirements.</strong>` (followed by a `<ul>`), and `<strong>Out of scope.</strong>`. The mock interview shows this block and hides the rest of the page until the reader reveals it.
2. Questions to ask the interviewer, with the answers this page assumes.
3. Use cases and actors.
4. Entities and the class diagram (`k.classDiagram`).
5. Key flows (`k.sequence`).
6. Patterns used and why, and alternatives rejected.
7. State machine (`k.stateMachine`), where the problem has one.
8. Concurrency: what is shared, the race, the fix.
9. Extensions the interviewer asks for, with the "what changes?" highlight on the class diagram.
10. The code: key parts on the page, the full runnable version in `code/` and `code-py/`.
11. Database tables and REST endpoints, in brief.
12. Common mistakes.
13. Follow-up questions: `details.sol` blocks with ids `q-…`, summaries ending `· follow-up`, model answers inside.
14. Check yourself, glossary, pager.

## Widgets for LLD
Use the shared kit. The three primitives made for design work are `k.classDiagram`, `k.sequence` and `k.stateMachine` (documented in the DSA guide). Good widget kinds:
- a class diagram that lights up what changes when a requirement changes
- a sequence player for a key flow
- a clickable state machine that refuses illegal events
- a race between two threads that fails, then the fixed version
- a before/after toggle for a refactor or pattern
- a live simulation of the system (elevator dispatch, auction bids, a rate limiter under traffic)

Each page needs at least 3 widgets, of at least 2 different kinds. Follow the controls rule: at most 4 controls per widget, and every control explained.

## Code
- **Java 21.** One file per design is fine. Use nested static types, records, enums and sealed interfaces where they fit. The file is package-less, with a `main` that runs the demo flows and asserts on the results, and it refuses to run without `-ea` (copy the guard from any DSA file). Concurrency claims get a test that starts real threads and asserts the invariant: no seat sold twice, balance never negative.
- **Python 3.11+, standard library only.** Same structure and same checks. Use `dataclasses`, `enum`, `abc` and `typing.Protocol` where they fit. Keep the `if not __debug__` guard. Follow `../dsa-interview/code-py/README.md` and add a row to `code-py/README.md` here.
- Code shown on the page matches the files. Code-panel lines are 42 characters or fewer when inside a widget.

## Checks (run from the repo root)
```
ROOT=lld-interview node dsa-interview/tools/check_page.cjs --shots <dir> lld-interview/pages/NN-slug.html
ROOT=lld-interview ./dsa-interview/tools/verify_java.sh
ROOT=lld-interview ./dsa-interview/tools/verify_python.sh
```
Links to LLD pages that are not written yet are allowed; `STRICT=1` turns them into errors.
