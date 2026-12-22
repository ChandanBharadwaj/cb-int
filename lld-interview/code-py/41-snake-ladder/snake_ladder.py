"""Design snake and ladder. A small design kept small, with the right parts pluggable.

Mirrors code/41-snake-ladder/SnakeLadder.java and page 41 (Design snake and ladder).
- Jump          one frozen dataclass for snakes AND ladders: from a cell to a cell. Down is a snake, up is a ladder.
- Board         a size (100) and a dict from cell to Jump. Cells are plain ints 1..size; no Cell objects. Tokens
                start on 0, off the board. Built only through BoardBuilder, which reports every problem at once.
- Dice          a Protocol. RandomDice takes an injected random.Random (seed it in tests); FixedDice replays a
                list of rolls (a "loaded" die for tests and demos).
- EndRule       EXACT, BOUNCE, OVERSHOOT_WINS: what happens when a roll goes past the last cell.
- Rules         the house rules as data: end rule, "a 6 gives another turn", "three 6s in a row lose the turn",
                and "play on for 2nd, 3rd ... place".
- Player, Move  frozen dataclasses. A Move is what one roll did.
- Game          NOT_STARTED -> IN_PROGRESS -> FINISHED; the turn order is a deque (front = player to roll).
- GameSession   online play: roll(player, seen_version) under one threading.Lock per game.
- expected_turns  the exact expected number of rolls for one player (a Markov chain), checked by simulation.
What differs in Python:
- EndRule is an Enum whose members map to small functions in a dict (LAND), instead of Java's constant bodies.
- The simulation uses 20,000 games per rule instead of 200,000, to keep the run short; the tolerance is wider.
- The GIL does not make "check the turn, then roll" one step: a thread can be switched out between the two, so the
  session holds a lock around the whole roll.
"""
from __future__ import annotations

import random
import threading
from collections import deque
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional, Protocol

# ---------------------------------------------------------------- board


@dataclass(frozen=True)
class Jump:
    frm: int
    to: int

    def is_ladder(self) -> bool:
        return self.to > self.frm

    def kind(self) -> str:
        return "ladder" if self.is_ladder() else "snake"

    def __str__(self) -> str:
        return f"{self.kind()} {self.frm}->{self.to}"


class Board:
    def __init__(self, size: int, jumps: dict[int, Jump]) -> None:
        self.size = size
        self._jumps = dict(jumps)            # keyed by the cell you land on

    def jump_at(self, cell: int) -> Optional[Jump]:
        return self._jumps.get(cell)

    def jumps(self) -> list[Jump]:
        return list(self._jumps.values())

    @staticmethod
    def parse(text: str) -> "BoardBuilder":
        """Reads "size 100; ladder 4 14; snake 17 7" (or one entry per line)."""
        b = BoardBuilder()
        for raw in text.replace("\n", ";").split(";"):
            line = raw.strip()
            if not line:
                continue
            w = line.split()
            try:
                if w[0] == "size" and len(w) == 2:
                    b.with_size(int(w[1]))
                elif w[0] == "snake" and len(w) == 3:
                    b.snake(int(w[1]), int(w[2]))
                elif w[0] == "ladder" and len(w) == 3:
                    b.ladder(int(w[1]), int(w[2]))
                else:
                    b.early.append(f'cannot read "{line}"')
            except ValueError:
                b.early.append(f'cannot read "{line}": not a number')
        return b


@dataclass
class BoardBuilder:
    size: int = 100
    items: list[Jump] = field(default_factory=list)
    early: list[str] = field(default_factory=list)

    def with_size(self, n: int) -> "BoardBuilder":
        self.size = n
        return self

    def snake(self, head: int, tail: int) -> "BoardBuilder":
        if tail >= head:
            self.early.append(f"snake {head}->{tail} must go down")
        self.items.append(Jump(head, tail))
        return self

    def ladder(self, foot: int, top: int) -> "BoardBuilder":
        if top <= foot:
            self.early.append(f"ladder {foot}->{top} must go up")
        self.items.append(Jump(foot, top))
        return self

    def problems(self) -> list[str]:
        out = list(self.early)
        if self.size < 10:
            out.append(f"size {self.size} is too small: at least 10 cells")
        by_from: dict[int, Jump] = {}
        for j in self.items:
            for end in (j.frm, j.to):
                if end < 2 or end > self.size - 1:
                    out.append(f"{j}: {end} is not allowed (both ends must be on cells 2 to {self.size - 1})")
            if j.frm in by_from:
                out.append(f"cell {j.frm} has two jumps: {by_from[j.frm]} and {j}")
            else:
                by_from[j.frm] = j
        for j in self.items:
            nxt = by_from.get(j.to)
            if nxt is not None and nxt is not j:
                out.append(f"{j} ends where {nxt} starts: chains are not allowed")
        return out

    def build(self) -> Board:
        p = self.problems()
        if p:
            raise ValueError("; ".join(p))
        return Board(self.size, {j.frm: j for j in self.items})


