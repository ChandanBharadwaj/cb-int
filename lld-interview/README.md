# LLD Runbook: low-level design from first principles to interview problems

**Live:** https://chandanbharadwaj.github.io/cb-int/lld-interview/

Low-level design (LLD) is how you turn a requirement into classes, interfaces and code that are easy to change, stay correct when many users act at once, and are easy to test. This track teaches it to someone meeting it for the first time, and then works through the classic interview problems.

**Part 1: the knowledge (pages 00 to 13).**
- What LLD is and when it matters.
- A guide to every topic: what it is for, when you reach for it, the idea behind it, and real uses.
- How the interview round and the machine-coding round work.
- OOP essentials, modelling a domain and design principles (SOLID, GRASP and the rest).
- The creational, structural and behavioural patterns, plus modern code patterns and anti-patterns.
- State machines, concurrency, contracts and testing.
- How a design maps to PostgreSQL tables, REST endpoints and Spring services.

**Part 2: classic problems (pages 20 to 44).** Each problem is chosen for the skill it teaches:
- **State machines:** vending machine, ATM, elevator.
- **Allocation under concurrency:** parking lot, movie booking, room booking.
- **Infrastructure components:** cache, rate limiter, logger, pub-sub, key-value store, scheduler, notifications.
- **Business domains:** Splitwise, cart and pricing, wallet, food delivery, ride matching, auction, library.
- **Games and tools:** chess, snake and ladder, file system, text editor, spreadsheet.

**Interactive.** Every page has widgets you drive: class diagrams that light up what changes when a requirement changes, sequence diagrams you step through, state machines that refuse illegal events, and races between threads that you can make fail and then fix.

**Runnable code.** Every design has a self-checking Java 21 file in `code/` and a Python file in `code-py/`. CI runs both on every push.

**Progress and practice.**
- **Progress:** mark pages done.
- **Review queue:** review check-yourself questions with spaced repetition.
- **Mock interviews:** run a timed mock on a random problem, with the worked design hidden until you reveal it.

Progress is stored in your browser, separately from the DSA Runbook.

## How it is built
The track shares the DSA Runbook's front end and tools: `../dsa-interview/assets/` (style, widget kit, runtime) and `../dsa-interview/tools/` (page checker, Java and Python runners, with `ROOT=lld-interview`). Authors follow `tools/AUTHORING.md` here and the DSA guide it points to.
