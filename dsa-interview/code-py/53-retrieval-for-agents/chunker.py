"""Two chunkers: fixed windows with overlap, and a recursive splitter that respects structure.

Mirrors code/53-retrieval-for-agents/Chunker.java and page 53 #chunking.
The recursive splitter cuts at the strongest separator first (heading, blank line, line, sentence, word),
merges small neighbours back up to `size`, never merges across a heading, and keeps a ``` code block whole
when it fits. Chunks are (start, end) character offsets into the original text, which a citation needs.
Tokens use a toy rule (about 4 characters per token); in production count with the model's tokenizer.
LangChain's RecursiveCharacterTextSplitter works the same way, but by default it measures characters
(len), not tokens, with separators ["\\n\\n", "\\n", " ", ""].
Python differences: Java's Math.round rounds halves up and Python's round() rounds them to even, so the
token rule uses floor(x + 0.5) to give the same counts as the Java file.
"""
from __future__ import annotations

import math
import re

TOKEN = re.compile(r"[A-Za-z0-9_]+|[^\sA-Za-z0-9_]")
FENCE = re.compile(r"```[\s\S]*?```")


def round_half_up(x: float) -> int:
    return math.floor(x + 0.5)


def token_spans(text: str, start: int = 0, end: int | None = None) -> list[tuple[int, int]]:
    """A word of n letters gives max(1, round(n / 4)) tokens; each punctuation mark is one."""
    out = []
    for m in TOKEN.finditer(text, start, len(text) if end is None else end):
        a, n_chars = m.start(), len(m.group())
        if not (m.group()[0].isalnum() or m.group()[0] == "_"):
            out.append((a, a + 1))
            continue
        n = max(1, round_half_up(n_chars / 4))
        out += [(a + round_half_up(i * n_chars / n), a + round_half_up((i + 1) * n_chars / n)) for i in range(n)]
    return out


def tokens(text: str, a: int, b: int) -> int:
    return len(token_spans(text, a, b))


def fixed(text: str, size: int, overlap: int) -> list[tuple[int, int]]:
    toks, out, step = token_spans(text), [], max(1, size - overlap)
    for i in range(0, len(toks), step):
        j = min(len(toks), i + size)
        out.append((toks[i][0], toks[j - 1][1]))
        if j >= len(toks):
            break
    return out


# (separator, cut offset relative to it, may pieces split by it be merged?)
SEPS = [("\n# ", 1, False), ("\n## ", 1, False), ("\n\n", 0, True), ("\n", 0, True), (". ", 1, True), (" ", 0, True)]


def trim(text: str, a: int, b: int) -> tuple[int, int]:
    while a < b and text[a].isspace():
        a += 1
    while b > a and text[b - 1].isspace():
        b -= 1
    return a, b


def recursive(text: str, size: int) -> list[tuple[int, int]]:
    fences = [(m.start(), m.end()) for m in FENCE.finditer(text)]

    def split(a: int, b: int, lvl: int) -> list[tuple[int, int]]:
        a, b = trim(text, a, b)
        if b <= a:
            return []
        if tokens(text, a, b) <= size or lvl >= len(SEPS):
            return [(a, b)]
        sep, cut, merge = SEPS[lvl]
        cuts, p = [], text.find(sep, a)
        while p != -1 and p < b:
            inside = any(f0 < p < f1 for f0, f1 in fences)
            if p > a and not (lvl <= 2 and inside):      # headings and blank lines never cut a code block
                cuts.append(p + cut)
            p = text.find(sep, p + 1)
        if not cuts:
            return split(a, b, lvl + 1)
        out, cur, prev = [], None, a
        for c in cuts + [b]:
            pc, prev = trim(text, prev, c), c
            if pc[1] <= pc[0]:
                continue
            if tokens(text, *pc) > size:
                if cur:
                    out.append(cur)
                    cur = None
                out += split(*pc, lvl + 1)
            elif not merge:
                out.append(pc)
            elif cur and tokens(text, cur[0], pc[1]) <= size:
                cur = (cur[0], pc[1])
            else:
                if cur:
                    out.append(cur)
                cur = pc
        if cur:
            out.append(cur)
        return out

    return split(0, len(text), 0)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    doc = ("# Pool runbook\n\n## Symptoms\nRequests fail with Connection is not available. Latency climbs everywhere.\n\n"
           "## Diagnosis\nOpen the usage dashboard. Run this query.\n\n```sql\nSELECT pid, state, query\nFROM pg_stat_activity\n"
           "ORDER BY xact_start;\n```\n\nLook for idle in transaction sessions.\n\n## Fix\nMove remote calls out of transactions. "
           "Set statement_timeout per role. Lower connectionTimeout so requests fail fast with a 503 instead of waiting "
           "thirty seconds for a connection.")

    # Fixed: every chunk has `size` tokens (the last may be shorter) and neighbours share exactly `overlap`.
    size, overlap = 20, 5
    fx, toks = fixed(doc, size, overlap), token_spans(doc)
    for i, (a, b) in enumerate(fx):
        assert tokens(doc, a, b) <= size
        if i:
            assert tokens(doc, a, fx[i - 1][1]) == overlap, f"overlap at chunk {i}"
    assert fx[0][0] == toks[0][0] and fx[-1][1] == toks[-1][1], "covers the whole text"

    # Recursive: within the size, no chunk crosses a heading, the code block stays whole, nothing is lost.
    rc = recursive(doc, 30)
    for a, b in rc:
        assert tokens(doc, a, b) <= 30, doc[a:b]
        assert "\n#" not in doc[a + 1:b], f"crosses a heading: {doc[a:b]!r}"
    fence = doc.index("```")
    fence_end = doc.index("```", fence + 3) + 3
    assert any(a <= fence and b >= fence_end for a, b in rc), "code block split"
    assert re.sub(r"\s", "", "".join(doc[a:b] for a, b in rc)) == re.sub(r"\s", "", doc), "every character kept, in order"
    assert any(doc[a:b].startswith("## Symptoms") and doc[a:b].endswith("everywhere.") for a, b in rc)

    # Fixed chunks cut mid-sentence; recursive ones end at sentence or block ends.
    fixed_cuts = sum(1 for a, b in fx if b < len(doc) and doc[b - 1] not in ".;`")
    rec_cuts = sum(1 for a, b in rc if doc[b - 1] not in ".;`" and not doc[a:b].startswith("#"))
    assert fixed_cuts > rec_cuts, (fixed_cuts, rec_cuts)
    print(f"Chunker: OK (fixed: {len(fx)} chunks, {fixed_cuts} end mid-sentence; recursive: {len(rc)} chunks, {rec_cuts})")