SAMPLE = ("size 100; ladder 4 14; ladder 9 31; ladder 21 42; ladder 28 84; ladder 51 67; ladder 71 91; "
          "ladder 80 99; snake 17 7; snake 54 34; snake 62 19; snake 87 24; snake 93 73; snake 95 75; snake 98 79")

# ---------------------------------------------------------------- dice and rules


class Dice(Protocol):
    def roll(self) -> int: ...
    def max(self) -> int: ...


class RandomDice:
    def __init__(self, count: int, rnd: random.Random) -> None:
        self.count, self.rnd = count, rnd

    def roll(self) -> int:
        return sum(self.rnd.randint(1, 6) for _ in range(self.count))

    def max(self) -> int:
        return 6 * self.count


class FixedDice:
    """Replays a fixed list of rolls, then starts again: a loaded die for tests."""

    def __init__(self, *rolls: int) -> None:
        if not rolls:
            raise ValueError("no rolls")
        for r in rolls:
            if not 1 <= r <= 6:
                raise ValueError(f"a die shows 1 to 6, not {r}")
        self.rolls, self.next = rolls, 0

    def roll(self) -> int:
        r = self.rolls[self.next]
        self.next = (self.next + 1) % len(self.rolls)
        return r

    def max(self) -> int:
        return 6


class EndRule(Enum):
    EXACT = "exact"
    BOUNCE = "bounce"
    OVERSHOOT_WINS = "overshoot wins"

    def land(self, pos: int, roll: int, size: int) -> int:
        """Where a token on pos lands after roll, before any snake or ladder."""
        return LAND[self](pos, roll, size)


LAND = {
    EndRule.EXACT: lambda p, r, n: p if p + r > n else p + r,
    EndRule.BOUNCE: lambda p, r, n: max(0, 2 * n - (p + r)) if p + r > n else p + r,
    EndRule.OVERSHOOT_WINS: lambda p, r, n: min(n, p + r),
}


@dataclass(frozen=True)
class Rules:
    end: EndRule = EndRule.EXACT
    six_again: bool = False
    six_limit: int = 0
    play_to_last: bool = False


# ---------------------------------------------------------------- game


@dataclass(frozen=True)
class Player:
    name: str

    def __str__(self) -> str:
        return self.name


@dataclass(frozen=True)
class Move:
    """What one roll did. landed = after the dice, to = after any jump."""
    player: Player
    roll: int
    frm: int
    landed: int
    jump: Optional[Jump]
    to: int
    extra_turn: bool = False
    forfeited: bool = False
    won: bool = False

    def text(self) -> str:
        if self.forfeited:
            return f"{self.player} rolled {self.roll}: third 6 in a row, turn lost"
        s = f"{self.player} rolled {self.roll}: {self.frm} -> {self.landed}"
        if self.landed == self.frm:
            s = f"{self.player} rolled {self.roll}: stays on {self.frm} (past the end)"
        if self.jump is not None:
            s += (", ladder up to " if self.jump.is_ladder() else ", snake down to ") + str(self.to)
        if self.won:
            s += ", wins"
        elif self.extra_turn:
            s += ", rolls again"
        return s


@dataclass(frozen=True)
class TurnResult:
    ok: bool
    reason: str
    move: Optional[Move] = None


class Status(Enum):
    NOT_STARTED = "NOT_STARTED"
    IN_PROGRESS = "IN_PROGRESS"
    FINISHED = "FINISHED"


