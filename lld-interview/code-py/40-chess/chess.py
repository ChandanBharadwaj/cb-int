"""Design tic-tac-toe, then chess. One file holds both games, so you can see what carries over.

Mirrors code/40-chess/Chess.java and page 40 (Design tic-tac-toe, then chess).
Part 1, tic-tac-toe (the 10-minute warm-up):
- Mark, Player,       X or O; a player is a name and a mark; a move is a row, a column and a mark.
  TttMove
- TttBoard            an N x N grid of cells. It knows nothing about winning.
- LineCounters        one counter per row, per column and per diagonal (+1 for X, -1 for O). A move changes 2 to 4 of
                      them, so win detection is O(1) per move; a line is won when abs(counter) == N.
- TicTacToe           the game: turn, status, history (for undo). Turn order, "cell taken", "outside the board" and
                      "game over" are refused with a reason.
Part 2, chess (the same shape, grown):
- Color, Position     value objects. Position is a frozen dataclass (file 0..7, rank 0..7), "e4" in text.
- Piece, PieceType    a piece is an immutable value (type + colour). Each PieceType has a MoveRule, a strategy
                      built from two blocks: Slider (walk a ray until blocked) and Leaper (fixed jumps). The pawn has
                      its own rule (one step, two from the start, diagonal captures, en passant, promotion).
- Board               64 squares, plus "is this square attacked by colour c?" and "who attacks it?".
- Move                from, to, piece, captured piece, a Flag and the promotion type.
- Game                turn, castling rights, en-passant square, half-move clock, status, and a history stack of
                      Undo records (the Command pattern). Legal moves = pseudo-legal moves that do not leave your own
                      king attacked (make, test, unmake). Castling is generated here because it needs history.
- ChessPlayer,        online play: a player is a name and a colour. The session checks seat, turn and version under
  GameSession         one lock, so two moves sent for the same turn cannot both be accepted.
- MoveChooser         an AI player is a strategy: RandomChooser, and Minimax (material count, a few plies).
What differs in Python:
- Tic-tac-toe's Board and Move are called TttBoard and TttMove: a module has one namespace, and chess needs the names.
- PieceType is an Enum whose value is a tuple; the rules are attached after the class is built (RULES dict), which
  also avoids Java's trap of reading enum constants before they exist.
- The perft depths are one lower than in Java for the bigger positions, to keep the run to a few seconds.
- The GIL does not make "check the turn, then play" one step: a thread can be switched out between the two, so the
  session needs its lock exactly as in Java.
"""
from __future__ import annotations

import random
import threading
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional, Protocol


@dataclass(frozen=True)
class Result:
    ok: bool
    message: str


def yes(m: str) -> Result:
    return Result(True, m)


def no(m: str) -> Result:
    return Result(False, m)


# =====================================================================================
# Part 1: tic-tac-toe
# =====================================================================================
class Mark(Enum):
    X = 1
    O = -1

    def other(self) -> Mark:
        return Mark.O if self is Mark.X else Mark.X


@dataclass(frozen=True)
class Player:
    name: str
    mark: Mark


@dataclass(frozen=True)
class TttMove:
    """One placed mark. The history keeps them, so undo knows which cell and which counters to reverse."""
    row: int
    col: int
    mark: Mark


class TttStatus(Enum):
    IN_PROGRESS = "IN_PROGRESS"
    X_WON = "X_WON"
    O_WON = "O_WON"
    DRAW = "DRAW"


class TttBoard:
    """An N x N grid of cells. It knows nothing about winning."""

    def __init__(self, n: int) -> None:
        self.n = n
        self.cells: list[list[Optional[Mark]]] = [[None] * n for _ in range(n)]

    def inside(self, r: int, c: int) -> bool:
        return 0 <= r < self.n and 0 <= c < self.n


class LineCounters:
    """One counter per row, per column and per diagonal: +1 for X, -1 for O. A line is won when abs(counter) == n."""

    def __init__(self, n: int) -> None:
        self.n = n
        self.rows = [0] * n
        self.cols = [0] * n
        self.diag = self.anti = 0

    def add(self, m: TttMove, sign: int) -> bool:
        """Adds (sign +1) or removes (sign -1) a move: changes 2 to 4 numbers, O(1). True if its line is won."""
        r, c, n, s = m.row, m.col, self.n, sign * m.mark.value
        self.rows[r] += s
        self.cols[c] += s
        if r == c:
            self.diag += s
        if r + c == n - 1:
            self.anti += s
        return (abs(self.rows[r]) == n or abs(self.cols[c]) == n
                or (r == c and abs(self.diag) == n) or (r + c == n - 1 and abs(self.anti) == n))


