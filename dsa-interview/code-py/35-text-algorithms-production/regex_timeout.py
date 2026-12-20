"""A time limit for the stdlib re module: run the match in a child process and kill it on timeout.

Mirrors code/35-text-algorithms-production/RegexTimeout.java and page 35 #redos.
Python difference: Java can stop a runaway match from inside, because the matcher reads the
text through CharSequence.charAt. Python's re runs in C over a buffer with no callback, and a
thread cannot be killed, so the only stdlib-safe stop is a separate process (start-up costs
tens of milliseconds; keep a worker pool in production). Alternatives: the third-party `regex`
module (match(..., timeout=...)), RE2 bindings (linear time), or Python 3.11+ possessive
quantifiers and atomic groups to remove the backtracking from the pattern itself.
"""
from __future__ import annotations

import multiprocessing as mp
import re
import time
from multiprocessing.connection import Connection


class RegexTimeoutError(RuntimeError):
    pass


def _worker(pattern: re.Pattern[str], text: str, whole: bool, conn: Connection) -> None:
    m = pattern.fullmatch(text) if whole else pattern.search(text)
    conn.send(m is not None)


def _run(pattern: re.Pattern[str], text: str, whole: bool, budget_s: float) -> bool:
    parent, child = mp.Pipe(duplex=False)
    proc = mp.Process(target=_worker, args=(pattern, text, whole, child), daemon=True)
    proc.start()
    child.close()
    try:
        if parent.poll(budget_s):
            return parent.recv()
        raise RegexTimeoutError("regex took longer than its budget")
    finally:
        if proc.is_alive():
            proc.kill()                                  # the runaway match dies with its process
        proc.join()
        parent.close()


def find(pattern: re.Pattern[str], text: str, max_length: int, budget_s: float) -> bool:
    """search() with a length cap and a time budget. Compile the pattern once and reuse it."""
    if len(text) > max_length:
        raise ValueError(f"input longer than {max_length}")   # cheapest defence: refuse before matching
    return _run(pattern, text, False, budget_s)


def fullmatch(pattern: re.Pattern[str], text: str, budget_s: float) -> bool:
    return _run(pattern, text, True, budget_s)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    email = re.compile(r"[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}")
    assert find(email, "write to ops@example.com today", 1000, 5.0)   # generous: includes process start-up
    assert not find(email, "no address here", 1000, 5.0)

    # (.*a){12} tries every way to choose which a ends each of the 12 repeats before it gives up.
    evil = re.compile(r"(.*a){12}")
    attack = "a" * 40 + "!"
    t0 = time.monotonic()
    stopped = False
    try:
        fullmatch(evil, attack, 0.5)                    # Java: 100 ms budget; a process needs more to start
    except RegexTimeoutError:
        stopped = True
    ms = int((time.monotonic() - t0) * 1000)
    assert stopped, "the runaway match must be stopped"
    assert ms < 3_000, f"stopped close to its 500 ms budget, took {ms} ms"

    try:
        find(email, "x" * 5000, 1000, 5.0)
        raise AssertionError("expected the length cap to refuse")
    except ValueError:
        pass                                            # too long: refused before any matching

    # Python 3.11+: a possessive quantifier removes the backtracking, so no timeout is needed.
    assert re.fullmatch(r"(?:[^a]*+a){12}", attack) is None

    print(f"RegexTimeout: OK ((.*a){{12}} on 41 characters stopped after {ms} ms)")