class Game:
    def __init__(self, board: Board, dice: Dice, rules: Rules) -> None:
        self.board, self.dice, self.rules = board, dice, rules
        self.queue: deque[Player] = deque()          # front = the player to roll
        self.pos: dict[Player, int] = {}
        self.ranking: list[Player] = []
        self.history: list[Move] = []
        self.status = Status.NOT_STARTED
        self.sixes_in_row = 0

    def join(self, p: Player) -> str:
        if self.status is not Status.NOT_STARTED:
            return "refused: players join before the start"
        if p in self.pos:
            return f"refused: {p} has already joined"
        self.pos[p] = 0
        self.queue.append(p)
        return "ok"

    def start(self) -> str:
        if self.status is not Status.NOT_STARTED:
            return f"refused: the game is {self.status.value}"
        if len(self.pos) < 2:
            return f"refused: needs at least 2 players, has {len(self.pos)}"
        self.status = Status.IN_PROGRESS
        return "ok"

    def current(self) -> Optional[Player]:
        return self.queue[0] if self.queue else None

    def roll(self, p: Player) -> TurnResult:
        if self.status is Status.NOT_STARTED:
            return TurnResult(False, "the game has not started")
        if self.status is Status.FINISHED:
            return TurnResult(False, f"the game is over: {self.ranking[0]} won")
        if p != self.current():
            return TurnResult(False, f"not your turn: {self.current()} rolls next")

        r, frm = self.dice.roll(), self.pos[p]
        six = r == self.dice.max()
        self.sixes_in_row = self.sixes_in_row + 1 if six else 0
        if self.rules.six_again and self.rules.six_limit > 0 and self.sixes_in_row >= self.rules.six_limit:
            self.sixes_in_row = 0
            self.queue.rotate(-1)
            return self._record(Move(p, r, frm, frm, None, frm, forfeited=True))
        landed = self.rules.end.land(frm, r, self.board.size)
        j = self.board.jump_at(landed)
        to = landed if j is None else j.to
        self.pos[p] = to
        won = to == self.board.size
        again = not won and self.rules.six_again and six
        if won:
            self._finish(p)
        elif not again:
            self.sixes_in_row = 0
            self.queue.rotate(-1)
        return self._record(Move(p, r, frm, landed, j, to, again, False, won))

    def _finish(self, p: Player) -> None:
        self.ranking.append(p)
        self.queue.popleft()
        self.sixes_in_row = 0
        if not self.rules.play_to_last or len(self.queue) < 2:
            if self.rules.play_to_last and len(self.queue) == 1:
                self.ranking.append(self.queue.popleft())
            self.status = Status.FINISHED

    def _record(self, m: Move) -> TurnResult:
        self.history.append(m)
        return TurnResult(True, m.text(), m)


# ---------------------------------------------------------------- online play


class GameSession:
    def __init__(self, game: Game) -> None:
        self.game, self.version, self._lock = game, 0, threading.Lock()

    def roll(self, p: Player, seen_version: int) -> TurnResult:
        with self._lock:                             # the whole check-then-act is one step
            if seen_version != self.version:
                return TurnResult(False, f"stale: the game is at turn {self.version}, you saw {seen_version}")
            r = self.game.roll(p)
            if r.ok:
                self.version += 1
            return r

    def snapshot(self) -> tuple[int, Optional[Player]]:
        with self._lock:
            return self.version, self.game.current()


# ---------------------------------------------------------------- expected game length


def expected_turns(b: Board, end: EndRule) -> float:
    """E[c] = 1 + (1/6) * sum over r of E[next(c, r)], E[size] = 0, repeated until nothing changes."""
    n = b.size
    e = [0.0] * (n + 1)
    for _ in range(1_000_000):
        diff = 0.0
        for c in range(n - 1, -1, -1):
            if b.jump_at(c) is not None:
                continue
            s = 0.0
            for r in range(1, 7):
                land = end.land(c, r, n)
                j = b.jump_at(land)
                s += e[land if j is None else j.to]
            v = 1 + s / 6
            diff = max(diff, abs(v - e[c]))
            e[c] = v
        if diff < 1e-12:
            break
    return e[0]


def play_alone(b: Board, rules: Rules, dice: Dice) -> int:
    """Rolls one player needs to finish: play only the first seat."""
    solo, other = Player("solo"), Player("other")
    g = Game(b, dice, rules)
    g.join(solo), g.join(other), g.start()
    rolls = 0
    while g.status is not Status.FINISHED:
        if g.current() == other:
            g.queue.rotate(-1)
            continue
        g.roll(solo)
        rolls += 1
    return rolls