class TicTacToe:
    """The game: N x N, N in a row wins. Turn order and every bad move are refused with a reason."""

    def __init__(self, n: int, first: Player, second: Player) -> None:
        if n < 3:
            raise ValueError("board must be at least 3 x 3")
        if first.mark is not Mark.X or second.mark is not Mark.O:
            raise ValueError("X moves first")
        self.n, self.first, self.second = n, first, second
        self.board = TttBoard(n)
        self.counters = LineCounters(n)
        self.history: list[TttMove] = []
        self.turn = Mark.X
        self.status = TttStatus.IN_PROGRESS

    @property
    def cells(self) -> list[list[Optional[Mark]]]:
        return self.board.cells

    def to_move(self) -> Player:
        return self.first if self.turn is Mark.X else self.second

    def play(self, p: Player, r: int, c: int) -> Result:
        if self.status is not TttStatus.IN_PROGRESS:
            return no(f"game over: {self.status.value}")
        if p.mark is not self.turn:
            return no(f"not your turn: {self.to_move().name} plays {self.turn.name}")
        if not self.board.inside(r, c):
            return no(f"({r},{c}) is outside the board")
        if self.cells[r][c] is not None:
            return no(f"({r},{c}) is taken by {self.cells[r][c].name}")
        m = TttMove(r, c, self.turn)
        self.cells[r][c] = self.turn
        self.history.append(m)
        if self.counters.add(m, +1):
            self.status = TttStatus.X_WON if self.turn is Mark.X else TttStatus.O_WON
        elif len(self.history) == self.n * self.n:
            self.status = TttStatus.DRAW
        self.turn = self.turn.other()
        return yes(f"{p.name} at ({r},{c}): {self.status.value}")

    def undo(self) -> Result:
        if not self.history:
            return no("nothing to undo")
        m = self.history.pop()
        self.counters.add(m, -1)                  # the same counters, the other way
        self.cells[m.row][m.col] = None
        self.turn = m.mark
        self.status = TttStatus.IN_PROGRESS
        return yes(f"took back {m.mark.name} at ({m.row},{m.col})")

    @staticmethod
    def scan_winner(g: list[list[Optional[Mark]]]) -> Optional[Mark]:
        """The slow way, for the tests: read every line, O(n^2)."""
        n = len(g)
        lines = [[g[i][j] for j in range(n)] for i in range(n)] + [[g[j][i] for j in range(n)] for i in range(n)]
        lines += [[g[i][i] for i in range(n)], [g[i][n - 1 - i] for i in range(n)]]
        for line in lines:
            if line[0] is not None and all(x is line[0] for x in line):
                return line[0]
        return None


# =====================================================================================
# Part 2: chess
# =====================================================================================
class Color(Enum):
    WHITE = "w"
    BLACK = "b"

    def opponent(self) -> Color:
        return Color.BLACK if self is Color.WHITE else Color.WHITE

    def title(self) -> str:
        return self.name.capitalize()


@dataclass(frozen=True)
class Position:
    """A square, as a value: file 0..7 is a..h, rank 0..7 is 1..8."""
    file: int
    rank: int

    @staticmethod
    def of(sq: str) -> Optional[Position]:
        if not sq or len(sq) != 2:
            return None
        p = Position(ord(sq[0]) - ord("a"), ord(sq[1]) - ord("1"))
        return p if p.inside() else None

    def inside(self) -> bool:
        return 0 <= self.file < 8 and 0 <= self.rank < 8

    def plus(self, df: int, dr: int) -> Position:
        return Position(self.file + df, self.rank + dr)

    def __str__(self) -> str:
        return chr(ord("a") + self.file) + chr(ord("1") + self.rank)


class PieceType(Enum):
    PAWN = ("p", 1)
    KNIGHT = ("n", 3)
    BISHOP = ("b", 3)
    ROOK = ("r", 5)
    QUEEN = ("q", 9)
    KING = ("k", 0)

    @property
    def letter(self) -> str:
        return self.value[0]

    @property
    def points(self) -> int:
        return self.value[1]

    @staticmethod
    def of(c: str) -> Optional[PieceType]:
        for t in PieceType:
            if t.letter == c.lower():
                return t
        return None

    def noun(self) -> str:
        return self.name.lower()


@dataclass(frozen=True)
class Piece:
    type: PieceType
    color: Color

    def fen(self) -> str:
        return self.type.letter.upper() if self.color is Color.WHITE else self.type.letter

    def __str__(self) -> str:
        return f"{self.color.title()} {self.type.noun()}"


class Flag(Enum):
    NORMAL = 0
    DOUBLE_PUSH = 1
    EN_PASSANT = 2
    CASTLE_SHORT = 3
    CASTLE_LONG = 4
    PROMOTION = 5


@dataclass(frozen=True)
class Move:
    frm: Position
    to: Position
    piece: Piece
    captured: Optional[Piece] = None
    flag: Flag = Flag.NORMAL
    promotion: Optional[PieceType] = None

    def uci(self) -> str:
        """Long algebraic, as engines write it: e2e4, e7e8q."""
        return f"{self.frm}{self.to}{self.promotion.letter if self.promotion else ''}"


STRAIGHT = [(1, 0), (-1, 0), (0, 1), (0, -1)]
DIAGONAL = [(1, 1), (1, -1), (-1, 1), (-1, -1)]
ALL = STRAIGHT + DIAGONAL
KNIGHT = [(1, 2), (2, 1), (2, -1), (1, -2), (-1, -2), (-2, -1), (-2, 1), (-1, 2)]


class MoveRule(Protocol):
    """How one kind of piece moves: a strategy. Pseudo-legal: it ignores whether the own king is left in check."""
    def generate(self, b: Board, frm: Position, p: Piece, ep: Optional[Position], out: list[Move]) -> None: ...


@dataclass(frozen=True)
class Slider:
    """Rook, bishop, queen: walk each ray until the edge, an own piece (stop before) or an enemy (capture, stop)."""
    dirs: tuple[tuple[int, int], ...]

    def generate(self, b: Board, frm: Position, p: Piece, ep: Optional[Position], out: list[Move]) -> None:
        for df, dr in self.dirs:
            to = frm.plus(df, dr)
            while to.inside():
                there = b.get(to)
                if there is None:
                    out.append(Move(frm, to, p))
                else:
                    if there.color is not p.color:
                        out.append(Move(frm, to, p, there))
                    break
                to = to.plus(df, dr)


@dataclass(frozen=True)
class Leaper:
    """Knight and king: a fixed list of jumps; nothing in between matters."""
    jumps: tuple[tuple[int, int], ...]

    def generate(self, b: Board, frm: Position, p: Piece, ep: Optional[Position], out: list[Move]) -> None:
        for df, dr in self.jumps:
            to = frm.plus(df, dr)
            if to.inside():
                there = b.get(to)
                if there is None or there.color is not p.color:
                    out.append(Move(frm, to, p, there))


