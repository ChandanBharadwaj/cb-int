"""A small regex engine that cannot blow up: Thompson NFA, simulated as a set of states.

Mirrors code/35-text-algorithms-production/NfaRegex.java and page 35 #regex.
Python difference: the reference engine is the stdlib `re` (re.fullmatch), which, like
java.util.regex, backtracks; on the evil input below `re` would run for ages, this does not.
"""
from __future__ import annotations

import random
import re

CHAR, ANY, SPLIT, JMP, MATCH = range(5)


class NfaRegex:
    """Supports literals, '.', '|', '()', '*', '+', '?'. Compiled to a list of [op, x, y]."""

    def __init__(self, pattern: str) -> None:
        self.prog: list[list[int]] = []
        self.re = pattern
        self.pos = 0
        self.steps = 0                           # instructions visited by the last matches()
        self._alternation()
        if self.pos != len(self.re):
            raise ValueError(f"unexpected {self.re[self.pos]!r} at {self.pos}")
        self._emit(MATCH, 0, 0)

    def _emit(self, op: int, x: int, y: int) -> int:
        self.prog.append([op, x, y])
        return len(self.prog) - 1

    def _peek(self) -> str | None:
        return self.re[self.pos] if self.pos < len(self.re) else None

    def _alternation(self) -> None:
        """alternation := concat ('|' concat)*"""
        start = len(self.prog)
        self._concat()
        while self._peek() == "|":
            self.pos += 1
            self.prog.insert(start, [SPLIT, 0, 0])      # try the left side, or jump to the right side
            self._shift(start + 1, len(self.prog), start)
            jmp = self._emit(JMP, 0, 0)                 # the left side, once done, skips the right side
            self.prog[start][1] = start + 1
            self.prog[start][2] = len(self.prog)
            self._concat()
            self.prog[jmp][1] = len(self.prog)

    def _concat(self) -> None:
        while self._peek() not in (None, "|", ")"):
            self._repeat()

    def _repeat(self) -> None:
        """repeat := atom ('*' | '+' | '?')*"""
        start = len(self.prog)
        self._atom()
        while (q := self._peek()) is not None and q in "*+?":
            self.pos += 1
            if q == "+":                                # body, then: go round again or leave
                self._emit(SPLIT, start, len(self.prog) + 1)
            else:
                self.prog.insert(start, [SPLIT, 0, 0])  # enter the body or skip it
                self._shift(start + 1, len(self.prog), start)
                self.prog[start][1] = start + 1
                if q == "*":
                    self._emit(JMP, start, 0)           # after the body, come back to the choice
                self.prog[start][2] = len(self.prog)

    def _atom(self) -> None:
        if self.pos >= len(self.re):
            raise ValueError("pattern ends early")
        c = self.re[self.pos]
        self.pos += 1
        if c == "(":
            self._alternation()
            if self._peek() != ")":
                raise ValueError("missing )")
            self.pos += 1
        elif c == ".":
            self._emit(ANY, 0, 0)
        elif c in "*+?)|":
            raise ValueError(f"unexpected {c!r}")
        else:
            self._emit(CHAR, ord(c), 0)

    def _shift(self, lo: int, hi: int, at: int) -> None:
        """One instruction was inserted at `at`: every jump target at or after it moves up by one."""
        for ins in self.prog[lo:hi]:
            if ins[0] == SPLIT:
                if ins[1] >= at:
                    ins[1] += 1
                if ins[2] >= at:
                    ins[2] += 1
            if ins[0] == JMP and ins[1] >= at:
                ins[1] += 1

    def matches(self, text: str) -> bool:
        """True when the WHOLE text matches the pattern."""
        self.steps = 0
        n = len(self.prog)
        cur = [False] * n
        self._add(cur, 0)
        for ch in text:
            c = ord(ch)
            nxt = [False] * n
            any_alive = False
            for pc in range(n):
                if cur[pc]:
                    op, x, _ = self.prog[pc]
                    if op == ANY or (op == CHAR and x == c):
                        self._add(nxt, pc + 1)
                        any_alive = True
            if not any_alive:
                return False                            # the set is empty: no way to continue
            cur = nxt
        return any(cur[pc] and self.prog[pc][0] == MATCH for pc in range(n))

    def _add(self, states: list[bool], pc: int) -> None:
        """Put pc in the set, following SPLIT and JMP at once. The states[pc] test bounds the work."""
        if states[pc]:
            return
        states[pc] = True
        self.steps += 1
        op, x, y = self.prog[pc]
        if op == JMP:
            self._add(states, x)
        elif op == SPLIT:
            self._add(states, x)
            self._add(states, y)

    def __len__(self) -> int:
        return len(self.prog)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert NfaRegex("abc").matches("abc") and not NfaRegex("abc").matches("abcd")
    assert NfaRegex("a*").matches("") and NfaRegex("a*").matches("aaaa")
    assert NfaRegex("(ab|cd)+e?").matches("abcdab") and not NfaRegex("(ab|cd)+e?").matches("abc")
    assert NfaRegex("h.llo").matches("hello") and not NfaRegex("h.llo").matches("hllo")
    assert NfaRegex("(a*)*").matches("aaa") and NfaRegex("(a|)*b").matches("aab")

    # Same answers as the stdlib re module on random patterns and texts.
    pats = ["(a+)+b", "(a|aa)+", "a*b*a", "(ab)*a?", "(a|b)*abb", "a?a?a?aaa", "(a*)*b", ".*a.b", "(a|b|ab)+", "a(b|)c"]
    rnd = random.Random(35)
    for p in pats:
        mine, theirs = NfaRegex(p), re.compile(p)
        for _ in range(400):
            text = "".join(rnd.choice("ab") for _ in range(rnd.randrange(9)))
            assert mine.matches(text) == (theirs.fullmatch(text) is not None), f'{p} on "{text}"'

    # The pattern that ruins a backtracking engine: 50,000 a's and no b.
    evil = NfaRegex("(a+)+b")
    text = "a" * 50_000
    assert not evil.matches(text)
    assert evil.steps <= len(evil) * (len(text) + 1), "work is bounded by states x length"
    print(f"NfaRegex: OK ((a+)+b on 50,000 a's took {evil.steps} steps with {len(evil)} instructions)")