# ---------------------------------------------------------------- checks

A, B, C = Player("Asha"), Player("Ben"), Player("Chen")


def game(b: Board, rules: Rules, *rolls: int) -> Game:
    g = Game(b, FixedDice(*rolls), rules)
    g.join(A), g.join(B)
    assert g.start() == "ok"
    return g


def validation() -> None:
    sample = Board.parse(SAMPLE).build()
    assert sample.size == 100 and len(sample.jumps()) == 14
    assert sample.jump_at(28) == Jump(28, 84) and sample.jump_at(87).kind() == "snake" and sample.jump_at(50) is None
    assert Board.parse("ladder 4 14; snake 14 7").problems() == [
        "ladder 4->14 ends where snake 14->7 starts: chains are not allowed"]
    assert Board.parse("snake 10 30").problems() == ["snake 10->30 must go down"]
    assert Board.parse("ladder 30 10").problems() == ["ladder 30->10 must go up"]
    assert Board.parse("snake 17 7; ladder 17 40").problems() == [
        "cell 17 has two jumps: snake 17->7 and ladder 17->40"]
    assert Board.parse("snake 100 5").problems() == [
        "snake 100->5: 100 is not allowed (both ends must be on cells 2 to 99)"]
    assert Board.parse("ladder 1 38").problems() == [
        "ladder 1->38: 1 is not allowed (both ends must be on cells 2 to 99)"]
    assert len(Board.parse("ladder 80 100").problems()) == 1
    assert Board.parse("size 36; ladder 3 20; snake 35 2").problems() == []
    assert Board.parse("hop 3 4").problems() == ['cannot read "hop 3 4"']
    assert Board.parse("snake x 4").problems() == ['cannot read "snake x 4": not a number']
    assert len(Board.parse("snake 10 30; ladder 4 14; snake 14 7; ladder 1 5").problems()) == 3
    try:
        Board.parse("snake 10 30").build()
        raise AssertionError("expected ValueError")
    except ValueError:
        pass
    print("validation: sample board (7 ladders, 7 snakes) accepted; chain, wrong direction, two jumps on a cell, "
          "first/last cell, unreadable lines refused with every problem listed: OK")