class PawnRule:
    """The pawn: forward to empty squares only, diagonal to captures only, plus its three special cases."""

    def generate(self, b: Board, frm: Position, p: Piece, ep: Optional[Position], out: list[Move]) -> None:
        white = p.color is Color.WHITE
        d, start, last = (1, 1, 7) if white else (-1, 6, 0)
        one = frm.plus(0, d)
        if one.inside() and b.get(one) is None:
            self._add(frm, one, p, None, last, out)
            two = frm.plus(0, 2 * d)
            if frm.rank == start and b.get(two) is None:
                out.append(Move(frm, two, p, None, Flag.DOUBLE_PUSH))
        for df in (-1, 1):
            to = frm.plus(df, d)
            if not to.inside():
                continue
            there = b.get(to)
            if there is not None and there.color is not p.color:
                self._add(frm, to, p, there, last, out)
            elif there is None and to == ep:
                out.append(Move(frm, to, p, Piece(PieceType.PAWN, p.color.opponent()), Flag.EN_PASSANT))

    @staticmethod
    def _add(frm: Position, to: Position, p: Piece, cap: Optional[Piece], last: int, out: list[Move]) -> None:
        if to.rank != last:
            out.append(Move(frm, to, p, cap))
            return
        for t in (PieceType.QUEEN, PieceType.ROOK, PieceType.BISHOP, PieceType.KNIGHT):
            out.append(Move(frm, to, p, cap, Flag.PROMOTION, t))


RULES: dict[PieceType, MoveRule] = {
    PieceType.PAWN: PawnRule(),
    PieceType.KNIGHT: Leaper(tuple(KNIGHT)),
    PieceType.BISHOP: Slider(tuple(DIAGONAL)),
    PieceType.ROOK: Slider(tuple(STRAIGHT)),
    PieceType.QUEEN: Slider(tuple(ALL)),
    PieceType.KING: Leaper(tuple(ALL)),           # castling is added by Game: it needs history
}