def flows() -> None:
    b = Board.parse(SAMPLE).build()
    g = game(b, Rules(), 4, 3, 6, 5)
    assert g.roll(A).reason == "Asha rolled 4: 0 -> 4, ladder up to 14"
    assert g.roll(A).reason == "not your turn: Ben rolls next"
    assert g.roll(B).reason == "Ben rolled 3: 0 -> 3"
    assert g.roll(A).reason == "Asha rolled 6: 14 -> 20"
    assert g.roll(B).reason == "Ben rolled 5: 3 -> 8"
    assert g.pos[A] == 20 and g.pos[B] == 8 and len(g.history) == 4

    g = game(b, Rules(), 6, 1, 6, 1, 5)
    for p in (A, B, A, B):
        g.roll(p)
    assert g.roll(A).reason == "Asha rolled 5: 12 -> 17, snake down to 7"

    n = Game(b, FixedDice(3), Rules())
    assert n.roll(A).reason == "the game has not started"
    assert n.join(A) == "ok" and n.join(A) == "refused: Asha has already joined"
    assert n.start() == "refused: needs at least 2 players, has 1"
    n.join(B), n.start()
    assert n.join(C) == "refused: players join before the start"
    assert n.start() == "refused: the game is IN_PROGRESS"

    small = BoardBuilder(size=20).build()
    for e in EndRule:
        s = game(small, Rules(end=e), 6, 1, 6, 1, 6, 1, 5)
        for i in range(6):
            s.roll(A if i % 2 == 0 else B)
        r = s.roll(A)
        if e is EndRule.EXACT:
            assert r.reason == "Asha rolled 5: stays on 18 (past the end)" and s.status is Status.IN_PROGRESS
        elif e is EndRule.BOUNCE:
            assert s.pos[A] == 17 and s.status is Status.IN_PROGRESS
        else:
            assert r.reason == "Asha rolled 5: 18 -> 20, wins" and s.status is Status.FINISHED

    bo = game(b, Rules(end=EndRule.BOUNCE), 4)
    bo.pos[A] = 99
    assert bo.roll(A).reason == "Asha rolled 4: 99 -> 97"
    bo = game(b, Rules(end=EndRule.BOUNCE), 3)
    bo.pos[A] = 99
    assert bo.roll(A).reason == "Asha rolled 3: 99 -> 98, snake down to 79"

    x = game(b, Rules(six_again=True, six_limit=3), 6, 6, 6, 2)
    assert x.roll(A).reason == "Asha rolled 6: 0 -> 6, rolls again"
    assert x.roll(B).reason == "not your turn: Asha rolls next"
    assert x.roll(A).reason == "Asha rolled 6: 6 -> 12, rolls again"
    assert x.roll(A).reason == "Asha rolled 6: third 6 in a row, turn lost"
    assert x.pos[A] == 12 and x.current() == B
    assert x.roll(B).reason == "Ben rolled 2: 0 -> 2"

    w = game(b, Rules(), 3)
    w.pos[A] = 97
    assert w.roll(A).reason == "Asha rolled 3: 97 -> 100, wins"
    assert w.status is Status.FINISHED and w.ranking == [A]
    assert w.roll(B).reason == "the game is over: Asha won"

    r3 = Game(small, FixedDice(6, 6, 6), Rules(play_to_last=True))
    for p in (A, B, C):
        r3.join(p)
    r3.start()
    r3.pos.update({A: 14, B: 14, C: 2})
    assert r3.roll(A).move.won and r3.status is Status.IN_PROGRESS and r3.current() == B
    assert r3.roll(B).move.won and r3.status is Status.FINISHED
    assert r3.ranking == [A, B, C]

    two = RandomDice(2, random.Random(1))
    assert all(2 <= two.roll() <= 12 for _ in range(1000)) and two.max() == 12

    a, c = replay(b, 41), replay(b, 41)
    assert a == c and a != replay(b, 42)
    print("flows: ladders, snakes, turn order, not started / not your turn / game over refused, exact / bounce / "
          f"overshoot, extra turn on 6, third 6 forfeits, ranking for 3 players, two dice, seeded replay ({len(a)} rolls): OK")


def replay(b: Board, seed: int) -> list[str]:
    g = Game(b, RandomDice(1, random.Random(seed)), Rules())
    g.join(A), g.join(B), g.start()
    out = []
    while g.status is not Status.FINISHED:
        out.append(g.roll(g.current()).reason)
    return out


def expected() -> None:
    b = Board.parse(SAMPLE).build()
    want = {EndRule.EXACT: 38.41, EndRule.BOUNCE: 58.91, EndRule.OVERSHOOT_WINS: 32.69}   # the Java run prints these
    for e in EndRule:
        exact = expected_turns(b, e)
        assert abs(exact - want[e]) < 0.005, (e, exact)
        rnd, games = random.Random(2026), 20_000
        mean = sum(play_alone(b, Rules(end=e), RandomDice(1, rnd)) for _ in range(games)) / games
        assert abs(mean - exact) / exact < 0.02, (e, mean, exact)
        print(f"expected rolls for one player, {e.name}: exact {exact:.2f}, simulated {mean:.2f} over {games:,} games")
    print(f"for comparison, the same 100 cells with no snakes or ladders, EXACT: "
          f"{expected_turns(BoardBuilder().build(), EndRule.EXACT):.2f}")


def threads() -> None:
    big = BoardBuilder(size=100_000).build()
    g = Game(big, RandomDice(1, random.Random(7)), Rules())
    g.join(A), g.join(B), g.start()
    s = GameSession(g)
    turns = 200
    for t in range(turns):
        v, me = s.snapshot()
        other = B if me == A else A
        go = threading.Barrier(3)
        accepted = []

        def client(p: Player) -> None:
            go.wait()
            if s.roll(p, v).ok:
                accepted.append(p)

        ts = [threading.Thread(target=client, args=(p,)) for p in (me, me, other)]
        for th in ts:
            th.start()
        for th in ts:
            th.join()
        assert len(accepted) == 1, (t, accepted)
        assert s.version == v + 1 and len(g.history) == t + 1
    print(f"threads: {turns} turns, 3 threads each (two clients of the player to move, and the other player): "
          "exactly one roll accepted per turn: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    validation()
    flows()
    expected()
    threads()
    print("snake_ladder: OK")