class Board:
    def __init__(self) -> None:
        self.sq: list[Optional[Piece]] = [None] * 64

    def get(self, p: Position) -> Optional[Piece]:
        return self.sq[p.rank * 8 + p.file]

    def set(self, p: Position, x: Optional[Piece]) -> None:
        self.sq[p.rank * 8 + p.file] = x

    def king_of(self, c: Color) -> Position:
        for i, x in enumerate(self.sq):
            if x is not None and x.type is PieceType.KING and x.color is c:
                return Position(i % 8, i // 8)
        raise ValueError(f"no {c.title()} king")

    def attacked(self, target: Position, by: Color) -> bool:
        return self.attacker_of(target, by) is not None

    def attacker_of(self, target: Position, by: Color) -> Optional[Position]:
        """One square from which a piece of colour `by` attacks `target`, or None. Looks outwards from the target."""
        for df, dr in ALL:
            straight = df == 0 or dr == 0
            p = target.plus(df, dr)
            while p.inside():
                x = self.get(p)
                if x is not None:
                    if x.color is by and (x.type is PieceType.QUEEN
                                          or x.type is (PieceType.ROOK if straight else PieceType.BISHOP)):
                        return p
                    break
                p = p.plus(df, dr)
        for df, dr in KNIGHT:
            if self._is(target.plus(df, dr), PieceType.KNIGHT, by):
                return target.plus(df, dr)
        for df, dr in ALL:
            if self._is(target.plus(df, dr), PieceType.KING, by):
                return target.plus(df, dr)
        back = -1 if by is Color.WHITE else 1           # a white pawn attacks upwards, so look one rank down
        for df in (-1, 1):
            if self._is(target.plus(df, back), PieceType.PAWN, by):
                return target.plus(df, back)
        return None

    def _is(self, p: Position, t: PieceType, c: Color) -> bool:
        if not p.inside():
            return False
        x = self.get(p)
        return x is not None and x.type is t and x.color is c


class Status(Enum):
    ACTIVE = "ACTIVE"
    CHECK = "CHECK"
    CHECKMATE = "CHECKMATE"
    STALEMATE = "STALEMATE"
    RESIGNED = "RESIGNED"
    DRAW = "DRAW"

    def over(self) -> bool:
        return self in (Status.CHECKMATE, Status.STALEMATE, Status.RESIGNED, Status.DRAW)


@dataclass(frozen=True)
class Undo:
    """One entry of the history stack: the move plus everything make() overwrote. Enough to unmake it exactly."""
    move: Move
    castling: int
    en_passant: Optional[Position]
    halfmove: int
    status: Status
    winner: Optional[Color]


START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
W_SHORT, W_LONG, B_SHORT, B_LONG = 1, 2, 4, 8
SHAPE = {
    PieceType.PAWN: "a pawn moves straight ahead to an empty square and captures one square diagonally",
    PieceType.KNIGHT: "a knight jumps in an L, two squares one way and one to the side",
    PieceType.BISHOP: "a bishop moves diagonally, and the path must be clear",
    PieceType.ROOK: "a rook moves along a rank or a file, and the path must be clear",
    PieceType.QUEEN: "a queen moves like a rook or a bishop, and the path must be clear",
    PieceType.KING: "a king moves one square in any direction",
}


def corner_right(p: Position) -> int:
    return {(7, 0): W_SHORT, (0, 0): W_LONG, (7, 7): B_SHORT, (0, 7): B_LONG}.get((p.file, p.rank), 0)


class Game:
    def __init__(self) -> None:
        self.board = Board()
        self.turn = Color.WHITE
        self.castling = 0                         # bits: W_SHORT, W_LONG, B_SHORT, B_LONG
        self.en_passant: Optional[Position] = None
        self.halfmove = 0                         # half-moves since a capture or pawn move (for the 50-move rule)
        self.fullmove = 1
        self.status = Status.ACTIVE
        self.winner: Optional[Color] = None
        self.history: list[Undo] = []
        self.redo_stack: list[Move] = []
        self.san_log: list[str] = []
        self.start_turn = Color.WHITE
        self.start_fullmove = 1

    @staticmethod
    def start() -> Game:
        return Game.from_fen(START)

    @staticmethod
    def from_fen(fen: str) -> Game:
        f = fen.split()
        g = Game()
        rank, file = 7, 0
        for ch in f[0]:
            if ch == "/":
                rank, file = rank - 1, 0
            elif ch.isdigit():
                file += int(ch)
            else:
                g.board.set(Position(file, rank), Piece(PieceType.of(ch), Color.WHITE if ch.isupper() else Color.BLACK))
                file += 1
        g.turn = Color.WHITE if f[1] == "w" else Color.BLACK
        for ch in f[2]:
            g.castling |= {"K": W_SHORT, "Q": W_LONG, "k": B_SHORT, "q": B_LONG}.get(ch, 0)
        g.en_passant = Position.of(f[3]) if f[3] != "-" else None
        g.halfmove = int(f[4]) if len(f) > 4 else 0
        g.fullmove = int(f[5]) if len(f) > 5 else 1
        g.start_turn, g.start_fullmove = g.turn, g.fullmove
        g.status = g.compute_status()
        return g

    def fen(self) -> str:
        rows = []
        for r in range(7, -1, -1):
            row, empty = "", 0
            for f in range(8):
                p = self.board.get(Position(f, r))
                if p is None:
                    empty += 1
                    continue
                if empty:
                    row, empty = row + str(empty), 0
                row += p.fen()
            rows.append(row + (str(empty) if empty else ""))
        rights = (("K", W_SHORT), ("Q", W_LONG), ("k", B_SHORT), ("q", B_LONG))
        c = "".join(ch for ch, bit in rights if self.castling & bit)
        ep = str(self.en_passant) if self.en_passant else "-"
        return f"{'/'.join(rows)} {self.turn.value} {c or '-'} {ep} {self.halfmove} {self.fullmove}"

    def in_check(self, c: Color) -> bool:
        return self.board.attacked(self.board.king_of(c), c.opponent())

    # ------------------------------------------------------------------ move generation
    def pseudo_moves(self, c: Color) -> list[Move]:
        out: list[Move] = []
        for i, p in enumerate(self.board.sq):
            if p is None or p.color is not c:
                continue
            frm = Position(i % 8, i // 8)
            RULES[p.type].generate(self.board, frm, p, self.en_passant, out)
            if p.type is PieceType.KING:
                self._castles(frm, p, out)
        return out

    def _castles(self, k: Position, king: Piece, out: list[Move]) -> None:
        r = 0 if king.color is Color.WHITE else 7
        if k != Position(4, r):
            return
        if self.castle_problem(king.color, True) is None:
            out.append(Move(k, Position(6, r), king, None, Flag.CASTLE_SHORT))
        if self.castle_problem(king.color, False) is None:
            out.append(Move(k, Position(2, r), king, None, Flag.CASTLE_LONG))

    def castle_problem(self, c: Color, short: bool) -> Optional[str]:
        """Why this castling is not allowed now, or None if it is. Used by the generator and by why()."""
        r = 0 if c is Color.WHITE else 7
        right = (W_SHORT if short else W_LONG) if c is Color.WHITE else (B_SHORT if short else B_LONG)
        side = "short (O-O)" if short else "long (O-O-O)"
        if not self.castling & right:
            return f"no {side} castling right: the king or that rook has already moved"
        for f in ((5, 6) if short else (1, 2, 3)):
            p = Position(f, r)
            if self.board.get(p) is not None:
                return f"{side} castling needs {p} empty; the {self.board.get(p)} is there"
        king = Position(4, r)
        by = self.board.attacker_of(king, c.opponent())
        if by is not None:
            return f"you cannot castle out of check (the {self.board.get(by)} on {by} attacks {king})"
        for f in ((5, 6) if short else (3, 2)):
            p = Position(f, r)
            by = self.board.attacker_of(p, c.opponent())
            if by is not None:
                return (f"the king may not cross or land on an attacked square: {p} is attacked by "
                        f"the {self.board.get(by)} on {by}")
        return None

    def legal_moves(self) -> list[Move]:
        """Legal = pseudo-legal and the mover's king is not attacked afterwards. Make, test, unmake."""
        me, out = self.turn, []
        for m in self.pseudo_moves(me):
            self.make(m)
            if not self.board.attacked(self.board.king_of(me), me.opponent()):
                out.append(m)
            self.unmake()
        return out

    def legal_moves_from(self, frm: Position) -> list[Move]:
        return [m for m in self.legal_moves() if m.frm == frm]

    # ------------------------------------------------------------------ make / unmake (the command)
    def make(self, m: Move) -> None:
        self.history.append(Undo(m, self.castling, self.en_passant, self.halfmove, self.status, self.winner))
        me, b = m.piece.color, self.board
        b.set(m.frm, None)
        if m.flag is Flag.EN_PASSANT:
            b.set(Position(m.to.file, m.frm.rank), None)
        b.set(m.to, m.piece if m.promotion is None else Piece(m.promotion, me))
        r = m.frm.rank
        if m.flag is Flag.CASTLE_SHORT:
            b.set(Position(5, r), b.get(Position(7, r)))
            b.set(Position(7, r), None)
        if m.flag is Flag.CASTLE_LONG:
            b.set(Position(3, r), b.get(Position(0, r)))
            b.set(Position(0, r), None)
        if m.piece.type is PieceType.KING:
            self.castling &= ~(W_SHORT | W_LONG) if me is Color.WHITE else ~(B_SHORT | B_LONG)
        self.castling &= ~corner_right(m.frm) & ~corner_right(m.to)    # a rook moved, or was captured at home
        self.en_passant = Position(m.frm.file, (m.frm.rank + m.to.rank) // 2) if m.flag is Flag.DOUBLE_PUSH else None
        self.halfmove = 0 if m.piece.type is PieceType.PAWN or m.captured else self.halfmove + 1
        if me is Color.BLACK:
            self.fullmove += 1
        self.turn = me.opponent()

    def unmake(self) -> None:
        u = self.history.pop()
        m, b = u.move, self.board
        me = m.piece.color
        self.turn = me
        if me is Color.BLACK:
            self.fullmove -= 1
        b.set(m.frm, m.piece)                                           # a promoted piece turns back into the pawn
        if m.flag is Flag.EN_PASSANT:
            b.set(m.to, None)
            b.set(Position(m.to.file, m.frm.rank), m.captured)
        else:
            b.set(m.to, m.captured)
        r = m.frm.rank
        if m.flag is Flag.CASTLE_SHORT:
            b.set(Position(7, r), b.get(Position(5, r)))
            b.set(Position(5, r), None)
        if m.flag is Flag.CASTLE_LONG:
            b.set(Position(0, r), b.get(Position(3, r)))
            b.set(Position(3, r), None)
        self.castling, self.en_passant, self.halfmove = u.castling, u.en_passant, u.halfmove
        self.status, self.winner = u.status, u.winner

    def compute_status(self) -> Status:
        check, none = self.in_check(self.turn), not self.legal_moves()
        if none:
            return Status.CHECKMATE if check else Status.STALEMATE
        return Status.CHECK if check else Status.ACTIVE

    # ------------------------------------------------------------------ what players call
    def play(self, uci: str) -> Result:
        """A player's move in long algebraic form ("e2e4", "e7e8q"). Refused with a reason if illegal."""
        frm, to = Position.of(uci[:2]), Position.of(uci[2:4])
        if frm is None or to is None:
            return no(f"{uci} is not a square pair on the board")
        promo = PieceType.of(uci[4]) if len(uci) > 4 else None
        if self.status.over():
            return no(f"the game is over: {self.status.value}")
        for m in self.legal_moves_from(frm):
            if m.to != to:
                continue
            if m.flag is Flag.PROMOTION and m.promotion is not (promo or PieceType.QUEEN):
                continue
            san = self.san(m)
            self._apply(m, san)
            self.redo_stack.clear()                    # a new move ends the old future
            return yes(san + ("" if self.status is Status.ACTIVE else f": {self.status.value}"))
        return no(self.why(frm, to))

    def _apply(self, m: Move, san: str) -> None:
        me = self.turn
        self.make(m)
        self.san_log.append(san)
        self.status = self.compute_status()
        self.winner = me if self.status is Status.CHECKMATE else None

    def undo(self) -> Result:
        if self.status in (Status.RESIGNED, Status.DRAW):
            return no("the game was ended by the players")
        if not self.history:
            return no("nothing to undo")
        m = self.history[-1].move
        self.unmake()
        self.san_log.pop()
        self.redo_stack.append(m)
        return yes(f"took back {m.uci()}")

    def redo(self) -> Result:
        if not self.redo_stack:
            return no("nothing to redo")
        m = self.redo_stack.pop()
        self._apply(m, self.san(m))
        return yes(f"replayed {m.uci()}")

    def resign(self, who: Color) -> Result:
        if self.status.over():
            return no(f"the game is over: {self.status.value}")
        self.status, self.winner = Status.RESIGNED, who.opponent()
        return yes(f"{who.title()} resigns; {self.winner.title()} wins")

    def agree_draw(self) -> Result:
        if self.status.over():
            return no(f"the game is over: {self.status.value}")
        self.status, self.winner = Status.DRAW, None
        return yes("draw by agreement")

    # ------------------------------------------------------------------ explaining a refusal
    def why(self, frm: Position, to: Position) -> str:
        b, turn = self.board, self.turn
        p = b.get(frm)
        if p is None:
            return f"there is no piece on {frm}"
        if p.color is not turn:
            return f"the {p.type.noun()} on {frm} is {p.color.title()}'s; it is {turn.title()}'s turn"
        there = b.get(to)
        if there is not None and there.color is turn:
            return f"your own {there.type.noun()} is on {to}"
        if p.type is PieceType.KING and frm.rank == to.rank and abs(to.file - frm.file) == 2:
            c = self.castle_problem(turn, to.file == 6)
            if c is not None:
                return c
        found = next((m for m in self.pseudo_moves(turn) if m.frm == frm and m.to == to), None)
        if found is None:
            return f"a {p.type.noun()} cannot move from {frm} to {to}: {SHAPE[p.type]}"
        king = to if p.type is PieceType.KING else b.king_of(turn)
        was_in_check = self.in_check(turn)
        self.make(found)
        by = b.attacker_of(king, turn.opponent())
        attacker = b.get(by) if by else None
        self.unmake()
        a = f"the {attacker.type.noun()} on {by}" if attacker else "an enemy piece"
        if p.type is PieceType.KING:
            return f"the king may not move into check: {to} is attacked by {a}"
        if was_in_check:
            return f"you are in check, and {frm}-{to} does not stop {a}"
        return f"the {p.type.noun()} on {frm} is pinned: moving it would expose your king on {king} to {a}"

    # ------------------------------------------------------------------ notation
    def san(self, m: Move) -> str:
        """Standard algebraic notation (SAN), as in printed games and PGN: Nf3, exd6, O-O, e8=Q+, Qh4#."""
        if m.flag is Flag.CASTLE_SHORT:
            s = "O-O"
        elif m.flag is Flag.CASTLE_LONG:
            s = "O-O-O"
        else:
            t, s = m.piece.type, ""
            if t is PieceType.PAWN:
                if m.captured:
                    s = "abcdefgh"[m.frm.file]
            else:
                s = t.letter.upper()
                others = [o for o in self.legal_moves() if o.piece.type is t and o.to == m.to and o.frm != m.frm]
                if others:
                    if all(o.frm.file != m.frm.file for o in others):
                        s += "abcdefgh"[m.frm.file]
                    elif all(o.frm.rank != m.frm.rank for o in others):
                        s += str(m.frm.rank + 1)
                    else:
                        s += str(m.frm)
            s += ("x" if m.captured else "") + str(m.to)
            if m.promotion:
                s += "=" + m.promotion.letter.upper()
        self.make(m)
        suffix = ("#" if not self.legal_moves() else "+") if self.in_check(self.turn) else ""
        self.unmake()
        return s + suffix

    def pgn(self) -> str:
        """The moves so far as PGN movetext: "1. e4 e5 2. Nf3". (Tag pairs such as [Event] are left out.)"""
        out, no_ = [], self.start_fullmove
        for i, s in enumerate(self.san_log):
            white = (self.start_turn is Color.WHITE) == (i % 2 == 0)
            if white:
                out.append(f"{no_}. {s}")
            else:
                out.append(f"{no_}... {s}" if i == 0 else s)
                no_ += 1
        if self.status is Status.CHECKMATE:
            out.append("1-0" if self.winner is Color.WHITE else "0-1")
        return " ".join(out)

    def perft(self, depth: int) -> int:
        if depth == 0:
            return 1
        n = 0
        for m in self.legal_moves():
            self.make(m)
            n += self.perft(depth - 1)
            self.unmake()
        return n


# =====================================================================================
# Online play: two moves arrive for the same game at once
# =====================================================================================
@dataclass(frozen=True)
class ChessPlayer:
    name: str
    color: Color


class GameSession:
    def __init__(self, g: Game, white: ChessPlayer, black: ChessPlayer) -> None:
        self.game = g
        self.white, self.black = white, black
        self.version = 0                           # +1 per accepted move; the client sends the one it saw
        self._lock = threading.Lock()

    def submit(self, who: ChessPlayer, seen_version: int, uci: str) -> Result:
        """Check and act under one lock: seat, turn, version, then the move itself."""
        with self._lock:
            if who not in (self.white, self.black):
                return no(f"{who.name} is not playing in this game")
            if self.game.turn is not who.color:
                return no("not your turn")
            if seen_version != self.version:
                return no(f"stale: the game is at version {self.version}, you saw {seen_version}")
            r = self.game.play(uci)
            if r.ok:
                self.version += 1
            return r

    def snapshot(self) -> tuple[Color, int, list[Move], int, bool]:
        with self._lock:
            g = self.game
            return g.turn, self.version, g.legal_moves(), len(g.history), g.status.over()


# =====================================================================================
# AI players are strategies
# =====================================================================================
class MoveChooser(Protocol):
    def choose(self, g: Game) -> Move: ...


@dataclass
class RandomChooser:
    rnd: random.Random = field(default_factory=random.Random)

    def choose(self, g: Game) -> Move:
        return self.rnd.choice(g.legal_moves())


@dataclass(frozen=True)
class Minimax:
    """Minimax (written as negamax) to a fixed depth, counting material. Enough to find a mate in one."""
    depth: int
    MATE = 100_000

    def choose(self, g: Game) -> Move:
        best, best_score = None, None
        for m in g.legal_moves():
            g.make(m)
            s = -self._search(g, self.depth - 1)
            g.unmake()
            if best_score is None or s > best_score:
                best, best_score = m, s
        return best

    def _search(self, g: Game, d: int) -> int:
        ms = g.legal_moves()
        if not ms:
            return -self.MATE if g.in_check(g.turn) else 0      # mated: worst; stalemate: a draw
        if d == 0:
            return sum((x.type.points if x.color is g.turn else -x.type.points) for x in g.board.sq if x)
        best = None
        for m in ms:
            g.make(m)
            v = -self._search(g, d - 1)
            g.unmake()
            best = v if best is None else max(best, v)
        return best


# =====================================================================================
# Checks
# =====================================================================================
def tic_tac_toe() -> None:
    asha, ben = Player("Asha", Mark.X), Player("Ben", Mark.O)
    t = TicTacToe(3, asha, ben)
    assert t.play(ben, 0, 0).message.startswith("not your turn")
    assert t.play(asha, 1, 1).ok
    assert "taken by X" in t.play(ben, 1, 1).message
    assert "outside" in t.play(ben, 3, 0).message
    assert t.play(ben, 0, 0).ok
    assert t.play(asha, 0, 2).ok
    assert t.play(ben, 2, 2).ok
    assert t.play(asha, 2, 0).ok                      # X on the anti-diagonal: (0,2) (1,1) (2,0)
    assert t.status is TttStatus.X_WON
    assert t.play(ben, 1, 0).message.startswith("game over")
    assert t.undo().ok and t.status is TttStatus.IN_PROGRESS and t.to_move() is asha

    d = TicTacToe(3, asha, ben)                       # X O X / X O O / O X X: a draw
    for i, (r, c) in enumerate([(0, 0), (0, 1), (0, 2), (1, 1), (1, 0), (1, 2), (2, 1), (2, 0), (2, 2)]):
        assert d.play(asha if i % 2 == 0 else ben, r, c).ok
    assert d.status is TttStatus.DRAW

    rnd, games, moves = random.Random(40), 0, 0
    for _ in range(1500):
        n = 3 + rnd.randrange(4)
        g = TicTacToe(n, asha, ben)
        while g.status is TttStatus.IN_PROGRESS:
            cell = rnd.randrange(n * n)
            if g.cells[cell // n][cell % n] is not None:
                continue
            assert g.play(g.to_move(), cell // n, cell % n).ok
            moves += 1
            w = TicTacToe.scan_winner(g.cells)
            expect = (TttStatus.X_WON if w is Mark.X else TttStatus.O_WON if w is Mark.O
                      else TttStatus.DRAW if g.status is TttStatus.DRAW else TttStatus.IN_PROGRESS)
            assert g.status is expect, "counters disagree with the full scan"
            if rnd.randrange(10) == 0:
                assert g.undo().ok and TicTacToe.scan_winner(g.cells) is None
        games += 1
    print(f"tic-tac-toe: turn order, taken, outside, game over refused; X wins on a diagonal; draw; undo; {games} random "
          f"games (3x3 to 6x6, {moves} moves): counters always match a full scan: OK")


KIWIPETE = "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1"
POS3 = "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1"
POS4 = "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1"
POS5 = "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8"


def perft() -> None:
    t0 = time.perf_counter()
    s = Game.start()
    assert [s.perft(d) for d in (1, 2, 3)] == [20, 400, 8_902]
    k = Game.from_fen(KIWIPETE)
    assert [k.perft(d) for d in (1, 2)] == [48, 2_039]
    p3 = Game.from_fen(POS3)
    assert [p3.perft(d) for d in (1, 2, 3)] == [14, 191, 2_812]
    p4 = Game.from_fen(POS4)
    assert [p4.perft(d) for d in (1, 2, 3)] == [6, 264, 9_467]
    p5 = Game.from_fen(POS5)
    assert [p5.perft(d) for d in (1, 2)] == [44, 1_486]
    assert all(not g.history for g in (s, k, p3, p4, p5))
    print(f"perft: start 20 / 400 / 8,902; Kiwipete 48 / 2,039; position 3 14 / 191 / 2,812; position 4 6 / 264 / 9,467; "
          f"position 5 44 / 1,486: OK ({(time.perf_counter() - t0) * 1000:.0f} ms)")


def rules() -> None:
    g = Game.start()                                   # fool's mate: the fastest checkmate
    for m in "f2f3 e7e5 g2g4".split():
        assert g.play(m).ok
    r = g.play("d8h4")
    assert r.ok and r.message == "Qh4#: CHECKMATE", r
    assert g.status is Status.CHECKMATE and g.winner is Color.BLACK
    assert g.pgn() == "1. f3 e5 2. g4 Qh4# 0-1", g.pgn()
    assert g.play("a2a3").message.startswith("the game is over")

    trap = "7k/4Q3/6K1/8/8/8/8/8 w - - 0 1"            # a mate in one (Qe8#) and a stalemate trap (Qf7)
    m1 = Game.from_fen(trap)
    assert m1.play("e7e8").message == "Qe8#: CHECKMATE"
    st = Game.from_fen(trap)
    assert st.play("e7f7").ok and st.status is Status.STALEMATE and st.winner is None

    c = Game.from_fen("4k3/8/8/8/8/8/3q4/R3K3 w Q - 0 1")
    assert c.status is Status.CHECK
    assert c.play("a1a8").message.startswith("you are in check")
    assert c.play("e1d2").ok and c.status is Status.ACTIVE

    p = Game.from_fen("4k3/4r3/8/b7/8/8/3NR3/4K3 w - - 0 1")
    assert not p.legal_moves_from(Position.of("d2"))
    assert p.play("d2f3").message == ("the knight on d2 is pinned: moving it would expose your king on e1 "
                                      "to the bishop on a5")
    assert len(p.legal_moves_from(Position.of("e2"))) == 5
    assert "own knight" in p.play("e2d2").message
    assert p.play("e2f2").message.startswith("the rook on e2 is pinned")

    cs = "r3k2r/8/8/8/2b5/8/8/R3K2R w KQkq - 0 1"
    k = Game.from_fen(cs)
    assert k.play("e1g1").message == ("the king may not cross or land on an attacked square: f1 is attacked by "
                                      "the Black bishop on c4")
    assert k.play("e1c1").ok and k.board.get(Position.of("d1")).type is PieceType.ROOK
    assert k.fen().startswith("r3k2r/8/8/8/2b5/8/8/2KR3R b kq ")
    assert k.undo().ok and k.fen() == cs
    k2 = Game.from_fen(cs)
    for m in "e1d1 a8b8 d1e1 b8a8".split():
        assert k2.play(m).ok
    assert k2.play("e1c1").message.startswith("no long (O-O-O) castling right")
    assert "f1 empty" in Game.from_fen("r3k2r/8/8/8/8/8/8/R3KB1R w KQkq - 0 1").play("e1g1").message
    k4 = Game.from_fen("r3k2r/8/8/8/8/8/4r3/R3K2R w KQkq - 0 1")
    assert k4.play("e1g1").message.startswith("you cannot castle out of check")
    k5 = Game.from_fen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1")
    assert k5.play("a1a8").ok and k5.fen().split()[2] == "Kk"

    e = Game.start()
    for m in "e2e4 a7a6 e4e5 d7d5".split():
        assert e.play(m).ok
    assert e.fen().split()[3] == "d6"
    before = e.fen()
    assert e.play("e5d6").message == "exd6"
    assert e.board.get(Position.of("d5")) is None
    assert e.undo().ok and e.fen() == before
    assert e.play("h2h3").ok and e.play("h7h6").ok
    assert e.play("e5d6").message.startswith("a pawn cannot move")

    pr = Game.from_fen("8/P7/8/8/8/8/8/k6K w - - 0 1")
    assert pr.play("a7a8").message == "a8=Q+: CHECK"
    assert pr.undo().ok and pr.board.get(Position.of("a7")).type is PieceType.PAWN
    assert pr.play("a7a8n").ok and pr.board.get(Position.of("a8")).type is PieceType.KNIGHT

    o = Game.start()
    assert o.play("e7e5").message == "the pawn on e7 is Black's; it is White's turn"
    assert o.play("e3e4").message == "there is no piece on e3"
    assert o.play("g1g3").message.startswith("a knight cannot move")
    assert o.resign(Color.WHITE).ok and o.status is Status.RESIGNED and o.winner is Color.BLACK
    assert not o.undo().ok and not o.agree_draw().ok
    dr = Game.start()
    assert dr.agree_draw().ok and dr.status is Status.DRAW and not dr.play("e2e4").ok

    n = Game.from_fen("4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1")
    assert n.san(next(m for m in n.legal_moves_from(Position.of("b1")) if m.to == Position.of("d2"))) == "Nbd2"
    op = Game.start()
    for m in "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 e1g1".split():
        assert op.play(m).ok
    assert op.pgn() == "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. O-O", op.pgn()

    ai = Game.from_fen(trap)
    best = Minimax(2).choose(ai)
    assert ai.play(best.uci()).ok and ai.status is Status.CHECKMATE
    print("rules: fool's mate, mate in one vs stalemate, check must be answered, pins, castling (allowed, through attack, "
          "rights lost, blocked, out of check, rook captured), en passant (then expired), promotion, refusal reasons, "
          "resign, draw, SAN/PGN, minimax: OK")


def undo_redo() -> None:
    rnd, plies, games = random.Random(7), 0, 0
    for _ in range(8):
        g = Game.start()
        fens = [g.fen()]
        ch = RandomChooser(rnd)
        while not g.status.over() and len(g.history) < 120:
            assert g.play(ch.choose(g).uci()).ok
            fens.append(g.fen())
        n = len(g.history)
        for i in range(n, 0, -1):
            assert g.undo().ok and g.fen() == fens[i - 1]
        assert not g.undo().ok and len(g.redo_stack) == n
        for i in range(1, n + 1):
            assert g.redo().ok and g.fen() == fens[i]
        assert not g.redo().ok
        g.undo()
        g.undo()
        assert len(g.redo_stack) == 2
        assert g.play(g.legal_moves()[0].uci()).ok and not g.redo_stack       # a new move clears redo
        plies += n
        games += 1
    print(f"undo/redo: {games} random games, {plies} moves undone and redone; the position (FEN) matches at every "
          f"step; a new move clears redo: OK")


def threads() -> None:
    rounds, accepted, rnd = 200, 0, random.Random(11)
    asha, ben = ChessPlayer("Asha", Color.WHITE), ChessPlayer("Ben", Color.BLACK)
    s = GameSession(Game.start(), asha, ben)
    assert s.submit(ChessPlayer("Eve", Color.WHITE), 0, "e2e4").message == "Eve is not playing in this game"
    for rnd_no in range(rounds):
        turn, v, legal, plies, over = s.snapshot()
        if over or plies > 80:
            s = GameSession(Game.start(), asha, ben)
            turn, v, legal, plies, over = s.snapshot()
        mover, other = (asha, ben) if turn is Color.WHITE else (ben, asha)
        a, b = rnd.choice(legal).uci(), rnd.choice(legal).uci()
        go = threading.Barrier(3)
        ok = []
        lock = threading.Lock()

        def send(who: ChessPlayer, uci: str) -> None:
            go.wait()
            r = s.submit(who, v, uci)
            if r.ok:
                with lock:
                    ok.append(uci)
        ts = [threading.Thread(target=send, args=(mover, a)),            # tab 1
              threading.Thread(target=send, args=(mover, b)),            # tab 2, same player
              threading.Thread(target=send, args=(other, "e7e5"))]           # the other player, too early
        for t in ts:
            t.start()
        for t in ts:
            t.join()
        assert len(ok) == 1, f"round {rnd_no}: {len(ok)} moves accepted for one turn"
        turn2, v2, _, plies2, _ = s.snapshot()
        assert plies2 == plies + 1 and v2 == v + 1 and turn2 is mover.color.opponent()
        accepted += 1
    print(f"threads: {rounds} turns, 3 threads each (two tabs of the player to move, and the opponent): exactly one "
          f"move accepted per turn ({accepted} in all): OK")

    # The same checks without the lock; a barrier between check and act makes the race happen every time.
    g, version, both = Game.start(), [0], []
    bar = threading.Barrier(2)

    def unsafe(uci: str) -> None:
        ok = g.turn is Color.WHITE and version[0] == 0          # check
        bar.wait()
        if ok:                                                  # act: both threads get here
            g.board.set(Position.of(uci[2:4]), g.board.get(Position.of(uci[:2])))
            g.board.set(Position.of(uci[:2]), None)
            version[0] += 1
            both.append(uci)
    ts = [threading.Thread(target=unsafe, args=(m,)) for m in ("e2e4", "d2d4")]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert len(both) == 2
    print("for comparison: no lock, both tabs passed the turn and version check, and White moved twice (e4 and d4) "
          "in one turn")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    tic_tac_toe()
    perft()
    rules()
    undo_redo()
    threads()
    print("chess: OK")
